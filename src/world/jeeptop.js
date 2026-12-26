// The covered jeeps' roof: canvas over steel bows, from the top of the windscreen back to the tail, the rear quarters and the
// back closed in with clear windows, the front sides open. Measured to the jeep's own model (jeeps.js: +z forward, y up).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const EYE = -0.02, REAR = -1.6, SIDE = 0.735, SILL = 0.9;   // the windscreen's top edge, the tail, half the width, the top of the tub's side
const crown = z => { const k = Math.min(1, (EYE - z) / 0.42), e = Math.max(0, (-1.25 - z) / 0.35); return 1.545 + 0.255 * Math.sin(k * Math.PI / 2) - 0.07 * e * e; };   // (rises behind the glass: heads go under it)
const eave = z => crown(z) - 0.2 - 0.03 * Math.min(1, (EYE - z) / 0.4);
// across, from one eave over to the other: a flat top with rounded shoulders, sagging a little between the bows
function skin(inset = 0) {
  const Z = 26, X = 22, P = [], U = [], I = [];
  for (let i = 0; i <= Z; i++) {
    const z = EYE + 0.03 + (REAR - EYE - 0.03) * i / Z, H = crown(z), E = eave(z), sag = 0.014 * Math.sin(Math.max(0, (z + 0.02) / -0.52) * Math.PI) ** 2;
    for (let k = 0; k <= X; k++) { const a = k / X * 2 - 1, s = Math.sign(a), t = Math.abs(a), r = 0.13; let x, y; if (t < 0.74) { x = t / 0.74 * (SIDE - r); y = H - sag * (1 - (t / 0.74) ** 2) - 0.02 * (t / 0.74) ** 2; } else if (t < 0.92) { const q = (t - 0.74) / 0.18 * Math.PI / 2; x = SIDE - r + Math.sin(q) * r; y = H - 0.02 - r + Math.cos(q) * r; } else { x = SIDE; y = H - 0.02 - r + (E - H + 0.02 + r) * (t - 0.92) / 0.08; } P.push(s * (x - inset), y - inset, z); U.push(k / X * 3, z * 2); }
  }
  for (let i = 0; i < Z; i++) for (let k = 0; k < X; k++) { const a = i * (X + 1) + k, b = a + X + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const round = (S, x0, y0, x1, y1, r) => { S.moveTo(x0 + r, y0); S.lineTo(x1 - r, y0); S.quadraticCurveTo(x1, y0, x1, y0 + r); S.lineTo(x1, y1 - r); S.quadraticCurveTo(x1, y1, x1 - r, y1); S.lineTo(x0 + r, y1); S.quadraticCurveTo(x0, y1, x0, y1 - r); S.lineTo(x0, y0 + r); S.quadraticCurveTo(x0, y0, x0 + r, y0); return S; };
const flat = S => { const g = new THREE.ExtrudeGeometry(S, { depth: 0.012, bevelEnabled: false, curveSegments: 6 }); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * 2); return g; };
const tube = (pts, r = 0.013) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.15), 18, r, 7);
const join = l => mergeGeometries(l.map(g => { const o = g.index ? g.toNonIndexed() : g; for (const k in o.attributes) if (!/^(position|normal|uv)$/.test(k)) o.deleteAttribute(k); return o; }));

