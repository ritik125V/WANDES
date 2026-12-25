// The quality governor's judgement, apart from the game so it can be tested by numbers (team/tools/unit.mjs).
// Each window (0.75 s) it is told how long frames took, how long the processor worked on each and how long the graphics
// chip did, and it says which of two ladders to move: the graphics one (fewer pixels, cheaper effects) or the processor
// one (fewer far shadow passes, details and bodies drawn nearer). Lowering the resolution when the processor is the slow
// one costs sharpness and gains nothing: measured in Nainital on Medium, it had gone to 62% with the chip at 16 ms
// while the frame waited 18 ms for the processor.
// The way back up is by forecast: what the next step will cost, from what it saved on the way down (or a cautious guess),
// must still fit. (It had waited for the chip to be 45% idle: held at 30 frames a second with a third of each frame to
// spare, the picture stayed at its least sharp.)
export function makeGovernor({ gpuSteps, cpuSteps }) {
  const lane = n => ({ k: 0, max: n - 1, since: -1e9, lastUp: -1e9, block: 0, back: 60, good: 0, cost: Array(n).fill(1.12), from: 0 });
  const g = { gpu: lane(gpuSteps), cpu: lane(cpuSteps), slow: 1, heatT: -1e9, bound: '', why: '' };
  const down = (l, now, by) => {
    if (l.k >= l.max) return false;
    // (the last step up did not hold: stay down for a while, and longer each time it happens, so it does not swing)
    if (now - l.lastUp < 10) { l.block = now + l.back; l.back = Math.min(600, l.back * 2); }
    l.k = Math.min(l.max, l.k + by); l.since = now; l.good = 0; l.from = by === 1 ? l.t : 0; return true;
  };
  // how much dearer step k - 1 is than step k: learned a while after each single step down
  const learn = (l, now) => { if (l.from && now - l.since > 2 && l.k) { l.cost[l.k] = Math.min(1.6, Math.max(1.04, l.from / l.t)); l.from = 0; } };
  // the load if the whole ladder were used
  g.least = () => { let r = 0; for (const l of [g.gpu, g.cpu]) { let t = l.t || 0; for (let k = l.k + 1; k <= l.max; k++) t /= l.cost[k]; r = Math.max(r, t); } return r; };
  // avg, goal in seconds; cpu, gpu in seconds (gpu 0: no timer in this browser). Returns true if a step changed.
  g.step = (now, { avg, goal, cpu, gpu }) => {
    const timed = gpu > 0, load = Math.max(cpu, gpu), late = avg > goal * 1.18, G = g.gpu, C = g.cpu;
    G.t = timed ? gpu : 0; C.t = cpu; learn(G, now); learn(C, now);
    // (a cost learned while the place was still loading, or in another place, is not believed for ever: it goes back to the guess in a minute or so)
    for (const l of [G, C]) for (let k = 1; k <= l.max; k++) if (l.cost[k] > 1.12) l.cost[k] += (1.12 - l.cost[k]) * 0.015;
    // which one sets the pace. Neither busy, yet late: the browser or the screen holds frames back, and nothing here would help
    g.bound = !timed ? (cpu > goal * 0.75 ? 'CPU' : 'GPU') : load < goal * 0.7 ? (late ? 'outside' : '') : gpu >= cpu ? 'GPU' : 'CPU';
    g.slow += (Math.min(2, avg / goal) - g.slow) * 0.0125;   // (about a minute to settle)
    if (g.slow > 1.06 && g.bound && g.bound !== 'outside' && now - g.heatT > 60 && now - Math.max(G.since, C.since) > 20) {   // heat: a little late, for long
      const l = g.bound === 'CPU' ? C : G;
      if (down(l, now, 1)) { l.block = Math.max(l.block, now + 180); g.heatT = now; g.slow = 1; g.why = 'warm, ' + g.bound; return true; }
    }
    const over = late || (timed && gpu > goal * 0.9) || cpu > goal * 0.92;
    if (over && g.bound && g.bound !== 'outside') {
      const l = g.bound === 'CPU' ? C : G, o = l === C ? G : C;
      if (now - Math.max(l.since, o.since) > 1.5 && down(l, now, load > goal * 1.8 ? 2 : 1)) { g.why = g.bound + ' ' + (load * 1000).toFixed(1) + ' ms'; return true; }
      G.good = C.good = 0; return false;
    }
    // back up, one lane at a time, only while that part has room to spare
    for (const [l, t, need] of [[G, timed ? gpu : 0, timed ? 3 : 6], [C, cpu, 4]]) {
      if (!l.k) continue;
      if (avg < goal * 1.06 && (t ? t * l.cost[l.k] < goal * 0.86 : true)) { if (++l.good >= need && now > l.block && now - Math.max(G.since, C.since) > 4) { l.k--; l.since = l.lastUp = now; l.good = 0; g.why = 'room'; return true; } }
      else l.good = 0;
    }
    if (!G.k && now - G.since > 300) G.back = 60; if (!C.k && now - C.since > 300) C.back = 60;
    return false;
  };
  g.rest = () => { G0(g.gpu); G0(g.cpu); g.slow = 1; };   // (coming back to the tab: the time away was no slow frame)
  const G0 = l => { l.good = 0; };
  g.fresh = now => { for (const l of [g.gpu, g.cpu]) { l.block = 0; l.lastUp = -1e9; l.back = 60; l.good = 0; l.since = now; } g.slow = 1; };   // (a new target: earlier tries say nothing about it)
  g.reset = () => { for (const l of [g.gpu, g.cpu]) Object.assign(l, lane(l.max + 1)); g.slow = 1; g.why = ''; };
  return g;
}

