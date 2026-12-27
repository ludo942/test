import * as THREE from 'three';
// Extends three's own shader chunks once, before any material compiles, so every lit material in the game gets
// cascaded sun shadows, the baked ambient volume and (opt-in) screen-space reflections without per-material setup.

export const CASCADES = 3;
const volume = new THREE.Data3DTexture(new Uint16Array(4 * 2).fill(0), 1, 1, 2);
volume.format = THREE.RGBAFormat; volume.type = THREE.HalfFloatType; volume.minFilter = volume.magFilter = THREE.LinearFilter; volume.generateMipmaps = false;
volume.clone = () => volume; // uniform cloning must keep sharing this one texture
volume.image.data.set([0, 0x3800, 0, 0x3c00, 0, 0, 0, 0]); volume.needsUpdate = true;

// Typed arrays are shared by reference through UniformsUtils.clone, so one write reaches every material.
export const shared = {
  btVolume: { value: volume },
  btVolMin: { value: new Float32Array([0, 0, 0, 0]) },      // xyz origin, w = 1 when baked
  btVolSize: { value: new Float32Array([1, 1, 1, 1]) },     // xyz extent, w = slices per half
  btWorld: { value: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) }, // render space -> world (camera matrix in the viewmodel pass)
  btSun: { value: new Float32Array([0, 1, 0, 1]) },         // xyz direction to the sun, w = shadow quality
  btNight: { value: new Float32Array([0, 2, 0, 1]) },       // night gain, slabs in the volume, wet streak strength, openness to the sky
  btCount: { value: new Float32Array(4) },                  // moving lights, streaks, lamp rows, rim light on moving bodies
  btDyn: { value: new Float32Array(96) }, btStreak: { value: new Float32Array(80) }, btRows: { value: new Float32Array(24) },
  btCover: { value: new Float32Array([1, 1]) },             // alpha written by opaque surfaces: static, moving. The world pass uses it as a temporal reactivity mask
};
for (const n of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'shadow']) if (THREE.ShaderLib[n]) Object.assign(THREE.ShaderLib[n].uniforms, shared);

