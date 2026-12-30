#!/usr/bin/env python3
"""Test rapide de l'interface commune (common/ui) sur la vitrine, sans 3D.  Usage : python3 tools/test-interface.py
Code de sortie 0 si tout passe. Écrit par l'agent 6 ."""
import functools, pathlib, sys, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT = next(p for p in pathlib.Path(__file__).resolve().parents if (p / 'menu' / 'vitrine.html').exists())

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/menu/vitrine.html?d='
fails, errors = [], []

def check(name, ok):
    print(('OK    ' if ok else 'ÉCHEC ') + name)
    if not ok: fails.append(name)

with sync_playwright() as p:
    browser = p.chromium.launch()
    pg = browser.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errors.append(str(e)))

    def go(demo, selector):
        pg.goto(URL + demo.replace(' ', '%20'))
        pg.wait_for_selector(selector, state='attached', timeout=15000)   # présent suffit : la visibilité est vérifiée ensuite
        pg.wait_for_timeout(600)

    for demo in ('HUD Arcade', 'HUD Libre', 'HUD Goofy'):
        go(demo, '.h-speed')
        # le cas qui avait cassé : Vie et Nitro masquées, le compteur ne doit pas glisser à gauche
        pg.evaluate("document.querySelectorAll('.h-dock > .h-health, .h-dock > .g-bar').forEach(e=>e.hidden=true)")
        x = pg.evaluate("(()=>{const r=document.querySelector('.h-speed').getBoundingClientRect();return r.x+r.width/2})()")
        check(f'{demo} : compteur au centre ({x:.0f} px)', abs(x - 683) <= 3)
    go('HUD Arcade', '.h-slot svg')
    check('HUD Arcade : icônes des cases visibles',
          pg.evaluate("[...document.querySelectorAll('.h-slot svg')].every(s=>s.getBoundingClientRect().height>10)"))
    go('HUD Arcade', '.rw-star')
    check('HUD Arcade : 6 étoiles', pg.locator('.rw-hud .rw-star').count() == 6)

    go('Fiches', '.rw-fiche')
    cut = pg.evaluate("""(()=>[...document.querySelectorAll('.rw-fiche-name')].filter(e=>e.scrollWidth>e.clientWidth+1).length)()""")
    check('Fiches : aucun nom qui déborde', cut == 0)
    check('Fiches : bouton Retour présent', pg.locator('.rw-fiches-back').count() == 1)
    check('Fiches : la première est à l’écran',
          pg.evaluate("document.querySelector('.rw-fiche').getBoundingClientRect().left>=-1"))

    go('Boutique garage', '.rw-gc')
    check('Boutique garage : une fiche et un seul bouton d’action', pg.locator('.rw-gc-act').count() == 1)
    check('Boutique garage : pas de « null » affiché',
          'null' not in pg.evaluate("document.querySelector('.rw-gs').textContent"))
    pg.locator('.rw-gc.is-current').focus()
    pg.keyboard.press('ArrowRight')
    check('Boutique garage : la flèche change de carte',
          pg.evaluate("document.activeElement.matches('.rw-gc:not(.is-current)')"))

    go('Garage', '.g-sheet')
    check('Garage à carrousel : la fiche commune a remplacé le bloc « Amélioration »', pg.locator('.g-sheet .rw-gs-stat').count() == 3 and pg.locator('.g-buy').count() == 0)
    pg.locator('.g-back').click()
    go('Fiche voiture', '.rw-vsheet')
    check('Fiche voiture : image, 3 barres, bouton « Acheter »', pg.evaluate("(()=>{const f=document.querySelector('.rw-vsheet');return !!f.querySelector('.rw-vs-art canvas')&&f.querySelectorAll('.rw-gs-stat').length===3&&/Acheter/.test(f.querySelector('.rw-gc-act').textContent)})()"))
    browser.close()

check('aucune erreur de page', not errors)
for e in errors[:5]: print('     ', e)
print(f'{len(fails)} échec(s)')
sys.exit(1 if fails else 0)
