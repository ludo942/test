"""Bande-son : voix + musique et bruitages entièrement synthétisés (numpy/scipy). python3 mix.py events.json sortie.wav"""
import sys,json,numpy as np
from scipy.signal import butter,sosfilt
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d,maximum_filter1d
SR=48000; J=json.load(open(sys.argv[1])); T=json.load(open('timing.json')); DUR=T['dur']; N=int((DUR+2)*SR); rng=np.random.default_rng(5)
mus=np.zeros((N,2)); fx=np.zeros((N,2))
def add(b,x,t,g=1,p=0):
    i=int(t*SR)
    if i<0 or i>=N: return
    n=min(len(x),N-i); b[i:i+n,0]+=x[:n]*g*np.sqrt((1-p)/2)*1.414; b[i:i+n,1]+=x[:n]*g*np.sqrt((1+p)/2)*1.414
t_=lambda d:np.arange(int(d*SR))/SR
def flt(x,lo=None,hi=None):
    if lo: x=sosfilt(butter(2,lo,'hp',fs=SR,output='sos'),x)
    if hi: x=sosfilt(butter(2,hi,'lp',fs=SR,output='sos'),x)
    return x
nz=lambda d:rng.standard_normal(int(d*SR)); hz=lambda m:440*2**((m-69)/12); s=np.sin; pi2=2*np.pi
def gl(f0,f1,d,c=1): t=t_(d); f=f0*(f1/f0)**((t/d)**c); return s(pi2*np.cumsum(f)/SR)
# instruments
def mar(m,d=.55): t=t_(d); return (s(pi2*hz(m)*t)*np.exp(-t/.2)+.3*s(pi2*hz(m)*3.95*t)*np.exp(-t/.035))*np.minimum(1,t/.002)
def piz(m,d=.4): t=t_(d); return sum(s(pi2*hz(m)*k*t*(1+.0006*k*k))*np.exp(-t*(7+5*k))/k**1.1 for k in range(1,7))*np.minimum(1,t/.002)
def bas(m,d=.42): t=t_(d); return (s(pi2*hz(m)*t)+.4*s(2*pi2*hz(m)*t)*np.exp(-t/.1))*np.exp(-t/.22)*np.minimum(1,t/.006)
def cla(m,d): t=t_(d); v=1+.004*s(pi2*5.2*t)*np.minimum(1,t/.25); x=sum(s(pi2*hz(m)*k*t*1+.0*v)/k**1.5 for k in(1,3,5,7)); e=np.minimum(1,t/.03)*np.minimum(1,(d-t)/.06); return flt(x*e,None,2600)
def snap(): t=t_(.12); return flt(nz(.12),1400,5200)*(np.exp(-t/.012)+.5*np.exp(-np.maximum(0,t-.011)/.012)*(t>.011))
def brush(): t=t_(.11); return flt(nz(.11),3500,11000)*np.exp(-t/.028)
def kick(): t=t_(.25); return s(pi2*np.cumsum(50+80*np.exp(-t/.02))/SR)*np.exp(-t/.09)
# instruments japonais
def koto(m,d=.9): t=t_(d); b=1+.012*np.exp(-t/.03); ph=np.cumsum(b)/SR; return sum(s(pi2*hz(m)*k*ph*(1+.0004*k*k))*np.exp(-t*(3.2+3.4*k))/k**.9 for k in range(1,10))*np.minimum(1,t/.0015)+.12*flt(nz(d),2500,8000)*np.exp(-t/.006)
def taiko(f=62,d=.8): t=t_(d); return s(pi2*np.cumsum(f+70*np.exp(-t/.025))/SR)*np.exp(-t/.2)+.35*s(pi2*f*2.3*t)*np.exp(-t/.06)+.3*flt(nz(d),200,1600)*np.exp(-t/.014)
def rim(): t=t_(.1); return s(pi2*1150*t)*np.exp(-t/.012)+.5*flt(nz(.1),1800,6000)*np.exp(-t/.008)
def flute(m,d): t=t_(d); v=s(pi2*5.6*t)*np.clip((t-.18)/.2,0,1); f=hz(m)*(1-.035*np.exp(-t/.05))*(1+.009*v); ph=pi2*np.cumsum(f)/SR; e=np.minimum(1,t/.05)*np.minimum(1,(d-t)/.07); return (s(ph)+.28*s(2*ph)+.1*s(3*ph)+.09*flt(nz(d),hz(m)*.9,hz(m)*3))*e
def gtr(m,d): t=t_(d); x=sum(np.sign(s(pi2*hz(k)*t)) for k in(m,m+7,m+12)); return flt(np.tanh(x),110,2100)*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.02)
# musique : 138 à la noire, mode hirajoshi (la si do mi fa), couplet koto + taiko / refrain shonen
B=60/138; outro=next(x for x in T['scenes'] if x['id']=='outro'); Y=next(x for x in T['scenes'] if x['id']=='Y')
q0,q1=Y['t0']+2.3/T['F'],Y['t0']+5.0/T['F']; end=outro['t0']+4.75/T['F']; bar=4*B; nb=int(np.ceil(end/bar))
H=[0,2,3,7,8,12,14,15,19]; RT=[0,-4,-2,0,0,-4,-5,-5]
mk=[[0,None,3,None,4,3,2,None],[5,None,4,3,None,2,1,None],[0,2,3,None,5,None,4,3],[2,1,0,None,1,None,0,None]]
mf=[[(5,1),(7,.5),(6,.5),(5,1),(4,1)],[(3,1.5),(4,.5),(3,2)],[(5,1),(6,.5),(7,.5),(8,1),(7,1)],[(6,1.5),(5,.5),(5,2)]]
for b in range(nb):
    sec=(b//8)%4; ref=sec==2 or sec==3 and b%8>=4; key=57+[0,0,2,-2][(b//16)%4]; r=key-24+RT[b%8]; t0=b*bar; ok=lambda t:t<end and not(q0<t<q1)
    for i in range(16):
        t=t0+i*B/4; 
        if not ok(t): continue
        if i in((0,6,8,14) if ref else (0,6,10)): add(mus,taiko(58 if i in(0,8) else 74),t,.62 if i==0 else .42,-.1)
        if i in(4,12): add(mus,rim(),t,.22,.3); 
        if ref and i in(4,12): add(mus,flt(nz(.18),900,7000)*np.exp(-t_(.18)/.05),t,.2,.05)
        if b%8==7 and i>=10: add(mus,taiko(80+5*i,.4),t,.2+.03*(i-10),.2)
        if i%2==0: add(mus,brush(),t,.05 if i%4 else .03,.35)
        if i%2==0: add(mus,bas(r+(12 if i%8==6 else 0),.3),t,.3 if i%4==0 else .2)
    for i in range(8):
        k=mk[b%4][i]; t=t0+i*B/2
        if k is not None and ok(t): add(mus,koto(key+12+H[k]),t,.2 if not ref else .12,-.3)
    if ref:
        for o,d in((0,1.4),(1.5,.45),(2,1.4),(3.5,.45)):
            if ok(t0+o*B): add(mus,gtr(r+12,d*B),t0+o*B,.075,.25)
    if (ref or sec==1) and b>=4:
        o=0
        for k,d in mf[b%4]:
            if ok(t0+o*B) and ok(t0+(o+d)*B): add(mus,flute(key+12+H[k],d*B*.95),t0+o*B,.13 if ref else .09,.2)
            o+=d
for k,m in enumerate((57,64,69,71,72,76,81)): add(mus,koto(m,2),end+k*.05,.24,(k-3)*.12)
add(mus,taiko(50,1.2),end,.8); add(mus,gtr(45,1.3)*np.exp(-t_(1.3)/.4),end,.12)
# bruitages
def bell(m,d=1.1): t=t_(d); return (s(pi2*hz(m)*t)+.35*s(pi2*hz(m)*2.76*t)*np.exp(-t/.15)+.15*s(pi2*hz(m)*5.4*t)*np.exp(-t/.06))*np.exp(-t/.32)
def seq(l): # [(son,décalage)]
    n=max(int(o*SR)+len(x) for x,o in l); y=np.zeros(n)
    for x,o in l: i=int(o*SR); y[i:i+len(x)]+=x
    return y
def whoosh(d=.35,lo=400,hi=3500): x=flt(nz(d),lo,hi); return x*np.hanning(len(x))**1.5
def pop(f=420): d=.09; return gl(f,f*2.4,d)*np.hanning(int(d*SR))**.6
def thud(): t=t_(.22); return gl(150,52,.22)*np.exp(-t/.06)+.25*flt(nz(.22),300,1800)*np.exp(-t/.012)
def tick(): t=t_(.05); return (s(pi2*1900*t)+.5*s(pi2*3100*t))*np.exp(-t/.008)
def clank(): t=t_(.4); return sum(s(pi2*f*t)*np.exp(-t/d) for f,d in((820,.09),(1370,.07),(2210,.05),(3340,.03)))*.5+.4*flt(nz(.4),1500,7000)*np.exp(-t/.01)
def buzz(): t=t_(.34); x=np.sign(s(pi2*138*t))+np.sign(s(pi2*146*t)); return flt(x,None,1300)*np.minimum(1,t/.01)*np.minimum(1,(.34-t)/.03)*.4*((t<.13)|(t>.17))
def boing(): t=t_(.5); return s(pi2*np.cumsum(190+150*np.exp(-t/.25)*(1+.35*s(pi2*13*t)))/SR)*np.exp(-t/.16)
def draw(d=.9): x=flt(nz(d),1800,6000); t=t_(d); return x*(.5+.5*s(pi2*9*t))*np.hanning(len(x))**.3*.35
def spin(d=.9): return seq([(tick()*(.4+.05*k),d*(1-(1-k/16)**.8)) for k in range(16)])
def coins(): return seq([(bell(91+rng.integers(0,6),.25)*.5,k*.06+rng.uniform(0,.03)) for k in range(9)])
def cricket(): t=t_(.9); return s(pi2*4300*t)*(s(pi2*28*t)>.1)*((t%.3)<.14)*.35
def wind(d=2.2): t=t_(d); x=flt(nz(d),250,900); return x*np.hanning(len(x))*(.7+.3*s(pi2*.9*t))*.8
def motor(d=.8): t=t_(d); f=95-35*(t/d); return flt(np.sign(s(pi2*np.cumsum(f)/SR)),None,700)*np.hanning(len(t))**.4*.45
def honk(): t=t_(.11); h=flt(np.sign(s(pi2*440*t))+np.sign(s(pi2*554*t)),None,2400)*np.minimum(1,t/.005)*np.minimum(1,(.11-t)/.01)*.3; return seq([(h,0),(h,.16)])
def snore(): d=1.3; t=t_(d); x=flt(np.sign(s(pi2*62*t))*.5+nz(d)*.5,90,700); return x*(np.clip(s(pi2*t/1.3*1),0,1)**1.2+.35*np.clip(-s(pi2*t/1.3),0,1))*.6
def chat(): return seq([(flt(np.sign(s(pi2*np.cumsum(np.full(int(.07*SR),rng.uniform(170,300)))/SR)),300,1500)*np.hanning(int(.07*SR))*.6,k*.085) for k in range(7)])
def level(): return seq([(bell(m,.5)*.8,k*.075) for k,m in enumerate((72,76,79,84))])
def panic(): t=t_(.8); return s(pi2*np.cumsum(700+220*s(pi2*11*t)+300*t)/SR)*np.hanning(len(t))*.4
def ice(): return seq([(bell(m,.5)*.45,k*.05) for k,m in enumerate((100,97,95,92,88))])
def katana(): t=t_(.7); return flt(nz(.7),3000,12000)*np.exp(-((t-.05)/.035)**2)*.8+sum(s(pi2*f*t)*np.exp(-np.maximum(0,t-.06)/.16)*(t>.06) for f in(3170,4730,6410))*.16
def page(): t=t_(.34); return flt(nz(.34),900,7500)*(np.hanning(len(t))**.8)*(.6+.4*s(pi2*31*t+6*t*t*40))
def gaan(): d=1.1; t=t_(d); return sum(s(pi2*hz(m)*k*t)*np.exp(-t*(1.6+.9*k))/k for m in(33,39,45,51) for k in range(1,7))*np.minimum(1,t/.004)
def shine(): return seq([(bell(m,.7)*.5,k*.045) for k,m in enumerate((88,93,95,100,105,107))])
FX=dict(taiko=(lambda:taiko(60),.5),taiko3=(lambda:seq([(taiko(72,.4)*.7,0),(taiko(72,.4)*.8,.11),(taiko(54),.22)]),.6),slam=(lambda:seq([(taiko(66,.5),0),(rim()*.5,0)]),.42),katana=(katana,.32),page=(page,.26),gaan=(gaan,.45),shine=(shine,.28),swish=(lambda:whoosh(.3,500,4200),.16),land=(thud,.4),pop=(pop,.28),pill=(lambda:pop(300),.25),whoosh=(whoosh,.2),thud=(thud,.55),tick=(tick,.22),plop=(lambda:pop(rng.uniform(300,620)),.22),ding=(lambda:bell(84),.28),buzz=(buzz,.3),clank=(clank,.28),boing=(boing,.35),draw=(draw,.3),write=(lambda:draw(1.05),.35),flip=(lambda:whoosh(.16,1500,8000),.2),spin=(spin,.3),coins=(coins,.25),coin=(lambda:seq([(bell(83,.1),0),(bell(88,.5),.07)]),.25),cricket=(cricket,.16),wind=(wind,.35),motor=(motor,.35),honk=(honk,.35),snore=(snore,.4),chat=(chat,.4),click=(tick,.4),magic=(lambda:seq([(bell(m,.6)*.5,k*.06) for k,m in enumerate((79,83,86,91,95))]),.25),level=(level,.3),panic=(panic,.22),ice=(ice,.3),steam=(lambda:flt(nz(.6),3000,9000)*np.hanning(int(.6*SR)),.1),morph=(lambda:gl(260,620,.5)*np.hanning(int(.5*SR)),.22),roll=(lambda:draw(1.3),.18),lift=(lambda:gl(160,330,.45)*np.hanning(int(.45*SR)),.28),zoom=(lambda:seq([(thud(),0),(bas(33,.7),.0)]),.55),zip=(lambda:gl(500,2400,.3)*np.hanning(int(.3*SR)),.22),slide=(lambda:gl(900,260,.7)*np.hanning(int(.7*SR)),.22))
for t,k in J['ev']: f,gn=FX[k]; x=f(); add(fx,x/max(1e-6,np.abs(x).max()),t,gn,rng.uniform(-.25,.25))
# voix
sr,v=wavfile.read('vo/voix.wav'); v=(v if v.ndim==1 else v[:,0]).astype(float); v/=32768 if np.abs(v).max()>2 else 1; assert sr==SR
v=flt(v,80); v/=np.abs(v).max(); e=np.sqrt(np.maximum(0,uniform_filter1d(v**2,int(.01*SR)))); v*=np.minimum(1,(.22/np.maximum(e,1e-4)))**.45; v/=np.abs(v).max(); vo=np.zeros(N); n=min(N,len(v)); vo[:n]=v[:n]
act=uniform_filter1d(maximum_filter1d((np.abs(vo)>.03).astype(float),int(.3*SR)),int(.2*SR))
mus/=np.abs(mus).max(); out=mus*.42*(1-.58*act)[:,None]+fx*.62*(1-.4*act)[:,None]+vo[:,None]*.9
out=out[:int(DUR*SR)]; k=int(.5*SR); out[-k:]*=np.linspace(1,0,k)[:,None]
out=np.tanh(out*1.1)/1.1; out/=np.abs(out).max()/.95; wavfile.write(sys.argv[2],SR,(out*32767).astype(np.int16))
d=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9); a=act[:len(out)]>.9; print('voix',round(d(vo[:len(out)][a]*.9),1),'musique sous voix',round(d((mus*.42*.42)[:len(out)][a]),1),'dB')
