// Leaving and coming back to the same world. Each part of the game that has something to remember registers it:
//   part('purse', { get: () => ({...}), set: d => {...} })
// and the whole is written as one record with a version. Two copies are kept in IndexedDB and written in turn, each with
// a checksum: a tab closed half way through a write leaves the other whole. As the page goes away there is no time for
// IndexedDB, so a third goes to localStorage at once. Loading takes the newest that is whole.
import { emit } from './events.js';

export const VERSION = 1;
// from version n to n + 1: MIGRATE[n](record) -> record. (Never change an old one: somebody's save is at every version.)
export const MIGRATE = {};
const parts = new Map();
export const part = (name, p) => { parts.set(name, p); };
export const sum = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function pack(now = Date.now()) {
  const d = {}; for (const [k, p] of parts) { try { const v = p.get(); if (v !== undefined) d[k] = v; } catch (e) { console.warn('save', k, e); } }
  const body = JSON.stringify(d); return { v: VERSION, at: now, body, sum: sum(body) };
}
// the record's parts, brought up to this version; null if it is broken or from a later game than this one
export function unpack(r) {
  if (!r || typeof r.body !== 'string' || sum(r.body) !== r.sum || !(r.v <= VERSION)) return null;
  try { let q = { v: r.v, at: r.at, parts: JSON.parse(r.body) }; while (q.v < VERSION) { q = MIGRATE[q.v](q); q.v++; } return q; } catch (e) { return null; }
}
export const newest = list => list.map(unpack).filter(Boolean).sort((a, b) => b.at - a.at)[0] || null;
// each part on its own: one that cannot be put back does not lose the rest. only: these parts
export function apply(q, only = null) { for (const [k, p] of parts) if (q.parts[k] !== undefined && (!only || only.includes(k))) { try { p.set(q.parts[k]); } catch (e) { console.warn('load', k, e); } } emit('load', q); }

/* ---- where it is kept ---- */
let dbP = null;
const db = () => dbP ||= new Promise((ok, no) => { const r = indexedDB.open('wanderlust', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
const tx = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('saves', mode), q = f(t.objectStore('saves')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
let turn = 0, busy = false, over = false;
export const slot = { name: 'free' };   // ('free': the valley; 'story': the chapter. Each its own world)
const quick = s => 'wl-save-' + s;
export async function save() {
  if (busy || over) return false; busy = true;
  const r = pack(), s = slot.name;
  try { await tx('readwrite', o => over || o.put(r, `${s}:${turn ^= 1}`)); emit('save', { at: r.at }); return true; }
  catch (e) { return saveNow(); } finally { busy = false; }   // (no IndexedDB, a private window: the quick copy will do)
}
export function saveNow() { if (over) return false; try { localStorage.setItem(quick(slot.name), JSON.stringify(pack())); return true; } catch (e) { return false; } }
export async function load(s = slot.name) {
  const l = []; try { l.push(JSON.parse(localStorage.getItem(quick(s)))); } catch (e) { /* none */ }
  try { for (const i of [0, 1]) l.push(await tx('readonly', o => o.get(`${s}:${i}`))); } catch (e) { /* none */ }
  const i = l.slice(1).map(unpack).findIndex((q, k, a) => q && q.at === Math.max(...a.map(x => x?.at || 0))); if (i >= 0) turn = i;   // (write over the older one first)
  return newest(l);
}
export async function forget(s = slot.name) { try { localStorage.removeItem(quick(s)); } catch (e) { /* none */ } try { for (const i of [0, 1]) await tx('readwrite', o => o.delete(`${s}:${i}`)); } catch (e) { /* none */ } }
/** the game from its very beginning: everything that is kept of it is thrown away, and from here on nothing more is written (the page is loaded
    again after this). What is not the game stays: the settings, your name, how the wanderer looks, the postcards */
export const isOver = () => over;
export async function startAgain() { over = true; await forget('free'); await forget('story'); for (const k of ['wl-purse', 'wl-jeeps']) try { localStorage.removeItem(k); } catch (e) { /* none */ } try { sessionStorage.removeItem('wl-resume'); } catch (e) { /* none */ } }
let since = 0;
export function autosave(dt, ok) { since += dt; if (since > 30 && ok) { since = 0; save(); } }
