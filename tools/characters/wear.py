# Real hair, brows, lashes, beards and shoes: MakeHuman CC0 packs fitted to each bowler.
# Env AS_DATA = folder with the unpacked packs (sys/ and beard/).
from gen import *
import gen
AS=os.environ.get('AS_DATA','as')+'/'
FILES={'short01':'sys/hair/short01/short01','short02':'sys/hair/short02/short02','short03':'sys/hair/short03/short03','short04':'sys/hair/short04/short04','bob01':'sys/hair/bob01/bob01','bob02':'sys/hair/bob02/bob02','pony':'sys/hair/ponytail01/ponytail01','afro':'sys/hair/afro01/afro01','braid':'sys/hair/braid01/braid01',
 'full':'beard/clothes/grinsegold_beard_sigmund_wip/grinsegold_beard_sigmund_wip','tache':'beard/clothes/rehmanpolanski_moustache_viking/rehmanpolanski_moustache_viking','scruffy':'beard/clothes/wdg_scruffy_beard/wdg_scruffy_beard',**{f'brow{i}':f'sys/eyebrows/eyebrow{i:03d}/eyebrow{i:03d}' for i in range(1,13)},**{f'lash{i}':f'sys/eyelashes/eyelashes{i:02d}/eyelashes{i:02d}' for i in range(1,5)},**{f'shoes{i}':f'sys/clothes/shoes{i:02d}/shoes{i:02d}' for i in range(1,7)}}
_k={}
def asset(k):
    if k in _k:return _k[k]
    f=AS+FILES[k]+'.mhclo';sc={};ref=[];on=False;obj=None
    for l in open(f,encoding='utf8',errors='ignore'):
        p=l.split()
        if not p or p[0][0]=='#':continue
        if p[0] in('x_scale','y_scale','z_scale'):sc[p[0][0]]=(int(p[1]),int(p[2]),float(p[3]))
        elif p[0]=='obj_file':obj=p[1]
        elif p[0]=='verts':on=True
        elif on and p[0].lstrip('-').isdigit():
            if len(p)>=9:ref.append([*map(int,p[:3]),*map(float,p[3:9])])
            elif len(p)==1:ref.append([int(p[0])]*3+[1,0,0,0,0,0])
        elif p[0]=='delete_verts':break
    t=[];fc=[];nv=0
    for l in open(os.path.join(os.path.dirname(f),obj)):
        p=l.split()
        if not p:continue
        if p[0]=='v':nv+=1
        elif p[0]=='vt':t.append([float(x) for x in p[1:3]])
        elif p[0]=='f':fc.append([[int(a) for a in q.split('/')[:2]] for q in p[1:]])
    r=np.array(ref);assert len(r)==nv,(k,len(r),nv)
    _k[k]=(sc,r,np.array(t),fc);return _k[k]
def wear(s,name,k,mat,bone='head',fix=None,keep=None,flip=False,low=False,normals=None):
    sc,r,vt,fc=asset(k);ix=r[:,:3].astype(int);v=s.v
    S=np.array([abs(v[sc[a][0]][i]-v[sc[a][1]][i])/sc[a][2] if a in sc else .1 for i,a in enumerate('xyz')])
    p=(v[ix]*r[:,3:6,None]).sum(1)+r[:,6:9]*S
    if flip:p=p*[-1,1,1]
    if fix is not None:p=fix(p)
    tri=[];key={};vi=[];ui=[]
    for q in fc:
        if keep is not None and not keep(p[[a[0]-1 for a in q]].mean(0)):continue
        c=[]
        for a,b in q:
            if (a,b) not in key:key[a,b]=len(vi);vi.append(a-1);ui.append(b-1)
            c.append(key[a,b])
        for i in range(1,len(c)-1):tri.append([c[0],c[i],c[i+1]] if not flip else [c[0],c[i+1],c[i]])
    vi=np.array(vi);tri=np.array(tri);P=p[vi];n0=vnorm(p,vi[tri])[vi]
    if normals is not None:n0=n0*(1-normals)+normals*(lambda d:d/np.linalg.norm(d,axis=1,keepdims=True))(P-s.C)
    if bone:
        lw=sm(s.J['neck'][1]+.03,s.J['neck'][1]-.12,P[:,1])*(1 if low else 0);j=np.tile([BN.index(bone),BN.index('chest'),0,0],(len(P),1));w=np.stack([1-lw,lw,lw*0,lw*0],1)
    else:
        w0=(W[ix]*np.abs(r[:,3:6,None])).sum(1)[vi];j=np.argsort(-w0,1)[:,:4];w=np.take_along_axis(w0,j,1);w=w/w.sum(1,keepdims=True)
    s.add(name,mat,P,n0,np.clip(vt[ui],.0005,.9995),j,w,tri)
    if mat[:4]=='fine' or k in('full','tache','scruffy'):s.parts[-1]['ref']=(ix[vi],r[vi][:,3:6],-1 if flip else 1)
    return P
