// Play together: anybody opens a room and gets a six-letter code; friends type it, or open the link, and are in the same
// hills. Up to 4 players. Two ways between them:
//   the room (server/rooms.js, a WebSocket)   who is in, looks, what is said, a blow, a hand held out, a jeep left standing, a death: what must arrive
//   the mesh (mesh.js, straight to each)      where everybody is, 20 times a second, and the valley's people and animals (life.js): what must be quick
// Where two cannot be linked straight, their states go through the room, 10 times a second. Nobody owns the room: the
// keeper (net.state 'host': whoever has been in longest) gives it the time and the weather, and when they leave the next one does.
import { Remote, links } from './remote.js';
import { Mesh } from './mesh.js';
import { normCode, okState } from './code.js';
import { player, character, cam } from '../player/player.js';
import { planeState } from '../world/planes.js';
import { jeeps, jeepState, poseJeep } from '../world/jeeps.js';
import { sky, setTime } from '../world/sky.js';
import { weather, setWeather, KINDS } from '../world/weather.js';
import { lifeStarts, lifeEnds, lifeTick, lifeHeard, lifeEvent, lifeAll, lifeIs, lifeWithout } from './life.js';

export { normCode };
export const MAX = 4;
const RATE = 20, FAR = 200, QUIET = 12;   // (states a second; m, beyond which fewer do; s without a word before a friend is taken from sight)
const env = import.meta.env || {}, ROOMS = (env.VITE_ROOMS_URL || (env.DEV ? `ws://${location.hostname}:${+new URLSearchParams(location.search).get('roomsport') || 8787}` : '')).replace(/^http/, 'ws').replace(/\/+$/, '');
// roster: everybody else in the room (id -> { id, name, look, color, lost }); remotes: those of them seen in the hills
export const net = { playing: false, onChat: null, onHit: null, onHand: null, onGoTo: null, state: 'off', code: '', myId: '', color: '#e9c46a', name: '', error: '', pvp: false, cut: false, roster: new Map(), remotes: new Map(), onChange: null, onToast: null, scene: null };
try { net.name = localStorage.getItem('wl-name') || ''; } catch (e) { }
let ws = null, mesh = null, token = '', keeper = '', sendT = 0, tickN = 0, lastTick = 0, worldT = 0, worldWas = '', relayWas = '', relayT = 0, wasDrive = null, left = null, retry = 0, retryT = 0, joinT = 0, unheard = 0;
const forced = /[?&]relay\b/.test(location.search);   // (?relay: as if no straight link could be made, to test the way through the room)
const now = () => performance.now() / 1000, inRoom = () => net.state === 'host' || net.state === 'guest';
const changed = () => net.onChange?.();
const toast = t => net.onToast?.(t);
const myName = () => (net.name || '').trim().slice(0, 20) || 'Wanderer';
const say = m => { if (ws?.readyState !== 1) return false; ws.send(JSON.stringify(m)); return true; };

export function initNet(scene) { net.scene = scene; }
export function setName(n) { n = (n || '').slice(0, 20); if (n === net.name) return; net.name = n; try { localStorage.setItem('wl-name', n); } catch (e) { } shareLook(); }
// your wanderer changed: the others see it too
export function shareLook() { if (inRoom()) say({ k: 'look', name: myName(), look: character.look }); }
/** straight to them, or through the room? */
export const linkOf = id => !forced && mesh?.ready(id) ? 'direct' : 'room';

