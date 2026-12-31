import * as THREE from 'three';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { history, shared } from './patch.js';
import { pass, blit, target, screen } from './fullscreen.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import * as G from './shaders.js';
import { createRich } from './rich.js';

// scale is where a tier starts, top how far measured headroom may lift it. gun: samples for the weapon alone, whose hard edges the eye rests on; lift: the same, but only once frames prove there is time.
export const TIERS = {
  low:    { scale: .75, top: .9, minScale: .35, restScale: .5, msaa: 0, gun: 0, lift: 4, shadow: 1024, soft: 0, plan: [1, 0, 2, 0, 1, 0, 4, 0], ao: null, fogSteps: 4, ssr: false, viewAO: false, blur: false, dof: true, taps: 14, smaa: false, bloom: 4, sharpen: .8 },
  rich:   { scale: .9, top: 1, minScale: .75, msaa: 0, gun: 4, shadow: 1536, soft: 1, plan: [1, 0, 2, 0, 1, 0, 4, 0], ao: [1, 4], aoPower: 1.8, fogSteps: 4, ssr: false, viewAO: false, blur: false, dof: true, taps: 14, smaa: false, bloom: 4, sharpen: .7 }, // low plus screen work, see rich.js
  medium: { scale: 1, minScale: .6, msaa: 2, shadow: 1536, soft: 1, plan: [1, 2, 1, 2, 1, 2, 1, 4], ao: [2, 3], fogSteps: 12, ssr: false, viewAO: false, blur: true, dof: true, taps: 24, smaa: true, bloom: 5 },
  high:   { scale: 1, minScale: .65, msaa: 4, shadow: 2048, soft: 1, plan: [1, 2, 1, 2, 1, 4], ao: [2, 5], fogSteps: 28, ssr: true, viewAO: true, blur: true, dof: true, taps: 44, smaa: true, bloom: 6 },
  ultra:  { scale: 1, minScale: .8, msaa: 4, shadow: 3072, soft: 1, plan: [3, 1, 3, 5], ao: [4, 6], fogSteps: 40, ssr: true, viewAO: true, blur: true, dof: true, taps: 44, smaa: true, bloom: 6 },
};
const HALTON = Array.from({ length: 8 }, (_, i) => [2, 3].map((b) => { let f = 1, r = 0, n = i + 1; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - .5; }));
const nothing = () => {};
const FAR_Z = THREE.NearestFilter;

