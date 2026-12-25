import * as THREE from 'three';
// Gamepad and touch: slows the stick near a visible target and follows part of its angular motion. Never aims on its own.
export function createAimAssist(ctx) {
  const v = new THREE.Vector3(), eye = new THREE.Vector3(), out = { slow: 1, yaw: 0, pitch: 0 }; let last = null, lastYaw = 0, lastPitch = 0, visible = false, nextLook = 0;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  return (dt, active) => {
    out.slow = 1; out.yaw = out.pitch = 0; if (!active || !ctx.enemies || ctx.settings.aimAssist === false) { last = null; return out; }
    const p = ctx.player, ride = ctx.chase?.active; p.eyePosition(eye); let best = null, bestA = 1, by = 0, bp = 0;
    for (const e of ride ? ctx.chase.marks : ctx.enemies.list) { if (!e.alive) continue; if (ride) v.copy(e.aim); else { v.copy(e.position); v.y += 1.2; } v.sub(eye); const d = v.length(); if (d < 1 || d > (ride ? 80 : 45)) continue; const y = Math.atan2(-v.x, -v.z), q = Math.asin(v.y / d), a = Math.hypot(wrap(y - p.yaw), q - p.pitch) / Math.max(ride ? .075 : .045, (ride ? 1.3 : .7) / d); if (a < bestA) { best = e; bestA = a; by = y; bp = q; } }
    if (!best) { last = null; return out; }
    if (best !== last || ctx.time > nextLook) { nextLook = ctx.time + .1; v.copy(best.position); v.y += 1.2; visible = ride || ctx.physics.lineOfSight(eye, v); }
    if (visible) { const k = 1 - bestA; out.slow = 1 - (ride ? .55 : .42) * Math.min(1, k * 1.6); if (best === last) { const m = (ride ? .8 : .38) * Math.min(1, k * 2); out.yaw = wrap(by - lastYaw) * m; out.pitch = (bp - lastPitch) * m; } }
    last = best; lastYaw = by; lastPitch = bp; return out;
  };
}
