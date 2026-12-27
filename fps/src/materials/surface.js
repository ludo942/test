import * as THREE from 'three';
// One injection shared by every surface. Program variants come only from: BT_WORLD, BT_TRI, BT_STOCH, BT_CELL, BT_WET, BT_WEATHER, BT_WEAR, BT_LOW and one BT_KIND_*.
const VPARS = `
varying vec3 vBtP, vBtW, vBtNl, vBtNw; varying vec2 vBtUv;
#ifdef BT_WORLD
uniform float btAnchor;
#endif
`;
// Projection space is world space turned into the object's own axes: neighbouring pieces line up, turned crates keep their grain.
const VMAIN = `
{ mat4 btM = modelMatrix;
#ifdef USE_BATCHING
  btM = btM * batchingMatrix;
#endif
#ifdef USE_INSTANCING
  btM = btM * instanceMatrix;
#endif
  vec3 btS = vec3(length(btM[0].xyz), length(btM[1].xyz), length(btM[2].xyz)); mat3 btR = mat3(btM[0].xyz/btS.x, btM[1].xyz/btS.y, btM[2].xyz/btS.z);
  vBtW = (btM * vec4(transformed, 1.)).xyz; vBtNl = normalize(objectNormal / btS); vBtNw = btR * vBtNl; vBtUv = uv;
#ifdef BT_WORLD
  vBtP = transformed * btS + btAnchor * (btM[3].xyz * btR);
#else
  vBtP = vBtW;
#endif
}
`;
const FPARS = `
varying vec3 vBtP, vBtW, vBtNl, vBtNw; varying vec2 vBtUv;
uniform sampler2D btA, btN, btNoise, btDetail; uniform vec3 btTint, btLift; uniform vec4 btS, btD, btG, btX; uniform float btWetness, btTime;
#ifdef BT_VTINT
#define BT_TINT ( btTint * vColor.rgb * vColor.rgb )
#else
#define BT_TINT btTint
#endif
struct BtS { vec4 a; vec3 n; float r; float ao; };
vec3 btUnpack(vec2 e, float k){ vec2 q = (e * 2. - 1.) * k; return vec3(q, sqrt(max(.05, 1. - dot(q, q)))); }
vec3 btFrame(vec3 N, vec3 px, vec3 py, vec2 dx, vec2 dy, vec3 n){
  vec3 a = cross(py, N), b = cross(N, px), T = a * dx.x + b * dy.x, B = a * dx.y + b * dy.y; float d = max(dot(T, T), dot(B, B)); float s = d == 0. ? 0. : inversesqrt(d);
  return normalize(T * (s * n.x) + B * (s * n.y) + N * n.z);
}
BtS btFetch(vec2 uv, vec2 dx, vec2 dy, float fade){
  BtS s; vec2 q = uv * btS.x;
#ifdef BT_CELL
  { vec2 c = floor(q * btS.zw); vec2 r = fract(sin(vec2(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.14)))) * 4375.85); q += floor(r * btS.zw) / btS.zw; }
#endif
#ifdef BT_LOW
  dx *= .8; dy *= .8; // drawn below screen size and accumulated over jittered frames: read the finer mip the enlarged picture can show
#endif
  vec2 qx = dx * btS.x, qy = dy * btS.x; vec4 a, b;
#if defined(BT_STOCH) && !defined(BT_LOW)
  float k = texture2D(btNoise, uv * .043).x * 9. + texture2D(btNoise, uv * .17).y * 1.5, i = floor(k), f = k - i;
  vec2 oa = sin(vec2(3., 7.) * (i + 1.7)) * 1.7, ob = sin(vec2(3., 7.) * (i + 2.7)) * 1.7;
  if (btS.z > 0.) { oa = floor(oa * btS.zw) / btS.zw; ob = floor(ob * btS.zw) / btS.zw; }
  vec4 a0 = textureGrad(btA, q + oa, qx, qy), a1 = textureGrad(btA, q + ob, qx, qy); float w = smoothstep(.3, .7, f + .35 * (a1.a - a0.a));
  a = mix(a0, a1, w); b = mix(textureGrad(btN, q + oa, qx, qy), textureGrad(btN, q + ob, qx, qy), w);
#else
  a = textureGrad(btA, q, qx, qy); b = textureGrad(btN, q, qx, qy);
#endif
  s.a = a; s.n = btUnpack(b.xy, btS.y); s.r = b.z; s.ao = b.w;
#ifdef BT_FINE
  if (fade > 0.) { vec2 e = uv.yx * btD.x; vec4 f = textureGrad(btDetailN, e, dx.yx * btD.x, dy.yx * btD.x); float m = f.z - .75; s.a.rgb *= 1. + m * btD.z * fade * 2.; s.r += m * btD.z * fade * .5; s.n.xy += (f.yx * 2. - 1.) * btD.y * fade; }
#elif !defined(BT_LOW) || defined(BT_NEAR)
  if (fade > 0.) { vec2 e = uv * btD.x; float m = textureGrad(btDetail, e, dx * btD.x, dy * btD.x).r - .5; s.a.rgb *= 1. + m * btD.z * fade * 1.6; s.r += m * btD.z * fade * .3; s.n.xy += (textureGrad(btDetailN, e, dx * btD.x, dy * btD.x).xy * 2. - 1.) * btD.y * fade; }
#endif
  return s;
}
`;
const FMAP = `
#ifdef FLAT_SHADED
  vec3 btN0 = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
#else
  vec3 btN0 = normalize(vNormal);
  #ifdef DOUBLE_SIDED
  btN0 *= gl_FrontFacing ? 1. : -1.;
  #endif
#endif
vec3 btPx = dFdx(-vViewPosition), btPy = dFdy(-vViewPosition); float btDist = length(vViewPosition), btFade = 1. - smoothstep(5., 16., btDist);
BtS bt; vec3 btNv; vec2 btUV;
#ifdef BT_WORLD
{ vec3 wx = dFdx(vBtP), wy = dFdy(vBtP), an = abs(normalize(vBtNl));
  #ifdef BT_TRI
  vec3 w = pow(an, vec3(6.)); w /= w.x + w.y + w.z; bt = BtS(vec4(0), vec3(0), 0., 0.); btNv = vec3(0);
  if (w.x > .02) { BtS s = btFetch(vBtP.zy, wx.zy, wy.zy, btFade); bt.a += s.a * w.x; bt.r += s.r * w.x; bt.ao += s.ao * w.x; btNv += w.x * btFrame(btN0, btPx, btPy, wx.zy, wy.zy, s.n); }
  if (w.y > .02) { BtS s = btFetch(vBtP.xz, wx.xz, wy.xz, btFade); bt.a += s.a * w.y; bt.r += s.r * w.y; bt.ao += s.ao * w.y; btNv += w.y * btFrame(btN0, btPx, btPy, wx.xz, wy.xz, s.n); }
  if (w.z > .02) { BtS s = btFetch(vBtP.xy, wx.xy, wy.xy, btFade); bt.a += s.a * w.z; bt.r += s.r * w.z; bt.ao += s.ao * w.z; btNv += w.z * btFrame(btN0, btPx, btPy, wx.xy, wy.xy, s.n); }
  float btW = w.x * step(.02, w.x) + w.y * step(.02, w.y) + w.z * step(.02, w.z); bt.a /= btW; bt.r /= btW; bt.ao /= btW; btNv = normalize(btNv); btUV = vBtP.xy;
  #else
  vec2 u, ux, uy; if (an.y > max(an.x, an.z)) { u = vBtP.xz; ux = wx.xz; uy = wy.xz; } else if (an.x > an.z) { u = vBtP.zy; ux = wx.zy; uy = wy.zy; } else { u = vBtP.xy; ux = wx.xy; uy = wy.xy; }
  if (btX.w > .5) { u = u.yx; ux = ux.yx; uy = uy.yx; }
  bt = btFetch(u, ux, uy, btFade); btNv = btFrame(btN0, btPx, btPy, ux, uy, bt.n); btUV = u;
  #endif
}
#else
{ vec2 u = vBtUv; if (btX.w > .5) u = u.yx; vec2 ux = dFdx(u), uy = dFdy(u); bt = btFetch(u, ux, uy, btFade); btNv = btFrame(btN0, btPx, btPy, ux, uy, bt.n); btUV = u; }
#endif
float btRough = bt.r, btMetal = 0., btAo = bt.ao; vec3 btCol = bt.a.rgb;
#ifdef BT_KIND_METAL
  btMetal = bt.a.a;
#endif
#ifdef BT_KIND_PAINT
  btCol += BT_TINT * bt.a.a;
#endif
#if defined(BT_KIND_TINT) || defined(BT_DECAL) || (defined(BT_KIND_MINERAL) && defined(BT_VTINT))
  btCol *= BT_TINT;
#endif
#ifdef BT_WEATHER
{ vec3 nw = normalize(vBtNw), w = vBtW; float up = nw.y, vert = 1. - smoothstep(.25, .6, abs(up)), hc = abs(nw.x) > abs(nw.z) ? w.z : w.x; vec2 pl = vert > .5 ? vec2(hc, w.y) : w.xz;
  vec4 n0 = texture2D(btNoise, pl * .031 + w.y * .013), n1 = texture2D(btNoise, pl * .19 + .37);
  float mc = (n0.r - .5) * 1.3 + (n1.g - .5) * .7; btCol *= 1. + mc * btG.z; btCol *= mix(vec3(1.), vec3(1.05, 1., .92), clamp((n0.g - .5) * 3., -1., 1.) * btG.z); btRough += mc * -.12 * btG.z;
  float keep = 1. - btMetal * .35;
  #ifdef BT_WEAR
  { vec3 cx = dFdx(vBtNl), cy = dFdy(vBtNl); float cv = sqrt((dot(cx, cx) + dot(cy, cy)) / max(dot(dFdx(vBtW), dFdx(vBtW)) + dot(dFdy(vBtW), dFdy(vBtW)), 1e-9)); float ed = smoothstep(9., 45., cv) * btX.y; vec4 nn = texture2D(btNoise, btUV * .9), n2 = texture2D(btNoise, btUV * 3.7); float e = smoothstep(.52, .60, ed * .55 + (nn.b - .5) * .6 + (n2.r - .5) * .55); e *= step(.01, ed);
    #if defined(BT_KIND_PAINT) || defined(BT_KIND_METAL)
    float st = smoothstep(.45, .62, n2.g); vec3 wc = mix(vec3(.16, .06, .025), vec3(.48, .47, .45), st); btCol = mix(btCol, wc, e * .9); btMetal = mix(btMetal, st, e); btRough = mix(btRough, mix(.85, .38, st), e);
    #else
    btCol = mix(btCol, btCol * 1.35 + .03, e * .8); btRough = mix(btRough, .92, e);
    #endif
  }
  #endif
  if (vert > .01) {
    float st = texture2D(btNoise, vec2(hc * .31, w.y * .045 + hc * .02)).a, st2 = texture2D(btNoise, vec2(hc * .11 + .4, w.y * .021)).a; float s = smoothstep(.48, .86, st * .6 + st2 * .5) * btG.w * vert; btCol *= mix(vec3(1.), vec3(.42, .37, .31), s); btRough = mix(btRough, .84, s * .5); btMetal *= 1. - s * .4;
    float gh = max(btX.x, .01), y = w.y - btX.z; float g = 1. - smoothstep(0., gh, y - (n1.r - .5) * gh * 1.1 - (n1.b - .5) * gh * .5); g = g * g * btG.x * vert * step(-.5, y); g = max(g, (1. - smoothstep(.0, .09, y + (n1.b - .5) * .06)) * step(-.5, y) * btG.x * vert * 1.1);
    
    #ifdef BT_KIND_PAINT
    { float rb = smoothstep(.62, .80, n1.b * .55 + texture2D(btNoise, pl * .8).g * .45 + .34 * (1. - smoothstep(.0, .55, y)) + (texture2D(btNoise, pl * 3.1).b - .5) * .3) * btX.y * step(-.05, y) * step(y, 2.) * step(.01, btG.x); btCol = mix(btCol, mix(vec3(.045, .02, .012), vec3(.20, .075, .028), n1.r), rb * .9); btRough = mix(btRough, .9, rb); }
    #endif
    vec3 dc = vec3(.055, .042, .030); btCol = mix(btCol, dc * (.7 + .6 * n1.b), min(g, .92)); btRough = mix(btRough, .93, g); btMetal *= 1. - g;
  }
  if (up > .5) { float d = smoothstep(.45, .8, n1.r * .6 + n0.g * .5) * btG.x * .55; btCol = mix(btCol, vec3(.13, .108, .082), d * .5 * keep); btRough = mix(btRough, .9, d * .6); btMetal *= 1. - d * .5; }
  float dm = btWetness * btG.y * (up > .3 ? smoothstep(.30, .72, n0.r + (n1.g - .5) * .35) : (1. - smoothstep(.0, .9, w.y - btX.z + (n1.r - .5) * .9)) * vert * .8 * step(-.5, w.y - btX.z));
  #ifdef BT_ROAD
  // sealed cracks: smooth bitumen lines that wander where two noise fields cross their middle value
  { vec4 q = texture2D(btNoise, w.xz * .037 + .13), q2 = texture2D(btNoise, w.xz * .41); float ln = abs(q.g + (q2.r - .5) * .05 - .5), lw = max(fwidth(ln), .0016), tar = (1. - smoothstep(.0016, .0016 + lw, ln)) * smoothstep(.40, .50, q.r); btCol = mix(btCol, vec3(.010), tar * .85); btRough = mix(btRough, .8, tar); btNv = normalize(mix(btNv, btN0, tar)); }
  #endif
  #ifdef BT_WET
  if (up > .6) {
    float bs = texture2D(btNoise, w.xz * .017 + .21).r * .62 + texture2D(btNoise, w.xz * .063).g * .30 + n1.r * .08; float dp = (bs - (1. - btD.w)) * 2.6 + (.42 - bt.a.a) * .16;
    #ifdef BT_ROAD
    dp += (texture2D(btNoise, w.xz * .47).b - .5) * .30 + (.5 - bt.a.a) * .34;
    #elif defined(BT_FINE)
    dp += (texture2D(btNoise, w.xz * .47).b - .5) * .30;
    #endif
    dp *= smoothstep(.0, .25, btWetness);
    float fw = clamp(fwidth(dp), .004, .25), pud = smoothstep(-fw * .5, fw * .5 + .004, dp - .02), soak = smoothstep(-.42, .0, dp + (n1.b - .5) * .12); dm = max(dm, soak);
    #ifdef BT_FINE
    // night streets: the soaked film is near black and tight, the drying crown of the road dull; no pale sheen in between
    { float pat = texture2D(btNoise, w.xz * .11 + .37).g, film = clamp(dm * smoothstep(.30, .62, pat * .7 + dm * .3), 0., 1.); btCol *= mix(.52, .24, dm) * (.8 + .4 * pat); btRough = mix(btRough, mix(.40, .34, film) + .3 * btRough * btRough, dm * .85); }
    #else
    btCol *= mix(1., .42, dm); btRough = mix(btRough, .34 + .3 * btRough * btRough, dm * .85);
    #endif
    float deep = smoothstep(.0, .3, dp); btCol *= mix(1., mix(.75, .35, deep), pud); btCol = mix(btCol, vec3(.030, .026, .020), pud * deep * .55);
    vec2 rp = (texture2D(btNoiseN, w.xz * .35 + btTime * vec2(.013, .008)).xy + texture2D(btNoiseN, w.zx * .22 - btTime * vec2(.007, .011)).xy - 1.) * .05;
    vec3 fl = normalize(btN0 + (viewMatrix * vec4(rp.x, 0., rp.y, 0.)).xyz); btNv = normalize(mix(btNv, fl, max(pud, soak * .25))); btRough = mix(btRough, .08, pud); btAo = mix(btAo, 1., pud); btMetal *= 1. - pud;
  } else
  #endif
  {
    #ifdef BT_ROAD
    btCol *= .38 + .34 * texture2D(btNoise, w.xz * .11 + .37).g; btRough = max(btRough, .7);
    #endif
    btCol *= mix(1., .55, dm * (1. - btMetal)); btRough = mix(btRough, btRough * .62, dm); }
}
#endif
#ifdef BT_KIND_GLASS
  { float cov = bt.a.a; if (cov < .012) discard; vec3 V = normalize(vViewPosition); float nv = abs(dot(btNv, V)), F = .06 + .94 * pow(1. - nv, 5.); diffuseColor.a = clamp(max(cov, F), 0., 1.); btCol *= cov / diffuseColor.a; btRough = max(btRough, .04); btSpec = 1. / diffuseColor.a; }
#endif
#ifdef BT_DECAL
  diffuseColor.a *= clamp(bt.a.a, 0., 1.);
#endif
diffuseColor.rgb *= clamp(btCol, vec3(.003), vec3(.92));
`;
const FNORMAL = `
normal = btNv;
{ vec3 vx = dFdx(normal), vy = dFdy(normal); float k = min(.5 * (dot(vx, vx) + dot(vy, vy)), .12); roughnessFactor = sqrt(sqrt(clamp(pow(roughnessFactor, 4.) + k * k * .9 + k * .10 * roughnessFactor * roughnessFactor, 0., 1.))); }
`;
const FAO = `
{ float btDiff = btAo; reflectedLight.indirectDiffuse *= btDiff; reflectedLight.directDiffuse *= mix(1., btDiff, .45); reflectedLight.directSpecular *= mix(1., btDiff, .6);
#ifdef STANDARD
  float btNV = saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectSpecular *= saturate(pow(btNV + btAo, exp2(-16. * material.roughness - 1.)) - 1. + btAo);
#endif
#ifdef BT_KIND_GLASS
  reflectedLight.directSpecular *= btSpec; reflectedLight.indirectSpecular *= btSpec;
#endif
}
`;
export function injectSurface(m, u) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VPARS}`).replace('#include <project_vertex>', `#include <project_vertex>\n${VMAIN}`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\nuniform sampler2D btDetailN, btNoiseN;\n${FPARS}`)
      .replace('#include <color_fragment>', '#ifndef BT_VTINT\n#include <color_fragment>\n#endif').replace('#include <map_fragment>', `float btSpec = 1.;\n${FMAP}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * clamp(btRough, .03, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(btMetal, 0., 1.);').replace('#include <normal_fragment_maps>', FNORMAL).replace('#include <aomap_fragment>', FAO);
    if (m.defines.BT_FINE !== undefined && (m.defines.BT_WET ?? m.defines.BT_ROAD) !== undefined) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color *= vec3(.27, .23, .19);').replace('getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX )', 'mix(.38, 1., getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ))')); // the moon only grazes a wet street: the lamps carry it, and a roof's shadow draws no line across the square
  };
  m.customProgramCacheKey = () => 'bt-surface';
  return m;
}
export function injectWater(m, u) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBtW;').replace('#include <project_vertex>', '#include <project_vertex>\nvBtW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBtW; uniform sampler2D btNoise, btNoiseN; uniform float btTime;')
      .replace('#include <normal_fragment_maps>', `{ vec2 p = vBtW.xz; float t = btTime, fd = exp(-length(vViewPosition) * .012); vec2 n = (texture2D(btNoiseN, p * .045 + t * vec2(.006, .004)).xy - .5) * 1.1 + (texture2D(btNoiseN, p.yx * .13 - t * vec2(.011, .016)).xy - .5) * .9 + (texture2D(btNoiseN, p * .47 + t * vec2(-.035, .028)).xy - .5) * .55 * fd; n *= .32;
        normal = normalize((viewMatrix * vec4(n.x, 1., n.y, 0.)).xyz); roughnessFactor = mix(.16, .05, fd); float sc = smoothstep(.62, .8, texture2D(btNoise, p * .06 + t * .002).g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .035, .026), sc * .5); }`);
  };
  m.customProgramCacheKey = () => 'bt-water';
  return m;
}
