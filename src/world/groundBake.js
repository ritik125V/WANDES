// Ground colour bake, in the spirit of Far Cry 4's and Battlefield 3's virtual texturing:
// instead of blending six texture layers per pixel every frame, the finished ground colour is
// rendered once at load into a map of the whole valley (1 m per pixel). At run time the ground
// shader reads that map, and only near the camera adds one or two detail textures on top.
//
// Three maps are baked:
//   colour (1 m): rgb = albedo (stored as sqrt, for precision in dark tones), a = roughness
//   info   (1 m): r = forest-floor share, g = hard-ground share (rock, scree, pebbles, trail, snow),
//                b = which hard layer dominates (layer index / 7; read unfiltered), a = unused
//   flower (2 m): rgb = wildflower colour seen from afar, a = how much of it
// Every filtered channel holds a plain amount or colour: packing two values into one channel
// breaks when the GPU blends neighbouring pixels.
import { OLD } from './heritage.js';
import * as THREE from 'three';
import { world } from './data.js';
import { land } from './landscape.js';
import { HALF, N, M, W } from './layout.js';
import { GLSL_NOISE, GLSL_HEIGHT, noiseTex } from './textures.js';

// texture tile size in metres per layer: meadow, forest floor, rock, scree, snow, pebbles
export const TILE = [3.2, 4.0, 10.0, 6.0, 7.0, 2.6];

