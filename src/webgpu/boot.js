// The WebGPU port, step one (realism step 6, behind ?webgpu). The game itself is WebGL: its look is built on GLSL
// patches to three's materials (onBeforeCompile) and on pmndrs postprocessing, and neither runs on the
// WebGPURenderer, which builds its shaders from node graphs (TSL). So the port goes piece by piece, here, beside
// the game, until this preview can take over:
//   done here:  the valley's ground from the same height map, the same physically based sky (atmosphere.js
//               tables, read by a TSL node), sun colour and strength from the air, fog with the horizon colour,
//               cascaded shadows, AgX tone mapping, bloom, MSAA.
//   next:       the ground's detail textures and baked colour (groundBake.js as a compute or render pass), water,
//               trees as instanced node materials, grass, the town, people and the jeeps (their loaders work as
//               they are; their shader patches need TSL versions), GTAO and TRAA from three's TSL nodes.
// A machine with no WebGPU (or a browser without it) gets a message and a link back to the game.
import * as THREE from 'three/webgpu';
import { Fn, texture, uniform, vec2, vec3, float, positionWorld, normalWorld, mix, smoothstep, asin, acos, clamp, dot, normalize, sqrt, abs, sign, min, max, pass, pow, cameraPosition, length } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadWorld, hAt, world } from '../world/data.js';
import { W, HALF, TOWN } from '../world/layout.js';
import { atmo, skyView, updateAtmosphere, stepAtmosphere, skyAt } from '../world/atmosphere.js';

const $ = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };
function note(msg) {
  const el = $(`<div style="position:fixed;inset:0;display:grid;place-items:center;background:#10141a;color:#e8e2d4;font:16px/1.5 system-ui;text-align:center;padding:2em;z-index:9"><div>${msg}<br><br><a style="color:#9cc8ff" href="${location.pathname}">Back to the game</a></div></div>`);
  document.body.append(el); return el;
}

