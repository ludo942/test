import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { DEPTH } from './env.js';
import { arrayTarget, mipmap } from './atlas.js';

// Screen-space projected decals: a thin box per mark, the real surface point comes from depth, so holes wrap corrugation and never float.
export const MARK = { concrete: [0, 1, 2], metal: [3, 4, 5], wood: [6, 7], dirt: [8, 9], glass: [10, 11], scorch: [12, 13], brick: [14, 15, 16], total: 17 };
const BAKE = /* glsl */`
precision highp float; precision highp sampler3D; varying vec2 vUv; layout(location = 1) out vec4 nrm; uniform sampler3D uN; uniform int uKind; uniform float uSeed; const float PI = 3.14159265;
vec4 N(vec2 p, float z){ return texture(uN, vec3(p, z + uSeed*.137)); }
float sat(float x){ return clamp(x, 0., 1.); }
float crack(vec2 p, float an, float len, float w){ vec2 d = vec2(cos(an), sin(an)); float t = dot(p, d), s = dot(p, vec2(-d.y, d.x)); s += (N(vec2(t*.9, an), .3).r - .5) * .34 * t + (N(vec2(t*2.6, an), .7).a - .5)*.06; return (1. - smoothstep(0., w * (1. - t/len) + .001, abs(s))) * step(0., t) * step(t, len); }
struct S { float h, a, r, m; vec3 c; };
S surf(vec2 p){
  S s; s.h = 0.; s.a = 0.; s.r = .9; s.m = 0.; s.c = vec3(.5); float an = atan(p.y, p.x), r = length(p); vec4 n = N(p*.35, .1), f = N(p*1.1, .4), g = N(p*2.6, .8); vec2 ring = vec2(cos(an), sin(an));
  if (uKind == 0 || uKind == 6) {
    vec2 pw = p + (vec2(n.r, f.r) - .5)*.22; float e = N(ring*.14, .2).g*.7 + N(ring*.34, .5).g*.3, R = .15 + .40*pow(e, 2.2); r = length(pw); float d = r / R; float spall = 1. - smoothstep(.86, 1., d);
    vec4 fc = N(p*.62, .55); float facet = pow(fc.g, 1.5)*.75 + f.b*.25; float hole = 1. - smoothstep(.055, .085, r + (f.r - .5)*.05);
    s.h = -spall * (.34 * (1. - d*.75) + .30*facet) - hole*.7; float cr = 0.; for (int i = 0; i < 5; i++) cr = max(cr, crack(p, uSeed*2.1 + float(i)*1.31 + sin(float(i)*7. + uSeed), .45 + .4*fract(float(i)*.37 + uSeed*.61), .012)); s.h -= cr*.12;
    float dust = sat(1. - r/.95) ; dust = dust*dust * (.35 + .65*n.g) * .55;
    s.c = mix(vec3(.50, .485, .455), vec3(.60, .575, .53), spall*facet); s.c *= mix(1., .56 + .5*facet, spall); s.c = mix(s.c, vec3(.07, .065, .06), hole*.95); s.c = mix(s.c, vec3(.10, .095, .09), cr*(1. - spall)); if (uKind == 6) s.c *= mix(vec3(1.05, .62, .50), vec3(1.12, .50, .34), spall) * (1. - .25*hole); s.a = max(max(spall, cr*.8), dust); s.r = .97;
  } else if (uKind == 1) {
    float w = (N(ring*.35, .3).r - .5); float R0 = .175 + .05*w; float hole = 1. - smoothstep(R0 - .012, R0 + .012, r); float lip = exp(-pow((r - R0 - .045) / .04, 2.)); float dent = 1. - smoothstep(R0, .62, r);
    float chip = 1. - smoothstep(.0, .05, r - (.27 + .22*N(ring*.16, .6).g + .08*N(ring*.5, .3).r + (f.a - .5)*.06)); float prim = 1. - smoothstep(0., .04, r - (.36 + .34*N(ring*.18, .9).g + .06*N(ring*.6, .4).r + (f.a - .5)*.10));
    s.h = -dent*.30 + lip*.30*(.4 + 1.1*N(ring*.30, .1).g) - hole*.9; float br = f.a*.35 + N(vec2(an*1.2, r*.4), .2).a*.65; s.c = mix(vec3(.17, .15, .135), vec3(.62, .60, .57) * (.75 + .5*br), chip); s.m = chip*.95; s.r = mix(.7, .30 + .25*br, chip);
    float soot = exp(-pow(max(r - R0, 0.) / .09, 2.))*.55; s.c = mix(s.c, vec3(.045), soot); s.m *= 1. - soot*.6; s.c = mix(s.c, vec3(.004), hole); s.m *= 1. - hole; s.r = mix(s.r, 1., hole); s.a = max(prim, hole);
  } else if (uKind == 2) {
    vec2 q = vec2(p.x*2.2, p.y); float fib = N(vec2(p.x*2.8, p.y*.16), .3).b*.6 + N(vec2(p.x*5., p.y*.3), .6).r*.4; float R = .40 + .55*(fib - .5) + .15*(n.r - .5); float d = length(q) / R; float tear = 1. - smoothstep(.82, 1., d); float hole = 1. - smoothstep(.13, .19, length(vec2(p.x*1.2, p.y)) + (fib - .5)*.13);
    s.h = -tear*(.14 + .30*fib) - hole*.7; s.c = mix(vec3(.50, .35, .20), vec3(.72, .55, .35), fib) ; s.c = mix(s.c, vec3(.03, .022, .015), hole); s.a = tear; s.r = .85;
  } else if (uKind == 3) {
    float R = .42 + .22*n.g; float d = r / R; float cr = 1. - smoothstep(.55, 1., d); float rim = exp(-pow((d - 1.05) / .24, 2.)); s.h = -cr*.55 + rim*.20*(.4 + f.g) + (g.b - .5)*.10; s.c = mix(vec3(.155, .115, .08), vec3(.24, .185, .13), rim*f.g) * (.7 + .5*g.b); s.c *= 1. - .55*cr; s.a = sat(1. - smoothstep(.95, 1.7, d + (f.b - .5)*.9)); s.r = 1.;
  } else if (uKind == 4) {
    float hole = 1. - smoothstep(.055, .07, r + (f.r - .5)*.04); float web = 0.; for (int i = 0; i < 13; i++) web = max(web, crack(p, float(i)*.4833 + sin(float(i)*3.7 + uSeed*5.)*.2, .35 + .62*fract(float(i)*.618 + uSeed*.31), .016));
    float a2 = an*2.07 + (n.r - .5); for (int i = 0; i < 3; i++) { float R = .13 + .15*float(i) + .07*(N(vec2(floor(a2*2.)*.37, float(i)*.21), .5).r - .5)*2.; web = max(web, (1. - smoothstep(.004, .012, abs(r - R))) * step(.66 + .05*float(i), N(vec2(floor(a2*2.)*.31, float(i)*.37), .2).b) * (1. - float(i)*.18)); }
    float frost = exp(-pow(r/.13, 2.)) * (.6 + .7*f.b); s.h = -web*.35 - hole*.4 + frost*(g.b)*.25; s.c = mix(vec3(.72, .78, .77), vec3(.02), hole); s.a = max(max(web*.75, sat(frost)*.85), hole*.9); s.r = .35;
  } else {
    float ray = N(ring*.75, .35).b*.6 + N(ring*1.9, .65).b*.4; float R = .42 + .52*pow(ray, 1.6); float d = r / R; float so = exp(-d*d*2.1) * (.72 + .5*n.g - .25*f.g); float ash = exp(-pow((r - .30) / .16, 2.)) * n.b * .5; float cr = 1. - smoothstep(.05, .20, r + (f.r - .5)*.13);
    s.h = -cr*.45*(.6 + f.b) + (g.b - .5)*.06*so; s.c = mix(vec3(.018, .017, .016), vec3(.16, .15, .14), ash); s.c = mix(s.c, vec3(.22, .205, .19)*(.4 + f.b*.8), cr*.75); s.a = sat(max(so*1.05, cr)) * (1. - smoothstep(.82, 1., r)); s.r = .98;
  }
  s.a *= 1. - smoothstep(.88, 1., max(abs(p.x), abs(p.y))); return s;
}
void main(){ vec2 p = vUv*2. - 1.; float e = 1. / 128.; S s = surf(p); float hx = surf(p + vec2(e, 0.)).h - surf(p - vec2(e, 0.)).h, hy = surf(p + vec2(0., e)).h - surf(p - vec2(0., e)).h; vec3 n = normalize(vec3(-hx, -hy, 2.*e*2.2));
  gl_FragColor = vec4(sqrt(s.c), s.a); nrm = vec4(n.xy*.5 + .5, s.r, s.m); }`;