export const AMBIENT_GLSL = /* glsl */`
  uniform sampler3D btVolume; uniform vec4 btVolMin; uniform vec4 btVolSize; uniform mat4 btWorld; uniform vec4 btNight, btCount, btDyn[ 24 ], btStreak[ 20 ], btRows[ 6 ];
  // rgb = one-bounce sun irradiance, w unused; sky = L1 sky visibility
  void btAmbient( vec3 p, vec3 n, out vec4 sky, out vec3 bounce ) {
    vec3 q = ( p + n * 0.75 - btVolMin.xyz ) / btVolSize.xyz;
    vec3 o = abs( q - 0.5 ) - 0.5; float edge = btVolMin.w * ( 1.0 - smoothstep( 0.0, 0.08, max( o.x, max( o.y, o.z ) ) ) );
    q = clamp( q, 0.0, 1.0 ); float h = 0.5 / btVolSize.w, y = clamp( q.y, h, 1.0 - h ) / btNight.y;
    sky = mix( vec4( 0.0, 0.5, 0.0, 1.0 ), texture( btVolume, vec3( q.xz, y ) ), edge );
    bounce = texture( btVolume, vec3( q.xz, y + 1.0 / btNight.y ) ).rgb * edge; sky *= btNight.w;
  }
  float btFall( float d2, float range, float soft ) { float w = clamp( 1.0 - d2 * d2 / ( range * range * range * range ), 0.0, 1.0 ); return w * w / ( d2 + soft ); }
  // Dominant direction of the baked lamps, length = how directional they are.
  vec3 btLampDir( vec3 p, vec3 n ) { if ( btNight.y < 2.5 ) return vec3( 0.0 ); vec3 q = clamp( ( p + n * 0.75 - btVolMin.xyz ) / btVolSize.xyz, 0.0, 1.0 ); float h = 0.5 / btVolSize.w; return texture( btVolume, vec3( q.xz, ( clamp( q.y, h, 1.0 - h ) + 2.0 ) / btNight.y ) ).xyz; }
  // Irradiance from moving lights and endless lamp rows.
  vec3 btLocal( vec3 p, vec3 n ) { vec3 s = vec3( 0.0 );
    for ( int i = 0; i < 8; i ++ ) { if ( float( i ) >= btCount.x ) break; vec4 a = btDyn[ i * 3 ], c = btDyn[ i * 3 + 1 ], d = btDyn[ i * 3 + 2 ]; vec3 l = a.xyz - p; float d2 = dot( l, l ); if ( d2 > a.w * a.w ) continue; l *= inversesqrt( d2 + 1e-4 ); float cone = c.w < -1.0 ? 1.0 : smoothstep( c.w, d.w, dot( -l, d.xyz ) ); s += c.rgb * ( btFall( d2, a.w, c.w < -1.0 ? 0.6 : 9.0 ) * cone * max( 0.0, dot( n, l ) * 0.92 + 0.08 ) ); }
    for ( int i = 0; i < 2; i ++ ) { if ( float( i ) >= btCount.z ) break; vec4 o = btRows[ 0 ], x = btRows[ 1 ], r = btRows[ 2 + i * 2 ], c = btRows[ 3 + i * 2 ]; vec3 e = p - o.xyz; float t = dot( e.xz, x.xy ) - x.z, u = dot( e.xz, vec2( x.y, -x.x ) ) - r.x, k = floor( t / o.w );
      for ( int j = 0; j < 2; j ++ ) { float z = ( k + float( j ) ) * o.w - t; vec3 l = vec3( x.x * z - x.y * u, r.y - e.y, x.y * z + x.x * u ); float d2 = dot( l, l ); s += c.rgb * ( btFall( d2, r.z, 0.6 ) * max( 0.0, dot( n, l ) * inversesqrt( d2 + 1e-4 ) * 0.92 + 0.08 ) ); } }
    return s; }
  float btHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  float btGrain( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( btHash( i ), btHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( btHash( i + vec2( 0.0, 1.0 ) ), btHash( i + 1.0 ), f.x ), f.y ); }
  float btSkyVis( vec4 sky, vec3 n ) { return clamp( 0.5 * sky.w + dot( sky.xyz, n ), 0.0, 1.0 ) + ( 0.5 - 0.5 * n.y ) * sky.w; }
`;

export const SUN_PCF_GLSL = /* glsl */`
  float btPcf( sampler2DShadow m, vec2 uv, float z, vec2 size, float quality ) {
    if ( quality < 0.5 ) { vec2 e = 1.1 / size; return 0.25 * ( texture( m, vec3( uv + vec2( -e.x, -e.y ), z ) ) + texture( m, vec3( uv + vec2( e.x, -e.y ), z ) ) + texture( m, vec3( uv + vec2( -e.x, e.y ), z ) ) + texture( m, vec3( uv + e, z ) ) ); }
    // 5x5 tent from 9 bilinear comparisons: fixed kernel, so no grain and no crawl
    vec2 q = uv * size, base = floor( q + 0.5 ), st = q + 0.5 - base, inv = 1.0 / size; base = ( base - 0.5 ) * inv;
    vec3 uw = vec3( 4.0 - 3.0 * st.x, 7.0, 1.0 + 3.0 * st.x ), vw = vec3( 4.0 - 3.0 * st.y, 7.0, 1.0 + 3.0 * st.y );
    vec3 u = vec3( ( 3.0 - 2.0 * st.x ) / uw.x - 2.0, ( 3.0 + st.x ) / uw.y, st.x / uw.z + 2.0 ) * inv.x;
    vec3 v = vec3( ( 3.0 - 2.0 * st.y ) / vw.x - 2.0, ( 3.0 + st.y ) / vw.y, st.y / vw.z + 2.0 ) * inv.y;
    float s = 0.0;
    s += uw.x * vw.x * texture( m, vec3( base + vec2( u.x, v.x ), z ) ); s += uw.y * vw.x * texture( m, vec3( base + vec2( u.y, v.x ), z ) ); s += uw.z * vw.x * texture( m, vec3( base + vec2( u.z, v.x ), z ) );
    s += uw.x * vw.y * texture( m, vec3( base + vec2( u.x, v.y ), z ) ); s += uw.y * vw.y * texture( m, vec3( base + vec2( u.y, v.y ), z ) ); s += uw.z * vw.y * texture( m, vec3( base + vec2( u.z, v.y ), z ) );
    s += uw.x * vw.z * texture( m, vec3( base + vec2( u.x, v.z ), z ) ); s += uw.y * vw.z * texture( m, vec3( base + vec2( u.y, v.z ), z ) ); s += uw.z * vw.z * texture( m, vec3( base + vec2( u.z, v.z ), z ) );
    return s / 144.0;
  }
`;

