// What is shared of the valley when friends play together. Everybody has the same people and animals, made by the same dice; each
// of them (a group of people, an animal) is moved by one player's game at a time, its owner: the nearest one. The others show it
// where the owner says it is (net/life.js sends and hears that). Alone in the game everything is yours, and none of this is felt.
//   nid    what it is called in everybody's game; without one it is nobody else's business
//   own    whose it is; claim: how often it has changed hands (the higher one is right)
export const share = { on: false, me: '', now: 0, ev: null, day: 0 };   // (ev(m): tell the others, surely; day: how many days the room's count is ahead of yours)
/** is it for this game to move? */
export const mine = e => !share.on || e.nid == null || e.own === share.me;
/** it is mine now: struck, spoken to, tamed */
export function claim(e, n = 1) { if (share.on && e && e.nid != null && e.own !== share.me) { e.own = share.me; e.claim = (e.claim || 0) + n; e.hold = 0; } }
/** may a word from `from` about it be believed? c: their claim. It becomes theirs if so */
export function yields(e, from, c, hold) {
  if (e.own !== from && !(c > (e.claim || 0) || (c === (e.claim || 0) && from < (e.own || '~')))) return false;
  e.own = from; e.claim = c; e.hold = hold; return true;
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** one that another game moves: on towards where it is said to be, at the pace it is said to go */
export function follow(o, dt) {
  const n = o.net, age = Math.min(share.now - n.at, 0.4), x = n.x + Math.sin(n.yaw) * n.sp * age, z = n.z + Math.cos(n.yaw) * n.sp * age, d = Math.hypot(x - o.pos.x, z - o.pos.z), k = d > 7 ? 1 : 1 - Math.exp(-9 * dt);
  o.pos.x += (x - o.pos.x) * k; o.pos.z += (z - o.pos.z) * k; o.pos.y += (n.y - o.pos.y) * k; o.yaw += wrap(n.yaw - o.yaw) * k; o.speed = n.sp;
}