/* ---------- into a room, and out of it ---------- */
export function createRoom({ pvp = false } = {}) { enter('new' + (pvp ? '?pvp=1' : '')); }
export function joinRoom(raw) {
  const code = normCode(raw);
  if (code.length !== 6) { net.error = 'A room code has 6 letters and numbers'; changed(); return; }
  enter(code);
}
function enter(path) {
  leaveRoom(true); net.error = '';
  if (!ROOMS) { net.error = 'Playing together is not set up in this copy of the game'; changed(); return; }
  net.state = 'connecting'; token = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); changed();
  joinT = setTimeout(() => { if (net.state === 'connecting') fail('The room service did not answer. Check the internet connection and try again.'); }, 15000);
  connect(path);
}
function connect(path) {
  let s; try { s = new WebSocket(`${ROOMS}/room/${path}`); } catch (e) { fail('Could not reach the room service'); return; }
  ws = s; unheard = 0;
  s.onopen = () => { if (ws === s) say({ k: 'hello', token, name: myName(), look: character.look }); };
  s.onmessage = e => { if (ws !== s) return; unheard = 0; if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m && typeof m === 'object') heard(m); };
  s.onclose = () => { if (ws === s) dropped(); };
}
// the line to the room went. In a room, it is taken up again (the friends linked straight stay in sight meanwhile)
function dropped() {
  ws = null;
  if (net.state === 'connecting') { fail('Could not reach the room service. Check the internet connection, or try again later.'); return; }
  if (!inRoom()) return;
  if (!net.cut) { net.cut = true; retry = 0; toast('The connection to the room was lost. Connecting again…'); changed(); }
  if (retry >= 9) { const c = net.code; fail(`Could not get back into the room. It may still be open: join again with the code ${c}`); return; }
  retryT = setTimeout(() => connect(net.code), Math.min(15000, 500 * 2 ** retry++) * (0.8 + Math.random() * 0.4));
}
function fail(msg) { leaveRoom(true); net.error = msg; toast(msg); changed(); }
export function leaveRoom(quiet) {
  clearTimeout(joinT); clearTimeout(retryT);
  const was = inRoom(), s = ws; if (was) say({ k: 'bye' });
  ws = null; if (s) { try { s.close(1000); } catch (e) { } }
  mesh?.close(); mesh = null;
  for (const r of net.remotes.values()) r.dispose();
  net.remotes.clear(); net.roster.clear();
  net.state = 'off'; net.code = net.myId = keeper = ''; net.cut = net.pvp = false; lastTick = 0; left = wasDrive = null;
  lifeEnds(); movedJeep.clear(); if (!quiet && was) toast('You left the room');
  changed();
}

