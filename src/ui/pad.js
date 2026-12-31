// A phone, or a real controller, as the game's gamepad (Settings, Controls). The phone opens /pad.html from a QR code and is linked
// straight to this page (WebRTC, by PeerJS, whose public server only introduces the two). PeerJS and the QR maker are loaded when the
// button is pressed, not before. A PlayStation or Xbox controller needs nothing: plug it in or pair it, and press a button.
import { input } from './input.js';
import { onFeel, feel, FEELS, buzzOf, engineFeel } from '../pad/feel.js';
import { NAMES, MAP, stickFor, stickArm, WALKS } from '../pad/layout.js';

let G = null, box = null, peer = null, conn = null, S = null, seen = 0, beat = 0, expire = 0, retry = 0, wait = 0, last = '', told = 0, can = true;
export const pad = { frozen: false, phone: false, real: false };   // (frozen: the phone is gone in the middle of the game, and the game waits for it)
const KEEP = 'wl-pad', rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');
const NAME = { Space: ' ', Tab: 'Tab', Escape: 'Escape', Enter: 'Enter', ShiftLeft: 'Shift' };
const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: NAME[code] || (/^Key/.test(code) ? code.slice(3).toLowerCase() : /^Digit/.test(code) ? code.slice(5) : code), bubbles: true, cancelable: true }));

