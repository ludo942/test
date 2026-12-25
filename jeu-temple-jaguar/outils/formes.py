# MH = dossier contenant le paquet npm ara3d-data 1.4.0 décompressé (données MakeHuman, CC0) et tissus/ (Poly Haven, CC0)
import os
import numpy as np
from PIL import Image as _I
def g(n,v):return {n.replace('#',s):v for s in('l','r')}
E1='expression/units/caucasian/'
MORPH=dict(clin={E1+'eye-left-closure':1,E1+'eye-right-closure':1},sourire={E1+'mouth-corner-puller':.55,E1+'eye-left-slit':.2,E1+'eye-right-slit':.2},ouvre={E1+'mouth-open':.45})
def teinte(im,cible,force=1,ctr=1):
    """ramène la couleur moyenne vers la cible en gardant le détail"""
    m=np.median(im.reshape(-1,3),0);r=(im/m);r=1+(r-1)*ctr;return np.clip(im*(1-force)+r*np.array(cible)*force,0,1)
hx=lambda h:np.array([int(h[i:i+2],16) for i in(0,2,4)])/255
def pore(b,h,w):return (b(h,w,2.2)-.5)*.6+(b(h,w,5)-.5)*.4

def tissu(n,h,w,k):
    im=np.asarray(_I.open(os.environ.get('MH','.')+'/tissus/'+n+'_d.jpg').convert('L').resize((k,k),_I.LANCZOS)).astype(float)/255;im=im/im.mean()
    return np.tile(im,(h//k+1,w//k+1))[:h,:w]-1
# ---------------- Jaguar ----------------
def mas_j(H,lev,by,bx,N,sm,oreille):
    x=np.abs(H[:,0]);y=H[:,1];z=H[:,2];o=1-oreille
    # chevelure : ligne frontale droite, tempes nettes, nuque
    lat=sm(.050,.060,x) # sur le côté, le bord avant est une ligne verticale
    avant=sm(-.003,.004,y-(.060-.12*np.clip(x-.050,0,1)))
    zb=np.interp(y,[-.02,.02,.045,.062],[-.040,-.034,-.022,.02])
    cote=sm(.004,-.004,z-zb)*sm(-.075,-.045,y-np.interp(z,[-.13,-.09,-.06],[.0,.01,.045]))
    bord=np.where(z>zb+.03,avant,np.maximum(avant*(y>.045),cote))*o
    haut=sm(.040,.088,y)
    L=(.0020+.029*haut)*(bord>.02)*(.55+.45*sm(0,.5,bord))
    # barbe
    lb=np.interp(x,[0,bx*.95,bx+.010,.048,.064,.09],[by+.040,by+.008,by+.003,by+.017,by+.042,by+.075])
    joue=sm(.0045,-.0045,y-lb)*(x>bx*.8)
    mous=(x<bx+.012)*sm(by+.0050,by+.0085,y+np.clip(x-.012,0,1)*.45)*sm(by+.0215,by+.0165,y+np.clip(x-.010,0,1)*.35)
    ment=sm(by-.0125,by-.017,y)*(x<=bx+.004)
    mouche=sm(.009,.005,x)*sm(by-.0085,by-.011,y)*(y<by)
    b=np.maximum.reduce([joue,mous,ment,mouche]);b*=(1-sm(.12,.35,lev))
    b*=sm(-.066,-.048,z)*sm(by-.105,by-.075,y)
    fav=sm(-.066,-.056,z)*sm(.004,-.004,z-zb)*(x>.05)*(y<.035)*(y>by)*.95
    b=np.maximum(b,fav)*o
    long_=.0035+.008*sm(by+.015,by-.035,y)*sm(-.06,-.02,z)+.018*np.exp(-(x/.028)**2)*sm(by-.012,by-.04,y)
    long_=np.where(y>by-.001,np.minimum(long_,.0052),long_)
    return dict(cheveux=L,cheveux_d=np.clip(bord,0,1),barbe=long_*(b>.03),barbe_d=b)
def tex_j(c):
    h,w=1400,748;S=c['charge']('skin_young_african_male.jpg');B=c['charge']('skin_young_african_male_bare.jpg');k=slice(350,1750),slice(1300,2048)
    T=B[k].copy();peau=hx('8f6148');med=np.median(T.reshape(-1,3),0)
    T=T/med;T=1+(T-1)*.62;T=T*peau
    m,cov=c['raster'](np.stack([c['mas']['barbe_d'],c['mas']['cheveux_d'],c['lev'],c['H'][:,0]*10,c['H'][:,1]*10,c['H'][:,2]*10],1)[c['vT']],c['uvT'],c['triT'],w,h)
    x,y,z=np.abs(m[...,3])/10,m[...,4]/10,m[...,5]/10;sm=c['sm'];b=c['bruit']
    # rougeur douce, front et nez plus clairs
    T*=1+.10*np.exp(-((x/.03)**2+((y-.045)/.025)**2))[...,None]*(z>.03)[...,None]
    T=T*(1+[.07,.0,-.02]*(np.exp(-(((x-.038)/.02)**2+((y+.035)/.016)**2))*(z>.02))[...,None])
    lv=sm(.18,.5,m[...,2])[...,None];T=T*(1-lv)+(c['lum'](T)[...,None]*[1.16,.80,.70])*lv
    T*=1+.10*pore(b,h,w)[...,None]
    noir=hx('120d0b');gr=.75+.5*b(h,w,2.4)
    d=np.clip(m[...,0]*gr*1.02,0,.93)[...,None];T=T*(1-d)+noir*d
    d=np.clip(m[...,1]*(sm(-.05,.05,y)*.6+.42)*gr,0,.95)[...,None];T=T*(1-d)+noir*d
    c['ecrit'](T,'h_jaguar_tete',90,(1400,700))
    C=B/med;C=(1+(C-1)*.62)*peau;C=encolure(c,C,hx('9a9ba0')*(1+tissu('jersey',1024,1024,200)*.45)[...,None],.052,.55,1.7);c['ecrit'](C,'h_jaguar_corps',86)
    # tenue
    O=c['charge']('outfit_male_casualsuit05.jpg');G=c['lum'](c['charge']('outfit_male_casualsuit05_solid.jpg',(2048,2048)));H_,W_=G.shape
    flou=lambda a,r:np.asarray(c['Image'].fromarray((a*255).astype('u1')).filter(c['ImageFilter'].GaussianBlur(r))).astype(float)/255
    y,x=np.mgrid[0:H_,0:W_]/H_;jean=(y>.545)&(x<.60)
    rou=flou(((O[...,0]>O[...,1]*1.35)&~jean).astype(float),9);chem=np.clip(rou*4-.5,0,1)*(~jean);chem=chem[...,None]
    dt=(G-flou(G,14));grain=(b(H_,W_,1.6)-.5)
    ves=hx('1b1a1f')*(1+dt*2.6+grain*.22+(b(H_,W_,60)-.5)*.25)[...,None]
    tee=hx('9a9ba0')*(1+grain*.30+tissu('jersey',H_,W_,256)*.45)[...,None]
    pan=hx('a79c88')*(1+(c['lum'](O)-flou(c['lum'](O),40))*1.0+dt*1.6+grain*.16+(b(H_,W_,90)-.5)*.16)[...,None]
    R=np.where(jean[...,None],pan,ves*(1-chem)+tee*chem);c['ecrit'](R,'h_jaguar_tenue',88)
    c['ecrit'](c['Image'].open(c['X']+'outfit_male_casualsuit05_normal.jpg').convert('RGB'),'h_jaguar_tenue_n',90)
    sh=c['charge']('outfit_shoes02.jpg');c['ecrit'](sh*[1.05,.92,.8],'h_jaguar_bottes',84,(512,256))
    ey=c['charge']('eyes_brown.png');l=c['lum'](ey);iris=(ey[...,0]>ey[...,2]*1.5)&(ey[...,0]<.75);ey=np.where(iris[...,None],hx('5a3320')*(.35+l*2.6)[...,None],ey*[.95,.92,.9]);c['ecrit'](ey,'h_jaguar_yeux',90,(1024,512))
    poils(c,'eyebrow012','h_jaguar_sourcils',hx('15100d'),1.25)
def encolure(c,C,tis,prof,k,ex):
    # haut ajusté peint sur le buste, avec son col côtelé
    d,cov=c['raster'](c['Vb'][c['vC']],c['uvC'],c['triC'],1024,1024);n=c['piv']['cou'][1];z0=c['piv']['cou'][2]
    lim=n-prof+k*np.abs(d[...,0])**ex*(1);lim=np.where(d[...,2]<z0-.02,n-.02,lim);h=lim-d[...,1];av=(np.abs(d[...,0])<.23)&(d[...,1]>n-.42)
    m=(h>0)&av&cov;col=((h>0)&(h<.016)&av)[...,None]
    C=np.asarray(c['Image'].fromarray((np.clip(C,0,1)*255).astype('u1')).resize((1024,1024))).astype(float)/255
    return np.where(m[...,None],tis*(1-col*.10)*(1-.35*np.exp(-((h-.017)/.0022)**2))[...,None],C)
def poils(c,f,nom,col,k=1.3):
    im=np.asarray(c['Image'].open(c['X']+'eyebrows_'+f+'.png').convert('RGBA')).astype(float)/255;im[...,:3]=col*(.7+.6*im[...,:1]);im[...,3]=np.clip(im[...,3]*k,0,1);c['ecrit'](im,nom,88,(512,256))

# ---------------- Quetzal ----------------
def mas_q(H,lev,by,bx,N,sm,oreille):return {}
def tex_q(c):
    h,w=1400,748;S=c['charge']('skin_young_caucasian_female.jpg');k=slice(350,1750),slice(1300,2048);sm=c['sm'];b=c['bruit']
    Bb=c['charge']('skin_young_caucasian_female_bare.jpg')
    med=np.median(Bb[k].reshape(-1,3),0);peau=hx('c48a66')
    T=(1+(S[k]/med-1)*.85)*peau
    m,cov=c['raster'](np.stack([c['H'][:,0]*10,c['H'][:,1]*10,c['H'][:,2]*10,c['lev']],1)[c['vT']],c['uvT'],c['triT'],w,h);x,y,z=np.abs(m[...,0])/10,m[...,1]/10,m[...,2]/10
    ch=sm(.056,.075,y+.35*np.clip(x-.035,0,1)*(z>.0))+((z<-.01)*sm(-.05,.0,y)) # racines sous la chevelure
    ch=np.clip(ch,0,1)[...,None];T=T*(1-ch)+hx('3a281d')*(.7+.6*b(h,w,3))[...,None]*ch
    bl=(np.exp(-(((x-.040)/.017)**2+((y+.034)/.014)**2))*(z>.02))[...,None];T=T*(1+bl*np.array([.05,-.10,-.10]))
    lv=sm(.15,.45,m[...,3])[...,None];T=T*(1-lv)+(hx('b05c5e')*(.75+.5*c['lum'](T)/c['lum'](peau)*.6)[...,None])*lv
    om=(np.exp(-(((x-.034)/.015)**2+((y-.013)/.0065)**2))*(z>.02))[...,None];T=T*(1-om*[.10,.17,.2])
    T*=1+.05*pore(b,h,w)[...,None];c['ecrit'](T,'h_quetzal_tete',90,(1400,700))
    C=(1+(Bb/med-1)*.85)*peau
    C=encolure(c,C,hx('f1ece2')*(1+tissu('jersey',1024,1024,160)*.12)[...,None],.070,.9,1.35);c['ecrit'](C,'h_quetzal_corps',86)
    O=c['charge']('outfit_male_casualsuit03.jpg');G=c['lum'](c['charge']('outfit_male_casualsuit03_solid.jpg',(2048,2048)));H_,W_=G.shape
    flou=lambda a,r:np.asarray(c['Image'].fromarray((np.clip(a,0,1)*255).astype('u1')).filter(c['ImageFilter'].GaussianBlur(r))).astype(float)/255
    chem=np.clip(flou(((O[...,0]>O[...,2]*1.12)&(G>.4)).astype(float),10)*5-.6,0,1)[...,None]
    yy,xx=np.mgrid[0:H_,0:W_];serge=tissu('denim',H_,W_,400)*.55
    use=b(H_,W_,70)*.6+b(H_,W_,24)*.4;grain=b(H_,W_,1.6)-.5
    jea=hx('8fabbd')*(1+serge+grain*.20)[...,None]*(1-(use-.5)[...,None]*[-.42,-.30,-.20])
    c['ecrit'](jea[:512,:512],'h_quetzal_denim',84,(512,256))
    dt=G-flou(G,16)
    pan=hx('23252c')*(1+dt*2.2+grain*.3+serge+(b(H_,W_,80)-.5)*.5)[...,None]
    c['ecrit'](jea*chem+pan*(1-chem),'h_quetzal_tenue',88)
    c['ecrit'](c['Image'].open(c['X']+'outfit_male_casualsuit03_normal.jpg').convert('RGB'),'h_quetzal_tenue_n',90)
    c['ecrit'](c['charge']('outfit_shoes01.jpg')*[.42,.44,.46],'h_quetzal_bottes',84,(512,256))
    ey=c['charge']('eyes_brown.png');l=c['lum'](ey);iris=(ey[...,0]>ey[...,2]*1.5)&(ey[...,0]<.75);ey=np.where(iris[...,None],hx('87856f')*(.35+l*3.4)[...,None],ey);c['ecrit'](ey,'h_quetzal_yeux',90,(1024,512))
    poils(c,'eyebrow010','h_quetzal_sourcils',hx('5b4032'),.95)
    im=np.asarray(c['Image'].open(c['X']+'hair_long01.png').convert('RGBA')).astype(float)/255;l=c['lum'](im);l=l/np.median(l[im[...,3]>.5]);v=np.linspace(0,1,im.shape[0])[:,None]
    hh,ww=l.shape;b=c['bruit'];me=lambda e,vv:np.asarray(c['Image'].fromarray((c['rng'].random((vv,int(ww/e)))*255).astype('u1')).resize((ww,hh),c['Image'].BICUBIC)).astype(float)/255
    st=.30*me(1.6,6)+.34*me(3,5)+.22*me(7,4)+.14*me(40,3);st=np.clip((st-.5)*1.7+.5,0,1)[...,None]
    v=v[...,None]**1.2;col=(hx('33271f')*(1-v)+hx('5b483b')*v);cl=(hx('4d3c30')*(1-v)+hx('806a55')*v);im[...,:3]=np.clip((col*(1-st)+cl*st)*(.62+.38*np.clip(l,0,2)**.7)[...,None]*(.80+.34*st),0,1);c['ecrit'](im,'h_quetzal_cheveux',90)
def coupe_j(V,piv,wr,RIG,uv):
    # le col de chemise disparaît : reste le t-shirt sous le blouson
    n=piv['cou'][1];im=_I.open(os.environ.get('MH','.')+'/package/assets/textures/outfit_male_casualsuit05.jpg').convert('RGB');G=np.asarray(im).astype(int)
    from PIL import ImageFilter as F
    m=np.asarray(_I.fromarray(((G[...,0]>G[...,1]*1.35)*255).astype('u1')).filter(F.GaussianBlur(9)));r=m[np.clip(((1-uv[:,1])*2048).astype(int),0,2047),np.clip((uv[:,0]*2048).astype(int),0,2047)]>50
    return ~(r&~((uv[:,1]<.455)&(uv[:,0]<.585))&(V[:,1]>n-.13)),None
NU=.075
def coupe_q(V,piv,wr,RIG,uv):
    k=np.ones(len(V),bool);cf=[]
    for i in(0,1):
        ax=piv[f'av{i}'];m=wr[:,RIG.index(f'av{i}')]>.5;y=ax[1]-NU;k&=~(m&(V[:,1]<y-.012))
        s=V[m&(np.abs(V[:,1]-y)<.022)];c=(s.min(0)+s.max(0))/2;r=np.ptp(s,axis=0)/2;cf.append(dict(c=[round(float(c[0]-ax[0]),4),-NU,round(float(c[2]-ax[2]),4)],r=[round(float(r[0]),4),round(float(r[2]),4)]))
    return k,cf
def coiffe_q(V,om,piv,sm,Vb,Nb,Vt):
    # les mèches latérales passent devant l'épaule ; l'arrière s'arrête au-dessus du sac
    V=V.copy();n=piv['cou'][1];zc=om[2]-.085;cr=V[:,1]>n+.02
    y=V[:,1].copy();x=V[:,0].copy();z=V[:,2].copy();y0=y.min()
    av=sm(.040,.085,np.abs(x)+.25*(z-zc)) # vers l'avant ou vers le dos
    bas=sm(n+.125,n-.075,y);yb=np.where(y<n+.03,n+.03-(n+.03-y)/(n+.03-y0)*(.17+.17*av),y);w=av*bas
    T=Vt[(np.abs(Vt[:,0])<.17)&(np.abs(Vt[:,0])>.03)&(Vt[:,1]>n-.36)&(Vt[:,1]<n-.03)&(Vt[:,2]>zc+.03)]
    q=lambda a,b:np.stack([np.ones_like(a),a,b,a*a,a*b,b*b,b**3],1);co=np.linalg.lstsq(q(np.abs(T[:,0]),T[:,1]-n),T[:,2],rcond=None)[0]
    xx=x*.90;zf=q(np.abs(xx),np.minimum(yb-n,-.02))@co+.026+np.clip(z-zc,-.05,.09)*.30
    V[:,2]=z*(1-w)+zf*w;V[:,0]=x*(1-w)+xx*w
    dos=(1-av)*bas;V[:,2]-=dos*.012;V[:,1]=yb
    # largeur régulière de haut en bas : pas d'étranglement au cou
    ys=np.linspace(yb.min(),n+.16,40);la=np.array([np.percentile(np.abs(V[np.abs(yb-u)<.018,0]),93) if (np.abs(yb-u)<.018).sum()>8 else np.nan for u in ys]);ok=~np.isnan(la);la=np.interp(ys,ys[ok],la[ok])
    cib=np.interp(ys,[ys[0],n-.10,n+.02,n+.16],[.112,.128,.128,la[-1]]);V[:,0]*=np.where(yb<n+.16,np.interp(yb,ys,cib/np.maximum(la,.03)),1)
    # ondulations souples, de plus en plus amples vers les pointes, mèches décalées entre elles
    th=np.arctan2(V[:,0],V[:,2]-zc);lg=sm(n+.17,n-.12,yb);r=np.hypot(V[:,0],V[:,2]-zc)
    ph=yb*2*np.pi/.135+1.7*np.sin(th*3.1)+np.sign(V[:,0])*.8;on=lg*(.0085*np.sin(ph)+.0035*np.sin(ph*1.9+th*7))
    V[:,0]+=np.where(np.abs(V[:,0])>.02,np.sign(V[:,0]),0)*(on*.9+lg*.004);V[:,2]+=lg*.0065*np.cos(ph)*np.where(V[:,2]>zc+.03,1,.4)+lg*av*.003
    V[:,1]+=sm(n-.10,n-.30,yb)*(.020*np.sin(th*9.)+.012*np.sin(th*23.));return V
UM='macrodetails/universal-male-young-';UF='macrodetails/universal-female-young-'
FORMES=dict(
 jaguar=dict(taille=1.80,ecart=.12,morphs=MORPH,masques=mas_j,textures=tex_j,
  pieces=[('tenue','outfit_male_casualsuit05'),('bottes','shoes_shoes02'),('yeux','eyes_high-poly'),('sourcils','eyebrows_eyebrow012'),('cils','eyelashes_eyelashes01')],coupe=dict(tenue=coupe_j),
  formes={'macrodetails/african-male-young':.72,'macrodetails/caucasian-male-young':.28,UM+'averagemuscle-maxweight':.16,UM+'maxmuscle-averageweight':.3,
   'head/head-round':.35,'head/head-fat-incr':.28,'forehead/forehead-scale-vert-decr':.6,'head/head-scale-vert-decr':.25,'eyebrows/eyebrows-trans-down':.35,**g('cheek/#-cheek-volume-incr',.3),
   E1+'mouth-corner-puller':.85,E1+'eye-left-slit':.3,E1+'eye-right-slit':.3,'nose/nose-point-width-incr':.1,'mouth/mouth-scale-horiz-incr':.22,'mouth/mouth-lowerlip-volume-decr':.55,'mouth/mouth-upperlip-volume-decr':.45,'mouth/mouth-lowerlip-height-decr':.35,'mouth/mouth-upperlip-height-decr':.2}),
 quetzal=dict(taille=1.69,ecart=.10,morphs=MORPH,masques=mas_q,textures=tex_q,coupe=dict(tenue=coupe_q),bras_nu=NU,coiffe=coiffe_q,
  pieces=[('tenue','outfit_male_casualsuit03'),('bottes','shoes_shoes01'),('yeux','eyes_high-poly'),('sourcils','eyebrows_eyebrow010'),('cils','eyelashes_eyelashes01'),('cheveux','hair_long01')],
  formes={'macrodetails/caucasian-female-young':1,UF+'averagemuscle-maxweight':.08,
   'head/head-oval':.6,'forehead/forehead-scale-vert-decr':.55,'head/head-scale-horiz-decr':.18,**g('cheek/#-cheek-bones-incr',.45),'chin/chin-width-decr':.5,'chin/chin-bones-decr':.4,
   'nose/nose-point-width-decr':.2,'nose/nose-width3-decr':.2,'eyebrows/eyebrows-trans-up':.45,'eyebrows/eyebrows-angle-up':.55,**g('eyes/#-eye-scale-incr',.15),**g('eyes/#-eye-bag-decr',.4),
   'mouth/mouth-lowerlip-volume-incr':.25,'mouth/mouth-upperlip-volume-incr':.3,'mouth/mouth-scale-horiz-incr':.15,E1+'mouth-corner-puller':.42,E1+'eye-left-slit':.27,E1+'eye-right-slit':.27,'head/head-age-decr':.35}),
)
