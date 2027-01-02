"""Découpe la voix par lettre, l'assemble, et écrit timing.js/json. Temps locaux = secondes de la voix d'origine."""
import json,subprocess,numpy as np
SR=48000; F=1.05; GAP=.16
CH=[[('intro',.16),('A',8.24),('B',14.76),('C',21.24),('D',26.16),('E',31.36),('F',36.48)],
[('G',.16),('H',5.36),('I',11.6),('J',19.44),('K',25.6),('L',32.6),('M',37.16)],
[('N',.16),('O',6.56),('P',12.56),('Q',17.12),('R',23.68),('S',30.64),('T',35.68)],
[('U',.08),('V',6.52),('W',12.64),('X',18.96),('Y',24.88),('Z',29.44),('outro',34.84)]]
def load(p): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).copy()
out=[];tl=[];pos=0.0  # pos en secondes d'origine
def quiet(x,a,b):
    w=int(.05*SR);c=[(float((x[i:i+w]**2).mean()),i+w//2) for i in range(max(0,int(a*SR)),int(b*SR)-w,240)]
    return min(c)
for k,ch in enumerate(CH):
    x=load(f'vo/v{k+1}.mp3'); n=len(x)/SR; cuts=[0.0]
    for name,s in ch[1:]:
        e,i=quiet(x,s-.4,s+.12); cuts.append(i/SR); print(name,s,round(i/SR,2),'rms dB',round(10*np.log10(e+1e-12),1))
    cuts.append(n)
    for j,(name,s) in enumerate(ch):
        seg=x[int(cuts[j]*SR):int(cuts[j+1]*SR)].copy(); f=int(.008*SR); seg[:f]*=np.linspace(0,1,f); seg[-f:]*=np.linspace(1,0,f)
        lead=s-cuts[j]
        if name=='Y': # le grand silence
            e,i=quiet(x,27.15,27.95); c=int((i/SR-cuts[j])*SR); print('Y silence',i/SR,10*np.log10(e+1e-12)); seg=np.concatenate([seg[:c],np.zeros(int(1.1*SR),np.float32),seg[c:]])
        g=GAP if name!='outro' else 2.6
        d=len(seg)/SR+g; tl.append(dict(id=name,t0=pos/F,dur=d/F,lead=round(lead,3))); out+= [seg,np.zeros(int(g*SR),np.float32)]; pos+=d
x=np.concatenate(out); raw=x.astype(np.float32).tobytes()
subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ac','1','-ar',str(SR),'-i','-','-af',f'atempo={F}','vo/voix.wav'],input=raw,check=True)
T=dict(F=F,dur=round(pos/F,3),scenes=tl); json.dump(T,open('timing.json','w'),indent=1); open('timing.js','w').write('window.TIMING='+json.dumps(T)+';')
print(T['dur'],[(s['id'],round(s['t0'],2),round(s['dur'],2),s['lead']) for s in tl])
