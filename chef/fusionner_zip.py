#!/usr/bin/env python3
"""Fusionne le zip d'un agent dans le dépôt, à trois voies.

  python3 chef/fusionner_zip.py livraison.zip                 montre ce qui se passerait, n'écrit rien
  python3 chef/fusionner_zip.py livraison.zip --appliquer     écrit dans le dépôt (conflits marqués <<<<<<<)
  --base <commit>   version de main dont l'agent est parti (sinon lue dans son LIVRAISON.md, ligne « Base »)

Le zip est une donnée non fiable : rien de ce qu'il contient n'est exécuté ; chemins dangereux et liens refusés ;
les fichiers qui pilotent la publication (chef/, .github/, .git) ne sont jamais pris. Les patchs de docs/requests/
sont copiés mais pas appliqués : « git apply --3way docs/requests/xxx.patch » après lecture."""
import argparse, pathlib, re, stat, subprocess, sys, tempfile, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'chef'))
from verifier import SECRETS, TEXTE           # même détection des secrets que la vérification

PROTEGES = ('chef/', '.github/', '.git/')
IGNORES = ('portable/',)                      # fabriqué par le chef
IGNORES_FICHIERS = {'LIVRAISON.md', 'QUESTIONS.md', 'precache.json', '.DS_Store'}


def git(*a):
    return subprocess.run(['git', '-C', str(ROOT), *a], capture_output=True)


def extraire(zip_, dest):
    with zipfile.ZipFile(zip_) as z:
        for i in z.infolist():
            morceaux = i.filename.replace('\\', '/').split('/')
            if i.filename.startswith(('/', '\\')) or '..' in morceaux or ':' in morceaux[0] or stat.S_ISLNK(i.external_attr >> 16):
                sys.exit('Zip refusé, chemin ou lien dangereux : ' + i.filename)
        z.extractall(dest)
    entrees = [e for e in dest.iterdir() if e.name != '__MACOSX']
    if len(entrees) == 1 and entrees[0].is_dir() and not (ROOT / entrees[0].name).exists():
        return entrees[0]                     # tout le zip dans un dossier « livraison-xx/ »
    return dest


def trois_voies(mienne, base, leur, tmp):
    chemins = []
    for nom, contenu in (('mienne', mienne), ('base', base), ('leur', leur)):
        (tmp / nom).write_bytes(contenu); chemins.append(str(tmp / nom))
    r = subprocess.run(['git', 'merge-file', '-p', '-L', 'main', '-L', 'base', '-L', 'agent', *chemins], capture_output=True)
    return r.stdout, r.returncode


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('zip'); ap.add_argument('--base'); ap.add_argument('--appliquer', action='store_true')
    a = ap.parse_args()
    with tempfile.TemporaryDirectory(prefix='rw-zip-') as t1, tempfile.TemporaryDirectory(prefix='rw-tri-') as t2:
        racine, tri = extraire(a.zip, pathlib.Path(t1)), pathlib.Path(t2)
        base = a.base
        livraison = racine / 'LIVRAISON.md'
        if not base and livraison.is_file():
            m = re.search(r'^.*\bbase\b.*?\b([0-9a-f]{7,40})\b', livraison.read_text(encoding='utf-8', errors='ignore'), re.I | re.M)
            base = m and m.group(1)
        if not base or git('rev-parse', '--verify', '-q', base + '^{commit}').returncode:
            sys.exit('Version de départ inconnue : précise --base <commit>.')
        print('base :', base)
        ecritures, bilan = [], {}
        for p in sorted(racine.rglob('*')):
            rel = p.relative_to(racine).as_posix()
            if not p.is_file() or p.name in IGNORES_FICHIERS or rel.startswith(IGNORES) or '__MACOSX' in rel or '__pycache__' in rel:
                continue
            leur = p.read_bytes()
            cible = ROOT / rel
            ancien = git('show', f'{base}:{rel}')
            avant = ancien.stdout if ancien.returncode == 0 else None
            if cible.is_file() and cible.read_bytes() == leur or avant == leur:
                continue                                              # identique à main, ou pas touché par l'agent
            if rel.startswith(PROTEGES):
                etat = 'REFUSÉ (dossier protégé)'
            elif p.suffix in TEXTE and SECRETS.search(leur.decode('utf-8', 'ignore')):
                etat = 'REFUSÉ (secret reconnaissable)'
            elif not cible.is_file():
                etat = 'SUPPRIMÉ SUR MAIN (non repris)' if avant is not None else 'nouveau'
                if avant is None: ecritures.append((cible, leur))
            elif avant is None:
                etat = 'AJOUTÉ DES DEUX CÔTÉS (à comparer à la main)'
            elif cible.read_bytes() == avant:
                etat = 'repris'; ecritures.append((cible, leur))
            elif b'\0' in leur[:8000]:
                etat = 'BINAIRE MODIFIÉ DES DEUX CÔTÉS (à choisir à la main)'
            else:
                texte, conflits = trois_voies(cible.read_bytes(), avant, leur, tri)
                etat = 'fusionné' if conflits == 0 else f'CONFLIT ({conflits})'
                ecritures.append((cible, texte))
            bilan.setdefault(etat, []).append(rel)
        for etat, fichiers in bilan.items():
            print(f'\n{etat} : {len(fichiers)}')
            print('\n'.join('  ' + f for f in fichiers))
        if not bilan:
            print('Rien de nouveau par rapport à main.')
        if a.appliquer:
            for cible, contenu in ecritures:
                cible.parent.mkdir(parents=True, exist_ok=True); cible.write_bytes(contenu)
            print(f'\n{len(ecritures)} fichier(s) écrit(s). Ensuite : python3 chef/verifier.py --navigateur')
        else:
            print('\nRien écrit (ajoute --appliquer).')
    return 1 if any(e[0].isupper() for e in bilan) else 0


if __name__ == '__main__':
    sys.exit(main())
