// What the level does to sound: occlusion, distance, and which room the listener stands in. Uses the game's own physics rays.
const C = 343;
export function createSpace(ctx) {
  const { THREE } = ctx, L = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3(), dist = new Float32Array(8).fill(30); const roof = new Uint8Array(5); let step = 0;
  const blocked = (to) => { D.subVectors(to, L); const l = D.length(); if (l < .8) return false; const h = ctx.physics.raycast(L, D.divideScalar(l), l - .35, 1); return !!h; };
  const s = { listener: L, room: 'yard', indoor: 0, open: 1, floor: 'concrete',
    // 0 = clear, 1 = fully behind something. A path over or beside the obstacle lets part of the sound around it.
    occlusion(p) { if (!ctx.physics?.raycast || !blocked(p)) return 0; let n = 0; P.copy(p); P.y += 2.4; if (blocked(P)) n++; S.subVectors(p, L).setY(0).normalize(); for (const k of [-1.8, 1.8]) { P.set(p.x - S.z * k, p.y, p.z + S.x * k); S.subVectors(p, L).setY(0).normalize(); if (blocked(P)) n++; } return .4 + .2 * n; },
    // Distance gain (gentler than 1/r, as in any playable mix), air loss, travel time and reverb share for a source of size ref.
    hear(p, ref = 3, roll = .7, occ = null, out = {}) { const d = L.distanceTo(p), o = occ ?? s.occlusion(p); out.d = d; out.occ = o; out.gain = ref / (ref + roll * Math.max(0, d - ref)) * (1 - .62 * o); out.lp = Math.max(320, 20000 * Math.exp(-d / 70) * Math.pow(.04, o)); out.delay = Math.min(.5, d / C); out.send = Math.min(.9, .16 + d / 60 + .25 * o); return out; },
    // One ray per call: straight up, then round the horizon. Cheap enough to run many times a second.
    probe() {
      if (!ctx.physics?.raycast) return; const k = step++ % 14;
      if (k > 8 && k < 13 || k === 0) { const i = k ? k - 8 : 0, a = i * Math.PI / 2 + .4; D.set(i ? Math.sin(a) * .6 : 0, i ? .8 : 1, i ? Math.cos(a) * .6 : 0); roof[i] = ctx.physics.raycast(L, D, 18, 1) ? 1 : 0; return; }      // straight up and four leaning rays: one gantry overhead is not a roof
      if (k === 13) { D.set(0, -1, 0); const h = ctx.physics.raycast(L, D, 4, 1 | 8); if (h) s.floor = h.surface; let m = 0, close = 0; for (const d of dist) { m += Math.min(d, 40); if (d < 5) close++; } m /= 8; const custom = ctx.level?.audioZoneAt?.(L);
        s.room = custom || (roof[0] + roof[1] + roof[2] + roof[3] + roof[4] > 3 ? (close > 4 ? 'steel' : 'hall') : m < 8.5 || close > 4 ? 'alley' : 'yard'); s.indoor = s.room === 'hall' || s.room === 'steel' ? 1 : 0; s.open = Math.min(1, m / 25); return; }
      const a = (k - 1) * Math.PI / 4; D.set(Math.sin(a), 0, Math.cos(a)); dist[k - 1] = ctx.physics.raycast(L, D, 60, 1)?.distance ?? 60;
    } };
  return s;
}
