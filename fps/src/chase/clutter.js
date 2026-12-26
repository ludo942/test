import * as THREE from 'three';

// Small things in the van that are not part of its baked fit-out: the worn details of the rear door frame, what lies loose on the floor, what glows.
// All of it goes into the one mesh with moving parts. Heights and depths in the frame of the van; x < 0 is the right-hand wall as seen by someone looking out of the back.
const BLACK = 0x0d0e10, STEEL = 0x3b3f42, BARE = 0x6b6d6c, YELLOW = 0x7a5a16, PAPER = 0x6a675c, CARD = 0x4d3b28;
export const CROWD = -.52;                                                     // nothing may roll further to the right than this once past the crates, metres

export function fillHold({ add, box, cyl, shade, Y0, X }) {
  const V = (p) => new THREE.Vector3(...p), tube = (hex, pts, r, n = 14, k = 5, kind = 0) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), n, r, k), hex, kind, [0, 0, 0]), ring = (hex, R, r, p, rot, arc = 6.283, n = 14) => add(new THREE.TorusGeometry(R, r, 5, n, arc), hex, 0, p, rot);
  const bolt = (p, axis, r = .009) => add(new THREE.CylinderGeometry(r * .8, r, .007, 6), BARE, 0, p, axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]);
  const mag = (x, y, z, ry, lie = Math.PI / 2) => { const c = Math.cos(ry), s = Math.sin(ry); for (const [d, a, hex, h] of [[0, 0, BLACK, .1], [.085, .16, BLACK, .09]]) box(hex, 0, [.024, h, .058], [x + s * d, y, z + c * d], [lie + a, ry, 0]); };
  // ---- door frame
  for (const q of [-1, 1]) {
    box(BARE, 4, [.012, 1.68, .02], [q * .918, 1.62, 2.915]); cyl(BLACK, .013, 1.7, [q * .932, 1.62, 2.968], [0, 0, 0]); cyl(0x1b1c1e, .008, 1.7, [q * .912, 1.62, 2.975], [0, 0, 0], 0, undefined, 6);                 // bare edge, bulb of the seal and its lip
    for (const [a, b] of [[.8, .93], [1.03, 1.57], [1.67, 2.19]]) box(0xffffff, 6, [.034, b - a, .004], [q * .893, (a + b) / 2, 2.921]);                                                                                 // reflecting tape between the hinges
    for (let y = .84; y < 2.42; y += .13) bolt([q * .868, y, 2.905], 'z', .007);
    for (const y of [.98, 1.62, 2.24]) { cyl(BARE, .021, .012, [q * .955, y + .054, 2.975], [0, 0, 0]); cyl(BARE, .021, .012, [q * .955, y - .054, 2.975], [0, 0, 0]); box(BLACK, 0, [.05, .004, .02], [q * .9, y - .042, 2.925]); }
    box(STEEL, 0, [.02, .02, .42], [q * .985, 2.3, 3.12], [0, q * .28, 0]); box(BARE, 0, [.03, .05, .04], [q * .93, 2.3, 2.93]);                                                                                      // stay that holds the door open
    box(BLACK, 0, [.03, .1, .012], [q * .84, 1.17, 2.916]); box(BARE, 0, [.012, .05, .02], [q * .84, 1.17, 2.922]);                                                                                                 // striker plate
  }
  cyl(BLACK, .013, 1.84, [0, 2.452, 2.968], [0, 0, Math.PI / 2]); for (let x = -.8; x < .85; x += .2) bolt([x, 2.44, 2.925], 'z', .007); box(0xffffff, 6, [.9, .03, .004], [0, 2.47, 2.922]);
  tube(YELLOW, [[-.88, 1.86, 2.8], [-.82, 1.84, 2.8], [-.81, 1.66, 2.8], [-.82, 1.48, 2.8], [-.88, 1.46, 2.8]], .013, 16, 7); for (const y of [1.86, 1.46]) { cyl(STEEL, .026, .012, [-.884, y, 2.8], [0, 0, Math.PI / 2]); }        // grab handle
  // conduit up the frame to a caged lamp above the doorway
  tube(BLACK, [[.9, 1.42, 2.72], [.9, 2.3, 2.72], [.84, 2.43, 2.71], [.3, 2.455, 2.7], [.08, 2.45, 2.7]], .008, 22, 5); for (const y of [1.6, 1.86, 2.12]) box(STEEL, 0, [.012, .014, .034], [.9, y, 2.72]); box(STEEL, 0, [.16, .03, .08], [0, 2.462, 2.7]); box(0xff3a20, 7, [.11, .014, .045], [0, 2.443, 2.7]); for (const x of [-.04, 0, .04]) tube(BLACK, [[x, 2.45, 2.66], [x, 2.428, 2.68], [x, 2.428, 2.72], [x, 2.45, 2.74]], .003, 6, 4);
  // ---- radio: what glows on its front; the set itself is part of the baked fit-out
  { const x = -.8158, y = 2.235, z = 2.36; box(0x2fe08c, 7, [.002, .036, .112], [x, y + .031, z - .045]); for (const [a, l] of [[-.088, .016], [-.066, .016], [-.044, .016], [-.018, .026]]) box(BLACK, 0, [.003, .020, l * .55], [x + .0004, y + .031, z + a]); box(0xff8a2a, 7, [.004, .006, .006], [x, y - .054, z + .020]); box(0x37ffa0, 7, [.004, .006, .006], [x, y - .038, z + .020]); }
  // ---- floor: magazines, loose strap, papers
  shade(-.72, 2.5, .34, .42, .8); shade(-.7, 1.96, .32, .42, .8); mag(-.42, Y0 + .016, 2.2, .7); mag(-.36, Y0 + .016, 2.55, 2.3); mag(-.5, Y0 + .016, 2.74, -.5); for (const [x, z] of [[-.4, 2.24], [-.34, 2.57], [-.46, 2.75]]) shade(x, z, .09, .1, .45);
  tube(0x2c261c, [[-.5, Y0 + .012, 2.3], [-.38, Y0 + .011, 2.38], [-.44, Y0 + .012, 2.5], [-.3, Y0 + .011, 2.62], [-.36, Y0 + .012, 2.78], [-.2, Y0 + .011, 2.84]], .009, 24, 4);                                                                       // loose strap end
  box(CARD, 0, [.2, .004, .28], [.2, Y0 + .008, 2.5], [0, .5, 0]); box(CARD, 0, [.2, .004, .07], [.27, Y0 + .02, 2.66], [.35, .5, 0]); box(PAPER, 0, [.14, .002, .2], [-.02, Y0 + .006, 2.72], [0, -.4, 0]);
  // lashing rings let into the floor, screws of the tracks, scuffed strips on the sill
  for (const x of [-.24, .24]) for (const z of [2.12, 2.78]) { cyl(BLACK, .042, .004, [x, Y0 + .006, z], [0, 0, 0], 0, undefined, 12); ring(BARE, .026, .005, [x, Y0 + .016, z], [Math.PI / 2 - .3, 0, .4], 6.283, 12); } for (const x of [-.6, -.3, 0, .3]) box(0xffffff, 6, [.2, .004, .03], [x, Y0 + .012, 2.9]);
  // splinters of the side window
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .06 + .011 * i; add(new THREE.TetrahedronGeometry(.005 + (i % 3) * .002), 0x9fb4b4, 0, [.62 + Math.cos(a) * r * .8, Y0 + .008, 1.75 + Math.sin(a) * r * 1.6], [i, a, 0]); }
}
