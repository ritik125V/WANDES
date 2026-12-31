// Tyres that hold so much and then let go. Each axle's side push grows with its slip, has a greatest value and falls off a little past it; what the wheels spend on
// pulling or braking they have not got for turning; the weight goes to the back under power and to the front under the brakes. So a bend taken too fast runs wide,
// the handbrake swings the tail out, wet road and grass are slippery, and a hand on the wheel against the slide catches it. Pure, tested. SI; x forward, y to the left.
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), G = 9.81;
/** m; a, b: the axles before and behind the middle of the weight; h: how high that is; Iz: how unwilling it is to turn; rear: how much better its back holds; mu dry; lock rad; drive: the share of the front wheels */
export const JEEP = { m: 1100, a: 1.03, b: 1.03, h: 0.62, rear: 1.1, Iz: 1250, Bf: 9, Br: 11, C: 1.35, mu: 0.82, lock: 0.62, drive: 0.5 };
export const EIGHT = { m: 1720, a: 1.72, b: 1.55, h: 0.52, rear: 1.1, Iz: 3500, Bf: 8, Br: 9.5, C: 1.35, mu: 0.88, lock: 0.6, drive: 0 };
/** how far the wheels are turned for a key held (side -1..1, + left), at v, with the slide bt (rad): never more than the tyres can use, and a little into the slide by itself */
export function steerFor(K, side, v, bt, mu = 1) { const V = Math.max(1, Math.abs(v)); return cl(side * Math.min(K.lock, Math.atan((K.a + K.b) * K.mu * mu * G * 1.1 / (V * V)) + 0.09) + (v > 3 ? cl(bt * 0.7, -0.35, 0.35) * cl((Math.abs(bt) - 0.05) / 0.09, 0, 1) : 0), -K.lock, K.lock); }
/** one step. s: { vx, vy, r, axs }; pull: what the engine wants, m/s2 (+ on, - back); brake: m/s2, >= 0; hold: what holds it back or helps it whatever the tyres do (the air, the hill), m/s2 along it; hb: the handbrake; mu: 1 dry road, 0.72 wet, 0.6 grass.
    Gives back how much it slides, 0..1 */
export function tyreStep(K, s, { steer = 0, pull = 0, brake = 0, hold = 0, hb = false, mu = 1 }, dt) {
  const L = K.a + K.b, M = K.mu * mu, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; let slide = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.max(0.5, Math.abs(s.vx)), ax0 = cl(s.axs || 0, -9, 9), Nf = K.m * Math.max(0.8, G * K.b / L - ax0 * K.h / L), Nr = K.m * Math.max(0.8, G * K.a / L + ax0 * K.h / L), go = Math.sign(s.vx);
    const af = Math.atan2(s.vy + K.a * s.r, v) - steer * go * Math.min(1, Math.abs(s.vx) / 0.5), ar = Math.atan2(s.vy - K.b * s.r, v), P = pull * K.m, stop = Math.min(1, Math.abs(s.vx) / 0.25);
    let Ff = cl(P * K.drive, -0.8 * M * Nf, 0.8 * M * Nf), Fr = cl(P * (1 - K.drive), -0.8 * M * Nr, 0.8 * M * Nr); if (brake > 0) { Ff = -go * stop * Math.min(brake * K.m * 0.62, 0.97 * M * Nf); Fr = -go * stop * Math.min(brake * K.m * 0.38, 0.9 * M * Nr); } if (hb) Fr = -go * stop * M * Nr * 0.75;
    const cf = Math.sqrt(Math.max(0.05, 1 - (Ff / (M * Nf)) ** 2)), cr = Math.sqrt(Math.max(0.09, 1 - (Fr / (M * Nr)) ** 2)), Yf = -M * Nf * cf * Math.sin(K.C * Math.atan(K.Bf * af)), Yr = -K.rear * M * Nr * (hb ? 0.5 : cr) * Math.sin(K.C * Math.atan(K.Br * ar)), c = Math.cos(steer), S = Math.sin(steer);
    const ax = (Ff * c - Yf * S * (go || 1) * Math.min(1, Math.abs(s.vx) / 3) + Fr) / K.m + hold, ay = (Yf * c + Ff * S + Yr) / K.m, rd = (K.a * (Yf * c + Ff * S) - K.b * Yr) / K.Iz, bt = Math.abs(Math.atan2(s.vy, v)), vx = s.vx;
    s.vx += (ax + s.vy * s.r) * h; s.vy += (ay - vx * s.r) * h; s.r = (s.r + rd * h) * Math.exp(-(0.6 + 9 * Math.max(0, bt - 0.45)) * h); if ((brake > 0 || hb) && vx * s.vx < 0) s.vx = 0;
    // (at a walking pace a wheel only rolls where it points)
    const k = cl((Math.abs(s.vx) - 1.5) / 2.5, 0, 1); if (k < 1) { const rk = s.vx * Math.tan(steer) / L, q = 1 - Math.exp(-20 * h * (1 - k)); s.r += (rk - s.r) * q; s.vy += (rk * K.b - s.vy) * q; }
    s.axs = (s.axs || 0) + (ax - (s.axs || 0)) * (1 - Math.exp(-12 * h)); slide = Math.max(slide, k * Math.max(Math.abs(af), Math.abs(ar)), hb && Math.abs(s.vx) > 2 ? 0.3 : 0, brake > 0 && brake > 0.92 * M * G ? 0.2 * k : 0);
  }
  return cl((slide - 0.14) / 0.3, 0, 1);
}
