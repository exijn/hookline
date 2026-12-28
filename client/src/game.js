import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ready,LaneBall,Deck,score,HZ,LANE,BOARD,RB,CG,END,SPOTS,newOil,wear,solve,entry,HALF,FT} from '../../shared/physics.js';
import {build} from './scene.js';
import {PEOPLE,BALLS,LINES,LEVEL} from '../../shared/data.js';
import {person} from './people.js';
import {rig,pose} from './motion.js';
const $=i=>document.getElementById(i),test=location.hash==='#test',reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const R=new T.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.02;
const cam=new T.PerspectiveCamera(34,1,.05,60);cam.layers.enable(1);
let A,comp,bloom,Q=1,lit;const mats=[],mat=i=>mats[i]??=A.ballMat(BALLS[i].c,BALLS[i].p);
const RACK=()=>SPOTS.map(p=>[...p]);
const st={mode:'load',pins:RACK(),slow:1,shake:0,acc:0,stop:0,t:0,cur:0,pow:0,clock:0};
let game={kind:'cpu',N:5,lv:0,ctl:[1,1]},PL=[];try{Object.assign(game,JSON.parse(localStorage.bowl||'{}'),{kind:'cpu'})}catch{}
const cp=new T.Vector3(-1.2,1.5,4.6),cl=new T.Vector3(0,.4,-9),tp=cp.clone(),tl=cl.clone();let fov=34;const cut=()=>{cp.copy(tp);cl.copy(tl);cam.fov=fov};
// ── 소리: 파일 없이 합성
let ac,out,roll,rollG,noiseB;function audio(){if(ac)return;try{ac=new(window.AudioContext||window.webkitAudioContext)();out=ac.createGain();out.gain.value=.8;const comp=ac.createDynamicsCompressor();out.connect(comp).connect(ac.destination);
  noiseB=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const ir=ac.createBuffer(2,ac.sampleRate*1.3,ac.sampleRate);for(let c=0;c<2;c++){const x=ir.getChannelData(c);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/x.length,3.2)}const cv=ac.createConvolver();cv.buffer=ir;const wet=ac.createGain();wet.gain.value=.22;out.connect(cv).connect(wet).connect(comp);
  roll=ac.createBufferSource();roll.buffer=noiseB;roll.loop=true;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=230;f.Q.value=2.5;rollG=ac.createGain();rollG.gain.value=0;roll.connect(f).connect(rollG).connect(out);roll.start()}catch(e){ac=null}}
function hit(v,pan=0){if(!ac)return;const t=ac.currentTime,g=Math.min(1,v/7),P=ac.createStereoPanner();P.pan.value=Math.max(-1,Math.min(1,pan*1.4));P.connect(out);
  for(const[f,q,a,d]of[[1050+Math.random()*350,9,1.7,.085],[2300+Math.random()*700,7,.9,.05],[430+Math.random()*90,6,.9,.12]]){const s=ac.createBufferSource();s.buffer=noiseB;const b=ac.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=q;const e=ac.createGain();e.gain.setValueAtTime(a*g,t);e.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(b).connect(e).connect(P);s.start(t,Math.random()*1.5,d+.02)}}
function thud(v){if(!ac)return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(38,t+.25);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.4);o.connect(g).connect(out);o.start(t);o.stop(t+.45)}
// ── 화면 정보
const kb=(k,l)=>`<span>${k.map(x=>`<kbd>${x}</kbd>`).join('')}${l}</span>`;
const say=(a,b='',ms=1900)=>{const m=$('msg');m.children[0].textContent=a;m.children[1].textContent=b;m.style.opacity=1;m.classList.remove('pop','turn');void m.offsetWidth;m.classList.add('pop');clearTimeout(say.t);say.t=setTimeout(()=>m.style.opacity=0,ms)};
const ARW=15*FT,WIN=[10,28],step1=.06;// 에임 스팟 거리, 퍼펙트 판정 폭(ms): 프로, 간편
const side=v=>v>0?'오른쪽':'왼쪽',pk=p=>Math.sign(C(p).rot)*C(p).hand;// 포켓이 있는 쪽
const target=(p,a)=>a.board-Math.tan(a.ang*Math.PI/180)*ARW/BOARD;
const eff=(p,e)=>{if(!p.human)return e;const w=WIN[p.easy],m=Math.max(0,Math.abs(e)-w)*(p.easy?.5:1);return Math.sign(e)*(p.easy?Math.min(m,.7/C(p).k):m)};
const me=()=>PL[st.cur],C=p=>PEOPLE[p.c],ballOf=p=>BALLS[p.bag[p.b]];
const frameNow=(r,N)=>{let i=0;for(let f=0;f<N-1;f++){if(r[i]==null)return f;if(r[i]===10)i++;else{if(r[i+1]==null)return f;i+=2}}return N-1};
const total=p=>score(p.rolls,game.N).reduce((a,f)=>f.s??a,0);
const live=p=>score([...p.rolls,...Array(24).fill(0)],game.N)[game.N-1].s??0;// 남은 투구를 0으로 본 지금까지의 합계
function hud(){if(!PL.length||st.mode==='menu')return;const p=me(),c=C(p),a=aimOf(p),N=game.N;
  $('sheet').innerHTML=PL.map((q,k)=>{const f=score(q.rolls,N),fr=frameNow(q.rolls,N),over=f[N-1].s!=null;return`<section class="${k?'r':'l'}${k===st.cur?' now':''}"><img src="char/${PEOPLE[q.c].id}_p.jpg" alt=""><div><p><b>${q.name}</b><span class="mo${q.mo>=3?' full':''}" title="기세">${[0,1,2].map(i=>`<i class="${q.mo>i?'on':''}"></i>`).join('')}</span></p><ol>${f.map((x,i)=>`<li class="${i===fr&&!over?'on':''}"><small>${x.m.join('')||'&nbsp;'}</small>${x.s??'&nbsp;'}</li>`).join('')}</ol></div><strong>${live(q)}</strong></section>`}).join('');
  $('info').innerHTML=`<ul>${p.bag.map((b,i)=>`<li class="${i===p.b?'on':''}">${BALLS[b].n}<i>${BALLS[b].hard?'스페어용':BALLS[b].g.replace(' 마이볼','')}</i></li>`).join('')}</ul>`+(p.easy||!p.human?'':`<p>서는 쪽수<b>${a.board.toFixed(1)}</b></p><p>에임 스팟<b>${target(p,a).toFixed(1)}</b></p><p>회전<b>${['약하게','기본','강하게'][p.rev+1]}</b></p>`);
  const h=st.shot,m=st.mode;$('stat').innerHTML=h&&(m==='clear'||m==='deck')?(p.easy?`<b>${h.tip}</b>`:`<b>${h.tip}</b><p>속도<b>${h.v.toFixed(1)}km/h</b></p><p>회전수<b>${h.rpm}rpm</b></p>${h.gut?'':`<p>브레이크 포인트<b>${h.bp.toFixed(1)}쪽, ${h.bd.toFixed(0)}피트</b></p><p>핀에 닿은 자리<b>${h.at.toFixed(1)}쪽</b></p><p>입사각<b>${h.ea.toFixed(1)}°</b></p>`}`):'';
  const now=m==='clear'?st.stand:st.pins;$('rack').innerHTML=`<svg width="132" height="132" viewBox="-48 -8 96 96"><g id="hx" visibility="hidden"><path d="M0 88V60" stroke="#ffb52e" stroke-width="3"/><circle cy="72" r="7.2" fill="#ffb52e"/></g>${SPOTS.map((s,i)=>`<circle cx="${s[0]*66}" cy="${(s[1]+LANE)*66+60}" r="6.5" fill="${now[i]?'#f4f1ea':'none'}" stroke="#f4f1ea" stroke-opacity="${now[i]?1:.3}"/>`).join('')}</svg>`;
  const foc=p.mo>=3&&!p.focus?kb(['E'],'집중 쓰기'):'';
  $('keys').innerHTML=(m==='clear'?kb(['Space'],'넘기기'):!p.human?`<span>${p.name} 차례</span>`:m==='power'?kb(['Space'],'떼면 파워 결정'):m==='swing'?kb(['Space'],'가운데에서 누르기'):m==='aim'?(p.easy?kb(['←','→'],'조준')+kb(['Space'],'던지기'):kb(['←','→'],'서는 위치')+kb(['Shift','←','→'],'에임 스팟')+kb(['↑','↓'],'회전')+kb(['Space'],'누르고 있으면 파워'))+kb(['Q'],'공 바꾸기')+kb(['C'],'기본 조준')+kb(['Tab'],'레인 상태')+foc:'')+`<button id="gq" aria-label="그래픽 품질 바꾸기">그래픽: ${['낮음','보통','높음'][Q]} (G)</button><button id="ps">메뉴 (Esc)</button>`;$('gq').onclick=()=>{nextQ();$('gq').blur()};$('ps').onclick=()=>pause();
  let t='';if(p.human&&m==='aim'){if(p.fresh&&st.dry&&p.easy)t='레인이 말라 공이 더 휩니다. 선을 다시 맞추세요';else if(p.throws<3)t=p.easy?'공이 갈 길을 보고 ← →로 맞춘 뒤 Space':'설 자리와 에임 스팟을 정한 뒤 Space를 누르고 있기'}else if(p.human&&m==='swing'&&p.throws<3)t='막대가 가운데 올 때 Space';$('prompt').textContent=t;$('prompt').style.opacity=t?1:0;
  const w=WIN[p.easy?1:0];$('bar').style.setProperty('--w',w/4.5+'%')}
