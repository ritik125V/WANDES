// "Your computer": what the game is drawn on, whether a faster graphics card is sitting idle, how to put the
// browser on it, and three ready-made settings (coolest, balanced, best looks) chosen from the speed test.
//
// The browser shows a page only the graphics chip it was started on. On laptops with two (an Intel or AMD chip
// built into the processor, plus an NVIDIA or AMD card), browsers usually start on the built-in one to save
// battery. That chip shares the processor's cooling, so a demanding game on it heats the processor itself.
import { PRESETS } from './settings.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const INTEGRATED = /intel|uhd|iris|vega \d|radeon\(tm\) graphics|radeon graphics|apple m\d|mali|adreno|powervr/i;
const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i;
const ORDER = ['lowest', 'low', 'medium', 'high', 'ultra', 'cinematic'], NAMES = { lowest: 'Lowest', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', cinematic: 'Cinematic' };

export function osName() {
  const p = (navigator.userAgentData?.platform || navigator.platform || '') + ' ' + navigator.userAgent;
  return /android/i.test(p) ? 'android' : /iphone|ipad/i.test(p) ? 'ios' : /win/i.test(p) ? 'windows' : /mac/i.test(p) ? 'mac' : /cros/i.test(p) ? 'chromeos' : /linux/i.test(p) ? 'linux' : 'other';
}
export const kindOf = gpu => SOFTWARE.test(gpu) ? 'software' : INTEGRATED.test(gpu) && !/apple m\d (pro|max|ultra)/i.test(gpu) ? 'integrated' : 'dedicated';

// another graphics chip the browser can see but is not drawing on (WebGPU lists the high-performance one
// separately; not every browser and system offers it, so "not found" means "unknown", not "none")
export async function otherGpu(gpu) {
  try {
    if (!navigator.gpu) return null;
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); if (!a) return null;
    const info = a.info || (a.requestAdapterInfo ? await a.requestAdapterInfo() : null); if (!info) return null;
    const v = (info.vendor || '') + ' ' + (info.description || '') + ' ' + (info.architecture || '');
    const card = /nvidia/i.test(v) ? 'NVIDIA' : /amd|ati/i.test(v) && !INTEGRATED.test(info.description || '') ? 'AMD' : null;
    if (!card || new RegExp(card, 'i').test(gpu)) return null;
    return (info.description && !/^\s*$/.test(info.description) ? info.description : card + ' graphics card').trim();
  } catch (e) { return null; }
}

// how fast the screen refreshes, from a few frames' timing
export function measureHz() {
  return new Promise(res => { const ts = []; const f = t => { ts.push(t); if (ts.length < 40) requestAnimationFrame(f); else { const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b); res(Math.round(1000 / d[d.length >> 1])); } }; requestAnimationFrame(f); });
}

