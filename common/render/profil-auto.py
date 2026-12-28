#!/usr/bin/env python3
"""Profil automatique des trois jeux : triangles (passe principale, passe d'ombre) et objets, comparés à une référence.
Usage, depuis la racine :  python3 common/render/profil-auto.py          → compare à common/render/profil-reference.json, code 1 si régression
                           python3 common/render/profil-auto.py --ref    → (ré)écrit la référence après un changement voulu
Compte les objets visibles de la scène (pas renderer.info). Math.random est fixé pour rendre le monde reproductible.
                           … --palier low|medium|high → même chose à un palier de qualité donné (référence séparée par palier).
Sans --palier, le jeu choisit lui-même : sur une machine sans carte graphique (CI), c'est « low », PAS ce que voit un M1.
Ne mesure PAS la fluidité : seulement le volume de géométrie, au point de départ de chaque jeu."""
import sys, os, json
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, os.path.join(RACINE, 'tools'))
import smoke
from playwright.sync_api import sync_playwright

SEUIL = 0.12          # hausse tolérée avant de crier (12 %)
PLANCHER = 8000       # on ignore les hausses de moins de 8 000 triangles (le trafic d'Arcade fait varier l'ombre de plusieurs milliers)
GRAINE = "(() => { let a = 12345; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();"
JS = r"""() => {
  const S = window.__rwTest, T = window.THREE, cam = S.camera; cam.updateMatrixWorld(true);
  const fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const out = { principale: 0, ombre: 0, objets: 0 };
  S.scene.traverseVisible(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const g = o.geometry, n = Math.round((g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1));
    if (o.castShadow) out.ombre += n;
    if (!o.isInstancedMesh && o.frustumCulled) { if (!g.boundingSphere) g.computeBoundingSphere(); if (!fr.intersectsSphere(g.boundingSphere.clone().applyMatrix4(o.matrixWorld))) return; }
    if (o.material && o.material.colorWrite === false) return;
    out.principale += n; out.objets++;
  });
  return out;
}"""

PALIER = sys.argv[sys.argv.index('--palier') + 1] if '--palier' in sys.argv else None
CLE = lambda jeu: jeu + ('@' + PALIER if PALIER else '')

def mesurer():
    httpd, port = smoke.start_server(); res = {}
    with sync_playwright() as p:
        b = smoke.new_browser(p)
        for jeu in ('libre', 'goofy', 'arcade'):
            ctx = b.new_context(viewport=smoke.VIEW, service_workers='block'); ctx.add_init_script(GRAINE); ctx.add_init_script(smoke.INSTRUMENT)
            page = ctx.new_page(); erreurs = []; page.on('pageerror', lambda e: erreurs.append(str(e)[:200]))
            try:
                url = smoke.PAGES[jeu] + ((('&' if '?' in smoke.PAGES[jeu] else '?') + 'quality=' + PALIER) if PALIER else '')
                page.goto('http://127.0.0.1:%d/%s' % (port, url), wait_until='load', timeout=60000); page.wait_for_timeout(6000)
                page.evaluate(smoke.START_JS); page.wait_for_timeout(8000)
                releves = []
                for _ in range(9):   # médiane : le trafic qui bouge fait varier un relevé isolé
                    releves.append(page.evaluate(JS)); page.wait_for_timeout(700)
                res[jeu] = {k: sorted(r[k] for r in releves)[4] for k in releves[0]}
            except Exception as e:
                erreurs.append(str(e)[:200])
            if erreurs: res.setdefault(jeu, {})['erreurs'] = erreurs[:3]
            ctx.close()
        b.close()
    smoke.stop_server(httpd)
    return res

def main():
    ref_path = os.path.join(ICI, 'profil-reference.json'); res = mesurer(); mauvais = False
    ref = json.load(open(ref_path)) if os.path.exists(ref_path) else {}
    for jeu, m in res.items():
        if 'erreurs' in m: print('%-7s ERREUR %s' % (jeu, m['erreurs'])); mauvais = True; continue
        ligne = '%-7s principale=%7d  ombre=%7d  objets=%4d' % (jeu, m['principale'], m['ombre'], m['objets'])
        for k in ('principale', 'ombre'):
            a = ref.get(CLE(jeu), {}).get(k)
            if a is None: continue
            ligne += '  Δ%s=%+d' % (k, m[k] - a)
            seuil = 0.25 if jeu == 'libre' and PALIER in ('medium', 'high') else SEUIL   # monde dense : varie d'environ 20 % selon le chargement
            if m[k] - a > max(PLANCHER, seuil * a) and '--ref' not in sys.argv: ligne += ' RÉGRESSION'; mauvais = True
        print(ligne)
    if '--ref' in sys.argv and not mauvais: ref.update({CLE(j): m for j, m in res.items()}); json.dump(ref, open(ref_path, 'w'), indent=1); print('référence écrite :', ref_path)
    elif not any(CLE(j) in ref for j in res): print('pas de référence pour ce palier : lancer avec --ref'); mauvais = True
    sys.exit(1 if mauvais else 0)
main()
