import { SUN_PCF_GLSL } from './patch.js';
const DITHER = 'vec3 dith( vec3 c ) { float n = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5; return max( c + n * exp2( floor( log2( max( c, 1e-5 ) ) ) ) * vec3( 0.0156, 0.0156, 0.0312 ), 0.0 ); }';
export const DEPTH = /* glsl */`
  uniform sampler2D tDepth; uniform vec4 cam; // near, far, tan half fov x, y
  float lin( float z ) { return cam.x * cam.y / ( cam.y - z * ( cam.y - cam.x ) ); }
  float viewZ( vec2 uv ) { return lin( textureLod( tDepth, uv, 0.0 ).r ); }
  vec3 viewPos( vec2 uv, float d ) { return vec3( ( uv * 2.0 - 1.0 ) * cam.zw * d, -d ); }
  float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
`;
// Horizon-based ambient occlusion on reconstructed normals. Output: visibility, linear depth.
export const AO = /* glsl */`${DEPTH}
  uniform vec2 res; uniform float radius, power; uniform float maxDepth;
  void main() {
    float d = viewZ( vUv ); if ( d > maxDepth ) { o = vec4( 1.0, d, 0.0, 1.0 ); return; }
    vec2 e = 1.0 / res; vec3 p = viewPos( vUv, d ), v = normalize( -p );
    float l = viewZ( vUv - vec2( e.x, 0.0 ) ), r = viewZ( vUv + vec2( e.x, 0.0 ) ), b = viewZ( vUv - vec2( 0.0, e.y ) ), t = viewZ( vUv + vec2( 0.0, e.y ) );
    vec3 dx = abs( l - d ) < abs( r - d ) ? p - viewPos( vUv - vec2( e.x, 0.0 ), l ) : viewPos( vUv + vec2( e.x, 0.0 ), r ) - p;
    vec3 dy = abs( b - d ) < abs( t - d ) ? p - viewPos( vUv - vec2( 0.0, e.y ), b ) : viewPos( vUv + vec2( 0.0, e.y ), t ) - p; vec3 n = normalize( cross( dx, dy ) );
    float rp = min( radius / ( 2.0 * cam.w * d ) * res.y, res.y * 0.22 ), rot = ign( gl_FragCoord.xy ), off = fract( rot * 7.13 + ign( gl_FragCoord.yx + 17.0 ) ), sum = 0.0;
    if ( rp < 1.2 ) { o = vec4( 1.0, d, 0.0, 1.0 ); return; }
    for ( int s = 0; s < SLICES; s ++ ) {
      float phi = ( float( s ) + rot ) * 3.14159265 / float( SLICES ); vec2 om = vec2( cos( phi ), sin( phi ) ); vec3 dv = vec3( om, 0.0 ), od = dv - dot( dv, v ) * v, ax = cross( dv, v ), pn = n - ax * dot( n, ax ) / max( dot( ax, ax ), 1e-5 );
      float pl = length( pn ), cn = clamp( dot( pn, v ) / max( pl, 1e-5 ), -1.0, 1.0 ), gm = sign( dot( od, pn ) ) * acos( cn ); vec2 h = vec2( cos( gm + 1.5707963 ), cos( gm - 1.5707963 ) ); h = vec2( -1.0 );
      for ( int k = 0; k < STEPS; k ++ ) { float f = ( float( k ) + off ) / float( STEPS ); vec2 q = om * max( 1.0, f * f * rp ) * e;
        for ( int g = 0; g < 2; g ++ ) { vec2 uv = vUv + ( g == 0 ? q : -q ); vec3 w = viewPos( uv, viewZ( uv ) ) - p; float ll = length( w ), fall = clamp( 1.0 - ( ll * ll ) / ( radius * radius ), 0.0, 1.0 ); float c = mix( -1.0, dot( w, v ) / max( ll, 1e-5 ) - 0.03, fall ); if ( g == 0 ) h.x = max( h.x, c ); else h.y = max( h.y, c ); } }
      float h1 = -acos( clamp( h.y, -1.0, 1.0 ) ), h2 = acos( clamp( h.x, -1.0, 1.0 ) ); h1 = gm + max( h1 - gm, -1.5707963 ); h2 = gm + min( h2 - gm, 1.5707963 );
      sum += pl * 0.25 * ( ( cn + 2.0 * h1 * sin( gm ) - cos( 2.0 * h1 - gm ) ) + ( cn + 2.0 * h2 * sin( gm ) - cos( 2.0 * h2 - gm ) ) );
    }
    float ao = pow( clamp( sum / float( SLICES ), 0.0, 1.0 ), power ); o = vec4( mix( ao, 1.0, smoothstep( maxDepth * 0.6, maxDepth, d ) ), d, 0.0, 1.0 );
  }`;
