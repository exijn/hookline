from build import *
TS=1024
VS=np.stack([np.interp(VT[:,0],[0,.76,1],[0,.4,1]),1-np.interp(1-VT[:,1],[0,.27,.76,1],[0,.13,.87,1])],1)
def raster(v,attrs,size=TS):
    A=np.concatenate([v[:NB]]+[a[:NB].reshape(NB,-1) for a in attrs],1);out=np.zeros((size,size,A.shape[1]),np.float32);cov=np.zeros((size,size),bool)
    P=VS*[size,-size]+[0,size]
    for ti in((0,1,2),(0,2,3)):
        for q,u in zip(quads[:,ti],quv[:,ti]):
            p=P[u];x0,y0=np.floor(p.min(0)).astype(int)-1;x1,y1=np.ceil(p.max(0)).astype(int)+2;x0=max(x0,0);y0=max(y0,0);x1=min(x1,size);y1=min(y1,size)
            X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
            if abs(d)<1e-9:continue
            a=((p[1,1]-p[2,1])*(X-p[2,0])+(p[2,0]-p[1,0])*(Y-p[2,1]))/d;b=((p[2,1]-p[0,1])*(X-p[2,0])+(p[0,0]-p[2,0])*(Y-p[2,1]))/d;c=1-a-b
            m=(a>-.25)&(b>-.25)&(c>-.25)&~(cov[y0:y1,x0:x1]&~((a>=0)&(b>=0)&(c>=0)))
            if m.any():
                out[y0:y1,x0:x1][m]=(a[...,None]*A[q[0]]+b[...,None]*A[q[1]]+c[...,None]*A[q[2]])[m];cov[y0:y1,x0:x1]|=(a>=0)&(b>=0)&(c>=0)
    return out,cov
def srgb(h):return np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.
def ao(vs,ns,mesh,far=.3,N=72):
    r=np.random.RandomState(1);d=r.normal(size=(N,3));d/=np.linalg.norm(d,axis=1,keepdims=True);o=np.zeros(len(vs));w=np.zeros(len(vs))
    for k in d:
        c=ns@k;m=c>.05;hit=np.zeros(len(vs),bool)
        L=mesh.ray.intersects_location(vs[m]+ns[m]*.0025,np.repeat(k[None],m.sum(),0),multiple_hits=False);ix=np.where(m)[0]
        h=np.zeros(m.sum());dist=np.linalg.norm(L[0]-vs[m][L[1]],axis=1);h[L[1]]=np.clip(1-dist/far,0,1)**.6;o[ix]+=h*c[ix];w[ix]+=c[ix]
    return 1-o/np.maximum(w,1e-6)
# Face shapes (MakeHuman expression units): name -> (unit, amount)
MOOD={'blink':[('eye-left-closure',1),('eye-right-closure',1)],
 'smile':[('mouth-corner-puller',.85),('eye-left-slit',.25),('eye-right-slit',.25),('eyebrows-left-up',.15),('eyebrows-right-up',.15)],
 'open':[('mouth-open',.8)],
 'focus':[('eyebrows-left-down',.6),('eyebrows-right-down',.6),('eye-left-slit',.25),('eye-right-slit',.25),('mouth-compression',.45)],
 'sad':[('mouth-depression',.7),('eyebrows-left-inner-up',.8),('eyebrows-right-inner-up',.8)],
 'wide':[('eyebrows-left-up',.7),('eyebrows-right-up',.7),('eye-left-opened-up',.7),('eye-right-opened-up',.7)]}
def mood(s,k):
    R=s.c.get('race',{'caucasian':1});return sum(a*y*tgt(f'expression/units/{r}/{u}') for u,a in MOOD[k] for r,y in R.items())*.1
