// Two real games in one room, for the checks that need them: pair(async ({ A, B, ok, till, F, ST, code }) => ...). A opened the
// room (Hills), B joined it (Lake). A(expr) and B(expr) evaluate in the page. The game at GAME (default :5173); the room server
// is started here, unless ONLINE. pair(checks, true): a third game, C, which has not joined yet. RELAY=1: no straight link. PVP=1: they can hurt each other.
import { fork, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const wait = ms => new Promise(r => setTimeout(r, ms));
// (in a browser's driver: do what the parent asks)
export default ctx => new Promise(done => { process.on('message', async ([op, v]) => { if (op === 'end') return done(); try { process.send({ data: await ctx[op](v) }); } catch (e) { process.send({ error: e.message }); } }); process.send({ ready: 1 }); });

export async function pair(checks, third) {
  const ROOT = new URL('../..', import.meta.url).pathname, relay = !!process.env.RELAY, online = !!process.env.ONLINE, port = 8800 + Math.floor(Math.random() * 90), dir = mkdtempSync(join(tmpdir(), 'wl-rooms-'));
  const url = (process.env.GAME || 'http://localhost:5173/') + '?test&q=low' + (relay ? '&relay' : '') + (online ? '' : '&roomsport=' + port);
  const srv = online ? null : spawn(process.execPath, [join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--config', 'server/wrangler.jsonc', '--var', 'ORIGINS:', '--port', port, '--inspector-port', '0', '--persist-to', dir], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, CI: '1' } });
  const open = size => {
    const c = fork(join(ROOT, 'team/tools/drive.mjs'), [join(ROOT, 'team/tools/two.mjs'), '--gpu-hidden', '--calm', '--size', size, '--url', url], { stdio: ['ignore', 'pipe', 'inherit', 'ipc'] });
    c.stdout.on('data', d => { for (const l of String(d).split('\n')) if (/page error|console.error|net|mesh|shot/i.test(l) && !/PropertyBinding/.test(l)) console.log('  ', l.slice(0, 500)); });
    let next = Promise.resolve(), res = null; c.on('message', m => { const r = res; res = null; r?.(m); });
    const ready = new Promise((r, j) => { res = r; c.once('exit', () => j(Error('a game did not open'))); });
    const ask = (op, v) => next = next.catch(() => { }).then(() => ready).then(() => new Promise((r, j) => { res = m => m.error ? j(Error(m.error)) : r(m.data); c.send([op, v]); }));
    return Object.assign(v => ask('ev', v), { ready, shot: n => ask('shot', n), end: () => { try { c.send(['end']); } catch { c.kill(); } } });
  };
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`CHECK ${v ? 'ok  ' : 'FAIL'} ${n}`, v ? x : JSON.stringify(x)); };
  const till = async (g, e, ms = 12000) => { let v; for (const t = Date.now(); Date.now() - t < ms; await wait(150)) if (v = await g(e)) return v; return v; };
  const A = open('900x560'), B = open('800x500'), C = third && open('640x400'), F = '[...__wl.net.remotes.values()][0]', ST = '[__wl.net.state,__wl.net.code,__wl.net.error,__wl.net.cut,__wl.net.roster.size,__wl.net.remotes.size]';
  try {
    await Promise.all([A.ready, B.ready, C && C.ready]);
    await A(`__wl.net.name='Hills';__wl.createRoom({pvp:${!!process.env.PVP}});0`); const code = await till(A, `__wl.net.state==='host'&&__wl.net.code`); if (!code) throw Error('no room ' + await A(ST));
    await B(`__wl.net.name='Lake';__wl.joinRoom('${code}');0`); if (!(await till(A, `!!${F}?.body`) && await till(B, `!!${F}?.body`))) throw Error('they do not see each other ' + await B(ST));
    await wait(1500); await checks({ A, B, C, ok, till, F, ST, code });
  } catch (e) { bad++; console.log('FAIL', e.message); } finally { A.end(); B.end(); if (C) C.end(); srv?.kill(); await wait(1200); rmSync(dir, { recursive: true, force: true }); }
  console.log(bad ? `${bad} failed` : 'All passed'); process.exit(bad ? 1 : 0);
}
