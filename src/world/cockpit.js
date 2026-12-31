// The dials before you when you look out of an aeroplane's own seat: speed, the horizon, height, the engine, the compass. One small picture on a
// board, drawn anew some fifteen times a second, and there only while you sit behind it.
import * as THREE from 'three';
let mesh = null, g = null, tex = null, next = 0; const W = 640, H = 176, R = 56, X = [66, 193, 320, 447, 574], Y = 84;
function make() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.6 }), black = new THREE.MeshStandardMaterial({ color: '#17130f', roughness: 0.85 });
  mesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.02), [black, black, black, black, black, m]); mesh.name = 'dials'; mesh.rotation.x = 0.3; mesh.receiveShadow = true;
}
const face = (x, name) => { g.fillStyle = '#0c0c0b'; g.beginPath(); g.arc(x, Y, R, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#8b8270'; g.stroke(); g.fillStyle = '#cfc7ae'; g.font = '600 13px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.fillText(name, x, Y + 34); };
const ticks = (x, n, a0, a1, says) => { g.strokeStyle = g.fillStyle = '#efe8d0'; g.lineWidth = 2; g.font = '600 14px "Barlow Condensed", sans-serif'; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.sin(a), s = -Math.cos(a); g.beginPath(); g.moveTo(x + c * 50, Y + s * 50); g.lineTo(x + c * 43, Y + s * 43); g.stroke(); const t = says(i); if (t !== '') g.fillText(t, x + c * 33, Y + s * 33 + 5); } };
const hand = (x, a, l = 40, w = 3.5, col = '#f6efd8') => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - Math.sin(a) * 9, Y + Math.cos(a) * 9); g.lineTo(x + Math.sin(a) * l, Y - Math.cos(a) * l); g.stroke(); g.fillStyle = '#2a2622'; g.beginPath(); g.arc(x, Y, 5, 0, 7); g.fill(); };
const SW = 2.3;
/** j: the aeroplane you look out of, or null */
export function updateCockpit(dt, j) {
  if (!j) { if (mesh?.parent) mesh.removeFromParent(); return; } if (!mesh) make();
  if (mesh.parent !== j.body) { j.body.add(mesh); const s = j.K.seat; mesh.position.set(s[0], s[1] + 0.71, s[2] + 0.37); mesh.scale.setScalar(0.54); next = 0; } if ((next -= dt) > 0) return; next = 1 / 15;
  const S = j.S, k = S.speed * 3.6, top = Math.ceil((j.K.top || 70) * 3.6 * 1.25 / 60) * 60, dead = j.dead || !j.on;
  g.fillStyle = '#2b241d'; g.fillRect(0, 0, W, H); g.fillStyle = '#3a3128'; for (let i = 0; i < 9; i++) g.fillRect(0, i * 21, W, 1); g.textAlign = 'center';
  face(X[0], 'KM/H'); ticks(X[0], 6, -SW, SW, i => i % 2 ? '' : Math.round(top * i / 6)); hand(X[0], -SW + 2 * SW * Math.min(1, k / top));
  // the horizon: it stays level while you do not
  const x = X[1]; g.save(); g.beginPath(); g.arc(x, Y, R, 0, 7); g.clip(); g.translate(x, Y); g.rotate(S.roll || 0); const p = Math.max(-46, Math.min(46, (S.pitch || 0) * 70)); g.fillStyle = '#4f7fa3'; g.fillRect(-90, -120, 180, 120 + p); g.fillStyle = '#6b4a2c'; g.fillRect(-90, p, 180, 120); g.strokeStyle = '#efe8d0'; g.lineWidth = 2; g.beginPath(); g.moveTo(-90, p); g.lineTo(90, p); g.stroke(); g.restore();
  g.lineWidth = 5; g.strokeStyle = '#8b8270'; g.beginPath(); g.arc(x, Y, R, 0, 7); g.stroke(); g.strokeStyle = '#f0a12e'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 30, Y); g.lineTo(x - 10, Y); g.lineTo(x, Y + 8); g.lineTo(x + 10, Y); g.lineTo(x + 30, Y); g.stroke();
  face(X[2], ''); g.fillStyle = '#cfc7ae'; g.fillText('M', X[2], Y - 14); ticks(X[2], 10, 0, Math.PI * 2, i => i === 10 || i % 2 ? '' : i * 10); const h = Math.max(0, j.alt); hand(X[2], h / 1000 * Math.PI * 2, 24, 5); hand(X[2], h % 100 / 100 * Math.PI * 2);
  face(X[3], 'ENGINE'); ticks(X[3], 5, -SW, SW, i => i * 5); hand(X[3], -SW + 2 * SW * (dead ? 0 : 0.24 + 0.62 * (S.thr || 0) + Math.random() * 0.008));
  face(X[4], ''); g.save(); g.translate(X[4], Y); g.rotate(S.yaw - Math.PI); g.fillStyle = '#efe8d0'; g.font = '700 17px "Barlow Condensed", sans-serif'; for (const [a, t] of [[0, 'N'], [Math.PI / 2, 'E'], [Math.PI, 'S'], [-Math.PI / 2, 'W']]) { g.save(); g.rotate(a); g.fillText(t, 0, -31); g.restore(); } g.restore(); g.fillStyle = '#d8402f'; g.beginPath(); g.moveTo(X[4], Y - 50); g.lineTo(X[4] - 6, Y - 60); g.lineTo(X[4] + 6, Y - 60); g.fill(); hand(X[4], 0, 12, 3);
  tex.needsUpdate = true;
}
