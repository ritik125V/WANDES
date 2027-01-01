// The "Play together" tab: your name, open a room (and share its code or link) or join one with a friend's code;
// in a room, its code, who is in it, going to a friend, and leaving.
import { FAST } from '../core/testSite.js';
import { net, MAX, createRoom, joinRoom, leaveRoom, setName, linkOf } from '../net/multiplayer.js';
import { normCode, inviteLink } from '../net/code.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ASKED = normCode(new URLSearchParams(location.search).get('room') || '');
let used = false;   // (the invitation is good until a room was entered)
/** the code in the link this page was opened by, if any */
export const invited = () => used ? '' : ASKED;

export function bindPlayTogether(el) {
  let typed = ASKED, pvp = false, was = '';
  const draw = () => {
    const inRoom = net.state === 'host' || net.state === 'guest', busy = net.state === 'connecting';
    if (inRoom && !used) { used = true; if (ASKED) { const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(history.state, '', u); } }   // (a reload is not a new invitation)
    let html;
    if (inRoom) {
      const people = [...net.roster.values()], n = people.length + 1;
      html = `
        <div class="mpcode"><small>Room code</small><b aria-live="polite">${net.code}</b><button class="mpbtn" data-a="copy">Copy code</button><button class="mpbtn" data-a="link">Copy link</button></div>
        <p class="sub">${net.cut ? 'The connection to the room was lost. Connecting again…' : n < MAX ? 'Send a friend the code or the link. They come in from their own game, wherever they are.' : 'The room is full.'} Players ${net.pvp ? 'can' : 'cannot'} hurt each other here.</p>
        <h4>Players (${n} of ${MAX})</h4>
        <ul class="mplist"><li><i style="background:${net.color}"></i>${esc(net.name || 'Wanderer')} (you)${net.state === 'host' ? ' <small>keeps the time</small>' : ''}</li>${people.map(p => {
          const seen = net.remotes.get(p.id)?.snaps.length; return `<li><i style="background:${esc(p.color)}"></i>${esc(p.name)} <small>${p.lost && !seen ? 'connecting again' : !seen ? 'away' : linkOf(p.id) === 'direct' ? 'direct' : 'through the room'}</small>${FAST && seen ? `<button class="mpbtn go" data-a="go" data-id="${esc(p.id)}">Go to</button>` : ''}</li>`; }).join('')}</ul>
        <p class="sub">The room stays open when you leave, and for a day after the last player has gone.</p>
        <button class="mpbtn ghost" data-a="leave">Leave the room</button>`;
    } else {
      html = `
        <label class="mpfield"><span>Your name</span><input id="mpName" maxlength="20" placeholder="Wanderer" value="${esc(net.name)}" autocomplete="nickname"></label>
        <div class="mpgrid">
          <div class="mpcard"><h4>Create a room</h4><p class="sub">You get a code to share. Up to ${MAX} players, you among them.</p>
            <label class="mpcheck"><input type="checkbox" id="mpPvp" ${pvp ? 'checked' : ''}> Players can hurt each other</label>
            <button class="mpbtn" data-a="create" ${busy ? 'disabled' : ''}>${busy ? 'Connecting...' : 'Create a room'}</button></div>
          <div class="mpcard"><h4>Join a room</h4><p class="sub">Type the code a friend gave you.</p>
            <div class="mprow"><input id="mpCode" placeholder="ABC234" value="${esc(typed)}" autocomplete="off" spellcheck="false" aria-label="Room code"><button class="mpbtn" data-a="join" ${busy ? 'disabled' : ''}>Join</button></div></div>
        </div>
        <p class="mperr" role="alert">${esc(net.error || '')}</p>`;
    }
    if (html === was) return; was = html;   // (drawn again only when it differs: a button half pressed stays where it is)
    const nameWas = el.querySelector('#mpName')?.value; el.innerHTML = html;
    if (!inRoom) {
      const name = el.querySelector('#mpName'), code = el.querySelector('#mpCode'), hurt = el.querySelector('#mpPvp');
      if (nameWas != null) name.value = nameWas;
      name.onchange = () => setName(name.value); hurt.onchange = () => { pvp = hurt.checked; };
      code.oninput = () => { typed = normCode(code.value); if (typed !== code.value) code.value = typed; };
      code.onkeydown = e => { if (e.key === 'Enter') { setName(name.value); joinRoom(typed); } };
    }
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a, name = el.querySelector('#mpName');
      if (name) setName(name.value);
      if (a === 'create') createRoom({ pvp });
      else if (a === 'join') joinRoom(typed);
      else if (a === 'leave') leaveRoom();
      else if (a === 'go') { const r = net.remotes.get(b.dataset.id); if (r?.snaps.length) net.onGoTo?.(r); }
      else if (a === 'copy' || a === 'link') { const words = b.textContent; navigator.clipboard?.writeText(a === 'copy' ? net.code : inviteLink(net.code, location.href)).then(() => { b.textContent = 'Copied'; setTimeout(() => b.textContent = words, 1500); }, () => { }); }
    });
  };
  // (keys typed here must not walk the wanderer or open the map)
  el.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
  const prev = net.onChange; net.onChange = () => { prev?.(); draw(); };
  setInterval(() => { if (net.roster.size && el.offsetParent) draw(); }, 1000);   // (who is in sight, and by which way)
  draw();
  return { draw };
}