export const BILATERAL = /* glsl */`
  uniform sampler2D t, g; uniform vec2 dir; void main() { float d = textureLod( g, vUv, 0.0 ).g, w = 0.0; vec4 s = vec4( 0.0 );
    for ( int i = -3; i <= 3; i ++ ) { vec2 u = vUv + dir * float( i ); float q = textureLod( g, u, 0.0 ).g, k = exp( -float( i * i ) * 0.07 ) * exp( -abs( q - d ) / ( 0.03 * d ) ); s += textureLod( t, u, 0.0 ) * k; w += k; } o = s / w; KEEP }`;
// Height fog: raymarched against the sun cascades inside the yard, analytic beyond it. Output: in-scattered light, transmittance.
export const FOG = /* glsl */`${DEPTH} ${SUN_PCF_GLSL}
  uniform mat4 camWorld; uniform sampler2DShadow sunMap; uniform mat4 casc[ 3 ]; uniform vec3 sunDir, sunColor, ambient; uniform float indoor; uniform vec4 fog, slabs; // density, 1 / height, march range, anisotropy
  uniform sampler3D btVolume; uniform vec4 btVolMin, btVolSize;
  float sun( vec3 p ) { for ( int i = 0; i < 3; i ++ ) { vec3 q = ( casc[ i ] * vec4( p, 1.0 ) ).xyz; vec2 l = q.xy - ( i == 1 ? vec2( 0.5, 0.0 ) : i == 2 ? vec2( 0.0, 0.5 ) : vec2( 0.0 ) ); if ( all( greaterThan( l, vec2( 0.004 ) ) ) && all( lessThan( l, vec2( 0.496 ) ) ) ) return texture( sunMap, vec3( q.xy, q.z - 0.0008 ) ); } return 1.0; }
  float hg( float m, float g ) { return 0.0795775 * ( 1.0 - g * g ) / pow( 1.0 + g * g - 2.0 * g * m, 1.5 ); }
  void main() {
    float z = textureLod( tDepth, vUv, 0.0 ).r, d = lin( z ); vec3 v = viewPos( vUv, 1.0 ); float k = length( v ); vec3 rd = mat3( camWorld ) * ( v / k ), ro = camWorld[ 3 ].xyz; float L = z >= 1.0 ? 900.0 : d * k;
    float m = dot( rd, sunDir ), ph = mix( hg( m, fog.w ), hg( m, 0.2 ), 0.45 ), end = min( L, fog.z ); float T = 1.0; vec3 S = vec3( 0.0 ), lampS = vec3( 0.0 );
    float j = ign( gl_FragCoord.xy );
    for ( int i = 0; i < FOG_STEPS; i ++ ) { float a = ( float( i ) + j ) / float( FOG_STEPS ), t = end * a * a, dt = 2.0 * a * end / float( FOG_STEPS ); vec3 p = ro + rd * t; float s0 = fog.x * exp( -max( p.y, 0.0 ) * fog.y ); vec3 q = ( p - btVolMin.xyz ) / btVolSize.xyz; float sky = 1.0; if ( btVolMin.w > 0.0 && all( greaterThan( q, vec3( 0.0 ) ) ) && all( lessThan( q, vec3( 1.0 ) ) ) ) { float hh = 0.5 / btVolSize.w; sky = textureLod( btVolume, vec3( q.xz, clamp( q.y, hh, 1.0 - hh ) / slabs.y ), 0.0 ).a; if ( slabs.x > 0.0 ) lampS += T * s0 * dt * textureLod( btVolume, vec3( q.xz, ( clamp( q.y, hh, 1.0 - hh ) + 1.0 ) / slabs.y ), 0.0 ).rgb; } sky *= slabs.w;
      float dust = 1.0 - smoothstep( 0.15, 0.5, sky ), s = fog.x * exp( -max( p.y, 0.0 ) * fog.y ) * ( 1.0 + indoor * dust ), tr = exp( -s * dt ); // dust hangs in enclosed spaces
      S += T * ( 1.0 - tr ) * ( sunColor * mix( ph, max( ph, 0.16 ) * 1.6, dust ) * sun( p ) + ambient * sky ); T *= tr; }
    if ( L > end ) { float y = max( ro.y + rd.y * end, 0.0 ), len = L - end, a = rd.y * fog.y, od = fog.x * exp( -y * fog.y ) * ( abs( a ) > 1e-5 ? ( 1.0 - exp( -a * len ) ) / a : len ), tr = exp( -clamp( od, 0.0, 30.0 ) ); if ( z >= 1.0 ) tr = mix( 1.0, tr, 0.35 ); S += T * ( 1.0 - tr ) * ( sunColor * ph + ambient ); T *= tr; }
    o = vec4( S + lampS * 0.0796 * slabs.x * 0.6, T );
  }`;
