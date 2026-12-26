import * as THREE from 'three';
// Soft contact shadows and the warm pool under each lantern: one instanced quad list, one draw call for all of them.
// The result is dst * ( 1 + k ), so a pool lights the paving that is really there and a contact darkens it.
const MOVING = 64, MAX = 1600;
export function createGround(ctx) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), box = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), all = [at, box, tint]; for (const a of all) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', at); g.setAttribute('box', box); g.setAttribute('tint', tint); g.instanceCount = 0;
  const uPool = { value: 0 }, mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uPool },
    vertexShader: /* glsl */`attribute vec4 at; attribute vec3 box, tint; varying vec2 q; varying vec3 k; uniform float uPool;
      void main() { q = position.xz; float c = cos( box.z ), s = sin( box.z ); vec2 p = q * box.xy; vec4 v = viewMatrix * vec4( at.x + c * p.x + s * p.y, at.y + 0.012, at.z - s * p.x + c * p.y, 1.0 );
        float d = length( v.xyz ), far = 1.0 - smoothstep( 42.0, 60.0, d ); k = tint * ( tint.x > 0.0 ? uPool : far ); v.xyz *= 1.0 - min( 0.04, 0.012 * d ) / max( d, 0.2 ); gl_Position = at.w > 0.0 && ( tint.x > 0.0 || far > 0.0 ) ? projectionMatrix * v : vec4( 2.0, 2.0, 2.0, 1.0 ); }`,
    fragmentShader: /* glsl */`varying vec2 q; varying vec3 k; void main() { float f; if ( k.x > 0.0 ) { float r = dot( q, q ); f = ( 1.0 - smoothstep( 0.45, 1.0, r ) ) / pow( 1.0 + 3.2 * r, 1.5 ); } else { vec2 a = q * q; f = 1.0 - smoothstep( 0.22, 1.0, sqrt( dot( a, a ) ) ); f *= f * 0.6 + 0.4; } gl_FragColor = vec4( k * f, 0.0 ); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = -20; mesh.name = 'ground-light'; mesh.castShadow = mesh.receiveShadow = false; ctx.scene.add(mesh);

  const pool = [], v = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), bodies = []; let fixed = 0, seen = null, was = 0;
  const put = (i, b, r, gr, bl) => { at.array[i * 4] = b.x; at.array[i * 4 + 1] = b.y; at.array[i * 4 + 2] = b.z; at.array[i * 4 + 3] = 1; box.array[i * 3] = (b.w ?? .5) * .5; box.array[i * 3 + 1] = (b.l ?? b.w ?? .5) * .5; box.array[i * 3 + 2] = b.yaw ?? 0; tint.array[i * 3] = r; tint.array[i * 3 + 1] = gr; tint.array[i * 3 + 2] = bl; };
  const dark = (i, b) => { const d = -Math.min(.92, b.dark ?? .6); put(i, b, d, d, d * .96); };
  const upload = (from, n) => { for (const a of all) { a.clearUpdateRanges(); a.addUpdateRange(from * a.itemSize, n * a.itemSize); a.needsUpdate = true; } };
  const api = { mesh, get count() { return fixed + pool.length; }, gain: 1,
    // A contact that moves. Change x, y, z, yaw, w, l, dark in place; remove() at the end. At most 64 at once, soldiers included.
    add(o = {}) { const b = { x: 0, y: -999, z: 0, w: .6, l: .6, yaw: 0, dark: .6, ...o }; b.remove = () => { const i = pool.indexOf(b); if (i >= 0) pool.splice(i, 1); }; pool.push(b); return b; },
    // Static contacts come from level.blobs, pools from the level's lanterns.
    set(level, lamps) {
      seen = level?.blobs; let n = MOVING; for (const b of seen ?? []) { if (n >= MAX - 160) { console.info(`ground: ${seen.length} contacts, only ${MAX - 160 - MOVING} drawn`); break; } dark(n++, b); }
      const spots = []; for (const l of lamps ?? []) { if (!/^(lantern|post|metro)$/.test(l.kind) || l.intensity <= 0) continue; const same = spots.find((s) => Math.hypot(s.x - l.position.x, s.z - l.position.z) < 1.6); if (same) { same.e += l.intensity * .5; continue; }
        let h = 0; for (const [dx, dz] of [[.7, 0], [-.7, 0], [0, .7], [0, -.7]]) { const d = ctx.physics?.rayDistance?.(v.set(l.position.x + dx, l.position.y - .05, l.position.z + dz), DOWN, 9); if (d < 9) h = Math.max(h, d); } if (h < 1.6) continue; spots.push({ x: l.position.x, y: l.position.y - .05 - h, z: l.position.z, h, e: l.intensity, c: l.color }); }
      for (const s of spots) { if (n >= MAX) break; const r = 1.5 + .8 * s.h, k = 3 * Math.min(1.2, Math.max(.45, Math.sqrt(s.e / 40))), m = Math.max(s.c.r, s.c.g, s.c.b); s.w = s.l = r * 2; put(n++, s, k * s.c.r / m, k * .92 * s.c.g / m, k * .7 * s.c.b / m); }
      fixed = n - MOVING; upload(MOVING, fixed); fresh = true; api.pools = spots.length;
    },
    update(night) {
      if (ctx.level && ctx.level.blobs !== seen) api.set(ctx.level, ctx.lighting?.lamps.list); uPool.value = night * api.gain; let n = 0;
      for (const b of pool) { if (n >= MOVING) break; dark(n++, b); }
      for (const e of ctx.enemies?.list ?? []) { if (n >= MOVING) break; if (!e.alive || e.seat || !e.mesh?.visible) continue; const p = e.position ?? e.mesh.position, b = bodies[n] ||= { w: .85, l: .85, dark: .62 }; b.x = p.x; b.y = p.y; b.z = p.z; dark(n++, b); }
      for (let i = n; i < was; i++) at.array[i * 4 + 3] = 0; const m = Math.max(n, was); was = n; if (fresh) { fresh = false; upload(0, MOVING + fixed); } else if (m) upload(0, m); const here = ctx.chase?.active ? 0 : fixed; g.instanceCount = MOVING + here; mesh.visible = n + here > 0; // the level is hidden during the drive
    },
    dispose() { g.dispose(); mesh.material.dispose(); mesh.removeFromParent(); } };
  let fresh = true; return api;
}
