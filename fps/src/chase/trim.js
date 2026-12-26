import * as THREE from 'three';

// Small parts that make a pursuer read as a real car from a few metres: shut lines, grille, wipers, handles, kit on the armoured one, and number plates.
// Everything is laid on the bodywork by casting rays at the finished shell, so it follows any change of the shapes.
const GAP = .009, LIFT = .004;                                                 // width of a shut line, height of a part above the paint, metres
// Letters that are never issued together, so that none of them is anybody's plate.
const PLATES = ['UO-417-IB', 'OI-062-UK', 'IU-938-OQ', 'UU-251-OI', 'IO-704-UB', 'OU-386-IT', 'UI-519-OO', 'OO-873-IU'];
const CROWN = .03, V3 = THREE.Vector3;                                         // CROWN: rise of the shell towards its middle, as in the car kit
const disc = (b, mat, r, h, x, y, z, turn = 0, seg = 12) => b.lathe(mat, [[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], [x, y, z], { rx: Math.PI / 2, ry: turn, seg, exact: true });   // round part facing forward

// hit(ox, oy, oz, dx, dy, dz) → { x, y, z, nx, ny, nz } on the shell, or null
export function carTrim(b, s, kind, hit) {
  const nose = (s.len || s.L) / 2, K = 'plastic_black', M = 'metal', D = 'metal_dark', R = 'rubber', z0 = s.cab[0], half = [-1, 1], flat = { c: 0 }, span = s.top[0][1] + CROWN - s.sill;
  const strip = (mat, w, h, n, f) => { let p = null; for (let i = 0; i <= n; i++) { const q = f(i / n); if (!q) { p = null; continue; } const a = [q.x + q.nx * LIFT, q.y + q.ny * LIFT, q.z + q.nz * LIFT]; if (p && Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]) < .6) b.beam(mat, p, a, w, h, flat); p = a; } };
  const down = (x, z) => hit(x, 3, z, 0, -1, 0), front = (x, y) => hit(x, y, -4, 0, 0, 1), side = (q, y, z) => hit(q * 3, y, z, -q, 0, 0), mix = (a, c, t) => a + (c - a) * t;
  const zF = -nose + .3, zR = z0 - .03, zD = z0 + .22, zB = z0 + .16 + (s.pillars[0][0] + s.pillars[0][1]) / 2 * (s.cab[3] - z0 - .26), bx = s.hw * .8;
  // bonnet, front doors, rear doors, sill
  for (const q of half) {
    strip(K, GAP, GAP, 6, (t) => down(q * bx, mix(zF, zR, t))); strip(K, GAP * .8, GAP, 5, (t) => down(q * bx * .62, mix(zF + .12, zR - .06, t)));
    if (!s.armor) { for (const z of [zD, zB]) strip(K, GAP, GAP, 5, (t) => side(q, mix(s.sill + .11, s.belt - .03, t), z)); strip(K, GAP, GAP, 4, (t) => side(q, s.sill + .11, mix(zD, zB, t))); for (const z of kind === 'sedan' ? [zB - .16, zB + .72] : [zB - .16]) { const p = side(q, s.belt - .16, z); if (p) { b.box(D, [.026, .024, .17], [p.x + q * .012, p.y, p.z], flat); b.box(K, [.008, .05, .2], [p.x + q * .001, p.y - .014, p.z], flat); } } }
    strip(M, .012, .014, 7, (t) => side(q, s.belt - .012, mix(z0 + .25, s.cab[3] - .25, t))); strip(K, .05, .016, 7, (t) => side(q, s.sill + span * .42, mix(s.axle[0] + s.r + .1, s.axle[1] - s.r - .1, t)));
    b.box(K, [.24, .2, .012], [q * (s.W / 2 - .13), .12, s.axle[1] + s.r + .1], flat);                                                              // mud flap
  }
  strip(K, GAP, GAP, 8, (t) => down(mix(-bx, bx, t), zF)); strip(K, .07, .012, 6, (t) => down(mix(-bx, bx, t), zR + .02));
  // wipers, washer jets, aerial
  for (const x of [-.42, .22]) { const a = down(x, zR + .03), m = hit(x + .1, 3, z0 + .2, 0, -1, 0), c = hit(x + .46, 3, z0 + .13, 0, -1, 0); if (a && c && m) { b.beam(K, [a.x, a.y + .016, a.z], [m.x + .1, m.y + .024, m.z], .011, .01, flat); b.beam(R, [m.x - .1, m.y + .014, m.z - .02], [c.x - .02, c.y + .018, c.z + .02], .01, .016, flat); b.box(K, [.04, .03, .04], [a.x, a.y, a.z], flat); } const j = down(x + .1, zR - .16); if (j) b.box(K, [.03, .014, .04], [j.x, j.y, j.z], flat); }
  { const p = down(0, s.cab[2] - .1); if (p) { b.beam(K, [0, p.y, p.z - .1], [0, p.y + .06, p.z + .04], .03, .05, flat); b.beam(K, [.0, p.y + .05, p.z + .02], [0, p.y + .34, p.z + .2], .006, .006, flat); } }
  // front end
  const yG = [Math.max(s.sill + span * .56, s.sill + span * .4 + .135), s.sill + span * .9], gx = s.hw * .43;
  if (!s.armor) {
    for (let i = 0; i < 5; i++) strip(i < 4 ? D : M, i < 4 ? .012 : .014, i < 4 ? .03 : .022, 6, (t) => front(mix(-gx, gx, t), mix(yG[0], yG[1], i / 4))); for (const x of [-.75, -.5, -.25, .25, .5, .75]) strip(D, .012, .012, 1, (t) => front(x * gx, mix(yG[0], yG[1], t)));
    { const p = front(0, (yG[0] + yG[1]) / 2); if (p) { disc(b, M, .036, .02, 0, p.y, p.z - .024); b.box(D, [.05, .014, .008], [0, p.y - .007, p.z - .036], flat); } }
    const yL = [s.sill + span * .1, s.sill + span * .3]; for (let i = 0; i < 4; i++) strip(D, .01, .022, 6, (t) => front(mix(-gx * 1.25, gx * 1.25, t), mix(yL[0], yL[1], i / 3))); for (let i = 0; i < 9; i++) strip(D, .01, .014, 1, (t) => front((i / 4 - 1) * gx * 1.2, mix(yL[0], yL[1], t)));
    for (const q of half) { const p = front(q * s.hw * .66, s.sill + span * .24); if (p) { disc(b, K, .056, .06, p.x, p.y, p.z); disc(b, M, .034, .06, p.x, p.y, p.z - .006); } }
    strip(K, .055, .022, 14, (t) => { const p = front(mix(-s.hw * .9, s.hw * .9, t), s.sill + .02); return p && { ...p, y: s.sill - .01 }; });
    { const p = front(s.hw * .36, s.sill + span * .36); if (p) { b.box(K, [.07, .07, .008], [p.x, p.y - .035, p.z - .003], flat); b.beam(D, [p.x, p.y, p.z], [p.x, p.y, p.z - .05], .018, .018, flat); } }
    const y = s.sill + span * .4, z = -s.L / 2 - .006; for (const e of [-.012, .11]) b.box(K, [.55, .012, .02], [0, y + e, z], flat); for (const q of half) b.box(K, [.012, .134, .02], [q * .268, y - .012, z], flat);
    // what the bumper hides
    b.box(M, [s.hw * 1.05, .1, .06], [0, s.sill + .1, -nose + .22], flat); b.box(D, [s.hw * 1.1, .3, .03], [0, s.sill + .02, -nose + .33], flat); for (let i = 0; i < 6; i++) b.box(R, [s.hw * 1.08, .008, .012], [0, s.sill + .05 + i * .045, -nose + .31], flat); for (const q of half) b.box(D, [.09, .1, .34], [q * s.hw * .5, s.sill + .1, -nose + .38], flat);
    if (kind === 'hatch') { for (const x of [-.44, .44]) { const a = down(x, s.cab[1] + .2), c = down(x, s.cab[2] - .25); if (a && c) { b.beam(D, [x, a.y + .05, a.z], [x, c.y + .05, c.z], .026, .02, flat); for (const p of [a, c]) b.box(K, [.03, .05, .06], [x, p.y, p.z], flat); } } } else { const p = hit(0, 3, nose - .16, 0, -1, 0); if (p) { b.box(K, [1.25, .014, .14], [0, p.y + .05, p.z], { c: 0, rx: -.12 }); for (const q of half) b.box(K, [.02, .06, .1], [q * .5, p.y, p.z], flat); } }
  } else armour(b, s, { hit, down, front, side, strip, nose, half, flat });
}

