# MH = dossier contenant le paquet npm ara3d-data 1.4.0 décompressé (données MakeHuman, CC0) et tissus/ (Poly Haven, CC0)
import os
import gzip,json,struct,numpy as np
A=os.environ.get('MH','.')+'/package/assets/'
def pack(f):
    b=gzip.decompress(open(A+f,'rb').read());n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);
    base=8+n
    # alignement éventuel
    return h['meta'],{a['name']:np.frombuffer(b,dtype=T[a['type']],count=a['length'],offset=base+a['offset']) for a in h['arrays']}
T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Int16Array':'<i2','Uint16Array':'<u2','Int32Array':'<i4','Int8Array':'i1'}
_b=pack('base.pack');BM,BA=_b;P0=BA['positions'].reshape(-1,3).astype(float)
_t=pack('targets.pack');TM,TA=_t
def cible(n):
    o,l,s=TM['targets'][n];sl=slice(o,o+l);idx=np.cumsum(TA['idx'][sl].astype(np.int64))
    f=lambda a:(TA[a+'lo'][sl].astype(np.int32)|(TA[a+'hi'][sl].astype(np.int32)<<8)).cumsum().__and__(65535).astype(np.uint16).astype(np.int16)*float(s)
    return idx,np.stack([f('x'),f('y'),f('z')],1)
def corps(c):
    P=P0.copy()
    for n,v in c.items():
        if v:
            i,d=cible(n);np.add.at(P,i,d*v)
    return P
def proxy(f,P):
    m,a=pack('proxies/'+f+'.pack');r=a['refs'].reshape(-1,3).astype(int);w=a['weights'].reshape(-1,3);o=a['offsets'].reshape(-1,3)
    s=np.array([abs(P[q[0],k]-P[q[1],k])/q[2] if q else 1 for k,q in enumerate(m['scale'])])
    return m,a,(P[r]*w[:,:,None]).sum(1)+o*s

def tris(m,a,P,cache=None):
    """quads -> sommets (pos,uv) uniques"""
    fv=a['faceVerts'].reshape(-1,4).astype(int);fu=a['faceUVs'].reshape(-1,4).astype(int);uv=a['uvs'].reshape(-1,2)
    if cache is not None:
        k=~cache[fv].any(1);fv=fv[k];fu=fu[k]
    paires=np.stack([fv.ravel(),fu.ravel()],1);u,inv=np.unique(paires,axis=0,return_inverse=True);q=inv.reshape(-1,4)
    T_=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);
    return u[:,0],uv[u[:,1]],T_
HM={'macrodetails/african-male-young':1,'macrodetails/universal-male-young-averagemuscle-averageweight':1}
HF={'macrodetails/caucasian-female-young':1,'macrodetails/universal-female-young-averagemuscle-averageweight':1}
