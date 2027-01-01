// Down the telescope of the hunting rifle. What you see through it is never still: the chest rises and falls, the heart beats in the cheek on the stock, the arms
// tire; less when you crouch, less again with the rifle rested in cover, much more after a run. Hold the breath and it nearly stops, for as long as there is air;
// then it has to come, all at once. The eye must lie right behind the glass, or a black edge comes in from one side: as you swing, and when the shot kicks.
// The ring of the eyepiece turns the power from three to sixteen. The marks are mils (one is a metre at a thousand); those under the middle are the drop at so many hundred metres.
// And the ball itself: it takes its time, and falls on the way. (guns.js fires it. This is pure, but for what it draws.)
import { clamp } from '../core/math.js';
const TAN = Math.tan(27.5 * Math.PI / 180), R = Math.random;
/** x, y: how far off the middle the barrel lies just now, rad; roll; air: what is in the lungs, 0 to 1 */
export const lens = { on: false, zoom: 5, want: 5, air: 1, held: false, gasp: 0, x: 0, y: 0, roll: 0, eye: 0, heart: 62, beat: 0, t: 0, calm: 1 };
export const LEAST = 3, MOST = 16;
export const scopeFov = (z = lens.zoom) => 2 * Math.atan(TAN / z) * 180 / Math.PI;
/** how much slower the view turns: as the picture is larger */
export const scopeSlow = () => 1.12 / lens.zoom;
export function turnRing(s) { const was = lens.want; lens.want = clamp(lens.want * (s < 0 ? 1.25 : 0.8), LEAST, MOST); return Math.abs(lens.want - was) > 0.01; }

/* ---- the ball in the air ---- */
/** v0: m/s at the muzzle; drag: of its speed lost a metre; zero: m, where it crosses the middle of the glass */
export const BALL = { v0: 820, drag: 0.0006, zero: 200, g: 9.8 };
export const timeTo = (m, B = BALL) => (Math.exp(B.drag * m) - 1) / (B.drag * B.v0);
/** one step of its way: p and v change; the metres gone */
export function flyBall(p, v, dt) { const sp = Math.hypot(v.x, v.y, v.z), k = Math.exp(-BALL.drag * sp * dt), x = v.x * dt, z = v.z * dt, y = v.y * dt - 0.5 * BALL.g * dt * dt; p.x += x; p.y += y; p.z += z; v.x *= k; v.z *= k; v.y = v.y * k - BALL.g * dt; return Math.hypot(x, y, z); }
// (how far it has fallen at each ten metres, from a barrel held level: flown once)
const FALL = (() => { const L = [0], p = { x: 0, y: 0, z: 0 }, v = { x: 0, y: 0, z: BALL.v0 }; while (L.length < 101) { const z = p.z, y = p.y; flyBall(p, v, 0.002); while (L.length * 10 <= p.z) { const q = L.length * 10; L.push(-(y + (p.y - y) * (q - z) / (p.z - z))); } } return L; })();
const fall = m => { const i = Math.min(99, Math.floor(m / 10)), k = m / 10 - i; return FALL[i] + (FALL[i + 1] - FALL[i]) * k; };
export const RISE = fall(BALL.zero) / BALL.zero;   // rad: how far up the barrel looks past the line of sight
/** how far under the middle of the glass it strikes at m metres, in mils */
export const dropAt = m => (fall(m) / m - RISE) * 1000;

