// The rules of the rooms (server/rooms.js), with players of a few lines each. Starts the room server on a port of its own.
//   node team/tools/rooms-check.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ROOT = new URL('../..', import.meta.url).pathname, PORT = 8790, dir = mkdtempSync(join(tmpdir(), 'wl-rooms-')), sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn(process.execPath, [join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--config', 'server/wrangler.jsonc', '--var', 'ORIGINS:', '--port', PORT, '--inspector-port', '0', '--persist-to', dir], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, CI: '1' } });
let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`CHECK ${v ? 'ok  ' : 'FAIL'} ${n}`, v ? '' : x); };
class P {
  constructor(path, name, token) { this.got = []; this.name = name; this.token = token || crypto.randomUUID(); this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/room/${path}`); this.ws.onopen = () => this.say({ k: 'hello', token: this.token, name }); this.ws.onmessage = e => this.got.push(e.data === 'pong' ? { k: 'pong' } : JSON.parse(e.data)); this.ws.onclose = () => { this.closed = true; }; this.ws.onerror = () => { }; }
  say(m) { this.ws.send(JSON.stringify(m)); }
  async hear(k, ms = 4000) { for (let t = 0; t < ms; t += 20) { const i = this.got.findIndex(m => m.k === k); if (i >= 0) return this.got.splice(i, 1)[0]; await sleep(20); } return null; }
  async in() { const w = await this.hear('welcome'); if (w) { this.id = w.you.id; this.code = w.code; } return w; }
}
try {
  let up = false; for (let i = 0; i < 60 && !up && !/failed to start/.test(log); i++) { up = await fetch(`http://127.0.0.1:${PORT}/`).then(r => r.ok, () => false); if (!up) await sleep(300); } if (!up) throw Error('the server did not start\n' + log);
  const a = new P('new', 'A'), wa = await a.in(); ok('a room opens with a code', /^[A-HJKMNP-Z2-9]{6}$/.test(wa?.code), wa); ok('whoever opens it keeps the clock', wa.keeper === a.id); ok('no blows unless asked for', wa.pvp === false);
  const none = new P('ZZZZZZ', 'x'); ok('a wrong code finds no room', !!await none.hear('none'));
  a.say({ k: 'world', tod: 17, kind: 'rain', jeeps: [[1, 2, 3, 4, 5, 6, 7, 8]] }); await sleep(100);
  const b = new P(a.code, 'B'), wb = await b.in(); ok('a friend joins by the code', wb?.roster.length === 1 && wb.roster[0].name === 'A'); ok('and is given the time and weather', wb.world?.tod === 17 && wb.world.kind === 'rain'); ok('the first hears of it', (await a.hear('join'))?.p.name === 'B'); ok('no token is ever passed on', !JSON.stringify(wb.roster).includes(a.token));
  const c = new P(a.code, 'C'); await c.in(); const d = new P(a.code, 'D'), wd = await d.in(); ok('four are in', wd?.roster.length === 3); ok('each has a colour of their own', new Set([wd.you, ...wd.roster].map(p => p.color)).size === 4);
  const e = new P(a.code, 'E'); ok('a fifth is told it is full', !!await e.hear('full'));
  const others = await Promise.all(Array.from({ length: 5 }, (_, i) => { const p = new P('new', 'R' + i); return p.in().then(() => p); })); ok('others open rooms of their own meanwhile', new Set([a, ...others].map(p => p.code)).size === 6); others.forEach(p => p.say({ k: 'bye' }));
  a.got.length = b.got.length = c.got.length = 0;
  a.say({ k: 's', to: [b.id], t: 1, p: [1, 2, 3] }); const s = await b.hear('s'); ok('a state goes to those it is meant for', s?.id === a.id && s.p[2] === 3 && !s.to); ok('and to nobody else', !c.got.some(m => m.k === 's'));
  a.say({ k: 'sig', to: c.id, d: { n: 1 } }); const sg = await c.hear('sig'); ok('the first words of a link are passed on', sg?.by === a.id && sg.d.n === 1);
  a.say({ k: 'chat', text: '  hello\n<b>all</b> ' }); const ch = await b.hear('chat'); ok('what is written goes to everybody', ch?.text === 'hello<b>all</b>' && ch.id === a.id && !!await c.hear('chat')); ok('and is not sent back', !a.got.some(m => m.k === 'chat'));
  for (let i = 0; i < 12; i++) a.say({ k: 'chat', text: 'x'.repeat(500) }); await sleep(300); const many = b.got.filter(m => m.k === 'chat'); ok('no more of it than one can write, nor longer', many.length >= 3 && many.length <= 6 && many[0].text.length === 200, many.length); b.got.length = 0;
  a.say({ k: 'ev', e: 'door', h: 1, d: 0, o: 1, id: 'nobody' }); const ev = await b.hear('ev'); ok('a door opened is told, and by whom', ev?.h === 1 && ev.o === 1 && ev.id === a.id); a.say({ k: 'ev', e: 'door', x: 'y'.repeat(900) }); ok('nothing long is', !await b.hear('ev', 250));
  a.say({ k: 'l', to: [b.id], n: 1, P: [[1]] }); ok('the people one moves go to those they are meant for', (await b.hear('l'))?.id === a.id && !c.got.some(m => m.k === 'l'));
  a.say({ k: 'world', tod: 17, kind: 'rain', life: { d: 3 }, to: c.id }); ok('the life of the valley is handed on', (await c.hear('world'))?.life?.d === 3);
  a.say({ k: 'hit', to: b.id, dmg: 20, from: [0, 0] }); ok('a blow is not passed on here', !await b.hear('hit', 300));
  b.say({ k: 'world', tod: 3, kind: 'clear' }); await sleep(100); b.ws.send('nonsense{'); b.ws.send('x'.repeat(20000)); b.ws.send('ping'); ok('the line is answered, and rubbish does no harm', !!await b.hear('pong'));
  a.ws.close(); const lost = await b.hear('lost'); ok('one cut off is known to be', lost?.id === a.id); ok('the next keeps the clock', lost.keeper === b.id);
  const a2 = new P(a.code, 'A', a.token), wa2 = await a2.in(); ok('they come back as themselves', wa2?.you.id === a.id && wa2.you.color === wa.you.color); ok('the clock was not anybody\'s to set', wa2.world.tod === 17); ok('the others hear of it', (await b.hear('back'))?.p.id === a.id);
  b.say({ k: 'bye' }); ok('one who leaves is gone', (await c.hear('leave'))?.id === b.id); const f = new P(a.code, 'F'); ok('and there is a place again', !!await f.in());
  f.ws.close(); await a2.hear('lost'); const g = new P(a.code, 'G'); ok('a place held for one cut off goes to a newcomer', !!await g.in());
  for (const p of [a2, c, d, g]) p.say({ k: 'bye' }); await sleep(400); const h = new P(a.code, 'H'), wh = await h.in(); ok('an empty room can be come back to', wh?.roster.length === 0 && wh.world.tod === 17 && wh.keeper === h.id, wh);
  const v = new P('new?pvp=1', 'V'); await v.in(); const w = new P(v.code, 'W'); await w.in(); v.say({ k: 'hit', to: w.id, dmg: 500, from: [1, 2] }); const hit = await w.hear('hit'); ok('where blows are allowed they arrive, no harder than a blow', hit?.dmg === 25 && hit.by === v.id, hit);
  for (let i = 0; i < 260; i++) v.say({ k: 's', to: [w.id], t: i }); await sleep(500); const n = w.got.filter(m => m.k === 's').length; ok('a flood is held back', n >= 60 && n < 130, n);
} catch (e) { bad++; console.log('FAIL', e.stack); } finally { srv.kill(); await sleep(400); rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} failed` : 'All passed'); process.exit(bad ? 1 : 0);
