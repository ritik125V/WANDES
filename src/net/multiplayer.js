// Play together: one player opens a room and gets a six-letter code; friends type the code to join. Browsers
// talk to each other directly (WebRTC, through PeerJS: its free public server only introduces them). The one
// who opened the room is the host: everyone sends their state to the host about 12 times a second and the host
// passes it on to the rest, along with the time of day, the weather and where the jeeps stand. Up to 8 players.
import { Peer } from 'peerjs';
import { Remote, links } from './remote.js';
import { player, character, cam } from '../player/player.js';
import { jeeps, jeepState, poseJeep } from '../world/jeeps.js';
import { sky, setTime } from '../world/sky.js';
import { weather, setWeather } from '../world/weather.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PREFIX = 'wanderlust-v1-', MAX = 8, RATE = 12;
const COLORS = ['#e9c46a', '#5fb3d9', '#f28482', '#84c99a', '#c39bd3', '#f4a261', '#7fd1c7', '#e5989b'];
export const net = { via: '', relay: false, onHit: null, onHand: null, state: 'off', code: '', myId: '', color: COLORS[0], name: '', error: '', remotes: new Map(), onChange: null, onToast: null, scene: null };
try { net.name = localStorage.getItem('wl-name') || ''; } catch (e) { }
let peer = null, conns = new Map(), sendT = 0, worldT = 0, joinTimer = 0, colorN = 1, lastTick = 0, hostSeen = 0;
const now = () => performance.now() / 1000;
const changed = () => net.onChange?.();
const toast = t => net.onToast?.(t);
const myName = () => (net.name || '').trim().slice(0, 20) || 'Wanderer';
const look = () => character.look;
const me = () => ({ id: net.myId, name: myName(), look: look(), color: net.color });

export function initNet(scene) { net.scene = scene; }
export function setName(n) { net.name = (n || '').slice(0, 20); try { localStorage.setItem('wl-name', net.name); } catch (e) { } if (net.state === 'host' || net.state === 'guest') broadcast({ k: 'look', ...me() }); }
// your wanderer changed: the others see it too
export function shareLook() { if (net.state === 'host' || net.state === 'guest') broadcast({ k: 'look', ...me() }); }
export const normCode = c => (c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').slice(0, 6);
const newCode = () => Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

/* ---------- how two browsers reach each other ---------- */
// Same Wi-Fi: directly. Different networks: STUN tells each browser its public address and they try to meet
// through both routers; when a router will not allow that (mobile data, broadband that shares one public address
// between many homes), a TURN relay passes the game data along. PeerJS's own free relays no longer exist, so the
// game asks its own server (functions/api/turn.js, Cloudflare) for relay logins. Without them (local dev, or the
// relay not set up) only direct links work. A fixed relay can also be given at build time: VITE_TURN_URLS
// (comma-separated), VITE_TURN_USER, VITE_TURN_PASS.
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
let ice = null, iceAt = 0, epoch = 0;   // (epoch: bumped on leaving, so a room asked for before then is dropped)
async function iceServers() {
  if (ice && performance.now() - iceAt < 3 * 3600e3) return ice;
  let list = [...STUN];
  const env = import.meta.env || {};
  if (env.VITE_TURN_URLS) list.push({ urls: env.VITE_TURN_URLS.split(',').map(u => u.trim()), username: env.VITE_TURN_USER, credential: env.VITE_TURN_PASS });
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(import.meta.env.BASE_URL + 'api/turn', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
    if (r.ok) { const j = await r.json(); if (Array.isArray(j.iceServers) && j.iceServers.length) list = [...j.iceServers, ...STUN.slice(0)]; }
  } catch (e) { /* no relay service here: direct links only */ }
  net.relay = list.some(s => [].concat(s.urls).some(u => /^turns?:/.test(u)));
  ice = list; iceAt = performance.now(); return list;
}
// once connected: directly, or through the relay (shown in Play together)
async function linkKind(c) {
  try {
    const st = await c.peerConnection?.getStats(); if (!st) return '';
    let pair = null; st.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId); });
    if (!pair) st.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
    const loc = pair && st.get(pair.localCandidateId), rem = pair && st.get(pair.remoteCandidateId);
    return loc?.candidateType === 'relay' || rem?.candidateType === 'relay' ? 'relay' : pair ? 'direct' : '';
  } catch (e) { return ''; }
}

function fail(msg) { net.error = msg; leaveRoom(true); toast(msg); }
// to everyone else: from the host, every guest (but `except`); from a guest, the host
function broadcast(m, except) {
  for (const [id, c] of conns) if (id !== except && c.open) { try { c.send(m); } catch (e) { } }
}

