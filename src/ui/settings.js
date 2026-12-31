// Graphics settings: presets, the player's own choices (kept in localStorage) and the settings panel.
// Resolution, auto resolution and the fps counter apply at once; the rest rebuild the scene, so they apply on reload.
import { $ } from './hud.js';

const DPR = devicePixelRatio || 1;
const KEY = 'wl-gfx';

export const PRESETS = {
  // Part B: below Low, for UHD 620-class and older laptops: no shadow map, the shortest view in denser haze, 60% of
  // the pixels sharpened back up (post.js CasEffect), small ground textures, no glow, mist or reflections
  lowest: { res: 0.6, autoRes: true, shadows: 0, ao: 0, god: false, aa: 1, grass: 0.25, plants3d: 0, refl: 0, ground: 0, trees: 0, bloom: false, rain: 0, view: 0, vol: 0, blur: false, up: 0.75 },
  // (Low and Medium: the whole screen's sharpness, put together from fewer pixels, taa.js. Measured on an Iris Xe in the town: Low 60 as before, but sharper; Medium 46 for 38)
  low: { res: 1, autoRes: true, shadows: 1, ao: 0, god: false, aa: 5, grass: 0.4, plants3d: 0, refl: 0, ground: 0, trees: 0, bloom: false, rain: 0, view: 0, vol: 0, blur: false, up: 0.75 },
  medium: { res: 1, autoRes: true, shadows: 2, ao: 0, god: false, aa: 5, grass: 0.65, plants3d: 8, refl: 0, ground: 1, trees: 1, bloom: true, rain: 1, view: 1, vol: 1, blur: true, up: 0.67 },
  high: { res: Math.min(DPR, 1.25), autoRes: true, shadows: 3, ao: 1, god: true, aa: 5, grass: 1, plants3d: 14, refl: 2, ground: 2, trees: 2, bloom: true, rain: 2, view: 2, vol: 1, blur: true, up: 0.75 },
  ultra: { res: Math.min(DPR, 2), autoRes: true, shadows: 4, ao: 2, god: true, aa: 5, grass: 1.3, plants3d: 20, refl: 3, ground: 3, trees: 3, bloom: true, rain: 3, view: 3, vol: 2, blur: true, up: 0.75 },
  // Part B: above Ultra, for strong graphics cards: shadows sharp to over a kilometre, the farthest view, the
  // screen's full resolution. Never picked by itself; the governor still guards it.
  cinematic: { res: Math.min(DPR, 2), autoRes: true, shadows: 5, ao: 2, god: true, aa: 5, grass: 1.5, plants3d: 20, refl: 3, ground: 3, trees: 3, bloom: true, rain: 3, view: 4, vol: 2, blur: true, up: 0.75 },
};
const PRESET_NAMES = { lowest: 'Lowest', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', cinematic: 'Cinematic' };
// without a graphics chip (the browser drawing in software): the least that still shows the valley
export const SOFTWARE_START = { ...PRESETS.lowest, res: 0.55, grass: 0.2 };
const SHADOWS = [
  { shadowsOn: false, shadow: 512, cascades: 1, shadowFar: 100, fade: false },
  { shadowsOn: true, shadow: 1024, cascades: 2, shadowFar: 220, fade: false },
  { shadowsOn: true, shadow: 2048, cascades: 3, shadowFar: 380, fade: false },
  { shadowsOn: true, shadow: 2048, cascades: 3, shadowFar: 520, fade: true },
  { shadowsOn: true, shadow: 4096, cascades: 4, shadowFar: 800, fade: true },
  { shadowsOn: true, shadow: 4096, cascades: 4, shadowFar: 1100, fade: true },   // (Cinematic)
];
const REFL = [0, 0.25, 0.4, 0.5];
const FIELDS = Object.keys(PRESETS.low);
export const PRESET_ORDER = ['lowest', 'low', 'medium', 'high', 'ultra', 'cinematic'];
// settings that only take effect when the scene is rebuilt
const RELOAD = ['shadows', 'ao', 'god', 'aa', 'grass', 'plants3d', 'refl', 'ground', 'trees', 'bloom', 'vol'];

// which preset the values match, or 'custom'
export const presetOf = s => Object.keys(PRESETS).find(p => FIELDS.every(f => PRESETS[p][f] === s[f])) || 'custom';
export const labelOf = s => PRESET_NAMES[presetOf(s)] || 'Custom';

export function loadSettings(params, fallbackPreset) {
  const urlQ = params.get('q');
  if (PRESETS[urlQ]) {
    // single fields can be overridden for testing, e.g. ?q=medium&ground=2
    const s = { ...PRESETS[urlQ] };
    for (const f of FIELDS) if (params.has(f)) { const v = params.get(f); s[f] = v === 'true' ? true : v === 'false' ? false : +v; }
    return s;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === 'object') return { ...PRESETS[fallbackPreset], ...pick(saved) };
    const old = localStorage.getItem('wl-preset');          // the earlier one-button quality switch
    if (PRESETS[old]) return { ...PRESETS[old] };
  } catch (e) { /* storage blocked: use the default */ }
  return { ...PRESETS[fallbackPreset] };
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(pick(s))); } catch (e) { /* ignore */ } }
const pick = s => Object.fromEntries(FIELDS.filter(f => f in s).map(f => [f, s[f]]));