// Ground colour from the masks and the layer textures, at a scale of about a metre.
// Shared by the bake and by the far mountain ring (which lies outside the baked map).
// Needs uHalf and uN declared before it.
export const GLSL_GROUND_MACRO = /* glsl */`
uniform sampler2DArray tAlb; uniform sampler2DArray tNrh;
uniform sampler2D tMaskA; uniform sampler2D tMaskB; uniform sampler2D tLand; uniform sampler2D tField; uniform vec3 uOld;
uniform float uM; uniform float uTile[6]; uniform float uAlbSize;
// a layer's colour averaged over about a metre: two scales mixed by a macro mask to hide tiling
vec3 macroAlb(int L, vec2 p, float mac){
  vec2 uv=p/uTile[L], uv2=uv*0.29+vec2(0.37,0.11);
  float l1=log2(uAlbSize/uTile[L]), l2=log2(uAlbSize*0.29/uTile[L]);
  return mix(textureLod(tAlb,vec3(uv,float(L)),l1).rgb, textureLod(tAlb,vec3(uv2,float(L)),l2).rgb, mac);
}
float macroRough(int L){ return textureLod(tNrh,vec3(0.5,0.5,float(L)),20.0).b; }
vec3 flowerCol(float hue){ return hue<0.5?vec3(0.8,0.3,0.55):hue<1.5?vec3(0.5,0.38,0.85):hue<2.5?vec3(0.95,0.75,0.15):hue<3.5?vec3(0.92,0.9,0.86):vec3(0.85,0.15,0.1); }
struct Ground { vec3 alb; float rough; float forest; float hard; float hardIdx; float flower; float hue; };
Ground groundMacro(vec3 P, vec3 Nw){
  vec2 muv=(P.xz+uHalf)/(2.0*uM)+0.5/uM;
  vec4 mA=texture(tMaskA,muv), mB=texture(tMaskB,muv), lnd=texture(tLand,muv);
  float slope=sqrt(max(1.0-Nw.y*Nw.y,0.0))/max(Nw.y,0.05);
  float n1=fbm2(P.xz*0.045), n2=fbm2(P.xz*0.009+7.0), mac=smoothstep(0.3,0.7,fbm2(P.xz*0.02+3.0));
  float wForest=mB.r;
  float wScree=clamp(smoothstep(0.42,0.75,slope+(n1-0.5)*0.35)+smoothstep(120.0,190.0,P.y+(n2-0.5)*50.0)*0.7,0.0,1.0);
  float wRock=clamp(smoothstep(0.75,1.15,slope+(n1-0.5)*0.35)+smoothstep(175.0,240.0,P.y+(n2-0.5)*40.0)*smoothstep(0.3,0.6,slope),0.0,1.0);
  float wPeb=mA.b;
  float wSnow=max(mA.a,smoothstep(198.0,222.0,P.y+(n1-0.5)*30.0))*(1.0-smoothstep(0.85,1.3,slope));
  float wTrail=smoothstep(0.28,0.55,lnd.r+(n1-0.5)*0.25)*(1.0-smoothstep(1.4,2.0,slope));   // (paths stay clear on steep ground too)
  Ground g;
  // meadow base, lush or dry
  vec3 alb=macroAlb(0,P.xz,mac)*vec3(0.62,0.98,0.42)*1.08; float rough=macroRough(0);
  alb*=mix(vec3(0.92,1.04,0.9),vec3(1.1,1.0,0.82),smoothstep(0.35,0.75,n2)+smoothstep(60.0,150.0,P.y)*0.5);
  alb=mix(alb,macroAlb(1,P.xz,mac),wForest); rough=mix(rough,macroRough(1),wForest);
  // under chir pine (low, sunny south-facing slopes): a floor of rust-brown fallen needles
  float chir=(1.0-smoothstep(55.0,90.0,P.y+(n2-0.5)*20.0))*smoothstep(-0.05,0.3,Nw.z+(n1-0.5)*0.35);
  alb=mix(alb,macroAlb(1,P.xz,mac)*vec3(1.32,0.86,0.52),wForest*chir*0.85);
  // terraced fields: each tread (1.2 m above the last) sown with its own crop; the risers stay stone
  float wField=texture(tField,muv).r*(1.0-smoothstep(0.45,0.8,slope));
  if(wField>0.01){
    float row=floor(P.y/1.2+0.1), seg=floor(fbm2(P.xz*0.02+row*3.1)*3.0);
    float hsh=fract(sin(row*12.9898+seg*78.233)*43758.5453);
    vec3 crop=hsh<0.38?vec3(0.15,0.25,0.06):hsh<0.6?vec3(0.4,0.32,0.11):hsh<0.8?vec3(0.52,0.44,0.05):vec3(0.2,0.14,0.09);
    crop*=0.85+0.3*vnoise(P.xz*vec2(0.9,0.25)+row);   // furrows and patchy growth
    alb=mix(alb,crop,wField*0.92); rough=mix(rough,0.95,wField);
  }
  // hard ground: blend each layer in and remember which one dominates (for the near detail texture)
  float hard=0.0, best=0.0, idx=3.0;
  #define HARD(w, L, col, r) if(w>0.002){ alb=mix(alb,col,w); rough=mix(rough,r,w); hard+=(1.0-hard)*w; if(w>=best){ best=w; idx=float(L); } }
  HARD(wScree, 3, macroAlb(3,P.xz,mac)*vec3(0.95,0.97,1.0), macroRough(3))
  HARD(wPeb, 5, macroAlb(5,P.xz,mac), macroRough(5))
  HARD(wRock, 2, macroAlb(2,P.xz,mac)*vec3(1.08,1.06,1.06), macroRough(2))
  // the hill roads: worn grey tarmac, dusty at its broken edges; terraces and squares of packed
  // earth and stone flags
  float wRoad=smoothstep(0.25,0.5,lnd.b), wEdge=wRoad*(1.0-smoothstep(0.32,0.5,lnd.b+(n1-0.5)*0.12));
  float wPave=smoothstep(0.25,0.6,lnd.a+(n1-0.5)*0.2)*(1.0-wRoad);
  vec3 tarmac=vec3(0.062,0.064,0.068)*(0.9+0.2*n1)*mix(1.0,1.08,mac);   // fresh-ish blacktop, patched in places
  tarmac=mix(tarmac,vec3(0.3,0.27,0.22)*(0.8+0.4*n2),wEdge*0.6);
  // the old corner of the village (heritage.js): the road there is packed earth and stone, its edge ragged
  float wOld=1.0-smoothstep(uOld.z-5.0,uOld.z+3.0,distance(P.xz,uOld.xy)+(n1-0.5)*9.0);
  vec3 earth=mix(macroAlb(5,P.xz,mac)*vec3(1.0,0.86,0.68),vec3(0.36,0.27,0.18)*(0.7+0.6*fbm2(P.xz*0.5)),0.62);
  HARD(wPave, 5, mix(macroAlb(5,P.xz,mac)*vec3(0.92,0.9,0.86),vec3(0.42,0.38,0.33)*(0.75+0.5*n1),0.45), 0.92)
  HARD(wSnow, 4, macroAlb(4,P.xz,mac)*1.05, macroRough(4)*0.8)
  // trodden paths, after everything else so they show across rock and through snow: packed
  // brown earth below, grey-brown slush where the snow lies
  vec3 trailCol=mix(macroAlb(5,P.xz,mac)*vec3(1.0,0.86,0.68),vec3(0.46,0.34,0.21)*(0.8+0.4*n1),0.62);
  trailCol=mix(trailCol,vec3(0.5,0.46,0.42)*(0.85+0.3*n1),wSnow);
  HARD(wTrail*(1.0-wRoad), 5, trailCol, 0.95)
  // the tarmac last: footpaths and treks that run along or across a road never cover it
  HARD(wRoad*wOld, 5, earth, 0.95)
  HARD(wRoad*(1.0-wOld), 6, tarmac, 0.82)   // (6: tarmac, a fine low-contrast detail; see terrain.js)
  alb*=mix(0.82,1.12,n2);
  // wet banks and river bed
  float wet=max(mA.b*0.8,mB.g);
  alb*=mix(1.0,0.55,wet); rough=mix(rough,0.25,wet*0.8);
  g.alb=alb; g.rough=clamp(rough,0.15,1.0); g.forest=wForest; g.hard=hard; g.hardIdx=idx;
  // wildflower colour seen from afar (gardens); applied at run time, fading in with distance
  g.flower=lnd.g*mix(0.75,1.0,mA.g)*(1.0-wRock)*(1.0-wTrail)*(1.0-wRoad)*(1.0-wPave)*smoothstep(0.25,0.75,fbm2(P.xz*0.11+1.3));
  g.hue=floor(mB.a*255.0/50.0+0.5);
  // gardens are mixed beds of colour, as the cards are (same drift noise)
  if(lnd.g>0.5) g.hue=mod(g.hue+floor(vnoise(P.xz*0.05+11.0)*4.0),5.0);
  return g;
}
`;

