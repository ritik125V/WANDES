// The worn surfaces of the fort and the marble of the banks, out of photographs (Poly Haven, CC0), made so that the colour given with a part is the colour it has:
// painted iron and poured concrete lose most of their own colour and keep their rust, streaks and stains; each is brought to the same brightness.
//   node scripts/army/surfaces.mjs <folder with <name>_a.jpg, <name>_n.jpg>
import sharp from 'sharp';
const dir = process.argv[2], out = 'public/assets/town/', N = 1024, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const px = async f => (await sharp(`${dir}/${f}.jpg`).resize(N, N).removeAlpha().raw().toBuffer()), lin = v => (v / 255) ** 2.2, L = (d, i) => lin(d[i]) * 0.3 + lin(d[i + 1]) * 0.59 + lin(d[i + 2]) * 0.11;
async function make(name, src, grey, want, more) {
  const d = await px(src + '_a'), o = new Float32Array(d.length); let s = 0; for (let i = 0; i < d.length; i += 3) { const l = L(d, i); for (let c = 0; c < 3; c++) o[i + c] = l * grey + lin(d[i + c]) * (1 - grey); s += l; } const k = want / (s / (N * N)); for (let i = 0; i < o.length; i++) o[i] *= k;
  if (more) await more(o, d); const b = Buffer.alloc(o.length); for (let i = 0; i < o.length; i++) b[i] = Math.min(255, Math.max(0, o[i]) ** (1 / 2.2) * 255); await sharp(b, { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 82 }).toFile(out + name + '_a.jpg'); await sharp(`${dir}/${src}_n.jpg`).resize(512, 512).jpeg({ quality: 82 }).toFile(out + name + '_n.jpg');
}
const rust = (o, i, k, a = [0.16, 0.07, 0.03]) => { for (let c = 0; c < 3; c++) o[i + c] += (a[c] - o[i + c]) * k; };
// (corrugated sheets: the streaks run down the ribs, as on the painted iron beside it)
await make('sheet', 'corrugated_iron_02', 0.9, 0.42, async o => { const r = await px('rusty_painted_metal_a'); for (let i = 0; i < o.length; i += 3) { const red = lin(r[i]), k = 1 - sm(0.05, 0.16, red); rust(o, i, k * 0.62); } });
await make('oldconc', 'concrete_wall_006', 0.72, 0.4);
await make('apron', 'damaged_concrete_floor', 0.8, 0.36);
await make('plate', 'green_metal_rust', 1, 0.42, async (o, d) => { for (let i = 0; i < o.length; i += 3) rust(o, i, sm(0.0, 0.06, lin(d[i]) - lin(d[i + 1]) * 0.72) * 0.9, [0.24, 0.11, 0.04]); });
await make('marble', 'marble_01', 0.55, 0.62);
await make('terrazzo', 'terrazzo_tiles', 0.78, 0.5);
