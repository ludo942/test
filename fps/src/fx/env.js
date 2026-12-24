import * as THREE from 'three';
import { Pass } from 'postprocessing';

// Everything particles need to know about the frame: sun, ambient cube, local lights and a copy of the opaque depth.
export function createFrame(ctx) {
  const { renderer } = ctx, gl = renderer.getContext();
  const u = {
    uTime: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: Array.from({ length: 6 }, () => new THREE.Vector3(.3, .3, .3)) },
    uV2W: { value: new THREE.Matrix3() }, uPL: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uPC: { value: Array.from({ length: 3 }, () => new THREE.Vector3()) },
    uLum: { value: 1.4 }, uDepth: { value: null }, uHasDepth: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uPI: { value: new THREE.Matrix4() },
  };
  const v = new THREE.Vector3(), size = new THREE.Vector2(); let copy = null, broken = false, envTex = null, envI = -1, serial = -1;

  // World-axis ambient cube measured from the live environment, so smoke always matches the lighting rig.
  const probe = () => {
    const env = ctx.scene.environment; if (!env || (env === envTex && envI === ctx.scene.environmentIntensity)) return; envTex = env; envI = ctx.scene.environmentIntensity;
    const g = new THREE.BufferGeometry(), P = [], N = [], I = []; const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    D.forEach((d, i) => { P.push(i, 0, 0, i + 1, 0, 0, i + 1, 1, 0, i, 1, 0); for (let k = 0; k < 4; k++) N.push(...d); const b = i * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), s = new THREE.Scene(), c = new THREE.OrthographicCamera(0, 6, 1, 0, -1, 1), rt = new THREE.WebGLRenderTarget(6, 1, { type: THREE.FloatType, depthBuffer: false });
    s.environment = env; s.environmentIntensity = envI; s.environmentRotation.copy(ctx.scene.environmentRotation); s.add(new THREE.Mesh(g, m));
    const old = renderer.getRenderTarget(), ac = renderer.autoClear, px = new Float32Array(24); renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(s, c); renderer.readRenderTargetPixels(rt, 0, 0, 6, 1, px); renderer.setRenderTarget(old); renderer.autoClear = ac;
    for (let i = 0; i < 6; i++) if (Number.isFinite(px[i * 4])) u.uAmb.value[i].set(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); g.dispose(); m.dispose(); rt.dispose();
  };

  // Runs inside the main pass, after opaques: resolves depth so soft particles and projected decals can read it.
  const grab = () => {
    if (serial === renderer.info.render.frame || broken) return; serial = renderer.info.render.frame; const src = renderer.getRenderTarget(); if (!src) { u.uHasDepth.value = 0; return; }
    const w = src.width, h = src.height, type = src.depthTexture?.type ?? THREE.UnsignedIntType, format = src.depthTexture?.format ?? (src.stencilBuffer ? THREE.DepthStencilFormat : THREE.DepthFormat), t = src.stencilBuffer && !src.depthTexture ? THREE.UnsignedInt248Type : type;
    const st = renderer.state, props = renderer.properties; let fresh = false;
    if (!copy || copy.width !== w || copy.height !== h || copy.depthTexture.type !== t || copy.depthTexture.format !== format) {
      copy?.depthTexture.dispose(); copy?.dispose(); copy = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h, t), stencilBuffer: format === THREE.DepthStencilFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); copy.depthTexture.format = format; renderer.initRenderTarget(copy); fresh = true;
    }
    const sp = props.get(src), one = (f) => (Array.isArray(f) ? f[0] : f), sfb = src.samples > 0 && sp.__webglMultisampledFramebuffer ? sp.__webglMultisampledFramebuffer : one(sp.__webglFramebuffer);
    if (fresh) while (gl.getError());
    const sc = gl.isEnabled(gl.SCISSOR_TEST); if (sc) gl.disable(gl.SCISSOR_TEST);
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, sfb); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, one(props.get(copy).__webglFramebuffer));
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    if (fresh && gl.getError()) broken = true;
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, null); st.bindFramebuffer(gl.FRAMEBUFFER, sfb); if (sc) gl.enable(gl.SCISSOR_TEST);
    u.uDepth.value = copy.depthTexture; u.uHasDepth.value = broken ? 0 : 1; u.uRes.value.set(w, h);
  };

  return { u, grab, probe,
    update(time, lights) {
      const c = ctx.camera, L = ctx.lighting; c.updateMatrixWorld(); u.uTime.value = time; u.uV2W.value.setFromMatrix4(c.matrixWorld); u.uPI.value.copy(c.projectionMatrixInverse);
      u.uSunV.value.copy(L.sunDirection).transformDirection(c.matrixWorldInverse); if (L.sun) { u.uSunC.value.copy(L.sun.color).multiplyScalar(L.sun.intensity / Math.PI); const k = u.uSunC.value; u.uLum.value = Math.max(.25, k.r * .2126 + k.g * .7152 + k.b * .0722); }
      if (!u.uHasDepth.value) { renderer.getDrawingBufferSize(size); u.uRes.value.copy(size); }
      for (let i = 0; i < 3; i++) { const l = lights[i]; v.copy(l.position).applyMatrix4(c.matrixWorldInverse); u.uPL.value[i].set(v.x, v.y, v.z, l.distance || 30); u.uPC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity / Math.PI); }
    } };
}

// Particles are drawn after ambient occlusion so smoke is not stained by occlusion of what is behind it.
export class FxPass extends Pass {
  constructor(scene, camera) { super('FxPass', scene, camera); this.needsSwap = false; }
  render(renderer, input) { const a = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(this.renderToScreen ? null : input); renderer.render(this.scene, this.camera); renderer.autoClear = a; }
}

export const SHADE = /* glsl */`
uniform vec3 uSunV, uSunC, uAmb[6], uPC[3]; uniform vec4 uPL[3]; uniform mat3 uV2W; uniform float uLum, uTime;
vec3 ambient(vec3 n){ vec3 s = n*n; return (n.x > 0. ? uAmb[0] : uAmb[1])*s.x + (n.y > 0. ? uAmb[2] : uAmb[3])*s.y + (n.z > 0. ? uAmb[4] : uAmb[5])*s.z; }`;
export const DEPTH = /* glsl */`
uniform sampler2D uDepth; uniform float uHasDepth; uniform vec2 uRes; uniform mat4 uPI;
float sceneZ(){ float d = texture2D(uDepth, gl_FragCoord.xy / uRes).r; vec4 p = uPI * vec4(0., 0., d*2. - 1., 1.); return -p.z / p.w; }`;
// Evaluates the scene's fog on premultiplied colour, whatever the fog chunk currently does.
export const FOG = /* glsl */`
#ifdef USE_FOG
{ vec4 keep = gl_FragColor; gl_FragColor = vec4(0., 0., 0., 1.); {
#include <fog_fragment>
 } vec3 ins = gl_FragColor.rgb; gl_FragColor = vec4(keep.rgb, 1.); {
#include <fog_fragment>
 } gl_FragColor = vec4(max(gl_FragColor.rgb - ins * (1. - keep.a), 0.), keep.a); }
#endif`;
