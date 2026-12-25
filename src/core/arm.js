// The measuring part of the camera's arm (camera.js), on its own so it can be tested without a world.
export const BALL = 0.22, STEP = 0.2;
// How far along the line from (x, y, z) in direction (dx, dy, dz) the ball gets, up to L. solid(x, y, z, r) -> bool
export function sweep(x, y, z, dx, dy, dz, L, solid) {
  for (let s = STEP; ; s += STEP) {
    const d = Math.min(s, L), r = Math.min(BALL, 0.06 + d * 0.3);   // (thin at the head: standing with the back to a wall is not "inside" it)
    if (solid(x + dx * d, y + dy * d, z + dz * d, r)) return Math.max(0, d - STEP);
    if (d >= L) return L;
  }
}
// The least pitch that keeps the arm over the ground between the head and the camera: up over a slope behind you,
// rather than pulled in against it
export function overGround(x, y, z, sx, sz, pitch, L, ground) {
  let need = pitch;
  for (let s = 0.8; s <= L; s += 0.8) { const c = Math.cos(need) * s, g = ground(x + sx * c, z + sz * c) + 0.35 - y; if (g > Math.sin(need) * s) need = Math.atan2(g, c); }
  return Math.min(need, 1.35);
}