/* ---- what the buttons do ---- */
function deed(d, on) {
  const A = input.act; if (!A) return;
  if (d === 'fire') { if (on) { if (A.isActive()) { A.onFire?.(true); A.onPunch?.(); } } else A.onFire?.(false); }
  else if (d === 'aim') { if (!on || A.isActive()) A.onAim?.(on); }
  else if (!on) return;
  else if (d === 'menu') G.menu();
  else if (d === 'ok') { const e = document.activeElement; if (root().contains(e) && e !== document.body) e.click(); else move('down'); }
  else if (d === 'back') { const q = document.querySelector('dialog[open]'); q ? q.close() : G.back(); }
  else if (d === 'mark') { const c = document.getElementById('bmap'), r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('click', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true })); }
  else if (d.startsWith('nav:')) move(d.slice(4));
}
// through the menus: to the nearest thing that way (a slider is moved by left and right)
const root = () => document.querySelector('dialog[open]') || document.querySelector('#menu.open') || document.getElementById('title') || document.body;
function move(dir) {
  const R = root(), cur = R.contains(document.activeElement) ? document.activeElement : null;
  if (cur?.type === 'range' && (dir === 'left' || dir === 'right')) { dir === 'left' ? cur.stepDown() : cur.stepUp(); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const all = [...R.querySelectorAll('button,input,select,a[href],summary')].filter(e => !e.disabled && e.offsetParent && getComputedStyle(e).visibility !== 'hidden'); if (!all.length) return;
  const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  let best = cur ? null : all[0], bd = 1e9; if (cur) { const [x, y] = mid(cur); for (const e of all) { if (e === cur) continue; const [ex, ey] = mid(e), a = { up: y - ey, down: ey - y, left: x - ex, right: ex - x }[dir], b = Math.abs(dir === 'up' || dir === 'down' ? ex - x : ey - y); if (a < 4) continue; const d = a + b * 2.2; if (d < bd) { bd = d; best = e; } } }
  if (best) { best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest' }); }
}
// one hand on one controller: what it holds, and what each button began (so that it ends the same thing, also when you have got out meanwhile)
class Hand {
  held = {}; arm = null; armT = 0; x = 0; y = 0;
  press(b, on) {
    if (on === !!(b in this.held)) return;
    if (on) { const d = MAP[G.mode()]?.[b] || null; this.held[b] = d; if (d) /^(Key|Digit|Arrow|Shift|Space|Tab|Enter|Escape|Equal|Minus)/.test(d) ? key('keydown', d) : deed(d, true); }
    else { const d = this.held[b]; delete this.held[b]; if (d && !Object.values(this.held).includes(d)) /^[A-Z]/.test(d) ? key('keyup', d) : deed(d, false); }
  }
  stick(x, y, run = false) {
    this.x = x; this.y = y; const m = G.mode(), s = stickFor(m, x, y), P = input.pad; P.x = s.x; P.y = s.y; P.run = !!run && WALKS.includes(m) && m !== 'plane' && m !== 'sight';
    const arm = stickArm(m, x, y), now = performance.now();   // (in a list: one step, then steps while it is held)
    if (arm !== this.arm) { if (this.arm) this.press(this.arm + '\'', false); this.arm = arm; this.armT = now + 420; if (arm) this.tap(arm); } else if (arm && now > this.armT) { this.armT = now + 130; this.tap(arm); }
  }
  tap(arm) { const d = MAP[G.mode()]?.[arm]; if (!d) return; if (/^Digit/.test(d)) return; if (/^[A-Z]/.test(d)) { key('keydown', d); setTimeout(() => key('keyup', d), G.mode() === 'map' ? 140 : 20); } else deed(d, true); }
  drop() { for (const b of Object.keys(this.held)) this.press(b, false); this.stick(0, 0); }
}
const phone = new Hand(), real = new Hand();

/* ---- a real controller ---- */
let realId = null, was = [];
const dead = v => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);
function pollReal(dt) {
  const list = navigator.getGamepads?.() || []; let g = null; for (const q of list) if (q?.connected && q.mapping === 'standard' && (!g || q.index === realId)) g = q;
  if (!g) { if (pad.real) { pad.real = false; real.drop(); was = []; look(); } return; }
  if (!pad.real) { if (!g.buttons.some(b => b.pressed)) return; pad.real = true; realId = g.index; G.toast('Controller connected'); feel('link'); look(); }
  const [lx = 0, ly = 0, rx = 0, ry = 0] = g.axes; if (real.x || real.y || lx || ly) { const m = Math.hypot(lx, ly); if (m > 0.14 || real.x || real.y) real.stick(m > 0.14 ? lx : 0, m > 0.14 ? -ly : 0); else if (!pad.phone) real.stick(0, 0); }
  NAMES.forEach((n, i) => { const b = g.buttons[i], on = !!b && (b.pressed || b.value > 0.35); if (on !== !!was[i]) { was[i] = on; real.press(n, on); } });
  const x = dead(rx), y = dead(ry); if ((x || y) && input.act?.isActive()) input.act.onLook(x * Math.abs(x) * dt * 1150, y * Math.abs(y) * dt * 850, 0.0026);
}
/* ---- what the hands feel (pad/feel.js) ---- */
export const FORCE = { off: 0, light: 0.55, full: 1 }; let force = 'full', until = 0, weight = 0, engT = 0, tickT = 0, heartT = 0, hoofT = 0, flew = null, seq = 0; try { const f = localStorage.getItem('wl-feel'); if (f in FORCE) force = f; } catch (e) { /* private */ }
const motor = (ms, s, w, trig = 0) => { const a = navigator.getGamepads?.()[realId]?.vibrationActuator; if (!a?.playEffect) return; if (trig && a.effects?.includes('trigger-rumble')) a.playEffect('trigger-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w, rightTrigger: trig, leftTrigger: 0 })?.catch?.(() => {}); else a.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w })?.catch?.(() => {}); };
function felt(name, k) {
  const F = FEELS[name], f = FORCE[force], now = performance.now(); if (!F || !f || !pad.phone && !pad.real || pad.frozen) return; if (now < until && F.w < weight) return;   // (a blast is not cut short by a step)
  weight = F.w; until = now + F.p.reduce((n, q) => n + q[0], 0); const mine = ++seq, lim = v => Math.min(1, v * f * Math.min(1.2, 0.4 + k * 0.6));
  if (pad.phone) { const p = buzzOf(name, k, f); if (p?.length) send({ t: 'b', p, k: Math.min(1, k * f) }); }
  if (pad.real) { let t = 0; for (const [ms, s, w] of F.p) { if (s || w) { const go = () => { if (mine === seq) motor(ms, lim(s), lim(w), F.trig ? F.trig * f : 0); }; t ? setTimeout(go, t) : go(); } t += ms; } }
}
// what goes on and on: the engine, the gallop, the heart when there is little life left
function hum(m, q, dt) {
  const f = FORCE[force], now = performance.now(); if (!f || m === 'menu' || m === 'map' || m === 'title') return;
  if (q.hp > 0 && q.hp < 28 && now > heartT) { heartT = now + 700 + q.hp * 16; feel('heart', 0.8); }
  if (m === 'horse' && q.v > 3 && now > hoofT) { hoofT = now + Math.max(300, 620 - q.v * 28); feel('hoof', q.v / 10); }
  if (m === 'plane' || m === 'sight') { if (flew && !q.air) feel('land', 0.9); flew = q.air; } else flew = null;
  if (now < until) return; const e = engineFeel(m === 'sight' ? 'plane' : m, q.v || 0, q.load || 0);
  if (pad.real && (e.s || e.w) && (engT -= dt) <= 0) { engT = 0.1; motor(150, e.s * f, e.w * f); }
  if (pad.phone && e.gap && force === 'full' && now > tickT) { tickT = now + e.gap; send({ t: 'b', p: [m === 'tank' ? 22 : 9], k: 0 }); }
}

/* ---- each frame ---- */
export function padTick(dt) {
  if (!G) return; pollReal(dt);
  if (!pad.phone && !pad.real) return;
  if (phone.arm) phone.stick(phone.x, phone.y); const m = G.mode(); if (m !== last) { last = m; if (pad.phone) phone.stick(phone.x, phone.y, phone.run); cross(m === 'map'); }
  const { v, load, air, ...q } = G.state(); hum(m, { hp: q.hp, v, load, air }, dt);
  if (pad.phone && (wait += dt) > 0.1) { wait = 0; const s = JSON.stringify({ t: 's', m, ...q }); if (s !== told) { told = s; conn.send(JSON.parse(s)); } }
}
function cross(on) { let c = document.getElementById('padcross'); if (!c && on) { c = document.createElement('div'); c.id = 'padcross'; c.textContent = '+'; document.getElementById('bigmap').append(c); } if (!c) return; c.hidden = !on; if (on) { const r = document.getElementById('bmap').getBoundingClientRect(); c.style.left = r.left + r.width / 2 + 'px'; c.style.top = r.top + r.height / 2 + 'px'; } }

/* ---- the phone ---- */
const send = m => { try { if (conn?.open) conn.send(m); } catch (e) { /* gone */ } };
const keep = () => { try { S ? sessionStorage.setItem(KEEP, JSON.stringify(S)) : sessionStorage.removeItem(KEEP); } catch (e) { /* private window */ } };
async function where() {   // the address the phone can reach: on this computer itself, the one it has on the Wi-Fi
  if (!/^(localhost|127\.|\[::1\])/.test(location.hostname)) return location.origin;
  try { const r = await (await fetch('/__lan')).json(); if (r.ips[0]) return `http://${r.ips[0]}:${location.port || 80}`; } catch (e) { /* a plain file server */ }
  return null;
}
async function open(again) {
  clearTimeout(retry); if (!again) { S = { id: 'wanderer-' + rnd(20), key: rnd(20), who: null }; } keep();
  look('wait'); let Peer; try { ({ Peer } = await import('peerjs')); } catch (e) { look('bad', 'Could not load what links the phone. Is the internet on?'); return; }
  if (!S) return; peer?.destroy(); const me = peer = new Peer(S.id, { debug: 0 });
  me.on('open', () => { if (me !== peer) return; if (S.who) { look(); return; } code(); clearTimeout(expire); expire = setTimeout(() => { if (S && !S.who) { stop(); look('old'); } }, 5 * 60e3); });
  me.on('connection', c => { if (me === peer) greet(c); });
  me.on('disconnected', () => { if (me === peer && !me.destroyed) retry = setTimeout(() => { if (me === peer && !me.destroyed) me.reconnect(); }, 2500); });   // (from the introducer: a phone already linked stays so)
  me.on('error', e => { if (me !== peer) return; if (e.type === 'unavailable-id' && again) { retry = setTimeout(() => open(true), 3000); return; } if (!pad.phone && ['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { if (S.who) { retry = setTimeout(() => open(true), 4000); return; } stop(); look('bad', 'The service that introduces the phone cannot be reached. Try again in a moment.'); } if (e.type === 'browser-incompatible') { stop(); look('bad', 'This browser cannot link a phone.'); } });
}
function greet(c) {
  const no = why => { try { c.send({ t: 'no', why }); } catch (e) { /* gone */ } setTimeout(() => c.close(), 400); }, late = setTimeout(() => c.close(), 8000); let mine = false;
  c.on('data', m => {
    if (!m || typeof m !== 'object') return;
    if (!mine) {
      if (m.t !== 'hi') return; clearTimeout(late); if (!S || m.key !== S.key || typeof m.who !== 'string') return no('old'); if (S.who && S.who !== m.who) return no('taken');   // (one code, one phone)
      mine = true; const old = conn; conn = c; if (old && old !== c) old.close(); clearTimeout(expire); S.who = m.who; can = m.can !== false; keep(); seen = performance.now(); told = ''; const back = pad.frozen; pad.phone = true; pad.frozen = false; veil(false); phone.drop(); phone.lx = phone.ly = null; c.send({ t: 'ok' });
      G.toast(back ? 'The phone is back' : 'Phone connected'); feel('link'); look(); clearInterval(beat); beat = setInterval(watch, 500); return;
    }
    if (c !== conn) return; seen = performance.now();
    if (m.t === 'p') send({ t: 'q', n: m.n });
    if (m.t === 'c' && Array.isArray(m.s) && m.s.every(Number.isFinite)) {
      const [x, y, dx, dy, bits, run] = m.s, cl = v => Math.max(-1, Math.min(1, v)); phone.run = !!run; phone.stick(cl(x), cl(y), run);
      if (phone.lx != null && input.act?.isActive()) { const ax = dx - phone.lx, ay = dy - phone.ly; if ((ax || ay) && Math.abs(ax) + Math.abs(ay) < 900) input.act.onLook(ax, ay, 0.0052); } phone.lx = dx; phone.ly = dy;
      NAMES.forEach((n, i) => phone.press(n, !!(bits >> i & 1)));
    }
  });
  c.on('close', () => { clearTimeout(late); if (mine && c === conn) lost(); });
}
function watch() { if (pad.phone && performance.now() - seen > 2600 && !document.hidden) lost(); }
function lost() {
  if (!pad.phone) return; pad.phone = false; clearInterval(beat); phone.drop(); conn = null; look();
  if (G.playing()) { if (G.alone()) { pad.frozen = true; veil(true); } else G.toast('The phone is gone. The keyboard works.'); }
}
function stop() { clearTimeout(expire); clearTimeout(retry); clearInterval(beat); send({ t: 'no', why: 'bye' }); const p = peer; peer = null; pad.phone = pad.frozen = false; phone.drop(); conn = null; S = null; keep(); veil(false); setTimeout(() => p?.destroy(), 300); }
function veil(on) {
  let v = document.getElementById('padlost'); if (!on) { v?.remove(); return; } if (v) return;
  v = document.createElement('div'); v.id = 'padlost'; v.setAttribute('role', 'alertdialog'); v.setAttribute('aria-label', 'Phone disconnected'); v.innerHTML = '<div class="glass"><b>The phone is gone</b><p>The game waits. Wake the phone and it links itself again.</p><button>Carry on without it</button></div>';
  v.querySelector('button').onclick = () => { pad.frozen = false; veil(false); }; document.body.append(v); v.querySelector('button').focus();
}

/* ---- the panel in Settings, Controls ---- */
async function code() {
  const at = await where(); if (!S) return; if (!at) { stop(); look('bad', 'Join this computer to your Wi-Fi first: the phone reaches it there.'); return; }
  const url = `${at}/pad.html#${S.id}.${S.key}`; pad.url = url; const { default: qr } = await import('qrcode-generator'), q = qr(0, 'M'); q.addData(url); q.make(); look('code', q.createSvgTag({ scalable: true, margin: 3 }), at);
}
function look(how, a, b) {
  if (!box) return;
  if (!how) how = pad.phone ? 'on' : S?.who ? 'gone' : pad.real ? 'real' : 'none';
  const segs = `<div class="feel"><span id="feelT">Vibration</span><div role="group" aria-labelledby="feelT">${Object.keys(FORCE).map(n => `<button data-k="feel" data-f="${n}" aria-pressed="${n === force}">${n[0].toUpperCase() + n.slice(1)}</button>`).join('')}</div>${pad.phone && !can ? '<small>This phone’s browser cannot vibrate (no iPhone can): its screen flashes instead.</small>' : ''}</div>`;
  const say = h => { box.classList.toggle('live', pad.phone || pad.real); box.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="13" width="38" height="22" rx="5"/><circle cx="14" cy="24" r="4.5"/><path d="M34 18.5v.01M34 29.5v.01M29 24h.01M39 24h.01M21 31h6"/></svg><div class="in">${h}${segs}</div>`; };
  const head = '<h4>Play with your phone as the controller</h4>', btn = (t, k = 'go') => `<button data-k="${k}">${t}</button>`;
  if (how === 'none' || how === 'real') say(`${head}<p>Hold your phone like a game controller: thumbs for walking, looking, driving and flying.</p>${btn('Connect your phone')}<p class="sm">${pad.real ? 'A controller is connected.' : 'A PlayStation or Xbox controller works too: connect it to this computer and press any button.'}</p>`);
  if (how === 'wait') say(`${head}<p role="status">Getting a code ready…</p>${btn('Cancel', 'stop')}`);
  if (how === 'code') { say(`${head}<div class="qr"><div class="pic" role="img" aria-label="QR code that opens the controller on your phone">${a}</div><ol><li>Join the phone to the same Wi-Fi as this computer.</li><li>Point its camera at the code and open the link.</li><li>Tap Start and turn the phone sideways.</li></ol></div><p class="sm">For one phone, and good for five minutes.</p>${btn('Cancel', 'stop')}`); }
  if (how === 'on') say(`${head}<p role="status"><b class="ok">Phone connected.</b> Close the menu and play.</p>${btn('Disconnect the phone', 'stop')}`);
  if (how === 'gone') say(`${head}<p role="status">Waiting for your phone to come back…</p>${btn('Show a new code')} ${btn('Stop waiting', 'stop')}`);
  if (how === 'old') say(`${head}<p role="status">The code has run out.</p>${btn('Show a new code')}`);
  if (how === 'bad') say(`${head}<p role="alert">${a}</p>${btn('Try again')}`);
}
/** game: mode(), state(), menu(), back(), playing(), alone(), toast(). el: the box in the Controls pane. */
export function buildPad(game, el) {
  G = game; box = el; onFeel(felt, G.at); box.onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k === 'go') { if (S) stop(); open(); } if (k === 'stop') { stop(); look(); } if (k === 'feel') { force = e.target.closest('button').dataset.f; try { localStorage.setItem('wl-feel', force); } catch (err) { /* private */ } for (const b of box.querySelectorAll('[data-f]')) b.setAttribute('aria-pressed', b.dataset.f === force); until = 0; feel('revolver'); } }; look();
  addEventListener('pagehide', () => send({ t: 'wait' }));   // (the page is built anew: the phone waits, and is taken back)
  try { S = JSON.parse(sessionStorage.getItem(KEEP)); } catch (e) { S = null; } if (S?.who) open(true); else S = null;
}
