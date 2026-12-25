import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/physics.js';
import { FRAG } from '../weapons/defs.js';

const BLAST = { id: 'grenade', name: 'Frag grenade', class: 'explosive' };

function buildFrag() {
  const pts = [[0, -.034], [.014, -.033], [.024, -.027], [.0305, -.015], [.032, 0], [.0305, .013], [.025, .024], [.016, .031], [.0125, .033], [.0125, .042], [0, .042]].map(([x, y]) => new THREE.Vector2(x, y)), body = new THREE.LatheGeometry(pts, 20);
  const cap = new THREE.CylinderGeometry(.0085, .0095, .016, 12).translate(0, .048, 0), lever = new THREE.BoxGeometry(.009, .003, .03).translate(0, .056, .012), arm = new THREE.BoxGeometry(.009, .052, .0025).rotateX(-.22).translate(0, .03, .032);
  const parts = [body, cap, lever, arm].map((g) => g.index ? g.toNonIndexed() : g), g = mergeGeometries([mergeGeometries(parts.slice(0, 1)), mergeGeometries(parts.slice(1))], true); for (const x of parts) x.dispose(); return g;
}

export function createGrenades(ctx) {
  const { physics, events, scene } = ctx, { RAPIER } = physics, live = [], v = new THREE.Vector3(), a = new THREE.Vector3(); let geo = null, mats = null;
  const api = {
    live,
    throw(origin, velocity, fuse = FRAG.fuse, source = 'player') {
      geo ??= buildFrag(); mats ??= [new THREE.MeshStandardMaterial({ color: 0x3d4430, roughness: .62, metalness: .25 }), new THREE.MeshStandardMaterial({ color: 0x8a8d8c, roughness: .38, metalness: .9 })];
      const m = new THREE.Mesh(geo, mats); m.castShadow = true; m.position.copy(origin); scene.add(m);
      const rec = physics.dynamic(m, RAPIER.ColliderDesc.ball(.034).setRestitution(.42).setFriction(.75), { surface: 'metal', mass: .4, member: G.DEBRIS, filter: G.STATIC | G.PROP, ccd: true, angularDamping: 1.6, linearDamping: .08, kind: 'grenade' });
      rec.body.setLinvel(velocity, true); rec.body.setAngvel({ x: velocity.z * .8, y: 3, z: -velocity.x * .8 }, true);
      const g = { rec, object: m, position: m.position, fuse, source, last: new THREE.Vector3().copy(velocity), bounces: 0, quiet: 0 }; live.push(g); events.emit('grenade:throw', { grenade: g, object: m, body: rec.body, origin: m.position.clone(), velocity: v.copy(velocity).clone(), fuse, source }); return g;
    },
    // Damage by distance and line of sight from several body points. Also usable for barrels and scripted blasts.
    explode(position, { radius = FRAG.radius, inner = FRAG.inner, damage = FRAG.damage, source = 'world', kind = 'frag', direct = null } = {}) {
      const c = position.clone(); c.y += .12; const fall = (d) => d >= radius ? 0 : Math.pow(1 - Math.max(0, d - inner) / (radius - inner), 1.35) * damage, list = [];
      for (const e of ctx.enemies?.list ?? []) { if (!e.alive) continue; const n = exposure(c, e.position, [1.55, 1.1, .4]); a.copy(e.position); a.y += 1; const d = a.distanceTo(c), hurt = fall(d) * n; if (hurt >= 1) list.push([e, hurt, a.clone(), v.subVectors(a, c).normalize().clone()]); }
      if (!ctx.vehicles && ctx.chase?.active) for (const k of ctx.chase.cars.list) { a.copy(k.pos); a.y += .7; const d = Math.max(0, a.distanceTo(c) - 1.2), hurt = fall(d) * (source === 'chase' ? 1.2 : 2.6); if (hurt >= 5 && !k.blown) k.zones[0].damage(hurt, { point: a.clone(), direction: v.subVectors(a, c).normalize().clone(), kind: 'explosion', source }); }
      const p = ctx.player, seen = p.alive ? exposure(c, p.position, [p.eye, p.eye * .6, .25]) : 0; a.copy(p.position); a.y += p.eye * .6; const self = fall(a.distanceTo(c)) * seen;
      ctx.fx?.explosion?.(position.clone(), radius); events.emit('explosion', { point: position.clone(), radius, damage, source, kind });
      for (const [e, hurt, point, direction] of list) e.damage(hurt, { part: 'torso', point, direction, kind: 'explosion', weapon: BLAST, source });
      if (self >= 1) p.damage(self, position.clone(), 'explosion');
      ctx.vehicles?.blast(c, { radius, inner, damage, source, kind, direct });
    },
    clear() { for (const g of live) drop(g); live.length = 0; },
    update(dt) { for (let i = live.length - 1; i >= 0; i--) { const g = live[i]; if ((g.fuse -= dt) > 0) continue; live.splice(i, 1); drop(g); api.explode(g.position, { source: g.source }); } },
  };
  function drop(g) { scene.remove(g.object); physics.remove(g.rec); }
  function exposure(c, feet, heights) { let n = 0; for (const h of heights) { a.copy(feet); a.y += h; if (physics.lineOfSight(c, a)) n++; } return n ? .4 + .6 * n / heights.length : 0; }
  physics.onStep((h) => {
    for (const g of live) {
      const l = g.rec.body.linvel(); v.set(l.x - g.last.x, l.y - g.last.y + 18 * h, l.z - g.last.z); g.last.set(l.x, l.y, l.z); g.quiet -= h; const hit = v.length();
      if (hit > 1.1 && g.quiet <= 0) { g.quiet = .06; g.bounces++; const t = g.rec.body.translation(), ray = physics.raycast(t, v.divideScalar(-hit), .25); events.emit('grenade:bounce', { grenade: g, point: new THREE.Vector3(t.x, t.y, t.z), speed: hit, surface: ray?.surface ?? 'concrete' }); }
    }
  });
  return api;
}
