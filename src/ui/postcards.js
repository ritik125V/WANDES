// Postcards: real frames from the player's own game, kept for the loading screen next time. One is caught at
// good moments only (a while after sitting on a bench, a while after arriving somewhere, in daylight or at
// dusk), at most one every few minutes, and the newest eight are kept (small JPEGs, about 60 KB each).
const KEY = 'wl-postcards', MAX = 8, GAP = 150;   // seconds between catches
let last = -1e9, want = null;

export function loadPostcards() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(p => p && p.img) : []; } catch (e) { return []; } }

// ask for one to be caught `delay` seconds from now (the camera settles, the fade clears); caption: where
export function wantPostcard(t, delay, caption) { if (t - last < GAP) return; want = { at: t + delay, caption }; }
export function cancelPostcard() { want = null; }

// called right after the frame is drawn (a WebGL canvas can only be read in the same task as its drawing)
export function catchPostcard(canvas, t, ok) {
  if (!want || t < want.at) return;
  const w = want; want = null;
  if (!ok) return;
  last = t;
  try {
    const W = 960, H = Math.round(W * canvas.height / canvas.width), c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(canvas, 0, 0, W, H);
    const img = c.toDataURL('image/jpeg', 0.72);
    if (img.length < 20000) return;   // (a black or blank frame)
    const all = loadPostcards(); all.unshift({ img, caption: w.caption, at: Date.now() });
    while (all.length) { try { localStorage.setItem(KEY, JSON.stringify(all.slice(0, MAX))); break; } catch (e) { all.pop(); if (all.length < 2) break; } }
  } catch (e) { /* storage full or the canvas could not be read */ }
}
