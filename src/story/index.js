// The story, beside the free game: a mode with its own save, that borrows the valley. A chapter is data (chapter1.js);
// run.js moves through it; this puts it in the world: people in their places, the camera in a conversation, words on
// the screen, the goal and its marker. Everything advances with the game's clock, so it stops when the game does.
import * as THREE from 'three';
import { Timeline, Talk, Quest } from './run.js';
import { hAt } from '../world/data.js';
import { land } from '../world/landscape.js';
import { town, townSolid, townInside } from '../world/town.js';
import { castPerson, uncast, castClip, people } from '../world/people.js';
import { setTarget, clearTarget } from '../ui/nav.js';
import { emit } from '../core/events.js';
import { part, slot } from '../core/save.js';
import { speak, preload, voiceReady, lineLength } from '../audio/voice.js';
import { spoken } from '../audio/lines.js';
import chapter from './chapter1.js';

export const story = { on: false, talking: false, quest: null, chapter, ended: false };
let G = null, Q = null, line = null, talk = null, shot = null, cast = {}, places = null, props = [], skip = false, shown = 0, along = 0, el = {}, savedFov = 0, t = 0, next = false, glide = null;
const $ = (tag, id, cls = '', to = document.getElementById('hud')) => { const d = document.createElement(tag); d.id = id; d.className = cls; d.hidden = true; to.appendChild(d); return d; };
part('story', { get: () => story.on && !story.ended ? { chapter: chapter.id, ...Q.state } : undefined, set: s => { story.saved = s?.chapter === chapter.id ? s : null; } });

/* ---- the places ---- */
const free = (x, z) => { for (let r = 0; r < 8; r += 0.5) for (let a = 0; a < 6.28; a += 0.7) { const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (![[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].some(([u, v]) => townSolid(px + u, pz + v))) return [px, pz]; } return [x, z]; };
function findPlaces() {
  const hl = land.hills, th = hl.pads.find(p => p.kind === 'trailhead'), d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), trek = hl.treks[0].pts;
  const home = hl.plots.filter(p => p.town === 'Sankri' && !p.shop).sort((a, b) => d(a, th) - d(b, th))[0], f = [Math.sin(home.yaw), Math.cos(home.yaw)];
  const along = m => { let s = 0; for (let i = 1; i < trek.length; i++) { s += Math.hypot(trek[i][0] - trek[i - 1][0], trek[i][1] - trek[i - 1][1]); if (s >= m) return [trek[i][0], trek[i][1]]; } return trek.at(-1); };
  const road = hl.roads[1].pts, near = road.reduce((b, p, i) => { const q = Math.hypot(p[0] - th.x, p[1] - th.z); return q < b[1] ? [i, q] : b; }, [0, 1e9])[0]; let ri = near; while (ri > 0 && Math.hypot(road[ri][0] - th.x, road[ri][1] - th.z) < 38) ri--;
  const seats = town.seats.filter(s => /view/.test(s.name || '')), bench = seats.slice().sort((a, b) => d(a, th) - d(b, th))[0], high = seats.filter(s => s.y > bench.y + 60 && d(s, th) < 700).sort((a, b) => a.y - b.y)[0];
  const side = (s, u, v) => [s.x + Math.cos(s.yaw) * u + Math.sin(s.yaw) * v, s.z - Math.sin(s.yaw) * u + Math.cos(s.yaw) * v];
  const st = town.shops.find(s => s.tapri && d(s, th) < 40) || { x: th.x, z: th.z };
  const at = { home: free(home.x + f[0] * 5.4, home.z + f[1] * 5.4), homeOut: free(home.x + f[0] * 8.5 - f[1] * 3, home.z + f[1] * 8.5 + f[0] * 3), door: free(home.x + f[0] * 4.2 + f[1] * 2.2, home.z + f[1] * 4.2 - f[0] * 2.2),
    stall: free((st.x + th.x) / 2 + 5, (st.z + th.z) / 2 + 5), lantern: free(home.x + f[0] * 5 + f[1] * 1.7, home.z + f[1] * 5 - f[0] * 1.7), bench: free(...side(bench, 1.3, 0.5)), turn: free(...along(85)), road: free(road[ri][0], road[ri][1]), high: free(...side(high, 1.5, 0.6)) };
  at.path = trek; return at;
}

