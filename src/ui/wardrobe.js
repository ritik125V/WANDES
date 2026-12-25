// The Character tab: your own wanderer, put together here (face and hair, outfit, colours, a hat, the gear),
// turning on a stand beside the choices. Every change is worn at once and remembered.
import * as THREE from 'three';
import { $ } from './hud.js';
import { LEADS } from '../player/leadData.js';
import { OUTFITS, FACES, HATS, PALETTE, PRESETS, SHAPE_KEYS, cleanLook, buildLook, disposeLook } from '../player/look.js';
import { loadClips, clipsFor, portraitUrl } from '../world/folk.js';

const outfitUrl = id => import.meta.env.BASE_URL + 'assets/people/portraits/' + id + '_outfit.jpg';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const COLOUR_NAMES = { '#1f2a36': 'Midnight', '#2e4a6b': 'Navy', '#3f6fa0': 'Sky blue', '#2f5d4a': 'Forest green', '#56703a': 'Moss', '#7a6a3a': 'Olive', '#b58a4c': 'Tan',
  '#8c3b2e': 'Rust', '#b8452f': 'Brick red', '#d98a2b': 'Saffron', '#6b3f63': 'Plum', '#3a3a3c': 'Charcoal', '#8e9196': 'Stone grey', '#e8e4da': 'Cream',
  '#151110': 'Black', '#2b1d14': 'Dark brown', '#4a2f1d': 'Brown', '#6e4628': 'Chestnut', '#8a5a2b': 'Light brown', '#b07a3e': 'Caramel', '#d8b26a': 'Blonde',
  '#7a2e1e': 'Auburn', '#a33a22': 'Henna', '#9a9a98': 'Grey', '#e4e0d8': 'White', '#5d6b56': 'Sage wool', '#c7b48c': 'Straw' };

/* ---------- the stand: a small view of its own, the wanderer turning slowly; drag to turn ---------- */
function makeStand(canvas) {
  let renderer = null, scene, cam, fig = null, mixer = null, raf = 0, on = false, yaw = 0.5, spin = true, last = 0, token = 0, built = null;
  const clock = new THREE.Clock();
  function init() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.AgXToneMapping;
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3a4a40, 2.3));
    const key = new THREE.DirectionalLight(0xfff1dc, 3.2); key.position.set(1.5, 3, 3); scene.add(key);
    const rim = new THREE.DirectionalLight(0xbcd4ff, 1.6); rim.position.set(-2, 2, -3); scene.add(rim);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08 }));
    disc.rotation.x = -Math.PI / 2; scene.add(disc);
    cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = e.clientX; spin = false; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (drag == null) return; yaw += (e.clientX - drag) * 0.012; drag = e.clientX; });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); spin = false; yaw += e.key === 'ArrowLeft' ? -0.3 : 0.3; } });
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const close = w / h > 0.9;   // (wide and short: the upper body)
    cam.position.set(0, close ? 1.35 : 1.05, close ? 2.6 : 5.1); cam.lookAt(0, close ? 1.3 : 0.93, 0);
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    if (spin) yaw += dt * 0.35;
    if (fig) fig.rotation.y = yaw;
    mixer?.update(dt); built?.update?.(dt); size(); renderer.render(scene, cam);
  }
  return {
    show(v) {
      if (v === on) return; on = v;
      if (v) { if (!renderer) init(); clock.getDelta(); frame(); } else cancelAnimationFrame(raf);
    },
    async wear(look) {
      if (!renderer) init();
      // colours only: change them on the body already there
      if (built && SHAPE_KEYS.every(k => built.look[k] === look[k])) { built.apply(look); built.look = look; return; }
      const my = ++token;
      const [b, clips] = await Promise.all([buildLook(look), loadClips()]);
      if (my !== token) { disposeLook(b.root); return; }
      if (fig) { scene.remove(fig); disposeLook(fig); }
      fig = b.root; built = b; scene.add(fig);
      mixer = new THREE.AnimationMixer(fig); const c = clipsFor(clips, b.body); mixer.clipAction(c.idle).play();
      if (!on) renderer.render(scene, cam);
    },
    turn() { spin = true; },
  };
}

/* ---------- the choices ---------- */
const swatches = (key, cols, cur, { none, custom = true } = {}) => `<div class="sw" role="radiogroup" aria-label="${key}">
  ${none ? `<button role="radio" class="nil" data-k="${key}" data-v="" aria-checked="${!cur}" title="${none}"><span>${none}</span></button>` : ''}
  ${cols.map(c => `<button role="radio" data-k="${key}" data-v="${c}" aria-checked="${cur === c}" title="${COLOUR_NAMES[c] || c}" aria-label="${COLOUR_NAMES[c] || c}" style="--c:${c}"></button>`).join('')}
  ${custom ? `<label class="pick" title="Any colour"><input type="color" data-k="${key}" value="${cur || '#888888'}" aria-label="Any colour"><span aria-hidden="true">+</span></label>` : ''}</div>`;

