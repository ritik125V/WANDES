// The three together, in the valley: a test stage, not part of the game or of the story (nothing here is anyone's fate or
// character). It stands the wife and the daughter beside whoever is played, lets them keep near him, and plays each through
// moods, gestures and lines. In the test mode: const f = await (await __wl.family()).stage(__wl)
import { castPerson, uncast } from '../world/people.js';
import { behaviour } from '../player/player.js';
import { speak, voiceReady } from '../audio/voice.js';
import { SAMPLES } from '../audio/lines.js';
import { storyLook } from './cast.js';

export async function stage(wl, { husband = true, gap = 1.7 } = {}) {
  const p = wl.player; await voiceReady(); if (husband) { const L = await import('../player/player.js'); await L.setLook(storyLook(), false); }
  const at = (u, v) => [p.pos.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * v, p.pos.z - Math.sin(p.yaw) * u + Math.cos(p.yaw) * v];
  const put = (who, name, u, v) => { const [x, z] = at(u, v); return castPerson({ who, name, x, z, yaw: Math.atan2(p.pos.x - x, p.pos.z - z), rest: 'idle' }); };
  const S = { wife: put('wife', 'Wife (prototype)', gap * 0.75, gap), daughter: put('daughter', 'Daughter (prototype)', -gap * 0.6, gap * 0.9), following: false };
  const timer = setInterval(() => { if (!S.following) return;
    // near him, each in her own way: his wife at his side, the child in her own time, sometimes ahead
    const t = performance.now() / 1000; for (const [m, u, v, pace] of [[S.wife, 0.95, -0.35, 1.32], [S.daughter, -0.9 + Math.sin(t * 0.4) * 0.5, 0.5 + Math.sin(t * 0.7) * 0.9, 1.5]]) { const [x, z] = at(u, v), d = Math.hypot(m.pos.x - x, m.pos.z - z); if (d > 0.7) { m.fx.x = x; m.fx.z = z; } m.pace = d > 4 ? 3.4 : pace; m.fx.yaw = p.yaw; }
  }, 120);
  /** who: 'husband' | 'wife' | 'daughter' */
  const be = who => who === 'husband' ? behaviour() : S[who].body?.be;
  return Object.assign(S, {
    be, feel(who, mood) { if (who === 'husband') behaviour()?.feel(mood); else S[who].mood = mood; },
    gesture: (who, g, hand) => be(who)?.gesture(g, hand), react: (who, r) => be(who)?.react(r),
    /** the sample line for a feeling: said, felt and gestured */
    say(who, mood) {
      const L = SAMPLES[who].find(l => l[0] === mood); if (!L) return 0; const m = who === 'husband' ? p : S[who]; this.feel(who, mood); const v = speak(who, L[1], { at: who === 'husband' ? null : { x: m.pos.x, y: m.pos.y + 1.4, z: m.pos.z } }), T = v.T || 2.5; m.sayT = T; be(who)?.gestureFor(mood);
      const i = setInterval(() => { m.sayLevel = v.level(); if (who === 'husband') m.sayT -= 0.033; if (v.over || m.sayT <= 0) { clearInterval(i); m.sayLevel = -1; if (who === 'husband') m.sayT = 0; } }, 33); return T;
    },
    end() { clearInterval(timer); uncast(S.wife); uncast(S.daughter); },
  });
}
