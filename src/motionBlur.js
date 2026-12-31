// What goes by fast is drawn out along its way, as on film: each point is looked up where it was a moment before (by its depth, as the anti-aliasing does), and
// the picture is gathered along that line. What you sit in stays sharp, and does not bleed into what is behind it. Only at the wheel, at the stick and in a train.
import * as THREE from 'three';
import { Pass } from 'postprocessing';
import { mover } from './taa.js';
export const blur = { want: true, k: 0, pass: null };
const SHUTTER = 1 / 85, _vp = new THREE.Matrix4();   // (s: how long the film is lit; a little longer than a cinema's at this many pictures a second would be)
export class MotionBlurPass extends Pass {
  constructor(camera) {
    super('MotionBlurPass'); this.cam = camera; this.needsDepthTexture = true; this.was = new THREE.Matrix4(); this.fresh = true; this.enabled = false; blur.pass = this; this.pos = new THREE.Vector3();
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tColor: { value: null }, tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uWas: { value: this.was }, uK: { value: 0 }, uAsp: { value: 1 }, uMovInv: { value: new THREE.Matrix4() }, uMovBack: { value: new THREE.Matrix4() }, uLo: { value: new THREE.Vector3() }, uHi: { value: new THREE.Vector3() }, uMov: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,1.0,1.0); }',
      fragmentShader: `uniform sampler2D tColor,tDepth; uniform mat4 uInv,uWas,uMovInv,uMovBack; uniform vec3 uLo,uHi; uniform float uK,uAsp,uMov; varying vec2 vUv;
        vec4 at(vec2 u){ vec4 w=uInv*vec4(vec3(u,texture2D(tDepth,u).r)*2.0-1.0,1.0); return w/w.w; }
        bool mine(vec4 w){ if(uMov<0.5) return false; vec3 l=(uMovInv*w).xyz; return all(greaterThan(l,uLo))&&all(lessThan(l,uHi)); }
        void main(){ vec4 c=texture2D(tColor,vUv); vec4 w=at(vUv); if(mine(w)){ gl_FragColor=c; return; }
          vec4 p=uWas*w; vec2 v=p.w>0.0?(vUv-(p.xy/p.w*0.5+0.5))*uK:vec2(0.0); float l=length(v*vec2(uAsp,1.0)); if(l<0.0012){ gl_FragColor=c; return; } v*=min(1.0,0.045/l);
          float d=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); vec3 s=c.rgb; float n=1.0;
          for(int i=0;i<9;i++){ vec2 u=vUv+v*((float(i)+d)/9.0-0.5); if(any(lessThan(u,vec2(0.0)))||any(greaterThan(u,vec2(1.0)))) continue; if(mine(at(u))) continue; s+=texture2D(tColor,u).rgb; n+=1.0; } gl_FragColor=vec4(s/n,c.a); }` });
    this.fullscreenMaterial = this.mat;
  }
  setDepthTexture(t) { this.mat.uniforms.tDepth.value = t; }
  render(renderer, input, output, dt = 1 / 60) {
    const U = this.mat.uniforms, c = this.cam; _vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (this.fresh || c.position.distanceToSquared(this.pos) > 400) { this.was.copy(_vp); this.fresh = false; } this.pos.copy(c.position);
    U.tColor.value = input.texture; U.uAsp.value = input.width / input.height; U.uInv.value.copy(_vp).invert(); U.uK.value = blur.k * Math.min(1.4, SHUTTER / Math.max(dt, 1 / 240)); U.uMov.value = mover.on ? 1 : 0; if (mover.on) { U.uMovInv.value.copy(mover.now).invert(); U.uLo.value.copy(mover.lo); U.uHi.value.copy(mover.hi); }
    renderer.setRenderTarget(this.renderToScreen ? null : output); renderer.render(this.scene, this.camera); this.was.copy(_vp);
  }
}
/** each frame, before the picture is drawn. v: how fast what you are in goes, m/s (0: on foot) */
export function setBlur(v, dt) { if (!blur.pass) return; const k = blur.want ? Math.min(1, Math.max(0, (v - 6) / 16)) : 0; blur.k += (k - blur.k) * Math.min(1, dt * 4); const on = blur.k > 0.02; if (on && !blur.pass.enabled) blur.pass.fresh = true; blur.pass.enabled = on; }
