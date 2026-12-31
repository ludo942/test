import * as THREE from 'three';

// Clothes of the men in and on vehicles. At speed and thirty to eighty pixels tall their field dress turns to speckle, so it gives way to large plain areas:
// dark jacket, a grey helmet with a red stripe and a dark visor for riders, a black balaclava with a slot for the eyes and a dull red knitted cap for the crews, and a rifle drawn longer, thicker and paler than life.
// Everything is placed by rest pose: front toward -Z, head above HEAD, the rifle parked beyond GUN on the left.
const HEAD = '1.605', GUN = '.55', FULL = [3.5, 7], STOUT = '.012', DOME = '.022', BROAD = '.026', LONG = '1.28', RIM = '.28', DASH = '.55, .78, .95';   // FULL: metres between which the plain dress takes over. STOUT, DOME, BROAD: metres added all round to the rifle, to a rider's helmet and to the shoulders. LONG: the barrel, times its length. RIM: light on the edges, cool from the sky and warm from the lamps. DASH: light of the instruments on the driver
const LOOK = { rider: [1, 0], crew: [0, 0], driver: [0, 1] };                  // helmet, instrument light
export function createDress() {
  const made = new Map();
  return {
    get(m, who) {
      let set = made.get(m); if (!set) made.set(m, set = {}); if (set[who]) return set[who];
      const keep = m.userData; m.userData = {}; const c = set[who] = m.clone(); m.userData = keep; c.userData = {}; c.defines = { ...m.defines };
      const prev = m.onBeforeCompile, was = m.customProgramCacheKey.call(m), look = { value: new THREE.Vector2(...LOOK[who]) };
      c.onBeforeCompile = function (s, r) {
        prev.call(this, s, r); Object.assign(s.uniforms, { uFade: { value: 1 }, uLook: look });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec2 uLook;').replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = position; if (position.x > ${GUN} && position.z < -.28) { transformed += normal * ${STOUT}; transformed.z += min(0., position.z + .62) * (${LONG} - 1.); } else if (position.y > 1.28 && position.y < 1.52) transformed += normal * ${BROAD} * smoothstep(.12, .2, abs(position.x)) * smoothstep(.42, .3, abs(position.x)); else if (position.y > ${HEAD}) transformed += normal * ${DOME} * (.45 + .55 * uLook.x);`);
        // The renderer lights soldiers up to lift them off a dark street, which turned these men beige: they take the light of their car instead, and the outline below does that work.
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#undef BT_MOVING\n#undef BT_BODY\n#include <common>\nvarying vec3 vRest; uniform vec2 uLook;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 q = vRest, was = diffuseColor.rgb, wide = texture2D(map, vMapUv, 4.).rgb; float plain = smoothstep(${FULL[0].toFixed(1)}, ${FULL[1].toFixed(1)}, vViewPosition.z), rough = .85; vec3 to;
 float red = smoothstep(.03, .10, wide.r - max(wide.g, wide.b) * 1.5);
 if (q.x > ${GUN} && q.z < -.28) { to = mix(vec3(.25, .27, .30), vec3(.24, .12, .05), step(-.46, q.z)); rough = .5; }
 else if (q.y > ${HEAD}) { float front = smoothstep(-.085, -.115, q.z), slot = front * smoothstep(1.660, 1.668, q.y) * smoothstep(1.762, 1.752, q.y);
   float crown = smoothstep(1.792, 1.800, q.y + q.z * .12); vec3 helmet = mix(mix(vec3(.17, .17, .165), vec3(.17, .021, .016), smoothstep(.030, .024, abs(q.x))), vec3(.008, .010, .014), slot);
   vec3 man = mix(mix(vec3(.010, .011, .014), vec3(.17, .016, .013) * (.75 + .25 * sin(atan(q.x, q.z + .02) * 34.)), crown), vec3(.38, .225, .155), front * smoothstep(1.700, 1.705, q.y) * smoothstep(1.742, 1.737, q.y)); to = mix(man, helmet, uLook.x); rough = mix(.8, mix(.35, .08, slot), uLook.x); }
 else if (q.y > .97) { float sleeve = smoothstep(.185, .21, abs(q.x)), glove = smoothstep(.60, .62, abs(q.x)); to = mix(mix(vec3(.022, .024, .030), vec3(.020, .021, .025), uLook.x), mix(vec3(.046, .053, .068), vec3(.052, .055, .064), uLook.x), sleeve); to = mix(to, mix(vec3(.004), vec3(.018), uLook.x), glove); to = mix(to, wide * 1.2, red * .7); }
 else to = mix(vec3(.026, .030, .040), vec3(.012), smoothstep(.17, .14, q.y));
 diffuseColor.rgb = mix(was, to * (.8 + .2 * smoothstep(0., .08, dot(wide, vec3(.333)))), plain); roughnessFactor = mix(roughnessFactor, rough, plain); metalnessFactor *= 1. - plain; normal = normalize(mix(normal, nonPerturbedNormal, plain * .7));
 { float e = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.5) * plain * (1. - uLook.y); totalEmissiveRadiance += mix(vec3(.16, .25, .42), vec3(.55, .33, .17), smoothstep(-.4, .5, normal.y)) * e * ${RIM}; }
 totalEmissiveRadiance += (diffuseColor.rgb + .012) * vec3(${DASH}) * uLook.y * pow(max(0., dot(normal, vec3(.12, -.42, .90))), 1.5); }`);
      };
      c.customProgramCacheKey = () => `${was}|crew`; return c;
    },
    dispose() { for (const set of made.values()) for (const k in set) set[k].dispose(); made.clear(); },
  };
}
