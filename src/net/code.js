// A room's code: six letters and numbers, none that are mistaken for another (no 0 or O, no 1, I or L).
/** what somebody typed or pasted (a code, or a whole invitation link) as a code */
export const normCode = raw => { const s = String(raw || ''), link = s.match(/[?&]room=([A-Za-z0-9]+)/); return (link ? link[1] : s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); };
/** the link that opens the game at this room */
export const inviteLink = (code, here) => { const u = new URL(here); u.search = '?room=' + code; u.hash = ''; return u.href; };

const num = v => typeof v === 'number' && Number.isFinite(v), nums = (a, n) => Array.isArray(a) && a.length === n && a.every(num);
/** is this a friend's state that can be shown? (It comes from another computer: nothing in it is taken on trust.) */
export const okState = s => !!s && num(s.t) && nums(s.p, 3) && num(s.yaw) && num(s.sp) && typeof s.m === 'string' && (s.js === undefined || nums(s.js, 8)) && (s.j === undefined || Number.isInteger(s.j)) && (s.ga === undefined || nums(s.ga, 2));

/** How far in the past to show a friend: no more than their updates need. Fed the time between two updates and how early or
 *  late the last one came (s), it answers the delay (s): short on a steady link, longer on a rough one. */
export class Pace {
  constructor() { this.gap = 0.06; this.jit = 0.015; this.delay = 0.11; }
  got(gap, late) { if (gap > 0 && gap < 0.4) this.gap += (gap - this.gap) * 0.1; const j = Math.min(0.2, Math.abs(late)); this.jit += (j - this.jit) * (j > this.jit ? 0.2 : 0.03); }
  tick(dt) { const want = Math.min(0.4, Math.max(0.05, this.gap * 1.1 + this.jit * 2)); this.delay += (want - this.delay) * (1 - Math.exp(-(want > this.delay ? 4 : 0.7) * dt)); return this.delay; }
}
