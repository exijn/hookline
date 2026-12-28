from gen import *
pi=np.pi
def E(front,side,back):return lambda a:np.interp(abs(a),[0,.55,.95,1.25,1.45,1.85,2.1,pi],[front,front+.03,front+.2,side,1.86,1.84,back+.05,back])
def scalp(fy=.062,sy=.0,hard=.01):return lambda x,y,z:np.clip(sm(0,hard,y-np.interp(z,[-.2,-.15,-.09,-.06,-.02,.02],[-.075,-.07,-.035,sy,sy+.03,fy])+.0),0,1)
pin=lambda p:(lambda a,v:np.interp(v,[0,.5,.85,1],[p[0],p[1],p[2],.0005])*1.0)
cau={'caucasian':1}
def ears(s,r=.017):
    for g in(1,-1):
        t=trimesh.creation.torus(r,.0022,major_sections=28,minor_sections=8);t.apply_transform(trimesh.transformations.rotation_matrix(pi/2,[0,1,0]));t.apply_translation([g*.079,s.eye[1]-.058-r*.4,s.eye[2]-.095]);s.mesh('귀걸이','gold',t)
def collar(s,mat,h=.03,off=.012,open_=.35):
    ny=s.J['neck'];n=48;b=s.v[:NB];P=[];U=[];nk=b[(np.abs(b[:,1]-ny[1]-.02)<.02)&(s.arm<.1)];cz=(nk[:,2].max()+nk[:,2].min())/2;rx=np.percentile(np.abs(nk[:,0]),92)+off;rz=(nk[:,2].max()-nk[:,2].min())/2+off*.8
    A=np.linspace(open_,2*pi-open_,n)
    for i,(k,dy) in enumerate([(1.0,.0),(.97,h),(1.04,h+.004),(1.16,.006)]):
        for a in A:f=np.cos(a);y=ny[1]-.004-.036*max(0,f)+.02*max(0,-f)+dy*(1-.25*max(0,f));P.append([np.sin(a)*rx*k,y,cz+f*rz*k]);U.append([a,i/4])
    f=[]
    for i in range(3):
        for j in range(n-1):a=i*n+j;f+=[[a,a+1,a+n],[a+1,a+n+1,a+n]]
    P=np.array(P);f=np.array(f);nn=vnorm(P,f);w=np.tile([.75,.25,0,0],(len(P),1));s.add('깃',mat,P,nn,np.array(U),np.tile([BN.index('chest'),BN.index('neck'),0,0],(len(P),1)),w,f)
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
EY={f'eyes/{k}-eye-height{i}-decr':.45 for k in'lr' for i in(1,2,3)}
short=lambda top,side:(lambda a,v:np.interp(v,[0,.45,.75,.92,1],[top,top*1.05,top*.5+side*.5,side,.0004])*(1-.35*sm(.8,1.5,abs(a))))
def hood(s,mat):
    t=trimesh.creation.torus(1,.36,major_sections=40,minor_sections=16);v=np.array(t.vertices);nk=s.J['neck'];a=np.arctan2(v[:,0],v[:,1]*-1);k=sm(-.5,.7,-v[:,1]);P=np.stack([v[:,0]*.098,nk[1]+.015+v[:,2]*.075*(.45+.75*(1-k))-.17*k,nk[2]-.012+v[:,1]*-.0-(-v[:,1])*-.092*1],1);t.vertices=P;t.fix_normals();s.mesh('후드',mat,t,'chest')
def mk(n,c):
    c['t']={**{k:v*(.35 if c['g']=='female' else 1) for k,v in EY.items()},**c.get('t',{})};return Char(n,c)
PAINT=lambda a:np.interp(abs(a),[0,.45,.75,.95,1.2,1.4,1.55,1.9,2.15,pi],[1.0,1.02,1.06,1.22,1.42,1.95,1.9,1.88,2.12,2.12])
TOP=lambda f=.98,s_=1.42,b=1.6:(lambda a:np.interp(abs(a),[0,.45,.8,1.1,1.6,2.2,pi],[f,f+.02,f+.12,s_-.06,s_,b-.05,b]))
def quiff(h,side,part=0):
    def th(a,v):
        f=np.exp(-(a/.75)**2);base=np.interp(v,[0,.3,.6,.85,1],[.012,.014,.015,.012*(1-f)+.4*side*(1-f),0]);return max(.0004,base*(1-.25*(1-f))+h*f*np.interp(v,[0,.35,.75,.93,1],[.1,.4,1,.85,.0])+part*np.exp(-((a-.55)/.35)**2)*np.interp(v,[.2,.6,.9,1],[0,1,.7,0])*.01)
    return th
