from gen import *
import gen
from wear import wear,face,shoes,fringe,ring,braid
pi=np.pi
def E(front,side,back):return lambda a:np.interp(abs(a),[0,.55,.95,1.25,1.45,1.85,2.1,pi],[front,front+.03,front+.2,side,1.86,1.84,back+.05,back])
def scalp(fy=.062,sy=.0,hard=.01):return lambda x,y,z:np.clip(sm(0,hard,y-np.interp(z,[-.2,-.15,-.09,-.06,-.02,.02],[-.075,-.07,-.035,sy,sy+.03,fy])+.0),0,1)
pin=lambda p:(lambda a,v:np.interp(v,[0,.5,.85,1],[p[0],p[1],p[2],.0005])*1.0)
cau={'caucasian':1}
def ears(s,r=.017):
    for g in(1,-1):
        t=trimesh.creation.torus(r,.0022,major_sections=28,minor_sections=8);t.apply_transform(trimesh.transformations.rotation_matrix(pi/2,[0,1,0]));t.apply_translation([g*.079,s.eye[1]-.058-r*.4,s.eye[2]-.095]);s.mesh('귀걸이','gold',t)
def collar(s,mat,h=.03,off=.012,open_=.35):
    # A shirt collar that stands along the neck, folds and lies down on the cloth: every point is measured on the body and on the jersey.
    b=s.v[:NB];J=s.J['neck'];cut=lambda z:J[1]+.004-.028*np.clip((z-J[2])/.06,-1.2,1.6);ring=b[(np.abs(b[:,1]-J[1]-.01)<.02)&(s.arm<.1)&(s.hd>.3)];cz=(ring[:,2].max()+ring[:,2].min())/2
    cloth=trimesh.Trimesh(s.last,tris,process=False);body=trimesh.Trimesh(b,tris,process=False);n=61;A=np.linspace(open_,2*pi-open_,n);D=np.stack([np.sin(A),0*A,np.cos(A)],1);z=np.full(n,cz)+D[:,2]*.07
    def cast(m,o,d,far=False):
        L,ir,_=m.ray.intersects_location(o,d,multiple_hits=True);t=np.full(len(o),np.nan);q=np.einsum('ij,ij->i',L-o[ir],d[ir])
        for i in range(len(o)):
            k=q[(ir==i)&(q>.02)]
            if len(k):t[i]=k.max() if far else k.min()
        bad=np.isnan(t);t[bad]=np.interp(np.where(bad)[0],np.where(~bad)[0],t[~bad]);return t
    ctr=lambda y:np.stack([0*A,y,np.full(n,cz)],1)
    sg=lambda x:np.convolve(np.pad(x,3,'edge'),np.ones(7)/7,'valid')
    for _ in range(5):y=cut(z);r=cast(cloth,ctr(y),D);z=cz+D[:,2]*r
    y=sg(cut(z));r=sg(r);skin=sg(cast(body,ctr(y+.012),D));f=np.clip(D[:,2],0,1)
    stand=h*(1-.35*f);rs=np.maximum(skin+.007,r*.0)+.0
    # the fall: walk over the cloth from the neckline outwards and down
    E_=np.linspace(-.35,1.35,60);sec=[]
    o=ctr(y+.02)
    for e in E_:d=np.stack([D[:,0]*np.cos(e),np.full(n,-np.sin(e)),D[:,2]*np.cos(e)],1);t=cast(cloth,o,d);sec.append(o+d*t[:,None])
    sec=np.array(sec);want=(.021+.017*np.exp(-((np.minimum(A,2*pi-A)-open_)/.42)**2));W5=[0,.25,.5,.75,1];lay=[np.zeros((n,3)) for _ in W5]
    for i in range(n):
        q=sec[:,i];q=q[q[:,1]<=y[i]+.001];q=q if len(q)>2 else sec[-3:,i];l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
        for t,w in[(a_,want[i]*k_) for a_,k_ in zip(lay,W5)]:t[i]=[np.interp(w,l,q[:,k]) for k in range(3)]
    from scipy.spatial import cKDTree
    kd=cKDTree(s.last);cn=smooth(vnorm(s.last,tris),4);cn/=np.linalg.norm(cn,axis=1,keepdims=True)
    def lift(p,h_):  # keep the leaf at least h_ above the cloth everywhere
        for _ in range(6):
            d,k=kd.query(p,4);w=1/(d+1e-4);w/=w.sum(1,keepdims=True);N_=(cn[k]*w[...,None]).sum(1);q=(s.last[k]*w[...,None]).sum(1);p=p+N_*np.maximum(0,h_-np.einsum('ij,ij->i',p-q,N_))[:,None]
        return p
    for i,t in enumerate(lay):
        for k in range(3):t[:,k]=sg(t[:,k])
        lay[i]=lift(t,[.010,.0095,.009,.0085,.0075][i])
    under=lift(lay[-1].copy()*1,.003);under=lay[-1]*.35+under*.65-cn[kd.query(lay[-1])[1]]*.003;fall=lay[-1]
    out=lambda p,o_,u:p+D*o_+np.array([0,1,0])*u
    row=lambda rr,yy:np.stack([D[:,0]*rr,yy,cz+D[:,2]*rr],1)
    top=y+stand;fold=row(rs+.0105,top+.0005);R=[row(np.minimum(r,rs+.004)-.001,y-.006),row(rs+.001,y+stand*.5),row(rs+.002,top),row(rs+.0055,top+.0035),fold,*[lift(fold*(1-t)+lay[0]*t+np.array([0,.004*np.sin(np.pi*t),0]),.0095) for t in(.25,.5,.75)],*lay,under]
    P=np.concatenate(R);U=np.stack([np.tile(np.linspace(0,1,n),len(R)),np.repeat(np.linspace(0,1,len(R)),n)],1);f_=[]
    for i in range(len(R)-1):
        for j in range(n-1):a=i*n+j;f_+=[[a,a+1,a+n],[a+1,a+n+1,a+n]]
    f_=np.array(f_);_,k=kd.query(np.tile(fall*.5+row(r,y)*.5,(len(R),1)),6);w=gen.W[k].mean(1);jn=np.argsort(-w,1)[:,:4];w=np.take_along_axis(w,jn,1);w/=w.sum(1,keepdims=True)
    s.add('깃',mat,P,vnorm(P,f_),U,jn,w,f_)