/* ---------- the host ---------- */
export async function createRoom(tries = 0) {
  if (tries === 0) leaveRoom(true);
  net.state = 'connecting'; net.error = ''; changed();
  const my = ++epoch, code = newCode(), config = { iceServers: await iceServers() };
  if (my !== epoch || net.state !== 'connecting') return;   // (cancelled while asking)
  peer = new Peer(PREFIX + code, { debug: 1, config });
  peer.on('open', id => { net.state = 'host'; net.code = code; net.myId = id; net.color = COLORS[0]; colorN = 1; changed(); toast(`Room ${code} is open. Share the code with your friends.`); });
  peer.on('connection', c => hostAccept(c));
  peer.on('disconnected', () => { if (net.state === 'host') try { peer.reconnect(); } catch (e) { } });   // (from the introducer only: players stay connected)
  peer.on('error', e => {
    if (e.type === 'unavailable-id' && tries < 5) { peer.destroy(); createRoom(tries + 1); return; }
    if (net.state === 'connecting') fail(e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'Could not reach the room service. Check the internet connection.' : 'Could not open a room (' + e.type + ')');
    else console.warn('net', e);
  });
}
function hostAccept(c) {
  c.on('data', m => {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'hello') {
      if (conns.size >= MAX - 1) { c.send({ k: 'full' }); setTimeout(() => c.close(), 300); return; }
      const info = { id: c.peer, name: String(m.name || 'Wanderer').slice(0, 20), look: m.look || null, color: COLORS[colorN++ % COLORS.length] };
      conns.set(c.peer, c); addRemote(info);
      linkKind(c).then(v => { const r = net.remotes.get(c.peer); if (r) { r.via = v; net.via = [...net.remotes.values()].some(x => x.via === 'relay') ? 'relay' : 'direct'; changed(); } });
      c.send({ k: 'welcome', you: { id: c.peer, color: info.color }, roster: [me(), ...[...net.remotes.values()].filter(r => r.id !== c.peer).map(r => ({ id: r.id, name: r.name, look: r.lookData, color: r.color }))], world: world(), jeeps: jeeps.list.map(jeepState) });
      broadcast({ k: 'join', p: info }, c.peer);
      toast(info.name + ' joined'); changed();
    } else if (m.k === 's') { net.remotes.get(c.peer)?.push(m, now()); broadcast({ ...m, id: c.peer }, c.peer); }
    else if (m.k === 'hit') { if (m.to === net.myId) gotHit(m); else { const t = conns.get(m.to); if (t?.open) t.send({ ...m, by: c.peer }); } }
    else if (m.k === 'hand') { if (m.to === net.myId) net.onHand?.({ ...m, by: c.peer }); else { const t = conns.get(m.to); if (t?.open) t.send({ ...m, by: c.peer }); } }
    else if (m.k === 'look') { const r = net.remotes.get(c.peer); if (r) { r.setName(m.name); r.lookData = m.look; r.setLook(m.look); } broadcast({ ...m, id: c.peer }, c.peer); changed(); }
  });
  c.on('close', () => dropPeer(c.peer, true));
  c.on('error', () => dropPeer(c.peer, true));
}
const world = () => ({ tod: +sky.tod.toFixed(3), kind: weather.to });

