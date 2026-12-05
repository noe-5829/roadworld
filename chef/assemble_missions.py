#!/usr/bin/env python3
"""Fabrique les zips de mission  RoadWorld-0N-<nom>.zip  à partir du dépôt tel qu'il est (git archive HEAD) :
dépôt + MISSION.md + inputs/legacy-v17 (sources de la v17 utiles à la mission).
Les paquets de ressources (Kenney, Quaternius) et les captures de référence ne sont PAS dans le dépôt : Noé les ajoute dans inputs/ s'il les a.
Usage : python3 chef/assemble_missions.py 4 5 6 7 [--out DOSSIER]"""
import io, os, pathlib, subprocess, sys, tarfile, zipfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
NAMES = {4: 'vehicules-degats', 5: 'libre', 6: 'goofy', 7: 'arcade'}
AGENT = {4: 'common/vehicles', 5: 'games/libre', 6: 'games/goofy', 7: 'games/arcade'}
J = 'legacy/src/js/'
LEG = {
 4: [J + f for f in ['21-models.js', '40-player-car.js', '42-damage.js', '43-people.js', '50-traffic.js', '51-particles.js', '70-simulation.js', '31-tools.js', '68-cannon.js']],
 5: ['legacy/src/BIOME-VILLE.txt'] + [J + f for f in ['00-core.js', '20-terrain-shader.js', '22-chunks.js', '23-structures.js', '24-sites.js', '65-city.js', '52-animals.js', '21-models.js', '31-tools.js']],
 6: ['legacy/src', 'legacy/route-infinie-v17.html'],
 7: [J + f for f in ['66-police.js', '67-foot.js', '64-survival.js', '68-cannon.js', '65-city.js', '61-entities.js', '62-shop.js', '60-economy.js']],
}
HEAD = """> **État du dépôt au 3 décembre 2026** : noyau v1 (`common/core`), interface (`common/ui`, `menu`), ciel, météo et rendu (`common/sky`, `common/render`) et `vendor/three/GLTFLoader.js` sont livrés et fusionnés. Restent à faire : `common/vehicles`, `common/people`, `common/fx` (mission 4), puis les trois jeux (missions 5, 6, 7).
> **Règle** : le jeu doit rester jouable **hors connexion** : seulement des fichiers du dépôt, aucun CDN.
> `inputs/` contient les sources de la v17 utiles à ta mission. Les paquets de ressources (Kenney, Quaternius) et les captures de référence, s'ils manquent, sont à ajouter par Noé dans `inputs/` ; sinon, dis-le dans `LIVRAISON.md` et fais sans (modèles construits en code).

"""
args = [a for a in sys.argv[1:] if a.isdigit()]
out = pathlib.Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else ROOT.parent
tarball = subprocess.check_output(['git', '-C', str(ROOT), 'archive', 'HEAD'])
for n in map(int, args):
    name = f'RoadWorld-0{n}-{NAMES[n]}'
    mission = (ROOT / AGENT[n] / 'AGENT.md').read_text(encoding='utf-8')
    z = zipfile.ZipFile(out / f'{name}.zip', 'w', zipfile.ZIP_DEFLATED)
    with tarfile.open(fileobj=io.BytesIO(tarball)) as t:
        for m in t.getmembers():
            if m.isfile(): z.writestr(f'{name}/{m.name}', t.extractfile(m).read())
    z.writestr(f'{name}/MISSION.md', HEAD + mission)
    for p in LEG[n]:
        src = ROOT / p
        files = [src] if src.is_file() else [f for f in src.rglob('*') if f.is_file() and '__pycache__' not in f.parts]
        for f in files:
            z.write(f, f'{name}/inputs/legacy-v17/' + str(f.relative_to(ROOT / 'src' if p.startswith('src') else ROOT / 'legacy')).replace('\\', '/') if False else f'{name}/inputs/legacy-v17/{f.name if src.is_file() else f.relative_to(ROOT)}')
    z.close()
    print(name + '.zip', round((out / f'{name}.zip').stat().st_size / 1e6, 1), 'Mo')
