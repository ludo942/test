import * as THREE from 'three';

// Damage to moving vehicles, for weapons, charges and interface. Every answer is null or empty while no chase runs.
const V3 = THREE.Vector3;
export const DAMAGED = .8, CRITICAL = .36, CLOSE = 9;                   // engine share under which a car changes state; a wreck nearer than CLOSE is a close one
export const BLAST = { vehicle: 2.6, chain: 1.2, direct: 1.25, boss: .55, splash: 1.1, limit: .72 };   // multipliers of blast damage: a grenade, a burning car, a direct hit; share of the boss engine one direct charge always takes; a neighbour of a rocket or charge, and the share of its engine such a splash may take

export function createVehicles(ctx) {
  const { events } = ctx, anchors = [], A = new V3(), B = new V3(), Z = new V3(0, 0, 1), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = new V3(1, 1, 1), weak = { position: new V3(), health: 1, kind: 'engine' };
  const cars = () => ctx.chase?.active ? ctx.chase.cars.list : [];
  const api = {
    anchors, get list() { return cars(); },
    // Nearest vehicle part along a ray.
    raycast(origin, dir, max = 400) { const h = ctx.chase?.active ? ctx.chase.cars.raycast(origin, dir, max) : null; return h ? { vehicle: h.enemy.car, zone: h.enemy.id, point: h.point, normal: h.normal, distance: h.distance, surface: h.surface } : null; },
    // Holds a world point on the bodywork: kept in the frame of the car, so it follows bends, rolls and wrecks exactly.
    attach(vehicle, point, normal) {
      const a = { vehicle, alive: cars().includes(vehicle), position: new V3().copy(point), quaternion: new THREE.Quaternion(), velocity: new V3().copy(vehicle.vel), local: new V3().copy(point).applyMatrix4(vehicle.inv), turn: new THREE.Quaternion() };
      a.quaternion.setFromUnitVectors(Z, B.copy(normal).normalize()); a.turn.copy(vehicle.quat).invert().multiply(a.quaternion); if (a.alive) anchors.push(a); return a;
    },
    release(a) { a.alive = false; const i = anchors.indexOf(a); if (i >= 0) anchors.splice(i, 1); },
    // Area damage on cars, measured to the nearest panel. `direct` is the vehicle that was struck or carries the charge.
    blast(point, { radius = 7, inner = 1.4, damage = 185, source = 'player', kind = 'frag', direct = null } = {}) {
      const heavy = kind === 'rocket' || kind === 'c4', by = heavy ? kind : 'explosion', hit = [];
      for (const c of cars()) {
        if (c.blown) continue; const d = c === direct ? 0 : Math.max(0, reach(c, point) - .3); if (d >= radius) continue;
        let n = Math.pow(1 - Math.max(0, d - inner) / (radius - inner), 1.35) * damage * (source === 'chase' ? BLAST.chain : heavy && c !== direct ? BLAST.splash : BLAST.vehicle); const struck = c === direct && heavy;
        if (heavy && !struck && d > 1) n = Math.min(n, c.spec.engine * BLAST.limit); if (struck) n = Math.max(n * BLAST.direct, c.spec.engine * (c.spec.boss ? BLAST.boss : 1.05)); if (n >= 5) hit.push([c, n, struck]);
      }
      for (const [c, n, struck] of hit) { A.copy(c.pos); A.y += .7; B.subVectors(A, point).normalize(); ctx.chase.cars.damage(c, c.zones[0], n, { kind: 'explosion', by, source, struck, spot: struck ? point : null, point: A.clone(), direction: B.clone() }); }
      return hit.length;
    },
    // Where to aim on the armoured car, for the marker.
    weakSpot() {
      for (const c of cars()) { if (!c.spec.boss || c.done || c.blown || c.engine <= 0) continue; weak.position.set(0, c.spec.belt - .12, -c.spec.L / 2 + .25).applyMatrix4(c.mat); A.copy(weak.position).project(ctx.camera); if (A.z > 1 || Math.abs(A.x) > 1 || Math.abs(A.y) > 1) continue; weak.health = Math.max(0, c.engine / c.spec.engine); return weak; }
      return null;
    },
    // State from what is left of the car; called after every hit and every step.
    grade(c) { const k = c.engine / c.spec.engine, s = c.done || c.blown ? 'wreck' : k < CRITICAL || c.fire ? 'critical' : k < DAMAGED || c.flat || c.motion !== 'drive' ? 'damaged' : 'intact'; if (s !== c.state) { const previous = c.state; c.state = s; events.emit('vehicle:state', { vehicle: c, state: s, previous }); } return s; },
    drop(c) { for (let i = anchors.length - 1; i >= 0; i--) if (anchors[i].vehicle === c) { anchors[i].alive = false; anchors.splice(i, 1); } },
    update(dt) {
      for (const c of cars()) api.grade(c);
      for (const a of anchors) { B.copy(a.position); a.position.copy(a.local).applyMatrix4(a.vehicle.mat); a.quaternion.copy(a.vehicle.quat).multiply(a.turn); if (dt > 0) a.velocity.subVectors(a.position, B).divideScalar(dt); }
    },
  };
  // Distance from a point to the nearest side of the body boxes.
  function reach(c, p) { A.copy(p).applyMatrix4(c.inv); let best = 1e9; for (const z of c.zones) { if (z.id !== 'body') continue; const x = Math.max(z.min[0] - A.x, 0, A.x - z.max[0]), y = Math.max(z.min[1] - A.y, 0, A.y - z.max[1]), w = Math.max(z.min[2] - A.z, 0, A.z - z.max[2]); best = Math.min(best, Math.hypot(x, y, w)); } return best; }
  return api;
}
