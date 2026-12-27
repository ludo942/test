import * as THREE from 'three';
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), mesh = new THREE.Mesh(geo); mesh.frustumCulled = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
export const pass = (fragmentShader, uniforms = {}, defines = {}, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms, defines, ...extra,
  vertexShader: 'out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: `in vec2 vUv; layout(location = 0) out vec4 o;\n${fragmentShader}` });
export function blit(renderer, material, target) { mesh.material = material; const a = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.autoClear = a; }
// The same triangle for drawing inside another scene, before everything else in it.
export const screen = new THREE.Mesh(geo); screen.frustumCulled = false; screen.renderOrder = -1e9; screen.name = 'backdrop';
export const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o });
