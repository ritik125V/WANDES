// What the aeroplanes are covered with, and the trains and the tank after them: sheets of metal with their joints and rows of rivets, or cloth over ribs,
// worn, dusty below and sooty behind the exhausts, with letters painted on. All of it is worked out in the shader from where a point lies on the
// machine, in metres: no pictures to load, no seams, and one material to a machine. Each corner carries aF: what it is (0 plain, 1 sheet metal,
// 2 cloth), how rough and how metallic.
import * as THREE from 'three';
const letters = new Map();
function painted(text) {
  if (letters.has(text)) return letters.get(text); const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 118; do { g.font = `700 ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`; s -= 4; } while (g.measureText(text).width > 490 && s > 30); g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; letters.set(text, t); return t;
}
/** the ground under whoever flies: what a bright belly shows of it (planes.js) */
export const UNDER = { value: 0 };
const NONE = new THREE.Vector4(0, 0, -1, -1);
export const NOISE = `float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }`;
// (what it mirrors: the sky as it is, broken by clouds, and below the horizon the fields and woods themselves, which slide along the belly as it flies)
/** GLSL: seen, what lies in the way of the mirrored ray rW; high: how far the point is above the ground, in GLSL */
export const mirrorCode = high => `vec3 rW=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix), pW=cameraPosition+length(vViewPosition)*inverseTransformDirection(-vViewPosition,viewMatrix); float sharp=1.0-smoothstep(0.18,0.62,material.roughness), dn=smoothstep(0.05,-0.10,rW.y);
        float t=max(${high},0.4)/max(-rW.y,0.06); vec2 g=pW.xz+rW.xz*t; float near=n1(g/7.0), far=n1(g/46.0+9.0), f=mix(mix(near,far,0.45),far,smoothstep(25.0,140.0,t)); vec3 land=mix(vec3(0.20,0.27,0.13),vec3(0.62,0.55,0.42),smoothstep(0.3,0.75,f));
        vec2 k=rW.xz/(max(rW.y,0.0)+0.22)*1.6+pW.xz*0.0012; float cl=smoothstep(0.42,0.72,n1(k)*0.65+n1(k*2.7)*0.35); vec3 seen=mix(vec3(0.86+0.55*cl),land*1.25,dn);`;
