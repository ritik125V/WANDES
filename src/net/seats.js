// Seats shared between players: two on a bench, four in a jeep (the driver and three more), two on a horse
// (the rider and one behind). Who holds which seat travels in each player's state; a seat already held by a
// friend is not offered. If two players take the same seat in the same moment, the one whose id sorts first
// keeps it and the other moves to a free seat, or stands, or gets down.
//
// Riding along (in a friend's jeep, behind a friend on their horse) the wanderer is carried: player.carry
// says where the seat is this frame, and player.js poses the body on it.
import * as THREE from 'three';
import { net } from './multiplayer.js';
import { player, standUp, sitDown } from '../player/player.js';
import { jeeps, SEATS, stepOut, leaveJeep } from '../world/jeeps.js';
import { rearSeat } from '../world/animals.js';
import { town } from '../world/town.js';
import { hAt } from '../world/data.js';
import { inView } from '../core/facing.js';
import { trainSeat, moveTrains, trainPrompt, trainOut, railway } from '../world/railway.js';
import { cam } from '../player/player.js';

export const seats = { prompt: '', onToast: null, two: null };   // (two(): somebody will want the other half of the bench)
const toast = t => seats.onToast?.(t);
const inRoom = () => net.state === 'host' || net.state === 'guest';
const SPOT = 0.42;   // either half of a bench, from its middle

/* ---------- who holds what ---------- */
// a seat's key: j<jeep>:<seat> (seat 0 is the driver), b<bench>:<half>, h<rider id> (behind that rider)
export const claimOf = s => !s ? null : s.m === 'drive' ? `j${s.j}:0` : s.m === 'jeep' ? `j${s.j}:${s.st}` : s.m === 'pillion' ? `h${s.on}` : s.m === 'sit' && s.si != null ? `b${s.si}:${s.sp}` : null;
export function myClaim() {
  if (player.drive?.plane) return null; if (player.drive) return `j${jeeps.list.indexOf(player.drive)}:0`;
  const c = player.carry;
  if (c?.kind === 'jeep') return `j${c.j}:${c.st}`;
  if (c?.kind === 'pillion') return `h${c.on}`;
  if (player.sit?.si != null && player.sit.sp != null) return `b${player.sit.si}:${player.sit.sp}`;
  return null;
}
function holder(key) { if (!inRoom()) return null; for (const r of net.remotes.values()) if (claimOf(r.latest) === key) return r; return null; }

/* ---------- benches ---------- */
export const spotPos = (seat, sp) => { const o = sp === 1 ? -SPOT : sp === 0 ? SPOT : 0; return { x: seat.x + Math.cos(seat.yaw) * o, z: seat.z - Math.sin(seat.yaw) * o }; };
// the seat to sit on at this bench: alone in the game, the middle; in a room, the nearer free half (or null: full)
export function benchSeat(seat) {
  const si = town.seats.indexOf(seat);
  if (!inRoom() && !seats.two?.()) return { ...seat, si, sp: null };
  const free = [0, 1].filter(sp => !holder(`b${si}:${sp}`));
  if (!free.length) return null;
  const d = sp => { const p = spotPos(seat, sp); return Math.hypot(p.x - player.pos.x, p.z - player.pos.z); };
  free.sort((a, b) => d(a) - d(b));
  const p = spotPos(seat, free[0]);
  return { ...seat, x: p.x, z: p.z, si, sp: free[0] };
}

/* ---------- jeeps ---------- */
function freeJeepSeat(i, from = 1) { if (jeeps.list[i]?.tank) return -1; for (let st = from; st < (jeeps.list[i]?.cart ? 2 : 4); st++) if (!holder(`j${i}:${st}`)) return st; return -1; }
function boardJeep(j, st) {
  player.carry = { kind: 'jeep', j: jeeps.list.indexOf(j), st, seat: new THREE.Vector3(), quat: new THREE.Quaternion(), speed: 0 };
  place();
}
// E at a jeep a friend is driving
jeeps.board = j => { const st = freeJeepSeat(jeeps.list.indexOf(j)); if (st < 0) return false; boardJeep(j, st); toast(st === 1 ? 'You sit beside the driver. F to get out' : 'You climb into the back. F to get out'); return true; };
jeeps.boardPrompt = j => { const i = jeeps.list.indexOf(j); if (freeJeepSeat(i) < 0) return ''; const d = j.remote && net.remotes.get(j.remote); return 'Get in beside ' + (d?.name || 'the driver'); };

/* ---------- behind a rider ---------- */
function nearRider() {
  let best = null, bd = 3;
  for (const r of net.remotes.values()) {
    if (r.mode !== 'ride' || !r.horse) continue;
    const d = Math.hypot(r.horse.a.pos.x - player.pos.x, r.horse.a.pos.z - player.pos.z);
    if (d < bd && !holder(`h${r.id}`) && inView(r.horse.a.pos.x, r.horse.a.pos.z)) { bd = d; best = r; }
  }
  return best;
}

