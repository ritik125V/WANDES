// The chat of a room: Enter opens a line to write in, Enter sends it, Esc puts it away. What was said stands at the left for a
// while and fades; with the line open the last of it is all there. Words are shown as text and nothing else.
import { net, sendChat } from '../net/multiplayer.js';
import { input } from './input.js';

const $ = id => document.getElementById(id), KEEP = 40, SECS = 12;
export const chat = { open: false, lines: [] };
const inRoom = () => net.state === 'host' || net.state === 'guest';
function add(name, color, text) {
  const p = document.createElement('p'); if (name) { const b = document.createElement('b'); b.textContent = name; b.style.color = /^#[0-9a-f]{6}$/i.test(color) ? color : ''; p.append(b, ' '); } p.append(text);
  const log = $('chatlog'); log.append(p); while (log.children.length > KEEP) log.firstChild.remove(); log.scrollTop = log.scrollHeight;
  chat.lines.push({ name, text }); if (chat.lines.length > KEEP) chat.lines.shift(); setTimeout(() => p.classList.add('old'), SECS * 1000);
}
export function openChat() {
  if (!inRoom() || chat.open) return false; chat.open = true; $('chat').classList.add('open'); input.release(); const i = $('chatin'); i.value = ''; i.focus(); $('chatlog').scrollTop = 1e6; return true;
}
export function closeChat() { if (!chat.open) return; chat.open = false; $('chat').classList.remove('open'); $('chatin').blur(); }
export function bindChat(canvas) {
  const i = $('chatin');
  i.addEventListener('keydown', e => {   // (what is typed here must not walk the wanderer)
    e.stopPropagation(); if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); closeChat(); canvas.focus(); }
    else if (e.key === 'Enter') { e.preventDefault(); const t = i.value.trim(); if (t && !sendChat(t)) { add('', '', 'Not sent: the connection to the room is being made again.'); return; } if (t) add(net.name || 'You', net.color, t); closeChat(); canvas.focus(); }
  });
  i.addEventListener('keyup', e => e.stopPropagation()); i.addEventListener('blur', () => closeChat());
  $('chatb').addEventListener('click', () => openChat());
  net.onChat = (name, color, text) => add(name, color, text);
  const prev = net.onChange; let was = false; net.onChange = () => { prev?.(); const on = inRoom(); if (on === was) return; was = on; document.body.classList.toggle('inroom', on); if (on) add('', '', 'Press Enter to write to the room'); else { closeChat(); $('chatlog').textContent = ''; } };
}