export async function createPipeline(ctx) {
  const renderer = ctx.renderer = new THREE.WebGLRenderer({ canvas: ctx.canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.autoClear = false; renderer.setClearColor(0, 1);
  const phone = matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(ctx.headless ? 1 : Math.min(devicePixelRatio, phone ? 1.25 : 1.5));
  // Packed float halves the bandwidth of colour-only targets on the low tier.
  const packed = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }, canPack = renderer.extensions.has('EXT_color_buffer_float');
  const black = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); black.needsUpdate = true;
  let q = null, tier = null, scale = 1, ceil = 1, boost = 0, climbed = 0, falls = 0, W = 1, H = 1, w = 0, h = 0, rt = null, mats = null, smaa = null, flip = 0, snap = 3, seed = 0, time = 0, age = 0, frames = 0, sightScan = 0, shown = 0;
  const cam = new THREE.Vector4(), vcam = new THREE.Vector4(), reproj = new THREE.Matrix4(), prevVP = new THREE.Matrix4(), vp = new THREE.Matrix4(), ivp = new THREE.Matrix4(), prevPos = new THREE.Vector3(), prevDir = new THREE.Vector3(), pos = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector4();
  const jit = new THREE.Vector2(), keepP = new THREE.Matrix4(), keepI = new THREE.Matrix4(), m4 = new THREE.Matrix4(), lastVP = new THREE.Matrix4(); const slide = new THREE.Matrix4(); let side = 0, sights = [], step = 1 / 60; const carrier = new THREE.Matrix4(); let rode = false, seenAt = 0;
  const casc = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()], IDENTITY = shared.btWorld.value.slice(), V2 = (x = 1, y = 1) => new THREE.Vector2(x, y);
  const exposureRt = [0, 1].map(() => target(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  const heat = Array.from({ length: 6 }, () => ({ p: new THREE.Vector3(), r: 1, s: 0, life: 0, max: 1, hold: false })), heatU = heat.map(() => new THREE.Vector4());
  const fx = { hurt: 0, pulse: 0, dead: 0, flash: 0 };

  const freeTargets = () => { if (!rt) return; for (const k of ['world', 'view']) { rt[k].depthTexture?.dispose(); rt[k].dispose(); } for (const k of ['ao', 'ao2', 'fog', 'fog2', 'vao', 'vao2', 'hist', 'scene', 'past0', 'past1', 'lens', 'ldr', 'aa']) rt[k]?.dispose(); for (const t of [...rt.down, ...rt.up]) t.dispose(); rt = null; };
  const allocate = () => {
    freeTargets(); w = Math.max(16, Math.round(W * scale)); h = Math.max(16, Math.round(H * scale)); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), full = q === 'ultra', lite = q === 'low', hdr = lite && canPack ? packed : {}, lens = tier.viewAO || tier.blur || (tier.dof && !phone), ew = tier.ssr ? hw : Math.ceil(w / 4), eh = tier.ssr ? hh : Math.ceil(h / 4), aw = full ? w : hw, ah = full ? h : hh;
    const geo = (samples = tier.msaa, keep = true) => { const t = target(w, h, { samples, depthBuffer: true, resolveDepthBuffer: keep }); if (keep) t.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType), t.depthTexture.minFilter = t.depthTexture.magFilter = FAR_Z; return t; };
    rt = { world: geo(), view: geo((tier.gun ?? tier.msaa) || (boost > 0 ? tier.lift : 0), !!lens || !lite), ao: target(aw, ah), ao2: tier.ao ? target(aw, ah) : null, fog: target(aw, ah), fog2: target(aw, ah), vao: tier.viewAO ? target(hw, hh) : null, vao2: tier.viewAO ? target(hw, hh) : null, hist: target(ew, eh, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }), lens: lens ? target(w, h) : null, scene: target(w, h, hdr), past0: target(w, h), past1: target(w, h),
      ldr: target(w, h, { type: THREE.UnsignedByteType }), aa: target(w, h, { type: THREE.UnsignedByteType }), down: [], up: [], aw, ah, hw, hh, ew };
    for (let i = 0, a = hw, b = hh; i < tier.bloom; i++, a = Math.ceil(a / 2), b = Math.ceil(b / 2)) { rt.down.push(target(a, b, hdr)); if (i < tier.bloom - 1) rt.up.push(target(a, b, hdr)); }
    history.btHistory.value = rt.hist.texture; history.btHistorySize.value.set(ew, eh, 0, Math.log2(eh) - 3); smaa?.setSize(w, h); age = 0;
  };
  const compile = () => {
    if (mats) for (const m of Object.values(mats)) m.dispose(); const T = (v = null) => ({ value: v }), ao = tier.ao ?? TIERS.rich.ao, c = { value: cam }, vc = { value: vcam }, lite = q === 'low' ? 1 : 0;
    mats = {
      ao: pass(G.AO, { tDepth: T(), cam: c, res: T(V2()), radius: T(.8), power: T(1.25), maxDepth: T(120) }, { SLICES: ao[0], STEPS: ao[1] }),
      vao: pass(G.AO, { tDepth: T(), cam: vc, res: T(V2()), radius: T(.045), power: T(1.5), maxDepth: T(3) }, { SLICES: 2, STEPS: 4 }),
      blurA: pass(G.BILATERAL.replace('KEEP', 'o.g = d;'), { t: T(), g: T(), dir: T(V2()) }), blurF: pass(G.BILATERAL.replace('KEEP', ''), { t: T(), g: T(), dir: T(V2()) }),
      fog: pass(G.FOG, { tDepth: T(), cam: c, camWorld: T(new THREE.Matrix4()), sunMap: T(), casc: T(casc), sunDir: T(new THREE.Vector3()), sunColor: T(new THREE.Color()), ambient: T(new THREE.Color(.36, .40, .47)), indoor: T(5), fog: T(new THREE.Vector4(.0042, 1 / 14, 110, .72)), ...{ btVolume: shared.btVolume, btVolMin: shared.btVolMin, btVolSize: shared.btVolSize, slabs: shared.btNight } }, { FOG_STEPS: tier.fogSteps }),
      comp: pass(G.COMPOSITE.replace('layout(location = 1) out vec4 hist;', ''), { tDepth: T(), tColor: T(), tAO: T(), tFog: T(), cam: c, on: T(new THREE.Vector4(1, 1, 0, 0)), camWorld: T(new THREE.Matrix4()), sunMat: T(casc[0]), sunMat1: T(casc[2]), sunMap: T(), lowRes: T(V2()) }),
      taa: pass(G.TEMPORAL, { tColor: T(), tDepth: T(), tPrev: T(), tWorld: T(), reproj: T(new THREE.Matrix4()), ride: T(new THREE.Matrix4()), riding: T(0), res: T(V2()), jitter: T(V2()), blend: T(1) }, { LITE: q === 'low' ? 1 : 0, NARROW: q === 'low' ? '4.0' : '2.0' }), copy: pass(G.COPY, { t: T(), tWorld: T(), rush: T(new THREE.Vector4(.5, .5, 0, 0)) }),
      hist: pass(G.HISTORY, { tDepth: T(), tColor: T(), cam: c }),
      lens: pass(G.LENS, { tDepth: T(), tWorldDepth: T(), tWorld: T(), tColor: T(), tViewAO: T(black), cam: vc, camW: c, reproj: T(reproj), dof: T(new THREE.Vector3(.1, .3, 0)), sight: T(new THREE.Vector4()), res: T(V2()), shutter: T(0), viewAO: T(0) }, { TAPS: tier.taps }),
      defocus: pass(G.DEFOCUS, { t: T() }), fxaa: new THREE.ShaderMaterial({ ...FXAAShader, uniforms: { tDiffuse: T(), resolution: T(V2()) }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }),
      down: pass(G.DOWN, { t: T(), px: T(V2()), first: T(0) }, { LITE: lite }), up: pass(G.UP, { t: T(), base: T(), px: T(V2()), mixAmt: T(.6) }),
      exposure: pass(G.EXPOSURE, { t: T(), prev: T(), ev: T(new THREE.Vector4(1.18, .42, .8, 6.5)), rate: T(0), snap: T(1), lod: T(5) }),
      grade: pass(G.GRADE, { t: T(), bloom: T(), tExp: T(), res: T(V2()), time: T(0), bloomAmt: T(.055), aberration: T(.001), vignette: T(.42), hurt: T(0), pulse: T(0), dead: T(0), flash: T(0), night: T(0), toe: T(0), heat: T(heatU) }, { LITE: lite }),
      edge: pass(G.EDGE, { t: T() }), out: pass(G.OUTPUT, { t: T(), src: T(V2()), dst: T(V2()), sharpen: T(.55), grain: T(.02), seed: T(0) }, { LITE: lite }),
    };
    if (tier.smaa) { smaa ??= new SMAAPass(); smaa.setSize(Math.max(w, 1), Math.max(h, 1)); }
  };
  const pick = () => (q === 'low' && rich.on ? TIERS.rich : TIERS[q]), swap = () => { const t = pick(); if (t === tier) return; tier = t; scale = t.scale; ceil = t.top ?? t.scale; climbed = falls = 0; shared.btSun.value[3] = t.soft; if (W > 1) allocate(); }, rich = createRich(ctx, { phone, apply: () => swap() }); // same programs either way: only targets change
  const setQuality = (name) => { if (!TIERS[name] || name === 'rich') name = 'high'; if (name === q) return; q = name; tier = pick(); scale = tier.scale; ceil = tier.top ?? tier.scale; boost = climbed = falls = 0; shared.btSun.value[3] = tier.soft; compile(); if (W > 1) allocate(); };
  setQuality(ctx.settings.quality);

  // A magnified optic shows the world through a depth-only disc in the viewmodel: that disc stays sharp, everything around it goes soft.
  const sightOf = (o) => o.userData.sightPicture ?? (o.isMesh && o.material.colorWrite === false && o.geometry.parameters?.radius) ?? 0, sp = new THREE.Vector3(), sq = new THREE.Vector3();
  const findSight = (on, out) => { out.z = 0; if (!on) { sightScan = 0; return; } if (sightScan-- <= 0) { sightScan = 20; sights.length = 0; ctx.viewScene.traverse((o) => { if (sightOf(o) > 0) sights.push(o); }); }
    for (const o of sights) { let seen = true; for (let p = o; p; p = p.parent) seen &&= p.visible; if (!seen) continue; sp.setFromMatrixPosition(o.matrixWorld).applyMatrix4(ctx.viewCamera.matrixWorldInverse); if (sp.z > -.01) continue; const r = sightOf(o) * o.matrixWorld.getMaxScaleOnAxis() / (-sp.z * vcam.w * 2); sq.copy(sp).applyMatrix4(ctx.viewCamera.projectionMatrix); if (r > out.z) out.set(sq.x * .5 + .5, sq.y * .5 + .5, r * .93, vcam.z / vcam.w); } };

  const timer = createGpuTimer(renderer.getContext()); let slow = 0, fast = 0, cool = 0, lastT = 0, avg = 0, from = 0, fromScale = 0;
  const rescale = (s, wait) => { scale = Math.max(tier.minScale, Math.min(ceil, Math.round(s * 20) / 20)); allocate(); timer.ms = 0; avg = 0; slow = fast = 0; cool = wait; };
  // Jumps straight to the resolution the measured time allows. Without timer queries (phones) frame spacing decides: it is
  // quantised by vsync, so steps are shorter, and if the floor brings nothing the processor is the limit and sharpness returns.
  const adapt = () => {
    const now = performance.now(), raw = now - lastT; lastT = now; if (ctx.headless || ctx.settings.dynamicResolution === false || !rt || raw > 1000) return; const frame = Math.min(raw, 120), gpu = timer.ms, goal = 1000 / (ctx.settings.targetFps ?? 60); if (cool-- > 0) return;
    avg = avg ? avg * .85 + frame * .15 : frame; const timed = gpu > 0, load = (timed ? gpu : avg) / goal, over = timed ? load > .95 : avg > goal * 1.25, under = timed ? load < .68 : avg < goal * 1.08; slow = over ? slow + 1 : Math.max(0, slow - 2); fast = under ? fast + 1 : 0;
    if (slow > (load > 1.5 ? 6 : 14)) {
      if (boost > 0) { boost = -1; rescale(scale, 12); return; } if (scale > tier.scale + .01) { ceil = scale - .05; rescale(ceil, 12); return; } // a lift above the starting point did not hold: one attempt per session
      if (climbed === scale && ++falls > 1 && scale > tier.minScale + .06) { falls = 0; ceil = scale - .05; rescale(ceil, 12); return; } // two climbs to here did not hold: settle just below instead of seesawing
      if (scale > (avg < 34 && tier.restScale || tier.minScale) + .01) { if (!from) { from = avg; fromScale = scale; } const s = scale * Math.sqrt(.85 / load); rescale(Math.max(avg < 34 && tier.restScale || 0, Math.min(scale - .05, timed ? s : Math.max(s, scale - .15))), 12); }
      else if (!timed && from && avg > from * .88) { rescale((fromScale + scale) / 2, 900); from = 0; } else { slow = 0; from = 0; }
    } else if (fast > (timed ? 150 : 400)) { from = 0; if (scale < ceil - .01) { rescale(scale + (timed && load < .45 ? .15 : .05), 90); climbed = scale; } else if (tier.lift && !boost && scale > tier.scale + .01) { boost = 1; rescale(scale, 90); } } };

  const ev = ctx.events;
  ev.on('player:damage', (e) => { fx.pulse = Math.min(1, fx.pulse + .35 + (e.amount || 0) * .015); }); ev.on('player:spawn', () => { fx.pulse = fx.dead = 0; snap = 2; });
  ev.on('explosion', (e) => { if (!e?.point) return; const d = e.point.distanceTo(ctx.camera.position), r = e.radius || 6; fx.flash = Math.max(fx.flash, .5 * Math.max(0, 1 - d / (r * 1.8))); api.addHeatShimmer(e.point, r * .5, 1, 1.8); });

  const linear = (v, c) => v.set(c.near, c.far, Math.tan(THREE.MathUtils.degToRad(c.fov) * .5) / c.zoom * c.aspect, Math.tan(THREE.MathUtils.degToRad(c.fov) * .5) / c.zoom);
  const worldPass = () => { shared.btWorld.value.set(IDENTITY); history.btExposure.value = exposureRt[flip].texture; const P = ctx.camera.projectionMatrix, taa = ctx.settings.taa !== false, i8 = frames++ % 8; jit.set(taa ? HALTON[i8][0] / w : 0, taa ? HALTON[i8][1] / h : 0);
    keepP.copy(P); keepI.copy(ctx.camera.projectionMatrixInverse); P.elements[8] -= jit.x * 2; P.elements[9] -= jit.y * 2; ctx.camera.projectionMatrixInverse.copy(P).invert(); shared.btCover.value[0] = 0; shared.btCover.value[1] = .8;
    renderer.setRenderTarget(rt.world); renderer.clear(); renderer.render(ctx.scene, ctx.camera); m4.multiplyMatrices(P, ctx.camera.matrixWorldInverse).invert(); P.copy(keepP); ctx.camera.projectionMatrixInverse.copy(keepI); shared.btCover.value.fill(1);
    const L = ctx.lighting, map = L.sun.shadow.map?.depthTexture ?? null; for (let i = 0; i < 3; i++) casc[i].copy(L.sun.shadow.getMatrix(i)); const D = rt.world.depthTexture, m = mats;
    // the AO target always carries linear depth because fog upsampling is guided by it
    m.ao.uniforms.tDepth.value = D; m.ao.uniforms.res.value.set(rt.aw, rt.ah); m.ao.uniforms.power.value = tier.aoPower ?? 1.25; m.ao.uniforms.maxDepth.value = tier.ao ? 120 : 0; blit(renderer, m.ao, rt.ao);
    if (tier.ao) { blur(m.blurA, rt.ao, rt.ao2, rt.ao, rt.aw, rt.ah); }
    const f = m.fog.uniforms; f.tDepth.value = D; f.camWorld.value.copy(ctx.camera.matrixWorld); f.sunMap.value = map; f.sunDir.value.copy(L.sunDirection); f.sunColor.value.copy(L.sun.color).multiplyScalar(L.sun.intensity * api.fog.sun); f.fog.value.set(api.fog.density, 1 / api.fog.height, 110, api.fog.anisotropy); f.indoor.value = api.fog.indoor; f.ambient.value.copy(api.fog.ambient); blit(renderer, m.fog, rt.fog); if (q !== 'low') blur(m.blurF, rt.fog, rt.fog2, rt.ao, rt.aw, rt.ah); // on low the grain of the march is left to the temporal pass
    const c = m.comp.uniforms; c.tDepth.value = D; c.tColor.value = rt.world.texture; c.tAO.value = rt.ao.texture; c.tFog.value = rt.fog.texture; c.on.value.set(tier.ao ? 1 : 0, api.fog.density > 0 ? 1 : 0, 0, 0); c.camWorld.value.copy(ctx.camera.matrixWorld); c.sunMap.value = map; c.lowRes.value.set(rt.aw, rt.ah);
    blit(renderer, m.comp, rt.scene);
    const a = m.taa.uniforms, src = side ? rt.past1 : rt.past0, dst = side ? rt.past0 : rt.past1; side ^= 1; a.tColor.value = rt.scene.texture; a.tDepth.value = D; a.tWorld.value = rt.world.texture; a.tPrev.value = src.texture; a.reproj.value.multiplyMatrices(age ? lastVP : vp, m4); if (age && api.worldVelocity.lengthSq() > 0) { slide.makeTranslation(-api.worldVelocity.x * step, -api.worldVelocity.y * step, -api.worldVelocity.z * step); a.reproj.value.multiplyMatrices(lastVP, slide).multiply(m4); } a.res.value.set(w, h); a.jitter.value.copy(jit); a.blend.value = taa ? 1 / ++age : 1; const van = ctx.chase?.active ? ctx.chase.van?.mat : null; a.riding.value = van && rode && age > 1 ? 1 : 0; if (a.riding.value) a.ride.value.multiplyMatrices(lastVP, slide.copy(carrier)).multiply(slide.copy(van).invert()).multiply(m4); if (van) carrier.copy(van); rode = !!van; lastVP.copy(vp); blit(renderer, m.taa, dst);
    m.copy.uniforms.t.value = dst.texture; m.copy.uniforms.tWorld.value = rt.world.texture; m.copy.uniforms.rush.value.set(api.rush.x, api.rush.y, tier.blur && ctx.settings.motionBlur !== false ? api.rush.amount * .075 : 0, w / h); m.hist.uniforms.tDepth.value = D; m.hist.uniforms.tColor.value = dst.texture; blit(renderer, m.hist, rt.hist); history.btHistoryVP.value.copy(vp); history.btHistorySize.value.z = tier.ssr ? 1 : 0; };
  const blur = (m, a, b, guide, x, y) => { const u = m.uniforms; u.g.value = guide.texture; u.t.value = a.texture; u.dir.value.set(1 / x, 0); blit(renderer, m, b); u.t.value = b.texture; u.dir.value.set(0, 1 / y); if (guide === a) u.g.value = b.texture; blit(renderer, m, a); };

  const api = { renderer, converge: 4, grade: { ev: [1.18, .42, .8, 6.5], bloom: .055, vignette: .42, night: 0, toe: 0 },
    // How the static world slides past a camera that stands still (road treadmill), m/s. Keeps temporal accumulation honest.
    worldVelocity: new THREE.Vector3(), rush: { x: .5, y: .5, amount: 0 }, setQuality, get quality() { return q; }, get tier() { return tier; }, rich, get scale() { return scale; }, forceScale(s, b = 0) { scale = s; boost = b; allocate(); }, get gunSamples() { return rt?.view.samples ?? 0; }, get gpuMs() { return timer.ms; }, effects: fx,
    // Tunable at runtime. dof distances are metres in front of the eye: fully soft at near, sharp from focus on.
    dof: { near: .07, focus: .16, size: 15, amount: 1 }, fog: { density: .0018, height: 13, sun: .5, indoor: 8, anisotropy: .72, ambient: new THREE.Color(.26, .30, .37) },
    // A flash is a lift of exposure (.42 = half a stop at most), gone in a quarter of a second. It never adds light to black.
    flash(a = .5) { fx.flash = Math.max(fx.flash, a); }, snapExposure() { snap = 2; },
    // Screen-space refraction above something hot. life 0 keeps it until the returned handle's stop().
    addHeatShimmer(p, radius = 1, strength = 1, life = 1) { let e = heat[0]; for (const x of heat) if (x.s <= 0) { e = x; break; } else if (!x.hold && x.life < e.life) e = x; e.p.copy(p); e.r = radius; e.s = strength; e.life = e.max = life || 1; e.hold = !life; return { stop() { e.hold = false; } }; },
    resize(x, y) { renderer.setSize(x, y, false); renderer.getDrawingBufferSize(V); if (V.x === W && V.y === H && rt) return; W = V.x; H = V.y; allocate(); },
    render(dt = 1 / 60) {
      if (ctx.settings.quality !== q) { if (TIERS[ctx.settings.quality] && ctx.settings.quality !== 'rich') setQuality(ctx.settings.quality); else ctx.settings.quality = q; }
      rich.frame(scale > tier.scale - .01); adapt(); timer.begin(); renderer.info.reset(); const { camera, viewCamera, lighting, player } = ctx, m = mats, shadow = lighting.sun.shadow; time += dt; seed = ctx.headless ? .37 : (seed + .618) % 1; shadow.setSize(tier.shadow); shadow.plan = tier.plan; step = dt;
      camera.updateMatrixWorld(); vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); pos.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir); linear(cam, camera); linear(vcam, viewCamera);
      const gap = ctx.headless && ctx.time - shown > .1; shown = ctx.time; // captures: the game went on unseen, so the last picture is of something else
      const cut = snap > 0 || gap || pos.distanceToSquared(prevPos) > 4 || dir.dot(prevDir) < .8; if (cut) { snap = Math.max(snap, 1); shadow.invalidate(); age = 0; }
      if (cut) { history.btHistorySize.value.z = 0; for (let i = ctx.headless ? api.converge : tier.ssr ? 1 : 0; i > 0; i--) worldPass(); renderer.info.reset(); } // seed reflections and anti-aliasing after a teleport
      worldPass();
      // viewmodel over the finished world
      // A multisampled target would be resolved twice by the particle layer, which rides on the backdrop: there it is painted into the finished world first.
      const late = screen.onAfterRender, twice = rt.view.samples > 0; if (twice) { blit(renderer, m.copy, rt.scene); late.call(screen, renderer, ctx.viewScene, viewCamera); screen.onAfterRender = nothing; m.copy.uniforms.t.value = rt.scene.texture; m.copy.uniforms.rush.value.z = 0; }
      lighting.beforeView?.(); shared.btWorld.value.set(camera.matrixWorld.elements); screen.material = m.copy; if (screen.parent !== ctx.viewScene) ctx.viewScene.add(screen); renderer.setRenderTarget(rt.view); renderer.clear(true, true, false); renderer.render(ctx.viewScene, viewCamera); shared.btWorld.value.set(IDENTITY); // the world is the first thing drawn
      screen.onAfterRender = late;
      let src = rt.view; const ads = player?.ads ?? 0, l = m.lens.uniforms, useDof = tier.dof && rt.lens && ads > .02 && api.dof.amount > 0 && ctx.settings.dof !== false, blurOn = tier.blur && !cut && ctx.settings.motionBlur !== false;
      reproj.copy(prevVP); if (api.worldVelocity.lengthSq() > 0) reproj.multiply(slide.makeTranslation(-api.worldVelocity.x * dt, -api.worldVelocity.y * dt, -api.worldVelocity.z * dt)); reproj.multiply(ivp.copy(vp).invert());
      if (tier.viewAO) { const a = m.vao.uniforms; a.tDepth.value = rt.view.depthTexture; a.res.value.set(rt.hw, rt.hh); blit(renderer, m.vao, rt.vao); blur(m.blurA, rt.vao, rt.vao2, rt.vao, rt.hw, rt.hh); }
      if (tier.viewAO || useDof || blurOn) { l.tDepth.value = rt.view.depthTexture; l.tWorldDepth.value = rt.world.depthTexture; l.tWorld.value = rt.world.texture; l.tColor.value = rt.view.texture; l.viewAO.value = tier.viewAO ? 1 : 0; l.tViewAO.value = rt.vao?.texture ?? black; l.res.value.set(w, h); findSight(useDof, l.sight.value); l.dof.value.set(api.dof.near, api.dof.focus, useDof ? api.dof.size * ads * api.dof.amount * h / 1080 : 0); l.shutter.value = blurOn ? Math.min(1, .3 * (1 / 60) / Math.max(dt, 1 / 240)) * (ctx.settings.motionBlurAmount ?? 1) : 0; blit(renderer, m.lens, rt.lens); src = rt.lens; if (useDof) { m.defocus.uniforms.t.value = src.texture; blit(renderer, m.defocus, rt.scene); src = rt.scene; } }
      const e = m.exposure.uniforms; e.t.value = rt.hist.texture; e.lod.value = Math.max(0, Math.log2(rt.ew / 16) - .5); e.prev.value = exposureRt[flip].texture; e.snap.value = cut ? 1 : 0; e.rate.value = dt * 1.6; e.ev.value.fromArray(api.grade.ev); flip ^= 1; blit(renderer, m.exposure, exposureRt[flip]);
      const d = m.down.uniforms, u = m.up.uniforms, n = rt.down.length; for (let i = 0; i < n; i++) { const s = i ? rt.down[i - 1] : src; d.t.value = s.texture; d.px.value.set(1 / s.width, 1 / s.height); d.first.value = i ? 0 : 1; blit(renderer, m.down, rt.down[i]); }
      for (let i = n - 2; i >= 0; i--) { const s = i === n - 2 ? rt.down[n - 1] : rt.up[i + 1]; u.t.value = s.texture; u.base.value = rt.down[i].texture; u.px.value.set(1 / s.width, 1 / s.height); blit(renderer, m.up, rt.up[i]); }
      const hp = player ? player.health / (player.maxHealth || 100) : 1, low = 1 - THREE.MathUtils.smoothstep(hp, .12, .72); fx.hurt += (low - fx.hurt) * (cut ? 1 : 1 - Math.exp(-6 * dt)); fx.dead += ((player && !player.alive ? 1 : 0) - fx.dead) * (1 - Math.exp(-3 * dt)); fx.pulse *= Math.exp(-3.2 * dt); { const at = ctx.headless ? ctx.time : performance.now() / 1000; fx.flash *= Math.exp(-13 * Math.max(0, Math.min(1, at - seenAt))); seenAt = at; }
      for (let i = 0; i < heat.length; i++) { const x = heat[i], o = heatU[i]; o.w = 0; if (x.s <= 0) continue; if (!x.hold) { x.life -= dt; if (x.life <= 0) { x.s = 0; continue; } } tmp.set(x.p.x, x.p.y, x.p.z, 1).applyMatrix4(vp); if (tmp.w > .3) o.set(tmp.x / tmp.w * .5 + .5, tmp.y / tmp.w * .5 + .5, x.r / (tmp.w * 2 * cam.w), x.s * (x.hold ? 1 : x.life / x.max) * Math.min(1, 14 / tmp.w)); }
      const g = m.grade.uniforms; g.t.value = src.texture; g.bloom.value = rt.up[0].texture; g.tExp.value = exposureRt[flip].texture; g.res.value.set(w, h); g.time.value = time; g.night.value = api.grade.night; g.bloomAmt.value = api.grade.bloom; g.vignette.value = api.grade.vignette; g.hurt.value = fx.hurt * (.88 + .12 * Math.sin(time * 6.5)); g.pulse.value = fx.pulse; g.dead.value = fx.dead; g.flash.value = Math.min(.42, fx.flash); g.toe.value = api.grade.toe; blit(renderer, m.grade, rt.ldr);
      let last = rt.ldr; if (q === 'low' && ctx.settings.taa !== false) { if (!rt.view.samples) { m.edge.uniforms.t.value = rt.ldr.texture; blit(renderer, m.edge, rt.aa); last = rt.aa; } } else if (tier.smaa) { smaa.renderToScreen = false; smaa.render(renderer, rt.aa, rt.ldr); last = rt.aa; } else { m.fxaa.uniforms.tDiffuse.value = last.texture; m.fxaa.uniforms.resolution.value.set(1 / w, 1 / h); blit(renderer, m.fxaa, rt.aa); last = rt.aa; }
      const o = m.out.uniforms; o.t.value = last.texture; o.src.value.set(w, h); o.dst.value.set(W, H); o.sharpen.value = ctx.settings.sharpening ?? tier.sharpen ?? .55; o.grain.value = ctx.settings.filmGrain ?? .02; o.seed.value = seed; blit(renderer, m.out, null);
      prevVP.copy(vp); prevPos.copy(pos); prevDir.copy(dir); if (snap > 0) snap--; timer.end();
    },
    // Compiles every program the match can need while the loading screen is still up. `begin` lets the driver work in parallel; `finish` draws once with nothing culled so depth variants and textures are resident too.
    warm: { begin() { ctx.lighting.refreshReflections(); renderer.setRenderTarget(rt.world); renderer.compile(ctx.scene, ctx.camera); renderer.setRenderTarget(rt.view); renderer.compile(ctx.viewScene, ctx.viewCamera); renderer.setRenderTarget(null); },
      finish() { const back = []; for (const s of [ctx.scene, ctx.viewScene]) s.traverse((o) => { if (o.frustumCulled && (o.isMesh || o.isPoints)) { o.frustumCulled = false; back.push(o); } }); try { snap = 2; api.render(1 / 60); if (rt.lens) { blit(renderer, mats.lens, rt.lens); blit(renderer, mats.defocus, rt.scene); } if (q === 'low') blur(mats.blurA, rt.ao, rt.fog2, rt.ao, rt.aw, rt.ah); } finally { for (const o of back) o.frustumCulled = true; } snap = 2; } },
    readExposure() { const b = new Uint16Array(4); renderer.readRenderTargetPixels(exposureRt[flip], 0, 0, 1, 1, b); return THREE.DataUtils.fromHalfFloat(b[0]); },
    dispose() { freeTargets(); for (const x of Object.values(mats)) x.dispose(); for (const x of exposureRt) x.dispose(); smaa?.dispose(); black.dispose(); renderer.dispose(); } };
  const V = new THREE.Vector2(), warm = ctx.params?.has('warm') || !ctx.headless;
  if (warm) { ev.on('load:step', ({ name }) => { if (name === 'match' && ctx.lighting) { if (!rt) api.resize(innerWidth, innerHeight); const t = performance.now(); api.warm.begin(); api.warm.kick = performance.now() - t; } }); ev.on('load:done', () => { const t = performance.now(); api.warm.finish(); api.warm.ms = performance.now() - t; api.warm.programs = renderer.info.programs.length; }); }
  return api;
}

function createGpuTimer(gl) {
  const x = gl.getExtension('EXT_disjoint_timer_query_webgl2'), pool = [], busy = [], t = { ms: 0, begin() {}, end() {} }; if (!x) return t; let active = null;
  t.begin = () => { while (busy.length && gl.getQueryParameter(busy[0], gl.QUERY_RESULT_AVAILABLE)) { const q = busy.shift(); if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; t.ms = t.ms ? t.ms * .75 + ms * .25 : ms; } pool.push(q); } if (busy.length > 4) return; active = pool.pop() || gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, active); };
  t.end = () => { if (!active) return; gl.endQuery(x.TIME_ELAPSED_EXT); busy.push(active); active = null; }; return t;
}
