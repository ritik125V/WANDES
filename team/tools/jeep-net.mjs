// A friend drives, another sits beside them: the jeep is in one place for both, all the way, and nobody is hurt by it.
//   node team/tools/jeep-net.mjs   (GAME, RELAY, ONLINE, PVP=1: two.mjs)
import { pair, wait } from './two.mjs';
await pair(async ({ A, B, ok, till, F }) => {
  const J = `__wl.jeeps.list[0]`;
  await A(`{const j=${J};__wl.teleport(j.pos.x+1.6*Math.cos(j.yaw),j.pos.z-1.6*Math.sin(j.yaw))}0`); for (let i = 0; i < 4 && !await A('__wl.jeepInteract(__wl.player)'); i++) { await A('__wl.cam.yaw+=Math.PI/2;0'); await wait(300); }
  ok('one at the wheel', await till(A, '!!__wl.player.drive')); await till(B, `${J}.remote`);
  await B(`{const j=${J};__wl.teleport(j.pos.x-1.8*Math.cos(j.yaw),j.pos.z+1.8*Math.sin(j.yaw))}0`); for (let i = 0; i < 4 && !await B('__wl.jeepInteract(__wl.player)'); i++) { await B('__wl.cam.yaw+=Math.PI/2;0'); await wait(300); }
  ok('the other in beside them', await till(B, `__wl.player.carry?.kind==='jeep'`), await B(`[${J}.remote,__wl.jeeps.prompt,__wl.player.pos]`));
  const rec = who => `window.rec=[];window.recOn=setInterval(()=>{const j=${J},p=${who};rec.push([performance.timeOrigin+performance.now(),j.pos.x,j.pos.z,j.speed,p?p.x-j.pos.x:0,p?p.z-j.pos.z:0,__wl.vitals.hp])},8);0`;
  await A(rec(F + '?.pos')); await B(rec('__wl.player.pos'));
  await A('__wl.input.keys.KeyW=true;0'); await wait(7000); await A('__wl.input.keys.KeyW=false;__wl.input.keys.Space=true;0'); await wait(2500);
  const [a, b] = [await A('clearInterval(recOn);__wl.input.keys.Space=false;rec'), await B('clearInterval(recOn);rec')], dist = r => Math.hypot(r.at(-1)[1] - r[0][1], r.at(-1)[2] - r[0][2]), top = Math.max(...a.map(r => Math.abs(r[3])));
  ok('it was driven', dist(a) > 15, `${dist(a).toFixed(1)} m, up to ${(top * 3.6).toFixed(0)} km/h, stopped by ${await A('JSON.stringify(__wl.jeeps.lastBlock||null)')}`);
  // where B showed it, against where A had it: the best fit in time, and how far off at the worst
  let best = [1e9, 0]; for (let d = 0; d < 400; d += 10) { let w = 0; for (let i = 0; i < b.length; i += 5) { const t = b[i][0] - d, k = a.findIndex(r => r[0] >= t); if (k > 0) w = Math.max(w, Math.hypot(a[k][1] - b[i][1], a[k][2] - b[i][2])); } if (w < best[0]) best = [w, d]; }
  ok('the same way for both', best[0] < 0.8, `${best[0].toFixed(2)} m off at most, ${best[1]} ms late`);
  ok('and it stands in the same place after', Math.hypot(a.at(-1)[1] - b.at(-1)[1], a.at(-1)[2] - b.at(-1)[2]) < 0.1);
  // got out of, it stands there for both; and one that is out of place in one game is put right by what the keeper says
  const same = `JSON.stringify(__wl.jeeps.list.map(j=>[j.pos.x,j.pos.z,j.yaw].map(v=>Math.round(v*20)/20)))`; await A('__wl.jeepInteract(__wl.player);0'); await wait(2200); ok('got out of, it stands there for both', await A('!__wl.player.drive') && await A(same) === await B(same), [await A(same), await B(same)]);
  const w = await B('__wl.jeeps.list[2].pos.x'); await B('__wl.jeeps.list[2].pos.x+=6;0'); ok('a jeep out of place in one game is put right', await till(B, `Math.abs(__wl.jeeps.list[2].pos.x-(${w}))<0.05`, 9000));
  ok('the one beside them is not hurt', Math.min(...b.map(r => r[6])) === 100, Math.min(...b.map(r => r[6]))); ok('and still sits there', await B('!!__wl.player.carry'));
});
