// Waypoints, the way open-world games do it: set a marker on the big map and a route is worked
// out along the roads and paths (a little across country where there is none), drawn on the
// minimap; a column of light stands at the marker in the world, and the distance shows on screen.
import * as THREE from 'three';
import { clamp, sm } from '../core/math.js';
import { hAt, waterAt, lakeDist } from '../world/data.js';
import { land } from '../world/landscape.js';
import { HALF, M, MCELL } from '../world/layout.js';
import { carBridges } from '../world/bridges.js';
import { nearestFar, farWay, LEAVES } from '../world/farRoads.js';

export const nav = { target: null, route: null, dist: 0, onArrive: null };

/* ---- route planning: A* on a 6 m grid, cheap along roads and paths, dear up steep ground ---- */
const G = 6, EXT = 894, GN = Math.floor(EXT * 2 / G) + 1;
let GH = null, GC = null;
const mk = (x, z) => clamp(Math.round((z + HALF) / MCELL), 0, M - 1) * M + clamp(Math.round((x + HALF) / MCELL), 0, M - 1);
function prepare() {
  GH = new Float32Array(GN * GN); GC = new Float32Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * G - EXT, z = j * G - EXT, k = j * GN + i, h = hAt(x, z), m = mk(x, z);
    GH[k] = h;
    if (Math.hypot(x, z) > 890 || lakeDist(x, z) < 2) { GC[k] = Infinity; continue; }
    const road = land.road ? land.road[m] / 255 : 0, path = land.path ? land.path[m] / 255 : 0;
    // what a step through here is worth: roads best, then paths, then open ground; fording is slow
    GC[k] = (road > 0.45 ? 0.3 : path > 0.35 ? 0.42 : 1) + (waterAt(x, z) > h + 0.2 ? 25 : 0);
  }
  for (const b of carBridges) if (!b.far) for (let v = -b.h - b.r0; v <= b.h + b.r1; v += 2) { const k = cellOf(b.x + b.s * v, b.z + b.c * v); GC[k] = 0.4; GH[k] = Math.max(GH[k], b.y - 0.5); }   // (over the water, not through it)
}
const cellOf = (x, z) => clamp(Math.round((z + EXT) / G), 0, GN - 1) * GN + clamp(Math.round((x + EXT) / G), 0, GN - 1);
function plan(ax, az, bx, bz) {
  // out in the country beyond: across the open to the nearest road there, along the roads, and over the open again (farRoads.js)
  const out = (x, z) => Math.hypot(x, z) > 880, fa = out(ax, az), fb = out(bx, bz);
  if (fa || fb) {
    const cut = (x0, z0, x1, z1) => [[x0, z0], [x1, z1]], [na, da] = nearestFar(ax, az), [nb, db] = nearestFar(bx, bz); if (fa && fb && Math.hypot(ax - bx, az - bz) < Math.max(120, (da + db) * 0.8)) return cut(ax, az, bx, bz);
    const leave = LEAVES[0], [nl] = nearestFar(...leave), one = fa ? na : da < 25 ? na : nl, two = fb ? nb : db < 25 ? nb : nl, way = farWay(one, two); if (!way) return cut(ax, az, bx, bz);
    const head = !fa && one === nl ? plan(ax, az, ...leave) : [[ax, az]], tail = !fb && two === nl ? plan(...leave, bx, bz) : [[bx, bz]]; return [...head, ...way, ...tail];
  }
  if (!GH) prepare();
  const start = cellOf(ax, az), goal = cellOf(bx, bz), gx = goal % GN, gz = Math.floor(goal / GN);
  const cost = new Float32Array(GN * GN).fill(Infinity), from = new Int32Array(GN * GN).fill(-1), done = new Uint8Array(GN * GN);
  const hp = [], push = (f, n) => { hp.push([f, n]); let i = hp.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } };
  const pop = () => { const t = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (;;) { const a = i * 2 + 1, b = a + 1; let m = i; if (a < hp.length && hp[a][0] < hp[m][0]) m = a; if (b < hp.length && hp[b][0] < hp[m][0]) m = b; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; i = m; } } return t; };
  const est = n => Math.hypot(n % GN - gx, Math.floor(n / GN) - gz) * G * 0.3;
  cost[start] = 0; push(est(start), start);
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [1, 2], [-2, 1], [-1, 2], [2, -1], [1, -2], [-2, -1], [-1, -2]];
  while (hp.length) {
    const [, n] = pop(); if (done[n]) continue; done[n] = 1; if (n === goal) break;
    const nx = n % GN, nz = Math.floor(n / GN);
    for (const [dx, dz] of NB) {
      const mx = nx + dx, mz = nz + dz; if (mx < 0 || mz < 0 || mx >= GN || mz >= GN) continue;
      const m = mz * GN + mx; if (done[m] || (GC[m] === Infinity && m !== goal)) continue;
      const d = Math.hypot(dx, dz) * G, g = Math.abs(GH[m] - GH[n]) / d, cm = GC[m] === Infinity ? 1 : GC[m];
      const c = d * (cm + (GC[n] === Infinity ? 1 : GC[n])) * 0.5 * (1 + 3 * g + 30 * Math.max(0, g - 0.4));
      if (cost[n] + c < cost[m]) { cost[m] = cost[n] + c; from[m] = n; push(cost[m] + est(m), m); }
    }
  }
  if (from[goal] < 0 && goal !== start) return [[ax, az], [bx, bz]];
  const pts = [[bx, bz]]; for (let n = from[goal]; n >= 0 && n !== start; n = from[n]) pts.push([n % GN * G - EXT, Math.floor(n / GN) * G - EXT]);
  pts.push([ax, az]); pts.reverse();
  // round off the grid's corners
  for (let it = 0; it < 2; it++) for (let i = 1; i < pts.length - 1; i++) pts[i] = [(pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4];
  return pts;
}

