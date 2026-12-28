// A joke at somebody's expense (E, held, by a person). Mostly they have no time for it, say so, and walk off; one time in three it
// is once too often, and you have a fight on your hands.
import { HIS } from '../audio/lines.js';
import { speak } from '../audio/voice.js';
import { people, sayTo, showWords, walkOff, setUpon } from './people.js';
import { CROWD } from '../audio/lines.js';

export const TEMPER = { odds: 0.35, last: '' };   // (how often they come at you)
const pick = a => a[Math.floor(Math.random() * a.length)];
export function tease(m, player) {
  if (!m?.body || m.dead || m.fight || m.seated || player.busy || player.drive || player.mount) return false;
  const key = 'tease' + (1 + Math.floor(Math.random() * 4)), text = HIS[key][0], v = speak('husband', text, { vol: 0.85 }), secs = v.T || 1.7;
  player.yaw = Math.atan2(m.pos.x - player.pos.x, m.pos.z - player.pos.z); player.sayT = secs; people.onToast?.(`\u201c${text}\u201d`, secs * 1000 + 500);
  m.turnTo = { x: player.pos.x, z: player.pos.z, t: secs + 1.5 }; m.g.hold = Math.max(m.g.hold || 0, secs + 1);
  setTimeout(() => {
    if (!m.body || m.dead || m.fight || people.talking === m || m.dist > 14) return;
    const angry = Math.random() < TEMPER.odds, say = angry ? 'cheek' : pick(['notime', 'busy']); TEMPER.last = angry ? 'angry' : 'off';
    sayTo(m, say); showWords(m, CROWD.adult[say], 2.8); if (angry) setUpon(m, player); else walkOff(m, player);
  }, secs * 1000 + 250);
  return true;
}
