// Shading for the harbour water and the ridges on the horizon. Both read at grazing angles from hundreds of metres, where
// waves and relief are smaller than a pixel: what the mips lose in slope is handed over to roughness and mean tilt.
const NOISE = /* glsl */`
  float btH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  vec3 btVn( vec2 p ) { vec2 i = floor( p ), f = p - i, u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ), du = 30.0 * f * f * ( f * ( f - 2.0 ) + 1.0 ); float a = btH( i ), b = btH( i + vec2( 1, 0 ) ), c = btH( i + vec2( 0, 1 ) ), d = btH( i + 1.0 ); return vec3( a + ( b - a ) * u.x + ( c - a ) * u.y + ( a - b - c + d ) * u.x * u.y, du * ( vec2( b - a, c - a ) + ( a - b - c + d ) * u.yx ) ); }`;
const WAVES = /* glsl */`${NOISE}
  // slope of a wind sea; each octave fades out before it can alias
  vec2 btSea( vec2 p, float t, float px, out float lost ) {
    vec2 s = vec2( 0.0 ); float f = 0.11, a = 0.040; lost = 0.0; mat2 r = mat2( 0.80, 0.60, -0.60, 0.80 );
    for ( int i = 0; i < 7; i ++ ) { float k = 1.0 - smoothstep( 0.18, 0.55, f * px ); vec2 q = p * f + vec2( 1.3, 0.7 ) * t * ( 0.35 + 0.16 * float( i ) ) + float( i ) * 17.3; q.y *= 1.7; vec3 n = btVn( q ), m = btVn( q * 1.13 - vec2( 0.9, 1.4 ) * t * 0.4 + 5.1 );
      vec2 g = ( n.yz + m.yz ) * vec2( 1.0, 1.7 ) * a; s += g * k; lost += a * a * 1.6 * ( 1.0 - k * k ); p = r * p; s = r * s; f *= 1.93; a *= 0.93; }
    return s; }`;
function wrap(m, edit) {
  if (m.userData.btFar) return; m.userData.btFar = true; const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = function (s, r) { prev.call(this, s, r); edit(s); }; m.customProgramCacheKey = () => `${key}|${edit.name}`; m.needsUpdate = true;
}
const put = (s, a, b) => { if (!s.includes(a)) throw new Error(`render: surroundings lost ${a}`); return s.replace(a, () => b); };
export function shadeSurroundings(scene, time) {
  const water = (s) => {
    s.uniforms.btSeaT = time; s.vertexShader = put(put(s.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vSeaW;'), '#include <project_vertex>', '#include <project_vertex>\nvSeaW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    let f = put(s.fragmentShader, '#include <common>', `#include <common>\nvarying vec3 vSeaW; uniform float btSeaT; ${WAVES}`);
    f = put(f, '#include <lights_physical_fragment>', /* glsl */`{ vec3 toEye = cameraPosition - vSeaW; float D = length( toEye ); vec3 V = toEye / D; vec2 fw = fwidth( vSeaW.xz ); float lost, gust = btVn( vSeaW.xz * 0.013 + btSeaT * 0.02 ).x * 0.6 + btVn( vSeaW.xz * vec2( 0.05, 0.021 ) - btSeaT * 0.03 ).x * 0.4;
      vec2 sl = btSea( vSeaW.xz, btSeaT, min( max( fw.x, fw.y ), 0.5 * ( fw.x + fw.y ) + 0.02 ), lost ) * mix( 0.55, 1.5, gust ); lost *= mix( 0.4, 1.9, gust );
      // facets turned away hide behind the crest in front of them: the visible mean leans to the eye
      sl -= normalize( V.xz + 1e-5 ) * -( sqrt( lost ) * 1.05 + 0.02 ) * ( 1.0 - V.y ); vec3 N = normalize( vec3( sl.x, 1.0, sl.y ) ); float nv = dot( N, V ); if ( nv < 0.03 ) N = normalize( N + V * ( 0.03 - nv ) );
      vec3 refl = reflect( -V, N ); refl.y = 0.5 * ( refl.y + sqrt( refl.y * refl.y + 0.03 ) ); N = normalize( V + normalize( refl ) ); // a trough mirrors the next crest, never the ground below the horizon
      normal = normalize( ( viewMatrix * vec4( N, 0.0 ) ).xyz ); roughnessFactor = clamp( sqrt( 0.0035 + lost * 1.5 ), 0.06, 0.42 );
      diffuseColor.rgb = mix( vec3( 0.010, 0.022, 0.024 ), vec3( 0.021, 0.044, 0.041 ), smoothstep( -0.05, 0.30, dot( sl, V.xz ) + 0.4 * gust - 0.2 ) ); }
      #include <lights_physical_fragment>`);
    s.fragmentShader = f;
  };
  const ridge = (s) => {
    s.vertexShader = put(put(s.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vSeaW;'), '#include <project_vertex>', '#include <project_vertex>\nvSeaW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = put(put(s.fragmentShader, '#include <common>', `#include <common>\nvarying vec3 vSeaW; ${NOISE}`), '#include <lights_physical_fragment>', /* glsl */`{ float R = length( vSeaW.xz ), a = atan( vSeaW.z, vSeaW.x ) * R; vec2 p = vec2( a, vSeaW.y * 1.7 + R * 0.6 ), g = vec2( 0.0 ); float h = 0.0, f = 0.013, k = 1.0;
      p.x += ( btVn( p * 0.02 ).x - 0.5 ) * 40.0; for ( int i = 0; i < 5; i ++ ) { vec3 n = btVn( p * vec2( f, f * 0.55 ) + float( i ) * 9.7 ); float e = 1.0 - abs( n.x * 2.0 - 1.0 ); h += e * k; g += -sign( n.x - 0.5 ) * 2.0 * n.yz * vec2( 1.0, 0.55 ) * k * 0.9; f *= 2.07; k *= 0.55; } h /= 2.1;
      vec3 T = normalize( vec3( -vSeaW.z, 0.0, vSeaW.x ) ), up = vec3( 0.0, 1.0, 0.0 ), N = normalize( transformNormalByInverseViewMatrix( normal, viewMatrix ) ); N = normalize( N - ( T * g.x + up * g.y * 0.5 ) * 0.75 ); normal = normalize( ( viewMatrix * vec4( N, 0.0 ) ).xyz );
      float woods = smoothstep( 0.34, 0.66, btVn( p * 0.021 + 3.0 ).x * 0.55 + btVn( p * 0.09 ).x * 0.45 + 0.1 - vSeaW.y * 0.0016 ), tree = btVn( p * vec2( 0.42, 0.6 ) ).x; vec3 grass = mix( vec3( 0.13, 0.125, 0.055 ), vec3( 0.21, 0.175, 0.10 ), h ), forest = vec3( 0.034, 0.050, 0.028 ) * ( 0.6 + 1.1 * tree );
      diffuseColor.rgb = mix( mix( grass, vec3( 0.20, 0.18, 0.155 ), smoothstep( 0.62, 0.8, h ) ), forest, woods ) * mix( 0.6, 1.05, smoothstep( 0.2, 0.75, h ) ); }
      #include <lights_physical_fragment>`);
  };
  // the sea opts out of screen-space reflections: hits tear on a choppy surface
  scene.traverse((o) => { const m = o.material; if (!m?.isMeshStandardMaterial) return; if (o.name === 'water' && m.userData.surface === 'water') { m.userData.reflective = false; wrap(m, water); } else if (m.name === 'world_hill') wrap(m, ridge); });
}