/* ---- people, props and where they are ---- */
function setCast(want = {}) {
  for (const k of Object.keys(cast)) if (!want[k]) { uncast(cast[k]); delete cast[k]; }
  for (const [k, [where, rest]] of Object.entries(want)) {
    let [x, z] = places[where]; if (k === 'kaka' && where === 'high') [x, z] = free(x + 1.6, z + 1.2);
    const P = chapter.people[k], from = places[Q.step.spawn] || places.homeOut, yaw = Math.atan2(from[0] - x, from[1] - z);
    const m = cast[k] ||= castPerson({ who: P.role, id: P.body, profile: P.profile, name: P.name, x, z, yaw, rest }); if (Math.hypot(m.fx.x - x, m.fx.z - z) > 1) m.placed = false; m.fx.x = x; m.fx.z = z; m.fx.yaw = yaw; m.rest = rest; m.home = rest;
    m.onTalk = Q.step.talk?.[k] ? () => startTalk(k) : null;
  }
}
const petal = new THREE.MeshStandardMaterial({ color: 0xf08a12, roughness: 0.85 }), brass = new THREE.MeshStandardMaterial({ color: 0xb5802c, roughness: 0.35, metalness: 0.8 }), flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3, 0.8) });
const mark = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85 });
function garland(x, z) { const g = new THREE.Group(), s = new THREE.IcosahedronGeometry(0.035, 0); const im = new THREE.InstancedMesh(s, petal, 26), m = new THREE.Matrix4(); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; m.makeTranslation(Math.sin(a) * 0.2, 0.03 + 0.01 * Math.sin(i * 2.4), Math.cos(a) * 0.2 * 0.8); im.setMatrixAt(i, m); } im.castShadow = true; g.add(im); g.position.set(x, hAt(x, z), z); return g; }
// one light for the story's lamps, there from the start and moved (a new light has every material made again)
const glow = new THREE.PointLight(0xffa04a, 0, 6, 1.6);
function lit(x, z, up, power, reach) { glow.position.set(x, hAt(x, z) + up, z); glow.intensity = power; glow.distance = reach; }
let lantern = null;
function setLantern(where) {
  if (lantern) { G.scene.remove(lantern); lantern = null; glow.intensity = 0; } if (!where) return; const [x, z] = places[where], g = new THREE.Group(), y = hAt(x, z);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.5, 7), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 })), cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 10), brass), base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 12), brass), glass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.6) }));
  post.position.y = 0.75; base.position.y = 1.52; glass.position.y = 1.63; cap.position.y = 1.75; g.add(post, base, glass, cap); g.position.set(x, y, z); G.scene.add(g); lantern = g; lit(x, z, 1.9, 7, 16);
}
function lamp(x, z) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.045, 0.045, 14), brass), f = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 8), flame), _ = lit(x, z, 0.3, 3, 6); b.position.y = 0.025; f.position.y = 0.08; g.add(b, f); g.position.set(x, hAt(x, z), z); g.userData.flame = f; return g; }
function setSpots() {
  for (const p of props) if (p.mark) G.scene.remove(p.mark); props = props.filter(p => p.done);
  for (const [id, [where, name, text]] of Object.entries(Q.step.spots || {})) {
    const [x, z] = places[where], got = Q.state.got.includes(id), p = { id, name, text, x, z, done: got };
    if (got) place(p); else { p.mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), mark); p.mark.position.set(x, hAt(x, z) + 1.2, z); G.scene.add(p.mark); }
    props.push(p);
  }
}
function place(p) { p.obj = Q.step.spotVerb ? lamp(p.x, p.z) : garland(p.x, p.z); G.scene.add(p.obj); p.done = true; if (p.mark) { G.scene.remove(p.mark); p.mark = null; } }

