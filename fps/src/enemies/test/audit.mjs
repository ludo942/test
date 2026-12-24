// node src/enemies/test/audit.mjs [seconds] [difficulty] [count] [camp]: one wave against a player who keeps moving. Reports stuck soldiers, cover use, first contact and shots through walls.
import { open } from '../../../tools/browser.mjs';
const [secs = 75, diff = 'regular', count = 8, camp = ''] = process.argv.slice(2); const { page, errors, close } = await open({ w: 320, h: 180, q: 'low' });
const out = await page.evaluate(async ({ secs, diff, count, camp }) => {
  const g = __game, ctx = g.ctx || g, P = ctx.player, E = ctx.enemies, V = P.position.constructor, STATIC = 1; g.shot('spawn', { hud: false, viewmodel: false }); E.clear(); E.difficulty = { ...E.difficulty, ...(E.levels?.[diff] || {}) }; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const L = { fired: 0, hits: 0, throughWall: 0, muzzleInWall: 0, unseenDamage: 0, damage: 0, reloads: 0, grenades: 0, firstShot: null, stuck: [], offMesh: 0, overlap: 0, maxAttackers: 0, states: {}, inCover: 0, exposed: 0, coverUsed: 0, tall: 0 }, a = new V(), b = new V(), d = new V(), used = new Set(); let t = 0;
  const ray = (o, q) => { d.subVectors(q, o); const l = d.length(); d.divideScalar(l); const h = ctx.physics.raycast(o, d.clone(), l, ctx.physics.G?.STATIC ?? STATIC); return h ? l - h.distance : 0; };
  const un = [ctx.events.on('enemy:fire', (e) => { L.fired++; L.hits += e.hit ? 1 : 0; L.firstShot ??= +t.toFixed(1); if (ray(e.origin, e.end) > .35) L.throughWall++; const c = e.enemy.eye(new V()); if (ray(c, e.origin) > .02) L.muzzleInWall++; if (e.hit && P.eyePosition && ray(e.origin, P.eyePosition(new V()).setY(P.eyePosition(b).y - .3)) > .3 && ray(e.origin, P.eyePosition(new V())) > .3) L.unseenDamage++; }), ctx.events.on('enemy:reload', () => L.reloads++), ctx.events.on('explosion', (e) => { if (e.source === 'enemy') L.grenades++; })];
  const dmg = P.damage; P.damage = (x) => { L.damage += x; }; const sp = ctx.level.enemySpawns?.length ? ctx.level.enemySpawns : null; const from = P.position.clone();
  const spots = (sp ? sp.map((s) => s.position || s) : Array.from({ length: 40 }, () => ctx.nav.randomAround(new V(0, 0, 0), 30)).filter(Boolean)).filter((p) => p.distanceTo(from) > 18); for (let i = 0; i < count; i++) { const p = ctx.nav.randomAround(spots[i % spots.length], 3) || spots[i % spots.length]; E.spawn(p, {}); }
  L.coverPoints = E.cover.length; L.coverTall = E.cover.filter((c) => c.tall).length; let path = [], rest = 0; const dt = 1 / 60, track = new Map();
  for (let i = 0; i < secs * 60; i++) {
    t = i * dt;                                       // the player jogs between random spots, pausing for a few seconds and firing now and then
    if (camp) rest = 1; else if (rest > 0) rest -= dt; else { if (!path.length) { const q = ctx.nav.randomAround(P.position, 14); path = q ? ctx.nav.path(P.position, q).slice(1) : []; if (rnd() < .5) rest = 1.5 + rnd() * 3; } const n = path[0]; if (n) { a.subVectors(n, P.position).setY(0); const l = a.length(), s = Math.min(l, 4.4 * dt); if (l < .15) path.shift(); else { a.multiplyScalar(s / l).add(P.position); const c = ctx.nav.closest(a); if (c) P.teleport(c, P.yaw, 0); P.velocity?.set((n.x - P.position.x) / l * 4.4, 0, (n.z - P.position.z) / l * 4.4); } } }
    if (i % 20 === 0 && rest > 0 && t > 6) E.squad?.members.forEach((b) => b.e.alive && b.hear(P.position, 60));
    ctx.steps(1); L.maxAttackers = Math.max(L.maxAttackers, E.squad?.tokens.size || 0);
    if (i % 6 === 0) for (const e of E.list) {
      if (!e.alive) continue; const B = e.brain, st = B.state; L.states[st] = (L.states[st] || 0) + 1; const c = B.cov; if (st === 'hide' || st === 'peek') { L.inCover++; if (c && !used.has(c)) { used.add(c); L.coverUsed++; L.tall += c.tall ? 1 : 0; } if (st === 'hide') { const eye = e.eye(new V()); P.eyePosition(b); if (ctx.physics.lineOfSight(eye, b)) L.exposed++; } }
      const n = ctx.nav.closest(e.position); if (!n || Math.hypot(n.x - e.position.x, n.z - e.position.z) > .3 || Math.abs(n.y - e.position.y) > .5) L.offMesh++; for (const o of E.list) if (o !== e && o.alive && o.position.distanceTo(e.position) < .45) L.overlap++;
      const k = track.get(e.id) || { p: e.position.clone(), t, n: 0 }; track.set(e.id, k); const want = B.want.length() > .8; if (!want || e.position.distanceTo(k.p) > .5) { k.p.copy(e.position); k.t = t; } else if (t - k.t > 1.6) { L.stuck.push({ id: e.id, kind: e.kind, state: st, at: e.position.toArray().map((x) => +x.toFixed(1)), t: +t.toFixed(0) }); k.t = t; }
    }
    if (i % 300 === 0) await new Promise((r) => setTimeout(r));
  }
  P.damage = dmg; un.forEach((f) => f?.()); const tot = Object.values(L.states).reduce((x, y) => x + y, 0); L.coverShare = +(L.inCover / tot).toFixed(2); L.hideExposed = +(L.exposed / Math.max(1, L.states.hide || 1)).toFixed(2); L.dist = E.list.filter((e) => e.alive).map((e) => +e.position.distanceTo(P.position).toFixed(0)); return L;
}, { secs: +secs, diff, count: +count, camp: !!camp });
console.log(JSON.stringify(out, null, 1).replace(/\n\s+/g, ' ')); console.log('errors', errors.length); await close(); process.exit(0);