// Winch, hooks, lamp bar, louvres, snorkel, rivets and what is strapped to the rack.
function armour(b, s, { down, front, side, strip, nose, half, flat }) {
  const K = 'plastic_black', M = 'metal', D = 'metal_dark', zP = -s.L / 2 - .01, p = front(0, .5), z = p ? p.z : zP, roof = s.roof;
  b.box(D, [.62, .16, .03], [0, .45, z - .012], flat); for (const y of [.48, .58]) b.cyl(M, .016, .5, [0, y, z - .036], { axis: 'x', seg: 8, c: 0 }); b.box(K, [.1, .08, .02], [0, .49, z - .04], flat); b.beam('rust', [0, .53, z - .05], [.02, .42, z - .08], .022, .03, flat);
  b.beam('rust', [.46, .47, z], [.46, .47, z - .09], .035, .05, flat); b.beam('rust', [.46, .47, z - .09], [.46, .56, z - .08], .035, .03, flat);                      // one recovery hook: the plate takes the other side
  for (const q of half) { for (const x of [.4, .58, .8]) for (const y of [.43, .62]) b.cyl(M, .014, .014, [q * x, y, z - .005], { axis: 'z', seg: 6, c: 0 }); }
  for (let i = 0; i < 6; i++) strip(D, .014, .03, 1, (t) => front(-.5 + t, .72 + i * .042));
  for (const q of half) for (let i = 0; i < 4; i++) { const h = down(q * .36, -1.95 + i * .13); if (h) b.box(K, [.3, .012, .035], [h.x, h.y - .004, h.z], { c: 0, rx: .3 }); }
  for (let i = 0; i < 4; i++) { const x = -.42 + i * .28, h = down(x, s.cab[1] + .05); if (h) { b.box(K, [.17, .13, .08], [x, h.y + .03, h.z - .02], flat); disc(b, M, .05, .012, x, h.y + .095, h.z - .064); } }
  for (const q of half) { for (const y of [.52, .94]) for (let i = 0; i < 9; i++) { const h = side(q, y, -.7 + i * .29); if (h && Math.abs(h.nx) > .8) b.cyl(M, .013, .014, [h.x + q * .004, h.y, h.z], { axis: 'x', seg: 5, c: 0 }); } const h = side(q, .84, .1); if (h) b.box(D, [.03, .03, .2], [h.x + q * .02, h.y, h.z], flat); }
  // snorkel up the right-hand pillar
  { const a = side(1, 1.0, -1.3); if (a) { const x = a.x + .03; b.tube(K, [[x, .98, -1.4], [x, 1.1, -1.24], [s.rw + .16, roof + .02, s.cab[1] + .02]], .038, { seg: 7 }); b.box(K, [.12, .14, .13], [s.rw + .16, roof, s.cab[1]], flat); } }
  // rack: rolled canvas, two jerry cans, a crate and the straps over them
  const y = roof + .19; b.cyl('rust', .1, 1.1, [0, y + .05, .22], { axis: 'x', seg: 9, c: 0 }); for (const x of [-.3, .3]) b.box(K, [.03, .215, .215], [x, y - .055, .22], flat); for (const x of [-.36, -.16]) { b.box('rust', [.17, .34, .34], [x, y - .02, .66], { c: .02 }); b.box(D, [.03, .03, .2], [x, y + .32, .66], flat); } b.box(D, [.5, .24, .4], [.26, y - .02, .68], { c: .015 }); for (const x of [.1, .42]) b.box(K, [.035, .25, .41], [x, y - .02, .68], flat);
  b.beam(K, [-.72, roof, 1.5], [-.86, roof + 1.15, 1.95], .008, .008, flat);
}