const C = THREE.ShaderChunk;
C.common += '\nuniform highp vec2 btCover;\n#ifdef BT_BODY\nvarying float btTall;\nvarying vec2 btBeside;\nfloat btDim = 1.0;\n#endif\n';
C.uv_pars_fragment += '\nvec4 btTexel( sampler2D s, vec2 u ) { return texture( s, u, -0.5 ); }\nvec4 btTexel( sampler2D s, vec2 u, float b ) { return texture( s, u, b ); }\n#undef texture2D\n#define texture2D btTexel\n'; // half a mip finer: the picture is drawn below screen size and averaged over frames, and at the plain level leaves, joints and paving average to flat patches
C.begin_vertex += '\n#ifdef BT_BODY\nbtTall = position.y;\n#endif\n'; // height in the bind pose
// What stands left and right of a soldier in the last frame, at his chest and at his knees: x = how bright it is on screen, y = the same in scene units.
C.uv_pars_vertex += '\n#ifdef BT_BODY\nuniform sampler2D btHistory, btExposure; uniform mat4 btHistoryVP; uniform vec4 btHistorySize;\n#endif\n';
C.project_vertex += /* glsl */`
#ifdef BT_BODY
  { vec3 at = modelMatrix[ 3 ].xyz + vec3( 0.0, position.y > 0.95 ? 1.35 : 0.45, 0.0 ), aside = 0.50 * vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ); vec4 a = btHistoryVP * vec4( at - aside, 1.0 ), b = btHistoryVP * vec4( at + aside, 1.0 );
    float w = max( a.w, 0.3 ), lod = clamp( log2( max( abs( b.x - a.x ) / w * 0.5 * btHistorySize.x * 0.30, 1.0 ) ), 0.0, btHistorySize.w );
    const vec3 Y = vec3( 0.2126, 0.7152, 0.0722 ); float l = dot( min( textureLod( btHistory, a.xy / w * 0.5 + 0.5, lod ).rgb, 2.0 ), Y ), r = dot( min( textureLod( btHistory, b.xy / max( b.w, 0.3 ) * 0.5 + 0.5, lod ).rgb, 2.0 ), Y );
    btBeside.y = 0.5 * ( l + r ); btBeside.x = ( btBeside.y + 0.6 * abs( l - r ) ) * ( position.y > 0.95 ? 1.0 : 1.35 ) * textureLod( btExposure, vec2( 0.5 ), 0.0 ).r; }
#endif
`;
function swap(chunk, from, to) { if (!C[chunk].includes(from)) throw new Error(`render: three.js chunk ${chunk} changed`); C[chunk] = C[chunk].replace(from, () => to); }

