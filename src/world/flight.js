// How the old aeroplanes fly: made easy on purpose. The engine is set by Shift and Space and stays where it is put; S pulls the nose up and W
// pushes it down (planes.js turns the keys into `up`), A and D lean it over, and a leaning aeroplane turns; let go of everything and it flies on straight and level. Pure,
// tested. Angles: pitch up and lean to the right are +; yaw as everything's (the nose is at sin, cos of it).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** K: { top (m/s, the engine full), stall (it flies from here on), pull (m/s2), turn, sit (how its tail hangs when it stands) } */
export const newFlight = (K, o = {}) => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: K.sit, roll: 0, speed: 0, thr: 0, vy: 0, air: false, ...o });
/** one step. inp: { up, side (right +), fast, slow }; gAt(x, z): the ground. Says what happened: '', 'off', 'land', 'crash' */
export function fly(s, K, inp, dt, gAt) {
  s.thr = clamp(s.thr + (inp.fast ? 0.7 : inp.slow ? -0.8 : 0) * dt, s.air ? 0.28 : 0, 1);
  const g0 = gAt(s.x, s.z), want = K.top * Math.sqrt(s.thr), sinP = Math.sin(s.pitch);
  if (!s.air) {
    s.speed = clamp(s.speed + (s.thr > 0.02 ? clamp((want - s.speed) * 0.6, -2.5, K.pull * (0.35 + 0.65 * s.thr)) : -1.6) * dt - (inp.slow ? 7 * dt : 0), 0, K.top); if (s.thr < 0.02 && s.speed < 0.15) s.speed = 0;
    s.yaw -= inp.side * clamp(s.speed / 4, 0, 1) * lerpTurn(s.speed) * dt; s.roll = ease(s.roll, 0, 5, dt);
    const ax = Math.sin(s.yaw), az = Math.cos(s.yaw), slope = (gAt(s.x + ax * 2, s.z + az * 2) - gAt(s.x - ax * 2, s.z - az * 2)) / 4, up = clamp((s.speed - K.stall * 0.45) / (K.stall * 0.3), 0, 1);
    if (Math.abs(slope) > 0.45 && s.speed > 9) return 'crash'; if (slope > 0.5) s.speed = Math.max(0, s.speed - 14 * dt);
    s.pitch = ease(s.pitch, Math.atan(slope) + K.sit * (1 - up) + (s.speed > K.stall && inp.up > 0 ? 0.16 : 0), 4, dt); s.x += ax * s.speed * dt; s.z += az * s.speed * dt; const y = gAt(s.x, s.z); s.vy = clamp((y - s.y) / Math.max(dt, 1e-3), -9, 9); s.y = y;
    if (s.speed > K.stall && (inp.up > 0.1 || s.speed > K.stall * 1.45 && !inp.slow && !(inp.up < 0))) { s.air = true; s.vy = 1.2; s.y += 0.06; s.up = 0; return 'off'; } return '';
  }
  const h = s.y - g0, lift = clamp((s.speed - K.stall * 0.62) / (K.stall * 0.3), 0, 1); s.up = (s.up || 0) + dt;
  s.speed = clamp(s.speed + clamp((want - s.speed) * 0.5, -3.2, K.pull) * dt - 9.8 * sinP * 0.42 * dt, 4, K.top * 1.35);
  // (near the ground it will not be pushed down steeply: that is most of a landing done for you)
  const down = Math.min(0.62, 0.1 + 0.022 * Math.max(0, h)), wantP = (inp.up > 0 ? inp.up * 0.58 : Math.max(-down, inp.up * 0.62)) - (1 - lift) * 0.35;
  s.pitch = ease(s.pitch, wantP, inp.up ? 1.7 : 2.2, dt); s.roll = ease(s.roll, clamp(inp.side, -1, 1) * 1.0 * clamp(h / 7, 0.12, 1), inp.side ? 2.1 : 2.6, dt);
  s.yaw -= Math.tan(s.roll) * 9.8 * K.turn / Math.max(12, s.speed) * dt;
  s.vy = ease(s.vy, s.speed * Math.sin(s.pitch) - (1 - lift) * 7, 5, dt); const v = s.speed * Math.cos(s.pitch); s.x += Math.sin(s.yaw) * v * dt; s.z += Math.cos(s.yaw) * v * dt; s.y += s.vy * dt;
  const g = gAt(s.x, s.z); if (s.y > g) return '';
  // touching: how fast the ground came up to it, and how it was held
  const rise = (g - g0) / Math.max(dt, 1e-3), hit = Math.max(0, rise) - s.vy; s.hit = hit; s.y = g; if (hit > 7 || Math.abs(s.roll) > 0.6 || Math.abs(rise) > s.speed * 0.45 + 1) return 'crash';
  if (s.up < 0.4 && s.vy > 0) return ''; s.air = false; s.vy = 0; return 'land';
}
/** a bomb falling: { x, y, z, vx, vy, vz, t }. It keeps the way it had from the aeroplane, and the air holds it back a little. chute: the great one,
    under a parachute that opens soon after: slowly, and nearly straight down, so that whoever let it go is well away */
export function fallStep(b, dt) { b.vy -= 9.8 * dt; if (b.chute && b.t > 0.7) { const h = Math.max(0, 1 - 1.1 * dt); b.vx *= h; b.vz *= h; b.vy += (-9 - b.vy) * Math.min(1, 1.8 * dt) + 9.8 * dt; } const k = 1 - 0.03 * dt; b.vx *= k; b.vy *= k; b.vz *= k; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.t += dt; return b; }
const lerpTurn = v => 1.25 / (1 + v * 0.05);
