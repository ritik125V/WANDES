// The rooms of Play together: a Cloudflare Worker, and one Durable Object for each room. Anybody can open a room and gets
// a code; up to MAX players are in it, the one who opened it among them. The room introduces the players to each other and
// passes on what must not be lost (a look, a blow, a hand held out). Where everybody is goes straight from player to player
// (src/net/mesh.js), and through here only between two whose networks will not let them meet.
//
//   /room/new      a WebSocket into a new room (?pvp=1: players can hurt each other)
//   /room/<CODE>   a WebSocket into that room
//
// Nobody owns the room: one player at a time keeps its clock and weather (the keeper: whoever has been in longest), and
// when they go the next one does. An empty room is kept for a day, so friends can come back to the same code.
// Made for the free plan: it sleeps between messages (hibernation), and what goes out costs nothing.
import { DurableObject } from 'cloudflare:workers';

const MAX = 4;   // (src/net/multiplayer.js has it too)
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', COLORS = ['#e9c46a', '#5fb3d9', '#f28482', '#84c99a'];
const GRACE = 60e3, STALE = 150e3, KEEP = 24 * 3600e3, LIMIT = 16384;   // (ms; ms; ms; characters in a message)
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), n => ALPHABET[n % ALPHABET.length]).join('');

export default {
  async fetch(req, env) {
    const url = new URL(req.url), at = url.pathname.match(/^\/room\/(new|[A-Z0-9]{6})$/);
    if (!at) return new Response('Wanderlust rooms', { status: url.pathname === '/' ? 200 : 404 });
    if (req.headers.get('upgrade') !== 'websocket') return new Response('a WebSocket is needed', { status: 426 });
    const only = (env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    if (only.length && !only.includes(req.headers.get('origin'))) return new Response('not from this page', { status: 403 });
    const go = (code, fresh) => {
      const h = new Headers(req.headers); h.set('x-code', code); h.set('x-new', fresh ? '1' : ''); h.set('x-pvp', url.searchParams.get('pvp') === '1' ? '1' : '');
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(req.url, { headers: h }));
    };
    if (at[1] !== 'new') return go(at[1], false);
    for (let i = 0; i < 5; i++) { const r = await go(newCode(), true); if (r.status !== 409) return r; }   // (409: that code is in use)
    return new Response('no free code', { status: 503 });
  },
};

