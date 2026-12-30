# Lancer depuis la racine du dépôt : python3 docs/reprise/agent-14-outils/police_niveaux.py
import os
import sys, time, json, subprocess
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server','8765'], cwd=os.getcwd(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':960,'height':540})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto('http://localhost:8765/games/goofy/'); pg.wait_for_timeout(5000)
    pg.get_by_text('Jouer', exact=False).first.click()
    pg.wait_for_timeout(4000)
    pg.evaluate("""async () => { window.S = await import('/games/goofy/engine/shared.js'); window.Pol = await import('/games/goofy/police/police.js'); }""")
    info = """async () => { const GS=S.GS, inf=S.host.ctx.renderer.info, raf=()=>new Promise(r=>requestAnimationFrame(r)); await raf(); inf.autoReset=false; inf.reset(); await raf(); const i={...inf.render}; inf.autoReset=true; return {stars:Pol.heatStars(), cops:Pol.cops.map(c=>c.type+(c.block?'*':'')+':'+Math.round(c.dist)+':'+c.state), off:Pol.officers.length, calls:i.calls, tris:i.triangles, hp:GS.carHp, over:GS.gameOver}; }"""
    def keep(n, heat):
        for _ in range(n):
            pg.evaluate("h => { S.GS.heat = h; S.GS.carHp = 1e6; S.GS.footHp = 1e6; }", heat); pg.wait_for_timeout(500)
    for star,heat in [(1,30),(2,70),(3,130),(4,210),(5,340)]:
        keep(40 if star<5 else 60, heat)
        print(star, json.dumps(pg.evaluate(info), ensure_ascii=False))
        pg.screenshot(path=f'/tmp/etoile{star}.png')
    b.close()
srv.kill()
print('ERREURS', len(errs)); print('\n'.join(errs[:12]))