// ── 조준선: 지금 레인에서 공이 실제로 갈 길
let rib,mark,trace,oilM,oilC;function guideInit(){A.aim.clear();A.aim.position.set(0,0,0);
  const mk=(col,op)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(400*3),3));g.setAttribute('a',new T.BufferAttribute(new Float32Array(400),1));const ix=[];for(let i=0;i<199;i++){const a=i*2;ix.push(a,a+2,a+1,a+1,a+2,a+3)}g.setIndex(ix);const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{c:{value:new T.Color(col)},t:{value:0},o:{value:op}},vertexShader:'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float t,o;varying float v;void main(){float k=.55+.45*smoothstep(.35,.65,abs(fract(v*.9-t*1.6)-.5)*2.);gl_FragColor=vec4(c*(.8+k*.7),o*k*smoothstep(0.,.6,v));}'}));m.frustumCulled=false;m.renderOrder=2;A.aim.add(m);return m};
  rib=mk('#ffb52e',.95);trace=mk('#58b4ff',.45);mark=new T.Mesh(new T.RingGeometry(.075,.105,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:new T.Color(2.2,.35,.12),transparent:true,depthWrite:false}));mark.renderOrder=3;A.aim.add(mark);
  oilC=document.createElement('canvas');oilC.width=39;oilC.height=60;const tx=new T.CanvasTexture(oilC);oilM=new T.Mesh(new T.PlaneGeometry(2*HALF,LANE).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}));oilM.position.set(0,.003,-LANE/2);oilM.visible=false;oilM.renderOrder=1;A.aim.add(oilM)}
function strip(m,path,w,max=99){const P=m.geometry.attributes.position,L=m.geometry.attributes.a,q=path.filter(p=>p[1]<=max);let n=0;const st_=Math.max(1,Math.ceil(q.length/199));for(let i=0;i<q.length&&n<199;i+=st_,n++){const[x,d]=q[i],k=w*(1+d*.09);P.setXYZ(n*2,x-k,.005,-d);P.setXYZ(n*2+1,x+k,.005,-d);L.setX(n*2,d);L.setX(n*2+1,d)}m.geometry.setDrawRange(0,Math.max(0,(n-1)*6));P.needsUpdate=L.needsUpdate=true}
function guide(){const p=me();if(!p||!rib)return;const a=aimOf(p),key=[st.cur,a.board,a.ang,p.bag[p.b],p.rev,p.easy,p.throws].join();if(guide.k===key)return;guide.k=key;const L=new LaneBall(par(p,a,.5,p.rev),ballOf(p),p.oil);while(L.d<LANE-.2&&!L.gutter)L.step();
  if(p.easy){strip(rib,L.path,.028);mark.position.set(clamp(L.x,-HALF,HALF),.006,-(LANE-.2));mark.scale.setScalar(1.25)}else{strip(rib,L.path,.014,ARW);const h=C(p).hand;mark.position.set(h*(20-target(p,a))*BOARD,.006,-ARW);mark.scale.setScalar(.42)}
  const l=p.last&&!p.easy&&p.fresh?p.last:null;trace.visible=!!l;st.hx=p.easy?(L.gutter?null:L.x+L.vx/-L.vz*.2):null;if(l)strip(trace,l,.012)}
