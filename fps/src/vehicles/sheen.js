import * as THREE from 'three';

// The night in the paint and the glass of a car: lamp rows, lit house fronts and the glow above them, looked up along the mirrored ray in the space of the road, so that everything slides over the body as the car drives.
// No picture and no extra draw call. Off (uNight.x = 0) wherever nobody sets it.
const PAINT = [.05, .8, 2.6], GLASS = [.055, .85, 3.], FRONT = 24;                // share of the light mirrored head on, share added at a grazing angle and how fast it comes; metres from the middle of the road to the house fronts
export const night = { uNight: { value: new THREE.Vector4(0, 0, 0, 0) }, uRoad: { value: new THREE.Vector4(0, 0, 0, 1) }, uRow: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uRowLight: { value: [new THREE.Vector3(), new THREE.Vector3()] } };
// strength (0 off), share of tunnel, and the lamp rows: { origin, axis, spacing, offset, rows: [{ x, y, color, intensity }] }
export function setNight(k, tunnel = 0, R = null) {
  night.uNight.value.set(k, tunnel, R?.spacing || 25, R?.offset || 0); if (!R) return; night.uRoad.value.set(R.origin.x, R.origin.z, R.axis.x, R.axis.z);
  for (let i = 0; i < 2; i++) { const w = R.rows[i]; night.uRow.value[i].set(w ? w.x : 0, w ? w.y + R.origin.y : 9, 0, 0); if (w) night.uRowLight.value[i].set(w.color.r, w.color.g, w.color.b).multiplyScalar(w.intensity * R.gain / 200); else night.uRowLight.value[i].set(0, 0, 0); }
}
const GLSL = /* glsl */`
uniform vec4 uNight, uRoad, uRow[2]; uniform vec3 uRowLight[2];
float nH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// what a mirror at p sees along r: x along the road, y up, z across it
vec3 nightSky(vec3 p, vec3 r) {
  vec2 e = p.xz - uRoad.xy, sd = vec2(uRoad.w, -uRoad.z); float along = dot(e, uRoad.zw), across = dot(e, sd), ra = dot(r.xz, uRoad.zw), rs = dot(r.xz, sd), up = r.y;
  vec3 col = mix(vec3(.30, .165, .10), vec3(.035, .050, .10), smoothstep(0., .55, up));
  { float az = rs / max(abs(ra), .05) * 9. + sign(ra) * 5.3, b = floor(az), h1 = nH(vec2(b, 3.)), top = .09 + .34 * h1 * h1 + .06 * step(.5, fract(az * 1.7)) * h1, e1 = up / max(length(r.xz), .1), px = fwidth(e1) + .002; vec2 w1 = vec2(az * 7., e1 * 60.), f1 = fwidth(w1);   // towers at the end of the road
    vec3 tower = mix(vec3(.055, .042, .045), vec3(.018, .022, .040), smoothstep(.0, .12, e1)) + vec3(1.1, .68, .30) * step(.62, nH(floor(w1))) * smoothstep(.25, .5, fract(w1.y)) * smoothstep(.95, .75, fract(w1.y)) * smoothstep(.2, .45, fract(w1.x)) * smoothstep(1., .8, fract(w1.x)) * (1. - smoothstep(.4, 1.1, max(f1.x, f1.y))) * .8; col = mix(col, tower, smoothstep(top + px, top - px, e1)); }
  float d = (${FRONT.toFixed(1)} - sign(rs) * across) / max(abs(rs), .045), z = along + ra * d, y = p.y + up * d, blur = clamp(d / 260., 0., 1.);                                     // the house fronts on the side the ray leaves by
  float lot = floor(z / 17.), tall = 9. + 24. * nH(vec2(lot, sign(rs))), wall = smoothstep(tall + .4 + blur * 6., tall - .4 - blur * 6., y); vec2 w = vec2(z / 2.6, y / 3.1), c = fract(w), f = fwidth(w); float fine = 1. - smoothstep(.35, .9, max(f.x, f.y)), lit = step(.66, nH(floor(w) + sign(rs) * 7.));
  float pane = smoothstep(.18, .26, c.x) * smoothstep(.82, .74, c.x) * smoothstep(.25, .33, c.y) * smoothstep(.85, .77, c.y); vec3 front = mix(vec3(.022, .024, .034), vec3(.060, .040, .028), smoothstep(12., 2., y)) + vec3(1.05, .62, .26) * mix(.10, pane * lit, fine) * .75;
  col = mix(col, front, wall); col = mix(col, vec3(.15, .115, .09) * (.8 + .2 * step(.06, fract(z / 6.))), smoothstep(3.6, 3.3, y) * step(0., up));                                 // sound wall along the lanes
  float rz = (along + ra * (5.3 - p.y) / max(up, .02)) / 8., beam = mix(.5, smoothstep(.45, .55, fract(rz)), 1. - smoothstep(.1, .4, fwidth(rz))); vec3 roof = mix(vec3(.30, .17, .07), vec3(.42, .25, .11), beam);  col = mix(col, roof, uNight.y);
  if (up > .015) for (int i = 0; i < 2; i++) { float t = (uRow[i].y - p.y) / up, a = (along + ra * t - uNight.w) / uNight.z, da = (fract(a + .5) - .5) * uNight.z, dc = across + rs * t - uRow[i].x, wa = .55 + t * .045 + uNight.y * .5, wc = .28 + t * .022; float hot = exp(-(da * da) / (wa * wa) - (dc * dc) / (wc * wc)), halo = exp(-(da * da) / (wa * wa * 14.) - (dc * dc) / (wc * wc * 14.)); col += uRowLight[i] * (hot * 40. + halo * 1.6) * exp(-t * .012); }
  return mix(col, mix(vec3(.020, .021, .026), vec3(.05, .032, .02), uNight.y), smoothstep(.10, -.10, up));                                                                          // the road below the horizon
}
vec3 nightSheen(vec3 n, vec3 view, vec3 k, float smoothed) {
  vec3 v = normalize((vec4(view, 0.) * viewMatrix).xyz), N = normalize((vec4(n, 0.) * viewMatrix).xyz), p = cameraPosition - (vec4(view, 0.) * viewMatrix).xyz; return nightSky(p, reflect(-v, N)) * (k.x + k.y * pow(1. - clamp(dot(N, v), 0., 1.), k.z)) * uNight.x * smoothed;
}`;
const SILL = ' diffuseColor.rgb *= mix(1., .38, mirror * smoothstep(.66, .24, (cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz).y));';   // road dirt along the lower edge
const vec = (a) => `vec3(${a.map((x) => x.toFixed(3)).join(', ')})`;
// Adds the sheen to a shader before it is compiled. `where` is a GLSL expression for how much of the surface mirrors.
export function sheen(s, where, glass = false) {
  Object.assign(s.uniforms, night); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${GLSL}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif (uNight.x > 0.) { float mirror = ${where}; if (mirror > .02) totalEmissiveRadiance += nightSheen(normalize(mix(normal, normalize(vNormal), .97)), vViewPosition, ${vec(glass ? GLASS : PAINT)}, mirror);${glass ? '' : SILL} }`);
}
