import * as THREE from 'three';
// Speed made visible around a fast camera: air streaks everywhere and spray skimming the wet road. One draw, hidden at rest.
export function createMotion(ctx) {
  const N = ctx.settings.quality === 'low' ? 110 : 220, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const s = new Float32Array(N * 4); let x = 7; const r = () => ((x = Math.imul(x, 48271) >>> 0) % 65521) / 65521; for (let i = 0; i < N * 4; i++) s[i] = r(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = N;
  const u = { uGo: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uAmt: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color(.55, .60, .72) } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`attribute vec4 seed; uniform vec3 uGo, uVel, uEye; uniform vec4 uAmt; varying float a; varying vec2 q;
      void main() { bool wet = seed.w < 0.55; vec3 B = wet ? vec3( 16.0, 1.4, 30.0 ) : vec3( 14.0, 7.0, 34.0 ), k = seed.xyz * B, o = vec3( uEye.x, wet ? uAmt.z + 0.75 : uEye.y, uEye.z ); vec3 p = mod( k + uGo * ( 0.8 + 0.4 * seed.w ) - o, B ) - 0.5 * B + o; if ( wet ) p.y = uAmt.z + 0.06 + seed.y * seed.y * 1.3;
        float sp = length( uVel ); vec3 d = uVel / max( sp, 0.01 ), e = p - uEye; vec3 side = normalize( cross( d, e ) + 1e-4 ); float near = smoothstep( 1.2, 3.2, length( e ) ), edge = 1.0 - smoothstep( 0.3, 0.5, max( abs( p.x - o.x ) / B.x, abs( p.z - o.z ) / B.z ) );
        float len = sp * ( wet ? 0.030 : 0.022 ) + 0.03, w = wet ? 0.010 + 0.035 * seed.x * seed.x : 0.004; a = near * edge * ( wet ? uAmt.y * 0.20 : uAmt.x * 0.22 ) * ( 0.4 + 0.6 * seed.z ); q = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4( p + d * len * ( position.y - 0.5 ) + side * position.x * w, 1.0 ); }`,
    fragmentShader: 'uniform vec3 uTint; varying float a; varying vec2 q; void main() { float k = a * ( 1.0 - q.x * q.x ) * q.y * ( 1.0 - q.y ) * 4.0; gl_FragColor = vec4( uTint * k, k * 0.6 ); }' }));
  mesh.frustumCulled = false; mesh.renderOrder = 41; mesh.visible = false; mesh.name = 'speed-lines'; ctx.scene.add(mesh);
  return { mesh, update(dt, c) { mesh.visible = c.speed > .01 || c.spray > .01; if (!mesh.visible) return; u.uGo.value.addScaledVector(c.velocity, dt); u.uVel.value.copy(c.velocity); u.uAmt.value.set(c.speed, c.spray, c.ground, 0); u.uEye.value.setFromMatrixPosition(ctx.camera.matrixWorld); } };
}
