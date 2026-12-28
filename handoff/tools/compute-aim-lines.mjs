import fs from 'fs';import {PEOPLE,BALLS} from '../prototype/data.js';import {ready,LaneBall,Deck,LANE,BOARD,SPOTS,entry,solve} from '../prototype/physics.js';await ready;
const part=+process.argv[2],out={};const thr=(c,bd,a)=>({x:c.hand*(20-bd)*BOARD,v:c.v/3.6,rpm:c.rpm,rot:c.rot*c.hand,tilt:c.tilt*c.hand,ang:a*c.hand});
const deck=(o,B,m)=>{const L=new LaneBall(o,B);while(L.d<LANE-.3){L.step();if(L.gutter)return 0}const D=new Deck(SPOTS,L,m);for(let i=0;i<540&&!D.step();i++)if(i%60===59&&!D.standing().filter(Boolean).length)break;const n=10-D.standing().filter(Boolean).length;D.free();return n};
for(let ci=part;ci<10;ci+=2){const c=PEOPLE[ci];out[ci]=[];for(const B of BALLS){const s=c.rot<0?-1:1,sg=c.hand;let best=null;
  const cand=[];for(let bd=B.hard?18:12;bd<=36;bd+=B.hard?4:3){const mb=s<0?40-bd:bd;for(const e of[.04,.055,.07,.085]){const tx=sg*s*e,o=thr(c,mb,0);const a=solve(o,B,null,tx,0);const an=Math.round(a*sg*10)/10;const o2=thr(c,mb,an);const x=entry(o2,B);if(Math.abs(x-tx)>.03||an>6.9||an<-6)continue;let mx=0;const L=new LaneBall(o2,B);while(L.d<LANE-.3){L.step();mx=Math.max(mx,sg*s*L.x)}if(mx>.49)continue;cand.push([mb,an,x])}}
  for(const[mb,an,x]of cand){const r0=deck(thr(c,mb,an),B,c.mass);let q=r0*2;if(r0===10){q+=20;for(const e of[.05,-.05,.1,-.1]){const r=deck(thr(c,mb,an+e),B,c.mass);q+=r+(r===10?10:0)}}q-=Math.abs(mb-22)*.03;if(!best||q>best.q)best={q,l:[mb,an,+x.toFixed(4)],r0}}
  out[ci].push(best);}
  console.log(c.n,out[ci].map(b=>b?b.l.slice(0,2).join('/')+':'+b.r0+'('+b.q.toFixed(0)+')':'X').join(' '))}
fs.writeFileSync(`lines_${part}.json`,JSON.stringify(out));
