// Procedural texture sets. Heights are metres, colours linear, `s.m` is the free alpha channel (metalness, paint mask, coverage or height, see manifest.js).
// tile: metres per repeat. res: texels at full scale. height: [min,max] stores normalised height in alpha instead of s.m.
// Layered paint sets: s.m carries the tintable paint amount, s.a the untinted layers over it already weighted by their coverage. Both filter linearly: colour = rgb + tint * a.
export const LAYERS = `void over(inout S s, vec3 c, float w){ s.a=mix(s.a,c,w); s.m*=1.-w; } void shade(inout S s, float k){ s.a*=k; s.m*=k; }`;
const paint = (chip) => `
  float fade=f01(uv,4,5,32), blot=fbm(warp(uv,6,4,.04,34),7,5,35); s.a=vec3(0); s.m=(.72+.28*fade)*(1.+.05*fbm(uv,40,3,33))*(1.+.07*blot); s.r=.44+.12*fbm(uv,5,4,31)+.12*(1.-fade);
  over(s,vec3(.42,.41,.39),.05*(1.-fade)+.03*rm(blot,.1,.8));
  float cl=rm(fbm(uv,4,4,41),-.30,.55), fz=fbm(uv,150,3,46), n=.8*fbm(warp(uv,30,3,.004,43),13,7,42)+.30*fbm(uv,60,4,47)+.06*fz; ${chip}
  float big=rm(fbm(warp(uv,9,5,.02,71),4,7,72)+.10*fz,.42,.47), TH=.60-thr, c=max(rm(n,TH,TH+.025),big), halo=max(rm(n,TH-.20,TH+.05)*.8,rm(fbm(warp(uv,9,5,.02,71),4,7,72),.26,.44));
  vec2 run=max(max(drip(uv,ivec2(20,3),.5,.15,51),.8*drip(uv,ivec2(52,6),.5,.17,52)),drip(uv,ivec2(110,10),.45,.2,53)*.7); run*=rm(cl+.35*fbm(uv,3,2,54),-.05,.55);
  float rn=f01(uv,60,5,45); vec3 rc=RUST(sat(rn*.8+.02));
  float st=sat(.55*halo*rn*1.3+.95*run.x*(.55+.45*rn)); over(s,RUST(.28+.45*rn)*.85,st*.92); s.r=mix(s.r,.86,st);
  float prim=rm(n,TH-.035,TH-.02)*(1.-c); over(s,hx(0x4a413a),prim*.35);
  float core=rm(n+.2*fbm(uv,90,3,48),TH+.10,TH+.24); over(s,mix(rc,hx(0x241914),max(core*.75,big*.5*rn)),c); s.r=mix(s.r,.90,c);
  s.h+=-.0005*c+c*.0007*fbm(uv,90,4,49)+.00025*rm(n,TH-.08,TH-.015)*(1.-c);
  float sc=max(scr(uv,ivec2(12),.25,.2,1.2,.009,61),scr(uv,ivec2(34),.2,.2,3.,.014,62))*rm(fbm(uv,6,3,63),-.1,.5); over(s,vec3(.36),sc*.35); s.r+=sc*.12;`;

