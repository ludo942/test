import * as THREE from 'three';
import clipData from './assets/clips.json';
// Loads the baked soldiers (see build/) and owns their shared geometry and materials. Bones rest with identity rotation, so a bone's world quaternion is also its deformation.
const url = { rifle: { bin: new URL('./assets/rifle.bin', import.meta.url).href, c: new URL('./assets/rifle_c.webp', import.meta.url).href, n: new URL('./assets/rifle_n.webp', import.meta.url).href, m: new URL('./assets/rifle_m.webp', import.meta.url).href },
  breach: { bin: new URL('./assets/breach.bin', import.meta.url).href, c: new URL('./assets/breach_c.webp', import.meta.url).href, n: new URL('./assets/breach_n.webp', import.meta.url).href, m: new URL('./assets/breach_m.webp', import.meta.url).href },
  marks: { bin: new URL('./assets/marks.bin', import.meta.url).href, c: new URL('./assets/marks_c.webp', import.meta.url).href, n: new URL('./assets/marks_n.webp', import.meta.url).href, m: new URL('./assets/marks_m.webp', import.meta.url).href } };

// 2 cm tile of ripstop weave as a tangent-space normal, height in blue for a touch of thread occlusion.
function weave() {
  const N = 128, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4), T = 16, s = N / T;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), fu = u - i - .5, fv = v - j - .5, over = (i + j) & 1, a = over ? Math.cos(fu * 3) * (.75 + .25 * Math.cos(fv * 3)) : Math.cos(fv * 3) * (.75 + .25 * Math.cos(fu * 3)); h[y * N + x] = a + ((i % 8 === 0) || (j % 8 === 0) ? .55 : 0); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = (a, b) => h[((b + N) % N) * N + (a + N) % N], k = (y * N + x) * 4; d[k] = 127.5 + 62 * (g(x - 1, y) - g(x + 1, y)); d[k + 1] = 127.5 + 62 * (g(x, y - 1) - g(x, y + 1)); d[k + 2] = 90 + 105 * h[y * N + x]; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function geometries(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  const lods = head.lods.map((l) => {
    let o = base + l.o; const take = (T, c) => { const a = new T(buf.slice(o, o + c * T.BYTES_PER_ELEMENT)); o += Math.ceil(c * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
    const q = take(Uint16Array, l.v * 3), pos = new Float32Array(l.v * 3); for (let i = 0; i < pos.length; i++) { const a = i % 3; pos[i] = l.lo[a] + q[i] / 65535 * (l.hi[a] - l.lo[a]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, l.v * 4), 4, true)); g.setAttribute('tangent', new THREE.BufferAttribute(take(Int8Array, l.v * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, l.v * 2), 2, true)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, l.v * 4), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, l.v * 4), 4)); g.setIndex(new THREE.BufferAttribute(take(l.v < 65536 ? Uint16Array : Uint32Array, l.i), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.3); return g;
  });
  return { bones: head.bones, points: head.points, dens: head.dens, lods };
}
export async function loadSoldiers(ctx) {
  const tl = new THREE.TextureLoader(), aniso = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy()), detail = weave(), out = {};
  const tex = async (u, srgb) => { const t = await tl.loadAsync(u); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  await Promise.all(Object.entries(url).map(async ([k, u]) => {
    const [buf, map, normalMap, orm] = await Promise.all([fetch(u.bin).then((r) => { if (!r.ok) throw new Error(`soldier ${k}: ${r.status}`); return r.arrayBuffer(); }), tex(u.c, true), tex(u.n), tex(u.m)]), d = geometries(buf);
    const mat = new THREE.MeshStandardMaterial({ name: `soldier_${k}`, map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, envMapIntensity: 1 }), uni = { uWeave: { value: detail }, uTile: { value: 1 / (d.dens * .02) }, uFade: { value: 1 } };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uWeave; uniform float uTile, uFade; float gWeave = 0., gThread = 1.;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uFade < 1.) { float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (ign > uFade) discard; }')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.; { float k = texelRoughness.b; metalnessFactor = smoothstep(.52, .98, k); gWeave = smoothstep(.04, .42, k) * (1. - smoothstep(.46, .56, k)); }')
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; { vec3 w = texture2D(uWeave, vNormalMapUv * uTile).xyz; mapN.xy += (w.xy * 2. - 1.) * gWeave * .55; gThread = mix(1., .72 + .5 * w.z, gWeave); } normal = normalize(tbn * mapN); diffuseColor.rgb *= gThread;');
    };
    mat.userData.uni = uni; out[k] = { kind: k, ...d, material: mat };
  }));
  return out;
}
export { clipData };