/* ---------- a guest ---------- */
export async function joinRoom(raw) {
  const code = normCode(raw);
  if (code.length !== 6) { net.error = 'A room code has 6 letters and numbers'; changed(); return; }
  leaveRoom(true); net.state = 'connecting'; net.error = ''; changed();
  const my = ++epoch, config = { iceServers: await iceServers() };
  if (my !== epoch || net.state !== 'connecting') return;
  peer = new Peer({ debug: 1, config });
  peer.on('open', id => {
    net.myId = id;
    const c = peer.connect(PREFIX + code, { reliable: true });
    // the room was found once the two browsers start trying routes to each other; if none works, say that, not
    // "no room" (that message was shown to friends on other networks when the code was right)
    let found = false;
    const noRoute = () => fail(net.relay ? 'Found the room, but could not connect to it, even through the relay. A strict network (office or college Wi-Fi, a VPN) may be blocking it: try mobile data.'
      : 'Found the room, but your networks will not let the two games connect directly, and no relay is set up here. Try the same Wi-Fi, or the online version of the game.');
    c.on('iceStateChanged', st => { if (st === 'checking' || st === 'connected' || st === 'completed') found = true; if (st === 'failed' && net.state === 'connecting') noRoute(); });
    clearTimeout(joinTimer); joinTimer = setTimeout(() => { if (net.state === 'connecting') found ? noRoute() : fail('No room with that code (or it could not be reached)'); }, 20000);
    c.on('open', () => { conns.set('host', c); c.send({ k: 'hello', ...me() }); linkKind(c).then(v => { net.via = v; changed(); }); });
    c.on('data', m => guestData(m, code));
    // closed: by the host, or because this page went quiet (a frozen tab, a sleeping laptop) and the host let it go;
    // T6 F1: a guest back from a freeze was told the room had closed when it was still open
    c.on('close', () => {
      if (net.state !== 'guest') return;
      const t = now(), frozen = (lastTick && t - lastTick > 2) || (hostSeen && t - hostSeen > 8);
      toast(frozen ? 'You were away too long and dropped out of the room. It is still open: join again with the code ' + code : 'The room was closed by its host');
      leaveRoom(true);
    });
  });
  peer.on('error', e => {
    if (e.type === 'peer-unavailable') fail('No room with that code');
    else if (net.state === 'connecting') fail(e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'Could not reach the room service. Check the internet connection.' : 'Could not join (' + e.type + ')');
    else console.warn('net', e);
  });
}
function guestData(m, code) {
  if (!m || typeof m !== 'object') return;
  hostSeen = now();
  if (m.k === 'gone') { toast(m.why === 'quiet' ? 'You were away too long and left the room. Join again with the code.' : 'You left the room'); leaveRoom(true); return; }
  if (m.k === 'welcome') {
    clearTimeout(joinTimer); net.state = 'guest'; net.code = code; net.color = m.you.color;
    for (const p of m.roster) if (p.id !== net.myId) addRemote(p);
    applyWorld(m.world, true);
    m.jeeps?.forEach((s, i) => { const j = jeeps.list[i]; if (j && player.drive !== j) poseJeep(j, ...s.slice(0, 7), 0, 0); });
    toast(`Joined room ${code}` + (net.remotes.size ? ' with ' + [...net.remotes.values()].map(r => r.name).join(', ') : '')); changed();
  } else if (m.k === 'join') { addRemote(m.p); toast(m.p.name + ' joined'); changed(); }
  else if (m.k === 'leave') dropPeer(m.id, false);
  else if (m.k === 's') net.remotes.get(m.id)?.push(m, now());
  else if (m.k === 'look') { const r = net.remotes.get(m.id); if (r) { r.setName(m.name); r.lookData = m.look; r.setLook(m.look); } changed(); }
  else if (m.k === 'world') applyWorld(m, false);
  else if (m.k === 'hit') gotHit(m);
  else if (m.k === 'hand') net.onHand?.(m);
  else if (m.k === 'full') fail('That room is full (8 players)');
}
// the host's time and weather
function applyWorld(w, snap) {
  if (!w) return;
  const d = Math.abs(w.tod - sky.tod), off = Math.min(d, 24 - d);
  if (snap || off > 0.05) setTime(w.tod);   // (only when it has drifted: three minutes of game time)
  if (w.kind && weather.to !== w.kind) setWeather(w.kind, snap ? 0 : 40);
}

/* ---------- a punch between players ---------- */
// you hit a friend: tell them (through the host)
export function sendHit(id, dmg) {
  const m = { k: 'hit', to: id, dmg: Math.min(25, dmg), from: [+player.pos.x.toFixed(2), +player.pos.z.toFixed(2)] };
  if (net.state === 'host') { const c = conns.get(id); if (c?.open) c.send(m); } else if (net.state === 'guest') conns.get('host')?.send(m);
}
// to one friend (through the host): a hand held out, taken, let go
export function sendHand(id, a) {
  const m = { k: 'hand', to: id, a, by: net.myId };
  if (net.state === 'host') { const c = conns.get(id); if (c?.open) c.send(m); } else if (net.state === 'guest') conns.get('host')?.send(m);
}
function gotHit(m) { const dmg = Math.min(25, +m.dmg || 0); if (dmg > 0) net.onHit?.(dmg, { x: m.from?.[0] ?? player.pos.x, z: m.from?.[1] ?? player.pos.z }); }

/* ---------- players coming and going ---------- */
function addRemote(info) {
  if (!info?.id || info.id === net.myId || net.remotes.has(info.id) || !net.scene) return;
  const r = new Remote(net.scene, info); r.lookData = info.look; r.seen = now(); net.remotes.set(info.id, r);
}
function dropPeer(id, announce, why) {
  const r = net.remotes.get(id), c = conns.get(id); conns.delete(id);
  if (c && net.state === 'host') { try { if (why) c.send({ k: 'gone', why }); } catch (e) { } setTimeout(() => { try { c.close(); } catch (e) { } }, 300); }
  if (!r) return;
  r.dispose(); net.remotes.delete(id);
  if (announce && net.state === 'host') broadcast({ k: 'leave', id });
  toast(r.name + ' left'); changed();
}
export function leaveRoom(quiet) {
  clearTimeout(joinTimer); epoch++;
  const was = net.state; hostSeen = 0; lastTick = 0;
  net.state = 'off';   // (first: closing a connection fires its close handler, which must not think the host left)
  for (const c of conns.values()) { try { c.close(); } catch (e) { } }
  conns.clear();
  for (const r of net.remotes.values()) r.dispose();
  net.remotes.clear();
  if (peer) { try { peer.destroy(); } catch (e) { } peer = null; }
  net.state = 'off'; net.code = ''; net.myId = ''; net.via = '';
  if (!quiet && (was === 'host' || was === 'guest')) toast('You left the room');
  changed();
}