swap('opaque_fragment', 'diffuseColor.a = 1.0;', `#ifdef BT_BODY
  outgoingLight *= btDim; diffuseColor.a = 1.05 * btCover.y; // a mark of its own: the haze spares soldiers
#elif defined( BT_MOVING ) // lifted with a neutral warm light, against the blue shade behind them
  diffuseColor.a = btCover.y;
#else
  diffuseColor.a = btCover.x;
#endif`);
swap('shadowmap_pars_fragment', '#define SUN_LIGHT_CASCADES 2', `#define SUN_LIGHT_CASCADES ${CASCADES}`);
{ // replace getSunShadow whole: selects the sharpest cascade that contains the point and cross-fades at its border
  const s = C.shadowmap_pars_fragment, a = s.indexOf('float getSunShadow('), b = s.indexOf('#endif', s.indexOf('return shadow;', a));
  if (a < 0 || b < 0) throw new Error('render: getSunShadow changed');
  C.shadowmap_pars_fragment = s.slice(0, a) + /* glsl */`
    uniform vec4 btSun;
    ${SUN_PCF_GLSL}
    float btCascade( sampler2DShadow m, SunLightShadow L, int k, vec3 p, vec3 n, float slope, out float edge ) {
      vec4 c = sunShadowCascade[ k ]; // world texel, 1 / depth range, atlas offset
      vec3 uv = ( sunShadowMatrix[ k ] * vec4( p + n * c.x * ( 0.6 + 2.4 * slope ), 1.0 ) ).xyz;
      vec2 l = abs( ( uv.xy - c.zw ) * 2.0 - 0.5 ); edge = max( l.x, l.y );
      if ( edge > 0.494 || uv.z > 1.0 ) return 1.0;
      return btPcf( m, uv.xy, uv.z - c.x * c.y * ( 0.5 + 2.0 * slope ), L.shadowMapSize, btSun.w );
    }
    float getSunShadow( sampler2DShadow m, SunLightShadow L, int shadowIndex ) {
      vec3 p = vSunShadowWorldPosition.xyz, n = normalize( vSunShadowWorldNormal + 1e-5 );
      float nl = clamp( dot( n, btSun.xyz ), 0.0, 1.0 ), slope = sqrt( 1.0 - nl * nl ), e, f, s;
      for ( int i = 0; i < SUN_LIGHT_CASCADES; i ++ ) {
        s = btCascade( m, L, i, p, n, slope, e );
        if ( e <= 0.494 ) {
          if ( i < SUN_LIGHT_CASCADES - 1 && e > 0.43 ) s = mix( s, btCascade( m, L, i + 1, p, n, slope, f ), smoothstep( 0.43, 0.49, e ) );
          return mix( 1.0, s, L.shadowIntensity );
        }
      }
      return 1.0;
    }
  ` + s.slice(b);
}

C.lights_pars_begin += /* glsl */`
#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
  ${AMBIENT_GLSL}
  #ifdef BT_SSR
    uniform sampler2D btHistory; uniform mat4 btHistoryVP; uniform vec4 btHistorySize; // xy size, z enabled, w max mip
    vec4 btReflect( vec3 p, vec3 r, float rough ) {
float dist = length( vViewPosition ), stepLen = 0.10 + 0.022 * dist, t = 0.05 + 0.3 * stepLen, prev = 0.0; vec2 uv = vec2( 0.0 ); bool hit = false;
      for ( int i = 0; i < 32; i ++ ) {
        vec4 c = btHistoryVP * vec4( p + r * t, 1.0 ); if ( c.w < 0.05 ) return vec4( 0.0 );
        uv = c.xy / c.w * 0.5 + 0.5; if ( any( lessThan( uv, vec2( 0.0 ) ) ) || any( greaterThan( uv, vec2( 1.0 ) ) ) ) return vec4( 0.0 );
        float d = c.w - textureLod( btHistory, uv, 0.0 ).a;
        if ( d > 0.02 && d < stepLen * 1.5 + 0.10 ) { hit = true; break; }
        prev = t; t += stepLen; stepLen *= 1.16;
      }
      if ( ! hit ) return vec4( 0.0 );
      for ( int i = 0; i < 5; i ++ ) {
        float m = 0.5 * ( prev + t ); vec4 c = btHistoryVP * vec4( p + r * m, 1.0 ); vec2 q = c.xy / c.w * 0.5 + 0.5;
        if ( c.w - textureLod( btHistory, q, 0.0 ).a > 0.0 ) { t = m; uv = q; } else prev = m;
      }
      vec2 e = smoothstep( vec2( 0.0 ), vec2( 0.1, 0.06 ), uv ) * smoothstep( vec2( 0.0 ), vec2( 0.1, 0.06 ), 1.0 - uv );
      float lod = clamp( log2( 1.0 + rough * t * btHistorySize.y / max( 0.5, dist + t ) * 1.4 ), 0.0, btHistorySize.w );
      return vec4( min( textureLod( btHistory, uv, lod ).rgb, vec3( 12.0 ) ), e.x * e.y * ( 1.0 - smoothstep( 25.0, 45.0, dist ) ) );
    }
  #endif
#endif
`;