def brim(s,mat):
    C=s.C;n=17;P=[];f=[]
    for lay in(0,1):
        for i in range(5):
            for j in range(n):
                a=np.interp(j,[0,n-1],[-1.05,1.05]);r=np.interp(i,[0,4],[.099,.172])*(1-.24*(abs(a)/1.05)**2.2*(i/4));P.append([np.sin(a)*r*.86,C[1]+.052-.006*i*(1)-.02*(a/1.05)**2-lay*.004,C[2]+np.cos(a)*r])
    for lay in(0,1):
        for i in range(4):
            for j in range(n-1):a=lay*5*n+i*n+j;t=[[a,a+n,a+1],[a+1,a+n,a+n+1]];f+=t if lay==0 else [x[::-1] for x in t]
    P=np.array(P);f=np.array(f);s.add('챙',mat,P,vnorm(P,f),P[:,[0,2]]*5,np.tile([BN.index('head'),0,0,0],(len(P),1)),np.tile([1,0,0,0],(len(P),1)),f)
EY={f'eyes/{k}-eye-height{i}-decr':.52 for k in'lr' for i in(1,2,3)}
short=lambda top,side:(lambda a,v:np.interp(v,[0,.45,.75,.92,1],[top,top*1.05,top*.5+side*.5,side,.0004])*(1-.35*sm(.8,1.5,abs(a))))
def hood(s,mat):
    t=trimesh.creation.torus(1,.36,major_sections=40,minor_sections=16);v=np.array(t.vertices);nk=s.J['neck'];a=np.arctan2(v[:,0],v[:,1]*-1);k=sm(-.5,.7,-v[:,1]);P=np.stack([v[:,0]*.098,nk[1]+.015+v[:,2]*.075*(.45+.75*(1-k))-.17*k,nk[2]-.012+v[:,1]*-.0-(-v[:,1])*-.092*1],1);t.vertices=P;t.fix_normals();s.mesh('후드',mat,t,'chest')
def mk(n,c):
    c['t']={**{k:v*(.35 if c['g']=='female' else 1) for k,v in EY.items()},**c.get('t',{})};return Char(n,c)
PAINT=lambda a:np.interp(abs(a),[0,.45,.75,.95,1.2,1.4,1.55,1.9,2.15,pi],[1.0,1.02,1.06,1.22,1.42,1.95,1.9,1.9,2.14,2.16])
TOP=lambda f=.98,s_=1.42,b=1.6:(lambda a:np.interp(abs(a),[0,.45,.8,1.1,1.6,2.2,pi],[f,f+.02,f+.12,s_-.06,s_,b-.05,b]))
def quiff(h,side,part=0):
    def th(a,v):
        f=np.exp(-(a/.75)**2);base=np.interp(v,[0,.3,.6,.85,1],[.012,.014,.015,.012*(1-f)+.4*side*(1-f),0]);return max(.0004,base*(1-.25*(1-f))+h*f*np.interp(v,[0,.35,.75,.93,1],[.1,.4,1,.85,.0])+part*np.exp(-((a-.55)/.35)**2)*np.interp(v,[.2,.6,.9,1],[0,1,.7,0])*.01)
    return th
