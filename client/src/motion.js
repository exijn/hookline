// 투구 동작. 손과 발이 갈 곳을 정하면 팔다리 관절을 역으로 풀어 맞춘다
import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u)};
// 키프레임 보간 (부드러운 3차 곡선)
const key=(K,u)=>{const n=K.length;if(u<=K[0][0])return K[0][1];if(u>=K[n-1][0])return K[n-1][1];let i=0;while(u>K[i+1][0])i++;const[a,p]=K[i],[b,q]=K[i+1],h=b-a,s=k=>k<=0||k>=n-1?0:(K[k+1][1]-K[k-1][1])/(K[k+1][0]-K[k-1][0]),t=(u-a)/h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*p+(t3-2*t2+t)*h*s(i)+(-2*t3+3*t2)*q+(t3-t2)*h*s(i+1)};
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1),qa=(a,r)=>new T.Quaternion().setFromAxisAngle(a,r);
const basis=(d,p)=>{const y=d.clone().normalize(),x=V().crossVectors(y,p);if(x.lengthSq()<1e-6)x.set(1,0,0);x.normalize();const z=V().crossVectors(x,y);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))};
const aimQ=(d0,p0,d,p)=>basis(d,p).multiply(basis(d0,p0).invert());
// Each stride gives lift-off, touch-down and the local ankle position at touch-down.
const FOUR = {
  throw: [[.025,.205,.49], [.44,.66,1.75]],
  slide: [[.215,.43,1.08], [.67,.845,2.31]]
};
const FIVE = {
  throw: [[.15,.31,.66], [.47,.66,1.75]],
  slide: [[.015,.145,.30], [.315,.46,1.14], [.67,.845,2.31]]
};
const TRAIL = [.85,1.23,2.28];
const SLIDE_END = .985;
// Follow-through angle, cross-body reach (m), and forearm turn (radians).
const FINISH = {
  tom: [.05,0,.02], james: [-.13,.025,-.10], victor: [.27,-.09,.18],
  emma: [.13,.095,.23], grace: [.10,-.14,-.27], otto: [-.40,.055,.42],
  ryan: [.34,.105,.26], chloe: [.25,.17,.37], max: [.43,.17,.45],
  tyler: [.17,.04,.13]
};
const footprint = (R,s) => s === (R.c.hand > 0 ? 'R' : 'L') ? 'throw' : 'slide';
const strides = (R,s) => (R.c.two ? FIVE : FOUR)[footprint(R,s)];

export function footPhase(R,s,u) {
  const side = footprint(R,s);
  if (side === 'slide' && u >= strides(R,s).at(-1)[1] && u < SLIDE_END) return 'sliding';
  if (strides(R,s).some(([from,to]) => u >= from && u < to)) return 'swinging';
  if (side === 'throw' && u >= TRAIL[0] && u < TRAIL[1]) return 'swinging';
  return 'planted';
}

function approachFoot(R,s,u,ankleY) {
  const trailing = footprint(R,s) === 'throw', h = R.c.hand, k = R.k;
  let z = trailing ? 0 : .02, x = trailing ? .105 : -.105, lift = 0, pitch = 0, yaw = 0;
  for (const [from,to,next] of strides(R,s)) {
    if (u < from) break;
    const phase = clamp((u-from)/(to-from));
    z += (next-z)*ease(phase);
    const arc = 16*phase**2*(1-phase)**2;
    lift = .10*arc;
    pitch = .36*arc*(.7-phase);
    if (u < to) break;
  }
  if (trailing && u >= TRAIL[0]) {
    const t = clamp((u-TRAIL[0])/(TRAIL[1]-TRAIL[0])), f = ease(t);
    z += (TRAIL[2]-z)*f;
    x -= .26*f;
    lift = .18*16*t**2*(1-t)**2;
    pitch = .95*16*t**2*(1-t)**2;
    yaw = -h*.36*f;
  } else if (!trailing) {
    const from = strides(R,s).at(-1)[1];
    const end = Math.min(2.69, ((R.rel?.z ?? 3.1)+.02-R[s].toe.distanceTo(R[s].ank))/k);
    if (u >= from) z += (end-z)*ease((u-from)/(SLIDE_END-from));
  }
  return {p:V(-h*x*k,ankleY+lift*k,z*k),f:pitch,y:yaw};
}
export function rig(P,c){const r=n=>P.bones[n].userData.r,R={P,c,len:{},off:{}};for(const s of'LR'){R[s]={hip:r('thigh'+s),knee:r('shin'+s),ank:r('foot'+s),toe:r('toe'+s),sh:r('uarm'+s),el:r('farm'+s),wr:r('hand'+s),f:r('f1'+s),th:r('thumb'+s)}}R.leg=R.L.hip.distanceTo(R.L.knee)+R.L.knee.distanceTo(R.L.ank);R.arm=R.L.sh.distanceTo(R.L.el)+R.L.el.distanceTo(R.L.wr);R.hipH=r('hips').y;
  R.ball=V();const p=pose(R,1,{});R.rel=p.clone();R.stride=2.62*R.k;return R}
