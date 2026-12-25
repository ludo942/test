# MH = dossier contenant le paquet npm ara3d-data 1.4.0 décompressé (données MakeHuman, CC0) et tissus/ (Poly Haven, CC0)
import os
"""Compose les deux héros à partir des données MakeHuman (CC0) et les exporte pour le jeu.
usage : python3 construire.py  -> js/corps.js et tex/{1024,512}/h_*.webp"""
from mh import *
import base64,sys,os
from PIL import Image,ImageFilter
JEU=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
X=A+'textures/'
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a+1e-12),0,1))
U='macrodetails/universal-%s-young-%smuscle-%sweight';HT='macrodetails/height/%s-young-averagemuscle-averageweight-maxheight'
def deux(n,v):return {n.replace('#','l'):v,n.replace('#','r'):v}
EX='expression/units/caucasian/'
from formes import FORMES
RIG=['bassin','torse','tete','bras0','bras1','av0','av1','cuisse0','cuisse1','tibia0','tibia1','ep0','ep1','ha0','ha1','cou']
def rot(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def axe(u,t):
    u=u/np.linalg.norm(u);K=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
bones=BM['bones'];nom={b['name']:i for i,b in enumerate(bones)}
W=np.zeros((len(P0),len(bones)));
_v=np.repeat(np.arange(len(P0)),np.diff(BA['wOff'].astype(int)));np.add.at(W,(_v,BA['wBone'].astype(int)),BA['wVal'])
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
def vers(n):  # os MakeHuman -> os du jeu
    s='0' if n.endswith('.R') else '1' if n.endswith('.L') else ''
    b=n.split('.')[0]
    if b in('root','pelvis'):return {'bassin':1}
    if b=='spine05':return {'bassin':.55,'torse':.45}
    if b.startswith(('spine','breast','clavicle')):return {'torse':1}
    if b=='neck01':return {'torse':.55,'cou':.45}
    if b=='neck02':return {'cou':1}
    if b=='neck03':return {'cou':.5,'tete':.5}
    if b=='shoulder01':return {'torse':.55,'ep'+s:.45}
    if b=='upperarm01':return {'bras'+s:.75,'ep'+s:.25}
    if b=='upperarm02':return {'bras'+s:1}
    if b.startswith(('lowerarm','wrist','finger','metacarpal')):return {'av'+s:1}
    if b=='upperleg01':return {'cuisse'+s:.7,'ha'+s:.3}
    if b=='upperleg02':return {'cuisse'+s:1}
    if b.startswith(('lowerleg','foot','toe')):return {'tibia'+s:1}
    return {'tete':1}
MR=np.zeros((len(bones),len(RIG)))
for i,b in enumerate(bones):
    for k,v in vers(b['name']).items():MR[i,RIG.index(k)]+=v
FV=BA['faceVerts'].reshape(-1,4).astype(int);FU=BA['faceUVs'].reshape(-1,4).astype(int);UV=BA['uvs'].reshape(-1,2)
b64=lambda a:base64.b64encode(a.tobytes()).decode()
CROP=(1300/2048,350/2048,1,1750/2048) # zone du visage dans la peau (x0,y0,x1,y1 depuis le haut)

def pose(P,wts,J,F):
    """bras le long du corps, jambes droites : renvoie la fonction de pose et les pivots"""
    G={};par={b['name']:b['parent'] for b in bones};loc={}
    def tr(n):
        if n is None:return np.eye(3),np.zeros(3)
        if n in G:return G[n]
        R,t=tr(par[n]);L=loc.get(n)
        if L is None:G[n]=(R,t)
        else:
            h=J[n+'____head'];G[n]=(R@L,R@(h-L@h)+t)
        return G[n]
    ap=lambda n,p:(lambda g:g[0]@p+g[1])(tr(n))
    for s,q in(('.R',-1),('.L',1)):
        h=lambda n:J[n+s+'____head']
        d=h('lowerarm01')-h('upperarm01');but=np.array([q*F.get('ecart',.09),-1,-.01]);tot=np.arccos(np.clip(d@but/np.linalg.norm(d)/np.linalg.norm(but),-1,1))
        ax=np.cross(d,but)
        loc['clavicle'+s]=axe(ax,tot*.1);loc['shoulder01'+s]=axe(ax,tot*.16);G.clear()
        R,_=tr('shoulder01'+s);loc['upperarm01'+s]=R.T@rot(R@d,but)@R;G.clear()
        R,_=tr('upperarm01'+s);d2=h('wrist')-h('lowerarm01');loc['lowerarm01'+s]=R.T@rot(R@d2,np.array([q*.05,-1,.02]))@R;G.clear()
        # doigts à peine repliés
        # paume vers la cuisse : l'avant-bras et le poignet tournent autour de l'axe du bras
        for n_,an in(('lowerarm02',.24),('wrist',.24)):
            R,_=tr(n_+s);loc[n_+s]=R.T@axe(np.array([0,1.,0]),-q*an)@R;G.clear()
        # main dans l'axe du bras, doigts vers le sol
        R,_=tr('wrist'+s);dm=R@(J['finger3-1'+s+'____head']-h('wrist'));loc['wrist'+s]=loc['wrist'+s]@(R.T@rot(dm,np.array([-q*.02,-1,.10]))@R);G.clear()
        R,_=tr('wrist'+s);n_='finger1-1'+s;ha=J[n_+'____head'];loc[n_]=axe(J['finger3-1'+s+'____head']-J['wrist'+s+'____head'],F.get('senspouce',-1)*q*.30)
        for f in range(2,6):
            for k,a in((1,.24+.07*f),(2,.46),(3,.30)):
                n='finger%d-%d'%(f,k);hd=J.get(n+s+'____head')
                if hd is None:continue
                dd=J[n+s+'____tail']-hd;travers=J['finger2-1'+s+'____head']-J['finger5-1'+s+'____head'];loc[n+s]=axe(travers,a*(-1 if q<0 else 1)*F.get('sensdoigts',-1))
        d=h('lowerleg01')-h('upperleg01');loc['upperleg01'+s]=rot(d,np.array([q*.035,-1,.0]));G.clear()
        R,_=tr('upperleg01'+s);d2=h('foot')-h('lowerleg01');loc['lowerleg01'+s]=R.T@rot(R@d2,np.array([q*.02,-1,-.03]))@R;G.clear()
        R,_=tr('lowerleg01'+s);loc['foot'+s]=R.T;G.clear()
    g=[tr(b['name']) for b in bones];Rs=np.stack([x[0] for x in g]);ts=np.stack([x[1] for x in g])
    def f(V,w):
        return np.einsum('vb,bij,vj->vi',w,Rs,V)+w@ts
    return f,ap

def normales(V,tri):
    N=np.zeros_like(V);n=np.cross(V[tri[:,1]]-V[tri[:,0]],V[tri[:,2]]-V[tri[:,0]])
    for k in range(3):np.add.at(N,tri[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)

def raster(val,uv,tri,w,h):
    """champ de sommets -> image dans l'espace UV (v vers le haut)"""
    val=val.reshape(len(uv),-1);out=np.zeros((h,w,val.shape[1]));cov=np.zeros((h,w),bool);p=np.stack([uv[:,0]*w-.5,(1-uv[:,1])*h-.5],1)
    for t in tri:
        a,b,c=p[t];x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int)-1;x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)+2
        x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,w),min(y1,h)
        if x1<=x0 or y1<=y0:continue
        gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9:continue
        l0=((b[1]-c[1])*(gx-c[0])+(c[0]-b[0])*(gy-c[1]))/d;l1=((c[1]-a[1])*(gx-c[0])+(a[0]-c[0])*(gy-c[1]))/d;l2=1-l0-l1
        m=(l0>=-.08)&(l1>=-.08)&(l2>=-.08)
        if m.any():
            v=l0[m][:,None]*val[t[0]]+l1[m][:,None]*val[t[1]]+l2[m][:,None]*val[t[2]];out[y0:y1,x0:x1][m]=v;cov[y0:y1,x0:x1][m]=1
    return out,cov
