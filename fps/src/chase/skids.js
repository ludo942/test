import * as THREE from 'three';

// Rubber left on the road by wheels that slide: one instanced strip of quads, the oldest overwritten first.
const CAP = 72, STEP = 1.5, WIDTH = .24, LIFT = .016;                       // pieces kept, metres per piece, width, height over the road
export function createSkids(root) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'varying vec2 q; varying float s; void main() { q = uv; s = instanceMatrix[3].x + instanceMatrix[3].z; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; varying float s; void main() { float x = abs(q.x * 2. - 1.), rib = .72 + .28 * sin(q.x * 25.), worn = .75 + .25 * sin(q.y * 9. + s * 3.); gl_FragColor = vec4(vec3(.004), (1. - smoothstep(.7, 1., x)) * rib * worn * .78); }' });
  const m = new THREE.InstancedMesh(geo, mat, CAP), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); let at = 0, n = 0;
  m.name = 'chase_skids'; m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.moving = true; m.renderOrder = -1; root.add(m);
  return {
    // `from` holds the last point of this wheel (x, z, set) and is moved on as pieces are laid.
    lay(from, x, z, wide = 1) {
      if (!from.set) { from.x = x; from.z = z; from.set = true; return; } const dx = x - from.x, dz = z - from.z, l = Math.hypot(dx, dz); if (l < STEP) return;
      if (l < 9) { P.set((x + from.x) / 2, LIFT, (z + from.z) / 2); M.compose(P, Q.setFromAxisAngle(Y, Math.atan2(dx, dz)), S.set(WIDTH * wide, 1, l + .04)); m.setMatrixAt(at, M); at = (at + 1) % CAP; n = Math.min(CAP, n + 1); m.count = n; m.visible = true; m.instanceMatrix.needsUpdate = true; }
      from.x = x; from.z = z;
    },
    clear() { at = n = m.count = 0; m.visible = false; }, dispose() { mat.dispose(); },
  };
}
