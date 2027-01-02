// 투구 동작. 손과 발이 갈 곳을 정하면 팔다리 관절을 역으로 풀어 맞춘다
import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u)};
const rad=d=>d*Math.PI/180;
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
const TRAIL = [.85, 1.23, 1.80];
const SLIDE_END = .985;
// One body language per bowler. Angles are degrees; ball offsets and finish reach are metres.
// The approach adjustments taper to zero at u=1, preserving the exact release point and timing.
const BODY = {
  tom:    {s:{ballY:-.05,ballX:0,lean:5,yaw:0,side:0,feet:.09}, a:{top:0,late:-3,yaw:0,side:0,cup:0,turn:0}, f:{angle:-70,across:-.08,turn:1,length:.55,lean:0,yaw:0,side:0,wrist:0}},
  james:  {s:{ballY:.03,ballX:0,lean:10,yaw:0,side:0,feet:.11}, a:{top:2,late:0,yaw:0,side:0,cup:5,turn:0}, f:{angle:-40,across:0,turn:-6,length:.73,lean:2,yaw:0,side:0,wrist:0}},
  victor: {s:{ballY:.13,ballX:.03,lean:12,yaw:-8,side:2,feet:.12}, a:{top:5,late:5,yaw:25,side:4,cup:12,turn:15}, f:{angle:-8,across:-.09,turn:10,length:.82,lean:4,yaw:12,side:4,wrist:8}},
  emma:   {s:{ballY:.11,ballX:.02,lean:12,yaw:-4,side:2,feet:.10}, a:{top:3,late:1,yaw:15,side:5,cup:10,turn:12}, f:{angle:-30,across:.095,turn:13,length:.68,lean:0,yaw:8,side:5,wrist:14}},
  grace:  {s:{ballY:.04,ballX:.12,lean:8,yaw:7,side:3,feet:.12}, a:{top:-1,late:-3,yaw:-8,side:2,cup:4,turn:-26}, f:{angle:-35,across:-.18,turn:-28,length:.68,lean:0,yaw:-12,side:7,wrist:-18}},
  otto:   {s:{ballY:-.12,ballX:-.02,lean:2,yaw:0,side:0,feet:.07}, a:{top:-5,late:-8,yaw:3,side:0,cup:2,turn:35}, f:{angle:-130,across:-.16,turn:35,length:.50,lean:-8,yaw:0,side:0,wrist:25}},
  // MO.1 fault #2: both hands stayed on the ball only until u=.66 (support), and a separate
  // chest-clearance nudge (see the two-handed branch of pose()) pushed the support hand another
  // 10cm off the ball's surface from u=.2 - together they made the off hand look like it had let
  // go in the middle of the backswing. support now holds until release is genuinely starting.
  ryan:   {s:{ballY:-.09,ballX:.06,lean:25,yaw:-15,side:9,feet:.14}, a:{top:16,late:25,yaw:68,side:16,cup:22,turn:20,support:.80}, f:{angle:-8,across:.105,turn:15,length:.82,lean:7,yaw:18,side:12,wrist:8}},
  chloe:  {s:{ballY:-.02,ballX:-.04,lean:20,yaw:-20,side:12,feet:.13}, a:{top:13,late:20,yaw:66,side:22,cup:18,turn:27,support:.80}, f:{angle:10,across:.17,turn:21,length:.76,lean:4,yaw:25,side:18,wrist:18}},
  max:    {s:{ballY:.14,ballX:.05,lean:12,yaw:-10,side:2,feet:.12}, a:{top:7,late:5,yaw:40,side:8,cup:30,turn:30}, f:{angle:-6,across:.17,turn:26,length:.83,lean:-15,yaw:20,side:5,wrist:20}},
  tyler:  {s:{ballY:.09,ballX:.02,lean:12,yaw:-5,side:3,feet:.11}, a:{top:6,late:9,yaw:18,side:6,cup:42,turn:20}, f:{angle:10,across:.04,turn:8,length:.78,lean:-4,yaw:9,side:4,wrist:27}},
  sofia:  {s:{ballY:.05,ballX:0,lean:9,yaw:-3,side:1,feet:.10}, a:{top:3,late:1,yaw:10,side:3,cup:6,turn:5}, f:{angle:-45,across:.02,turn:-3,length:.75,lean:1,yaw:5,side:3,wrist:3}},
  henry:  {s:{ballY:.10,ballX:.04,lean:10,yaw:-6,side:2,feet:.13}, a:{top:4,late:3,yaw:20,side:5,cup:20,turn:18}, f:{angle:-15,across:.12,turn:18,length:.70,lean:-6,yaw:10,side:4,wrist:16}},
  maya:   {s:{ballY:-.03,ballX:-.02,lean:14,yaw:-12,side:7,feet:.11}, a:{top:8,late:12,yaw:40,side:13,cup:12,turn:16,support:.80}, f:{angle:5,across:.10,turn:13,length:.72,lean:2,yaw:15,side:11,wrist:11}},
  leo:    {s:{ballY:-.02,ballX:.02,lean:6,yaw:2,side:1,feet:.10}, a:{top:1,late:-2,yaw:5,side:1,cup:2,turn:8}, f:{angle:-60,across:-.05,turn:4,length:.60,lean:-2,yaw:2,side:2,wrist:2}},
  lucy:   {s:{ballY:.02,ballX:-.05,lean:22,yaw:-18,side:11,feet:.12}, a:{top:15,late:22,yaw:62,side:20,cup:16,turn:24}, f:{angle:8,across:.15,turn:18,length:.74,lean:5,yaw:22,side:15,wrist:15}}
};
// One celebration per bowler. arms: [out, up, forward, curl, palm direction] from the shoulder, throwing hand
// first; body: dip and lean of the body, head back and tilt. t is time in seconds.
const osc=(t,f)=>Math.sin(t*f),beat=(t,f)=>Math.max(0,Math.sin(t*f))**2;
const clap=(t,w)=>{const g=.035+.10*Math.abs(Math.sin(t*7)),q=[g-w,-.14,.30,.14,[-1,.1,.1]];return[q,q]};
// Every bowler moves with the whole body: weight shifts from foot to foot (sway), bounces and turns.
const CHEER={
  tom:   {arms:t=>{const b=beat(t,5.5);return[[.15,.16+.24*b,.20,1.5,[-.3,0,1]],[.13,-.40+.10*b,.16,1.1,[-1,0,0]]]},body:t=>({dip:.035*(1-beat(t,5.5)),lean:-.05+.07*(1-beat(t,5.5)),head:.07*beat(t,5.5),tilt:.05*osc(t,2.7),sway:.020*osc(t,2.75),turn:.07*osc(t,2.75)})},
  james: {arms:clap,body:t=>({dip:.012+.010*beat(t,7),lean:.05,head:-.02+.05*osc(t,3.5),tilt:.06*osc(t,2.3),sway:.018*osc(t,2.3),turn:.10*osc(t,2.3)})},
  victor:{arms:t=>[[.13,-.02+.19*osc(t,7),.30,1.5,[-1,0,.1]],[.17,-.36+.05*osc(t,7),.10,1.5,[-1,0,0]]],body:t=>({dip:.05+.035*beat(t,7),lean:.10+.05*osc(t,7),head:.04*osc(t,7),tilt:0,sway:.012*osc(t,3.5),turn:.12*osc(t,3.5)})},
  emma:  {arms:t=>{const x=.05*osc(t,4);return[[.22+x,.40+.05*osc(t,8),.10,.12,[-.2,0,1]],[.22-x,.40+.05*osc(t,8),.10,.12,[-.2,0,1]]]},body:t=>({dip:-.012+.055*beat(t,4),lean:-.04,head:.10,tilt:.08*osc(t,4),sway:.030*osc(t,4),turn:.10*osc(t,4)})},
  grace: {arms:(t,w)=>{const g=.035+.07*Math.abs(Math.sin(t*8));return[[g-w,-.10,.26,.2,[-1,.1,.1]],[g-w,-.10,.26,.2,[-1,.1,.1]]]},body:t=>({dip:.035*beat(t,4),lean:.03,head:.04,tilt:.13*osc(t,4),sway:.022*osc(t,4),turn:.08*osc(t,4)})},
  otto:  {arms:t=>{const n=ease((t%2.6)/.5)*(1-ease(((t%2.6)-1.5)/.6));return[[.02-.13*n,.24-.46*n,.22+.02*n,.2,[-.2,0,.9-1.9*n]],[.08,-.50,.02,.3,[-1,0,0]]]},body:t=>{const n=ease((t%2.6)/.5)*(1-ease(((t%2.6)-1.5)/.6));return{dip:.012*n,lean:.04+.30*n,head:.04-.10*n,tilt:.03*osc(t,2.4),sway:.010*osc(t,2.4),turn:.05*osc(t,1.2)}}},
  ryan:  {arms:t=>{const b=beat(t,6);return[[.17,.24+.15*b,.14,1.5,[-.3,0,1]],[.17,.24+.15*b,.14,1.5,[-.3,0,1]]]},body:t=>({dip:.05*(1-beat(t,6)),lean:-.08+.08*(1-beat(t,6)),head:.12,tilt:.05*osc(t,3),sway:.018*osc(t,3),turn:.12*osc(t,3)})},
  chloe: {arms:t=>[[.13+.10*osc(t,6),.38,.14,.12,[-.3,0,.9]],[.13,-.30,.02,.55,[-1,0,-.3]]],body:t=>({dip:.022*beat(t,3),lean:-.03,head:.06,tilt:-.08+.07*osc(t,3),sway:.026*osc(t,3),turn:.12*osc(t,3)})},
  max:   {arms:t=>{const b=beat(t,4.5);return[[.17,-.24+.12*b,.24,1.5,[-1,.2,-.2]],[.17,-.24+.12*b,.24,1.5,[-1,.2,-.2]]]},body:t=>({dip:.04+.045*beat(t,4.5),lean:.10-.18*beat(t,4.5),head:.20*beat(t,4.5),tilt:0,sway:.010*osc(t,2.25),turn:.08*osc(t,2.25)})},
  tyler: {arms:t=>[[.18+.12*osc(t,8),.32,.20,.1,[-.1,0,1]],[.13,-.42,.14,.3,[-1,0,0]]],body:t=>({dip:.018*beat(t,4),lean:-.02,head:.04,tilt:.08*osc(t,4),sway:.020*osc(t,4),turn:.10*osc(t,4)})},
  sofia: {arms:t=>{const x=.05*osc(t,5);return[[.20+x,.35+.06*osc(t,7),.12,.15,[-.2,0,1]],[.20-x,.35+.06*osc(t,7),.12,.15,[-.2,0,1]]]},body:t=>({dip:-.01+.05*beat(t,5),lean:-.03,head:.09,tilt:.07*osc(t,3.2),sway:.024*osc(t,3.2),turn:.09*osc(t,3.2)})},
  henry: {arms:t=>{const b=beat(t,3.5);return[[.16,-.20+.18*b,.20,1.2,[-1,.1,0]],[.16,-.20+.18*b,.20,1.2,[-1,.1,0]]]},body:t=>({dip:.06+.05*beat(t,3.5),lean:.12,head:.10*beat(t,3.5),tilt:.04*osc(t,2),sway:.014*osc(t,2),turn:.07*osc(t,2)})},
  maya:  {arms:t=>{const b=beat(t,6.5);return[[.15,.10+.20*b,.18,1.3,[-.3,0,1]],[.15,.10+.20*b,.18,1.3,[-.3,0,1]]]},body:t=>({dip:.03*(1-beat(t,6.5)),lean:-.06+.06*(1-beat(t,6.5)),head:.09,tilt:.06*osc(t,3),sway:.020*osc(t,3),turn:.10*osc(t,3)})},
  leo:   {arms:t=>[[.10+.08*osc(t,5),.18,.10,.4,[-.5,0,.7]],[.10,-.34,.06,.3,[-1,0,0]]],body:t=>({dip:.015*beat(t,3.5),lean:.02,head:.05,tilt:.05*osc(t,2.5),sway:.012*osc(t,2.5),turn:.06*osc(t,2.5)})},
  lucy:  {arms:t=>{const b=beat(t,4.5);return[[.18,-.22+.14*b,.24,1.4,[-1,.2,-.1]],[.18,-.22+.14*b,.24,1.4,[-1,.2,-.1]]]},body:t=>({dip:.045+.04*beat(t,4.5),lean:.09-.16*beat(t,4.5),head:.16*beat(t,4.5),tilt:0,sway:.012*osc(t,2.3),turn:.07*osc(t,2.3)})}
};
// Face while celebrating; open and wide breathe with the cheer.
const DEEP={tom:.75,otto:.45,grace:.85};
const GLAD={tom:{smile:1.15,open:.55,wide:.6},james:{smile:1.2,open:.12,wide:.6},victor:{focus:.5,open:.85,wide:.2,smile:.3},emma:{smile:1.2,open:.5,wide:.5},grace:{smile:1.2,open:.25,wide:.35},otto:{smile:1.2,open:.18,wide:.5},ryan:{smile:1.1,open:.7,wide:.5},chloe:{smile:1.1,open:.3,wide:.4},max:{focus:.4,smile:.9,open:.4,wide:.2},tyler:{smile:1.2,open:.3,wide:.5},
  sofia:{smile:1.2,open:.45,wide:.55},henry:{smile:1.2,open:.4,wide:.65},maya:{focus:.3,smile:1.0,open:.5,wide:.4},leo:{smile:1.1,open:.3,wide:.45},lucy:{focus:.35,smile:.95,open:.45,wide:.3}};
