import * as THREE from 'three';
// Loads the baked soldiers (see build/) and owns their shared geometry and materials. Bones rest with identity rotation, so a bone's world quaternion is also its deformation.
const files = import.meta.glob('./assets/*.{bin,webp}', { query: '?url', import: 'default', eager: true }), KINDS = ['rifle', 'breach', 'marks'];
const urls = (k, lite) => { const f = (x) => files[`./assets/${k}${lite ? '_s' : ''}${x}`]; return { bin: f('.bin'), c: f('_c.webp'), n: f('_n.webp'), m: f('_m.webp') }; };

// 2 cm tile of ripstop weave as a tangent-space normal, height in blue for a touch of thread occlusion.
function weave() {
  const N = 128, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4), T = 16, s = N / T;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), fu = u - i - .5, fv = v - j - .5, over = (i + j) & 1, a = over ? Math.cos(fu * 3) * (.75 + .25 * Math.cos(fv * 3)) : Math.cos(fv * 3) * (.75 + .25 * Math.cos(fu * 3)); h[y * N + x] = a + ((i % 8 === 0) || (j % 8 === 0) ? 1.0 : 0); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = (a, b) => h[((b + N) % N) * N + (a + N) % N], k = (y * N + x) * 4; d[k] = 127.5 + 62 * (g(x - 1, y) - g(x + 1, y)); d[k + 1] = 127.5 + 62 * (g(x, y - 1) - g(x, y + 1)); d[k + 2] = 90 + 105 * h[y * N + x]; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// All detail levels of a soldier share one buffer; a mesh picks its level with the draw range, and casts its shadow from the last one, a closed low hull.
