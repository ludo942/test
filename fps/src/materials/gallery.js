import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// Material review stand, far outside the map. Views: wide | close:<name> | graze:<name> | mid:<name> | ground[:x] | puddle | decals | glass
const WALL = ['concrete_wall', 'concrete', 'plaster', 'brick', 'container_red', 'container_blue', 'container_orange', 'container_green', 'container_white', 'container_grey', 'corrugated_metal', 'metal', 'metal_dark', 'metal_painted_yellow', 'rust', 'metal_floor', 'concrete_barrier', 'wood', 'pallet_wood', 'tarp', 'sandbag', 'rope', 'rubber', 'plastic_black', 'plastic_orange', 'plastic_blue', 'dirt', 'gravel', 'asphalt', 'glass'];
const FLOOR = ['asphalt_wet', 'asphalt', 'concrete', 'metal_floor', 'dirt', 'gravel', 'wood'], COLS = 10, X = 2.9;
const GROUND = ['line_solid', 'arrow', 'crack_1', 'oil_1', 'keep_clear', 'tyre_marks', 'hazard', 'crack_2', 'crosswalk'], SIGNS = ['dock_9', 'line_logo', 'container_id', 'no_smoking', 'rust_run', 'leak', 'berth_04', 'container_data', 'grime', 'hard_hat', 'number_7', 'max_load'];
let G = null, platform = null;
export function buildGallery(ctx, view = 'wide') {
  const M = ctx.materials, [kind, name] = view.split(':'), sun = ctx.lighting.sunDirection;
  if (!G) {
    const g = G = new THREE.Group(); g.position.set(320, 0, 0); g.rotation.y = Math.atan2(sun.x, sun.z) - .85; ctx.scene.add(g);
    const slab = new RoundedBoxGeometry(2.4, 2.4, .2, 3, .02), ball = new THREE.SphereGeometry(.42, 64, 40), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    WALL.forEach((n, i) => { const r = Math.floor(i / COLS), x = (i % COLS - (COLS - 1) / 2) * X, y = r * 2.9, z = -r * 2.2, o = { worldUV: true, groundY: y }; add(slab, M.get(n, o), x, y + 1.2, z); add(ball, M.get(n, { ...o, triplanar: true }), x + .55, y + .42, z + .8); if (r) add(new THREE.BoxGeometry(X, .3, 2.2), M.get('concrete', { worldUV: true }), x, y - .15, z + .5); });
    add(new THREE.BoxGeometry(60, .4, 24), M.get('asphalt_wet', { worldUV: true }), 0, -.2, 11);
    FLOOR.forEach((n, i) => add(new THREE.BoxGeometry(4, .4, 40), M.get(n, { worldUV: true }), (i - 3) * 4, -.2, 60));
    const wall = add(new THREE.BoxGeometry(26, 6, .3), M.get('concrete_wall', { worldUV: true }), 0, 3, -30); add(new THREE.BoxGeometry(12.2, 2.6, 2.4), M.get('container_blue', { worldUV: true }), -6, 1.3, -26); add(new THREE.BoxGeometry(26, .4, 16), M.get('asphalt', { worldUV: true }), 0, -.2, -20);
    const deco = (n, x, y, z, rx) => { const m = M.decal(n), [w, h] = m.userData.size, p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.x = rx; p.receiveShadow = true; g.add(p); return w; };
    let x = -11.6; for (const n of SIGNS) { const w = M.decal(n).userData.size[0], onBox = x + w < -.2; deco(n, x + w / 2, onBox ? 1.5 : 1.7, onBox ? -24.79 : -29.84, 0); x += w + .35; if (x > -.2 && onBox) x = .8; }
    x = -10; for (const n of GROUND) { const w = M.decal(n).userData.size[0]; deco(n, x + w / 2, .005, -19, -Math.PI / 2); x += w + .4; }
    const gl = new THREE.PlaneGeometry(1.2, 1.2); for (const [i, n] of ['glass', 'glass_broken'].entries()) { const p = new THREE.Mesh(gl, M.get(n)); const uv = gl.attributes.uv.clone(); p.geometry = gl.clone(); for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 1.2, uv.getY(k) * 1.2); p.geometry.setAttribute('uv', uv); p.position.set(2 + i * 1.5, 1.3, -17); g.add(p); }
    g.updateMatrixWorld(true); ctx.level.root.visible = true;
  }
  const at = (n) => { const i = Math.max(0, WALL.indexOf(n)), r = Math.floor(i / COLS); return [(i % COLS - (COLS - 1) / 2) * X, r * 2.9, -r * 2.2]; }, [x, y, z] = at(name || 'concrete_wall');
  const fl = Math.max(0, FLOOR.indexOf(name)), V = { wide: [[0, 5.2, 21.5], [0, 3.9, 0]], close: [[x - .35, y + 1.05, z + .62], [x - .35, y + 1.0, z]], mid: [[x + .1, y + 1.5, z + 3.1], [x + .1, y + 1.15, z]], graze: [[x - 1.15, y + 1.3, z + .32], [x + .9, y + 1.1, z + .1]], base: [[x - .3, y + .6, z + 1.2], [x - .3, y + .2, z]], ground: [[(fl - 3) * 4, 1.7, 80.5], [(fl - 3) * 4, 0, 70]], floors: [[0, 3.2, 86], [0, 0, 62]], floor_close: [[(fl - 3) * 4, .75, 70], [(fl - 3) * 4, 0, 69.5]], yard: [[1.5, 1.7, -19], [-7, 1.6, -26]], puddle: [[2, 1.7, 21], [0, .4, 6]], decals: [[-4.5, 2.6, -10], [-4.5, .8, -24]], signs: [[-6, 1.7, -19.5], [-6, 1.4, -25]], signs2: [[6, 2, -22], [6, 1.7, -30]], glass: [[2.7, 1.5, -14.6], [2.7, 1.3, -17]] }[kind] || [[0, 3, 15], [0, 3, 0]];
  const eye = G.localToWorld(new THREE.Vector3(...V[0])), to = G.localToWorld(new THREE.Vector3(...V[1])).sub(eye), p = ctx.player, tmp = new THREE.Vector3();
  p.teleport(eye, 0, 0); p.eyePosition(tmp); const feet = eye.clone(); feet.y -= tmp.y - eye.y;
  if (platform) ctx.physics.world.removeCollider(platform, true); platform = ctx.physics.staticBox(new THREE.Vector3(feet.x, feet.y - .05, feet.z), new THREE.Vector3(.6, .05, .6));
  p.teleport(feet, Math.atan2(-to.x, -to.z), Math.atan2(to.y, Math.hypot(to.x, to.z))); p.invulnerable = true; return G;
}