def pony(s,L=.2):
    P=[];n=14;m=12;f=[]
    for i in range(n):
        u=i/(n-1);c=s.C+np.array([0,.035-.02*u-L*u*u*.9-.03*u,-.098-.045*np.sin(u*2.2)]);r=.006+.024*np.sin(np.pi*min(1,.16+u*.84))**.8
        for j in range(m):
            a=2*pi*j/m;P.append(c+np.array([np.cos(a)*r,0,np.sin(a)*r*.8])*(1+.12*np.sin(j*3+i)))
    for i in range(n-1):
        for j in range(m):a=i*m+j;b=i*m+(j+1)%m;f+=[[a,b,a+m],[b,b+m,a+m]]
    t=trimesh.Trimesh(np.array(P),np.array(f),process=False);t.fix_normals();s.mesh('묶은 머리','hair',t)
def headband(s,mat,R=.075,r=.0065,y=None):
    # An arch across the front of the hair, rather than a horizontal ring buried in it.
    P=[];f=[];n=48;m=8;cy=(y if y is not None else s.eye[1]-.012);front=s.eye[2]+.04
    for i in range(n):
        a=pi*i/(n-1);ca,sa=np.cos(a),np.sin(a)
        center=np.array([R*ca-.03,cy+.08*sa,front+.008*sa])
        side=np.array([ca,sa,0]);side/=np.linalg.norm(side)
        for j in range(m):
            q=2*pi*j/m;P.append(center+r*(side*np.cos(q)+np.array([0,0,1])*np.sin(q)))
    for i in range(n-1):
        for j in range(m):
            a=i*m+j;b=i*m+(j+1)%m;f+=[[a,b,a+m],[b,b+m,a+m]]
    t=trimesh.Trimesh(np.array(P),np.array(f),process=False);t.fix_normals();s.mesh('머리띠',mat,t)
def base(n,c,**j):
    s=mk(n,c);s.pants('pants',wide=.011,end=.082);shoes(s,1 if n in('제임스','오토') else 5);s.jersey(neck=-.007,**j);collar(s,'jcollar',h=.026,open_=.30);s.edge=PAINT;return s
