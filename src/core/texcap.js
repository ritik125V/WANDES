// Pictures no larger than the preset can show. The files are made for High and up (1024 and 2048); on a small canvas the first
// mip or two are never read, yet they were three quarters of the memory of every picture on Lowest. After loading, one picture at
// a time, a smaller copy is made off the main thread and the large one is let go of. (Changing the ground's detail reloads the
// game, so nobody needs the large ones back.) Only pictures from files: nothing painted, written to, or drawn into.
const COLOUR = new Set(['map', 'alphaMap', 'emissiveMap']);
let busy = false, known = -1; const done = new WeakSet();
const RELIEF = new Set(['normalMap', 'bumpMap']);
/** the longest side by preset: [colour, relief, the rest (roughness, metal, hollows: nobody sees those pictures themselves)] */
export const texLimit = Q => Q.ground >= 2 ? [4096, 4096, 512] : Q.lowest ? [512, 512, 256] : Q.ground === 0 ? [1024, 512, 512] : [1024, 1024, 512];
/** now and then: looks only when there are new textures on the graphics chip */
export async function capTextures(scene, renderer, limit) {
  const n = renderer.info.memory.textures; if (!limit || busy || n === known) return 0; known = n; busy = true; let k = 0;
  try {
    const jobs = new Map();   // source -> the textures that use it, and how large it may be
    scene.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) for (const key in m) {
      const t = m[key]; if (!t?.isTexture || t.isRenderTargetTexture || t.isDataTexture || t.isCompressedTexture || t.isCanvasTexture || t.isVideoTexture || t.isDataArrayTexture || t.isCubeTexture) continue;
      const im = t.image; if (!im || !((typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || im instanceof HTMLImageElement) || !im.width || done.has(t.source)) continue;
      let j = jobs.get(t.source); if (!j) jobs.set(t.source, j = { uses: new Set(), max: 0 }); j.uses.add(t); j.max = Math.max(j.max, limit[COLOUR.has(key) ? 0 : RELIEF.has(key) ? 1 : 2], o.isSkinnedMesh && COLOUR.has(key) && o.parent?.name === 'character' ? 1024 : 0);
    } });
    for (const [source, j] of jobs) {
      done.add(source); const im = source.data, big = Math.max(im.width, im.height); if (big <= j.max) continue; const r = j.max / big, bitmap = im instanceof ImageBitmap, flip = !bitmap && [...j.uses][0].flipY;
      let small; try { small = await createImageBitmap(im, { resizeWidth: Math.max(1, Math.round(im.width * r)), resizeHeight: Math.max(1, Math.round(im.height * r)), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: flip ? 'flipY' : 'from-image' }); } catch { continue; }
      if (source.data !== im) { small.close(); continue; }   // (somebody has put another picture there meanwhile)
      for (const t of j.uses) t.dispose(); source.data = small; for (const t of j.uses) t.needsUpdate = true; if (bitmap) im.close(); k++;
      await new Promise(r => requestAnimationFrame(r));   // (one a frame: each is sent to the chip anew)
    }
  } finally { busy = false; known = k ? -1 : known; }
  return k;
}
