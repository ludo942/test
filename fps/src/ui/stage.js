import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { clamp, lerp } from './anim.js';
// A free-standing copy of a gun from the first-person view: shared geometry and materials, parts at rest, no hands.
export function gunModel(ctx, d) {
  const src = ctx.weapons.viewmodel.guns?.[d.model || d.id], m = new THREE.Group(); if (!src) return m;
  const g = src.group.clone(true); g.visible = true; g.position.set(0, 0, 0); g.quaternion.identity(); g.traverse((o) => { o.frustumCulled = false; }); const i = src.group.children.indexOf(src.spare); if (i >= 0) g.children[i].removeFromParent(); m.add(g); return m;
}
// Side-on silhouettes for the HUD, rendered once from the real guns. Surfaces facing the viewer are opaque, edges lighter, so the outline keeps its inner drawing.
export function bakeSilhouettes(ctx, defs) {
  const r = ctx.renderer, W = 960, H = 288, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(), px = new Uint8Array(W * H * 4), out = {}, box = new THREE.Box3(), s = new THREE.Vector3(), c = new THREE.Vector3(), old = r.getRenderTarget(), auto = r.autoClear; let color = new THREE.Color(), al = r.getClearAlpha(); r.getClearColor(color);
  sc.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 n; varying float x; void main(){ n=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.); x=p.z; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n; varying float x; void main(){ float f=abs(normalize(n).z); gl_FragColor=vec4(vec3(mix(.35,1.,smoothstep(.35,.95,f))),1.); }' }); r.setClearColor(0, 0); r.autoClear = true;
  const cv = document.createElement('canvas'); cv.width = W / 2; cv.height = H / 2; const g = cv.getContext('2d'), full = document.createElement('canvas'); full.width = W; full.height = H; const fg = full.getContext('2d');
  for (const d of defs) {
    const m = gunModel(ctx, d), dead = []; m.traverse((o) => { if (o.isMesh && (o.material.transparent || o.isSkinnedMesh)) dead.push(o); }); dead.forEach((o) => o.removeFromParent()); if (!m.children.length) continue; sc.add(m); m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(s); box.getCenter(c);
    const half = Math.max(s.z / 2 * (/sidearm|pistol/i.test(d.class) ? 1.4 : 1.02), s.y / 2 * W / H * 1.02); Object.assign(cam, { left: -half, right: half, top: half * H / W, bottom: -half * H / W, near: .01, far: 4 }); cam.position.set(c.x + 2, c.y, c.z); cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    r.setRenderTarget(rt); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, px); const im = fg.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * W + x) * 4, b = ((H - 1 - y) * W + x) * 4; im.data[b] = im.data[b + 1] = im.data[b + 2] = 255; im.data[b + 3] = px[a]; }
    fg.putImageData(im, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, cv.width, cv.height); out[d.id] = cv.toDataURL('image/png'); sc.remove(m);
  }
  r.setRenderTarget(old); r.setClearColor(color, al); r.autoClear = auto; rt.dispose(); sc.overrideMaterial.dispose(); return out;
}
// Everything 3D behind the menus: the title camera and the weapon on its bench. Both draw through the game's own pipeline.
export function createStage(ctx) {
  const V = new THREE.Vector3(), Q = new THREE.Vector3(), P = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0); let shots = null, ix = 0, clock = 0, mode = '', bench = null, spin = 0, spinV = 0, def = null;
  const wall = (o, d, m) => ctx.physics.raycast(o, d, m)?.distance ?? m;
  // Picks slow dollies that keep clear of geometry, look across the light and have both a near and a far subject.
  function findShots() {
    if (ctx.level.cameraShots?.length) return ctx.level.cameraShots.map((s) => ({ from: s.from.clone(), to: s.to.clone(), look: s.look.clone(), look2: (s.look2 || s.look).clone(), fov: s.fov || 48 }));
    const b = ctx.level.bounds, rng = makeRng(41), sun = ctx.lighting.sunDirection, sunYaw = Math.atan2(-sun.x, -sun.z), out = [], o = new THREE.Vector3(), d = new THREE.Vector3();
    for (let n = 0; n < 260; n++) {
      o.set(rng.range(b.min.x + 5, b.max.x - 5), 0, rng.range(b.min.z + 5, b.max.z - 5)); const y = rng() < .55 ? rng.range(1.1, 2.4) : rng.range(3.5, 7.5); o.y = 30; d.set(0, -1, 0); const g = wall(o, d, 60); if (g > 59) continue; o.y = 30 - g; if (o.y > 1) continue; o.y += y;
      let ok = true; for (let k = 0; k < 8 && ok; k++) { d.set(Math.sin(k * .785), 0, Math.cos(k * .785)); ok = wall(o, d, 1.6) >= 1.6; } if (!ok) continue;
      for (const off of [-1.15, -.75, -.4, .4, .75, 1.15]) {
        const yaw = sunYaw + off + rng.range(-.12, .12), ds = []; let near = 60, center = 0, far = 0;
        for (let i = -3; i <= 3; i++) for (const pt of [-.04, .1]) { const a = yaw + i * .14; d.set(-Math.sin(a) * Math.cos(pt), Math.sin(pt), -Math.cos(a) * Math.cos(pt)); const l = wall(o, d, 80); ds.push(l); if (Math.abs(i) < 2) center += Math.min(l, 45) / 45 / 6; if (Math.abs(i) > 1) near = Math.min(near, l); if (l > 25 && l < 79) far++; }
        if (Math.min(...ds) < 2.6 || center < .35) continue; const side = rng() < .5 ? 1 : -1, mv = new THREE.Vector3(Math.cos(yaw) * side * .75 - Math.sin(yaw) * .66, 0, -Math.sin(yaw) * side * .75 - Math.cos(yaw) * .66).normalize(); const run = Math.min(7, wall(o, mv, 9) - 1.8); if (run < 3) continue;
        out.push({ s: center + far * .09 + (near > 3.5 && near < 13 ? .55 : 0) + (y < 3 ? .12 : 0), from: o.clone(), to: o.clone().addScaledVector(mv, run), look: new THREE.Vector3(o.x - Math.sin(yaw) * 24, o.y + 1.4, o.z - Math.cos(yaw) * 24), look2: null, fov: y < 3 ? 46 : 52 });
      }
    }
    out.sort((a, c) => c.s - a.s); const pick = []; for (const s of out) { if (pick.length >= 5) break; if (pick.every((q) => q.from.distanceTo(s.from) > 14)) { s.look2 = s.look.clone().addScaledVector(V.subVectors(s.to, s.from), .7); pick.push(s); } }
    if (!pick.length) { const p = ctx.level.playerSpawns[0].position; pick.push({ from: p.clone().setY(p.y + 6), to: p.clone().setY(p.y + 7), look: new THREE.Vector3(0, 1, 0), look2: new THREE.Vector3(4, 1, 0), fov: 50 }); }
    return pick;
  }
  const LEN = 17, FADE = .7;
  function fly(dt, calm) {
    shots ||= findShots(); clock += dt; if (clock > LEN) { clock = 0; ix = (ix + 1) % shots.length; } const s = shots[ix], k = calm ? .35 : clock / LEN, c = ctx.camera;
    c.position.lerpVectors(s.from, s.to, k); V.lerpVectors(s.look, s.look2, k); c.up.copy(up); c.lookAt(V); if (Math.abs(c.fov - s.fov) > .01) { c.fov = s.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(true);
    return Math.max(clamp(1 - clock / FADE), clamp((clock - LEN + FADE) / FADE));
  }

  function makeBench() {
    const g = new THREE.Group(); const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { a: { value: 1.78 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float a; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 p=vec2((u.x-.5)*a,u.y-.5); float lamp=exp(-pow(length((p-vec2(.02,.2))*vec2(.85,1.5)),2.)*5.); float rib=smoothstep(.0,.012,abs(fract(p.x*3.2+.5)-.5)-.012); vec3 c=mix(vec3(.0025,.005,.0062),vec3(.026,.038,.040),lamp*lamp); c*=mix(.62,1.,rib); c+=vec3(.10,.055,.02)*exp(-pow(length((p-vec2(.75,-.05))*vec2(1.,1.2)),2.)*7.)*.35; float fl=smoothstep(-.145,-.155,p.y); c=mix(c,vec3(.008,.013,.015)+vec3(.05,.075,.078)*lamp*.9*exp((p.y+.15)*5.),fl); c+=(h(gl_FragCoord.xy)-.5)*.0025; gl_FragColor=vec4(max(c,0.),1.); }` }));
    back.renderOrder = -10; back.frustumCulled = false; g.add(back);
    const lamp = (c, i, x, y, z, a) => { const l = new THREE.SpotLight(c, i, 6, a, .9, 2); l.position.set(x, y, z); g.add(l, l.target); return l; };
    const L = [lamp(0xe6f4ff, 7, -.7, 1.5, -.9, .9), lamp(0xffb978, 16, 1.7, .5, -3, .9), lamp(0xa8e2ff, 14, -1.7, .7, -3, .9)];
    const hold = new THREE.Group(), refl = new THREE.Group(), sheen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x060b0d, transparent: true, opacity: .9, depthWrite: false, depthTest: false })); sheen.renderOrder = 5; g.add(hold, refl, sheen);
    return { g, back, hold, refl, sheen, L, key: '' };
  }
  const model = (d) => gunModel(ctx, d);
  // The bench has its own lamps: daylight on the first-person layer goes out while it is up.
  let day = null; const dim = (on) => { const L = ctx.lighting; if (on) { day ||= { lights: ctx.viewScene.children.filter((o) => o.isDirectionalLight).map((l) => [l, l.intensity]), env: L.viewEnv, rim: L.viewRim, fill: L.viewFill }; for (const [l] of day.lights) l.intensity = 0; L.viewEnv = .22; L.viewRim = L.viewFill = 0; } else if (day) { for (const [l, i] of day.lights) l.intensity = i; L.viewEnv = day.env; L.viewRim = day.rim; L.viewFill = day.fill; day = null; } };
  function weapon(d) {
    def = d; if (mode !== 'bench') return; const m = model(d); m.updateMatrixWorld(true);
    const bx = new THREE.Box3(); m.traverse((o) => { if (o.isMesh && o.visible) bx.expandByObject(o); }); const s = bx.getSize(V), long = Math.max(s.x, s.y, s.z, .01), k = (/sidearm|pistol/i.test(d.class) ? .44 : d.launcher ? .88 : 1) / long;
    const wrap = new THREE.Group(); m.scale.setScalar(k); m.position.copy(bx.getCenter(P)).multiplyScalar(-k); wrap.add(m); bench.hold.clear(); bench.hold.add(wrap); bench.low = s.y * k / 2; bench.refl.clear(); const mir = wrap.clone(true); mir.traverse((o) => { o.castShadow = false; }); bench.refl.add(mir); spin = -.42; spinV = 0;
  }
  function pose(dt, calm) {
    const c = ctx.viewCamera, z = 2.1, hh = Math.tan(c.fov * Math.PI / 360) * z, hw = hh * c.aspect, B = bench; if (!B) return; const w = hw * 1.0;
    B.back.position.set(0, 0, -6); B.back.scale.set(hw / z * 12.2, hh / z * 12.2, 1); B.back.material.uniforms.a.value = c.aspect;
    spinV *= Math.exp(-3 * dt); spin += spinV * dt * 60 + (calm ? 0 : dt * .16) * (Math.abs(spinV) < .002 ? 1 : 0); const cx = -hw * .06, fy = -hh * .3, cy = Math.max(hh * .1, fy + (B.low || .1) * w + .02);
    B.hold.position.set(cx, cy, -z); B.hold.scale.setScalar(w); B.hold.rotation.set(.05, spin + Math.PI / 2, 0); B.refl.position.set(cx, 2 * fy - cy, -z); B.refl.scale.set(w, -w, w); B.refl.rotation.set(-.05, spin + Math.PI / 2, 0); B.sheen.position.set(0, fy - hh, -z * .62); B.sheen.scale.set(hw * 3, hh * 2 * .62 + 0, 1); B.sheen.position.y = (fy * .62) - hh * .62;
    for (const l of B.L) l.target.position.set(cx, cy, -z);
  }
  return {
    set(m) { if (m === mode) return; const prev = mode; mode = m; if (prev === 'bench') { bench.g.removeFromParent(); ctx.scene.visible = true; dim(false); } if (m === 'bench') { bench ||= makeBench(); ctx.viewScene.add(bench.g); ctx.scene.visible = false; dim(true); const s = ctx.lighting.sunDirection, c = ctx.camera; c.rotation.set(0, Math.atan2(s.x, s.z) + .9, 0, 'YXZ'); c.updateMatrixWorld(true); if (def) weapon(def); } },
    weapon(d) { if (mode !== 'bench') def = d; else weapon(d); }, turn(v) { spin += v; spinV = v * .5; },
    update(dt, calm) { if (mode === 'fly') return fly(dt, calm); if (mode === 'bench') pose(dt, calm); return 0; },
    seek(i, t0 = 6) { shots ||= findShots(); ix = i % shots.length; clock = t0; }, get shots() { return shots; }, get bench() { return bench; },
  };
}