def build(n):
    if n=='톰':
        s=base(n,dict(g='male',mus=.55,wei=.74,hei=.68,race=cau,age=.45,skin='#dca384',hairc='#6e4a30',browk=1.15,beard=.25,t={'head/head-round':.5,'head/head-fat-incr':.3,'nose/nose-scale-horiz-incr':.35}));wear(s,'머리','short02','hair:short02');face(s,1)
    if n=='제임스':
        s=base(n,dict(g='male',mus=.5,wei=.44,hei=.6,race=cau,age=.4,skin='#e2b294',hairc='#5a3a22',browk=1.05,beard=.0,t={'head/head-oval':.5,'nose/nose-scale-vert-incr':.35,'chin/chin-height-incr':.3}));wear(s,'콧수염','tache','hair:tache');s.cuff(True);wear(s,'머리','short04','hair:short04');face(s,4)
    if n=='빅터':
        s=base(n,dict(g='male',mus=1,wei=.68,hei=.74,race=cau,age=.2,skin='#e0b299',hairc='#2c2320',browk=1.3,frown=.25,beard=.6,t={'head/head-square':.6,'neck/neck-scale-horiz-incr':.4,'chin/chin-width-incr':.5}));wear(s,'머리','short01','hair:short01');wear(s,'수염','full','hair:full');face(s,9)
    if n=='에마':
        s=base(n,dict(g='female',mus=.5,wei=.42,hei=.62,race=cau,age=.08,skin='#ecc4aa',lip='#c4545a',hairc='#c99f56',browk=.75,browd=.55,lash=.9,t={'head/head-oval':.4,'nose/nose-scale-horiz-decr':.3}),flare=.012);wear(s,'단발','bob02','hair:bob02',low=True,fix=fringe(s,.05,.16,.052));face(s,5,2);s.glasses('black2',sq=.7)
    if n=='그레이스':
        s=base(n,dict(g='female',mus=.55,wei=.44,hei=.52,race=cau,skin='#f0cbb4',lip='#c5585a',hairc='#a63f18',browk=.8,browd=.8,lash=.8,freck=1,t={'head/head-oval':.6}),flare=.012);wear(s,'묶은 머리','pony','hair:pony',low=True);face(s,8,2)
    if n=='오토':
        s=base(n,dict(g='male',mus=.42,wei=.56,hei=.42,race=cau,age=.95,skin='#dfae92',hairc='#e4e2dc',browk=1.5,browd=.95,t={'nose/nose-scale-vert-incr':.4}),flare=.016,hem=.07);s.glasses('gold',R=.021);wear(s,'콧수염','tache','hair:tache');face(s,9);wear(s,'옆머리','short02','hair:short02',**ring(s));s.edge=None
    if n=='라이언':
        s=base(n,dict(g='male',mus=.8,wei=.45,hei=.7,race=cau,skin='#c58a62',hairc='#d8b26a',browk=1.05,browd=.55,beard=.12,t={'chin/chin-prominent-incr':.3}));wear(s,'머리','short03','hair:short03',fix=fringe(s));face(s,8)
    if n=='클로이':
        s=base(n,dict(g='female',mus=.66,wei=.42,hei=.6,race={'african':.85,'caucasian':.15},skin='#7a4a30',lip='#7d3038',hairc='#120d0c',browk=.95,lash=1,blush=.5,t={}),flare=.012);wear(s,'머리','braid','hair:braid',low=True,fix=braid(s));face(s,3,3);ears(s,.02)
    if n=='맥스':
        s=base(n,dict(g='male',mus=.92,wei=.56,hei=.62,race=cau,skin='#d3a07d',lip='#a8564a',hairc='#17120f',browk=1.35,frown=.45,beard=.72,ink=1,lipk=.5,t={'head/head-rectangular':.5,'chin/chin-width-incr':.5,'chin/chin-prominent-incr':.4,'eyebrows/eyebrows-angle-down':.4,'nose/nose-hump-incr':.4,'mouth/mouth-angles-down':.2}));wear(s,'머리','short04','hair:short04',flip=True);face(s,2)
    if n=='타일러':
        s=base(n,dict(g='male',mus=.5,wei=.38,hei=.58,race=cau,skin='#e3b595',hairc='#6b4527',browk=1.0,beard=.1,t={'head/head-oval':.4}));wear(s,'머리','short01','hair:short01',flip=True);face(s,12)
    if n=='소피아':
        s=base(n,dict(g='female',mus=.4,wei=.26,hei=.85,race=cau,age=.22,skin='#eec9ab',lip='#c35a55',hairc='#7a4526',browk=.85,browd=.6,lash=.85,t={'head/head-oval':.45,'nose/nose-scale-vert-incr':.25}),flare=.012);wear(s,'묶은 머리','pony','hair:pony',low=True);face(s,5,3)
    if n=='헨리':
        s=base(n,dict(g='male',mus=.32,wei=.94,hei=.5,race=cau,age=.5,skin='#dca384',hairc='#66402a',browk=1.1,beard=.25,t={'stomach/stomach-pregnant-incr':.7,'head/head-round':.4}));wear(s,'머리','short02','hair:short02');wear(s,'수염','full','hair:full');face(s,4)
    if n=='마야':
        s=base(n,dict(g='female',mus=.58,wei=.46,hei=.56,race={'african':1},age=.25,skin='#8a5636',lip='#8a3a3a',hairc='#14100d',browk=1.0,lash=1,blush=.4,t={}),flare=.012);wear(s,'머리','afro','hair:afro');headband(s,'band');face(s,2,1)
    if n=='레오':
        s=base(n,dict(g='male',mus=.46,wei=.6,hei=.58,race=cau,age=.68,skin='#d9a480',hairc='#a9a7a2',browk=1.1,browd=.85,beard=.25,t={'head/head-square':.3,'nose/nose-hump-incr':.25}));wear(s,'머리','short01','hair:short01',flip=True);wear(s,'수염','full','hair:full');face(s,9)
    if n=='루시':
        s=base(n,dict(g='female',mus=.7,wei=.6,hei=.36,race=cau,age=.3,skin='#e4b594',lip='#b5504a',hairc='#120d0c',browk=1.0,lash=.9,t={'head/head-round':.3}),flare=.012);wear(s,'단발','bob01','hair:bob01',low=True,fix=fringe(s,.05,.16,.052));face(s,8,2)
    s.finish()
if __name__=='__main__':
    for n in sys.argv[1:] or ['톰','제임스','빅터','에마','그레이스','오토','라이언','클로이','맥스','타일러']:build(n)
