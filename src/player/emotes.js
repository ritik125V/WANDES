// Emotes and holding hands.
// X opens the emote wheel (ui/emoteWheel.js): a wave, a bow, a dance, going down on one knee... (motion capture from moves.glb; any
// not downloaded yet are left out). Walking off ends one. Friends in a room see them.
// Holding hands (in a room): with a friend close by, "Hold hands" holds yours out; they press Y to take it. Then
// each of you reaches for the other's hand, and walking more than a couple of metres apart lets go.
import { player, hooks, playMove, stopMove, hasMove, pauseMove } from './player.js';
import { EMOTES } from './emoteData.js';
export { EMOTES };
import { together, lanaHand, handsMeet } from '../world/together.js';
import { handPose, sideOf } from '../world/fight.js';
import { handLink } from '../net/remote.js';
import { openEmoteWheel, emoteWheel } from '../ui/emoteWheel.js';
import { net, sendHand } from '../net/multiplayer.js';

const HAND_NEAR = 3, HAND_APART = 2.6;
let seq = 0, offer = null;   // offer: a friend's hand held out to you { id, name, t }
const ui = { toast: null };
export const emoteUi = ui;

export function playEmote(id) {
  const E = EMOTES.find(e => e.id === id); if (!E || !hasMove(id) || !canEmote()) return false;
  if (player.hand && E.id !== 'emWave') letGo(true);
  const len = playMove(id, 0, 1, undefined, !!(E.hold || E.loop), !!E.loop);
  player.emote = { name: id, seq: ++seq };
  const my = seq;
  if (E.holdAt) setTimeout(() => { if (player.emote?.seq === my) pauseMove(id); }, E.holdAt * 1000);
  if (!E.loop && !E.hold) setTimeout(() => { if (player.emote?.seq === my) player.emote = null; }, (len > 0 ? len : 4) * 1000);
  return true;
}
const canEmote = () => !(player.thrown || player.carry || player.drive || player.mount || player.sit || player.swimming || player.knockedOut || player.vault || player.busy);
export function endEmote() { if (player.emote) { player.emote = null; stopMove(); } }

/* ---------- holding hands ---------- */
const friends = () => [...net.remotes.values()].filter(r => r.snaps.length && r.mode !== 'drive' && r.mode !== 'ride');
function nearestFriend(max) { let best = null, bd = max; for (const r of friends()) { const d = Math.hypot(r.pos.x - player.pos.x, r.pos.z - player.pos.z); if (d < bd) { bd = d; best = r; } } return best; }
export function offerHand() {
  const r = nearestFriend(HAND_NEAR); if (!r) { ui.toast?.('Stand next to a friend to hold hands'); return; }
  sendHand(r.id, 'offer'); ui.toast?.(`You hold out your hand to ${r.name}`);
}
/** Y in a room: a hand that a friend holds out to you (Lana's is on her own wheel); false: there is none, and Y is the vision */
export function takeHand() {
  if (!offer || performance.now() - offer.t > 12000) return false;
  const r = net.remotes.get(offer.id); offer = null;
  if (!r || Math.hypot(r.pos.x - player.pos.x, r.pos.z - player.pos.z) > HAND_NEAR + 1) { ui.toast?.('Too far away to take their hand'); return true; }
  endEmote(); player.hand = { id: r.id }; sendHand(r.id, 'take'); ui.toast?.(`Holding hands with ${r.name}`); return true;
}
function letGo(tell) { if (!player.hand) return; if (tell) sendHand(player.hand.id, 'drop'); player.hand = null; }
net.onHand = m => {
  const r = net.remotes.get(m.by); if (!r) return;
  if (m.a === 'offer') { offer = { id: m.by, name: r.name, t: performance.now() }; ui.toast?.(`${r.name} holds out a hand: press Y to take it`); }
  else if (m.a === 'take') { endEmote(); player.hand = { id: m.by }; ui.toast?.(`Holding hands with ${r.name}`); }
  else if (m.a === 'drop' && player.hand?.id === m.by) { player.hand = null; ui.toast?.(`${r.name} let go`); }
};
export function emotesTick() {
  if (!player.hand) return; if (player.hand.lana) { if (player.swimming || player.knockedOut || player.mount || !together.with()) { player.hand = null; } return; }
  const r = net.remotes.get(player.hand.id);
  if (!r || net.state === 'off' || player.drive || player.mount || player.swimming || player.knockedOut) { letGo(!!r); return; }
  if (Math.hypot(r.pos.x - player.pos.x, r.pos.z - player.pos.z) > HAND_APART) { letGo(true); ui.toast?.('You let go'); }
}
// (for friends' bodies: where the one they hold hands with is)
handLink.pos = id => (id === net.myId ? player.pos : net.remotes.get(id)?.pos);
const prevPose = hooks.pose;
let handW = 0;
hooks.pose = (body, model) => {
  prevPose?.(body, model);
  if (player.hand?.lana) { handW = 0; handsMeet(body, model, player); return; }
  const r = player.hand && net.remotes.get(player.hand.id);
  handW += ((r ? 1 : 0) - handW) * 0.15;
  if (handW > 0.02 && body.arms) handPose(body.arms, model, r ? (player.handSide = sideOf(player.pos.x, player.pos.z, player.yaw, r.pos.x, r.pos.z)) : player.handSide || 'L', handW);
};

/* ---------- the wheel (X): held like the weapon wheel ---------- */
export function openEmotes(stay = false) {
  const friend = net.state !== 'off' && nearestFriend(HAND_NEAR), L = EMOTES.filter(e => hasMove(e.id)).map(e => ({ icon: e.icon, label: e.label, hint: e.hold || e.loop ? 'till you move' : '', go: () => { if (!playEmote(e.id)) ui.toast?.('Not just now: stand on your own feet first'); } }));
  if (friend) L.push({ icon: '\ud83e\udd1d', label: `Hold hands with ${friend.name}`, go: offerHand }); if (together.near() || player.hand?.lana) L.push({ icon: '\ud83e\udd1d', label: player.hand?.lana ? 'Let go of Lana\u2019s hand' : 'Hold hands with Lana', go: () => lanaHand(player) });
  openEmoteWheel(L, { stay });
}
export const emotesOpen = () => emoteWheel.open;
