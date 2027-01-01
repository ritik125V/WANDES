// The wanderer's health and energy, and a fight: a punch (right mouse button, or R) at whoever is in front,
// being hit (by people you picked a fight with, by friends in a room, by a jeep, by a bad fall), and blacking
// out when health runs out (you come to at the nearest place, with the fight over).
// Energy: running, jumping and punching spend it; it comes back when you stop. Run out and you can only walk.
// Health: comes back once nobody has hurt you for a while. (The bar is in hundredths; TOUGH is how much more than an ordinary body he stands.)
import { feel } from '../pad/feel.js';
import { tankHit } from '../world/tank.js';
import { glassStruck } from '../world/glass.js';
import { arms, throughVest } from './arsenal.js';
import { clamp } from '../core/math.js';
import { emit } from '../core/events.js';
import { player, cam, character, hooks, playMove, stopMove, hasMove } from './player.js';
import { people, hitPerson, jeepHits } from '../world/people.js';
import { untouchable } from '../characters/profiles.js';
import { speakEffort } from '../audio/voice.js';
import { roleOfLook, CAST } from '../characters/cast.js';
import { jeeps, jeepTouches } from '../world/jeeps.js';
import { net, sendHit } from '../net/multiplayer.js';
import { fightPose, PUNCH_T, STRIKE_T, PUNCHES } from '../world/fight.js';
import { punchWhoosh, punchHit, bodyFall, sayLine, loadVoices } from '../audio/ambience.js';
import { townCollide } from '../world/town.js';
import { gunClick } from '../audio/nature.js';

export const vitals = { TOUGH: 2.2, hp: 100, en: 100, hurtT: 99, restT: 0, flinch: 0, flash: 0, hitCool: 0, onToast: null, onBlackout: null };
export const punch = { t: -1, side: 'R', cool: 0, seq: 0, strike: STRIKE_T, len: PUNCH_T };

const PUNCH_COST = 5, JUMP_COST = 2.5, RUN_COST = 1.6, HEAL = 5, HEAL_AFTER = 5, REACH = 1.1;   // (T16 F5: the fist reaches ~0.8 m, plus a body: it once landed from 1.45 m)
let vested = false, el = null, tiredSaid = false, voices = false;

const can = () => !(player.thrown || player.carry || player.drive || player.mount || player.sit || player.busy || player.swimming || player.knockedOut);
// everyone who could be punched: the people near (with a body) and friends in the room
function targets() {
  const out = [];
  for (const m of people.list) if (m.body && m.fight?.mode !== 'down' && !untouchable(m)) out.push({ x: m.pos.x, z: m.pos.z, y: m.pos.y, m });
  for (const r of net.remotes.values()) if (r.snaps.length && r.mode !== 'drive') out.push({ x: r.pos.x, z: r.pos.z, y: r.pos.y, r });
  return out;
}
// the one in front (within `range` and `cone` radians of `yaw`), nearest first
function inFront(yaw, range, cone) {
  let best = null, bd = range;
  for (const o of targets()) {
    const dx = o.x - player.pos.x, dz = o.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > bd || Math.abs(o.y - player.pos.y) > 1.3) continue;
    let a = Math.atan2(dx, dz) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(a) < cone) { bd = d; best = o; }
  }
  return best;
}

