// The pictures the blasts are drawn with (src/world/smoke.js): simulated fire and smoke, CC0, by Unity Labs (unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks).
//   node scripts/army/blast.mjs <folder with Explosion02HD, Explosion00, Cloud01, WispySmoke01 unpacked in it>
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
const dir = process.argv[2], out = 'public/assets/world/fx/';
const raw = (n, c, w) => sharp(execFileSync('ffmpeg', ['-v', 'quiet', '-i', `${dir}/${n}/${n}_${c}x${c}.tga`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 }), { raw: { width: w, height: w, channels: 4 } });
await raw('Explosion02HD', 5, 2048).resize(1600, 1600).webp({ quality: 80, alphaQuality: 80 }).toFile(out + 'blast_a.webp');
await raw('Explosion00', 5, 1024).webp({ quality: 84, alphaQuality: 84 }).toFile(out + 'blast_b.webp');
// sixteen puffs to choose from: twelve thick, four thin
const pick = []; for (let i = 0; i < 16; i++) { const thin = i % 4 === 3, n = thin ? 'WispySmoke01' : 'Cloud01', f = (i * 5 + 1) % 64; pick.push({ input: await raw(n, 8, 1024).extract({ left: f % 8 * 128, top: (f >> 3) * 128, width: 128, height: 128 }).resize(256, 256, { kernel: 'lanczos3' }).png().toBuffer(), left: i % 4 * 256, top: (i >> 2) * 256 }); }
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(pick).webp({ quality: 82, alphaQuality: 86 }).toFile(out + 'smoke.webp');