W0=W.copy()
class Char:
    def __init__(s,name,c):
        global W;W=W0
        s.name,s.c=name,c;s.v=v=morph(c);s.J={b:joint(v,JH[b]) for b in BN};s.J['hips']=np.array([0,s.J['thighL'][1]+.02,s.J['thighL'][2]]);s.n=vnorm(v[:NB],tris);s.parts=[];s.hide=np.zeros(NB,bool)
        w=W[:NB];ix=BN.index;s.arm=sum(w[:,ix(b+k)] for k in'LR' for b in['uarm','farm','hand']+FG);s.leg=sum(w[:,ix(b+k)] for k in'LR' for b in['thigh','shin','foot','toe']);s.hd=w[:,ix('head')]+w[:,ix('neck')]
        b=v[:NB];s.s=np.zeros(NB);s.ax=np.zeros((NB,3))
        for k in'LR':
            m=(b[:,0]>0)==(k=='L');a0,a1,a2=[s.J[q+k] for q in('uarm','farm','hand')];d1=(a1-a0);d2=(a2-a1);l1,l2=np.linalg.norm(d1),np.linalg.norm(d2);t1=((b-a0)@d1)/l1**2;t2=((b-a1)@d2)/l2**2;sv=np.where(t1<1,t1,1+np.maximum(t2,0));s.s=np.where(m,sv,s.s);s.ax=np.where(m[:,None],np.where((t1<1)[:,None],d1,d2),s.ax)
        # share the shoulder between the arm bone and its untwisted twin
        W=W0.copy();t=1-sm(.02,.72,np.r_[s.s,np.ones(len(W0)-NB)])
        for k in'LR':a=W0[:,ix('uarm'+k)];W[:,ix('uarm0'+k)]=a*t;W[:,ix('uarm'+k)]=a*(1-t)
        s.eye=v[14598:14670].mean(0);s.er=np.linalg.norm(v[14598:14670]-s.eye,axis=1).mean();s.C=np.array([0,s.eye[1]+.03,s.eye[2]-.085])
        hm=w[:,ix('head')]>.3;er=(np.abs(b[:,0])>.0735)&(np.abs(b[:,1]-s.eye[1]+.02)<.05)&(b[:,2]<s.eye[2]-.05);ht=tris[hm[tris].any(1)&~er[tris].any(1)];s.hmesh=trimesh.Trimesh(b,ht,process=False);s.lips()
    def add(s,name,mat,p,n,uv,j,wg,f):s.parts.append(dict(name=name,mat=mat,p=p,n=n,uv=uv,j=j,w=wg,f=f))
    def skinw(s,idx):
        w=W[idx];o=np.argsort(-w,1)[:,:4];x=np.take_along_axis(w,o,1);return o,x/np.maximum(x.sum(1,keepdims=True),1e-9)
    def shell(s,name,mat,phi,pos,uvs=1,thick=.003,hide=.028):
        n=vnorm(pos,tris);q=quads[(phi[quads]>0).any(1)];u=quv[(phi[quads]>0).any(1)];V={};vp=[];vn=[];vu=[];vw=[];F=[]
        def add(k,p,nn,uu,w):
            if k not in V:V[k]=len(vp);vp.append(p);vn.append(nn);vu.append(uu);vw.append(w)
            return V[k]
        edges=[]
        for qa,ua in zip(q,u):
            for t in((0,1,2),(0,2,3)):
                vs=[(int(qa[i]),int(ua[i])) for i in t];f=[phi[a] for a,_ in vs]
                if max(f)<=0:continue
                poly=[];cutp=[]
                for i in range(3):
                    A,B=vs[i],vs[(i+1)%3];fa,fb=f[i],f[(i+1)%3]
                    if fa>0:poly.append(add(A,pos[A[0]],n[A[0]],VT[A[1]],W[A[0]]))
                    if (fa>0)!=(fb>0):
                        k=(min(A,B),max(A,B));t_=fa/(fa-fb);m=lambda x,y:x*(1-t_)+y*t_
                        c=add(k,m(pos[A[0]],pos[B[0]]),m(n[A[0]],n[B[0]]),m(VT[A[1]],VT[B[1]]),m(W[A[0]],W[B[0]]));poly.append(c);cutp.append((c,fa>0))
                for i in range(1,len(poly)-1):F.append([poly[0],poly[i],poly[i+1]])
                if len(cutp)==2:x,y=cutp[0][0],cutp[1][0];edges.append((x,y) if cutp[0][1] else (y,x))
        vp=np.array(vp);vn=np.array(vn);vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-9);vu=np.array(vu);vw=np.array(vw);F=np.array(F)
        if edges:
            ids=sorted({i for e in edges for i in e});mp={i:len(vp)+j for j,i in enumerate(ids)};ids=np.array(ids);F=np.r_[F,np.array([t for a,b in edges for t in([a,mp[a],b],[b,mp[a],mp[b]])])]
            vp=np.r_[vp,vp[ids]-vn[ids]*thick];vn=np.r_[vn,vn[ids]*.4];vu=np.r_[vu,vu[ids]];vw=np.r_[vw,vw[ids]]
        o=np.argsort(-vw,1)[:,:4];x=np.take_along_axis(vw,o,1);s.add(name,mat,vp,vn,vu*uvs,o,x/x.sum(1,keepdims=True),F);s.hide|=phi>hide
    def drape(s,off,k,region):
        b=s.v[:NB];g=smooth(b,k,region);n=smooth(s.n,6);n/=np.linalg.norm(n,axis=1,keepdims=True);off=np.broadcast_to(off,(NB,))
        for _ in range(3):
            d=np.maximum(0,off-np.einsum('ij,ij->i',g-b,n));
            for _ in range(14):d=np.maximum(d,smooth(d[:,None],1)[:,0])
            d=smooth(d[:,None],3)[:,0];g=g+n*d[:,None];g=smooth(g,3,region)
        b2=smooth(b,25,region) if k>60 else b;d=np.maximum(0,off*.7-np.einsum('ij,ij->i',g-b2,n));return g+n*d[:,None],n
    def tent(s,g,y0,y1,am):
        # 옷은 몸의 오목한 곳을 따라가지 않고 가로로 팽팽하게 걸친다
        from scipy.spatial import ConvexHull
        b=s.v[:NB];m=(am<.05)&(b[:,1]>y0-.03)&(b[:,1]<y1+.03);LV=36;ys=np.linspace(y0,y1,LV);An=np.linspace(-np.pi,np.pi,97);cz=g[m][:,2].mean();Rt=np.zeros((LV,97))
        for i,y in enumerate(ys):
            q=g[m&(np.abs(g[:,1]-y)<.016)][:,[0,2]]-[0,cz];h=ConvexHull(q);N_,o=h.equations[:,:2],h.equations[:,2];d=np.stack([np.sin(An),np.cos(An)],1);c=d@N_.T;Rt[i]=np.min(np.where(c>1e-6,-o/np.maximum(c,1e-6),9),1)
        for _ in range(14):Rt[1:-1]=(Rt[:-2]+2*Rt[1:-1]+Rt[2:])/4
        for _ in range(8):Rt=(np.roll(Rt[:,:-1],1,1)+2*Rt[:,:-1]+np.roll(Rt[:,:-1],-1,1))/4;Rt=np.c_[Rt,Rt[:,0]]
        i=np.clip((g[:,1]-y0)/(y1-y0),0,1)*(LV-1.001);k=i.astype(int);f=i-k;a=np.arctan2(g[:,0],g[:,2]-cz);rr=(1-f)*np.array([0.]*NB);u=(a+np.pi)/(2*np.pi)*95.999;j=u.astype(int);w=u-j
        look=lambda r:Rt[r,j]*(1-w)+Rt[r,j+1]*w
        rr=look(k)*(1-f)+look(np.minimum(k+1,LV-1))*f;r=np.hypot(g[:,0],g[:,2]-cz);t=(1-np.clip(am*4,0,1))*sm(y1,y1-.09,g[:,1])*(b[:,1]>y0-.05)*.92;s_=1+(rr/np.maximum(r,1e-4)-1)*t;g=g.copy();g[:,0]*=s_;g[:,2]=cz+(g[:,2]-cz)*s_;return g
    def top(s,name,mat,sleeve,off=.012,hem=.05,neck=.0,sm_=45,flare=.012,vneck=0,vw=.09,open_=0,fold=1,extra=None):
        b=s.v[:NB];hy=s.J['hips'][1]-hem;ny=s.J['neck'][1];z=b[:,2]-s.J['neck'][2];ax=np.abs(b[:,0])
        cut=ny+neck-.028*np.clip(z/.06,-1.2,1.6)-vneck*np.clip(1-ax/vw,0,1)*sm(-.02,.03,z);am=sm(.12,.45,s.arm)
        phi=np.minimum(cut-b[:,1]+am*.2,b[:,1]-hy+am*2);phi=np.minimum(phi,(sleeve-s.s)*.28+(1-am)*.5)
        if open_:phi=np.minimum(phi,ax-open_*(.45+.55*sm(ny-.4,ny,b[:,1]))+np.clip(-z*4,0,1)+am)
        if extra is not None:phi=np.minimum(phi,extra(b,z,ax,am))
        tw=sm(s.J['chest'][1]+.05,hy,b[:,1])*(1-am);lo=off*(1-.45*am)+flare*tw+off*.35*am*sm(.3,max(sleeve,.4),s.s);g,n=s.drape(lo,sm_,s.hd<.5);g=s.tent(g,hy-.02,ny-.13,am)
        g=g+n*(fold*((noise3(b*[1,.45,1],26,3)-.5)*.010*np.clip(tw+s.arm*.8,.2,1)+(noise3(b*[1,.7,1],55,5)-.5)*.003))[:,None];s.shell(name,mat,phi,g);s.last=g;return g
    def pants(s,mat='pants',off=.012,wide=.012,end=.05):
        b=s.v[:NB];wy=s.J['hips'][1]+.04;phi=np.minimum(wy-b[:,1],b[:,1]-end)-s.arm*3;dn=sm(s.J['thighL'][1]-.12,.1,b[:,1]);g,n=s.drape(off+wide*dn,14,s.arm<.3)
        g=g+n*((noise3(b*[1,.8,1],24,8)-.5)*.012*sm(.55,.12,b[:,1])+(noise3(b,40,9)-.5)*.004)[:,None];g[:,2]-=.006*dn;s.shell('바지',mat,phi,g)
    def front(s,x,y,extra=0):
        m=trimesh.Trimesh(s.last if extra else s.v[:NB],tris,process=False);o=np.stack([x,y,np.full_like(x,.6)],1);L,i,_=m.ray.intersects_location(o,np.tile([0,0,-1.],(len(x),1)),multiple_hits=False);z=np.full(len(x),.1);z[i]=L[:,2];return z
    def strip(s,name,mat,X,Y,Z,bone,close=True):
        r,c=X.shape;P=np.stack([X,Y,Z],-1).reshape(-1,3);f=[]
        for i in range(r-1):
            for j in range(c-1):a=i*c+j;f+=[[a,a+c,a+1],[a+1,a+c,a+c+1]]
        f=np.array(f);n=vnorm(P,f)
        if n[:,2].mean()<0:f=f[:,::-1];n=-n
        U=np.stack(np.meshgrid(np.linspace(0,.3,c),np.linspace(0,.5,r)),-1).reshape(-1,2);s.add(name,mat,P,n,U,np.tile([BN.index(bone),0,0,0],(len(P),1)),np.tile([1,0,0,0],(len(P),1)),f)
    def tie(s,mat='tie'):
        ys=np.linspace(s.J['neck'][1]-.035,s.J['neck'][1]-.3,16);w=np.interp(np.arange(16),[0,1.5,2.2,15],[.017,.015,.013,.03]);j=np.linspace(-1,1,5);X=w[:,None]*j;Y=np.repeat(ys[:,None],5,1);z=s.front(X.ravel(),Y.ravel(),1).reshape(X.shape).max(1);z=np.convolve(np.pad(z,1,'edge'),[.25,.5,.25],'valid');Z=z[:,None]+.009+.004*(1-j**2)+np.where(np.arange(16)<2,.005,0)[:,None];s.strip('넥타이',mat,X,Y,Z,'chest')
    def stache(s,w=.036,h=.013,droop=.012,thick=.009):
        r,c=9,25;u=np.linspace(-1,1,c);t=np.linspace(0,1,r);X=np.tile(u*w,(r,1));top=s.lipy+.0175-droop*np.abs(u)**1.7;hh=h*(1-np.abs(u)**2.5)**.5*(1-.35*np.exp(-(u/.12)**2))+.0008;Y=top-t[:,None]*hh;Z=s.front(X.ravel(),Y.ravel()).reshape(X.shape)+thick*np.sin(np.pi*np.clip(t,.0,1))[:,None]**.6*(1-np.abs(u)**3)-.001;s.strip('콧수염','hair',X,Y,Z,'head')
    def lips(s):
        U,L=[s.v[:NB][(lambda m:m>m.max()*.5)(np.linalg.norm(tgt(f'mouth/mouth-{k}lip-volume-incr'),axis=1)[:NB])] for k in('upper','lower')];s.lipy=(U[:,1].mean()+L[:,1].mean())/2;s.lipw=.024;s.lipz=np.r_[U,L][:,2].max()
    def shoes(s):
        P=[];Fc=[];U=[];Jn=[];Wg=[];M=[]
        for k in'LR':
            sg=1 if k=='L' else -1;b=s.v[:NB];m=(W[:NB,BN.index('foot'+k)]+W[:NB,BN.index('toe'+k)]+W[:NB,BN.index('shin'+k)]>.6)&(b[:,1]<.1);q=b[m];fj,tj=s.J['foot'+k],s.J['toe'+k];ax=(tj-fj)*[1,0,1];ax/=np.linalg.norm(ax);sd=np.array([ax[2],0,-ax[0]]);o=fj*[1,0,1];t=(q-o)@ax;x=(q-o)@sd;t0,t1=t.min()-.008,t.max()+.012;L=t1-t0;NS,NR=22,24;base=len(P)
            hts=np.interp(np.linspace(0,1,NS),[0,.12,.3,.42,.55,.75,.9,1],[.075,.098,.104,.09,.068,.052,.043,.022])
            for i in range(NS):
                u=i/(NS-1);tt=t0+L*u;w=(t>tt-.016)&(t<tt+.016);xs=x[w] if w.sum()>3 else x;c=(xs.max()+xs.min())/2;hw=(xs.max()-xs.min())/2+.007
                if u<.1:hw*=.62+3.8*u
                if u>.86:hw*=np.sqrt(max(.04,1-((u-.86)/.145)**2))
                for j in range(NR+1):
                    a=2*np.pi*j/NR;ca,sa=np.sin(a),-np.cos(a);yy=hts[i]*(.5+.5*np.sign(sa)*abs(sa)**.75);xx=hw*np.sign(ca)*abs(ca)**(.55 if sa<0 else .8)*(1 if sa<0 else 1-.34*max(0,sa)*(u<.5)-.12*max(0,sa));p=o+ax*tt+sd*(xx+c);p=np.array([p[0],yy+.001,p[2]]);P.append(p);U.append([u,j/NR]);tw=sm(-.02,.05,(p-tj)@ax);Jn.append([BN.index('foot'+k),BN.index('toe'+k),0,0]);Wg.append([1-tw,tw,0,0])
            for i in range(NS-1):
                for j in range(NR):a=base+i*(NR+1)+j;q4=[a,a+1,a+NR+2,a+NR+1];Fc+=[[q4[0],q4[1],q4[2]],[q4[0],q4[2],q4[3]]]
            for i,fl in((0,1),(NS-1,0)):
                r=[base+i*(NR+1)+j for j in range(NR)]
                for j in range(1,NR-1):Fc.append([r[0],r[j+1],r[j]] if fl else [r[0],r[j],r[j+1]])
        P=np.array(P);Fc=np.array(Fc);n=vnorm(P,Fc);c=np.array([[0,.04,0]]);
        nr=(NR+1)
        for a in range(0,len(P),nr):m=n[a]+n[a+NR];n[a]=n[a+NR]=m/np.linalg.norm(m)
        s.add('신발','shoe',P,n,np.array(U),np.array(Jn),np.array(Wg),Fc)
        b=s.v[:NB];s.hide|=(b[:,1]<.062)&(s.leg>.5)
    def headray(s,d):
        r0=.02;L,ir,_=s.hmesh.ray.intersects_location(np.repeat(s.C[None],len(d),0),d,multiple_hits=True);r=np.full(len(d),.09)
        for l,i in zip(L,ir):r[i]=max(r[i],np.linalg.norm(l-s.C)) if r[i]!=.09 or True else 0
        return r
    def cap(s,name,mat,edge,th,NA=72,NV=26,drop=None,strand=.0016,seed=1,az=None,smoothr=3,v0=0,noisek=1):
        az=np.linspace(-np.pi,np.pi,NA+1) if az is None else az;NA=len(az)-1;vv=np.linspace(v0,1,NV);A,Vv=np.meshgrid(az,vv);E=np.array([edge(a) for a in az])[None];ph=E*Vv;d=np.stack([np.sin(ph)*np.sin(A),np.cos(ph),np.sin(ph)*np.cos(A)],-1);r=s.headray(d.reshape(-1,3)).reshape(A.shape)
        for _ in range(smoothr):
            r2=r.copy();r2[:,1:-1]=(r[:,:-2]+2*r[:,1:-1]+r[:,2:])/4;
            if abs(az[0]+np.pi)<1e-6:r2[:,0]=r2[:,-1]=(r[:,1]+2*r[:,0]+r[:,-2])/4
            r=r2.copy();r[1:-1]=(r2[:-2]+2*r2[1:-1]+r2[2:])/4
        TH=np.array([[th(a,v) for a in az] for v in vv]);q=np.stack([np.sin(A)*3,np.cos(A)*3,Vv*.6],-1);nz=(noise3(q,6,seed)-.5)*2*strand+(noise3(q*[1,1,.4],15,seed+1)-.5)*1.2*strand;p=s.C+d*(r+TH+nz*noisek*np.clip(TH/.008,0,1)*sm(0,.12,Vv))[...,None]
        if drop is not None:
            Lr=14;Dp=np.array([drop(a) for a in az]);rows=[p];last=p[-1];out=d[-1]*[1,0,1];out/=np.maximum(np.linalg.norm(out,axis=1,keepdims=True),1e-6)
            for i in range(1,Lr+1):
                u=i/Lr;bulge=.012*np.sin(np.pi*min(1,u*1.2))-.022*u*u;y=last[:,1]-Dp*u;z=last[:,2]+out[:,2]*bulge-(.02*u);x=last[:,0]+out[:,0]*bulge*1.0;nn=(noise3(np.stack([np.sin(az)*4,np.cos(az)*4,np.full_like(az,u*.7)],-1),7,seed+3)-.5)*.008*u;rows.append(np.stack([x+out[:,0]*nn,y,z+out[:,2]*nn],-1)[None])
            p=np.concatenate(rows,0)
        nv=p.shape[0];P=p.reshape(-1,3);f=[]
        if mat=='hair' and v0==0 and not getattr(s,'edge',None):s.edge=edge
        for i in range(nv-1):
            for j in range(NA):a=i*(NA+1)+j;b=a+NA+1;f+=[[a,b,a+1],[a+1,b,b+1]]
        f=np.array(f);n=vnorm(P,f);
        if abs(az[0]+np.pi)<1e-6:
            for i in range(nv):m=n[i*(NA+1)]+n[i*(NA+1)+NA];n[i*(NA+1)]=n[i*(NA+1)+NA]=m/max(np.linalg.norm(m),1e-9)
        if v0==0:n[:NA+1]=n[:NA+1].mean(0)/np.linalg.norm(n[:NA+1].mean(0))
        uv=np.stack(np.meshgrid(np.linspace(0,1,NA+1),np.linspace(0,1,nv)),-1).reshape(-1,2);hI=BN.index('head');cI=BN.index('chest');low=sm(s.J['neck'][1]+.03,s.J['neck'][1]-.12,P[:,1])
        s.add(name,mat,P,n,uv,np.tile([hI,cI,0,0],(len(P),1)),np.stack([1-low,low,low*0,low*0],1),f);return P
    def mesh(s,name,mat,m,bone='head'):
        P=np.array(m.vertices);s.add(name,mat,P,np.array(m.vertex_normals),P[:,:2]*6,np.tile([BN.index(bone),0,0,0],(len(P),1)),np.tile([1,0,0,0],(len(P),1)),np.array(m.faces))
    def glasses(s,mat='metal',R=.0245,sq=1):
        e=s.eye;ms=[]
        for sg in(1,-1):
            a=np.linspace(0,2*np.pi,33);p=np.stack([sg*(e[0]+.002)+R*1.12*np.sign(np.cos(a))*abs(np.cos(a))**sq,e[1]-.003+R*np.sign(np.sin(a))*abs(np.sin(a))**sq,np.full(33,e[2]+s.er+.0125)-.004*np.cos(a)*sg-.0],1)
            for i in range(32):ms.append(trimesh.creation.cylinder(.0013,segment=[p[i],p[i+1]],sections=6))
            ms.append(trimesh.creation.cylinder(.0012,segment=[[sg*(e[0]+.002+R*1.12),e[1],e[2]+s.er+.008],[sg*.079,e[1]+.002,e[2]-.075]],sections=6))
        ms.append(trimesh.creation.cylinder(.0013,segment=[[-(e[0]-R*1.0),e[1]+.002,e[2]+s.er+.0145],[e[0]-R*1.0,e[1]+.002,e[2]+s.er+.0145]],sections=6));s.mesh('안경',mat,trimesh.util.concatenate(ms))
    def skin(s):
        c=s.c;tone,red=srgb(c['skin']),srgb(c.get('lip','#b5564c'));v=s.v;lm=sum(np.linalg.norm(tgt(f'mouth/mouth-{a}lip-volume-incr'),axis=1) for a in('upper','lower'));lm=(lm/lm.max())[:NB];mx,cov=raster(v,[lm,s.n,W[:NB,BN.index('head')],s.arm,s.s]);p=mx[...,:3];l=mx[...,3];nz=mx[...,6];hw=mx[...,7];arm=mx[...,8];ss=mx[...,9]
        e,r=s.eye,s.er;x=np.abs(p[...,0]);y=p[...,1]-e[1];z=p[...,2]-e[2];im=np.ones((TS,TS,3))*tone;head=(hw>.5)
        n1=noise3(p,34,2)-.5;n2=noise3(p,210,4)-.5;n3=noise3(p,620,6)-.5;im*=1+(n1*.09+n2*.07+n3*.06)[...,None]
        def mix(m,col,k=1):nonlocal im;m=np.clip(m*k,0,1)[...,None];im=im*(1-m)+np.array(col)*m
        warm=tone*np.array([1.06,.78,.74]);G=lambda dx,dy,sx,sy:np.exp(-((dx/sx)**2+(dy/sy)**2));fr=head*sm(-.03,.01,z)
        mix(fr*G(x-.042,y+.045,.022,.02),warm,.5*c.get('blush',1));mix(fr*G(x,y+.043,.016,.014),warm,.5);mix(head*sm(.07,.08,x)*sm(.05,.03,np.abs(y+.015)),warm,.4);mix(fr*G(x,y+.115,.02,.014),warm,.25)
        mix(fr*G(x-e[0],y+.004,.026,.017),tone*np.array([.8,.66,.64]),.42);mix(fr*G(x-e[0],y+.024,.02,.006),tone*np.array([.78,.66,.66]),.3+.35*c.get('age',0))
        lipm=sm(.16,.36,l)*fr;mix(lipm,red*(1+.18*n2[...,None]),c.get('lipk',.72));mix(fr*(np.abs(y-(s.lipy-e[1]))<.0016)*(x<s.lipw),red*.35,.75)
        if c.get('hairc'):
            hc=srgb(c['hairc']);st=noise3(np.stack([p[...,0]*1100+p[...,1]*300,p[...,1]*170,p[...,2]*500],-1),1,9)
            if c.get('browk',1):
                bx=(x-e[0]+.019)/.05;bc=.0235+c.get('browy',0)+.0075*np.sin(np.clip(bx,0,1)*2.2)-.004*np.clip(bx-.6,0,1)*3-c.get('frown',0)*np.clip(.5-bx,0,1)*.012;h=.0052*c.get('browk',1)*(1-.65*np.clip(bx,0,1))+.0008;mix(fr*sm(-.02,.06,bx)*sm(1.02,.86,bx)*sm(h,h*.45,np.abs(y-bc)),hc*c.get('browd',.62),.55+.5*st)
            if getattr(s,'edge',None):
                d=p-s.C;ph=np.arccos(np.clip(d[...,1]/np.linalg.norm(d,axis=-1),-1,1));az=np.arctan2(d[...,0],d[...,2]);g=np.linspace(-np.pi,np.pi,181);lim=np.interp(az,g,[s.edge(a) for a in g]);mix(head*sm(.05,-.05,ph-lim-.02+(st-.5)*.10)*(1-sm(.0725,.0765,np.abs(p[...,0]))*sm(.034,.022,y)*sm(-.135,-.12,z)),hc*.75,.95)
            bd=c.get('beard',0)
            if bd:
                L=s.lipy-e[1];ck=np.interp(x,[0,.018,.032,.05,.068,.08],[L+.004,L+.004,L+.012,L+.03,L+.052,L+.06]);j=head*sm(.007,-.009,y-ck+(st-.5)*.006)*sm(-.2,-.17,y)*sm(-.085,-.06,z)*(1-.95*sm(.1,.3,l));mu=fr*sm(.0075,.004,np.abs(y-L-.0135+.12*np.clip(x-.012,0,1)))*sm(.031,.024,x);j=np.maximum(j,mu)
                st=.35*st+.65*noise3(np.stack([p[...,0]*1500+p[...,2]*900,p[...,1]*420,p[...,2]*900],-1),1,19)
                mix(j*(.5+.8*st),hc*.6+tone*.06,bd)
        if c.get('freck'):f=noise3(p,330,12);mix(fr*G(x-.028,y+.035,.04,.022)*sm(.68,.8,f),tone*np.array([.78,.55,.42]),.75)
        if c.get('ink'):  # forearm tattoo: two clean rings and a row of flames down to the wrist
            a=np.arctan2(mx[...,5],mx[...,6]);tri=np.abs(((a/(2*np.pi)*7)%1)-.5)*2;w_=.006;edge=lambda t0,t1:sm(t0-w_,t0+w_,ss)*sm(t1+w_,t1-w_,ss)
            fl=1.40+.30*tri**1.6;m=np.maximum.reduce([edge(1.10,1.125),edge(1.155,1.25),sm(1.29,1.30,ss)*sm(fl+.012,fl-.012,ss)]);mix((arm>.5)*m*(.93+.14*n2),[.075,.095,.13],.88)
        lid=fr*sm(.0035,.0,np.abs(np.hypot((x-e[0])*.62,y+.001)-r*.62))*(np.abs(y)<.012)*(x-e[0]>-.02);mix(lid*sm(-.004,.004,y),tone*.22,c.get('lash',.5))
        from scipy.ndimage import distance_transform_edt as edt
        i=edt(~cov,return_distances=False,return_indices=True);im=im[i[0],i[1]];Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save(f'{OUT}/{IDS[s.name]}.jpg',quality=86)
    def jersey(s,sleeve=.80,off=.022,neck=.004,hem=.062,flare=.016,zipc=0):
        # Bowling jersey: cylinder coordinates, u 0 = middle of the back, .5 = front, v 0 = hem, 1 = collar.
        s.top('저지','jersey',sleeve,neck=neck,off=off,sm_=90,hem=hem,flare=flare,fold=.8);p=s.parts[-1];P=p['p'];cz=s.J['neck'][2];y0=s.J['hips'][1]-hem;y1=s.J['neck'][1]+.02
        u=np.arctan2(-P[:,0],-(P[:,2]-cz))/(2*np.pi)%1;v=np.clip((P[:,1]-y0)/(y1-y0),.006,.994);F=p['f'].copy();U=u[F];bad=np.ptp(U,axis=1)>.5;dup={};ex=[]
        for r in np.where(bad)[0]:
            for k in range(3):
                i=F[r,k]
                if u[i]<.5:
                    if i not in dup:dup[i]=len(P)+len(ex);ex.append(i)
                    F[r,k]=dup[i]
        ex=np.array(ex,int);T=lambda a:np.concatenate([a,a[ex]]);uv=np.stack([np.concatenate([u,u[ex]+1]),T(v)],1);p.update(p=T(P),n=T(p['n']),j=T(p['j']),w=T(p['w']),uv=uv,f=F)
    def cuff(s,right=True):
        b=s.v[:NB];side=(b[:,0]<0) if right else (b[:,0]>0);phi=np.where(side&(s.arm>.6),np.minimum(s.s-1.52,2.03-s.s),-1.)*.2;g_,n=s.drape(np.full(NB,.0075),6,s.arm>.3);s.shell('아대','brace',phi,g_)
    def inside(s):
        # skin inside the closed mouth: hidden from nearly every direction in front of the face
        b=s.v[:NB];o=np.zeros(NB);i=np.where((np.abs(b[:,0])<.045)&(b[:,1]>s.lipy-.05)&(b[:,1]<s.lipy+.022)&(b[:,2]>s.C[2]-.03))[0];m=trimesh.Trimesh(b,tris,process=False);h=np.zeros(len(i));D=[(x,y) for x in(-2.5,-1.2,0,1.2,2.5) for y in(-2.5,-1,0,1,2.5)]
        for x,y in D:
            k=np.array([x,y,1.]);k/=np.linalg.norm(k);h+=m.ray.intersects_any(b[i]+k*.0012+s.n[i]*.0004,np.tile(k,(len(i),1)))
        o[i]=h>=len(D)-3;return o
    def teeth(s):
        # the teeth are part of the base figure; they only show when the mouth opens
        for name,mat,grp in(('이','teeth',('helper-upper-teeth',)),):
            q=np.array([[a[0]-1 for a in f] for k in grp for f in F[k]]);ix,iv=np.unique(q,return_inverse=True);iv=iv.reshape(-1,4);f=np.concatenate([iv[:,[0,1,2]],iv[:,[0,2,3]]]);P=s.v[ix]+[0,-.0045,.001];z=len(P)
            s.add(name,mat,P,vnorm(P,f),np.zeros((z,2)),np.tile([BN.index('head'),0,0,0],(z,1)),np.tile([1,0,0,0],(z,1)),f);s.parts[-1]['ref']=(np.repeat(ix[:,None],3,1),np.tile([1.,0,0],(z,1)),1)
    def finish(s):
        s.teeth();s.skin();f=~s.hide[quads].all(1);q=quads[f];u=quv[f];key,inv=np.unique(q.ravel()*30000+u.ravel(),return_inverse=True);vi=key//30000;iq=inv.reshape(-1,4);o,x=s.skinw(vi)
        mth=s.inside()[q].min(1)>0;tr=lambda k:np.concatenate([iq[k][:,[0,1,2]],iq[k][:,[0,2,3]]])
        s.parts.insert(0,dict(name='피부',mat='skin',p=s.v[vi],n=s.n[vi],uv=VS[key%30000],j=o,w=x,f=tr(~mth)))
        um,mi=np.unique(tr(mth),return_inverse=True);p0=s.parts[0];vm=vi[um];s.parts.append(dict(name='입안',mat='mouth',ref=(np.repeat(vm[:,None],3,1),np.tile([1.,0,0],(len(um),1)),1),f=mi.reshape(-1,3),**{k:p0[k][um] for k in('p','n','uv','j','w')}))
        off=0;al=[]
        for p in s.parts:al.append(p['f']+off);off+=len(p['p'])
        P=np.concatenate([p['p'] for p in s.parts]);N=np.concatenate([p['n'] for p in s.parts]);N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);Fa=np.concatenate(al);ms=trimesh.Trimesh(P,Fa,process=False);A=ao(P,N,ms);o=0
        for p in s.parts:
            if p['mat'] =='teeth':A[o:o+len(p['p'])]=1
            o+=len(p['p'])
        head={'bones':[[b,BN.index(PAR[b]) if PAR[b] else -1,[round(float(x),5) for x in s.J[b]]] for b in BN],'eye':[round(float(x),5) for x in s.eye]+[round(float(s.er),5)],'h':float(s.v[:NB,1].max()),'nv':len(P),'nf':len(Fa),'parts':[]};o=0
        for p,a in zip(s.parts,al):head['parts'].append([p['name'],p['mat'],o,len(a)*3]);o+=len(a)*3
        # face shapes: one shared list of moving vertices, then position and normal steps for each shape
        dl=[mood(s,k) for k in MOOD];dn=[vnorm(s.v[:NB]+d[:NB],tris)-s.n for d in dl];near=None;DP=np.zeros((len(dl),len(P),3));DN=np.zeros_like(DP);o=0
        for p in s.parts:
            m=len(p['p'])
            for i,d in enumerate(dl):
                if p['name']=='피부':DP[i,o:o+m]=d[vi];DN[i,o:o+m]=dn[i][vi]
                elif 'ref' in p:ix,wr,sg=p['ref'];DP[i,o:o+m]=(d[ix]*wr[...,None]).sum(1)*[sg,1,1]
                elif p['name']=='콧수염':
                    from scipy.spatial import cKDTree
                    fb=np.where(s.v[:NB,2]>s.eye[2]-.02)[0];ds,q=cKDTree(s.v[fb]).query(p['p'],12);wq=1/(ds+.004)**2;wq/=wq.sum(1,keepdims=True);DP[i,o:o+m]=(d[fb[q]]*wq[...,None]).sum(1)
            o+=m
        mv=np.where(np.abs(DP).max((0,2))>1.5e-4)[0];sc=np.abs(DP[:,mv]).max((1,2));ns=np.abs(DN[:,mv]).max((1,2))+1e-6
        head['mood']={'n':list(MOOD),'c':len(mv),'p':[round(float(x),6) for x in sc],'q':[round(float(x),5) for x in ns]}
        lo,hi=P.min(0),P.max(0);head['lo']=lo.tolist();head['hi']=hi.tolist();uv=np.concatenate([p['uv']-np.floor(p['uv'].min(0)) for p in s.parts]);head['us']=float(max(1,uv.max()))
        w=np.concatenate([p['w'] for p in s.parts]);w=np.round(w*255).astype(int);w[:,0]+=255-w.sum(1)
        b=[((P-lo)/(hi-lo)*65535).round().astype('<u2').tobytes()];b+=[(uv/head['us']*65535).round().astype('<u2').tobytes(),Fa.astype('<u2').tobytes() if len(P)<65536 else 1/0,np.round(N*127).astype('i1').tobytes(),np.concatenate([p['j'] for p in s.parts]).astype('u1').tobytes(),w.astype('u1').tobytes(),(np.clip(A,0,1)*255).astype('u1').tobytes(),mv.astype('<u2').tobytes()]+[x for i in range(len(MOOD)) for x in(np.round(DP[i,mv]/sc[i]*127).astype('i1').tobytes(),np.round(DN[i,mv]/ns[i]*127).astype('i1').tobytes())]
        h=json.dumps(head,ensure_ascii=False).encode();h+=b' '*((4-len(h)%4)%4);open(f'{OUT}/{IDS[s.name]}.bin','wb').write(struct.pack('<I',len(h))+h+b''.join(b));print(s.name,len(P),len(Fa),round(head['h'],2),sum(map(len,b))//1024,'KB')
OUT=os.environ.get('OUT','out');os.makedirs(OUT,exist_ok=True)
IDS={'톰':'tom','제임스':'james','빅터':'victor','에마':'emma','그레이스':'grace','오토':'otto','라이언':'ryan','클로이':'chloe','맥스':'max','타일러':'tyler','소피아':'sofia','헨리':'henry','마야':'maya','레오':'leo','루시':'lucy'}
