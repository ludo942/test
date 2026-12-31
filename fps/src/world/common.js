import * as THREE from 'three';
import { setLowDetail } from './builder.js';
import { createAtlas } from './atlas.js';
import { MATERIALS } from '../materials/manifest.js';
import { mirrorAlpha } from './kit/shops.js';

// Low tier: materials that differ only by colour share one, with the colour on the vertices.
const TINTED = { paint_v: (o) => ['metal_painted', { ...o, color: 0xffffff, vtint: true, streak: .55, grime: .65 }], plastic_v: (o) => ['plastic_black', { ...o, color: 0xffffff, vtint: true }], tarp_v: (o) => ['tarp', { ...o, color: 0xffffff, vtint: true }], stone_v: (o) => ['limestone', { ...o, vtint: true }], sandbag_v: (o) => ['sandbag', { ...o, color: 0xffffff, vtint: true }] };
function lowAlias() {
  const A = {}, c = new THREE.Color(), tint = (hex) => { c.setHex(hex); return [c.r, c.g, c.b].map((v) => Math.round(Math.sqrt(v) * 255)); }, lin = (hex, k) => { c.setHex(hex); return [c.r, c.g, c.b].map((v) => Math.round(Math.min(1, v * k / 9) * 255)); };
  for (const n in MATERIALS) { const s = MATERIALS[n].set, to = s === 'container' || s === 'painted' ? 'paint_v' : s === 'plastic' ? 'plastic_v' : s === 'tarp' ? 'tarp_v' : null; if (to) A[n] = [to, tint(MATERIALS[n].color)]; }
  // handles, clips and bolts near the player: too small for their own texture to show
  A.tiny = { metal: ['paint_v', tint(0x868b8e)], metal_dark: ['paint_v', tint(0x2b2d30)], metal_floor: ['paint_v', tint(0x6f7274)], rust: ['paint_v', tint(0x56301e)], burnt: ['paint_v', tint(0x2c1d17)], rubber: ['paint_v', tint(0x1d1d1d)], concrete: ['paint_v', tint(0x8d877b)] }; for (const n in A) if (A[n][0] === 'paint_v') A.tiny[n] = A[n];
  A.close = { ...A.tiny, brass: ['paint_v', tint(0x8a6a34)], zinc: ['paint_v', tint(0x6d7478)], pallet_wood: ['paint_v', tint(0x8a6a44)] }; for (const n in MATERIALS) if (!A.close[n] && A[n]?.[0] === 'plastic_v') A.close[n] = ['paint_v', A[n][1]]; for (const n of ['iron_black', 'iron_green', 'plastic_black', 'plastic_white']) if (MATERIALS[n]) A.close[n] = ['paint_v', tint(MATERIALS[n].color)];
  // vehicles: glossy paint on one material, everything else on another
  for (const n in MATERIALS) if (n.startsWith('car_')) A[n] = ['car_v', lin(MATERIALS[n].color, 9)]; const pl = (hex) => ['plastic_v', tint(hex)]; A.vehicle = { metal: pl(0x868b8e), metal_dark: pl(0x2b2d30), metal_floor: pl(0x55585a), rust: pl(0x3a2116), burnt: pl(0x241813), rubber: pl(0x161616) }; for (const n in A) if (A[n][0] === 'paint_v') A.vehicle[n] = pl(MATERIALS[n].color);
  return Object.assign(A, { car_trim: pl(0x1b1c1f), car_seat: pl(0x4d4943), lamp_amber_off: pl(0x7a3408), globe: ['lamp_v', lin(0xffd9a6, 3.2)], lamp_green: ['lamp_v', lin(0x35ff7a, 4)], lamp_amber: ['lamp_v', lin(0xff7a1e, 4)], lamp_bud: ['lamp_v', lin(0xff6a20, 5)], lamp_blue: ['lamp_v', lin(0x3c78ff, 4)], brass: ['paint_v', tint(0x8a6a34)], lamp_off: ['paint_v', tint(0x8d9292)], sandbag: ['sandbag_v', tint(0xffffff)], sandbag_b: ['sandbag_v', tint(0xb9ab8c)], rope: ['sandbag_v', tint(0xfff0d8)], lamp_warm: ['lamp_v', lin(0xffb870, 9)], lamp_cool: ['lamp_v', lin(0xe9efff, 1.2)], lamp_red: ['lamp_v', lin(0xff2a18, 5)], coal: ['lamp_v', lin(0xff5a18, 2.2)], plaster: ['concrete_wall'], asphalt: ['yard'], dirt: ['concrete'], gravel: ['concrete'] });
}