// Number plates of the pursuers, one instanced quad.
export function createPlates(kinds, cap) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d9d8cf'; g.fillRect(0, 0, 512, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 46px "Arial Narrow","Liberation Sans Narrow",Arial,sans-serif';
  PLATES.forEach((t, i) => { const x = i % 2 * 256, y = (i >> 1) * 64; g.fillStyle = '#d9d8cf'; g.fillRect(x, y, 256, 64); g.fillStyle = '#1d3f86'; g.fillRect(x + 3, y + 3, 20, 58); g.fillRect(x + 233, y + 3, 20, 58); g.fillStyle = '#17181a'; g.fillText(t, x + 128, y + 34, 200); g.strokeStyle = '#4a4a46'; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, 252, 60); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(48,40,30,${.05 + .2 * Math.random()})`; const h = 2 + Math.random() * 16; g.fillRect(x + Math.random() * 250, y + 64 - Math.random() * 26, 2 + Math.random() * 14, h); } });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const mat = new THREE.MeshStandardMaterial({ name: 'chase_plates', map, roughness: .45, metalness: 0 }), geo = new THREE.PlaneGeometry(.516, .108).rotateY(Math.PI), at = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aCell', at);
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vec2(mod(aCell, 2.), 3. - floor(aCell * .5)) + uv) * vec2(.5, .25);'); }; mat.customProgramCacheKey = () => 'chase-plates';
  const mesh = new THREE.InstancedMesh(geo, mat, cap), T = new THREE.Matrix4(), W = new THREE.Matrix4(), spots = {}; mesh.name = 'chase_plates'; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.userData.moving = true;
  for (const k in kinds) { const s = kinds[k].spec; if (s.top && !s.noPlate) spots[k] = new V3(0, s.sill + (s.top[0][1] + CROWN - s.sill) * .4 + .055, -(s.len || s.L) / 2 - .017); else if (s.armor) spots[k] = new V3(-.58, .53, -s.L / 2 - .018); }
  let n = 0; return { mesh, begin() { n = 0; }, add(kind, mat4, id, part) { const p = spots[kind]; if (!p || n >= cap) return; W.copy(mat4); if (part) W.multiply(part); mesh.setMatrixAt(n, W.multiply(T.makeTranslation(p.x, p.y, p.z))); at.array[n++] = id % PLATES.length; }, end() { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = at.needsUpdate = true; }, dispose() { map.dispose(); mat.dispose(); } };
}
