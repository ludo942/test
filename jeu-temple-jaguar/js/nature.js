// Matière et météo : pierre patinée et mouillée, flaques, feuillage découpé, rochers sculptés, pluie, feuilles au vent.
const Nature = {
  U: { uT: { value: 0 }, uMouille: { value: .15 }, uAverse: { value: 0 }, uSol: { value: new THREE.Vector3(-.34, .15, -1).normalize() }, uCS: { value: new THREE.Color(1, .6, .33) }, uCam: { value: new THREE.Vector3() }, uFeuilles: { value: 1 }, uCF: { value: new THREE.Color(1, 1, 1) } },

  GLSL: `float hN(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float bN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hN(i),hN(i+vec2(1.,0.)),f.x),mix(hN(i+vec2(0.,1.)),hN(i+1.),f.x),f.y);}
  float fN(vec2 p){return bN(p)*.55+bN(p*2.7+3.1)*.3+bN(p*7.3+1.7)*.15;}
  vec2 rond(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float h=hN(i),k=fract(t*(.7+h*.5)+h*7.);vec2 c=(vec2(hN(i+floor(t*(.7+h*.5)+h*7.)),hN(i+9.+floor(t*(.7+h*.5)+h*7.)))-.5)*.4;vec2 q=f-c;float d=length(q),r=d-k*.42;return q/max(d,.01)*sin(r*70.)*smoothstep(.06,0.,abs(r))*(1.-k);}\n`,

  // genre : 'pierre' (blocs), 'sol' (terre), 'roche' (projection sur trois axes), 'bois'
  mineral(mat, genre) { // la seconde carte (sentier) reste neutre tant qu'elle n'est pas chargée
    const U = this.U, G = this.GLSL; mat.userData.arm = { value: this.gris }; mat.customProgramCacheKey = () => 'mineral-' + genre; mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { uArm: mat.userData.arm, uMap2: mat.userData.map2 || { value: this.gris } }); const tri = genre === 'roche';
      s.vertexShader = 'varying vec3 vMo,vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMo=position;vNo=normal;\n#ifdef USE_INSTANCING\nvMo=(instanceMatrix*vec4(position,1.)).xyz;vNo=mat3(instanceMatrix)*normal;\n#endif\n');
      s.fragmentShader = 'varying vec3 vMo,vNo;uniform float uT,uMouille,uAverse;uniform sampler2D uArm,uMap2;uniform mat3 normalMatrix;float fl_,mo_;vec3 ar_;\n' + G + s.fragmentShader
        .replace('#include <map_fragment>', `vec3 nO=normalize(vNo);vec2 pS=vMo.xz+vMo.y*vec2(.31,.17);float g1=fN(pS*.16),g2=fN(pS*.7+5.);
          ${tri ? 'vec3 pT=pow(abs(nO),vec3(5.));pT/=pT.x+pT.y+pT.z;vec3 qT=vMo*.32;vec3 al=texture2D(map,qT.zy).rgb*pT.x+texture2D(map,qT.xz).rgb*pT.y+texture2D(map,qT.xy).rgb*pT.z;ar_=texture2D(uArm,qT.xz).rgb*pT.y+texture2D(uArm,qT.zy).rgb*pT.x+texture2D(uArm,qT.xy).rgb*pT.z;'
          : genre === 'sol' ? 'vec3 al=mix(texture2D(map,vMapUv).rgb,texture2D(map,mat2(.8,.6,-.6,.8)*vMapUv*.43+.37).rgb,smoothstep(.35,.65,g2));ar_=texture2D(uArm,vMapUv).rgb;float se=smoothstep(.5,.62,fN(vMo.xz*vec2(.42,.13)+2.)-abs(vMo.x)*.018+.09);al=mix(al,texture2D(uMap2,vMapUv*.9).rgb*1.25,se);'
          : 'vec3 al=texture2D(map,vMapUv).rgb;ar_=texture2D(uArm,vMapUv).rgb;'}
          al*=mix(.45,1.,ar_.r);float lu=dot(al,vec3(.3,.59,.11));al*=.62+g1*.8;al=mix(al,al*vec3(1.08,.96,.82),smoothstep(.4,.75,g2));
          mo_=${genre === 'bois' ? '0.' : 'smoothstep(.5,.72,g1*.75+g2*.3+max(nO.y,0.)*.1+(.3-lu)*.35-' + (genre === 'sol' ? '.02' : genre === 'pierre' ? '.1' : '.04') + ')'};
          al=mix(al,vec3(.085,.135,.03)*(.45+lu*2.2)*(.7+g2*.8),mo_*.82);
          al*=mix(1.,.72,smoothstep(.62,.3,bN(vec2(vMo.x+vMo.z,vMo.y*.22)*2.6))*(1.-abs(nO.y))*.9);
          float pl=step(.93,nO.y);fl_=pl*uMouille*smoothstep(0.,.07,fN(vMo.xz*.34+11.)-.79+uMouille*.31+(.26-lu)*.32);
          al*=mix(1.,.56,uMouille*(1.-mo_*.4));al*=1.-fl_*.45;diffuseColor.rgb*=al;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor*ar_.g*(.9+g2*.25),1.,mo_*.7);roughnessFactor=mix(roughnessFactor,.3+lu*.35,uMouille*.85*(1.-mo_*.5));roughnessFactor=mix(clamp(roughnessFactor,.12,1.),.045,fl_);')
        .replace('#include <normal_fragment_maps>', (tri ? 'vec3 a_=texture2D(normalMap,qT.zy).xyz*2.-1.,b_=texture2D(normalMap,qT.xz).xyz*2.-1.,c_=texture2D(normalMap,qT.xy).xyz*2.-1.;vec3 nT=normalize(nO+vec3(0.,a_.y,a_.x)*pT.x+vec3(b_.x,0.,b_.y)*pT.y+vec3(c_.x,c_.y,0.)*pT.z);normal=normalize(normalMatrix*nT);' : '#include <normal_fragment_maps>')
          + '\nif(fl_>.01||uAverse>.01){vec2 o_=(rond(vMo.xz*2.6,uT)+rond(vMo.xz*3.7+4.,uT*1.13))*uAverse*.55*pl+vec2(sin(vMo.x*5.+uT*1.7),cos(vMo.z*6.+uT*1.3))*.008;vec3 nF=normalize(normalMatrix*normalize(vec3(o_.x,1.,o_.y)));normal=normalize(mix(normal+(nF-normalize(normalMatrix*vec3(0.,1.,0.)))*.6*uMouille,nF,fl_));}')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=1.-fl_*.9;');
    }; return mat;
  },

  // plante photoscannée, posée en exemplaires multiples
  plante(mat, h, cle) {
    const U = this.U; mat.customProgramCacheKey = () => 'plante-' + cle; mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = 'uniform float uT,uAverse;varying vec3 vMo;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;vec3 P0=vec3(0.);
        #ifdef USE_INSTANCING
        P0=instanceMatrix[3].xyz;
        #endif
        float w=clamp(position.y/${h.toFixed(3)},0.,1.5);w*=w*${(h * .24).toFixed(4)}*(.7+.4*sin(uT*.43+P0.x*.08)+uAverse*.8);transformed.x+=(sin(uT*1.7+P0.x*1.6+P0.z*1.1)+.35*sin(uT*5.3+position.x*9.+P0.z))*w;transformed.z+=cos(uT*1.3+P0.x)*.6*w;vMo=(modelMatrix*vec4(transformed,1.)).xyz;
        #ifdef USE_INSTANCING
        vMo=(instanceMatrix*vec4(transformed,1.)).xyz;
        #endif`);
      s.fragmentShader = 'uniform vec3 uSol,uCS;uniform float uMouille;varying vec3 vMo;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,uMouille*.8);diffuseColor.rgb*=1.-uMouille*.18;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 vv=normalize(vMo-cameraPosition);float tr=pow(max(dot(vv,uSol),0.),4.)*.7+max(dot(faceDirection*normalize(vNormal),(viewMatrix*vec4(-uSol,0.)).xyz),0.)*.3;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.2,.5)*uCS*tr;');
    }; return mat;
  },

  // feuille : vent, lumière qui traverse le limbe, brillance cireuse
  feuillage(mat, force = 1, cle = 'f') {
    const U = this.U; mat.customProgramCacheKey = () => 'feuille-' + cle; mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'uniform float uT,uAverse;varying vec3 vMo;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;float w=uv.y*uv.y*${force.toFixed(2)};float raf=.6+.4*sin(uT*.43+position.x*.08+position.z*.06)+uAverse*.9;
        transformed.x+=(sin(uT*1.5+position.x*.6+position.z*.45)*.1+sin(uT*4.7+position.z*2.3+position.y)*.025)*w*raf;transformed.z+=cos(uT*1.2+position.x*.5)*.06*w*raf;transformed.y+=sin(uT*2.1+position.z*1.3)*.045*w*raf;vMo=transformed;`);
      s.fragmentShader = 'uniform vec3 uSol,uCS;uniform float uMouille;varying vec3 vMo;\n' + s.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>' + (cle === 'h' ? '\nnormal*=faceDirection;diffuseColor.rgb*=mix(.3,1.12,smoothstep(0.,.75,vMapUv.y));' : ''))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.3,uMouille*.8);diffuseColor.rgb*=1.-uMouille*.22;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 vv=normalize(vMo-cameraPosition);float tr=pow(max(dot(vv,uSol),0.),4.)*.55+max(dot(faceDirection*normalize(vNormal),(viewMatrix*vec4(-uSol,0.)).xyz),0.)*.22;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.05,1.15,.45)*uCS*tr;');
    }; return mat;
  },

  // --- matériaux et modèles photoscannés : ils remplacent les textures calculées dès qu'ils sont chargés
  dossier: 'tex/' + (matchMedia('(pointer:coarse)').matches ? 512 : 1024) + '/', attente: [],
  image(nom, couleur, retourne = true, fait) { let t; const p = new Promise(ok => { t = new THREE.TextureLoader().load(this.dossier + nom + '.webp', x => { fait && fait(x); ok(1); }, undefined, () => ok(0)); t.flipY = retourne; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (couleur) t.colorSpace = THREE.SRGBColorSpace; }); this.attente.push(p); return t; },
  gris: (() => { const t = new THREE.DataTexture(new Uint8Array([255, 225, 0, 255]), 1, 1); t.needsUpdate = true; return t; })(),
  scanne(mat, nom, arm = true) { this.image(nom + '_d', 1, true, t => { mat.map = t; }); this.image(nom + '_n', 0, true, t => { mat.normalMap = t; mat.normalScale.set(1.15, 1.15); }); if (arm) this.image(nom + '_a', 0, true, t => { mat.userData.arm.value = t; }); return mat; },
  modeles() { // géométries compactes -> mètres
    const o = {}, lit = (s, T2) => new T2(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer); for (const k in MODELES) o[k] = MODELES[k].map(m => { const g = new THREE.BufferGeometry(), p = lit(m.p, Int16Array), n = lit(m.n, Int8Array), u = lit(m.u, Uint16Array); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, v => v / 32767 * m.s), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); g.setIndex(new THREE.BufferAttribute(lit(m.i, Uint16Array), 1)); g.userData.h = m.t[1][1]; g.userData.r = Math.max(m.t[1][0] - m.t[0][0], m.t[1][2] - m.t[0][2]) / 2; return g; }); return o;
  },

  // --- textures découpées, dessinées en gris clair pour prendre la teinte de chaque plante
  toile(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; },
  texLarge() { return this.toile(256, 512, (x, w, h) => {
    x.fillStyle = '#8f9a7a'; x.globalAlpha = .004; x.fillRect(0, 0, w, h); x.globalAlpha = 1; const bord = new Path2D(); bord.moveTo(w / 2, h); for (const s of [-1, 1]) for (let i = 0; i <= 40; i++) { const t = s < 0 ? i / 40 : 1 - i / 40, l = Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .8) * w * .46 * (1 + .03 * Math.sin(t * 40 + s)); bord.lineTo(w / 2 + s * l, h - t * h); } x.save(); x.clip(bord);
    const g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#a9ae92'); g.addColorStop(.6, '#e2e6cf'); g.addColorStop(1, '#efe3b4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 17; i++) { const y = h - i / 17 * h * .97; for (const s of [-1, 1]) { x.strokeStyle = 'rgba(70,80,50,.32)'; x.lineWidth = 9; x.beginPath(); x.moveTo(w / 2, y + 8); x.quadraticCurveTo(w / 2 + s * w * .3, y - 10, w / 2 + s * w * .5, y - 52); x.stroke(); x.strokeStyle = 'rgba(255,255,225,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2, y); x.quadraticCurveTo(w / 2 + s * w * .3, y - 18, w / 2 + s * w * .5, y - 60); x.stroke(); } }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '110,80,40' : '60,75,45'},${Math.random() * .28})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 2 + Math.random() * 9, 2 + Math.random() * 6, Math.random() * 3, 0, 7); x.fill(); }
    x.strokeStyle = '#f4f2d2'; x.lineWidth = 6; x.beginPath(); x.moveTo(w / 2, h); x.lineTo(w / 2, 8); x.stroke(); x.restore(); }); },
  texPalme() { return this.toile(256, 1024, (x, w, h) => { // palme : une centaine de folioles effilées
    for (let i = 0; i < 74; i++) { const t = i / 74, y = h - t * h * .94, l = w * .5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .82 + .16)), .7); for (const s of [-1, 1]) { const L = l * (.86 + Math.random() * .14), dy = 58 + t * 60 + Math.random() * 14, v = 150 + Math.random() * 90, br = Math.random() < .06; x.fillStyle = br ? `rgb(${v},${v * .74 | 0},${v * .42 | 0})` : `rgb(${v * .93 | 0},${v | 0},${v * .78 | 0})`; x.beginPath(); x.moveTo(w / 2, y + 8); x.quadraticCurveTo(w / 2 + s * L * .55, y - dy * .28 + 7, w / 2 + s * L, y - dy); x.quadraticCurveTo(w / 2 + s * L * .5, y - dy * .42 - 5, w / 2, y - 7); x.fill(); x.strokeStyle = 'rgba(255,255,230,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(w / 2, y); x.quadraticCurveTo(w / 2 + s * L * .52, y - dy * .34, w / 2 + s * L, y - dy); x.stroke(); } }
    x.strokeStyle = '#d8cf9c'; x.lineWidth = 7; x.beginPath(); x.moveTo(w / 2, h); x.lineTo(w / 2, h * .06); x.stroke(); }); },
  texHerbe() { return this.toile(256, 256, (x, w, h) => { for (let i = 0; i < 64; i++) { const a = w * (.12 + Math.random() * .76), l = h * (.45 + Math.random() * .52), p = (Math.random() - .5) * w * .5, k = 1.6 + Math.random() * 2.6, v = 130 + Math.random() * 110, s = Math.random() < .14; const g = x.createLinearGradient(0, h, 0, h - l); g.addColorStop(0, `rgb(${v * .5 | 0},${v * .5 | 0},${v * .36 | 0})`); g.addColorStop(1, s ? `rgb(${v},${v * .82 | 0},${v * .5 | 0})` : `rgb(${v * .92 | 0},${v | 0},${v * .72 | 0})`); x.fillStyle = g; x.beginPath(); x.moveTo(a - k, h); x.quadraticCurveTo(a - k * .7 + p * .25, h - l * .6, a + p, h - l); x.quadraticCurveTo(a + k + p * .25, h - l * .6, a + k, h); x.fill(); } }); },

  lame(w, L, n, chute, pli) { // ruban courbe à deux pans, uv.y le long de la feuille
    const p = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, y = Math.sin(t * 1.5) * L * .38 - t * t * L * chute, z = t * L * (1 - t * .12); for (const s of [-1, 0, 1]) { p.push(s * w, y + Math.abs(s) * pli * w * (1 - t * .4), z); u.push(s * .5 + .5, t); } if (i < n) { const a = i * 3; for (const k of [0, 1]) ix.push(a + k, a + k + 1, a + k + 4, a + k, a + k + 4, a + k + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; let bas = 0; for (let i = 0; i < N.count; i++) bas += N.getY(i); if (bas < 0) for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); return g;
  },
  brins() { const p = [], n = [], u = []; for (const a of [0, 1.05, 2.1]) { const c = Math.cos(a) * .5, s = Math.sin(a) * .5, q = [[-c, 0, -s, 0, 0], [c, 0, s, 1, 0], [c, .5, s, 1, 1], [-c, .5, -s, 0, 1]]; for (const i of [0, 1, 2, 0, 2, 3]) { p.push(q[i][0], q[i][1], q[i][2]); n.push(0, 1, 0); u.push(q[i][3], q[i][4]); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; },

  rocher(graine, detail) { // bloc fracturé : sphère rognée par des plans, puis érodée
    let s = graine * 7919 + 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, V = THREE.Vector3, pl = Array.from({ length: 13 }, () => [new V(r() - .5, r() - .5, r() - .5).normalize(), .66 + r() * .3]);
    const f = v => { let k = 1.12; for (const [n, d] of pl) { const c = v.dot(n); if (c > .05) { const e = d / c, m = Math.max(0, .1 - Math.abs(k - e)) / .1; k = Math.min(k, e) - m * m * .025; } } const w = Math.sin(v.x * 9 + graine + Math.sin(v.y * 7) * 1.3) * Math.cos(v.z * 8 + v.y * 6), w2 = Math.sin(v.y * 23 + v.x * 14) * Math.sin(v.z * 19 + graine); return k * (1 + w * .035 + w2 * .014); };
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, N = g.attributes.normal, v = new V(), a = new V(), b = new V(), t1 = new V(), t2 = new V(), o = new V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); t1.set(v.y, -v.x, 0); if (t1.lengthSq() < .01) t1.set(0, v.z, -v.y); t1.normalize(); t2.crossVectors(v, t1); const e = .05; a.copy(v).addScaledVector(t1, e).normalize(); a.multiplyScalar(f(a)); b.copy(v).addScaledVector(t2, e).normalize(); b.multiplyScalar(f(b)); o.copy(v).multiplyScalar(f(v)); a.sub(o); b.sub(o); a.cross(b).normalize(); if (a.dot(v) < 0) a.negate(); p.setXYZ(i, o.x, o.y, o.z); N.setXYZ(i, a.x, a.y, a.z); } return g;
  },

  // --- pluie et feuilles, entièrement calculées par la carte graphique autour de la caméra
  meteo(scene, mobile) {
    const T = THREE, U = this.U, nu = { depthWrite: false, transparent: true, side: T.DoubleSide }; const inst = (n, base) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(base, 3)); const o = new Float32Array(n * 4); for (let i = 0; i < o.length; i++) o[i] = Math.random(); g.setAttribute('o', new T.InstancedBufferAttribute(o, 4)); g.instanceCount = n; return g; }, Q = [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0];
    const pl = new T.Mesh(inst(mobile ? 1700 : 5200, Q), new T.ShaderMaterial({ ...nu, blending: T.AdditiveBlending, uniforms: U, vertexShader: `attribute vec4 o;uniform float uT,uAverse;uniform vec3 uCam;varying float vA;void main(){vec3 B=vec3(22.,14.,22.),ch=vec3(1.6,-15.-o.w*5.,.7);vec3 p=mod(o.xyz*B+ch*uT-uCam,B)-B*.5+uCam;vec3 d=normalize(ch);vec3 l=normalize(cross(d,uCam-p));float k=distance(p,uCam);p+=l*position.x*(.0035+k*.00045)-d*position.y*(.42+o.w*.3);vA=step(o.w,uAverse*1.05)*smoothstep(.6,2.2,k)*smoothstep(12.,6.,k)*(1.-position.y*.75);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'varying float vA;uniform vec3 uCF;void main(){if(vA<.01)discard;gl_FragColor=vec4(uCF*vec3(.62,.74,.9)*.34*vA,1.);\n#include <colorspace_fragment>\n}' }));
    const gout = new T.Mesh(inst(mobile ? 250 : 800, Q), new T.ShaderMaterial({ ...nu, blending: T.AdditiveBlending, uniforms: { ...U, uY: this.ySol = { value: -3 } }, vertexShader: `attribute vec4 o;uniform float uT,uAverse,uY;uniform vec3 uCam;varying vec2 q;varying float vA;void main(){float c=uT*(2.6+o.w)+o.y*9.,k=fract(c),n=floor(c);vec2 h=fract(sin(vec2(o.x*91.+n*3.7,o.z*57.+n*5.3))*4375.5);vec2 B=vec2(15.);vec2 p=mod(h*B-uCam.xz,B)-B*.5+uCam.xz;q=position.xy;vA=(1.-k)*step(o.w,uAverse);vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 P=vec3(p.x,uY+.012,p.y)+r*position.x*(.02+k*.045)+vec3(0.,position.y*(.03+.075*sin(k*3.14)),0.);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`, fragmentShader: 'varying vec2 q;varying float vA;uniform vec3 uCF;void main(){float d=abs(q.x*q.x*.9+.08-q.y);float a=smoothstep(.22,0.,d)*vA;if(a<.02)discard;gl_FragColor=vec4(uCF*vec3(.6,.72,.85)*a*.5,1.);\n#include <colorspace_fragment>\n}' }));
    const fe = new T.Mesh(inst(mobile ? 110 : 300, [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: U, vertexShader: `attribute vec4 o;uniform float uT,uFeuilles;uniform vec3 uCam;varying vec2 q;varying float vR,vL;void main(){vec3 B=vec3(26.,10.,26.);float t=uT*(.7+o.w*.5);vec3 p=mod(o.xyz*B+vec3(uT*.75+sin(t*1.3+o.x*20.)*.7,-uT*(.55+o.w*.4),sin(t+o.z*20.)*.8)-uCam,B)-B*.5+uCam;float a=t*2.4+o.x*30.,b=t*1.7+o.z*30.;vec3 l=vec3(position.x*.55,position.y,0.)*(.045+o.y*.05)*step(o.w,uFeuilles);l=vec3(l.x*cos(a)-l.y*sin(a),l.x*sin(a)+l.y*cos(a),0.);l=vec3(l.x*cos(b),l.y,l.x*sin(b));l=vec3(l.x,l.y*cos(a*.7),l.z+l.y*sin(a*.7));q=position.xy;vR=o.y;vL=.45+.55*abs(sin(a+b));gl_Position=projectionMatrix*viewMatrix*vec4(p+l,1.);}`, fragmentShader: 'varying vec2 q;varying float vR,vL;uniform vec3 uCF;void main(){float w=1.-q.y*q.y;if(abs(q.x)>w*w*.5+w*.5)discard;vec3 c=vR<.3?vec3(.62,.05,.24):vR<.62?vec3(.55,.26,.05):vec3(.2,.27,.05);c*=.75+.25*smoothstep(0.,.1,abs(q.x));gl_FragColor=vec4(c*vL*uCF*1.5,1.);\n#include <colorspace_fragment>\n}' }));
    // gerbes : gouttes et étincelles lancées une fois, puis suivies par la carte graphique seule
    const nb = mobile ? 160 : 420, gg = inst(nb, [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), at = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(nb * k), k); a.setUsage(T.DynamicDrawUsage); gg.setAttribute(n, a); return a; }, g0 = at('g0', 4), g1 = at('g1', 4), g2 = at('g2', 4); g0.array.fill(-99); let gi = 0;
    const ger = new T.Mesh(gg, new T.ShaderMaterial({ ...nu, blending: T.AdditiveBlending, uniforms: U, vertexShader: `attribute vec4 g0,g1,g2;uniform float uT;varying vec2 q;varying vec4 vC;void main(){float a=uT-g0.w,k=a/g1.w;q=position.xy;vC=vec4(g2.rgb,k<0.||k>1.?0.:(1.-k)*(1.-k*.4));vec3 ac=vec3(0.,g2.a,0.),p=g0.xyz+g1.xyz*a+ac*.5*a*a,w=(viewMatrix*vec4(g1.xyz+ac*a,0.)).xyz;if(g2.a>0.)p.xz+=sin(a*6.+g0.xz*40.)*.05*a;vec4 m=viewMatrix*vec4(p,1.);vec2 d=normalize(w.xy+vec2(1e-4)),n=vec2(-d.y,d.x);float l=.011+.008*fract(g0.x*37.),e=l*(1.+min(length(w.xy),6.)*.55);m.xy+=n*position.x*l+d*position.y*e;gl_Position=vC.a>0.?projectionMatrix*m:vec4(2.,2.,2.,1.);}`, fragmentShader: 'varying vec2 q;varying vec4 vC;void main(){float d=dot(q,q);if(d>1.)discard;gl_FragColor=vec4(vC.rgb*(1.-d)*vC.a,1.);\n#include <colorspace_fragment>\n}' }));
    this.gerbe = (x, y, z, n, f, feu) => { const t = U.uT.value, c = U.uCF.value; for (let i = 0; i < n; i++) { const k = gi; gi = (gi + 1) % nb; const a = Math.random() * 6.283, r = Math.random(); g0.setXYZW(k, x + Math.cos(a) * r * .12, y, z + Math.sin(a) * r * .12, t); if (feu) { g1.setXYZW(k, Math.cos(a) * r * f * .35, f * (.3 + Math.random() * .7), Math.sin(a) * r * f * .35, .7 + Math.random() * 1.1); g2.setXYZW(k, 3.2, 1.1 + r * .5, .18, .5); } else { g1.setXYZW(k, Math.cos(a) * (.4 + r) * f * .55, f * (.45 + Math.random() * .75), Math.sin(a) * (.4 + r) * f * .55, .3 + Math.random() * .22 + f * .05); g2.setXYZW(k, .55 * c.r, .68 * c.g, .8 * c.b, -9.8); } } g0.needsUpdate = g1.needsUpdate = g2.needsUpdate = true; };
    for (const o of [ger, pl, gout, fe]) { o.frustumCulled = false; scene.add(o); } this.pluie = pl; this.gouttes = gout; this.feuilles = fe;
  }
};
