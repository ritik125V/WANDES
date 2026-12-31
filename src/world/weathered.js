// What years out of doors do to a house, laid over whatever it is made of: no two square metres of a wall quite one colour, streaks under eaves and sills, splashed
// earth at its foot, dust and moss where it lies flat, and in the rain a dark wet shine. Window glass, old and never quite flat, shows the sky and the land opposite.
// Vehicles get only the rain, and what they mirror. All from where a point is in the world: no pictures but the one of noise.
import { noiseTex, patchMaterial } from './textures.js';
import { mirrorCode, NOISE } from './planeSkin.js';
/** how wet the world is, 0..1 (weather.js); out: the same for people, who may be under a roof with you */
export const wetU = { value: 0 }, wetFolk = { value: 0 };
const done = new WeakSet();
const HEAD = `uniform float uWet; uniform sampler2D tNz;\n`, PLACE = `vec3 wP=cameraPosition+(vec4(-vViewPosition,0.0)*viewMatrix).xyz, wN=normalize((vec4(nonPerturbedNormal,0.0)*viewMatrix).xyz); float wD=length(vViewPosition);`;
/** a wall, a roof, a post. foot: its corners know how high they are over the ground (attribute foot, 0..1 for 0..8 m); panes: some of it is glass (by its roughness) */
export function weathered(mat, { foot = false, panes = false, k = 1 } = {}) {
  if (done.has(mat)) return mat; done.add(mat);
  patchMaterial(mat, `wear3${+foot}${+panes}${k}`, s => {
    s.uniforms.uWet = wetU; s.uniforms.tNz = { value: noiseTex };
    if (foot) s.vertexShader = 'attribute float foot; varying float vFoot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFoot=foot*8.0;');
    s.fragmentShader = HEAD + (foot ? 'varying float vFoot;\n' : '') + (panes ? NOISE + '\n' : '') + s.fragmentShader.replace('#include <lights_physical_fragment>', `
      { ${PLACE} float rough=smoothstep(0.3,0.6,roughnessFactor)*(1.0-metalnessFactor), up=smoothstep(0.5,0.85,wN.y), wall=1.0-smoothstep(0.35,0.7,abs(wN.y)), near=1.0-smoothstep(35.0,130.0,wD); vec2 wq=abs(wN.x)>abs(wN.z)?wP.zy:wP.xy;
        float nA=texture2D(tNz,wP.xz*0.013+wP.y*0.019).r, nB=texture2D(tNz,wP.zx*0.071+wP.y*0.083).g, run=texture2D(tNz,vec2(wq.x*0.14,wq.y*0.012)).r, sk=smoothstep(0.52,0.74,run)*wall*near;
        diffuseColor.rgb*=mix(1.0,(0.80+0.34*nA)*(0.88+0.24*nB),rough*${k.toFixed(2)}); diffuseColor.rgb*=mix(vec3(1.0),vec3(0.60,0.56,0.51),sk*0.55*rough*${k.toFixed(2)});
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.62,0.70,0.46),smoothstep(0.52,0.72,nA)*up*0.55*rough*${k.toFixed(2)});
        ${foot ? `float ft=smoothstep(0.75,0.0,vFoot+(nB-0.5)*0.55)*step(-0.5,vFoot)*(1.0-0.6*up)*rough; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.105,0.082,0.056)*(0.7+0.6*nA),ft*0.62);` : ''}
        float w=uWet*(up+wall*(0.65+0.35*sk)); diffuseColor.rgb*=1.0-0.42*w*rough; roughnessFactor=mix(roughnessFactor,mix(0.52,0.14,up*(0.55+0.45*smoothstep(0.45,0.6,nB))),w*0.8*rough); }
      #include <lights_physical_fragment>`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + (panes ? `
      bool isPane=roughnessFactor<0.17&&metalnessFactor<0.3; if(isPane){ ${PLACE} vec2 b=texture2D(tNz,(abs(wN.x)>abs(wN.z)?wP.zy:wP.xy)*0.045).rg-0.5; normal=normalize(normal+(viewMatrix*vec4(b.x,b.y,b.x,0.0)).xyz*0.045); roughnessFactor=0.05; }` : ''));
    if (panes) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if(isPane){ ${mirrorCode('2.2')} float fr=0.10+0.90*pow(1.0-clamp(dot(normal,geometryViewDir),0.0,1.0),5.0); reflectedLight.indirectSpecular=iblSky(rW)*seen*fr; }`).replace('void main() {', `vec3 iblSky(vec3 r){\n#ifdef USE_ENVMAP\n return textureCubeUV(envMap,envMapRotation*r,0.12).rgb*envMapIntensity;\n#else\n return vec3(0.3);\n#endif\n}\nvoid main() {`);
  });
  return mat;
}
/** paintwork and metal in the rain, and what a jeep mirrors: for materials with pictures of their own */
export function rained(mat) {
  if (done.has(mat)) return mat; done.add(mat);
  patchMaterial(mat, 'rained2', s => { s.uniforms.uWet = wetU; s.uniforms.tNz = { value: noiseTex };
    s.fragmentShader = HEAD + NOISE + '\n' + s.fragmentShader.replace('#include <lights_physical_fragment>', `{ ${PLACE} float w=uWet*smoothstep(-0.4,0.5,wN.y); diffuseColor.rgb*=1.0-0.25*w*smoothstep(0.4,0.8,roughnessFactor); roughnessFactor=mix(roughnessFactor,0.14,w*0.75); }\n#include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ ${mirrorCode('1.1')} reflectedLight.indirectSpecular*=mix(vec3(1.0),seen,0.35+0.65*sharp); }`); });
  return mat;
}