// Coloured by vertex; vertex alpha is how clean the sheet is, broken up here into spatter, and the inside of the shell stays dark.
function carPaint(low) {
  const o = { name: 'world_car_v', vertexColors: true, roughness: low ? .26 : .42, metalness: low ? .2 : .35, side: THREE.DoubleSide, envMapIntensity: 1.25 }, m = low ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: .06 });
  m.shadowSide = THREE.FrontSide; m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar; float cH(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float cN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(cH(i), cH(i + vec3(1, 0, 0)), f.x), mix(cH(i + vec3(0, 1, 0)), cH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(cH(i + vec3(0, 0, 1)), cH(i + vec3(1, 0, 1)), f.x), mix(cH(i + vec3(0, 1, 1)), cH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }')
      .replace('#include <color_fragment>', 'float cD = 0.;\n#ifdef USE_COLOR_ALPHA\n cD = 1. - vColor.a; cD = clamp(cD * 1.1 + (cN(vCar * vec3(6., 11., 6.)) * .45 + cN(vCar * 41.) * .55 - .5) * 1.1 * smoothstep(0., .2, cD), 0., 1.); diffuseColor.rgb *= vColor.rgb; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.062, .053, .043), cD * .8);\n#endif\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(.008);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .9, cD); metalnessFactor *= 1. - cD; if (!gl_FrontFacing) roughnessFactor = .95;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= gl_FrontFacing ? 1. - cD * .9 : 0.;\n#endif'); };
  return m;
}

// Atlas, shared emissives and the material resolver every map uses. art adds the map's own signs to the atlas; own adds its private materials.
export function createKit(ctx, { art = null, own: extra = {}, skip = null } = {}) {
  const { materials } = ctx, q = ctx.settings?.quality || 'high', low = q === 'low';
  const A = createAtlas(low ? 2 : 8, low ? .625 : 1, art, skip), emit = (name, hex, k) => { const m = new THREE.MeshBasicMaterial({ name: 'world_' + name }); m.color.setHex(hex).multiplyScalar(k); return m; };
  const own = { decal: A.material, lamp_warm: emit('lamp_warm', 0xffb870, 9), lamp_cool: emit('lamp_cool', 0xe9efff, 1.2), lamp_red: emit('lamp_red', 0xff2a18, 5), globe: emit('globe', 0xffd9a6, 3.2), lamp_green: emit('lamp_green', 0x35ff7a, 4), lamp_amber: emit('lamp_amber', 0xff7a1e, 4), lamp_bud: emit('lamp_bud', 0xff6a20, 5), lamp_blue: emit('lamp_blue', 0x3c78ff, 4), coal: emit('coal', 0xff5a18, 2.2), puddle: Object.assign(materials.get('asphalt_wet', { wet: 1.35, damp: 0 }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), sandbag_b: materials.get('sandbag', { color: 0xb9ab8c }), lamp_off: new THREE.MeshStandardMaterial({ name: 'world_lamp_off', color: 0x9aa0a0, roughness: .15, metalness: .1 }), brass: new THREE.MeshStandardMaterial({ name: 'world_brass', color: 0x8a6a34, roughness: .42, metalness: .85 }) };
  Object.assign(own, { car_v: carPaint(low), car_trim: new THREE.MeshStandardMaterial({ name: 'world_car_trim', color: 0x1b1c1f, roughness: .8 }), car_seat: new THREE.MeshStandardMaterial({ name: 'world_car_seat', color: 0x4d4943, roughness: .9 }), lamp_amber_off: new THREE.MeshStandardMaterial({ name: 'world_lamp_amber_off', color: 0x7a3408, roughness: .15 }) });
  setLowDetail(low); const alias = low ? lowAlias() : null;
  own.car_glass = mirrorAlpha(new THREE.MeshStandardMaterial({ name: 'world_car_glass', color: 0x030506, roughness: .05, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.5 }), .38);
  if (low) Object.assign(own, { lamp_v: new THREE.MeshBasicMaterial({ name: 'world_lamps', vertexColors: true, color: new THREE.Color(9, 9, 9) }) });
  // containers are modelled rib by rib, so they take the flat paint set; the distant stacks use the baked corrugation
  const resolve = (n, o = {}) => own[n] || (TINTED[n] ? materials.get(...TINTED[n](o)) : n === 'quay' ? materials.get('concrete', { wet: .22 }) : n === 'yard' ? materials.get('asphalt_wet', { wet: .3 }) : n.startsWith('container_') ? materials.get(n, { ...o, flat: true }) : materials.get(n, o));

  Object.assign(own, extra); return { A, own, resolve, alias, low, q };
}
