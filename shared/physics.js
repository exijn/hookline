// 공과 핀 물리. 1단위 = 1m, 파울라인 중앙이 원점, 핀 방향이 -Z, 오른쪽이 +X
import R from '@dimforge/rapier3d-compat';
export const IN=.0254,FT=.3048,G=9.81,RB=.1085,LANE=60*FT,HALF=41.5*IN/2,BOARD=41.5*IN/39,CG=5.3125*IN,END=LANE+34.1875*IN,HZ=240;
export const PROFILE=[[0,2.03],[.75,2.828],[2.25,3.906],[3.375,4.51],[4.5,4.766],[5.875,4.563],[7.25,3.703],[8.625,2.472],[9.375,1.965],[10,1.797],[10.875,1.87],[11.75,2.094],[12.625,2.406],[13.5,2.547],[14.3,2.1],[14.8,1.2],[15,.3]];
export const SPOTS=[];for(let r=0;r<4;r++)for(let c=0;c<=r;c++)SPOTS.push([(c-r/2)*12*IN,-(LANE+r*12*IN*Math.sqrt(3)/2)]);
const hull=(a,b,n=16)=>{const p=[];for(const[h,d]of PROFILE)if(h>=a&&h<=b)for(let i=0;i<n;i++){const t=2*Math.PI*i/n;p.push(d/2*IN*Math.cos(t),h*IN-CG,d/2*IN*Math.sin(t))}return new Float32Array(p)};
const HULLS=[hull(.75,7.25),hull(7.25,10),hull(10,15)],PM=1.59,IA=.0019476,IT=.0132947;
export const ready=R.init();
export const omega=(rpm,rot,tilt)=>{const w=rpm*Math.PI/30,a=rot*Math.PI/180,t=tilt*Math.PI/180;return{x:-w*Math.cos(t)*Math.cos(a),y:w*Math.sin(t),z:w*Math.cos(t)*Math.sin(a)}};
// Published weight rows are stored in data.js; absent rows use the documented estimate.
export const ballSpec=(ball,lb=15)=>{const [rg,diff]=ball.w?.[lb]??[ball.rg,ball.diff||0];return{rg,diff,mb:(ball.mb||0)*((ball.diff||0)?diff/ball.diff:1)}};
// 레인 위의 공: 오일과 마른 구간의 마찰을 직접 계산
// S2.10: side spin a ball still carries into the pins, as a share of its rolling spin. The lane model lets
// almost every ball settle into a pure roll, so without this the way it was turned could not matter there.
// More revs and a more sideways axis keep more; a spinner (high tilt) or a straight ball keeps next to none.
export const SIDE_MAX=.25,SIDE_GAIN=.3;
export function sideShare(o){const q=Math.PI/180,s=SIDE_GAIN*o.rpm/550*Math.sin(o.rot*q)*Math.cos(o.tilt*q);return Math.max(-SIDE_MAX,Math.min(SIDE_MAX,s))}
export class LaneBall{
  constructor(o,ball,oil){this.oil=oil;const a=o.ang*Math.PI/180,w=omega(o.rpm,o.rot,o.tilt),spec=ballSpec(ball,o.lb);Object.assign(this,{x:o.x,d:0,y:RB,vx:o.v*Math.sin(a),vz:-o.v*Math.cos(a),w,b:ball,spec,I:(spec.rg*IN/RB)**2,gutter:0,t:0,path:[],oilAt:0,axisSign:Math.sign(w.z),side:sideShare(o),core:spec.diff*3+spec.mb*4})}
  mu(d){const c=this.b,o=this.oil;if(!o){this.oilAt=0;return c.muD}const f=Math.max(0,Math.min(37.99,19-this.x/BOARD)),i=f|0,r=Math.min(59,d/FT|0)*39+i,w=this.oilAt=o[r]+(o[r+1]-o[r])*(f-i);return c.muD+(c.muO-c.muD)*w}
  step(){const dt=1/960,w=this.w;for(let i=0;i<4;i++){
    if(!this.gutter){const sx=this.vx+w.z*RB,sz=this.vz-w.x*RB,s=Math.hypot(sx,sz);
      if(s>.02){const f=this.mu(this.d)*G,fx=-f*sx/s,fz=-f*sz/s;this.vx+=fx*this.b.lat*dt;this.vz+=fz*dt;w.x-=fz/(this.I*RB)*dt;w.z+=fx/(this.I*RB)*dt}
      // Track flare and mass bias add late lateral grip on dry boards, even after
      // the cover has settled into a roll. This approximates their hook, not exact core physics.
      if(this.core){if(s<=.02)this.mu(this.d);const late=Math.max(0,Math.min(1,(this.d/FT-52)/7));this.vx-=this.axisSign*G*this.core*(1-this.oilAt)*late*dt}
      if(Math.abs(this.x)>HALF){this.gutter=Math.sign(this.x);this.vx=0}}
    else{const tx=this.gutter*(HALF+.118);this.x+=(tx-this.x)*.012;this.y+=(RB-.085-this.y)*.008;w.x=this.vz/RB;w.y=w.z=0}
    this.x+=this.vx*dt;this.d-=this.vz*dt;this.t+=dt}
    if(!this.path.length||this.d-this.path.at(-1)[1]>.15)this.path.push([this.x,this.d])}
  get speed(){return Math.hypot(this.vx,this.vz)}
}
// 레인 변화(오일 양·wear·카드리다운)는 shared/oil.js로 옮김 - S2.1, docs/plan/PHYSICS.md#oil
// 핀 앞까지만 굴려 닿는 위치를 구한다
export function entry(o,ball,oil){const L=new LaneBall(o,ball,oil);while(L.d<LANE-.3){L.step();if(L.gutter)return L.gutter*9;if(L.t>9)return 9}return L.x+L.vx/-L.vz*.2}
export function solve(o,ball,oil,x,a0){let lo=a0-7,hi=a0+7;for(let i=0;i<13;i++){const m=(lo+hi)/2;if(entry({...o,ang:m},ball,oil)>x)hi=m;else lo=m}return(lo+hi)/2}
// 핀 데크: 공이 1번 핀 30cm 앞에 오면 넘겨받음
export const DRIVE_DEG=4,DRIVE_MIN=.33;
// S2.9b (docs/plan/PHYSICS.md#sweet-box): three skill groups by gauge-box tolerance, indexed like
// PEOPLE (tom,james,victor,emma,grace,otto,ryan,chloe,max,tyler). 0 steady, 1 middle, 2 expert.
// PPL.1c: extended for the five new bowlers (sofia,henry,maya,leo,lucy, indexes 10-14) - group by
// style family, same as the original ten: sofia (speed stroker) with victor/emma/grace's middle;
// leo (full roller, nearly upright tilt - a classic straight-line style) with tom/james/otto's
// steady; henry (cranker), maya and lucy (two-handed) with ryan/chloe/max/tyler's expert, matching
// every existing cranker/two-hander. Starting values, not yet measured - first lever to retune if
// the post-fix balance simulation (PPL.1's own accept criteria) puts any of them off target.
export const GAUGE_SWEET_BOX=4;
export const GAUGE_GROUP=[0,0,1,1,1,0,2,2,2,2,1,2,2,0,2];
export const GAUGE_FREE_BOXES=[1,0,0]; // free (no-pull) boxes either side of the sweet box, by group
// Expert tolerance is a range, not one number (ryan,chloe,max,tyler) - spread across it rather than
// giving all four bowlers the same figure.
export const GAUGE_PULL_DEG=[.05,.05,.2,.2,.2,.05,.35,.38,.42,.45,.2,.40,.37,.05,.43]; // degrees per box beyond the free zone, by bowler
// Steady bowlers lose too much drive on a sub-DRIVE_DEG (straight) hit. At the worst angle
// (driveFactor=DRIVE_MIN=.33) this multiplier solves to 1+.746*(1-.33)=1.5 - "about 1.5 times the
// drive on imperfect hits" (PHYSICS.md#sweet-box) - vanishing at DRIVE_DEG so a perfect steady hit
// never beats a perfect middle one (both reach driveFactor=1, multiplier=1, there).
export const STEADY_BONUS_K=.75;
// Expert bowlers carry a touch more exactly on the sweet box - not a blanket bonus, so holding to the
// end (always a non-sweet box, since the sweet box is the middle one) is never their best choice.
// Per bowler (docs/plan/PHYSICS.md#sweet-box, player-model tuning round 3): round 2's 1.1/1.4 still
// left the whole expert group's skilled average under the steady group's - raised again, most for
// chloe/max/tyler, since it fires only on the sweet box and so does not touch beginners.
// PPL.1c: 1.1 for sofia/leo (not group 2, so unused - same as the original ten's non-expert rows);
// 1.5 for henry/maya/lucy (the three new expert-group bowlers), a starting midpoint of the existing
// 1.35-1.85 spread pending its own balance measurement.
export const EXPERT_CARRY=[1.1,1.1,1.1,1.1,1.1,1.1,1.35,1.65,1.85,1.85,1.1,1.5,1.5,1.1,1.5];
// One flat per-bowler drive multiplier (player-model tuning, round 3) to settle individual gaps the
// group mechanics above cannot reach without moving the whole group: tom/otto needed more help on
// beginner bad hits than round 2's 1.12 gave them (raised further); james ran far hotter than the
// rest of the steady group at skilled (cut hard, not just trimmed) so the steady-group average drops
// below the expert group's at skilled as the design requires. Default 1 for everyone else.
// PPL.1c: default 1 for the five new bowlers too, pending the same kind of individual measurement.
export const BOWLER_DRIVE=[1.3,.65,.95,.95,1,1.3,1,1,1,1,1,1,1,1,1];
// Reactive is the reference; urethane gives slightly less pin action, plastic the least - same
// multiplier on drive and restitution, from the ball's own g/hard fields (shared/data.js).
export const MATERIAL_DRIVE=ball=>ball.hard?.88:ball.g==='우레탄'?.96:1;
export function gaugeImpact(i){
  if(!Number.isInteger(i)||i<0||i>8)throw new RangeError('gauge box must be 0..8');
  return {mass:i<4?1-.30*(4-i)/4:1,restitution:i===7?.76:i===8?.84:.70};
}
export class Deck{
  // Drive: a ball that comes in straight is deflected by the pins, one that hooks in drives through.
  // Drive peaks near four degrees: a straighter or overly steep entry transfers less weight.
  constructor(pins,b,m=6.8,i=4,charIdx){
    const impact=gaugeImpact(i),angle=Math.abs(Math.atan2(b.vx,-b.vz))*180/Math.PI,
      driveFactor=DRIVE_MIN+(1-DRIVE_MIN)*Math.min(1,angle/DRIVE_DEG),group=GAUGE_GROUP[charIdx];
    m*=driveFactor;
    if(group===0)m*=1+STEADY_BONUS_K*(1-driveFactor);
    m*=Math.max(.45,1-.29*Math.max(0,angle-DRIVE_DEG));
    m*=impact.mass;
    m*=BOWLER_DRIVE[charIdx];
    if(group===2&&i===GAUGE_SWEET_BOX)m*=EXPERT_CARRY[charIdx];
    const material=MATERIAL_DRIVE(b.b);m*=material;const restitution=impact.restitution*material;
    const W=this.W=new R.World({x:0,y:-G,z:0});W.timestep=1/HZ;W.integrationParameters.numSolverIterations=8;this.t=0;this.calm=0;this.hits=[];
    const fix=(hx,hy,hz,x,y,z,f=.35,e=0)=>{const q=R.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setFriction(f).setRestitution(e);if(!e)q.setRestitutionCombineRule(R.CoefficientCombineRule.Min);W.createCollider(q)};
    fix(HALF,.1,1.5,0,-.1,-(END-1.5));const gw=9.3*IN,kx=HALF-2.75*IN+12.0625*IN;
    for(const s of[-1,1]){fix(gw/2,.05,1.5,s*(HALF+gw/2),-.14,-(END-1.5));fix(.05,.6,1.6,s*(kx+.05),.4,-(END-.6),.3,.5)}
    fix(1,.05,1,0,-.35,-(END+1));fix(1,.8,.05,0,.3,-(END+.95),.6,.05);
    this.pins=pins.map(p=>{if(!p)return null;const B=W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p[0],CG+.0005,p[1]).setCcdEnabled(true).setAdditionalMassProperties(PM,{x:0,y:0,z:0},{x:IT,y:IA,z:IT},{x:0,y:0,z:0,w:1}));
      for(const h of[null,...HULLS])W.createCollider((h?R.ColliderDesc.convexHull(h):R.ColliderDesc.cylinder(.375*IN,1.015*IN).setTranslation(0,-CG+.375*IN,0)).setDensity(0).setFriction(.3).setRestitution(.6),B);return B});
    const I=.343*m*RB*RB;this.ball=W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(b.x,RB,-b.d).setLinvel(b.vx,0,b.vz).setAngvel({x:b.w.x,y:b.w.y,z:b.w.z+(b.side??0)*Math.hypot(b.vx,b.vz)/RB}).setCcdEnabled(true).setAdditionalMassProperties(m,{x:0,y:0,z:0},{x:I,y:I,z:I},{x:0,y:0,z:0,w:1}));
    W.createCollider(R.ColliderDesc.ball(RB).setDensity(0).setFriction(.15).setRestitution(restitution),this.ball);this.v=this.pins.map(()=>[0,0,0])}
  step(){this.W.step();this.t+=1/HZ;let mv=0;
    this.pins.forEach((p,i)=>{if(!p)return;const l=p.linvel(),v=this.v[i],j=Math.hypot(l.x-v[0],l.y-v[1],l.z-v[2]);if(j>.45)this.hits.push([i,j,p.translation()]);v[0]=l.x;v[1]=l.y;v[2]=l.z;
      if(p.translation().y>-.05){const a=p.angvel();mv=Math.max(mv,Math.hypot(l.x,l.y,l.z)+.1*Math.hypot(a.x,a.y,a.z))}});
    this.calm=mv<.02&&this.t>1.5?this.calm+1:0;return this.calm>HZ*.3||this.t>5}
  standing(){return this.pins.map(p=>{if(!p)return null;const q=p.rotation(),t=p.translation();return 1-2*(q.x*q.x+q.z*q.z)>.9&&t.y>CG-.03&&-t.z<END?[t.x,t.z]:null})}
  free(){this.W.free()}
}
// 표준 10핀 점수. rolls = 쓰러뜨린 핀 수 배열
export function score(rolls,N=10){const F=[];let i=0,sum=0,open=true;for(let f=0;f<N;f++){const a=rolls[i],b=rolls[i+1],c=rolls[i+2],o={m:[],s:null};
    if(f<N-1){if(a===10){o.m=['X'];if(b!=null&&c!=null)o.s=10+b+c;i++}else{if(a!=null)o.m.push(a||'-');if(b!=null)o.m.push(a+b===10?'/':b||'-');if(a!=null&&b!=null&&(a+b<10||c!=null))o.s=a+b+(a+b===10?c:0);i+=2}}
    else{const r=rolls.slice(i,i+3);r.forEach((x,k)=>{const fresh=k===0||(k===1&&r[0]===10)||(k===2&&(r[1]===10&&r[0]===10||r[0]!==10));o.m.push(x===10&&fresh?'X':!fresh&&r[k-1]+x===10?'/':x||'-')});if(r.length===3||(r.length===2&&r[0]+r[1]<10))o.s=r.reduce((p,q)=>p+q,0)}
    if(o.s!=null&&open)sum=o.s=sum+o.s;else{o.s=null;open=false}F.push(o)}return F}
