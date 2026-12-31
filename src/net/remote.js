// Another player in the room: their own wanderer (the look they put together), walking, running, swimming or
// at the wheel of a jeep as they do in their game, smoothed between the updates that come in (up to 20 a second)
// by showing them a little in the past; and their name above their head.
import { FriendFall } from '../player/bailout.js';
import { Armed } from '../player/armed.js';
import { WEAPONS } from '../player/weapons.js';
import { friendShot } from '../player/guns.js';
import * as THREE from 'three';
import { buildLook, cleanLook, disposeLook } from '../player/look.js';
import { loadClips, clipsFor, bend, findBone } from '../world/folk.js';
import { poseRemote, planeSeat } from '../world/planes.js';
import { jeeps, seatOf, wheelGrip, poseJeep, jeepFoot, jeepPlanes } from '../world/jeeps.js';
import { proxyHorse, STIRRUP, setReins, rearSeat } from '../world/animals.js';
import { clamp, lerp } from '../core/math.js';
import { fightPose, fightBones, PUNCH_T, PUNCHES, handPose, sideOf } from '../world/fight.js';
// who a friend holds hands with, and where they are (filled in by emotes.js: it knows the room)
export const handLink = { pos: null };
// the horse a player rides, by their id: yours (when a friend rides behind you) or a friend's stand-in (multiplayer.js)
export const links = { horseOf: null };
const RIDE_LEGS = { thigh: -1.35, spread: 0.42, knee: 1.55 }, SEATED = { thigh: -1.45, spread: 0.12, knee: 1.35 };
const _rp = new THREE.Vector3(), _rq = new THREE.Quaternion();
import { BodyLayer, swimPose } from '../player/contact.js';
import { EMOTES } from '../player/emoteData.js';
import { Pace } from './code.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function nameTag(name, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), W = 512, H = 96; c.width = W; c.height = H;
  g.font = '600 52px Manrope, sans-serif'; const w = Math.min(W - 20, g.measureText(name).width + 56);
  g.fillStyle = 'rgba(14,18,22,0.62)'; g.beginPath(); g.roundRect((W - w) / 2, 10, w, 76, 38); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc((W - w) / 2 + 30, 48, 10, 0, 7); g.fill();
  g.fillStyle = '#f6f3ee'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, W / 2 + 12, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(1.6, 0.3, 1); s.renderOrder = 10; return s;
}

