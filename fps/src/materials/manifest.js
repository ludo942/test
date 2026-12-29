// name -> texture set + shading parameters. `scan: { file, tile, res, low }` swaps the generated set for public/assets/textures/<file>_c.webp and _d.webp
// (written by build/scans.py from CC0 scans); res and low are the largest texture side on the high and low tier. Paris only: the port keeps its generated sets.
// They are packed into the same two GPU textures at load, so nothing else changes; a file that fails to load leaves the generated set (`alt`, or the set's own recipe).
// stoch: true blends two offset copies so the tile never shows; stoch: [u,v] keeps offsets on a grid of that many steps per tile (ribs, treads).
// cell: [u,v] shuffles whole panels, for sets made of a regular panel grid.
//   kind: what tex0.alpha means. mineral = height, metal = metalness, paint = paint amount (tinted by `color`, rgb = untinted rust and dirt over it), tint = unused, rgb is multiplied by `color`, glass/decal = coverage.
export const SETS = {
  concrete: { kind: 'mineral' }, concrete_wall: { kind: 'mineral' }, concrete_barrier: { kind: 'mineral', scan: { file: 'cast', tile: 2, res: 1024, low: 512 } }, asphalt: { kind: 'mineral' },
  limestone: { kind: 'mineral', scan: { file: 'ashlar', tile: 4, res: 1536, low: 1024 } }, setts: { kind: 'mineral', scan: { file: 'setts', aniso: 4, tile: 2, res: 1024, low: 1024 } }, paving: { kind: 'mineral', scan: { file: 'slab', aniso: 4, tile: 3, res: 1024, low: 1024 } }, road: { kind: 'mineral', alt: 'asphalt', scan: { file: 'road', aniso: 4, tile: 3, res: 1024, low: 1024 } }, bark: { kind: 'mineral', alt: 'wood', scan: { file: 'bark', tile: 1.5, res: 1024, low: 512 } }, tile: { kind: 'mineral' }, brick: { kind: 'mineral' }, plaster: { kind: 'mineral' }, dirt: { kind: 'mineral' }, gravel: { kind: 'mineral' }, wood: { kind: 'mineral' }, pallet_wood: { kind: 'mineral' },
  container: { kind: 'paint' }, painted: { kind: 'paint' }, rubber: { kind: 'tint' }, plastic: { kind: 'paint' }, tarp: { kind: 'paint' }, sandbag: { kind: 'tint', scan: { file: 'burlap', tile: .62, res: 512, low: 512 } }, rope: { kind: 'tint' },
  corrugated_metal: { kind: 'metal' }, metal: { kind: 'metal' }, metal_dark: { kind: 'metal' }, metal_floor: { kind: 'metal' }, rust: { kind: 'metal' },
  glass: { kind: 'glass' }, glass_broken: { kind: 'glass' },
};
const base = { detail: 'd_grain', detailTile: .3, detailN: .8, detailA: .35, normal: 1, macro: .3, grime: .55, grimeH: .7, streak: .3, damp: .5, wear: 0, stoch: false, surface: 'concrete' };
const metal = { ...base, detail: 'd_metal', detailN: 1.1, detailA: .6, macro: .2, grime: .45, streak: .3, damp: .25, wear: .8, surface: 'metal' };
const soft = { ...base, detail: 'd_fine', detailTile: .12, detailN: .6, detailA: .2, macro: .15, grime: .3, streak: .1, damp: .2, surface: 'concrete' };
const container = (color, o) => ({ ...metal, set: 'container', color, streak: .7, macro: .3, grime: .8, stoch: [16, 64], ...o });
const painted = (color, o) => ({ ...metal, set: 'painted', color, stoch: true, ...o });
// smooth oil paint, plaster and patinated metal: tintable, no chips
const satin = (color, o) => ({ ...soft, set: 'plastic', color, grime: .45, streak: .3, macro: .22, surface: 'metal', ...o });
const lacquer = (color) => satin(color, { rough: .5, wet: .5, grime: .35, streak: .15 });
const plastic = (color) => ({ ...soft, set: 'plastic', color });
export const MATERIALS = {
  concrete: { ...base, set: 'concrete', stoch: true }, concrete_wall: { ...base, set: 'concrete_wall', streak: .6, cell: [2, 4] }, concrete_barrier: { ...base, set: 'concrete_barrier', stoch: true, streak: .35, grimeH: .45, wear: .5 },
  asphalt: { ...base, set: 'asphalt', stoch: true, macro: .35, detailN: .5 }, asphalt_wet: { ...base, set: 'asphalt', stoch: true, macro: .35, detailN: .5, wet: .47, damp: .9 },
  painted_lines: { ...soft, decal: 'line_solid', color: 0xd9d4c4 },
  container_red: container(0x6a130d), container_blue: container(0x0f3156), container_green: container(0x1b3d2a), container_orange: container(0x963306), container_white: container(0xb9b7ad, { streak: .6 }), container_grey: container(0x4a5154),
  corrugated_metal: { ...metal, set: 'corrugated_metal', stoch: [4, 1] }, metal: { ...metal, set: 'metal', stoch: true }, metal_dark: { ...metal, set: 'metal_dark' }, metal_floor: { ...metal, set: 'metal_floor', macro: .3, stoch: [8, 8] },
  metal_painted: painted(0x6b7072), metal_painted_yellow: painted(0xc47a00), metal_painted_red: painted(0x8a2318), metal_painted_blue: painted(0x163853), metal_painted_green: painted(0x33503c), metal_painted_white: painted(0xbdbbb2), metal_painted_orange: painted(0xa03a08),
  rust: { ...metal, set: 'rust', stoch: true, detail: 'd_grain', wear: 0, damp: .4 },
  burnt: { ...metal, set: 'rust', stoch: true, detail: 'd_grain', wear: 0, damp: .2, grime: 1.5, grimeH: 2.2, streak: 1, macro: .6 }, // a car after the fire: soot over rust
  wood: { ...base, set: 'wood', surface: 'wood', detailN: .3, macro: .22, streak: .25 }, pallet_wood: { ...base, set: 'pallet_wood', surface: 'wood', detailN: .3, macro: .2, streak: .1 },
  brick: { ...base, set: 'brick', streak: .45, detailN: .5 }, plaster: { ...base, set: 'plaster', streak: .55, detailN: .4 },
  rubber: { ...soft, set: 'rubber', color: 0xffffff }, plastic_black: plastic(0x1d1e20), plastic_orange: plastic(0xb23402), plastic_blue: plastic(0x123c74), plastic_white: plastic(0xc9c8c2),
  tarp: { ...soft, set: 'tarp', color: 0x3a5a4a, detailN: .2, streak: .2 }, tarp_blue: { ...soft, set: 'tarp', color: 0x163e6c, detailN: .2, streak: .2 },
  dirt: { ...base, set: 'dirt', stoch: true, surface: 'dirt', grime: 0, damp: .9 }, gravel: { ...base, set: 'gravel', stoch: true, surface: 'dirt', grime: 0 },
  sandbag: { ...soft, set: 'sandbag', color: 0xffffff, surface: 'dirt', grime: .5, grimeH: .4 }, rope: { ...soft, set: 'rope', color: 0xffffff },
  glass: { ...soft, set: 'glass', glass: true, detailN: 0, detailA: 0, grime: 0, streak: 0, macro: 0, damp: 0, surface: 'glass' }, glass_broken: { ...soft, set: 'glass_broken', glass: true, detailN: 0, detailA: 0, grime: 0, streak: 0, macro: 0, damp: 0, surface: 'glass' },
  // Paris
  road: { ...base, set: 'road', macro: .4, wet: .3, damp: .9, detailN: .7 },
  limestone: { ...base, set: 'limestone', streak: .62, detailN: .4, macro: .34, grime: .8, grimeH: 1.5 }, setts: { ...base, set: 'setts', wet: .34, damp: .9, detailN: .4, macro: .3 },
  paving: { ...base, set: 'paving', wet: .36, damp: .9, detailN: .4 }, tile: { ...base, set: 'tile', streak: .25, detailN: 0, macro: .15, grimeH: .3 },
  zinc: painted(0x6d7983, { streak: .5 }), iron_black: satin(0x101214), iron_green: satin(0x0e2f24), bronze: satin(0x3a3827, { streak: .7 }), terracotta: satin(0x7d3f26), marble: satin(0xaaa391, { streak: .5 }), bark: { ...base, set: 'bark', surface: 'wood', macro: .3, streak: .35, grime: .8, grimeH: 1.1, damp: .4, detailN: .3 }, wall_white: satin(0xb4ac9a), wall_cream: satin(0x9c8960), shutter_grey: satin(0x8b9092),
  shop_green: satin(0x14342a), shop_red: satin(0x4a1016), shop_blue: satin(0x122a44), shop_black: satin(0x17181b), shop_cream: satin(0xa99a78), car_paint: lacquer(0x2b2f34), car_white: lacquer(0xa9aaa6), car_yellow: lacquer(0x9a6a10), car_red: lacquer(0x5a1015), car_blue: lacquer(0x142c48), car_green: lacquer(0x15362c), car_black: lacquer(0x111215), car_olive: lacquer(0x2f3428),
  awning_red: { ...soft, set: 'tarp', color: 0x6b1218, detailN: .2, streak: .2 }, awning_green: { ...soft, set: 'tarp', color: 0x16402f, detailN: .2, streak: .2 }, awning_cream: { ...soft, set: 'tarp', color: 0xa8987a, detailN: .2, streak: .2 },
  water: { water: true, surface: 'water' },
};
// Baked before the level is built; the rest bake on first use.
export const COMMON = ['noise', 'd_grain', 'd_metal', 'd_fine', 'concrete', 'concrete_wall', 'concrete_barrier', 'asphalt', 'container', 'painted', 'metal', 'metal_dark', 'corrugated_metal', 'metal_floor', 'rust', 'wood', 'pallet_wood', 'brick', 'plaster', 'rubber', 'plastic', 'tarp', 'dirt', 'gravel', 'sandbag', 'rope', 'glass', 'glass_broken'];
// The low tier has no close-up detail layer and folds these sets into others.
export const LOW_SKIP = new Set(['d_grain', 'd_metal', 'd_fine', 'container', 'rope', 'dirt', 'gravel', 'plaster']);
