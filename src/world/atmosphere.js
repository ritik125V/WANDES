// A physically based sky (realism step 1). Sunlight scattering in the air, after Nishita and Hillaire: Rayleigh
// scattering by the air itself (the blue, and the reds of a low sun), Mie scattering by haze (the white glow round
// the sun, the pale horizon), and ozone absorption (the deep blue of twilight). Done on the processor into small
// tables, only when the sun moves:
//   - transmittance: how much sunlight gets through the air from a height, at an angle (once, at the start)
//   - sky view: the sky's colour in each direction around the viewer, by direction from the sun (64 x 48),
//     drawn by the sky dome (sky.js) and read for the haze (fog) and the sun's own colour
// The viewer stands at the hills' real height, about 2 km up, so the sky is a little darker blue than at sea level.
import * as THREE from 'three';

const RE = 6360e3, RA = 6420e3, HR = 8000, HM = 1200, H0 = 2000;
const BR = [5.802e-6, 13.558e-6, 33.1e-6];   // Rayleigh scattering (per metre, r g b)
const BOZ = [0.65e-6, 1.881e-6, 0.085e-6];   // ozone absorption
const G = 0.8;                                // haze phase: mostly forward
let BM = 3.996e-6 * 2.2, BME = BM * 1.11;     // haze scattering and extinction (a hill valley is hazier than the standard air)
const SUN = 20;                               // sunlight above the air (arbitrary units, scaled into the game's in sky.js)

/* ---------- transmittance table: height (0..60 km, square-root spaced) x cos(angle from the zenith) ---------- */
const TH = 48, TM = 64, TR = new Float32Array(TH * TM * 3);
const density = h => [Math.exp(-h / HR), Math.exp(-h / HM), Math.max(0, 1 - Math.abs(h - 25000) / 15000)];
function rayTop(r, mu) { const d = r * r * (mu * mu - 1) + RA * RA; return -r * mu + Math.sqrt(Math.max(0, d)); }
function rayGround(r, mu) { const d = r * r * (mu * mu - 1) + RE * RE; return mu < 0 && d >= 0 ? -r * mu - Math.sqrt(d) : -1; }
function buildTransmittance() {
  for (let i = 0; i < TH; i++) {
    const h = (i / (TH - 1)) ** 2 * 60000, r = RE + h;
    for (let j = 0; j < TM; j++) {
      const mu = j / (TM - 1) * 2 - 1, o = (i * TM + j) * 3;
      if (rayGround(r, mu) > 0) { TR[o] = TR[o + 1] = TR[o + 2] = 0; continue; }
      const L = rayTop(r, mu), N = 32, ds = L / N; let dr = 0, dm = 0, dz = 0;
      for (let k = 0; k < N; k++) {
        const t = (k + 0.5) * ds, hh = Math.sqrt(r * r + t * t + 2 * r * t * mu) - RE, [a, b, c] = density(hh);
        dr += a * ds; dm += b * ds; dz += c * ds;
      }
      for (let ch = 0; ch < 3; ch++) TR[o + ch] = Math.exp(-(BR[ch] * dr + BME * dm + BOZ[ch] * dz));
    }
  }
}
// transmittance from height h (m) toward a direction mu (cos from the zenith), into out[3]
function trans(h, mu, out) {
  const fi = Math.sqrt(Math.min(1, Math.max(0, h / 60000))) * (TH - 1), fj = (Math.min(1, Math.max(-1, mu)) + 1) / 2 * (TM - 1);
  const i0 = Math.min(TH - 2, fi | 0), j0 = Math.min(TM - 2, fj | 0), a = fi - i0, b = fj - j0;
  for (let ch = 0; ch < 3; ch++) {
    const v00 = TR[(i0 * TM + j0) * 3 + ch], v01 = TR[(i0 * TM + j0 + 1) * 3 + ch], v10 = TR[((i0 + 1) * TM + j0) * 3 + ch], v11 = TR[((i0 + 1) * TM + j0 + 1) * 3 + ch];
    out[ch] = (v00 * (1 - b) + v01 * b) * (1 - a) + (v10 * (1 - b) + v11 * b) * a;
  }
  return out;
}