export class Remote {
  constructor(scene, info) {
    this.scene = scene; this.id = info.id; this.name = info.name || 'Wanderer'; this.color = info.color || '#e9c46a';
    this.snaps = []; this.pace = new Pace(); this.flinch = 0; this.punchT = -1; this.pu = null; this.fall = 0; this.pos = new THREE.Vector3(); this.yaw = 0; this.speed = 0; this.mode = 'walk'; this.jeep = -1;
    this.group = new THREE.Group(); this.group.name = 'remote:' + this.id; scene.add(this.group);
    this.tag = nameTag(this.name, this.color); this.group.add(this.tag);
    this.look = null; this.setLook(info.look);
  }
  async setLook(look) {
    const key = JSON.stringify(look || null); if (key === this.lookKey) return; this.lookKey = key;
    const token = (this.token = (this.token || 0) + 1);
    try {
      const [clips, b] = await Promise.all([loadClips(), buildLook(cleanLook(look))]);
      if (token !== this.token || this.gone) { disposeLook(b.root); return; }
      if (this.body) { this.armed?.dispose(); this.armed = null; this.gunId = null; this.group.remove(this.body); this.mixer?.stopAllAction(); disposeLook(this.body); }
      this.body = b.root; this.group.add(this.body);
      const c = clipsFor(clips, b.body); this.mixer = new THREE.AnimationMixer(this.body); this.acts = {};
      this.sitHip = 0; const st = c.sit?.tracks.find(t => /^Bip01\.position$/.test(t.name)); if (st) this.sitHip = st.values[1];
      for (const [k, clip] of [['Idle', c.idle], ['Walk', c.walk], ['Run', c.run], ['Sit', c.sit]]) if (clip) { const a = this.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(k === 'Idle' ? 1 : 0); this.acts[k] = a; }
      for (const n of ['punchCross', 'punchHook', 'hitHead', 'hitBody', 'knockedOut', 'vault', 'climb', 'jumpRun', 'land', ...EMOTES.map(e => e.id)]) if (c[n]) this.acts['M_' + n] = this.mixer.clipAction(c[n]);
      if (!c.emWave && c.wave) this.acts.M_emWave = this.mixer.clipAction(c.wave);
      this.mv = null; this.headB = null; this.layer = new BodyLayer(this.body); if (!this.layer.ok) this.layer = null; this.lastMode = null;
      const bone = re => findBone(this.body, re);
      this.legs = { L: [bone(/L_Thigh$/), bone(/L_Calf$/)], R: [bone(/R_Thigh$/), bone(/R_Calf$/)] };
      this.arms = { L: [bone(/L_UpperArm$/), bone(/L_Forearm$/)], R: [bone(/R_UpperArm$/), bone(/R_Forearm$/)] };
      this.body.updateMatrixWorld(true); const v = new THREE.Vector3(); this.legs.L[0]?.getWorldPosition(v); this.hipH = v.y > 0.5 && v.y < 1.3 ? v.y : 0.94;
    } catch (e) { console.warn('remote: could not build', this.name, e); }
  }
  setName(name) { if (name && name !== this.name) { this.name = name; this.group.remove(this.tag); this.tag.material.map.dispose(); this.tag = nameTag(name, this.color); this.group.add(this.tag); } }
  // s: { t (sender's clock, s), p: [x, y, z], yaw, sp, m, j, js: [x, y, z, yaw, pitch, roll, steer, speed] }
  push(s, now) {
    this.seen = now; const last = this.latest, late = now - s.t - (this.offset ?? now - s.t);
    if (last && s.t <= last.t && Math.abs(late) < 5) return;   // (overtaken on the way by a newer one)
    if (this.offset == null || Math.abs(late) >= 5) { this.offset = now - s.t; if (last) this.snaps.length = 0; }   // (their page was asleep: start afresh)
    else { this.pace.got(s.t - last.t, late); this.offset += late * 0.05; }   // (follows a drifting clock)
    this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift();
  }
  // the seat they hold, from their newest update (for sharing out seats: see net/seats.js)
  get latest() { return this.snaps[this.snaps.length - 1] || null; }
  update(dt, now) {
    const S = this.snaps; if (!S.length) return;
    const t = now - this.offset - this.pace.tick(dt);
    let a = S[0], b = S[0];
    for (let i = 0; i < S.length - 1; i++) if (S[i].t <= t && S[i + 1].t >= t) { a = S[i]; b = S[i + 1]; break; }
    if (t > S[S.length - 1].t) a = b = S[S.length - 1];
    const k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
    this.pos.set(lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k), lerp(a.p[2], b.p[2], k));
    this.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; this.speed = lerp(a.sp, b.sp, k); this.mode = b.m; this.jeep = b.m === 'drive' || b.m === 'jeep' ? b.j : -1;
    this.seatN = b.m === 'drive' ? 0 : b.m === 'jeep' ? (b.st || 1) : -1;
    // riding: on a horse of their horse's coat, going where theirs goes
    if (b.m === 'ride') { if (!this.horse || this.horseCoat !== b.hv) { this.horse?.dispose(); this.horse = proxyHorse(b.hv); this.horseCoat = b.hv; } this.horse?.update(dt, this.pos.x, this.pos.y, this.pos.z, this.yaw, this.speed); }
    else if (this.horse) { this.horse.dispose(); this.horse = null; }
    this.snap = b;
    // a punch thrown (their count went up): play it here too
    if (b.pu != null) { if (this.pu != null && b.pu !== this.pu) { this.punchT = 0; this.punchSide = b.ps || 'R'; const P = PUNCHES[this.punchSide]; this.move(P.name, P.from, P.ts, (P.end - P.from) / P.ts); } this.pu = b.pu; }
    if (this.punchT >= 0) { this.punchT += dt; if (this.punchT > PUNCH_T) this.punchT = -1; }
    if (this.flinch >= 1 && this.acts?.M_hitHead && this.punchT < 0) { this.move(Math.random() < 0.55 ? 'hitHead' : 'hitBody', 0, 1.4, 0.8); this.flinch = 0.99; }
    this.flinch = Math.max(0, this.flinch - dt * 3.5);
    // an emote: started when their count changes, ended when they stop it
    if (b.es !== this.es) { this.es = b.es; const E = b.em && EMOTES.find(e => e.id === b.em); if (E && this.acts?.['M_' + E.id]) { this.move(E.id, 0, 1, E.loop || E.hold ? 1e9 : this.acts['M_' + E.id].getClip().duration, !!E.loop); this.mv.pauseAt = E.holdAt || 0; } }
    if (!b.em && this.mv && /^em/.test(this.mv.name)) this.mv.t = 0;
    this.hh = b.hh || null;
    // a vault or a climb, started there: played here at the same pace
    // (each move as the sender played it: which clip, which part of it, at their pace; a jump, a hard landing)
    const SEG = { hop: ['jumpRun', 0.02, 0.82], vault: ['vault', 0, 0.9], climb: ['climb', 0, 1.13], jump: ['jumpRun', 0.02, 0.82], land: ['land', 0.12, 1.42] }, sg = SEG[b.m];
    if (!sg) this.mvKind = null;
    else if (this.mvKind !== b.m && this.acts?.['M_' + sg[0]]) { this.mvKind = b.m; const d = b.m === 'jump' ? 0.6 : b.m === 'land' ? 1.2 : b.vd || 0.9; this.move(sg[0], sg[1], (sg[2] - sg[1]) / d, d); }
    if (this.acts?.M_knockedOut) { const dn = this.mode === 'down'; if (dn && this.mv?.name !== 'knockedOut') this.move('knockedOut', 0.9, 1.25, 1e9); else if (!dn && this.mv?.name === 'knockedOut') this.mv.t = 0; }
    // at the wheel: the jeep moves as they drive it, and they sit in it
    const J = this.jeep >= 0 ? jeeps.list[this.jeep] : null;
    if (J && this.seatN === 0 && a.js && b.js) {
      const q = i => lerp(a.js[i], b.js[i], k), yaw = a.js[3] + wrap(b.js[3] - a.js[3]) * k;
      poseJeep(J, q(0), q(1), q(2), yaw, q(4), q(5), q(6), q(7), dt);
      J.remote = this.id; J.lit = !!b.hl;
    }
    for (const o of jeeps.list) if (o.remote === this.id && o !== J) o.remote = null;   // (got out)
    const FL = b.m === 'drive' && Array.isArray(b.fl) ? poseRemote(this.id, Array.isArray(a.fl) ? a.fl : b.fl, b.fl, k, dt) : null;   // (or an aeroplane)
    if (!this.body) { this.tag.position.copy(this.pos).y += 2.1; return; }
    // on a horse: theirs (riding), or someone's (behind the rider)
    const H = this.mode === 'ride' ? this.horse?.a : this.mode === 'pillion' ? links.horseOf?.(b.on) : null;
    const sitting = this.mode === 'sit' && this.acts?.Sit && this.sitHip;
    if (!!FL !== !!this.flies) { this.flies = !!FL; this.body.visible = !FL; }   // (nobody is drawn in an aeroplane, only their name over it)
    if (FL) { FL.body.updateMatrixWorld(true); planeSeat(FL, this.body.position); this.body.position.y -= this.hipH - 0.12; this.body.quaternion.copy(FL.body.getWorldQuaternion(_rq)); }
    else if (J) {
      J.body.updateMatrixWorld(true);
      this.body.position.copy(seatOf(J, this.seatN)).applyMatrix4(J.body.matrixWorld); this.body.position.y -= this.hipH - 0.12;
      this.body.quaternion.copy(J.body.getWorldQuaternion(_rq));
    } else if (H) {
      if (this.mode === 'pillion') rearSeat(H, _rp); else _rp.copy(H.seat);
      this.body.position.copy(_rp); this.body.position.y -= this.hipH + 0.04;
      this.body.rotation.set(H.rp ?? H.pitch ?? 0, H.yaw, 0, 'YXZ');
    } else if (sitting) {
      // on a bench: the sitting clip, the hips on the seat (their position is the seat; its top half a metre up)
      this.body.position.set(this.pos.x - Math.sin(this.yaw) * 0.06, this.pos.y + 0.5 + 0.04 - this.sitHip, this.pos.z - Math.cos(this.yaw) * 0.06);
      this.body.rotation.set(0, this.yaw, 0);
    } else {
      this.body.position.copy(this.pos); this.body.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, this.yaw);
      if (this.mode === 'swim' && !this.layer) this.body.position.y -= 1.1;
      // knocked out: on the ground
      this.fall = this.mode === 'down' && !this.acts?.M_knockedOut ? Math.min(1, this.fall + dt * 2.6) : 0;
      if (this.fall) { this.body.rotation.set(-Math.PI / 2 * this.fall, this.yaw, 0, 'YXZ'); this.body.position.y += 0.12 * this.fall; }
    }
    // the walk: idle, walk and run blended by speed, the legs keeping pace
    const swims = this.mode === 'swim' && this.layer, still = J || H || sitting || swims, sp = still ? 0 : this.speed, A = this.acts;
    const wW = sp < 0.15 ? 0 : sp < 1.4 ? sp / 1.4 : Math.max(0, 1 - (sp - 1.4) / 3.6), wR = sp < 1.4 ? 0 : Math.min(1, (sp - 1.4) / 3.6);
    // a move (a punch, a blow taken, lying knocked out) over the walk
    let keep = 1;
    if (this.mv && !still) {
      const M = this.mv; M.t -= dt; if (M.pauseAt && A['M_' + M.name].time >= M.pauseAt) A['M_' + M.name].paused = true; const on = M.t > 0; M.w = lerp(M.w, on ? 1 : 0, 1 - Math.exp(-(on ? 22 : 7) * dt));
      A['M_' + M.name].setEffectiveWeight(M.w); keep = 1 - M.w;
      if (!on && M.w < 0.01) { A['M_' + M.name].stop(); this.mv = null; }
    } else if (this.mv) { A['M_' + this.mv.name].stop(); this.mv = null; }
    const sw = sitting ? 1 : 0; A.Sit?.setEffectiveWeight(sw); keep *= 1 - sw;
    A.Idle?.setEffectiveWeight(Math.max(0, 1 - wW - wR) * keep); A.Walk?.setEffectiveWeight(wW * keep); A.Run?.setEffectiveWeight(wR * keep);
    if (A.Walk) A.Walk.timeScale = clamp(sp / 0.95, 0.6, 1.6); if (A.Run) A.Run.timeScale = clamp(sp / 2.9, 0.7, 1.6);
    this.layer?.before(); this.mixer.update(dt * (J || H ? 0.5 : 1)); this.layer?.clipped();
    if (swims) swimPose(this.layer, this.swim ||= {}, this.pos.y + 1.35, this.yaw, this.speed, dt, null, this.headB ||= findBone(this.body, /_Head$/)); else this.swim = null;
    if (J || H) {   // seated: in the jeep (the driver's hands on the wheel, the others' in their laps), or astride a horse
      const L = H ? RIDE_LEGS : SEATED, drv = J && this.seatN === 0, pil = this.mode === 'pillion';
      for (const [side, sg] of [['L', 1], ['R', -1]]) {
        const [up, low] = this.legs[side]; if (up) { bend(up, this.body, 1, 0, 0, L.thigh); bend(up, this.body, 0, 0, 1, sg * L.spread); } if (low) bend(low, this.body, 1, 0, 0, L.knee);
        const [ua, la] = this.arms[side];
        if (drv) { if (ua) { bend(ua, this.body, 1, 0, 0, -0.6 + sg * (J.steer || 0) * 0.4); bend(ua, this.body, 0, 0, 1, sg * -0.3); } if (la) bend(la, this.body, 1, 0, 0, -1.0); }
        else if (J || pil) { if (ua) { bend(ua, this.body, 1, 0, 0, pil ? -0.95 : -0.35); bend(ua, this.body, 0, 0, 1, sg * (pil ? -0.25 : -0.18)); } if (la) bend(la, this.body, 1, 0, 0, pil ? -0.75 : -0.9); }
      }
    }
    { const m = this.mode, out = m === 'sky' || m === 'roll'; if (out) (this.air ||= new FriendFall(this.scene)).step(dt, m, Math.min(2, Math.max(0, +this.snap.ch || 0)), this.pos, this.yaw, this.body, this.legs, this.arms, bend); else if (this.air) { this.air.end(); this.air = null; } }
    if (!J && !H && !this.acts?.M_punchCross && (this.punchT >= 0 || this.flinch > 0.01)) { this.fb ||= fightBones(this.body); fightPose(this.fb, this.body, this.punchT >= 0 ? 0.6 : 0, this.punchT, this.punchSide, this.flinch); }
    // holding someone's hand: the arm on their side reaching for it
    const hp = !J && !H && this.hh && handLink.pos?.(this.hh);
    this.handW = (this.handW || 0) + ((hp ? 1 : 0) - (this.handW || 0)) * 0.15;
    if (this.handW > 0.02) { if (hp) this.handSide = sideOf(this.pos.x, this.pos.z, this.yaw, hp.x, hp.z); handPose(this.arms, this.body, this.handSide || 'L', this.handW); }
    if (this.layer) this.touchThings(dt, J, H);
    if (this.body.userData.lead) this.body.userData.lead.sway.planes = J ? jeepPlanes(J, this.seatN) : null;
    this.body.userData.lead?.seen(this.away ?? 5, dt);
    this.tag.position.copy(this.body.position).y += (swims ? 1.9 : J ? 1.6 : H ? 2.0 : sitting ? 1.55 : this.fall ? 0.7 : 2.05);
  }
  // the same contact as the wanderer's own body has (player/contact.js): no snapping between poses, hands on the wheel or
  // the reins, feet in the stirrups
  touchThings(dt, J, H) {
    const Y = this.layer, m = this.mode, soft = /^(sit|drive|jeep|ride|pillion|swim)$/;
    if (this.lastMode && m !== this.lastMode && (soft.test(m) || soft.test(this.lastMode))) Y.carryOver(m === 'swim' || this.lastMode === 'swim' ? 0.6 : 1, m === 'ride' || m === 'pillion' ? 0.3 : 0);
    this.lastMode = m; this.body.updateMatrixWorld(true);
    const k = Y.blend(dt), w = Y.moving ? clamp((k - 0.45) / 0.55, 0, 1) : 1, drv = J && this.seatN === 0, rider = H && m === 'ride', hand = {};
    this.body.updateMatrixWorld(true);
    // (their feet on the jeep's floor, not through it)
    if (J && w > 0) for (const s of ['L', 'R']) { Y.step(s, jeepFoot(J, this.seatN, s, new THREE.Vector3()), w); Y.aimFoot(s, new THREE.Vector3(0, this.seatN < 2 ? 0.42 : 0, 1).transformDirection(J.body.matrixWorld), w); }
    if (drv) for (const s of ['L', 'R']) hand[s] = wheelGrip(J, s, new THREE.Vector3());
    else if (rider) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(H.rp ?? H.pitch ?? 0, H.yaw, 0, 'YXZ'));
      for (const [s, sg] of [['L', 1], ['R', -1]]) { hand[s] = new THREE.Vector3(sg * 0.075, 0.27, 0.42).applyQuaternion(q).add(H.seat); Y.step(s, new THREE.Vector3(sg * STIRRUP.x, STIRRUP.y + 0.1, STIRRUP.z).applyQuaternion(q).add(H.seat), w); }
    }
    for (const s of ['L', 'R']) { Y.reach(s, hand[s] || (Y.w[s] > 0.01 ? Y.at[s] : null), hand[s] ? w : 0, dt, 14); if (hand[s]) Y.grip(s, 0.85 * w); }
    // a gun in their hands (player/armed.js); a shot of theirs: seen and heard from here
    const g = this.snap || {}, id = WEAPONS[g.gu] ? g.gu : null; if (id || this.armed) { this.armed ||= new Armed(Y, this.body); const on = id && m === 'walk' && !this.mv && !this.hh; if (id !== this.gunId) { this.gunId = id; this.armed.wear(id, 'hand').catch(() => { }); } this.gunAim = (this.gunAim || 0) + ((on && g.ga?.[0] ? 1 : 0) - (this.gunAim || 0)) * (1 - Math.exp(-11 * dt)); this.armed.pose(dt, { want: on ? 1 : 0, aim: this.gunAim, yaw: this.yaw, pitch: clamp(+g.ga?.[1] || 0, -1.3, 1.3), load: g.gl >= 0 ? clamp(+g.gl, 0, 1) : -1 }); }
    if (g.gq !== this.gq) { if (this.gq != null && id) friendShot(this.armed, id, this.pos, this.yaw, clamp(+g.ga?.[1] || 0, -1.3, 1.3)); if (g.gq != null || this.gq != null) this.gq = g.gq ?? 0; } else this.gq ??= 0;
    if (rider) setReins(H, ['L', 'R'].map(s => Y.fingers[s][0].getWorldPosition(new THREE.Vector3())));
    Y.settle();
  }
  move(name, from, ts, len, loop = false) {   // one motion-capture clip over the rest, for len seconds
    const a = this.acts?.['M_' + name]; if (!a) return;
    if (this.mv && this.mv.name !== name) this.acts['M_' + this.mv.name].stop();
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.play(); a.time = from; a.timeScale = ts;
    this.mv = { name, t: len, w: this.mv?.name === name ? this.mv.w : 0 };
  }
  dispose() {
    this.gone = true; this.air?.end(); this.air = null; this.scene.remove(this.group); this.horse?.dispose(); this.horse = null;
    if (this.body) { this.mixer?.stopAllAction(); disposeLook(this.body); }
    this.tag.material.map.dispose(); this.tag.material.dispose();
    for (const j of jeeps.list) if (j.remote === this.id) j.remote = null;
  }
}
