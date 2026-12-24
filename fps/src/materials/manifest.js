// name -> texture set + shading parameters. To swap in scanned textures, put files under public/assets/textures and add
//   scan: { albedo: 'x_albedo.jpg', normal: 'x_normal.jpg' (OpenGL Y+), arm: 'x_arm.jpg' (AO, roughness, metalness), height?: 'x_h.jpg', tile: metres }
// to a SETS entry. They are packed into the same two GPU textures at load, so nothing else changes.
//   kind: what tex0.alpha means. mineral = height, metal = metalness, paint = paint mask (tinted by `color`), glass/decal = coverage.
export const SETS = {
  concrete: { kind: 'mineral' }, concrete_wall: { kind: 'mineral' }, concrete_barrier: { kind: 'mineral' }, asphalt: { kind: 'mineral' },
  brick: { kind: 'mineral' }, plaster: { kind: 'mineral' }, dirt: { kind: 'mineral' }, gravel: { kind: 'mineral' }, wood: { kind: 'mineral' }, pallet_wood: { kind: 'mineral' },
  container: { kind: 'paint' }, painted: { kind: 'paint' }, rubber: { kind: 'paint' }, plastic: { kind: 'paint' }, tarp: { kind: 'paint' }, sandbag: { kind: 'paint' }, rope: { kind: 'paint' },
  corrugated_metal: { kind: 'metal' }, metal: { kind: 'metal' }, metal_dark: { kind: 'metal' }, metal_floor: { kind: 'metal' }, rust: { kind: 'metal' },
  glass: { kind: 'glass' }, glass_broken: { kind: 'glass' },
};
const base = { detail: 'd_grain', detailTile: .3, detailN: .8, detailA: .35, normal: 1, macro: .3, grime: .55, grimeH: .7, streak: .3, damp: .5, wear: 0, stoch: false, surface: 'concrete' };
const metal = { ...base, detail: 'd_metal', detailN: .7, detailA: .3, macro: .2, grime: .45, streak: .3, damp: .25, wear: .8, surface: 'metal' };
const soft = { ...base, detail: 'd_fine', detailTile: .12, detailN: .6, detailA: .2, macro: .15, grime: .3, streak: .1, damp: .2, surface: 'concrete' };
const container = (color, o) => ({ ...metal, set: 'container', color, streak: .45, macro: .22, ...o });
const painted = (color, o) => ({ ...metal, set: 'painted', color, ...o });
const plastic = (color) => ({ ...soft, set: 'plastic', color });
export const MATERIALS = {
  concrete: { ...base, set: 'concrete', stoch: true }, concrete_wall: { ...base, set: 'concrete_wall', streak: .6 }, concrete_barrier: { ...base, set: 'concrete_barrier', streak: .35, grimeH: .45, wear: .5 },
  asphalt: { ...base, set: 'asphalt', stoch: true, macro: .35, detailN: .5 }, asphalt_wet: { ...base, set: 'asphalt', stoch: true, macro: .35, detailN: .5, wet: .5, damp: .9 },
  painted_lines: { ...soft, decal: 'line_solid', color: 0xd9d4c4 },
  container_red: container(0x7e2119), container_blue: container(0x1d4468), container_green: container(0x2c4f3c), container_orange: container(0xa84a18), container_white: container(0xb9b7ad, { streak: .6 }), container_grey: container(0x5d6468),
  corrugated_metal: { ...metal, set: 'corrugated_metal' }, metal: { ...metal, set: 'metal' }, metal_dark: { ...metal, set: 'metal_dark' }, metal_floor: { ...metal, set: 'metal_floor', macro: .3 },
  metal_painted: painted(0x6b7072), metal_painted_yellow: painted(0xc58a12), metal_painted_red: painted(0x8a2318), metal_painted_blue: painted(0x24496b), metal_painted_green: painted(0x33503c), metal_painted_white: painted(0xbdbbb2), metal_painted_orange: painted(0xb4511a),
  rust: { ...metal, set: 'rust', detail: 'd_grain', wear: 0, damp: .4 },
  wood: { ...base, set: 'wood', surface: 'wood', detailN: .3, macro: .22, streak: .25 }, pallet_wood: { ...base, set: 'pallet_wood', surface: 'wood', detailN: .3, macro: .2, streak: .1 },
  brick: { ...base, set: 'brick', streak: .45, detailN: .5 }, plaster: { ...base, set: 'plaster', streak: .55, detailN: .4 },
  rubber: { ...soft, set: 'rubber', color: 0xffffff }, plastic_black: plastic(0x1d1e20), plastic_orange: plastic(0xc8480f), plastic_blue: plastic(0x1f4f8a), plastic_white: plastic(0xc9c8c2),
  tarp: { ...soft, set: 'tarp', color: 0x3a5a4a, detailN: .2, streak: .2 }, tarp_blue: { ...soft, set: 'tarp', color: 0x24507e, detailN: .2, streak: .2 },
  dirt: { ...base, set: 'dirt', stoch: true, surface: 'dirt', grime: 0, damp: .9 }, gravel: { ...base, set: 'gravel', stoch: true, surface: 'dirt', grime: 0 },
  sandbag: { ...soft, set: 'sandbag', color: 0xffffff, surface: 'dirt', grime: .5, grimeH: .4 }, rope: { ...soft, set: 'rope', color: 0xffffff },
  glass: { ...soft, set: 'glass', glass: true, detailN: 0, detailA: 0, grime: 0, streak: 0, macro: 0, damp: 0, surface: 'glass' }, glass_broken: { ...soft, set: 'glass_broken', glass: true, detailN: 0, detailA: 0, grime: 0, streak: 0, macro: 0, damp: 0, surface: 'glass' },
  water: { water: true, surface: 'water' },
};
// Baked before the level is built; the rest bake on first use.
export const COMMON = ['noise', 'd_grain', 'd_metal', 'd_fine', 'concrete', 'concrete_wall', 'concrete_barrier', 'asphalt', 'container', 'painted', 'metal', 'metal_dark', 'corrugated_metal', 'metal_floor', 'rust', 'wood', 'pallet_wood', 'brick', 'plaster', 'rubber', 'plastic', 'tarp', 'dirt', 'gravel', 'sandbag', 'rope', 'glass', 'glass_broken'];
