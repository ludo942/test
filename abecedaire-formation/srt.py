"""Sous-titres : phrases réparties dans chaque scène, recalées sur les silences de la voix."""
import json,re,numpy as np
from scipy.io import wavfile
T=json.load(open('timing.json')); sr,v=wavfile.read('vo/voix.wav'); v=v.astype(float); v=v if v.ndim==1 else v[:,0]; w=sr//50; r=np.sqrt(np.add.reduceat(v[:len(v)//w*w]**2,range(0,len(v)//w*w,w))/w); th=r.max()*.02; q=r<th
runs=[];i=0
while i<len(q):
    if q[i]:
        j=i
        while j<len(q) and q[j]: j+=1
        if j-i>=3: runs.append((i/50,j/50))
        i=j
    else: i+=1
LEN=lambda x:len(x)+4+3*sum(c.isupper() for c in re.sub(r'[^A-Z ]','',x) if c!=' ')*(len(re.findall('[A-Z]{2,}',x))>0)
FIX={'intro':[.16,3.04,5.2,7.17]}
X='''intro|BPF, NDA, OPCO…|Vous parlez le « formateur » ? Non ?|Vingt-six lettres, et vous êtes bilingue.|C'est parti !
A|A, comme action de formation.|Un parcours, un objectif.|Une réunion avec des croissants, ça ne compte pas.
B|B, comme BPF.|Le bilan pédagogique et financier.|Une déclaration, chaque année.|Comme les impôts.
C|C, comme convention.|Le contrat de mariage entre le client et l'organisme de formation.
D|D, comme distanciel.|On se forme à distance… et on coupe son micro.|Merci, Patrick.
E|E, comme émargement.|La signature qui prouve que vous étiez là.|Même après le déjeuner.
F|F, comme formateur.|Il transmet, il anime, et il répare le vidéoprojecteur.
G|G, comme GEPP.|Anticiper les métiers de demain.|Sans boule de cristal.
H|H, comme handicap.|Le référent handicap aide à adapter la formation,|pour que chacun ait sa place.
I|I, comme intra, ou inter.|Intra : votre équipe, entre vous.|Inter : plusieurs entreprises, dans la même salle.
J|J, comme jury.|Il évalue, il délibère, et il garde un visage neutre.|Très neutre.
K|K, comme Kirkpatrick.|Quatre niveaux pour évaluer une formation :|de « j'ai bien aimé », à « ça a tout changé ».
L|L, comme livret d'accueil.|Tout savoir avant de commencer.|Même où se garer.
M|M, comme mise en situation.|On s'entraîne pour de faux, pour être prêt pour de vrai.
N|N, comme NDA.|Le numéro de déclaration d'activité.|C'est une plaque d'immatriculation, pas une médaille.
O|O, comme OPCO.|L'opérateur de compétences.|Il peut financer vos formations : soyez gentil avec lui.
P|P, comme positionnement.|Le petit test du début, pour savoir d'où vous partez.
Q|Q, comme Qualiopi.|La certification qualité.|Sept critères, un audit, et beaucoup de classeurs.
R|R, comme RNCP.|Le répertoire national des certifications professionnelles.|L'annuaire des diplômes et des titres.
S|S, comme satisfaction.|On évalue à chaud, puis à froid.|Rien à voir avec le café.
T|T, comme tour de table.|Prénom, métier, attentes…|et le fun fact qui fait paniquer tout le monde.
U|U, comme upskilling.|Monter en compétences dans son métier.|Comme à la salle de sport, sans les courbatures.
V|V, comme VAE.|La validation des acquis de l'expérience.|Votre expérience peut devenir un diplôme.
W|W, comme webinaire.|Une conférence en ligne.|En haut, la chemise. En bas… le pyjama.
X|X, comme XP.|Les points d'expérience des formations qui se jouent.|Niveau suivant, débloqué !
Y|Y, comme « Y a-t-il des questions ? »|Non ? Jamais.
Z|Z, comme zéro prérequis.|Aucune connaissance exigée au départ.|Juste l'envie d'apprendre.
outro|Et voilà, vous êtes bilingue !|Inspiratech.|On vous forme, vous performez.'''
S={s['id']:s for s in T['scenes']}; cue=[]
for l in X.split('\n'):
    k,*p=l.split('|'); s=S[k]; a=s['t0']+s['lead']/T['F']; b=s['t0']+s['dur']-(.16 if k!='outro' else 2.6)/T['F']; tot=sum(map(LEN,p)); c=a; st=[a]
    for x in p[:-1]:
        c+=(b-a)*LEN(x)/tot; cand=[y for _,y in runs if abs(y-c)<(.6 if k!='Y' else 2) and y>st[-1]+.35 and y<b-.3]
        if k=='Y': cand=[max(((y-x0,y) for x0,y in runs if a<y<b))[1]]
        st.append(min(cand,key=lambda y:abs(y-c)) if cand else c)
    if k in FIX: st=[s['t0']+y/T['F'] for y in FIX[k]]
    for i,x in enumerate(p): cue.append([st[i],(st[i+1] if i+1<len(p) else b)-.04,x])
f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t//60%60,t%60,round(t%1*1000)%1000); import re
fr=lambda s:re.sub(r' ([;:!?»])','\u00a0\\1',s.replace('« ','«\u00a0')).replace("'",'’')
open('sous-titres_fr.srt','w').write('\n'.join(f'{i+1}\n{f(a)} --> {f(b)}\n{fr(x)}\n' for i,(a,b,x) in enumerate(cue))); print(len(cue),'sous-titres ; durée mini',round(min(b-a for a,b,_ in cue),2))