export const COMPOSITE = /* glsl */`${DEPTH} ${SUN_PCF_GLSL}
  uniform sampler2D tColor, tAO, tFog; uniform vec4 on; uniform mat4 camWorld, sunMat, sunMat1; uniform sampler2DShadow sunMap; uniform vec2 lowRes;
  layout(location = 1) out vec4 hist;
  void main() {
    float z = textureLod( tDepth, vUv, 0.0 ).r, d = lin( z ); vec4 px = textureLod( tColor, vUv, 0.0 ); vec3 c = min( max( px.rgb, vec3( 0.0 ) ), vec3( 900.0 ) );
    if ( c.r != c.r || c.g != c.g || c.b != c.b ) c = vec3( 0.0 );
    vec2 st = vUv * lowRes - 0.5, b = floor( st ), f = st - b; float w = 0.0, ao = 0.0; vec4 fg = vec4( 0.0 );
    for ( int i = 0; i < 4; i ++ ) { vec2 q = vec2( i & 1, i >> 1 ), u = ( b + q + 0.5 ) / lowRes; vec2 g = textureLod( tAO, u, 0.0 ).rg; float k = ( q.x > 0.5 ? f.x : 1.0 - f.x ) * ( q.y > 0.5 ? f.y : 1.0 - f.y ) + 1e-3; k /= 1e-3 + abs( lin( z ) - g.g ) / d; ao += g.r * k; if ( on.y > 0.0 ) fg += textureLod( tFog, u, 0.0 ) * k; w += k; }
    ao /= w; fg /= w;
    if ( on.x > 0.0 && z < 1.0 ) {
      vec3 p = ( camWorld * vec4( viewPos( vUv, d ), 1.0 ) ).xyz; vec3 q = ( sunMat * vec4( p, 1.0 ) ).xyz; float s = 1.0; // direct sunlight must not be dimmed by ambient occlusion
      if ( any( lessThan( q.xy, vec2( 0.004 ) ) ) || any( greaterThan( q.xy, vec2( 0.496 ) ) ) ) q = ( sunMat1 * vec4( p, 1.0 ) ).xyz;
      s = texture( sunMap, vec3( q.xy, q.z - 0.001 ) ); float a = mix( ao, 1.0, 0.6 * s ); vec3 alb = clamp( c * 1.2, 0.0, 0.6 ); c *= mix( vec3( a ), a / ( 1.0 - alb * ( 1.0 - a ) ), 0.7 );
    }
    if ( on.y > 0.0 ) { if ( px.a > 0.82 && px.a < 0.9 ) fg = mix( fg, vec4( 0.0, 0.0, 0.0, 1.0 ), 0.6 ); c = c * fg.a + fg.rgb; }
    o = vec4( c, 1.0 );
  }`;