/* Auto: the frame rate to aim for. 60 as long as the ladders can reach it; when both are used up and frames are still
   late, 45 (on screens fast enough to show it evenly), then 30, where the picture climbs back to full sharpness. Up again
   only when the forecast fits the higher rate with room to spare, and less and less often if it does not hold. */
export function makeTarget(gov, rates = [60, 45, 30]) {
  const T = { i: 0, fps: rates[0], late: 0, room: 0, upAt: -1e9, block: 0, back: 60 };
  const list = (top, hz) => { const a = rates.filter(r => r <= top && (r !== 45 || hz >= 75)); return a.length ? a : [top]; };
  // called with each window of the governor's; returns true if the rate changed
  T.step = (now, { avg, goal, cpu, gpu }, top, hz) => {
    const L = list(top, hz); if (T.i >= L.length) T.i = L.length - 1;
    const load = Math.max(cpu, gpu), tight = gov.bound === 'CPU' ? gov.cpu : gov.gpu;
    T.late = tight.k >= tight.max && gov.bound !== 'outside' && (avg > goal * 1.12 || load > goal * 0.96) ? T.late + 1 : 0;
    const up = T.i > 0 ? 1 / L[T.i - 1] : 0;
    T.room = up && gov.least() < up * 0.78 && load < goal * 0.8 ? T.room + 1 : 0;
    const was = T.i;
    if (T.late >= 5 && T.i < L.length - 1) { T.i++; while (T.i < L.length - 1 && load * L[T.i] > 1) T.i++;   // (past the rates that are out of reach too)
      if (now - T.upAt < 60) { T.block = now + T.back; T.back = Math.min(960, T.back * 2); } }
    else if (T.room >= 20 && now > T.block) { T.i--; T.upAt = now; }
    T.fps = L[T.i]; if (T.i === was) return false;
    T.late = T.room = 0; gov.fresh(now); return true;
  };
  return T;
}
// A limit the screen can show evenly: 45 on a 143 Hz screen is every third picture (47.7), not a mix of three and four.
// Only when it is within 8% of what was asked.
export const even = (cap, hz) => { if (!cap || !hz) return cap; const r = hz / Math.max(1, Math.round(hz / cap)); return Math.abs(r / cap - 1) < 0.08 ? r : cap; };
