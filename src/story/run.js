// The machinery of a story, knowing nothing of the game around it (so it is tested on its own): a timeline of things
// done one after another, a conversation as a graph, and a list of things to do. What they say is in the chapters.

/** Actions one after another: [name, arg]. do_[name](arg, t, skip) is called each tick with the time spent in it and
 *  answers true when it is over; an action that answers true at once takes no time. */
export class Timeline {
  constructor(actions, do_) { this.a = actions || []; this.do = do_; this.i = 0; this.t = 0; }
  get done() { return this.i >= this.a.length; }
  tick(dt, skip = false) {
    this.t += dt;
    for (let n = 0; !this.done && n < 100; n++) { const [name, arg] = this.a[this.i], f = this.do[name]; if (!f) throw new Error('no such action: ' + name); if (!f(arg, this.t, skip)) return false; this.i++; this.t = 0; skip = false; }
    return this.done;
  }
}
/** A conversation. nodes: { id: { who, text, mood, set: {flag: value}, next: id | flags => id, choices: [{ text, next, set }] } } */
export class Talk {
  constructor(nodes, start, flags) { this.nodes = nodes; this.flags = flags; this.go(start); }
  go(id) { if (typeof id === 'function') id = id(this.flags); this.id = id || null; const n = this.node; if (id && !n) throw new Error('no such line: ' + id); if (n?.set) Object.assign(this.flags, n.set); return n; }
  get node() { return this.id ? this.nodes[this.id] : null; }
  get done() { return !this.id; }
  next(choice = -1) { const n = this.node; if (!n) return null; if (n.choices) { const c = n.choices[choice]; if (!c) return n; if (c.set) Object.assign(this.flags, c.set); return this.go(c.next); } return this.go(n.next); }
}
/** What there is to do. steps: [{ id, goal, need: { event, id, n }, next }]. state is plain data: it is what is saved. */
export class Quest {
  constructor(steps, state = null) { this.steps = steps; const ok = state && steps.some(s => s.id === state.step); this.state = ok ? state : { step: steps[0].id, got: [], flags: {} }; }
  get step() { return this.steps.find(s => s.id === this.state.step); }
  get count() { return this.state.got.length; }
  // something happened: is this step over? (each id counts once: the same thing done twice is one thing)
  tell(event, id) {
    const n = this.step.need; if (!n || n.event !== event || (n.id && n.id !== id) || this.state.got.includes(id)) return false;
    this.state.got.push(id); return this.state.got.length >= (n.n || 1);
  }
  advance() { let to = this.step.next; if (typeof to === 'function') to = to(this.state.flags); if (!to) return null; this.state.step = to; this.state.got = []; return this.step; }
}
/** Faults in a chapter that would only be found by playing it: lines and steps that lead nowhere or are never reached. */
export function check(ch) {
  const bad = [], ids = new Set(ch.steps.map(s => s.id)), to = (x, f = {}) => typeof x === 'function' ? ch.flagsets.map(q => x({ ...f, ...q })) : [x];
  for (const s of ch.steps) for (const n of to(s.next)) if (n && !ids.has(n)) bad.push(`step ${s.id} -> ${n}`);
  for (const [name, g] of Object.entries(ch.talks)) {
    const seen = new Set(), go = id => { if (!id || seen.has(id)) return; if (!g[id]) { bad.push(`${name}: ${id}`); return; } seen.add(id); const n = g[id]; if (!ch.people[n.who]) bad.push(`${name}.${id}: who is ${n.who}`); if (n.choices) n.choices.forEach(c => to(c.next).forEach(go)); else to(n.next).forEach(go); };
    go('start'); for (const id of Object.keys(g)) if (!seen.has(id)) bad.push(`${name}: ${id} is never reached`);
  }
  const acts = ch.steps.flatMap(s => [...(s.enter || []), ...(s.leave || [])]); for (const [n, a] of acts) if (n === 'talk' && !ch.talks[a]) bad.push('no talk ' + a);
  return bad;
}
