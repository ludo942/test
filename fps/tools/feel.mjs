// node tools/feel.mjs [filter]   Numeric tests of movement and gunplay in an isolated arena. No browser: input goes through the same actions the game reads.
import { registerHooks } from 'node:module'; import * as THREE from 'three';
const STUB = `import * as T from 'three'; export async function createViewmodel() { return { root: new T.Group(), setWeapon() {}, fire() {}, reload() {}, muzzleWorld: () => new T.Vector3(), update() {} }; }`;
registerHooks({ resolve: (s, c, n) => s === './viewmodel.js' ? { url: 'stub:viewmodel', shortCircuit: true, format: 'module' } : n(s, c), load: (u, c, n) => u === 'stub:viewmodel' ? { source: STUB.replace("'three'", JSON.stringify(import.meta.resolve('three'))), format: 'module', shortCircuit: true } : n(u, c) });
const listeners = {}; globalThis.addEventListener = (t, f) => { listeners[t] = f; }; globalThis.document = { addEventListener() {}, pointerLockElement: null };
const { Events } = await import('../src/core/events.js'), { Input } = await import('../src/core/input.js'), { createPhysics } = await import('../src/core/physics.js'), { createPlayer } = await import('../src/player/controller.js'), { createWeapons } = await import('../src/weapons/system.js'), { WEAPONS, FRAG } = await import('../src/weapons/defs.js'), { T } = await import('../src/player/tuning.js');
const V = (x, y, z) => new THREE.Vector3(x, y, z), filter = process.argv[2]; let bad = 0, count = 0;
const near = (name, got, lo, hi, unit = '') => { count++; const ok = got >= lo && got <= hi; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(58)} ${Number(got).toFixed(3)}${unit}  [${lo} .. ${hi}]`); };
const yes = (name, c, x = '') => { count++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name.padEnd(58)} ${x}`); };