swap('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', /* glsl */`
  vec3 btRot = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
  vec3 btPos = ( btWorld * vec4( ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz, 1.0 ) ).xyz;
  vec3 btN = mat3( btWorld ) * btRot; vec4 btSky; vec3 btBounce; btAmbient( btPos, btN, btSky, btBounce );
  // light that bounced more than once fills deep shade: the enclosed part of the view returns a share of what the open part lets in
  float btVis = btSkyVis( btSky, btN ); btVis += ( 1.0 - min( btVis, 1.0 ) ) * ( 0.16 + 0.34 * clamp( btSky.w, 0.0, 1.0 ) ) * smoothstep( 0.0, 0.12, btSky.w );
  iblIrradiance += getIBLIrradiance( geometryNormal ) * btVis + btBounce * 1.5 * ( 1.0 - btNight.x );
  if ( btNight.x > 0.0 ) {
    vec3 btD = btLampDir( btPos, btN ); float btR0 = min( length( btD ), 1.0 ); iblIrradiance += getIBLIrradiance( geometryNormal ) * btVis * vec3( 1.34, 1.52, 1.94 ); btBounce *= 1.0 / ( 1.0 + 0.30 * max( btBounce.r, max( btBounce.g, btBounce.b ) ) ); iblIrradiance += btBounce * ( 0.08 + 0.34 * ( 1.0 - btR0 ) ) + btLocal( btPos, btN );
    #ifdef BT_BODY
      btBounce *= 1.0 - 0.5 * smoothstep( 14.0, 30.0, length( vViewPosition ) );
    #endif
    #if defined( RE_Direct )
      if ( btR0 > 0.02 ) { IncidentLight btL; btL.visible = true; btL.color = btBounce * btR0; btL.direction = normalize( mat3( viewMatrix ) * ( btD * mat3( btWorld ) ) ); RE_Direct( btL, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
    #endif
    #ifdef BT_MOVING // Bodies stand in the light of the place: warm in a lamp pool, cool and darker outside it, legs below chest.
      { float lit = max( btBounce.r, max( btBounce.g, btBounce.b ) ), pool = smoothstep( 0.05, 0.50, lit ), high = 0.8, away = length( vViewPosition ), far = 0.0, dark = 0.0;
        #ifdef BT_BODY
          high = mix( 0.6, 1.0, smoothstep( 0.1, 1.15, btTall ) ); far = smoothstep( 5.0, 10.0, away ); dark = smoothstep( 0.0, 0.008, btBeside.x - mix( 0.070, 0.028, smoothstep( 26.0, 33.0, away ) ) );
        #endif
        vec3 warm = btBounce / max( lit, 1e-3 );
        vec3 ln = normalize( mat3( btWorld ) * transformNormalByInverseViewMatrix( normalize( vNormal ), viewMatrix ) ), ld = btD / max( length( btD ), 1e-3 ); float e = 1.0 - clamp( dot( normalize( vNormal ), geometryViewDir ), 0.0, 1.0 ); // the smooth normal: folds and pouches stay out of it
        // One side to the lamp, one away from it. Without a lamp near by the light leans in from above and one side.
        vec3 eye = mat3( btWorld ) * transformDirectionByInverseViewMatrix( normalize( vViewPosition ), viewMatrix ), to = btD * 3.0 + vec3( 0.42, 0.55, 0.30 ) * ( 1.0 - 0.7 * smoothstep( 0.05, 0.35, length( btD ) ) ); to -= eye * dot( to, eye ) * 0.85; // a lamp straight ahead or behind would light the man evenly: most of that part is dropped, so one flank catches it
        float side = smoothstep( -0.75, 1.0, dot( normalize( ln + mix( 0.7, 0.2, smoothstep( 3.0, 8.0, away ) ) * btN ), normalize( to + 1e-4 ) ) ); // a wide edge: a steep one draws every crease as a stain
        iblIrradiance += btCount.w * high * ( 1.0 - 0.75 * far * dark ) * mix( vec3( 2.8, 2.8, 2.9 ), mix( vec3( 54.0, 42.0, 27.0 ), warm * 74.0, pool ), side );
        totalEmissiveRadiance += btCount.w * 0.32 * warm * pool * e * e * e * e * max( 0.0, dot( ln, ld ) ) * ( 1.0 - smoothstep( 7.0, 15.0, away ) ) * high;
        #ifdef BT_BODY // With distance the whole body steps away from the brightness beside it: darker than a lit front, lighter than a dark street. Never its lines.
          btDim = 1.0 - far * dark * mix( 0.5, 0.90, smoothstep( 12.0, 30.0, away ) );
          float tone = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
          totalEmissiveRadiance += far * ( 1.0 - dark ) * mix( 0.28, 1.0, smoothstep( 0.7, 1.1, btTall ) ) * ( 3.9 * btBeside.y + 0.014 ) * mix( vec3( 1.16, 1.0, 0.74 ), warm, 0.5 * pool ) * ( 0.80 + 0.26 * ln.y + 0.30 * max( 0.0, dot( ln, ld ) ) ) * ( 0.36 + 7.0 * min( tone, 0.12 ) ) * mix( vec3( 1.0 ), diffuseColor.rgb / max( tone, 0.004 ), 0.75 );
        #endif
      }
    #endif
  }`);
