import * as THREE from 'three';
import { pass, blit, target } from './fullscreen.js';

// Single-scattering atmosphere (Rayleigh, Mie, ozone) with an isotropic multiple-scattering term, integrated once into a small map.
const ATMOSPHERE = /* glsl */`
  const float R0 = 6360.0, R1 = 6460.0; const vec3 BR = vec3( 5.802, 13.558, 33.1 ) * 1e-3, BO = vec3( 0.650, 1.881, 0.085 ) * 1e-3; const float BM = 2.6e-3, BMA = 2.9e-3;
  float hit( vec3 p, vec3 d, float r ) { float b = dot( p, d ), c = dot( p, p ) - r * r, h = b * b - c; return h < 0.0 ? -1.0 : -b + sqrt( h ); }
  vec3 dens( float h ) { return vec3( exp( -h / 8.0 ), exp( -h / 1.2 ), max( 0.0, 1.0 - abs( h - 25.0 ) / 15.0 ) ); }
  vec3 trans( vec3 p, vec3 d ) { float L = hit( p, d, R1 ); vec3 od = vec3( 0.0 ); for ( int i = 0; i < 24; i ++ ) od += dens( length( p + d * L * ( float( i ) + 0.5 ) / 24.0 ) - R0 ); od *= L / 24.0; return exp( -( BR * od.x + BMA * od.y + BO * od.z ) ); }
  vec3 sky( vec3 d, vec3 s ) {
    vec3 p = vec3( 0.0, R0 + 0.2, 0.0 ); d.y = max( d.y, 0.0015 ); d = normalize( d ); float L = hit( p, d, R1 ), m = dot( d, s ), g = 0.76;
    float pr = 0.0596831 * ( 1.0 + m * m ), pm = 0.1193662 * ( 1.0 - g * g ) * ( 1.0 + m * m ) / ( ( 2.0 + g * g ) * pow( 1.0 + g * g - 2.0 * g * m, 1.5 ) );
    vec3 od = vec3( 0.0 ), sum = vec3( 0.0 ); float t0 = 0.0;
    for ( int i = 0; i < 40; i ++ ) { float t1 = L * pow( ( float( i ) + 1.0 ) / 40.0, 2.2 ), dt = t1 - t0; vec3 q = p + d * ( t0 + dt * 0.5 ), n = dens( length( q ) - R0 ); t0 = t1; od += n * dt;
      vec3 T = exp( -( BR * od.x + BMA * od.y + BO * od.z ) ), S = trans( q, s ), sc = BR * n.x + BM * n.y; sum += dt * T * ( S * ( BR * n.x * pr + BM * n.y * pm ) + sc * 0.028 * ( 0.35 + 0.65 * S ) ); }
    return sum; }
`;
export const SUN_DIR = new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(115)) * Math.cos(THREE.MathUtils.degToRad(25)), Math.sin(THREE.MathUtils.degToRad(25)), Math.cos(THREE.MathUtils.degToRad(115)) * Math.cos(THREE.MathUtils.degToRad(25))).normalize();
export const SKY_GAIN = 19;

export const SKY_GLSL = /* glsl */`
  uniform sampler2D skyLut; uniform sampler2D clouds; uniform vec3 sunDir; uniform vec3 sunTint; uniform float cloudsOn, night;
  vec3 skyBase( vec3 d ) { float u = acos( clamp( dot( normalize( d.xz + 1e-5 ), normalize( sunDir.xz ) ), -1.0, 1.0 ) ) / 3.14159265; return texture( skyLut, vec2( mix( 0.5 / 128.0, 127.5 / 128.0, u ), mix( 0.5 / 128.0, 127.5 / 128.0, sqrt( clamp( asin( clamp( d.y, 0.0, 1.0 ) ) / 1.5707963, 0.0, 1.0 ) ) ) ) ).rgb; }
  float nh( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  // City night: deep blue air, sodium glow trapped under broken cloud, a few stars in the gaps, a moon with a lit rim of cloud around it.
  vec3 nightSky( vec3 d ) {
    float h = clamp( d.y, 0.0, 1.0 ), az = atan( d.z, d.x ), town = 0.62 + 0.38 * sin( az * 1.0 + 0.8 ) * sin( az * 2.0 - 0.4 ), m = max( dot( d, sunDir ), 0.0 );
    vec3 c = mix( vec3( 0.040, 0.058, 0.110 ), vec3( 0.011, 0.021, 0.056 ), sqrt( h ) ), glow = vec3( 0.30, 0.165, 0.075 ) * ( town * exp( -h * 5.5 ) * 0.62 ); float T = 1.0; vec3 k = vec3( 0.0 );
    if ( cloudsOn > 0.0 ) { float el = asin( h ) / 1.5707963, a = az / 6.2831853 + 0.5; k = textureLod( clouds, vec2( a, 1.0 - pow( el, 0.6 ) ), 0.0 ).rgb; k *= k; T = k.r; }
    vec3 g = floor( d * 260.0 ), f = fract( d * 260.0 ) - 0.5; float st = nh( g ); c += T * T * smoothstep( 0.12, 0.5, h ) * step( 0.9968, st ) * smoothstep( 0.30, 0.05, length( f ) ) * vec3( 0.75, 0.85, 1.0 ) * ( 0.25 + 260.0 * ( st - 0.9968 ) );
    c += sunTint * ( 0.10 * pow( m, 60.0 ) + 0.022 * pow( m, 7.0 ) ); float under = 1.0 - T, thick = clamp( k.b * 1.6 + 0.25, 0.0, 1.0 );
    vec3 cl = vec3( 0.150, 0.098, 0.064 ) * ( 0.35 + 0.9 * town * exp( -h * 1.9 ) ) * thick + vec3( 0.018, 0.026, 0.050 ) + sunTint * k.g * ( 0.05 + 0.55 * pow( m, 14.0 ) );
    return ( c * T + cl * under ) * vec3( 0.23, 0.225, 0.20 ) + glow * 0.62; }
  vec3 skyColor( vec3 d ) {
    if ( night > 0.5 ) return nightSky( d );
    vec3 c = skyBase( d ); float el = asin( clamp( d.y, 0.0, 1.0 ) ) / 1.5707963;
    if ( cloudsOn > 0.0 && d.y > 0.0 ) {
      float a = atan( d.z, d.x ) / 6.2831853 + 0.5; vec2 uv = vec2( a, 1.0 - pow( el, 0.6 ) );
      vec2 gx = vec2( dFdx( d.y ), 0.0 ); vec3 k = textureLod( clouds, uv, 0.0 ).rgb; k *= k; float T = k.r, m = dot( d, sunDir );
      vec3 haze = skyBase( normalize( vec3( d.x, 0.03, d.z ) ) ), lit = sunTint * k.g * 2.6 * ( 0.8 + 1.1 * pow( max( m, 0.0 ), 6.0 ) ) + skyBase( vec3( 0.0, 1.0, 0.0 ) ) * vec3( 1.25, 1.12, 1.0 ) * k.b * 2.2;
      float far = exp( -max( d.y, 0.0 ) * 9.0 ); c = c * T + mix( lit, haze * ( 1.0 - T ), far * 0.85 );
    }
    return c; }
`;

