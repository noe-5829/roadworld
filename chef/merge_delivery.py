#!/usr/bin/env python3
"""Outil du chef : contrôle puis fusionne la livraison d'un agent (zip) dans le dépôt.

Usage :
  python3 chef/merge_delivery.py livraison-03-ciel-optimisation.zip --mission 3            # contrôle seulement
  python3 chef/merge_delivery.py livraison-03-ciel-optimisation.zip --mission 3 --apply    # copie les fichiers autorisés

Règles (voir OWNERS.md) : un agent n'écrit que dans ses dossiers. Tout fichier hors périmètre est REFUSÉ (jamais copié).
Contrôles : imports profonds entre dossiers, localStorage hors du noyau, fichiers JS > 600 lignes, captures de référence,
ressources sans ligne de licence. Aucun test fonctionnel : après --apply, ouvre la page avec tools/serve.py (contrôle de démarrage).
"""
import argparse, os, re, shutil, sys, tempfile, zipfile

OWNED = {
    1: ['common/core/', 'vendor/', 'tools/', 'assets/audio/'],
    2: ['common/ui/', 'menu/', 'assets/fonts/', 'assets/ui/'],
    3: ['common/sky/', 'common/render/', 'docs/PERFORMANCE.md'],
    4: ['common/vehicles/', 'common/people/', 'common/fx/', 'assets/models/vehicles/'],
    5: ['games/libre/', 'common/world/', 'assets/models/roads/', 'assets/models/buildings/', 'assets/models/nature/', 'assets/textures/'],
    6: ['games/goofy/', 'legacy/'],
    7: ['games/arcade/'],
    8: ['tools/smoke.py', 'tools/results/', 'docs/TESTS.md'],
    9: ['docs/'],
    10: ['common/core/', 'common/ui/', 'menu/'],
    11: ['common/creatures/'],
    12: ['common/stunts/'],
}
SHARED = ['docs/requests/']                      # demandes : ajout de fichiers à son nom
LICENSE_FILE = 'assets/licenses/SOURCES-ET-LICENCES.md'
DEEP = re.compile(r"""from\s+['"](?:\.\./)+common/([a-z]+)/(?!index\.js)""")


def find_root(base):
    """Le zip peut contenir les dossiers à la racine, ou dans un dossier unique (ex. livraison-03/)."""
    entries = [e for e in os.listdir(base) if e != '__MACOSX']
    if len(entries) == 1 and os.path.isdir(os.path.join(base, entries[0])) and entries[0] not in ('common', 'games', 'assets', 'docs', 'menu', 'vendor', 'tools', 'legacy'):
        return os.path.join(base, entries[0])
    return base


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('zip'); ap.add_argument('--mission', type=int, required=True)
    ap.add_argument('--repo', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument('--apply', action='store_true')
    a = ap.parse_args()
    owned = OWNED[a.mission]
    tmp = tempfile.mkdtemp(prefix='rw-merge-')
    with zipfile.ZipFile(a.zip) as z:
        for n in z.namelist():                      # protection contre les chemins malicieux
            if n.startswith('/') or '..' in n.split('/'): sys.exit('Chemin dangereux dans le zip : ' + n)
        z.extractall(tmp)
    root = find_root(tmp)
    ok, refused, warns = [], [], []
    for dp, ds, fs in os.walk(root):
        ds[:] = [d for d in ds if d not in ('__MACOSX', '__pycache__', 'node_modules')]
        for f in fs:
            if f == '.DS_Store': continue
            rel = os.path.relpath(os.path.join(dp, f), root).replace(os.sep, '/')
            if rel == 'LIVRAISON.md': ok.append((rel, f'docs/deliveries/{a.mission:02d}-LIVRAISON.md')); continue
            if 'reference/smashy' in rel: refused.append((rel, 'capture de référence : interdit dans le dépôt')); continue
            if rel == LICENSE_FILE: ok.append((rel, rel)); warns.append('licences : vérifie que seules des lignes ont été AJOUTÉES (diff)'); continue
            if any(rel.startswith(p) for p in owned) or any(rel.startswith(p) for p in SHARED): ok.append((rel, rel))
            else: refused.append((rel, 'hors du périmètre de la mission %d' % a.mission))
    # contrôles de contenu
    for rel, dest in ok:
        p = os.path.join(root, rel)
        if rel.endswith(('.js', '.mjs')):
            try: txt = open(p, encoding='utf-8').read()
            except Exception: continue
            if txt.count('\n') > 600: warns.append(f'{rel} : {txt.count(chr(10))} lignes (> 600)')
            if DEEP.search(txt): warns.append(f'{rel} : import profond vers un autre dossier de common/ (utiliser son index.js)')
            if 'localStorage' in txt and not rel.startswith('common/core/'): warns.append(f'{rel} : localStorage hors du noyau')
        if rel.startswith('assets/') and not rel.startswith('assets/licenses/'):
            pass
    new_assets = [r for r, _ in ok if r.startswith('assets/') and not r.startswith('assets/licenses/')]
    if new_assets and LICENSE_FILE not in [r for r, _ in ok]:
        warns.append(f'{len(new_assets)} ressource(s) ajoutée(s) sans mise à jour de {LICENSE_FILE}')
    print(f'Mission {a.mission} : {len(ok)} fichier(s) autorisé(s), {len(refused)} refusé(s)')
    for r, why in refused[:40]: print('  REFUSÉ  ', r, '—', why)
    if len(refused) > 40: print(f'  … et {len(refused) - 40} autres refusés')
    for w in warns: print('  ATTENTION', w)
    if not a.apply:
        print('Contrôle seulement. Relance avec --apply pour copier les fichiers autorisés.'); shutil.rmtree(tmp); return 1 if refused else 0
    if refused:
        print('Des fichiers sont refusés : ils ne seront PAS copiés (le reste l\'est).')
    for rel, dest in ok:
        d = os.path.join(a.repo, dest); os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copy2(os.path.join(root, rel), d)
    print('Copié dans', a.repo, '. Étape suivante : python3 tools/serve.py et vérifier que la page charge sans erreur.')
    shutil.rmtree(tmp)


if __name__ == '__main__':
    sys.exit(main())
