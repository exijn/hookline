// 캐릭터: 몸 파일을 읽어 뼈대와 재질을 입힌다. 몸은 MakeHuman(CC0) 기반
import * as T from 'three';
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const wrap=(c,s=true,r=1)=>{const t=new T.CanvasTexture(c);if(s)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(r,r);t.anisotropy=8;return t};
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
let kit;function kits(){if(kit)return kit;
  const weave=wrap(canvas(64,64,(c,w,h)=>{const d=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=128+60*Math.sin(x*Math.PI/4)*Math.sin(y*Math.PI/4)+(rnd()-.5)*50,i=(y*w+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}c.putImageData(d,0,0)}),false,60);
  const strand=wrap(canvas(1024,64,(c,w,h)=>{c.fillStyle='#b8b8b8';c.fillRect(0,0,w,h);for(let i=0;i<1500;i++){const v=rnd();c.fillStyle=v>.5?`rgba(255,255,255,${.04+rnd()*.16})`:`rgba(0,0,0,${.05+rnd()*.25})`;c.fillRect(rnd()*w,0,.6+rnd()*2,h)}}),true,1);strand.repeat.set(3,1);
  const strandB=strand.clone();strandB.colorSpace=T.NoColorSpace;strandB.needsUpdate=true;
  const rib=wrap(canvas(64,16,(c,w,h)=>{for(let x=0;x<w;x++){const v=128+110*Math.sin(x/w*Math.PI*8);c.fillStyle=`rgb(${v},${v},${v})`;c.fillRect(x,0,1,h)}}),false,1);rib.repeat.set(16,1);
  const plaid=wrap(canvas(256,256,(c,w,h)=>{c.fillStyle='#b7c2cf';c.fillRect(0,0,w,h);for(const[p,s,k]of[[20,56,'#274f8f99'],[100,16,'#ffffffaa'],[140,56,'#274f8f99'],[222,10,'#c43a2ecc']]){c.fillStyle=k;c.fillRect(p,0,s,h);c.fillRect(0,p,w,s)}}),true,13);
  const floral=wrap(canvas(512,512,(c,w,h)=>{c.fillStyle='#13777a';c.fillRect(0,0,w,h);for(let i=0;i<46;i++){const x=rnd()*w,y=rnd()*h,a=rnd()*6,r=18+rnd()*26,f=i%2;for(const ox of[-w,0,w])for(const oy of[-h,0,h]){c.save();c.translate(x+ox,y+oy);c.rotate(a);if(f){c.fillStyle=['#e8a13a','#e0483a','#f3e3c0'][i%3];for(let k=0;k<5;k++){c.rotate(Math.PI*.4);c.beginPath();c.ellipse(0,-r*.55,r*.3,r*.55,0,0,7);c.fill()}c.fillStyle='#fff2c0';c.beginPath();c.arc(0,0,r*.16,0,7);c.fill()}else{c.fillStyle='#0b5257';for(let k=-3;k<4;k++){c.save();c.rotate(k*.35);c.beginPath();c.ellipse(0,-r,r*.13,r,0,0,7);c.fill();c.restore()}}c.restore()}}}),true,7);
  const shoe=c0=>wrap(canvas(256,256,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle=c0;for(const y of[0,.86])c.fillRect(0,h*y,w,h*.14);c.fillStyle='#0006';for(const y of[.145,.85])c.fillRect(0,h*y,w,2);for(let i=0;i<5;i++){c.fillStyle='#0005';c.fillRect(w*(.40+i*.045)+3,h*.4,4,h*.2);c.fillStyle='#f4f1ea';c.fillRect(w*(.40+i*.045),h*.4,5,h*.2)}c.fillStyle='#0003';c.fillRect(w*.7,h*.14,2,h*.72)}),true,1);
  return kit={shoe,weave,strand,strandB,rib,plaid,floral}}
