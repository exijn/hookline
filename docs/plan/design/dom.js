const hx=(h,o=1)=>`rgba(${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)},${o})`;
const mk=(p,x,y,w,h)=>{const e=document.createElement('div');e.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px`;p.appendChild(e);return e};
const CO={};let OV=null;
const K={screen(no,n,bg){const e=mk(document.body,0,0,1440,810);e.style.position='relative';e.id='s'+no;e.style.overflow='hidden';e.style.background=`url(bg/${bg}.jpg)`;return e},
g:(p,n,x,y,w,h)=>mk(p,x,y,w,h),
r(p,x,y,w,h,c,o=1,r=0){const e=mk(p,x,y,w,h);e.style.background=hx(c,o);e.style.borderRadius=r+'px'},
e(p,x,y,w,h,c,o){K.r(p,x,y,w,h,c,o,99)},
ring(p,x,y,s,c,r=99){const e=mk(p,x,y,s,s);e.style.boxShadow=`inset 0 0 0 2px #${c}`;e.style.borderRadius=r+'px'},
ball(p,x,y,s,c){const e=mk(p,x,y,s,s);e.style.borderRadius='99px';e.style.background=`radial-gradient(circle at 35% 28%,#fff9,transparent 32%),linear-gradient(135deg,#${c[0]},#${c[1]} 55%,#${c[2]})`},
img(p,x,y,w,h,who,r,o){const e=mk(p,x,y,w,h);e.style.cssText+=`;border-radius:${r}px;opacity:${o};background:url(char/${who}_p.jpg) 50% 25%/cover`},
t(p,s,x,y,fs,w,c,al=0,o=1,n,sh){if(OV&&n&&OV[n])s=OV[n];const e=document.createElement('div');e.textContent=s;e.style.cssText=`position:absolute;white-space:pre;left:${x}px;top:${y}px;font:${[500,700,900,400][w]} ${fs}px/1.25 '${w===3?'Black Han Sans':'Gothic A1'}';color:${hx(c,o)};transform:translate(${[0,-50,-100][al]}%,-50%);${sh?'text-shadow:0 2px 14px #000b':''}`;p.appendChild(e)},
svg(p,s,x,y){const e=mk(p,x,y,0,0);e.innerHTML=s;e.firstChild.style.display='block'},
shade(p,d,o){const e=mk(p,0,0,1440,810);const D='5,7,12';e.style.background=d==='all'?`rgba(${D},${o})`:`linear-gradient(${{left:'90deg',right:'270deg',top:'180deg',bottom:'0deg'}[d]},rgba(${D},${o}),rgba(${D},0) ${{left:45,right:40,top:28,bottom:38}[d]}%)`},
comp(n,w,h,f){CO[n]=[w,h,f]},inst(n,p,x,y,ov){const[w,h,f]=CO[n];OV=ov||null;f(mk(p,x,y,w,h));OV=null}};
K.photo=(p,x,y,w,h,s,who,bg,o=1,bust)=>{const e=mk(p,x,y,w,h);e.style.cssText+=`;clip-path:polygon(${s}px 0,100% 0,${w-s}px 100%,0 100%);opacity:${o};background:#${bg}`;const i=mk(e,0,0,w,h);i.style.cssText+=`;background:url(char/${who}_p.jpg) 50% ${h>200?50:20}%/cover;`};
K.fig=()=>{};