def build(n):
    if n=='맥스':
        s=mk(n,dict(g='male',mus=.92,wei=.56,hei=.62,race=cau,skin='#d3a07d',lip='#a8564a',hairc='#17120f',browk=1.45,frown=.7,beard=.72,ink=1,lipk=.5,t={'head/head-rectangular':.5,'chin/chin-width-incr':.5,'chin/chin-prominent-incr':.4,'eyebrows/eyebrows-angle-down':.5,'nose/nose-hump-incr':.4,'mouth/mouth-angles-down':.3}))
        s.pants();s.shoes();s.top('민소매','white',.02,off=.006,hem=-.015,neck=-.045,flare=.004,vneck=.06,vw=.08);s.top('가죽 조끼','leather',.1,off=.017,hem=.06,neck=-.012,sm_=60,flare=.034,open_=.085)
        s.edge=PAINT;s.cap('머리','hair',TOP(.96,1.4,1.75),quiff(.020,.006),strand=.0035)
    if n=='제임스':
        s=mk(n,dict(g='male',mus=.5,wei=.44,hei=.6,race=cau,age=.18,skin='#e2b294',hairc='#5a3a22',browk=1.05,beard=.0,t={'head/head-oval':.5,'nose/nose-scale-vert-incr':.35,'chin/chin-height-incr':.3}))
        s.pants();s.shoes();s.top('셔츠','shirt',1.97,off=.01,hem=.05,neck=.02,flare=.004);s.top('조끼','vest',.06,off=.017,hem=.07,neck=-.02,flare=.004,vneck=.26,vw=.1);s.tie();s.stache()
        s.edge=PAINT;s.cap('머리','hair',TOP(1.0,1.5,1.85),quiff(.010,.007,1),strand=.002);
    if n=='톰':
        s=mk(n,dict(g='male',mus=.55,wei=.82,hei=.7,race=cau,age=.35,skin='#dca384',hairc='#7a4a28',browk=1.2,beard=.35,t={'head/head-round':.6,'head/head-fat-incr':.4,'nose/nose-scale-horiz-incr':.4}))
        s.pants('denim');s.shoes();s.top('체크 셔츠','plaid',1.25,neck=.016,off=.014,hem=.07,flare=.014);s.top('멜빵바지','denim',.0,off=.024,hem=.03,flare=.008,neck=.03,fold=.4,extra=lambda b,z,ax,am:np.maximum(np.where(z>0,np.minimum(s.J['chest'][1]+.07-b[:,1],.135-ax+np.clip(s.J['chest'][1]-.09-b[:,1],0,1)*3),s.J['chest'][1]-.09-b[:,1]),.021-np.abs(ax-.095))-am);s.edge=PAINT
        s.cap('모자','cap',lambda a:1.22 if abs(a)<1 else 1.22+.16*min(1,abs(a)-1),lambda a,v:np.interp(v,[0,.4,.9,1],[.03,.024,.012,.011]),strand=0);brim(s,'capb')
    if n=='빅터':
        s=mk(n,dict(g='male',mus=1,wei=.72,hei=.74,race=cau,age=.2,skin='#e0b299',hairc='#2c2320',browk=1.4,frown=.35,beard=1,t={'head/head-square':.7,'neck/neck-scale-horiz-incr':.6,'chin/chin-width-incr':.6}))
        s.pants();s.shoes();s.top('폴로','polo',.72,neck=.012,off=.011,sm_=36,hem=.065,flare=.008);s.edge=PAINT;s.cap('머리','hair',TOP(.99,1.36,1.55),lambda a,v:np.interp(v,[0,.8,1],[.006,.005,.0]),strand=.0008)
    if n=='에마':
        s=mk(n,dict(g='female',mus=.5,wei=.42,hei=.62,race=cau,age=.08,skin='#ecc4aa',lip='#c4545a',hairc='#c99f56',browk=.75,browd=.55,lash=.9,t={'head/head-oval':.4,'nose/nose-scale-horiz-decr':.3}))
        s.pants();s.shoes();s.top('터틀넥','black',1.97,off=.010,hem=.055,neck=.045,flare=.014,sm_=26);s.cap('단발','hair',lambda a:np.interp(abs(a),[0,.55,.85,1.2,pi],[1.12,1.2,1.42,1.66,1.8]),lambda a,v:np.interp(v,[0,.5,1],[.016,.024,.004 if abs(a)<.8 else .024]),drop=lambda a:np.interp(abs(a),[0,.8,1.15,1.6,pi],[.001,.004,.085,.09,.075]),strand=.003);s.glasses('black2',sq=.7)
    if n=='그레이스':
        s=mk(n,dict(g='female',mus=.5,wei=.46,hei=.52,race=cau,skin='#f0cbb4',lip='#c5585a',hairc='#a63f18',browk=.8,browd=.8,lash=.8,freck=1,t={'head/head-oval':.6}))
        s.pants('denim');s.shoes();s.top('블라우스','yellow',1.5,off=.013,hem=.065,flare=.014,vneck=.05,vw=.05);s.cap('긴 머리','hair',lambda a:np.interp(abs(a),[0,.5,.85,1.25,pi],[1.1,1.18,1.42,1.66,1.8]),lambda a,v:np.interp(v,[0,.5,1],[.018,.026,.004 if abs(a)<.8 else .022]),drop=lambda a:np.interp(abs(a),[0,.8,1.3,1.75,pi],[.001,.01,.1,.27,.36]),strand=.005)
    if n=='오토':
        s=mk(n,dict(g='male',mus=.42,wei=.56,hei=.42,race=cau,age=.95,skin='#dfae92',hairc='#e4e2dc',browk=1.5,browd=.95,t={'nose/nose-scale-vert-incr':.4}))
        s.pants();s.shoes();s.top('셔츠','shirt',1.97,off=.01,hem=.05,neck=.02,flare=.006);s.top('조끼','brown',.06,off=.017,hem=.07,neck=-.02,flare=.006,vneck=.27,vw=.1);s.glasses('gold',R=.021);s.stache(.042,.017,.016,.012)
        for g in(1,-1):s.cap('옆머리','hair',lambda a:np.interp(abs(a),[1.2,1.9,pi],[1.62,1.75,1.95]),lambda a,v:.016*np.sin(np.clip((v-.58)/.42,0,1)*pi)**.6*sm(1.1,1.35,abs(a)),az=np.linspace(1.12,pi,28)*g if g==1 else np.linspace(-pi,-1.12,28),v0=.58,strand=.005)
    if n=='라이언':
        s=mk(n,dict(g='male',mus=.8,wei=.45,hei=.7,race=cau,skin='#c58a62',hairc='#d8b26a',browk=1.05,browd=.55,beard=.3,t={'head/head-triangular':.0,'chin/chin-prominent-incr':.3}))
        s.pants('khaki');s.shoes();s.top('하와이안 셔츠','floral',.8,off=.016,hem=.075,sm_=40,flare=.034,vneck=.17,vw=.07);s.cap('중간 머리','hair',lambda a:np.interp(abs(a),[0,.25,.6,.9,1.3,pi],[.96,1.0,1.16,1.42,1.7,1.8]),lambda a,v:np.interp(v,[0,.5,.9,1],[.016,.022,.02,.0 if abs(a)<.95 else .016])+quiff(.014,.0)(a,v)*.5,drop=lambda a:np.interp(abs(a),[0,.8,1.3,pi],[.001,.004,.05,.075]),strand=.007)
    if n=='클로이':
        s=mk(n,dict(g='female',mus=.66,wei=.42,hei=.6,race={'african':.85,'caucasian':.15},skin='#7a4a30',lip='#7d3038',hairc='#120d0c',browk=.95,lash=1,blush=.5,t={}))
        s.pants('black');s.shoes();s.top('트랙 재킷','track',1.97,off=.015,hem=.045,neck=.034,flare=.014,sm_=34);s.cap('머리','hair',E(1.17,1.58,2.0),short(.006,.004),strand=.001)
        b=trimesh.creation.icosphere(3,.047);r=np.array(b.vertices);b.vertices=r*(1+.14*(noise3(r+1,60,3)-.5)[:,None])+s.C+[0,.128,-.022];s.mesh('올림머리','hair',b);ears(s,.02)
    if n=='타일러':
        s=mk(n,dict(g='male',mus=.5,wei=.38,hei=.58,race=cau,skin='#e3b595',hairc='#6b4527',browk=1.0,beard=.22,t={'head/head-oval':.4}))
        s.pants('khaki',wide=.022);s.shoes();s.top('후드티','hoodie',1.95,off=.017,hem=.075,neck=.018,flare=.014,sm_=40);hood(s,'hoodie');s.edge=PAINT;s.cap('앞머리','hair',lambda a:np.interp(abs(a),[0,.6,.8,pi],[1.27,1.24,1.1,1.0]),lambda a,v:np.interp(v,[0,.9,1],[.004,.007,.001]),strand=.004)
        s.cap('비니','beanie',lambda a:np.interp(abs(a),[0,.7,1.3,1.7,pi],[1.1,1.16,1.6,1.78,1.85]),lambda a,v:np.interp(v,[0,.25,.72,.745,.97,1],[.034,.026,.014,.021,.019,.004]),strand=.0006,NV=40,smoothr=10)
    s.finish()
if __name__=='__main__':
    for n in sys.argv[1:] or ['톰','제임스','빅터','에마','그레이스','오토','라이언','클로이','맥스','타일러']:build(n)

