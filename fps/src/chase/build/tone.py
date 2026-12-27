"""Last colour pass over the van and the companion: python tone.py SRC OUT NORMAL. SRC holds hold_c.webp and mate_c.webp as baked, NORMAL is the normal map of the companion.
Quieter wood, dark dusty red on the extinguisher, faded denim, and the creases of the cloth worked into its colour, since the light in the van is too even to show them."""
from PIL import Image; import numpy as np, sys
S,A=sys.argv[1:3]
def load(n): return np.asarray(Image.open(f'{S}/{n}.webp').convert('RGB')).astype(np.float32)/255
def sat(a,k,m): g=(a@np.array([.3,.59,.11],np.float32))[...,None]; b=g+(a-g)*k; return a*(1-m[...,None])+b*m[...,None]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
a=load('hold_c'); r,g,b=a[...,0],a[...,1],a[...,2]; red=ss(.12,.3,r-np.maximum(g,b))*ss(.10,.02,g-b); a=sat(a,.56,red)*(1-.44*red)[...,None]; h,w=red.shape; rng=np.random.default_rng(4); up=lambda n:np.asarray(Image.fromarray((rng.random((n,n))*255).astype('u1')).resize((w,h),Image.BICUBIC)).astype(np.float32)/255; d=(ss(.42,.75,up(24)*.55+up(96)*.45)*.34+.07)*red; a=a*(1-d[...,None])+np.array([.27,.235,.195],np.float32)*d[...,None]; r,g,b=a[...,0],a[...,1],a[...,2]
wood=ss(.05,.12,r-b)*(1-red); a=sat(a,.62,wood)*(1-.16*wood)[...,None]; Image.fromarray((a.clip(0,1)*255).round().astype('u1')).save(f'{A}/hold_c.webp',quality=66,method=6)
a=load('mate_c'); r,g,b=a[...,0],a[...,1],a[...,2]; mx=np.maximum(a.max(-1),1e-3); blue=ss(.10,.30,(b-r)/mx)*ss(-.02,.05,(b-g)/mx); print('blue share',blue.mean()); c=sat(a,.42,blue)*(1-.60*blue)[...,None]
teal=ss(.1,.3,(g-r)/mx)*(1-blue); warm=(1-blue)*(1-teal); c=sat(c,.86,warm)*(1-.06*warm)[...,None]; 
from scipy.ndimage import gaussian_filter as G
n=np.asarray(Image.open(sys.argv[3]).convert('RGB')).astype(np.float32)/127.5-1; nx,ny=n[...,0],n[...,1]; dx=lambda q:np.roll(q,-1,1)-np.roll(q,1,1); dy=lambda q:np.roll(q,-1,0)-np.roll(q,1,0); lim=lambda q:np.where(np.abs(q)<.7,q,0)
sg=min((1,-1),key=lambda k:np.abs(lim(dy(nx))-lim(dx(k*ny))).mean()); print('green',sg); cv=lim(dx(nx))+lim(dy(sg*ny)); cv=G(cv,1.2)*1.6+G(cv,3)*4.; print(np.percentile(cv,[2,10,50,90,98]))
cv=G(lim(dx(nx))+lim(dy(sg*ny)),1.0)*1.5; k=np.clip(cv*.55,-.30,.12)*(.35+.65*warm*ss(.12,.24,(r-b)/mx)); c=c*(1+k)[...,None]; Image.fromarray((c.clip(0,1)*255).round().astype('u1')).save(f'{A}/mate_c.webp',quality=78,method=6)