/* ---- the one behind it ---- */
let phase = 0, kx = 0, ky = 0, kr = 0, vx = 0, vy = 0, sinceShot = 9, exX = 0, exY = 0, lastYaw = null, lastPitch = 0, sigh = 0;
export const cues = { breath: null, heart: null };   // (breath('hold' | 'out' | 'gasp', how hard), heart(how loud): the sounds)
/** the shot: thrown up and back; then the bolt is worked */
export function kickScope() { vy += 0.155; vx += (R() - 0.35) * 0.05; kr += (R() - 0.4) * 0.05; sinceShot = 0; exY = -0.5; exX = (R() - 0.5) * 0.5; lens.eye = Math.min(lens.eye, 0.5); }
/** run: 0 rested to 1 spent; low: how far crouched; rest: the rifle lies on something; hold: the breath is held; cycling: the bolt is being worked, 0 to 1 */
export function breathe(dt, { on, run = 0, low = 0, rest = false, hold = false, moving = 0, yaw = 0, pitch = 0 }) {
  lens.t += dt; sinceShot += dt; const t = lens.t; if (on && !lens.on) { lens.eye = 0.12; exX = (R() - 0.5) * 0.9; exY = (R() - 0.5) * 0.7; lastYaw = null; } lens.on = on; lens.zoom += (lens.want - lens.zoom) * (1 - Math.exp(-11 * dt));
  lens.gasp = Math.max(0, lens.gasp - dt); const may = on && hold && lens.gasp <= 0 && (lens.held || lens.air > 0.2);
  if (may && !lens.held) { lens.held = true; cues.breath?.('hold', 0.5); } if (!may && lens.held) { lens.held = false; cues.breath?.('out', 0.4 + 0.5 * (1 - lens.air)); }
  if (lens.held) { lens.air = Math.max(0, lens.air - dt / (7 - 3.5 * run)); if (lens.air <= 0) { lens.held = false; lens.gasp = 2.6; cues.breath?.('gasp', 1); } } else lens.air = Math.min(1, lens.air + dt / (lens.gasp > 0 ? 9 : 5 + 4 * run));
  const calm = lens.held ? 0.07 + 0.35 * Math.max(0, 0.3 - lens.air) / 0.3 : 1 + (lens.gasp > 0 ? 1.3 * Math.min(1, lens.gasp) : 0); lens.calm += (calm - lens.calm) * (1 - Math.exp(-(calm < lens.calm ? 5 : 3) * dt));
  const by = (1 - 0.45 * low) * (rest ? 0.5 : 1), e = 1 + 2 * run; phase += dt * (lens.held ? 0.03 : (0.24 + 0.4 * run + (lens.gasp > 0 ? 0.35 : 0))) * 6.283; if (!lens.held && Math.floor(phase / 6.283) !== sigh) { sigh = Math.floor(phase / 6.283); if (on && run > 0.3) cues.breath?.('out', 0.25 + 0.5 * run); }
  // the heart: quicker after a run, and with the breath held it is what is left
  lens.heart += ((62 + 70 * run + (lens.held ? 16 * (1 - lens.air) : 0)) - lens.heart) * (1 - Math.exp(-0.6 * dt)); lens.beat += dt * lens.heart / 60; if (lens.beat >= 1) { lens.beat %= 1; if (on && (lens.held || run > 0.4)) cues.heart?.(lens.held ? 0.3 + 0.6 * (1 - lens.air) : 0.3 * run); } const pulse = Math.exp(-lens.beat * 9) * Math.sin(Math.min(1, lens.beat * 14) * 1.57) * (0.13 + 0.17 * run);
  // in mils: the chest, the slow wander of the arms, a tremble, the pulse
  const c = lens.calm * by * e, slow = (0.35 + 0.65 * Math.min(1, lens.calm)) * by * e, bre = Math.sin(phase) + 0.25 * Math.sin(phase * 2 + 0.6);
  const mx = Math.sin(phase * 0.5 + 0.9) * 0.55 * c + (Math.sin(t * 0.83) * 0.4 + Math.sin(t * 1.37 + 2) * 0.28 + Math.sin(t * 2.9 + 1) * 0.09) * slow * 0.8 + Math.sin(t * 43) * 0.022 * e, my = bre * 1.0 * c + (Math.sin(t * 0.61 + 4) * 0.34 + Math.sin(t * 1.71) * 0.22 + Math.sin(t * 3.3) * 0.08) * slow * 0.8 + pulse * by + Math.sin(t * 39 + 1) * 0.022 * e;
  // the kick: a spring that throws it up and lets it down nearly where it was; then the hand on the bolt
  for (let n = Math.ceil(dt / 0.01), h = dt / n; n-- > 0;) { vx += (-kx * 70 - vx * 11) * h; vy += (-ky * 70 - vy * 11) * h; kx += vx * h; ky += vy * h; } kr *= Math.exp(-5 * dt);
  const b = sinceShot > 0.42 && sinceShot < 1.35 ? (sinceShot - 0.42) / 0.93 : 0, bolt = Math.sin(b * Math.PI), jerk = bolt * (Math.sin(b * 25) * 0.5 + Math.sin(b * 11) * 0.5);
  lens.x = mx * 1e-3 + kx + jerk * 0.0042; lens.y = my * 1e-3 + ky - bolt * 0.007 + jerk * 0.0022; lens.roll = kr + bolt * 0.045 + Math.sin(t * 0.5) * 0.003;
  // the eye behind the glass: late when it swings, off it when it kicks
  if (lastYaw != null && dt > 0) { const z = lens.zoom * 0.5; exX += clamp((yaw - lastYaw) * z, -0.3, 0.3); exY += clamp((pitch - lastPitch) * z, -0.3, 0.3); } lastYaw = yaw; lastPitch = pitch; const back = Math.exp(-4.5 * dt); exX = clamp(exX * back, -0.9, 0.9); exY = clamp(exY * back, -0.9, 0.9); const want = on ? 1 - 0.3 * moving : 0; lens.eye += (want - lens.eye) * (1 - Math.exp(-5.5 * dt)); lens.ex = exX + mx * 0.016 + bolt * 0.12; lens.ey = exY + my * 0.014 - bolt * 0.1;
}

