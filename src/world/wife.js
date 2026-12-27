// She is at home, at any hour: at the range or the sink, by the window, at the shelves, on the sofa by the fire; and when
// you come in she turns to you and says something, by the hour, the weather and how long you were gone. The words are in
// audio/lines.js (AT_HOME). A prototype, as the leads all are: her looks and voice are to be the user's own.
import { castPerson, uncast, people, showWords } from './people.js';
import { houses, toWorld, roomNow } from './houses.js';
import { AT_HOME } from '../audio/lines.js';
import { speak, preload, voiceReady } from '../audio/voice.js';
import { person } from './names.js';
import { weather } from './weather.js';
import { sky } from './sky.js';
import { claim } from '../core/share.js';
import { together, stepTogether, openMenu, tickTogether } from './together.js';

export const wife = { m: null, line: '', said: 0 };
let H = null, home = false, awayT = 1e9, voice = null, next = 0, slept = false, was = [], calls = null;
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; }, pick = l => l[Math.random() * l.length | 0];
// where she may be: [room, a place of home.js or a sofa's number, what she does there]; and the way there through the arch
const PLACES = { range: ['k', 'range', 'idle'], sink: ['k', 'sink', 'idle2'], table: ['k', 'table', 'look'], window: ['l', 'window', 'look'], books: ['b', 'books', 'idle2'], hearth: ['h', 'hearth', 'idle'], chair: ['c', 5, 'sit'] };
const BY_HOUR = h => h < 5 || h >= 22 ? ['chair', 'hearth'] : h < 10 ? ['range', 'sink', 'range', 'table'] : h < 17 ? ['window', 'books', 'sink', 'chair', 'table'] : h < 20 ? ['range', 'table', 'sink', 'hearth'] : ['chair', 'hearth', 'books'];
const WAY = { k: [[-0.9, 1.3], [-2.85, 1.3], [-3.2, -1.0]], l: [[0.6, 2.3]], b: [[-0.6, -0.4]], h: [[0.6, 2.15], [3.3, 2.1]], c: [[0.6, -1.2], [3.4, -0.95]] };

