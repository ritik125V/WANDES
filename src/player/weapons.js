// Guns, as things that are carried: loaded the first time one is asked for, hung on a body at one of its places, or put in the
// hand. How they are held and fired is armed.js and guns.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { takeLods, ownLods } from '../core/lodmesh.js';

export const WEAPONS = { revolver: { name: 'Service revolver', slot: 'holster', hands: 1, file: 'revolver' }, rifle: { name: 'Hunting rifle with telescope', slot: 'back', hands: 2, file: 'rifle' }, shotgun: { name: 'Hammer shotgun', slot: 'back', hands: 2, file: 'shotgun' }, smg: { name: 'Submachine gun', slot: 'back', hands: 2, file: 'smg' } };
// where each place is: the bone, and the gun's stow (or grip) point and its turn, in the body's own axes (y up, z ahead, metres) as it
// stands at rest: so a place fits any body on the Bip01 skeleton, whichever way its bones happen to lie
const PLACES = {
  holster: { bones: ['holster', 'R_Thigh'], from: 'holster', or: 'R_Thigh', at: [-0.003, 0.0, 0.002], point: 'stow', aim: [0, -1, -0.096], up: [0, 0, 1] },
  back: { bones: ['Spine2', 'Spine1'], from: 'Spine2', at: [0.03, 0.0, -0.205], point: 'stow', aim: [0.55, 0.83, 0.0], up: [0, 0, -1] },
  // (from the wrist to the knuckles; the barrel lies along the fingers' curl, across the palm)
  hand: { bones: ['R_Hand'], from: 'R_Hand', at: [0, 0, 0], point: 'grip', hand: true },
};
// what they are made of, drawn from where each point lies on the gun (no pictures to load): blueing with brown in it, gone bright
// where hands and holsters rub it (_wear, scripts/weapons/make.mjs); oiled walnut with its grain along the gun; brass gone dull
const NOISE = 'float gh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
const LOOK = {
  steel: 'float r=gn(p*260.)*.6+gn(p*70.)*.4,b=gn(p*vec3(1500.,1500.,120.)),e=smoothstep(.35,.95,vWear*(.55+.7*r));gC=mix(vec3(.045,.052,.07),vec3(.095,.088,.082),smoothstep(.45,.75,r));gC=mix(gC,vec3(.045,.03,.02),smoothstep(.66,.8,gn(p*110.+7.))*.6);gC=mix(gC,vec3(.36,.35,.33),e*.85);gR=mix(.36,.27,e)+(r-.5)*.22+(b-.5)*.1*fine;gM=.92;',
  worn: 'float r=gn(p*330.)*.6+gn(p*90.)*.4,e=smoothstep(.3,.9,vWear*(.6+.6*r));gC=mix(vec3(.13,.125,.12),vec3(.065,.055,.048),smoothstep(.45,.7,r));gC=mix(gC,vec3(.4,.39,.37),e*.6);gR=.38+(r-.5)*.3;gM=.92;',
  wood: 'float w=gn(p*vec3(38.,38.,9.)),g=.5+.5*sin(length(p.xy*vec2(1.,.75)+vec2(.031,.05))*780.+w*7.+gn(vec3(p.xy*24.,p.z*7.))*8.),f=gn(p*vec3(1500.,1500.,55.)),po=smoothstep(.68,.8,gn(p*vec3(1100.,1100.,75.)+3.));gC=mix(vec3(.034,.0145,.0065),vec3(.125,.056,.022),.25+.5*g*(.6+.4*w)+(f-.5)*.35*fine);gC*=1.-.45*po*fine;gC*=.72+.5*gn(p*22.);gC=mix(gC,vec3(.17,.085,.04),vWear*.5*gn(p*160.));gR=.42+.2*(1.-g)+po*.2*fine;gM=0.;',
  brass: 'float r=gn(p*300.);gC=mix(vec3(.46,.3,.11),vec3(.2,.12,.05),smoothstep(.4,.8,r)*.7);gR=.34+r*.2;gM=1.;',
  leather: 'float r=gn(p*240.);gC=mix(vec3(.05,.025,.013),vec3(.1,.052,.027),r)*(.7+.6*gn(p*30.));gR=.72+r*.15;gM=0.;',
};
function finish(mesh) {
  const kind = mesh.material.name.replace('gun_', ''), look = LOOK[kind]; if (!look) return; const m = mesh.material = mesh.material.clone(); mesh.updateMatrix(); const at = { value: mesh.matrix.clone() };
  m.customProgramCacheKey = () => 'gun-' + kind;
  m.onBeforeCompile = s => {
    s.uniforms.uGun = at;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _wear;varying float vWear;varying vec3 vGun;uniform mat4 uGun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear=_wear;vGun=(uGun*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWear;varying vec3 vGun;' + NOISE + 'vec3 gC;float gR,gM;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 p=vGun;float fine=1.-smoothstep(.0002,.0011,length(fwidth(p)));${look}diffuseColor.rgb=gC;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;');
  };
}
const cache = new Map(); export const load = id => { if (!cache.has(id)) cache.set(id, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + 'assets/weapons/' + WEAPONS[id].file + '.glb').then(g => { g.scene.traverse(o => { if (o.isMesh) { takeLods(o); finish(o); o.castShadow = o.receiveShadow = true; } }); return g.scene; }).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
const bone = (root, n) => { let b = null; root.traverse(o => { if (!b && o.isBone && (o.name === n || o.name === 'Bip01_' + n || o.name === 'Bip01 ' + n)) b = o; }); return b; };
/** hangs a gun on a body that stands in its rest pose: { obj, setLod, remove }. slot: 'holster' | 'back' | 'hand'; atRest: puts the
 * body in its rest pose and returns what puts it back, for one that is not standing so */
export async function carry(root, id, slot = WEAPONS[id].slot, atRest = null) {
  const src = await load(id), back = slot === 'hand' ? null : atRest?.(), P = PLACES[slot], obj = src.clone(true), sets = []; obj.traverse(o => { if (o.isMesh) { const s = ownLods(o); if (s) sets.push(s); } });
  const on = P.bones.map(n => bone(root, n)).find(Boolean), from = bone(root, P.from) || bone(root, P.or); if (!on || !from) { back?.(); return null; } root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), rest = b => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv), M = new THREE.Matrix4(), z = new THREE.Vector3(), y = new THREE.Vector3(), at = rest(from);
  if (P.hand) { const mid = bone(root, 'R_Finger2') || from.children[0], th = bone(root, 'R_Finger0'), idx = bone(root, 'R_Finger1') || mid, pk = bone(root, 'R_Finger4') || bone(root, 'R_Finger3') || mid, along = rest(mid).sub(at).normalize(); y.copy(rest(idx)).sub(rest(pk)).normalize(); z.copy(along).addScaledVector(y, -along.dot(y)).normalize(); const palm = new THREE.Vector3().crossVectors(y, z); if (th && palm.dot(rest(th).sub(at)) < 0) palm.negate(); at.addScaledVector(along, 0.075).addScaledVector(palm, 0.028); }
  else { z.set(...P.aim).normalize(); y.set(...P.up); y.addScaledVector(z, -y.dot(z)).normalize(); at.add(new THREE.Vector3(...P.at)); }
  M.makeBasis(new THREE.Vector3().crossVectors(y, z), y, z); const p = src.getObjectByName(id + '_at_' + P.point)?.position || new THREE.Vector3(), q = new THREE.Quaternion().setFromRotationMatrix(M); at.sub(p.clone().applyQuaternion(q));
  M.compose(at, q, new THREE.Vector3(1, 1, 1)).premultiply(root.matrixWorld).premultiply(on.matrixWorld.clone().invert()); M.decompose(obj.position, obj.quaternion, obj.scale); on.add(obj); back?.();
  const part = n => obj.getObjectByName(id + '_part_' + n), parts = Object.fromEntries(['barrel', 'cylinder', 'hammer', 'hammerL', 'hammerR', 'trigger', 'triggerL', 'triggerR', 'bolt', 'mag', 'slide'].map(n => [n, part(n)]).filter(q => q[1])); for (const n in parts) parts[n].userData.home = parts[n].position.clone();
  return { obj, id, parts, at: n => obj.getObjectByName(id + '_at_' + n), setLod: n => sets.forEach(s => s(n)), remove() { obj.removeFromParent(); obj.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } };
}
