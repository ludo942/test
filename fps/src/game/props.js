import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colors } from '../ui/settings.js';
import { zoneColor } from '../ui/radar.js';
// The marked berth: a ring on the deck and a low curtain of light, tinted by who holds it.
export function createZone(ctx, radius) {
  const col = { value: new THREE.Color(colors.amber) }, time = { value: 0 }, g = new THREE.Group(); g.visible = false; ctx.scene.add(g);
  const mat = (frag) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: col, t: time }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform vec3 c; uniform float t; void main(){ ${frag} }` });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1.5, 72, 1, true), mat('float a=pow(1.-u.y,2.6)*.42; float dash=step(.5,fract(u.x*36.)); a+=dash*smoothstep(.10,.0,u.y)*.9; a*=.85+.15*sin(t*2.); gl_FragColor=vec4(c*a*1.5,1.);')); wall.position.y = .78;
  const floor = new THREE.Mesh(new THREE.RingGeometry(radius - .55, radius, 96, 1), mat('gl_FragColor=vec4(c*.35,1.);')); floor.rotation.x = -Math.PI / 2; floor.position.y = .035; floor.renderOrder = 2; g.add(wall, floor); const target = new THREE.Color();
  return { group: g, place(p) { g.position.copy(p); g.visible = true; }, hide() { g.visible = false; }, update(dt, state) { if (!g.visible) return; time.value += dt; target.set(zoneColor(state)); col.value.lerp(target, 1 - Math.exp(-6 * dt)); } };
}
// Supply case: ribbed polymer shell, steel latches and corner guards, one amber strip so it reads at dusk.
export function createCrate(ctx) {
  const g = new THREE.Group(); g.visible = false; const box = (w, h, d, x, y, z, r = .02) => { const b = new RoundedBoxGeometry(w, h, d, 2, r); b.translate(x, y, z); return b; };
  const shell = [box(1.16, .4, .66, 0, .24, 0, .035), box(1.2, .2, .7, 0, .56, 0, .04)], steel = [box(1.21, .035, .71, 0, .45, 0, .01)], lamp = [];
  for (const x of [-.44, -.22, 0, .22, .44]) { shell.push(box(.06, .34, .7, x, .24, 0, .012)); shell.push(box(.07, .05, .6, x, .67, 0, .012)); }
  for (const x of [-.33, .33]) { steel.push(box(.09, .16, .03, x, .46, .36, .008), box(.05, .05, .05, x, .43, .375, .008)); }
  for (const x of [-.585, .585]) for (const z of [-.335, .335]) steel.push(box(.07, .5, .07, x, .28, z, .012)); for (const x of [-.62, .62]) steel.push(box(.03, .04, .3, x, .38, 0, .01), box(.05, .1, .03, x, .35, .14, .008), box(.05, .1, .03, x, .35, -.14, .008));
  lamp.push(box(.36, .022, .012, 0, .575, .352, .004), box(.36, .022, .012, 0, .575, -.352, .004)); for (const x of [-.4, .4]) for (const z of [-.24, .24]) shell.push(box(.16, .08, .1, x, .03, z, .01));
  const add = (parts, m) => { const q = new THREE.Mesh(mergeGeometries(parts), m); q.castShadow = q.receiveShadow = true; g.add(q); parts.forEach((p) => p.dispose()); };
  add(shell, new THREE.MeshStandardMaterial({ color: 0x3b4238, roughness: .62, metalness: .05 })); add(steel, new THREE.MeshStandardMaterial({ color: 0x5b5f61, roughness: .42, metalness: .85 })); add(lamp, new THREE.MeshStandardMaterial({ color: 0x100a02, emissive: 0xffa42e, emissiveIntensity: 5 })); ctx.scene.add(g);
  const c = { group: g, position: g.position, ready: false, fall: 0, floor: 0, show(p, yaw) { c.floor = p.y; g.position.copy(p); g.position.y += 5; g.rotation.y = yaw; c.fall = 0; g.visible = true; c.ready = true; }, hide() { g.visible = c.ready = false; },
    update(dt) { if (!g.visible || g.position.y <= c.floor) return; c.fall += 16 * dt; g.position.y -= c.fall * dt; if (g.position.y <= c.floor) { g.position.y = c.floor; if (c.fall > 2) { ctx.audio.play('crate_land', { position: g.position }); if (c.fall > 4) { c.fall = -c.fall * .16; g.position.y += .001; } } } } };
  return c;
}