function weave() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#ddd8cc'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) { x.fillStyle = `rgba(70,60,40,${0.05 + (i * 7 % 5) * 0.012})`; x.fillRect(i, 0, 1, 256); x.fillRect(0, i, 256, 1); }
  for (let i = 0; i < 90; i++) { const r = 6 + (i * 37 % 40), g = x.createRadialGradient(i * 97 % 256, i * 53 % 256, 0, i * 97 % 256, i * 53 % 256, r); g.addColorStop(0, `rgba(${i % 3 ? '80,66,44' : '250,244,228'},.09)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  x.strokeStyle = 'rgba(60,50,34,.55)'; x.lineWidth = 1.2; x.setLineDash([5, 3]); for (const v of [4, 12]) { x.beginPath(); x.moveTo(0, v); x.lineTo(256, v); x.stroke(); }   // (the seams' double stitching)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let geo = null, map = null, steel = null, clear = null;
/** the roof, in the jeep's own space; colour: the canvas's */
export function coveredTop(color) {
  if (!geo) {
    const cloth = [skin()], glass = [], panes = [];
    for (const s of [1, -1]) {   // the rear quarters: down to the tub, a window in each
      const S = new THREE.Shape(); S.moveTo(REAR, SILL); S.lineTo(-0.74, SILL); S.lineTo(-0.72, eave(-0.72) + 0.02); S.lineTo(REAR, eave(REAR) + 0.02); S.closePath(); S.holes.push(round(new THREE.Path(), -1.45, 1.08, -0.86, 1.46, 0.06));
      const g = flat(S); g.rotateY(-Math.PI / 2); g.translate(s * SIDE + 0.006, 0, 0); cloth.push(g); const w = new THREE.ShapeGeometry(round(new THREE.Shape(), -1.46, 1.07, -0.85, 1.47, 0.06)); w.rotateY(-Math.PI / 2); w.translate(s * SIDE, 0, 0); panes.push(w);
    }
    { const S = new THREE.Shape(), H = crown(REAR), r = 0.13; S.moveTo(-SIDE, SILL - 0.02); S.lineTo(SIDE, SILL - 0.02); S.lineTo(SIDE, H - 0.02 - r); S.quadraticCurveTo(SIDE, H - 0.02, SIDE - r, H - 0.02); S.quadraticCurveTo(0, H + 0.02, r - SIDE, H - 0.02); S.quadraticCurveTo(-SIDE, H - 0.02, -SIDE, H - 0.02 - r); S.closePath(); S.holes.push(round(new THREE.Path(), -0.42, 1.36, 0.42, 1.58, 0.05)); const g = flat(S); g.translate(0, 0, REAR - 0.006); cloth.push(g); const w = new THREE.ShapeGeometry(round(new THREE.Shape(), -0.43, 1.35, 0.43, 1.59, 0.05)); w.translate(0, 0, REAR); panes.push(w); }
    // the bows under it, the rail along each side, the posts, and the straps that hold the cloth to the tub
    for (const z of [-0.3, -0.74, -1.18, -1.56]) { const H = crown(z) - 0.026, x = SIDE - 0.02, low = z < -0.7 ? SILL - 0.05 : eave(z); glass.push(tube([[-x, low, z], [-x, H - 0.15, z], [-x + 0.06, H - 0.04, z], [-x + 0.15, H, z], [0, H + 0.004, z], [x - 0.15, H, z], [x - 0.06, H - 0.04, z], [x, H - 0.15, z], [x, low, z]])); }
    for (const s of [1, -1]) { const x = s * (SIDE - 0.018); glass.push(tube([[x * 0.75, 1.51, EYE - 0.01], [x, eave(-0.3), -0.3], [x, eave(-0.74), -0.74], [x, eave(-1.18), -1.18], [x, eave(-1.56), -1.56]], 0.011)); for (const z of [-0.95, -1.25]) { const b = new THREE.BoxGeometry(0.006, 0.17, 0.026); b.translate(s * (SIDE + 0.013), SILL + 0.03, z); glass.push(b); } }
    { const b = new THREE.BoxGeometry(1.1, 0.035, 0.04); b.translate(0, 1.535, EYE + 0.0); glass.push(b); }
    geo = { cloth: join(cloth), steel: join(glass), pane: join(panes) }; map = weave();
    steel = new THREE.MeshStandardMaterial({ color: '#23241f', roughness: 0.6, metalness: 0.5 }); clear = new THREE.MeshStandardMaterial({ color: '#b9c0b4', roughness: 0.14, metalness: 0, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2 });
  }
  const g = new THREE.Group(); g.name = 'CoveredTop';
  const cloth = new THREE.Mesh(geo.cloth, new THREE.MeshStandardMaterial({ color, map, roughness: 0.96, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 })), fr = new THREE.Mesh(geo.steel, steel), gl = new THREE.Mesh(geo.pane, clear);
  cloth.castShadow = cloth.receiveShadow = fr.castShadow = fr.receiveShadow = true; g.add(cloth, fr, gl); return g;
}
