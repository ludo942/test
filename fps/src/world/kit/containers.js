// ISO shipping container, 20 ft or 40 ft. Long axis is Z, door end faces +Z, origin at the centre of the base.
// doors: 'shut' | 'open' (one end) | 'through' (both ends) | 'ajar'
export const CW = 2.438, CH = 2.591, L20 = 6.058, L40 = 12.192;
const BASIC = .16;

function doorLeaf(b, A, col, w, h, codes) {
  // hinge at x=0, leaf extends to -X in its own frame, face +Z
  b.box(col, [w, h, .03], [-w / 2, 0, -.015], { c: .004 });
  for (const y of [.03, h * .5 - .04, h - .11]) b.box(col, [w - .02, .08, .035], [-w / 2, y, .014], { c: .01 });
  for (const x of [.045, w - .045]) b.box(col, [.08, h - .02, .035], [-x, .01, .014], { c: .01 });
  for (let i = 0; i < 4; i++) for (const y of [.14, h * .5 + .06]) b.box(col, [.05, h * .5 - .2, .022], [-w * (.22 + i * .19), y, .006], { c: .009 });
  b.box('rubber', [w + .02, h + .02, .02], [-w / 2, -.01, -.024], { c: 0 });
  for (const x of [w * .28, w * .72]) {
    b.cyl('metal', .017, h + .05, [-x, -.025, .062], { seg: 8, c: 0 });
    for (const y of [.12, .62, 1.25, h - .5, h - .14]) b.box('metal', [.085, .055, .055], [-x, y, .045], { c: .008 });
    for (const y of [-.055, h + .005]) { b.box('metal_dark', [.1, .055, .07], [-x, y, .05], { c: .012 }); }
    b.box('metal', [.42, .035, .012], [-x + (x > w / 2 ? .2 : -.2), 1.02, .088], { c: .004 }); b.box('metal_dark', [.09, .09, .045], [-x + (x > w / 2 ? .33 : -.33), .99, .06], { c: .01 });
  }
  for (const y of [.18, .75, 1.35, h - .35]) { b.box('metal_dark', [.12, .09, .03], [-.03, y, .022], { c: .006 }); b.cyl('metal', .016, .11, [.022, y - .01, .02], { seg: 6, c: 0 }); }
  if (codes) codes(w, h);
}

