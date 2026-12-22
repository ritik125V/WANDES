// The "Play together" tab: your name, open a room (and share its code) or join one with a friend's code;
// in a room, its code, who is in it, and leaving.
import { net, createRoom, joinRoom, leaveRoom, setName, normCode } from '../net/multiplayer.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function bindPlayTogether(el) {
  const draw = () => {
    const inRoom = net.state === 'host' || net.state === 'guest', busy = net.state === 'connecting';
    if (inRoom) {
      const people = [{ name: (net.name || 'Wanderer') + ' (you)', color: net.color, host: net.state === 'host' }, ...[...net.remotes.values()].map(r => ({ name: r.name, color: r.color }))];
      el.innerHTML = `
        <div class="mpcode"><small>Room code</small><b aria-live="polite">${net.code}</b><button class="mpbtn" data-a="copy">Copy</button></div>
        ${net.via ? `<p class="sub">Connected ${net.via === 'relay' ? 'through the relay (you are on different networks)' : 'directly'}.</p>` : ''}
        <p class="sub">${net.state === 'host' ? 'You opened this room. Friends join with this code from their own game (menu, Play together). It stays open while you are here.' : 'You are in a friend’s room. Time and weather follow the host.'}</p>
        <h4>Players (${people.length})</h4>
        <ul class="mplist">${people.map(p => `<li><i style="background:${p.color}"></i>${esc(p.name)}${p.host ? ' <small>host</small>' : ''}</li>`).join('')}</ul>
        <button class="mpbtn ghost" data-a="leave">Leave the room</button>`;
    } else {
      el.innerHTML = `
        <label class="mpfield"><span>Your name</span><input id="mpName" maxlength="20" placeholder="Wanderer" value="${esc(net.name)}" autocomplete="nickname"></label>
        <div class="mpgrid">
          <div class="mpcard"><h4>Open a room</h4><p class="sub">You get a code to share. Friends who type it come into your valley.</p>
            <button class="mpbtn" data-a="create" ${busy ? 'disabled' : ''}>${busy ? 'Connecting...' : 'Create a room'}</button></div>
          <div class="mpcard"><h4>Join a room</h4><p class="sub">Type the code a friend gave you.</p>
            <div class="mprow"><input id="mpCode" maxlength="7" placeholder="ABC123" autocomplete="off" spellcheck="false" aria-label="Room code"><button class="mpbtn" data-a="join" ${busy ? 'disabled' : ''}>Join</button></div></div>
        </div>
        <p class="mperr" role="alert">${esc(net.error || '')}</p>`;
      const name = el.querySelector('#mpName'), code = el.querySelector('#mpCode');
      name.onchange = () => setName(name.value);
      code.oninput = () => { const v = normCode(code.value); if (v !== code.value) code.value = v; };
      code.onkeydown = e => { if (e.key === 'Enter') { setName(name.value); joinRoom(code.value); } };
    }
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a, name = el.querySelector('#mpName');
      if (name) setName(name.value);
      if (a === 'create') createRoom();
      else if (a === 'join') joinRoom(el.querySelector('#mpCode').value);
      else if (a === 'leave') leaveRoom();
      else if (a === 'copy') { navigator.clipboard?.writeText(net.code).then(() => { b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1500); }, () => { }); }
    });
  };
  // (keys typed here must not walk the wanderer or open the map)
  el.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
  const prev = net.onChange; net.onChange = () => { prev?.(); draw(); };
  draw();
  return { draw };
}
