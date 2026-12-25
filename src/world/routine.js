// Who is about at what hour. Everyone has a number of their own (0..1) and is out while the share of their kind that is
// out at this hour is above it: the same people come out first each morning. Rain sends some in. Pure, tested.
const CURVES = {   // [hour, share out]
  road: [[0, 0.04], [5, 0.1], [6.5, 0.45], [9, 0.85], [13, 0.65], [16, 0.9], [18, 1], [19.5, 0.85], [21, 0.35], [22.5, 0.12], [24, 0.04]],
  fixed: [[0, 0], [5.5, 0.05], [7, 0.5], [9.5, 0.8], [14, 0.7], [17, 1], [19.5, 0.9], [21, 0.3], [22.5, 0.05], [24, 0]],
  child: [[0, 0], [7, 0], [7.6, 0.7], [8.6, 0.7], [9.2, 0.1], [13.5, 0.15], [14.5, 1], [18.6, 1], [19.4, 0.15], [20, 0], [24, 0]],   // (school between)
  trek: [[0, 0], [4.8, 0], [6, 0.7], [8, 1], [15, 1], [17.5, 0.6], [19, 0.12], [20, 0], [24, 0]],
};
const WET = { road: 0.45, fixed: 0.75, child: 1, trek: 0.4 };
export function shareOut(kind, h, rain = 0) {
  const c = CURVES[kind] || CURVES.road; h = ((h % 24) + 24) % 24; let i = 1; while (c[i][0] < h) i++;
  const [a, va] = c[i - 1], [b, vb] = c[i]; return (va + (vb - va) * (h - a) / (b - a)) * (1 - WET[kind in WET ? kind : 'road'] * Math.min(1, rain));
}
export const isOut = (kind, u, h, rain) => shareOut(kind, h, rain) > u;
// the part of the day a post belongs to
export const partOf = h => h >= 5 && h < 10.5 ? 'morning' : h >= 10.5 && h < 16.5 ? 'day' : 'evening';
export const playing = (h, rain) => h > 14.5 && h < 18.6 && rain < 0.15;
