// Multi-angle ("hemi-octahedral") impostors for distant trees.
// Each tree type is photographed at load from 8 x 8 directions spread over the upper half of a
// sphere: its colour and its surface normals, so a far tree looks right from any side or from
// above (the summit), and is lit by the real sun instead of carrying baked light.
// All tree types share one texture array and one instanced mesh: one draw call for every far
// tree in the valley, plus one for their shadows.
import * as THREE from 'three';
import { patchMaterial, matte } from './textures.js';
import { skyUniforms } from './sky.js';

const FR = 8, CELL = 128, SIZE = FR * CELL;

// direction (y >= 0) <-> square [0,1]^2, the upper half of an octahedron unfolded
const dec = (u, v) => { const tx = u * 2 - 1, ty = v * 2 - 1, px = (tx + ty) / 2, pz = (tx - ty) / 2; return new THREE.Vector3(px, 1 - Math.abs(px) - Math.abs(pz), pz).normalize(); };
const GLSL_OCT = /* glsl */`
vec2 hoEnc(vec3 d){ d/=abs(d.x)+abs(d.y)+abs(d.z); return vec2(d.x+d.z, d.x-d.z)*0.5+0.5; }
vec3 hoDec(vec2 uv){ vec2 t=uv*2.0-1.0; vec2 p=vec2(t.x+t.y, t.x-t.y)*0.5; return normalize(vec3(p.x, 1.0-abs(p.x)-abs(p.y), p.y)); }
`;
// Picks the photo nearest the view direction and turns the card to face that photo's direction.
// Trees are only turned about the vertical axis (see flora.js treeRec), which keeps this simple.
const GLSL_BILLBOARD = /* glsl */`
  vec3 iPos=instanceMatrix[3].xyz; float iS=length(instanceMatrix[0].xyz);
  vec2 yaw=vec2(instanceMatrix[0][0], -instanceMatrix[0][2])/iS;      // cos, sin of the tree's turn
  float rad=uRad[int(aV+0.5)], cy=uCy[int(aV+0.5)];
  vec3 C=iPos+vec3(0.0,cy*iS,0.0);
  vec3 tw=normalize(cameraPosition-C);
  vec3 tl=vec3(yaw.x*tw.x-yaw.y*tw.z, max(tw.y,0.0), yaw.y*tw.x+yaw.x*tw.z);   // into the tree's own frame
  vec2 cell=clamp(floor(hoEnc(normalize(tl+vec3(0.0,1e-4,0.0)))*${FR}.0),0.0,${FR - 1}.0);
  vec3 df=hoDec((cell+0.5)/${FR}.0);
  vec3 upL=abs(df.y)>0.999?vec3(0.0,0.0,-1.0):vec3(0.0,1.0,0.0);
  vec3 X=normalize(cross(upL,df)), Y=cross(df,X);
  // back to the world: rotate by the tree's turn
  X=vec3(yaw.x*X.x+yaw.y*X.z, X.y, -yaw.y*X.x+yaw.x*X.z);
  Y=vec3(yaw.x*Y.x+yaw.y*Y.z, Y.y, -yaw.y*Y.x+yaw.x*Y.z);
  vec3 transformedB=C+(X*position.x+Y*position.y)*rad*iS;
  vUvI=(cell+position.xy*0.5+0.5)/${FR}.0; vVI=aV; vYaw=yaw;
`;
const VARY = 'attribute float aV; uniform float uRad[8]; uniform float uCy[8]; varying vec2 vUvI; varying float vVI; varying vec2 vYaw;\n';
const VARY_F = 'uniform highp sampler2DArray tImpA; uniform highp sampler2DArray tImpN; varying vec2 vUvI; varying float vVI; varying vec2 vYaw;\n';