// Temporal resolve of the world (the viewmodel is drawn later). Alpha of the input is reactivity: soldiers and particles lean on the current frame.
export const TEMPORAL = /* glsl */`${DITHER} 
  uniform sampler2D tColor, tDepth, tPrev, tWorld; uniform mat4 reproj, ride; uniform vec2 res, jitter; uniform float blend, riding;
  vec3 enc( vec3 c ) { c /= 1.0 + max( c.r, max( c.g, c.b ) ); return vec3( dot( c, vec3( 0.25, 0.5, 0.25 ) ), c.r * 0.5 - c.b * 0.5, dot( c, vec3( -0.25, 0.5, -0.25 ) ) ); }
  vec3 dec( vec3 y ) { vec3 c = max( vec3( y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z ), 0.0 ); return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 1e-3 ); }
  vec3 past( vec2 uv ) { vec2 p = uv * res, c = floor( p - 0.5 ) + 0.5, f = p - c, w0 = f * ( -0.5 + f * ( 1.0 - 0.5 * f ) ), w1 = 1.0 + f * f * ( -2.5 + 1.5 * f ), w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), w3 = f * f * ( -0.5 + 0.5 * f ), w12 = w1 + w2, i = 1.0 / res, a = ( c - 1.0 ) * i, b = ( c + w2 / w12 ) * i, d = ( c + 2.0 ) * i;
    vec4 s = vec4( enc( textureLod( tPrev, b, 0.0 ).rgb ), 1.0 ) * w12.x * w12.y + vec4( enc( textureLod( tPrev, vec2( a.x, b.y ), 0.0 ).rgb ), 1.0 ) * w0.x * w12.y + vec4( enc( textureLod( tPrev, vec2( d.x, b.y ), 0.0 ).rgb ), 1.0 ) * w3.x * w12.y + vec4( enc( textureLod( tPrev, vec2( b.x, a.y ), 0.0 ).rgb ), 1.0 ) * w12.x * w0.y + vec4( enc( textureLod( tPrev, vec2( b.x, d.y ), 0.0 ).rgb ), 1.0 ) * w12.x * w3.y; return s.rgb / s.a; }
  void main() {
    ivec2 p = ivec2( gl_FragCoord.xy ), hi = ivec2( res ) - 1; vec3 m1 = vec3( 0.0 ), m2 = vec3( 0.0 ), mn = vec3( 9.0 ), mx = vec3( -9.0 ), now = vec3( 0.0 ); float ws = 0.0, react = 0.0, zn = 2.0, body = 0.0, seen = 0.0; vec2 on = vec2( 0.0 );
    for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { ivec2 q = clamp( p + ivec2( x, y ), ivec2( 0 ), hi ); vec3 c = enc( texelFetch( tColor, q, 0 ).rgb ); float z = 2.0, k = 0.0; if ( LITE == 0 || x == 0 || y == 0 ) { z = texelFetch( tDepth, q, 0 ).r; k = texelFetch( tWorld, q, 0 ).a; if ( x == 0 && y == 0 ) body = step( 0.7, k ); } vec2 d = vec2( x, y ) - jitter * res; float w = exp( -NARROW * dot( d, d ) );
      m1 += c; m2 += c * c; mn = min( mn, c ); mx = max( mx, c ); now += c * w; ws += w; react = max( react, k * ( x == 0 && y == 0 ? 1.0 : 0.7 ) ); if ( z < zn ) { zn = z; on = vec2( x, y ); } }
    now /= ws; m1 /= 9.0; vec3 sd = sqrt( max( m2 / 9.0 - m1 * m1, 0.0 ) ); vec2 uv = vUv + on / res; bool kin = riding > 0.0 && react > 0.45; vec4 cp = vec4( uv * 2.0 - 1.0, zn * 2.0 - 1.0, 1.0 ), h = kin ? ride * cp : reproj * cp; if ( kin ) react = 0.22; vec2 vel = uv - jitter - ( h.xy / h.w * 0.5 + 0.5 ), u = vUv - vel;
    float px = length( vel * res ), a = max( blend, mix( 0.07, 0.5, react * react ) );
    seen = body; if ( ! kin ) { float was = textureLod( tPrev, u, 0.0 ).a; a = max( a, body > 0.5 ? 0.95 * smoothstep( 0.45, 0.05, was ) : react < 0.45 ? 0.95 * smoothstep( 0.05, 0.3, was ) : 0.0 ); seen = mix( was, body, max( a, 0.34 ) ); } // the history remembers where bodies stood: ground they have left and ground they step onto start afresh, so nobody trails or shines through
    if ( h.w <= 0.0 || any( lessThan( u, vec2( 0.0 ) ) ) || any( greaterThan( u, vec2( 1.0 ) ) ) ) a = 1.0;
    if ( a < 1.0 ) { vec3 g = past( u ), e = sd * mix( 1.7, 1.1, clamp( px * 0.25, 0.0, 1.0 ) ) + 1e-4, lo = max( mn, m1 - e ), up = min( mx, m1 + e ), ce = 0.5 * ( lo + up ), ex = 0.5 * ( up - lo ) + 1e-4, dv = g - ce, r = abs( dv / ex ); g = ce + dv / max( 1.0, max( r.x, max( r.y, r.z ) ) ); if ( dot( g, g ) < 1e6 ) now = mix( g, now, a ); } // a bad frame must not live on in the history
    now = dec( now ); if ( ! ( dot( now, now ) < 1e12 ) ) now = vec3( 0.0 ); o = vec4( dith( now ), clamp( seen, 0.0, 1.0 ) );
  }`;
