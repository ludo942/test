import * as THREE from 'three';
import { NOISE } from './noise.glsl.js';
import { RECIPES, LAYERS } from './recipes.js';

const VERT = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Pass 1: recipe -> albedo+height (metres), rough/channel/ao. Pass 2: height -> normal + occlusion, packed to two 8-bit textures.
const PASS1 = (body, layered) => `precision highp float; precision highp int; in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform float T; uniform vec2 aspect; uniform sampler2D src;
struct S{ vec3 a; float h; float r; float m; float ao; };
${NOISE}
vec3 RUST(float t){ return mix(mix(hx(0x2e1a12),hx(0x6b3417),rm(t,.1,.5)),hx(0xa8602c),rm(t,.55,.95)); }
${LAYERS}
void surface(vec2 uv, inout S s){ ${body} }
void main(){ S s=S(vec3(.5),0.,.8,0.,1.); surface(vUv,s); ${layered ? 'vec3 c=s.a+s.m; s.m=clamp(s.m/max(dot(c,vec3(.3,.5,.2)),1e-3),0.,1.); s.a=c;' : ''} o0=vec4(max(s.a,vec3(0)),s.h); o1=vec4(s.r,s.m,s.ao,1.); }`;
const PASS2 = `precision highp float; in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D a0,a1; uniform vec2 texel, metres; uniform float aoK; uniform vec2 hRange; uniform float useH;
float H(vec2 o){ return texture(a0,vUv+o*texel).a; }
void main(){
  vec4 c=texture(a0,vUv), d=texture(a1,vUv);
  float l=H(vec2(-1,0)),r=H(vec2(1,0)),b=H(vec2(0,-1)),t=H(vec2(0,1));
  float dx=(r-l)*.5+.25*(H(vec2(1,1))-H(vec2(-1,1))+H(vec2(1,-1))-H(vec2(-1,-1))), dy=(t-b)*.5+.25*(H(vec2(1,1))-H(vec2(1,-1))+H(vec2(-1,1))-H(vec2(-1,-1)));
  vec3 n=normalize(vec3(-dx*.5/metres.x,-dy*.5/metres.y,1.));
  float occ=0.;
  for(int k=0;k<3;k++){ float R=k==0?2.5:k==1?8.:24., m=0.; for(int i=0;i<8;i++){ float an=(float(i)+.37*float(k))*.7853982; vec2 q=vec2(cos(an),sin(an))*R; m+=max(0.,(H(q)-c.a)/(R*metres.x)); } occ+=m/8.; }
  float ao=d.b/(1.+aoK*occ);
  o0=vec4(c.rgb, useH>.5 ? clamp((c.a-hRange.x)/(hRange.y-hRange.x),0.,1.) : d.g);
  o1=vec4(n.xy*.5+.5, clamp(d.r,.03,1.), ao);
}`;
// Scanned files -> the same two textures.
const PACK = `precision highp float; in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D tA,tN,tR,tH; uniform float useH, hasH; uniform vec3 tintOut;
void main(){ vec3 a=texture(tA,vUv).rgb, n=texture(tN,vUv).xyz, r=texture(tR,vUv).rgb; float h=hasH>.5?texture(tH,vUv).r:dot(a,vec3(.33)); o0=vec4(a/tintOut, useH>.5?h:r.b); o1=vec4(n.xy,max(r.g,.03),r.r); }`;

export function createBaker(renderer, { scale = 1, anisotropy = 8 } = {}) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const mats = new Map(), scratch = new Map(), stats = { ms: 0, sets: 0, bytes: 0 };
  const mk = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const recipeMat = (name) => { if (!mats.has(name)) { const r = RECIPES[name]; mats.set(name, mk(PASS1(r.glsl, r.layered), { T: { value: r.tile }, aspect: { value: new THREE.Vector2(1, 1) }, src: { value: null } })); } return mats.get(name); };
  const pass2 = mk(PASS2, { a0: { value: null }, a1: { value: null }, texel: { value: new THREE.Vector2() }, metres: { value: new THREE.Vector2() }, aoK: { value: 1 }, hRange: { value: new THREE.Vector2() }, useH: { value: 0 } });
  let packMat = null;
  const draw = (mat, rt) => {
    const prev = renderer.getRenderTarget(), auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    quad.material = mat; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(prev); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh;
  };
  const target = (w, h, clamp, linear) => {
    const wrap = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    const rt = new THREE.WebGLRenderTarget(w, h, { count: 2, depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap, wrapT: wrap, anisotropy });
    if (!linear) rt.textures[0].colorSpace = THREE.SRGBColorSpace; stats.bytes += w * h * 8 * 4 / 3; return rt;
  };
  const tmp = (w, h, clamp) => { const k = `${w}x${h}${clamp}`; if (!scratch.has(k)) { const wrap = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; scratch.set(k, new THREE.WebGLRenderTarget(w, h, { count: 2, depthBuffer: false, type: THREE.HalfFloatType, wrapS: wrap, wrapT: wrap, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); } return scratch.get(k); };
  return {
    stats,
    // KHR_parallel_shader_compile lets the driver build every recipe at once instead of one stall per set.
    async precompile(names) { if (!renderer.extensions.has('KHR_parallel_shader_compile')) return; const g = new THREE.Group(); for (const n of names) { const m = new THREE.Mesh(quad.geometry, recipeMat(n)); m.frustumCulled = false; g.add(m); } g.add(new THREE.Mesh(quad.geometry, pass2)); await renderer.compileAsync(g, cam); },
    bake(name, { src = null, size = null } = {}) {
      const t0 = performance.now(), r = RECIPES[name], w = Math.max(64, Math.round((size?.[0] || r.res || 1024) * scale)), h = Math.max(64, Math.round((size?.[1] || r.res || 1024) * scale));
      const m = recipeMat(name), a = tmp(w, h, !!r.clamp), rt = target(w, h, !!r.clamp, r.linear), mw = size?.[2] || r.tile, mh = size?.[3] || r.tile;
      m.uniforms.src.value = src; m.uniforms.aspect.value.set(mw, mh); draw(m, a);
      const u = pass2.uniforms; u.a0.value = a.textures[0]; u.a1.value = a.textures[1]; u.texel.value.set(1 / w, 1 / h); u.metres.value.set(mw / w, mh / h); u.aoK.value = r.ao ?? 1; u.useH.value = r.height ? 1 : 0; u.hRange.value.set(...(r.height || [0, 1])); draw(pass2, rt);
      stats.ms += performance.now() - t0; stats.sets++; return rt;
    },
    // albedo/normal/arm are loaded textures (GL-convention normals, ARM = occlusion, roughness, metalness)
    pack({ albedo, normal, arm, height }, { useHeight, tint = [1, 1, 1] }) {
      packMat ||= mk(PACK, { tA: { value: null }, tN: { value: null }, tR: { value: null }, tH: { value: null }, useH: { value: 0 }, hasH: { value: 0 }, tintOut: { value: new THREE.Vector3(1, 1, 1) } });
      const u = packMat.uniforms; u.tA.value = albedo; u.tN.value = normal; u.tR.value = arm; u.tH.value = height || albedo; u.hasH.value = height ? 1 : 0; u.useH.value = useHeight ? 1 : 0; u.tintOut.value.fromArray(tint);
      const rt = target(albedo.image.width, albedo.image.height, false); draw(packMat, rt); return rt;
    },
    releaseScratch() { for (const t of scratch.values()) t.dispose(); scratch.clear(); for (const m of mats.values()) m.dispose(); },
  };
}