const HOLD={tom:.45,james:.35,victor:.12,emma:.5,grace:.5,otto:.5,ryan:.5,chloe:.4,max:.2,tyler:.45,sofia:.45,henry:.5,maya:.4,leo:.4,lucy:.3};
// Blinks follow the clock, a little different for each bowler, and never fall into the swing.
const blink=(id,t)=>{const n=id.charCodeAt(0)+id.length*7,p=2.8+n%9*.19,a=t+n*.37,i=Math.floor(a/p),x=a-i*p,one=y=>y>0&&y<.17?Math.sin(Math.PI*y/.17):0;return Math.max(one(x-.4),i%3?0:one(x-.68))};
function express(R,u,o,win){
  if(!R.P.face)return;const id=R.c.id,t=o.t||0,m={},f=ease(win),sad=clamp(o.sad||0);
  if(!o.idle){const w=ease((u-.02)/.2)*(1-.55*ease((u-1.1)/.4))*(1-sad);m.focus=.75*w+.15*(1-w)*(1-sad)}
  else{m.smile=(o.ball?HOLD[id]||0:0)*(1-f);m.wide=(o.ball?.55*(HOLD[id]||0)+.12:0)*(1-f);const g=GLAD[id]||GLAD.tom,b=.8+.2*Math.sin(t*5);for(const k in g)m[k]=(m[k]||0)+g[k]*f*(k==='open'?b:1)}
  if(sad)m.sad=.85*sad;
  m.blink=(o.idle||u<.5||u>1.2)?blink(id,t)*(1-.6*(m.focus||0)*(m.open||0)):0;
  R.P.face(m);
}
const footprint = (R,s) => s === (R.c.hand > 0 ? 'R' : 'L') ? 'throw' : 'slide';
const strides = (R,s) => (R.c.two ? FIVE : FOUR)[footprint(R,s)];

