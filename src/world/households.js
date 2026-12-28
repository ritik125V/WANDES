// Which house of the town each of its people lives in. A group (one person, or two who go about together) is a household; children
// who play together are put where there is somebody grown. Shared out by their own numbers, the same in every game. Pure, tested.
const ROOM = 4;   // (people to a house, unless there is nowhere else)
/** groups: [{ nid, town, n, child, extra }]; homes: [{ town, seed }] -> Map(nid -> index of the home) */
export function houseThem(groups, homes) {
  const at = new Map(), folk = homes.map(() => 0), grown = homes.map(() => 0);
  // (those only a strong computer shows come last: without them the others live where they did)
  for (const g of [...groups].sort((a, b) => (a.child - b.child) || ((a.extra || 0) - (b.extra || 0)) || a.nid - b.nid)) {
    let best = -1, bs = 1e9;
    homes.forEach((h, i) => { if (h.town !== g.town) return; const s = (folk[i] + g.n > ROOM ? 100 : 0) + (g.child && !grown[i] ? 50 : 0) + folk[i] * (g.child ? 1 : 10) + ((Math.abs(h.seed) * 13 + g.nid * 7) % 17) / 17; if (s < bs) { bs = s; best = i; } });
    if (best < 0) continue; at.set(g.nid, best); folk[best] += g.n; if (!g.child) grown[best] += g.n;
  }
  return at;
}