/* ---------- what the room says ---------- */
function heard(m) {
  if (m.k === 'welcome') welcome(m);
  else if (m.k === 'none') fail(net.cut ? 'The room has closed' : 'No room with that code');
  else if (m.k === 'full') fail(`That room is full (${MAX} players)`);
  else if (!inRoom()) return;
  else if (m.k === 'join' || m.k === 'back') {
    const old = net.roster.get(m.p?.id), lost = old?.lost; meet(m.p); keeps(m.keeper); if (!old) toast(m.p.name + ' joined'); else if (lost) toast(m.p.name + ' is back');
    if (net.state === 'host') tellWorld(m.p.id); changed();
  } else if (m.k === 'leave') { keeps(m.keeper); part(m.id); }
  else if (m.k === 'lost') { keeps(m.keeper); const p = net.roster.get(m.id); if (p) p.lost = true; changed(); }
  else if (m.k === 'sig') mesh?.hear(m.by, m.d);
  else if (m.k === 's') state(m.id, m);
  else if (m.k === 'l') { if (net.roster.has(m.id)) lifeHeard(m.id, m); }
  else if (m.k === 'ev') lifeEvent(m);
  else if (m.k === 'chat') { const p = net.roster.get(m.id); if (p) net.onChat?.(p.name, p.color, String(m.text).slice(0, 200)); }
  else if (m.k === 'look') { const p = net.roster.get(m.id), r = net.remotes.get(m.id); if (p) { p.name = m.name; p.look = m.look; } if (r) { r.setName(m.name); r.setLook(m.look); } changed(); }
  else if (m.k === 'world') applyWorld(m, true);
  else if (m.k === 'jeep') { movedJeep.set(m.i, now()); standJeep(m.i, m.s, m.id); }
  else if (m.k === 'hit') { const d = Math.min(25, +m.dmg || 0); if (d > 0 && net.pvp) net.onHit?.(d, { x: m.from?.[0] ?? player.pos.x, z: m.from?.[1] ?? player.pos.z }); }
  else if (m.k === 'hand') net.onHand?.(m);
}
function welcome(m) {
  clearTimeout(joinT); const again = net.cut && net.myId === m.you.id;
  if (!again) { mesh?.close(); for (const id of [...net.roster.keys()]) part(id, true); mesh = new Mesh({ me: m.you.id, signal: (to, d) => say({ k: 'sig', to, d }), data: (id, x) => { if (x.k === 's') state(id, x); else if (x.k === 'l' && net.roster.has(id)) lifeHeard(id, x); }, changed }); }
  net.myId = m.you.id; net.color = m.you.color; net.code = m.code; net.pvp = !!m.pvp; net.cut = false; retry = 0; relayWas = '';
  for (const id of [...net.roster.keys()]) if (!m.roster.some(p => p.id === id)) part(id);
  for (const p of m.roster) meet(p);
  keeper = m.keeper || net.myId; if (!again) lifeStarts({ me: net.myId, keeper: () => keeper, players, send: sendLife, sure: e => say({ k: 'ev', ...e }), relayed: () => [...net.roster].some(([id, p]) => !p.lost && linkOf(id) !== 'direct'), jeeps: () => jeeps.list.map((j, i) => driven(j, i) ? null : jeepState(j)), jeepsAre: l => l.forEach((s, i) => { if (now() - (movedJeep.get(i) || -99) > 6) standJeep(i, s); }) });
  if (!again && m.world) applyWorld(m.world, true);
  net.state = 'guest'; keeps(m.keeper, true);
  if (again) toast('Back in the room');
  else toast(m.roster.length ? `Joined room ${m.code} with ${m.roster.map(p => p.name).join(', ')}` : m.world ? `Joined room ${m.code}. Nobody else is here yet.` : `Room ${m.code} is open. Share the code with your friends.`);
  changed();
}
function keeps(id, quiet) {
  keeper = id || net.myId; const s = keeper === net.myId ? 'host' : 'guest'; if (s === net.state) return; net.state = s;
  if (s === 'host') { tellWorld(); if (!quiet) toast('You keep the time and the weather of this room now'); }
}
function meet(p) {
  if (!p?.id || p.id === net.myId) return;
  const old = net.roster.get(p.id); if (old) { Object.assign(old, p, { lost: false }); const r = net.remotes.get(p.id); if (r) { r.setName(p.name); r.setLook(p.look); } return; }
  net.roster.set(p.id, { ...p, lost: false }); show(p.id); if (!forced) mesh.add(p.id);
}
function show(id) { const p = net.roster.get(id); if (!p || !net.scene) return null; const r = new Remote(net.scene, p); r.seen = now(); net.remotes.set(id, r); return r; }
function hide(id) { const r = net.remotes.get(id); if (r) { r.dispose(); net.remotes.delete(id); } }
function part(id, quiet) { const p = net.roster.get(id); if (!p) return; net.roster.delete(id); mesh?.remove(id); hide(id); lifeWithout(id); if (!quiet) { toast(p.name + ' left'); changed(); } }
// a friend's state, by either way
function state(id, s) {
  if (!net.roster.has(id) || !okState(s)) return;
  let r = net.remotes.get(id); if (!r) { r = show(id); if (!r) return; changed(); }
  r.push(s, now()); if (s.w && id === keeper) applyWorld({ tod: s.w[0], kind: s.w[1] }, false);
}

