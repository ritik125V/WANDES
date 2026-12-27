// Emotes and holding hands.
// X opens the emote panel: a wave, a bow, a dance, going down on one knee... (motion capture from moves.glb; any
// not downloaded yet are left out). Walking off ends one. Friends in a room see them.
// Holding hands (in a room): with a friend close by, "Hold hands" holds yours out; they press Y to take it. Then
// each of you reaches for the other's hand, and walking more than a couple of metres apart lets go.
import { player, hooks, playMove, stopMove, hasMove, pauseMove } from './player.js';
import { EMOTES } from './emoteData.js';
export { EMOTES };
import { together, lanaHand, handsMeet } from '../world/together.js';
import { handPose, sideOf } from '../world/fight.js';
import { handLink } from '../net/remote.js';
import { net, sendHand } from '../net/multiplayer.js';

const HAND_NEAR = 3, HAND_APART = 2.6;
let panel = null, seq = 0, offer = null;   // offer: a friend's hand held out to you { id, name, t }
const ui = { toast: null };
export const emoteUi = ui;

export function playEmote(id) {
  const E = EMOTES.find(e => e.id === id); if (!E || !hasMove(id) || !canEmote()) return false;
  if (player.hand && E.id !== 'emWave') letGo(true);
  playMove(id, 0, 1, undefined, !!(E.hold || E.loop), !!E.loop);
  player.emote = { name: id, seq: ++seq };
  const my = seq;
  if (E.holdAt) setTimeout(() => { if (player.emote?.seq === my) pauseMove(id); }, E.holdAt * 1000);
  if (!E.loop && !E.hold) setTimeout(() => { if (player.emote?.seq === my) player.emote = null; }, 4000);
  return true;
}
const canEmote = () => !(player.carry || player.drive || player.mount || player.sit || player.swimming || player.knockedOut || player.vault || player.busy);
export function endEmote() { if (player.emote) { player.emote = null; stopMove(); } }

/* ---------- holding hands ---------- */
const friends = () => [...net.remotes.values()].filter(r => r.snaps.length && r.mode !== 'drive' && r.mode !== 'ride');
function nearestFriend(max) { let best = null, bd = max; for (const r of friends()) { const d = Math.hypot(r.pos.x - player.pos.x, r.pos.z - player.pos.z); if (d < bd) { bd = d; best = r; } } return best; }
export function offerHand() {
  const r = nearestFriend(HAND_NEAR); if (!r) { ui.toast?.('Stand next to a friend to hold hands'); return; }
  sendHand(r.id, 'offer'); ui.toast?.(`You hold out your hand to ${r.name}`);
}
export function takeHand() {
  if (together.near() || player.hand?.lana) { lanaHand(player); return true; }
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

/* ---------- the panel ---------- */
export function toggleEmotes(show = !panel || panel.hidden) {
  if (!panel) {
    panel = document.createElement('div'); panel.id = 'emotes'; panel.hidden = true;
    (document.getElementById('hud') || document.body).appendChild(panel);
    panel.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.lana) lanaHand(player); else if (b.dataset.hand) offerHand(); else playEmote(b.dataset.id);
      toggleEmotes(false);
    });
  }
  if (show) {
    const list = EMOTES.filter(e => hasMove(e.id));
    const friend = net.state !== 'off' && nearestFriend(HAND_NEAR);
    panel.innerHTML = '<h4>Emotes <kbd>X</kbd></h4><div class="grid">' + list.map(e => `<button data-id="${e.id}"><span>${e.icon}</span>${e.label}</button>`).join('')
      + (friend ? `<button data-hand="1"><span>🤝</span>Hold hands with ${escapeHtml(friend.name)}</button>` : '') + (together.near() || player.hand?.lana ? `<button data-lana="1"><span>🤝</span>${player.hand?.lana ? 'Let go of Lana\u2019s hand' : 'Hold hands with Lana'}</button>` : '') + '</div>'
      + (list.length < 3 ? '<p>More emotes appear here once their motions are added.</p>' : '') + (net.state === 'off' ? '<p>Stand by Lana, or by a friend in a room, to hold hands.</p>' : '');
  }
  panel.hidden = !show;
  if (show && document.pointerLockElement) document.exitPointerLock();   // (the mouse back, to click one)
}
const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const emotesOpen = () => !!panel && !panel.hidden;