/* ---------- each frame (before the player moves) ---------- */
function place() {
  const c = player.carry; if (!c) return true; if (c.kind === 'train') { moveTrains(); return railway.ready && trainSeat(player, cam); }   // (a seat in the train: railway.js)
  if (c.kind === 'jeep') {
    const J = jeeps.list[c.j]; if (!J) return false;
    J.body.updateMatrixWorld(true);
    c.seat.copy(SEATS[c.st] || SEATS[0]).applyMatrix4(J.body.matrixWorld); J.body.getWorldQuaternion(c.quat);
    player.pos.set(J.pos.x, J.pos.y, J.pos.z); player.yaw = J.yaw; c.speed = Math.abs(J.speed);
    return true;
  }
  const r = net.remotes.get(c.on), H = r?.mode === 'ride' && r.horse?.a;
  if (!H) return false;
  c.seat ||= new THREE.Vector3(); rearSeat(H, c.seat); c.yaw = H.yaw; c.pitch = H.rp ?? H.pitch;
  player.pos.set(H.pos.x, H.pos.y, H.pos.z); player.yaw = H.yaw; c.speed = Math.abs(r.speed);
  return true;
}
export function seatsTick() {
  // the horse went (the rider got down, or left the room): down with them
  if (player.carry && (!place() || (player.carry.kind === 'pillion' && !inRoom()))) {
    const name = net.remotes.get(player.carry.on)?.name; leaveCarry(true); toast((name || 'Your friend') + ' got down from the horse');
  }
  // two of us took the same seat at once: the lower id keeps it
  const k = myClaim(), r = k && holder(k);
  if (r && r.id < net.myId) bumped(k, r.name);
  // what E would do here (riding behind a friend; jeeps and benches give their own prompts)
  seats.prompt = '';
  if (!player.mount && !player.drive && !player.sit && !player.carry && inRoom()) { const n = nearRider(); if (n) seats.prompt = n.speed > 1.5 ? '' : 'Ride behind ' + n.name; }
}
function bumped(k, name) {
  const msg = (name || 'A friend') + ' took that seat';
  if (k[0] === 'j') {
    const i = +k.slice(1, k.indexOf(':')), j = jeeps.list[i];
    if (player.drive) leaveJeep(player); else player.carry = null;
    const st = freeJeepSeat(i); if (j && st >= 0) { boardJeep(j, st); toast(msg + '. You moved over.'); } else { toast(msg + '. The jeep is full.'); }
  } else if (k[0] === 'b') {
    const s = player.sit, seat = town.seats[s.si], other = 1 - s.sp;
    if (seat && !holder(`b${s.si}:${other}`)) { const p = spotPos(seat, other); sitDown({ ...seat, x: p.x, z: p.z, si: s.si, sp: other }); toast(msg + '. You moved along the bench.'); }
    else { standUp(); toast(msg + '.'); }
  } else { leaveCarry(true); toast(msg + '.'); }
}

/* ---------- E ---------- */
export function seatsInteract() {
  if (seats.prompt.startsWith('Ride behind')) { const r = nearRider(); if (!r) return false; player.carry = { kind: 'pillion', on: r.id, seat: new THREE.Vector3(), yaw: 0, pitch: 0, speed: 0 }; place(); toast('Holding on behind ' + r.name + '. E to get down'); return true; }
  return false;
}
export function carryPrompt() { const c = player.carry; if (!c) return ''; if (c.kind === 'train') return trainPrompt(c); return c.speed > 1.5 ? '' : c.kind === 'jeep' ? 'Get out of the jeep' : 'Get down from the horse'; }
export function leaveCarry(force) {
  const c = player.carry; if (!c) return false; if (c.kind === 'train') { const o = trainOut(c); if (!o && !force) return true; player.carry = null; cam.fpv = !!c.fpv; if (o) { player.pos.set(o.x, o.y, o.z); player.yaw = o.yaw; } player.speed = player.vy = 0; return true; }
  if (!force && c.speed > 1.5) { toast(c.kind === 'jeep' ? 'Wait for the jeep to stop' : 'Wait for the horse to slow to a walk'); return true; }
  let x = player.pos.x, z = player.pos.z;
  if (c.kind === 'jeep') { const j = jeeps.list[c.j]; if (j) [x, z] = stepOut(j, c.st); }
  else { const y = c.yaw || player.yaw; x = player.pos.x - Math.cos(y) * 1.2; z = player.pos.z + Math.sin(y) * 1.2; }   // (down on the other side from the rider)
  player.carry = null; player.pos.set(x, hAt(x, z), z); player.speed = 0; player.vy = 0;
  return true;
}