function drawOil(){const p=me(),c=oilC.getContext('2d'),im=c.createImageData(39,60);for(let r=0;r<60;r++)for(let b=0;b<39;b++){const d=59-r,o=d<40?1-p.oil[d*39+b]*3.2:0,i=(r*39+(38-b))*4,k=clamp(o,0,1);im.data[i]=k>.0?40+200*(1-k):120;im.data[i+1]=120+30*k;im.data[i+2]=60+195*k;im.data[i+3]=d<40?130:60}c.putImageData(im,0,0);oilM.material.map.needsUpdate=true}
// ── 선수
const model={};// 캐릭터 모형은 한 번 읽어 다시 쓴다
async function getModel(c,alt){const k=c+(alt?'b':'');return model[k]??=person(PEOPLE[c].id,alt).then(P=>{const G=new T.Group();G.add(P.root);G.visible=false;A.S.add(G);return{G,P,R:rig(P,PEOPLE[c])}}).catch(e=>{delete model[k];throw e})}
const hideAll=()=>Object.values(model).forEach(p=>p.then(m=>m.G.visible=false,()=>{}));
const line=(c,b)=>LINES[c]?.[b]||[20,0,0,0];
const aimOf=p=>{const k=p.bag[p.b]+(p.fresh?'':'s');return p.aim[k]??=(p.aim[p.bag[p.b]]?{...p.aim[p.bag[p.b]]}:{board:line(p.c,p.bag[p.b])[0],ang:line(p.c,p.bag[p.b])[1]})};
const par=(p,a,pow=.5,rev=0,err=0)=>{const c=C(p),h=c.hand;return{x:h*(20-a.board)*BOARD,v:c.v/3.6*(.88+.24*pow),rpm:c.rpm*[c.lo,1,c.hi][rev+1],rot:c.rot*h,tilt:c.tilt*h,ang:h*(a.ang-err*c.k)}};
const bestBag=c=>{const q=i=>line(c,i)[3]||0,s=[...BALLS.keys()].sort((a,b)=>q(b)-q(a));const my=s.filter(i=>!BALLS[i].hard);const first=my[0],second=my.find(i=>i!==first&&BALLS[i].g!==BALLS[first].g)??my[1];return[first,second,C({c}).rpm>=450?1:0]};
// 남은 핀 중 노릴 자리와 그 자리로 보내는 조준
const keyPin=pins=>pins.filter(Boolean).reduce((a,p)=>!a||p[1]>a[1]+.01?p:a,null);
function spareAim(p,ball,x,oil){const h=C(p).hand,bd=clamp(Math.round((20+h*x*.55/BOARD)*2)/2,6,34),o=par(p,{board:bd,ang:0});return{board:bd,ang:Math.round(solve(o,ball,oil,x,0)*h*20)/20}}
// ── 진행
function toAim(){const p=me();st.mode='aim';st.t=0;st.slow=1;st.press=null;p.u=0;p.focus=0;st.shot=null;oilM.visible=false;p.plan=null;p.pt=clamp(.5+(Math.random()*2-1)*[90,45,20][game.lv]/1000/C(p).fill,.3,.7);A.drawLED();A.ball.visible=A.blob.visible=true;A.ball.material=mat(p.bag[p.b]);A.ball.quaternion.set(0,0,0,1);
  if(!p.human){p.rev=0;p.job=think(p)}else if(p.fresh&&p.b===2)p.b=0;else if(!p.fresh&&p.easy){p.b=2;const kp=keyPin(st.pins);p.aim[p.bag[2]+'s']=spareAim(p,ballOf(p),kp[0],p.oil)}else if(!p.fresh)delete p.aim[p.bag[p.b]+'s'];
  if(p.human&&p.fresh&&p.rolls.length>2){const o=par(p,aimOf(p));st.dry=Math.abs(entry(o,ballOf(p),p.oil)-entry(o,ballOf(p),null))>.045}else st.dry=false;if(!p.human&&p.mo>=3){p.mo=0;p.focus=1}
  A.ball.material=mat(p.bag[p.b]);hud()}
// CPU: 사람과 같은 물리로 미리 던져 보고 고른다. 흔들리는 건 타이밍뿐
function*think(p){const c=C(p);if(p.fresh){p.b=0;const[b,a,x]=line(p.c,p.bag[0]);let ang=a;if(game.lv>0)ang=solve(par(p,{board:b,ang:0}),ballOf(p),p.oil,x,a*c.hand)*c.hand;return{board:b,ang:clamp(ang,a-1.5,a+1.5)}}
  p.b=2;const B=ballOf(p),live=st.pins.filter(Boolean),kp=keyPin(st.pins);let best=null;const xs=[];for(const d of[0,.045,-.045,.09,-.09,.13,-.13])xs.push(kp[0]+d);if(game.lv>0)for(const q of live)if(q!==kp&&Math.abs(q[0]-kp[0])>.2)xs.push((q[0]+kp[0])/2);
  for(const x of xs){if(Math.abs(x)>.5)continue;const a=spareAim(p,B,x,p.oil),L=new LaneBall(par(p,a),B,p.oil);while(L.d<LANE-.3&&!L.gutter)L.step();yield;if(L.gutter)continue;const D=new Deck(st.pins,L,c.mass);let i=0,n;while(i<480){for(let k=0;k<12;k++,i++)D.step();yield}n=live.length-D.standing().filter(Boolean).length;D.free();if(!best||n>best.n)best={...a,n};if(n===live.length||game.lv===0&&xs.indexOf(x)>1)break}
  return best||spareAim(p,B,kp[0],p.oil)}
const grade=(t,c)=>{const g=$('grade');g.textContent=t;g.className='hud '+c;void g.offsetWidth;g.classList.add('go')};
function launch(){const p=me(),c=C(p),a=aimOf(p),raw=st.press??300,err=eff(p,raw),o=par(p,a,Math.max(.02,st.pow),p.rev,err);st.lane=new LaneBall(o,ballOf(p),p.oil);p.lastPow=st.pow;p.throws++;const pf=Math.abs(raw)<=(p.human?WIN[p.easy]:10);
  if(pf){p.mo=Math.min(3,p.mo+1);chime()}grade(pf?'퍼펙트!':Math.abs(raw)<70?`좋음, 조금 ${raw<0?'빨랐음':'늦었음'}`:raw<0?'너무 빨랐음':'너무 늦었음',pf?'p':Math.abs(raw)<70?'g':'b');
  st.shot0={v:o.v*3.6,rpm:Math.round(o.rpm)};st.rec=[];st.off=A.ball.position.clone().sub(new T.Vector3(o.x,RB,0));st.mode='roll';st.acc=0;st.t=0;thud(.35);hud()}
const chime=()=>{if(!ac)return;const t=ac.currentTime;[880,1320].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(.0001,t+i*.07);g.gain.linearRampToValueAtTime(.13,t+i*.07+.01);g.gain.exponentialRampToValueAtTime(.0001,t+i*.07+.35);o.connect(g).connect(out);o.start(t+i*.07);o.stop(t+i*.07+.4)})};
// 공이 핀에 닿기 직전의 기록과 한 줄 조언
function analyse(p,L){const h=C(p).hand,s=pk(p),b=x=>20-h*x/BOARD,far=L.path.reduce((m,q)=>q[0]*s>m[0]*s?q:m),r=st.shot={...st.shot0,gut:!!L.gutter};if(L.gutter){r.tip=`거터. 다음엔 ${side(-L.gutter)}으로`;return}
  const x=L.x+L.vx/-L.vz*.2,u=x*s;r.bp=b(far[0]);r.bd=far[1]/FT;r.at=b(x);r.ea=Math.abs(Math.atan2(L.vx,-L.vz))*180/Math.PI;r.tip=!p.fresh?'스페어 도전':u>.028&&u<.098?'포켓 적중':u>=.098?`얇게 맞음. 다음엔 조금 ${side(-s)}으로`:u>-.03?`두껍게 맞음. 다음엔 조금 ${side(s)}으로`:'브루클린. 반대편 포켓으로 넘어감'}
