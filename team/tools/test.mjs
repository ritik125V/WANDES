// npm test: every check that needs no browser, in one go. Starts the dev server only if none is running on 5173, and
// stops only the one it started. Exit code 0: all passed.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ROOT = new URL('../..', import.meta.url).pathname, out = mkdtempSync(join(tmpdir(), 'wl-build-'));
const up = () => fetch('http://localhost:5173/', { signal: AbortSignal.timeout(1500) }).then(r => r.ok, () => false);
const run = (name, cmd, args) => new Promise(res => {
  const t = Date.now(), p = spawn(cmd, args, { cwd: ROOT }); let log = ''; p.stdout.on('data', d => { log += d; }); p.stderr.on('data', d => { log += d; });
  p.on('close', code => { console.log(`${code ? 'FAIL' : 'ok  '} ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`); if (code) console.log(log.split('\n').slice(-40).join('\n')); res(!code); });
});
let srv = null, ok = true;
if (!await up()) { srv = spawn(join(ROOT, 'node_modules/.bin/vite'), ['--port', '5173', '--strictPort'], { cwd: ROOT, stdio: 'ignore' }); for (let i = 0; i < 40 && !await up(); i++) await new Promise(r => setTimeout(r, 500)); }
try {
  ok = await run('unit tests', process.execPath, ['--test', 'team/tools/unit/*.test.mjs']) && ok;
  for (const g of ['m', 'f']) for (const lab of ['contact', 'climb']) ok = await run(`${lab} lab, ${g === 'm' ? 'man' : 'woman'}`, process.execPath, [`team/tools/${lab}-lab.mjs`, g]) && ok;
  ok = await run('build', join(ROOT, 'node_modules/.bin/vite'), ['build', '--outDir', out, '--emptyOutDir']) && ok;
} finally { srv?.kill(); rmSync(out, { recursive: true, force: true }); }
console.log(ok ? 'All passed' : 'Some checks failed'); process.exit(ok ? 0 : 1);
