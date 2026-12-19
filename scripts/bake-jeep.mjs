// The old jeep: "Willy Jeep" by Ranger_08 (https://sketchfab.com/AnilkumarG), CC-BY-4.0, downloaded from
// https://sketchfab.com/3d-models/willy-jeep-b635f6d5a7a045cf9bae3cc71952cd23 (glTF) into downloads/willy_jeep.zip.
// Baked for the game: geometry simplified (it is ~300k triangles), textures down to 1024 px WebP, meshopt
// compressed; the node names (Body, Front_LH, Rear_RH, ...) are kept, the wheels are found by them.
//   node scripts/bake-jeep.mjs [path/to/willy_jeep.zip]
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ZIP = process.argv[2] || join(ROOT, 'downloads/willy_jeep.zip');
const SRC = join(ROOT, 'assets_src/willy_jeep'), OUT = join(ROOT, 'public/assets/vehicles');
const CLI = join(ROOT, 'node_modules/.bin/gltf-transform');
if (!existsSync(ZIP)) { console.error('no', ZIP, '- download the glTF from the Sketchfab page above'); process.exit(1); }
rmSync(SRC, { recursive: true, force: true }); mkdirSync(SRC, { recursive: true }); mkdirSync(OUT, { recursive: true });
execFileSync('unzip', ['-q', '-o', ZIP, '-d', SRC]);
// the paint: the army's white star and stencilled numbers painted out (olive, a hill jeep now), and a second,
// white coat for the other jeep (the olive taken to cream, the wear, rust and grain kept)
{
  const tex = join(SRC, 'textures/Jeep_baseColor.png');
  const { data, info } = await sharp(tex).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  // a marking is paint much lighter than the paint round it; found in a few passes, each comparing with the
  // paint round about without the markings found so far
  const L = new Float32Array(N); for (let i = 0; i < N; i++) L[i] = (data[i * 3] + data[i * 3 + 1] + data[i * 3 + 2]) / 3;
  let mark = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const mx = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]), mn = Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]); if (mx > 120 && (mx - mn) / mx < 0.25) mark[i] = 1; }   // white and grey paint
  const fillFrom = async (mask, sigma) => {   // a blur of what is kept (the alpha marks where; sharp weighs by it)
    const k = Buffer.alloc(N * 4);
    for (let i = 0; i < N; i++) if (!mask[i]) { k[i * 4] = data[i * 3]; k[i * 4 + 1] = data[i * 3 + 1]; k[i * 4 + 2] = data[i * 3 + 2]; k[i * 4 + 3] = 255; }
    return sharp(k, { raw: { width: W, height: H, channels: 4 } }).blur(sigma).raw().toBuffer();
  };
  for (let pass = 0; pass < 5; pass++) {
    const bg = await fillFrom(mark, 24);
    for (let i = 0; i < N; i++) {
      const a = bg[i * 4 + 3] / 255; if (a < 0.05 || L[i] < 25) continue;
      const bl = (bg[i * 4] + bg[i * 4 + 1] + bg[i * 4 + 2]) / 3, mx = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]), mn = Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
      if (L[i] > bl * 1.28 + 6 && (mx - mn) / mx < 0.5) mark[i] = 1;
    }
  }
  const grow = new Uint8Array(N);   // a little beyond the stencil's edge
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mark[y * W + x]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) grow[Y * W + X] = 1;
  }
  // filled from the edge inward, the reach widening each time, until none is left
  const olive = Buffer.from(data), left = Uint8Array.from(grow);
  for (const sigma of [6, 12, 24, 48, 96]) {
    const k = Buffer.alloc(N * 4);
    for (let i = 0; i < N; i++) if (!left[i]) { k[i * 4] = olive[i * 3]; k[i * 4 + 1] = olive[i * 3 + 1]; k[i * 4 + 2] = olive[i * 3 + 2]; k[i * 4 + 3] = 255; }
    const bl = await sharp(k, { raw: { width: W, height: H, channels: 4 } }).blur(sigma).raw().toBuffer();
    for (let i = 0; i < N; i++) if (left[i] && (bl[i * 4 + 3] > 40 || sigma === 96)) { for (let c = 0; c < 3; c++) olive[i * 3 + c] = bl[i * 4 + c]; left[i] = 0; }   // (sharp hands back the colour un-premultiplied)
  }
  await sharp(olive, { raw: { width: W, height: H, channels: 3 } }).png().toFile(tex + '.tmp.png');
  execFileSync('mv', [tex + '.tmp.png', tex]);
  // the white coat
  let sum = 0, n = 0; const paintW = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = olive[i * 3], g = olive[i * 3 + 1], b = olive[i * 3 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (mx < 20 || d < 6) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
    const w = Math.max(0, Math.min(1, (h - 38) / 8)) * Math.max(0, Math.min(1, (100 - h) / 10)) * Math.min(1, (d / mx - 0.08) / 0.08);
    if (w > 0) { paintW[i] = w; sum += (r + g + b) / 3 * w; n += w; }
  }
  const mean = sum / Math.max(1, n), CREAM = [228, 224, 212], white = Buffer.from(olive);
  for (let i = 0; i < N; i++) {
    const w = paintW[i]; if (!w) continue;
    const L = (olive[i * 3] + olive[i * 3 + 1] + olive[i * 3 + 2]) / 3, k = Math.max(0.35, Math.min(1.12, 0.55 + 0.45 * L / mean));
    for (let c = 0; c < 3; c++) white[i * 3 + c] = Math.round(olive[i * 3 + c] * (1 - w) + Math.min(255, CREAM[c] * k) * w);
  }
  // the bare metal and rust show less on a white coat kept up by its owner: halfway to a dusty grey
  for (let i = 0; i < N; i++) {
    if (paintW[i] > 0.5) continue;
    const r = white[i * 3], g = white[i * 3 + 1], b = white[i * 3 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (mx < 40 || d / mx < 0.22) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
    if (h < 8 || h > 40) continue;
    const L = (r + g + b) / 3, t = 0.5;
    white[i * 3] = Math.round(r * (1 - t) + Math.min(255, L * 1.35) * t); white[i * 3 + 1] = Math.round(g * (1 - t) + Math.min(255, L * 1.32) * t); white[i * 3 + 2] = Math.round(b * (1 - t) + Math.min(255, L * 1.25) * t);
  }
  await sharp(white, { raw: { width: W, height: H, channels: 3 } }).resize(1024, 1024).webp({ quality: 88 }).toFile(join(OUT, 'jeep_white.webp'));
  console.log('repainted: marks', mark.reduce((a, b) => a + b, 0), 'paint px', Math.round(n));
}
const out = join(OUT, 'jeep.glb');
execFileSync(CLI, ['optimize', join(SRC, 'scene.gltf'), out,
  '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024',
  '--simplify', 'true', '--simplify-ratio', '0.3', '--simplify-error', '0.0006',
  '--instance', 'false', '--flatten', 'false', '--join', 'false', '--palette', 'false'], { stdio: 'inherit' });
writeFileSync(join(OUT, 'CREDITS.txt'),
  'jeep.glb is based on "Willy Jeep" (https://sketchfab.com/3d-models/willy-jeep-b635f6d5a7a045cf9bae3cc71952cd23)\n' +
  'by Ranger_08 (https://sketchfab.com/AnilkumarG), licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).\n' +
  'Changes: geometry simplified, textures resized and recompressed; recoloured in the game.\n');
console.log('wrote', out, (statSync(out).size / 1e6).toFixed(1), 'MB');