// 남은 핀 이름
function leave(stand){const u=stand.map((q,i)=>q?i:-1).filter(i=>i>=0);if(!u.length)return'';const n=u.map(i=>i+1).join('-');if(u.includes(0)||u.length<2)return`${n}번 핀 남음`;const seen=new Set([u[0]]),go=[u[0]];while(go.length){const a=go.pop();for(const b of u)if(!seen.has(b)&&Math.hypot(SPOTS[a][0]-SPOTS[b][0],SPOTS[a][1]-SPOTS[b][1])<.32){seen.add(b);go.push(b)}}return seen.size<u.length?`${n} 스플릿`:`${n}번 핀 남음`}
function finish(stand){const p=me(),before=st.pins.filter(Boolean).length,left=stand.filter(Boolean).length,down=before-left,N=game.N;wear(p.oil,st.lane.path);st.stand=stand;st.win=0;st.rep=0;if(p.fresh&&!st.lane.gutter)p.last=st.lane.path;
  if(st.off2){p.extra=down;const o=PL[1-st.cur];st.next=RACK();st.after=()=>{if(o.extra==null){turn(1-st.cur)}else if(o.extra===p.extra){PL.forEach(q=>q.extra=null);say('또 동점','한 번 더 던집니다');turn(0)}else end(PL[0].extra>PL[1].extra?0:1)};say(`${down}핀`,'연장 한 번 던지기')}
  else{const fr=frameNow(p.rolls,N);p.rolls.push(down);const f=score(p.rolls,N),done=f[N-1].s!=null;let fd=fr<N-1?(p.fresh&&down===10||!p.first):done;const clean=left===0;
    if(clean&&p.fresh){let n=0;for(let i=p.rolls.length-1;i>=0&&p.rolls[i]===10;i--)n++;const nm=['','','더블','터키','포배거','파이브배거'][n]||(n>5?`${n}번 연속`:'');say('스트라이크!',nm,2300);A.drawLED('스트라이크');st.win=1;st.shot.tip=st.shot.tip==='포켓 적중'?'포켓 적중, 스트라이크':'포켓은 비껴갔지만 스트라이크';p.mo=Math.min(3,p.mo+1);if(n>1&&st.rec.length>30)st.rep=1.9;cheer(1)}else if(clean){say('스페어!','',2100);st.shot.tip='스페어 처리';A.drawLED('스페어');st.win=.8;cheer(.6)}else say(down?`${down}핀`:st.lane.gutter?'거터':'0핀',p.fresh?leave(stand):'',1700);
    const nr=fd||clean;st.next=nr?RACK():stand;p.first=fd;p.fresh=nr;
    st.after=()=>{const all=PL.every(q=>score(q.rolls,N)[N-1].s!=null);if(all){if(PL.length>1&&total(PL[0])===total(PL[1])){st.off2=true;PL.forEach(q=>{q.extra=null;q.fresh=q.first=true});say('동점','한 번씩 더 던져 많이 쓰러뜨린 쪽이 이깁니다',3200);turn(0)}else end(PL.length<2?0:total(PL[0])>total(PL[1])?0:1)}else if(fd&&PL.length>1)turn(1-st.cur);else toAim()}}
  st.mode='clear';st.t=0;st.fast=1;p.u=9;hud()}
function turn(i){st.cur=i;toAim();const p=me();if(PL.length>1){say(p.name,frameNow(p.rolls,game.N)+1+'프레임',1100);$('msg').classList.add('turn');cutAim();cut()}}
function cheer(v){if(!ac)return;const t=ac.currentTime,s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseB;s.loop=true;b.type='bandpass';b.frequency.value=1100;b.Q.value=.6;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16*v,t+.35);g.gain.exponentialRampToValueAtTime(.0001,t+2.4);s.connect(b).connect(g).connect(out);s.start(t);s.stop(t+2.5)}
function end(w){st.mode='menu';st.winner=w;show('end')}
const from=[];
function person3d(dt){const cur=me();PL.forEach((p,i)=>{const m=p.m,G=m.G,c=C(p);if(!m)return;const active=i===st.cur;G.visible=active||Q>0;
    if(active&&st.mode!=='clear'){const a=aimOf(p),x0=c.hand*(20-a.board)*BOARD;G.rotation.y=Math.PI;G.position.set(x0+m.R.rel.x,0,m.R.rel.z+.06);pose(m.R,Math.min(p.u,1.7),{t:st.clock})}
    else if(active&&st.win){G.rotation.y+=(-.25*c.hand-G.rotation.y)*Math.min(1,dt*7);G.position.set(.15*c.hand,0,.9);pose(m.R,0,{idle:1,win:st.win*clamp((st.t-.15)*5,0,1),t:st.clock})}
    else if(active){pose(m.R,1.7,{t:st.clock})}
    else{const h=C(cur).hand;G.position.set(-2.25*h,0,.9);G.rotation.y=Math.PI+.4*h;pose(m.R,0,{idle:1,t:st.clock+3,yaw:.1})}});
  if(cur&&(st.mode==='aim'||st.mode==='power'||st.mode==='swing')){const g=cur.m.G;A.ball.position.copy(cur.m.R.ball).applyAxisAngle(new T.Vector3(0,1,0),Math.PI).add(g.position);A.blob.position.set(A.ball.position.x,.0025,A.ball.position.z);A.blob.scale.setScalar(1.5)}}
