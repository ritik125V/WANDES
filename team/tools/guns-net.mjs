// Two in a room, one with a gun: the other sees it in their hands, aimed, and hears the shot. Run it twice at once, with
// WHO=host and WHO=guest and the same CODEF (a file the room's code is passed in), each through drive.mjs.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
export default async ({ ev, sleep, log }) => {
  const host = process.env.WHO === 'host', F = process.env.CODEF, ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`); for (let i = 0; i < 150 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300);
  if (host) { await ev(`__wl.net.name='Hills';__wl.createRoom();0`); let c; for (let i = 0; i < 60 && !(c = await ev(`__wl.net.state==='host'&&__wl.net.code`)); i++) await sleep(400); writeFileSync(F, c || 'NONE'); }
  else { for (let i = 0; i < 100 && !existsSync(F); i++) await sleep(300); await sleep(300); await ev(`__wl.net.name='Lake';__wl.joinRoom(${JSON.stringify(readFileSync(F, 'utf8'))});0`); }
  for (let i = 0; i < 50 && !(await ev('__wl.net.remotes.size')); i++) await sleep(400); ok('in the room together', !!(await ev('__wl.net.remotes.size')));
  if (host) { await ev(`__wl.gun.nextGun()`); await sleep(1500); await ev('__wl.gun.setAim(true)'); for (let i = 0; i < 4; i++) { await sleep(2200); await ev('__wl.gun.fire()'); if (i === 1) await ev('__wl.gun.reloadGun()'); } await sleep(2500); await ev('__wl.gun.putAway()'); await sleep(2500); }
  else {
    const r = '[...__wl.net.remotes.values()][0]'; await ev(`__wl.teleport(${r}.pos.x+4,${r}.pos.z+1)`); let seen = false; for (let i = 0; i < 60 && !seen; i++) { await sleep(200); seen = await ev(`!!(${r}.armed?.gun&&${r}.armed.w>.9&&${r}.gunAim>.9)`); }
    ok('the friend\'s gun is in their hands and aimed', seen); const q = await ev(`${r}.gq||0`); let shot = false; for (let i = 0; i < 60 && !shot; i++) { await sleep(150); shot = await ev(`(${r}.gq||0)>${q}`); } ok('their shot arrives', shot);
    let gone = false; for (let i = 0; i < 70 && !gone; i++) { await sleep(200); gone = await ev(`!${r}.armed?.gun`); } ok('and it is put away', gone);
  }
};