export async function boot() {
  for (const id of ['intro', 'hud', 'menu', 'bigmap', 'vignette']) document.getElementById(id)?.remove();
  if (!navigator.gpu) { note('This browser has no WebGPU, so the WebGPU preview cannot run here.<br>(Chrome and Edge have it on most machines; Firefox and Safari in recent versions.)'); return; }
  const wait = note('Loading the valley for the WebGPU preview…');
  const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance' });
  await renderer.init();
  if (!renderer.backend.isWebGPUBackend) console.warn('WebGPU preview: fell back to the WebGL 2 backend');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { position: 'fixed', inset: '0' });
  document.body.append(renderer.domElement);

  await loadWorld(() => { });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 9000);

  // ---- the ground: one grid over the whole map, 4 m apart, from the same heights as the game
  const S = 4, n = W / S + 1, geo = new THREE.PlaneGeometry(W, W, n - 1, n - 1); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  // colour by slope and height, as the far terrain does in the game (meadow, forest floor, rock, snow)
  groundMat.colorNode = Fn(() => {
    const up = normalWorld.y, h = positionWorld.y;
    const grass = vec3(0.16, 0.22, 0.07), dry = vec3(0.30, 0.27, 0.15), rock = vec3(0.30, 0.28, 0.26), snow = vec3(0.85, 0.87, 0.9);
    const c = mix(grass, dry, smoothstep(float(120), float(420), h).mul(0.6)).toVar();
    c.assign(mix(rock, c, smoothstep(float(0.62), float(0.82), up)));
    c.assign(mix(c, snow, smoothstep(float(900), float(1050), h).mul(smoothstep(float(0.5), float(0.75), up))));
    return c.mul(c);   // (to linear, roughly: the game's baked colours are stored the same way)
  })();
  const ground = new THREE.Mesh(geo, groundMat); ground.receiveShadow = true; ground.castShadow = true; scene.add(ground);

  // ---- the sky: the same atmosphere tables as the game, through the same mapping, as a TSL node
  const sunDir = uniform(new THREE.Vector3(0, 1, 0)), skyScale = uniform(0.65);
  const skyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  skyMat.colorNode = Fn(() => {
    const dir = normalize(positionWorld.sub(cameraPosition));
    const el = asin(clamp(dir.y, -1, 1));
    const dh = normalize(dir.xz.add(1e-6)), sh = normalize(sunDir.xz.add(1e-6));
    const az = acos(clamp(dot(dh, sh), -1, 1));
    const v = float(0.5).add(float(0.5).mul(sign(el)).mul(sqrt(min(float(1), abs(el).div(1.5707963)))));
    const sky = texture(skyView, vec2(az.div(Math.PI), v)).rgb;
    const disc = smoothstep(float(0.99995), float(0.99999), dot(dir, sunDir)).mul(60);
    return sky.add(disc).mul(skyScale);
  })();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 24), skyMat); sky.frustumCulled = false; scene.add(sky);

  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 10, far: 3000 }); sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x9fb8d8, 0x3a3020, 0.6); scene.add(hemi);
  scene.fog = new THREE.FogExp2(0x9fb0c0, 0.00022);

  // ---- time of day: the sun's place, the air's colour, the fog's
  const hc = new THREE.Color(), tmp = new THREE.Color();
  let tod = +(new URLSearchParams(location.search).get('t') || 10);
  function setTime(t) {
    tod = t;
    const a = (t - 6) / 12 * Math.PI, elev = Math.sin(a) * 1.05 - 0.05, az = 2.2 - a * 0.9;
    const d = new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev)).normalize();
    sunDir.value.copy(d);
    updateAtmosphere(elev, 1, true); for (let i = 0; i < 200 && !atmo.ready; i++) stepAtmosphere(64);
    const day = THREE.MathUtils.smoothstep(elev, -0.05, 0.1);
    sun.color.copy(atmo.sunT).lerp(tmp.setRGB(1, 0.96, 0.9), 0.25); sun.intensity = 4.2 * day;
    hemi.intensity = 0.15 + 0.55 * day;
    skyAt(0.03, Math.PI * 0.9, hc); scene.fog.color.copy(hc).multiplyScalar(0.65);
    hemi.color.copy(skyAt(0.6, Math.PI / 2, tmp)).multiplyScalar(0.65 / Math.max(0.05, tmp.r + tmp.g + tmp.b) * 2);
  }
  setTime(tod);

  // ---- the view: from high over the valley, toward the town
  const controls = new OrbitControls(camera, renderer.domElement);
  const tx = TOWN.x, tz = TOWN.z;
  controls.target.set(tx, hAt(tx, tz) + 10, tz);
  camera.position.set(tx + 380, Math.max(hAt(tx + 380, tz + 380), hAt(tx, tz)) + 270, tz + 380);
  controls.enableDamping = true; controls.maxDistance = 2500; controls.update();

  // ---- post: scene pass with MSAA, bloom over it (tone mapping is the renderer's, at the output)
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera, { samples: 4 }), col = scenePass.getTextureNode('output');
  pipeline.outputNode = col.add(bloom(col, 0.25, 0.5, 0.9));

  // ---- a small panel: what this is, the time, the frame time
  const hud = $(`<div style="position:fixed;left:12px;top:12px;z-index:5;background:#0009;color:#eee;font:13px/1.45 system-ui;padding:10px 12px;border-radius:8px;max-width:330px">
    <b>WebGPU preview</b> (realism step 6, first piece)<br>
    <span id="wg-be"></span><br>
    Ground, sky, sun, shadows, fog, bloom. The rest of the game is still WebGL.<br>
    Time <input id="wg-t" type="range" min="4" max="21" step="0.05" value="${tod}" style="vertical-align:middle;width:150px"> <span id="wg-tv"></span><br>
    <span id="wg-ms"></span> · <a style="color:#9cc8ff" href="${location.pathname}">back to the game</a></div>`);
  document.body.append(hud);
  hud.querySelector('#wg-be').textContent = renderer.backend.isWebGPUBackend ? 'Running on WebGPU' : 'No WebGPU adapter: on the WebGL 2 backend';
  const tIn = hud.querySelector('#wg-t'), tv = hud.querySelector('#wg-tv'), ms = hud.querySelector('#wg-ms');
  const showT = () => { tv.textContent = `${Math.floor(tod)}:${String(Math.round((tod % 1) * 60)).padStart(2, '0')}`; };
  tIn.oninput = () => { setTime(+tIn.value); showT(); }; showT();
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
  window.__wg = { renderer, scene, camera, setTime, controls };

  wait.remove();
  let last = performance.now(), acc = 0, frames = 0;
  renderer.setAnimationLoop(() => {
    const now = performance.now(); acc += now - last; last = now; frames++;
    if (acc > 500) { ms.textContent = `${(acc / frames).toFixed(1)} ms a frame`; acc = 0; frames = 0; }
    controls.update();
    // the shadow box follows the view
    const f = controls.target; sun.target.position.copy(f); sun.position.copy(f).addScaledVector(sunDir.value, 1500);
    pipeline.render();
  });
}
