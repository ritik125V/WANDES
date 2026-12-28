// What each household of the towns does with its day: when they get up, go to work, to the shop, for tea, out on the square, home.
// Settled by their own number and the day alone, so it is the same in every game of a room, and can be asked for any hour without
// having lived through the ones before it. Pure, tested. (Who is about on the roads and the treks: routine.js.)
//   who: { u (0..1, their own number), child, keeps (they keep house: their work is at home) }
//   an entry: { from, to, place, awake }; place: home, work, yard, shop, tea, square, walk, school, play
const frac = v => v - Math.floor(v);
/** a number 0..1 of theirs for this day and this question */
export const lot = (u, day, k) => frac(Math.sin((u * 997 + day * 31.7 + k * 12.9898) * 78.233) * 43758.5453);
export function agendaOf(who, day) {
  const L = k => lot(who.u, day, k), at = (h, spread, k) => h + (L(k) - 0.5) * spread, out = [];
  let t = 0; const till = (h, place, awake = true) => { h = Math.min(24, h); if (h - t < 0.05) return; out.push({ from: t, to: h, place, awake }); t = h; };
  const up = at(who.child ? 7 : 5.9, 1.4, 1), bed = at(who.child ? 20.2 : 22, 1.4, 2);
  till(up, 'home', false);
  if (who.child) {
    till(at(8.2, 0.3, 3), 'home'); till(at(13.5, 0.3, 4), 'school'); till(at(14.6, 0.5, 5), 'home'); till(at(18.4, 0.6, 6), 'play');
  } else {
    till(up + 0.7 + L(3) * 0.8, 'home');
    if (L(4) < 0.4) till(t + 0.4 + L(5) * 0.4, 'tea'); else if (L(4) < 0.65) till(t + 0.3, 'shop');
    till(at(12.6, 0.8, 6), 'work');
    if (L(7) < 0.6) till(at(13.7, 0.5, 8), 'home'); else till(at(13.6, 0.5, 8), L(7) < 0.8 ? 'tea' : 'square');
    till(at(16.8, 1.2, 9), 'work');
    if (L(10) < 0.55) till(t + 0.4 + L(11) * 0.3, 'shop');
    till(at(18.7, 1, 12), L(13) < 0.4 ? 'square' : L(13) < 0.65 ? 'tea' : 'walk');
    if (L(14) < 0.3) { till(at(19.6, 0.4, 15), 'home'); till(at(21, 0.6, 16), 'square'); }
  }
  // (who keeps house: some mornings an hour or two before the door, at the washing or the beds, and otherwise in)
  if (who.keeps) for (let i = 0; i < out.length; i++) if (out[i].place === 'work') { const e = out[i], n = e.from + 0.9 + L(21) * 1.4; if (e.from < 11 && L(20) < 0.7 && n < e.to - 0.3) out.splice(i, 1, { ...e, to: n, place: 'yard' }, { ...e, from: n, place: 'home' }); else e.place = 'home'; }
  till(Math.max(t + 0.1, bed), 'home'); till(24, 'home', false); return out;
}
// how much of the rain each place stands: above it they are at home instead (those at work, on a dry floor of their own, last)
const DRY = { yard: 0.08, square: 0.2, play: 0.12, walk: 0.3, tea: 0.75, shop: 0.8, work: 0.45, school: 2, home: 2 };
/** where they are to be now: { place, awake, i } (i: which entry of the day; a new one is a new errand) */
export function nowOf(who, day, h, rain = 0) {
  h = ((h % 24) + 24) % 24; const A = agendaOf(who, day), i = Math.max(0, A.findIndex(e => h < e.to)), e = A[i];
  return rain > DRY[e.place] ? { place: 'home', awake: true, i } : { place: e.place, awake: e.awake, i };
}