// the settings as the renderer and world builders read them
export function toQuality(s) {
  return {
    label: labelOf(s), lowest: presetOf(s) === 'lowest', pr: s.res, minPr: s.autoRes ? Math.max(0.5, s.res * 0.6) : s.res, autoRes: s.autoRes, up: s.up ?? 0.75,
    msaa: s.aa === 4 ? 4 : 0, taa: s.aa === 5, ao: s.ao, view: s.view ?? 1, ground: s.ground, trees: s.trees, god: s.god, grass: s.grass, plants3d: s.plants3d, farGrassShadow: s.shadows >= 3,
    // the lake's mirror is a second render of the town and hills: refreshed every second frame on the highest
    // setting, else every third (the ripples hide it; T7 found the water costing up to 7 ms in Nainital)
    refl: REFL[s.refl], reflEvery: s.refl ? (s.refl >= 3 ? 2 : 3) : 0, fxaa: s.aa === 1, bloom: s.bloom, rain: s.rain, vol: s.vol ?? 1, blur: !!s.blur, ...SHADOWS[s.shadows],
  };
}

// the renderer string as the browser gives it (for the "Your computer" page and reports)
let rawName = null;
export function gpuRaw() {
  if (rawName != null) return rawName;
  try { const gl = document.createElement('canvas').getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info'); rawName = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) + '' : (gl ? gl.getParameter(gl.RENDERER) + '' : 'no WebGL 2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); }
  catch (e) { rawName = 'no WebGL 2'; }
  return rawName;
}
// the chip's own name: "ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3050 ..., OpenGL ES 3.2)" -> the card. The
// browser's software fallbacks get a plain name: shown raw ("Vulkan 1.3.0 (SwiftShader Device (Subzero) ...") a
// player on Windows could not tell that the game was being drawn by the processor, with no graphics chip at all.
export function gpuName() {
  const r = gpuRaw();
  if (/swiftshader|subzero/i.test(r)) return 'Software rendering (SwiftShader)';
  if (/basic render/i.test(r)) return 'Microsoft Basic Render Driver (software)';
  if (/llvmpipe|softpipe/i.test(r)) return 'Software rendering (llvmpipe)';
  const m = r.match(/ANGLE \([^,]*,\s*([^,]+?)(?:\/PCIe.*?)?(?:\s+\(0x[0-9a-f]+\))?(?:\s+Direct3D.*?)?,/i);
  return (m ? m[1] : r).replace(/\((R|TM)\)/gi, '').replace(/\s+/g, ' ').trim() || 'unknown';
}

/* the panel */
const ROWS = [
  { key: 'preset', label: 'Quality preset', type: 'seg', opts: [['lowest', 'Lowest'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra'], ['cinematic', 'Cinematic']], hint: 'Lowest is for old or slow laptops. Cinematic is for strong graphics cards: the farthest view and the sharpest shadows.' },
  { key: 'cap', label: 'Frame rate limit', type: 'seg', opts: [[-1, 'Auto'], [30, '30'], [45, '45'], [60, '60'], [90, '90'], [120, '120'], [0, 'No limit']], hint: 'Auto: 60 on the charger, going to 45 or 30 by itself in a place this computer cannot hold 60, and back when it can; 30 on battery. The most frames drawn each second. Every frame is work for the graphics chip, and on a laptop that is heat and fan noise: 60 is smooth, 30 or 45 runs much cooler. With no limit, a 120 or 144 Hz screen draws twice the frames for little visible gain.' },
  { key: 'res', label: 'Render resolution', type: 'range', min: 50, max: 200, step: 5, fmt: v => v + '%', hint: 'Sharpness. 100% is your screen\u2019s resolution. Above that the game draws more pixels than the screen can show: 150% is 2\u00bc times the work, 200% is 4 times. It looks only a little sharper and runs a laptop very hot; SMAA or MSAA anti-aliasing smooths edges for far less.', warn: v => v > 100 ? `${(v * v / 10000).toFixed(1)}\u00d7 the pixels of 100%: much more heat` : '' },
  { key: 'autoRes', label: 'Auto-adjust resolution', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Lowers resolution when frames get slow, to keep motion smooth. Turn off for the sharpest image.' },
  { key: 'up', label: 'Smart upscaling', type: 'seg', opts: [[1, 'Off'], [0.75, 'Quality'], [0.67, 'Balanced'], [0.58, 'Performance']], hint: 'Draws fewer pixels and puts the full sharp picture together from several frames, as FSR and DLSS do. Much faster, very nearly the same. Works with TAA anti-aliasing.' },
  { key: 'view', label: 'View distance', type: 'seg', opts: [[0, 'Near'], [1, 'Normal'], [2, 'Far'], [3, 'Very far'], [4, 'Maximum']], hint: 'How far trees, towns, people, shadows and ground detail stay fully drawn, and how clear the air is to the far hills. Far and Maximum cost more; for a strong graphics card.' },
  { key: 'ground', label: 'Ground detail', type: 'seg', opts: [[0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Ultra']], hint: 'Close-up texture of grass, earth and rock. The colour of the land is the same on every setting.' },
  { key: 'trees', label: 'Tree detail', type: 'seg', opts: [[0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Ultra']], hint: 'How far trees stay fully detailed. Further out they are drawn as pictures taken from every side.' },
  { key: 'shadows', label: 'Shadows', type: 'seg', opts: [[0, 'Off'], [1, 'Low'], [2, 'Medium'], [3, 'High'], [4, 'Ultra'], [5, 'Cinematic']], hint: 'The sun\u2019s shadows: how sharp, and how far. Among the dearest things the graphics chip draws.' },
  { key: 'ao', label: 'Ambient occlusion', type: 'seg', opts: [[0, 'Off'], [1, 'Half'], [2, 'Full']], hint: 'Soft contact shadows in creases, under trees and rocks.' },
  { key: 'blur', label: 'Motion blur', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'What goes by fast is drawn out, at the wheel, in the air and on the train.' },
  { key: 'bloom', label: 'Bloom', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Soft glow around the sun and bright highlights.' },
  { key: 'vol', label: 'Light in the air', type: 'seg', opts: [[0, 'Off'], [1, 'On'], [2, 'High']], hint: 'The glow of street lamps and headlights in the night air, and morning mist in the valleys. High also lights the mist with the headlight beams.' },
  { key: 'god', label: 'Sun rays', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Beams of light through trees and past the peaks, when the sun is low.' },
  { key: 'aa', label: 'Anti-aliasing', type: 'seg', opts: [[1, 'FXAA'], [0, 'SMAA'], [5, 'TAA'], [4, 'MSAA 4\u00d7']], hint: 'FXAA is the fastest; SMAA is sharper; TAA blends several frames, so grass, needles and wires stop shimmering (a little soft in fast motion); MSAA cleans hard edges only and costs the most.' },
  { key: 'grass', label: 'Grass and flowers', type: 'range', min: 20, max: 150, step: 5, fmt: v => v + '%', hint: 'How thickly grass and flowers grow around you.' },
  { key: 'plants3d', label: '3D plants around you', type: 'seg', opts: [[0, 'Off'], [8, '8 m'], [14, '14 m'], [20, '20 m']], hint: 'Real 3D grass and flowers up close; flat cards further away.' },
  { key: 'rain', label: 'Rain and snow', type: 'seg', opts: [[0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Ultra']], hint: 'How many drops or flakes fall around you.' },
  { key: 'refl', label: 'Lake reflections', type: 'seg', opts: [[0, 'Off'], [1, 'Low'], [2, 'Medium'], [3, 'High']], hint: 'The hills and the town in the lake: they are drawn a second time for it.' },
  { key: 'fps', label: 'Show fps', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Also with F3.' },
];

/**
 * current: the settings the scene was built with.
 * onLive(key, value): apply a setting that needs no reload. onReload(settings): save and reload.
 * getFps(): whether the fps counter shows.
 */
export function buildSettingsPanel({ current, onLive, onReload, getFps, getCap }) {
  const el = $('gfx');
  let draft = { ...current };
  const val = k => k === 'preset' ? presetOf(draft) : k === 'fps' ? getFps() : k === 'cap' ? getCap() : (k === 'res' || k === 'grass') ? Math.round(draft[k] * 100) : draft[k];

  el.innerHTML = `<div class="gpu">Rendering on <b></b></div><div class="rows"></div>
    <div class="gf"><span class="pending"></span><button class="reset">Recommended</button><button class="apply">Apply</button></div>`;
  const gpu = gpuName();
  el.querySelector('.gpu b').textContent = gpu;
  if (/intel|uhd|iris|vega \d|radeon graphics|swiftshader|llvmpipe/i.test(gpu)) {
    const h = document.createElement('small');
    h.textContent = 'This is integrated or software graphics, so higher settings may run slowly. If this computer also has a dedicated graphics card, open the browser on that card for much better quality.';
    el.querySelector('.gpu').append(h);
  }
  if (current.recommended) {
    const t = document.createElement('small'); t.className = 'tier';
    t.textContent = `Recommended for this graphics: ${PRESET_NAMES[current.recommended]}` + (current.tierMs ? ` (speed test ${current.tierMs.toFixed(2)} ms)` : '');
    el.querySelector('.gpu').append(t);
  }
  const rows = el.querySelector('.rows');
  for (const r of ROWS) {
    const row = document.createElement('div'); row.className = 'row';
    const id = 'g-' + r.key;
    row.innerHTML = `<label for="${id}">${r.label}${RELOAD.includes(r.key) ? '<i title="Applies after reload">\u21bb</i>' : ''}</label>`;
    if (r.type === 'seg') {
      const seg = document.createElement('div'); seg.className = 'seg'; seg.id = id; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', r.label);
      for (const [v, t] of r.opts) {
        const b = document.createElement('button'); b.textContent = t; b.dataset.v = JSON.stringify(v);
        b.onclick = () => set(r.key, v); seg.append(b);
      }
      row.append(seg);
    } else {
      const w = document.createElement('div'); w.className = 'rng';
      w.innerHTML = `<input id="${id}" type="range" min="${r.min}" max="${r.max}" step="${r.step}"><output></output>`;
      w.querySelector('input').addEventListener('input', e => set(r.key, +e.target.value / 100));
      row.append(w);
    }
    if (r.hint) { const h = document.createElement('small'); h.textContent = r.hint; row.append(h); }
    if (r.warn) { const w = document.createElement('small'); w.className = 'warn'; w.id = id + '-warn'; row.append(w); }
    rows.append(row);
  }

  function set(key, v) {
    if (key === 'preset') draft = { ...PRESETS[v] };
    else if (key === 'fps' || key === 'cap') onLive(key, v);
    else draft[key] = v;
    // live settings take effect at once, and the scene adapts to them
    for (const k of ['res', 'up', 'autoRes', 'rain', 'blur']) if (draft[k] !== current[k]) { current[k] = draft[k]; onLive(k, draft[k]); }
    // keep live changes even if the other, pending ones are never applied
    if (key !== 'fps' && key !== 'cap') saveSettings(current);
    render();
  }
  const pendingReload = () => RELOAD.some(k => draft[k] !== current[k]);
  function render() {
    for (const r of ROWS) {
      const v = val(r.key);
      if (r.type === 'seg') for (const b of el.querySelectorAll(`#g-${r.key} button`)) b.setAttribute('aria-pressed', b.dataset.v === JSON.stringify(v));
      else { el.querySelector(`#g-${r.key}`).value = v; el.querySelector(`#g-${r.key} + output`).textContent = r.fmt(v); }
      if (r.warn) el.querySelector(`#g-${r.key}-warn`).textContent = r.warn(v);
    }
    if (presetOf(draft) === 'custom') for (const b of el.querySelectorAll('#g-preset button')) b.setAttribute('aria-pressed', 'false');
    const p = pendingReload();
    el.querySelector('.pending').textContent = p ? 'Reloads the scene. You stay where you are.' : '';
    el.querySelector('.apply').disabled = !p;
  }
  el.querySelector('.apply').onclick = () => { saveSettings(draft); onReload(draft); };
  el.querySelector('.reset').onclick = () => set('preset', current.recommended || 'high');
  render();
  return { refresh: render };
}