/* ---------- the time, the weather and the jeeps ---------- */
const world = () => ({ tod: +sky.tod.toFixed(3), kind: weather.to });
function tellWorld(to) { worldT = 60; worldWas = weather.to; say({ k: 'world', to, ...world(), jeeps: jeeps.list.map(jeepState), life: lifeAll() }); }
function applyWorld(w, snap) {
  if (!w || !(w.tod >= 0 && w.tod <= 24)) return;
  const d = Math.abs(w.tod - sky.tod), off = Math.min(d, 24 - d);
  if (snap || off > 0.05) setTime(w.tod);   // (only when it has drifted: three minutes of game time)
  if (KINDS[w.kind] && weather.to !== w.kind) setWeather(w.kind, snap ? 0 : 40);
  if (Array.isArray(w.jeeps)) w.jeeps.forEach((s, i) => standJeep(i, s));
  if (w.life) lifeIs(w.life);
}
// the others, as the valley's life knows them: where they are, and whether their game is one that can move things
const players = () => [...net.remotes.values()].filter(r => r.snaps.length).map(r => ({ id: r.id, pos: r.pos, active: !r.latest?.hid && now() - r.seen < 3 }));
function sendLife(m) { const line = JSON.stringify(m), via = []; for (const [id, p] of net.roster) if (linkOf(id) === 'direct') mesh.send(id, line); else if (!p.lost) via.push(id); if (via.length) say({ ...m, to: via }); }
// a jeep standing where somebody left it (one that is being driven goes by its driver; by: who got out of it just now)
const movedJeep = new Map();   // (jeep -> when somebody last got out of it: what the keeper says of it may be older)
const driven = (j, i, by) => player.drive === j || [...net.remotes.values()].some(r => r.id !== by && r.latest?.m === 'drive' && r.latest.j === i);
function standJeep(i, s, by) { const j = jeeps.list[i]; if (j && Array.isArray(s) && s.length === 8 && s.every(Number.isFinite) && !driven(j, i, by) && jeepState(j).some((v, n) => n < 7 && Math.abs(v - s[n]) > 0.02)) poseJeep(j, ...s.slice(0, 7), 0, 0); }

/* ---------- to one friend ---------- */
export function sendHit(id, dmg) { if (net.pvp) say({ k: 'hit', to: id, dmg: Math.min(25, dmg), from: [+player.pos.x.toFixed(2), +player.pos.z.toFixed(2)] }); }
/** something said to the room; false if it could not be sent */
export const sendChat = text => inRoom() && say({ k: 'chat', text });
// a hand held out, taken, let go
export function sendHand(id, a) { say({ k: 'hand', to: id, a }); }

