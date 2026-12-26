// Two real games in one room: joined by the code, seen, how late, the room's server gone and back, a friend gone to, the one
// who opened it leaving. RELAY=1: as if the two could not be linked straight.
// ONLINE=1: the game at GAME was started with VITE_ROOMS_URL, so the rooms are not started, or stopped, here. Needs the game at GAME (default :5173).
//   node team/tools/rooms-net.mjs
import { fork, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const wait = ms => new Promise(r => setTimeout(r, ms));
// (in a browser's driver: do what the parent asks)
export default ctx => new Promise(done => { process.on('message', async ([op, v]) => { if (op === 'end') return done(); try { process.send({ data: await ctx[op](v) }); } catch (e) { process.send({ error: e.message }); } }); process.send({ ready: 1 }); });

async function main() {
  const ROOT = new URL('../..', import.meta.url).pathname, relay = !!process.env.RELAY, online = !!process.env.ONLINE, PORT = 8787, dir = mkdtempSync(join(tmpdir(), 'wl-rooms-')), url = (process.env.GAME || 'http://localhost:5173/') + '?test&q=low' + (relay ? '&relay' : '');
  if (!online && await fetch(`http://127.0.0.1:${PORT}/`).then(() => true, () => false)) throw Error('something already runs on ' + PORT);
  const rooms = async () => { const s = spawn(process.execPath, [join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--config', 'server/wrangler.jsonc', '--var', 'ORIGINS:', '--port', PORT, '--inspector-port', '0', '--persist-to', dir], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, CI: '1' } }); for (let i = 0; i < 60 && !await fetch(`http://127.0.0.1:${PORT}/`).then(r => r.ok, () => false); i++) await wait(250); return s; };
  const open = size => {
    const c = fork(join(ROOT, 'team/tools/drive.mjs'), [join(ROOT, 'team/tools/rooms-net.mjs'), '--gpu-hidden', '--calm', '--size', size, '--url', url], { env: { ...process.env, ROOMS_CHILD: '1' } });
    let next = Promise.resolve(), res = null; c.on('message', m => { const r = res; res = null; r?.(m); });
    const ready = new Promise((r, j) => { res = r; c.once('exit', () => j(Error('a game did not open'))); });
    const ask = (op, v) => next = next.catch(() => { }).then(() => ready).then(() => new Promise((r, j) => { res = m => m.error ? j(Error(m.error)) : r(m.data); c.send([op, v]); }));
    return Object.assign(v => ask('ev', v), { ready, shot: n => ask('shot', n), end: () => { try { c.send(['end']); } catch { c.kill(); } } });
  };
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`CHECK ${v ? 'ok  ' : 'FAIL'} ${n}`, v ? x : JSON.stringify(x)); };
  const till = async (g, e, ms = 15000) => { let v; for (const t = Date.now(); Date.now() - t < ms; await wait(150)) if (v = await g(e)) return v; return v; };
  let srv = online ? null : await rooms(); const A = open('900x560'), B = open('800x500'), t0 = Date.now();
  try {
    await Promise.all([A.ready, B.ready]); console.log('both games up after', Math.round((Date.now() - t0) / 1000), 's');
    const F = '[...__wl.net.remotes.values()][0]', ST = '[__wl.net.state,__wl.net.code,__wl.net.error,__wl.net.cut,__wl.net.roster.size,__wl.net.remotes.size]';
    // by the buttons a player would press
    await A(`__wl.net.name='Hills';document.querySelector('#mp [data-a=create]').click();0`); const code = await till(A, `__wl.net.state==='host'&&__wl.net.code`); ok('a room is opened from the menu', code, code || await A(ST));
    await B(`{const c=document.querySelector('#mpCode');document.querySelector('#mpName').value='Lake';c.value=${JSON.stringify('' + code)}.toLowerCase();c.oninput();document.querySelector('#mp [data-a=join]').click()}0`);
    ok('and joined by its code', await till(B, `__wl.net.state==='guest'`), await B(ST)); ok('each sees the other', await till(A, `!!${F}?.body`) && await till(B, `!!${F}?.body`), [await A(ST), await B(ST)]);
    const way = `document.querySelector('#mp .mplist')?.textContent`; if (relay) { ok('through the room', await till(A, `__wl.net.onChange()||/through the room/.test(${way})`), await A(way)); } else ok('linked straight to each other', await till(A, `__wl.net.onChange()||/direct/.test(${way})`, 12000), await A(way));
    await A(`__wl.setTime(16);__wl.setWeather('rain',.1);0`); ok('one time and one weather', await till(B, `Math.abs(__wl.sky.tod-16)<.2&&__wl.weather.to==='rain'`), await B('[__wl.sky.tod,__wl.weather.to]'));
    await B(`__wl.net.onGoTo(${F});0`); await wait(1500); ok('gone to a friend', await B(`Math.hypot(__wl.player.pos.x-${F}.pos.x,__wl.player.pos.z-${F}.pos.z)`) < 5);
    // how late: where A was, and when B saw it there
    const rec = e => `window.rec=[];window.recOn=setInterval(()=>{const p=${e};p&&rec.push([performance.timeOrigin+performance.now(),p.x,p.z])},4);0`, read = `clearInterval(recOn);rec`;
    await A(rec('__wl.player.pos')); await B(rec(F + '?.pos')); await A(`__wl.input.keys.KeyW=__wl.input.keys.ShiftLeft=true;0`); await wait(5000); await A(`__wl.input.keys.KeyW=__wl.input.keys.ShiftLeft=false;0`); await wait(900);
    const [ra, rb] = [await A(read), await B(read)], o = ra[0], len = r => Math.hypot(r[1] - o[1], r[2] - o[2]), far = Math.max(...ra.map(len)), lag = [];
    for (let d = far * 0.2; d < far * 0.8; d += far / 40) { const x = ra.find(r => len(r) > d), y = rb.find(r => len(r) > d); if (x && y) lag.push(y[0] - x[0]); } lag.sort((p, q) => p - q);
    ok('they run, and are seen to', far > 4 && lag.length > 10, `${far.toFixed(1)} m; seen ${Math.round(lag[lag.length >> 1])} ms later (half the time), ${Math.round(lag[Math.floor(lag.length * .9)])} ms (nine times in ten); shown ${Math.round(1000 * await B(`${F}.pace.delay`))} ms in the past`);
    if (process.env.SHOTS) { await B(`dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP'}));document.querySelector('[data-tab=mp]').click();0`); await wait(900); await B.shot('rooms-' + (relay ? 'relay' : 'direct')); await B(`dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP'}));0`); }
    if (!relay) {
      const jeep = `__wl.jeeps.list[0]`; await A(`{const j=${jeep};__wl.teleport(j.pos.x+1.6*Math.cos(j.yaw),j.pos.z-1.6*Math.sin(j.yaw))}0`); for (let i = 0; i < 4 && !await A('__wl.jeepInteract(__wl.player)'); i++) { await A('__wl.cam.yaw+=Math.PI/2;0'); await wait(300); }   /* (only a jeep that is looked at) */ ok('a friend at the wheel', await till(A, '!!__wl.player.drive') && await till(B, `${jeep}.remote===${F}?.id`));
      await A(`__wl.input.keys.KeyW=true;0`); await wait(2500); await A(`__wl.input.keys.KeyW=false;__wl.input.keys.Space=true;0`); await wait(2500); await A(`__wl.input.keys.Space=false;__wl.jeepInteract(__wl.player);0`); await wait(2600);
      const pj = `[${jeep}.pos.x,${jeep}.pos.z]`, [ja, jb] = [await A(pj), await B(pj)]; ok('the jeep stands in one place for both', await A('!__wl.player.drive') && Math.hypot(ja[0] - jb[0], ja[1] - jb[1]) < 0.3, [ja, jb]);
    }
    if (!online) {
    srv.kill(); ok('the server gone: noticed', await till(B, '__wl.net.cut')); if (!relay) { await wait(2000); ok('and the friends still see each other', await B(`performance.now()/1000-${F}.seen<1`)); }
    srv = await rooms(); ok('the server back: so are they, in the same room', await till(A, '!__wl.net.cut', 25000) && await till(B, `!__wl.net.cut&&__wl.net.code===${JSON.stringify(code)}&&__wl.net.roster.size===1`, 25000), [await A(ST), await B(ST)]);
    }
    await wait(500); await A('__wl.leaveRoom();0'); ok('the one who opened it leaves: the room goes on', await till(B, `__wl.net.state==='host'&&__wl.net.roster.size===0`), await B(ST));
    await A(`__wl.joinRoom(${JSON.stringify(code)});0`); ok('and they can come back', await till(A, `__wl.net.state==='guest'&&__wl.net.roster.size===1`), await A(ST));
    await B('__wl.leaveRoom();__wl.joinRoom("ZZZZZZ");0'); ok('a wrong code is said to be', /No room/.test(await till(B, '__wl.net.error')));
  } catch (e) { bad++; console.log('FAIL', e.message); } finally { A.end(); B.end(); srv?.kill(); await wait(1200); rmSync(dir, { recursive: true, force: true }); }
  console.log(bad ? `${bad} failed` : 'All passed'); process.exit(bad ? 1 : 0);
}
if (!process.env.ROOMS_CHILD) await main();