const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
const okLook = l => l && typeof l === 'object' && JSON.stringify(l).length <= 1200 ? l : null;
const num = v => typeof v === 'number' && Number.isFinite(v);

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.rate = new WeakMap();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));   // (answered without waking the room)
    ctx.blockConcurrencyWhile(async () => { this.room = await ctx.storage.get('room') || null; this.away = await ctx.storage.get('away') || []; this.world = await ctx.storage.get('world') || null; });
  }
  async fetch(req) {
    const h = req.headers;
    if (h.get('x-new')) { if (this.room) return new Response('taken', { status: 409 }); this.room = { code: h.get('x-code'), pvp: !!h.get('x-pvp'), empty: Date.now() }; await this.ctx.storage.put('room', this.room); await this.wake(); }
    const [theirs, ours] = Object.values(new WebSocketPair());
    if (!this.room) { ours.accept(); ours.send('{"k":"none"}'); ours.close(4004, 'no such room'); }
    else { this.ctx.acceptWebSocket(ours); ours.serializeAttachment({ since: Date.now() }); await this.wake(); }
    return new Response(null, { status: 101, webSocket: theirs });
  }

  /* ---- who is here ---- */
  // [socket, { id, token, name, look, color, at }], the longest here first. What a socket knows outlives the room's sleep
  here(but) { return this.ctx.getWebSockets().filter(s => s !== but && s.readyState === 1).map(s => [s, s.deserializeAttachment() || {}]).filter(([, a]) => a.id).sort((p, q) => p[1].at - q[1].at || (p[1].id < q[1].id ? -1 : 1)); }
  send(ws, m) { try { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) { /* going */ } }
  all(m, but) { const s = JSON.stringify(m); for (const [ws] of this.here(but)) this.send(ws, s); }
  keeper(but) { return this.here(but)[0]?.[1].id || null; }

  async hello(ws, m) {
    const token = text(m.token, 64); if (token.length < 16) { ws.close(4000, 'bad hello'); return; }
    let list = this.here(ws); const old = list.find(([, a]) => a.token === token), gone = this.away.find(a => a.token === token), was = old?.[1] || gone;
    if (old) { old[0].serializeAttachment({}); try { old[0].close(4001, 'replaced'); } catch (e) { /* gone already */ } list = list.filter(l => l !== old); }
    if (gone) this.away = this.away.filter(a => a !== gone);
    else if (!old && list.length + this.away.length >= MAX) {   // (a place is held a minute for somebody cut off, unless somebody wants it)
      const a = this.away.shift(); if (!a) { this.send(ws, { k: 'full' }); ws.close(4003, 'full'); return; }
      this.all({ k: 'leave', id: a.id, keeper: this.keeper(ws) }, ws);
    }
    const used = [...list.map(l => l[1]), ...this.away].map(a => a.color);
    const me = { id: was?.id || crypto.randomUUID().slice(0, 8), token, name: text(m.name, 20) || 'Wanderer', look: okLook(m.look), color: was?.color || COLORS.find(c => !used.includes(c)) || COLORS[0], at: Date.now() };
    ws.serializeAttachment(me);
    const keeper = this.keeper(), p = pub(me);
    this.send(ws, { k: 'welcome', you: p, code: this.room.code, pvp: this.room.pvp, max: MAX, keeper, roster: [...list.map(l => l[1]), ...this.away].map(pub), world: this.world });
    this.all({ k: was ? 'back' : 'join', p, keeper }, ws);
    if (this.room.empty) { this.room.empty = 0; await this.ctx.storage.put('room', this.room); }
    await this.ctx.storage.put('away', this.away); await this.wake();
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > LIMIT || !this.allowed(ws)) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    const me = ws.deserializeAttachment() || {};
    if (!me.id) { if (m.k === 'hello' && this.room) await this.hello(ws, m); return; }
    const to = id => this.here(ws).find(([, a]) => a.id === id)?.[0];
    if (m.k === 's' || m.k === 'l') {   // (where they are, and the people and animals they move, for those they cannot reach themselves)
      if (!Array.isArray(m.to)) return; const ids = m.to.slice(0, MAX); delete m.to; const s = JSON.stringify({ ...m, id: me.id });
      for (const [o, a] of this.here(ws)) if (ids.includes(a.id)) this.send(o, s);
    } else if (m.k === 'sig') { const o = to(m.to); if (o) this.send(o, { k: 'sig', by: me.id, d: m.d }); }
    else if (m.k === 'hit') { const o = this.room.pvp && num(m.dmg) && m.dmg > 0 && to(m.to); if (o) this.send(o, { k: 'hit', by: me.id, dmg: Math.min(25, m.dmg), from: Array.isArray(m.from) && m.from.length === 2 && m.from.every(num) ? m.from : null }); }
    else if (m.k === 'hand') { const o = to(m.to); if (o && /^(offer|take|drop)$/.test(m.a)) this.send(o, { k: 'hand', by: me.id, a: m.a }); }
    else if (m.k === 'chat') { const t = text(m.text, 200); if (t && this.allowed(ws, 'chat', 6, 1)) this.all({ k: 'chat', id: me.id, text: t }, ws); }
    else if (m.k === 'ev') { if (typeof m.e === 'string' && raw.length <= 600) this.all({ ...m, id: me.id }, ws); }   // (something that happened in the valley: a door, a death)
    else if (m.k === 'jeep') { if (okJeep(m.s) && num(m.i)) this.all({ k: 'jeep', id: me.id, i: m.i, s: m.s }, ws); }
    else if (m.k === 'look') { me.name = text(m.name, 20) || 'Wanderer'; me.look = okLook(m.look); ws.serializeAttachment(me); this.all({ k: 'look', id: me.id, name: me.name, look: me.look }, ws); }
    else if (m.k === 'world') {   // the keeper's clock, weather and jeeps: kept for whoever comes, and sent to one who has just come
      if (this.keeper() !== me.id || !num(m.tod) || !/^[a-z]{1,12}$/.test(m.kind)) return;
      this.world = { tod: m.tod, kind: m.kind, jeeps: (Array.isArray(m.jeeps) ? m.jeeps : []).slice(0, 8).map(s => okJeep(s) ? s : null), life: m.life && typeof m.life === 'object' && !Array.isArray(m.life) ? m.life : null };   // (life: who is where in the valley, who is dead, which doors stand open)
      const o = m.to && to(m.to); if (o) this.send(o, { k: 'world', ...this.world }); await this.ctx.storage.put('world', this.world);
    } else if (m.k === 'bye') { await this.gone(ws, me, true); try { ws.close(1000, 'bye'); } catch (e) { /* closed */ } }
  }
  // 30 messages a second each, 90 at once: more than the game ever sends
  allowed(ws, what = 'all', most = 90, each = 30) {
    const t = Date.now(), all = this.rate.get(ws) || {}, r = all[what] ||= { t, n: most }; r.n = Math.min(most, r.n + (t - r.t) * each / 1000) - 1; r.t = t; this.rate.set(ws, all);
    if (what === 'chat') { r.n = Math.max(r.n, -1); return r.n >= 0; } if (r.n < -200) { try { ws.close(1008, 'too many messages'); } catch (e) { /* closed */ } } return r.n >= 0;
  }
  async webSocketClose(ws) { const me = ws.deserializeAttachment() || {}; try { ws.close(); } catch (e) { /* closed */ } if (me.id) await this.gone(ws, me, false); }
  async webSocketError(ws) { await this.webSocketClose(ws); }
  // left: gone for good; otherwise cut off, and their place is held for a minute
  async gone(ws, me, left) {
    ws.serializeAttachment({}); const keeper = this.keeper(ws);
    if (!left) { this.away.push({ ...me, until: Date.now() + GRACE }); await this.ctx.storage.put('away', this.away); }
    this.all({ k: left ? 'leave' : 'lost', id: me.id, keeper }, ws);
    if (!keeper) { this.room.empty = Date.now(); await this.ctx.storage.put('room', this.room); }
    await this.wake();
  }

  /* ---- the room's own clock ---- */
  // once a minute with anybody in it, to let go of the lost; empty, a day later, to end
  async wake() { await this.ctx.storage.setAlarm(this.ctx.getWebSockets().length || this.away.length ? Date.now() + GRACE : (this.room.empty || Date.now()) + KEEP); }
  async alarm() {
    if (!this.room) return; const t = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {}, heard = Math.max(+(this.ctx.getWebSocketAutoResponseTimestamp(ws) || 0), a.at || a.since || 0);
      if (t - heard > (a.id ? STALE : 30e3)) { if (a.id) await this.gone(ws, a, true); try { ws.close(4002, 'quiet'); } catch (e) { /* closed */ } }
    }
    const out = this.away.filter(a => a.until <= t); if (out.length) { this.away = this.away.filter(a => a.until > t); await this.ctx.storage.put('away', this.away); for (const a of out) this.all({ k: 'leave', id: a.id, keeper: this.keeper() }); }
    if (!this.here().length && !this.away.length && this.room.empty && t - this.room.empty >= KEEP) { this.room = this.world = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); return; }
    await this.wake();
  }
}
const pub = a => ({ id: a.id, name: a.name, look: a.look, color: a.color });
const okJeep = s => Array.isArray(s) && s.length === 8 && s.every(num);
