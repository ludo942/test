import * as THREE from 'three';
import { G } from '../core/physics.js';
import { KINDS } from './brain.js';
// The marksman's laser: thin and dim while he settles, bright and steady for the last quarter second. It ends on whatever it touches, so breaking line of sight visibly works.
const MAX = 3, LOCK = .76;
export function createAim(ctx) {
  const { scene, physics, player, camera } = ctx, A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), geo = new THREE.CylinderGeometry(.16, 1, 1, 5, 1, true), c = document.createElement('canvas'); c.width = c.height = 64;
  { const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.18, '#ffb0a0'); q.addColorStop(.4, 'rgba(255,40,24,.35)'); q.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const beam = () => new THREE.MeshBasicMaterial({ color: 0xff1a0c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), dot = () => new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xff5040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const pool = Array.from({ length: MAX }, () => { const o = { line: new THREE.Mesh(geo, beam()), tip: dot(), eye: dot() }; for (const k in o) { o[k].visible = false; o[k].frustumCulled = false; scene.add(o[k]); } return o; });
  return {
    warm(on) { for (const o of pool) for (const k in o) { o[k].visible = on; o[k].position.set(0, -80, 0); } },
    update(dt, list) {
      let n = 0; for (const e of list) {
        const q = e.brain?.charge || 0; if (!e.alive || !KINDS[e.type].charge || q < .06 || n >= MAX) continue; const o = pool[n++], lock = q > LOCK; e.rig.point('muzzle', A); player.eyePosition(B); B.y -= .34; D.subVectors(B, A).normalize(); if (!lock) { const w = (LOCK - q) * .05, t = ctx.time * 7 + e.id; D.x += Math.sin(t) * w; D.y += Math.sin(t * 1.7) * w * .6; D.z += Math.cos(t * 1.3) * w; D.normalize(); }
        const h = physics.raycast(A, D, 90, G.STATIC | G.PROP), far = Math.min(h ? h.distance : 90, A.distanceTo(B) - .5), dist = camera.position.distanceTo(A), k = lock ? 1.5 : .22 + .4 * q; B.copy(A).addScaledVector(D, far); o.line.position.lerpVectors(A, B, .5); o.line.quaternion.setFromUnitVectors(Y, D); const w = .0022 + dist * .00022 * (lock ? 1.6 : 1); o.line.scale.set(w, far, w); o.line.material.opacity = Math.min(1, k * .42); o.line.visible = true;
        o.eye.position.copy(A); o.eye.scale.setScalar((.05 + dist * .011) * (lock ? 1.7 : .8)); o.eye.material.opacity = Math.min(1, k); o.eye.visible = true; o.tip.visible = !!h && h.distance <= far; o.tip.position.copy(B).addScaledVector(D, -.03); o.tip.scale.setScalar(.09); o.tip.material.opacity = Math.min(1, k);
      }
      for (let i = n; i < MAX; i++) for (const k in pool[i]) pool[i][k].visible = false;
    },
  };
}