function cutAim(){const p=me(),c=C(p),a=aimOf(p),x=c.hand*(20-a.board)*BOARD;tp.set(x*.8-c.hand*.98,1.98,6.0);tl.set(c.hand*.10,.30,-10);fov=26}
function tick(dt){st.clock+=dt;st.t+=dt;if(st.mode==='load')return;
  if(st.mode==='menu'){stage(dt)}else{const p=me(),c=C(p);
  if(st.mode==='aim'||st.mode==='power'){if(p.job){for(let t0=performance.now();performance.now()-t0<7;){const r=p.job.next();if(r.done){p.plan=r.value;p.job=null;A.ball.material=mat(p.bag[p.b]);hud();break}}}
    if(!p.human&&st.mode==='aim'&&p.plan){const a=aimOf(p),k=1-Math.exp(-dt*5);a.board+=(p.plan.board-a.board)*k;a.ang+=(p.plan.ang-a.ang)*k;if(st.t>1.5&&Math.abs(a.board-p.plan.board)<.03){a.board=p.plan.board;a.ang=p.plan.ang;st.mode='power';st.pow=0;hud()}}
    if(st.mode==='power'){st.pow=Math.min(1,st.pow+dt/c.fill);gauge();if(!p.human&&st.pow>=p.pt){st.pow=p.pt;st.mode='swing';st.t=0;const e=[90,45,20][game.lv]*(p.focus?.4:1);st.press=(Math.random()*2-1)*e;hud()}}
    cutAim();if(p.human){nudge(dt);guide();const g=$('hx');if(g){g.setAttribute('visibility',st.hx==null?'hidden':'visible');g.setAttribute('transform',`translate(${(st.hx||0)*66})`)}}rib.material.uniforms.t.value=trace.material.uniforms.t.value=st.clock}
  else if(st.mode==='swing'){if(p.focus)st.t-=dt*.5;p.u=st.t/c.T;const x=tp.x;cutAim();tp.x=x;tp.z=6.0-1.7*Math.min(1,p.u);tp.y=1.98-.35*Math.min(1,p.u);if(st.press==null)$('mk').style.left=clamp(50+(st.t-c.T)*1000/9,0,83)+'%';A.ball.rotation.x-=dt*1.5;
    if(st.t>=c.T&&(st.press!=null||st.t>c.T+.3)){person3d(0);launch()}}
  else if(st.mode==='roll'||st.mode==='deck'){p.u+=dt/c.T;const slow=st.stop>0?0:st.slow;st.stop-=dt;st.acc+=dt*slow;let done=false;
    while(st.acc>=1/HZ&&!done){st.acc-=1/HZ;
      if(st.mode==='roll'){const L=st.lane;L.step();const w=L.w,a=Math.hypot(w.x,w.y,w.z)/HZ;if(a)A.ball.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(w.x,w.y,w.z).normalize(),a));const k=Math.exp(-L.t*13);A.ball.position.set(L.x+st.off.x*k,L.y+Math.max(0,st.off.y)*k,-L.d+st.off.z*k);
        if(!L.gutter&&L.d>=LANE-.3){analyse(p,L);st.deck=new Deck(st.pins,L,c.mass);st.mode='deck';st.first=true;st.t=0;hud()}else if(L.d>END+.4){A.ball.visible=A.blob.visible=false;analyse(p,L);finish(st.pins.map(q=>q&&[...q]));done=true}}
      else{done=st.deck.step();if((st.rn=(st.rn|0)+1)%4===0&&st.rec.length<100){const f=q=>{const t=q.translation(),r=q.rotation();return[t.x,t.y,t.z,r.x,r.y,r.z,r.w]};st.rec.push([f(st.deck.ball),...st.deck.pins.map(q=>q&&f(q))])}for(const[i,j,q]of st.deck.hits.splice(0)){hit(j,q.x);if(st.first){st.first=false;const f=clamp((st.lane.speed-5)/4,.4,1.2);st.stop=.055;st.shake=.05*f+.01;thud(.9);A.burst({x:(q.x+A.ball.position.x)/2,y:.13,z:q.z+.06},46,1.7);st.slow=.3;st.slowT=.62}else if(j>3)A.burst(q,5,.9)}
        if(done){const s=st.deck.standing();sync();st.deck.free();st.deck=null;finish(s)}}}
    if(st.mode==='clear')hud();if(st.deck)sync();if(st.slowT>0){st.slowT-=dt;if(st.slowT<=0)st.slow=1}
    const b=A.ball.position,z=Math.max(b.z+2.15,-(LANE-3.05));if(st.mode==='roll'&&st.lane.t<.42){tp.set(cp.x,1.5,3.9);tl.set(b.x*.5,.2,-9);fov=33}else{tp.set(b.z>-(LANE-4.5)?b.x*.75:tp.x*.985,.92-.16*Math.min(1,-b.z/12),z);tl.set(b.x*.4,b.z<-(LANE-6)?.13:.2,Math.max(b.z-3.4,-(LANE+.5)));fov=b.z<-(LANE-6)?33:38}
    if(st.mode==='roll'){A.blob.position.set(b.x,b.y<.09?-.07:.0025,b.z);A.blob.scale.setScalar(1)}else{A.blob.position.set(b.x,.0025,b.z);if(b.z<-END+.1)A.blob.visible=false}}
  else if(st.mode==='clear'){if(st.fast>1&&st.rep===1.9)st.rep=0;if(st.rep>0&&st.t>.7){if(st.fast>1)st.rep=.0001;const n=st.rec.length,i=Math.min(n-1,(1.9-st.rep)*34|0),F=st.rec[i];const put=(o,f)=>{o.position.set(f[0],f[1],f[2]);o.quaternion.set(f[3],f[4],f[5],f[6])};
      if(st.rep===1.9){st.keep=A.pins.map(q=>[q.position.clone(),q.quaternion.clone()]);const s=pk(p);tp.set(-s*.62,.62,-(LANE-1.05));tl.set(s*.05,.12,-(LANE+.5));fov=46;cut();$('msg').classList.add('low')}st.rep-=dt;st.t=.7001;put(A.ball,F[0]);A.ball.visible=true;F.slice(1).forEach((f,k)=>f&&put(A.pins[k],f));tp.x+=dt*.09*pk(p);
      if(st.rep<=0){st.rep=0;A.ball.visible=false;st.keep.forEach((k,j)=>{A.pins[j].position.copy(k[0]);A.pins[j].quaternion.copy(k[1])})}}else{
    const T0=(st.t-1-(st.win?1:0))*st.fast*1.25;const dz=-(LANE-.34),lift=(a,b)=>clamp((T0-a)/(b-a),0,1),e=u=>u*u*(3-2*u);
    if(st.win&&st.t>.45){if(!st.cutw){st.cutw=1;st.t2=0;const h=c.hand;tp.set(-h*.5,1.5,5.1);tl.set(h*.1,1.28,.6);fov=30;cut();$('msg').classList.add('low')}else{tp.z-=dt*.12}}else{tp.set(0,.84,-(LANE-3.3));tl.set(0,.16,-(LANE+.45));fov=33}
    if(T0>0&&!from.length)A.pins.forEach((q,i)=>from[i]=q.position.clone());
    A.rake.position.y=1.2-1.14*e(lift(0,.35))+1.14*e(lift(2.1,2.5));A.rake.position.z=dz-1.25*e(lift(.75,1.45))+1.25*e(lift(1.45,1.95));
    if(T0>0)A.pins.forEach((q,i)=>{const s=st.stand[i];if(s&&T0<1.7){q.position.y=from[i].y+1.3*e(lift(.3,.75))}else if(!s&&T0<1.7){if(q.position.z>A.rake.position.z-.12&&T0>.75)q.position.z=A.rake.position.z-.12;if(T0>1.45)q.visible=false}
      if(T0>=1.7){const n=st.next[i];q.visible=!!n;if(n){q.quaternion.set(0,0,0,1);q.position.set(n[0],CG+1.3*(1-e(lift(1.75,2.35))),n[1])}}});
    if(T0>2.6){from.length=0;st.pins=st.next;A.rake.position.set(0,1.2,dz);const w=st.cutw;st.cutw=0;$('msg').classList.remove('low');st.win=0;const f=st.after;st.after=null;f();if(w&&st.mode==='aim'){cutAim();cut()}}}}
  if(st.mode!=='menu')person3d(dt)}
  const on=(i,v)=>$(i).style.opacity=v?1:0,m=st.mode,hm=m!=='menu'&&me()?.human;A.aim.visible=hm&&(m==='aim'||m==='power');on('gauge',hm&&!me().easy&&m==='power');on('bar',hm&&m==='swing');on('info',m==='aim'||m==='power');on('stat',(m==='clear'||m==='deck')&&!!st.shot&&me()?.human&&!st.cutw);if(m!=='aim'&&m!=='swing')on('prompt',0);
  if(rollG)rollG.gain.setTargetAtTime(m==='roll'?.16+.02*st.lane.speed+(st.lane.gutter?.2:0):0,ac.currentTime,.05);
  A.front.intensity=m==='menu'&&ui.s!=='title'||m==='clear'&&st.win?14:42;
  A.sparks(dt*(st.stop>0?.1:st.slow));const k=1-Math.exp(-dt*(m==='roll'?6:4.5));cp.lerp(tp,k);cl.lerp(tl,k);cam.fov+=(fov-cam.fov)*k;st.shake*=Math.exp(-dt*7);
  const q=reduced?0:st.shake;cam.position.set(cp.x+(Math.random()-.5)*q,cp.y+(Math.random()-.5)*q,cp.z);cam.lookAt(cl);cam.updateProjectionMatrix();
  if(m==='roll'||m==='deck'){A.follow.position.set(A.ball.position.x+.5,2.2,A.ball.position.z+.9);A.follow.target.position.copy(A.ball.position)}else if(m!=='menu'){const g=me().m;A.follow.position.set(g.G.position.x+1.4,3.1,st.win?3.4:5.2);A.follow.target.position.set(g.G.position.x,1.1,st.win?.9:Math.max(.6,g.G.position.z-(m==='swing'?2:0)))}
  A.follow.intensity=m==='roll'||m==='deck'?7:m==='menu'?(ui.s==='bag'?14:11):st.win?12:20;A.follow.distance=m==='roll'||m==='deck'?6:9}
