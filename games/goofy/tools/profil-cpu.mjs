// Profil CPU de Goofy : temps de JavaScript par fichier et par fonction pendant 30 s de conduite (profileur de Chrome).
//   1) python3 tools/serve.py 8123 --no-browser     2) PLAYWRIGHT_PATH=/chemin/vers/playwright node games/goofy/tools/profil-cpu.mjs [port]
// Lecture : la ligne « (natif) » = tout ce qui n'est pas du JavaScript (rendu GPU, ici émulé en logiciel : SwiftShader). Le reste = code du jeu et de three.js.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const PORT = process.argv[2] || '8123';
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:900,height:600}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(`http://127.0.0.1:${PORT}/games/goofy/index.html`);await p.waitForTimeout(20000);
await p.click('#play');await p.waitForTimeout(4000);
const c=await p.context().newCDPSession(p);await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:500});await c.send('Profiler.start');
await p.keyboard.down('z');await p.waitForTimeout(30000);
const {profile}=await c.send('Profiler.stop');
const byId={};for(const n of profile.nodes)byId[n.id]=n;
const self={};const dt=profile.timeDeltas;let total=0;
profile.samples.forEach((id,i)=>{const n=byId[id];const u=n.callFrame.url.replace(/^.*127\.0\.0\.1:\d+\//,'')||'(natif)';const fn=n.callFrame.functionName||'(anonyme)';const k=u;self[k]=(self[k]||0)+dt[i];total+=dt[i]});
const fnself={};profile.samples.forEach((id,i)=>{const n=byId[id];const u=n.callFrame.url.replace(/^.*127\.0\.0\.1:\d+\//,'');if(!u)return;const k=n.callFrame.functionName+' '+u.split('/').slice(-2).join('/')+':'+n.callFrame.lineNumber;fnself[k]=(fnself[k]||0)+dt[i]});
console.log('TOTAL échantillonné (ms):',Math.round(total/1000));
console.log('--- par fichier (ms, % du total) ---');
Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,16).forEach(([k,v])=>console.log(String(Math.round(v/1000)).padStart(6),(100*v/total).toFixed(1).padStart(5)+'%',k));
console.log('--- par fonction (JS du dépôt) ---');
Object.entries(fnself).sort((a,b)=>b[1]-a[1]).slice(0,14).forEach(([k,v])=>console.log(String(Math.round(v/1000)).padStart(6),k));
console.log('errs',errs.slice(0,3));await b.close()})();
