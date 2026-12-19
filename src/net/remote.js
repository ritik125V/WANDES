// Another player in the room: their own wanderer (the look they put together), walking, running, swimming or
// at the wheel of a jeep as they do in their game, smoothed between the updates that come in (~12 a second)
// by showing them a little in the past; and their name above their head.
import * as THREE from 'three';
import { buildLook, cleanLook, disposeLook } from '../player/look.js';
import { loadClips, clipsFor, bend, findBone } from '../world/folk.js';
import { jeeps, SEAT, poseJeep } from '../world/jeeps.js';
import { clamp, lerp } from '../core/math.js';
import { fightPose, fightBones, PUNCH_T } from '../world/fight.js';

const DELAY = 0.15;   // seconds behind the latest update: enough to always have two to blend between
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
    this.snaps = []; this.flinch = 0; this.punchT = -1; this.pu = null; this.fall = 0; this.pos = new THREE.Vector3(); this.yaw = 0; this.speed = 0; this.mode = 'walk'; this.jeep = -1;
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
      if (this.body) { this.group.remove(this.body); this.mixer?.stopAllAction(); disposeLook(this.body); }
      this.body = b.root; this.group.add(this.body);
      const c = clipsFor(clips, b.body); this.mixer = new THREE.AnimationMixer(this.body); this.acts = {};
      for (const [k, clip] of [['Idle', c.idle], ['Walk', c.walk], ['Run', c.run]]) if (clip) { const a = this.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(k === 'Idle' ? 1 : 0); this.acts[k] = a; }
      const bone = re => findBone(this.body, re);
      this.legs = { L: [bone(/L_Thigh$/), bone(/L_Calf$/)], R: [bone(/R_Thigh$/), bone(/R_Calf$/)] };
      this.arms = { L: [bone(/L_UpperArm$/), bone(/L_Forearm$/)], R: [bone(/R_UpperArm$/), bone(/R_Forearm$/)] };
      this.body.updateMatrixWorld(true); const v = new THREE.Vector3(); this.legs.L[0]?.getWorldPosition(v); this.hipH = v.y > 0.5 && v.y < 1.3 ? v.y : 0.94;
    } catch (e) { console.warn('remote: could not build', this.name, e); }
  }
  setName(name) { if (name && name !== this.name) { this.name = name; this.group.remove(this.tag); this.tag.material.map.dispose(); this.tag = nameTag(name, this.color); this.group.add(this.tag); } }
  // s: { t (sender's clock, s), p: [x, y, z], yaw, sp, m, j, js: [x, y, z, yaw, pitch, roll, steer, speed] }
  push(s, now) {
    if (this.offset == null) this.offset = now - s.t;
    this.offset = lerp(this.offset, now - s.t, 0.05);   // (follows a drifting clock)
    this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift();
    this.seen = now;
  }
  update(dt, now) {
    const S = this.snaps; if (!S.length) return;
    const t = now - this.offset - DELAY;
    let a = S[0], b = S[0];
    for (let i = 0; i < S.length - 1; i++) if (S[i].t <= t && S[i + 1].t >= t) { a = S[i]; b = S[i + 1]; break; }
    if (t > S[S.length - 1].t) a = b = S[S.length - 1];
    const k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
    this.pos.set(lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k), lerp(a.p[2], b.p[2], k));
    this.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; this.speed = lerp(a.sp, b.sp, k); this.mode = b.m; this.jeep = b.m === 'drive' ? b.j : -1;
    // a punch thrown (their count went up): play it here too
    if (b.pu != null) { if (this.pu != null && b.pu !== this.pu) { this.punchT = 0; this.punchSide = b.ps || 'R'; } this.pu = b.pu; }
    if (this.punchT >= 0) { this.punchT += dt; if (this.punchT > PUNCH_T) this.punchT = -1; }
    this.flinch = Math.max(0, this.flinch - dt * 3.5);
    // at the wheel: the jeep moves as they drive it, and they sit in it
    const J = this.jeep >= 0 ? jeeps.list[this.jeep] : null;
    if (J && a.js && b.js) {
      const q = i => lerp(a.js[i], b.js[i], k), yaw = a.js[3] + wrap(b.js[3] - a.js[3]) * k;
      poseJeep(J, q(0), q(1), q(2), yaw, q(4), q(5), q(6), q(7), dt);
      J.remote = this.id;
    }
    for (const o of jeeps.list) if (o.remote === this.id && o !== J) o.remote = null;   // (got out)
    if (!this.body) { this.tag.position.copy(this.pos).y += 2.1; return; }
    if (J) {
      J.body.updateMatrixWorld(true);
      this.body.position.copy(SEAT).applyMatrix4(J.body.matrixWorld); this.body.position.y -= this.hipH - 0.12;
      this.body.quaternion.copy(J.body.getWorldQuaternion(new THREE.Quaternion()));
    } else {
      this.body.position.copy(this.pos); this.body.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, this.yaw);
      if (this.mode === 'swim') this.body.position.y -= 1.1;
      // knocked out: on the ground
      this.fall = this.mode === 'down' ? Math.min(1, this.fall + dt * 2.6) : 0;
      if (this.fall) { this.body.rotation.set(-Math.PI / 2 * this.fall, this.yaw, 0, 'YXZ'); this.body.position.y += 0.12 * this.fall; }
    }
    // the walk: idle, walk and run blended by speed, the legs keeping pace
    const sp = J ? 0 : this.speed, A = this.acts;
    const wW = sp < 0.15 ? 0 : sp < 1.4 ? sp / 1.4 : Math.max(0, 1 - (sp - 1.4) / 3.6), wR = sp < 1.4 ? 0 : Math.min(1, (sp - 1.4) / 3.6);
    A.Idle?.setEffectiveWeight(Math.max(0, 1 - wW - wR)); A.Walk?.setEffectiveWeight(wW); A.Run?.setEffectiveWeight(wR);
    if (A.Walk) A.Walk.timeScale = clamp(sp / 0.95, 0.6, 1.6); if (A.Run) A.Run.timeScale = clamp(sp / 2.9, 0.7, 1.6);
    this.mixer.update(dt * (J ? 0.5 : 1));
    if (J) {   // seated, hands on the wheel
      for (const [side, sg] of [['L', 1], ['R', -1]]) {
        const [up, low] = this.legs[side]; if (up) { bend(up, this.body, 1, 0, 0, -1.45); bend(up, this.body, 0, 0, 1, sg * 0.12); } if (low) bend(low, this.body, 1, 0, 0, 1.35);
        const [ua, la] = this.arms[side]; if (ua) { bend(ua, this.body, 1, 0, 0, -0.6 + sg * (J.steer || 0) * 0.4); bend(ua, this.body, 0, 0, 1, sg * -0.3); } if (la) bend(la, this.body, 1, 0, 0, -1.0);
      }
    }
    if (!J && (this.punchT >= 0 || this.flinch > 0.01)) { this.fb ||= fightBones(this.body); fightPose(this.fb, this.body, this.punchT >= 0 ? 0.6 : 0, this.punchT, this.punchSide, this.flinch); }
    this.tag.position.copy(this.body.position).y += (J ? 1.6 : this.fall ? 0.7 : 2.05);
  }
  dispose() {
    this.gone = true; this.scene.remove(this.group);
    if (this.body) { this.mixer?.stopAllAction(); disposeLook(this.body); }
    this.tag.material.map.dispose(); this.tag.material.dispose();
    for (const j of jeeps.list) if (j.remote === this.id) j.remote = null;
  }
}
