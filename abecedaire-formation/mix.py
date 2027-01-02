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
# musique : 116 à la noire, AABA, on monte d'un ton toutes les 32 mesures
B=60/116; outro=next(x for x in T['scenes'] if x['id']=='outro'); Y=next(x for x in T['scenes'] if x['id']=='Y'); M_=next(x for x in T['scenes'] if x['id']=='J')
q0,q1=Y['t0']+2.3/T['F'],Y['t0']+5.0/T['F']
end=outro['t0']+4.75/T['F']; A=[(0,'M'),(9,'m'),(2,'m'),(7,'7')]; Bp=[(5,'M'),(0,'M'),(2,'7'),(7,'7')]
bar=4*B; nb=int(np.ceil(end/bar)); sw=.06
rif=[[0,2,4,None,2,None,1,2],[4,None,2,0,None,1,2,None]]
for b in range(nb):
    sec=(b//8)%4; pr=Bp if sec==2 else A; rt,q=pr[b%4]; key=48+[0,2,-3,0][(b//20)%4]; r=key+rt; ch=[r,r+(3 if q=='m' else 4),r+7]+([r+10] if q=='7' else [r+12]); t0=b*bar; full=b>=4
    for i in range(8):
        t=t0+i*B/2+(sw*B if i%2 else 0)
        if t>=end or q0<t<q1: continue
        pl=rng.uniform(.85,1.1)
        if i in(0,4): add(mus,bas(r-12 if i==0 else r-5),t,.5*pl)
        if i==7 and b%2: add(mus,bas(r-10),t,.32)
        if i in(2,6): add(mus,snap(),t,.16,.25)
        if full and i in(1,3,5,7):
            for k,m in enumerate(ch[1:4]): add(mus,piz(m+12),t,.085*pl,-.35+.1*k)
        if full and i in(0,5) : add(mus,kick(),t,.3)
        if full: add(mus,brush(),t,.05 if i%2 else .03,.3)
        if sec!=1:
            k=rif[b%2][i]
            if k is not None: add(mus,mar((ch+[ch[0]+12])[k%5]+24),t,.17*pl,.2)
    if sec in(1,3) and b%2==1 and full and not(q0<t0+2*B<q1): # petite réponse de clarinette
        for j,(o,d) in enumerate([(2,.5),(3,.5),(2,.5),(1,.9)]):
            if t0+(2+j*.5)*B<end: add(mus,cla(ch[o]+12,d*B),t0+(2+j*.5)*B,.06,-.15)
# accord final
for k,m in enumerate([48,55,60,64,67,72,76]): add(mus,mar(m+12,1.6),end+k*.045,.2,(k-3)*.12); add(mus,piz(m,.8),end+k*.045,.1)
add(mus,bas(36,1.2),end,.6); add(mus,kick(),end,.4)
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
FX=dict(swish=(lambda:whoosh(.3,500,4200),.16),land=(thud,.4),pop=(pop,.28),pill=(lambda:pop(300),.25),whoosh=(whoosh,.2),thud=(thud,.55),tick=(tick,.22),plop=(lambda:pop(rng.uniform(300,620)),.22),ding=(lambda:bell(84),.28),buzz=(buzz,.3),clank=(clank,.28),boing=(boing,.35),draw=(draw,.3),write=(lambda:draw(1.05),.35),flip=(lambda:whoosh(.16,1500,8000),.2),spin=(spin,.3),coins=(coins,.25),coin=(lambda:seq([(bell(83,.1),0),(bell(88,.5),.07)]),.25),cricket=(cricket,.16),wind=(wind,.35),motor=(motor,.35),honk=(honk,.35),snore=(snore,.4),chat=(chat,.4),click=(tick,.4),magic=(lambda:seq([(bell(m,.6)*.5,k*.06) for k,m in enumerate((79,83,86,91,95))]),.25),level=(level,.3),panic=(panic,.22),ice=(ice,.3),steam=(lambda:flt(nz(.6),3000,9000)*np.hanning(int(.6*SR)),.1),morph=(lambda:gl(260,620,.5)*np.hanning(int(.5*SR)),.22),roll=(lambda:draw(1.3),.18),lift=(lambda:gl(160,330,.45)*np.hanning(int(.45*SR)),.28),zoom=(lambda:seq([(thud(),0),(bas(33,.7),.0)]),.55),zip=(lambda:gl(500,2400,.3)*np.hanning(int(.3*SR)),.22),slide=(lambda:gl(900,260,.7)*np.hanning(int(.7*SR)),.22))
for t,k in J['ev']: f,gn=FX[k]; x=f(); add(fx,x/max(1e-6,np.abs(x).max()),t,gn,rng.uniform(-.25,.25))
# voix
sr,v=wavfile.read('vo/voix.wav'); v=(v if v.ndim==1 else v[:,0]).astype(float); v/=32768 if np.abs(v).max()>2 else 1; assert sr==SR
v=flt(v,80); v/=np.abs(v).max(); e=np.sqrt(np.maximum(0,uniform_filter1d(v**2,int(.01*SR)))); v*=np.minimum(1,(.22/np.maximum(e,1e-4)))**.45; v/=np.abs(v).max(); vo=np.zeros(N); n=min(N,len(v)); vo[:n]=v[:n]
act=uniform_filter1d(maximum_filter1d((np.abs(vo)>.03).astype(float),int(.3*SR)),int(.2*SR))
mus/=np.abs(mus).max(); out=mus*.42*(1-.58*act)[:,None]+fx*.62*(1-.4*act)[:,None]+vo[:,None]*.9
out=out[:int(DUR*SR)]; k=int(.5*SR); out[-k:]*=np.linspace(1,0,k)[:,None]
out=np.tanh(out*1.1)/1.1; out/=np.abs(out).max()/.95; wavfile.write(sys.argv[2],SR,(out*32767).astype(np.int16))
d=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9); a=act[:len(out)]>.9; print('voix',round(d(vo[:len(out)][a]*.9),1),'musique sous voix',round(d((mus*.42*.42)[:len(out)][a]),1),'dB')
