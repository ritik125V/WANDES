// Keyboard, mouse, pointer lock and touch input.
const keys = {};
let jumpReq = false, touchRun = false;
const stick = { x: 0, y: 0, id: null }, pad = { x: 0, y: 0, run: false }, one = v => Math.max(-1, Math.min(1, v));   // (pad: a phone or a controller, ui/pad.js)
export const input = {
  keys, stick, pad, act: null,
  forward: () => one((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + stick.y + pad.y),
  strafe: () => one((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x + pad.x),
  run: () => !!(keys.ShiftLeft || keys.ShiftRight || touchRun || pad.run),
  release: () => { for (const k in keys) keys[k] = false; stick.x = stick.y = pad.x = pad.y = 0; },   // (nothing held any more: the hands are elsewhere)
  consumeJump: () => { const j = jumpReq; jumpReq = false; return j; },
};

export function bindInput({ canvas, onLook, onKey, onZoom, isActive, onPunch, onAim, onFire, onWheel, onEmotes }) {
  input.act = { onLook, onFire, onPunch, onAim, isActive };
  const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space'];
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') { if (!MOVE.includes(e.code)) return; e.target.blur(); }
    keys[e.code] = true;
    if (!isActive()) return;
    if (e.code === 'Space') { jumpReq = true; e.preventDefault(); }
    if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) onWheel?.(true); return; }   // (held: the weapon wheel)
    if (e.code === 'KeyX') { if (!e.repeat) onEmotes?.(true); return; }   // (held: the emotes)
    if (e.code === 'F3') e.preventDefault();   // (the stats, not the browser's find)
    if (e.repeat && /^Key[ECQ]$/.test(e.code)) return;   // (held: once is enough)
    onKey(e.code);
  });
  addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab') onWheel?.(false); if (e.code === 'KeyX' || e.code === 'KeyE') onEmotes?.(false, e.code); });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; onFire?.(false); onWheel?.(false); onEmotes?.('away'); });
  let dragging = false, lx = 0, ly = 0, locked = false;
  canvas.addEventListener('mousedown', e => {
    if (!isActive()) return;
    // left button: a punch, as in GTA, once the mouse is captured (the first click only captures it)
    if (e.button === 0 && locked) { onFire?.(true); onPunch?.(); e.preventDefault(); return; }
    if (e.button === 2) { e.preventDefault(); if (locked) { onAim?.(true); return; } }
    dragging = true; lx = e.clientX; ly = e.clientY; canvas.focus();
    if (!locked && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}); } catch (err) { /* refused */ } }
  });
  addEventListener('mouseup', e => { dragging = false; if (e.button === 0) onFire?.(false); if (e.button === 2) onAim?.(false); });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => {
    if (!isActive()) return;
    if (locked) onLook(e.movementX, e.movementY, 0.0026);
    else if (dragging) { onLook(e.clientX - lx, e.clientY - ly, 0.0026); lx = e.clientX; ly = e.clientY; }
  });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
  canvas.addEventListener('wheel', e => { onZoom(Math.sign(e.deltaY)); e.preventDefault(); }, { passive: false });
  // touch
  const st = document.getElementById('stick'), nub = document.getElementById('nub');
  const moveStick = e => { const r = st.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), m = Math.min(1, Math.hypot(dx, dy) / (r.width / 2)), a = Math.atan2(dy, dx); stick.x = Math.cos(a) * m; stick.y = -Math.sin(a) * m; nub.style.transform = `translate(${stick.x * 38}px,${-stick.y * 38}px)`; };
  st.addEventListener('pointerdown', e => { stick.id = e.pointerId; st.setPointerCapture(e.pointerId); moveStick(e); });
  st.addEventListener('pointermove', e => { if (e.pointerId === stick.id) moveStick(e); });
  const end = e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; nub.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  let tl = null;
  canvas.addEventListener('touchstart', e => { if (!isActive()) return; for (const t of e.changedTouches) if (tl == null) { tl = t.identifier; lx = t.clientX; ly = t.clientY; } }, { passive: true });
  canvas.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === tl) { onLook(t.clientX - lx, t.clientY - ly, 0.005); lx = t.clientX; ly = t.clientY; } }, { passive: true });
  canvas.addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === tl) tl = null; });
  document.getElementById('jump').addEventListener('pointerdown', e => { jumpReq = true; e.preventDefault(); });
  document.getElementById('punchb')?.addEventListener('pointerdown', e => { if (isActive()) { onFire?.(true); onPunch?.(); } e.preventDefault(); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) document.getElementById('punchb')?.addEventListener(n, () => onFire?.(false));
  document.getElementById('loadb')?.addEventListener('pointerdown', e => { if (isActive()) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' })); e.preventDefault(); });
  document.getElementById('gunb')?.addEventListener('pointerdown', e => { if (isActive()) onWheel?.('tap'); e.preventDefault(); });
  document.getElementById('aimb')?.addEventListener('pointerdown', e => { const b = e.currentTarget; if (isActive()) onAim?.(b.classList.toggle('on')); e.preventDefault(); });
  document.getElementById('emoteb')?.addEventListener('pointerdown', e => { if (isActive()) onEmotes?.('tap'); e.preventDefault(); });
  const rb = document.getElementById('runb');
  rb.addEventListener('click', () => { touchRun = !touchRun; rb.classList.toggle('on', touchRun); });
}
