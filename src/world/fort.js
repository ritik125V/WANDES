// The wall round Pike Hall awake: a lamp on every tower that sweeps the ground by night (and turns on you once they are shooting), and a
// siren wound by hand that goes while they do. What stands there: manor.js; who: people.js; when they shoot: gangs.js.
import * as THREE from 'three';
import { HALL, TOWERS, DECK, hallAt, offFort } from './hallSite.js';
import { land } from './landscape.js';
import { siren } from '../audio/nature.js';

const beams = []; let mat = null, sirenT = 0;
export function buildFort(scene) {
  if (!land.drive?.length) return; const L = 46, g = new THREE.ConeGeometry(4.6, L, 20, 1, true).translate(0, -L / 2, 0).rotateX(-Math.PI / 2);   // (the point at the lamp, the beam along +z)
  mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new THREE.Color('#ffe9b8') } },
    vertexShader: 'varying float vD; varying vec3 vN, vV; void main(){ vD = position.z; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float k; uniform vec3 c; varying float vD; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(c * k * e * exp(-vD / 15.0) * smoothstep(${L}.0, 20.0, vD), 1.0); }` });
  for (const [u, v] of TOWERS) { const [x, z] = hallAt(u, v), m = new THREE.Mesh(g, mat); m.position.set(x, HALL.y + DECK + 2.3, z); m.rotation.order = 'YXZ'; m.visible = false; m.frustumCulled = true; scene.add(m); beams.push({ m, a0: HALL.yaw + Math.atan2(u + 16, v), a: 0 }); }
}
/** hot: they are shooting */
export function updateFort(dt, t, p, night, hot) {
  if (!beams.length) return; const off = offFort(p.pos.x, p.pos.z), on = night > 0.35 && off < 320; mat.uniforms.k.value = 0.34 * Math.min(1, (night - 0.35) * 4);
  beams.forEach((b, i) => {
    b.m.visible = on; if (!on) return; const q = b.m.position, d = Math.hypot(p.pos.x - q.x, p.pos.z - q.z), at = hot && d < 130; const want = at ? Math.atan2(p.pos.x - q.x, p.pos.z - q.z) : b.a0 + Math.sin(t * (0.21 + i * 0.013) + i * 1.9) * 1.25, w = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a)); b.a += w * (1 - Math.exp(-(at ? 3 : 1.6) * dt));
    b.m.rotation.set(at ? Math.atan2(q.y - p.pos.y - 1, Math.max(d, 1)) : 0.26, b.a, 0);
  });
  if (hot && off < 260 && (sirenT -= dt) <= 0) { sirenT = 5.4; const [x, z] = hallAt(31, -40); siren({ x, y: HALL.y + 9, z }); } else if (!hot) sirenT = Math.max(0, sirenT - dt);
}
