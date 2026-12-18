export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise(seed) {
  const r = rng(seed), perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const p = new Uint8Array(512); for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const gx = [1, -1, 1, -1, 1, -1, 0, 0], gy = [1, 1, -1, -1, 0, 0, 1, -1];
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  return (x, y) => {
    const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G2;
    const x0 = x - (i - t), y0 = y - (j - t), i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255; let n = 0, q, g;
    q = 0.5 - x0 * x0 - y0 * y0; if (q > 0) { g = p[ii + p[jj]] & 7; q *= q; n += q * q * (gx[g] * x0 + gy[g] * y0); }
    q = 0.5 - x1 * x1 - y1 * y1; if (q > 0) { g = p[ii + i1 + p[jj + j1]] & 7; q *= q; n += q * q * (gx[g] * x1 + gy[g] * y1); }
    q = 0.5 - x2 * x2 - y2 * y2; if (q > 0) { g = p[ii + 1 + p[jj + 1]] & 7; q *= q; n += q * q * (gx[g] * x2 + gy[g] * y2); }
    return 70 * n;
  };
}

export const nz = makeNoise(1337), nz2 = makeNoise(4242);
export const fbm = (x, z, o) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < o; i++) { s += nz(x * f, z * f) * a; t += a; a *= 0.5; f *= 2.03; } return s / t; };
export const ridged = (x, z, o) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(nz2(x * f, z * f)); s += v * v * a; t += a; a *= 0.42; f *= 2.1; } return s / t; };
