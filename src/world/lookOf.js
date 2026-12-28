// Who looks how: a face, hair, skin and a build by a person's number, always the same (looks.js puts it on them).
const DYES = [null, null, '#0d0a08', '#1a100a', '#2a180d', '#3f2614', '#5a3a1e', '#4a2110', '#6b4a28'], GREY = ['#4c4844', '#74706a', '#9a958d'];
const HAIRY = new Set(['Gardener_Male_01', 'Male_Adult_03', 'Male_Adult_04', 'Male_Adult_15', 'Male_Adult_17', 'Wood_Male_01']);   // (a beard in the scan already)
const DARK = new Set(['Male_Adult_03', 'Male_Adult_12', 'Male_Adult_20', 'Male_Child_02']), OWN_GREY = new Set(['Gardener_Male_01', 'Male_Adult_01']), CAPPED = new Set(['Male_Adult_15', 'Male_Adult_17', 'Male_Adult_20', 'Wood_Male_01', 'Female_Child_02']), BALD = new Set(['Male_Adult_14', 'Male_Adult_01']);
const hash = (s, k) => { let h = (s * 2654435761 + k * 40503 + 977) >>> 0; h = Math.imul(h ^ h >>> 15, 2246822519) >>> 0; h = Math.imul(h ^ h >>> 13, 3266489917) >>> 0; return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** who looks how: pure, the same in every game. @param o { id, g, role, seed, gang } */
export function lookOf({ id = '', g = 'm', role = 'town', seed = 1, gang = null } = {}) {
  let salt = 0; for (let i = 0; i < id.length; i++) salt = (salt * 31 + id.charCodeAt(i)) % 9973; const s = seed * 131 + salt, r = k => hash(s, k), c = k => (r(k) + r(k + 40)) - 1;   // (c: about nought, seldom far off)
  const kid = role === 'child', man = g === 'm', dark = DARK.has(id), age = kid ? 0 : OWN_GREY.has(id) ? 0.85 : gang ? r(1) * 0.6 : role === 'hiker' ? r(1) * 0.55 : r(1), old = Math.max(0, (age - 0.62) / 0.38), k = kid ? 0.45 : 1;
  const tone = dark ? 0.86 + r(2) * 0.34 : 1.05 - r(2) * 0.36, warm = r(3) * (1.05 - tone) * 0.8, skin = [tone, tone * (1 - warm * 0.22), tone * (1 - warm * 0.55)];
  let dye = OWN_GREY.has(id) || CAPPED.has(id) ? null : old > 0.3 ? GREY[Math.min(2, old * 3.2 | 0)] : DYES[r(4) * DYES.length | 0]; if (dark && dye && old <= 0.3) dye = r(5) < 0.5 ? null : DYES[2];
  const b = r(6), beard = !man || kid || HAIRY.has(id) ? 0 : b < 0.34 ? 0 : b < 0.52 ? 1 : b < 0.72 ? 2 : b < 0.88 ? 3 : 4;   // none, two days', a moustache, a short beard, a full one
  return { shape: { nose: c(7) * 5 * k, wide: c(8) * 2.6 * k, hook: c(9) * 2.4 * k, jaw: c(10) * (man ? 6.5 : 4) * k, chin: c(11) * 5 * k, down: c(12) * 5 * k, cheek: c(13) * 4.5 * k, full: (c(14) * 3.5 + Math.max(0, c(20)) * 5) * k, lips: c(15) * 2.4 * k, ears: r(16) * 4.5 * k },   // (millimetres)
    skin, dye, beard, beardCol: old > 0.3 ? GREY[Math.min(2, old * 3.2 | 0)] : dye || (dark ? '#0d0a08' : '#23160d'), lines: kid ? 0 : Math.min(1, Math.max(0, age - 0.38) * 1.7), freckles: tone > 0.95 && !dark && r(17) < 0.3 ? 0.5 + r(18) * 0.5 : 0, brows: kid ? 0 : r(19) * (man ? 0.8 : 0.45),
    stout: kid ? Math.max(0, c(20)) * 0.016 : Math.max(0, c(20)) * 0.062 + old * 0.006, tall: kid ? 0.92 + r(21) * 0.17 : 1 + c(21) * (man ? 0.062 : 0.05) - old * 0.012, glasses: kid ? r(22) < 0.05 : r(22) < 0.05 + old * 0.33 ? (r(23) < 0.65 ? '#2a2420' : '#8c7038') : null, bald: BALD.has(id) };
}
