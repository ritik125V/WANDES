// Drives the game in Google Chrome over the DevTools protocol (no extra packages; Node 22+).
//   node team/tools/drive.mjs <steps.mjs> [--url http://localhost:5173/?test] [--out team/reports/shots]
//                             [--size 1280x800] [--gpu | --gpu-hidden] [--calm]   (--calm: 60 frames a second at most, for checks that measure no speed: a laptop stays cooler)
// steps.mjs default-exports: async ({ ev, shot, sleep, log, frames }) => { ... }
//   ev(expr)        evaluate JavaScript in the page (awaits promises), returns the value (must be JSON-able)
//   shot(name)      save a screenshot to <out>/<name>.png
//   sleep(ms)
//   frames(n)       wait for n real rendered frames, returns { fps, avgMs, p95Ms }
// Without --gpu Chrome runs headless on SwiftShader (software, about 2 fps): fine for screenshots and logic,
// useless for performance. With --gpu it opens a real window on your GPU: use that for FPS numbers.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const stepsFile = args.find(a => a.endsWith('.mjs'));
if (!stepsFile) { console.error('usage: node team/tools/drive.mjs <steps.mjs> [--url ...] [--out ...] [--size WxH] [--gpu]'); process.exit(1); }
// (the game as players have it: on localhost it would else have every gun and fast travel, core/testSite.js)
const asked = opt('--url') || 'http://localhost:5173/?test', url = /[?&](real|fasttravel)\b/.test(asked) ? asked : asked + (asked.includes('?') ? '&' : '?') + 'real', out = resolve(opt('--out') || 'team/reports/shots');
const [W, H] = (opt('--size') || '1280x800').split('x').map(Number), hid = args.includes('--gpu-hidden'), gpu = args.includes('--gpu') || hid;   // (hidden: the graphics chip, but no window: several can run at once, none stops drawing because another covers it)
const steps = (await import(pathToFileURL(resolve(stepsFile)).href)).default;   // (first of all: a file that will not load must not leave a browser behind)
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'wl-chrome-')), port = 9300 + Math.floor(Math.random() * 600);
const flags = [`--remote-debugging-port=${port}`, '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${profile}`, `--window-size=${W},${H}`];
if (!gpu) flags.push('--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
else flags.push(...(args.includes('--calm') ? [] : ['--disable-frame-rate-limit', '--disable-gpu-vsync']), '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling');   // (several windows at once: one behind another keeps drawing)
if (hid) flags.push('--headless=new', '--use-angle=' + (process.env.ANGLE || 'vulkan'), '--ignore-gpu-blocklist', '--enable-gpu');
const bin = process.env.CHROME || 'google-chrome';
const chrome = spawn(bin, [...flags, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws;
const done = async code => { try { ws?.close(); } catch { } chrome.kill(); await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch { } process.exit(code); };
for (const n of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.once(n, () => done(1));   // (stopped from outside: its browser must not be left running, and heating the machine)
process.stdout.on('error', () => done(1));   // (nobody reading any more, as after `| head`)
for (let i = 0; i < 80 && !ws; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = l.find(t => t.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch { } await sleep(250); }
if (!ws) { console.error('could not reach Chrome (set CHROME=/path/to/chrome if it is not "google-chrome")'); await done(1); }
if (ws.readyState !== 1) await new Promise(r => ws.onopen = r);
let id = 0; const pend = {};
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
  else if (m.method === 'Runtime.exceptionThrown') console.log('[page error]', JSON.stringify(m.params.exceptionDetails).slice(0, 800));
  else if (m.method === 'Runtime.consoleAPICalled' && /error|warn/.test(m.params.type)) console.log(`[console.${m.params.type}]`, m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 400));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable');
if (!gpu) await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600));
  return r.result?.result?.value;
};
let ready = false;
for (let i = 0; i < 300 && !ready; i++) { await sleep(1000); ready = await ev('!!window.__wl').catch(() => false); }
if (!ready) { console.error('the game did not come up (is `npm run dev` running?)'); await done(1); }
const shot = async name => { const s = await send('Page.captureScreenshot', { format: 'png' }); const f = join(out, name + '.png'); writeFileSync(f, Buffer.from(s.result.data, 'base64')); console.log('shot', f); return f; };
const frames = n => ev(`new Promise(r => { const t = []; let last = performance.now(); const f = () => { const now = performance.now(); t.push(now - last); last = now; if (t.length < ${n}) requestAnimationFrame(f); else { t.shift(); const s = [...t].sort((a, b) => a - b), avg = t.reduce((a, b) => a + b, 0) / t.length; r({ fps: +(1000 / avg).toFixed(1), avgMs: +avg.toFixed(2), p95Ms: +s[Math.floor(s.length * 0.95)].toFixed(2) }); } }; requestAnimationFrame(f); })`);
try { await steps({ ev, shot, sleep, log: (...a) => console.log(...a), frames }); await done(0); }
catch (e) { console.error(e.message); await done(1); }