// Hands the finished world to the viewmodel pass; at speed the static world smears away from the vanishing point near the borders. Whatever travels along (van, partner, cars) stays sharp.
// Half a step of noise before the small float formats of the low tier (6 mantissa bits, 5 in blue), so dark gradients do not band.
export const COPY = /* glsl */`${DITHER} uniform sampler2D t, tWorld; uniform vec4 rush; void main() { ivec2 px = ivec2( gl_FragCoord.xy ); vec3 c = texelFetch( t, px, 0 ).rgb; if ( rush.z > 0.0 && texelFetch( tWorld, px, 0 ).a < 0.3 ) { vec2 d = vUv - rush.xy; float r = length( d * vec2( rush.w, 1.0 ) ), k = rush.z * smoothstep( 0.22, 0.85, r ); if ( k > 0.002 ) { float n = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ); float w = 1.0; for ( int i = 1; i < 13; i ++ ) { vec2 u = vUv - d * k * ( float( i ) - n ) / 12.0; float g = step( textureLod( tWorld, u, 0.0 ).a, 0.3 ); c += textureLod( t, u, 0.0 ).rgb * g; w += g; } c /= w; } } o = vec4( dith( c ), 0.0 ); }`; // alpha 0 marks the world, the gun writes 1: its coverage guides the sharpening
export const HISTORY = `${DEPTH} uniform sampler2D tColor; void main() { o = vec4( min( textureLod( tColor, vUv, 0.0 ).rgb, vec3( 60.0 ) ), min( viewZ( vUv ), 900.0 ) ); }`;
// Lens pass: viewmodel contact shading, near-field defocus of the weapon while aiming, camera motion blur of the world.
export const LENS = /* glsl */`${DEPTH}
  uniform sampler2D tColor, tWorldDepth, tViewAO, tWorld; uniform vec4 camW; uniform mat4 reproj; uniform vec3 dof; uniform vec4 sight; uniform vec2 res; uniform float shutter, viewAO;
  float coc( vec2 uv ) { float z = textureLod( tDepth, uv, 0.0 ).r; if ( z >= 1.0 ) return 0.0; float k = dof.z * ( 1.0 - smoothstep( dof.x, dof.y, lin( z ) ) ); if ( sight.z > 0.0 ) k *= smoothstep( sight.z, sight.z * 1.06, length( ( uv - sight.xy ) * vec2( sight.w, 1.0 ) ) ); return k; }
  vec3 pick( vec2 uv ) { vec3 c = textureLod( tColor, uv, 0.0 ).rgb; if ( viewAO > 0.0 ) c *= textureLod( tViewAO, uv, 0.0 ).r; return c; }
  void main() {
    float soft = 0.0; vec3 c = pick( vUv ); float z = textureLod( tDepth, vUv, 0.0 ).r; float n = ign( gl_FragCoord.xy );
    if ( dof.z > 0.25 ) { float own = coc( vUv ), wsum = 1.0; vec3 s = c; vec2 px = 1.0 / res;
      for ( int i = 0; i < TAPS; i ++ ) { float r = sqrt( ( float( i ) + 0.5 ) / float( TAPS ) ) * dof.z, a = float( i ) * 2.39996323 + n * 6.2831853; vec2 u = vUv + vec2( cos( a ), sin( a ) ) * r * px; float k = coc( u ); float w = smoothstep( r - 1.5, r + 1.5, max( k, min( own, k + own * 0.35 ) ) ) * step( 0.05, max( k, own ) ); // only the soft gun spreads: street and soldiers stay sharp
        vec3 q = pick( u ); s += q * w; wsum += w; }
      soft = smoothstep( 1.0, 5.0, wsum ); c = mix( c, s / wsum, soft ); }
    if ( shutter > 0.0 && z >= 1.0 && textureLod( tWorld, vUv, 0.0 ).a < 0.3 ) { float wz = textureLod( tWorldDepth, vUv, 0.0 ).r; vec4 q = reproj * vec4( vec3( vUv, wz ) * 2.0 - 1.0, 1.0 ); vec2 vel = ( vUv - ( q.xy / q.w * 0.5 + 0.5 ) ) * shutter; float l = length( vel ); if ( l > 0.0 ) vel *= min( 1.0, 0.018 / l ) * smoothstep( 0.05, 0.22, length( ( vUv - 0.5 ) * vec2( res.x / res.y, 1.0 ) ) );
      if ( length( vel * res ) > 0.7 ) { vec3 s = c; float w = 1.0; for ( int i = 0; i < 14; i ++ ) { vec2 u = vUv + vel * ( ( float( i ) + n ) / 14.0 - 0.5 ); if ( textureLod( tDepth, u, 0.0 ).r >= 1.0 && textureLod( tWorld, u, 0.0 ).a < 0.3 ) { s += textureLod( tColor, u, 0.0 ).rgb; w += 1.0; } } c = s / w; } }
    o = vec4( c, soft );
  }`;
// Averages the rotated spiral over the 3x3 footprint its interleaved noise is balanced for. In-focus pixels (alpha 0) pass through.
export const DEFOCUS = /* glsl */`uniform sampler2D t; void main() { ivec2 p = ivec2( gl_FragCoord.xy ), hi = textureSize( t, 0 ) - 1; vec4 c = texelFetch( t, p, 0 ); if ( c.a > 0.0 ) { vec4 s = vec4( 0.0 ); for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec4 q = texelFetch( t, clamp( p + ivec2( x, y ), ivec2( 0 ), hi ), 0 ); s += vec4( q.rgb, 1.0 ) * q.a; } c.rgb = mix( c.rgb, s.rgb / s.a, c.a ); } o = vec4( c.rgb, 1.0 ); }`;
export const DOWN = /* glsl */`uniform sampler2D t; uniform vec2 px; uniform float first; float lu( vec3 c ) { return max( c.r, max( c.g, c.b ) ); }
  vec3 s( float x, float y ) { return min( textureLod( t, vUv + px * vec2( x, y ), 0.0 ).rgb, vec3( 120.0 ) ); }
  void main() { if ( LITE == 1 && first > 0.0 ) { vec3 p = s( -1., -1. ), q = s( 1., -1. ), r = s( -1., 1. ), v = s( 1., 1. ); vec4 k = 1.0 / ( 1.0 + first * vec4( lu( p ), lu( q ), lu( r ), lu( v ) ) ); o = vec4( ( p * k.x + q * k.y + r * k.z + v * k.w ) / dot( k, vec4( 1.0 ) ), 1.0 ); return; }
    vec3 a = s( -1., -1. ) + s( 1., -1. ) + s( -1., 1. ) + s( 1., 1. ), e = s( 0., 0. ); vec3 b0 = s( -2., -2. ), b1 = s( 0., -2. ), b2 = s( 2., -2. ), b3 = s( -2., 0. ), b4 = s( 2., 0. ), b5 = s( -2., 2. ), b6 = s( 0., 2. ), b7 = s( 2., 2. );
    if ( first > 0.0 ) { vec3 g0 = a * 0.25, g1 = ( b0 + b1 + b3 + e ) * 0.25, g2 = ( b1 + b2 + e + b4 ) * 0.25, g3 = ( b3 + e + b5 + b6 ) * 0.25, g4 = ( e + b4 + b6 + b7 ) * 0.25; float w0 = 0.5 / ( 1.0 + first * lu( g0 ) ), w1 = 0.125 / ( 1.0 + first * lu( g1 ) ), w2 = 0.125 / ( 1.0 + first * lu( g2 ) ), w3 = 0.125 / ( 1.0 + first * lu( g3 ) ), w4 = 0.125 / ( 1.0 + first * lu( g4 ) ); o = vec4( ( g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4 ) / ( w0 + w1 + w2 + w3 + w4 ), 1.0 ); }
    else o = vec4( a * 0.125 + e * 0.125 + ( b0 + b2 + b5 + b7 ) * 0.03125 + ( b1 + b3 + b4 + b6 ) * 0.0625, 1.0 ); }`;
