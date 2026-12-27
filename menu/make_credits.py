#!/usr/bin/env python3
"""Fabrique menu/credits-data.js à partir de assets/licenses/SOURCES-ET-LICENCES.md (à relancer quand une ressource s'ajoute).

Un module .js et pas un .json : la version zip « double-clic » l'embarque avec le reste du menu. Lancer :  python3 menu/make_credits.py"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCES = ROOT / 'assets' / 'licenses' / 'SOURCES-ET-LICENCES.md'
OUT = ROOT / 'menu' / 'credits-data.js'


def clean(text):
    """Retire les notes techniques : parenthèses, code entre accents graves, mention de conversion."""
    text = re.split(r', converti', text)[0]
    text = re.sub(r'\s*\([^()]*(?:\d{4}|sous-ensemble|converti|\.txt|\.md|WebAssembly)[^()]*\)', '', text)   # dates, fichiers, notes
    return text.replace('`', '').replace('*', '').strip(' ,')


def kind(name, used, licence):
    if 'originaux du projet' in licence:
        return None                                   # dessins du projet : dits à part
    if re.search(r'assets/fonts/', used + licence):
        return 'Polices'
    if 'vendor/' in used:
        return 'Code'
    if used.strip(' `').startswith('assets/textures') or name.endswith('.png'):
        return None                                   # texture calculée par le projet
    return 'Modèles 3D'


def main():
    groups = {'Modèles 3D': {}, 'Polices': {}, 'Code': {}}
    for line in SOURCES.read_text(encoding='utf-8').splitlines():
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        if len(cells) != 5 or cells[0] == 'Ressource' or set(cells[0]) <= {'-'}:
            continue
        name, author, licence, _url, used = cells
        if "version d'archive" in used:
            continue                                  # anciennes polices : pas dans le jeu
        group = kind(name, used, licence)
        if not group:
            continue
        lic = 'licence à confirmer' if 'à confirmer' in licence else clean(licence)
        items = groups[group].setdefault((clean(author.split(' (')[0]), lic), [])
        title = clean(name.split(', anciennes')[0]) if not name.startswith('fusil') else 'Fusil d’assaut'
        title = title.replace(' (Quaternius)', '').replace('Kenney ', '').replace('Three.js r128, examples/js (GLTFLoader)', 'GLTFLoader').replace('meshoptimizer (décodeur meshopt_decoder.js)', 'meshoptimizer')
        if title not in items:
            items.append(title)
    data = [{'title': g, 'lines': [{'author': a, 'licence': l, 'items': i} for (a, l), i in rows.items()]} for g, rows in groups.items() if rows]
    mit = []
    for label, path in (('Three.js', 'assets/licenses/three-LICENSE.txt'), ('meshoptimizer', 'vendor/meshopt/LICENSE.md')):
        mit.append({'name': label, 'text': (ROOT / path).read_text(encoding='utf-8').strip()})
    OUT.write_text('// Fabriqué par menu/make_credits.py : ne pas modifier à la main.\n'
                   f'export const CREDITS = {json.dumps(data, ensure_ascii=False, indent=1)};\n'
                   f'export const LICENCES_MIT = {json.dumps(mit, ensure_ascii=False)};\n', encoding='utf-8')
    print(f'écrit {OUT.relative_to(ROOT)}')
    for g in data:
        for row in g['lines']:
            print(f"  {g['title']:11} {row['author']} · {row['licence']} · {len(row['items'])} : {', '.join(row['items'])[:110]}")


if __name__ == '__main__':
    main()