function sync(){st.deck.pins.forEach((p,i)=>{if(!p)return;const t=p.translation(),r=p.rotation();A.pins[i].position.set(t.x,t.y,t.z);A.pins[i].quaternion.set(r.x,r.y,r.z,r.w)});const t=st.deck.ball.translation(),r=st.deck.ball.rotation();A.ball.position.set(t.x,t.y,t.z);A.ball.quaternion.set(r.x,r.y,r.z,r.w)}
function gauge(){const p=me(),g=$('gauge'),h=248;g.children[0].style.height=st.pow*h+'px';g.children[1].style.bottom=6+(p.lastPow??.5)*h+'px';g.children[2].style.bottom=6+st.pow*h+'px';g.children[2].textContent=(C(p).v*(.88+.24*st.pow)).toFixed(1)+'km/h'}
function resetPins(){st.pins=RACK();from.length=0;A.pins.forEach((p,i)=>{p.visible=true;p.quaternion.set(0,0,0,1);p.position.set(SPOTS[i][0],CG,SPOTS[i][1])});A.rake.position.set(0,1.2,-(LANE-.34))}
// ── 메뉴
let ui={s:'title',i:0},pick=[0,8],bags=[],show3d=null,busy=0;
const MENU=[['CPU와 대결','cpu'],['한 노트북에서 둘이 대결','two'],['혼자 연습','solo']];
const need=()=>game.kind==='solo'?1:2,who=k=>game.kind==='solo'?'내':game.kind==='cpu'?(k?'CPU':'내'):(k?'2번 선수':'1번 선수');
const bar=(l,v)=>`<p>${l}<span class="bar"><i style="width:${Math.round(clamp(v,.04,1)*100)}%"></i></span></p>`;
function show(s,k=0){ui={s,i:0,k,sel:[]};st.mode='menu';document.body.classList.add('menu');$('msg').style.opacity=0;if(s==='char')ui.i=pick[k];if(s==='bag'){ui.sel=[...(bags[k]||bestBag(pick[k]))];ui.i=ui.sel[0]}if(s==='setup')ui.i=rows().length;view()}
const rows=()=>[...(game.kind==='two'?[['1번 선수 조작','c0'],['2번 선수 조작','c1']]:[['조작 방식','c0']]),...(game.kind==='cpu'?[['CPU 실력','lv']]:[]),['프레임 수','N']],rval=k=>k==='lv'?['쉬움','보통','어려움'][game.lv]:k==='N'?`${game.N}프레임`:game.ctl[+k[1]]?'간편':'프로';
function view(){const u=$('ui'),s=ui.s;u.className='s-'+s;const K=(...a)=>`<footer>${a.join('')}</footer>`;
  if(s==='title')u.innerHTML=`<h1>3D 볼링 대전</h1><nav>${MENU.map((m,i)=>`<button data-i="${i}" class="${i===ui.i?'on':''}">${m[0]}</button>`).join('')}</nav>`+K(kb(['↑','↓'],'고르기'),kb(['Enter'],'결정'));
  if(s==='char'){const c=PEOPLE[ui.i];u.innerHTML=`<h2>${who(ui.k)} 캐릭터</h2><div class="card"><h1>${c.n}</h1><b class="style">${c.st}</b><p class="d">${c.d}</p><p>${c.from}, ${c.hand>0?'오른손':'왼손'}</p>${bar('속도',(c.v-22)/9)}${bar('회전',c.rpm/560)}${bar('난이도',c.lv/4)}<p>난이도 ${LEVEL[c.lv]}, 평균 ${c.v}km/h, ${c.rpm}rpm</p></div><div class="roster">${PEOPLE.map((p,i)=>`<button data-i="${i}" class="${i===ui.i?'on':''}"><img src="char/${p.id}_p.jpg" alt=""><span>${p.n}</span></button>`).join('')}</div>`+K(kb(['←','→','↑','↓'],'고르기'),kb(['Enter'],'결정'),kb(['Esc'],'뒤로'));want(ui.i,ui.k===1&&pick[0]===ui.i)}
  if(s==='bag'){const b=BALLS[ui.i],my=ui.sel.filter(i=>!BALLS[i].hard).length,hd=ui.sel.length-my,ok=my===2&&hd===1;u.innerHTML=`<h2>${who(ui.k)} 볼 가방: 마이볼 2개와 하드볼 1개</h2><div class="list">${BALLS.map((x,i)=>`<button data-i="${i}" class="${i===ui.i?'on':''}"><i class="sw" style="background:radial-gradient(circle at 35% 30%,#fff8,transparent 30%),linear-gradient(135deg,${x.c[0]},${x.c[1]} 55%,${x.c[2]})"></i><b>${x.n}</b><span>${x.g}</span><u>${ui.sel.includes(i)?'담음':''}</u></button>`).join('')}</div><div class="card"><h1>${b.n}</h1><b class="style">${b.g}</b><p class="d">${b.d}</p>${bar('오일 위 마찰',(b.muO-.02)/.032)}${bar('끝에서 꺾임',b.muD*b.lat/.31)}</div>`+K(kb(['↑','↓'],'고르기'),kb(['Space'],'담기 (먼저 담은 공과 바뀜)'),ok?kb(['Enter'],'결정'):`<span>마이볼 ${my}/2, 하드볼 ${hd}/1</span>`,kb(['Esc'],'뒤로'))}
  if(s==='setup'){const r=rows(),k=r[ui.i]?.[1]||'';u.innerHTML=`<h2>경기 설정</h2><nav>${r.map((x,i)=>`<button data-i="${i}" class="${ui.i===i?'on':''}">${x[0]}<b>${rval(x[1])}</b></button>`).join('')}<button data-i="${r.length}" class="${ui.i===r.length?'on':''}">${busy?'불러오는 중':'경기 시작'}</button></nav><p class="help"><b>간편</b> 공이 휘어 갈 길을 보며 조준하고, 타이밍만 맞춥니다.</p><p class="help"><b>프로</b> 서는 쪽수, 에임 스팟, 파워, 회전을 직접 정합니다. 궤적은 던진 뒤에만 보입니다.</p>`+K(kb(['↑','↓'],'고르기'),kb(['←','→'],'바꾸기'),kb(['Enter'],'결정'),kb(['Esc'],'뒤로'))}
  if(s==='end'){const t=PL.map(total),w=PL[st.winner];u.innerHTML=`<h1>${PL.length>1?`${w.name} 승리`:`${t[0]}점`}</h1>${PL.length>1?`<p class="big">${PL.map((p,i)=>`${p.name} ${t[i]}`).join(' : ')}</p>`:''}<nav>${['다시 하기','캐릭터 다시 고르기','처음 화면'].map((x,i)=>`<button data-i="${i}" class="${i===ui.i?'on':''}">${x}</button>`).join('')}</nav>`+K(kb(['↑','↓'],'고르기'),kb(['Enter'],'결정'))}
  if(s==='pause')u.innerHTML=`<h2>잠시 멈춤</h2><nav>${['계속하기','처음 화면으로 나가기'].map((x,i)=>`<button data-i="${i}" class="${i===ui.i?'on':''}">${x}</button>`).join('')}</nav>`+K(kb(['↑','↓'],'고르기'),kb(['Enter'],'결정'));
  u.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i,same=ui.i===i;ui.i=i;audio();b.blur();if(ui.s==='char'&&!same||ui.s==='bag'){if(ui.s==='bag')toggle();view()}else if(ui.s==='setup'&&i<rows().length){change(1)}else enter()})}