/* ---- the steps ---- */
function enter(resume = false) {
  const s = Q.step; along = 0; skip = false; shown = 0; if (shot) { shot = null; G.cut(); } hold(false);
  if (s.time != null && (resume || !el.card.hidden)) G.setTime(s.time); else if (s.time != null) glide = s.time > G.sky.tod ? s.time : null; if (s.weather) G.setWeather(s.weather, 0);
  if (resume || /^(climb|home|endGo)$/.test(s.id)) { const [x, z] = places[s.spawn], look = places[s.at || 'home']; G.teleport(x, z, look[0], look[1]); }
  setCast(s.cast); setSpots(); setLantern(s.lantern); goal(); line = new Timeline(s.enter, DO); emit('quest:step', { id: s.id }); G.keep();
}
function goal() {
  const s = Q.step, n = s.need?.n; el.goal.hidden = !s.goal; el.goal.textContent = s.goal + (n > 1 ? `  ${Q.count} / ${n}` : '');
  const left = props.filter(p => !p.done), to = s.at ? places[s.at] : left.length ? left.reduce((a, b) => dist(a) < dist(b) ? a : b) : null;
  if (to) { const [x, z] = Array.isArray(to) ? to : [to.x, to.z]; setTarget(x, z, to.name || (s.at === 'high' ? 'The high bench' : s.goal)); } else clearTarget();
}
const dist = p => Math.hypot(p.x - G.player.pos.x, p.z - G.player.pos.z);
function told(event, id) { const over = Q.tell(event, id); goal(); if (!over) { G.keep(); return; } line = new Timeline([...(Q.step.leave || []), ['advance']], DO); }

/* ---- what a timeline can do ---- */
const reading = s => Math.max(2.6, 1.2 + s.length * 0.055);
const DO = {
  advance() { if (Q.advance()) { enter(); return false; } clearTarget(); return true; },   // (enter has begun a line of its own)
  wait: (s, t_, sk) => t_ >= s || sk,
  dark(text, t_, sk) { if (el.card.hidden) { el.card.hidden = false; el.card.innerHTML = '<p></p>'; el.card.firstChild.textContent = text; requestAnimationFrame(() => el.card.classList.add('on')); } return t_ > 1.2 + reading(text) || (sk && t_ > 0.8); },
  light(_, t_) { el.card.classList.remove('on'); if (t_ > 0.9) { el.card.hidden = true; return true; } return false; },
  think(text) { say(text); return true; },
  shot(s) { shot = { ...s, t: 0 }; hold(true); return true; },
  endshot() { shot = null; hold(false); G.cut(); return true; },
  letter({ head, text }, t_) {
    if (el.letter.hidden) { el.letter.hidden = false; next = false; hold(true); el.letter.innerHTML = '<small></small><p></p><button><kbd>E</kbd> Fold it away</button>'; el.letter.children[0].textContent = head; el.letter.children[1].textContent = text; el.letter.children[2].onclick = () => { next = true; }; }
    if (next && t_ > 1) { next = false; el.letter.hidden = true; hold(false); return true; } return false;
  },
  end(text) {
    if (!story.ended) { story.ended = true; shot = null; el.card.hidden = false; el.card.classList.add('on'); el.card.innerHTML = '<h2></h2><button>Back to the title</button>'; el.card.children[0].textContent = text; el.card.children[1].onclick = () => G.leave(); emit('quest:done', { id: chapter.id }); G.finished(); document.exitPointerLock?.(); setTimeout(() => el.card.children[1].focus(), 100); }
    return false;
  },
};
function hold(on) { if (on) { G.player.goto = null; G.player.busy = HOLD; } else if (G.player.busy === HOLD) G.player.busy = null; document.body.classList.toggle('scene', on); }
const HOLD = { hold: true, cancel() { } };
function say(text, aloud = true) { el.think.textContent = text; el.think.hidden = false; shown = reading(text) + 1; if (aloud) { const v = utter('player', text); if (v.T) shown = Math.max(shown, v.T + 1); } }

