import {PEOPLE,BALLS,LINES} from '../prototype/data.js';import {ready,LaneBall,Deck,LANE,BOARD,SPOTS,FT,HALF} from '../prototype/physics.js';await ready;
// 오일 양 격자 39보드 x 60피트. 0 마름, 1 가득
const pat=(len,side)=>{const o=new Float32Array(39*61);for(let d=0;d<60;d++)for(let b=0;b<39;b++){const e=Math.min(b,38-b);const across=side+(1-side)*Math.min(1,Math.max(0,(e-4)/6));const along=d<len-8?1:d<len?(len-d)/8*.8+.2:0;o[d*39+b]=across*along}return o};
class B2 extends LaneBall{mu(d){const c=this.b,f=Math.max(0,Math.min(37.99,19-this.x/BOARD)),i=f|0,r=Math.min(59,d/FT|0)*39+i,w=this.O[r]+(this.O[r+1]-this.O[r])*(f-i);return c.muD+(c.muO-c.muD)*w}}
const par=(c,bd,a)=>({x:c.hand*(20-bd)*BOARD,v:c.v/3.6,rpm:c.rpm,rot:c.rot*c.hand,tilt:c.tilt*c.hand,ang:a*c.hand});
const roll=(c,B,O,bd,a)=>{const L=new B2(par(c,bd,a),B);L.O=O;while(L.d<LANE-.3&&!L.gutter)L.step();return L};
const pins=(L,m)=>{if(L.gutter)return 0;const D=new Deck(SPOTS,L,m);for(let i=0;i<1200&&!D.step();i++);const n=10-D.standing().filter(Boolean).length;D.free();return n};
// 공이 지난 자리의 오일을 깎고 일부를 뒤쪽 마른 곳으로 옮김
const wear=(O,path,k=.02,carry=.35)=>{let last=-1,hold=0;for(const[x,d]of path){const r=d/FT|0;if(r===last||r>59)continue;last=r;const f=19-x/BOARD;for(let b=0;b<39;b++){const q=1-Math.abs(b-f)/2.5;if(q<=0)continue;const i=r*39+b;if(r<38){const t=O[i]*k*q*1.6;O[i]-=t;hold+=t*carry}else{const t=hold*.06*q;O[i]=Math.min(1,O[i]+t);hold-=t}}}};
const P={'하우스 40피트':[40,.35],'짧은 35피트':[35,.5],'긴 45피트':[45,.6],'평평한 41피트':[41,.95]};
const c=PEOPLE[1],B=BALLS[7];const b=x=>(20-x/BOARD).toFixed(1);
const aim=(c,B,O,bd)=>{let lo=-3,hi=8;for(let i=0;i<16;i++){const m=(lo+hi)/2;const L=roll(c,B,O,bd,m);const x=(L.gutter?L.gutter*9:L.x)*c.hand;if(x>.065)hi=m;else lo=m}return(lo+hi)/2};
console.log('[패턴별: 같은 조준이 닿는 쪽수]',c.n,B.n);const O0=pat(...P['하우스 40피트']),a0=aim(c,B,O0,21);
for(const k in P){const O=pat(...P[k]),L=roll(c,B,O,21,a0),a=aim(c,B,O,21),L2=roll(c,B,O,21,a);console.log(k,'같은 조준',L.gutter?'거터':b(L.x)+'쪽',pins(L,c.mass)+'핀','| 다시 계산',a.toFixed(2)+'°',pins(L2,c.mass)+'핀')}
console.log('[조준 1쪽 오차의 영향]');for(const k in P){const O=pat(...P[k]),a=aim(c,B,O,21),e=Math.atan(BOARD/(15*FT))*57.3;console.log(k,[-2,-1,0,1,2].map(s=>{const L=roll(c,B,O,21,a+s*e);return s+':'+(L.gutter?'거터':b(L.x)+'쪽/'+pins(L,c.mass))}).join('  '))}
for(const k of[.02,.05]){console.log('[같은 조준 20번, 마르는 속도',k,']');const O=pat(...P['하우스 40피트']);const r=[];for(let i=0;i<20;i++){const L=roll(c,B,O,21,a0);if(i%2===0)r.push(b(L.x)+'/'+pins(L,c.mass));wear(O,L.path,k)}console.log(r.join(' '))}
const same=[0,1,2].map(()=>{const O=pat(40,.35);let s='';for(let i=0;i<6;i++){const L=roll(c,B,O,21,a0);s+=L.x+','+pins(L,c.mass)+';';wear(O,L.path)}return s});console.log('재현성',same.every(x=>x===same[0]));
const t=performance.now();for(let i=0;i<200;i++)roll(c,B,O0,21,a0);console.log('한 번 굴리기',((performance.now()-t)/200).toFixed(2)+'ms','격자 전송 크기',39*60,'바이트');