export const UP = /* glsl */`uniform sampler2D t, base; uniform vec2 px; uniform float mixAmt; void main() { vec3 c = textureLod( t, vUv, 0.0 ).rgb * 4.0; for ( int i = 0; i < 4; i ++ ) { vec2 d = vec2( ( i & 1 ) * 2 - 1, ( i >> 1 ) * 2 - 1 ); c += textureLod( t, vUv + d * px, 0.0 ).rgb + 2.0 * textureLod( t, vUv + ( ( i & 1 ) == 0 ? vec2( d.y, 0.0 ) : vec2( 0.0, d.y ) ) * px, 0.0 ).rgb; } o = vec4( mix( textureLod( base, vUv, 0.0 ).rgb, c / 16.0, mixAmt ), 1.0 ); }`;
// Centre-weighted log-average metering with asymmetric adaptation.
export const EXPOSURE = /* glsl */`uniform sampler2D t, prev; uniform vec4 ev; uniform float rate, snap, lod; void main() { float s = 0.0, w = 0.0; for ( int y = 0; y < 9; y ++ ) for ( int x = 0; x < 16; x ++ ) { vec2 u = ( vec2( x, y ) + 0.5 ) / vec2( 16.0, 9.0 ), c = u - vec2( 0.5, 0.48 ); float k = exp( -dot( c, c ) * 5.0 ), l = dot( textureLod( t, u, lod ).rgb, vec3( 0.2126, 0.7152, 0.0722 ) ); s += k * log( clamp( l, 0.004, 6.0 ) ); w += k; }
    float e = clamp( ev.x * pow( exp( s / w ), -ev.y ), ev.z, ev.w ), p = textureLod( prev, vec2( 0.5 ), 0.0 ).r; o = vec4( snap > 0.5 || ! ( p > 0.0 ) ? e : p * pow( e / p, 1.0 - exp( -rate * ( e < p ? 2.2 : 1.0 ) ) ), 0.0, 0.0, 1.0 ); }`;