export function createDecals(ctx, frame, noiseTex, cap, size = 256) {
  const { renderer, scene } = ctx;
  const rt = arrayTarget(size, MARK.total, { anisotropy: 4 });
  const bm = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE, uniforms: { uN: { value: noiseTex }, uKind: { value: 0 }, uSeed: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }), q = new FullScreenQuad(bm), old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
  ['concrete', 'metal', 'wood', 'dirt', 'glass', 'scorch', 'brick'].forEach((k, i) => MARK[k].forEach((l, j) => { bm.uniforms.uKind.value = i; bm.uniforms.uSeed.value = j * 1.37 + i; renderer.setRenderTarget(rt, l); q.render(renderer); }));
  mipmap(renderer, rt); renderer.setRenderTarget(old); renderer.autoClear = ac; bm.dispose(); q.dispose();

  const geo = new THREE.BoxGeometry(1, 1, 1), info = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aInfo', info);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tCol: { value: rt.textures[0] }, tNrm: { value: rt.textures[1] }, uDepth: frame.u.uDepth, uHasDepth: frame.u.uHasDepth, uRes: frame.u.uRes, uPI: frame.u.uPI });
    const vary = 'varying vec4 vInfo; varying vec3 vDC, vDX, vDY, vDZ;\n';
    s.vertexShader = vary + 'attribute vec4 aInfo;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 0., 1.);').replace('#include <begin_vertex>', `#include <begin_vertex>
      vInfo = aInfo; mat4 dm = modelViewMatrix * instanceMatrix; vDC = dm[3].xyz; vDX = dm[0].xyz / dot(dm[0].xyz, dm[0].xyz); vDY = dm[1].xyz / dot(dm[1].xyz, dm[1].xyz); vDZ = dm[2].xyz / dot(dm[2].xyz, dm[2].xyz);`);
    s.fragmentShader = vary + 'uniform highp sampler2DArray tCol, tNrm; vec3 dView; vec4 dNR;\n' + DEPTH + '\n' + s.fragmentShader
      .replace('void main() {', `void main() {
      if (uHasDepth < .5) discard; float dd = texture2D(uDepth, gl_FragCoord.xy / uRes).r; vec4 dp = uPI * vec4(gl_FragCoord.xy / uRes * 2. - 1., dd*2. - 1., 1.); vec3 P = dp.xyz / dp.w; dView = -P; vec3 gx = dFdx(P), gy = dFdy(P);
      vec3 rel = P - vDC, L = vec3(dot(rel, vDX), dot(rel, vDY), dot(rel, vDZ)); vec2 duv = L.xy + .5; vec2 du = dFdx(duv), dv = dFdy(duv); if (any(greaterThan(abs(L), vec3(.5)))) discard;
      vec3 gN = normalize(cross(gx, gy)), aN = normalize(vDZ); float facing = dot(gN, aN); if (facing < .25) discard;
      du = clamp(du, -.25, .25); dv = clamp(dv, -.25, .25);`)
      .replace('#include <map_fragment>', `vec4 dc = textureGrad(tCol, vec3(duv, vInfo.x), du, dv); dNR = textureGrad(tNrm, vec3(duv, vInfo.x), du, dv); diffuseColor.rgb = dc.rgb * dc.rgb * vInfo.z; diffuseColor.a = dc.a * vInfo.y * smoothstep(.25, .5, facing);  if (diffuseColor.a < .01) discard;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dNR.z;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = dNR.w;')
      .replace('#include <normal_fragment_maps>', 'vec3 bN = facing > .96 ? aN : gN; vec3 nt = vec3(dNR.xy*2. - 1., 0.); nt.z = sqrt(max(0., 1. - dot(nt.xy, nt.xy))); nt = normalize(vec3(nt.xy * .75, max(nt.z, .45))); normal = normalize(normalize(vDX)*nt.x + normalize(vDY)*nt.y + bN*nt.z);')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('vViewPosition', 'dView'));
  };
  const mesh = new THREE.InstancedMesh(geo, mat, cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 1e6; scene.add(mesh);
  // Always drawn (degenerate when empty): this is the hook that resolves depth after the opaque pass.
  mesh.onBeforeRender = (r, sc, cam) => { if (cam === ctx.camera) frame.grab(); };
  const items = Array.from({ length: cap }, () => ({ on: false, born: 0, life: 60, body: null, local: new THREE.Matrix4(), size: 0, alpha: 1 })), M = new THREE.Matrix4(), B = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), p = new THREE.Vector3(), qt = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1); let head = 0, used = 1;
  for (let i = 0; i < cap; i++) M.makeScale(0, 0, 0).toArray(mesh.instanceMatrix.array, i * 16); mesh.count = 1;
  const bodyM = (b, o) => { const t = b.translation(), r = b.rotation(); return o.compose(p.set(t.x, t.y, t.z), qt.set(r.x, r.y, r.z, r.w), one); };
  return { mesh, get live() { let n = 0; for (const i of items) n += i.on; return n; },
    add(point, normal, kind, size, { depth = Math.max(.05, size * .8), roll = 0, tint = 1, alpha = 1, life = 60, body = null, variant = 0, up = null } = {}) {
      const l = MARK[kind]; if (!l) return; const it = items[head], i = head; head = (head + 1) % cap; used = Math.max(used, i + 1); Z.copy(normal).normalize(); if (up) X.crossVectors(up, Z); else X.set(Math.abs(Z.y) > .9 ? 1 : 0, Math.abs(Z.y) > .9 ? 0 : 1, 0).cross(Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X);
      const c = Math.cos(roll), s = Math.sin(roll); p.copy(X); X.multiplyScalar(c).addScaledVector(Y, s); Y.multiplyScalar(c).addScaledVector(p, -s);
      M.makeBasis(X.multiplyScalar(size), Y.multiplyScalar(size), Z.multiplyScalar(depth)); M.setPosition(point.x, point.y, point.z); M.toArray(mesh.instanceMatrix.array, i * 16); it.on = true; it.born = frame.u.uTime.value; it.life = life; it.alpha = alpha; it.body = body && body.isDynamic?.() ? body : null; if (it.body) it.local.copy(bodyM(it.body, B).invert()).multiply(M);
      info.setXYZW(i, l[variant % l.length], alpha, tint, 0); info.needsUpdate = mesh.instanceMatrix.needsUpdate = true; mesh.count = used;
    },
    clear() { for (let i = 0; i < used; i++) { items[i].on = false; items[i].body = null; M.makeScale(0, 0, 0).toArray(mesh.instanceMatrix.array, i * 16); } used = 1; head = 0; mesh.count = 1; mesh.instanceMatrix.needsUpdate = true; },
    update(time) {
      for (let i = 0; i < used; i++) { const it = items[i]; if (!it.on) continue; const a = it.life - (time - it.born); if (a < 3) { info.setY(i, it.alpha * Math.max(0, a / 3)); info.needsUpdate = true; if (a <= 0) { it.on = false; it.body = null; M.makeScale(0, 0, 0).toArray(mesh.instanceMatrix.array, i * 16); mesh.instanceMatrix.needsUpdate = true; continue; } }
        if (it.body) { if (!it.body.isValid()) { it.on = false; it.body = null; M.makeScale(0, 0, 0).toArray(mesh.instanceMatrix.array, i * 16); mesh.instanceMatrix.needsUpdate = true; } else if (!it.body.isSleeping()) { bodyM(it.body, B).multiply(it.local).toArray(mesh.instanceMatrix.array, i * 16); mesh.instanceMatrix.needsUpdate = true; } } }
    },
    textures: rt.textures,
    dispose() { scene.remove(mesh); mesh.dispose(); geo.dispose(); mat.dispose(); rt.dispose(); } };
}
