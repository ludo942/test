import * as THREE from 'three';
import { laidGun, worldMaterial } from '../weapons/models/world.js';
import { FOUND } from '../weapons/defs.js';
import { t, onLang } from '../ui/strings.js';
// Guns of the dead. A body offers its own rifle until it fades, then the rifle stays behind as a mesh of its own. Taking one leaves the gun in hand on the same spot.
export const PICK = { reach: 2.6, near: 1.1, feed: 1.9, look: .30, wait: .55, stay: 60, max: 8, fade: 10.9, fall: .34 };
export function createPickups(ctx) {
  const { events, player, enemies, weapons, physics, scene } = ctx, list = [], V = new THREE.Vector3(), D = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Quaternion(), SIDE = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), Y = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), prompt = { id: 'hud.pickup', key: 'F', text: '' }; let told = 0, shown = '', near = null;
  const def = (id) => weapons.defs[id], label = (id) => { if (shown !== id) { shown = id; prompt.text = t('hud.pickup', { n: def(id).name }); } prompt.key = 'F'; return prompt; };

  const flat = (p) => Math.hypot(p.x - player.position.x, p.z - player.position.z);         // standing at the body is as good as standing at its gun
  // A gun flat on its right side; `from` lets it drop out of the hands.
  function lay(id, at, yaw, ammo, reserve, from) {
    const g = laidGun(weapons.viewmodel.guns[id]), m = new THREE.Mesh(g, worldMaterial()); m.name = 'laid_gun'; m.castShadow = m.receiveShadow = true; V.copy(at); V.y += .6; const h = physics.raycast(V, DOWN, 4), b = g.boundingBox, n = h && h.normal.y > .5 ? h.normal : Y;
    m.quaternion.setFromUnitVectors(Y, n).multiply(Q.setFromAxisAngle(Y, yaw)).multiply(SIDE); m.position.copy(at); m.position.y = h ? h.point.y : at.y; m.position.addScaledVector(n, b.max.x + .002); V.set(0, 0, -(b.min.z + b.max.z) / 2).applyQuaternion(m.quaternion); m.position.add(V); scene.add(m);
    const e = { id, ammo, reserve, mesh: m, enemy: null, position: new THREE.Vector3().copy(at).setY(m.position.y), rest: m.position.clone(), from: from ? from.clone().add(V) : null, t: from ? 0 : 1, born: ctx.time }; if (e.from) m.position.copy(e.from); list.push(e); while (list.filter((q) => q.mesh).length > PICK.max) remove(list.find((q) => q.mesh)); return e;
  }
  function remove(e) { const i = list.indexOf(e); if (i >= 0) list.splice(i, 1); if (e.mesh) scene.remove(e.mesh); }
  function hide(e) { e.enemy.rig.gun = 0; e.enemy.rig.flush(); }
  const yawOf = (rig) => { rig.point('muzzle', V); rig.point('butt', D); D.sub(V); return Math.atan2(D.x, D.z); };
  const track = (e) => { const r = e.enemy.rig, k = r.sh.ix.weapon; e.position.copy(r.P[k]); r.W.copy(r.P[k]); r.R.copy(r.Q[k]); };

  events.on('enemy:death', ({ enemy: e }) => { const id = e.weapon?.id; if (!FOUND[id] || ctx.chase?.active || e.rig.seat || !weapons.viewmodel.guns[id]) return; const d = FOUND[id]; list.push({ id, ammo: Math.max(3, Math.round(d.mag * (.45 + .5 * ((e.id * .618) % 1)))), reserve: d.found, enemy: e, mesh: null, position: e.position.clone(), born: ctx.time }); });
  const clear = () => { while (list.length) remove(list[list.length - 1]); near = null; api.prompt = null; };
  for (const n of ['match:start', 'match:quit', 'match:summary']) events.on(n, clear); events.on('chase:start', clear); onLang(() => { shown = ''; });

  function take(e) {
    const s = weapons.swap(e.id, e.ammo, e.reserve); if (!s) return false; let yaw, at = e.position.clone(); if (e.enemy) { yaw = yawOf(e.enemy.rig); hide(e); } else yaw = new THREE.Euler().setFromQuaternion(e.mesh.quaternion, 'YXZ').y; remove(e);
    lay(s.id, at, yaw, s.ammo, s.reserve, ctx.camera.position.clone().addScaledVector(player.aimDirection(F), .45).setY(ctx.camera.position.y - .35)); events.emit('weapon:pickup', { id: e.id, left: s.id }); return true;
  }
  const api = {
    list, prompt: null, take, clear, lay,
    update(dt) {
      near = null; let best = 1e9; const can = player.alive && !player.mount && !weapons.mounted; player.aimDirection(F); const fl = Math.hypot(F.x, F.z) || 1;
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (e.enemy) {
          if (!enemies.list.includes(e.enemy) || e.enemy.alive) { remove(e); continue; } track(e);
          if (ctx.time - e.enemy.deadAt > PICK.fade) { const yaw = yawOf(e.enemy.rig); hide(e); list.splice(i, 1); lay(e.id, e.position, yaw, e.ammo, e.reserve); continue; }
          if (ctx.time - e.born < PICK.wait) continue;
        } else { if (e.t < 1) { e.t = Math.min(1, e.t + dt / PICK.fall); e.mesh.position.lerpVectors(e.from, e.rest, e.t); e.mesh.position.y = e.from.y + (e.rest.y - e.from.y) * e.t * e.t; if (e.t === 1) ctx.audio.play('foley.rifle.magDrop', { position: e.rest }); } if (ctx.time - e.born > PICK.stay) { remove(e); continue; } }
        if (!can) continue; const b = e.enemy?.rig.P[0], at = b && flat(b) < flat(e.position) ? b : e.position, dx = at.x - player.position.x, dz = at.z - player.position.z, d = Math.hypot(dx, dz), dy = at.y - player.position.y; if (d > PICK.reach || dy > 1.5 || dy < -.9) continue;
        if (weapons.slots.some((s) => s.def.id === e.id)) { const n = d < PICK.feed ? weapons.feed(e.id, e.ammo + e.reserve) : 0; if (n) { told = ctx.time + 1.1; prompt.key = ''; shown = ''; prompt.text = t('hud.ammo', { n }); ctx.audio.play('foley.rifle.pouch'); e.ammo = Math.max(0, e.ammo + e.reserve - n); e.reserve = 0; if (!e.ammo) { if (e.enemy) hide(e); remove(e); } } continue; }
        const c = (dx * F.x + dz * F.z) / (d * fl || 1); if (d > PICK.near && c < PICK.look) continue; const q = d + (1 - c) * .8; if (q < best) { best = q; near = e; }
      }
      const busy = !!ctx.match.prompt; api.prompt = busy || !can ? null : ctx.time < told ? prompt : near && weapons.canSwap ? label(near.id) : null; if (near && api.prompt?.key && ctx.input.pressed('interact')) take(near);
    },
  };
  return api;
}