/* ---------- putting the browser on the graphics card, per system ---------- */
// Pages cannot choose the graphics chip: the system gives the browser one when it starts. So the fix is outside the
// game, and this makes it as short as each system allows: on Windows a button straight to the setting, on Linux one
// line to paste that installs a launcher.
const copyBtn = (text, label = 'Copy') => `<button class="adv-copy" data-copy="${esc(text)}">${label}</button>`;
const code = t => `<code>${esc(t)}</code>`;
const link = (href, t) => `<a class="adv-link" href="${esc(href)}" target="_blank" rel="noopener">${t}</a>`;
// which browser this is: its program name and its own settings pages
function browser() {
  const b = (navigator.userAgentData?.brands || []).map(x => x.brand).join(' ') + ' ' + navigator.userAgent;
  if (/edg/i.test(b)) return { name: 'Microsoft Edge', bin: 'microsoft-edge', exe: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', pages: 'edge' };
  if (/brave/i.test(b)) return { name: 'Brave', bin: 'brave-browser', exe: 'brave.exe', pages: 'brave' };
  if (/firefox/i.test(b)) return { name: 'Firefox', bin: 'firefox', exe: 'firefox.exe', pages: null };
  if (/chromium/i.test(b)) return { name: 'Chromium', bin: 'chromium', exe: 'chrome.exe', pages: 'chrome' };
  return { name: 'Google Chrome', bin: 'google-chrome', exe: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', pages: 'chrome' };
}
const page = (B, path) => B.pages ? `${B.pages}://${path}` : null;
// (tested in real windows on Ubuntu, Wayland, PRIME on-demand, RTX 3050: GNOME's "Launch using Discrete Graphics
// Card" left the browser on Intel; naming the NVIDIA EGL vendor reached the card, but in a native Wayland window the
// GPU process crashed three times and the window went black. Through XWayland it draws on the card with no crash.)
const NV_ENV = '__NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia __EGL_VENDOR_LIBRARY_FILENAMES=/usr/share/glvnd/egl_vendor.d/10_nvidia.json';
function linuxInstall(B, card) {
  const env = card === 'AMD' ? 'DRI_PRIME=1' : NV_ENV, x11 = B.bin === 'firefox' ? '' : ' --ozone-platform=x11';
  const run = `env ${env} ${B.bin}${x11}`;
  const install = `mkdir -p ~/.local/share/applications && printf '%s\\n' '[Desktop Entry]' 'Type=Application' 'Name=${B.name} (graphics card)' 'Icon=${B.bin}' 'Categories=Network;WebBrowser;' 'Exec=${run} %U' > ~/.local/share/applications/browser-gpu.desktop`;
  return { run, install };
}
function windowsSteps(B, soft) {
  const settings = page(B, 'settings/system'), restart = page(B, 'restart');
  if (soft) return [
    settings ? `Turn graphics acceleration on: paste ${code(settings)} ${copyBtn(settings)} into the address bar, turn on <b>Use graphics acceleration when available</b>, and press <b>Relaunch</b>.` : 'In the browser\u2019s settings, turn on hardware (graphics) acceleration and restart it.',
    `Still slow? Update the graphics driver: ${link('https://www.nvidia.com/en-us/software/nvidia-app/', 'NVIDIA')}, ${link('https://www.intel.com/content/www/us/en/support/detect.html', 'Intel')} or ${link('https://www.amd.com/en/support/download/drivers.html', 'AMD')}, then restart the computer.`,
  ];
  return [
    `<a class="adv-btn" href="ms-settings:display-advancedgraphics">Open Windows graphics settings</a> (Windows asks whether to open Settings: allow it).`,
    `Find <b>${B.name}</b> in the list. Not there? <b>Add desktop app</b> (or <b>Browse</b>) and pick ${code(B.exe)} ${copyBtn(B.exe)}.`,
    'Click it, choose <b>Options</b>, select <b>High performance</b> (it names your graphics card) and <b>Save</b>.',
    restart ? `Restart the browser: paste ${code(restart)} ${copyBtn(restart)} into the address bar (your tabs come back).` : 'Close the browser completely and open it again.',
  ];
}
function linuxSteps(B, soft, card) {
  const L = linuxInstall(B, card), quit = 'pkill ' + (B.bin === 'google-chrome' ? 'chrome' : B.bin.split('-')[0]);
  if (soft) return [
    `The browser is not using any graphics chip. Often its graphics process crashed and it switched graphics off for this run: quit it <b>completely</b> (${code(quit)} ${copyBtn(quit)}) and start it again.`,
    page(B, 'settings/system') ? `Check ${code(page(B, 'settings/system'))} ${copyBtn(page(B, 'settings/system'))}: <b>Use graphics acceleration when available</b> must be on.` : 'Check that hardware acceleration is on in the browser\u2019s settings.',
    'Check the graphics driver is installed (Ubuntu: <b>Software &amp; Updates</b>, <b>Additional Drivers</b>).',
  ];
  return [
    `Paste this into a terminal once. It adds <b>${B.name} (graphics card)</b> to your apps: ${copyBtn(L.install, 'Copy the install line')}`,
    `Quit the browser <b>completely</b> (${code(quit)} ${copyBtn(quit)}: a browser still running keeps the chip it started on), then open <b>${B.name} (graphics card)</b> from your apps and pin it to the dock.`,
    card ? '' : `That line is for an NVIDIA card. For an AMD card: ${copyBtn(linuxInstall(B, 'AMD').install, 'Copy the AMD line')}`,
    `<details><summary>Why not GNOME\u2019s \u201cLaunch using Discrete Graphics Card\u201d?</summary>It leaves out a setting the browser needs, and the browser stays on the built-in chip. And without <code>--ozone-platform=x11</code> the window can stay black on Wayland. To try by hand: ${code(L.run)} ${copyBtn(L.run)}</details>`,
  ].filter(Boolean);
}
const GUIDE = {
  windows: windowsSteps, linux: linuxSteps,
  mac: () => ['Apple silicon Macs (M1 and later) have one graphics chip: nothing to switch.', 'An Intel MacBook Pro with two: <b>System Settings</b>, <b>Battery</b>, <b>Options</b>, turn off <b>Automatic graphics switching</b>.'],
  chromeos: () => ['Chromebooks have a single graphics chip: nothing to switch. Plug in the charger for full speed.'],
};
const NAMES_OS = { windows: 'Windows', linux: 'Linux', mac: 'macOS', chromeos: 'ChromeOS' };
const CHECKS = B => `<ul class="adv-list">
  ${page(B, 'gpu') ? `<li>Which chip the browser uses: ${code(page(B, 'gpu'))} ${copyBtn(page(B, 'gpu'))}, the <b>GL_RENDERER</b> line. (Pages cannot open these addresses themselves: paste them into the address bar.)</li>` : ''}
  <li>Plug in the charger: on battery, laptops slow their graphics right down.</li>
  <li>A graphics driver from the last year or two: browsers block many old ones, and then draw in software.</li>
</ul>`;

/* ---------- three ready-made settings ---------- */
function choices(rec) {
  const i = Math.max(0, ORDER.indexOf(rec));
  return [
    { id: 'cool', name: 'Coolest', preset: ORDER[Math.max(0, i - 1)], cap: 30, res: null, what: 'Least heat and fan noise, longest battery. Still smooth for walking.' },
    { id: 'balanced', name: 'Balanced', preset: ORDER[i], cap: 60, res: null, what: 'Smooth 60 frames a second with the detail this graphics chip handles well. Recommended.' },
    { id: 'looks', name: 'Best looks', preset: ORDER[Math.min(ORDER.length - 1, i + 1)], cap: 45, res: 1, what: 'More detail, held to 45 frames a second at your screen\u2019s own resolution so it does not overheat.' },
  ];
}

/**
 * el: the pane. info: { gpu, tierMs, recommended, current (settings), cap }.
 * apply({ preset, cap, res }): save these settings and rebuild the scene.
 */
export function buildAdvisor(el, info, apply) {
  const os = osName(), kind = kindOf(info.gpu);
  const state = { other: null, card: null, hz: 0, ready: null };
  const render = () => {
    const cores = navigator.hardwareConcurrency || 0, mem = navigator.deviceMemory;
    const scr = `${screen.width}\u00d7${screen.height}` + (devicePixelRatio !== 1 ? ` at ${Math.round(devicePixelRatio * 100)}% scaling` : '') + (state.hz ? `, ${state.hz} Hz` : '');
    const kindTxt = kind === 'integrated' ? 'built into the processor: it shares the processor\u2019s chip and cooling' : kind === 'software' ? 'software drawing, without a graphics chip: very slow' : 'a dedicated graphics card';
    let warn = '';
    if (kind !== 'dedicated') {
      const B = browser(), soft = kind === 'software';
      const lead = soft
        ? `The game is being drawn by the processor, without any graphics chip, so it runs very slowly and hot.${state.other ? ` This computer has <b>${esc(state.other)}</b>, idle.` : ''} Usually two minutes fix it:`
        : state.other
          ? `This computer has <b>${esc(state.other)}</b>, but the browser was given the built-in chip. Put it on the card: several times the speed, and the heat moves off the processor to the card, which has its own cooling.`
          : 'If this laptop also has an NVIDIA or AMD graphics card (a sticker such as <b>GeForce RTX</b> or <b>Radeon</b>), the browser was given the built-in chip instead. Put it on the card for several times the speed and much less heat on the processor:';
      const steps = (GUIDE[os] || GUIDE.windows)(B, soft, state.card);
      const others = Object.keys(GUIDE).filter(k => k !== os);
      warn = `<div class="adv-warn"><h4>${soft ? 'Turn on graphics acceleration' : state.other ? 'Use your graphics card' : 'Have a graphics card? Use it'}</h4><p>${lead}</p>
        <h5>${NAMES_OS[os] || 'Your system'}</h5><ol class="adv-list">${steps.map(t => `<li>${t}</li>`).join('')}</ol>
        <p class="adv-after">Then come back: this page should name the card next to <b>Drawing on</b>, and the game picks better settings by itself.</p>
        ${others.map(k => `<details><summary>${NAMES_OS[k]}</summary><ol class="adv-list">${GUIDE[k](B, soft, state.card).map(t => `<li>${t}</li>`).join('')}</ol></details>`).join('')}
        <details><summary>More checks</summary>${CHECKS(B)}</details></div>`;
    }
    const ch = choices(info.recommended || 'medium');
    el.innerHTML = `
      <div class="adv-card">
        <div class="adv-gpu"><small>Drawing on</small><b>${esc(info.gpu)}</b><span class="adv-kind ${kind}">${kind}</span></div>
        <small class="adv-raw" title="What the browser reports">${esc(info.raw || '')}</small>
        <p class="sub">${kindTxt}.</p>
        <dl class="adv-dl">
          <dt>Speed test</dt><dd>${info.tierMs ? info.tierMs.toFixed(2) + ' ms' : 'not run'}: suited to <b>${NAMES[info.recommended] || 'Medium'}</b></dd>
          <dt>Screen</dt><dd>${scr}</dd>
          ${cores ? `<dt>Processor</dt><dd>${cores} threads</dd>` : ''}${mem ? `<dt>Memory</dt><dd>${mem >= 8 ? 'at least 8' : mem} GB</dd>` : ''}
          <dt>Now</dt><dd>${esc(info.label())}, ${info.cap() < 0 ? 'frame limit Auto (' + info.capNow() + ' now)' : info.cap() ? 'at most ' + info.cap() + ' frames a second' : 'no frame limit'}${info.current.res > 1 ? `, <span class="adv-hot">${Math.round(info.current.res * 100)}% resolution (${(info.current.res ** 2).toFixed(1)}\u00d7 the pixels)</span>` : ''}</dd>
        </dl>
      </div>
      ${warn}
      <h4 class="adv-h">Ready-made settings</h4>
      <p class="sub">Picked from this computer\u2019s speed test. Each one rebuilds the scene; you can still change anything under Graphics.</p>
      <div class="adv-choices">${ch.map(c => `<div class="adv-choice${c.id === 'balanced' ? ' rec' : ''}"><h5>${c.name}</h5><p><b>${NAMES[c.preset]}</b> \u00b7 ${c.cap} fps limit${c.res ? ' \u00b7 100% resolution' : ''}</p><p class="sub">${c.what}</p><button data-choice="${c.id}">Use ${c.name.toLowerCase()}</button></div>`).join('')}</div>
      <h4 class="adv-h">Keeping it cool</h4>
      <ul class="adv-list">
        <li><b>Frame rate limit</b> (Graphics) at 60 or lower: frames nobody can see are pure heat.</li>
        <li><b>Render resolution</b> at 100%: above it the game draws more pixels than the screen shows (200% is four times the work). Use SMAA or MSAA anti-aliasing for smoother edges instead.</li>
        <li>Keep the laptop on a hard surface with its vents clear, and close other heavy tabs.</li>
      </ul>`;
    el.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => navigator.clipboard?.writeText(b.dataset.copy).then(() => { const t = b.textContent; b.textContent = 'Copied'; setTimeout(() => b.textContent = t, 1500); }, () => { }));
    el.querySelectorAll('[data-choice]').forEach(b => b.onclick = () => { const c = ch.find(x => x.id === b.dataset.choice); apply({ preset: c.preset, cap: c.cap, res: c.res }); });
  };
  render();
  state.ready = otherGpu(info.gpu).then(o => { if (o) { state.other = o; state.card = /nvidia|geforce|rtx|gtx/i.test(o) ? 'NVIDIA' : /amd|radeon/i.test(o) ? 'AMD' : null; render(); } return o; });
  measureHz().then(hz => { state.hz = hz; render(); });
  return { render, kind, get other() { return state.other; }, get ready() { return state.ready; } };
}
export { PRESETS };