export function createSky(renderer) {
  const lut = target(128, 128, { wrapS: THREE.ClampToEdgeWrapping }), bake = pass(/* glsl */`${ATMOSPHERE} uniform vec3 s; void main() { float a = ( gl_FragCoord.x - 0.5 ) / 127.0 * 3.14159265, e = pow( ( gl_FragCoord.y - 0.5 ) / 127.0, 2.0 ) * 1.5707963; vec2 h = normalize( s.xz ); vec2 r = vec2( h.x * cos( a ) - h.y * sin( a ), h.x * sin( a ) + h.y * cos( a ) ); vec3 c = sky( vec3( r.x * cos( e ), sin( e ), r.y * cos( e ) ), s ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); o = vec4( mix( vec3( l ), c, 1.0 ) * ${SKY_GAIN.toFixed(1)}, 1.0 ); }`, { s: { value: SUN_DIR } });
  blit(renderer, bake, lut);
  const one = target(1, 1, { type: THREE.FloatType }), sunMat = pass(`${ATMOSPHERE} uniform vec3 s; void main() { o = vec4( trans( vec3( 0.0, R0 + 0.2, 0.0 ), s ), 1.0 ); }`, { s: { value: SUN_DIR } }); blit(renderer, sunMat, one); const px = new Float32Array(4); renderer.readRenderTargetPixels(one, 0, 0, 1, 1, px); renderer.setRenderTarget(null);
  bake.dispose(); sunMat.dispose(); one.dispose();
  const m = Math.max(px[0], 1e-3), sunColor = new THREE.Color(1, Math.pow(px[1] / m, 1.05), Math.pow(px[2] / m, 1.15));
  const uniforms = { skyLut: { value: lut.texture }, clouds: { value: null }, cloudsOn: { value: 0 }, sunDir: { value: SUN_DIR }, sunTint: { value: new THREE.Color().copy(sunColor) }, disc: { value: 1 }, night: { value: 0 }, ground: { value: new THREE.Color(.17, .145, .12) } };
  // alpha 0.31: left out of the speed smear, yet still enough for the temporal pass, so roofs and leaves against the sky are anti-aliased
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms,
    vertexShader: 'out vec3 vDir; void main() { vDir = ( modelMatrix * vec4( position, 0.0 ) ).xyz; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * vDir, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`in vec3 vDir; layout(location = 0) out vec4 o; uniform float disc; uniform vec3 ground; ${SKY_GLSL}
      void main() { vec3 d = normalize( vDir ), c = skyColor( vec3( d.x, max( d.y, 0.0 ), d.z ) ); float m = dot( d, sunDir );
        if ( night > 0.5 ) { float r = acos( clamp( m, -1.0, 1.0 ) ) / 0.017; vec3 mx = normalize( cross( vec3( 0.0, 1.0, 0.0 ), sunDir ) ), my = cross( sunDir, mx ); vec2 q = vec2( dot( d, mx ), dot( d, my ) ) / 0.017; float sea = 0.72 + 0.28 * sin( q.x * 3.1 + 1.0 ) * sin( q.y * 2.7 + q.x * 1.3 ); c += disc * smoothstep( 1.0, 0.93, r ) * vec3( 1.7, 1.75, 1.8 ) * sea; } else c += disc * sunTint * ( 900.0 * smoothstep( 0.99996, 0.999975, m ) + 3.0 * pow( max( m, 0.0 ), 1800.0 ) );
        float g = smoothstep( 0.0, -0.05, d.y ); o = vec4( mix( min( c, vec3( 900.0 ) ), mix( c, ground, disc > 0.5 ? 0.0 : 1.0 ), g ), 0.31 ); }` });
  // turned off the axes: with a straight box, a level camera at exactly 45 degrees has its corners on w = 0 and the sky lands in front of the world
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2).rotateX(.37).rotateY(.2137).rotateZ(.119), material); mesh.frustumCulled = false; mesh.renderOrder = 1000; mesh.name = 'sky';
  return { mesh, uniforms, sunColor, lut };
}