function geometries(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  let v0 = 0, start = 0, at = 0; const nv = head.lods.reduce((a, l) => a + l.v, 0), ni = head.lods.reduce((a, l) => a + l.i, 0), I = new Uint32Array(ni), parts = {}; const put = (name, T, size, norm, src, v) => { const p = parts[name] ||= { a: new T(nv * size), size, norm }; p.a.set(src, v * size); };
  const lods = head.lods.map((l) => {
    let o = base + l.o; const take = (T, c) => { const a = new T(buf.slice(o, o + c * T.BYTES_PER_ELEMENT)); o += Math.ceil(c * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
    const q = take(Uint16Array, l.v * 3), pos = new Float32Array(l.v * 3); for (let i = 0; i < pos.length; i++) { const a = i % 3; pos[i] = l.lo[a] + q[i] / 65535 * (l.hi[a] - l.lo[a]); }
    put('position', Float32Array, 3, false, pos, v0); put('normal', Int8Array, 4, true, take(Int8Array, l.v * 4), v0); put('tangent', Int8Array, 4, true, take(Int8Array, l.v * 4), v0); put('uv', Uint16Array, 2, true, take(Uint16Array, l.v * 2), v0); put('skinWeight', Uint8Array, 4, true, take(Uint8Array, l.v * 4), v0); put('skinIndex', Uint8Array, 4, false, take(Uint8Array, l.v * 4), v0);
    const ix = take(l.v < 65536 ? Uint16Array : Uint32Array, l.i); for (let i = 0; i < l.i; i++) I[at++] = ix[i] + v0; if (l.t == null) put('tint', Uint8Array, 4, true, new Uint8Array(l.v * 4).fill(255), v0); else { const c = new Uint8Array(buf, base + l.t, l.v * 4); put('tint', Uint8Array, 4, true, c, v0); } const r = { start, count: l.i, v0, v1: v0 + l.v, tris: l.i / 3 }; v0 += l.v; start += l.i; return r;
  });
  const geometry = new THREE.BufferGeometry(); for (const k in parts) geometry.setAttribute(k, new THREE.BufferAttribute(parts[k].a, parts[k].size, parts[k].norm)); geometry.setIndex(new THREE.BufferAttribute(I, 1)); geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.3);
  return { bones: head.bones, points: head.points, dens: head.dens, lods, geometry };
}
export async function loadSoldiers(ctx) {
  const tl = new THREE.TextureLoader(), aniso = Math.min(ctx.settings.quality === 'low' ? 2 : 8, ctx.renderer.capabilities.getMaxAnisotropy()), detail = weave(), out = {}, lite = ctx.settings.quality === 'low';   // half-size textures and no dense levels on phones
  const tex = async (u, srgb) => { const t = await tl.loadAsync(u); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  await Promise.all(KINDS.map(async (k) => {
    const u = urls(k, lite);
    const [buf, map, normalMap, orm] = await Promise.all([fetch(u.bin).then((r) => { if (!r.ok) throw new Error(`soldier ${k}: ${r.status}`); return r.arrayBuffer(); }), tex(u.c, true), tex(u.n), tex(u.m)]), d = geometries(buf);
    const mat = new THREE.MeshStandardMaterial({ name: `soldier_${k}`, map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, envMapIntensity: 1 }), uni = { uWeave: { value: detail }, uTile: { value: 1 / (d.dens * .02) }, uFade: { value: 1 }, uDye: { value: new THREE.Vector3(1, 1, 1) }, uDye2: { value: new THREE.Vector3(1, 1, 1) } };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uWeave; uniform float uTile, uFade; uniform vec3 uDye, uDye2; float gWeave = 0., gThread = 1.;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uFade < 1.) { float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (ign > uFade) discard; }')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.; { float k = texelRoughness.b; vec2 g = vTint.a < .5 ? vec2(step(.15, vTint.a) * step(vTint.a, .31), step(.31, vTint.a)) : vec2(smoothstep(.15, .18, k) * smoothstep(.29, .26, k), smoothstep(.26, .29, k) * smoothstep(.37, .345, k)); diffuseColor.rgb *= mix(vec3(1.), uDye, g.x) * mix(vec3(1.), uDye2, g.y); metalnessFactor = smoothstep(.52, .98, k); gWeave = smoothstep(.04, .42, k) * (1. - smoothstep(.46, .56, k)); }')
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; { vec3 w = texture2D(uWeave, vNormalMapUv * uTile).xyz; mapN.xy += (w.xy * 2. - 1.) * gWeave * .85; gThread = mix(1., .55 + .82 * w.z, gWeave); } normal = normalize(tbn * mapN); diffuseColor.rgb *= gThread;')
        // cloth fibres and creases scatter most of the grazing highlight; without this every dark material turns the same pale tan in low sun
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ float k = mix(1., .3, gWeave) * mix(.3, 1., smoothstep(.2, .85, texelRoughness.r)); if (metalnessFactor < .5) { material.specularColor *= k; material.specularColorBlended *= k; } }');
      // detail fades with distance, the red of cap and armband gains so that it still marks a hostile at 25 m; the farthest level carries its colours in the vertices (tint.a = 0, 60 on the jacket, 100 on the trousers) and uses no maps
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; varying vec4 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = vec4(pow(tint.rgb, vec3(2.2)), tint.a);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vTint.a < .5) { diffuseColor.rgb = vTint.rgb; diffuseColor.rgb *= 1. + 4.5 * step(vTint.g * 3., vTint.r) * smoothstep(8., 24., length(vViewPosition)); }')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vTint.a < .5) { texelRoughness = vec4(1., .8, .3, 1.); roughnessFactor = .8; }')
        .replace('normal = normalize(tbn * mapN);', 'mapN.xy *= vTint.a < .5 ? 0. : 1. - .75 * smoothstep(4., 14., length(vViewPosition)); normal = normalize(tbn * mapN);')
        .replace('#include <aomap_fragment>', 'if (vTint.a > .5) {\n#include <aomap_fragment>\n}');
    };
    mat.userData.uni = uni; out[k] = { kind: k, ...d, material: mat };
  }));
  return out;
}
