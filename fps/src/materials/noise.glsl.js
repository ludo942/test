// Tileable noise toolkit for the texture baker. `uv` runs 0..1 over one tile and `per` is an integer cell count, so every result wraps.
export const NOISE = /* glsl */`
#define sat(x) clamp(x,0.,1.)
#define rm(x,a,b) smoothstep(a,b,x)
uvec4 pcg4(uvec4 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; v^=v>>16u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; return v; }
ivec2 wrapc(ivec2 c, ivec2 per){ return ((c%per)+per)%per; }
vec4 hs(ivec2 c, ivec2 per, int seed){ c=wrapc(c,per); return vec4(pcg4(uvec4(uint(c.x),uint(c.y),uint(seed),7u)))*(1./4294967295.); }
vec3 hx(int c){ vec3 s=vec3((c>>16)&255,(c>>8)&255,c&255)/255.; return mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(.04045,s)); }
float gn(vec2 uv, ivec2 per, int seed){
  vec2 p=uv*vec2(per), i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.); ivec2 c=ivec2(i);
  vec2 a=hs(c,per,seed).xy*2.-1., b=hs(c+ivec2(1,0),per,seed).xy*2.-1., d=hs(c+ivec2(0,1),per,seed).xy*2.-1., e=hs(c+ivec2(1,1),per,seed).xy*2.-1.;
  return 1.35*mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x),mix(dot(d,f-vec2(0,1)),dot(e,f-vec2(1,1)),u.x),u.y);
}
float fbm2(vec2 uv, ivec2 per, int oct, float gain, int seed){ float s=0.,a=1.,n=0.; for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*gn(uv,per,seed+i*13); n+=a; a*=gain; per*=2; } return s/n*1.5; }
float fbm(vec2 uv, int per, int oct, int seed){ return fbm2(uv,ivec2(per),oct,.55,seed); }
float f01(vec2 uv, int per, int oct, int seed){ return sat(.5+.5*fbm(uv,per,oct,seed)); }
// x: F1, y: F2, z/w: per-cell randoms. vorV holds the vector to the nearest feature point (cell units).
vec2 vorV;
vec4 vor(vec2 uv, ivec2 per, float jit, int seed){
  vec2 p=uv*vec2(per), i=floor(p), f=p-i; float d1=9.,d2=9.; vec2 id=vec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec4 h=hs(ivec2(i)+ivec2(x,y),per,seed); vec2 r=vec2(x,y)+.5+(h.xy-.5)*jit-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h.zw; vorV=r; } else if(d<d2) d2=d; }
  return vec4(sqrt(d1),sqrt(d2),id);
}
vec2 warp(vec2 uv, int per, int oct, float amt, int seed){ return uv+amt*vec2(fbm(uv,per,oct,seed),fbm(uv,per,oct,seed+71)); }
// thin crack network, 0..1
float cracks(vec2 uv, int per, float w, float warpAmt, int seed){ vec2 q=uv+warpAmt/float(per)*vec2(fbm2(uv,ivec2(per*2),6,.46,seed+5),fbm2(uv,ivec2(per*2),6,.46,seed+76))*.55; vec4 v=vor(q,ivec2(per),1.,seed); w*=.45+1.1*f01(uv,per*3,3,seed+9); return 1.-rm(v.y-v.x,w*.35,w*.8); }
// angular broken stone: plateau with bevelled sides, 0..1
float stone(vec4 v, float gap, float bevel){ return rm(v.y-v.x,gap,gap+bevel); }
// round pits/bubbles with random radius; r is the maximum radius in cell units, keep the fraction of cells used
float pits(vec2 uv, int per, float r, float keep, int seed){ vec4 v=vor(uv+.10/float(per)*vec2(gn(uv,ivec2(per*3),seed+5),gn(uv,ivec2(per*3),seed+6)),ivec2(per),.9,seed); float R=r*(.16+.84*v.z*v.z*v.z); return v.w<keep ? 1.-rm(v.x,R*.55,R) : 0.; }
// runs falling (towards -v) from random origins: x intensity, y 1 near the origin
vec2 drip(vec2 uv, ivec2 per, float keep, float width, int seed){
  float br=fbm2(uv,ivec2(per.x*9,per.y*2),3,.6,seed+3), wb=gn(uv,ivec2(per.x*2,per.y*6),seed+4); vec2 p=uv*vec2(per), i=floor(p); vec2 o=vec2(0);
  for(int y=0;y<=2;y++) for(int x=-1;x<=1;x++){ ivec2 c=ivec2(i)+ivec2(x,y); vec4 h=hs(c,per,seed); if(h.z>keep) continue; vec2 q=p-(vec2(c)+vec2(h.x,h.y));
    float L=.3+1.6*h.w*h.w, t=-q.y/L; if(t<-.05||t>1.) continue; float w=width*(.25+.9*h.y)*mix(.35,1.,rm(t,-.02,.10))*(1.-.5*t); q.x+=wb*width*.35*t; float e=abs(q.x)/w+.45*br; float s=(1.-rm(e,.25,1.))*(1.-t)*(1.-t*.4)*rm(t+.04*br,-.03,.07)*sat(.75+.5*br); o=max(o,vec2(s,s*(1.-rm(t,0.,.25)))); }
  return o;
}
// random short scratches; ang/spread control direction, w in cell units
float scr(vec2 uv, ivec2 per, float keep, float ang, float spread, float w, int seed){
  vec2 p=uv*vec2(per), i=floor(p); float o=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 c=ivec2(i)+ivec2(x,y); vec4 h=hs(c,per,seed); if(h.z>keep) continue; float a=ang+(h.w-.5)*spread; vec2 d=vec2(cos(a),sin(a)), q=p-(vec2(c)+h.xy); float l=.25+.6*h.x, t=dot(q,d), n=abs(dot(q,vec2(-d.y,d.x))+.05*t*t*(h.y-.5)); o=max(o,(1.-rm(n,w*.4,w))*(1.-rm(abs(t),l*.5,l))*(.4+.6*h.y)); }
  return o;
}
`;