export function wifeSlept() { slept = true; }
function build() {
  H = houses.home; if (!H?.spots || !people.ready) return; const s = H.spots.range;
  const m = wife.m = castPerson({ who: 'wife', name: person('sudha'), x: s.x, z: s.z, yaw: s.yaw, onTalk: () => openMenu(m, talk) }); together.m = m; m.home1 = true; m.g.nid = m.nid = 900; m.own = step; m.at = null; m.pos.y = s.y; m.path = [];
  voiceReady().then(() => preload(AT_HOME.map(([, t]) => ['wife', t]).slice(0, 24)));
}
/** a line that suits the moment, not one of the last few */
function talk(coming = false) {
  const h = sky.tod, part = h < 5 || h >= 21.5 ? 'night' : h < 11.5 ? 'morning' : h < 17 ? 'day' : 'evening', keys = [part];
  if (coming && slept) { keys.length = 0; keys.push('slept'); } else { if (weather.l.rain > 0.3) keys.push('rain'); if (coming && awayT > 240) keys.push('away'); if (!coming || Math.random() < 0.4) keys.push('any'); }
  let L = AT_HOME.filter(([k, t]) => keys.includes(k) && !was.includes(t)); if (!L.length) L = AT_HOME.filter(([k]) => keys.includes(k)); const [, text] = pick(L); was.push(text); if (was.length > 7) was.shift(); slept = false;
  claim(wife.m.g); voice?.stop(); const m = wife.m, v = voice = speak('wife', text, { at: { f: m.pos, dy: m.clip === 'sit' ? 1.05 : 1.5 }, vol: 0.95 }), T = v.T || 1.2 + text.length * 0.055; m.sayT = T; m.turnT = T + 2.5; showWords(m, text, T + 1.2); wife.line = text; wife.said++;
}
const seatOf = p => typeof PLACES[p][1] === 'number' ? H.sofas[PLACES[p][1]] : null;
function go(m, name) {
  const goal = PLACES[name], out = m.at ? WAY[PLACES[m.at][0]].slice().reverse() : [], into = WAY[goal[0]], s = seatOf(name) || H.spots[goal[1]], same = m.at && PLACES[m.at][0] === goal[0];
  if (m.clip === 'sit') { const q = seatOf(m.at); if (q) m.pos.set(q.x + Math.sin(q.yaw) * 0.55, H.floor, q.z + Math.cos(q.yaw) * 0.55); }
  m.path = [...(same ? out.slice(0, 1) : [...out, ...into]).map(([u, v]) => toWorld(H, u, v)), seatOf(name) ? [s.x + Math.sin(s.yaw) * 0.5, s.z + Math.cos(s.yaw) * 0.5] : [s.x, s.z]]; m.at = name; m.clip = m.rest = 'idle'; m.there = false;
}
// her own steps (people.js calls this in place of its own): along her way through the rooms, on the floor of the house
function step(m, dt, player) {
  if (together.mode !== 'home') { stepTogether(m, dt, player); return; }   // (out with you, or in bed)
  m.speed = 0; const turn = (y, k = 5) => { m.yaw += wrap(y - m.yaw) * (1 - Math.exp(-k * dt)); }, toYou = Math.atan2(player.pos.x - m.pos.x, player.pos.z - m.pos.z), near = home && Math.abs(player.pos.y - m.pos.y) < 2;
  if (m.turnT > 0) m.turnT -= dt; const heed = m.turnT > 0 && near;
  if (!m.at) { const n = pick(BY_HOUR(sky.tod)), s = seatOf(n) || H.spots[PLACES[n][1]]; m.at = n; m.pos.set(s.x, H.floor, s.z); m.yaw = s.yaw; m.there = true; next = 40 + Math.random() * 40; }
  if (!m.there) {
    if (heed && m.path.length) { turn(toYou); m.clip = 'idle'; return; }   // (she stops for you)
    const p = m.path[0]; if (p) { const dx = p[0] - m.pos.x, dz = p[1] - m.pos.z, l = Math.hypot(dx, dz); if (l < 0.12) { m.path.shift(); return; } const you = Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) < 0.8 && Math.abs(wrap(toYou - Math.atan2(dx, dz))) < 0.9; if (you && near && (m.waits = (m.waits || 0) + dt) < 4) { m.clip = 'idle'; return; } if (!you) m.waits = 0; const st = Math.min(l, 1.05 * dt); m.pos.x += dx / l * st; m.pos.z += dz / l * st; m.pos.y = H.floor; m.speed = 1.05; m.clip = 'idle'; turn(Math.atan2(dx, dz), 7); return; }
    m.there = true; next = 35 + Math.random() * 60;
  }
  const s = seatOf(m.at) || H.spots[PLACES[m.at][1]], sits = PLACES[m.at][2] === 'sit';
  if (sits) { const ps = player.sit; if (ps && Math.hypot(ps.x - s.x, ps.z - s.z) < 0.5) { next = 0; } m.clip = 'sit'; m.pos.set(s.x - Math.sin(s.yaw) * 0.05, s.y + 0.08 - (m.body?.sitHip ?? 0.5), s.z - Math.cos(s.yaw) * 0.05); turn(s.yaw, 8); }
  else { m.pos.y = H.floor; m.clip = heed ? 'idle' : PLACES[m.at][2]; turn(heed ? toYou : s.yaw); }
  if (heed) return; next -= dt; if (next <= 0) { const L = BY_HOUR(sky.tod).filter(n => n !== m.at && !(player.sit && seatOf(n) && Math.hypot(player.sit.x - seatOf(n).x, player.sit.z - seatOf(n).z) < 0.5)); go(m, pick(L)); }
}
/** where she is and is going, for the others in the room; and the same, heard from them */
export const wifeAt = () => [Object.keys(PLACES).indexOf(wife.m.at), wife.m.there ? 1 : 0];
export function wifeIs(i, there) {
  const m = wife.m, n = Object.keys(PLACES)[i]; if (!m || !n) return; if (m.at !== n || m.there !== !!there) { const s = seatOf(n) || H.spots[PLACES[n][1]]; m.at = n; m.there = !!there; m.path = there ? [] : [[s.x, s.z]]; next = 30; }
}
const m0 = () => { const m = wife.m; if (voice && !voice.over && m.sayT > 0 && !(m.voice && !m.voice.over)) m.sayLevel = voice.level(); };
/** each frame; off: she is wanted elsewhere (the story) */
export function updateWife(dt, player, off) {
  if (off) { if (wife.m) { together.end(); uncast(wife.m); wife.m = null; voice?.stop(); } return; }
  if (!wife.m) { build(); if (!wife.m) return; }
  tickTogether(dt, player, H); if (together.mode !== 'home') { home = true; awayT = 0; calls = null; m0(); return; }
  const m = wife.m, inside = !!roomNow(H, player.pos); m.sayLevel = voice && !voice.over && m.sayT > 0 ? voice.level() : -1;
  if (inside && !home) { if (awayT > 12 && m.body) calls = 0.9; home = true; } else if (!inside && home) { home = false; awayT = 0; } if (!home) awayT += dt;
  // (a moment after you are in, once you are near enough to be greeted across the room)
  if (calls !== null && home) { calls -= dt; if (calls <= 0 && player.pos.y - H.floor < 1.5) { calls = null; talk(true); awayT = 0; if (m.clip !== 'sit' && Math.random() < 0.5) m.waveT = 1.6; } } else if (!home) calls = null;
}
