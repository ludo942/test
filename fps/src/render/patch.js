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
  btCover: { value: new Float32Array([1, 1]) },             // alpha written by opaque surfaces: static, moving. The world pass uses it as a temporal reactivity mask
};
for (const n of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'shadow']) if (THREE.ShaderLib[n]) Object.assign(THREE.ShaderLib[n].uniforms, shared);

export const AMBIENT_GLSL = /* glsl */`
  uniform sampler3D btVolume; uniform vec4 btVolMin; uniform vec4 btVolSize; uniform mat4 btWorld;
  // rgb = one-bounce sun irradiance, w unused; sky = L1 sky visibility
  void btAmbient( vec3 p, vec3 n, out vec4 sky, out vec3 bounce ) {
    vec3 q = ( p + n * 0.75 - btVolMin.xyz ) / btVolSize.xyz;
    vec3 o = abs( q - 0.5 ) - 0.5; float edge = btVolMin.w * ( 1.0 - smoothstep( 0.0, 0.08, max( o.x, max( o.y, o.z ) ) ) );
    q = clamp( q, 0.0, 1.0 ); float h = 0.5 / btVolSize.w, y = clamp( q.y, h, 1.0 - h ) * 0.5;
    sky = mix( vec4( 0.0, 0.5, 0.0, 1.0 ), texture( btVolume, vec3( q.xz, y ) ), edge );
    bounce = texture( btVolume, vec3( q.xz, y + 0.5 ) ).rgb * edge;
  }
  float btSkyVis( vec4 sky, vec3 n ) { return clamp( 0.5 * sky.w + dot( sky.xyz, n ), 0.0, 1.0 ) + ( 0.5 - 0.5 * n.y ) * sky.w; }
`;

export const SUN_PCF_GLSL = /* glsl */`
  float btPcf( sampler2DShadow m, vec2 uv, float z, vec2 size, float quality ) {
    if ( quality < 0.5 ) { vec2 e = 0.5 / size; return 0.25 * ( texture( m, vec3( uv + vec2( -e.x, -e.y ), z ) ) + texture( m, vec3( uv + vec2( e.x, -e.y ), z ) ) + texture( m, vec3( uv + vec2( -e.x, e.y ), z ) ) + texture( m, vec3( uv + e, z ) ) ); }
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
C.common += '\nuniform highp vec2 btCover;\n';
function swap(chunk, from, to) { if (!C[chunk].includes(from)) throw new Error(`render: three.js chunk ${chunk} changed`); C[chunk] = C[chunk].replace(from, () => to); }

swap('opaque_fragment', 'diffuseColor.a = 1.0;', `#ifdef BT_MOVING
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
  float btVis = btSkyVis( btSky, btN ); btVis += ( 1.0 - min( btVis, 1.0 ) ) * ( 0.10 + 0.30 * clamp( btSky.w, 0.0, 1.0 ) ) * smoothstep( 0.0, 0.12, btSky.w );
  iblIrradiance += getIBLIrradiance( geometryNormal ) * btVis + btBounce * 1.35;`);
swap('lights_fragment_maps', 'radiance += iblRadiance;', /* glsl */`
  #if defined( STANDARD )
    vec3 btR = mat3( btWorld ) * transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
    iblRadiance = iblRadiance * smoothstep( 0.0, 0.85, btSkyVis( btSky, btR ) ) + btBounce * ( 0.32 * material.roughness );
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

export const history = { btHistory: { value: null }, btHistoryVP: { value: new THREE.Matrix4() }, btHistorySize: { value: new THREE.Vector4(1, 1, 0, 5) } };
const done = new WeakSet();
export function enableReflections(material) {
  if (!material?.isMeshStandardMaterial || done.has(material)) return; done.add(material);
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function (s, r) { prev.call(this, s, r); Object.assign(s.uniforms, history); };
  material.customProgramCacheKey = () => prev.toString() + (key === THREE.Material.prototype.customProgramCacheKey ? '' : key.call(material));
  material.defines = { ...material.defines, BT_SSR: '' }; material.needsUpdate = true;
}
