// What a jet leaves behind it: hardly any flame. With the power up the pipe glows and the air behind it is faintly blue; only with the power right up does the
// afterburner light: a long thin plume, blue-violet at its edge and pale in the middle, with bright knots in it where the pressure stands, and it trembles.
// And what the wings leave: threads of vapour off the tips when it is pulled round hard, and a thin brown smoke.
import * as THREE from 'three';
const N1 = 'float h1(float n){ return fract(sin(n)*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); float n=i.x+i.y*57.0; return mix(mix(h1(n),h1(n+1.0),f.x),mix(h1(n+57.0),h1(n+58.0),f.x),f.y); }';
const shell = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uIn: { value: 0 }, uDay: { value: 1 } },
  vertexShader: `varying float vA; varying vec3 vN, vV; varying float vT; uniform float uT, uK; ${N1} void main(){ vA=-position.z; float a=atan(position.y,position.x); vec3 p=position; float w=1.0+(n2(vec2(a*2.0,vA*5.0-uT*26.0))-0.5)*0.22*vA; p.xy*=w; vec4 m=modelViewMatrix*vec4(p,1.0); vN=normalize(normalMatrix*normalize(vec3(position.xy,0.0))); vV=normalize(-m.xyz); vT=a; gl_Position=projectionMatrix*m; }`,
  fragmentShader: `varying float vA; varying vec3 vN, vV; varying float vT; uniform float uK, uT, uIn, uDay; ${N1} void main(){
    float f=pow(clamp(abs(dot(normalize(vN),normalize(vV))),0.0,1.0),mix(1.7,2.6,uIn)); float fl=0.78+0.44*n2(vec2(vT*1.5,vA*4.0-uT*30.0)); float t=vA;
    float len=pow(1.0-t,1.25)*(uIn>0.5?1.0:smoothstep(0.0,0.10,t)); float knot=pow(0.5+0.5*cos((t*6.5-0.35)*6.2832),7.0)*exp(-t*2.6);
    vec3 edge=mix(vec3(0.30,0.30,0.95),vec3(0.95,0.36,0.16),smoothstep(0.02,0.5,t)), core=mix(vec3(0.75,0.82,1.0),vec3(1.0,0.62,0.34),smoothstep(0.0,0.6,t));
    vec3 c=uIn>0.5?core*(1.5+13.0*knot):edge*1.05; gl_FragColor=vec4(c*f*len*fl*uK*uDay,1.0); }` });
const glow = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uB: { value: 0 } },
  vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'varying vec2 vU; uniform float uK,uB; void main(){ float r=length(vU); float ring=smoothstep(0.55,0.86,r)*smoothstep(1.0,0.93,r), mid=smoothstep(1.0,0.1,r); vec3 c=vec3(1.0,0.26,0.05)*(ring*0.8+mid*0.22)*uK+vec3(1.0,0.66,0.38)*mid*3.4*uB; gl_FragColor=vec4(c,1.0); }' });
/** the fire of one pipe, r wide, burning towards -z from its own place */
export function makeBurner(r) {
  const root = new THREE.Group(), tube = (a, b) => { const g = new THREE.CylinderGeometry(1, 1, 1, 28, 30, true).rotateX(Math.PI / 2).translate(0, 0, -0.5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = -p.getZ(i), w = r * (a + (b - a) * t) * (1 + 0.1 * Math.sin(t * 9)); p.setX(i, p.getX(i) * w); p.setY(i, p.getY(i) * w); } return g; };
  const out = new THREE.Mesh(tube(0.94, 0.42), shell()), core = new THREE.Mesh(tube(0.5, 0.12), shell()), back = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 28), glow()); core.material.uniforms.uIn.value = 1; back.position.z = -0.085; for (const m of [out, core, back]) { m.castShadow = m.receiveShadow = false; m.frustumCulled = false; root.add(m); }
  return { root, set(k, t, day) { const b = Math.min(1, Math.max(0, (k - 0.8) / 0.17)), s = b * b * (3 - 2 * b), dry = 0.1 * k * k; root.visible = k > 0.04; const tr = 0.93 + 0.07 * Math.sin(t * 47) * Math.sin(t * 31); const l = (0.9 + 4.6 * s) * tr * r / 0.36; out.scale.z = l; core.scale.z = l * 0.86; for (const m of [out, core]) { m.material.uniforms.uT.value = t % 100; m.material.uniforms.uK.value = dry * (1 - s) + s * tr; m.material.uniforms.uDay.value = 1.15 - 0.45 * day; } back.material.uniforms.uK.value = 0.12 + k * 0.7; back.material.uniforms.uB.value = s; } };
}
/** threads left in the air: ribbons that turn to the eye. One set, for whoever flies */
const LEN = 90; let T = null;
export function trails(scene) {
  if (T) return T; const mk = () => { const g = new THREE.BufferGeometry(), n = LEN * 2; for (const [k, s] of [['position', 3], ['aD', 3], ['aS', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)); const I = []; for (let i = 0; i < LEN - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() } }, vertexShader: 'attribute vec3 aD; attribute vec3 aS; varying float vS, vK; void main(){ vec4 m=modelViewMatrix*vec4(position,1.0); vec3 d=(modelViewMatrix*vec4(aD,0.0)).xyz; vec3 s=cross(normalize(d+vec3(1e-5)),normalize(m.xyz)); m.xyz+=normalize(s+vec3(1e-6))*aS.x*aS.y; vS=aS.x; vK=aS.z; gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform vec3 uC; varying float vS, vK; void main(){ float e=1.0-vS*vS; gl_FragColor=vec4(uC,vK*e*e); }' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); return { m, P: [], tt: 0 }; };
  T = { tips: [mk(), mk()], smoke: [mk(), mk()] }; return T;
}
/** one thread: at: where it leaves (a Vector3), k: how thick just now 0..1; w0, w1: wide at first and at the end; life s */
export function thread(q, dt, at, k, col, w0, w1, life) {
  const P = q.P; for (const p of P) p.t += dt; while (P.length && P[P.length - 1].t > life) P.pop(); q.tt += dt; if (at && (k > 0.01 || P[0]?.k > 0.01)) { if (q.tt > life / (LEN - 4) || !P.length) { q.tt = 0; P.unshift({ x: at.x, y: at.y, z: at.z, t: 0, k }); if (P.length > LEN) P.pop(); } else Object.assign(P[0], { x: at.x, y: at.y, z: at.z, t: 0, k }); }
  const g = q.m.geometry, on = P.length > 2 && P.some(p => p.k > 0.01); q.m.visible = on; if (!on) return; q.m.material.uniforms.uC.value.copy(col); const X = g.attributes.position, D = g.attributes.aD, S = g.attributes.aS;
  for (let i = 0; i < P.length; i++) { const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], u = p.t / life; for (const s of [0, 1]) { const j = i * 2 + s; X.setXYZ(j, p.x, p.y, p.z); D.setXYZ(j, a.x - b.x, a.y - b.y, a.z - b.z); S.setXYZ(j, s ? 1 : -1, w0 + (w1 - w0) * Math.sqrt(u), p.k * (1 - u) * (1 - u)); } }
  X.needsUpdate = D.needsUpdate = S.needsUpdate = true; g.setDrawRange(0, (P.length - 1) * 6);
}