export const GRADE = /* glsl */`
  uniform sampler2D t, bloom, tExp; uniform vec2 res; uniform float time, bloomAmt, aberration, vignette, hurt, pulse, dead, flash, night, toe; uniform vec4 heat[ 6 ];
  // AgX display transform (after Troy Sobotka, polynomial fit by Benjamin Wrensch)
  vec3 agx( vec3 c ) { const mat3 A = mat3( 0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104 ); c = A * c; c = clamp( log2( max( c, 1e-10 ) ), -12.47393, 4.026069 ); c = ( c + 12.47393 ) / 16.5; vec3 x2 = c * c, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232; }
  vec3 agxOut( vec3 c ) { const mat3 B = mat3( 1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116 ); return B * c; }
  // Heat haze: two octaves of rising value noise as a displacement, so there is no ribbon and no rim.
  vec2 hh( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.xx + q.yz ) * q.zy ) - 0.5; }
  vec2 haze( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); return mix( mix( hh( i ), hh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hh( i + vec2( 0.0, 1.0 ) ), hh( i + 1.0 ), f.x ), f.y ); }
  void main() {
    vec2 uv = vUv; for ( int i = 0; i < 6; i ++ ) if ( heat[ i ].w > 0.0 ) { vec2 d = ( vUv - heat[ i ].xy ) * vec2( res.x / res.y, 1.0 ); float k = heat[ i ].w * smoothstep( heat[ i ].z, 0.0, length( d ) ); vec2 p = d / heat[ i ].z; uv += min( k, 1.0 ) * min( heat[ i ].z, 0.35 ) * 0.022 * ( haze( p * 5.0 + vec2( 0.0, -time ) ) + 0.6 * haze( p * 11.0 + vec2( 3.7, -time * 2.1 ) ) ) * vec2( 1.0, 0.6 ); }
    vec2 r = uv - 0.5; float r2 = dot( r, r ); vec2 ca = r * r2 * ( aberration + 0.012 * hurt ); vec3 c;
    vec4 px = textureLod( t, uv, 0.0 ); c = px.rgb; if ( LITE == 0 || hurt > 0.01 ) { c.r = textureLod( t, uv - ca, 0.0 ).r; c.b = textureLod( t, uv + ca, 0.0 ).b; } // small screens keep every texel in register
    vec3 b = textureLod( bloom, uv, 0.0 ).rgb; c = mix( c, b, bloomAmt );
    float ex = textureLod( tExp, vec2( 0.5 ), 0.0 ).r; c *= mix( vec3( 1.0 ), vec3( 0.84, 0.98, 1.24 ), night ); c *= ex * ( 1.0 + flash ) * ( 1.0 - vignette * smoothstep( 0.12, 0.62, r2 * 1.15 ) );
    float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = mix( vec3( l ), c, 1.06 );
    c = agx( c );
    // look: contrast through the midtones with a readable toe, cool shadows against warm highlights, full saturation returned to the midtones
    float y = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = pow( max( c, 0.0 ), vec3( mix( mix( 1.26, 1.10, night ), mix( 1.5, 1.38, night ), smoothstep( 0.0, 0.36, y ) ) ) ) * 1.2; y = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = mix( vec3( y ), c, mix( 1.34, 1.26, night ) );
    c *= mix( vec3( 0.93, 1.0, 1.075 ), vec3( 1.035, 1.0, 0.945 ), smoothstep( 0.05, 0.62, y ) );
    c *= mix( vec3( 1.0 ), mix( vec3( 0.90, 0.98, 1.12 ), vec3( 1.03, 1.0, 0.95 ), smoothstep( 0.04, 0.45, y ) ), night ); c += night * vec3( 0.004, 0.007, 0.014 );
    c = clamp( agxOut( c ), 0.0, 1.0 ); { float m = max( c.r, max( c.g, c.b ) ); c *= m / ( m + toe * exp( -m * m * 39.0 ) + 1e-4 ); } // deepens blacks along a curve that never clips and is gone by the midtones
    if ( hurt + pulse + dead > 0.001 ) { float yy = dot( c, vec3( 0.3, 0.59, 0.11 ) ), edge = smoothstep( 0.10, 0.46, r2 ), h = clamp( hurt, 0.0, 1.0 ); c = mix( c, vec3( yy ), clamp( h * 0.86 + pulse * 0.25 + dead * 0.3, 0.0, 0.96 ) ); c = mix( c, c * c * ( 3.0 - 2.0 * c ), h * 0.45 ); // drained, harder contrast, vision closing in: no colour cast
      c *= 1.0 - edge * clamp( h * 0.72 + pulse * 0.4, 0.0, 0.85 ); c *= 1.0 - dead * 0.55; }
    o = vec4( c + ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0, clamp( px.a, 0.0, 1.0 ) );
  }`;
// Weapon and hands on the low tier, which has no multisampling: smooths along the edge, at the resolution the edge was drawn in.
export const EDGE = /* glsl */`uniform sampler2D t;
  #define Y( v ) dot( v, vec3( 0.3, 0.59, 0.11 ) )
  #define A( x, y ) texelFetchOffset( t, p, 0, ivec2( x, y ) )
  void main() { ivec2 p = ivec2( gl_FragCoord.xy ); vec4 m = texelFetch( t, p, 0 ); o = m; vec4 n = A( 0, 1 ), s = A( 0, -1 ), w = A( -1, 0 ), g = A( 1, 0 ); if ( max( max( n.a, s.a ), max( w.a, max( g.a, m.a ) ) ) < 0.05 ) return;
    vec4 q = vec4( Y( n.rgb ), Y( s.rgb ), Y( w.rgb ), Y( g.rgb ) ); float ym = Y( m.rgb ), lo = min( ym, min( min( q.x, q.y ), min( q.z, q.w ) ) ), hi = max( ym, max( max( q.x, q.y ), max( q.z, q.w ) ) ); if ( hi - lo < max( 0.025, hi * 0.10 ) ) return;
    vec2 e = 1.0 / vec2( textureSize( t, 0 ) ); vec4 a = textureLod( t, vUv + e * vec2( -0.5, 0.5 ), 0.0 ), b = textureLod( t, vUv + e * 0.5, 0.0 ), c = textureLod( t, vUv - e * 0.5, 0.0 ), d = textureLod( t, vUv + e * vec2( 0.5, -0.5 ), 0.0 ); vec4 l = vec4( Y( a.rgb ), Y( b.rgb ), Y( c.rgb ), Y( d.rgb ) );
    vec2 k = vec2( l.z + l.w - l.x - l.y, l.x + l.z - l.y - l.w ); k = clamp( k / ( min( abs( k.x ), abs( k.y ) ) + max( dot( l, vec4( 0.03 ) ), 0.004 ) ), -6.0, 6.0 ) * e;
    vec4 u = 0.5 * ( textureLod( t, vUv - k / 6.0, 0.0 ) + textureLod( t, vUv + k / 6.0, 0.0 ) ), v = 0.5 * u + 0.25 * ( textureLod( t, vUv - k * 0.5, 0.0 ) + textureLod( t, vUv + k * 0.5, 0.0 ) ); float yv = Y( v.rgb ); o = yv < lo || yv > hi ? u : v; }`;
