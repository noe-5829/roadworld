# Lancer depuis la racine du dépôt : python3 docs/reprise/agent-14-outils/arrestation.py
import os
import time, subprocess, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server',(sys.argv[1] if len(sys.argv)>1 else '9100')], cwd=os.getcwd(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':960,'height':540}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://localhost:{(sys.argv[1] if len(sys.argv)>1 else '9100')}/games/goofy/'); pg.wait_for_timeout(5000); pg.get_by_text('Jouer', exact=False).first.click(); pg.wait_for_timeout(3000)
    pg.evaluate("""async () => { window.S=await import('/games/goofy/engine/shared.js'); window.Pol=await import('/games/goofy/police/police.js'); window.A=await import('/games/goofy/police/arrest.js'); window.W=await import('/games/goofy/world/world-1.js');
      window.reset=()=>{ Pol.cops.forEach(c=>c.g.parent&&c.g.parent.remove(c.g)); Pol.cops.length=0; Pol.officers.forEach(o=>o.per.g.parent&&o.per.g.parent.remove(o.per.g)); Pol.officers.length=0; S.GS.carHp=1e6; S.GS.footHp=1e6; S.GS.gameOver=false; S.GS.money=5000; };
      // joue n secondes de police avec un joueur immobile (ou déplacé par f)
      window.run=(n,heat,f)=>{ const G=S.GS,P=G.P; const out={tir:false, arrete:null, porte:99}; const h=G.carHp, hf=G.footHp; for (let t=0;t<n*30;t++) { G.heat=heat; G.time+=1/30; G.lastCrime=G.time; if(f) f(t,P); Pol.updateCops(1/30);
            for (const o of Pol.officers) if (o.state!=='dead') out.porte=Math.min(out.porte, Math.hypot(o.x-P.x,o.z-P.z));
            if (A.jailed()) { out.arrete=+(t/30).toFixed(1); break; } } out.tir = G.carHp<h || G.footHp<hf; out.porte=+out.porte.toFixed(1); return out; }; }""")
    park="() => { const P=S.GS.P; P.z=-300; P.x=W.wig(-300,0); P.vx=P.vz=0; P.y=W.heightAt(P.x,P.z)+0.6; }"
    pg.evaluate(park); pg.wait_for_timeout(6000)
    for nom,heat in (('1 étoile, voiture arrêtée',30),('2 étoiles, voiture arrêtée',70)):
        pg.evaluate("reset()"); r=pg.evaluate("h => { const P=S.GS.P; P.vx=P.vz=0; return run(40,h); }", heat)
        porte=pg.evaluate("() => { const P=S.GS.P; return Pol.officers.filter(o=>o.state!=='dead').map(o=>({d:+Math.hypot(o.x-P.x,o.z-P.z).toFixed(1), cote: +(-(Math.cos(P.yaw))*(o.x-P.x)+Math.sin(P.yaw)*(o.z-P.z)).toFixed(1)})); }")
        print(nom, r, '· agents (distance, côté conducteur +)', porte)
        if heat==30:
            pg.wait_for_timeout(600); pg.screenshot(path='/tmp/portiere.png')
            pg.keyboard.press('Enter'); pg.wait_for_timeout(1200)
            print('  après caution', pg.evaluate("() => ({prison:A.jailed(), a_pied:S.GS.onFoot, deplacement:Math.round(Math.hypot(S.GS.P.x-W.wig(-300,0), S.GS.P.z+300))})"))
        else:
            pg.evaluate("() => new Promise(r=>setTimeout(r,200))"); pg.keyboard.press('Enter'); pg.wait_for_timeout(800)
        pg.evaluate("S.GS.heat=0"); pg.wait_for_timeout(300); pg.evaluate(park)
    # fuir : on démarre dès qu'un agent est à la portière
    pg.evaluate("reset()")
    print('1 étoile, on démarre quand il arrive', pg.evaluate("""() => { let go=false; const z0=-300; return run(30,30,(t,P)=>{ if(!go && Pol.officers.some(o=>Math.hypot(o.x-P.x,o.z-P.z)<3.2)) go=t; Pol.cops.forEach(c=>c.ramCd=1e9); if(go){ const v=Math.min(20,(t-go)/30*10); P.vz=-v; P.z-=v/30; P.x=W.wig(P.z,0); } else P.vx=P.vz=0; }); }"""), pg.evaluate("() => ({agents_tues: Pol.officers.filter(o=>o.state==='dead').length})"))
    pg.evaluate("S.GS.heat=0"); pg.wait_for_timeout(300); pg.evaluate(park); pg.evaluate("reset()")
    print('3 étoiles, voiture arrêtée', pg.evaluate("() => run(25,130)"))
    # attente à distance : à pied, on s'éloigne de 70 m après le débarquement
    pg.evaluate("S.GS.heat=0"); pg.wait_for_timeout(300); pg.evaluate(park); pg.evaluate("reset()"); pg.keyboard.press('f'); pg.wait_for_timeout(800)
    print('à pied puis éloigné de 70 m', pg.evaluate("""() => { const P=S.GS.P; run(20,130); const avant=Pol.cops.filter(c=>!c.air).map(c=>[c.state, Math.round(Math.hypot(c.x-P.x,c.z-P.z))]); P.z-=70; P.x=W.wig(P.z,0); run(12,130);
        return {avant, apres:Pol.cops.filter(c=>!c.air).map(c=>[c.state, Math.round(Math.hypot(c.x-P.x,c.z-P.z))])}; }"""))
    print('ERREURS', errs[:4])
    b.close()
srv.kill()