def face(s,brow,lash=1,mat='brow'):
    s.c['browk']=0;s.c['lash']=.15
    wear(s,'눈썹',f'brow{brow}',f'fine:brow{brow}',fix=lambda p:p+[0,0,.0006]);wear(s,'속눈썹',f'lash{lash}',f'fine:lash{lash}')
def fringe(s,y=.05,k=.3,w=.07):
    # lift the front hair off the eyes
    def f(p):
        t=sm(-.05,-.02,p[:,2]-s.eye[2]+.02)*sm(w+.015,w,np.abs(p[:,0]));yt=s.eye[1]+y;q=p.copy();n=np.where(p[:,1]<yt,yt-(yt-p[:,1])*k,p[:,1]);q[:,1]=p[:,1]*(1-t)+n*t;return q
    return f
def braid(s):
    # shorter braid, so the name on the back stays readable
    g=fringe(s,.045,.45);n=s.J['neck'][1]+.03
    def f(p):
        q=g(p);q[:,1]=np.where(q[:,1]<n,n-(n-q[:,1])*.33,q[:,1]);return q
    return f
def ring(s):
    # hair left only around the sides and the back; its upper edge lies down on the skin
    top=s.eye[1]+.05
    def f(p):
        t=sm(top-.035,top+.012,p[:,1])[:,None];d=p-s.C;return s.C+d*(1-.13*t)
    return dict(fix=f,keep=lambda c:c[1]<top+.02 and c[2]<s.eye[2]-.085 and (abs(c[0])<.083 or c[2]<s.eye[2]-.115))
def shoes(s,k=5):
    def fix(p):
        lo=p[:,1].min();q=p.copy();t=np.clip((p[:,1]-lo)/(.05-lo),0,1);q[:,1]=np.where(p[:,1]<.05,.001+t*.049,p[:,1]);return q
    wear(s,'신발',f'shoes{k}',f'kick:shoes{k}',bone=None,fix=fix,keep=lambda c:c[1]<.12);b=s.v[:NB];s.hide|=(b[:,1]<.11)&(s.leg>.5)
def textures(out):
    os.makedirs(out,exist_ok=True)
    used=os.environ.get('TEX','').split(',') if os.environ.get('TEX') else [k for k in FILES]
    from scipy.ndimage import distance_transform_edt as edt
    for k in used:
        d=os.path.dirname(AS+FILES[k]);im=None
        for f in os.listdir(d):
            if f.endswith('.mhmat'):
                for l in open(d+'/'+f):
                    p=l.split()
                    if p and p[0]=='diffuseTexture':im=p[1]
        m=Image.open(d+'/'+os.path.basename(im)).convert('RGBA');fine=k[:4] in('brow','lash');sz=256 if fine else 1024 if k[:5]!='shoes' else 512
        a=np.asarray(m.resize((sz,sz),Image.LANCZOS)).astype(float)/255;L=a[...,:3]@[.3,.59,.11];A=a[...,3]
        if k[:5]=='shoes':A=np.ones_like(A);L=np.clip(L*1.12,0,1)
        else:
            i=edt(A<.6,return_distances=False,return_indices=True);L=L[i[0],i[1]];md=max(np.median(L[A>.6]),.02);L=np.clip(.7*(np.maximum(L,.002)/md)**.5,.62 if k=='bob02' else .42,1)
        Image.fromarray((np.dstack([L,L,L,A])*255).round().astype(np.uint8)).convert('RGBA' if k[:5]!='shoes' else 'RGB').save(f'{out}/{k}.webp',quality=78,method=6)
if __name__=='__main__':textures(sys.argv[1])