/* ---------- the sky view: u = angle from the sun's bearing (0 toward it .. 1 away), v = elevation ---------- */
// v: 0 straight down, 0.5 the horizon, 1 straight up; square-root spaced so the horizon, where colour changes
// fastest, gets most of the rows. The same mapping is in the sky dome's shader (sky.js)
export const SVW = 48, SVH = 40;
const SV = new Float32Array(SVW * SVH * 4);
export const skyView = new THREE.DataTexture(new Uint16Array(SVW * SVH * 4), SVW, SVH, THREE.RGBAFormat, THREE.HalfFloatType);
skyView.magFilter = skyView.minFilter = THREE.LinearFilter; skyView.wrapS = skyView.wrapT = THREE.ClampToEdgeWrapping;
skyView.colorSpace = THREE.LinearSRGBColorSpace;
const elOf = v => { const s = v * 2 - 1; return Math.sign(s) * s * s * Math.PI / 2; };
export const atmo = { sunT: new THREE.Color(1, 1, 1), sunEl: 99, haze: 1, ready: false };
const _t = new Float32Array(3);

function phaseR(c) { return 3 / (16 * Math.PI) * (1 + c * c); }
function phaseM(c) { const g2 = G * G; return 3 / (8 * Math.PI) * ((1 - g2) * (1 + c * c)) / ((2 + g2) * Math.pow(1 + g2 - 2 * G * c, 1.5)); }

// the sky's colour looking along (dx, dy, dz) with the sun along (sx, sy, sz); into out[3]
function scatter(dx, dy, dz, sx, sy, sz, out) {
  const r0 = RE + H0, mu = dy;
  const g = rayGround(r0, mu), L = Math.min(g > 0 ? g : 1e12, rayTop(r0, mu), 400e3);
  const N = 14, cth = dx * sx + dy * sy + dz * sz, pr = phaseR(cth), pm = phaseM(cth);
  const ms = 0.12 * Math.max(0, Math.min(1, sy * 4 + 0.35));   // (a rough share of light scattered more than once)
  const kr = pr, km = pm, mr = ms * 0.08, mm = ms * 0.02;
  let ar = 0, ag = 0, ab = 0, odr = 0, odm = 0, odz = 0, tPrev = 0;
  for (let k = 0; k < N; k++) {
    const q = (k + 1) / N, t = L * q * q, ds = t - tPrev, tm = (t + tPrev) / 2; tPrev = t;   // (finer steps near the viewer)
    const px = dx * tm, py = r0 + dy * tm, pz = dz * tm, r = Math.sqrt(px * px + py * py + pz * pz), h = r - RE;
    const dR = Math.exp(-h / HR), dM = Math.exp(-h / HM), dZ = Math.max(0, 1 - Math.abs(h - 25000) / 15000);
    odr += dR * ds; odm += dM * ds; odz += dZ * ds;
    trans(h, (px * sx + py * sy + pz * sz) / r, _t);
    const e = BME * odm, sR = BR[0] * dR, sG = BR[1] * dR, sB = BR[2] * dR, sM = BM * dM;
    ar += (sR * (kr * _t[0] + mr) + sM * (km * _t[0] + mm)) * Math.exp(-(BR[0] * odr + e + BOZ[0] * odz)) * ds;
    ag += (sG * (kr * _t[1] + mr) + sM * (km * _t[1] + mm)) * Math.exp(-(BR[1] * odr + e + BOZ[1] * odz)) * ds;
    ab += (sB * (kr * _t[2] + mr) + sM * (km * _t[2] + mm)) * Math.exp(-(BR[2] * odr + e + BOZ[2] * odz)) * ds;
  }
  out[0] = ar * SUN; out[1] = ag * SUN; out[2] = ab * SUN;
  return out;
}

