# Road World

Jeux de conduite 3D jouables dans le navigateur (PC), open source et gratuits. Trois jeux, un menu :

- **Libre** : monde ouvert réaliste et beau, sans police.
- **Chaos Road** (dossier `games/goofy`, ancien nom Goofy) : la « Route Infinie » : on peut faire n'importe quoi.
- **Arcade** : poursuites, missions, véhicules à débloquer, dans l'esprit des jeux d'arcade de destruction.

**Jouer en ligne : https://noe-5829.github.io/roadworld/**

## Jouer en local
Pour jouer sans serveur ni internet : télécharge le zip depuis le menu, dézippe, double-clique sur `index.html` (le dossier `portable/` est fabriqué par `node chef/build_portable.mjs`, après `python3 chef/build_root.py`). Pour développer : `python3 tools/serve.py`.

## Hors connexion
Sur la version en ligne, le bouton « Télécharger pour jouer hors connexion » du menu copie tout le jeu sur l'appareil.

## Suivre le projet
`docs/STATUS.md` (où on en est, ce qui reste à faire), `docs/NOE/QUESTIONS.md` (questions pour Noé), `docs/BACKLOG.md` (toutes les demandes), `docs/IDEES-AMIS.md`.

## Contribuer (humains et IA)
Lis `AGENTS.md`, `OWNERS.md` et `docs/COLLAB.md`. Un dossier = un propriétaire ; on se parle par le contrat (`docs/CONTRACT.md`).

## Licence
Le code est sous licence MIT. Les ressources ont chacune leur licence : voir `assets/licenses/SOURCES-ET-LICENCES.md`.

Jouer en ligne : voir `docs/MISE-EN-LIGNE.md` (activer GitHub Pages en 5 clics).