const BAKE_FS = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform sampler2D tNorm; uniform int uPass; uniform float uPx;
${GLSL_HEIGHT}
${GLSL_NOISE}
${GLSL_GROUND_MACRO}
out vec4 fragColor;
void main(){
  vec2 xz=gl_FragCoord.xy*uPx-uHalf;                   // texel centre in world metres
  vec3 P=vec3(xz.x, heightAt(xz), xz.y);
  vec3 Nw=normalize(texture(tNorm,(xz+uHalf+0.5)/uN).xyz*2.0-1.0);
  Ground g=groundMacro(P,Nw);
  if(uPass==0) fragColor=vec4(sqrt(max(g.alb,0.0)),g.rough);
  else if(uPass==1) fragColor=vec4(g.forest,g.hard,g.hardIdx/7.0,1.0);
  else fragColor=vec4(flowerCol(g.hue)*0.6,clamp(g.flower,0.0,1.0));
}`;

// Shared uniforms for the macro ground function (bake and far ring).
export function macroUniforms(tex) {
  return {
    tNoise: { value: noiseTex }, tAlb: { value: tex.alb }, tNrh: { value: tex.nrh },
    tNorm: { value: world.normalTex }, tMaskA: { value: world.maskTex }, tMaskB: { value: world.maskTex2 }, tLand: { value: land.tex }, tField: { value: land.fieldTex },
    tHeight: { value: world.heightTex }, uOld: { value: new THREE.Vector3(OLD.x, OLD.z, OLD.r) },
    uHalf: { value: HALF }, uN: { value: N }, uM: { value: M }, uTile: { value: TILE }, uAlbSize: { value: tex.alb.image.width },
  };
}

// Renders the three maps, one draw call each (about 2048 x 2048 pixels, the flower map half that).
export function bakeGround(renderer, tex) {
  const mk = (size = W) => {
    const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return rt;
  };
  const color = mk(), info = mk(), flower = mk(W / 2);
  info.texture.generateMipmaps = false; info.texture.minFilter = THREE.LinearFilter;   // only read up close
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader: BAKE_FS,
    uniforms: { ...macroUniforms(tex), uPass: { value: 0 }, uPx: { value: 1 } },
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const cam = new THREE.Camera(), sc = new THREE.Scene(); sc.add(quad);
  const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
  renderer.autoClear = false;
  for (const [i, rt] of [color, info, flower].entries()) { mat.uniforms.uPass.value = i; mat.uniforms.uPx.value = W / rt.width; renderer.setRenderTarget(rt); renderer.render(sc, cam); }
  renderer.setRenderTarget(prevRT); renderer.autoClear = prevAuto;
  mat.dispose(); quad.geometry.dispose();
  return { color: color.texture, info: info.texture, flower: flower.texture, targets: [color, info, flower] };
}