export const RECIPES = {
  // shared world-variation masks: r cloud, g warped blotch, b fine breakup, a vertical streaks
  noise: { tile: 1, res: 512, linear: true, ao: 0, glsl: `
    s.a.r=sat(.5+.42*fbm(uv,4,6,1)); s.a.g=sat(.5+.45*fbm(warp(uv,4,4,.05,2),7,5,3)); s.a.b=sat(.5+.42*fbm(uv,24,4,4));
    float k=fbm2(uv,ivec2(48,3),4,.6,6); s.m=sat(.5+.55*k);` },
  // close-up detail: normal in tex1, tex0.r albedo/roughness breakup (0.5 neutral)
  d_grain: { tile: .3, res: 512, linear: true, ao: 1, glsl: `
    float a=fbm(uv,22,5,1); vec4 v=vor(uv,ivec2(46),1.,2); float p=pits(uv,20,.42,.35,3); s.h=.00045*a+.00035*(1.-rm(v.x,.1,.7))*v.z-.0009*p; s.a=vec3(sat(.5+.22*a+.18*(v.z-.5)-.3*p));` },
  d_metal: { tile: .3, res: 512, linear: true, ao: 0, glsl: `
    float a=fbm(uv,40,3,1), b=max(scr(uv,ivec2(7),.8,.3,6.3,.014,2),.6*scr(uv,ivec2(15),.7,.3,6.3,.02,3)); s.h=.00005*a+.00002*fbm(uv,14,3,8)-.00004*b; s.a=vec3(sat(.5+.10*a+.3*b));` },
  d_fine: { tile: .12, res: 512, linear: true, ao: 0, glsl: `
    vec4 v=vor(uv,ivec2(64),1.,2); float a=fbm(uv,20,4,1); s.h=.00009*(1.-rm(v.x,.15,.75))+.00004*a; s.a=vec3(sat(.5+.12*a+.1*(v.z-.5)));` },

  concrete: { tile: 4, res: 2048, height: [-.006, .003], glsl: `
    float cl=fbm(uv,3,6,1), mo=fbm(warp(uv,6,4,.03,3),11,5,2), fi=fbm(uv,130,3,4), sw=fbm2(warp(uv,3,3,.05,9),ivec2(9,30),4,.6,8);
    s.a=mix(hx(0x7d786e),hx(0xa8a499),sat(.5+.42*cl+.22*mo+.14*sw)); s.a=mix(s.a,s.a*vec3(1.06,.98,.86),rm(mo,.1,.9)*.7); s.a*=1.+.09*fi; s.r=.86-.07*cl+.05*fi;
    s.h=.0009*cl+.0006*mo+.00025*fi+.0004*sw;
    float bl=fbm(warp(uv,4,5,.09,41),5,6,42), tide=1.-rm(abs(bl-.12),.0,.09); s.a*=1.-.16*rm(bl,.05,.35)-.10*tide*rm(mo,-.6,.5); s.a*=1.-.13*rm(fbm(uv,40,4,43),.15,.8);
    float w=rm(fbm(uv,4,6,11)+.25*fi,.22,.5); vec4 ag=vor(uv,ivec2(190),.95,12); float st=1.-rm(ag.x,.28,.5);
    vec3 sc=mix(hx(0x6a6660),hx(0xb9b1a2),ag.z); s.a=mix(s.a,mix(hx(0x8b857a),sc,st),w*.75); s.h+=w*(-.0016+.0016*st*(.4+.6*ag.w)); s.r+=.05*w;
    float pk=max(pits(uv,70,.32,.18,13),pits(uv,150,.36,.16,14)); s.h-=.0022*pk; s.a*=1.-.45*pk;
    float cm=rm(fbm(uv,3,4,21),-.15,.4), ck=max(cracks(uv,3,.016,.5,22)*cm,cracks(uv,9,.02,.5,23)*rm(fbm(uv,5,3,24),.3,.6)*.7); s.h-=.004*ck; s.a*=1.-.72*ck; s.a*=1.-.18*cm*cracks(uv,3,.09,.5,22);
    float oil=rm(fbm(warp(uv,7,4,.05,31),3,4,32),.42,.9); s.a*=mix(vec3(1),vec3(.62,.58,.54),oil*.7); s.r-=.18*oil;` },

  concrete_wall: { tile: 5, res: 2048, ao: 1.1, height: [-.014, .004], glsl: `
    vec2 g=uv*vec2(2,4), pi=floor(g), pf=fract(g); vec4 ph=hs(ivec2(pi),ivec2(2,4),5); vec2 pm=vec2(2.5,1.25), e=min(pf,1.-pf)*pm; float ed=min(e.x,e.y);
    float cl=fbm(uv,3,6,1), mo=fbm(warp(uv,5,4,.03,3),9,6,2), fi=fbm(uv,150,3,4), pour=fbm2(uv,ivec2(5,26),5,.55,7);
    s.a=mix(hx(0x77736b),hx(0xa39e94),sat(.5+.38*cl+.28*mo+.16*pour+.5*(ph.x-.5))); s.a*=mix(vec3(1),vec3(1.04,.99,.90),ph.y); s.a*=1.+.07*fi; s.r=.8-.06*mo+.06*fi+.08*(ph.z-.5);
    s.h=.0008*mo+.0002*fi+.0025*(ph.w-.5)+.0006*pour+.0012*fbm(uv,4,3,6);
    float bl=fbm(warp(uv,4,5,.08,51),4,6,52), tide=1.-rm(abs(bl-.10),.0,.08); s.a*=1.-.15*rm(bl,.05,.4)-.09*tide*rm(mo,-.6,.5); s.a*=1.-.11*rm(fbm(uv,44,4,53),.1,.8); s.a=mix(s.a,s.a*1.14,rm(fbm2(warp(uv,6,3,.02,54),ivec2(9,18),4,.6,55),.35,.8)*.7);
    float seam=1.-rm(ed,.0035,.010), lip=(1.-rm(abs(ed-.013),.0,.008))*rm(fbm(uv,14,3,8),-.1,.6); s.h+=-.006*seam+.0022*lip; s.a*=1.-.5*seam; s.a=mix(s.a,s.a*1.16,lip*.6); s.a*=1.-.22*(1.-rm(ed,.0,.10))*rm(mo,-.5,.7);
    float bh=max(pits(uv,60,.34,.22,13)*rm(fbm(uv,5,3,15),-.1,.5),pits(uv,140,.4,.22,14)*.8); s.h-=.005*bh; s.a*=1.-.55*bh;
    vec2 th=(vec2(abs(pf.x-.5),abs(pf.y-.5))-vec2(.30,.28))*pm; float td=length(th); float hole=1.-rm(td,.020,.024), ring=1.-rm(td,.024,.036); s.h-=.012*hole*rm(td,-.02,.03)+.010*hole; s.a*=1.-.75*hole; s.a*=1.-.15*ring; s.r+=.1*hole;
    float up=max(0.,-th.y*sign(pf.y-.5)); vec2 q=vec2(abs(pf.x-.5)-.30,0.)*pm; float yy=pf.y>.5? (.78-pf.y):( pf.y<.22? .22-pf.y : -1.); yy*=pm.y; float run=yy>0.? (1.-rm(abs(q.x+.012*fbm(uv,20,2,17)),.004,.024))*exp(-yy*5.)*step(.45,hs(ivec2(pi*2.+step(.5,pf)),ivec2(4,8),19).x):0.;
    s.a=mix(s.a,s.a*vec3(.80,.55,.36),run*.8);
    float cm=rm(fbm(uv,3,4,21),.0,.5), ck=cracks(uv,5,.010,.6,22)*cm*.7; s.h-=.005*ck; s.a*=1.-.7*ck;
    float sp=rm(fbm(warp(uv,8,4,.03,24),4,5,25),.62,.70); vec4 ag=vor(uv,ivec2(170),.95,12); s.a=mix(s.a,mix(hx(0x7f776b),hx(0xb0a696),ag.z*(1.-rm(ag.x,.3,.55))),sp*.9); s.h-=sp*(.007-.004*(1.-rm(ag.x,.2,.6))); s.r=mix(s.r,.93,sp);
    float al=drip(uv,ivec2(16,2),.55,.35,41).x; s.a*=1.-.28*al*(.6+.4*fi);` },

  concrete_barrier: { tile: 3, res: 1024, height: [-.012, .003], glsl: `
    float cl=fbm(uv,3,6,1), mo=fbm(uv,12,5,2), fi=fbm(uv,120,3,4); s.a=mix(hx(0x86827a),hx(0xb3aea3),sat(.5+.4*cl+.25*mo))*(1.+.07*fi); s.r=.82+.06*fi; s.h=.0009*mo+.0002*fi+.0009*cl;
    float bh=max(pits(uv,40,.36,.32,13),pits(uv,95,.4,.3,14)); s.h-=.006*bh; s.a*=1.-.5*bh;
    float sm=scr(uv,ivec2(3,7),.55,.0,.22,.10,31)*rm(fbm2(uv,ivec2(8,70),4,.6,32),-.4,.5); s.a=mix(s.a,hx(0x24211f),sm*.75); s.r-=.12*sm;
    float gx=scr(uv,ivec2(4,16),.4,.02,.3,.09,33)*rm(fi,-.5,.4); s.a=mix(s.a,s.a*1.25,gx*.6); s.h-=.0012*gx;
    float sp=rm(fbm(warp(uv,8,4,.03,24),5,5,25),.55,.62); vec4 ag=vor(uv,ivec2(110),.95,12); s.a=mix(s.a,mix(hx(0x8a8274),hx(0xb5ab9b),ag.z*(1.-rm(ag.x,.3,.55))),sp); s.h-=sp*(.009-.005*(1.-rm(ag.x,.2,.6)));
    float ck=cracks(uv,2,.012,.6,22)*rm(fbm(uv,3,3,21),.1,.4); s.h-=.004*ck; s.a*=1.-.7*ck; float al=drip(uv,ivec2(14,2),.45,.3,41).x; s.a*=1.-.3*al; float bl=fbm(warp(uv,4,5,.08,51),4,6,52); s.a*=1.-.18*rm(bl,.0,.45);` },

  asphalt: { tile: 3, res: 2048, ao: 1.3, height: [-.006, .004], glsl: `
    vec2 w=warp(uv,30,2,.0012,1); vec4 a=vor(w,ivec2(230),.95,2), b=vor(w,ivec2(420),1.,3), c=vor(w,ivec2(120),.9,9); float cl=fbm(uv,3,6,4), fi=fbm(uv,200,2,5), wear=rm(fbm(uv,4,5,6)+.15*fi,-.35,.6);
    float sa=stone(a,.05,.30)*step(.45,fract(a.w*5.3)), sb=(1.-rm(b.x,.1,.62))*step(.45,b.w), sc=stone(c,.12,.25)*step(.78,c.w);
    float top=max(max(sa*(.45+.55*a.w),sb*.26),sc); s.h=.0024*top-.0020+.0009*cl+.00025*fi;
    vec3 bind=hx(0x1f1e1d)*(1.+.25*cl); vec3 st=mix(mix(hx(0x393735),hx(0x625e58),a.z*a.z),hx(0x7d766b),step(.95,a.z)*.6); st=mix(st,mix(hx(0x45423f),hx(0x716a60),c.z),sc);
    float ex=sat(max(sa,sc)*.95)*mix(.22,.8,wear); s.a=mix(bind,st,ex)*(1.+.12*fi); s.a=mix(s.a,s.a*.55+hx(0x5a5650)*.28,rm(cl,.0,1.)*.45); s.r=mix(.80,.90,wear)-.10*sa*wear;
    float cm=rm(fbm(uv,2,4,21),-.1,.35), ck=max(cracks(uv,3,.013,.55,22)*cm,cracks(uv,14,.03,.4,23)*rm(fbm(uv,3,4,24),.42,.62)); s.h-=.006*ck; s.a*=1.-.8*ck; s.a=mix(s.a,s.a*1.25+.004,cm*cracks(uv,3,.05,.55,22)*(1.-ck)*.35);
    float oil=rm(fbm(warp(uv,6,4,.06,31),4,5,32),.5,.95); s.a*=1.-.5*oil; s.r-=.22*oil; float ra=rm(fbm(uv,7,5,35),.45,.7); vec4 lg=vor(uv,ivec2(330),1.,36); s.a=mix(s.a,hx(0x6e675c),ra*(1.-rm(lg.x,.2,.45))*step(.6,lg.z)*.6);` },

  painted: { tile: 2, res: 1024, glsl: paint(`float thr=.30*cl;`) + `s.h+=.00006*fbm(uv,90,2,71);` },
  container: { tile: 4.448, res: 2048, ao: 1.25, glsl: `
    float x=fract(uv.x*16.), pr=1.-rm(x,.27,.47)+rm(x,.77,.97); s.h=.034*(pr-1.)+.0045*fbm(uv,3,3,3)*(.4+.6*pr)+.003*fbm(uv,9,2,4);
    float ridge=rm(pr,.6,1.), lip=(1.-rm(abs(x-.24),.0,.05))+(1.-rm(abs(x-1.),.0,.05))+(1.-rm(x,.0,.03));
    ${paint('float thr=.32*cl+.16*lip*rm(fbm(uv,6,3,44),-.3,.6)-.05*(1.-ridge);')}
    float dr=(1.-ridge)*rm(fbm2(uv,ivec2(32,5),4,.6,72),-.6,.8); over(s,vec3(.05,.04,.03),.34*dr); s.r+=.1*dr;
    float dent=rm(fbm(warp(uv,5,3,.02,81),6,3,82),.55,1.1); s.h-=.014*dent*ridge; float rub=scr(uv,ivec2(3,9),.35,.0,.5,.05,83)*ridge*rm(fbm2(uv,ivec2(10,90),3,.6,84),-.2,.6); over(s,vec3(.07,.055,.04),rub*.55); s.r+=.1*rub;` },
  corrugated_metal: { tile: 1.216, res: 1024, ao: 1.3, glsl: `
    float x=uv.x*16.*6.2831853, w=cos(x); vec4 v=vor(warp(uv,20,2,.01,1),ivec2(80),1.,2); float cl=fbm(uv,3,6,3), mo=fbm(uv,9,5,4); s.h=.009*w+.0012*fbm(uv,2,3,5);
    s.a=mix(hx(0x8e9396),hx(0xb4b9bb),.16*v.z+.6*sat(.5+.4*cl)); s.m=1.; s.r=.40+.12*v.w+.12*mo;
    float ox=rm(fbm(uv,5,6,7),-.05,.75); s.a=mix(s.a,hx(0x8f9291),ox*.55); s.m-=.35*ox; s.r+=.22*ox;
    float lap=fract(uv.y+.02), le=1.-rm(abs(lap-.02),.0,.003); s.h-=.0012*step(lap,.5)*rm(lap,.5,.0)+.002*le; float rn=f01(uv,40,5,9);
    vec2 cp=vec2(fract(uv.x*4.)-.5,(lap-.075)*1.)*vec2(1.216/4.,1.216); float sd=length(cp), hd=1.-rm(sd,.007,.009), wa=1.-rm(sd,.012,.014); s.h+=.004*hd+.0016*wa; s.a=mix(s.a,hx(0x6d6a66),wa*.7); 
    float yy=.075-lap; float run=(1.-rm(abs(cp.x+.004*fbm(uv,20,2,17)),.003,.014))*(yy<0.?0.:1.)*exp(-yy*9.);
    float und=max(max(run*.9,(1.-rm(sd,.012,.032))*.8),rm(fbm(uv,4,6,11)+.5*(1.-rm(lap,.0,.13)),.62,.95)); und=max(und,.8*drip(uv,ivec2(16,2),.25,.3,41).x); und*=.55+.6*rn; und=sat(und);
    s.a=mix(s.a,RUST(rn),und); s.m=mix(s.m,.05,und); s.r=mix(s.r,.86,und); s.a*=1.-.30*rm(-w,.3,1.)*rm(mo,-.6,.5);` },
  metal: { tile: 1.5, res: 1024, ao: .6, glsl: `
    vec2 q=warp(uv,26,2,.006,1); vec4 v=vor(q,ivec2(90),1.,2), v2=vor(q,ivec2(170),1.,5); float cl=fbm(uv,3,6,3), mo=fbm(uv,14,5,4);
    s.a=mix(hx(0x8c9194),hx(0xb9bdbf),.20*v.z+.10*v2.z+.6*sat(.5+.45*cl)); s.m=1.; s.r=.33+.15*v.w+.06*v2.w+.09*mo; s.h=.00005*v.z+.0005*cl;
    float ox=rm(fbm(warp(uv,6,3,.03,6),4,6,7),.15,.75); s.a=mix(s.a,hx(0x9b9e9d),ox*.6); s.m-=.45*ox; s.r+=.28*ox; float sc=max(scr(uv,ivec2(7),.5,.4,1.6,.010,8),scr(uv,ivec2(16),.3,.4,3.,.014,9)); s.r-=.10*sc; s.a=mix(s.a,hx(0xc9cccc),sc*.4); s.h-=.0001*sc;
    float rn=f01(uv,40,5,10), rs=rm(fbm(uv,5,6,11),.72,1.0); rs=max(rs,.55*drip(uv,ivec2(9,2),.18,.12,12).x); s.a=mix(s.a,RUST(rn),rs); s.m=mix(s.m,.05,rs); s.r=mix(s.r,.88,rs); float gr=rm(mo+cl,.3,1.6); s.a*=1.-.25*gr; s.r+=.08*gr;` },
  metal_dark: { tile: 1.5, res: 1024, ao: .6, glsl: `
    float cl=fbm(uv,3,6,3), mo=fbm(uv,14,5,4), fi=fbm(uv,90,3,5); s.a=mix(hx(0x24262a),hx(0x3c3f43),sat(.5+.4*cl+.2*mo)); s.m=.35; s.r=.46+.10*mo+.05*fi; s.h=.0003*cl+.00005*fi;
    float sc=max(scr(uv,ivec2(8),.4,.5,1.2,.005,8),.7*scr(uv,ivec2(24),.35,.4,6.,.010,9))*rm(fbm(uv,5,4,18)+.4*fi,-.15,.5); s.a=mix(s.a,hx(0x7c7f83),sc*.6); s.m=mix(s.m,.95,sc*.8); s.r-=.1*sc; s.h-=.00012*sc;
    float n=fbm(warp(uv,16,3,.012,43),26,5,42)+.35*fbm(uv,5,3,44), ch=rm(n,.88,.93); s.a=mix(s.a,hx(0x86888b),ch); s.m=mix(s.m,.95,ch); s.r=mix(s.r,.38,ch); s.h-=.0002*ch;
    float rn=f01(uv,40,5,10), rs=rm(fbm(uv,6,6,11),.55,.9); s.a=mix(s.a,RUST(rn*.7),rs*.8); s.m=mix(s.m,.05,rs); s.r=mix(s.r,.86,rs); float du=rm(cl+.4*mo,.0,1.2); s.a=mix(s.a,hx(0x5b5750),du*.16); s.m*=1.-.3*du; s.r+=.14*du;` },
  metal_floor: { tile: .96, res: 1024, ao: .9, glsl: `
    vec2 p=uv*16.; ivec2 i=ivec2(floor(p)); vec2 f=fract(p)-.5; float od=float((i.x+i.y)&1); vec2 d=od>.5?vec2(1,1):vec2(1,-1); d*=.70710678; float t=dot(f,d), n=dot(f,vec2(-d.y,d.x)); float hw=.135*sqrt(max(0.,1.-t*t/.2116)); float lug=1.-rm(abs(n)/max(hw,1e-3),.55,1.05); lug*=step(abs(t),.46);
    float cl=fbm(uv,2,6,3), mo=fbm(uv,9,5,4), fi=fbm(uv,80,3,5); s.h=.0017*lug+.0006*cl+.00004*fi; s.a=mix(hx(0x7c7f82),hx(0xa2a5a6),sat(.5+.4*cl+.2*mo)); s.m=1.; s.r=.42+.09*mo+.05*fi;
    s.a=mix(s.a,hx(0xc0c1c0),lug*.65); s.r-=.14*lug; float sc=max(scr(uv,ivec2(5),.6,.3,6.,.012,8),scr(uv,ivec2(13),.5,.4,6.,.014,9)); s.r-=.07*sc; s.a=mix(s.a,hx(0xc2c3c2),sc*.35);
    float gr=(1.-lug)*rm(mo+.6*cl+.3*fi,-.7,.9); s.a=mix(s.a,hx(0x35302a),gr*.66); s.m*=1.-.75*gr; s.r=mix(s.r,.82,gr); float rn=f01(uv,40,5,10), rs=rm(fbm(uv,4,6,11)-.5*lug,.35,.75); s.a=mix(s.a,RUST(rn),rs*.9); s.m=mix(s.m,.05,rs); s.r=mix(s.r,.88,rs);` },
  rust: { tile: 2, res: 1024, ao: 1.3, glsl: `
    float a=fbm(warp(uv,5,5,.05,1),4,7,2), b=fbm(warp(uv,12,5,.02,3),16,6,4), c=fbm(uv,130,3,5), e=fbm(warp(uv,9,5,.03,6),9,6,7); float t=sat(.40+.36*a+.34*b+.16*c);
    s.a=mix(mix(hx(0x2b1a14),hx(0x5a2f1c),rm(t,.1,.42)),mix(hx(0x7c4122),hx(0x9c5a2c),rm(t,.6,.95)),rm(t,.38,.66))*(1.+.2*c); float sk=rm(e,.12,.2), ed=1.-rm(abs(e-.15),.0,.05); s.a=mix(s.a,mix(hx(0x3a2f2c),hx(0x54443c),sat(.5+.6*b)),sk*.75); s.a=mix(s.a,hx(0xa9642f),ed*.45*rm(b,-.4,.5));
    s.h=.0012*b+.0008*c+.0011*sk+.0004*ed; float pk=max(pits(uv,80,.4,.35,8),pits(uv,170,.42,.4,9)); s.h-=.0010*pk; s.a*=1.-.35*pk; s.r=.92-.16*sk+.05*c; s.m=.18*sk;` },

  wood: { tile: 2.4, res: 2048, ao: 1.2, height: [-.012, .003], glsl: `
    float n=12., x=uv.x*n; int pi=int(floor(x)); float f=fract(x), ed=min(f,1.-f)*T/n; vec4 h=hs(ivec2(pi,0),ivec2(12,1),3); float jo=h.x, y=fract(uv.y+jo); float jd=min(y,1.-y)*T; float sd=floor(uv.y+jo); vec4 h2=hs(ivec2(pi,int(sd)&0),ivec2(12,1),4);
    vec2 q=vec2(uv.x,uv.y); float wob=fbm2(q,ivec2(12,2),3,.5,5)*.018; vec2 kc=vec2(f-.3-.4*h.y,(fract(uv.y+h.z)-.5)*T/.2); float kd=length(kc*vec2(1.,.55)); float knot=1.-rm(kd,.05,.11); 
    float gr=fbm2(q+vec2(wob+.012*exp(-kd*kd*22.)*sign(kc.x),0.),ivec2(150,3),4,.6,6), fg=fbm2(q,ivec2(420,10),3,.6,7), rings=.5+.5*sin((f*9.+h.w*20.+3.*fbm2(q,ivec2(12,3),3,.5,8)+3.*exp(-kd*4.))*6.283);
    s.a=mix(hx(0x5f5346),hx(0x9c8b75),sat(.5+.5*gr+.35*(h.y-.5)+.2*(rings-.5))); s.a=mix(s.a,s.a*mix(vec3(.72,.66,.60),vec3(1.12,1.08,1.05),h.z),.8); s.a=mix(s.a,hx(0x8f8d86),rm(fbm2(uv,ivec2(12,4),4,.6,9),-.2,.8)*.45); s.a*=1.+.12*fg; s.a=mix(s.a,hx(0x2b1f17),knot*.75); s.a*=1.-.35*(1.-rm(abs(kd-.12),.0,.03));
    s.r=.80+.08*fg; s.h=.0009*gr+.0004*fg+.0004*rings+.002*(h.w-.5)+.0009*knot; float ck=rm(fbm2(q+vec2(wob,0),ivec2(90,2),2,.5,11),.62,.76)*rm(fbm(uv,6,3,12),.0,.4); s.h-=.004*ck; s.a*=1.-.7*ck;
    float gap=1.-rm(ed,.0015,.006), jg=1.-rm(jd,.001,.004); gap=max(gap,jg); s.h-=.010*gap+.0014*(1.-rm(ed,.004,.014)); s.a*=1.-.8*gap; vec2 nl=vec2(abs(f-.5)-.26,0.)*T/n; nl.y=abs(jd-.045); float nd=1.-rm(length(nl),.0035,.0048); s.a=mix(s.a,hx(0x3a2c25),nd); s.h-=.001*nd; s.a=mix(s.a,s.a*vec3(.55,.45,.38),(1.-rm(length(nl*vec2(1.,.5)),.004,.02))*.6);` },
  pallet_wood: { tile: 1.2, res: 1024, ao: 1.1, height: [-.005, .003], glsl: `
    float n=6.,x=uv.x*n; int pi=int(floor(x)); float f=fract(x); vec4 h=hs(ivec2(pi,0),ivec2(6,1),3); float wob=.02*fbm2(uv,ivec2(6,2),3,.5,5); vec2 kc=vec2(f-.3-.4*h.y,(fract(uv.y+h.z)-.5)*7.); float kd=length(kc*vec2(1.,.6)), knot=(1.-rm(kd,.08,.16))*step(.3,h.x);
    float gr=fbm2(uv+vec2(wob+.02*exp(-kd*kd*9.)*sign(kc.x),0.),ivec2(66,2),4,.62,6), fg=fbm2(uv,ivec2(230,8),3,.6,7), saw=fbm2(uv+vec2(0.,.004*sin(uv.x*37.7)),ivec2(8,170),2,.5,8);
    s.a=mix(hx(0x78634a),hx(0xae9470),sat(.52+.42*gr+.3*fbm(uv,3,5,9))); s.a*=1.+.11*fg; s.a=mix(s.a,hx(0x7f7a70),rm(fbm(uv,3,6,10),-.05,.8)*.6); s.a=mix(s.a,hx(0x4a3020),knot*.8); s.r=.84+.05*fg; s.h=.0006*gr+.0004*fg+.00008*saw+.0008*knot; s.a*=1.+.015*saw;
    float ck=rm(fbm2(uv+vec2(wob,0),ivec2(50,2),2,.5,11),.6,.75); s.h-=.003*ck; s.a*=1.-.6*ck; float di=rm(fbm(uv,5,6,12),.1,.9); s.a=mix(s.a,s.a*vec3(.48,.44,.40),di*.6); float sm=scr(uv,ivec2(4,5),.4,1.5,1.5,.05,13); s.a*=1.-.3*sm;` },
  // Paris facade stone: courses of 0.5 m, tight joints, soft weathering, chisel marks and rain runs under the ledges
  limestone: { tile: 4, res: 2048, ao: 1.1, height: [-.012, .004], glsl: `
    vec2 g=uv*vec2(4.,8.); float row=floor(g.y); g.x+=.5*mod(row,2.); vec4 h=hs(ivec2(floor(g)),ivec2(4,8),3); vec2 f=fract(g), q=(abs(f-.5)-.5)*vec2(1.,.5); q+=.0012*vec2(fbm(uv,40,4,1),fbm(uv,40,4,2)); float d=-max(q.x,q.y), br=rm(d,.002,.006);
    float cl=fbm(uv,3,5,4), fi=fbm(uv,130,4,5), mo=fbm(uv,18,5,6); vec3 st=mix(mix(hx(0xa5967a),hx(0xc4b595),h.x),hx(0xb5aa92),h.y*.6)*(1.+.07*mo+.06*fi+.10*(h.z-.5));
    s.a=mix(st*.68,st,br); s.r=mix(.95,.84,br)+.03*fi; s.h=mix(-.008,.0012*(h.w-.5)+.0006*mo+.0004*fi,br); float pk=pits(uv,70,.12,.35,7)*br*rm(cl,.05,.5); s.h-=.0012*pk; s.a*=1.-.14*pk;
    float so=rm(cl+.35*mo,-.05,.9); s.a=mix(s.a,s.a*vec3(.62,.58,.52),so*.6); float dr=drip(uv,ivec2(15,2),.6,.35,15).x; s.a*=mix(vec3(1),vec3(.62,.58,.52),dr*.55); float ch=br*rm(fbm(uv,26,4,8)+.8*(1.-rm(d,.0,.016)),1.02,1.2); s.h-=.004*ch; s.a=mix(s.a,s.a*1.14,ch);` },
  // granite setts laid in arcs that fit a 3 m tile; joints hold sand and water
  setts: { tile: 3, res: 2048, ao: 1.5, height: [-.014, .006], glsl: `
    vec2 p=uv*vec2(3.,30.); float col=floor(p.x), fx=fract(p.x)-.5; p.y+=2.6*(1.-4.*fx*fx)*1.; float row=floor(p.y), n=10.; float sx=(fx+.5)*n+.5*mod(row,2.); vec4 h=hs(ivec2(int(mod(floor(sx),n)+col*n),int(mod(row,30.))),ivec2(30,30),3); vec2 f=vec2(fract(sx),fract(p.y)), q=(abs(f-.5)-.5)*.1; q+=.0035*vec2(fbm(uv,40,4,1),fbm(uv,40,4,2)); float cr=.018, d=-(length(max(q+cr,0.))-cr+min(max(q.x+cr,q.y+cr),0.)), br=rm(d,.002,.011);
    float fi=fbm(uv,130,4,5), mo=fbm(uv,20,5,6), cl=fbm(uv,3,5,4); vec3 st=mix(mix(hx(0x4c4b4a),hx(0x77726b),h.x),hx(0x5d5a62),h.y*.7)*(1.+.12*fi+.1*mo); s.a=mix(hx(0x2c2823)*(1.+.2*fi),st,br); s.r=mix(.95,.70+.08*h.z,br); s.h=mix(-.011+.001*mo,.0035*rm(d,.0,.03)+.004*(h.w-.5)+.0005*fi,br); s.a*=1.-.3*rm(cl,-.1,.8);` },
  // pavement of long granite slabs
  paving: { tile: 3, res: 2048, ao: 1.2, height: [-.008, .003], glsl: `
    vec2 g=uv*vec2(3.,6.); float row=floor(g.y); g.x+=.37*row; vec4 h=hs(ivec2(floor(g)),ivec2(3,6),3); vec2 f=fract(g), q=(abs(f-.5)-.5)*vec2(1.,.5); q+=.002*vec2(fbm(uv,50,4,1),fbm(uv,50,4,2)); float d=-max(q.x,q.y), br=rm(d,.002,.007); float fi=fbm(uv,150,4,5), mo=fbm(uv,18,5,6), cl=fbm(uv,3,5,4);
    vec3 st=mix(hx(0x605e5a),hx(0x83807a),h.x)*(1.+.13*fi+.08*mo); s.a=mix(hx(0x2a2825),st,br); s.r=mix(.95,.76+.07*h.y,br); s.h=mix(-.006,.0016*(h.w-.5)+.0005*mo+.0004*fi,br); float gm=rm(fbm(uv,40,3,9)-.1*rm(cl,.0,1.),.62,.68); s.a*=1.-.4*gm*br; s.a*=1.-.3*rm(cl+.3*mo,-.1,.9);` },
  // bevelled white passage tiles, 15 x 7.5 cm
  tile: { tile: 1.2, res: 1024, ao: .8, height: [-.004, .004], glsl: `
    vec2 g=uv*vec2(8.,16.); float row=floor(g.y); g.x+=.5*mod(row,2.); vec4 h=hs(ivec2(floor(g)),ivec2(8,16),3); vec2 f=fract(g), q=(abs(f-.5)-.5)*vec2(.15,.075); float d=-max(q.x,q.y), br=rm(d,.0012,.0028), cl=fbm(uv,3,5,4), fi=fbm(uv,90,3,5);
    s.a=mix(hx(0x4a463c),mix(hx(0xb9b6a6),hx(0xd2cfc0),h.x),br); s.r=mix(.9,.16+.1*h.y,br); s.h=mix(-.003,.0035*rm(d,.0,.012),br); float ck=step(.965,h.z)*br; s.a=mix(s.a,hx(0x8d8068),ck*.7); s.r=mix(s.r,.8,ck); s.a*=1.-.28*rm(cl+.2*fi,.0,.9);` },
  brick: { tile: 1.8, res: 2048, ao: 1.3, height: [-.014, .004], glsl: `
    vec2 g=uv*vec2(8,24); float row=floor(g.y); g.x+=.5*mod(row,2.); ivec2 id=ivec2(floor(g)); vec4 h=hs(id,ivec2(8,24),3); vec2 f=fract(g), m=vec2(.225,.075); vec2 q=(abs(f-.5)-.5)*m; q+=.0022*vec2(fbm(uv,34,5,1),fbm(uv,34,5,2)); float d=-max(q.x,q.y)-.0045; vec2 cr=max(q+vec2(.012),0.); d=min(d,.012-length(cr)-.0045+.0);
    float br=rm(d,-.0008,.0022); float cl=fbm(uv,3,5,4), fi=fbm(uv,120,4,5), mo=fbm(uv,22,5,6); vec3 bc=mix(mix(hx(0x623429),hx(0x86503c),h.x),mix(hx(0x43302b),hx(0x966a50),h.y),step(.72,h.z)); bc*=1.+.2*mo+.16*fi; bc=mix(bc,hx(0x33211d),rm(mo+h.w-.5,.45,1.)*.6);
    vec3 mc=mix(hx(0x67625a),hx(0x8f887b),sat(.5+.5*mo))*(1.+.12*fi); s.a=mix(mc,bc,br); s.r=mix(.93,.84,br); s.h=mix(-.007+.0012*mo+.0006*fi,.0022*(h.w-.5)+.0009*mo+.0006*fi,br); float pk=pits(uv,90,.4,.2,7)*br; s.h-=.002*pk; s.a*=1.-.4*pk;
    float ch=br*rm(fbm(uv,30,4,8)+.9*(1.-rm(d,.0,.012)),.95,1.15); s.h-=.004*ch; s.a=mix(s.a,s.a*1.2+vec3(.03,.012,.006),ch); float ef=rm(fbm(warp(uv,6,4,.04,9),4,6,10),.3,.95); s.a=mix(s.a,hx(0xb9b2a6),ef*.42*(.6+.4*fi)); float so=rm(cl+.2*fi,-.1,.9); s.a*=1.-.42*so; float sm=rm(fbm(warp(uv,14,4,.02,14),12,5,15),.25,.6)*br*(1.-rm(d,.004,.016)); s.a=mix(s.a,mc,sm*.6);` },
  plaster: { tile: 3, res: 2048, ao: 1.2, height: [-.016, .004], glsl: `
    float cl=fbm(uv,3,6,1), mo=fbm(uv,16,5,2), fi=fbm(uv,140,4,3), tr=fbm2(warp(uv,5,3,.04,4),ivec2(12,22),4,.6,5); vec3 pl=mix(hx(0x9b9284),hx(0xc2b8a5),sat(.55+.4*cl+.18*tr))*(1.+.05*fi); s.a=pl; s.r=.86+.04*fi; s.h=.0011*tr+.0006*mo+.0003*fi;
    float n=fbm(warp(uv,9,5,.035,7),3,6,8)+.10*mo; float fall=rm(n,.56,.572), under=rm(n,.44,.452)*(1.-fall);
    vec3 pc=mix(hx(0x7a756b),hx(0x9a9387),sat(.5+.5*mo))*(1.+.12*fi); s.a=mix(s.a,pc,under*.9); s.h-=.0015*under; s.r=mix(s.r,.92,under);
    vec2 g=uv*vec2(13,40); g.x+=.5*mod(floor(g.y),2.); vec4 h=hs(ivec2(floor(g)),ivec2(13,40),9); vec2 f=(abs(fract(g)-.5)-.5)*vec2(.23,.075); float d=-max(f.x,f.y)-.005, br=rm(d,.0,.003); vec3 bk=mix(hx(0x8d8677),mix(hx(0x6e3a2a),hx(0x99573c),h.x),br)*(1.+.2*mo+.15*fi);
    s.a=mix(s.a,bk,fall); s.h=mix(s.h,-.013+.004*br+.0012*mo,fall); s.r=mix(s.r,.92,fall); float ed=rm(n,.545,.558)*(1.-fall); s.a=mix(s.a,hx(0xc8c0b1),ed*.5);
    float ck=max(cracks(uv,3,.010,.6,12)*rm(fbm(uv,3,4,13),-.3,.2),cracks(uv,9,.014,.5,14)*rm(n,.2,.55))*(1.-fall); s.h-=.0025*ck; s.a*=1.-.6*ck; float dr=drip(uv,ivec2(15,2),.6,.35,15).x; s.a*=mix(vec3(1),vec3(.66,.60,.50),dr*.75); s.a*=mix(vec3(1),vec3(.86,.80,.68),rm(mo+cl,.1,1.3)*.6);` },

  rubber: { tile: .8, res: 1024, ao: .8, glsl: `
    float cl=fbm(uv,3,6,1), mo=fbm(uv,14,5,2), fi=fbm(uv,130,3,3); s.a=mix(hx(0x1b1b1c),hx(0x2c2b2a),sat(.5+.4*cl)); s.r=.74+.07*mo+.05*fi; s.h=.00012*fi+.0003*mo; float du=rm(cl+.5*mo+.3*fi,.0,1.3); s.a=mix(s.a,hx(0x5e574c),du*.18); s.r+=.12*du; float sc=scr(uv,ivec2(8),.45,.2,2.5,.014,4); s.a=mix(s.a,hx(0x474543),sc*.4); s.h-=.0002*sc; float ck=cracks(uv,26,.03,.3,5)*rm(mo,.2,.7); s.h-=.0004*ck; s.a*=1.-.4*ck; s.m=1.;` },
  plastic: { tile: 1, res: 1024, ao: .6, glsl: `
    float cl=fbm(uv,3,5,1), mo=fbm(uv,12,5,2), fi=fbm(uv,160,3,3); s.a=vec3(0); s.m=(.90+.10*cl)*(1.+.03*fi); s.r=.44+.06*mo+.04*fi; s.h=.00005*fi+.0006*fbm(uv,3,2,6);
    float fa=rm(cl+.3*mo,.0,1.2); over(s,vec3(.55),fa*.05); s.r+=.12*fa; float mk=rm(fbm(uv,5,4,18)+.4*fi,-.2,.6), sc=max(scr(uv,ivec2(8),.6,.3,2.,.006,4),.7*scr(uv,ivec2(22),.5,.3,6.,.011,5))*mk; over(s,vec3(.5),sc*.22); s.r+=.18*sc; s.h-=.00008*sc; float sm=scr(uv,ivec2(3,5),.4,.1,.8,.05,8)*rm(fbm2(uv,ivec2(10,90),4,.6,9),-.1,.6); over(s,hx(0x2c2925),sm*.35);
    float di=rm(fbm(warp(uv,8,4,.03,17),5,6,7)+.15*fi,.0,.95); over(s,hx(0x4a4438),di*.2); s.r+=.25*di;` },
  tarp: { tile: 2.4, res: 1024, ao: 1.1, glsl: `
    vec2 g=uv*480.; vec2 f=fract(g)-.5; float od=mod(floor(g.x)+floor(g.y),2.); float wv=od>.5?cos(f.x*3.1416)*(1.-.5*abs(f.y)):cos(f.y*3.1416)*(1.-.5*abs(f.x)); vec2 w=warp(uv,3,3,.03,1); float cl=fbm(uv,3,6,4), mo=fbm(uv,14,5,5), fi=fbm(uv,90,3,15);
    float r1=1.-abs(fbm2(w,ivec2(2,5),3,.42,2)), r2=1.-abs(fbm2(w+.3,ivec2(7,3),3,.42,3)), wr=pow(sat(r1),4.)*.6+pow(sat(r2),5.)*.35; vec2 cg=abs(fract(uv*vec2(3,4)+.004*vec2(cl,mo))-.5); float cd=min((.5-cg.x)*.8,(.5-cg.y)*.6), cs=1.-rm(cd,.0,.006), cw=1.-rm(cd,.0,.05);
    s.h=.00016*wv+.011*wr+.016*fbm2(uv,ivec2(2,3),2,.4,6)+.0016*cs-.002*cw; s.a=vec3(0); s.m=(.80+.12*wv+.12*cl); s.r=.46+.08*mo; float cr=max(cs*rm(mo+fi,-.3,.6),rm(wr,.8,1.)*.4*rm(mo,-.3,.6)); over(s,vec3(.38),cr*.30); s.r+=.12*cr;
    float di=rm(cl+.6*mo+.2*fi-.5*wr,-.2,1.1); over(s,hx(0x4b4538),di*.45); s.r+=.22*di; float dr=drip(uv,ivec2(14,2),.5,.25,8).x; shade(s,1.-.25*dr);` },
  dirt: { tile: 3, res: 2048, ao: 1.3, height: [-.02, .02], glsl: `
    float a=fbm(warp(uv,4,5,.05,1),4,7,2), b=fbm(uv,24,6,3), c=fbm(uv,150,3,4); vec4 v=vor(warp(uv,30,2,.004,5),ivec2(46),1.,6), v2=vor(uv,ivec2(130),1.,7), cd=vor(warp(uv,20,3,.01,8),ivec2(20),1.,9);
    s.h=.009*a+.0035*b+.0008*c; s.a=mix(hx(0x4a3a29),hx(0x866c4c),sat(.5+.42*a+.3*b))*(1.+.16*c); s.r=.93; float clod=1.-rm(cd.x,.1,.55); s.h+=.004*clod*cd.z*rm(b,-.4,.4);
    float cm=rm(fbm(uv,6,5,14)+.3*c,-.25,.55); float p1=(1.-rm(v.x/(v.y+.02)+.10*c,.52,.62))*(1.-rm(v.x,.22+.2*v.z,.26+.2*v.z))*step(.80-.25*cm,v.w), p2=(1.-rm(v2.x/(v2.y+.02),.5,.8))*step(.80-.45*cm,v2.w); vec3 sc=mix(hx(0x4d463c),hx(0x857a69),v.z); s.a=mix(s.a,sc*(1.+.2*c),p1*.9); s.h+=.0075*p1*(1.-v.x*1.2); s.a=mix(s.a,mix(hx(0x463b2d),hx(0x7c6e57),v2.z),p2*.75); s.h+=.0020*p2; s.r-=.06*p1;
    float mud=rm(-a-.4*b,.35,.8); s.a*=1.-.35*mud; s.r-=.18*mud; float ck=cracks(uv,16,.05,.3,10)*rm(-a,.15,.5); s.h-=.004*ck; s.a*=1.-.5*ck; float tg=scr(uv,ivec2(26),.10,.5,6.,.014,12); s.a=mix(s.a,hx(0x7d6e50),tg*.6); s.h+=.0008*tg;` },
  gravel: { tile: 2, res: 2048, ao: 1.7, height: [-.012, .022], glsl: `
    vec2 w=warp(uv,40,2,.0025,1); float b=fbm(uv,5,5,2), c=fbm(uv,160,3,3), g2=fbm(uv,50,4,13); vec4 l=vor(w,ivec2(44),.95,4); vec2 lv=vorV; vec4 m=vor(w+.013,ivec2(82),1.,5), k=vor(w,ivec2(190),1.,6);
    float hl=(1.-rm((l.x/(l.y+.02)),.45,1.))*step(.38,l.w), hm=(1.-rm((m.x/(m.y+.02)),.4,1.)), hk=(1.-rm(k.x,.1,.6)); hl+=dot(lv,hs(ivec2(floor(l.zw*999.)),ivec2(9999),7).xy-.5)*.9*step(.01,hl);
    float A=.017*sat(hl)*(.6+.4*l.z), B=.010*hm*(.5+.5*m.w), C=.003*hk-.004; s.h=max(max(A,B),C)+.0008*g2+.0003*c+.004*b; vec3 col=mix(hx(0x4a4339),hx(0x6d6250),k.z); col=B>C?mix(hx(0x6d675d),hx(0xa79c8a),m.z):col; if(A>max(B,C)) col=mix(mix(hx(0x5c5a57),hx(0x9d958a),l.z),hx(0x8b7058),step(.8,fract(l.z*7.))*.6);
    col=mix(col,vec3(dot(col,vec3(.33))),.25); float dp=rm(s.h,-.004,.009); s.a=col*(1.+.18*g2+.14*c)*mix(.5,1.05,dp); s.a=mix(s.a,hx(0x7a6c56),.22*rm(b+.3*c,-.3,.9)); s.r=.88-.08*dp;` },
  sandbag: { tile: .6, res: 1024, ao: 1.2, glsl: `
    vec2 w=warp(uv,6,3,.006,1), g=w*110.; vec2 f=fract(g)-.5; vec2 id=floor(g); float od=mod(id.x+id.y,2.); float tx=.75+.5*hs(ivec2(int(id.x),0),ivec2(110),2).x, ty=.75+.5*hs(ivec2(0,int(id.y)),ivec2(110),3).x; float a=cos(f.x*3.0)*(od>.5?1.:.45)*tx, b=cos(f.y*3.0)*(od>.5?.45:1.)*ty, wv=max(a,b); float cl=fbm(uv,2,6,4), mo=fbm(uv,12,5,5), fi=fbm(uv,200,2,6);
    s.h=.0011*wv+.005*fbm(uv,3,4,7)+.0002*fi; s.m=1.; s.a=mix(hx(0x5b4b34),hx(0xa28d68),sat(.12+.62*wv+.2*mo))*(1.+.1*fi+.14*cl); s.r=.94; float hl=rm(-wv,-.42,-.2); s.a*=1.-.55*hl; float di=rm(cl+.5*mo,.0,1.2); s.a=mix(s.a,s.a*vec3(.55,.50,.45),di*.65); float fu=scr(uv,ivec2(22),.35,1.,6.,.03,8); s.a=mix(s.a,hx(0xb9a681),fu*.45); s.h+=.0006*fu;` },
  rope: { tile: .16, res: 512, ao: 1.4, glsl: `
    float t=uv.x*2.+uv.y*3., f=fract(t)-.5; int id=int(floor(t)); float st=sqrt(max(0.,1.-3.6*f*f)); float yt=fract((uv.x*2.-uv.y*3.)*4.+f*1.5)-.5, fb=fbm2(vec2(uv.x,uv.y),ivec2(40,60),4,.6,2), mo=fbm(uv,3,5,3); s.h=.006*st+.0012*cos(yt*6.283)*st+.0003*fb; s.a=mix(hx(0x4c3f2d),hx(0xa58f6b),sat(.2+.55*st+.18*cos(yt*6.283)+.25*fb+.12*mo)); s.m=1.; s.r=.92; s.a*=1.-.5*(1.-rm(st,.0,.5));` },
  glass: { tile: 2, res: 1024, ao: 0, glsl: `
    float cl=fbm(uv,3,6,1), mo=fbm(uv,14,5,2), fi=fbm(uv,90,4,3); float du=rm(cl+.4*mo+.25*fi,-.1,1.5); vec2 d=drip(uv,ivec2(22,2),.6,.2,4); vec4 sp=vor(uv,ivec2(60),1.,5); float ring=(1.-rm(abs(sp.x-.28*sp.z),.02,.09))*step(.55,sp.w); s.a=hx(0x9a948a); s.m=sat(.05+.34*du+.16*d.x+.16*ring); s.r=.05+.35*du+.1*ring; s.h=.0016*fbm(uv,2,2,6);` },
  glass_broken: { tile: 1.2, res: 1024, ao: 0, glsl: `
    vec2 q=uv-.5; vec2 sc=vec2(.05*fbm(uv,3,2,1),.05*fbm(uv,3,2,2)); float hole=0., cr=0., fr=0.; for(int k=0;k<2;k++){ vec4 h=hs(ivec2(k,3),ivec2(16),11); vec2 o=fract(uv-vec2(.25+.5*float(k)+.16*(h.x-.5),.3+.4*float(k)+.12*(h.y-.5))+.5)-.5; float r=length(o), a=atan(o.y,o.x)/6.2831853+.5; float R=.11+.05*h.z; float na=13.; vec2 pv=vec2(a*na,0.); float ja=floor(a*na), fa=fract(a*na); float j0=hs(ivec2(int(ja),k),ivec2(13,64),12).x, j1=hs(ivec2(int(ja)+1,k),ivec2(13,64),12).x; float edge=R*(.62+.75*mix(j0,j1,fa)+.10*fbm(uv,18,3,9)); hole=max(hole,step(r,edge));
      float d=min(fa,1.-fa)/na*6.283*r; float len=R+.42*j0*j0+.06; cr=max(cr,(1.-rm(d,.0006,.0022))*step(r,len)); for(int m=1;m<4;m++){ float rr=edge+float(m)*.045*(1.+j0)+.02*(j1-.5)*fa; cr=max(cr,(1.-rm(abs(r-rr),.0005,.002))*step(hs(ivec2(int(ja),m),ivec2(13,64),13+k).x,.75-.18*float(m))); } fr=max(fr,1.-rm(abs(r-edge),.0,.006)); }
    float du=rm(fbm(uv,3,6,1)+.4*fbm(uv,14,5,2),-.1,1.5), fi=fbm(uv,120,3,3); s.a=mix(hx(0x9a948a),vec3(.62,.70,.68),max(cr,fr)); s.m=hole>.5?0.:sat(.10+.25*du+.6*cr*(.7+.3*fi)+.5*fr); s.r=.05+.3*du+.4*max(cr,fr); s.h=.0015*cr*(fi)+.002*fbm(uv,2,2,6)+.002*fr;` },
};

