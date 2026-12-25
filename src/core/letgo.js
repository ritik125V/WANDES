// Leaving the page (a change of quality rebuilds it, so does a lost graphics context): everything big is let go of there
// and then. The browser frees a page's memory when it gets round to it, and the next page was built before it did: about
// 1.3 GB more on Cinematic with each reload, up to 3.7 GB, and the tab was stopped by the browser for want of room.
// Freed by hand: the pictures (ImageBitmap.close), the arrays of the meshes and maps (ArrayBuffer.transfer), the
// graphics card's copies (the context given up).
export let gone = false;

const drop = (a, seen) => {
  const b = a?.buffer; if (!b || seen.has(b) || !(b instanceof ArrayBuffer) || b.detached) return 0;
  seen.add(b); const n = b.byteLength; if (n < 4096) return 0;
  try { b.transfer(0); return n; } catch (e) { return 0; }   // (an older browser: as before)
};
function dropImage(im, seen) {
  if (!im || seen.has(im)) return; seen.add(im);
  if (Array.isArray(im)) { im.forEach(i => dropImage(i, seen)); return; }
  if (im.data) drop(im.data, seen);
  try { if (typeof im.close === 'function') im.close(); else if (typeof OffscreenCanvas !== 'undefined' && im instanceof OffscreenCanvas || im instanceof HTMLCanvasElement) im.width = im.height = 0; } catch (e) { }
}
// everything reachable from the scenes: { bytes } freed of arrays, pictures closed
export function freeAll(roots, extra = []) {
  const seen = new Set(); let bytes = 0;
  const tex = t => { if (!t?.isTexture || seen.has(t)) return; seen.add(t); dropImage(t.image, seen); for (const m of t.mipmaps || []) bytes += drop(m.data, seen); };
  const val = v => { if (v?.isTexture) tex(v); else if (Array.isArray(v)) v.forEach(val); };
  const mat = m => { if (!m || seen.has(m)) return; seen.add(m); for (const k in m) val(m[k]); for (const k in m.uniforms) val(m.uniforms[k]?.value); };
  for (const r of roots) r?.traverse(o => {
    const g = o.geometry; if (g && !seen.has(g)) { seen.add(g); for (const a of [...Object.values(g.attributes || {}), g.index]) bytes += drop(a?.array || a?.data?.array, seen); }
    if (o.instanceMatrix) bytes += drop(o.instanceMatrix.array, seen); if (o.instanceColor) bytes += drop(o.instanceColor.array, seen);
    [].concat(o.material || [], o.customDepthMaterial || [], o.customDistanceMaterial || []).forEach(mat); if (o.skeleton?.boneTexture) tex(o.skeleton.boneTexture);
    val(o.background); val(o.environment);
  });
  extra.forEach(tex); return bytes;
}
export function letGoOnLeave(renderer, roots, extra = () => []) {
  addEventListener('pagehide', () => {
    if (gone) return; gone = true;
    try { freeAll(roots, extra()); } catch (e) { }
    try { renderer.forceContextLoss(); renderer.dispose(); renderer.domElement.width = renderer.domElement.height = 1; } catch (e) { }
  });
  // (come back to by the Back button, from the browser's own cache of pages: there is nothing left in it to show)
  addEventListener('pageshow', e => { if (e.persisted && gone) location.reload(); });
}
// At the start of a page: is the last one still in memory? The browser clears it up when the script memory it counts grows
// enough, and a loading page never gives it a quiet moment. Asking for large blocks and dropping them at once makes it look
// now: they are never written to, so they take no real memory. (3.26 GB to 1.82 GB in about two seconds.)
// Twice: as the page begins (the old one may not be quite gone yet) and once more when it is built, behind the loading screen.
const again = () => { try { return performance.getEntriesByType('navigation')[0].type !== 'navigate' || !!document.referrer; } catch (e) { return false; } };
export async function sweep(built = false, heap = () => performance.memory?.usedJSHeapSize || 0, wait = ms => new Promise(r => setTimeout(r, ms)), left = again) {
  const was = heap(); if (built ? !left() : was < 120 * 1048576) return 0;   // (a page that has only begun has some 20 to 60 MB)
  for (let round = 0; round < (built ? 6 : 4); round++) {
    try { for (let i = 0; i < 6; i++) new ArrayBuffer(64 * 1048576); } catch (e) { return 0; }
    await wait(60); if (heap() < was * 0.6) break;
  }
  return was - heap();
}
