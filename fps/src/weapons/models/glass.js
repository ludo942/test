import * as THREE from 'three';
// Collimated reticles: the pattern is a function of view angle against the sight axis, so it stays on target wherever the eye is and clips to the window.
const RET = {
  ring: `float r = length(q) / S, a = atan(q.y, q.x); I = 1. - smoothstep(.0014 / S - aa, .0014 / S + aa, r); float ring = 1. - smoothstep(.00060 / S - aa * .5, .00060 / S + aa, abs(r - .0145 / S)); float gap = smoothstep(.13, .16, abs(mod(a + .7854, 1.5708) - .7854)); I = max(I, ring * mix(1., gap, 1.)); vec2 t = abs(q); float tick = max(step(t.x, .0006) * step(abs(t.y - .0165), .0022), step(t.y, .0006) * step(abs(t.x - .0165), .0022)); I = max(I, tick);`,
  dot: `float r = length(q); I = 1. - smoothstep(.0026 - AA, .0026 + AA, r);`,
  tri: `vec2 p = q / .011; float e = max(abs(p.x) * .866 + p.y * .5, -p.y * 1.) ; float w = AA / .011; I = (1. - smoothstep(.10 - w * .5, .10 + w, abs(e - .42))) ; I = max(I, 1. - smoothstep(.0012 - AA, .0012 + AA, length(q))); float up = step(abs(q.x), .0006) * step(-.024, q.y) * step(q.y, -.008); I = max(I, up);`,
};
const vs = `varying vec3 vV; varying vec3 vL; void main() { vL = position; vec4 p = modelViewMatrix * vec4(position, 1.); vV = p.xyz; gl_Position = projectionMatrix * p; }`;
export function reflexGlass(spec, { reticle = 'ring', color = 0xff2a10, tint = 0x9fd8ff } = {}) {
  const g = new THREE.PlaneGeometry(spec.w * .001, spec.h * .001).rotateX(-.10), u = { uCol: { value: new THREE.Color(color) }, uBright: { value: 7 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .08, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); m.customProgramCacheKey = () => 'vm-glass-' + reticle; m.userData.u = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGV, vGL; varying mat3 vGM;').replace('#include <project_vertex>', '#include <project_vertex>\nvGV = mvPosition.xyz; vGL = vec3(position.xy, 0.); vGM = mat3(modelViewMatrix);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGV, vGL; varying mat3 vGM; uniform vec3 uCol; uniform float uBright; float gF;')
      .replace('#include <map_fragment>', `vec2 gc = vGL.xy / vec2(${(spec.w * .0005).toFixed(5)}, ${(spec.h * .0005).toFixed(5)}); gF = 1. - abs(dot(normalize(vGV), normalize(vGM[2]))); diffuseColor.rgb = mix(vec3(.007, .0085, .010), vec3(.030, .018, .022), smoothstep(.02, .35, gF)) + .35 * pow(gF, 5.);`)
      .replace('#include <opaque_fragment>', /* glsl */`
  vec3 d = transpose(vGM) * vGV; vec2 q = d.xy / max(1e-5, -d.z); float AA = max(fwidth(q.x), fwidth(q.y)) * .75 + 1e-6, aa = AA, S = 1., I = 0.; ${RET[reticle].replace(/ \/ S/g, '')}
  float rim = smoothstep(.80, 1., max(abs(gc.x), abs(gc.y))); vec3 body = vec3(.003, .004, .004) + rim * vec3(.004, .005, .005); gl_FragColor = vec4((reflectedLight.directSpecular + reflectedLight.indirectSpecular) * .7 + body + uCol * uBright * clamp(I, 0., 1.) * step(d.z, 0.), .07 + .10 * rim + gF * .06);`); };
  const mesh = new THREE.Mesh(g, m); mesh.position.set(0, spec.y * .001, -spec.uFront * .001); mesh.renderOrder = 10;
  return { group: mesh, uniforms: u, setAds() {} };
}
// Eyepiece for a magnified optic. A depth-only disc punches the tube out of the way while aiming, so the magnified world fills the ocular.
export function scopeGlass(spec, { color = 0xff3010 } = {}) {
  const grp = new THREE.Group(), R = spec.r * .001, geo = new THREE.CircleGeometry(R * 1.07, 64), u = { uAds: { value: 0 }, uCol: { value: new THREE.Color(color) }, uR: { value: R } };
  const mask = new THREE.Mesh(new THREE.CircleGeometry(R * 1.07, 96), new THREE.MeshBasicMaterial({ colorWrite: false })); mask.renderOrder = -20; mask.position.z = -.0012; mask.visible = false; grp.add(mask);
  // Depth stamps for the lens pass: the image inside the ocular counts as infinitely far (sharp), the bare world around it as close (soft).
  const stamp = (geo, order, z, frag) => { const s = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, colorWrite: false, depthWrite: true, depthFunc: z, vertexShader: frag === 2 ? 'uniform float uZ; void main() { vec4 p = projectionMatrix * vec4(0., 0., -uZ, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = p.z / p.w * gl_Position.w; }' : frag ? 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }' : 'uniform float uZ; void main() { vec4 p = projectionMatrix * vec4(0., 0., -uZ, 1.); gl_Position = vec4(position.xy * p.w, p.zw); }', fragmentShader: frag === true ? 'void main() { gl_FragDepth = 1.; gl_FragColor = vec4(0.); }' : 'void main() { gl_FragColor = vec4(0.); }', uniforms: { uZ: { value: frag === 2 ? .195 : .13 } } })); s.renderOrder = order; s.frustumCulled = false; s.visible = false; grp.add(s); return s; };
  const near = stamp(new THREE.PlaneGeometry(2, 2), 900, THREE.LessDepth, false), far = stamp(new THREE.CircleGeometry(R * 1.07, 96), 901, THREE.AlwaysDepth, true), body = stamp(new THREE.RingGeometry(R * 1.065, R * 1.42, 96, 1), 902, THREE.AlwaysDepth, 2);
  const lens = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: `varying mat3 vM; ${vs.replace('vL = position;', 'vL = position; vM = mat3(modelViewMatrix);')}`,
    fragmentShader: /* glsl */`varying vec3 vV, vL; varying mat3 vM; uniform float uAds, uR; uniform vec3 uCol;
void main() { vec3 d = transpose(vM) * vV; vec2 q = d.xy / max(1e-5, -d.z); float r = length(vL.xy) / uR, aa = max(fwidth(q.x), 1e-6);
  vec2 off = q - vL.xy / .0568; float pupil = smoothstep(1., .955, length(vL.xy / uR + off * 2.2)); float vig = pupil * smoothstep(.992, .972, r);
  vec2 a = abs(q); float w = .00042; float line = max((1. - smoothstep(w, w + aa, a.x)) * step(q.y, -.004), (1. - smoothstep(w, w + aa, a.y)) * step(.004, a.x)); float th = max((1. - smoothstep(.0016, .0016 + aa, a.x)) * step(q.y, -.085), (1. - smoothstep(.0016, .0016 + aa, a.y)) * step(.085, a.x));
  float h = 0.; for (int i = 1; i < 6; i++) { float k = float(i) * .0132; h = max(h, step(a.x, .0052 - .0004 * float(i)) * (1. - smoothstep(w, w + aa, abs(q.y + k)))); h = max(h, step(a.y, .0032) * (1. - smoothstep(w, w + aa, abs(a.x - k)))); }
  float ink = max(max(line, th), h), dot_ = 1. - smoothstep(.0011, .0011 + aa, length(q)); vec3 dark = vec3(.005, .006, .008) + vec3(.05, .07, .10) * pow(1. - abs(normalize(vV).z), 2.) + vec3(.012, .017, .026) * smoothstep(.2, .9, r) * smoothstep(-.6, .8, vL.y / uR);
  vec2 dir = vL.xy / max(1e-6, length(vL.xy)); float fall = .34 * pow(smoothstep(.45, 1., r), 2.2), top = .5 + .5 * dot(dir, normalize(vec2(-.45, .9)));
  float lip = smoothstep(1.004, 1.012, r) * smoothstep(1.040, 1.028, r), wall = smoothstep(.985, 1.0, r) * smoothstep(1.07, 1.03, r);
  vec3 coat = vec3(.0035, .0055, .0085) * pow(r, 6.) * top;
  vec3 fringe = (vec3(.060, .018, .004) * smoothstep(.020, .0, abs(r - .952)) + vec3(.004, .018, .065) * smoothstep(.016, .0, abs(r - .970))) * .38;
  float alpha = mix(1., max(1. - vig * (1. - fall), ink * .97), uAds); vec3 c = dark * (1. - uAds) + vec3(.002, .004, .006) * uAds * vig + (coat + fringe * (.35 + .65 * top)) * uAds * vig + uAds * (lip * (vec3(.012) + vec3(.07, .068, .066) * pow(top, 4.)) + wall * vec3(.004)) + uCol * 6. * dot_ * uAds * vig; gl_FragColor = vec4(c, alpha); }` })); lens.renderOrder = 11; grp.add(lens);
  grp.position.set(0, spec.y * .001, -spec.uRear * .001); return { group: grp, uniforms: u, setAds(a) { u.uAds.value = THREE.MathUtils.smoothstep(a, .62, .95); mask.visible = near.visible = far.visible = body.visible = a > .62; } };
}
export function objectiveGlass(spec) { const m = new THREE.Mesh(new THREE.CircleGeometry(spec.r * .001, 40), new THREE.MeshStandardMaterial({ color: 0x1c1430, metalness: 1, roughness: .05 })); m.position.set(0, spec.y * .001, -spec.uFront * .001); m.rotation.y = Math.PI; return m; }