async function world(build = () => {}) {
  const el = { addEventListener() {} }, events = new Events(), log = [], ctx = { THREE, events, settings: { quality: 'high', fov: 80, sensitivity: 1 }, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(65, 16 / 9, .05, 900), time: 0, dt: 0 };
  ctx.scene.add(ctx.camera); ctx.input = new Input(el, events); ctx.input.enabled = true; ctx.physics = await createPhysics();
  const box = (w, h, d, x, y, z, s = 'concrete', q) => ctx.physics.staticBox(V(x, y + h / 2, z), V(w / 2, h / 2, d / 2), q, s); box(400, 1, 400, 0, -1, 0); build(box, ctx); ctx.physics.world.step();
  ctx.level = { playerSpawns: [{ position: V(0, 0, 0), yaw: 0 }], bounds: new THREE.Box3(V(-200, 0, -200), V(200, 20, 200)) };
  const foes = []; ctx.enemies = { list: foes, get alive() { return foes.filter((e) => e.alive); }, add(p, hp = 100) { const e = { position: p, yaw: 0, alive: true, health: hp, taken: [], damage(n, h) { e.taken.push(n); e.last = h; e.health -= n; if (e.health <= 0) e.alive = false; } }; foes.push(e); return e; },
    raycast(o, d, max) { let b = null; for (const e of foes) if (e.alive) for (const [part, y, r] of [['head', 1.62, .14], ['torso', 1.15, .3], ['legs', .45, .25]]) { const s = new THREE.Sphere(V(e.position.x, e.position.y + y, e.position.z), r), p = new THREE.Ray(o, d).intersectSphere(s, V()); if (p) { const t = p.distanceTo(o); if (t <= max && s.containsPoint(o) === false && (!b || t < b.distance)) b = { enemy: e, part, distance: t, point: p, normal: d.clone().negate() }; } } return b; } };
  ctx.fx = { explosion() {} }; ctx.player = await createPlayer(ctx); ctx.weapons = await createWeapons(ctx);
  const emit = events.emit.bind(events); events.emit = (t, p) => { log.push({ t, p, time: ctx.time }); emit(t, p); };
  const g = { ctx, log, p: ctx.player, w: ctx.weapons, i: ctx.input, of: (t) => log.filter((e) => e.t === t),
    tick(dt = 1 / 60) { ctx.dt = dt; ctx.time += dt; ctx.player.update(dt); ctx.physics.update(dt); ctx.weapons.update(dt); ctx.input.endFrame(); },
    run(sec, fps = 60, each) { const n = Math.round(sec * fps); for (let k = 0; k < n; k++) { g.tick(1 / fps); if (each?.(k) === false) break; } },
    tap(a) { ctx.input.set(a, true); g.tick(); ctx.input.set(a, false); }, hold(...a) { for (const x of a) ctx.input.set(x, true); }, free() { ctx.input.down.clear(); }, at(x, y, z, yaw = 0, pitch = 0) { ctx.player.teleport(V(x, y, z), yaw, pitch); g.free(); log.length = 0; } };
  g.run(.6); log.length = 0; return g;
}
const tests = {
  async speeds() {
    const g = await world(), top = (keys, prep) => { g.at(0, 0, 0); prep?.(); g.hold(...keys); g.run(1); return g.p.speed; };
    near('walk speed', top(['forward']), 4.6, 4.8, ' m/s'); near('strafe speed', top(['right']), 4.3, 4.5, ' m/s'); near('backpedal speed', top(['back']), 3.9, 4.15, ' m/s'); near('diagonal is not faster', top(['forward', 'right']), 4.4, 4.75, ' m/s');
    near('sprint speed', top(['forward', 'sprint']), 6.4, 6.6, ' m/s'); near('crouch speed', top(['forward', 'crouch']), 2.4, 2.6, ' m/s'); near('aiming slows the walk', top(['forward', 'ads']), 2.8, 3.05, ' m/s');
    near('tactical sprint speed', top([], () => { g.hold('forward', 'sprint'); g.tick(); g.i.set('sprint', false); g.tick(); g.tick(); g.i.set('sprint', true); }), 7.6, 8, ' m/s');
    let tac = 1; g.run(6, 60, () => { tac += g.p.tacSprinting ? 1 / 60 : 0; if (!g.p.tacSprinting) return false; }); near('tactical sprint lasts', tac, 3.7, 4.3, ' s'); yes('falls back to normal sprint', g.p.sprinting && g.p.stamina < .05); g.free(); g.run(6.2); near('stamina recovers', g.p.stamina, .99, 1);
    g.at(0, 0, 0); g.hold('forward'); let a = 0; g.run(1, 240, (k) => { a = (k + 1) / 240; return g.p.speed < 4.2; }); near('time to 90% walk speed', a, .06, .16, ' s'); g.run(.3); g.free(); const z = g.p.position.z; g.run(.6); near('stopping distance', z - g.p.position.z, .1, .45, ' m'); near('at rest', g.p.speed, 0, .001);
    g.at(0, 0, 0); g.tap('prone'); g.run(.6); near('prone eye height', g.p.eye, .36, .46, ' m'); g.hold('forward'); g.run(.5); near('prone speed', g.p.speed, .95, 1.15, ' m/s'); g.free(); g.tap('jump'); g.run(.6); near('jump stands up from prone', g.p.eye, 1.58, 1.63, ' m');
  },
  async frameRateIndependence() {
    const end = []; for (const fps of [30, 60, 144, 237]) { const g = await world(); g.hold('forward', 'sprint'); g.run(1, fps); g.i.set('jump', true); g.run(1, fps); end.push(-g.p.position.z); }
    near('distance spread across 30/60/144/237 fps', Math.max(...end) - Math.min(...end), 0, .12, ' m');
  },
  async jumping() {
    const g = await world((b) => { b(6, 3, 6, 30, 0, 0); }), apex = (fps) => { g.at(0, 0, 0); g.run(.7); let m = 0; g.hold('jump'); g.run(.1, fps, () => { m = Math.max(m, g.p.position.y); }); g.free(); g.run(1, fps, () => { m = Math.max(m, g.p.position.y); }); return m; };
    for (const f of [30, 60, 144]) near(`jump apex at ${f} fps`, apex(f), .94, 1, ' m'); near('back on the ground', g.p.position.y, -.01, .01, ' m');
    g.at(0, 0, 0); g.tap('jump'); let n = 0, air = 0; g.run(2, 60, () => { if (!g.p.grounded) air += 1 / 60; else if (air > .2) return false; }); near('air time', air, .55, .68, ' s'); near('landing dips the view', (g.run(.05), g.p.landing), -.12, -.01, ' m');
    g.at(0, 0, 0); g.tap('jump'); g.run(.53); yes('still in the air when jump is buffered', !g.p.grounded, g.p.position.y.toFixed(2)); g.tap('jump'); g.run(.2); yes('buffered jump fires on landing', g.of('player:jump').length === 2);
    g.at(30, 3, -2.7); g.hold('forward'); g.run(1, 240, () => g.p.grounded); g.run(.05, 240); g.i.set('jump', true); g.run(.05, 240); yes('coyote jump just after leaving a ledge', g.p.velocity.y > 2, g.p.velocity.y.toFixed(2)); g.at(30, 3, -2.7); g.hold('forward'); g.run(1, 240, () => g.p.grounded); g.run(.16, 240); g.i.set('jump', true); g.run(.03, 240); yes('no jump long after leaving it', g.p.velocity.y < 0);
  },
  async sliding() {
    const g = await world((b) => { b(4, 3, 1, 0, 1.25, -14); }), slide = (fps) => { g.at(0, 0, 40); g.hold('forward', 'sprint'); g.run(.8, fps); const z = g.p.position.z; g.i.set('crouch', true); g.tick(1 / fps); g.i.set('crouch', false); yes(`slide starts at ${fps} fps`, g.p.sliding); let top = 0; g.run(3, fps, () => { top = Math.max(top, g.p.speed); return g.p.sliding; }); return [z - g.p.position.z, top]; };
    const r = [30, 60, 144].map(slide); near('slide distance', r[1][0], 4.2, 6.2, ' m'); near('slide distance spread by fps', Math.max(...r.map((x) => x[0])) - Math.min(...r.map((x) => x[0])), 0, .35, ' m'); near('slide top speed', r[1][1], 7.4, 9.3, ' m/s');
    g.at(0, 0, 40); g.hold('forward', 'sprint'); g.run(.8); g.tap('crouch'); g.run(.3); near('slide eye height', g.p.eye, .8, .95, ' m'); g.tap('crouch'); yes('crouch cancels the slide', !g.p.sliding); g.run(.25); yes('standing and sprinting after cancel', g.p.stance === 'stand' && g.p.sprinting);
    g.run(1.5); g.tap('crouch'); g.run(.25); const v = g.p.speed; g.tap('jump'); g.run(.1); yes('jump out of a slide keeps momentum', !g.p.sliding && g.p.speed > v * .85, `${v.toFixed(1)} -> ${g.p.speed.toFixed(1)}`);
    g.at(0, 0, -7); g.hold('forward', 'sprint'); g.run(.6); g.tap('crouch'); g.run(2, 60, () => g.p.position.z > -13.2); yes('slides under the beam', g.p.sliding && g.p.position.z < -13.2); g.hold('crouch'); g.i.set('sprint', false); g.run(1, 60, () => g.p.position.z > -14); g.free(); g.run(.6); yes('stays crouched under a low beam', g.p.stance === 'crouch', `eye ${g.p.eye.toFixed(2)}`); g.hold('forward'); g.run(2); yes('stands once clear', g.p.stance === 'stand');
  },
  async steps() {
    const slope = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .5);
    const g = await world((b) => { for (let i = 0; i < 12; i++) b(4, .18 * (i + 1), .3, 0, 0, -5 - i * .3); b(4, 2.16, 6, 0, 0, -11.45); b(6, 1, 12, 20, -2, -10, 'metal', slope); });
    g.at(0, 0, 0); g.hold('forward'); let jerk = 0, prev = null, pv = null; g.run(2, 120, () => { const y = g.ctx.camera.position.y; if (prev != null) { const v = (y - prev) * 120; if (pv != null) jerk = Math.max(jerk, Math.abs(v - pv)); pv = v; } prev = y; });
    near('climbs 12 stairs to the top', g.p.position.y, 2.14, 2.18, ' m'); near('distance over stairs (walk 2 s)', -g.p.position.z, 8.2, 9.4, ' m'); near('largest camera velocity jump on stairs', jerk, 0, 3.2, ' m/s'); g.i.set('forward', false); g.hold('back'); let off = 0; g.run(2, 120, () => { if (!g.p.grounded) off++; }); near('frames airborne walking down stairs', off, 0, 0); near('back at the bottom', g.p.position.y, -.01, .02, ' m');
    g.at(20, 0, -10.5); g.hold('forward'); g.run(.5); const y = g.p.position.y; g.run(.5); near('walks up a 28 degree slope', (g.p.position.y - y) / .5, 1.7, 2.6, ' m/s'); g.free(); g.run(.3); const z = g.p.position.z; g.run(1); near('does not creep on the slope', Math.abs(g.p.position.z - z), 0, .01, ' m');
  },
  async falling() {
    const g = await world((b) => { b(4, .05, 4, 10, 6, 0, 'metal'); }); const drop = (h) => { g.at(0, h, 0); g.p.health = 100; g.p.alive = true; g.p.grounded = false; g.run(2.5); return 100 - g.p.health; };
    near('3 m drop damage', drop(3), 0, 0); near('6 m drop damage', drop(6), 18, 32); near('11.5 m drop is lethal', drop(11.5), 100, 100); g.p.health = 100; g.p.alive = true; g.at(10, 30, 0); g.p.invulnerable = true; g.run(3, 20); near('30 m fall at 20 fps lands on a 5 cm deck', g.p.position.y, 6.04, 6.07, ' m'); g.at(0, 60, 0); g.run(4, 20); near('60 m fall does not pass the floor', g.p.position.y, -.01, .01, ' m');
    g.at(0, 0, 0); let low = 0; const rng = (await import('../src/core/rng.js')).makeRng(3); for (let k = 0; k < 6000; k++) { if (k % 7 === 0) { g.free(); for (const a of ['forward', 'back', 'left', 'right', 'jump', 'crouch', 'sprint', 'prone']) if (rng() < .4) g.i.set(a, true); g.i.dx = (rng() - .5) * 600; } g.tick(1 / 40); low = Math.min(low, g.p.position.y); } near('lowest point in 6000 random frames', low, -.02, .01, ' m');
  },
  async clutter() {
    const rng = (await import('../src/core/rng.js')).makeRng(5); let boxes = [];
    const g = await world((b, ctx) => {
      const geo = new THREE.PlaneGeometry(60, 60, 30, 30).rotateX(-Math.PI / 2), a = geo.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, 1 + Math.sin(a.getX(i) * .4) * .35 + Math.cos(a.getZ(i) * .3) * .4); const m = new THREE.Mesh(geo); m.position.set(100, 0, 0); ctx.physics.staticMesh(m, 'dirt', 'trimesh');
      for (let i = 0; i < 90; i++) { const x = rng.range(-14, 14), z = rng.range(-14, 14); if (Math.hypot(x, z) > 1.8) b(rng.range(.2, 4), rng.range(.1, 2.6), rng.range(.2, 4), x, 0, z, 'wood', new THREE.Quaternion().setFromAxisAngle(V(rng() * .3, 1, rng() * .3).normalize(), rng() * 6)); }
      for (let i = 0; i < 24; i++) b(rng.range(.3, 3), rng.range(.1, 1.2), rng.range(.3, 3), 100 + rng.range(-12, 12), .5, rng.range(-12, 12), 'metal', new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rng() * 6)); for (const [w, d, x, z] of [[32, 1, 0, -16], [32, 1, 0, 16], [1, 32, -16, 0], [1, 32, 16, 0], [32, 1, 100, -16], [32, 1, 100, 16], [1, 32, 84, 0], [1, 32, 116, 0]]) b(w, 12, d, x, 0, z);
    });
    for (const [name, x, y, floor] of [['boxes', 0, 0, 0], ['uneven trimesh', 100, 2.4, .2]]) {
      g.at(x, y, 0); g.p.invulnerable = true; let low = 9, deep = 0, path = 0, stuck = 0, run = 0; const last = V(); const t0 = performance.now();
      for (let k = 0; k < 6000; k++) {
        if (k % 25 === 0) { g.free(); g.i.set('forward', rng() < .85); for (const a of ['left', 'right', 'back']) g.i.set(a, rng() < .2); for (const a of ['jump', 'crouch', 'sprint', 'prone']) g.i.set(a, rng() < (a === 'prone' ? .03 : .3)); g.i.dx = rng.range(-1, 1) * 500; }
        last.copy(g.p.position); g.tick([1 / 30, 1 / 60, 1 / 144][k % 3]); path += last.distanceTo(g.p.position); low = Math.min(low, g.p.position.y); run = last.distanceTo(g.p.position) < 1e-4 ? run + 1 : 0; stuck = Math.max(stuck, run);
        if (!g.p.mantling && k % 5 === 0) { const h = T.stance[g.p.sliding ? 'slide' : g.p.stance].half; if (!g.ctx.physics.capsuleFree(V(g.p.position.x, g.p.position.y + h + T.radius + T.skin, g.p.position.z), h, T.radius - .03)) deep++; }
      }
      const ms = (performance.now() - t0) / 6000; near(`${name}: lowest point`, low, floor - .02, 9, ' m'); near('  frames more than 3 cm inside something', deep, 0, 0); yes('  keeps moving', path > 180, `${path.toFixed(0)} m, longest standstill ${stuck} frames`); near('  cost per frame', ms, 0, 1.5, ' ms');
    }
  },
  async walls() {
    const g = await world((b) => { b(20, 6, .05, 0, 0, -20, 'metal'); }); g.at(0, 0, 0); g.hold('forward', 'sprint'); g.run(4, 20); near('sprint at 20 fps stops at a 5 cm wall', g.p.position.z, -19.7, -19.55, ' m'); g.at(4, 0, -17, .7); g.hold('forward'); g.run(2.5); near('slides along a wall at an angle', g.p.speed, 2.4, 3.6, ' m/s');
  },
  async mantling() {
    const g = await world((b) => { b(4, 1.1, .3, 0, 0, -6); b(4, 1.8, 4, 10, 0, -8); b(4, 2.6, 4, 20, 0, -8); b(4, 1.8, 4, 30, 0, -8); b(4, 3, 4, 30, 2.4, -8); b(4, 1, 4, 40, 0, -8); });
    const go = (x, sec = 1.6) => { g.at(x, 0, -3.9); g.hold('forward'); g.run(1.2, 60, () => g.p.speed > 1 || g.p.position.z > -5); g.free(); g.hold('forward'); g.i.set('jump', true); g.tick(); g.i.set('jump', false); const m = g.p.mantling, d = g.p.mantle?.duration; let roll = 0; g.run(sec, 60, () => { roll = Math.max(roll, Math.abs(g.ctx.camera.rotation.z)); }); return { m, d, roll }; };
    g.at(0, 0, -4.6); g.hold('forward'); g.run(.3); let r = go(0, .9); yes('vaults a 1.1 m barrier', r.m && g.p.position.z < -6.4, `z ${g.p.position.z.toFixed(2)}`); near('vault time', r.d, .4, .6, ' s'); near('camera rolls during the vault', r.roll * 57.3, 1.5, 6, ' deg'); near('lands on the far side', g.p.position.y, -.01, .02, ' m');
    g.at(10, 0, -5.2); g.hold('forward'); g.run(.4); g.tap('jump'); g.i.set('forward', true); g.run(1.2); near('climbs a 1.8 m ledge', g.p.position.y, 1.78, 1.83, ' m'); g.at(20, 0, -5.2); g.hold('forward', 'jump'); g.run(2); near('cannot climb 2.6 m', g.p.position.y, -.01, 1.2, ' m'); g.at(30, 0, -5.2); g.hold('forward', 'jump'); g.run(2); yes('does not mantle into a 0.6 m gap', g.p.position.y < 1.2);
    g.at(40, 0, -3); g.hold('forward', 'sprint'); g.run(.3); g.tap('jump'); g.hold('jump'); g.run(.8); yes('running mantle in the air', g.of('player:mantle').length >= 1, `y ${g.p.position.y.toFixed(2)}`); near('ends on top', g.p.position.y, .98, 1.02, ' m'); g.free(); g.run(1); yes('stands after mantle', g.p.stance === 'stand' && g.p.grounded);
  },
  async footsteps() {
    const g = await world((b) => { b(10, .02, 200, 20, 0, 0, 'metal'); }); g.hold('forward'); g.run(4); near('walk footsteps in 4 s', g.of('player:footstep').length, 9, 11); g.at(20, .02, 0); g.hold('forward', 'sprint'); g.run(4); const f = g.of('player:footstep'); near('sprint footsteps in 4 s', f.length, 10, 13); yes('tagged by surface', f.every((e) => e.p.surface === 'metal')); g.at(0, 0, 0); g.i.set('crouch', true); g.run(1); yes('silent when still', !g.of('player:footstep').length);
  },
  async cadence() {
    for (const id of ['kestrel', 'stoat']) for (const fps of [30, 60, 144]) { const g = await world(); g.w.index = Object.keys(WEAPONS).indexOf(id); const s = g.w.current, n = s.def.mag; g.run(.2, fps); g.log.length = 0; g.hold('fire'); g.run((n - .5) * 60 / s.def.rpm, fps); const f = g.of('weapon:fire'), times = f.map((e) => e.time - e.p.late), rpm = 60 * (times.length - 1) / (times.at(-1) - times[0]); near(`${id} rpm at ${fps} fps`, rpm, s.def.rpm * .995, s.def.rpm * 1.005); near('  magazine emptied on time', f.length, n, n); }
    const g = await world(); g.w.index = 1; g.log.length = 0; g.hold('fire'); g.run(1); near('semi fires once per press', g.of('weapon:fire').length, 1, 1); g.free(); g.log.length = 0; g.run(.2); for (let k = 0; k < 8; k++) { g.tap('fire'); g.run(1 / 10); } near('fast taps are not lost', g.of('weapon:fire').length, 6, 8);
    g.w.index = 2; g.run(.5); g.tap('firemode'); g.log.length = 0; g.tap('fire'); g.run(.6); near('burst fires three', g.of('weapon:fire').length, 3, 3);
  },
  async recoil() {
    const climb = []; for (const fps of [30, 60, 144]) { const g = await world(); g.hold('ads'); g.run(.5, fps); g.hold('fire'); let up = 0; g.run(1, fps, () => { up = Math.max(up, g.p.recoil.pitch); }); climb.push(up * 57.3); }
    near('kestrel climbs in 1 s of fire', climb[1], 3.2, 5.2, ' deg'); near('climb spread by fps', Math.max(...climb) - Math.min(...climb), 0, .35, ' deg');
    const g = await world(), pat = () => { g.at(0, 0, 0); g.w.resupply(); g.hold('ads'); g.run(.6); const o = []; g.hold('fire'); g.run(1, 60, () => { o.push(g.p.recoil.yaw); }); g.free(); g.run(1.5); return o; }, a = pat(), b = pat(); near('pattern repeats (mean yaw difference)', a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length * 57.3, 0, .12, ' deg'); near('view recovers after firing', Math.abs(g.p.recoil.pitch) * 57.3, 0, .02, ' deg');
    g.at(0, 0, 0); g.w.resupply(); g.run(.6); const p0 = g.p.pitch; g.hold('fire'); g.run(1, 60, () => { g.i.dy += g.p.recoil.pitch > .005 ? 3 : 0; }); g.free(); g.run(1.2); near('pulling down does not leave the aim low', (g.p.pitch + g.p.recoil.pitch - p0) * 57.3, -1.2, .05, ' deg');
    near('hip spread standing', g.w.spread, .026, .03, ' rad'); g.hold('fire'); g.run(.6); near('spread blooms with fire', g.w.spread, .04, .055, ' rad'); g.i.set('fire', false); g.run(.6); near('bloom closes', g.w.bloom, 0, .0001, ' rad'); g.hold('forward'); g.run(.5); near('spread when moving', g.w.spread, .036, .043, ' rad'); g.free(); g.hold('crouch'); g.run(.6); near('spread crouched', g.w.spread, .02, .024, ' rad'); g.i.set('ads', true); g.run(.5); near('spread aiming', g.w.spread, .0005, .0013, ' rad');
  },
  async handling() {
    const g = await world(); for (const fps of [30, 144]) { g.at(0, 0, 0); g.hold('ads'); let k = 0; g.run(1, fps, (i) => { k = (i + 1) / fps; return g.p.ads < 1; }); near(`ads time at ${fps} fps`, k, .235, .275, ' s'); }
    g.at(0, 0, 0); g.hold('forward', 'sprint'); g.run(1, 144); g.log.length = 0; const t0 = g.ctx.time; g.hold('fire'); g.run(.6, 144, () => !g.of('weapon:fire').length); near('sprint to fire', g.ctx.time - t0, .18, .23, ' s'); yes('firing stops the sprint', !g.p.sprinting);
    g.at(0, 0, 0); g.run(.3); g.tap('weapon2'); g.hold('fire'); const t1 = g.ctx.time; g.log.length = 0; g.run(.1); yes('cannot fire while swapping', !g.of('weapon:fire').length); g.free(); g.run(1); yes('swap completes', g.w.current.def.id === 'marten' && g.w.state === 'ready'); g.tap('swap'); g.run(1); yes('last weapon', g.w.current.def.id === 'kestrel');
    const s = g.w.current, rl = (ammo, sec) => { s.ammo = ammo; s.reserve = 100; g.log.length = 0; g.tap('reload'); g.run(sec); }; rl(10, 1); yes('reload is staged', g.w.reloadStage === 'magIn' && s.ammo === 10); g.run(.5); yes('ammo arrives at the commit', s.ammo === 30 && g.w.reloading); g.hold('fire'); g.tick(); g.tick(); yes('fire cancels the committed tail', !g.w.reloading && s.ammo < 30); g.free(); g.run(.3);
    rl(10, .6); g.tap('melee'); yes('early cancel gives no ammo', !g.w.reloading && s.ammo === 10); g.run(1); rl(0, 2.3); yes('empty reload is longer', g.w.reloading && g.w.reloadStage === 'settle', g.w.reloadStage); g.run(.5); near('empty reload finished', s.ammo, 30, 30); near('reserve paid', s.reserve, 70, 70);
    s.ammo = 1; g.log.length = 0; g.hold('fire'); g.run(.5); yes('dry fire then automatic reload', g.of('weapon:dry').length === 1 && g.w.reloading); g.free(); g.run(3); const e = g.ctx.enemies.add(V(0, 0, -1.9)); g.tap('melee'); g.run(.8); yes('melee hits once', e.taken.length === 1, e.taken[0]);
  },
  async loadout() {
    const g = await world(); g.w.setLoadout(['stoat', 'marten']); yes('loadout replaces the slots', g.w.slots.length === 2 && g.w.current.def.id === 'stoat'); g.run(.6); g.tap('swap'); g.run(.8); yes('swaps inside the loadout', g.w.current.def.id === 'marten'); g.tap('next'); g.run(.1); g.tap('next'); g.run(1); yes('changing your mind mid-swap is safe', g.w.state === 'ready' && !g.w.switching, g.w.current.def.id); g.tap('weapon4'); g.run(.3); yes('missing slot is ignored', g.w.state === 'ready');
    g.tap('grenade'); g.run(.05); yes('no swap with a live grenade', (g.tap('weapon1'), g.w.state === 'grenade')); g.p.damage(500, V(0, 0, 0)); g.run(.2); yes('death ends every action', !g.p.alive && !g.w.cooking && !g.w.reloading); g.p.respawn(); g.run(1); yes('respawn restores weapons', g.w.current.ammo === g.w.current.def.mag && g.w.state === 'ready' && g.w.grenades === 2);
  },
  async ballistics() {
    const g = await world((b, ctx) => { b(4, 3, .04, 0, 0, -10, 'metal'); b(4, 3, .5, 20, 0, -10, 'concrete'); b(4, 3, .1, 40, 0, -10, 'wood'); const m = new THREE.Mesh(new THREE.BoxGeometry(4, 3, .05)); m.position.set(60, 1.5, -10); ctx.physics.staticMesh(m, 'wood', 'trimesh'); });
    const E = g.ctx.enemies, shoot = (x, dz, gun = 0, pitch = 0) => { E.list.length = 0; const e = E.add(V(x, 0, dz), 1000); g.w.index = gun; g.w.resupply(); g.at(x, 0, 0, 0, pitch); g.hold('ads'); g.run(.6); g.p.sway.x = 0; g.tap('fire'); g.run(.4); return e; }; const torso = (d) => Math.atan2(1.15 - 1.62, d);
    let e = shoot(100, -10, 0, torso(10)); near('damage at 10 m', e.taken[0], 31.9, 32.1); e = shoot(100, -38.5, 0, torso(38.5)); near('damage at 38.5 m', e.taken[0], 26, 27); e = shoot(100, -80, 0, torso(80)); near('damage at 80 m', e.taken[0], 20.9, 21.1); e = shoot(100, -10, 0, 0); near('headshot at 10 m', e.taken[0], 51, 51.4); yes('reports the head', e.last?.part === 'head');
    e = shoot(0, -14, 0, torso(14)); near('through 4 cm of metal', e.taken[0] ?? 0, 18, 26); yes('entry and exit impacts', g.of('bullet:impact').filter((i) => i.p.exit).length === 1 && g.of('bullet:impact')[0].p.surface === 'metal'); e = shoot(20, -14, 0, torso(14)); yes('stopped by 50 cm of concrete', !e.taken.length); e = shoot(40, -14, 0, torso(14)); near('through 10 cm of wood', e.taken[0] ?? 0, 24, 30); e = shoot(60, -14, 0, torso(14)); near('through a trimesh panel', e.taken[0] ?? 0, 26, 32); e = shoot(0, -14, 1, torso(14)); near('pistol loses more in metal', e.taken[0] ?? 0, 5, 16);
    E.list.length = 0; const a = E.add(V(100, 0, -8), 1000), b = E.add(V(100, 0, -12), 1000); g.w.index = 3; g.w.resupply(); g.at(100, 0, 0, 0, 0); g.hold('ads'); g.run(.6); g.tap('fire'); g.run(.2); yes('marksman round passes through a body', a.taken.length === 1 && b.taken.length === 1 && b.taken[0] < a.taken[0], `${a.taken[0]?.toFixed(0)} then ${b.taken[0]?.toFixed(0)}`);
    g.at(100, 0, 0); g.w.index = 0; g.hold('ads'); g.run(.5); E.list.length = 0; const n = g.log.length; g.tap('fire'); const f = g.log.slice(n).find((x) => x.t === 'weapon:fire').p; near('round leaves along the aim', f.direction.angleTo(g.p.aimDirection()), 0, .012, ' rad');
  },
  async grenades() {
    const g = await world((b) => { b(6, 3, .04, 0, 0, -8, 'metal'); b(.3, 3, 6, 50, 0, -6); }), boom = () => g.of('explosion')[0];
    g.at(0, 0, 0); g.log.length = 0; const t0 = g.ctx.time; g.hold('grenade'); g.run(1.2); yes('pin pulled and cooking', g.w.cooking); near('cook time', g.w.cookTime, .95, 1.01, ' s'); g.free(); let zmin = 0, ymin = 9; g.run(4, 60, () => { const l = g.w.frags.live[0]; if (l) { zmin = Math.min(zmin, l.position.z); ymin = Math.min(ymin, l.position.y); } }); yes('thrown', g.of('grenade:throw').length === 1 && g.w.grenades === 1); near('fuse counts from the pin', boom().time - t0, 3.7, 3.95, ' s'); near('does not tunnel a 4 cm wall', zmin, -8, -7.5, ' m'); near('does not sink in the floor', ymin, .02, .06, ' m'); yes('bounces', g.of('grenade:bounce').length >= 2, g.of('grenade:bounce').length);
    g.at(100, 0, 0); g.w.grenades = 2; g.log.length = 0; g.tap('grenade'); g.run(3.5); const l = g.w.frags.live[0]; const roll = l ? Math.abs(l.position.z) : 0; near('throw then roll distance', roll, 12, 30, ' m'); const sp = l?.rec.body.linvel(); near('has settled', Math.hypot(sp.x, sp.z), 0, 1.6, ' m/s'); g.run(1);
    g.at(100, 0, 0); g.w.grenades = 1; g.hold('grenade'); g.p.health = 100; g.run(4); yes('overcooking is fatal', !g.p.alive); g.p.alive = true; g.p.health = 100; g.free(); g.at(100, 0, 0);
    const E = g.ctx.enemies, near1 = E.add(V(50, 0, -2), 1000), mid = E.add(V(45, 0, -6), 1000), far = E.add(V(30, 0, -6), 1000), hid = E.add(V(53, 0, -6), 1000); g.w.explode(V(48, .1, -5)); near('damage at about 4 m', mid.taken[0] ?? 0, 50, 120); yes('nothing beyond the radius', !far.taken.length); yes('wall blocks the blast', !hid.taken.length); yes('closer hurts more or equal', near1.taken.length === 1);
    g.at(0, 0, 0); g.p.pitch = -1.4; g.w.grenades = 1; for (let k = 0; k < 3; k++) { g.w.grenades = 1; g.tap('grenade'); g.run(1.2); } yes('thrown at the feet stays above ground', g.w.frags.live.every((x) => x.position.y > .015));
  },
  async gamepad() {
    const g = await world(), b = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: b }; Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
    pad.axes[1] = -.5; g.run(.6); near('half stick walks slower', g.p.speed, 1.6, 2.8, ' m/s'); pad.axes[1] = -1; b[10].pressed = true; g.tick(); b[10].pressed = false; g.run(.6); near('stick click latches sprint', g.p.speed, 6.3, 6.6, ' m/s'); pad.axes[1] = 0; g.run(.4); yes('sprint unlatches', !g.i.held('sprint'));
    pad.axes[2] = 1; const y = g.p.yaw; g.run(1); near('full stick turn rate', (y - g.p.yaw) * 57.3, 180, 280, ' deg/s'); pad.axes[2] = .3; let y1 = g.p.yaw; g.run(.2); const free = y1 - g.p.yaw; g.at(0, 0, 0); g.ctx.enemies.add(V(0, 0, -12)); y1 = g.p.yaw; g.run(.2); near('aim slows over a target (ratio)', (y1 - g.p.yaw) / free, .5, .9); b[7].value = 1; pad.axes[2] = 0; g.log.length = 0; g.run(.5); yes('trigger fires', g.of('weapon:fire').length > 2); b[7].value = 0; delete globalThis.navigator;
  },
  async camera() {
    const g = await world(), amp = (keys) => { g.at(0, 0, 0); g.hold(...keys); g.run(1); let lo = 9, hi = 0, r = 0; g.run(2, 144, () => { lo = Math.min(lo, g.ctx.camera.position.y); hi = Math.max(hi, g.ctx.camera.position.y); r = Math.max(r, Math.abs(g.ctx.camera.rotation.z)); }); return [(hi - lo) * 1000, r * 57.3]; };
    near('walk bob', amp(['forward'])[0], 6, 18, ' mm'); near('sprint bob', amp(['forward', 'sprint'])[0], 15, 40, ' mm'); near('aimed walk bob', amp(['forward', 'ads'])[0], .2, 4, ' mm'); near('strafe lean', amp(['right'])[1], .7, 1.6, ' deg'); near('still view does not move', amp([])[0], 0, .01, ' mm');
    g.w.index = 3; g.at(0, 0, 0); g.hold('ads'); g.run(1); let m = 0; g.run(3, 60, () => { m = Math.max(m, Math.hypot(g.p.sway.x, g.p.sway.y)); }); g.hold('sprint'); g.run(.6); let h = 0; g.run(2, 60, () => { h = Math.max(h, Math.hypot(g.p.sway.x, g.p.sway.y)); }); yes('holding breath steadies the scope', h < m * .3 && m > .002, `${(m * 1000).toFixed(1)} -> ${(h * 1000).toFixed(1)} mrad`);
    g.at(0, 0, 0); g.hold('forward', 'sprint'); g.run(.5); const xs = []; g.run(.5, 144, () => { xs.push(g.p.position.z); }); const d = xs.slice(1).map((z, i) => xs[i] - z); near('interpolated motion at 144 fps (max/min frame step)', Math.max(...d) / Math.min(...d), 1, 1.05);
  },
};
for (const [n, f] of Object.entries(tests)) if (!filter || n.includes(filter)) { console.log(`\n${n}`); try { await f(); } catch (e) { bad++; console.log('FAIL  threw', e.stack); } }
console.log(`\n${count - bad}/${count} passed`); process.exit(bad ? 1 : 0);