export function footPhase(R,s,u) {
  const side = footprint(R,s);
  if (side === 'slide' && u >= strides(R,s).at(-1)[1] && u < SLIDE_END) return 'sliding';
  if (strides(R,s).some(([from,to]) => u >= from && u < to)) return 'swinging';
  if (side === 'throw' && u >= TRAIL[0] && u < TRAIL[1]) return 'swinging';
  return 'planted';
}

function approachFoot(R,s,u,ankleY,hips) {
  const trailing = footprint(R,s) === 'throw', h = R.c.hand, k = R.k;
  let z = trailing ? 0 : .02, x = (trailing ? 1 : -1)*(BODY[R.c.id]||BODY.tom).s.feet, lift = 0, pitch = 0, yaw = 0;
  for (const [from,to,next] of strides(R,s)) {
    if (u < from) break;
    const phase = clamp((u-from)/(to-from));
    z += (next-z)*ease(phase);
    const arc = 16*phase**2*(1-phase)**2;
    lift = .10*arc;
    pitch = .36*arc*(.7-phase) - .16*ease((phase-.62)/.38);
    if (u < to) break;
    pitch *= 1-ease((u-to)/.045); // heel first, then the sole comes down
  }
  if (trailing && u >= TRAIL[0]) {
    // MO.2: the floor decides the ankle height (resting just off it, toe touching - not the walking
    // stride's full lift arc, and never tied to the hips), and the leg length decides how far behind
    // that reach can go, not the other way round. The old formula set ty = hips.y - drop with no
    // floor clamp at all: whenever the hips/leg geometry implied more drop than the leg could supply
    // without the foot going through the floor, it went through the floor anyway (measured: ankle as
    // low as -.29 around release). Blending from the stride loop's own last x/z/height (not jumping
    // straight to a hips-relative start at u=TRAIL[0]) removes the other half of the old bug, the
    // foot snapping sideways the moment this branch took over.
    const t = clamp((u-TRAIL[0])/(TRAIL[1]-TRAIL[0])), f = ease(t);
    const ty = ankleY + .012*k; // a toe's-width off the floor, not the hips
    const drop = Math.max(.02, hips.y - ty);
    const reach = Math.sqrt(Math.max(0, (R.leg*.90)**2 - drop*drop)); // soft knee: short of full leg length
    // MO.3 item 5: more across than behind - the foot sweeps out to the side, behind the other
    // leg, instead of mostly straight back.
    const behind = reach*.78, across = reach*.60;
    const startX = -h*x*k, startZ = z*k; // the stride loop's own position at u=TRAIL[0] - no jump
    const tz = startZ + (hips.z-behind-startZ)*f, tx = startX + (hips.x+h*across-startX)*f;
    // MO.3 item 5: once the swing-through is done the foot settles and stays, instead of
    // recomputing from the hips every frame - hips keep drifting a little through the finish
    // hold (POSES.md's own "hips rise slowly"), which with f already at 1 read as a continued
    // backward slide rather than a foot that plants and stops.
    R.trailFoot ??= {};
    if (u < TRAIL[0] + .01) R.trailFoot[s] = null; // a new throw starting - drop any stale freeze
    if (f >= .999 && !R.trailFoot[s]) R.trailFoot[s] = {tx, ty, tz};
    const fr = R.trailFoot[s];
    // Sweeps onto its inner edge, heel up (roll), toe pointed further across the body (yaw) -
    // not just pitched back - and holds that settled shape once frozen.
    return {p: V(fr ? fr.tx : tx, fr ? fr.ty : ty, fr ? fr.tz : tz), f: -.42*f, y: -h*.55*f, r: -h*.40*f};
  } else if (!trailing) {
    const from = strides(R,s).at(-1)[1];
    const end = Math.min(2.69, ((R.rel?.z ?? 3.1)+.02-R[s].toe.distanceTo(R[s].ank))/k);
    if (u >= from) z += (end-z)*ease((u-from)/(SLIDE_END-from));
  }
  return {p:V(-h*x*k,ankleY+lift*k,z*k),f:pitch,y:yaw};
}
// How far each early step has swung (0 to 1): the body rises and leans over the standing leg.
function gait(R,u) {
  const w = 1-ease((u-.55)/.22); let throwing = 0, sliding = 0;
  if (w > 0) for (const s of 'LR') for (const [from,to] of strides(R,s)) if (u > from && u < to) {
    const x = (u-from)/(to-from), a = 16*x**2*(1-x)**2*w;
    if (footprint(R,s) === 'throw') throwing += a; else sliding += a;
  }
  return {rise: Math.max(throwing,sliding), side: throwing-sliding};
}
export function rig(P,c){const r=n=>P.bones[n].userData.r,R={P,c,len:{},off:{}};for(const s of'LR'){R[s]={hip:r('thigh'+s),knee:r('shin'+s),ank:r('foot'+s),toe:r('toe'+s),sh:r('uarm'+s),el:r('farm'+s),wr:r('hand'+s),f:r('f1'+s),th:r('thumb'+s),fingers:['i','f','r','p'].filter(q=>P.bones[q+'1'+s]).map(q=>({n:q,dir:r(q+'2'+s).clone().sub(r(q+'1'+s)).normalize()})),tdir:P.bones['thumb2'+s]?r('thumb2'+s).clone().sub(r('thumb'+s)).normalize():null}}R.leg=R.L.hip.distanceTo(R.L.knee)+R.L.knee.distanceTo(R.L.ank);R.arm=R.L.sh.distanceTo(R.L.el)+R.L.el.distanceTo(R.L.wr);R.hipH=r('hips').y;
  R.ball=V();const p=pose(R,1,{});R.rel=p.clone();R.stride=2.62*R.k;return R}