swap('lights_fragment_maps', 'radiance += iblRadiance;', /* glsl */`
  #if defined( STANDARD )
    vec3 btR = mat3( btWorld ) * transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
    iblRadiance = iblRadiance * smoothstep( 0.0, 0.85, btSkyVis( btSky, btR ) ) + btBounce * ( 0.32 * material.roughness ) * ( 1.0 - 0.7 * btNight.x );
    if ( btNight.z > 0.0 && btN.y > 0.45 ) { // lamps smeared toward the eye by wet ground
      vec3 V = mat3( btWorld ) * transformDirectionByInverseViewMatrix( geometryViewDir, viewMatrix ), Nw = normalize( vec3( 0.0, 1.0, 0.0 ) + btN * 0.8 * vec3( 1.0, 0.2, 1.0 ) ), Rw = reflect( -V, Nw ), sd = normalize( vec3( V.z, 0.0, -V.x ) + 1e-5 ), sum = vec3( 0.0 ); float rg = material.roughness * ( 1.0 - 0.38 * smoothstep( 0.05, 0.4, btSky.w ) ), sx = 0.012 + 0.075 * rg, sy = 0.07 + 0.42 * rg, gr = btGrain( btPos.xz * 5.0 ) * 0.45 + btGrain( btPos.zx * 21.0 ) * 0.55;
      for ( int i = 0; i < 10; i ++ ) { if ( float( i ) >= btCount.y ) break; vec4 a = btStreak[ i * 2 ]; vec3 l = a.xyz - btPos; float d2 = dot( l, l ), id = inversesqrt( d2 ), w = sx + 0.10 * a.w * id; l *= id; float x = dot( l - Rw, sd ) / w, y = ( l.y - Rw.y ) / sy; vec4 c = btStreak[ i * 2 + 1 ];
        // A headlight sits low. The smear is mirrored from a point behind the lamp, so it begins under the bumper at the tyres, frays over grain and puddles and is gone after some 9 m; the low beam lies on the road as a pool.
        if ( c.w > 0.0 ) { vec3 h = a.xyz - btPos; vec2 E = normalize( V.xz + 1e-5 ); float u = -dot( h.xz, E ), side = dot( h.xz, sd.xz ), pud = btGrain( btPos.xz * 0.55 + 7.0 ); h.xz -= E * 0.55; d2 = dot( h, h ); id = inversesqrt( d2 ); h *= id; w = sx + 0.10 * a.w * id; x = dot( h - Rw, sd ) / w * 1.25 + ( gr - 0.5 ) * 1.1; y = ( h.y - Rw.y ) / sy; y *= y > 0.0 ? 0.16 : 0.85;
          float k = exp( -x * x - y * y ) * smoothstep( 0.0, 0.3, dot( h.xz, Rw.xz ) ) / ( ( d2 + 6.0 ) * w * sy ) * ( 0.30 + 1.4 * smoothstep( 0.34, 0.74, gr ) ) * ( 0.45 + 0.9 * smoothstep( 0.3, 0.65, pud ) ) * ( 1.0 - smoothstep( 4.0, 9.5, u ) ); sum += c.rgb * k / ( 1.0 + c.w * k );
          float sp = side / ( 0.55 + 0.20 * max( u, 0.0 ) ); reflectedLight.directDiffuse += c.rgb * material.diffuseColor * ( smoothstep( -0.5, 1.8, u ) * exp( -0.26 * max( u, 0.0 ) - sp * sp ) * ( 0.7 + 0.6 * gr ) * 1.1 ); continue; }
        sum += c.rgb * ( exp( -x * x - y * y ) * ( 0.62 + 0.76 * smoothstep( 0.3, 0.7, gr ) ) * smoothstep( 0.0, 0.35, dot( l.xz, Rw.xz ) ) / ( ( d2 + 6.0 ) * w * sy ) ); } // the last step drops the mirror ghost beyond the lamp
      iblRadiance += sum * 1.3 * btNight.z * smoothstep( 0.45, 0.8, btN.y ) * smoothstep( 0.02, 0.25, btSky.w ) * ( 1.0 - 0.55 * smoothstep( 0.55, 0.95, rg ) ); }
    #ifdef BT_SSR
      if ( btHistorySize.z > 0.0 && material.roughness < 0.36 && btR.y > -0.2 ) {
        vec4 btHit = btReflect( btPos, btR, material.roughness );
        iblRadiance = mix( iblRadiance, btHit.rgb, btHit.a * ( 1.0 - smoothstep( 0.1, 0.36, material.roughness ) ) );
      }
    #endif
  #endif
  radiance += iblRadiance;`);