function mirrors(s, coat = false, high = 'pW.y-uUnder') {
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { ${mirrorCode(high)} reflectedLight.indirectSpecular*=mix(vec3(1.0),seen,0.35+0.65*sharp); ${coat ? 'clearcoatSpecularIndirect*=seen;' : ''} }`);
}
/** the same for any other shiny thing that stands on the ground: a material that has nothing of its own */
export function mirror(m) { const coat = !!m.clearcoat; m.onBeforeCompile = s => { s.fragmentShader = NOISE + '\n' + s.fragmentShader; mirrors(s, coat, '0.9'); }; m.customProgramCacheKey = () => 'mirror2' + coat; return m; }
/** o: { text, ink, side: [z, y, half wide, half high], top: [x, z, half wide, half high], soot: [z, y, how long, how wide], dirt } */
export function skinMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 1.15 }), v = a => a ? new THREE.Vector4(...a) : NONE;
  const U = { tMark: { value: painted(o.text || ' ') }, uInk: { value: new THREE.Color(o.ink || '#1c1a18') }, uSide: { value: v(o.side) }, uTop: { value: v(o.top) }, uSoot: { value: v(o.soot) }, uDirt: { value: o.dirt ?? 1 }, uUnder: UNDER, uMud: { value: new THREE.Vector2(o.mud || 0, o.roof || 99) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec3 aF; varying vec3 vF, vP, vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF=aF; vP=position; vM=normal;');
    s.fragmentShader = `varying vec3 vF, vP, vM; uniform sampler2D tMark; uniform vec3 uInk; uniform vec4 uSide,uTop,uSoot; uniform float uDirt,uUnder; uniform vec2 uMud; float gH=0.0;
      ${NOISE}
      float ln(float d,float w,float px){ return (1.0-smoothstep(w,w+px*1.2,d))*min(1.0,w*2.6/max(px,1e-5)); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 mN=vM/max(length(vM),1e-4); vec2 q=abs(mN.y)>0.62?vec2(vP.z,vP.x):vec2(vP.z,vP.y); float px=max(length(dFdx(q)),length(dFdy(q))), fine=1.0-smoothstep(0.004,0.013,px); vec3 col=diffuseColor.rgb; float rough=vF.y, metal=vF.z;
        // (paint that has been out in the sun: never quite one colour, and never as bright as a toy's)
        float big=n1(q*1.7+3.0), mid=n1(q*7.0), lum=dot(col,vec3(0.3,0.6,0.1)); if(vF.x>0.5){ col=mix(col,vec3(lum),0.14); col*=0.80+0.16*big+0.08*mid; col*=1.0-0.24*smoothstep(0.35,0.8,lum); rough+=0.12*(mid-0.5)+0.10*(big-0.5); }
        if(vF.x>0.5&&vF.x<1.5){ float row=floor(q.y/0.42); vec2 c=vec2(q.x/0.92+0.37*mod(row,3.0),q.y/0.42), id=floor(c), f=fract(c); vec2 e=min(f,1.0-f)*vec2(0.92,0.42); float d=min(e.x,e.y), L=ln(d,0.0024,px);
          col*=0.955+0.09*h1(id+7.0); rough+=0.06*(h1(id+3.0)-0.5); float along=e.x<e.y?q.y:q.x, riv=(1.0-smoothstep(0.0028,0.0045,length(vec2(abs(d-0.013),(fract(along/0.04)-0.5)*0.04))))*fine;
          float back=f.x*0.92; float run=smoothstep(0.35,0.0,back)*smoothstep(0.45,0.8,n1(vec2(q.x*1.2,q.y*38.0))); col*=1.0-0.52*L-0.13*riv-0.16*run*uDirt; gH=-0.0022*L+0.0011*riv+0.0009*(n1(q*5.0)-0.5); rough+=0.2*L; }
        else if(vF.x>2.5){ if(vF.x<3.5) gH=0.0007*(n1(q*34.0)-0.5)+0.0005*(n1(q*90.0)-0.5); }
        else if(vF.x>1.5){ float s=abs(mN.y)>0.62?vP.x:vP.z*0.72, r=abs(fract(s/0.34)-0.5)*0.34, tape=ln(abs(0.17-r)-0.011,0.004,px), sag=cos(s/0.34*6.2832); col*=1.0-0.07*tape; col*=0.98+0.02*sin(q.x*900.0)*sin(q.y*900.0)*fine; gH=0.0036*sag+0.0009*tape; rough+=0.06*tape; }
        float under=smoothstep(-0.25,-0.85,mN.y)*uDirt; if(vF.x>0.5){ col=mix(col,col*vec3(0.66,0.62,0.56),under*(0.55+0.45*mid)); rough+=0.15*under; }
        if(uSoot.z>0.0){ float t=(uSoot.x-vP.z)/uSoot.z, w=uSoot.w*(1.0+max(t,0.0)*1.3); float k=smoothstep(-0.03,0.05,t)*(1.0-smoothstep(0.15,1.0,t))*exp(-pow((vP.y-uSoot.y+t*0.10)/w,2.0))*step(0.5,vF.x)*step(0.12,abs(mN.x)); k*=0.6+0.5*n1(vec2(q.x*3.0,q.y*22.0)); col=mix(col,vec3(0.022,0.019,0.017),0.82*k); rough=mix(rough,0.92,k); metal*=1.0-k; }
        if(vF.x>0.5&&uSide.z>0.0&&abs(mN.x)>0.45){ vec2 u=vec2(-(vP.z-uSide.x)*sign(mN.x),vP.y-uSide.y)/uSide.zw; if(max(abs(u.x),abs(u.y))<1.0){ float a=texture2D(tMark,u*0.5+0.5).r*(0.84+0.16*mid); col=mix(col,uInk,a); metal*=1.0-a; rough=mix(rough,0.5,a); } }
        if(vF.x>0.5&&uTop.z>0.0&&mN.y>0.62){ vec2 u=vec2(-(vP.x-uTop.x),vP.z-uTop.y)/uTop.zw; if(max(abs(u.x),abs(u.y))<1.0){ float a=texture2D(tMark,u*0.5+0.5).r*(0.84+0.16*mid); col=mix(col,uInk,a); metal*=1.0-a; rough=mix(rough,0.5,a); } }
        if(uMud.x>0.0){ float m=smoothstep(uMud.x*1.15,uMud.x*0.2,vP.y+0.4*(n1(q*2.3)-0.5)*uMud.x)*(0.45+0.55*n1(q*8.0)); col=mix(col,vec3(0.135,0.102,0.066)*(0.75+0.5*big),m*0.85); rough=mix(rough,0.95,m); metal*=1.0-0.9*m; }
        if(uMud.y<90.0){ float r=smoothstep(uMud.y,uMud.y+0.3,vP.y)*smoothstep(0.1,0.75,mN.y)*(0.45+0.55*mid); col=mix(col,vec3(0.03,0.027,0.025),0.72*r); rough=mix(rough,0.93,r); metal*=1.0-r; }
        diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,0.06,1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(metal,0.0,1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(vF.x>0.5&&px<0.03){ normal=normal/max(length(normal),1e-4); vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),R1=cross(sy,normal),R2=cross(normal,sx); float det=dot(sx,R1); vec2 dh=vec2(dFdx(gH),dFdy(gH))*(1.0-smoothstep(0.012,0.03,px)); vec3 nn=abs(det)*normal-sign(det)*(dh.x*R1+dh.y*R2); float nl=length(nn); if(nl>1e-12&&nl<1e6) normal=nn/nl; }`);
    mirrors(s, false, o.low ? '1.3' : undefined);
  }; m.customProgramCacheKey = () => 'planeSkin3' + (o.low ? 'l' : ''); return m;
}
/** a propeller going round: a thin veil, denser towards the middle of the blades, their tips a ring of yellow, two darker wings in it */
let disc = null;
export function blur() {
  if (disc) return disc; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 8, 128, 128, 127); for (const [t, a, k] of [[0, 0.05, '40,36,32'], [0.12, 0.3, '40,36,32'], [0.3, 0.2, '44,40,36'], [0.72, 0.24, '52,48,42'], [0.9, 0.17, '52,48,42'], [0.915, 0.36, '206,164,44'], [0.985, 0.32, '206,164,44'], [1, 0, '206,164,44']]) r.addColorStop(t, `rgba(${k},${a})`); g.fillStyle = r; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill();
  if (g.createConicGradient) { const k = g.createConicGradient(0, 128, 128); for (let i = 0; i <= 24; i++) { const w = Math.pow(Math.abs(Math.cos(i / 24 * Math.PI * 2)), 6); k.addColorStop(i / 24, `rgba(24,21,18,${(0.2 * w).toFixed(3)})`); } g.fillStyle = k; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return disc = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.9 });
}
