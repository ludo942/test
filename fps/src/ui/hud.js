import * as THREE from 'three';
import { h, text, show, flag, alpha, move, px, clamp, lerp, out3, out5, Tween } from './anim.js';
import { t, num, clock, getLang, onLang } from './strings.js';
import { colors } from './settings.js';
import { icon, weaponSvg } from './icons.js';
import { createRadar, bearing } from './radar.js';

const TICKS = 12;
export function createHud(ctx, settings) {
  const { events } = ctx, S = ctx.settings, V = new THREE.Vector3(), D = new THREE.Vector3(), calm = () => S.reducedMotion;
  const E = {}, r = (k, el) => (E[k] = el);
  const key = (k) => h('kbd', k), hudEl = h('div.hud',
    r('edge', h('canvas.edge')), r('hurt', h('div.hurt')),
    h('div.safe',
      h('div.top', r('comp', h('canvas.compass')), r('bear', h('div.bear'))),
      r('say', h('div.say', r('sayW', h('b')), r('sayT', h('span')))),
      r('banner', h('div.banner', h('div.bn-clip', r('bnT', h('div.bn-t'))), r('bnL', h('i.bn-l')), r('bnS', h('div.bn-s')))),
      r('medal', h('div.medal', r('mdI', h('div.md-i')), h('div', r('mdT', h('b')), r('mdS', h('span'))))),
      h('div.match', r('mTitle', h('div.m-title')), h('div.m-row', r('mTime', h('div.m-time')), r('mSide', h('div.m-side'))),
        r('mVs', h('div.m-vs', bar('you'), bar('them'))), r('mWave', h('div.m-wave', r('wvT', h('i')), r('wvP', h('div.pips'))))),
      r('feed', h('div.feed')),
      h('div.vital', h('div.map', r('map', h('canvas')), r('mapRing', h('i'))),
        h('div.gauges', r('gHp', gauge('hp', 10)), r('gSt', gauge('st', 0))),
        h('div.v-info', r('streaks', h('div.streaks')), h('div.v-hp', r('hp', h('b')), r('hpS', h('span'))))),
      r('det', h('div.det', h('span', { html: icon('detonator') }), r('detT', h('b')), r('detD', h('em')), key('X'))),
      h('div.gun', r('alt', h('div.g-alt', r('altS', h('div')), r('altN', h('b')))), r('gTop', h('div.g-top', r('gSil', h('div.g-sil')), h('div.g-name', r('gName', h('b')), r('gMode', h('span'))))),
        h('div.g-row', r('nade', h('div.nade', h('span', { html: icon('grenade') }), r('nadeN', h('b')), key('T'))), r('chg', h('div.nade', h('span', { html: icon('c4') }), r('chgN', h('b')), key('G'))), r('tube', h('div.nade', h('span', { html: icon('launcher') }), r('tubeN', h('b')), key('3'))), h('div.g-ammo', r('am', h('b')), r('amR', h('span')))),
        h('div.rounds', r('rnd', h('i')))),
    ),
    h('div.center',
      r('ring', h('div.ring')), r('nades', h('div.nades')),
      r('cross', h('div.cross', h('i'), h('i'), h('i'), h('i'), h('u'), h('s'))),
      r('hit', h('div.hit', { html: '<svg viewBox="-40 -40 80 80"><g stroke="currentColor" stroke-linecap="butt"><path d="M-22-22-9-9M22-22 9-9M-22 22-9 9M22 22 9 9"/></g></svg>' })),
      r('fuse', h('div.fuse', r('fuseL', h('span')), h('div', r('fuseB', h('i'))))),
      r('load', h('div.reload', r('loadL', h('span')), h('div', r('loadB', h('i'))))),
      r('hint', h('div.hint')), r('pts', h('div.pts')), r('prompt', h('div.prompt', r('prK', h('kbd', h('span', 'F'), r('prP', h('i')))), r('prT', h('span'))))),
    r('weak', h('div.weak', { html: '<svg viewBox="-50 -50 100 100" fill="none" stroke="currentColor"><path d="M-34-20V-34H-20M20-34H34V-20M34 20V34H20M-20 34H-34V20" stroke-width="3"/><path class="w-t" d="M-30 38A48.400 48.400 0 0 0 30 38" stroke-width="5"/><path class="w-a" d="M-30 38A48.400 48.400 0 0 0 30 38" stroke-width="5" pathLength="100" stroke-dasharray="100"/></svg>' })),
    r('zone', h('div.zone', r('znI', h('div.zn-i')), r('znT', h('span')))));
  function bar(k) { return r('b' + k, h(`div.vs.${k}`, r('bn' + k, h('span')), h('div.track', r('bf' + k, h('i'))), r('bs' + k, h('b')))); }
  function gauge(k, n) { const el = h(`div.gauge.${k}`, r(k + 'G', h('i.ghost')), r(k + 'F', h('i.fill')), r(k + 'W', h('i.water'))); for (let i = 1; i < n; i++) el.append(h('u', { style: `bottom:${i * 10}%` })); return el; }

  // --- low-health edge: a dark tide with salt streaks, painted once
  const paintEdge = () => { const c = E.edge, W = c.width = 480, H = c.height = 270, g = c.getContext('2d'); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const gr = g.createRadialGradient(W / 2, H / 2, H * .62, W / 2, H / 2, W * .62); gr.addColorStop(0, 'rgba(4,11,14,0)'); gr.addColorStop(.5, 'rgba(4,11,14,.34)'); gr.addColorStop(1, 'rgba(3,8,10,.96)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, q = .74 + rnd() ** 1.6 * .5, x = W / 2 + Math.cos(a) * W * .5 * q, y = H / 2 + Math.sin(a) * H * .54 * q, l = 5 + rnd() * 26; g.strokeStyle = `rgba(196,222,222,${.02 + rnd() * .075 * (q - .7) * 4})`; g.lineWidth = .4 + rnd() * 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } };
  paintEdge();
  // --- pools
  const arcs = Array.from({ length: 6 }, () => { const el = h('div.arc.off', { html: '<svg viewBox="-100 -100 200 200"><path d="M-30-90.5A95.4 95.4 0 0 1 30-90.5L25-84.6A88.2 88.2 0 0 0-25-84.6Z"/><path class="tip" d="M-7-85 0-76 7-85Z"/></svg>' }); E.ring.append(el); return { el, life: 0, x: 0, z: 0, s: 1 }; });
  const nades = Array.from({ length: 4 }, () => { const ic = h('div.nd-i', { html: icon('grenade') }), n = h('b'), ar = h('i'), el = h('div.nd.off', ar, ic, n); E.nades.append(el); return { el, ic, n, ar }; });
  const lines = Array.from({ length: 5 }, () => { const n = h('b'), w = h('span'), el = h('div.off', n, w); E.pts.append(el); const o = { el, n, w, y: 0 }; o.tw = new Tween(1.7, (k) => { const a = clamp(k * 14), z = clamp((k - .8) * 5); el.style.opacity = a * (1 - z); const yy = lerp(o.y, o.i * 1.55, clamp(k * 9)); el.style.transform = `translate(-50%,${yy.toFixed(3)}rem) scale(${calm() ? 1 : (1 + .28 * (1 - out3(clamp(k * 9)))).toFixed(3)})`; }, () => show(el, false)); o.i = 0; return o; });
  let lineIx = 0;
  const feed = Array.from({ length: 5 }, () => { const a = h('span'), g = h('em'), i = h('u'), b = h('span'), el = h('div.off', a, g, i, b); E.feed.append(el); const o = { el, a, g, i, b, slot: 9 }; o.tw = new Tween(6, (k) => { const s = k * 6, inn = out3(clamp(s / .22)), out = clamp((s - 5.5) / .5); el.style.opacity = inn * (1 - out); o.dx = calm() ? 0 : (1 - inn) * 2; o.y = o.slot * 2.05; el.style.transform = `translate(${o.dx.toFixed(2)}rem,${o.y.toFixed(2)}rem)`; }, () => show(el, false)); return o; });
  let feedIx = 0;

  // --- tweened moments
  const hitT = new Tween(.3, (k) => { const a = k < .35 ? 1 : 1 - (k - .35) / .65; E.hit.style.opacity = a; const s = calm() ? 1 : lerp(hitT.from, hitT.to, out5(clamp(k * 2.2))); E.hit.style.transform = `translate(-50%,-50%) scale(${s.toFixed(3)})`; });
  function hit(kind) { if (hitT.on && hitT.top > ctx.time && !kind.startsWith('kill')) return; hitT.top = kind.startsWith('kill') ? ctx.time + .25 : 0; E.hit.className = `hit ${kind}`; hitT.dur = kind === 'kill wreck' ? .75 : kind === 'kill' ? .5 : kind === 'head' ? .36 : .26; hitT.from = kind === 'kill wreck' ? 2.3 : kind === 'kill' ? 1.7 : 1.3; hitT.to = kind === 'kill wreck' ? 1.45 : kind === 'kill' ? 1.12 : kind === 'head' ? 1 : .86; hitT.play(); }
  const hurtT = new Tween(.5, (k) => alpha(E.hurt, (1 - out3(k)) * hurtT.a)); hurtT.a = 0;
  const bnQ = []; let bnOpen = false;
  const bnT = new Tween(3.2, (k) => { const s = k * bnT.dur, i = out5(clamp(s / .5)), o = clamp((s - bnT.dur + .35) / .35); E.banner.style.opacity = Math.min(1, s * 6) * (1 - o); E.bnT.style.transform = calm() ? 'none' : `translateY(${((1 - i) * 100).toFixed(1)}%)`; E.bnL.style.transform = `scaleX(${calm() ? 1 : out5(clamp(s / .7)).toFixed(3)})`; E.bnS.style.opacity = clamp((s - .25) * 4); }, () => { bnOpen = false; show(E.banner, false); nextBanner(); });
  const nextBanner = () => { const b = bnQ.shift(); if (!b) return; bnOpen = true; text(E.bnT, b.title); text(E.bnS, b.sub || ''); E.banner.className = `banner ${b.tone || ''}`; E.banner._on = true; bnT.dur = b.dur || 2.6; bnT.play(); };
  const banner = (b) => { if (b.key && !b.title) b = { ...b, title: t(`b.${b.key}`), sub: b.press ? t('b.press', { k: b.press }) : t(`b.${b.key}.s`) }; if (b.now) { bnQ.length = 0; bnOpen = false; } if (bnQ.length > 2) bnQ.shift(); bnQ.push(b); if (!bnOpen) nextBanner(); };
  const mdQ = [], late = []; let mdOpen = false, nameT = 0;
  const mdT = new Tween(1.9, (k) => { const s = k * mdT.dur, i = out5(clamp(s / .32)), o = clamp((s - mdT.dur + .25) / .25); E.medal.style.opacity = Math.min(1, s * 9) * (1 - o); E.mdI.style.transform = calm() ? 'none' : `scale(${lerp(1.9, 1, i).toFixed(3)}) rotate(${((1 - i) * -40).toFixed(1)}deg)`; E.medal.style.transform = `translate(-50%,0)`; }, () => { mdOpen = false; show(E.medal, false); nextMedal(); });
  const nextMedal = () => { const id = mdQ.shift(); if (!id) return; mdOpen = true; E.mdI.innerHTML = icon(id); text(E.mdT, t(`m.${id}`)); text(E.mdS, t(`m.${id}.d`)); show(E.medal, true); mdT.dur = mdQ.length ? 1.1 : 1.9; mdT.play(); };
  const points = (n, word) => { for (const l of lines) if (l.tw.on) { l.y = l.i * 1.55; l.i++; } const l = lines[lineIx++ % lines.length]; l.i = 0; l.y = 0; text(l.n, `+${num(n)}`); text(l.w, word); show(l.el, true); l.tw.play(); };
  const feedAdd = (o) => { for (const f of feed) if (f.tw.on) f.slot++; const f = feed[feedIx++ % feed.length]; f.slot = 0; text(f.a, o.a); text(f.b, o.b); f.g.innerHTML = weaponSvg(o.weapon); f.i.innerHTML = o.head ? icon('nest') : ''; f.el.className = o.mine ? 'mine' : 'theirs'; f.el._on = true; f.tw.play(); };
  const ghost = { v: 1, hold: 0 };

  // --- game events
  const fired = new Map(), thrown = [], mineAt = new WeakMap(); let scan = 0;
  events.on('enemy:hit', (e) => { if (!e.killed && e.enemy?.health > 0) hit(e.armor ? 'plate' : e.weak || e.part === 'head' ? 'head' : 'norm'); });
  events.on('match:kill', (e) => hit(e.part === 'head' ? 'kill head' : 'kill')); events.on('enemy:death', (e) => fired.delete(e.enemy));
  // Vehicles: white on the body, amber on glass, tyres and the engine, a heavy red cross when one is destroyed by the player.
  events.on('vehicle:hit', (e) => { if (!e.by || e.by === 'player') hit(e.critical ? 'head' : 'norm'); });
  events.on('chase:wreck', (e) => { if (!e.by || e.by === 'bullet' || e.by === 'rocket' || e.by === 'c4') hit('kill wreck'); });
  events.on('enemy:fire', (e) => fired.set(e.enemy, ctx.time));
  events.on('player:damage', (e) => { hurtT.a = clamp(.35 + e.amount / 60, 0, .9); hurtT.play(); ghost.hold = .35; if (!e.from) return; let a = arcs.find((q) => q.life > 0 && Math.hypot(q.x - e.from.x, q.z - e.from.z) < 2.5) || arcs.reduce((p, q) => q.life < p.life ? q : p); a.x = e.from.x; a.z = e.from.z; a.life = 1.6; a.s = clamp(.8 + e.amount / 70, .8, 1.3); });
  events.on('grenade:throw', (e) => { if (e?.object) mineAt.set(e.object, ctx.time); });
  // A line from the van dies with the ride, however the ride ends; only the call for the exit may finish over the arrival.
  let sayKey = ''; const HANDOVER = ['ramp', 'hold'], hush = () => { sayT.stop(); sayKey = ''; show(E.say, false); };
  const sayT = new Tween(2.8, (k) => { E.say.style.opacity = Math.min(1, k * 14, (1 - k) * 8); }, () => { sayKey = ''; show(E.say, false); }); events.on('chase:say', (e) => { sayKey = e.key; text(E.sayW, e.who); text(E.sayT, t(`say.${e.key}`)); show(E.say, true); sayT.play(); }); show(E.say, false);
  let rode = false; const leftRide = () => { const on = !!ctx.chase?.active; if (rode && !on) for (let i = late.length - 1; i >= 0; i--) if (late[i].n !== undefined) late.splice(i, 1); if (sayKey && !on && !HANDOVER.includes(sayKey)) hush(); rode = on; };
  // A medal lets the kill be seen first and waits for a banner to clear; points hold back the same moment in the van, where the wreck is the reward.
  events.on('match:banner', banner); events.on('match:medal', (e) => { mdQ.push(e.id); late.push({ in: .4 }); });
  events.on('match:score', (e) => { if (ctx.player.mount) late.push({ in: .4, n: e.points, reason: e.reason }); else points(e.points, t(`s.${e.reason}`)); });
  const runLate = (dt) => { for (let i = 0; i < late.length;) { const l = late[i]; if ((l.in -= dt) > 0) { i++; continue; } if (l.n !== undefined) points(l.n, t(`s.${l.reason}`)); else if (mdOpen) { late.splice(i, 1); continue; } else if (bnOpen) { i++; continue; } else nextMedal(); late.splice(i, 1); } }; events.on('match:feed', feedAdd);

  const radar = createRadar(E.map, E.comp), contacts = [], cPool = [], zoneS = { x: 0, z: 0, r: 0, state: '' }, rs = { player: null, contacts, zone: null, crate: null, sweep: -1, lang: 'en' };
  let stamina = 1, wId = '', magN = 0, pt = 0, streakN = -1, promptOverride = null, regenT = 0;
  onLang(() => { wId = altId = ''; streakN = -1; });

  // Both sides' grenades are physics bodies tagged `grenade`; a slow scan finds them wherever they came from.
  function findGrenades(dt) { if ((scan -= dt) > 0) return; scan = .15; thrown.length = 0; for (const q of ctx.physics.info.values()) if (q.kind === 'grenade' && q.object) thrown.push(q.object); }
  function crosshair(p, w) {
    const s = w.current, d = s.def, st = S.crosshair, hidden = st === 'off' || !p.alive || p.sprinting;
    let sp = w.spread > 0 ? w.spread : lerp(d.spreadHip ?? .02, d.spreadAds ?? .001, p.ads); const gap = Math.tan(Math.min(sp, .4)) / Math.tan(ctx.camera.fov * Math.PI / 360) * innerHeight / 2;
    alpha(E.cross, hidden ? 0 : clamp(1 - p.ads * 1.6)); if (E.cross._st !== st) { E.cross._st = st; E.cross.className = `cross ${st}`; }
    const g = px(Math.max(gap, 3)); if (E.cross._g !== g) { E.cross._g = g; const c = E.cross.children; c[0].style.transform = `translate(-50%,${-g}px) translateY(-100%)`; c[1].style.transform = `translate(-50%,${g}px)`; c[2].style.transform = `translate(${-g}px,-50%) translateX(-100%)`; c[3].style.transform = `translate(${g}px,-50%)`; c[5].style.transform = `translate(-50%,-50%) scale(${(g / 50).toFixed(3)})`; }
  }
  function gun(w, p, dt) {
    const s = w.current, d = s.def;
    if (wId !== d.id) { wId = d.id; nameT = 1.2; E.gSil.innerHTML = weaponSvg(d); text(E.gName, d.name); magN = 0; }
    if (nameT > 0) nameT -= dt; flag(E.gTop, 'named', nameT > 0);
    const mode = s.mode || (d.auto ? 'auto' : 'semi'); text(E.gMode, t(`fire.${mode}`));
    if (magN !== d.mag) { magN = d.mag; E.rnd.style.backgroundSize = `${100 / magN}% 100%`; }
    const hot = d.belt ? s.heat : 0; flag(E.rnd, 'heat', !!d.belt); if (d.belt) { text(E.am, `${Math.round(hot * 100)}`); text(E.amR, ctx.input.useTouch ? `% ${t('hud.heat')}` : '%'); } else { text(E.am, String(s.ammo)); text(E.amR, String(s.reserve)); } move(E.rnd, `translateX(${((1 - clamp(d.belt ? hot : s.ammo / d.mag)) * 100).toFixed(2)}%)`); if (d.belt) text(E.gMode, t('hud.heat'));
    const low = d.belt ? s.jam || hot > .75 : d.mag > 1 ? s.ammo <= Math.ceil(d.mag * .25) : !s.ammo; flag(E.am, 'low', low); flag(E.rnd, 'low', low);
    text(E.nadeN, String(w.grenades ?? 0)); flag(E.nade, 'none', !w.grenades); explosives(w, d);
    show(E.load, w.reloading); if (w.reloading) { text(E.loadL, t('hud.reloading')); move(E.loadB, `scaleX(${clamp(w.reloadProgress || 0).toFixed(3)})`); }
    const hint = !p.alive || w.reloading ? '' : d.belt ? s.jam ? 'hot' : '' : s.ammo === 0 && !s.reserve ? 'empty' : s.ammo === 0 ? 'reload' : low && s.reserve ? 'low' : ''; if (E.hint._h !== hint + getLang()) { E.hint._h = hint + getLang(); E.hint.replaceChildren(...(hint === 'empty' || hint === 'hot' ? [t(`hud.${hint}`)] : hint ? [key('R'), t(hint === 'low' ? 'hud.low' : 'hud.reload')] : [])); E.hint.className = `hint ${hint}`; }
    const ck = ctx.match.demoCook ?? w.cook ?? 0; show(E.fuse, ck > 0); if (ck > 0) { text(E.fuseL, t('hud.cook')); move(E.fuseB, `scaleX(${(1 - clamp(ck)).toFixed(3)})`); flag(E.fuse, 'hot', ck > .65); }
  }
  // The other gun, the charges left, and the detonator while any charge is live.
  let altId = ''; const SEAT = { id: 'hud.seat', key: 'E' };
  function explosives(w, d) {
    const o = w.slots.find((q) => q.def.id !== d.id && !q.def.launcher), tube = w.slots.find((q) => q.def.launcher), c = ctx.c4; show(E.tube, !!tube && !d.launcher && !d.belt); if (tube) { const n = tube.ammo + tube.reserve; text(E.tubeN, String(n)); flag(E.tube, 'none', !n); } show(E.alt, !!o); if (o) { if (altId !== o.def.id) { altId = o.def.id; E.altS.innerHTML = weaponSvg(o.def); } text(E.altN, String(o.ammo + (o.def.launcher ? o.reserve : 0))); }
    show(E.chg, !!c?.max && !d.belt); show(E.nade, !d.belt); const live = c?.charges.length || 0; if (c) { text(E.chgN, String(c.count)); flag(E.chg, 'none', !c.count); } show(E.det, live > 0);
    if (live) { let near = 1e9, lit = false; for (const q of c.charges) { near = Math.min(near, q.distance); if (q.lit > 0) lit = true; } text(E.detT, live > 1 ? `×${live}` : ''); text(E.detD, t('u.m', { n: Math.round(near) })); flag(E.det, 'lit', lit); flag(E.det, 'close', near < 9); }
  }
  // Thin bracket on the weak point the game wants shot, with its health as an arc. It steps back once the sights are on it.
  let weakA = 0;
  function weak(p, dt) {
    const q = p.alive ? ctx.vehicles?.weakSpot?.() : null; let a = 0;
    if (q) { V.copy(q.position); const dist = V.distanceTo(ctx.camera.position); V.project(ctx.camera); if (V.z < 1 && Math.abs(V.x) < .94 && Math.abs(V.y) < .92) { const x = V.x * innerWidth / 2, y = -V.y * innerHeight / 2, R = Math.min(innerHeight, innerWidth) * .5, d = Math.hypot(x, y) / R; a = d < .05 ? .14 : d < .16 ? lerp(.14, 1, (d - .05) / .11) : 1; const s = clamp(16 / dist / Math.tan(ctx.camera.fov * Math.PI / 360), .62, 1.5); move(E.weak, `translate(${px(x + innerWidth / 2)}px,${px(y + innerHeight / 2)}px) scale(${s.toFixed(2)})`); const k = clamp(q.health ?? 1); if (E.weak._k !== k) { E.weak._k = k; E.weak.querySelector('.w-a').style.strokeDashoffset = (100 * (1 - k)).toFixed(1); flag(E.weak, 'low', k < .35); } } }
    weakA += (a - weakA) * Math.min(1, dt * 12); if (weakA < .02) weakA = 0; show(E.weak, weakA > 0); alpha(E.weak, weakA);
  }
  function vitals(p, dt) {
    const k = clamp(p.health / p.maxHealth), low = clamp((.55 - k) / .45), regen = p.alive && k < 1 && p.health > (vitals.last ?? 0) + 1e-3; regenT = regen ? .25 : regenT - dt; vitals.last = p.health;
    if ((ghost.hold -= dt) < 0) ghost.v = Math.max(k, ghost.v - dt * .9); if (k > ghost.v) ghost.v = k;
    move(E.hpF, `scaleY(${k.toFixed(3)})`); move(E.hpG, `scaleY(${ghost.v.toFixed(3)})`); move(E.hpW, `translateY(${((1 - k) * 100).toFixed(1)}%)`); text(E.hp, String(Math.ceil(p.health)));
    const crit = k < .35; flag(E.gHp, 'crit', crit); flag(E.hp, 'crit', crit); text(E.hpS, !p.alive ? '' : regenT > 0 ? t('hud.recover') : crit ? t('hud.critical') : ''); flag(E.hpS, 'regen', regenT > 0);
    const beat = calm() ? 0 : Math.sin(ctx.time * 6.5) * .08 * low; alpha(E.edge, p.alive ? clamp(low * .72 + beat) : .7);
    const st = clamp(p.stamina ?? 1); if (st !== stamina) { stamina = st; move(E.stF, `scaleY(${st.toFixed(3)})`); move(E.stW, `translateY(${((1 - st) * 100).toFixed(1)}%)`); } alpha(E.gSt, p.stamina == null ? 0 : st < .995 ? 1 : .35);
  }
  function matchPanel(m) {
    text(E.mTitle, t(`mode.${m.mode || 'holdout'}`)); const hold = (m.mode || 'holdout') === 'holdout', quest = m.mode === 'mission'; if (quest) { const g = m.goal; show(E.mVs, false); show(E.mWave, false); flag(E.mTime, 'warn', false); text(E.mTitle, t(`goal.${g.key}`)); text(E.mTime, g.km !== undefined ? t('u.km', { n: g.km.toFixed(1).replace('.', getLang() === 'fr' ? ',' : '.') }) : g.time !== undefined ? clock(g.time) : g.left !== undefined ? String(g.left) : t('u.m', { n: Math.round(g.m) })); text(E.mSide, g.left !== undefined ? t('goal.left') : ''); }
    else show(E.mVs, !hold); if (!quest) show(E.mWave, hold);
    if (quest) { /* drawn above */ } else if (hold) { const inter = m.phase === 'intermission'; text(E.mTime, inter ? clock(m.timeLeft) : t('hud.wave', { n: m.wave || 1 })); text(E.mSide, inter ? t('hud.next') : t('hud.left', { n: m.hostilesLeft ?? ctx.enemies.alive.length })); text(E.wvT, t('hud.redeploys')); const n = m.lives ?? 3, mx = m.maxLives ?? 3; if (E.wvP._n !== n) { E.wvP._n = n; E.wvP.replaceChildren(...Array.from({ length: mx }, (_, i) => h(i < n ? 'i.on' : 'i'))); } flag(E.mTime, 'warn', inter && m.timeLeft < 5); }
    else { text(E.mTime, clock(m.timeLeft)); flag(E.mTime, 'warn', m.timeLeft < 30); text(E.mSide, m.zone ? t('hud.moves', { n: clock(m.zone.left) }) : ''); for (const [k, v] of [['you', m.you], ['them', m.them]]) { text(E['bn' + k], t(`hud.${k}`)); text(E['bs' + k], String(Math.floor(v || 0))); move(E['bf' + k], `scaleX(${clamp((v || 0) / (m.limit || 1)).toFixed(3)})`); } }
    const list = m.streaks || []; let sig = m.streak || 0; for (const q of list) sig = sig * 4 + (q.ready ? 2 : 0) + (q.active ? 1 : 0); if (sig !== streakN) { streakN = sig; E.streaks.replaceChildren(...list.map((q) => h(`div.sk${q.ready ? '.ready' : ''}${q.active ? '.active' : ''}`, h('span', { html: icon(q.id) }), q.ready ? key(q.key) : h('b', `${Math.min(m.streak || 0, q.need)}/${q.need}`)))); }
  }
  function world(p, m) {
    const z = m.zone; rs.zone = null; if (z) { zoneS.x = z.position.x; zoneS.z = z.position.z; zoneS.r = z.radius; zoneS.state = z.state; rs.zone = zoneS; }
    const target = z?.position || (m.crate?.ready ? m.crate.position : null); show(E.zone, !!target && p.alive);
    if (target) {
      V.copy(target).setY(target.y + (z ? 2.6 : 1.7)); const dist = Math.hypot(target.x - p.position.x, target.z - p.position.z); V.project(ctx.camera); const behind = V.z > 1; let x = V.x, y = V.y; if (behind) { x = -x; y = -1; } const lx = .9, ly = .74, o = Math.max(Math.abs(x) / lx, Math.abs(y) / ly); const off = o > 1 || behind; if (off) { const q = Math.max(o, 1e-3); x /= q; y /= q; }
      move(E.zone, `translate(${px((x * .5 + .5) * innerWidth)}px,${px((-y * .5 + .5) * innerHeight)}px) translate(-50%,-50%)`); const st = z ? z.state : 'crate'; if (E.zone._s !== st) { E.zone._s = st; E.zone.className = `zone ${st}`; E.zone._on = true; E.znI.innerHTML = icon(z ? 'anchor' : 'crate'); }
      const inside = z && dist < z.radius; text(E.znT, inside ? t(`hud.${{ you: 'held', them: 'lost', contested: 'contested' }[z.state] || 'open'}`) : t('u.m', { n: Math.round(dist) })); alpha(E.zone, inside ? .7 : p.ads > .5 || Math.hypot(x * innerWidth, y * innerHeight) < innerHeight * .2 ? .4 : 1);
    }
    contacts.length = 0; let i = 0; const recon = m.reconUntil > ctx.time; for (const e of ctx.enemies.list) { if (!e.alive) continue; const a = recon ? 1 : clamp(1.6 - (ctx.time - (fired.get(e) ?? -9)) / 1.2); if (a <= 0) continue; const c = cPool[i] || (cPool[i] = { x: 0, z: 0, a: 0 }); i++; c.x = e.position.x; c.z = e.position.z; c.a = Math.min(1, a); contacts.push(c); }
    rs.player = p; rs.crate = m.crate?.ready ? m.crate.position : null; rs.sweep = recon && !calm() ? ((ctx.time - m.reconAt) % 2) / 2 : -1; rs.lang = getLang(); text(E.bear, `${String(Math.round(bearing(p.yaw)) % 360).padStart(3, '0')}°`);
  }
  function threats(p, dt) {
    for (const a of arcs) { if (a.life <= 0) { show(a.el, false); continue; } a.life -= dt; show(a.el, true); const b = Math.atan2(-(a.x - p.position.x), -(a.z - p.position.z)) - p.yaw; move(a.el, `rotate(${(-b * 180 / Math.PI).toFixed(1)}deg) scale(${a.s.toFixed(2)})`); alpha(a.el, clamp(a.life * 1.6)); }
    findGrenades(dt); let i = 0;
    for (const g of thrown) { if (i >= nades.length) break; const q = g.position; if (ctx.time - (mineAt.get(g) ?? -9) < .9) continue; const dx = q.x - p.position.x, dz = q.z - p.position.z, dist = Math.hypot(dx, dz); if (dist > 9) continue; const n = nades[i++], b = -(Math.atan2(-dx, -dz) - p.yaw), R = 8.2, x = Math.sin(b) * R, y = -Math.cos(b) * R; show(n.el, true); move(n.el, `translate(${x.toFixed(2)}rem,${y.toFixed(2)}rem) translate(-50%,-50%)`); move(n.ar, `rotate(${(b * 180 / Math.PI).toFixed(1)}deg)`); text(n.n, t('u.m', { n: Math.round(dist) })); alpha(n.ic, calm() ? 1 : .6 + .4 * Math.sin(ctx.time * 18)); }
    for (; i < nades.length; i++) show(nades[i].el, false);
  }
  return {
    el: hudEl, E, radar, banner, hit, points, feed: feedAdd, medal: (id) => { mdQ.push(id); if (!mdOpen) nextMedal(); }, fired, thrown, arcs,
    setPrompt(p) { promptOverride = p; },
    reset() { hush(); bnQ.length = mdQ.length = late.length = 0; bnT.stop(); mdT.stop(); bnOpen = mdOpen = false; show(E.banner, false); show(E.medal, false); hitT.stop(); alpha(E.hit, 0); E.hit.style.opacity = 0; hurtT.stop(); alpha(E.hurt, 0); for (const f of feed) { f.tw.stop(); show(f.el, false); } for (const l of lines) { l.tw.stop(); show(l.el, false); } for (const a of arcs) a.life = 0; thrown.length = 0; fired.clear(); ghost.v = 1; promptOverride = null; },
    update(dt) {
      const p = ctx.player, w = ctx.weapons, m = ctx.match; if (!m) return; const gdt = ctx.paused ? 0 : dt;
      leftRide(); runLate(gdt); crosshair(p, w); gun(w, p, gdt); vitals(p, gdt); matchPanel(m); world(p, m); threats(p, gdt); weak(p, gdt); radar.update(dt, rs);
      const pr = promptOverride || m.prompt || ctx.pickups?.prompt || (ctx.chase?.offer > 0 && !ctx.input.useTouch ? SEAT : null); show(E.prompt, !!pr && p.alive); if (pr) { text(E.prT, pr.text ?? t(pr.id)); text(E.prK.firstChild, pr.key || 'F'); flag(E.prompt, 'nokey', pr.key === ''); move(E.prP, `scaleY(${clamp(pr.k || 0).toFixed(3)})`); }
      flag(hudEl, 'down', !p.alive);
    },
  };
}
