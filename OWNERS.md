# Qui possède quoi

Un dossier = un propriétaire : on n'écrit que chez soi. Détail de chaque rôle : `docs/CONSIGNES/agent-N.md`, qui prime.

| Agent | Écrit dans |
|---|---|
| 1 · monde commun | `common/world/` |
| 2 · cœur de Chaos Road | `games/goofy/` : `game.js`, `config.js`, `index.html`, `engine/`, `boot/`, `player/`, `economy/` (sauf `wildlife.js`), `save/`, `tools/` |
| 3 · Arcade | `games/arcade/`, sauf la part de l'agent 12 |
| 4 · testeur | `tools/smoke.py`, `docs/TESTS.md`, `docs/requests/t-*` |
| 5 · ciel, météo, lumière | `common/sky/`, `games/*/sky` |
| 6 · garage, HUD, manette | `common/ui/` hors menus de pause, `menu/vitrine.*` |
| 7 · créatures | `common/creatures/`, `games/goofy/{animals,bosses,gabriel}/`, `economy/wildlife.js` |
| 8 · véhicules et physique | `common/{vehicles,people,fx}/`, `games/goofy/{traffic,cannon,foot}/` |
| 9 · rendu et performance | `common/render/`, `docs/PERFORMANCE.md` |
| 10 · menus et triches | `games/goofy/ui/`, `games/goofy/cheats.html`, ajouts en fin de `common/ui/screens.css` |
| 11 · page d'accueil | `menu/`, sauf `menu/vitrine.*` |
| 12 · renfort Arcade | `games/arcade/{eggs,garage,onfoot,screens}/`, `police/arrest.js` |
| 13 · Libre | `games/libre/` |
| 14 · police et allègement | `games/goofy/police/` ; pour l'allègement seulement : `world/`, `render/`, voiture du joueur |
| 15 · docs et assets | `docs/` (sauf `NOE/`, `CONSIGNES/` et les fichiers ci-dessus), suppression des assets inutiles |
| 16 · correctifs | aucun dossier propre : petits correctifs livrés en patch (`git apply`) |

**Le chef** possède tout le reste : racine, `chef/`, `admin/`, `vendor/`, `docs/NOE/`, `docs/CONSIGNES/`, et tout dossier non listé.

**Partagés** : `assets/licenses/SOURCES-ET-LICENCES.md` (ajoute ta ligne, ne réécris pas les autres), `docs/requests/` (une demande = un fichier à ton nom).
