// The third-person camera's arm: it never ends inside a wall, a hill, a rock, a jeep or a horse. A small ball is moved
// from the wanderer's head out to where the camera wants to be, through the game's own colliders, and the camera stops
// where the ball would touch. In at once (one frame inside a wall is already seen), out again slowly.
// Posts, rails and tree trunks do not pull it in: they pass across the view in a moment, and a camera that jumped for
// each of them would never be still in a forest; it is only kept out of the trunk itself at the end of the arm.
import { hAt } from '../world/data.js';
import { treeColliders, rockCollide } from '../world/flora.js';
import { houses, houseCollide } from '../world/houses.js';
import { townInside } from '../world/town.js';
import { jeepCollide } from '../world/jeeps.js';
import { bodySources } from './bodies.js';
import { sweep, overGround } from './arm.js';

const _p = { x: 0, y: 0, z: 0 };
let hit = false, bx = 0, by = 0, bz = 0;
const nearBody = (x, z, r) => { if (r > 0.36 && (bx - x) ** 2 + (bz - z) ** 2 < (r + 0.15) ** 2 && by < hAt(x, z) + 1.9) hit = true; };
function solidAt(x, y, z, r, ownJeep) {
  if (townInside(x, y, z, r)) return true;
  _p.x = x; _p.y = y; _p.z = z;
  rockCollide(_p, r, 0); if (!ownJeep) jeepCollide(_p, r);
  if (houses.inside < 0.5) houseCollide(_p, r);   // (indoors the room itself holds it: houseCamera)
  if (Math.abs(_p.x - x) + Math.abs(_p.z - z) > 1e-3) return true;
  hit = false; bx = x; by = y; bz = z; for (const src of bodySources) src(x, z, nearBody); return hit;
}
const arm = { len: -1, lift: 0 };
export const cutArm = () => { arm.len = -1; arm.lift = 0; };   // (a teleport: nothing to ease from)
export const armLength = () => arm.len;
// Puts `pos` at the camera's place for a head at tgt. ownJeep: sitting in one, it is not in the way.
export function placeCamera(pos, tgt, yaw, pitch, dist, dt, ownJeep) {
  const sx = Math.sin(yaw), sz = Math.cos(yaw);
  const up = overGround(tgt.x, tgt.y, tgt.z, sx, sz, pitch, dist, hAt) - pitch;
  arm.lift = arm.len < 0 || up > arm.lift ? arm.lift + (up - arm.lift) * (arm.len < 0 ? 1 : 1 - Math.exp(-12 * dt)) : arm.lift + (up - arm.lift) * (1 - Math.exp(-3 * dt));
  const p = pitch + arm.lift, cp = Math.cos(p), dy = Math.sin(p);
  const free = sweep(tgt.x, tgt.y, tgt.z, sx * cp, dy, sz * cp, dist, (x, y, z, r) => solidAt(x, y, z, r, ownJeep));
  arm.len = arm.len < 0 || free < arm.len ? free : arm.len + (free - arm.len) * (1 - Math.exp(-3.5 * dt));
  pos.set(tgt.x + sx * cp * arm.len, tgt.y + dy * arm.len, tgt.z + sz * cp * arm.len);
  if (arm.len > 1) { _p.x = pos.x; _p.y = pos.y; _p.z = pos.z; treeColliders(_p, 0.3); if (!townInside(_p.x, pos.y, _p.z, 0.1)) { pos.x = _p.x; pos.z = _p.z; } }
  const g = hAt(pos.x, pos.z) + 0.3; if (pos.y < g) pos.y = g;
  return arm.len;
}
