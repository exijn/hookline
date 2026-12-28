// node capture.mjs [outDir]   Renders the prototype headlessly and saves the reference screens.
// Env: PROTO=folder to serve, CHROME=path to Chrome. Three.js and Rapier are served from node_modules.
import {chromium} from 'playwright-core';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const here=path.dirname(fileURLToPath(import.meta.url)),site=path.resolve(here,process.env.PROTO||'../prototype'),out=path.resolve(process.argv[2]||'./shots');fs.mkdirSync(out,{recursive:true});
const chrome=process.env.CHROME||['/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>fs.existsSync(p));
const b=await chromium.launch({executablePath:chrome,args:process.platform==='linux'?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']:['--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
const type={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.jpg':'image/jpeg','.json':'application/json'};
await p.route('**/*',r=>{const u=new URL(r.request().url());let f;if(u.host==='app.test')f=path.join(site,u.pathname==='/'?'index.html':u.pathname);else{const m=u.pathname.match(/npm\/((?:@[^/]+\/)?[^@/]+)@[^/]+\/(.*)/);if(m)f=path.join(here,'../node_modules',m[1],m[2])}if(!f||!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({body:fs.readFileSync(f),contentType:type[path.extname(f)]||'application/octet-stream',headers:{'access-control-allow-origin':'*'}})});
await p.goto('http://app.test/#test');await p.waitForFunction(()=>window.__g,null,{timeout:120000});
const T=n=>p.evaluate(n=>{for(let i=0;i<n;i++)__g.tick(1/60)},n),cut=()=>p.evaluate(()=>__g.cut()),snap=async n=>{await p.waitForTimeout(400);await p.evaluate(()=>{__g.draw();__g.draw()});await p.screenshot({path:path.join(out,n+'.jpg'),type:'jpeg',quality:90,timeout:120000});console.log(n)};
await T(60);await cut();await snap('01-title');
const ids=['tom','james','victor','emma','grace','otto','ryan','chloe','max','tyler'];
for(let i=0;i<10;i++){await p.evaluate(i=>{__g.pick[0]=i;__g.show('char',0)},i);await p.waitForFunction(i=>__g.model[i],i);await p.evaluate(i=>__g.model[i],i).catch(()=>{});await p.waitForTimeout(900);await T(20);await cut();await snap('02-character-'+ids[i])}
await p.evaluate(()=>{__g.pick[0]=1;__g.show('bag',0)});await T(20);await cut();await snap('03-ball-bag');
await p.evaluate(()=>{Object.assign(__g.game,{kind:'cpu',N:5,lv:1,ctl:[1,1]});__g.pick[0]=1;__g.pick[1]=8;__g.start()});await p.waitForFunction(()=>__g.st.mode==='aim',null,{timeout:60000});await p.waitForTimeout(1500);await T(95);await snap('04-aim');
await p.evaluate(()=>{const g=__g;g.st.mode='swing';g.st.pow=.5;g.st.t=0;g.st.press=0});await T(62);await snap('05-backswing');await T(37);await snap('06-release');
await p.evaluate(()=>{const g=__g;while(g.A.ball.position.z>-9)g.tick(1/60)});await snap('07-ball-on-lane');
await p.evaluate(()=>{const g=__g;while(g.st.mode==='roll')g.tick(1/60);for(let i=0;i<34;i++)g.tick(1/60)});await snap('08-pin-impact');
await p.evaluate(()=>{const g=__g;let n=0;while(g.st.mode==='deck'&&n++<2000)g.tick(1/60)});await T(70);await snap('09-strike-celebration');
await b.close();
