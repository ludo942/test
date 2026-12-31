import * as THREE from 'three';
import { pass, blit, target } from '../fullscreen.js';
import { SUN_DIR } from '../sky.js';
const NOISE = /* glsl */`
  float h1( ivec3 p ) { uvec3 q = uvec3( p ) * uvec3( 1597334677u, 3812015801u, 2798796415u ); uint n = ( q.x ^ q.y ^ q.z ) * 1597334677u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float( n ) / 4294967295.0; }
  float vn( vec3 p, int per ) { ivec3 i = ivec3( floor( p ) ); vec3 f = fract( p ); f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
    #define H( a ) h1( ( i + a ) % per )
    return mix( mix( mix( H( ivec3( 0, 0, 0 ) ), H( ivec3( 1, 0, 0 ) ), f.x ), mix( H( ivec3( 0, 1, 0 ) ), H( ivec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( H( ivec3( 0, 0, 1 ) ), H( ivec3( 1, 0, 1 ) ), f.x ), mix( H( ivec3( 0, 1, 1 ) ), H( ivec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
  float wo( vec3 p, int per ) { ivec3 i = ivec3( floor( p ) ); vec3 f = fract( p ); float d = 1.0; for ( int x = -1; x < 2; x ++ ) for ( int y = -1; y < 2; y ++ ) for ( int z = -1; z < 2; z ++ ) { ivec3 o = ivec3( x, y, z ), c = ( i + o + per ) % per; vec3 r = vec3( o ) + vec3( h1( c ), h1( c + 37 ), h1( c + 71 ) ) - f; d = min( d, dot( r, r ) ); } return 1.0 - sqrt( d ); }
`;
export async function bakeClouds(renderer, W, H) {
  const N = 128, data = new Uint8Array(N ** 3 * 4), rt = target(N, N, { type: THREE.UnsignedByteType }), slice = { value: 0 };
  const nm = pass(`${NOISE} uniform float z; void main() { vec3 p = vec3( gl_FragCoord.xy, z + 0.5 ) / 128.0; float a = 0.0, s = 0.5; int f = 4; for ( int k = 0; k < 5; k ++ ) { a += s * vn( p * float( f ), f ); f *= 2; s *= 0.5; }
    float w = wo( p * 4.0, 4 ) * 0.55 + wo( p * 8.0, 8 ) * 0.3 + wo( p * 16.0, 16 ) * 0.15, e = wo( p * 8.0, 8 ) * 0.5 + wo( p * 16.0, 16 ) * 0.3 + wo( p * 32.0, 32 ) * 0.2; o = vec4( a, w, e, 1.0 ); }`, { z: slice });
  for (let i = 0; i < N; i++) { slice.value = i; blit(renderer, nm, rt); renderer.readRenderTargetPixels(rt, 0, 0, N, N, data.subarray(i * N * N * 4, (i + 1) * N * N * 4)); }
  const tex = new THREE.Data3DTexture(data, N, N, N); tex.format = THREE.RGBAFormat; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.needsUpdate = true;
  const size = 256, tile = target(size, size, { type: THREE.UnsignedByteType }), off = new THREE.Vector2();
  const cm = pass(/* glsl */`precision highp sampler3D; uniform sampler3D n; uniform vec2 off, res; uniform vec3 s;
    const float RE = 6360000.0, B0 = 1150.0, B1 = 3300.0;
    float remap( float v, float a, float b ) { return clamp( ( v - a ) / ( b - a ), 0.0, 1.0 ); }
    float shell( vec3 d, float h ) { float b = RE * d.y; return -b + sqrt( b * b + 2.0 * RE * h + h * h ); }
    float cloud( vec3 p, bool fine ) {
      float alt = ( length( p + vec3( 0.0, RE, 0.0 ) ) - RE - B0 ) / ( B1 - B0 ); if ( alt < 0.0 || alt > 1.0 ) return 0.0;
      vec3 q = p + vec3( 900.0, 0.0, 5200.0 ); float big = textureLod( n, vec3( q.xz / 21000.0, 0.31 ), 0.0 ).r, mid = textureLod( n, vec3( q.zx / 9000.0, 0.77 ), 0.0 ).g;
      float cover = remap( big * 0.75 + mid * 0.42, 0.52, 0.86 ), top = mix( 0.22, 1.0, remap( cover, 0.15, 0.9 ) );
      float shape = remap( alt, 0.0, 0.10 ) * ( 1.0 - remap( alt, top * 0.45, top ) ); if ( cover * shape <= 0.0 ) return 0.0;
      vec4 b = textureLod( n, q / vec3( 3600.0, 3000.0, 3600.0 ), 0.0 ); float base = remap( b.r * 0.55 + b.g * 0.62, 1.0 - cover * shape * 0.92, 1.0 );
      if ( base <= 0.0 ) return 0.0; if ( ! fine ) return base;
      float e = textureLod( n, q / 780.0, 0.0 ).b, e2 = textureLod( n, q / 240.0 + 0.37, 0.0 ).b; float er = mix( e, e2, 0.38 ); er = mix( 1.0 - er, er, remap( alt, 0.05, 0.3 ) );
      return remap( base, ( 1.0 - er ) * 0.42, 1.0 ); }
    void main() {
      vec2 uv = ( floor( gl_FragCoord.xy ) + off + 0.5 ) / res; float a = ( uv.x - 0.5 ) * 6.2831853, e = pow( 1.0 - uv.y, 1.0 / 0.6 ) * 1.5707963; vec3 d = vec3( cos( a ) * cos( e ), sin( e ), sin( a ) * cos( e ) );
      float t0 = shell( d, B0 ), t1 = min( shell( d, B1 ), t0 + 26000.0 ); const int N = 150; float dt = ( t1 - t0 ) / float( N ), T = 1.0, S = 0.0, A = 0.0, m = dot( d, s );
      float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + off, vec2( 0.06711056, 0.00583715 ) ) ) ); const float K = 0.042;
      if ( t0 < 90000.0 ) for ( int i = 0; i < N; i ++ ) { vec3 p = d * ( t0 + ( float( i ) + j ) * dt ); float c = cloud( p, true ); if ( c < 0.002 ) continue; c *= K;
        float od = 0.0, st = 45.0, l = 0.0; for ( int k = 0; k < 9; k ++ ) { l += st * 0.5; od += cloud( p + s * l, k < 5 ) * st; l += st * 0.5; st *= 1.55; } od *= K;
        float alt = clamp( ( length( p + vec3( 0.0, RE, 0.0 ) ) - RE - B0 ) / ( B1 - B0 ), 0.0, 1.0 );
        float g1 = 0.55, ph = 0.0, sc = 1.0, ex = 1.0, gg = 1.0; for ( int o3 = 0; o3 < 4; o3 ++ ) { float g = g1 * gg; ph += sc * exp( -od * ex ) * ( 0.62 * ( 1.0 - g * g ) / pow( 1.0 + g * g - 2.0 * g * m, 1.5 ) + 0.38 * ( 1.0 - 0.09 * gg * gg ) / pow( 1.0 + 0.09 * gg * gg + 0.6 * gg * m, 1.5 ) ); sc *= 0.55; ex *= 0.35; gg *= 0.5; }
        float amb = 0.18 + 0.82 * pow( alt, 0.6 ), a2 = 1.0 - exp( -c * dt ); S += T * a2 * ph; A += T * a2 * amb; T *= 1.0 - a2; if ( T < 0.004 ) { T = 0.0; break; } }
      // thin high cirrus, stretched along the upper wind
      float tc = shell( d, 8200.0 ); vec3 pc = d * tc; vec2 w = mat2( 0.83, 0.56, -0.56, 0.83 ) * pc.xz; vec3 cq = vec3( w.x / 46000.0, w.y / 9500.0, 0.13 ); float warp = textureLod( n, vec3( pc.xz / 30000.0, 0.5 ), 0.0 ).r; cq.y += warp * 0.55; cq.x += warp * 0.2;
      float ci = textureLod( n, cq, 0.0 ).r * 0.6 + textureLod( n, cq * vec3( 2.3, 4.1, 1.0 ), 0.0 ).r * 0.28 + textureLod( n, cq * vec3( 5.0, 13.0, 1.0 ), 0.0 ).g * 0.2; ci = remap( ci, 0.55, 0.88 ); ci = 0.42 * ci * ci * remap( warp, 0.36, 0.6 );
      S += T * ci * ( 0.9 + 0.9 * pow( max( m, 0.0 ), 4.0 ) ); A += T * ci; T *= 1.0 - ci;
      o = vec4( sqrt( clamp( vec3( T, S / 2.6, A / 2.2 ), 0.0, 1.0 ) ), 1.0 ); }`, { n: { value: tex }, off: { value: off }, res: { value: new THREE.Vector2(W, H) }, s: { value: SUN_DIR } });
  const out = new Uint8ClampedArray(W * H * 4), buf = new Uint8Array(size * size * 4);
  for (let y = 0; y < H; y += size) for (let x = 0; x < W; x += size) { off.set(x, y); blit(renderer, cm, tile); renderer.readRenderTargetPixels(tile, 0, 0, size, size, buf); for (let r = 0; r < size && y + r < H; r++) { const n = Math.min(size, W - x); out.set(buf.subarray(r * size * 4, (r * size + n) * 4), ((y + r) * W + x) * 4); } await new Promise((r) => setTimeout(r)); }
  renderer.setRenderTarget(null); for (const d of [tex, rt, tile, nm, cm]) d.dispose(); return out;
}