const HAIR={max:'#2e2521',james:'#5f3d26',tom:'#6e4a30',victor:'#40312a',emma:'#d9b06a',grace:'#a84a22',otto:'#e6e3dc',ryan:'#dcb86f',chloe:'#2a201c',tyler:'#70492b',sofia:'#7a4526',henry:'#66402a',maya:'#14100d',leo:'#a9a7a2',lucy:'#120d0c'};
const PANT={tom:'#23262d',james:'#2a2d35',victor:'#1c1e23',emma:'#2b3040',grace:'#23262d',otto:'#4b4238',ryan:'#1f2733',chloe:'#1b1a22',max:'#1c1e23',tyler:'#33363d',sofia:'#e9e5da',henry:'#beab85',maya:'#1a2a52',leo:'#4a3222',lucy:'#151519'},SHOE={tom:'#e9e9ea',james:'#5b2f1c',victor:'#17181b',emma:'#e8ebf0',grace:'#efe7dc',otto:'#4a2a1a',ryan:'#25b7ae',chloe:'#6b2fb3',max:'#17181b',tyler:'#df7426',sofia:'#ff6f55',henry:'#3a2e22',maya:'#e2a23f',leo:'#3c2c1c',lucy:'#e85d97'};
// Everything written inside the bowling alley is English; menus stay Korean.
export const NAME={tom:'TOM',james:'JAMES',victor:'VICTOR',emma:'EMMA',grace:'GRACE',otto:'OTTO',ryan:'RYAN',chloe:'CHLOE',max:'MAX',tyler:'TYLER',sofia:'SOFIA',henry:'HENRY',maya:'MAYA',leo:'LEO',lucy:'LUCY'};
// Bowling jerseys, drawn here so they cost no download. Canvas 1024 x 512: x 0 and 1024 = middle of the back, 512 = front, y 0 = collar, 512 = hem.
const jersey=(id,tint)=>wrap(canvas(1024,512,(c,W,H)=>{const f=k=>{const v=tint(k);return v.isColor?'#'+v.getHexString():v},bg=k=>{c.fillStyle=f(k);c.fillRect(0,0,W,H)},poly=(k,...p)=>{c.fillStyle=f(k);for(const o of[-W,0,W]){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x+o,y):c.moveTo(x+o,y));c.fill()}},both=(k,...p)=>{poly(k,...p);poly(k,...p.map(([x,y])=>[1024-x,y]))},grad=(y0,y1,a,b)=>{const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,f(a));g.addColorStop(1,f(b));c.fillStyle=g;c.fillRect(0,y0,W,y1-y0)};
  const D={
    tom(){bg('#1c2f5c');both('#c32b2b',[232,0],[280,0],[280,512],[232,512]);both('#e9e6df',[224,0],[232,0],[232,512],[224,512]);both('#e9e6df',[280,0],[288,0],[288,512],[280,512])},
    james(){bg('#e4e1da');both('#7c1f33',[0,0],[512,0],[512,60],[256,170],[0,215]);both('#c9a24a',[0,215],[256,170],[512,60],[512,72],[256,184],[0,229]);both('#7c1f33',[0,470],[512,470],[512,512],[0,512])},
    victor(){bg('#1a1b20');both('#c22a24',[512,180],[256,300],[0,200],[0,262],[256,372],[512,246]);both('#e9e6df',[512,262],[256,388],[0,276],[0,286],[256,400],[512,274])},
    emma(){bg('#e8ebf0');both('#2f6fd0',[512,512],[512,330],[256,210],[200,512]);both('#7fb2ee',[256,210],[512,330],[512,300],[256,176]);both('#2f6fd0',[0,512],[0,380],[200,300],[200,512])},
    grace(){bg('#177a48');for(let i=0;i<5;i++)poly(i%2?'#0f5a35':'#35a869',[70+i*200,512],[170+i*200,512],[290+i*200,0],[250+i*200,0]);poly('#f2efe6',[0,484],[1024,484],[1024,496],[0,496])},
    otto(){bg('#8a2f2a');poly('#eadfc4',[380,0],[644,0],[644,512],[380,512]);poly('#eadfc4',[-130,0],[130,0],[130,512],[-130,512]);both('#d9a441',[372,0],[380,0],[380,512],[372,512]);both('#d9a441',[130,0],[138,0],[138,512],[130,512]);for(let y=60;y<500;y+=84){c.fillStyle='#8a2f2a';c.beginPath();c.arc(512,y,7,0,7);c.fill()}},
    ryan(){grad(0,512,'#25b7ae','#123f63');for(let k=0;k<3;k++){c.strokeStyle=k%2?'#ffffff88':'#bdf3ea77';c.lineWidth=10-k*2;c.beginPath();for(let x=0;x<=W;x+=8)c.lineTo(x,330+k*42+Math.sin(x/W*Math.PI*8+k)*20);c.stroke()}},
    chloe(){bg('#221c2e');poly('#6b2fb3',[512,0],[1024,0],[1024,512],[512,512]);poly('#e6c84f',[506,0],[518,0],[518,512],[506,512]);poly('#e6c84f',[-6,0],[6,0],[6,512],[-6,512])},
    max(){bg('#17171a');for(const[k,h,o]of[['#8f1d12',210,0],['#e0531c',160,18],['#f7b733',98,34]]){c.fillStyle=f(k);c.beginPath();c.moveTo(0,H);for(let i=0;i<=16;i++){const x=i*64,t=h*(.72+.28*Math.sin(i%16*2.4+1));c.quadraticCurveTo(x-44,H-t*.35,x-22+o*.2,H-t);c.quadraticCurveTo(x-20,H-t*.42,x,H-t*.22)}c.lineTo(W,H);c.fill()}},
    tyler(){bg('#6d727b');both('#df7426',[0,0],[512,0],[512,170],[256,250],[0,190]);both('#f1ede4',[0,190],[256,250],[512,170],[512,182],[256,263],[0,203]);poly('#2b2d33',[506,0],[518,0],[518,512],[506,512])},
    sofia(){bg('#f2ede4');both('#ff6f55',[512,150],[256,270],[0,170],[0,240],[256,340],[512,220]);both('#ffffff',[512,220],[256,340],[0,240],[0,250],[256,350],[512,230])},
    henry(){bg('#6fb8e0');const flower=(fx,fy)=>{for(let k=0;k<5;k++){const a=k/5*Math.PI*2;c.fillStyle='#fff';c.beginPath();c.ellipse(fx+Math.cos(a)*14,fy+Math.sin(a)*14,9,6,a,0,7);c.fill()}c.fillStyle='#ffe58a';c.beginPath();c.arc(fx,fy,5,0,7);c.fill()};for(let gy=40;gy<H;gy+=96)for(let gx=(Math.round(gy/96)%2?48:0);gx<1024;gx+=96)flower(gx,gy)},
    // Three sharp-tipped bolts (not a tight repeating zigzag stripe): a flat angled top, one long
    // diagonal stroke, a single notch kicked out to the side, then a long diagonal back down to a
    // single pointed tip - the silhouette that reads as "lightning", not a wave.
    maya(){bg('#e2a23f');for(let i=0;i<3;i++){const x=i*341+90;poly('#15224a',[x+46,0],[x+6,0],[x+34,215],[x+70,215],[x-6,512],[x+22,290],[x-14,290])}},
    leo(){bg('#eadfc4');for(let gy=-70;gy<582;gy+=140)for(let gi=0;gi<7;gi++){const gx=gi*150+(((gy+70)/140)%2?75:0);poly('#6b4226',[gx,gy],[gx+58,gy+70],[gx,gy+140],[gx-58,gy+70])}},
    lucy(){for(let gy=0;gy<512;gy+=64)for(let gx=0;gx<1024;gx+=64){poly(((Math.round(gx/64)+Math.round(gy/64))%2)?'#e85d97':'#15151a',[gx,gy],[gx+64,gy],[gx+64,gy+64],[gx,gy+64])}}};D[id]();
  // name across the back, as on real bowling jerseys; dark or light by the cloth under it
  const p=c.getImageData(20,150,1,1).data,dark=p[0]*.3+p[1]*.6+p[2]*.1<140;c.font=`900 68px "Black Han Sans","Noto Sans KR","Malgun Gothic",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';for(const x of[0,W]){c.save();c.translate(x,150);c.scale(1.25,1);c.strokeStyle=dark?'#0008':'#fff8';c.lineWidth=8;c.strokeText(NAME[id],0,0);c.fillStyle=dark?'#fff':'#1b2130';c.fillText(NAME[id],0,0);c.restore()}
}));
const TRIM={tom:'#c32b2b',james:'#7c1f33',victor:'#c22a24',emma:'#2f6fd0',grace:'#0f5a35',otto:'#eadfc4',ryan:'#123f63',chloe:'#221c2e',max:'#e0531c',tyler:'#2b2d33',sofia:'#ff6f55',henry:'#6fb8e0',maya:'#15224a',leo:'#6b4226',lucy:'#15151a'};
// Hair, brows, lashes, beards (hair:, fine:) and shoes (kick:) use one grey picture each, tinted here.
const wearTex={};const wearMap=k=>wearTex[k]??=new T.TextureLoader().loadAsync(`char/wear/${k}.webp`).then(t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t});
function worn(id,kind,map,edge){
  if(kind==='kick')return new T.MeshStandardMaterial({color:SHOE[id],map,roughness:.5,vertexColors:true,envMapIntensity:.7,side:T.DoubleSide});
  const c=new T.Color(HAIR[id]);if(kind==='fine')c.multiplyScalar(id==='otto'?.8:.5);
  return new T.MeshPhysicalMaterial({color:c,map,bumpMap:kind==='hair'?map:null,bumpScale:1.5,roughness:.62,vertexColors:kind!=='fine',side:T.DoubleSide,envMapIntensity:.6,specularIntensity:.5,...(edge?{transparent:true,depthWrite:false,alphaTest:.03}:{alphaTest:.55})});
}
function material(id,m,alt){const K=kits(),S=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.86,vertexColors:true,bumpMap:K.weave,bumpScale:.5,envMapIntensity:.7,...o});const tint=alt?(c=>{const k=new T.Color(c),h={};k.getHSL(h);return k.setHSL((h.h+.42)%1,h.s,h.l)}):c=>c;
  switch(m){
    case'hair':return new T.MeshPhysicalMaterial({color:HAIR[id],map:K.strand,bumpMap:K.strandB,bumpScale:1.2,roughness:.55,vertexColors:true,side:T.DoubleSide,envMapIntensity:.5,specularIntensity:.45});
    case'jersey':return S('#d8d8d8',{map:jersey(id,tint),roughness:.72,bumpScale:.25,side:T.DoubleSide});case'jcollar':return S(tint(TRIM[id]),{side:T.DoubleSide});case'brace':return S('#22252c',{roughness:.6});
    case'leather':return S(tint('#1d1712'),{roughness:.52,bumpScale:.35,envMapIntensity:.9,side:T.DoubleSide});
    case'white':return S('#b4b2ae');case'shirt':return S('#b4b2ad',{roughness:.85});case'vest':return S(tint('#0f5a4d'));case'brown':return S(tint('#5f3a22'));case'polo':return S(tint('#39424f'));case'black':return S(tint('#14161b'),{bumpMap:K.rib,bumpScale:1});
    case'yellow':return S(tint('#e2a23f'),{roughness:.7});case'hoodie':return S(tint('#d9702a'),{roughness:.95});case'track':return S(tint('#5a2f9c'),{roughness:.5,envMapIntensity:1});case'plaid':return S('#c9c9c9',{map:K.plaid});case'floral':return S('#fff',{map:K.floral,roughness:.65});
    case'denim':return S('#2e476f',{bumpScale:.9});case'khaki':return S('#8d7858');case'pants':return S(PANT[id]||'#2b2f38');
    case'shoe':return S(SHOE[id],{roughness:.42,bumpScale:0,map:K.shoe(id==='otto'||id==='james'?'#2a1a12':'#c9c4ba'),side:T.DoubleSide});case'cap':return S(tint('#c22d22'));case'capb':return S(tint('#8f1d16'),{side:T.DoubleSide});case'beanie':return S(tint('#2a5fc4'),{bumpMap:K.rib,bumpScale:3});
    case'mouth':return new T.MeshBasicMaterial({color:'#1d0808',side:T.DoubleSide});case'teeth':return new T.MeshStandardMaterial({color:'#d9d2c4',roughness:.35,vertexColors:true});
    case'tie':return S(tint('#a3202a'),{roughness:.45});case'gold':return new T.MeshStandardMaterial({color:'#d9a441',metalness:1,roughness:.25});case'black2':return new T.MeshStandardMaterial({color:'#0e0f12',roughness:.3});
    case'band':return new T.MeshStandardMaterial({color:'#f3cf3f',roughness:.6});
    default:return S('#888')}}
const eyeTex=c=>wrap(canvas(256,256,(x,w)=>{x.fillStyle='#c9bfb5';x.fillRect(0,0,w,w);const g=x.createRadialGradient(128,128,20,128,128,128);g.addColorStop(0,'#fff0');g.addColorStop(1,'#c78f8666');x.fillStyle=g;x.fillRect(0,0,w,w);x.fillStyle='#1a1512';x.beginPath();x.arc(128,128,66,0,7);x.fill();for(let i=0;i<150;i++){const a=rnd()*6.28;x.strokeStyle=new T.Color(c).multiplyScalar(.5+rnd()*.9).getStyle();x.lineWidth=2;x.beginPath();x.moveTo(128+Math.cos(a)*22,128+Math.sin(a)*22);x.lineTo(128+Math.cos(a)*62,128+Math.sin(a)*62);x.stroke()}x.fillStyle='#050404';x.beginPath();x.arc(128,128,25,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(146,107,7,0,7);x.fill()}));
const EYES={max:'#4a6a7a',james:'#5a7a4a',tom:'#4a78a0',victor:'#6a7a8a',emma:'#4f86b0',grace:'#4f8a5a',otto:'#5a7f9a',ryan:'#3f8aa8',chloe:'#5a3a20',tyler:'#6a4a2a',sofia:'#5a8a9a',henry:'#6a5a3a',maya:'#3a2a1a',leo:'#7a8a8a',lucy:'#3a2a20'};
const cache={};let shadeGeo,shadeTex;
async function load(id){return cache[id]??=(async()=>{const[b,j]=await Promise.all([fetch(`char/${id}.json`).then(r=>{if(!r.ok)throw Error(id);return r.json()}).then(([d])=>{const t=atob(d),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a.buffer}),new T.TextureLoader().loadAsync(`char/${id}.jpg`)]);
  const n=new DataView(b).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));let o=4+n;const take=(C,k)=>{const a=new C(b.slice(o,o+k*C.BYTES_PER_ELEMENT));o+=k*C.BYTES_PER_ELEMENT;return a};
  const N=H.nv,p=take(Uint16Array,N*3),u=take(Uint16Array,N*2),f=take(Uint16Array,H.nf*3),nn=take(Int8Array,N*3),jj=take(Uint8Array,N*4),ww=take(Uint8Array,N*4),ao=take(Uint8Array,N),mo=H.mood;const mv=mo?take(Uint16Array,mo.c):null,steps=mo?mo.n.map(()=>[take(Int8Array,mo.c*3),take(Int8Array,mo.c*3)]):[];
  const P=new Float32Array(N*3),U=new Float32Array(N*2),C=new Float32Array(N*3);for(let i=0;i<N;i++){for(let k=0;k<3;k++){P[i*3+k]=H.lo[k]+p[i*3+k]/65535*(H.hi[k]-H.lo[k]);C[i*3+k]=Math.pow(ao[i]/255,1.25)*.9+.1}U[i*2]=u[i*2]/65535*H.us;U[i*2+1]=u[i*2+1]/65535*H.us}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(nn,3,true));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setAttribute('color',new T.BufferAttribute(C,3));g.setAttribute('skinIndex',new T.BufferAttribute(jj,4));g.setAttribute('skinWeight',new T.BufferAttribute(ww,4,true));g.setIndex(new T.BufferAttribute(f,1));if(mo){ // face shapes, see mood() in tools/characters/gen.py
    const full=(d,k)=>{const a=new Float32Array(N*3);for(let i=0;i<mo.c;i++)for(let c=0;c<3;c++)a[mv[i]*3+c]=d[i*3+c]/127*k;return new T.BufferAttribute(a,3)};
    g.morphTargetsRelative=true;g.morphAttributes.position=steps.map((d,i)=>full(d[0],mo.p[i]));g.morphAttributes.normal=steps.map((d,i)=>full(d[1],mo.q[i]));mo.n.forEach((n,i)=>{g.morphAttributes.position[i].name=n})}
  H.parts=H.parts.flatMap(q=>{const[k,f]=q[1].split(':');return k==='hair'&&f?[q,[q[0],q[1]+':edge',q[2],q[3]]]:[q]});H.parts.forEach((q,i)=>g.addGroup(q[2],q[3],i));
  const maps={};await Promise.all(H.parts.map(async q=>{const k=q[1].split(':')[1];if(k)maps[k]=await wearMap(k)}));
  j.colorSpace=T.SRGBColorSpace;j.anisotropy=8;return{H,g,j,maps}})().catch(error=>{delete cache[id];throw error})}
export async function person(id,alt=false){
  // Draw jersey names after the local title font is ready; a missing font never blocks play.
  if(document.fonts?.load) await Promise.race([document.fonts.load('900 72px "Black Han Sans"').catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1500))]);
  const{H,g,j,maps}=await load(id),bones={},list=[];const root=new T.Group();
  for(const[n,p,x]of H.bones){const b=new T.Bone();b.name=n;b.userData.r=new T.Vector3(...x);bones[n]=b;list.push(b);if(p<0){b.position.copy(b.userData.r);root.add(b)}else{b.position.copy(b.userData.r).sub(list[p].userData.r);list[p].add(b)}}
  const skin=new T.MeshPhysicalMaterial({map:j,roughness:.52,vertexColors:true,sheen:.35,sheenRoughness:.5,sheenColor:new T.Color('#ff7a5a').multiplyScalar(.35),specularIntensity:.55,envMapIntensity:.75});
  const mats=H.parts.map(q=>{const[k,f,e]=q[1].split(':');return k==='skin'?skin:f?worn(id,k,maps[f],e||k==='fine'):material(id,k,alt)});const m=new T.SkinnedMesh(g,mats);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;root.add(m);root.updateMatrixWorld(true);m.bind(new T.Skeleton(list));
  const et=eyeTex(EYES[id]),em=new T.MeshPhysicalMaterial({map:et,roughness:.12,clearcoat:1,envMapIntensity:.8});const eg=new T.SphereGeometry(H.eye[3]*.985,28,20).rotateY(-Math.PI/2);et.repeat.set(2.5,1.25*1.0);et.offset.set(-.75,-.125);
  const eyes=[];for(const s of[1,-1]){const e=new T.Mesh(eg,em);eyes.push(e);e.position.set(s*H.eye[0],H.eye[1],H.eye[2]).sub(bones.head.userData.r);bones.head.add(e)}
  // Soft contact shadow: one patch under each shoe that fades as the foot leaves the floor, one wide patch under the body.
  const marks=[.30,.30,1.05].map((w,i)=>{const q=new T.Mesh(shadeGeo??=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:shadeTex??=wrap(canvas(128,128,c=>{const g=c.createRadialGradient(64,64,2,64,64,63);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.35,'rgba(0,0,0,.92)');g.addColorStop(.65,'rgba(0,0,0,.45)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,128,128)}),false),transparent:true,depthWrite:false}));q.scale.set(w,1,i<2?.52:.85);q.renderOrder=1;root.add(q);return q});
  const shade=(wp,rest)=>{['L','R'].forEach((s,i)=>{const a=wp['foot'+s],b=wp['toe'+s],q=marks[i],up=Math.max(0,a.y-rest);q.position.set((a.x+b.x)/2,.0045,(a.z+b.z)/2);q.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);q.material.opacity=.95*Math.max(0,1-up/.16)});const q=marks[2];q.position.set((marks[0].position.x+marks[1].position.x)/2,.0035,(marks[0].position.z+marks[1].position.z)/2);q.scale.z=.85+Math.abs(marks[0].position.z-marks[1].position.z)*.8;q.material.opacity=.8};
  // face({smile: .8, blink: 1}): anything not named goes back to rest
  const names=H.mood?.n||[];const face=o=>names.forEach((n,i)=>{m.morphTargetInfluences[i]=o[n]||0});
  return{root,bones,H,shade,mesh:m,h:H.h,eyes,face}}
