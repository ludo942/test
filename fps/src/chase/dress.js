import * as THREE from 'three';

// Clothes of the men in and on vehicles. At speed and thirty to eighty pixels tall their field dress turns to speckle, so it gives way to large plain areas:
// dark jacket, lighter sleeves, a grey helmet with a red stripe and a dark visor for riders, or a face between scarf and red cap, and a rifle drawn thicker and paler than life.
// Everything is placed by rest pose: front toward -Z, head above HEAD, the rifle parked beyond GUN on the left.
const HEAD = '1.605', GUN = '.55', FULL = [3.5, 7], STOUT = '.009', DOME = '.022', DASH = '.55, .78, .95';   // FULL: metres between which the plain dress takes over. STOUT, DOME: metres added all round to the rifle and to a rider's helmet. DASH: light of the instruments on the driver
const LOOK = { rider: [1, 0], crew: [0, 0], driver: [0, 1] };                  // helmet, instrument light
export function createDress() {
  const made = new Map();
  return {
    get(m, who) {
      let set = made.get(m); if (!set) made.set(m, set = {}); if (set[who]) return set[who];
      const keep = m.userData; m.userData = {}; const c = set[who] = m.clone(); m.userData = keep; c.userData = {}; c.defines = { ...m.defines }; const prev = m.onBeforeCompile, was = m.customProgramCacheKey.call(m), look = { value: new THREE.Vector2(...LOOK[who]) };
      c.onBeforeCompile = function (s, r) {
        prev.call(this, s, r); Object.assign(s.uniforms, { uFade: { value: 1 }, uLook: look });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec2 uLook;').replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = position; if (position.x > ${GUN} && position.z < -.28) transformed += normal * ${STOUT}; else if (position.y > ${HEAD}) transformed += normal * ${DOME} * uLook.x;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec2 uLook;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 q = vRest, was = diffuseColor.rgb, wide = texture2D(map, vMapUv, 4.).rgb; float plain = smoothstep(${FULL[0].toFixed(1)}, ${FULL[1].toFixed(1)}, vViewPosition.z), rough = .85; vec3 to;
 float red = smoothstep(.03, .10, wide.r - max(wide.g, wide.b) * 1.5);
 if (q.x > ${GUN} && q.z < -.28) { to = mix(vec3(.24, .25, .27), vec3(.20, .12, .06), step(-.46, q.z)); rough = .5; }
 else if (q.y > ${HEAD}) { float front = smoothstep(-.085, -.115, q.z), slot = front * smoothstep(1.660, 1.668, q.y) * smoothstep(1.762, 1.752, q.y);
   float crown = smoothstep(1.775, 1.785, q.y); vec3 helmet = mix(mix(vec3(.17, .17, .165), vec3(.17, .021, .016), smoothstep(.030, .024, abs(q.x))), vec3(.008, .010, .014), slot), man = mix(mix(vec3(.026, .028, .032), vec3(.17, .021, .016), crown), vec3(.24, .14, .095), front * smoothstep(1.664, 1.670, q.y) * smoothstep(1.772, 1.766, q.y)); to = mix(man, helmet, uLook.x); rough = mix(.8, mix(.35, .08, slot), uLook.x); }
 else if (q.y > .97) { float sleeve = smoothstep(.185, .21, abs(q.x)), glove = smoothstep(.60, .62, abs(q.x)); to = mix(vec3(.020, .021, .025), vec3(.052, .055, .064), sleeve); to = mix(to, vec3(.018), glove); to = mix(to, wide * 1.2, red * .7); }
 else to = mix(vec3(.026, .030, .040), vec3(.012), smoothstep(.17, .14, q.y));
 diffuseColor.rgb = mix(was, to * (.8 + .2 * smoothstep(0., .08, dot(wide, vec3(.333)))), plain); roughnessFactor = mix(roughnessFactor, rough, plain); metalnessFactor *= 1. - plain; normal = normalize(mix(normal, nonPerturbedNormal, plain * .7));
 totalEmissiveRadiance += (diffuseColor.rgb + .012) * vec3(${DASH}) * uLook.y * pow(max(0., dot(normal, vec3(.12, -.42, .90))), 1.5); }`);
      };
      c.customProgramCacheKey = () => `${was}|crew`; return c;
    },
    dispose() { for (const set of made.values()) for (const k in set) set[k].dispose(); made.clear(); },
  };
}
