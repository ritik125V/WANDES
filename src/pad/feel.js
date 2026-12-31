// What the hands feel: the game says what happened, feel('shotgun'), and the controller in them (ui/pad.js) makes it a tremor. Nothing
// here knows of either. at: where it happened, for what may be somebody else's (felt only close by).
let to = null, me = null;
export const onFeel = (f, where) => { to = f; me = where; };
export function feel(name, k = 1, at = null) { if (!to || !(k > 0)) return; if (at && me) { const p = me(); if (!p || Math.hypot(p.x - at.x, p.z - at.z) > 5) return; } to(name, Math.min(1.5, k)); }

// Each: [ms, strong, weak] one after the other, the first motor for deep blows, the second for fine ones; a pause has 0, 0. TRIG: how
// hard the right trigger itself kicks, where a controller can (Xbox). weight: the greater is not cut short by the lesser.
export const FEELS = {
  revolver: { w: 3, trig: 0.9, p: [[70, 0.75, 0.6]] }, rifle: { w: 3, trig: 1, p: [[110, 1, 0.7], [60, 0.25, 0.2]] }, shotgun: { w: 3, trig: 1, p: [[150, 1, 1], [80, 0.3, 0.2]] }, smg: { w: 3, trig: 0.6, p: [[45, 0.4, 0.7]] },
  dry: { w: 1, trig: 0.3, p: [[14, 0, 0.4]] }, load: { w: 1, p: [[18, 0, 0.5], [160, 0, 0], [22, 0.1, 0.6]] },
  punch: { w: 2, p: [[60, 0.45, 0.4]] }, hurt: { w: 4, p: [[120, 0.8, 0.5]] }, shot: { w: 4, p: [[90, 1, 0.8], [40, 0, 0], [60, 0.4, 0.3]] },
  shell: { w: 5, trig: 1, p: [[260, 1, 0.8], [200, 0.35, 0.2]] }, blast: { w: 6, p: [[320, 1, 0.9], [380, 0.5, 0.3], [300, 0.2, 0.1]] }, crash: { w: 6, p: [[380, 1, 1], [80, 0, 0], [160, 0.5, 0.3]] },
  bump: { w: 3, p: [[90, 0.8, 0.3]] }, land: { w: 2, p: [[70, 0.6, 0.2]] }, step: { w: 0, fine: true, p: [[22, 0.08, 0.14]] }, hoof: { w: 1, fine: true, p: [[26, 0.3, 0.1], [70, 0, 0], [22, 0.22, 0.08]] },
  heart: { w: 1, p: [[55, 0.5, 0], [110, 0, 0], [80, 0.65, 0]] }, link: { w: 1, p: [[40, 0.2, 0.6], [80, 0, 0], [40, 0.2, 0.6]] },
};
/** for a phone, which has one motor, only on or off: how long stands for how hard. Fine things it leaves out. */
export function buzzOf(name, k = 1, much = 1) {
  const F = FEELS[name]; if (!F || F.fine) return null; const out = [];
  for (const [ms, s, w] of F.p) { const h = Math.max(s, w * 0.8) * Math.min(1, 0.4 + k * 0.6) * much, on = h > 0 ? Math.max(12, Math.round(ms * Math.min(1, 0.35 + h * 0.65))) : 0; if (!on) { if (out.length % 2) out.push(ms); else if (out.length) out[out.length - 1] += ms; } else if (out.length % 2) { if (h < 0.18) continue; out[out.length - 1] += on; } else out.push(on); }
  return out;
}
/** the engine under you: [strong, weak] for a controller; and for a phone, how long between ticks (0: none) */
export function engineFeel(m, v, load = 0) {   // (v: metres a second; load: the throttle, 0..1)
  if (m === 'jeep') return { s: 0.03 + Math.min(0.1, v * 0.005), w: 0.05 + Math.min(0.2, v * 0.011), gap: v > 2 ? Math.max(170, 420 - v * 14) : 0 };
  if (m === 'tank') return { s: 0.14 + Math.min(0.28, v * 0.03), w: 0.08 + Math.min(0.12, v * 0.02), gap: v > 0.6 ? 150 : 0 };
  if (m === 'plane') return { s: 0.03 + load * 0.12, w: 0.06 + load * 0.24, gap: load > 0.1 ? 240 - load * 90 : 0 };
  return { s: 0, w: 0, gap: 0 };
}