export function bindWardrobe({ character, setCharacter, setLook }) {
  const el = $('who');
  el.innerHTML = `<div class="wgrid"><div class="wstand"><canvas tabindex="0" aria-label="Your wanderer, turning. Drag or use the arrow keys to turn them."></canvas>
      <div class="wbtns"><button class="wbtn" data-act="random">Surprise me</button><button class="wbtn" data-act="turn">Turn</button></div></div>
      <div class="wopts"></div></div>`;
  const opts = el.querySelector('.wopts'), stand = makeStand(el.querySelector('canvas'));
  let look = cleanLook(character.look), shown = false;

  const section = (title, body, open = false) => `<details class="wsec"${open ? ' open' : ''}><summary>${title}</summary><div class="wbody">${body}</div></details>`;
  function draw() {
    const g = look.g, openNow = [...opts.querySelectorAll('details')].map(d => d.open);
    opts.innerHTML =
      section('Prototypes', `<div class="seg wwrap" role="group" aria-label="Prototype characters">${Object.entries(LEADS).map(([id, l]) => `<button data-lead="${id}" aria-pressed="${look.lead === id}">${l.name}</button>`).join('')}</div>`, !!look.lead) +
      section('Start from', `<div class="wpre">${PRESETS.map((p, i) => `<button data-pre="${i}"><img src="${portraitUrl(p.face)}" alt="" loading="lazy"><b>${p.name}</b></button>`).join('')}</div>`) +
      section('Face &amp; hair', `<div class="seg wsex" role="group" aria-label="Body"><button data-sex="m" aria-pressed="${g === 'm'}">Man</button><button data-sex="f" aria-pressed="${g === 'f'}">Woman</button></div>
        <div class="wfaces" role="radiogroup" aria-label="Face and hair">${FACES[g].map((id, i) => `<button role="radio" data-k="face" data-v="${id}" aria-checked="${look.face === id}" aria-label="Face ${i + 1}"><img src="${portraitUrl(id)}" alt="" loading="lazy"></button>`).join('')}</div>
        <h4>Hair colour</h4>${swatches('hair', PALETTE.hair, look.hair, { none: 'Natural' })}`, true) +
      section('Outfit', `<div class="woutfits" role="radiogroup" aria-label="Outfit">${OUTFITS[g].map(([id, name]) => `<button role="radio" data-k="outfit" data-v="${id}" aria-checked="${look.outfit === id}"><img src="${outfitUrl(id)}" alt="" loading="lazy"><small>${esc(name)}</small></button>`).join('')}</div>
        <h4>Top</h4>${swatches('top', PALETTE.cloth, look.top, { none: 'As made' })}
        <h4>Trousers</h4>${swatches('legs', PALETTE.cloth, look.legs, { none: 'As made' })}
        <h4>Shoes</h4>${swatches('shoes', PALETTE.cloth, look.shoes, { none: 'As made' })}`) +
      section('Hat', `<div class="seg wwrap" role="group" aria-label="Hat">${HATS.map(([id, name]) => `<button data-k="hat" data-v="${id}" aria-pressed="${look.hat === id}">${name}</button>`).join('')}</div>
        ${look.hat !== 'none' ? `<h4>Hat colour</h4>${swatches('hatCol', PALETTE.hat, look.hatCol)}` : ''}`) +
      section('Gear', `<h4>Backpack</h4>${swatches('pack', PALETTE.cloth, look.pack, { none: 'None' })}
        <h4>Scarf</h4>${swatches('scarf', PALETTE.cloth, look.scarf, { none: 'None' })}
        <div class="seg wglass" role="group" aria-label="Sunglasses"><button data-k="glasses" data-v="0" aria-pressed="${!look.glasses}">No sunglasses</button><button data-k="glasses" data-v="1" aria-pressed="${look.glasses}">Sunglasses</button></div>`);
    opts.querySelectorAll('details').forEach((d, i) => { if (openNow.length) d.open = openNow[i]; });
    const custom = character.id === 'custom';
    el.querySelectorAll('.wkind button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === character.id));
    el.querySelector('.wgrid').classList.toggle('off', !custom);
  }
  const change = (patch, redraw = true) => {
    look = cleanLook({ ...look, lead: null, ...patch });   // (choosing anything else takes the lead's clothes off)
    stand.wear(look); setLook(look);
    if (redraw) draw();
  };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
    if (b.dataset.kind) { b.classList.add('busy'); await setCharacter(b.dataset.kind); b.classList.remove('busy'); draw(); stand.show(shown && character.id === 'custom'); return; }
    if (b.dataset.act === 'turn') return stand.turn();
    if (b.dataset.act === 'random') return change(randomLook());
    if (b.dataset.lead) return change({ lead: b.dataset.lead });
    if (b.dataset.pre != null) { const p = PRESETS[+b.dataset.pre]; return change({ ...p, top: null, legs: null, shoes: null, hair: null }); }
    if (b.dataset.sex) { if (b.dataset.sex === look.g) return; const s = b.dataset.sex; return change({ g: s, outfit: OUTFITS[s][0][0], face: FACES[s][0] }); }
    const k = b.dataset.k; if (!k) return;
    let v = b.dataset.v; if (k === 'glasses') v = v === '1'; else if (v === '') v = null;
    change({ [k]: v });
  });
  // any colour: changes as the picker moves, the choices redrawn when it closes
  el.addEventListener('input', e => { const k = e.target.dataset?.k; if (k) change({ [k]: e.target.value }, false); });
  el.addEventListener('change', e => { if (e.target.dataset?.k) draw(); });

  function randomLook() {
    const r = a => a[Math.random() * a.length | 0], g = Math.random() < 0.5 ? 'm' : 'f', maybe = (p, a) => Math.random() < p ? r(a) : null;
    return { g, outfit: r(OUTFITS[g])[0], face: r(FACES[g]), top: maybe(0.6, PALETTE.cloth), legs: maybe(0.3, PALETTE.cloth), shoes: maybe(0.25, PALETTE.cloth),
      hair: maybe(0.25, PALETTE.hair), hat: r(HATS)[0], hatCol: r(PALETTE.hat), pack: maybe(0.8, PALETTE.cloth), scarf: maybe(0.3, PALETTE.cloth), glasses: Math.random() < 0.25 };
  }
  draw();
  return {
    // the stand turns only while the tab is in view
    show(v) { if (v && !shown) stand.wear(look); shown = v; stand.show(v && character.id === 'custom'); },
  };
}
