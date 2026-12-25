// Chaîne d'image : HDR, occlusion ambiante, halo lumineux, rayons du soleil, brume directionnelle, étalonnage par lieu.
function creerRendu(R, cam) {
  const T = THREE, ok = R.capabilities.isWebGL2 && (R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float'));
  const sc = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
  const V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', U = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, { value: x }]));
  const mat = (u, f) => new T.ShaderMaterial({ uniforms: U(u), vertexShader: V, fragmentShader: 'varying vec2 v;\n' + f, depthTest: false, depthWrite: false, toneMapped: false });
  const lum = 'float L(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}\n';
  const mClair = mat({ s: null, px: new T.Vector2() }, lum + 'uniform sampler2D s;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=min(texture2D(s,v+o*px).rgb,vec3(9.));}c*=.25;float l=L(c);gl_FragColor=vec4(c*smoothstep(.85,2.2,l),1.);}');
  const mBas = mat({ s: null, px: new T.Vector2() }, 'uniform sampler2D s;uniform vec2 px;void main(){vec3 c=texture2D(s,v).rgb*4.;c+=texture2D(s,v+px).rgb+texture2D(s,v-px).rgb+texture2D(s,v+vec2(px.x,-px.y)).rgb+texture2D(s,v-vec2(px.x,-px.y)).rgb;gl_FragColor=vec4(c/8.,1.);}');
  const mHaut = mat({ s: null, b: null, px: new T.Vector2() }, 'uniform sampler2D s,b;uniform vec2 px;void main(){vec3 c=vec3(0.);c+=texture2D(s,v+vec2(-px.x*2.,0.)).rgb+texture2D(s,v+vec2(px.x*2.,0.)).rgb+texture2D(s,v+vec2(0.,px.y*2.)).rgb+texture2D(s,v-vec2(0.,px.y*2.)).rgb;c+=2.*(texture2D(s,v+px).rgb+texture2D(s,v-px).rgb+texture2D(s,v+vec2(px.x,-px.y)).rgb+texture2D(s,v-vec2(px.x,-px.y)).rgb);gl_FragColor=vec4(texture2D(b,v).rgb+c/12.,1.);}');
  const mRais = mat({ s: null, d: null, p: new T.Vector2(), f: 0 }, lum + 'uniform sampler2D s,d;uniform vec2 p;uniform float f;void main(){vec2 q=v,o=(p-v)/26.;float w=1.;vec3 c=vec3(0.);float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));q+=o*j;for(int i=0;i<26;i++){q+=o;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float ciel=step(.99995,texture2D(d,q).r);vec3 t=min(texture2D(s,q).rgb,vec3(3.));c+=t*ciel*smoothstep(.45,1.3,L(t))*w;}w*=.945;}gl_FragColor=vec4(c/26.*f,1.);}');
  const mAO = mat({ d: null, pi: new T.Vector2(), nf: new T.Vector2(.1, 900), px: new T.Vector2() }, `uniform sampler2D d;uniform vec2 pi,nf,px;float z(vec2 u){float n=texture2D(d,u).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-n*(nf.y-nf.x));}vec3 P(vec2 u){float k=z(u);return vec3((u*2.-1.)*pi*k,-k);}
    void main(){vec3 p=P(v);if(-p.z>70.){gl_FragColor=vec4(1.);return;}vec3 a=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(px.x,0.)),c=P(v+vec2(0.,px.y))-p,e=p-P(v-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));float r=.75/-p.z/pi.y*.5,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;
    for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,t=j+float(i)*2.4;vec2 u=vec2(cos(t)*pi.y/pi.x,sin(t))*r*sqrt(f);vec3 w=P(v+u)-p;float l=dot(w,w);o+=max(0.,dot(n,w)/sqrt(l+.0001)-.12)*smoothstep(1.6,.2,l);}gl_FragColor=vec4(vec3(clamp(1.-o/12.*2.1,0.,1.)),1.);}`);
  const mFin = mat({ s: null, d: null, b: null, r: null, ao: null, px: new T.Vector2(), t: 0, kAO: 0, kB: .5, exp: 1, sat: 1.08, ombre: new T.Color(), clair: new T.Color(), choc: 0, brume: 0, cB: new T.Color(), sol: new T.Vector3(), rot: new T.Matrix3(), pi: new T.Vector2(), nf: new T.Vector2(.1, 900), vig: 1 }, lum + `uniform sampler2D s,d,b,r,ao;uniform vec2 px,pi,nf;uniform float t,kAO,kB,exp,sat,choc,brume,vig;uniform vec3 ombre,clair,cB,sol;uniform mat3 rot;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 e=v-.5;vec3 c;if(choc>.01){vec2 o=e*dot(e,e)*choc*.05;c=vec3(texture2D(s,v+o).r,texture2D(s,v).g,texture2D(s,v-o).b);}else c=texture2D(s,v).rgb;
    float a=1.;if(kAO>0.){a=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)a+=texture2D(ao,v+(vec2(float(i),float(j))-1.5)*px*2.).r;a=mix(1.,a/16.,kAO);}c*=mix(vec3(1.),vec3(a,a*.97+.03*a*a,a),1.);
    if(brume>0.){float n=texture2D(d,v).r*2.-1.,k=2.*nf.x*nf.y/(nf.y+nf.x-n*(nf.y-nf.x));vec3 w=normalize(rot*vec3((v*2.-1.)*pi,-1.));float g=max(dot(w,sol),0.);c+=cB*(pow(g,6.)*.55+pow(g,2.)*.12)*(1.-exp2(-min(k,160.)*.016))*brume*step(n,.9998);}
    c+=texture2D(b,v).rgb*kB+texture2D(r,v).rgb;c=aces(c*exp);float l=L(c);c=mix(vec3(l),c,sat);c=mix(c*ombre,c*clair,smoothstep(.0,.75,l));c=c*c*(3.-2.*c)*.28+c*.72;
    c*=1.-dot(e,e)*.72*vig;c=pow(max(c,0.),vec3(1./2.2));c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.98,78.23)))*43758.5)-.5)*.022;gl_FragColor=vec4(c,1.);}`);
  let rt, clair = [], haut = [], rais, ao, W = 0, H = 0, niveau = 2; const HF = T.HalfFloatType, cib = (w, h, o = {}) => new T.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: HF, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });
  function taille(w, h) { W = w; H = h; if (!ok || !niveau) return; [rt, rais, ao, ...clair, ...haut].forEach(x => x && x.dispose()); rt = cib(w, h, { depthBuffer: true, samples: niveau > 1 ? 4 : 2 }); rt.depthTexture = new T.DepthTexture(w | 0, h | 0, T.UnsignedIntType); clair = [2, 4, 8, 16, 32].map(k => cib(w / k, h / k)); haut = [2, 4, 8, 16].map(k => cib(w / k, h / k)); rais = cib(w / 4, h / 4); ao = cib(w / 2, h / 2, { type: T.UnsignedByteType }); }
  const passe = (m, c) => { quad.material = m; R.setRenderTarget(c); R.render(sc, oc); }, v3 = new T.Vector3(), rot4 = new T.Matrix4();
  const A = { ombre: new T.Color(1, 1, 1), clair: new T.Color(1, 1, 1), brume: 1, cB: new T.Color(1, .5, .3), sol: new T.Vector3(-.34, .15, -1).normalize(), exp: 1, sat: 1.08, rayons: 1, choc: 0, vig: 1 };
  return {
    ok, ambiance: A, get niveau() { return niveau; }, regle(n) { niveau = ok ? n : 0; taille(W, H); }, taille,
    rend(scene, t) {
      if (!ok || !niveau) { R.setRenderTarget(null); R.render(scene, cam); return; }
      const auto = R.shadowMap.autoUpdate; R.setRenderTarget(rt); R.render(scene, cam); R.shadowMap.autoUpdate = false;
      mClair.uniforms.s.value = rt.texture; mClair.uniforms.px.value.set(.5 / W * 2, .5 / H * 2); passe(mClair, clair[0]);
      for (let i = 1; i < 5; i++) { mBas.uniforms.s.value = clair[i - 1].texture; mBas.uniforms.px.value.set(1 / clair[i - 1].width, 1 / clair[i - 1].height); passe(mBas, clair[i]); }
      let src = clair[4]; for (let i = 3; i >= 0; i--) { mHaut.uniforms.s.value = src.texture; mHaut.uniforms.b.value = clair[i].texture; mHaut.uniforms.px.value.set(.5 / src.width, .5 / src.height); passe(mHaut, haut[i]); src = haut[i]; }
      v3.copy(A.sol).multiplyScalar(500).add(cam.position).project(cam); const devant = v3.z < 1 ? Math.max(0, 1 - Math.max(0, Math.hypot(v3.x, v3.y) - .7) / 1.1) : 0;
      mRais.uniforms.s.value = rt.texture; mRais.uniforms.d.value = rt.depthTexture; mRais.uniforms.p.value.set(v3.x * .5 + .5, v3.y * .5 + .5); mRais.uniforms.f.value = devant * A.rayons * .8; passe(mRais, rais);
      const ty = Math.tan(cam.fov * Math.PI / 360), f = mFin.uniforms; if (niveau > 1) { mAO.uniforms.d.value = rt.depthTexture; mAO.uniforms.pi.value.set(ty * cam.aspect, ty); mAO.uniforms.px.value.set(1 / W, 1 / H); passe(mAO, ao); }
      f.s.value = rt.texture; f.d.value = rt.depthTexture; f.b.value = haut[0].texture; f.r.value = rais.texture; f.ao.value = ao.texture; f.px.value.set(1 / W, 1 / H); f.t.value = t % 10 * 60; f.kAO.value = niveau > 1 ? .9 : 0; f.kB.value = .17; f.exp.value = A.exp; f.sat.value = A.sat; f.ombre.value.copy(A.ombre); f.clair.value.copy(A.clair); f.choc.value = A.choc; f.brume.value = A.brume; f.cB.value.copy(A.cB); f.sol.value.copy(A.sol); f.rot.value.setFromMatrix4(cam.matrixWorld); f.pi.value.set(ty * cam.aspect, ty); f.vig.value = A.vig;
      passe(mFin, null); R.shadowMap.autoUpdate = auto;
    }
  };
}