/* ---------- each frame ---------- */
// the horse someone rides, by their id: yours, or a friend's stand-in (for a friend riding behind either)
links.horseOf = id => id === net.myId ? player.mount : net.remotes.get(id)?.horse?.a || null;
function localState() {
  const c = player.carry;
  const p = player.pos, m = player.knockedOut ? 'down' : player.drive ? 'drive' : c ? (c.kind === 'jeep' ? 'jeep' : 'pillion') : player.mount ? 'ride' : player.sit ? 'sit' : player.swimming ? 'swim' : player.vault ? (player.vault.kind || (player.vault.climb ? 'climb' : 'vault')) : player.landT > 0 ? 'land' : !player.ground && player.leap ? 'jump' : 'walk';   // (T16 F6: the move itself, hop, vault or climb; a jump; a hard landing)
  const s = { k: 's', t: +now().toFixed(3), p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], yaw: +player.yaw.toFixed(3), sp: +player.speed.toFixed(2), m, pu: player.punchSeq || 0, ps: player.punchSide || 'R' };
  if (player.drive) { s.j = jeeps.list.indexOf(player.drive); s.js = jeepState(player.drive); }
  // the seat held (see seats.js): which jeep and place in it, whose horse, which bench and which half
  if (c?.kind === 'jeep') { s.j = c.j; s.st = c.st; }
  if (c?.kind === 'pillion') s.on = c.on;
  if (m === 'ride') s.hv = player.mount.variant || 'bay';
  if (m === 'sit' && player.sit.si != null) { s.si = player.sit.si; if (player.sit.sp != null) s.sp = player.sit.sp; }
  if (player.gunOut) { s.gu = player.gunOut; s.ga = [player.aimYaw != null ? 1 : 0, +cam.pitch.toFixed(2)]; if (player.gunLoad >= 0) s.gl = +player.gunLoad.toFixed(2); } if (player.gunSeq) s.gq = player.gunSeq;   // (a gun in the hands: aimed, how high; loading; shots so far)
  if (player.vault) s.vd = +player.vault.dur.toFixed(2);
  if (player.emote) { s.em = player.emote.name; s.es = player.emote.seq; }
  if (player.hand) s.hh = player.hand.id;   // (how long their vault takes, to play it at that pace)
  return s;
}
export function netTick(dt) {
  if (net.state !== 'host' && net.state !== 'guest') { lastTick = 0; return; }
  const t = now();
  // this page itself was frozen (a stall, a hidden tab): nobody else went quiet, so restart their clocks
  if (lastTick && t - lastTick > 2) { for (const r of net.remotes.values()) r.seen += t - lastTick; if (hostSeen) hostSeen += t - lastTick; }
  lastTick = t;
  if (net.state === 'guest' && hostSeen && t - hostSeen > 15) { toast('Lost the connection to the room'); leaveRoom(true); return; }
  for (const r of net.remotes.values()) {
    r.away = Math.hypot(r.pos.x - player.pos.x, r.pos.z - player.pos.z); r.update(dt, t);
    if (net.state === 'host' && t - r.seen > 12) dropPeer(r.id, true, 'quiet');   // (gone quiet: a closed laptop)
  }
  sendT -= dt;
  if (sendT <= 0) { sendT = 1 / RATE; const s = localState(); broadcast(net.state === 'host' ? { ...s, id: net.myId } : s); }
  if (net.state === 'host') { worldT -= dt; if (worldT <= 0) { worldT = 2; broadcast({ k: 'world', ...world() }); } }
}
addEventListener('pagehide', () => leaveRoom(true));
// Part C, T4: a hidden tab gets no animation frames, so netTick stops and, after 15 s, friends would drop us. Timers
// still run (about once a second) in the background: keep telling the room we are here
setInterval(() => {
  if (!document.hidden || (net.state !== 'host' && net.state !== 'guest')) return;
  const s = localState(); broadcast(net.state === 'host' ? { ...s, id: net.myId } : s);
  if (net.state === 'host') broadcast({ k: 'world', ...world() });
}, 1000);