// right click: throw a punch, turning to whoever is just in front of where you look
export function tryPunch() {
  if (!can() || punch.t >= 0 || punch.cool > 0) return false;   // (one at a time: each is about half a second)
  if (vitals.en < PUNCH_COST) { vitals.onToast?.('Too tired to fight. Stop and get your breath back.'); return false; }
  vitals.en -= PUNCH_COST; vitals.restT = 0; setTimeout(feel, 180, 'punch');
  const look = cam.yaw + Math.PI, aim = inFront(look, 2.6, 0.9);
  player.yaw = aim ? Math.atan2(aim.x - player.pos.x, aim.z - player.pos.z) : look;
  punch.t = 0; punch.side = punch.side === 'R' ? 'L' : 'R'; punch.cool = 0.5; punch.seq++;
  player.punchSeq = punch.seq; player.punchSide = punch.side;   // (sent to friends in a room)
  const P = PUNCHES[punch.side];
  if (hasMove(P.name)) { punch.len = playMove(P.name, P.from, P.ts, (P.end - P.from) / P.ts); punch.strike = (P.hit - P.from) / P.ts; punch.mc = true; }
  else { punch.len = PUNCH_T; punch.strike = STRIKE_T; punch.mc = false; }
  setTimeout(() => punchWhoosh(0.09), Math.max(0, punch.strike - 0.1) * 1000);
  return true;
}
// hurt: a blow, a jeep, a fall. from: where it came from (to be knocked away from it)
export function hurtPlayer(dmg, from, kind = 'fist') {
  if (player.knockedOut || dmg <= 0) return; if (player.drive?.tank && kind !== 'fall') { tankHit(player.drive, dmg * 0.6, kind === 'gun' || kind === 'fist' ? 'gun' : 'bomb', player); return; } if (kind === 'gun' && player.drive?.plane && (player.drive.K.jets || player.drive.K.great)) dmg *= 0.12; dmg /= vitals.TOUGH; if (kind !== 'fall' && arms.vest > 0) { dmg = throughVest(dmg); if (kind === 'gun') gunClick({ f: player.pos, dy: 1.2 }, 'tin', 0.6); if (!arms.vest) { vitals.onToast?.('Your vest is shot to pieces. The gunsmith sells another'); } }   // (behind the metal of the army's aeroplanes most of a bullet is spent, or nobody would get away in one: the soldiers do not miss)
  feel(kind === 'gun' ? 'shot' : kind === 'car' ? 'crash' : 'hurt', 0.4 + dmg / 30); vitals.hp = Math.max(0, vitals.hp - dmg); vitals.hurtT = 0; vitals.flinch = 1; vitals.flash = Math.min(1, 0.4 + dmg / 30);
  if (kind !== 'fall' && kind !== 'gun') punchHit(kind === 'car' ? 0.5 : 0.35, 0, kind === 'car');
  if (from && !player.drive && !player.mount && !player.thrown) {
    const dx = player.pos.x - from.x, dz = player.pos.z - from.z, l = Math.hypot(dx, dz) || 1, push = kind === 'car' ? 2.2 : kind === 'gun' ? 0.1 : 0.28;
    player.pos.x += dx / l * push; player.pos.z += dz / l * push; townCollide(player.pos, 0.27);   // (T16 F7: never shoved into a wall for a frame) if (kind === 'car') { player.vy = 4; player.ground = false; }
  }
  cam.shake = Math.max(cam.shake || 0, kind === 'car' ? 0.6 : 0.25);
  if (Math.random() < 0.7) ouch();
  if (vitals.hp <= 0) { blackout(); return; }
  // taking it: the head snaps back or they double over (not in the middle of their own punch)
  if (punch.t < 0 && hasMove('hitHead') && !player.drive && !player.mount && !player.thrown && !player.swimming) { const n = kind === 'car' || Math.random() < 0.55 ? 'hitHead' : 'hitBody'; playMove(n, 0, 1.4, 0.8); vitals.flinch = 0; }
}
function ouch() {
  const role = roleOfLook(character.look); if (role && speakEffort(CAST[role].profile, 'pain')) return;   // (a character with a voice of their own)
  const v = character.look?.g === 'f' ? 'f1' : 'm1';
  if (!voices) { voices = true; loadVoices(['m1_aah', 'm1_uff', 'm1_hay', 'f1_aah', 'f1_uff', 'f1_hay'], import.meta.env.BASE_URL + 'assets/audio/folk/'); }
  sayLine(v + '_' + ['aah', 'uff', 'hay'][Math.random() * 3 | 0], 0.6);
}
function blackout() {
  player.knockedOut = true; player.speed = 0; punch.t = -1;
  const mc = hasMove('knockedOut') && !player.thrown; if (mc) playMove('knockedOut', 0.9, 1.25, null, true);
  setTimeout(() => bodyFall(0.4), mc ? 900 : 300);
  vitals.onToast?.('You blacked out'); emit('blackout');   // (whoever was after you has had what they came for: revenge.js, gangs.js)
  setTimeout(() => {
    vitals.onBlackout?.();   // (the game moves you to the nearest place)
    vitals.hp = 100; vitals.en = 100; vitals.hurtT = 99; player.knockedOut = false; vitals.fall = 0; stopMove();
  }, 3200);
}

// the people and friends hitting you
people.onAttack = (m, dmg, kind = 'fist') => hurtPlayer(dmg, m.pos, kind);
net.onHit = (dmg, from) => hurtPlayer(dmg, from, 'fist');
// a hard landing (the speed you hit the ground at, m/s): more than a jump down a step hurts
hooks.land = v => { if (v > 4) feel('land', v / 12); if (v > 12) hurtPlayer((v - 12) * 7, null, 'fall'); };
hooks.jump = () => { vitals.en = Math.max(0, vitals.en - JUMP_COST); vitals.restT = 0; };
// laid over the wanderer's clips: the punch, a flinch, lying on the ground after blacking out
hooks.pose = (body, model) => {
  if (player.knockedOut && hasMove('knockedOut')) return;   // (the fall is its own motion)
  if (player.knockedOut) { vitals.fall = Math.min(1, (vitals.fall || 0) + 0.05); model.rotation.order = 'YXZ'; model.rotation.x = -Math.PI / 2 * vitals.fall; model.position.y += 0.12 * vitals.fall; return; }
  if ((punch.t >= 0 && !punch.mc) || vitals.flinch > 0.01) fightPose(body, model, punch.t >= 0 && !punch.mc ? 0.6 : 0, punch.mc ? -1 : punch.t, punch.side, vitals.flinch);
};

