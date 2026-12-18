// Graphics settings: presets, the player's own choices (kept in localStorage) and the settings panel.
// Resolution, auto resolution and the fps counter apply at once; the rest rebuild the scene, so they apply on reload.
import { $ } from './hud.js';

const DPR = devicePixelRatio || 1;
const KEY = 'wl-gfx';

export const PRESETS = {
  low: { res: 0.85, autoRes: true, shadows: 1, ao: 0, god: false, aa: 1, grass: 0.4, plants3d: 0, refl: 0, ground: 0, trees: 0, bloom: false, rain: 0 },
  medium: { res: 1, autoRes: true, shadows: 2, ao: 0, god: false, aa: 1, grass: 0.65, plants3d: 8, refl: 0, ground: 1, trees: 1, bloom: true, rain: 1 },
  high: { res: Math.min(DPR, 1.25), autoRes: true, shadows: 3, ao: 1, god: true, aa: 0, grass: 1, plants3d: 14, refl: 2, ground: 2, trees: 2, bloom: true, rain: 2 },
  ultra: { res: Math.min(DPR, 2), autoRes: true, shadows: 4, ao: 2, god: true, aa: 4, grass: 1.3, plants3d: 20, refl: 3, ground: 3, trees: 3, bloom: true, rain: 3 },
};
const PRESET_NAMES = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' };
const SHADOWS = [
  { shadowsOn: false, shadow: 512, cascades: 1, shadowFar: 100, fade: false },
  { shadowsOn: true, shadow: 1024, cascades: 2, shadowFar: 220, fade: false },
  { shadowsOn: true, shadow: 2048, cascades: 3, shadowFar: 380, fade: false },
  { shadowsOn: true, shadow: 2048, cascades: 3, shadowFar: 520, fade: true },
  { shadowsOn: true, shadow: 4096, cascades: 4, shadowFar: 800, fade: true },
];
const REFL = [0, 0.25, 0.4, 0.5];
const FIELDS = Object.keys(PRESETS.low);
// settings that only take effect when the scene is rebuilt
const RELOAD = ['shadows', 'ao', 'god', 'aa', 'grass', 'plants3d', 'refl', 'ground', 'trees', 'bloom'];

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
    label: labelOf(s), pr: s.res, minPr: s.autoRes ? Math.max(0.5, s.res * 0.6) : s.res, autoRes: s.autoRes,
    msaa: s.aa, ao: s.ao, ground: s.ground, trees: s.trees, god: s.god, grass: s.grass, plants3d: s.plants3d, farGrassShadow: s.shadows >= 3,
    // mirror refreshed every frame only on the highest setting, else every second frame
    refl: REFL[s.refl], reflEvery: s.refl ? (s.refl >= 3 ? 1 : 2) : 0, fxaa: s.aa === 1, bloom: s.bloom, rain: s.rain, ...SHADOWS[s.shadows],
  };
}

export function gpuName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) + '' : '';
    // "ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3050 ..., OpenGL ES 3.2)" -> the card's own name
    const m = r.match(/ANGLE \([^,]*,\s*([^,]+?)(?:\/PCIe.*?)?(?:\s+\(0x[0-9a-f]+\))?(?:\s+Direct3D.*?)?,/i);
    return (m ? m[1] : r).trim() || 'unknown';
  } catch (e) { return 'unknown'; }
}

/* the panel */
const ROWS = [
  { key: 'preset', label: 'Quality preset', type: 'seg', opts: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']] },
  { key: 'res', label: 'Render resolution', type: 'range', min: 50, max: 200, step: 5, fmt: v => v + '%', hint: 'Sharpness. 100% is your screen\u2019s resolution; above that is supersampling.' },
  { key: 'autoRes', label: 'Auto-adjust resolution', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Lowers resolution when frames get slow, to keep motion smooth. Turn off for the sharpest image.' },
  { key: 'ground', label: 'Ground detail', type: 'seg', opts: [[0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Ultra']], hint: 'Close-up texture of grass, earth and rock. The colour of the land is the same on every setting.' },
  { key: 'trees', label: 'Tree detail', type: 'seg', opts: [[0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Ultra']], hint: 'How far trees stay fully detailed. Further out they are drawn as pictures taken from every side.' },
  { key: 'shadows', label: 'Shadows', type: 'seg', opts: [[0, 'Off'], [1, 'Low'], [2, 'Medium'], [3, 'High'], [4, 'Ultra']] },
  { key: 'ao', label: 'Ambient occlusion', type: 'seg', opts: [[0, 'Off'], [1, 'Half'], [2, 'Full']], hint: 'Soft contact shadows in creases, under trees and rocks.' },
  { key: 'bloom', label: 'Bloom', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Soft glow around the sun and bright highlights.' },
  { key: 'god', label: 'Sun rays', type: 'seg', opts: [[false, 'Off'], [true, 'On']] },
  { key: 'aa', label: 'Anti-aliasing', type: 'seg', opts: [[1, 'FXAA'], [0, 'SMAA'], [4, 'MSAA 4\u00d7']], hint: 'FXAA is the fastest; SMAA is sharper; MSAA is the cleanest and the most costly.' },
  { key: 'grass', label: 'Grass and flowers', type: 'range', min: 20, max: 150, step: 5, fmt: v => v + '%' },
  { key: 'plants3d', label: '3D plants around you', type: 'seg', opts: [[0, 'Off'], [8, '8 m'], [14, '14 m'], [20, '20 m']], hint: 'Real 3D grass and flowers up close; flat cards further away.' },
  { key: 'rain', label: 'Rain and snow', type: 'seg', opts: [[0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Ultra']], hint: 'How many drops or flakes fall around you.' },
  { key: 'refl', label: 'Lake reflections', type: 'seg', opts: [[0, 'Off'], [1, 'Low'], [2, 'Medium'], [3, 'High']] },
  { key: 'fps', label: 'Show fps', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Also with the P key.' },
];

/**
 * current: the settings the scene was built with.
 * onLive(key, value): apply a setting that needs no reload. onReload(settings): save and reload.
 * getFps(): whether the fps counter shows.
 */
export function buildSettingsPanel({ current, onLive, onReload, getFps }) {
  const el = $('gfx');
  let draft = { ...current };
  const val = k => k === 'preset' ? presetOf(draft) : k === 'fps' ? getFps() : (k === 'res' || k === 'grass') ? Math.round(draft[k] * 100) : draft[k];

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
    rows.append(row);
  }

  function set(key, v) {
    if (key === 'preset') draft = { ...PRESETS[v] };
    else if (key === 'fps') onLive('fps', v);
    else draft[key] = v;
    // live settings take effect at once, and the scene adapts to them
    for (const k of ['res', 'autoRes', 'rain']) if (draft[k] !== current[k]) { current[k] = draft[k]; onLive(k, draft[k]); }
    // keep live changes even if the other, pending ones are never applied
    if (key !== 'fps') saveSettings(current);
    render();
  }
  const pendingReload = () => RELOAD.some(k => draft[k] !== current[k]);
  function render() {
    for (const r of ROWS) {
      const v = val(r.key);
      if (r.type === 'seg') for (const b of el.querySelectorAll(`#g-${r.key} button`)) b.setAttribute('aria-pressed', b.dataset.v === JSON.stringify(v));
      else { el.querySelector(`#g-${r.key}`).value = v; el.querySelector(`#g-${r.key} + output`).textContent = r.fmt(v); }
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