export function container(b, A, { x = 0, y = 0, z = 0, ry = 0, len = 20, col = 'red', doors = 'shut', logo = 0, code = 0, cover = true, collide = true, ajar = .35, top = false } = {}) {
  const L = len === 40 ? L40 : L20, C = 'container_' + col, H = CH, W = CW, hz = L / 2, hx = W / 2, open = doors !== 'shut', thru = doors === 'through', two = open;
  b.at(x, y, z, ry, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box(C, [.13, H - .22, .15], [sx * (hx - .068), .11, sz * (hz - .08)], { c: .014 });
      for (const cy of [0, H - .118]) { b.box(C, [.164, .118, .18], [sx * (hx - .08), cy, sz * (hz - .088)], { c: .016 }); b.noShadow(() => { b.box('metal_dark', [.004, .06, .085], [sx * (hx + .002), cy + .03, sz * (hz - .088)], { c: .0018 }); b.box('metal_dark', [.085, .06, .004], [sx * (hx - .08), cy + .03, sz * (hz + .002)], { c: .0018 }); if (cy) b.box('metal_dark', [.055, .004, .1], [sx * (hx - .08), H, sz * (hz - .088)], { c: .0018 }); }); }
    }
    for (const sx of [-1, 1]) {
      b.box(C, [.06, .075, L - .34], [sx * (hx - .035), H - .08, 0], { c: .012 }); b.box(C, [.05, .16, L - .34], [sx * (hx - .03), .02, 0], { c: .012 });
      b.corr(C, L - .3, H - .235, [sx * (hx - .012), .175 + (H - .25) / 2, 0], { ry: sx * Math.PI / 2, twoSided: two, thick: .004 });
      if (L > 7 || b.rng() < .5) b.noShadow(() => { for (const q of [-.9, .9]) b.box('metal_dark', [.006, .1, .3], [sx * (hx - .002), .05, q], { c: .002 }); });
    }
    b.corr(C, L - .1, W - .1, [0, H - .012, 0], { rx: -Math.PI / 2, rz: Math.PI / 2, pitch: .21, depth: .02, twoSided: two, thick: .004 });
    for (const sz of [-1, 1]) { b.box(C, [W - .3, .1, .09], [0, H - .105, sz * (hz - .05)], { c: .012 }); b.box(C, [W - .3, .13, .09], [0, .03, sz * (hz - .05)], { c: .012 }); }
    if (open) {
      b.box('wood', [W - .12, .03, L - .12], [0, BASIC - .03, 0], { c: 0 }); b.box('metal_dark', [W - .14, .1, L - .2], [0, .02, 0], { c: 0 });
      for (const sx of [-1, 1]) b.box('metal', [.02, .22, L - .4], [sx * (hx - .058), BASIC, 0], { c: .004 });
      b.noShadow(() => { for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) b.lathe('metal', [[.02, 0], [.034, 0], [.034, .012], [.02, .012]], [sx * (hx - .07), H - .2, (i - 2) * L * .2], { rz: Math.PI / 2, seg: 8 }); });
    } else for (let i = 0; i < Math.round(L / 1.2); i++) b.noShadow(() => b.box('metal_dark', [W - .1, .1, .05], [0, .03, -hz + .7 + i * 1.15], { c: 0 }));
    if (!thru) b.corr(C, W - .3, H - .25, [0, .13 + (H - .25) / 2, -(hz - .035)], { ry: Math.PI, twoSided: two, thick: .004 });
    const lw = W / 2 - .145, lh = H - .3, leaf = (sx, sz, ang, codes) => b.at(sx * (hx - .14), .15, sz * (hz - .02), sz > 0 ? 0 : Math.PI, () => {
      const m = (sx * sz) > 0; b.at(0, 0, 0, m ? -ang : ang, () => { m ? doorLeaf(b, A, C, lw, lh, codes) : b.mirrorX(() => doorLeaf(b, A, C, lw, lh, (w, h) => codes(w, h, true))); if (ang > .2 && collide) b.solid(lw, lh, .1, (m ? -1 : 1) * lw / 2, 0, 0, { surf: 'metal' }); }); });
    const plate = (w, h, flip) => { A.put(b, 'c_tab', [-w * .5, h * .56, .036], { flip }); }, idp = (w, h, flip) => A.put(b, 'c_' + code % 4, [-w * .5, h * .83, .036], { s: .9, flip });
    const angs = { shut: [0, 0], ajar: [ajar, 0], open: [2.95, 2.75], through: [3.0, 2.8] }[doors];
    leaf(1, 1, angs[0], idp); leaf(-1, 1, angs[1], plate); if (thru) { leaf(1, -1, 2.9, idp); leaf(-1, -1, 2.7, plate); }
    for (const sx of [-1, 1]) {
      const r = sx * Math.PI / 2, X = sx * (hx - .005); A.put(b, 'c_' + code % 4, [X, H - .42, -sx * (hz - .95)], { ry: r }); if (logo != null) A.put(b, 'l_' + logo % 5, [X, H * .6, len === 40 ? sx * .8 : 0], { ry: r, s: len === 40 ? 1.7 : 1.15 });
      for (let i = 0; i < (len === 40 ? 5 : 3); i++) A.put(b, 'rust' + b.rng.int(0, 3), [X + sx * .002, H - .95, b.rng.range(-hz + .6, hz - .6)], { ry: r, w: b.rng.range(.5, 1.3), h: 1.7 });
      if (y < .1) for (let k = -hz + 2; k <= hz - 1; k += 4) A.put(b, 'grime', [X + sx * .003, .38, Math.min(k, hz - 2)], { ry: r, h: .75 });
    }
    if (!thru) A.put(b, 'rust' + b.rng.int(0, 3), [b.rng.range(-.6, .6), H - 1, -hz + .02], { ry: Math.PI, h: 1.7 });
    if (!collide) return;
    if (!open || doors === 'ajar') b.solid(W, H, L, 0, 0, 0, { surf: 'metal', cover });
    else {
      for (const sx of [-1, 1]) b.solid(.1, H, L, sx * (hx - .05), 0, 0, { surf: 'metal', cover }); b.solid(W, .06, L, 0, H - .06, 0, { surf: 'metal', nav: false }); b.solid(W - .1, BASIC, L, 0, 0, 0, { surf: 'wood', walk: true }); if (!thru) b.solid(W, H, .1, 0, 0, -hz + .05, { surf: 'metal' });
      for (const sz of thru ? [-1, 1] : [1]) for (const sx of [-1, 1]) b.solid(.16, H, .16, sx * (hx - .08), 0, sz * (hz - .08), { surf: 'metal', nav: false });
    }
  });
}
