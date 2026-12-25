// What happened, told to whoever wants to know. The part of the game where a thing happens says so once
// (emit('talk:start', { who })), and the quest log, the sounds or the save listen, without either knowing the other.
// The names in use: 'mode' { from, to } (on foot, riding, sitting...: player/modes.js), 'place' { name } (a new part of
// the valley), 'travel' { i }, 'hour' { h } (each game hour), 'step' (a foot comes down), 'talk:line', 'talk:end',
// 'quest:start', 'quest:step', 'quest:done', 'story:flag', 'save', 'load'.
const on_ = new Map();
export function on(name, fn) { if (!on_.has(name)) on_.set(name, new Set()); on_.get(name).add(fn); return () => off(name, fn); }
export function off(name, fn) { on_.get(name)?.delete(fn); }
export function once(name, fn) { const stop = on(name, d => { stop(); fn(d); }); return stop; }
// (one listener's fault does not stop the others, nor the frame it happened in)
export function emit(name, data) { const l = on_.get(name); if (l) for (const fn of [...l]) { try { fn(data); } catch (e) { console.error(`event ${name}`, e); } } }
export const listeners = () => Object.fromEntries([...on_].map(([k, v]) => [k, v.size]));   // (for the leak check)
