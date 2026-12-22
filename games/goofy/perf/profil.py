#!/usr/bin/env python3
"""Profil déterministe de Chaos Road : triangles et appels par catégorie d'objet, passe principale et passe d'ombre.
Usage (depuis la racine du dépôt) : python3 games/goofy/perf/profil.py [secondes d attente] [goofy|libre]
Pourquoi : le p95 du smoke varie de ±40 k triangles d'un lancement à l'autre ; ce profil compte les objets visibles
(renderer.info n'est pas utilisé), donc deux lancements donnent les mêmes chiffres tant que le monde généré est le même."""
import sys, os, json
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'tools'))
import smoke
from playwright.sync_api import sync_playwright

PROFILE_JS = r"""() => {
  const S = window.__rwTest, scene = S.scene, cam = S.camera, T = window.THREE;
  const fr = new T.Frustum(), pm = new T.Matrix4(); cam.updateMatrixWorld(true);
  pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
  const out = {}, add = (k, main, shadow) => { const o = out[k] || (out[k] = { objets: 0, tris: 0, ombre_tris: 0 }); o.objets++; o.tris += main; o.ombre_tris += shadow; };
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  scene.traverse(o => {
    if (!(o.isMesh || o.isInstancedMesh) || !o.geometry || !vis(o)) return;
    const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    if (o.frustumCulled !== false) { if (!g.boundingSphere) g.computeBoundingSphere(); if (!o.isInstancedMesh) { const s = g.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (!fr.intersectsSphere(s)) return; } }
    const kind = (o.userData && o.userData.kind) || (o.isInstancedMesh ? 'instancié' : 'autre');
    const lot = o.isInstancedMesh ? 'instances:' + kind : (o.userData && o.userData.kind ? 'chunk:' + kind : 'divers:' + (o.geometry.type) + (o.castShadow ? ':ombre' : '') + (o.material && o.material.name ? ':' + o.material.name : ''));
    if (!o.isInstancedMesh && o.castShadow && !(o.userData && o.userData.kind)) (out.__big || (out.__big = [])).push([Math.round(n), o.name || '', Object.keys(o.userData || {}).join(','), o.parent ? (o.parent.name || o.parent.type) : '', o.material && o.material.type]);
    add(lot, Math.round(n), o.castShadow ? Math.round(n) : 0);
    if (o.isInstancedMesh) (out.__inst || (out.__inst = [])).push([kind, o.count, Math.round(n / Math.max(o.count, 1)), o.castShadow]);
  });
  const inst = out.__inst || []; delete out.__inst; const big = out.__big || []; delete out.__big;
  let T1 = 0, TS = 0, C = 0; for (const v of Object.values(out)) { T1 += v.tris; TS += v.ombre_tris; C += v.objets; }
  return { gros: big, instances: inst, par_categorie: out, total_principale: T1, total_ombre: TS, objets: C };
}"""

def main():
    wait = float(sys.argv[1]) if len(sys.argv) > 1 else 6
    game = sys.argv[2] if len(sys.argv) > 2 else 'goofy'
    httpd, port = smoke.start_server(); base = 'http://127.0.0.1:%d/' % port
    with sync_playwright() as p:
        b = smoke.new_browser(p); ctx = b.new_context(viewport=smoke.VIEW, service_workers='block')
        ctx.add_init_script(smoke.INSTRUMENT); page = ctx.new_page()
        page.goto(base + smoke.PAGES[game], wait_until='load', timeout=60000); page.wait_for_timeout(int(wait * 1000))
        page.evaluate(smoke.START_JS); page.wait_for_timeout(int(wait * 1000))
        r = page.evaluate(PROFILE_JS); b.close()
    smoke.stop_server(httpd)
    for k, v in sorted(r['par_categorie'].items(), key=lambda kv: -kv[1]['tris']):
        print('%-26s objets=%4d tris=%7d  dont casseurs d\'ombre=%7d' % (k, v['objets'], v['tris'], v['ombre_tris']))
    for g in r['gros']: print('   casseur', g)
    for k, c, t, sh in r['instances']:
        if t > 40: print('   inst %-10s x%5d  %4d tris/inst  ombre=%s' % (k, c, t, sh))
    print('TOTAL passe principale=%d  ombre (une carte)=%d  objets=%d' % (r['total_principale'], r['total_ombre'], r['objets']))
    json.dump(r, open(os.path.join(os.path.dirname(__file__), 'profil-' + game + '.json'), 'w'), ensure_ascii=False, indent=1)
main()
