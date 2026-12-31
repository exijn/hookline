// 볼링장, 레인 반사, 공, 핀의 모습
import * as T from 'three';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {IN,FT,RB,LANE,HALF,CG,END,PROFILE,SPOTS} from '../../shared/physics.js';
import {ballFiles} from './ball-icon.js';
export const PITCH=1.86,GUT=9.3*IN,MIRROR_LAYER=2;
const rnd=(()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647})();
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const tex=(c,srgb=true)=>{const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=16;return t};
const M=(o)=>new T.MeshStandardMaterial(o);
const box=(w,h,d,m,x,y,z,g)=>{const b=new T.Mesh(new T.BoxGeometry(w,h,d),m);b.position.set(x,y,z);g.add(b);return b};
// 나뭇결: 39개 보드마다 색을 달리하고 가는 결을 길게 긋는다
function wood(ctx,w,h,boards,base,joint){for(let b=0;b<boards;b++){const x0=b*w/boards,bw=w/boards;let y=-rnd()*joint;while(y<h){const L=joint*(.7+rnd()*.6),l=base[2]+(rnd()-.5)*9,hu=base[0]+(rnd()-.5)*5;ctx.fillStyle=`hsl(${hu} ${base[1]+(rnd()-.5)*8}% ${l}%)`;ctx.fillRect(x0,y,bw+1,L);
    for(let k=0;k<bw*1.1;k++){const x=x0+rnd()*bw,yy=y+rnd()*L*.7,ln=L*(.1+rnd()*.5);ctx.fillStyle=`hsla(${hu-6} 55% ${l-14-rnd()*12}% / ${.05+rnd()*.13})`;ctx.fillRect(x,Math.max(y,yy),.7+rnd()*1.3,ln)}
    ctx.fillStyle='#2a140840';ctx.fillRect(x0,y,bw,1.5);y+=L}ctx.fillStyle='#2a14084a';ctx.fillRect(x0,0,1,h)}}
