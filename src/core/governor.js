// The quality governor's judgement, apart from the game so it can be tested by numbers (team/tools/unit.mjs).
// Each window (0.75 s) it is told how long frames took, how long the processor worked on each and how long the graphics
// chip did, and it says which of two ladders to move: the graphics one (fewer pixels, cheaper effects) or the processor
// one (fewer far shadow passes, details and bodies drawn nearer). Lowering the resolution when the processor is the slow
// one costs sharpness and gains nothing: measured in Nainital on Medium, it had gone to 62% with the chip at 16 ms
// while the frame waited 18 ms for the processor.
export function makeGovernor({ gpuSteps, cpuSteps }) {
  const lane = n => ({ k: 0, max: n - 1, since: -1e9, lastUp: -1e9, block: 0, back: 60, good: 0 });
  const g = { gpu: lane(gpuSteps), cpu: lane(cpuSteps), slow: 1, heatT: -1e9, bound: '', why: '' };
  const down = (l, now, by) => {
    if (l.k >= l.max) return false;
    // (the last step up did not hold: stay down for a while, and longer each time it happens, so it does not swing)
    if (now - l.lastUp < 10) { l.block = now + l.back; l.back = Math.min(600, l.back * 2); }
    l.k = Math.min(l.max, l.k + by); l.since = now; l.good = 0; return true;
  };
  // avg, goal in seconds; cpu, gpu in seconds (gpu 0: no timer in this browser). Returns true if a step changed.
  g.step = (now, { avg, goal, cpu, gpu }) => {
    const timed = gpu > 0, load = Math.max(cpu, gpu), late = avg > goal * 1.18, G = g.gpu, C = g.cpu;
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
      if (avg < goal * 1.06 && t < goal * 0.55) { if (++l.good >= need && now > l.block && now - Math.max(G.since, C.since) > 4) { l.k--; l.since = l.lastUp = now; l.good = 0; g.why = 'room'; return true; } }
      else l.good = 0;
    }
    if (!G.k && now - G.since > 300) G.back = 60; if (!C.k && now - C.since > 300) C.back = 60;
    return false;
  };
  g.rest = () => { G0(g.gpu); G0(g.cpu); g.slow = 1; };   // (coming back to the tab: the time away was no slow frame)
  const G0 = l => { l.good = 0; };
  g.reset = () => { for (const l of [g.gpu, g.cpu]) Object.assign(l, lane(l.max + 1)); g.slow = 1; g.why = ''; };
  return g;
}