export const OUTPUT = /* glsl */`
  uniform sampler2D t; uniform vec2 src, dst; uniform float sharpen, grain, seed;
  float h( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  void main() {
    vec2 e = 1.0 / src; vec3 c;
    if ( src.x < dst.x - 0.5 ) { // enlarged: a cubic in five reads keeps what a straight stretch blurs away, and sharpens by the depth of its lobes
      vec2 p0 = vUv * src, k = floor( p0 - 0.5 ) + 0.5, f = p0 - k; float S = 0.5 + 0.5 * sharpen;
      vec2 w0 = f * ( -S + f * ( 2.0 * S - S * f ) ), w3 = f * f * ( S * f - S ), w2 = f * ( S + f * ( 3.0 - 2.0 * S + ( S - 2.0 ) * f ) ), w12 = 1.0 - w0 - w3, a = ( k - 1.0 ) * e, b = ( k + w2 / w12 ) * e, d = ( k + 2.0 ) * e;
      vec4 m = textureLod( t, b, 0.0 ), n = textureLod( t, vec2( b.x, d.y ), 0.0 ), s = textureLod( t, vec2( b.x, a.y ), 0.0 ), w = textureLod( t, vec2( a.x, b.y ), 0.0 ), g = textureLod( t, vec2( d.x, b.y ), 0.0 ), l = vec4( n.a, s.a, w.a, g.a ), q = vec4( w12.x * w3.y, w12.x * w0.y, w0.x * w12.y, w3.x * w12.y );
      float same = 1.0 - smoothstep( 0.05, 0.4, max( max( l.x, l.y ), max( l.z, max( l.w, m.a ) ) ) - min( min( l.x, l.y ), min( l.z, min( l.w, m.a ) ) ) ), q0 = w12.x * w12.y; // 0 across the outline of the gun: its coverage is already right
      vec3 mn = min( m.rgb, min( min( n.rgb, s.rgb ), min( w.rgb, g.rgb ) ) ), mx = max( m.rgb, max( max( n.rgb, s.rgb ), max( w.rgb, g.rgb ) ) ), over = 0.25 * ( mx - mn ); c = mix( m.rgb, clamp( ( m.rgb * q0 + n.rgb * q.x + s.rgb * q.y + w.rgb * q.z + g.rgb * q.w ) / ( q0 + q.x + q.y + q.z + q.w ), mn - over, mx + over ), same );
    } else {
      vec4 m = textureLod( t, vUv, 0.0 ); c = m.rgb;
      vec4 n = textureLod( t, vUv + vec2( 0.0, e.y ), 0.0 ), s = textureLod( t, vUv - vec2( 0.0, e.y ), 0.0 ), w = textureLod( t, vUv - vec2( e.x, 0.0 ), 0.0 ), g = textureLod( t, vUv + vec2( e.x, 0.0 ), 0.0 ), f = vec4( n.a, s.a, w.a, g.a );
      float same = 1.0 - smoothstep( 0.05, 0.4, max( max( f.x, f.y ), max( f.z, max( f.w, m.a ) ) ) - min( min( f.x, f.y ), min( f.z, min( f.w, m.a ) ) ) ); // 0 across the outline of the gun: its coverage is already right
      if ( same > 0.0 ) {
        vec3 mn = min( m.rgb, min( min( n.rgb, s.rgb ), min( w.rgb, g.rgb ) ) ), mx = max( m.rgb, max( max( n.rgb, s.rgb ), max( w.rgb, g.rgb ) ) ), a = sqrt( clamp( min( mn, 1.0 - mx ) / max( mx, 1e-3 ), 0.0, 1.0 ) ) * -mix( 0.0, 0.2, sharpen * same ) * smoothstep( 0.02, 0.09, max( mx.r - mn.r, max( mx.g - mn.g, mx.b - mn.b ) ) ); c = clamp( ( c + ( n.rgb + s.rgb + w.rgb + g.rgb ) * a ) / ( 1.0 + 4.0 * a ), mn, mx ); } }
    vec2 p = gl_FragCoord.xy; float y = dot( c, vec3( 0.3, 0.59, 0.11 ) ), q = LITE == 1 ? h( p + seed * 61.7 ) * 1.4 - 0.7 : h( p + seed * 61.7 ) + h( p + seed * 31.3 + 71.0 ) - 1.0; c += q * ( grain * ( LITE == 1 ? 0.4 : 1.0 ) * ( 0.35 + 0.65 * ( 1.0 - y ) ) + 0.5 / 255.0 );
    o = vec4( c, 1.0 );
  }`;