swap('lights_fragment_maps', 'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', /* glsl */`
  clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * smoothstep( 0.0, 0.85, btSkyVis( btSky, mat3( btWorld ) * transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryClearcoatNormal ), viewMatrix ) ) );`);

// Both faces cast into the sun cascades: back faces alone leak light along the foot of anything standing on the ground.
THREE.Object3D.prototype.onBeforeShadow = function (renderer, object, camera, shadowCamera, geometry, depthMaterial) { if (shadowCamera.isSunCascade) depthMaterial.side = THREE.DoubleSide; };

export const history = { btHistory: { value: null }, btHistoryVP: { value: new THREE.Matrix4() }, btHistorySize: { value: new THREE.Vector4(1, 1, 0, 5) }, btExposure: { value: null } };
const done = new WeakSet();
export function seeBeside(material) { // soldiers read the last frame around them
  if (done.has(material)) return; done.add(material); const prev = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function (s, r) { prev.call(this, s, r); Object.assign(s.uniforms, history); };
  material.customProgramCacheKey = () => prev.toString() + (key === THREE.Material.prototype.customProgramCacheKey ? '' : key.call(material));
}
export function enableReflections(material) {
  if (!material?.isMeshStandardMaterial || done.has(material)) return; done.add(material);
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function (s, r) { prev.call(this, s, r); Object.assign(s.uniforms, history); };
  material.customProgramCacheKey = () => prev.toString() + (key === THREE.Material.prototype.customProgramCacheKey ? '' : key.call(material));
  material.defines = { ...material.defines, BT_SSR: '' }; material.needsUpdate = true;
}
