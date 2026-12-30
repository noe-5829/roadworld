# Lancer depuis la racine du dépôt : python3 docs/reprise/agent-14-outils/prison.py
import os
import time, subprocess, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server','8850'], cwd=os.getcwd(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':960,'height':540}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto('http://localhost:8850/games/goofy/'); pg.wait_for_timeout(5000); pg.get_by_text('Jouer', exact=False).first.click(); pg.wait_for_timeout(3000)
    pg.evaluate("""async () => { window.S=await import('/games/goofy/engine/shared.js'); window.Pol=await import('/games/goofy/police/police.js'); }""")
    st="""() => ({onFoot:S.GS.onFoot, stars:Pol.heatStars(), agents:Pol.officers.filter(o=>o.state!=='dead').length, prison:!!document.querySelector('.rw-jail'), jauge:document.querySelector('.rw-arrest b')?.style.width, argent:S.GS.money, modal:S.GS.modalOpen, pv:S.GS.footHp})"""
    def arreter():
        if not pg.evaluate("S.GS.onFoot"): pg.keyboard.press('f'); pg.wait_for_timeout(800)
        pg.evaluate("() => { S.GS.money=5000; S.GS.setMoney(); S.GS.heat=30; S.GS.footHp=100; S.GS.carHp=1e6; if(!Pol.cops.length) { const P=S.GS.P; const c=Pol.addCar('patrol', P.x+9, P.z-9, 0); c.v=0; } }")
        shot=False
        for i in range(70):
            pg.wait_for_timeout(300); r=pg.evaluate(st)
            if not shot and r['jauge'] and r['jauge']!='0%' and not r['prison']: pg.screenshot(path='/tmp/jauge.png'); shot=True
            if r['prison']: return r
            pg.evaluate("() => { S.GS.heat=30; S.GS.footHp=100; }")
        return r
    r=arreter(); print('arrestation', r); pg.screenshot(path='/tmp/prison.png')
    avant=r['argent']; pg.keyboard.press('Enter'); pg.wait_for_timeout(1500); print('caution', avant, '->', pg.evaluate(st))
    r=arreter(); print('2e arrestation', r['prison']); pg.keyboard.press('e'); pg.wait_for_timeout(600); pg.screenshot(path='/tmp/evasion.png')
    for n in range(3):
        pg.evaluate("""() => new Promise(res => { const tick=()=>{ const c=document.querySelector('.rw-jail .cur'), z=document.querySelector('.rw-jail .zone'); if(!c||!z) return res(); const a=c.getBoundingClientRect(), b=z.getBoundingClientRect(), x=a.x+a.width/2; if(x>b.x+4&&x<b.x+b.width-4){ window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true})); return res(); } requestAnimationFrame(tick); }; tick(); })""")
        pg.wait_for_timeout(400)
    print('evasion', pg.evaluate(st))
    pg.evaluate("S.GS.heat=0"); pg.wait_for_timeout(1500)
    r=arreter(); print('3e arrestation', r['prison']); pg.wait_for_timeout(1000)
    t=pg.evaluate("document.querySelector('.rw-jail p')?.textContent"); pg.wait_for_timeout(4000); print('decompte', t, '->', pg.evaluate("document.querySelector('.rw-jail p')?.textContent"))
    pg.wait_for_timeout(24000); print('peine purgee', pg.evaluate(st))
    print('ERREURS', len(errs), errs[:5])
    b.close()
srv.kill()