export function combatTick(dt) {
  // the punch: it lands (or not) as the arm reaches out
  punch.cool -= dt;
  if (punch.t >= 0) {
    const p0 = punch.t; punch.t += dt;
    if (p0 < punch.strike && punch.t >= punch.strike) {
      const o = inFront(player.yaw, REACH, 0.75), dmg = 13 + Math.random() * 7;
      if (o?.m) hitPerson(o.m, dmg, { x: player.pos.x, z: player.pos.z });
      else if (o?.r) { sendHit(o.r.id, Math.round(dmg)); o.r.flinch = 1; punchHit(0.32, 0); }
      else glassStruck(player.pos, player.yaw);   // (a window in front of him)
    }
    if (punch.t > punch.len) punch.t = -1;
  }
  vitals.flinch = Math.max(0, vitals.flinch - dt * 3.5); vitals.flash = Math.max(0, vitals.flash - dt * 1.6); vitals.hitCool -= dt;
  // energy: spent running (and swimming hard), back again once you stop for a moment
  const running = !player.drive && !player.mount && player.ground && player.speed > 2.8, swimHard = player.swimming && player.speed > 1.5;
  if (running || swimHard) { vitals.en -= (running ? RUN_COST * (player.speed > 5.3 ? 1.3 : 1) : 3) * dt; vitals.restT = 0; }
  else { vitals.restT += dt; if (vitals.restT > 1.5) vitals.en += (player.speed < 0.3 || player.sit || player.drive || player.mount ? 12 : 6) * dt; }   // (a run lasts a minute, a sprint ~48 s; empty to full: ~8 s standing, ~17 s walking)
  vitals.en = clamp(vitals.en, 0, 100);
  if (vitals.en <= 0 && !player.tired) { player.tired = true; if (!tiredSaid) { tiredSaid = true; vitals.onToast?.('Out of breath. Stop for a moment to get your energy back.'); } }
  if (player.tired && vitals.en > 30) player.tired = false;
  player.limp = vitals.hp < 25;   // (the run turns into a limp)
  // health: back once nobody has hurt you for a while
  vitals.hurtT += dt; if (vitals.hurtT > HEAL_AFTER && vitals.hp < 100 && !player.knockedOut) vitals.hp = Math.min(100, vitals.hp + HEAL * dt);
  // jeeps: one a friend drives running into you; yours running into people
  // (never the one you ride in, nor any where players cannot hurt each other)
  if (net.pvp && !player.drive && !player.mount && !player.carry && vitals.hitCool <= 0) for (const j of jeeps.list) {
    if (!j.remote || Math.abs(j.speed) < 3 || !jeepTouches(j, player.pos.x, player.pos.z, 0.35) || Math.abs(player.pos.y - j.pos.y) > 2) continue;
    hurtPlayer(Math.min(70, Math.abs(j.speed) * 3.5), j.pos, 'car'); vitals.hitCool = 1; break;
  }
  if (player.drive) jeepHits(player.drive, jeepTouches);
  if (arms.vest > 0 !== vested && vitals.onVest?.()) vested = arms.vest > 0;   // (bought, used up, or come with a saved game: it is put on, or falls off)
  draw();
}

/* ---- the bars, under the map ---- */
function draw() {
  if (!el) {
    el = document.getElementById('vitals'); if (!el) return;
    el.hp = el.querySelector('.hp b'); el.en = el.querySelector('.en b'); el.flash = document.getElementById('hurt'); el.ve = el.querySelector('.ve');
  }
  el.hp.style.width = vitals.hp + '%'; el.en.style.width = vitals.en + '%'; el.ve.hidden = !(arms.vest > 0); if (arms.vest > 0) el.ve.querySelector('b').style.width = arms.vest + '%';
  el.classList.toggle('low', vitals.hp < 30); el.classList.toggle('tired', !!player.tired);
  el.setAttribute('aria-label', `Health ${Math.round(vitals.hp)}, energy ${Math.round(vitals.en)}${arms.vest > 0 ? `, vest ${Math.round(arms.vest)}` : ''}`);
  if (el.flash) el.flash.style.opacity = (vitals.flash * 0.55 + (vitals.hp < 30 ? 0.18 : 0)).toFixed(2);
}