const _o = [0, 0, 0];
// A rebuild runs a few rows per frame (about 1 ms each) into a second table, then swaps it in, so a moving sun
// never stalls a frame. `now` (the start, a jump in time) does it all at once.
const SVN = new Float32Array(SVW * SVH * 4);
const job = { on: false, row: 0, sy: 0, sc: 0, el: 0 };
export function updateAtmosphere(sunEl, haze = 1, now = false) {
  if (!atmo.ready) { buildTransmittance(); atmo.ready = true; now = true; }
  const target = job.on ? job.el : atmo.sunEl;
  if (!now && Math.abs(sunEl - target) < 0.0015 && Math.abs(haze - atmo.haze) < 0.02) return false;
  if (Math.abs(haze - atmo.haze) >= 0.02) { atmo.haze = haze; BM = 3.996e-6 * 2.2 * haze; BME = BM * 1.11; buildTransmittance(); }
  Object.assign(job, { on: true, row: 0, el: sunEl, sy: Math.sin(sunEl), sc: Math.cos(sunEl) });   // (the sun at bearing 0: along +x)
  if (now) stepAtmosphere(SVH);
  return true;
}
// each frame: a few more rows of the table being rebuilt
export function stepAtmosphere(rows = 6) {
  if (!job.on) return false;
  const end = Math.min(SVH, job.row + rows);
  for (let j = job.row; j < end; j++) {
    const el = elOf((j + 0.5) / SVH), cy = Math.cos(el), dy = Math.sin(el);
    for (let i = 0; i < SVW; i++) {
      const az = (i + 0.5) / SVW * Math.PI;
      scatter(cy * Math.cos(az), dy, cy * Math.sin(az), job.sc, job.sy, 0, _o);
      const o = (j * SVW + i) * 4; SVN[o] = _o[0]; SVN[o + 1] = _o[1]; SVN[o + 2] = _o[2]; SVN[o + 3] = 1;
    }
  }
  job.row = end;
  if (end < SVH) return false;
  job.on = false; SV.set(SVN); atmo.sunEl = job.el;
  const d = skyView.image.data; for (let k = 0; k < SV.length; k++) d[k] = THREE.DataUtils.toHalfFloat(SV[k]);
  skyView.needsUpdate = true;
  trans(H0, job.sy, _t); atmo.sunT.setRGB(_t[0], _t[1], _t[2]);
  atmo.version = (atmo.version || 0) + 1;
  return true;
}
// the sky's colour at elevation el (radians), bearing az from the sun (0..PI), into a Color (bilinear in the table)
export function skyAt(el, az, c = new THREE.Color()) {
  const v = 0.5 + 0.5 * Math.sign(el) * Math.sqrt(Math.min(1, Math.abs(el) / (Math.PI / 2)));
  const fx = Math.min(SVW - 1.001, Math.max(0, Math.abs(az) / Math.PI * SVW - 0.5)), fy = Math.min(SVH - 1.001, Math.max(0, v * SVH - 0.5));
  const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, o = (jj, ii) => (jj * SVW + ii) * 4;
  const s = ch => (SV[o(j, i) + ch] * (1 - a) + SV[o(j, i + 1) + ch] * a) * (1 - b) + (SV[o(j + 1, i) + ch] * (1 - a) + SV[o(j + 1, i + 1) + ch] * a) * b;
  return c.setRGB(s(0), s(1), s(2));
}
// the same mapping, for the dome's shader
export const SKYVIEW_GLSL = `
uniform sampler2D tSkyView;
vec3 skyView(vec3 dir, vec3 sunDir) {
  float el = asin(clamp(dir.y, -1.0, 1.0));
  vec2 dh = normalize(dir.xz + 1e-6), sh = normalize(sunDir.xz + 1e-6);
  float az = acos(clamp(dot(dh, sh), -1.0, 1.0));
  float v = 0.5 + 0.5 * sign(el) * sqrt(min(1.0, abs(el) / 1.5707963));
  return texture2D(tSkyView, vec2(az / 3.14159265, v)).rgb;
}`;
