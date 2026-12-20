// What the wanderer is looking at: E (talk, ride, drive, sit, open, buy) only works on things in the half of the
// world in front of the camera, 180 degrees, not on something behind you. Set each frame by main.js.
export const view = { x: 0, z: 0, fx: 0, fz: -1 };
export function setView(px, pz, fx, fz) { const l = Math.hypot(fx, fz) || 1; view.x = px; view.z = pz; view.fx = fx / l; view.fz = fz / l; }
// (right beside you, within half a metre, counts whichever way you face: you are touching it)
export function inView(x, z) { const dx = x - view.x, dz = z - view.z, d = Math.hypot(dx, dz); return d < 0.5 || (dx * view.fx + dz * view.fz) / d >= 0; }
