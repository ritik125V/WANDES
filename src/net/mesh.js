// Straight links between the players of a room (WebRTC data channels), one for each pair: the shortest way there is, and it
// costs nothing. Made for "where am I now": nothing is sent again and nothing waits its turn, since a newer one is always on
// its way. The room (server/rooms.js) carries the first few words by which two browsers find each other. Where their networks
// will not let them meet, ready() stays false and multiplayer.js sends through the room instead; the link is tried again later.
//
// Of each pair, the one whose id sorts first calls and the other answers. Every call has a number (n), so what is left over
// from an earlier one is not taken for the new.
const ICE = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] };
const TRY = 12e3, AGAIN = [2e3, 10e3, 30e3, 60e3, 120e3], LOST = 4e3;   // (ms: a call given up; until the next, longer each time; a broken link let go)

export class Mesh {
  // me: my id. signal(id, d): through the room. data(id, m): something came. changed(): a link opened or closed
  constructor({ me, signal, data, changed }) { Object.assign(this, { me, signal, data, changed }); this.links = new Map(); }
  add(id) { if (this.links.has(id)) return; const L = { id, n: 0, pc: null, dc: null, tries: 0, timer: 0, lost: 0, ice: [], up: false }; this.links.set(id, L); if (this.me < id) this.call(L); }
  remove(id) { const L = this.links.get(id); if (!L) return; this.links.delete(id); this.drop(L); }
  close() { for (const id of [...this.links.keys()]) this.remove(id); }
  ready(id) { const L = this.links.get(id); return !!L && L.dc?.readyState === 'open' && L.pc.connectionState === 'connected'; }
  send(id, text) { const L = this.links.get(id); if (L.dc.bufferedAmount < 65536) try { L.dc.send(text); } catch (e) { /* closing */ } }

  drop(L) {
    clearTimeout(L.timer); clearTimeout(L.lost); L.lost = 0; const { pc, dc } = L; L.pc = L.dc = null; L.ice = [];
    if (pc) { pc.onicecandidate = pc.onconnectionstatechange = null; if (dc) dc.onopen = dc.onclose = dc.onmessage = null; try { pc.close(); } catch (e) { /* closed */ } }
    this.told(L);
  }
  told(L) { const up = this.links.has(L.id) && this.ready(L.id); if (up !== L.up) { L.up = up; this.changed?.(L.id); } }
  make(L, n) {
    this.drop(L); L.n = n; const pc = L.pc = new RTCPeerConnection(ICE), mine = () => L.pc === pc;
    const dc = L.dc = pc.createDataChannel('s', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
    pc.onicecandidate = e => { if (mine() && e.candidate) this.signal(L.id, { n, ice: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      if (!mine()) return; const s = pc.connectionState; this.told(L);
      if (s === 'connected') { clearTimeout(L.lost); L.lost = 0; }
      else if (s === 'failed') this.over(L);
      else if (s === 'disconnected') L.lost ||= setTimeout(() => { L.lost = 0; if (mine()) this.over(L); }, LOST);
    };
    dc.onopen = () => { if (!mine()) return; clearTimeout(L.timer); L.tries = 0; this.told(L); };
    dc.onclose = () => { if (mine()) this.over(L); };
    dc.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 4096) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m && typeof m === 'object') this.data(L.id, m); };
    return pc;
  }
  // it failed, or broke: the caller calls again after a while
  over(L) { this.drop(L); if (this.links.get(L.id) === L && this.me < L.id) L.timer = setTimeout(() => this.call(L), AGAIN[Math.min(L.tries++, AGAIN.length - 1)]); }
  async call(L) {
    const n = Math.max(L.n + 1, Date.now()), pc = this.make(L, n);
    L.timer = setTimeout(() => this.over(L), TRY);
    try { await pc.setLocalDescription(); if (L.pc === pc) this.signal(L.id, { n, sdp: pc.localDescription.toJSON() }); } catch (e) { if (L.pc === pc) this.over(L); }
  }
  // what the other browser says, through the room
  async hear(id, d) {
    const L = this.links.get(id); if (!L || !d || typeof d !== 'object' || !(d.n >= L.n)) return;
    try {
      if (d.sdp?.type === 'offer' && this.me > id) {
        const early = L.early?.n === d.n ? L.early.ice : []; L.early = null;
        const pc = this.make(L, d.n); L.timer = setTimeout(() => { if (L.pc === pc) this.drop(L); }, TRY + 3e3);
        await pc.setRemoteDescription(d.sdp); for (const c of [...early, ...L.ice.splice(0)]) await pc.addIceCandidate(c).catch(() => { });
        await pc.setLocalDescription(); if (L.pc === pc) this.signal(id, { n: d.n, sdp: pc.localDescription.toJSON() });
      } else if (d.sdp?.type === 'answer' && d.n === L.n && L.pc?.signalingState === 'have-local-offer') {
        const pc = L.pc; await pc.setRemoteDescription(d.sdp); for (const c of L.ice.splice(0)) await pc.addIceCandidate(c).catch(() => { });
      } else if (d.ice) {
        if (d.n !== L.n || !L.pc) { if (L.early?.n !== d.n) L.early = { n: d.n, ice: [] }; if (L.early.ice.length < 40) L.early.ice.push(d.ice); }
        else if (L.pc.remoteDescription) await L.pc.addIceCandidate(d.ice).catch(() => { }); else if (L.ice.length < 40) L.ice.push(d.ice);
      }
    } catch (e) { console.warn('mesh', e); }
  }
}
