// The phone's page: a controller for the game on the computer. It loads nothing of the game. It sends what the thumbs do (the whole
// state each time, the looking as a running total, so nothing is lost if a message is skipped) and is told what the player is doing.
import { Peer } from 'peerjs';
import { NAMES, FACE, MORE } from './layout.js';
const $ = id => document.getElementById(id), [id, key] = location.hash.slice(1).split('.');
let who = null; try { who = localStorage.getItem('wl-pad-who'); } catch (e) { /* private */ } if (!who) { who = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem('wl-pad-who', who); } catch (e) { /* private */ } }   // (this phone, so that it may come back)
let peer = null, conn = null, linked = false, going = false, over = false, timer = 0, heard = 0, tries = 0, state = { m: 'title' }, face = '';
const st = { x: 0, y: 0, run: 0, dx: 0, dy: 0, bits: 0 }; export const ping = { ms: null }; window.__pad = { st, ping, get linked() { return linked; }, get state() { return state; } };

/* ---- the link ---- */
const say = (t, b) => { $('msg').textContent = t; $('start').hidden = !b; };
function finish(t) { over = true; linked = false; clearTimeout(timer); peer?.destroy(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); $('play').hidden = true; $('cover').hidden = false; document.body.classList.remove('go'); say(t); }
function again(ms = 1500) { if (over) return; linked = false; clearTimeout(timer); timer = setTimeout(link, ms); if (going || tries > 1) { $('cover').hidden = false; say(tries > 6 ? 'Still looking for the game. Is it open on the computer, and is this phone on the same Wi-Fi?' : 'Linking again…'); } }
function link() {
  tries++; clearTimeout(timer);
  if (!peer || peer.destroyed) { peer = new Peer({ debug: 0 }); peer.on('error', e => { if (e.type === 'browser-incompatible') finish('This browser cannot link to the game. Try Chrome or Safari.'); else { if (e.type !== 'peer-unavailable') { peer.destroy(); } again(2000); } }); peer.on('open', join); }
  else if (peer.disconnected) { peer.destroy(); link(); } else join();
}
function join() {
  conn?.close(); const c = conn = peer.connect(id, { reliable: true, serialization: 'json' }); timer = setTimeout(() => { if (c === conn && !linked) { c.close(); again(200); } }, 12000);
  c.on('open', () => c.send({ t: 'hi', key, who, can: !!navigator.vibrate }));
  c.on('data', m => {
    heard = performance.now(); if (c !== conn) return;
    if (m.t === 'ok') { linked = true; tries = 0; clearTimeout(timer); if (going) $('cover').hidden = true; else say('Found your game.', true); push(true); }
    if (m.t === 'no') finish({ old: 'This code is no longer good. Scan the new one on the computer.', taken: 'Another phone is already the controller. Ask the computer for a new code.', bye: 'Disconnected. You can close this page.' }[m.why] || 'Disconnected.');
    if (m.t === 's') { state = m; paint(); }
    if (m.t === 'b' && Array.isArray(m.p)) { if (navigator.vibrate) navigator.vibrate(m.p.slice(0, 9).map(n => Math.min(900, Math.max(0, n | 0)))); else if (m.k > 0.3) { const p = $('play'); p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit'); } }
    if (m.t === 'q') { const d = performance.now() - m.n; ping.ms = ping.ms == null ? d : ping.ms * 0.8 + d * 0.2; }
    if (m.t === 'wait') again(3000);
  });
  c.on('close', () => { if (c === conn) again(); });
}
let due = false, lastS = '';
function push(now) { if (due && !now) return; due = true; const go = () => { due = false; if (!linked || !conn?.open) return; const s = [+st.x.toFixed(3), +st.y.toFixed(3), Math.round(st.dx), Math.round(st.dy), st.bits, st.run], k = s.join(); if (k === lastS && !now) return; if ((conn.dataChannel?.bufferedAmount || 0) > 4000 && !now) return; lastS = k; conn.send({ t: 'c', s }); }; now ? go() : requestAnimationFrame(go); }
setInterval(() => { if (!linked) return; if (performance.now() - heard > 4000) { conn.close(); again(100); return; } conn.send({ t: 'p', n: performance.now() }); push(true); }, 700);

/* ---- thumbs ---- */
const bit = (n, on) => { const b = 1 << NAMES.indexOf(n), was = st.bits; st.bits = on ? st.bits | b : st.bits & ~b; if (was !== st.bits) { if (on) navigator.vibrate?.(10); push(true); } };
const base = $('base'), nub = $('nub'); let stick = null, eye = null, bx = 0, by = 0;
const rest = () => { base.style.left = 'calc(var(--l) + 100px)'; base.style.top = 'calc(100% - 112px)'; nub.style.transform = ''; base.classList.remove('run'); };
const lists = () => !!FACE[state.m]?.some(q => q[2] === 'L');   // (in menus the left thumb has a cross instead)
$('area').addEventListener('pointerdown', e => {
  e.preventDefault(); $('area').setPointerCapture(e.pointerId);
  if (e.clientX < innerWidth * 0.45) { if (stick != null || lists()) return; stick = e.pointerId; bx = Math.max(70, e.clientX); by = Math.min(innerHeight - 60, Math.max(70, e.clientY)); base.style.left = bx + 'px'; base.style.top = by + 'px'; lean(e); } else if (!eye) eye = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
function lean(e) { let dx = (e.clientX - bx) / 56, dy = (e.clientY - by) / 56; const m = Math.hypot(dx, dy), k = m > 1 ? 1 / m : 1; st.run = m > 1.45 ? 1 : 0; st.x = dx * k; st.y = -dy * k; nub.style.transform = `translate(${st.x * 48}px,${-st.y * 48}px)`; base.classList.toggle('run', !!st.run && ['foot', 'horse'].includes(state.m)); push(); }
$('area').addEventListener('pointermove', e => { if (e.pointerId === stick) lean(e); else if (e.pointerId === eye?.id) { st.dx += e.clientX - eye.x; st.dy += e.clientY - eye.y; eye.x = e.clientX; eye.y = e.clientY; push(); } });
for (const n of ['pointerup', 'pointercancel']) $('area').addEventListener(n, e => { if (e.pointerId === stick) { stick = null; st.x = st.y = st.run = 0; rest(); push(true); } if (e.pointerId === eye?.id) eye = null; });
// a button; the thumb on it may also swipe to look (shooting while aiming; leaning in the ring of guns)
function button(n, word, cls) {
  const b = document.createElement('button'); b.className = cls; b.dataset.n = n; b.textContent = word; let p = null, stay = false;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); p = { id: e.pointerId, x: e.clientX, y: e.clientY, go: false }; if (n === 'l2' && state.m === 'foot') { stay = !(st.bits >> NAMES.indexOf('l2') & 1); b.classList.toggle('on', stay); bit(n, stay); return; } b.classList.add('on'); bit(n, true); });   // (Aim stays until pressed again: one thumb cannot hold it and look)
  b.addEventListener('pointermove', e => { if (e.pointerId !== p?.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (!p.go && Math.hypot(dx, dy) < 9) return; p.go = true; st.dx += dx; st.dy += dy; p.x = e.clientX; p.y = e.clientY; push(); });
  const up = e => { if (e.pointerId !== p?.id) return; p = null; if (n === 'l2' && state.m === 'foot') return; b.classList.remove('on'); bit(n, false); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); return b;
}

/* ---- the face ---- */
function paint() {
  if (state.m !== face) {
    face = state.m; const F = FACE[face] || FACE.menu; st.bits = 0; if (stick != null || st.x || st.y) { if (lists()) { stick = null; st.x = st.y = st.run = 0; rest(); } } $('btns').textContent = ''; $('top').textContent = '';
    const k = Math.min(1.15, Math.max(0.74, innerHeight / 380));   // (a small phone: all a little smaller)
    for (const [n, w, side, x, y, s] of F) { const b = button(n, w, 'b'); b.style.cssText = `width:${s * k}px;height:${s * k}px;bottom:calc(var(--b) + ${y * k}px);${side === 'R' ? 'right:calc(var(--r)' : 'left:calc(var(--l)'} + ${x * k}px)`; $('btns').append(b); }
    const top = [['start', 'Menu'], ...(['title', 'menu', 'shop', 'bag', 'talk', 'map'].includes(face) ? [] : [['select', 'Map']]), ...(face === 'foot' ? MORE : ['jeep', 'tank', 'plane', 'cart', 'horse'].includes(face) ? [['r3', 'View']] : [])];
    for (const [n, w] of top) $('top').append(button(n, w, 't')); base.hidden = lists(); push(true);
  }
  const q = n => $('btns').querySelector(`[data-n=${n}]`);
  $('hp').firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, (state.hp ?? 100) / 100))})`; $('info').hidden = ['title', 'menu', 'map'].includes(face);
  $('say').textContent = state.say || ''; $('ask').textContent = state.ask || '';
  if (face === 'foot') { q('r2').textContent = state.gun ? 'Fire' : 'Punch'; q('l2').hidden = q('r1').hidden = !state.gun; if (!state.gun && st.bits >> NAMES.indexOf('l2') & 1) { bit('l2', false); q('l2').classList.remove('on'); } }
  for (const [n, k] of [['x', 'E'], ['y', 'F']]) q(n)?.classList.toggle('call', !!state.ask && state.key === k && ['foot', 'horse'].includes(face));
}
$('start').onclick = async () => {
  going = true; $('play').hidden = false; $('cover').hidden = true; document.body.classList.add('go'); paint();
  try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch (e) { /* an iPhone: turned by hand */ }
  try { await navigator.wakeLock?.request('screen'); } catch (e) { /* the thumbs keep it awake */ }
};
const letGo = () => { stick = eye = null; st.x = st.y = st.run = st.bits = 0; rest(); for (const b of document.querySelectorAll('.on')) b.classList.remove('on'); push(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); else if (going) { navigator.wakeLock?.request('screen').catch(() => {}); if (!linked) { tries = 0; link(); } } });
addEventListener('resize', () => { face = ''; paint(); }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('hashchange', () => location.reload());
rest(); if (!id || !key) finish('Open Settings, Controls in the game on your computer and scan the code there.'); else link();
