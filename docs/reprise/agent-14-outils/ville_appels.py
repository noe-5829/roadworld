# Lancer depuis la racine du dépôt : python3 docs/reprise/agent-14-outils/ville_appels.py
import os
import time, subprocess, sys
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server',(sys.argv[1] if len(sys.argv)>1 else '9100')], cwd=os.getcwd(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':960,'height':540}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://localhost:{(sys.argv[1] if len(sys.argv)>1 else '9100')}/games/goofy/'); pg.wait_for_timeout(5000); pg.get_by_text('Jouer', exact=False).first.click(); pg.wait_for_timeout(2500)
    pg.evaluate("""async () => { window.S=await import('/games/goofy/engine/shared.js'); window.Pol=await import('/games/goofy/police/police.js'); window.W=await import('/games/goofy/world/world-1.js'); window.R=await import('/games/goofy/render/render-1.js'); const T=await import('/games/goofy/traffic/traffic.js'), C=await import('/games/goofy/world/world-2.js');
      window.fam=()=>{ const sc=R.scene, cam=R.camera; sc.updateMatrixWorld(); const fr=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
        const tag=new Map(); const put=(o,n)=>{ if(o) tag.set(o,n); };
        Pol.cops.forEach(c=>put(c.g,'police voitures')); Pol.officers.forEach(o=>put(o.per.g,'police agents')); (S.GS.CITY.peds||[]).forEach(q=>put(q.per?q.per.g:q.g,'piétons')); (S.GS.CITY.cars||[]).forEach(c=>put(c.g,'voitures de ville')); T.traffic.forEach(c=>put(c.g,'trafic')); [...S.GS.CITY.live.values()].forEach(c=>put(c.group,'ville (bâti, mobilier)')); [...C.chunks.values()].forEach(c=>put(c.group,'tronçons'));
        const out={}; const w=(o,f)=>{ if(!o.visible) return; let n=f||tag.get(o); if(!n){ const nm=o.name||''; if(nm.startsWith('lot-')) n='végétation'; else if(nm==='agents') n='police agents'; else if(nm.startsWith('vehicle:')) n='voiture joueur et '+nm; else if(nm.startsWith('creature')) n='animaux'; else if(nm==='fx'||nm.startsWith('sky')) n=nm.startsWith('sky')?'ciel':'effets'; }
          if((o.isMesh||o.isSprite)&&(!o.frustumCulled||o.isSprite||fr.intersectsObject(o))) out[n||('autre '+o.type)]=(out[n||('autre '+o.type)]||0)+1; o.children.forEach(k=>w(k,n)); };
        sc.children.forEach(o=>w(o)); return out; }; }""")
    sites=pg.evaluate("() => { const o=[]; for (let k=-1;k>-14&&o.length<4;k--) { const c=S.GS.CITY.site(0,k); if(c) o.push([c.x,c.z]); } return o; }")
    all_=[]
    for n,(x,z) in enumerate(sites):
        pg.evaluate("([x,z]) => { const P=S.GS.P; P.x=x; P.z=z+70; P.vx=P.vz=0; P.y=W.heightAt(P.x,P.z)+0.6; S.GS.carHp=1e9; }", [x,z]); pg.wait_for_timeout(7000)
        for i in range(30):
            pg.evaluate("() => { S.GS.heat=340; S.GS.carHp=1e9; }"); pg.wait_for_timeout(500)
        vals=[]
        for yaw in (0, 1.57, 3.14, 4.71):
            pg.evaluate("y => { const P=S.GS.P; P.yaw=y; S.GS.camYaw=y; S.GS.carHp=1e9; S.GS.heat=340; }", yaw); pg.wait_for_timeout(1800)
            v=pg.evaluate("""async () => { const r=S.host.ctx.renderer, i=r.info, raf=()=>new Promise(f=>requestAnimationFrame(f)); await raf(); i.autoReset=false; i.reset(); await raf(); const o=[i.render.calls,i.render.triangles]; i.autoReset=true; return o; }""")
            vals.append(tuple(v))
            if v[0]>110: print('   détail', v[0], pg.evaluate('() => Object.entries(fam()).sort((a,b)=>b[1]-a[1]).slice(0,9)'), flush=True)
        all_+=vals; print('ville',n, ' | '.join(f'{c} / {t//1000} k' for c,t in vals), flush=True)
    c=sorted(v[0] for v in all_); t=sorted(v[1] for v in all_); print(f'16 vues : appels médiane {c[8]} max {c[-1]} · triangles médiane {t[8]} max {t[-1]} · erreurs {errs[:3]}')
    b.close()
srv.kill()