// u: 0 = 준비, 1 = 놓는 순간, 1.6 = 마무리. o.idle: 서 있기, o.win: 환호, o.t: 시간
export function pose(R,u,o){const B=R.P.bones,c=R.c,h=c.hand,A=h>0?'R':'L',O=h>0?'L':'R',k=R.k=R.leg/.87,two=c.two,wq={},wp={},t=o.t||0,idle=o.idle?1:0,win=o.win||0;
  const lat=v=>-h*v; // 던지는 손 쪽으로 v
  const walk=!idle,hz=walk?key([[0,0],[.22,.22],[.45,.82],[.7,1.62],[.9,2.33],[1,2.54],[1.25,2.62]],u)*k:0;
  const br=Math.sin(t*1.7)*.004,low=walk?key([[0,.985],[.22,.975],[.45,.96],[.7,.92],[1,.735],[1.25,.73],[1.7,.80]],u):.988;
  const ankH=R.L.ank.y,hy=ankH+R.leg*low+(R.hipH-R.L.hip.y)+br-(win?Math.abs(Math.sin(t*6))*.02*win:0);
  const lean=walk?key([[0,.10],[.25,.16],[.7,.48],[1,.80],[1.2,.66],[1.7,.4]],u):.03-win*.08;
  const yaw=lat(1)*(walk?key([[0,0],[.45,.04],[.72,-.30*Math.min(1.3,c.back/75)],[1,.03],[1.3,.22]],u):0),side=walk?key([[0,0],[.7,.04],[1,.20],[1.3,.13],[1.7,.06]],u)*lat(-1)*-1:0;
  const hips=V(walk?lat(key([[0,0],[.45,.02],[1,-.07],[1.5,-.08]],u)):Math.sin(t*.8)*.008,hy,hz);
  const setW=(n,q)=>{const b=B[n],pn=b.parent.isBone?b.parent.name:null;wq[n]=q;b.quaternion.copy(pn?wq[pn].clone().invert().multiply(q):q);wp[n]=pn?wp[pn].clone().add(b.position.clone().applyQuaternion(wq[pn])):b.position};
  const Q=(p,y,r)=>qa(Y,y).multiply(qa(X,p)).multiply(qa(Z,r));
  const st=.105*k;
  const legs=walk?Object.fromEntries([... 'LR'].map(s=>[s,approachFoot(R,s,u,ankH)])):{
    [A]:{p:V(lat(st*1.25),ankH,-.02),f:0,y:lat(.22)},
    [O]:{p:V(lat(-st*1.25),ankH,.05),f:0,y:lat(-.16)}
  };
  // Lower the pelvis before the solver has to pull a foot towards the hips.
  // The delivery height is preserved at release.
  if(walk&&u!==1){
    const q=Q(lean*.35,yaw*.35,side*.3);
    let limit=Infinity;
    for(const s of 'LR'){
      const r=R[s], target=legs[s].p;
      const hip=hips.clone().add(B['thigh'+s].position.clone().applyQuaternion(q));
      const extension=(r.hip.distanceTo(r.knee)+r.knee.distanceTo(r.ank))*.973;
      const span=(hip.x-target.x)**2+(hip.z-target.z)**2;
      const rise=Math.sqrt(Math.max(.04,extension**2-span));
      limit=Math.min(limit,target.y+rise-(hip.y-hips.y));
    }
    const drop=hips.y-limit, cushion=.04*k;
    if(drop> -cushion){
      const softDrop=drop>=cushion?drop:(drop+cushion)**2/(4*cushion);
      hips.y-=softDrop*(1-ease((u-.945)/.055)+ease((u-1)/.13));
    }
  }
  B.hips.position.copy(hips);
  setW('hips',Q(lean*.35,yaw*.35,side*.3));setW('spine',Q(lean*.7,yaw*.6,side*.7));setW('chest',Q(lean+Math.sin(t*1.7)*.008,yaw,side));setW('neck',Q(lean*.55,yaw*.4,side*.3));setW('head',Q(lean*.15+(o.look?.0:0)-win*.12,(o.yaw||0)+yaw*.1,(o.tilt||0)));
  for(const s of'LR')setW('clav'+s,wq.chest.clone().multiply(qa(Z,win*(s===A?.25:0)*(s==='L'?1:-1))));
  // 발
  for(const s of'LR'){const L=legs[s],r=R[s],l1=r.hip.distanceTo(r.knee),l2=r.knee.distanceTo(r.ank);setW('thigh'+s,wq.hips.clone());const a=wp['thigh'+s];const pole=V(Math.sin(L.y)*.6+(s==='L'?.12:-.12),0,1);const K=ik(a,L.p,l1,l2,pole);
    setW('thigh'+s,aimQ(r.knee.clone().sub(r.hip),Z,K.j.clone().sub(a),pole));setW('shin'+s,aimQ(r.ank.clone().sub(r.knee),Z,K.e.clone().sub(K.j),pole));setW('foot'+s,qa(Y,L.y).multiply(qa(X,L.f)));setW('toe'+s,qa(Y,L.y).multiply(qa(X,L.f*.35)))}
  // 팔
  const arm=(s,target,pole,twist,curl,thumb=.3,bendW=0,grip=0)=>{const r=R[s],l1=r.sh.distanceTo(r.el),l2=r.el.distanceTo(r.wr);setW('uarm'+s,wq['clav'+s].clone());const a=wp['uarm'+s],K=ik(a,target,l1,l2,pole);
    setW('uarm'+s,aimQ(r.el.clone().sub(r.sh),V(0,0,-1),K.j.clone().sub(a),pole));const d=K.e.clone().sub(K.j).normalize();const fq=aimQ(r.wr.clone().sub(r.el),V(0,0,-1),d,pole);setW('farm'+s,qa(d,twist*.55).multiply(fq));
    const hd=r.f.clone().sub(r.wr).normalize(),w=V().crossVectors(hd,r.th.clone().sub(r.wr)).normalize(),ax=V().crossVectors(w,hd).normalize();const hq=qa(d,twist).multiply(fq).multiply(qa(ax,bendW*(s==='L'?1:-1)));setW('hand'+s,hq);
    const f=(n,a)=>{const q=hq.clone().multiply(qa(ax,a*(s==='L'?1:-1)));setW(n+s,q)};const bend=v=>{f('f1',v);f('f2',v*1.9);f('f3',v*2.6)};bend(curl);
    // Holding the ball: close the fingers until the last joint rests on its surface.
    if(grip){const pc=w.clone().applyQuaternion(hq).multiplyScalar(s==='L'?-1:1),bc=K.e.clone().addScaledVector(hd.clone().applyQuaternion(hq),.085).addScaledVector(pc,.1085*.98);let lo=.05,hi=1;for(let i=0;i<12;i++){const v=(lo+hi)/2;bend(v);if(wp['f3'+s].distanceTo(bc)>.1085+.007)lo=v;else hi=v}bend(lo)}
    setW('thumb'+s,hq.clone().multiply(qa(hd,thumb*(s==='L'?-1:1))));
    const palm=w.clone().applyQuaternion(hq).multiplyScalar(s==='L'?-1:1),dir=hd.applyQuaternion(hq);return{w:K.e,palm,dir}};
  const sh=wp['clav'+A].clone().add(B['uarm'+A].position.clone().applyQuaternion(wq['clav'+A])),so=wp['clav'+O].clone().add(B['uarm'+O].position.clone().applyQuaternion(wq['clav'+O]));
  let main,off;const RBm=.1085,al=R.arm;
  const hold=V(lat(.13),sh.y-.25*k,wp.chest.z+.30*k);
  if(idle){const rest=(s,i)=>{const b=s===A?sh:so;return V(b.x+(s==='L'?1:-1)*(.10+(o.fold||0)*.05),b.y-al*.965,b.z+.05+Math.sin(t*.9+i)*.006)};
    if(o.ball){hold.y+=br;main=arm(A,V(lat(.10),hold.y-.05,hold.z-.03),V(lat(.55),-.3,-.8),lat(-1)*-1.9*0+(A==='R'?-1:1)*1.5,.28,.3,0,1);off=arm(O,V(lat(-.10),hold.y+.0,hold.z+.0),V(lat(-.75),-.4,-.5),(O==='R'?-1:1)*.9,.25)}
    else{const f=win;const up=V(sh.x+lat(.13),sh.y+.27+Math.sin(t*7)*.05,sh.z+.13);const r1=rest(A,0).lerp(up,f);main=arm(A,r1,V(lat(.5+f*.3),-.4*f-.2,-.8+f*.5),(A==='R'?-1:1)*f*.7,.35+f*.6,.3+f*.3);const o2=rest(O,2).lerp(V(so.x+lat(-.12),so.y-.30,so.z+.22),f*.9);off=arm(O,o2,V(lat(-.6),-.2,-.8),0,.35+f*.6,.3+f*.3)}}
  else{const bk=c.back*Math.PI/180;
    const [finishAngle,finishAcross,finishTurn]=FINISH[c.id]||FINISH.tom;
    const finish=ease((u-1)/.22);
    const th=key([[0,.62],[.18,1.02],[.30,.55],[.44,-.1],[.62,-bk*.93],[.72,-bk],[.84,-bk*.55],[.95,-.12],[1,.16],[1.12,1.35],[1.3,2.25],[1.7,2.45]],u)
      + finish*finishAngle;
    const ln=al*key([[0,.72],[.18,.8],[.42,.965],[.8,.965],[.9,two?.86:c.back>88?.90:.955],[1,.965],[1.2,.93],[1.35,.72],[1.7,.66]],u);const inn=key([[0,.02],[.5,.03],[.72,-.02],[1,.045],[1.3,-.10],[1.7,-.16]],u);
    const sw=V(sh.x+lat(inn),sh.y-Math.cos(th)*ln,sh.z+Math.sin(th)*ln);const m=1-ease(u/.16);const tg=sw.lerp(V(lat(.10),hold.y-.05,hold.z-.03),m);
    const lowSwing=clamp((62-c.back)/17);
    const clearance=key([[0,0],[.22,.025],[.48,.13],[.67,.12],[.74,.155],[.81,.28],[.86,.31],[.91,.27],[1,0],[1.7,0]],u)
      + lowSwing*key([[.62,0],[.72,.072],[.79,.08],[.87,0]],u);
    tg.x+=lat((clearance-finish*finishAcross)*k);
    const tw=(A==='R'?-1:1)*(key([[0,1.5],[.2,1.5],[.5,1.35],[.86,c.back>88?1.9:1.45],[1,1.25],[1.15,.55],[1.6,.4]],u)+finish*finishTurn);
    // The thumb leaves the ball before the fingers do (REALISM.md#grip): it starts opening at
    // u=.85, well before the fingers' own curl change at u=1.02. No thumb at all for two-handers
    // and the thumbless (타일러): it stays open the whole approach, not just on release.
    const thumbCurl=(c.two||c.id==='tyler')?.05:(u<.85?.3:u<.98?.3-(u-.85)/.13*.25:.05);
    main=arm(A,tg,V(lat(.35+.3*m),-.15,-1+(u>1?clamp((u-1)*4)*.55:0)).add(V(0,u>1?-clamp((u-1)*4)*.8:0,0)),tw,u<1.02?.36:.5,thumbCurl,0,u<1.02);
    const bc=center(main,RBm);
    const releaseSupport=ease((u-(two?.25:.15))/(two?.22:.24));
    const reach=key([[0,.21],[.43,.43],[.74,.58],[1,.55],[1.5,.47]],u)*k;
    const bal=V(so.x+lat(-reach),so.y-key([[0,.32],[.48,.21],[.78,.02],[1,.04],[1.5,.18]],u)*k,so.z+key([[0,.17],[.5,.05],[.88,-.12],[1.4,-.08]],u)*k);
    const sup=bc.clone().add(V(lat(-.108*k),-.055*k,.015*k));
    const cur=sup.lerp(bal,releaseSupport);
    off=arm(O,cur,V(lat(-.88),-.45,-.5),(O==='R'?-1:1)*(1-releaseSupport)*.85,.25)}
  R.ball.copy(center(main,RBm));return R.ball}
const center=(m,r)=>m.w.clone().addScaledVector(m.dir,.085).addScaledVector(m.palm,r*.98);
function ik(a,t,l1,l2,pole){const d=t.clone().sub(a);let L=d.length();const m=(l1+l2)*.999;const e=L>m?a.clone().addScaledVector(d,m/L):t.clone();L=Math.min(L,m);L=Math.max(L,Math.abs(l1-l2)+.02);const n=e.clone().sub(a).normalize(),x=(l1*l1-l2*l2+L*L)/(2*L),y=Math.sqrt(Math.max(0,l1*l1-x*x)),p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize();return{j:a.clone().addScaledVector(n,x).addScaledVector(p,y),e}}