// u: 0 = 준비, 1 = 놓는 순간, 1.6 = 마무리. o.idle: 서 있기, o.win: 환호, o.t: 시간
export function pose(R,u,o){const B=R.P.bones,c=R.c,h=c.hand,A=h>0?'R':'L',O=h>0?'L':'R',k=R.k=R.leg/.87,two=c.two,wq={},wp={},t=o.t||0,idle=o.idle?1:0,win=o.win||0,body=BODY[c.id]||BODY.tom;
  const lat=v=>-h*v; // 던지는 손 쪽으로 v
  const walk=!idle,hz=walk?key([[0,0],[.22,.22],[.45,.82],[.7,1.62],[.9,2.33],[1,2.54],[1.25,2.62]],u)*k:0;
  const stance=walk?1-ease(u/.4):1,top=walk?key([[0,0],[.45,0],[.72,1],[.9,.25],[1,0]],u):0;
  const late=walk?key([[0,0],[.7,0],[.9,1],[1,0]],u):0,finish=walk?ease((u-1)/.22):0;
  const cheer=win&&idle?(CHEER[c.id]||CHEER.tom).body(t):null,cw=ease(win);
  const gt=walk?gait(R,u):{rise:0,side:0},sad=walk?clamp(o.sad||0)*ease((u-1.4)/.3):0,calm=stance*(walk?1:0);
  // At the line the knee bends deep and the throwing shoulder drops, so the ball leaves the hand just above the lane.
  const deep=walk?(DEEP[c.id]??1)*key([[0,0],[.62,0],[.9,.72],[1,1],[1.25,1],[1.7,.55]],u):0;
  // MO.1 fault #6: the knee bend used to land almost entirely between u=.7 and u=1 (one step's
  // worth of time) - an extra keyframe at .85 spreads it over the last two steps instead.
  const br=Math.sin(t*1.7)*(.004+.002*calm)+.013*gt.rise*k,low=walk?key([[0,.985],[.22,.975],[.45,.96],[.7,.92],[.85,.815],[1,.735],[1.25,.73],[1.7,.80]],u):.988;
  const ankH=R.L.ank.y,hy=ankH+R.leg*(low-.185*deep)+(R.hipH-R.L.hip.y)+br-(cheer?cheer.dip*cw*k:0);
  const lean=(walk?key([[0,.10],[.25,.16],[.7,.48],[1,.80],[1.2,.66],[1.7,.4]],u):.03+(cheer?cheer.lean*cw:0))
    +(rad(body.s.lean)-.10)*stance+rad(body.a.top)*top+rad(body.a.late)*late+rad(body.f.lean)*finish+.20*deep;
  const yaw=lat(1)*(walk?key([[0,0],[.45,.04],[.72,-.30*Math.min(1.3,c.back/75)],[1,.03],[1.3,.22]],u):0)
    +lat(1)*rad(body.s.yaw)*stance+lat(1)*rad(body.a.yaw)*top+(two&&walk?lat(1)*key([[0,0],[.18,0],[.46,.42],[.72,0],[1,0]],u):0)+lat(1)*rad(body.f.yaw)*finish+lat(1)*.045*gt.side+(cheer?(cheer.turn||0)*cw:0);
  const side=(walk?key([[0,0],[.7,.04],[1,.20],[1.3,.13],[1.7,.06]],u)*lat(-1)*-1:0)-h*.030*gt.side
    +h*rad(body.s.side)*stance+h*rad(body.a.side)*top+h*rad(body.f.side)*finish+h*.22*deep;
  const hips=V(walk?lat(key([[0,0],[.45,.02],[1,-.07],[1.5,-.08]],u)-.016*gt.side*k):Math.sin(t*.8)*.008+(cheer?(cheer.sway||0)*cw*k:0),hy,hz);
  const setW=(n,q)=>{const b=B[n],pn=b.parent.isBone?b.parent.name:null;wq[n]=q;b.quaternion.copy(pn?wq[pn].clone().invert().multiply(q):q);wp[n]=pn?wp[pn].clone().add(b.position.clone().applyQuaternion(wq[pn])):b.position};
  const Q=(p,y,r)=>qa(Y,y).multiply(qa(X,p)).multiply(qa(Z,r));
  const st=.092*k;
  // MO.1: hips follow their own smooth path (the `low` curve above) with no further adjustment -
  // the trailing foot in approachFoot() is placed relative to hips instead of the other way round,
  // so the leg is never asked to overreach and the pelvis never has to crash down to compensate.
  const legs=walk?Object.fromEntries([... 'LR'].map(s=>[s,approachFoot(R,s,u,ankH,hips)])):{
    [A]:{p:V(lat(st*1.25),ankH,-.02),f:0,y:lat(.22)},
    [O]:{p:V(lat(-st*1.25),ankH,.05),f:0,y:lat(-.16)}
  };
  B.hips.position.copy(hips);
  setW('hips',Q(lean*.35,yaw*.35,side*.3));setW('spine',Q(lean*.7,yaw*.6,side*.7));setW('chest',Q(lean+Math.sin(t*1.7)*.008,yaw,side));setW('neck',Q(lean*.55,yaw*.4,side*.3));setW('head',Q(lean*.15+sad*.42+(o.look?.0:0)-(cheer?cheer.head*cw:0),(o.yaw||0)+yaw*.1,(o.tilt||0)+(cheer?cheer.tilt*lat(1)*cw:0)));
  for(const s of'LR'){const hi=cheer?clamp(((CHEER[c.id]||CHEER.tom).arms(t,.2)[s===A?0:1][1]+.12)/.5)*cw:0,up=hi-sad*.35;setW('clav'+s,wq.chest.clone().multiply(qa(Z,(-.09+up*.52)*(s==='L'?1:-1))))}
  // 발
  for(const s of'LR'){const L=legs[s],r=R[s],l1=r.hip.distanceTo(r.knee),l2=r.knee.distanceTo(r.ank);setW('thigh'+s,wq.hips.clone());const a=wp['thigh'+s];const pole=V(Math.sin(L.y)*.6+(s==='L'?.12:-.12),0,1);const K=ik(a,L.p,l1,l2,pole);
    setW('thigh'+s,aimQ(r.knee.clone().sub(r.hip),Z,K.j.clone().sub(a),pole));setW('shin'+s,aimQ(r.ank.clone().sub(r.knee),Z,K.e.clone().sub(K.j),pole));setW('foot'+s,qa(Y,L.y).multiply(qa(X,L.f)).multiply(qa(Z,L.r||0)));setW('toe'+s,qa(Y,L.y).multiply(qa(X,L.f*.35)).multiply(qa(Z,L.r||0)))}
  // 팔
  const arm=(s,target,pole,twist,curl,thumb=.3,bendW=0,grip=0,face=null,faceW=1,wrap=null,wrapW=1)=>{const r=R[s],l1=r.sh.distanceTo(r.el),l2=r.el.distanceTo(r.wr);setW('uarm'+s,wq['clav'+s].clone());const a=wp['uarm'+s],K=ik(a,target,l1,l2,pole);
    setW('uarm'+s,aimQ(r.el.clone().sub(r.sh),V(0,0,-1),K.j.clone().sub(a),pole));if(B['uarm0'+s]){ // share the turn of the arm between shoulder, sleeve and elbow instead of wringing one of them
      const c0=wq['clav'+s],b0=r.el.clone().sub(r.sh).normalize(),aim=K.j.clone().sub(a).normalize().applyQuaternion(c0.clone().invert()),dn=V(0,-1,0),sw=walk?new T.Quaternion().setFromUnitVectors(dn,aim).multiply(new T.Quaternion().setFromUnitVectors(b0,dn)):new T.Quaternion().setFromUnitVectors(b0,aim),tw=sw.clone().invert().multiply(c0.clone().invert().multiply(wq['uarm'+s]));
      let e=2*Math.atan2(tw.x*b0.x+tw.y*b0.y+tw.z*b0.z,tw.w);e=Math.atan2(Math.sin(e),Math.cos(e));R.twist??={};const w0=R.twist[s];if(walk&&u>.03&&w0!=null&&Math.abs(e-w0)>Math.PI&&Math.abs(w0)<4.4)e+=2*Math.PI*Math.sign(w0-e);R.twist[s]=e;const part=q=>c0.clone().multiply(sw).multiply(qa(b0,e*q));setW('uarm0'+s,part(.33));setW('uarm'+s,part(.70))}const d=K.e.clone().sub(K.j).normalize();const fq=aimQ(r.wr.clone().sub(r.el),V(0,0,-1),d,pole);
    // Turn the forearm until the palm looks where it should, however high or low the hand is.
    if(face&&faceW>0){const h0=r.f.clone().sub(r.wr).normalize(),p0=V().crossVectors(h0,r.th.clone().sub(r.wr)).normalize().multiplyScalar(s==='L'?-1:1).applyQuaternion(fq),a0=p0.addScaledVector(d,-p0.dot(d)),b0=face.clone().addScaledVector(d,-face.dot(d));
      if(a0.lengthSq()>1e-5&&b0.lengthSq()>1e-5){const want=Math.atan2(d.dot(V().crossVectors(a0,b0)),a0.dot(b0));let e=want-twist;e=Math.atan2(Math.sin(e),Math.cos(e));R.faceE??={};const e0=R.faceE[s];if(walk&&u>.012&&e0!=null&&Math.abs(e-e0)>Math.PI&&Math.abs(e0)<4.6)e+=2*Math.PI*Math.sign(e0-e);R.faceE[s]=e;twist+=e*faceW;
      // Where the forearm rises towards the palm's target, the wrist bends back for the rest (at most 63 degrees).
      const t0=Math.atan2(d.dot(face),b0.length());bendW-=Math.max(-.5,Math.min(1.1,t0))*faceW*(grip||bendW===0?1:0)}}setW('farm'+s,qa(d,twist*.55).multiply(fq));
    const hd=r.f.clone().sub(r.wr).normalize(),w=V().crossVectors(hd,r.th.clone().sub(r.wr)).normalize(),ax=V().crossVectors(w,hd).normalize();const hq=qa(d,twist).multiply(fq).multiply(qa(ax,bendW*(s==='L'?1:-1)));setW('hand'+s,hq);
    // Each finger bends on its own joints; fingers close together as they curl.
    const sg=s==='L'?1:-1,shut=clamp((curl-.6)/.7),side=(s==='L'?-1:1);
    const bendOne=(g,v)=>{const near=new T.Quaternion().setFromUnitVectors(g.dir,g.dir.clone().lerp(hd,.45+.5*clamp(v/.8)).normalize());for(const[i,m]of[[1,1],[2,1.9],[3,2.6]])setW(g.n+i+s,hq.clone().multiply(qa(ax,v*m*sg)).multiply(near))};
    const bc=grip?K.e.clone().addScaledVector(hd.clone().applyQuaternion(hq),.085).addScaledVector(w.clone().applyQuaternion(hq).multiplyScalar(side),.1085*.98):wrap;
    const RBs=.1085,seat=n=>{setW(n,hq.clone());return wp[n]},point=(n,bind,want)=>setW(n,new T.Quaternion().setFromUnitVectors(bind.clone().applyQuaternion(hq),want).multiply(hq)),hdW=hd.clone().applyQuaternion(hq),axW=ax.clone().applyQuaternion(hq);
    const shutOn=(g,joint,gap)=>{let lo=.0,hi=1.05;for(let i=0;i<11;i++){const v=(lo+hi)/2;bendOne(g,v);if(wp[g.n+joint+s].distanceTo(bc)>RBs+gap)lo=v;else hi=v}if(!grip&&wrapW<1)lo=lo*wrapW+curl*(1-wrapW);bendOne(g,lo)};
    for(const g of r.fingers){
      if(!bc)bendOne(g,curl*(g.n==='i'&&!shut?.8:g.n==='p'&&!shut?1.12:1));
      else if(grip&&(g.n==='f'||g.n==='r')){ // middle and ring finger go into their holes
        shutOn(g,'2',.006);const n2=wp[g.n+'2'+s].clone().sub(bc).normalize(),tn=hdW.clone().addScaledVector(n2,-hdW.dot(n2)).normalize();
        point(g.n+'2'+s,g.dir,tn.clone().multiplyScalar(.30).addScaledVector(n2,-.95).normalize());point(g.n+'3'+s,g.dir,n2.clone().negate())}
      else{shutOn(g,'3',.006);const n3=wp[g.n+'3'+s].clone().sub(bc).normalize(),t3=hdW.clone().addScaledVector(n3,-hdW.dot(n3)).normalize();if(grip||wrapW>=1)point(g.n+'3'+s,g.dir,t3.addScaledVector(n3,-.38).normalize())} // the others lie along the surface
    }
    // Thumb: in its hole while gripping, along the ball without a thumb hole, beside an open hand, folded over a fist.
    const tq=hq.clone().multiply(qa(hd,thumb*(s==='L'?-1:1)));
    if(bc&&r.tdir&&(grip?grip!==2:true)){
      const nF=(grip?wp['f2'+s].clone().add(wp['r2'+s]).multiplyScalar(.5):wp['f3'+s].clone()).sub(bc).normalize();
      if(grip===1||grip>0&&grip<1){const t0=hdW.clone().multiplyScalar(-.8).addScaledVector(axW,.6);t0.addScaledVector(nF,-t0.dot(nF)).normalize();const nT=nF.clone().multiplyScalar(Math.cos(.646)).addScaledVector(t0,Math.sin(.646)),H=bc.clone().addScaledVector(nT,RBs);
        const free=hdW.clone().multiplyScalar(.75).addScaledVector(axW,.6).normalize(),mix=v=>free.clone().lerp(v,grip).normalize();
        point('thumb'+s,r.tdir,mix(H.clone().addScaledVector(nT,.016).sub(seat('thumb'+s)).normalize()));point('thumb2'+s,r.tdir,mix(H.clone().addScaledVector(nT,.002).sub(seat('thumb2'+s)).normalize()));point('thumb3'+s,r.tdir,mix(nT.clone().negate()))}
      else for(const n of['thumb','thumb2','thumb3']){const q=seat(n+s).clone().sub(bc),d0=q.length(),o1=q.normalize(),t1=hdW.clone().multiplyScalar(.55).addScaledVector(axW,.8);t1.addScaledVector(o1,-t1.dot(o1)).normalize().addScaledVector(o1,-clamp((d0-RBs-.010)/.05)*.9).normalize();const f0=r.tdir.clone().applyQuaternion(hq);point(n+s,r.tdir,grip?t1:f0.lerp(t1,wrapW).normalize())}
    }
    else if(grip===2&&r.tdir)for(const n of['thumb','thumb2','thumb3']){const q=seat(n+s).clone().sub(bc),d0=q.length(),o1=q.normalize(),t1=hdW.clone().multiplyScalar(.6).addScaledVector(axW,.7);t1.addScaledVector(o1,-t1.dot(o1)).normalize().addScaledVector(o1,-clamp((d0-RBs-.010)/.05)*.9).normalize();point(n+s,r.tdir,t1)}
    else if(shut&&r.tdir){const pl=w.clone().multiplyScalar(side),t1=hd.clone().multiplyScalar(.55).addScaledVector(pl,.75).addScaledVector(ax,-.15).normalize(),t2=hd.clone().multiplyScalar(.1).addScaledVector(pl,.35).addScaledVector(ax,-1).normalize();
      const to=(d,k)=>hq.clone().multiply(new T.Quaternion().setFromUnitVectors(r.tdir,r.tdir.clone().lerp(d,k).normalize()));
      setW('thumb'+s,to(t1,shut));setW('thumb2'+s,to(t2,shut*.8));setW('thumb3'+s,to(t2,shut))}
    else{setW('thumb'+s,tq);if(r.tdir)for(const i of[2,3])setW('thumb'+i+s,tq.clone().multiply(qa(ax,.10*i*sg)))}
    const palm=w.clone().applyQuaternion(hq).multiplyScalar(s==='L'?-1:1),dir=hd.applyQuaternion(hq);return{w:K.e,palm,dir}};
  const sh=wp['clav'+A].clone().add(B['uarm'+A].position.clone().applyQuaternion(wq['clav'+A])),so=wp['clav'+O].clone().add(B['uarm'+O].position.clone().applyQuaternion(wq['clav'+O]));
  let main,off;const RBm=.1085,al=R.arm;
  // Put a hand on the ball: the palm looks at the ball's middle and the ball rests against it.
  const cup=(s,bc,from,pole,curl,w=1,rest0=null,tw=0)=>{let at=bc.clone().addScaledVector(from,RBm).add(V(0,-.03,-.06)),o;const f=from.clone().negate(),go=()=>arm(s,rest0?rest0.clone().lerp(at,w):at,pole,tw,curl,.2,0,0,f,w,w>.35?bc:null,clamp((w-.35)/.4));
    for(let i=0;i<4;i++){o=go();if(i<3)at=bc.clone().addScaledVector(o.dir,-.085).addScaledVector(o.palm,-RBm*1.02)}
    // The hand glides on the ball; two equally good places must not swap from one frame to the next.
    const M=R.cup??={},du=walk&&M.s===s&&M.off?Math.abs(u-M.u):9;if(du<.08){const n=at.clone().sub(bc);at=bc.clone().add(M.off.lerp(n,1-Math.exp(-du/.045)));o=go()}else M.off=at.clone().sub(bc);M.s=s;M.u=u;return o};
  const UP=V(lat(-.10),1,-.22).normalize();
  const holdShape=walk?1-ease(u/.16):1;
  const hold=V(lat(.13+body.s.ballX*holdShape),sh.y-(.25-body.s.ballY*holdShape)*k,wp.chest.z+.30*k);
  if(idle){const rest=(s,i)=>{const b=s===A?sh:so;return V(b.x+(s==='L'?1:-1)*(.10+(o.fold||0)*.05),b.y-al*.965,b.z+.05+Math.sin(t*.9+i)*.006)};
    if(o.ball){hold.y+=br;main=arm(A,V(lat(.10),hold.y-.05,hold.z-.03),V(lat(.45),-1.1,-.25),(A==='R'?-1:1)*1.5,.28,.3,0,two||c.id==='tyler'?2:1,UP,1);
      off=cup(O,center(main,RBm),V(lat(-.80),-.58,-.12).normalize(),V(lat(-.8),-.5,-.35),.3)}
    else{const f=ease(win),g=CHEER[c.id]||CHEER.tom,pose1=(s,b,q)=>{const[x,y,z,cu,pf]=q,v=V(b.x+(s===A?lat(x):lat(-x)),b.y+y*k,b.z+z);const pl=V(s===A?lat(pf[0]):lat(-pf[0]),pf[1],pf[2]);
        return arm(s,rest(s,s===A?0:2).lerp(v,f),V(s===A?lat(.6):lat(-.6),-.55,-.55+.2*f),0,.3+(cu-.3)*f,.3+(cu>.7?.9:0)*f,0,0,pl.normalize(),f)};
      const q=g.arms(t,Math.abs(sh.x));main=pose1(A,sh,q[0]);off=pose1(O,so,q[1]||q[0])}}
  else{const bk=c.back*Math.PI/180*(two?.80:1); // two hands on the ball: it stays beside the hip
    // MO.3 item 4: the finish swings through toward the target and settles with the elbow near
    // shoulder/chin height, forearm forward and up - not the MO.2 curve's continued climb toward
    // 2.82 rad (past vertical, over the head) that the new bug report caught (stops in front of
    // the face or straight overhead). Capped around 2.0-2.1 rad (forward-and-up, well short of
    // vertical) and held there, easing out instead of still climbing at u=1.7.
    const th=key([[0,.62],[.18,1.02],[.30,.55],[.44,-.1],[.62,-bk*.93],[.72,-bk],[.84,-bk*.55],[.95,-.12],[1,.16],[1.12,1.35],[1.3,1.92],[1.5,2.05],[1.7,2.08]],u)
      + finish*rad(body.f.angle);
    const ln=al*(key([[0,.72],[.18,two?.58:.8],[.42,two?.50:.965],[.8,two?.50:.965],[.9,two?.66:c.back>88?.90:.955],[1,.965],[1.2,.90],[1.4,.85],[1.7,.82]],u)
      + finish*(body.f.length-.72));const inn=key([[0,.02],[.5,.03],[.72,-.02],[1,.045],[1.3,-.10],[1.7,-.16]],u);
    const sw=V(sh.x+lat(inn),sh.y-Math.cos(th)*ln,sh.z+Math.sin(th)*ln);const m=1-ease(u/.16);const tg=sw.lerp(V(lat(.10),hold.y-.05,hold.z-.03),m);
    if(typeof window!=='undefined')window.__dbg={u,th,ln,m,sw:sw.toArray(),tg:tg.toArray(),sh:sh.toArray(),pm};
    const lowSwing=clamp((62-c.back)/17);
    const clearance=key([[0,0],[.22,.025],[.48,.13],[.67,.12],[.74,.155],[.81,.28],[.86,.31],[.91,.27],[1,0],[1.7,0]],u)
      + lowSwing*key([[.62,0],[.72,.072],[.79,.08],[.87,0]],u)
      + (two?key([[0,0],[.3,.03],[.45,.08],[.62,.17],[.75,.19],[.86,.12],[.95,.02],[1,0]],u):0);
    tg.x+=lat((clearance-finish*body.f.across)*k);
    const tw=(A==='R'?-1:1)*(key([[0,1.5],[.2,1.5],[.5,1.35],[.86,c.back>88?1.9:1.45],[1,1.25],[1.15,.55],[1.6,.4]],u)
      +rad(body.a.turn)*top+finish*rad(body.f.turn));
    // The thumb leaves the ball before the fingers do (REALISM.md#grip): it starts opening at
    // u=.85, well before the fingers' own curl change at u=1.02. No thumb at all for two-handers
    // and the thumbless (타일러): it stays open the whole approach, not just on release.
    const thumbCurl=(c.two||c.id==='tyler')?.05:(u<.85?.3:u<.98?.3-(u-.85)/.13*.25:.05);
    // The elbow turns up as the arm goes back; without this it points along the arm there and the sleeve flips over.
    const eb=key([[0,0],[.32,0],[.5,1],[.88,1],[.985,0],[1,0]],u)*(th<0?1:0),back=V(lat(.35),Math.sin(-th),-Math.cos(th));
    const pm=two?1-ease((u-.30)/.20):m; // elbow down while the ball is in front
    const fin2=u>1?clamp((u-1)*4):0;
    // MO.3 item 4: the strong downward pole that lifts the elbow right after release eased off
    // further into the finish instead of staying fixed - held all the way to u=1.7 it put the
    // elbow above the wrist, pointing the forearm down rather than forward and up.
    const finEase=u>1.2?clamp((u-1.2)/.4):0;
    const mainPole=V(lat(.35+.1*pm),-.15-.95*pm,-1+.75*pm+fin2*.55).add(V(0,-fin2*.8*(1+finEase*1.6),0)).lerp(back,eb);
    main=arm(A,tg,mainPole,tw,u<1.02?.36:.5,thumbCurl,rad(body.a.cup)*top+rad(body.f.wrist)*finish,u<1.02?(two||c.id==='tyler'?2:Math.max(.001,1-ease((u-.90)/.08))):0,UP,m); // the thumb leaves its hole before the fingers
    if(typeof window!=='undefined')window.__dbg2={pole:mainPole.toArray(),el:wp['farm'+A]?.toArray(),wr:wp['hand'+A]?.toArray(),sh:wp['uarm'+A]?.toArray()};
    const bc=center(main,RBm);
    const releaseSupport=ease((u-(body.a.support??.15))/(two?.17:.24));
    // MO.3 item 1: one continuous pole for the free/support arm, turning with the current chest
    // twist, used for the WHOLE throw - the old code switched from cup() to a plain arm() call at
    // releaseSupport>=.999 with a different fixed pole each side of that edge, and a fixed
    // world-space pole can also pass through parallel with the arm as the chest turns under it.
    // Both were real discontinuities (the free elbow jump in the bug report, and the support
    // elbow's own jump near release) - a single pole, rotated with the chest, removes both.
    const offPole=V(lat(-.62),-.88,-.22).normalize().applyQuaternion(wq.chest);
    // MO.2: the free arm trails the shoulders by a beat (sampled .05 u behind the swing) and
    // reaches less far out, leaving the elbow a soft bend instead of locking the arm straight;
    // it also sits behind the body (negative z) through the whole backswing, not just near release.
    const offU=Math.max(0,u-.05);
    const reach=key([[0,.21],[.43,.30],[.74,.38],[1,.36],[1.5,.32]],offU)*k;
    // MO.3 item 3: free hand rests between waist and shoulder height and never climbs to the
    // shoulder itself (hard limit) - the old curve rose close to shoulder height by the late finish.
    const bal=V(so.x+lat(-reach),so.y-key([[0,.32],[.48,.24],[.78,.16],[1,.20],[1.5,.32]],offU)*k,so.z+key([[0,.06],[.5,-.06],[.88,-.20],[1.4,-.14]],offU)*k);
    // MO.3 item 2: the support hand rests closer to the hip (a smaller forward/up offset from the
    // ball centre) so the arm can actually reach it through the whole backswing instead of the IK
    // clamping short of the target and leaving the hand floating in front of the chest.
    const sup=bc.clone().add(two?V(lat(-.06*k),.015*k,.05*k):V(lat(-.108*k),-.055*k,.015*k));
    const cur=sup.lerp(bal,releaseSupport);
    if(two) cur.z+=(.16*Math.sin(Math.PI*releaseSupport))*k; // a smaller nudge clear of the chest - small enough the arm can still reach it
    // MO.3 item 3: palm looks at the ball while near it, and turns down/back (not forward) once
    // away, instead of losing its target there and reading as an open hand waving palm-forward.
    const faceDir=bc.clone().sub(cur).normalize().lerp(V(lat(-.15),-.9,-.35).normalize(),releaseSupport).normalize();
    off=arm(O,cur,offPole,(O==='R'?-1:1)*(1-releaseSupport)*.85,.4,.3,0,0,faceDir,.7,releaseSupport<.6?bc:null,1-clamp((releaseSupport-.1)/.5))}
  if(R.P.shade)R.P.shade(wp,ankH);express(R,u,o,win);R.ball.copy(center(main,RBm));return R.ball}
const center=(m,r)=>m.w.clone().addScaledVector(m.dir,.085).addScaledVector(m.palm,r*.98);
function ik(a,t,l1,l2,pole){const d=t.clone().sub(a);let L=d.length();const m=(l1+l2)*.999;const e=L>m?a.clone().addScaledVector(d,m/L):t.clone();L=Math.min(L,m);L=Math.max(L,Math.abs(l1-l2)+.02);const n=e.clone().sub(a).normalize(),x=(l1*l1-l2*l2+L*L)/(2*L),y=Math.sqrt(Math.max(0,l1*l1-x*x)),p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize();return{j:a.clone().addScaledVector(n,x).addScaledVector(p,y),e}}
