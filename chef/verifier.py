#!/usr/bin/env python3
"""Vérifie Road World en une commande, depuis n'importe où.

  python3 chef/verifier.py               fabrique les fichiers générés puis lance les contrôles (une à deux minutes)
  python3 chef/verifier.py --controle    ne laisse aucune modification : échoue si un fichier généré n'est pas à jour
  python3 chef/verifier.py --navigateur  ajoute les pages ouvertes dans Chromium, en ligne et hors connexion (Playwright)

Code de sortie 1 au moindre échec. C'est la même commande que sur GitHub (.github/workflows/verifier.yml)."""
import argparse, pathlib, re, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PY = sys.executable
FABRICATION = [                                        # dans cet ordre : la racine liste les préchargements, le portable lit la racine
    ('préchargement Arcade', [PY, 'games/arcade/make-preload.py', '.']),
    ('préchargement Chaos Road', [PY, 'games/goofy/make-preload.py', '.']),
    ('menu et precache.json', [PY, 'chef/build_root.py']),
    ('version portable', ['node', 'chef/build_portable.mjs']),
]
SECRETS = re.compile(r'(?<![A-Za-z0-9+/=_\-])(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-[A-Za-z0-9_\-]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)')
TEXTE = {'.js', '.mjs', '.py', '.html', '.css', '.json', '.md', '.txt', '.sh', '.yml', '.command', '.bat', '.patch'}
echecs = []


def lancer(nom, cmd, mauvais=None, delai=900):
    try:
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=delai)
        sortie, code = r.stdout + r.stderr, r.returncode
    except (OSError, subprocess.TimeoutExpired) as e:
        sortie, code = str(e), 1
    rate = code != 0 or bool(mauvais and re.search(mauvais, sortie))
    print(('ÉCHEC  ' if rate else 'ok     ') + nom, flush=True)
    if rate:
        echecs.append(nom)
        print('\n'.join('         ' + l for l in sortie.strip().splitlines()[-15:]))


def git(*a):
    return subprocess.run(['git', '-C', str(ROOT), *a], capture_output=True, text=True).stdout


def secrets():
    """Le dépôt est public : aucune clé ni mot de passe reconnaissable dans les fichiers suivis ou nouveaux."""
    trouves = []
    for f in git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0'):
        p = ROOT / f
        if f.startswith('portable/'):                  # fabriqué à partir des fichiers déjà contrôlés (et plein de base64)
            continue
        if f and p.suffix in TEXTE and p.is_file() and SECRETS.search(p.read_text(encoding='utf-8', errors='ignore')):
            trouves.append(f)
    print(('ÉCHEC  ' if trouves else 'ok     ') + 'aucun secret reconnaissable')
    if trouves:
        echecs.append('secrets')
        print('\n'.join('         ' + f for f in trouves))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--controle', action='store_true')
    ap.add_argument('--navigateur', action='store_true')
    a = ap.parse_args()
    if a.controle and git('status', '--porcelain').strip():
        sys.exit('--controle demande un dépôt propre (aucune modification en attente).')
    for nom, cmd in FABRICATION:
        lancer(nom, cmd)
    if a.controle:
        diff = git('status', '--porcelain').strip()
        print(('ÉCHEC  ' if diff else 'ok     ') + 'fichiers générés à jour')
        if diff:
            echecs.append('fichiers générés')
            print('\n'.join('         ' + l for l in diff.splitlines()[:15]) + '\n         → lance « python3 chef/verifier.py » et commite le résultat.')
            git('checkout', '-q', '--', '.'), git('clean', '-qfd', '--', 'portable')
    lancer('architecture (imports)', ['node', 'tools/check-imports.mjs'])
    lancer('licences des ressources', ['node', 'tools/check-licenses.mjs'])
    lancer('documentation', ['node', 'tools/check-docs.mjs'])
    for t in sorted((ROOT / 'games/goofy/tools').glob('test*.mjs')):
        lancer('Chaos Road · ' + t.stem, ['node', str(t.relative_to(ROOT))], r'ÉCHEC|ECHEC')
    lancer('pentes des routes', ['node', 'common/world/check-pentes.mjs'])
    lancer('créatures', ['node', 'common/creatures/demo/test.mjs'])
    secrets()
    if a.navigateur:
        lancer('interface (Chromium)', [PY, 'tools/test-interface.py'])
        for jeu in ('menu', 'libre', 'goofy', 'arcade', 'cheats'):
            lancer('page ' + jeu, [PY, 'tools/smoke.py', 'pages', '--only', jeu])
        lancer('hors connexion', [PY, 'tools/smoke.py', 'offline'])
        git('checkout', '-q', '--', 'tools/results')      # résultats régénérés à chaque passage : on ne les garde pas
    print(f'\n{len(echecs)} échec(s) : ' + ', '.join(echecs) if echecs else '\nTout est bon.')
    return 1 if echecs else 0


if __name__ == '__main__':
    sys.exit(main())