/* ---- what is drawn of it ---- */
let E = null, size = '';
const line = (x1, y1, x2, y2, c = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c}"/>`;
function build(host) {
  const tube = host.querySelector('.tube'); if (!tube) return null; let fine = '', five = ''; for (let m = 1; m <= 18; m++) { const big = m % 5 === 0, h = big ? 0.75 : 0.36; if (big) five += line(m, -h, m, h) + line(-m, -h, -m, h) + line(-h, -m, h, -m); else fine += line(m, -h, m, h) + line(-m, -h, -m, h) + line(-h, -m, h, -m); }
  let drop = ''; for (let m = 300; m <= 700; m += 100) { const y = dropAt(m), w = 1.5 - (m - 300) / 500; drop += line(-w, y, w, y) + `<text x="${w + 0.35}" y="${y + 0.36}">${m / 100}</text>`; }
  tube.innerHTML = `<div class="shade"></div><svg viewBox="0 0 1000 1000"><defs><radialGradient id="scGlass" cx=".5" cy=".5" r=".5"><stop offset=".74" stop-color="#0b1420" stop-opacity="0"/><stop offset=".9" stop-color="#0a0d14" stop-opacity=".3"/><stop offset=".965" stop-color="#05060a" stop-opacity=".86"/><stop offset="1" stop-color="#000"/></radialGradient><radialGradient id="scSheen" cx=".3" cy=".2" r=".75"><stop offset="0" stop-color="#8fa4ff" stop-opacity=".1"/><stop offset=".55" stop-color="#8fa4ff" stop-opacity="0"/></radialGradient><linearGradient id="scRim" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#6b7078"/><stop offset=".3" stop-color="#15171a"/><stop offset=".6" stop-color="#2c2f34"/><stop offset="1" stop-color="#08090a"/></linearGradient></defs>
  <circle cx="500" cy="500" r="474" fill="url(#scSheen)"/><circle cx="500" cy="500" r="476" fill="url(#scGlass)"/><g transform="translate(500 500)" class="wires"><g class="mil"><path d="M-400 0H400M0 -400V400"/><g class="fine">${fine}</g>${five}<g class="drop">${drop}</g><path class="post" d="M-400 0H-20M20 0H400M0 400V${Math.max(20, dropAt(700) + 3).toFixed(1)}"/></g></g>
  <circle cx="500" cy="500" r="484" fill="none" stroke="url(#scRim)" stroke-width="20"/><circle cx="500" cy="500" r="474.500" fill="none" stroke="#000" stroke-width="3"/><circle cx="500" cy="500" r="495" fill="none" stroke="#000" stroke-width="8"/></svg><div class="lung" role="img" aria-label="Breath"><i></i></div><div class="power"></div>`;
  return { shade: tube.querySelector('.shade'), svg: tube.querySelector('svg'), mil: tube.querySelector('.mil'), fine: tube.querySelector('.fine'), lung: tube.querySelector('.lung'), bar: tube.querySelector('.lung i'), power: tube.querySelector('.power') };
}
export function drawScope(host) {
  E ||= build(host); if (!E || !lens.on) return; const w = innerWidth, h = innerHeight, least = Math.min(w, h), most = Math.hypot(w, h);
  if (size !== w + 'x' + h) { size = w + 'x' + h; const r = 0.476 * least / (most * 1.25) * 100; E.shade.style.background = `radial-gradient(circle closest-side,transparent ${r * 0.84}%,rgba(0,0,0,.55) ${r * 0.94}%,#000 ${r * 1.02}%)`; E.k = most * 2.5 / 400; }
  // (the nearer the eye comes, the wider what it sees; the edge in front of everything, the wires steady in the glass)
  const e = lens.eye, open = 0.3 + 0.78 * e; E.shade.style.transform = `translate(-50%,-50%) translate(${(lens.ex * least * 0.3).toFixed(1)}px,${(-lens.ey * least * 0.3).toFixed(1)}px) scale(${(E.k * open).toFixed(3)})`; E.svg.style.transform = `translate(-50%,-50%) rotate(${(-lens.roll * 0).toFixed(3)}rad)`;
  const unit = h / least * 1000 / (2 * TAN / lens.zoom) * 1e-3, z = unit.toFixed(2); if (E.z !== z) { E.z = z; E.mil.setAttribute('transform', `scale(${z})`); E.fine.style.opacity = clamp((unit - 4) / 4, 0, 1); E.power.textContent = lens.zoom.toFixed(lens.zoom < 9.95 ? 1 : 0) + ' \u00d7'; }
  const a = lens.air.toFixed(2); if (E.a !== a) { E.a = a; E.bar.style.transform = `scaleX(${a})`; E.lung.classList.toggle('full', lens.air > 0.985); E.lung.classList.toggle('low', lens.air < 0.3 || lens.gasp > 0); }
}
