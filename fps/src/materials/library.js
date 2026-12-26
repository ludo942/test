import * as THREE from 'three';
import { createBaker } from './baker.js';
import { RECIPES } from './recipes.js';
import { SETS, MATERIALS, COMMON, LOW_SKIP } from './manifest.js';
import { DECALS, drawMask, pixels } from './stencil.js';
import { injectSurface, injectWater } from './surface.js';
import { buildGallery } from './gallery.js';
import { mapId } from '../world/level.js';

// get(name, opts) -> shared material. UVs are metres unless opts.worldUV. opts:
//   worldUV    project from world space along the object's axes: no UVs needed, neighbours line up
//   triplanar  worldUV with blended axes, for round or organic shapes
//   local      pin the projection to the object and drop ground grime, for things that move
//   rotate     turn the texture 90 degrees     scale  multiplies the tile size     flat  (containers) no baked corrugation, for modelled panels
//   color      paint/plastic/tarp colour       wet    0..1 puddle cover for up-facing parts     groundY  height grime starts from (null = none)
//   any other manifest number (grime, grimeH, streak, macro, damp, wear, detailN, normal), and side
const AT_GLANCE = /^(asphalt|paving|setts|limestone|concrete|brick|plaster)/; // roads and fronts, seen edge-on: worth 4 samples on every tier
export async function createMaterials(ctx) {
  const { renderer } = ctx, q = ctx.settings?.quality || 'high', low = q === 'low', near = low && !!ctx.pipeline?.rich?.textures; // near: phones that can carry finer sets and the close-up layer
  const scale = +(ctx.params?.get('tex') || { low: near ? .375 : .25, medium: .5, high: 1, ultra: 1 }[q] || 1);
  const baker = createBaker(renderer, { scale, anisotropy: Math.min(near ? 4 : low ? 2 : 8, renderer.capabilities.getMaxAnisotropy()) });
  const cache = new Map(), sets = new Map(), decals = new Map(), decalMats = new Map(), scans = new Map(), t0 = performance.now();
  const wetness = { value: 1 }, time = { get value() { return ctx.time || 0; } };

  const loader = new THREE.TextureLoader().setPath('./assets/textures/'), load = (f, srgb) => loader.loadAsync(f).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  if (mapId(ctx) === 'paris' && ctx.params?.get('scans') !== '0') await Promise.all(Object.entries(SETS).filter(([, s]) => s.scan).map(async ([n, s]) => { try { const [color, data] = await Promise.all([load(`${s.scan.file}_c.webp`, true), load(`${s.scan.file}_d.webp`)]); scans.set(n, { color, data }); } catch (e) { console.info(`textures for ${n} unavailable, using generated set`); } }));
  await baker.precompile(COMMON.filter((n) => !scans.has(n) && !(low && LOW_SKIP.has(n))));

  const tex = (n) => { if (!RECIPES[n] && !scans.has(n)) n = SETS[n].alt; if (!sets.has(n)) { const s = scans.get(n); let rt; if (s) { rt = baker.pack(s, { aniso: SETS[n].scan.aniso, useHeight: SETS[n].kind === 'mineral', res: SETS[n].scan[low ? 'low' : 'res'] }); for (const t of Object.values(s)) t?.dispose(); } else rt = baker.bake(n, { aniso: AT_GLANCE.test(n) ? 4 : 0 }); sets.set(n, { a: rt.textures[0], n: rt.textures[1], rt, tile: s ? SETS[n].scan.tile : RECIPES[n].tile }); } return sets.get(n); };
  const decalTex = (n) => { if (!decals.has(n)) { const [recipe, w, h, art] = DECALS[n], [pw, ph] = pixels(w, h); let src = null; if (art) { src = new THREE.CanvasTexture(drawMask(n)); src.generateMipmaps = true; src.minFilter = THREE.LinearMipmapLinearFilter; src.anisotropy = 4; } const rt = baker.bake(recipe, { src, size: [pw, ph, w, h] }); src?.dispose(); decals.set(n, { a: rt.textures[0], n: rt.textures[1], rt, w, h }); } return decals.get(n); };
  tex('noise');

  const V4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) });
  function surface(name, d, set, o, defines, uvScale) {
    const fine = scans.has('road') && scans.has(d.set) && d.set !== 'sandbag', m = new THREE.MeshStandardMaterial({ name, side: o.side ?? THREE.FrontSide }), nz = tex('noise'), dt = fine ? tex('road') : low && !near ? nz : tex(d.detail); if (fine) defines = { ...defines, BT_FINE: '', ...(d.set === 'road' && { BT_ROAD: '' }) }; m.defines = { ...m.defines, ...defines }; if (low) { m.defines.BT_LOW = ''; if (near) m.defines.BT_NEAR = ''; }
    const u = m.userData.uniforms = {
      btA: { value: set.a }, btN: { value: set.n }, btNoise: { value: nz.a }, btNoiseN: { value: nz.n }, btDetail: { value: dt.a }, btDetailN: { value: dt.n }, btTint: { value: new THREE.Color(o.color ?? d.color ?? 0xffffff) }, btAnchor: { value: o.local ? 0 : 1 },
      btS: V4(uvScale, d.normal, ...(d.cell || (Array.isArray(d.stoch) && !o.flat ? d.stoch : [0, 0]))), btD: V4(1 / (fine ? .62 : d.detailTile), d.detailN, d.detailA, d.wet || 0), btG: V4(o.groundY === null ? 0 : d.grime, d.damp, d.macro, d.streak), btX: V4(d.grimeH, d.wear, o.groundY ?? 0, o.rotate ? 1 : 0), btWetness: wetness, btTime: time };
    if (o.vtint) { m.vertexColors = true; m.defines.BT_VTINT = ''; } m.userData.surface = d.surface; return injectSurface(m, u);
  }
  function make(name, o) {
    let d = MATERIALS[name]; if (!d) { console.warn(`material "${name}" unknown, using concrete`); d = MATERIALS.concrete; } d = { ...d, ...o };
    if (d.water) { const m = new THREE.MeshStandardMaterial({ name, color: 0x0d1e1c, roughness: .06, metalness: 0 }), nz = tex('noise'); m.userData.surface = 'water'; return injectWater(m, { btNoise: { value: nz.a }, btNoiseN: { value: nz.n }, btTime: time }); }
    if (d.decal) { const m = decalMat(d.decal, { color: d.color, metres: 3, ...o }); m.name = name; return m; }
    const id = o.flat && d.set === 'container' ? 'painted' : d.set, set = tex(id), kind = SETS[id].kind === 'paint' && scans.has(id) ? 'tint' : SETS[id].kind, def = { [`BT_KIND_${kind.toUpperCase()}`]: '' };
    if (o.worldUV || o.triplanar || o.local) def.BT_WORLD = ''; if (o.triplanar) def.BT_TRI = ''; if (d.stoch) def.BT_STOCH = ''; if (d.cell && !scans.has(id)) def.BT_CELL = ''; if (d.wet) def.BT_WET = ''; if (!o.local && !d.glass) def.BT_WEATHER = ''; if (d.wear && def.BT_WEATHER !== undefined) def.BT_WEAR = '';
    const m = surface(name, d, set, o, def, 1 / (set.tile * (o.scale || 1)));
    if (d.glass) { m.transparent = true; m.depthWrite = false; m.side = o.side ?? THREE.DoubleSide; m.forceSinglePass = true; }
    return m;
  }
  function decalMat(name, o = {}) {
    if (!DECALS[name]) { console.warn(`decal "${name}" unknown`); name = 'grime'; }
    const [, , , , color] = DECALS[name], set = decalTex(name), d = { ...MATERIALS.concrete, normal: 1, wet: 0 };
    const m = surface(`decal_${name}`, d, set, { color, ...o }, { BT_DECAL: '' }, 1);
    // o.metres: strips whose v coordinate is in metres repeat instead of stretching
    if (o.metres) { for (const t of [set.a, set.n]) t.wrapT = THREE.RepeatWrapping; }
    Object.assign(m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.userData.size = [set.w, set.h]; m.userData.decal = name; return m;
  }
  const share = (map, fn) => (name, o = {}) => { const k = name + JSON.stringify(o, Object.keys(o).sort()); let m = map.get(k); if (!m) { m = fn(name, o); m.clone = () => fn(name, o); map.set(k, m); } return m; };
  const api = {
    get: share(cache, make),
    // Alpha-blended overlay for a plane with 0..1 UVs, lifted a few millimetres. userData.size = [width, height] in metres. opts: { color }
    decal: share(decalMats, decalMat),
    names: Object.keys(MATERIALS), decalNames: Object.keys(DECALS), stats: baker.stats,
    surfaceOf: (n) => MATERIALS[n]?.surface || 'concrete',
    get wetness() { return wetness.value; }, set wetness(v) { wetness.value = v; },
    textures: tex, gallery: (view) => buildGallery(ctx, view),
  };
  ctx.events?.on?.('load:done', () => { baker.releaseScratch(); });
  baker.stats.prepare = performance.now() - t0;
  return api;
}
