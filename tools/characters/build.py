import numpy as np,json,os,sys,struct,trimesh
from PIL import Image
D=os.environ.get('MH_DATA','mh/makehuman/data')+'/';T=D+'targets/'
V=[];VT=[];F={};g=None
for l in open(D+'3dobjs/base.obj'):
    p=l.split()
    if not p:continue
    if p[0]=='v':V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt':VT.append([float(x) for x in p[1:3]])
    elif p[0]=='g':g=p[1]
    elif p[0]=='f':
        q=[[int(a) for a in t.split('/')[:2]] for t in p[1:]]
        F.setdefault(g,[]).append(q)
V=np.array(V);VT=np.array(VT);NB=13380
quads=np.array([[a[0]-1 for a in q] for q in F['body']]);quv=np.array([[a[1]-1 for a in q] for q in F['body']])
_c={}
def tgt(n):
    if n not in _c:
        o=np.zeros_like(V);f=T+n+'.target'
        for l in open(f):
            if l[0]=='#' or not l.strip():continue
            p=l.split();o[int(p[0])]=[float(x) for x in p[1:4]]
        _c[n]=o
    return _c[n]
sk=json.load(open(D+'rigs/default.mhskel'));wt=json.load(open(D+'rigs/default_weights.mhw'))['weights']
FG=['thumb','thumb2','thumb3','i1','i2','i3','f1','f2','f3','r1','r2','r3','p1','p2','p3']  # thumb, index, middle (f), ring, little: three joints each
BN=['hips','spine','chest','neck','head']+[b+s for s in 'LR' for b in ['clav','uarm','farm','hand']+FG+['thigh','shin','foot','toe']]
PAR={'hips':None,'spine':'hips','chest':'spine','neck':'chest','head':'neck'}
for s in 'LR':PAR.update({'clav'+s:'chest','uarm'+s:'clav'+s,'farm'+s:'uarm'+s,'hand'+s:'farm'+s,'thumb'+s:'hand'+s,'thumb2'+s:'thumb'+s,'thumb3'+s:'thumb2'+s,**{q+'1'+s:'hand'+s for q in 'ifrp'},**{q+str(k)+s:q+str(k-1)+s for q in 'ifrp' for k in(2,3)},'thigh'+s:'hips','shin'+s:'thigh'+s,'foot'+s:'shin'+s,'toe'+s:'foot'+s})
# upper half of the upper arm: turns with the arm but does not twist, so sleeves and shoulders keep their shape
BN+=['uarm0L','uarm0R'];PAR.update({'uarm0L':'clavL','uarm0R':'clavR'})
def bmap(n):
    s=n[-1] if n[-2:] in('.L','.R') else '';b=n[:-2] if s else n
    if b in('root','pelvis'):return 'hips'
    if b in('spine05','spine04','spine03'):return 'spine'
    if b in('spine02','spine01','breast'):return 'chest'
    if b.startswith('neck'):return 'neck'
    if b in('clavicle','shoulder01'):return 'clav'+s
    if b.startswith('upperarm'):return 'uarm'+s
    if b.startswith('lowerarm'):return 'farm'+s
    if b=='wrist' or b.startswith('metacarpal'):return 'hand'+s
    if b.startswith('finger1-'):return 'thumb'+('' if b[-1]=='1' else b[-1])+s
    if b.startswith('finger'):return 'xxifrp'[int(b[6])]+b[-1]+s
    if b.startswith('upperleg'):return 'thigh'+s
    if b.startswith('lowerleg'):return 'shin'+s
    if b=='foot':return 'foot'+s
    if b.startswith('toe'):return 'toe'+s
    return 'head'
W=np.zeros((len(V),len(BN)))
for n,l in wt.items():
    j=BN.index(bmap(n))
    for i,w in l:W[i,j]+=w
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
JH={'hips':'root','spine':'spine05','chest':'spine02','neck':'neck01','head':'head'}
for s in 'LR':JH.update({'clav'+s:'clavicle.'+s,'uarm'+s:'upperarm01.'+s,'uarm0'+s:'upperarm01.'+s,'farm'+s:'lowerarm01.'+s,'hand'+s:'wrist.'+s,**{'thumb'+('' if k==1 else str(k))+s:f'finger1-{k}.{s}' for k in(1,2,3)},**{q+str(k)+s:f'finger{n}-{k}.{s}' for n,q in zip((2,3,4,5),'ifrp') for k in(1,2,3)},'thigh'+s:'upperleg01.'+s,'shin'+s:'lowerleg01.'+s,'foot'+s:'foot.'+s,'toe'+s:'toe2-1.'+s})
def joint(v,b,e='head'):return v[sk['joints'][sk['bones'][b][e]]].mean(0)
def morph(c):
    G=c['g'];age=c.get('age',0);mus=c.get('mus',.5);wei=c.get('wei',.5);hei=c.get('hei',.5);v=V.copy()
    A={'young':1-age,'old':age};R=c.get('race',{'caucasian':1})
    M={'minmuscle':max(0,1-2*mus),'averagemuscle':1-abs(2*mus-1),'maxmuscle':max(0,2*mus-1)};Wg={'minweight':max(0,1-2*wei),'averageweight':1-abs(2*wei-1),'maxweight':max(0,2*wei-1)}
    H={'minheight':max(0,1-2*hei),'maxheight':max(0,2*hei-1)};P={'idealproportions':c.get('prop',.5)}
    for a,x in A.items():
        if x==0:continue
        for r,y in R.items():v+=x*y*tgt(f'macrodetails/{r}-{G}-{a}')
        for m,y in M.items():
            for w,z in Wg.items():
                k=x*y*z
                if k<=1e-6:continue
                v+=k*tgt(f'macrodetails/universal-{G}-{a}-{m}-{w}')
                for h,q in H.items():
                    if q>0:v+=k*q*tgt(f'macrodetails/height/{G}-{a}-{m}-{w}-{h}')
                try:v+=k*P['idealproportions']*tgt(f'macrodetails/proportions/{G}-{a}-{m}-{w}-idealproportions')
                except FileNotFoundError:pass
    for n,x in c.get('t',{}).items():v+=x*tgt(n)
    lo=v[:NB,1].min();v[:,1]-=lo;return v*.1  # m
tris=np.concatenate([quads[:,[0,1,2]],quads[:,[0,2,3]]]);
E0=np.unique(np.sort(np.concatenate([quads[:,[0,1]],quads[:,[1,2]],quads[:,[2,3]],quads[:,[3,0]]]),1),axis=0)
import scipy.sparse as sp
Ad=sp.coo_matrix((np.ones(len(E0)*2),(np.r_[E0[:,0],E0[:,1]],np.r_[E0[:,1],E0[:,0]])),shape=(NB,NB)).tocsr();Ln=sp.diags(1/np.maximum(np.asarray(Ad.sum(1)).ravel(),1))@Ad
def vnorm(v,t):
    n=np.zeros_like(v);f=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for k in range(3):np.add.at(n,t[:,k],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def smooth(x,n,mask=None):
    for _ in range(n):
        y=Ln@x
        x=y if mask is None else np.where(mask[:,None],y,x)
    return x
def noise3(p,s,seed=0):
    r=np.random.RandomState(seed);T3=r.rand(32,32,32);q=p*s;i=np.floor(q).astype(int);f=q-i;f=f*f*(3-2*f);o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):o=o+T3[(i[...,0]+a)%32,(i[...,1]+b)%32,(i[...,2]+c)%32]*(f[...,0] if a else 1-f[...,0])*(f[...,1] if b else 1-f[...,1])*(f[...,2] if c else 1-f[...,2])
    return o
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