// Decals: src is a canvas mask (red) for stencils; alpha channel is coverage.
const worn = `float n=fbm(uv,7,5,1)+.45*fbm(uv,40,4,2), g=fbm(uv,130,3,3); float k=texture(src,uv).r; float wear=rm(n+.35*g,.25,.75);`;
Object.assign(RECIPES, {
  dc_stencil: { tile: 1, res: 1024, clamp: true, ao: 0, glsl: `${worn} float ov=texture(src,uv+.004*vec2(fbm(uv,20,3,5),fbm(uv,20,3,6))).r, sp=rm(vor(uv*vec2(1),ivec2(150),1.,8).x,.3,.12)*rm(textureLod(src,uv,4.).r,.05,.5); s.a=vec3(.94+.06*n); s.m=sat(max(k*.55+ov*.45,sp*.35))*(1.-.88*wear)*(1.-.35*rm(g,.2,.7)); s.r=.62+.1*n; s.h=.0001*k;` },
  dc_line: { tile: 1, res: 1024, clamp: true, ao: 0, glsl: `${worn} vec4 v=vor(uv,ivec2(110),1.,4); float ck=cracks(uv,12,.03,.4,9); float w=rm(n+.55*(.5-v.x)+.3*g,.10,.62); s.a=vec3(.92+.08*n)*(1.-.25*rm(fbm(uv,4,5,6),.0,.8)); s.m=k*(1.-.93*w)*(1.-.8*ck); s.r=.66+.12*g; s.h=.0006*s.m;` },
  dc_crack: { tile: 1, res: 1024, clamp: true, ao: 1, glsl: `
    float sd=aspect.x; vec2 w=warp(uv+sd*.37,5,6,.05,1); vec2 p=uv-.5; vec4 v=vor(w,ivec2(4),1.,2); float e=v.y-v.x; float f=1.-rm(length(p),.22,.48); float m=rm(fbm(uv+sd*.21,4,4,3)+f*1.1,.55,.95); float wd=.010+.03*f*f; float c=(1.-rm(e,wd*.3,wd))*m, h=(1.-rm(e,.02,.14))*m*f; float ch=rm(fbm(uv,18,4,5)+1.6*(1.-rm(e,.0,.10))+.5*f,2.05,2.25)*m; s.a=mix(hx(0x4a4640),hx(0x100f0e),c); s.a=mix(s.a,hx(0x5d574d),ch*(1.-c)); s.m=sat(c*.96+.28*h+.8*ch); s.r=.92; s.h=-.006*c-.004*ch;` },
  dc_oil: { tile: 1.5, res: 1024, clamp: true, ao: 0, glsl: `
    vec2 p=uv-.5; float r=length(p)+.10*fbm(uv+.13,3,5,1)+.012*fbm(uv,20,4,2); float a=1.-rm(r,.20,.36), b=1.-rm(r,.06,.22), n=fbm(uv,8,5,3), sp=0.; vec4 v=vor(uv,ivec2(18),1.,4); sp=(1.-rm(v.x,.10+.2*v.z,.16+.2*v.z))*step(.72,v.w)*(1.-rm(length(p),.3,.47)); float ed=(1.-rm(abs(r-.29),.0,.045)); s.a=mix(hx(0x1c1917),hx(0x0b0a0a),b); s.m=sat(max(a*(.50+.2*n)+.25*b+.12*ed*a,sp*.6)); s.r=.62-.42*b+.1*n; s.h=0.;` },
  dc_grime: { tile: 1, res: 1024, clamp: true, ao: 0, glsl: `
    vec2 p=uv-.5; float n=fbm(warp(uv,4,4,.05,1),4,7,2), g=fbm(uv,60,4,3); float d=max(abs(p.x),abs(p.y)); float m=rm(n+.25*g+1.5*(1.-rm(length(p),.1,.48)),.75,1.9); s.a=mix(hx(0x2b2620),hx(0x4d4335),sat(.5+.4*n)); s.m=m*.72*(1.-rm(d,.40,.49)); s.r=.9; s.h=.0004*g*m;` },
  dc_drip: { tile: 1, res: 1024, clamp: true, ao: 0, glsl: `
    float n=fbm2(uv,ivec2(30,3),4,.6,1), g=fbm(uv,50,4,2), top=rm(uv.y,.0,1.); float x=uv.x+.006*fbm2(uv,ivec2(6,8),3,.5,3); float len=.25+.7*sat(.5+.75*fbm2(vec2(uv.x,.5),ivec2(22,1),4,.65,4)); float t=(1.-uv.y)/len; float fine=fbm2(uv,ivec2(46,2),4,.6,7); float m=(1.-rm(t,.05,1.))*rm(n*.6+fine*.6+.55*(1.-t),.15,.95)*rm(uv.x,.02,.25)*(1.-rm(uv.x,.75,.98)); m=sat(m*rm(1.-uv.y+.03*fine,.0,.05)); s.a=vec3(1.)*(.75+.35*sat(.5+.5*g)); s.m=m*.8; s.r=.86; s.h=0.;` },
  dc_scuff: { tile: 1, res: 1024, clamp: true, ao: 0, glsl: `
    float a=max(scr(uv,ivec2(3,8),.6,.05,.35,.05,1),scr(uv,ivec2(6,18),.55,.05,.5,.05,2)), g=fbm2(uv,ivec2(12,160),4,.6,3); vec2 e=min(uv,1.-uv); float m=a*rm(g,-.35,.4)*rm(min(e.x,e.y),.0,.12); s.a=hx(0x1b1917); s.m=m*.8; s.r=.7; s.h=0.;` },
  dc_tyre: { tile: 1, res: 1024, clamp: true, ao: 0, glsl: `
    float x=abs(uv.x-.5)*2., n=fbm(uv,5,6,1), g=fbm(uv,90,3,2); float tr=(1.-rm(x,.72,.86)); float gv=1.-rm(abs(fract(uv.x*7.)-.5),.38,.46)*1.; float lug=rm(abs(fract(uv.y*22.+x*1.4)-.5),.06,.14); float m=tr*(1.-.8*(1.-gv))*mix(1.,lug,.55)*rm(n+.4*g,-.65,.6); vec2 e=min(uv,1.-uv); s.a=hx(0x141312); s.m=m*.62*rm(e.y,.0,.15); s.r=.75; s.h=0.;` },
});