function want(i,alt){show3d=null;const id=i+(alt?'b':'');want.id=id;getModel(i,alt).then(m=>{if(want.id===id&&ui.s==='char')show3d=m},()=>{if(want.id===id)$('ui').querySelector('.d').textContent='이 캐릭터 모형을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 골라 주세요.'})}
function toggle(){const i=ui.i,h=!!BALLS[i].hard,k=ui.sel.indexOf(i);if(k<0){const same=ui.sel.filter(j=>!!BALLS[j].hard===h);if(same.length>=(h?1:2))ui.sel.splice(ui.sel.indexOf(same[0]),1);ui.sel.push(i)}}
function change(d){const k=rows()[ui.i][1];if(k==='lv')game.lv=(game.lv+d+3)%3;else if(k==='N')game.N=game.N===10?5:10;else game.ctl[+k[1]]^=1;try{localStorage.bowl=JSON.stringify({N:game.N,lv:game.lv,ctl:game.ctl})}catch{}view()}
function enter(){const s=ui.s,i=ui.i,k=ui.k;click();
  if(s==='title'){game.kind=MENU[i][1];show('char',0)}
  else if(s==='char'){if(pick[k]!==i)bags[k]=null;pick[k]=i;if(k+1<need())show('char',k+1);else show('bag',0)}
  else if(s==='bag'){const my=ui.sel.filter(i=>!BALLS[i].hard),hd=ui.sel.filter(i=>BALLS[i].hard);if(my.length!==2||hd.length!==1)return;bags[k]=[...my,...hd];if(game.kind==='two'&&k===0)show('bag',1);else show('setup')}
  else if(s==='setup'){if(i<rows().length)change(1);else start()}
  else if(s==='end'){if(i===0)start();else if(i===1)show('char',0);else show('title')}
  else if(s==='pause'){if(i===0)resume();else{PL=[];resetPins();show('title')}}}
function back(){const s=ui.s,k=ui.k;if(s==='char')k?show('char',0):show('title');else if(s==='bag')k?show('bag',0):show('char',need()-1);else if(s==='setup')show('bag',game.kind==='two'?1:0);else if(s==='pause')resume()}
function pause(){if(st.mode==='menu'||st.mode==='load')return;st.held=st.mode==='power'?'aim':st.mode;const h=st.held,t=st.t;show('pause');st.heldT=t;st.held=h}
function resume(){document.body.classList.remove('menu');st.mode=st.held;st.t=st.heldT;if(st.mode==='swing'){st.mode='aim';me().u=0}hud()}
async function start(){if(busy)return;busy=1;if(ui.s==='setup')view();try{const n=need(),ms=[];for(let k=0;k<n;k++)ms.push(await getModel(pick[k],k===1&&pick[0]===pick[1]));
    hideAll();await Promise.resolve();PL=ms.map((m,k)=>{const c=pick[k],bag=game.kind==='cpu'&&k===1?bestBag(c):[...(bags[k]||bestBag(c))],nm=PEOPLE[c].n;return{c,m,bag,b:0,human:!(game.kind==='cpu'&&k===1),name:game.kind==='cpu'?(k?`CPU ${nm}`:nm):pick[0]===pick[1]&&n>1?`${nm} ${k+1}`:nm,rolls:[],first:true,fresh:true,oil:newOil(),aim:{},rev:0,u:0,extra:null,easy:game.ctl[k]?1:0,mo:0,focus:0,throws:0,last:null}});
    PL.forEach(p=>p.bag.forEach(mat));st.cur=0;st.off2=false;st.win=0;st.cutw=0;st.after=null;st.deck?.free();st.deck=null;guide.k='';st.rep=0;resetPins();document.body.classList.remove('menu');turn(0);cutAim();cut()}
  catch(e){console.error(e);$('ui').querySelector('footer').textContent='캐릭터를 불러오지 못했습니다. 인터넷 연결을 확인하고 Enter를 다시 눌러 주세요.'}busy=0}
const click=()=>{if(!ac)return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=520;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.07);o.connect(g).connect(out);o.start(t);o.stop(t+.08)};
// 메뉴 뒤의 3D 장면
let shown=null;function stage(dt){const s=ui.s,t=st.clock;A.aim.visible=false;if(s==='pause'){return}
  const m=s==='char'?show3d:s==='end'?PL[st.winner].m:null;if(shown&&shown!==m)shown.G.visible=false;if(s!=='end')PL.forEach(p=>p.m.G.visible=false);else PL.forEach(p=>{if(p.m!==m)p.m.G.visible=false});shown=m;A.ball.visible=A.blob.visible=false;
  if(s==='bag'){A.ball.visible=true;A.ball.material=mat(ui.i);A.ball.position.set(.0,1.12,3.0);A.ball.rotation.set(.5,t*.7,0);tp.set(.0,1.2,3.95);tl.set(.0,1.12,0);fov=34;A.follow.position.set(1.2,2.4,4.2);A.follow.target.position.copy(A.ball.position)}
  else if(m){m.G.visible=true;m.G.position.set(s==='end'?.55:-.12,0,1.5);m.G.rotation.y=s==='end'?-.2:Math.sin(t*.45)*.55;const bl=s==='char';pose(m.R,0,{idle:1,t,ball:bl,win:s==='end'?1:0});if(bl){A.ball.visible=true;A.ball.material=mat(bestBag(ui.i)[0]);A.ball.position.copy(m.R.ball).applyAxisAngle(new T.Vector3(0,1,0),m.G.rotation.y).add(m.G.position);A.ball.rotation.set(.4,m.G.rotation.y,0)}tp.set(-.12,1.28,5.7);tl.set(-.12,1.0,1.5);fov=30;A.follow.position.set(1.3,2.7,4.4);A.follow.target.position.set(0,1.15,1.5)}
  else{tp.set(Math.sin(t*.12)*1.1,1.15+Math.sin(t*.09)*.2,3.4);tl.set(0,.5,-10);fov=34}}