lum=lambda a:(a[...,:3]@np.array([.3,.59,.11]))
def charge(n,t=None):
    i=Image.open(X+n).convert('RGB');i=i.resize(t,Image.BICUBIC) if t else i;return np.asarray(i).astype(float)/255
rng=np.random.default_rng(7)
def bruit(h,w,e):
    n=rng.random((max(2,int(h/e)),max(2,int(w/e))));return np.asarray(Image.fromarray((n*255).astype('u1')).resize((w,h),Image.BICUBIC)).astype(float)/255
def ecrit(im,nom,q=88,t=(1024,512)):
    im=Image.fromarray((np.clip(im,0,1)*255).round().astype('u1')) if not isinstance(im,Image.Image) else im
    for d_,k in zip((1024,512),t):
        r=k/max(im.size);r=min(r,1);i=im.resize((round(im.width*r),round(im.height*r)),Image.LANCZOS);i.save(f'{JEU}tex/{d_}/{nom}.webp',quality=q,method=6)

def meches(V,piv,zc,tri):
    """mèches fines posées sur la chevelure : rubans qui suivent sa surface puis tombent librement"""
    r=np.random.default_rng(11);n=piv['cou'][1];haut=V[:,1].max();az=np.arctan2(V[:,0],V[:,2]-zc);ra=np.hypot(V[:,0],V[:,2]-zc);P=[];N=[];U=[];I=[];K=22
    A=V[tri[:,0]]-[0,0,zc];E1=V[tri[:,1]]-V[tri[:,0]];E2=V[tri[:,2]]-V[tri[:,0]]
    def rayon(y,a):
        d=np.array([np.sin(a),0,np.cos(a)]);h=np.cross(d,E2);det=(E1*h).sum(1);iv=1/np.where(np.abs(det)<1e-12,np.inf,det);q=np.array([0,y,0])-A;u=(q*h).sum(1)*iv;c=np.cross(q,E1);v=(c@d)*iv;t=(E2*c).sum(1)*iv;ok=(det!=0)&(u>=0)&(v>=0)&(u+v<=1)&(t>.02);return t[ok].max() if ok.any() else np.nan
    for k in range(170):
        sg=1 if k%2 else -1;th=np.deg2rad(50+130*((k//2+r.random())/85)**.9);av=th<np.deg2rad(105)
        y0=haut-.035-.05*r.random();y1=(n-.17-.15*r.random()) if av else (n-.03-.07*r.random());ys=np.linspace(y0,y1,K);R=np.full(K,np.nan)
        for i,y in enumerate(ys):
            R[i]=rayon(y,sg*th)
        ok=~np.isnan(R)
        if ok.sum()<6:continue
        R=np.interp(np.arange(K),np.arange(K)[ok],R[ok]);g=np.convolve(np.pad(R,4,'edge'),np.ones(9)/9,'valid');R=np.convolve(np.pad(np.where(ys<n+.15,np.maximum(R,g),R),2,'edge'),np.ones(5)/5,'valid');R[0]-=.006
        t=np.linspace(0,1,K);lib=np.clip((n+.13-ys)/.2,0,1);ph=r.random()*6.28;R=R+.001+.003*r.random()+lib*(.010*r.random()+.004*np.sin(ys*2*np.pi/.15+ph)+.004)
        a=sg*th+(.03+.05*lib)*np.sin(ys*2*np.pi/.26+np.sin(th*4)*1.6+ph*.12);c=np.stack([R*np.sin(a),ys,zc+R*np.cos(a)],1);nr=np.stack([np.sin(a),np.full(K,.12),np.cos(a)],1);nr/=np.linalg.norm(nr,axis=1,keepdims=True)
        tg=np.gradient(c,axis=0);la=np.cross(tg,nr);la/=np.linalg.norm(la,axis=1,keepdims=True);w=(.0062+.0055*r.random())*(1-.5*t**2);o=len(P);col=k%4
        for i in range(K):
            for e in(-1,1):
                P.append(c[i]+la[i]*w[i]*e);q=nr[i]+la[i]*e*.04;N.append(q/np.linalg.norm(q));U.append([(col+.5+.47*e)/4,1-t[i]])
            if i<K-1:b=o+2*i;I+=[[b,b+1,b+2],[b+1,b+3,b+2]]
    return np.array(P),np.array(N),np.array(U),np.array(I)

def hero(id):
    F=FORMES[id];P=corps(F['formes']);J={k:P[v].mean(0) for k,v in BM['joints'].items()}
    sol=P[:13380,1].min();
    f,ap=pose(P,W,J,F)
    pieces=[];cache=np.zeros(len(P0),bool);prox=[]
    for nomp,fic in F['pieces']:
        m,a,V=proxy(fic,P)
        if nomp in('tenue','bottes'):cache[a['deleteVerts']]=1
        prox.append((nomp,m,a,V))
    ech=F['taille']/((P[:13380,1].max()-sol));
    Q=f(P,W);sol=Q[:13380,1].min();bot=[p for p in prox if p[0]=='bottes'][0];r=bot[2]['refs'].reshape(-1,3).astype(int);w=bot[2]['weights'].reshape(-1,3);bw=np.einsum('vk,vkb->vb',w,W[r]);sol=f(bot[3],bw)[:,1].min()
    M=lambda V:(V-[0,sol,0])*ech
    poids=W@MR
    jo=lambda n,s='':M(ap(n+s,J[n+s+'____head']))
    piv={'bassin':(jo('upperleg01','.L')+jo('upperleg01','.R'))/2,'torse':M(J['spine04____head']),'cou':M(J['neck02____head']),'tete':M(J['head____head'])}
    piv['bassin'][0]=0
    for i,s in enumerate(('.R','.L')):
        piv[f'bras{i}']=piv[f'ep{i}']=jo('upperarm01',s);piv[f'av{i}']=jo('lowerarm01',s);piv[f'cuisse{i}']=piv[f'ha{i}']=jo('upperleg01',s);piv[f'tibia{i}']=jo('lowerleg01',s)
    yeux=[M(J['eye%s____head'%s]) for s in('.R','.L')]
    om=(yeux[0]+yeux[1])/2
    morphs={k:corps({**F['formes'],**{n:F['formes'].get(n,0)+v for n,v in d.items()}}) for k,d in F['morphs'].items()}
    out={'pivots':{k:v.round(4).tolist() for k,v in piv.items()},'yeux':[y.round(4).tolist() for y in yeux],'parts':{}}
    def sortie(nomp,Vm,wt,vid,uv,tri,mor=None,N=None,extra=None):
        N=normales(Vm,vid[tri]) if N is None else N
        n4=np.argsort(-wt,1)[:,:4];w4=np.take_along_axis(wt,n4,1);w4/=w4.sum(1,keepdims=True);wi=np.floor(w4*255+.5).astype(int);wi[:,0]+=255-wi.sum(1)
        qp=lambda v:np.clip(np.round(v*30000),-32767,32767).astype('<i2')
        d=dict(n=len(vid),p=b64(qp(Vm[vid]-[0,.9,0])),o=b64(np.round(N[vid]*127).astype('i1')),u=b64(np.round(np.clip(uv,0,1)*65535).astype('<u2')),i=b64(tri.astype('<u2')),
          b=b64(n4[vid].astype('u1')),w=b64(wi[vid].astype('u1')))
        assert len(vid)<65536
        if mor:d['m']={k:b64(qp(v[vid])) for k,v in mor.items()}
        if extra:d.update({k:b64(np.round(np.clip(v[vid],0,1)*255).astype('u1')) for k,v in extra.items()})
        out['parts'][nomp]=d
    # --- peau
    Vb=M(Q);Nb=normales(Vb[:],np.concatenate([FV[:,[0,1,2]],FV[:,[0,2,3]]]))
    cx=UV[FU].mean(1);tete=(cx[:,0]>CROP[0]+.004)&(1-cx[:,1]>CROP[1]+.005)&(1-cx[:,1]<CROP[3]-.004)&(Vb[FV].mean(1)[:,1]>piv['cou'][1]-.12)
    if 'bras_nu' in F: # avant-bras visibles sous les manches retroussées
        for i in(0,1):
            a=piv[f'av{i}'];cache[(poids[:,RIG.index(f'av{i}')]>.6)&(Vb[:,1]<a[1]-F['bras_nu']+.045)]=0
    cache[(Vb[:,1]>piv['cou'][1]-.30)&(np.abs(Vb[:,0])<.125)&(Vb[:,2]>piv['cou'][2])]=0 # encolure
    gard=~cache[FV].any(1)
    mor={k:M(f(v,W))-Vb for k,v in morphs.items()}
    H=(Vb-om) # repère du visage : origine entre les yeux, mètres
    lev=np.zeros(len(P0))
    for n in('mouth/mouth-upperlip-volume-incr','mouth/mouth-lowerlip-volume-incr'):
        i,d=cible(n);g=np.linalg.norm(d,axis=1);lev[i]=np.maximum(lev[i],g/g.max())
    bouche=H[lev>.5];by=float(np.median(bouche[:,1]));bx=float(np.abs(bouche[:,0]).max());menton=float(H[(np.abs(H[:,0])<.008)&(H[:,2]>.0)&(H[:,1]>by-.075)&(H[:,1]<by-.02)][:,1].min())
    if id not in out:print(id,'echelle',round(ech*10,3),'bouche',round(by,4),round(bx,4),'piv tete',piv['tete'].round(3),'sommet',H[:13380,1].max().round(3))
    ore=np.zeros(len(P0))
    for s_ in 'lr':
        i,d=cible(f'ears/{s_}-ear-wing-incr');q=np.linalg.norm(d,axis=1);q/=q.max();pav=H[i[q>.6]].mean(0);dd=np.sqrt((((H-pav)/[1,1.45,1])**2).sum(1));ore[i]=np.maximum(ore[i],sm(.08,.22,q));ore=np.maximum(ore,(dd<.015)*(np.abs(H[:,0])>.05))
    mas=F['masques'](H,lev,by,bx,Nb,sm,ore)
    for nomp,sel in(('tete',tete),('corps',~tete&gard)):
        fv,fu=FV[sel],FU[sel];pr=np.stack([fv.ravel(),fu.ravel()],1);u,inv=np.unique(pr,axis=0,return_inverse=True);q=inv.reshape(-1,4);tri=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);uv=UV[u[:,1]].copy()
        if nomp=='tete':
            uv[:,0]=(uv[:,0]-CROP[0])/(CROP[2]-CROP[0]);uv[:,1]=1-((1-uv[:,1])-CROP[1])/(CROP[3]-CROP[1]);uvT,triT,vT=uv,tri,u[:,0]
        else:uvC,triC,vC=uv,tri,u[:,0]
        sortie(nomp,Vb,poids,u[:,0],uv,tri,mor if nomp=='tete' else None,Nb)
    # --- pilosité : surface de départ des coquilles
    for k in('barbe','cheveux'):
        if k in mas:
            L=mas[k];sel=tete&(L[FV].max(1)>.0004);fv,fu=FV[sel],FU[sel];pr=np.stack([fv.ravel(),fu.ravel()],1);u,inv=np.unique(pr,axis=0,return_inverse=True);q=inv.reshape(-1,4);tri=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);uv=UV[u[:,1]].copy()
            uv[:,0]=(uv[:,0]-CROP[0])/(CROP[2]-CROP[0]);uv[:,1]=1-((1-uv[:,1])-CROP[1])/(CROP[3]-CROP[1])
            sortie('poil_'+k,Vb,poids,u[:,0],uv,tri,mor,Nb,{'l':L/.05,'d':mas[k+'_d']});print(k,len(tri),'triangles par couche')
    # --- yeux, cils, sourcils, cheveux, vêtements
    for nomp,m,a,V in prox:
        r=a['refs'].reshape(-1,3).astype(int);w=a['weights'].reshape(-1,3);wb=np.einsum('vk,vkb->vb',w,W[r]);wb/=wb.sum(1,keepdims=True);Vp=M(f(V,wb));wr=wb@MR
        if nomp=='yeux':
            # sans la cornée transparente
            u_=UV
            fv=a['faceVerts'].reshape(-1,4).astype(int);fu=a['faceUVs'].reshape(-1,4).astype(int);uvs=a['uvs'].reshape(-1,2);ok=~(uvs[fu].mean(1)[:,0]>.87)|(uvs[fu].mean(1)[:,1]>.13);a={**a,'faceVerts':fv[ok].ravel(),'faceUVs':fu[ok].ravel()}
        garde=None
        if nomp in F.get('coupe',{}):
            uvv=np.zeros((len(Vp),2));uvv[a['faceVerts'].astype(int)]=a['uvs'].reshape(-1,2)[a['faceUVs'].astype(int)]
            garde,cf=F['coupe'][nomp](Vp,piv,wr,RIG,uvv);out['manches']=cf
        if nomp=='cheveux':
            wr=np.zeros_like(wr);h=sm(piv['cou'][1]-.02,piv['cou'][1]+.1,Vp[:,1]);wr[:,RIG.index('tete')]=h;wr[:,RIG.index('torse')]=1-h
            if 'coiffe' in F:Vp=F['coiffe'](Vp,om,piv,sm,Vb,Nb,out['_tenue'][0])
        if garde is not None:
            fv=a['faceVerts'].reshape(-1,4).astype(int);fu=a['faceUVs'].reshape(-1,4);k=garde[fv].all(1);a={**a,'faceVerts':fv[k].ravel(),'faceUVs':fu[k].ravel()}
        vid,uv,tri=tris(m,a,Vp);mp=None
        if nomp in('cils','sourcils'):
            mp={k:M(f(proxy(dict(F['pieces'])[nomp],PP)[2],wb))-Vp for k,PP in morphs.items()}
        sortie(nomp,Vp,wr,vid,uv,tri,mp)
        if nomp=='cheveux' and 'coiffe' in F:
            Vm,Nm,um,tm=meches(Vp,piv,om[2]-.085,vid[tri]);wm=np.zeros((len(Vm),len(RIG)));h=sm(piv['cou'][1]-.02,piv['cou'][1]+.1,Vm[:,1]);wm[:,RIG.index('tete')]=h;wm[:,RIG.index('torse')]=1-h
            sortie('meches',Vm,wm,np.arange(len(Vm)),um,tm,None,Nm)
        if nomp=='tenue':out['_tenue']=(Vp,wr)
    # --- appuis pour le sac : surface des vêtements
    Vt,wt=out.pop('_tenue');dt=wt[:,1]>.5;T_=Vt[dt]
    def surf(x,y,av):
        d=np.hypot(T_[:,0]-x,T_[:,1]-y);k=np.argsort(d)[:14];z=T_[k,2];return float(z.max() if av else z.min())
    out['surf']=[[round(x,3),round(y,3),round(surf(x,y,1),4),round(surf(x,y,0),4)] for y in np.arange(piv['torse'][1]-.05,piv['cou'][1]+.02,.04) for x in(0,.04,.08,.12,.16)]
    if id=='quetzal':
        a=jo('lowerarm01','.L');b=jo('wrist','.L');c=a+(b-a)*.93;d=(b-a)/np.linalg.norm(b-a);w=(poids[:13380,RIG.index('av1')]>.9)&(np.abs((Vb[:13380]-c)@d)<.012);S_=Vb[:13380][w];c=c+((S_.min(0)+S_.max(0))/2-c)*[1,0,1]
        out['poignet']=dict(c=(c-a).round(4).tolist(),d=(-d).round(4).tolist(),r=[round(float(np.ptp(S_[:,0])/2+.002),4),round(float(np.ptp(S_[:,2])/2+.002),4)])
        o=[]
        for s in('l','r'):
            i,dd=cible(f'ears/{s}-ear-lobe-incr');k=i[np.argsort(-np.linalg.norm(dd,axis=1))[:6]];q=Vb[k];z=q[np.argmin(q[:,1])]+[0,.002,.002];z[0]+=np.sign(z[0])*.001;o.append((z-piv['tete']).round(4).tolist())
        out['oreilles']=o
    # --- textures
    F['textures'](dict(raster=raster,uvT=uvT,triT=triT,vT=vT,uvC=uvC,triC=triC,vC=vC,H=H,Vb=Vb,mas=mas,lev=lev,piv=piv,charge=charge,ecrit=ecrit,bruit=bruit,sm=sm,lum=lum,rng=rng,X=X,by=by,Image=Image,ImageFilter=ImageFilter))
    print(id,{k:v['n'] for k,v in out['parts'].items()});return out
if __name__=='__main__':
    ids=sys.argv[1:] or list(FORMES);fic=os.environ.get('MH','.')+'/corps.json';D=json.load(open(fic)) if os.path.exists(fic) else {}
    for i in ids:D[i]=hero(i)
    json.dump(D,open(fic,'w'))
    s='// Corps des deux héros. Morphologie, vêtements et cheveux dérivés de MakeHuman (CC0), réglés et exportés par outils/construire.py\nconst CORPS='+json.dumps(D,separators=(',',':'))+';\n'
    open(JEU+'js/corps.js','w').write(s);print(len(s)//1024,'Ko')