export function build(renderer){
  const S=new T.Scene();S.background=new T.Color(0x030509);S.fog=new T.Fog(0x05080f,16,46);RectAreaLightUniformsLib.init();
  // 반사용 환경: 천장 조명과 색 벽만 있는 작은 방
  {const E=new T.Scene();const em=(c,i,w,h,d,x,y,z)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i)}));m.position.set(x,y,z);E.add(m)};
   E.add(new T.Mesh(new T.BoxGeometry(24,9,24),new T.MeshBasicMaterial({color:0x0b0f18,side:T.BackSide})));
   for(let i=-2;i<=2;i++)em(0xfff0dc,13,.35,.1,8,i*3.2,4.2,-2);em(0xe23a2e,3,.1,1.2,14,-11.5,1,0);em(0x2f6fde,4,.1,1.2,14,11.5,1,0);em(0xffd9a0,5,10,1.2,.1,0,1.6,-11.5);em(0x9a6a3a,.55,22,.1,22,0,-4.3,0);
   const P=new T.PMREMGenerator(renderer);S.environment=P.fromScene(E,.02).texture;S.environmentIntensity=.34}
  const world=new T.Group();S.add(world);const ground=[],lanes=[];
  const mirrored=o=>{o.layers.enable(MIRROR_LAYER);return o};
  // 바닥 반사
  const RT=new T.WebGLRenderTarget(1024,512,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,samples:0});
  const U={tRefl:{value:RT.texture},mRefl:{value:new T.Matrix4()},kRefl:{value:1}};
  const glossy=(m,gloss,boards)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,{gloss:{value:gloss},boards:{value:boards}});
    s.vertexShader='uniform mat4 mRefl;varying vec4 vR;varying vec3 vP;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 wpR=modelMatrix*vec4(transformed,1.);vP=wpR.xyz;vR=mRefl*wpR;');
    s.fragmentShader=`uniform sampler2D tRefl;uniform float gloss,kRefl,boards;varying vec4 vR;varying vec3 vP;
float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
`+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{vec2 uv=vR.xy/vR.w;vec3 V=normalize(cameraPosition-vP);float nv=max(V.y,.0);float bd=floor(vP.x/${(41.5*IN/39).toFixed(5)}+200.);
 vec2 wob=vec2(hh(vec2(bd,1.))-.5,(hh(vec2(bd,2.))-.5)*1.6+sin(vP.z*2.1+bd)*.25)*.0045*boards;float j=hh(gl_FragCoord.xy)-.5;
 vec3 acc=vec3(0.);for(int i=0;i<7;i++){float k=(float(i)-3.+j)/3.;acc+=textureLod(tRefl,uv+wob+vec2(k*.0016*(1.-gloss)*2.,k*.021*(1.25-gloss)),1.+3.2*(1.-gloss)).rgb;}acc/=7.;
 float F=.045+.955*pow(1.-nv,5.);totalEmissiveRadiance+=min(acc,vec3(6.))*min(F*1.15,.72)*gloss*kRefl;}`)};
    m.customProgramCacheKey=()=>'gl'+gloss+boards;return m};
  // 레인
  const laneTex=tex(canvas(1024,4096,(c,w,h)=>{wood(c,w,h,39,[29,58,45],900);const px=v=>w/2+v/HALF*w/2,py=d=>h-d/END*h;
    c.fillStyle='#4a230d';for(let a=-3;a<=3;a++){const d=(12+(3-Math.abs(a))*1.05)*FT+.6,x=px(a*5*2*HALF/39),y=py(d),s=w/39;c.beginPath();c.moveTo(x,y-46);c.lineTo(x+s*.55,y+14);c.lineTo(x,y+2);c.lineTo(x-s*.55,y+14);c.fill()}
    for(const b of[-17,-15,-12,-9,9,12,15,17]){c.beginPath();c.ellipse(px(b*2*HALF/39),py(7*FT),6,24,0,0,7);c.fill()}
    c.fillStyle='#12100e';c.fillRect(0,h-5,w,5)}));
  const laneM=glossy(M({map:laneTex,roughness:.34,envMapIntensity:.25}),.92,1);
  const apprTex=tex(canvas(2048,1024,(c,w,h)=>{wood(c,w,h,112,[27,46,34],420);c.fillStyle='#2b1509';const wide=PITCH*5;for(let l=-2;l<=2;l++)for(let b=-3;b<=3;b++)for(const d of[.05,.62,4.0])if(d<5){const x=w/2+(l*PITCH+b*5*2*HALF/39)/wide*w;c.beginPath();c.ellipse(x,d/5.2*h+14,4,5,0,0,7);c.fill()}}));
  const apprM=glossy(M({map:apprTex,roughness:.42,envMapIntensity:.25}),.7,1);
  const gutM=M({color:0x20242c,roughness:.42,metalness:.3}),capM=M({color:0x161a22,roughness:.45,metalness:.3}),dark=M({color:0x0a0c11,roughness:.85}),black=M({color:0x030304,roughness:1});
  const lane=new T.PlaneGeometry(2*HALF,END).rotateX(-Math.PI/2),gut=new T.CylinderGeometry(GUT/2,GUT/2,END,18,1,true,-Math.PI/2,Math.PI).rotateX(Math.PI/2);
  gutM.side=T.DoubleSide;
  for(let l=-2;l<=2;l++){const x=l*PITCH,m=new T.Mesh(lane,laneM);m.position.set(x,0,-END/2);m.receiveShadow=true;world.add(m);ground.push(m);lanes.push(m);
    for(const s of[-1,1]){const g=new T.Mesh(gut,gutM);g.position.set(x+s*(HALF+GUT/2),.004,-END/2);g.scale.y=.8;g.receiveShadow=true;world.add(g);
      const cw=(PITCH-2*HALF-2*GUT)/2;box(cw,.05,LANE-.6,capM,x+s*(HALF+GUT+cw/2),.012,-(LANE-.6)/2,world);
      box(.04,.62,1.7,M({color:0x1b2029,roughness:.5}),x+s*(HALF+GUT+.02),.3,-(END-.72),world)}
    box(PITCH,.02,.5,black,x,-.36,-(END+.35),world);box(PITCH,1.3,.05,black,x,.2,-(END+.95),world)}
  // pit curtain behind the pins: heavy dark folds, so the pin deck does not end in a black hole
  {const ct=tex(canvas(1024,256,(c,w,h)=>{for(let x=0;x<w;x++){const v=.5+.5*Math.sin(x/w*Math.PI*2*46+Math.sin(x*.021)*1.3),k=14+v*22;c.fillStyle=`rgb(${k*.92|0},${k|0},${k*1.22|0})`;c.fillRect(x,0,1,h)}const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(0,0,0,.75)');g.addColorStop(.45,'rgba(0,0,0,.1)');g.addColorStop(.8,'rgba(0,0,0,.45)');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,w,h)}));const cu=new T.Mesh(new T.PlaneGeometry(PITCH*5,1.25),new T.MeshBasicMaterial({map:ct}));cu.position.set(0,.3,-(END+.9));world.add(cu)}
  {const a=new T.Mesh(new T.PlaneGeometry(PITCH*5,5.2).rotateX(-Math.PI/2),apprM);a.position.set(0,.0005,2.6);a.receiveShadow=true;world.add(a);ground.push(a);box(PITCH*5,.012,.022,black,0,0,0,world)}
  // 레인 옆 얇은 조명선
  const strip=(c,i)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i)});const redS=strip(0xff3a22,2.6),blueS=strip(0x2a7bff,3),warmS=strip(0xffe2b8,5);
  for(let l=-3;l<=2;l++)mirrored(box(.012,.012,LANE-1,l%2?redS:blueS,(l+.5)*PITCH,.043,-(LANE-1)/2,world));
  // S5.2 (screen 37): a strike streak fills the centre lane's own two dividers gold, growing from
  // the foul line toward the pins; goes dark again once the streak ends (setStreak(0)).
  const streakM=strip(0xffd84a,6.5);
  const streakBars=[-.5,.5].map(x=>{const b=mirrored(box(.022,.022,1,streakM,x*PITCH,.05,0,world));b.visible=false;return b});
  const setStreak=t=>{const len=(LANE-1)*Math.max(0,Math.min(1,t));for(const b of streakBars){b.visible=len>0;b.scale.z=Math.max(len,1e-4);b.position.z=-len/2}};
  // 전광판
  const W=PITCH*5,led=canvas(2048,256,()=>{}),ledT=tex(led);ledT.anisotropy=4;const ledM=new T.MeshBasicMaterial({map:ledT,color:new T.Color(1.35,1.35,1.35)});
  const scr=mirrored(new T.Mesh(new T.PlaneGeometry(W,1.16),ledM));scr.position.set(0,1.26,-(LANE-.42));world.add(scr);box(W+.2,.05,.14,capM,0,.665,-(LANE-.4),world);box(W+.2,.07,.14,capM,0,1.87,-(LANE-.4),world);box(W+6,4.5,.2,dark,0,4.1,-(LANE-.3),world);
  const drawLED=(text)=>{const blank=text===' ';if(blank)text='';const c=led.getContext('2d'),w=2048,h=256;const g=c.createLinearGradient(0,0,w,0);if(text){g.addColorStop(0,'#c81e14');g.addColorStop(.5,'#ff7a1a');g.addColorStop(1,'#c81e14')}else{g.addColorStop(0,'#0b1a4a');g.addColorStop(.5,'#1b3f9e');g.addColorStop(1,'#0b1a4a')}c.fillStyle=g;c.fillRect(0,0,w,h);
    c.save();c.globalAlpha=text?.35:.55;for(let i=-2;i<26;i++){c.fillStyle=i%3?(text?'#ffd08a':'#0a1230'):(text?'#fff':'#d8382b');c.beginPath();const x=i*92;c.moveTo(x,h);c.lineTo(x+120,0);c.lineTo(x+120+(i%3?46:16),0);c.lineTo(x+(i%3?46:16),h);c.fill()}c.restore();
    c.textAlign='center';c.fillStyle='#fff';c.textBaseline='middle';if(text){c.font='400 200px "Black Han Sans",Arial,sans-serif';for(const x of[.2,.5,.8])c.fillText(text,w*x,h*.54,w*.27)}else if(!blank){c.font='800 104px Arial,sans-serif';for(let i=0;i<5;i++){c.fillStyle=i===2?'#fff':'#ffffff90';c.fillText(String(i+7),w*(i+.5)/5,h*.53)}}
    ledT.needsUpdate=true;ledM.color.setScalar(text?.62:1.2)};drawLED();
  // 천장, 벽, 트러스
  const ceil=M({color:0x0b0e15,roughness:.95});box(26,.2,34,ceil,0,5.2,-9,world);
  for(let z=2;z>-18;z-=3.1){for(const y of[4.2,4.55])box(15,.05,.05,capM,0,y,z,world);for(let x=-7;x<7;x+=.7){const d=box(.03,.5,.03,capM,x+.35,4.37,z,world);d.rotation.z=(Math.round(x/.7)%2?1:-1)*.95}
    for(const x of[-5.4,-1.86,1.86,5.4]){const can=new T.Mesh(new T.CylinderGeometry(.1,.13,.3,16),capM);can.position.set(x,4.02,z);can.rotation.x=.35;world.add(can);const d=new T.Mesh(new T.CircleGeometry(.1,20).rotateX(Math.PI/2),warmS);d.position.set(x,3.875,z-.05);d.rotation.x=.35;world.add(d)}}
  for(const x of[-3.72,0,3.72])mirrored(box(.07,.03,15,warmS,x,3.6,-8.2,world));
  const slat=M({color:0x3a2416,roughness:.55}),wall=M({color:0x0d111a,roughness:.9});
  for(const s of[-1,1]){box(.2,6,34,wall,s*7.4,2.2,-9,world);const n=80,im=new T.InstancedMesh(new T.BoxGeometry(.09,2.5,.11),slat,n),mm=new T.Matrix4();for(let i=0;i<n;i++)im.setMatrixAt(i,mm.makeTranslation(s*7.22,1.35,3-i*.27));world.add(im);
    for(const y of[.06,2.66])mirrored(box(.05,.05,22,s<0?redS:blueS,s*7.2,y,-7.5,world));box(1.9,.3,20,dark,s*5.95,-.02,-9,world);}
  // 볼 리턴
  {const sh=M({color:0x11151d,roughness:.25,metalness:.5});const x=PITCH*1.5;const b=new T.Mesh(new T.CapsuleGeometry(.24,1.1,8,24).rotateX(Math.PI/2),sh);b.scale.y=.75;b.position.set(x,.42,1.9);b.castShadow=true;world.add(b);box(.3,.4,1.1,sh,x,.2,1.9,world);box(.012,.012,1.2,redS,x-.235,.45,1.9,world)}
  // 조명
  const pinA=new T.RectAreaLight(0xfff3e2,3.6,W,.3);pinA.position.set(0,1.5,-(LANE-1.15));pinA.lookAt(0,.05,-(LANE+.5));S.add(pinA);
  const laneA=new T.RectAreaLight(0xffe6c4,.95,8.4,15);laneA.position.set(0,3.6,-8.2);laneA.lookAt(0,0,-8.2);S.add(laneA);
  const key=new T.SpotLight(0xfff0db,17,7,.46,.6,1.6);key.position.set(.55,2.9,-(LANE-2.3));key.target.position.set(0,.1,-(LANE+.42));key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0004;key.shadow.normalBias=.012;key.shadow.radius=5;key.shadow.camera.near=.5;key.shadow.camera.far=7;S.add(key,key.target);
  const front=new T.SpotLight(0xffe9cc,42,12,.62,.8,1.7);front.position.set(-1.6,4.1,3.6);front.target.position.set(0,0,.2);front.castShadow=true;front.shadow.mapSize.set(1024,1024);front.shadow.bias=-.0005;front.shadow.radius=6;S.add(front,front.target);
  const follow=new T.SpotLight(0xffefd8,7,6,.5,.9,1.4);S.add(follow,follow.target);
  S.add(new T.HemisphereLight(0x5a78b8,0x3b2413,.32));const rl=new T.PointLight(0xff4326,9,9,1.8),bl=new T.PointLight(0x2f77ff,14,9,1.8);rl.position.set(-6.2,1.4,-6);bl.position.set(6.2,1.4,-6);S.add(rl,bl);
  // 빛줄기
  {const bm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,vertexShader:'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'varying float h;varying vec3 n,v;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(vec3(1.,.86,.66)*f*h*h*.05,1.);}'});
   const g=new T.CylinderGeometry(.1,.95,3.7,32,1,true);for(const z of[-4.2,-10.4,-16.6])for(const x of[-1.86,1.86]){const b=new T.Mesh(g,bm);b.position.set(x,2.05,z-.4);b.rotation.x=.12;b.layers.set(1);world.add(b)}}
  // 핀
  const cr=new T.CatmullRomCurve3(PROFILE.map(([h,d])=>new T.Vector3(d/2*IN,h*IN,0)),false,'centripetal');
  const pinGeometry=(steps,radial)=>{const pts=cr.getPoints(steps).map(p=>new T.Vector2(Math.max(p.x,.0001),p.y-CG));pts.unshift(new T.Vector2(.0001,-CG));const g=new T.LatheGeometry(pts,radial),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setY(i,(p.getY(i)+CG)/(15*IN));return g};
  const pg=pinGeometry(46,26),pgFar=pinGeometry(24,12);
  const pinT=tex(canvas(256,1024,(c,w,h)=>{c.fillStyle='#f3f0e8';c.fillRect(0,0,w,h);const y=v=>h-v/15*h;c.fillStyle='#c9190f';c.fillRect(0,y(10.75),w,h*.026);c.fillRect(0,y(9.75),w,h*.026);
    for(let i=0;i<90;i++){c.fillStyle=`rgba(60,52,44,${.03+rnd()*.09})`;c.fillRect(rnd()*w,y(2.4+rnd()*3.4),6+rnd()*26,1+rnd()*2)}const g=c.createLinearGradient(0,y(1.2),0,h);g.addColorStop(0,'#6b5b4a00');g.addColorStop(1,'#6b5b4aaa');c.fillStyle=g;c.fillRect(0,y(1.2),w,h)}));
  const pinM=new T.MeshPhysicalMaterial({map:pinT,roughness:.34,clearcoat:.85,clearcoatRoughness:.12,envMapIntensity:.9});
  const pins=SPOTS.map(()=>{const p=mirrored(new T.Mesh(pg,pinM));p.castShadow=p.receiveShadow=true;S.add(p);return p});
  {const im=mirrored(new T.InstancedMesh(pgFar,pinM,40)),m=new T.Matrix4();let i=0;for(const l of[-2,-1,1,2])for(const[x,z]of SPOTS)im.setMatrixAt(i++,m.makeTranslation(x+l*PITCH,CG,z));world.add(im)}
  // 공 무늬: 구 위의 3차원 잡음을 비틀어 소용돌이를 만든다
  const H=new Float32Array(4096).map(()=>rnd()),hsh=(x,y,z)=>H[(x*73856093^y*19349663^z*83492791)&4095];
  const noise=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-X),v=f(y-Y),w=f(z-Z),L=(a,b,t)=>a+(b-a)*t;return L(L(L(hsh(X,Y,Z),hsh(X+1,Y,Z),u),L(hsh(X,Y+1,Z),hsh(X+1,Y+1,Z),u),v),L(L(hsh(X,Y,Z+1),hsh(X+1,Y,Z+1),u),L(hsh(X,Y+1,Z+1),hsh(X+1,Y+1,Z+1),u),v),w)};
  const fbm=(x,y,z)=>noise(x,y,z)*.55+noise(x*2.1,y*2.1,z*2.1)*.29+noise(x*4.3,y*4.3,z*4.3)*.16;
  const holes=[[.13,.955,.27,.105],[-.13,.955,.27,.105],[0,.93,-.36,.13]].map(([x,y,z,r])=>{const l=Math.hypot(x,y,z);return[x/l,y/l,z/l,r]});
  const holeShade=(x,y,z,sh)=>{for(const[hx,hy,hz,hr]of holes){const d=Math.acos(Math.min(1,x*hx+y*hy+z*hz));if(d<hr)sh=.03+.1*Math.max(0,(d-hr*.75)/hr);else if(d<hr+.018)sh*=.55}return sh};
  const ballMat=(cols,pearl,design=-1)=>{const w=768,h=384,flat=design>=0;const t=tex(canvas(w,h,c=>{const im=c.createImageData(w,h),C=(flat?[cols[1]??cols[0]]:cols).map(s=>{const k=new T.Color(s).convertLinearToSRGB();return[k.r*255,k.g*255,k.b*255]});for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=i/w*Math.PI*2,b=j/h*Math.PI,x=-Math.cos(a)*Math.sin(b),y=Math.cos(b),z=Math.sin(a)*Math.sin(b);const q=flat?0:fbm(x*1.6+9,y*1.6+9,z*1.6+9),r=flat?0:fbm(x*1.6+q*3.4+20,y*1.6+q*2.6+20,z*1.6+20);let v=Math.min(.999,Math.max(0,(r-.27)*2.15))*(C.length-1);const k=Math.floor(v);v-=k;v=v*v*(3-2*v);const A=C[k],B=C[Math.min(k+1,C.length-1)],o=(j*w+i)*4,sh=holeShade(x,y,z,flat?1:.86+.28*noise(x*9+40,y*9+40,z*9+40));for(let n=0;n<3;n++)im.data[o+n]=(A[n]+(B[n]-A[n])*v)*sh;im.data[o+3]=255}c.putImageData(im,0,0)}));
    const m=new T.MeshPhysicalMaterial({map:t,roughness:pearl?.3:.42,metalness:pearl?.35:.05,clearcoat:1,clearcoatRoughness:pearl?.04:.09,envMapIntensity:1.05});
    const name=ballFiles[design];
    if(name){const img=new Image();img.onload=()=>{const photo=tex(canvas(img.naturalWidth,img.naturalHeight,(c,w,h)=>{c.drawImage(img,0,0,w,h);const im=c.getImageData(0,0,w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=i/w*Math.PI*2,b=j/h*Math.PI,x=-Math.cos(a)*Math.sin(b),y=Math.cos(b),z=Math.sin(a)*Math.sin(b),sh=holeShade(x,y,z,1),o=(j*w+i)*4;for(let n=0;n<3;n++)im.data[o+n]*=sh}c.putImageData(im,0,0)}));m.map=photo;m.needsUpdate=true;t.dispose()};img.onerror=()=>{};img.src=`/balls/${name}.webp`}
    return m};
  const ball=mirrored(new T.Mesh(new T.SphereGeometry(RB,48,32),pinM));ball.castShadow=true;S.add(ball);
  {const rb=[['#12a59b','#0a3f63'],['#f5c21b','#d8301f'],['#7e2e9a','#c9372f']];rb.forEach((c,i)=>{const b=mirrored(new T.Mesh(ball.geometry,ballMat(c,1)));b.position.set(PITCH*1.5,.66,1.5+i*.235);b.rotation.set(i*2,i,1);b.castShadow=true;world.add(b)})}
  const blob=new T.Mesh(new T.PlaneGeometry(.42,.42).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:tex(canvas(128,128,c=>{const g=c.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'#000000f5');g.addColorStop(.42,'#000000a0');g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(0,0,128,128)}))}));blob.position.y=.002;S.add(blob);
  // 스위퍼
  const rake=new T.Group();box(1.5,.24,.05,M({color:0x1a1f2a,roughness:.35,metalness:.4}),0,.13,0,rake);box(1.46,.02,.055,redS,0,.21,0,rake);rake.position.set(0,1.2,-(LANE-.34));S.add(rake);
  // 조준선
  const aim=new T.Group();for(let i=0;i<14;i++){const d=new T.Mesh(new T.PlaneGeometry(.03,.19).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:new T.Color(1.9,.06,.03),transparent:true,opacity:.98-i*.03,depthWrite:false}));d.position.set(0,.004,-.35-i*.32);aim.add(d)}S.add(aim);
  // 불꽃 입자
  const PN=260,pp=new Float32Array(PN*3).fill(-9),pv=new Float32Array(PN*3),pl=new Float32Array(PN),pgm=new T.BufferGeometry();pgm.setAttribute('position',new T.BufferAttribute(pp,3));pgm.setAttribute('l',new T.BufferAttribute(pl,1));
  const spark=new T.Points(pgm,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'attribute float l;varying float a;void main(){a=l;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=l*46./-p.z;gl_Position=projectionMatrix*p;}',fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(1.,.25,.06),vec3(1.,.86,.55),a)*smoothstep(.5,.0,d)*a*3.,1.);}'}));spark.frustumCulled=false;S.add(spark);let pi=0;
  const burst=(p,n,pow)=>{for(let k=0;k<n;k++){const i=pi++%PN,a=Math.random()*6.28,e=Math.random();pp.set([p.x,p.y,p.z],i*3);pv.set([Math.cos(a)*pow*(.4+e),pow*(.3+Math.random()*1.1),Math.sin(a)*pow*(.3+e*.6)+pow*.25],i*3);pl[i]=.6+Math.random()*.4}};
  const sparks=dt=>{for(let i=0;i<PN;i++)if(pl[i]>0){pl[i]=Math.max(0,pl[i]-dt*1.7);pv[i*3+1]-=7*dt;for(let k=0;k<3;k++)pp[i*3+k]+=pv[i*3+k]*dt;if(pp[i*3+1]<.01){pp[i*3+1]=.01;pv[i*3+1]*=-.35}}pgm.attributes.position.needsUpdate=pgm.attributes.l.needsUpdate=true};
  // 거울 카메라
  const vc=new T.PerspectiveCamera(),clip=new T.Plane(),q=new T.Vector4(),cp=new T.Vector4(),v1=new T.Vector3(),v2=new T.Vector3(),dir=new T.Vector3();
  const mirrorFrustum=new T.Frustum(),mirrorMatrix=new T.Matrix4();
  const laneBox=new T.Box3(new T.Vector3(-2*PITCH-HALF,-.01,-END),new T.Vector3(2*PITCH+HALF,.01,0));
  vc.layers.set(MIRROR_LAYER);
  S.traverse(o=>{if(o.isLight)mirrored(o)});
  const reflect=(cam)=>{if(!U.kRefl.value)return;cam.updateMatrixWorld();mirrorFrustum.setFromProjectionMatrix(mirrorMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));if(!mirrorFrustum.intersectsBox(laneBox))return;cam.getWorldPosition(v1);cam.getWorldDirection(dir);vc.position.set(v1.x,-v1.y,v1.z);v2.copy(v1).add(dir);vc.up.set(0,1,0).applyQuaternion(cam.quaternion);vc.up.y*=-1;vc.lookAt(v2.x,-v2.y,v2.z);vc.updateMatrixWorld();vc.projectionMatrix.copy(cam.projectionMatrix);
    U.mRefl.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    clip.set(new T.Vector3(0,1,0),-.002).applyMatrix4(vc.matrixWorldInverse);cp.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);const P=vc.projectionMatrix,e=P.elements;q.set((Math.sign(cp.x)+e[8])/e[0],(Math.sign(cp.y)+e[9])/e[5],-1,(1+e[10])/e[14]);cp.multiplyScalar(2/cp.dot(q));e[2]=cp.x;e[6]=cp.y;e[10]=cp.z+1;e[14]=cp.w;
    const su=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;const o=renderer.getRenderTarget();renderer.setRenderTarget(RT);renderer.clear();renderer.render(S,vc);renderer.setRenderTarget(o);renderer.shadowMap.autoUpdate=su};
  return{S,pins,ball,ballMat,blob,rake,aim,burst,sparks,reflect,drawLED,setStreak,key,front,follow,setReflection(k){U.kRefl.value=k},setQuality(q,w,h){const k=[.18,.25,.33][q];RT.setSize(Math.max(64,w*k|0),Math.max(64,h*k|0));const s=[1024,2048,2048][q];key.shadow.mapSize.set(s,s);key.shadow.map?.dispose();key.shadow.map=null}}}