// ── 키보드: 글자가 아닌 키 위치를 읽어 한/영 상태와 무관
addEventListener('keydown',e=>{const c=e.code;if(/^(Space|Arrow|Enter|Tab)/.test(c)&&c!=='Tab')e.preventDefault();if(st.mode==='load')return;audio();
  if(c==='KeyG'&&!e.repeat){nextQ();return}
  if(st.mode==='menu'){const s=ui.s,n={title:3,char:10,bag:10,setup:rows().length+1,end:3,pause:2}[s];if(c==='Enter'||c==='NumpadEnter'||(c==='Space'&&s!=='bag')){if(!e.repeat)enter();return}if(c==='Escape'){back();return}if(s==='bag'&&c==='Space'){toggle();click();view();return}
    let d=0;if(s==='char')d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-5,ArrowDown:5}[c]||0;else d={ArrowUp:-1,ArrowDown:1}[c]||0;if(s==='setup'&&(c==='ArrowLeft'||c==='ArrowRight')&&ui.i<rows().length){change(c==='ArrowRight'?1:-1);return}
    if(d){ui.i=(ui.i+d+n)%n;click();view()}return}
  if(c==='Escape'){pause();return}const p=me();if(c==='Tab'){e.preventDefault();if(st.mode==='aim'&&p.human){oilM.visible=!oilM.visible;if(oilM.visible)drawOil()}return}if(st.mode==='clear'){if(c==='Space'&&!e.repeat)st.fast=2.6;return}if(!p.human)return;
  if(st.mode==='aim'){const a=aimOf(p);if(c==='ArrowLeft'||c==='ArrowRight'){if(!e.repeat){st.held_=c;st.shift=e.shiftKey;st.ht=0;move(c==='ArrowRight'?1:-1,e.shiftKey)}return}
    if(e.repeat)return;if(c==='ArrowUp'&&!p.easy)p.rev=Math.min(1,p.rev+1);else if(c==='ArrowDown'&&!p.easy)p.rev=Math.max(-1,p.rev-1);else if(c==='KeyQ'){p.b=(p.b+1)%3;A.ball.material=mat(p.bag[p.b]);if(!p.fresh&&p.easy)Object.assign(aimOf(p),spareAim(p,ballOf(p),keyPin(st.pins)[0],p.oil))}
    else if(c==='KeyC'){const b=p.bag[p.b];if(p.fresh)[a.board,a.ang]=line(p.c,b);else{Object.assign(a,spareAim(p,BALLS[b],keyPin(st.pins)[0],null));a.ang=Math.round(a.ang*10)/10}}
    else if(c==='KeyE'&&p.mo>=3){p.mo=0;p.focus=1;chime();grade('집중! 막대가 느려집니다','p')}
    else if(c==='Space'){st.held_=0;oilM.visible=false;if(p.easy){st.pow=.5;st.mode='swing';st.t=0;st.press=null}else{st.mode='power';st.pow=0;gauge()}}else return;hud()}
  else if(st.mode==='swing'&&c==='Space'&&!e.repeat&&st.press==null){const late=clamp(performance.now()-e.timeStamp,0,40),err=st.t*1000-late-C(p).T*1000;if(err>-450){st.press=Math.round(err*4)/4;$('mk').style.left=clamp(50+st.press/9,0,83)+'%'}}});
function move(d,shift){const p=me(),a=aimOf(p),h=C(p).hand,s=d*h;if(p.easy)a.ang=clamp(a.ang+s*step1,-8,8);else{let t=target(p,a);if(shift)t=clamp(t-s*.25,1,39);else a.board=clamp(Math.round((a.board-s*.5)*2)/2,2,37);a.ang=clamp(Math.atan((a.board-t)*BOARD/ARW)*180/Math.PI,-8,8)}hud()}
function nudge(dt){if(!st.held_||st.mode!=='aim')return;st.ht+=dt;while(st.ht>.26){st.ht-=.035;move(st.held_==='ArrowRight'?1:-1,st.shift)}}
addEventListener('keyup',e=>{if(e.code===st.held_)st.held_=0});
addEventListener('keyup',e=>{if(e.code==='Space'&&st.mode==='power'&&me().human){st.mode='swing';st.t=0;st.press=null;hud()}});
addEventListener('blur',()=>{st.held_=0;if(st.mode==='power'&&me().human){st.mode='aim';hud()}});
// ── 품질
let auto=true,fr=[],lastT=0;function size(){const w=innerWidth,h=innerHeight,p=Math.min(devicePixelRatio||1,[.85,1.25,2][Q]);R.setPixelRatio(p);R.setSize(w,h,false);comp.setPixelRatio(p);comp.setSize(w,h);cam.aspect=w/h;A.setQuality(Q,w*p,h*p)}
const nextQ=()=>{auto=false;setQ((Q+1)%3)};
function setQ(q){Q=q;bloom.enabled=q>0;comp.renderTarget1.samples=comp.renderTarget2.samples=q>0?4:2;comp.renderTarget1.dispose();comp.renderTarget2.dispose();size();hud()}
function draw(){A.reflect(cam);comp.render()}
function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-lastT)/1000||.016);if(auto&&lastT&&t-lastT<500&&!document.hidden){fr.push(t-lastT);if(fr.length>90){fr.sort((a,b)=>a-b);if(fr[45]>24&&Q>0)setQ(Q-1);fr=[]}}lastT=t;tick(dt);draw()}
await ready;A=build(R);A.ball.material=mat(7);resetPins();guideInit();
{const rt=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,samples:4});comp=new EffectComposer(R,rt);comp.addPass(new RenderPass(A.S,cam));bloom=new UnrealBloomPass(new T.Vector2(512,256),.26,.5,1.15);comp.addPass(bloom);comp.addPass(new OutputPass())}
size();addEventListener('resize',size);$('boot').remove();show('title');
if(test)window.__g={st,tick,draw,R,cam,cut,setQ,hud,A,game,get PL(){return PL},get ui(){return ui},pick,show,start,enter,launch,view,aimOf,total,model,get rib(){return rib}};else requestAnimationFrame(loop);
