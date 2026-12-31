import * as THREE from 'three';
import { CASCADES } from './patch.js';

// Besides the light volume, drops casters whose shadow (the bounding sphere swept away from the sun down to the dock floor) never enters the view.
class CascadeFrustum extends THREE.Frustum {
  constructor() { super(); this.skip = false; this.minRadius = 0; this.view = null; this.reach = 0; this.slack = 0; }
  intersectsSphere(s) {
    if (this.skip || s.radius < this.minRadius || !super.intersectsSphere(s)) return false; const V = this.view; if (!V) return true;
    const c = s.center, r = s.radius + this.slack, t = Math.max(0, (c.y + r + 7) / _d.y);
    for (let i = 0; i < 5; i++) { const n = V[i].normal, d = V[i].constant + n.dot(c); if (d < -r && d - t * n.dot(_d) < -r) return false; }
    const n = _fwd, d = n.dot(c) - n.dot(_eye) - this.reach; return !(d > r && d - t * n.dot(_d) > r);
  }
}

const TILE = [[0, 0], [1, 0], [0, 1]], _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _f = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector3(), _b = new THREE.Box3(), _d = new THREE.Vector3(), _fwd = new THREE.Vector3(), _eye = new THREE.Vector3(), _view = new THREE.Frustum(), _last = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
// Two texel-snapped cascades follow the view; the third is fixed over the whole yard. `plan` lists which cascades (bit mask) redraw on each successive frame.
class SunShadow {
  constructor() {
    this.camera = new THREE.OrthographicCamera(); this.mapSize = new THREE.Vector2(2048, 2048); this.intensity = 1; this.bias = 0; this.normalBias = 0; this.radius = 1; this.map = null; this.mapPass = null; this.autoUpdate = true; this.needsUpdate = false;
    this.bounds = new THREE.Box3(new THREE.Vector3(-52, -1, -42), new THREE.Vector3(52, 24, 42)); this.splits = [8, 27]; this.plan = [1, 2, 1, 2, 1, 4]; this.count = 0; this.mask = 7; this.dirty = true;
    this._extents = new THREE.Vector2(2, 2); this._viewports = TILE.map(([x, y]) => new THREE.Vector4(x, y, 1, 1));
    this._cams = TILE.map(() => Object.assign(new THREE.OrthographicCamera(), { isSunCascade: true })); this._frustums = TILE.map(() => new CascadeFrustum()); this._matrices = TILE.map(() => new THREE.Matrix4()); this._cascadeData = TILE.map(() => new THREE.Vector4());
    this._frustums[1].minRadius = .2; this._frustums[2].minRadius = .45; this._basis = new THREE.Matrix4(); this._inv = new THREE.Matrix4();
  }
  getFrameExtents() { return this._extents; } getViewportCount() { return CASCADES; } getViewport(i) { return this._viewports[i]; }
  getCamera(i) { return this._cams[i]; } getFrustum(i) { return this._frustums[i]; } getMatrix(i) { return this._matrices[i]; }
  invalidate() { this.dirty = true; }
  _place(i, center, radius, dir) {
    const c = this._cams[i], texel = 2 * radius / this.mapSize.x, back = 90, range = radius * 2 + back;
    _v.copy(center).applyMatrix4(this._inv); _v.x = Math.round(_v.x / texel) * texel; _v.y = Math.round(_v.y / texel) * texel; _v.z = Math.round(_v.z / texel) * texel; _v.applyMatrix4(this._basis);
    c.left = c.bottom = -radius; c.right = c.top = radius; c.near = 0; c.far = range; c.updateProjectionMatrix();
    c.quaternion.setFromRotationMatrix(this._basis); c.position.copy(_v).addScaledVector(dir, radius + back); c.updateMatrixWorld(true);
    this._frustums[i].setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    const [x, y] = TILE[i]; this._matrices[i].set(.25, 0, 0, .25 + x * .5, 0, .25, 0, .25 + y * .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this._cascadeData[i].set(texel, 1 / range, x * .5, y * .5);
  }
  updateMatrices(light, camera) {
    const dir = light.position; this._basis.lookAt(dir, ZERO, UP); this._inv.copy(this._basis).invert();
    _d.copy(dir).normalize(); camera.getWorldDirection(_f); _fwd.copy(_f); _view.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); _p.setFromMatrixPosition(camera.matrixWorld);
    // sphere around the slice [0, far] of a fixed 65-degree 16:9 frustum: constant size, so aiming never rescales shadows
    const mask = this.mask = this.dirty ? 7 : this.plan[this.count++ % this.plan.length], turn = _f.distanceTo(_last); _last.copy(_f); if (this.dirty) { this.dirty = false; this.count = 0; } for (let i = 0; i < 3; i++) this._frustums[i].skip = !(mask >> i & 1);
    for (let i = 0; i < 2; i++) { if (!(mask >> i & 1)) continue; const d = this.splits[i], k = 1.691, cz = Math.min(d, d * k * .5 + .001); this._place(i, _c.copy(_p).addScaledVector(_f, cz), Math.hypot(d - cz, d * 1.3) * .98, dir); this._frustums[i].view = _view.planes; this._frustums[i].reach = cz + d * 1.3; this._frustums[i].slack = Math.min(d, .5 + 3 * turn * d); } _eye.copy(_p);
    if (mask & 4) { this.bounds.getCenter(_c); _b.copy(this.bounds).applyMatrix4(this._inv).getSize(_s); this._place(2, _c, Math.max(_s.x, _s.y) * .5 + 1, dir); }
    if (this.map) { this.map.scissorTest = true; const n = this.mapSize.x, x = mask & 5 ? 0 : n, y = mask & 3 ? 0 : n; this.map.scissor.set(x, y, mask ? (mask & 2 ? 2 * n : n) - x : 0, mask ? (mask & 4 ? 2 * n : n) - y : 0); }
  }
  setSize(n) { if (this.mapSize.x === n) return; this.mapSize.set(n, n); this.map?.depthTexture?.dispose(); this.map?.dispose(); this.map = null; this.dirty = true; }
  dispose() { this.map?.depthTexture?.dispose(); this.map?.dispose(); }
}

export class CascadedSun extends THREE.Light {
  constructor(color, intensity) { super(color, intensity); this.isSunLight = true; this.type = 'SunLight'; this.castShadow = true; this.shadow = new SunShadow(); this.target = new THREE.Object3D(); }
}
