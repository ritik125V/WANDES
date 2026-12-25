// A move: one motion-capture clip over everything else (a punch, taking a blow, blacking out, a vault, an emote). One at a
// time. Which one is on, for how long, how much of the body it has; and for the blows, legs that go on walking under it.
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';

// the moves of the arms and chest: with the feet busy walking they take only what is above the hips
const UPPER = /^(punch|hit(Head|Body))/;
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _w = new THREE.Quaternion();

export const moves = { name: null, t: 0, w: 0, hold: false, legs: 1, at: 0 };
let acts = {}, layer = null;
export function bindMoves(a, l) { acts = a; layer = l; moves.name = null; moves.w = 0; moves.t = 0; moves.hold = false; moves.legs = 1; }
export const hasMove = name => !!acts['M_' + name];
// from/ts/len: where in the clip to start, how fast, how long (in seconds of play); hold: stay on the last frame
export function playMove(name, from = 0, ts = 1, len = null, hold = false, loop = false) {
  const a = acts['M_' + name]; if (!a) return 0;
  for (const k in acts) if (k.startsWith('M_') && k !== 'M_' + name) acts[k].stop();
  a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.play(); a.time = from; a.timeScale = ts;
  // (out of the pose the body is in, at the speed it is going: contact.js. A blow's arm is quick to its place; the legs and hips take their time to the stance)
  if (layer && !layer.moving) { const blow = UPPER.test(name); layer.carryOver(blow ? 0.2 : 0.3, 0, true, blow ? 1.7 : 1); moves.w = 1; }
  const l = len ?? (a.getClip().duration - from) / ts;
  moves.name = name; moves.t = l; moves.hold = hold; return l;
}
export function stopMove() { moves.t = 0; moves.hold = false; }
export function pauseMove(name) { const a = acts['M_' + name]; if (a && moves.name === name) a.paused = true; }   // (an emote held mid-way)
export const moveName = () => (moves.t > 0 || moves.hold ? moves.name : null);

// once a frame, before the mixer: in fast, out softly. ended(name): the body goes back to what it was doing. Returns how much of the legs it has
export function moveStep(dt, speed, ended) {
  if (!moves.name) { moves.legs = 1; return 0; }
  moves.t -= dt; const on = moves.t > 0 || moves.hold, a = acts['M_' + moves.name];
  if (!on && layer && !layer.moving && moves.w > 0.02) { ended?.(moves.name); layer.carryOver(0.36, 0, true); moves.w = 0; }   // (that plays on at once, the move's pose fades out of it)
  moves.w = lerp(moves.w, on ? 1 : 0, 1 - Math.exp(-(on ? 22 : 7) * dt));
  const want = layer && UPPER.test(moves.name) ? 1 - clamp((speed - 0.2) / 0.7, 0, 1) : 1; moves.legs = want;
  a?.setEffectiveWeight(moves.w * moves.legs);
  if (!on && moves.w < 0.01) { a?.stop(); moves.name = null; moves.w = 0; moves.legs = 1; }
  return moves.w * moves.legs;
}

// The clip read by itself (no mixer), for the bones above the hips: { chain: [hips' node, hips, spine], rest: [...] }
const reads = new Map();
function reader(clip, bones) {
  let R = reads.get(clip); if (R && R.bones === bones) return R;
  const by = new Map(); for (const t of clip.tracks) if (t.name.endsWith('.quaternion')) by.set(t.name.slice(0, -11), t.createInterpolant());
  const at = re => bones.find(b => re.test(b.name)), under = (b, top) => { for (let p = b; p; p = p.parent) if (p === top) return true; return false; };
  const spine = at(/^Bip01_Spine$/); if (!spine) return null;
  const chain = []; for (let p = spine; p && bones.includes(p); p = p.parent) chain.unshift([p, by.get(p.name)]);
  // (not the thighs: on this skeleton they hang from the spine)
  const legs = bones.filter(b => /_Thigh$/.test(b.name)), rest = bones.filter(b => b !== spine && under(b, spine) && !legs.some(l => under(b, l)) && by.has(b.name)).map(b => [b, by.get(b.name)]);
  R = { bones, spine, chain, rest, legs }; reads.set(clip, R); return R;
}
const read = (i, t, q) => q.fromArray(i.evaluate(t));
// after the mixer: the blow's chest, arms and head over the walking legs. The chest faces as it does in the clip, whichever way the hips swing
export function moveOver() {
  const k = moves.w * (1 - moves.legs); if (k < 0.01 || !layer) return;
  const a = acts['M_' + moves.name], R = a && reader(a.getClip(), layer.bones); if (!R) return; const t = a.time;
  const legs = R.legs.map(l => l.parent === R.spine ? l.getWorldQuaternion(new THREE.Quaternion()) : null), root = layer.root;
  // where the clip has the spine, in the body's own space; then the same place reached from the hips as they are now
  _w.identity(); for (const [b, i] of R.chain) _w.multiply(i ? read(i, t, _q) : b.quaternion);
  root.updateMatrixWorld(true); root.getWorldQuaternion(_q2).multiply(_w); R.spine.parent.getWorldQuaternion(_q).invert().multiply(_q2);
  R.spine.quaternion.slerp(_q, 0.75 * k);
  for (const [b, i] of R.rest) b.quaternion.slerp(read(i, t, _q), k);
  R.spine.updateMatrixWorld(true);
  R.legs.forEach((l, n) => { if (legs[n]) { l.parent.getWorldQuaternion(_q).invert(); l.quaternion.copy(_q.multiply(legs[n])); l.updateMatrixWorld(true); } });
}
