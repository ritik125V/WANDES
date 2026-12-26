// Who calls out, and when. By day nine in ten of the animals have a voice; after dark they sleep, all but one or two in a
// hundred, and not the same ones two nights running. A herd has a lead: one beast that calls again and again from where it stands,
// answered now and then by another, so that a call can be followed to the one that made it. (No sound in here: it can be tested.)
import { sm } from '../core/math.js';
export const BY_DAY = 0.9, BY_NIGHT = 0.015;
/** 0 at night .. 1 by day; waking takes from about 5 to 7, settling from 18.5 to 20.5 */
export const waking = tod => sm(5, 7, tod) * (1 - sm(18.5, 20.5, tod));
export const share = tod => BY_NIGHT + (BY_DAY - BY_NIGHT) * waking(tod);
/** each animal's own number, 0..1; another one on another night (n: the day's number) */
export function lot(id, n = 0) { let a = (id * 374761393 + n * 668265263) | 0; a = Math.imul(a ^ (a >>> 13), 1274126177); a = Math.imul(a ^ (a >>> 16), 2246822519); return ((a ^ (a >>> 15)) >>> 0) / 4294967296; }
export const hasVoice = (id, tod, n = 0) => lot(id, n) < share(tod);
// seconds between a group's calls [least, and as much again as], and how far off (m) one is worth making
const GAP = { sheep: [5, 7], goat: [5, 7], yak: [10, 14], horse: [16, 26], dog: [28, 50] }, FAR = { sheep: 95, goat: 95, yak: 95, horse: 150, dog: 130 };
/** one group for dt seconds: the member that calls now, or null. u: { kind, members: [{ id, pos }] }, its own state is kept in it */
export function turn(u, dt, tod, night, at, dice = Math.random) {
  u.callT = (u.callT ?? dice() * 9) - dt; u.leadT = (u.leadT ?? 0) - dt; if (u.callT > 0) return null;
  const [a, b] = GAP[u.kind]; u.callT = (a + dice() * b) * (waking(tod) < 0.3 ? 3 : 1);
  const up = u.members.filter(m => !m.gone && hasVoice(m.id, tod, night)); if (!up.length) { u.lead = null; return null; }
  if (!u.lead || u.leadT <= 0 || !up.includes(u.lead)) { u.lead = up[dice() * up.length | 0]; u.leadT = 35 + dice() * 45; }
  const m = dice() < 0.78 ? u.lead : up[dice() * up.length | 0]; return Math.hypot(m.pos.x - at.x, m.pos.z - at.z) < FAR[u.kind] ? m : null;
}