// Photographs each tree type. `types`: [{ group: Object3D with bark and leaf meshes (height 1),
// barkMap, barkColor, leafMap, leafColor }]. Returns textures and per-type card size.
export function bakeImpostors(renderer, types) {
  const mk = () => {
    const rt = new THREE.WebGLArrayRenderTarget(SIZE, SIZE, types.length, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    rt.texture.anisotropy = 4;
    return rt;
  };
  const albRT = mk(), nrmRT = mk();
  // two looks of each tree: plain colour, and surface normals in the tree's own frame
  const nrmMat = map => new THREE.ShaderMaterial({
    uniforms: { map: { value: map } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN; varying vec2 vUv; void main(){ vN=normal; vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D map; varying vec3 vN; varying vec2 vUv; void main(){ ${map ? 'if(texture2D(map,vUv).a<0.5) discard;' : ''} gl_FragColor=vec4(normalize(vN)*0.5+0.5,1.0); }`,
  });
  const rad = new Float32Array(8), cyA = new Float32Array(8);
  const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear, pc = new THREE.Color(), pa = renderer.getClearAlpha();
  renderer.getClearColor(pc); renderer.autoClear = false;
  for (const t of [albRT, nrmRT]) t.texture.generateMipmaps = false;           // once at the end, not after every photo
  types.forEach((t, li) => {
    const box = new THREE.Box3().setFromObject(t.group), c = box.getCenter(new THREE.Vector3());
    const half = Math.max(box.max.x - c.x, c.x - box.min.x, box.max.z - c.z, c.z - box.min.z);
    const R = Math.hypot(half, (box.max.y - box.min.y) / 2) * 1.02;
    rad[li] = R; cyA[li] = c.y;
    const [bark, leaf] = t.group.children;
    const looks = [
      [albRT, new THREE.MeshBasicMaterial({ map: t.barkMap, color: t.barkColor }), new THREE.MeshBasicMaterial({ map: t.leafMap, color: t.leafColor, alphaTest: 0.5, side: THREE.DoubleSide }), 0x1c2614],
      [nrmRT, nrmMat(null), nrmMat(t.leafMap), 0x80ff80],
    ];
    const scene = new THREE.Scene(), b = new THREE.Mesh(bark.geometry), l = new THREE.Mesh(leaf.geometry);
    scene.add(b, l);
    for (const [rt, bm, lm, clear] of looks) {
      b.material = bm; l.material = lm;
      rt.scissorTest = false; rt.viewport.set(0, 0, SIZE, SIZE);
      renderer.setRenderTarget(rt, li); renderer.setClearColor(clear, 0); renderer.clear();
      rt.scissorTest = true;
      for (let j = 0; j < FR; j++) for (let i = 0; i < FR; i++) {
        const d = dec((i + 0.5) / FR, (j + 0.5) / FR);
        const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.01, R * 4);
        cam.up.set(0, 1, 0); if (Math.abs(d.y) > 0.999) cam.up.set(0, 0, -1);
        cam.position.copy(c).addScaledVector(d, R * 2); cam.lookAt(c); cam.updateMatrixWorld();
        rt.viewport.set(i * CELL, j * CELL, CELL, CELL); rt.scissor.set(i * CELL, j * CELL, CELL, CELL);
        renderer.setRenderTarget(rt, li); renderer.clearDepth(); renderer.render(scene, cam);
      }
      bm.dispose(); lm.dispose();
    }
  });
  // now build the mip chains (one extra empty render triggers it)
  for (const rt of [albRT, nrmRT]) {
    rt.scissorTest = false; rt.viewport.set(0, 0, SIZE, SIZE); rt.texture.generateMipmaps = true;
    renderer.setRenderTarget(rt, 0); renderer.render(new THREE.Scene(), new THREE.Camera());
  }
  renderer.setRenderTarget(prevRT); renderer.autoClear = prevAuto; renderer.setClearColor(pc, pa);
  return { alb: albRT.texture, nrm: nrmRT.texture, rad, cy: cyA, targets: [albRT, nrmRT] };
}

// One instanced mesh for all far trees. `shadowOnly`: draws nothing on screen but casts the
// trees' shadows (stands in for the mid-distance trees, whose real leaves are costly in shadows).
export function impostorMesh(baked, capacity, csm, { shadowOnly = false } = {}) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  const aV = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1); aV.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aV', aV);
  const uni = { uRad: { value: baked.rad }, uCy: { value: baked.cy }, tImpA: { value: baked.alb }, tImpN: { value: baked.nrm } };
  const vs = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = VARY + GLSL_OCT + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.0,1.0,0.0);')
      .replace('#include <project_vertex>', GLSL_BILLBOARD + 'vec4 mvPosition=viewMatrix*vec4(transformedB,1.0); gl_Position=projectionMatrix*mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(transformedB,1.0);');
  };
  let mat;
  if (shadowOnly) {
    mat = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=vec4(2.0,2.0,2.0,1.0); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.0); discard; }', alphaTest: 0.45 });
  } else {
    mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, alphaTest: 0.45 });
    csm?.setupMaterial(mat);
    patchMaterial(mat, 'impostor-oct', s => {
      matte(s);
      vs(s);
      Object.assign(s.uniforms, { sunDir: skyUniforms.sunDir, sunCol: skyUniforms.sunCol });
      s.fragmentShader = VARY_F + 'uniform vec3 sunDir; uniform vec3 sunCol;\n' + s.fragmentShader
        .replace('#include <map_fragment>', 'vec4 impA=texture(tImpA,vec3(vUvI,vVI)); diffuseColor*=impA;')
        .replace('#include <normal_fragment_begin>', `float faceDirection=1.0;
          vec3 nl=texture(tImpN,vec3(vUvI,vVI)).xyz*2.0-1.0;
          vec3 nw=normalize(vec3(vYaw.x*nl.x+vYaw.y*nl.z, nl.y, -vYaw.y*nl.x+vYaw.x*nl.z));
          vec3 normal=normalize((viewMatrix*vec4(nw,0.0)).xyz); vec3 nonPerturbedNormal=normal;`)
        // light through the leaves when looking toward the sun, as on the real trees
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec3 Vw=normalize(vViewPosition); vec3 Sv=normalize((viewMatrix*vec4(sunDir,0.0)).xyz);
            totalEmissiveRadiance+=diffuseColor.rgb*sunCol*pow(max(dot(Vw,Sv),0.0),6.0)*0.8; }`)
        .replace('#include <aomap_fragment>', 'reflectedLight.directSpecular*=0.3;\n#include <aomap_fragment>');
    });
  }
  // three.js copies side and alphaTest from this material onto the shadow material, and would draw
  // only the cards' back faces into the shadow map: they face the sun there, so both sides are needed
  mat.shadowSide = THREE.DoubleSide;
  const m = new THREE.InstancedMesh(g, mat, capacity);
  m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = !shadowOnly;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // shadows: the same cards, cut out by the colour photo's alpha
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.45 });
  patchMaterial(dm, 'impostor-oct-depth', s => {
    vs(s);
    s.fragmentShader = VARY_F + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a*=texture(tImpA,vec3(vUvI,vVI)).a;');
  });
  m.customDepthMaterial = dm;
  m.userData.aV = aV;
  return m;
}

// Fills an impostor mesh from tree records ({ m: matrix, v: type index }).
export function fillImpostors(mesh, list, n = Math.min(list.length, mesh.instanceMatrix.count)) {
  const M = mesh.instanceMatrix, V = mesh.userData.aV, a = M.array, v = V.array;
  for (let i = 0; i < n; i++) { a.set(list[i].m, i * 16); v[i] = list[i].v; }
  mesh.count = n; M.needsUpdate = V.needsUpdate = true; M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); V.clearUpdateRanges(); V.addUpdateRange(0, n);
}