/* ---------- each frame ---------- */
// the horse someone rides, by their id: yours, or a friend's stand-in (for a friend riding behind either)
links.horseOf = id => id === net.myId ? player.mount : net.remotes.get(id)?.horse?.a || null;
function localState() {
  const c = player.carry;
  const p = player.pos, m = player.thrown ? player.thrown.kind === 'sky' ? 'sky' : 'roll' : player.knockedOut ? 'down' : player.drive ? 'drive' : c ? (c.kind === 'jeep' ? 'jeep' : c.kind === 'train' ? 'sit' : 'pillion') : player.mount ? 'ride' : player.sit ? 'sit' : player.swimming ? 'swim' : player.vault ? (player.vault.kind || (player.vault.climb ? 'climb' : 'vault')) : player.landT > 0 ? 'land' : !player.ground && player.leap ? 'jump' : 'walk';   // (T16 F6: the move itself, hop, vault or climb; a jump; a hard landing)
  const s = { k: 's', t: +now().toFixed(3), p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], yaw: +player.yaw.toFixed(3), sp: +player.speed.toFixed(2), m, pu: player.punchSeq || 0, ps: player.punchSide || 'R' };
  if (player.drive?.plane) { s.j = -1; s.fl = planeState(player.drive); } else if (player.drive) { s.j = jeeps.list.indexOf(player.drive); s.js = jeepState(player.drive); if (jeeps.headOn) s.hl = 1; }
  if (m === 'sky' && player.thrown.chute) s.ch = +(1 + player.thrown.k).toFixed(2);
  if (document.hidden || !net.playing) s.hid = 1;   // (nobody's people and animals can be moved from here)
  // the seat held (see seats.js): which jeep and place in it, whose horse, which bench and which half
  if (c?.kind === 'jeep') { s.j = c.j; s.st = c.st; }
  if (c?.kind === 'pillion') s.on = c.on;
  if (m === 'ride') s.hv = player.mount.variant || 'bay';
  if (m === 'sit' && player.sit?.si != null) { s.si = player.sit.si; if (player.sit.sp != null) s.sp = player.sit.sp; }
  if (player.gunOut) { s.gu = player.gunOut; s.ga = [player.aimYaw != null ? 1 : 0, +cam.pitch.toFixed(2)]; if (player.gunLoad >= 0) s.gl = +player.gunLoad.toFixed(2); } if (player.gunSeq) s.gq = player.gunSeq;   // (a gun in the hands: aimed, how high; loading; shots so far)
  if (player.vault) s.vd = +player.vault.dur.toFixed(2);
  if (player.emote) { s.em = player.emote.name; s.es = player.emote.seq; }
  if (player.hand) s.hh = player.hand.id;   // (how long their vault takes, to play it at that pace)
  return s;
}
// where I am, to everybody: straight to those it can go straight to, and once through the room for all the rest
function sendState(all) {
  if (!net.roster.size) return;
  const s = localState(), t = now(), via = []; tickN++;
  if (net.state === 'host' && (all || tickN % RATE === 0)) s.w = [+sky.tod.toFixed(3), weather.to];
  const line = JSON.stringify(s);
  for (const [id, p] of net.roster) {
    const far = (net.remotes.get(id)?.away ?? 0) > FAR;
    if (linkOf(id) === 'direct') { if (all || s.w || !far || tickN % 3 === 0) mesh.send(id, line); }
    else if (!p.lost && (all || s.w || tickN % (far ? 5 : 2) === 0)) via.push(id);
  }
  // (through the room each message counts against what is free: standing still, one every two seconds)
  if (via.length) { const same = JSON.stringify({ ...s, t: 0, w: 0, via }); if (all || same !== relayWas || t - relayT > 2) { relayWas = same; relayT = t; say({ ...s, w: net.state === 'host' ? [+sky.tod.toFixed(3), weather.to] : undefined, to: via }); } }
}
export function netTick(dt) {
  if (!inRoom()) { lastTick = 0; return; }
  const t = now();
  // this page itself was frozen (a stall, a hidden tab): nobody else went quiet, so restart their clocks
  if (lastTick && t - lastTick > 2) for (const r of net.remotes.values()) r.seen += t - lastTick;
  lastTick = t;
  for (const r of [...net.remotes.values()]) {
    r.away = Math.hypot(r.pos.x - player.pos.x, r.pos.z - player.pos.z); r.update(dt, t);
    if (t - r.seen > QUIET) { hide(r.id); changed(); }   // (a closed laptop: still in the room, but not in sight until they are heard again)
  }
  lifeTick(dt, net.playing && !document.hidden);
  sendT -= dt; if (sendT <= 0) { sendT = Math.max(0, sendT + 1 / RATE); sendState(false); }
  // a jeep I got out of: where it stands, once at once and once when it has settled
  if (wasDrive && !wasDrive.plane && player.drive !== wasDrive) left = { j: wasDrive, at: [t, t + 1.5, t + 6, t + 14] }; wasDrive = player.drive || null;
  if (left && t >= left.at[0]) { left.at.shift(); movedJeep.set(jeeps.list.indexOf(left.j), t); if (player.drive !== left.j && !left.j.remote) say({ k: 'jeep', i: jeeps.list.indexOf(left.j), s: jeepState(left.j) }); if (!left.at.length) left = null; }
  if (net.state === 'host') { worldT -= dt; if (worldT <= 0 || weather.to !== worldWas) tellWorld(); }
}
addEventListener('pagehide', () => leaveRoom(true));
// a hidden tab gets no animation frames, so netTick stops. Timers still run (about once a second): go on telling the room we are here
setInterval(() => { if (document.hidden && inRoom()) sendState(true); }, 1000);
// is the line to the room alive? (the room answers these in its sleep, for nothing)
setInterval(() => { if (!ws || ws.readyState !== 1) return; if (++unheard > 3) { const s = ws; s.onclose = null; try { s.close(); } catch (e) { } dropped(); } else ws.send('ping'); }, 10000);