/* ---- voices: one line at a time ---- */
let voice = null; const heroId = Object.keys(chapter.people).find(k => chapter.people[k].player);
function hush() { voice?.stop(); voice = null; }
// who: someone in the cast (heard from where they stand), or 'player': his own thoughts, close by
function utter(who, text) {
  hush(); const id = who === 'player' ? heroId : who, m = cast[id], at = m ? { x: m.pos.x, y: m.pos.y + 1.55, z: m.pos.z } : null; if (!spoken(text)) return { T: 0, level: () => -1 };
  voice = speak(chapter.people[id].voice, text, { at, vol: who === 'player' ? 0.7 : 0.95 }); return voice;
}
// the next things that can be said, read in while this one is
function ahead() { const L = [], add = (who, n) => n && L.push([chapter.people[who].voice, typeof n === 'function' ? n(talk.flags) : n]), n = talk?.node; if (!n) return; for (const c of n.choices || []) add(heroId, c.text); for (const id of [n.next, ...(n.choices || []).map(c => c.next)]) { const k = typeof id === 'function' ? id(talk.flags) : id, q = talk.nodes[k]; if (q) add(q.who, q.text); } preload(L); }

/* ---- a conversation ---- */
let nodeT = 0, savedView = null;
function startTalk(who) {
  if (talk || line && !line.done) return; const g = chapter.talks[Q.step.talk[who]]; talk = new Talk(g, 'start', Q.state.flags); talk.who = who; story.talking = true; savedView = G.cam.fpv; G.cam.fpv = false; savedFov = G.camera.fov;
  const p = G.player, m = cast[who]; p.yaw = Math.atan2(m.pos.x - p.pos.x, m.pos.z - p.pos.z); m.fx.yaw = p.yaw + Math.PI; hold(true); el.talk.hidden = false; el.think.hidden = true; node();
}
let answer = 0;   // (a choice being said: seconds left)
function node() {
  const n = talk.node; if (!n) return endTalk(); nodeT = 0; answer = 0; G.cut(); const m = cast[talk.who], text = typeof n.text === 'function' ? n.text(talk.flags) : n.text, mine = !!chapter.people[n.who].player;
  if (m) { m.mood = n.mood || (mine ? m.mood : null); m.sayT = 0; if (!mine && text.length > 50 && m.body && !m.body.be) castClip(m, m.k++ % 2 ? 'talk' : 'talk2', reading(text) * 0.9); }
  const v = utter(n.who, text), T = v.T || (spoken(text) ? reading(text) * 0.75 : 0); if (m && !mine) m.sayT = T; G.player.sayT = mine ? T : 0; ahead();
  // what they feel, and what the hands do with it: the speaker's gesture a moment in, the listener left still
  const he = G.behaviour?.(); if (mine) he?.feel(n.mood); if (T > 1.4) (mine ? he : m?.body?.be)?.gestureFor(n.mood || 'calm');
  el.talk.innerHTML = '<b></b><p></p><div></div>'; el.talk.children[0].textContent = chapter.people[n.who].name; el.talk.children[1].textContent = text; el.talk.children[1].hidden = !text;
  const row = el.talk.children[2]; (n.choices || [{ text: '' }]).forEach((c, i) => { const b = document.createElement('button'), k = document.createElement('kbd'); k.textContent = n.choices ? i + 1 : 'E'; b.append(k, n.choices ? c.text : talk.node.next ? 'Next' : 'Close'); b.onclick = () => pick(n.choices ? i : -1); row.append(b); });
  row.className = n.choices ? 'choices' : ''; if (n.choices) document.exitPointerLock?.();
  emit('talk:line', { who: n.who, id: talk.id });
}
function pick(i) {
  if (!talk || nodeT < 0.25) return; if (answer > 0) { answer = 0; node(); return; } const n = talk.node; if (n.choices && !n.choices[i]) return; const c = n.choices?.[i]; talk.next(i);
  // a choice is said before it is answered (a key passes over it)
  const T = c && lineLength(chapter.people[heroId].voice, c.text); if (!T) return node();
  nodeT = 0; answer = T + 0.25; utter(heroId, c.text); G.player.sayT = T; if (cast[talk.who]) cast[talk.who].sayT = 0; el.talk.children[0].textContent = chapter.people[heroId].name; el.talk.children[1].textContent = spoken(c.text); el.talk.children[1].hidden = false; el.talk.children[2].innerHTML = ''; saying = true;
}
let saying = false;
function endTalk() {
  hush(); G.behaviour?.()?.feel('calm'); const who = talk.who, m = cast[who]; talk = null; story.talking = false; el.talk.hidden = true; hold(false); G.cam.fpv = savedView; if (savedFov) { G.camera.fov = savedFov; G.camera.updateProjectionMatrix(); savedFov = 0; } G.cut(); if (m) { m.sayT = 0; m.sayLevel = -1; m.rest = m.home; } G.player.sayT = 0;
  emit('talk:end', { who }); told('talk', who);
}
function onKey(e) {
  if (!story.on || G.menuOpen()) return; const go = ['KeyE', 'Enter', 'Space'].includes(e.code), num = /^(Digit|Numpad)([1-4])$/.exec(e.code);
  if (talk) { if (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return; if (num && !(answer > 0)) pick(num[2] - 1); else if (go && !e.repeat && (answer > 0 || !talk.node?.choices)) pick(-1); else if (e.code === 'Escape') return; }
  else if (!el.letter.hidden) { if (go && !e.repeat) next = true; }
  else if (shot || !el.card.hidden) { if (story.ended) return; if (go && !e.repeat) skip = true; else if (e.code === 'Escape') return; }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}

/* ---- called by the game ---- */
export function startStory(game, state) {
  G = game; places = findPlaces(); Q = story.quest = new Quest(chapter.steps, state && { step: state.step, got: state.got || [], flags: state.flags || {} }); if (/^end/.test(Q.state.step)) Q = story.quest = new Quest(chapter.steps);
  voiceReady(); G.scene.add(glow); story.on = true; slot.name = 'story'; people.quiet = false;
  el = { goal: $('div', 'sgoal', 'glass'), think: $('div', 'sthink'), talk: $('div', 'stalk', 'glass'), letter: $('div', 'sletter'), card: $('div', 'scard', '', document.body) };
  el.talk.setAttribute('role', 'dialog'); el.talk.setAttribute('aria-live', 'polite'); el.think.setAttribute('aria-live', 'polite');
  addEventListener('keydown', onKey, true); emit('quest:start', { id: chapter.id }); enter(true);
}
export const nearSpot = () => story.on && !talk && !(line && !line.done) ? props.find(p => !p.done && dist(p) < 2.2) : null;
export const storyPrompt = () => { if (!story.on) return ''; const p = nearSpot(); return p ? Q.step.spotVerb || 'Leave a garland' : people.near?.cast && people.near.onTalk && !talk ? `Talk to ${people.near.name}` : ''; };
export function storyInteract(player) {
  if (!story.on || player.mount || player.busy) return false; const p = nearSpot();
  if (p) { player.yaw = Math.atan2(p.x - player.pos.x, p.z - player.pos.z); place(p); if (p.text) say(p.text); told('spot', p.id); return true; }
  if (people.near?.cast) { people.near.onTalk?.(); return true; } return false;
}
export function storyTick(dt) {
  if (!story.on) return; t += dt; nodeT += dt;
  if (line && !line.done) { const l = line; l.tick(dt, skip); skip = false; }
  // the day moves on while you walk: quickly, but not at a jump
  if (glide != null) { const h = Math.min(glide, G.sky.tod + dt * 0.45); G.setTime(h); if (h >= glide) glide = null; }
  if (G.player.sayT > 0) G.player.sayT -= dt;
  if (answer > 0) { answer -= dt; if (answer <= 0 && talk) node(); }
  // the mouth of whoever is speaking goes with the sound of it
  { const l = voice && !voice.over ? voice.level() : -1, mine = saying && answer > 0 || talk?.node && chapter.people[talk.node.who].player, m = talk && cast[talk.who]; G.player.sayLevel = talk && mine ? l : -1; if (m) m.sayLevel = mine ? -1 : l; if (answer <= 0) saying = false; }
  if (shown > 0 && !talk) { shown -= dt; if (shown <= 0) el.think.hidden = true; }
  for (const p of props) { if (p.mark) { p.mark.rotation.y = t; p.mark.position.y = hAt(p.x, p.z) + 1.2 + Math.sin(t * 1.6) * 0.06; } if (p.obj?.userData.flame) p.obj.userData.flame.scale.set(1, 1 + 0.18 * Math.sin(t * 11) * Math.sin(t * 7.3), 1); }
  if (lantern) glow.intensity = 7 * (1 + 0.05 * Math.sin(t * 9) * Math.sin(t * 5.3));
  const a = Q.step.along; if (a && along < a.length) { const [x, z] = places.path[0], q = nearestAlong(places.path, G.player.pos); if (q >= a[along][0] && Math.hypot(G.player.pos.x - x, G.player.pos.z - z) > 20) say(a[along++][1]); }
}
function nearestAlong(p, q) { let s = 0, b = 1e9, at = 0; for (let i = 0; i < p.length; i++) { if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const d = (p[i][0] - q.x) ** 2 + (p[i][1] - q.z) ** 2; if (d < b) { b = d; at = s; } } return b < 400 ? at : 0; }
// the camera in a scene: over the listener's shoulder to the speaker's face, or a slow set shot. true: it is placed
const _l = new THREE.Vector3(), _p = new THREE.Vector3();
const blocked = (a, b) => { for (let i = 1; i < 10; i++) { const k = i / 10; if (townInside(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, 0.08)) return true; } return false; };
export function storyCamera(dt, camera) {
  if (!story.on) return false; const p = G.player.pos;
  if (talk) {
    const m = cast[talk.who]; if (!m) return false; const mine = answer > 0 || !talk.node || !!chapter.people[talk.node.who].player, S = mine ? p : m.pos, L = mine ? m.pos : p, dx = L.x - S.x, dz = L.z - S.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    _l.set(S.x, S.y + 1.6, S.z);
    for (const [side, back] of [[0.62, l + 0.55], [-0.62, l + 0.55], [0.5, l * 0.6], [-0.5, l * 0.6]]) { const s = mine ? -side : side; _p.set(S.x + ux * back + uz * s, S.y + 1.66, S.z + uz * back - ux * s); if (!blocked(_l, _p)) break; }
    _p.y = Math.max(_p.y, hAt(_p.x, _p.z) + 0.4); _l.x += (L.x - S.x) * 0.06; _l.z += (L.z - S.z) * 0.06; _l.y -= 0.06;
    camera.position.copy(_p); camera.position.x += Math.sin(t * 0.5) * 0.008; camera.position.y += Math.sin(t * 0.37) * 0.008; camera.lookAt(_l);
    if (Math.abs(camera.fov - 34) > 0.01) { camera.fov = 34; camera.updateProjectionMatrix(); } return true;
  }
  if (shot) {
    shot.t += dt; const m = shot.look === 'raghav' ? { pos: p } : cast[shot.look]; if (!m) return false; const k = Math.min(1, shot.t / shot.secs), e = k * k * (3 - 2 * k), [x, y, z] = shot.from;
    _l.set(m.pos.x, m.pos.y + 1.35, m.pos.z); let f = 1 - 0.18 * e; _p.set(m.pos.x + x * f, 0, m.pos.z + z * f); _p.y = Math.max(m.pos.y + y + (shot.rise || 0) * e, hAt(_p.x, _p.z) + 0.6);
    for (let i = 0; i < 6 && blocked(_l, _p); i++) _p.lerp(_l, 0.2); camera.position.copy(_p); camera.lookAt(_l); return true;
  }
  return false;
}
