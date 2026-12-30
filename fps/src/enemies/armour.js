import * as THREE from 'three';
// Plates worn by the heavy over the rifleman's body: one rigid skinned mesh on the same skeleton. Modelled in the rest pose, metres, front = -Z.
const clamp = THREE.MathUtils.clamp, PAINT = [.013, .0145, .0145], STEEL = [.17, .165, .155], DARK = [.016, .017, .019], CLOTH = [.030, .030, .027];
export function buildArmour(bones) {
  const ix = Object.fromEntries(bones.map((b, i) => [b.n, i])), P = [], C = [], S = [], I = [], M = []; let bone = 0; const rnd = (() => { let s = 71; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  // A curved slab: f(u, v) gives its inner face, u and v in 0..1. The rim is rounded and worn to bare steel.
  const slab = (f, nu, nv, th, col = PAINT, rough = .74, metal = .06, wear = 1) => {
    const o = P.length / 3, W = nu + 3, H = nv + 3, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = (u, v, t) => t.set(...f(u, v)), e = 1e-3, mid = new THREE.Vector3(...f(.5, .5)), centre = new THREE.Vector3(mid.x, mid.y, 0);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const skirt = i === 0 || j === 0 || i === W - 1 || j === H - 1, u = clamp((i - 1) / nu, 0, 1), v = clamp((j - 1) / nv, 0, 1), rim = u === 0 || v === 0 || u === 1 || v === 1; at(u, v, a); at(clamp(u + e, 0, 1), v, b); at(clamp(u - e, 0, 1), v, c); b.sub(c); const n = new THREE.Vector3(); { const d = new THREE.Vector3(), g = new THREE.Vector3(); at(u, clamp(v + e, 0, 1), d); at(u, clamp(v - e, 0, 1), g); n.crossVectors(b, d.sub(g)).normalize(); }
      a.addScaledVector(n, skirt ? -.004 : rim ? th * .72 : th); P.push(a.x, a.y, a.z); const k = rim && !skirt ? wear * (.25 + .75 * rnd()) : wear * .10 * rnd() ** 4; C.push(...col.map((x, q) => (x + (STEEL[q] - x) * k * .8) * (skirt ? .4 : 1))); S.push(bone); M.push(rough - .12 * k, metal);
    }
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const q = o + j * W + i; I.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); }
  };
  const box = (x, y, z, w, h, d, col, rough = .6, metal = .3, wear = .6) => { const X = w / 2, Y = h / 2, Z = d / 2, F = [[1, 0, 0, 0, 0, -1, 0, 1, 0, Z, Y, X], [-1, 0, 0, 0, 0, 1, 0, 1, 0, Z, Y, X], [0, 1, 0, 1, 0, 0, 0, 0, -1, X, Z, Y], [0, -1, 0, 1, 0, 0, 0, 0, 1, X, Z, Y], [0, 0, 1, 1, 0, 0, 0, 1, 0, X, Y, Z], [0, 0, -1, -1, 0, 0, 0, 1, 0, X, Y, Z]]; for (const [nx, ny, nz, ax, ay, az, bx, by, bz, A, B, D] of F) slab((u, v) => { const s = (u - .5) * 1.92 * A, t = (v - .5) * 1.92 * B, k = D - .006; return [x + ax * s + bx * t + nx * k, y + ay * s + by * t + ny * k, z + az * s + bz * t + nz * k]; }, 1, 1, .006, col, rough, metal, wear); };
  // torso: breast, belly, groin, back with the power pack, gorget
  bone = ix.Spine2;
  const taper = (v, lo, hi) => lo + (hi - lo) * v;
  slab((u, v) => { const x = (u - .5) * 2, w = v < .72 ? .188 : taper((v - .72) / .28, .188, .118); return [-x * w, 1.265 + v * .275, -.262 + .085 * x * x * (w / .188) ** 2 + .052 * v * v]; }, 14, 10, .017);
  slab((u, v) => { const x = (u - .5) * 2; return [-x * .118, 1.315 + v * .15, -.281 + .034 * x * x + .024 * v * v]; }, 8, 5, .009, DARK, .7, .2, .5);
  bone = ix.Spine1; for (const [y, w, z] of [[1.185, .184, -.258], [1.112, .176, -.252]]) slab((u, v) => { const x = (u - .5) * 2; return [-x * w, y + v * .083, z + .088 * x * x + (v - .5) * .012]; }, 12, 3, .014);
  bone = ix.Hips; slab((u, v) => { const x = (u - .5) * 2, w = taper(v, .075, .125); return [-x * w, .845 + v * .235, -.225 + .05 * x * x + .035 * (1 - v)]; }, 8, 6, .012, CLOTH, .92, 0, .15);
  bone = ix.Spine2; slab((u, v) => { const x = (u - .5) * 2, w = v < .72 ? .185 : taper((v - .72) / .28, .185, .12); return [x * w, 1.13 + v * .41, .158 - .075 * x * x - .012 * v]; }, 12, 10, .014);
  slab((u, v) => { const t = (u - .5) * 5.2, r = .112 + .030 * v; return [-Math.sin(t) * r, 1.535 + v * .085 + .012 * Math.cos(t), -.018 - Math.cos(t) * r * 1.02]; }, 22, 4, .012);
  // the pack he must not turn towards you: cells in a cage, amber status strip (second material)
  box(0, 1.335, .222, .215, .255, .085, DARK, .55, .4); for (const x of [-.062, .062]) slab((u, v) => { const t = (u - .5) * 6.283; return [x + Math.sin(t) * .038, 1.215 + v * .24, .268 + Math.cos(t) * .038]; }, 14, 2, .003, [.12, .05, .018], .45, .5, .4); for (const y of [1.235, 1.335, 1.435]) box(0, y, .292, .218, .014, .014, STEEL, .4, .9, 0); for (const s of [-1, 1]) box(s * .106, 1.335, .278, .012, .25, .05, PAINT);
  const body = I.length; for (const y of [1.285, 1.385]) box(0, y, .311, .020, .062, .008, [1, .30, .03], .5, 0, 0); const lamp = I.length;
  // helmet: shell, brow, visor with two slits, neck guard
  bone = ix.Head; const HC = [0, 1.735, -.03], shell = (t, e, k = 1) => [HC[0] - Math.sin(t) * Math.cos(e) * .118 * k, HC[1] + Math.sin(e) * .138 * k, HC[2] - Math.cos(t) * Math.cos(e) * .146 * k];
  slab((u, v) => shell((u - .5) * 6.283, .10 + v * 1.45), 28, 9, .011); slab((u, v) => shell(Math.PI + (u - .5) * 3.4, -.72 + v * .9, 1.02), 14, 5, .010);
  slab((u, v) => shell((u - .5) * 2.75, -.86 + v * 1.10, 1.09), 18, 9, .010, PAINT, .5, .3); slab((u, v) => shell((u - .5) * 1.75, .015 + v * .115, 1.168), 14, 2, .003, [.004, .005, .006], .12, .1, 0); slab((u, v) => shell((u - .5) * 2.95, .235 + v * .10, 1.115), 16, 2, .010, DARK, .6, .4, .8);
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) slab((u, v) => shell(s * .55 + (u - .5) * .30, -.46 - i * .085 + v * .030, 1.158), 4, 1, .003, [.006, .006, .007], .9, 0, 0); box(s * .131, 1.738, -.035, .020, .042, .042, STEEL, .45, .8, 0); }
  // limbs: stacked shoulder lames, thighs, shins
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'Left' : 'Right', limb = (from, to, r, t0, t1, turn, span, th, bulge = 0) => { const A = new THREE.Vector3(...bones[ix[from]].h), B = new THREE.Vector3(...bones[ix[to]].h), d = B.clone().sub(A), l = d.length(); d.divideScalar(l); const F = new THREE.Vector3(0, 0, -1).addScaledVector(d, d.z).normalize(), R = new THREE.Vector3().crossVectors(d, F); bone = ix[from]; slab((u, v) => { const t = turn * s + (u - .5) * span, k = r + bulge * Math.sin(v * 3.14), y = (t1 + (t0 - t1) * v) * l, p = A.clone().addScaledVector(d, y).addScaledVector(F, Math.cos(t) * k).addScaledVector(R, Math.sin(t) * k); return [p.x, p.y, p.z]; }, 10, 5, th); };
    const side = new THREE.Vector3().crossVectors(new THREE.Vector3(...bones[ix[`${n}ForeArm`]].h).sub(new THREE.Vector3(...bones[ix[`${n}Arm`]].h)), new THREE.Vector3(0, 0, -1)).x > 0 ? 1 : -1, out = side * 1.571;
    limb(`${n}Arm`, `${n}ForeArm`, .108, -.16, .30, out, 2.7, .012, .012); limb(`${n}Arm`, `${n}ForeArm`, .097, .24, .56, out, 2.5, .011); limb(`${n}Arm`, `${n}ForeArm`, .088, .50, .80, out, 2.3, .010);
    limb(`${n}UpLeg`, `${n}Leg`, .128, .18, .72, .35 * side, 2.3, .013, .008); limb(`${n}Leg`, `${n}Foot`, .092, .02, .82, .05 * side, 2.3, .012, .014);
  }
  const g = new THREE.BufferGeometry(), nv = P.length / 3, si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) { si[i * 4] = S[i]; sw[i * 4] = 255; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aPbr', new THREE.Float32BufferAttribute(M, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(I); g.computeVertexNormals(); g.addGroup(0, body, 0); g.addGroup(body, lamp - body, 1); g.addGroup(lamp, I.length - lamp, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.3);
  const mat = new THREE.MeshStandardMaterial({ name: 'armour', vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide }); mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aPbr; varying vec2 vPbr; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr; vRest = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vPbr; varying vec3 vRest;
float aH(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float aN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(aH(i),aH(i+vec3(1,0,0)),f.x),mix(aH(i+vec3(0,1,0)),aH(i+vec3(1,1,0)),f.x),f.y),mix(mix(aH(i+vec3(0,0,1)),aH(i+vec3(1,0,1)),f.x),mix(aH(i+vec3(0,1,1)),aH(i+vec3(1,1,1)),f.x),f.y),f.z); }`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat aG = aN(vRest * 14.) * .6 + aN(vRest * 47.) * .4, aS = smoothstep(.72, .80, aN(vRest * vec3(60., 90., 60.) + 7.)) * smoothstep(.55, .75, aN(vRest * 9. + 3.)); diffuseColor.rgb *= .72 + .56 * aG; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .095, .09), aS * .5);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vPbr.x + (aG - .5) * .34 - aS * .12, .1, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;'); };
  return { geometry: g, material: [mat, new THREE.MeshBasicMaterial({ name: 'armour_lamp', color: new THREE.Color(5, 1.35, .14), fog: false })] };
}
