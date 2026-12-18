// Captures tools/atlas.html (served by `npm run dev`) with headless Chrome into public/assets/veg_atlas.png
import { spawn } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { PNG } from 'pngjs';
const url = process.argv[2] || 'http://localhost:5173/tools/atlas.html';
const port = 9600 + Math.floor(Math.random() * 300);
const profile = new URL('../node_modules/.cache/chrome-' + port, import.meta.url).pathname;
const cleanup = () => { chrome.kill(); setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch {} }, 0); };
const chrome = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${port}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws; for (let i = 0; i < 60 && !ws; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = l.find(t => t.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch {} await sleep(250); }
if (!ws) { console.error('could not connect to headless Chrome'); process.exit(1); }
if (ws.readyState !== 1) await new Promise(r => ws.onopen = r);
let id = 0; const pend = {};
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; } else if (m.method === 'Runtime.exceptionThrown') console.log('page error', JSON.stringify(m.params.exceptionDetails).slice(0, 600)); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Page.navigate', { url });
let data;
for (let i = 0; i < 240 && !data; i++) { await sleep(1000); const r = await send('Runtime.evaluate', { expression: 'window.__atlas ? [window.__atlasSize, window.__atlasChunks, window.__meta] : null', returnByValue: true }); data = r.result?.result?.value; }
if (!data) { console.error('atlas bake timed out'); cleanup(); await sleep(800); process.exit(1); }
const root = new URL('..', import.meta.url).pathname;
const [S, n, meta] = data, parts = [];
for (let i = 0; i < n; i++) parts.push(Buffer.from((await send('Runtime.evaluate', { expression: `__atlasChunk(${i})`, returnByValue: true })).result.result.value, 'base64'));
const png = new PNG({ width: S, height: S, colorType: 6 }); Buffer.concat(parts).copy(png.data);
writeFileSync(root + 'public/assets/veg_atlas.png', PNG.sync.write(png, { colorType: 6 }));
writeFileSync(root + 'public/assets/veg_atlas.json', meta);
console.log('wrote public/assets/veg_atlas.png');
ws.close(); cleanup(); await sleep(800); try { rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(0);