/* ---- the column of light at the marker ---- */
let beacon = null;
function makeBeacon(scene) {
  const g = new THREE.CylinderGeometry(1.1, 1.1, 180, 16, 1, true); g.translate(0, 90, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 1 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY=position.y; vec4 w=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
    fragmentShader: 'uniform float uA, uT; varying float vY; varying vec3 vN, vV; void main(){ float rim=pow(1.0-abs(dot(vN,vV)),1.5); float f=(1.0-smoothstep(10.0,180.0,vY))*(0.55+0.45*sin(vY*0.15-uT*3.0)); gl_FragColor=vec4(vec3(1.0,0.78,0.3)*(0.35+rim)*f*uA, 1.0); }',
  });
  beacon = new THREE.Mesh(g, m); beacon.visible = false; beacon.frustumCulled = false; beacon.renderOrder = 5; scene.add(beacon);
}

export function setTarget(x, z, name) {
  nav.target = { x, z, name: name || 'Marker' }; nav.route = null; nav.planT = 0;
}
export function clearTarget() { nav.target = null; nav.route = null; }

let checkT = 0;
export function updateNav(dt, t, player, scene) {
  if (!beacon && scene) makeBeacon(scene);
  const tg = nav.target;
  if (beacon) beacon.visible = !!tg;
  if (!tg) return;
  const p = player.pos;
  nav.dist = Math.hypot(tg.x - p.x, tg.z - p.z);
  beacon.position.set(tg.x, hAt(tg.x, tg.z) - 1, tg.z);
  beacon.material.uniforms.uT.value = t; beacon.material.uniforms.uA.value = sm(6, 60, nav.dist);
  if (nav.dist < 9) { const n = tg.name; clearTarget(); nav.onArrive?.(n); return; }
  // keep the route: drop what is behind; plan again when the wanderer strays from it
  nav.planT -= dt; checkT -= dt;
  if (!nav.route) { nav.route = plan(p.x, p.z, tg.x, tg.z); nav.planT = 1.5; return; }
  if (checkT > 0) return; checkT = 0.4;
  let bi = 0, bd = Infinity; const r = nav.route;
  for (let i = 0; i < Math.min(r.length, 80); i++) { const d = Math.hypot(r[i][0] - p.x, r[i][1] - p.z); if (d < bd) { bd = d; bi = i; } }
  if (bd > 24 && nav.planT <= 0) { nav.route = plan(p.x, p.z, tg.x, tg.z); nav.planT = 1.5; return; }
  if (bi > 0) r.splice(0, bi);
  r[0] = [p.x, p.z];
}
// the route's length (for the HUD)
export function routeLength() { const r = nav.route; if (!r) return nav.dist; let s = 0; for (let i = 1; i < r.length; i++) s += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return s; }
