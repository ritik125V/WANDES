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
  // (none needs another: three at a time)
  const labs = ['m', 'f'].flatMap(g => ['contact', 'climb'].map(lab => () => run(`${lab} lab, ${g === 'm' ? 'man' : 'woman'}`, process.execPath, [`team/tools/${lab}-lab.mjs`, g])));
  const all = [() => run('unit tests', process.execPath, ['--test', 'team/tools/unit/*.test.mjs']), ...labs, () => run('build', join(ROOT, 'node_modules/.bin/vite'), ['build', '--outDir', out, '--emptyOutDir'])];
  await Promise.all([0, 1, 2].map(async () => { while (all.length) { const good = await all.shift()(); ok &&= good; } }));
} finally { srv?.kill(); rmSync(out, { recursive: true, force: true }); }
console.log(ok ? 'All passed' : 'Some checks failed'); process.exit(ok ? 0 : 1);
