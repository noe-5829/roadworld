# Qui possède quoi

Un dossier = un propriétaire. On n'écrit que chez soi. Le chef (Claude) fusionne et possède la racine, `docs/` (sauf mention), `chef/` (ses outils) et `OWNERS.md`.

| Mission | Propriétaire de | Peut lire | Dépend de (API) |
|---|---|---|---|
| **1 · Socle** | `common/core/`, `vendor/`, `tools/`, `assets/audio/` | tout | — |
| **2 · Menus et identité** | `common/ui/`, `menu/` (page du sélecteur et icônes ; le chef la copie à la racine), `assets/fonts/`, `assets/ui/` | tout | core |
| **3 · Ciel, lumière, optimisation** | `common/sky/` (Agent 5, repris le 8 déc. : ciel, lumière, ombres, eau, réalisme) ; `common/render/`, `docs/PERFORMANCE.md` (Agent 9 : optimisation M1) | tout | core |
| **4 · Véhicules, dégâts, personnages** | `common/vehicles/`, `common/people/`, `common/fx/`, `assets/models/vehicles/`, `assets/models/vehicles-quaternius/` (7 modèles : fusionner leurs matériaux, 2 maximum, avant usage) | tout | core, render |
| **5 · Monde commun + Libre** | `common/world/` (monde partagé Libre/Goofy), `games/libre/`, `assets/models/{roads,buildings,nature}/`, `assets/textures/` | tout | core, ui, sky, render, vehicles, people, fx |
| **6 · Goofy** | `games/goofy/`, `legacy/` | tout | core, ui, sky, render, vehicles, people, fx |
| **7 · Arcade** | `games/arcade/` | tout | core, ui, sky, render, vehicles, people, fx |
| **8 · Testeur** | `tools/smoke.py`, `tools/results/`, `docs/TESTS.md`, `docs/requests/8-*.md` (ne modifie aucun jeu) | tout | — |
| **11 · Créatures** | `common/creatures/` | tout | core, vehicles, fx, render |
| **12 · Cascades** | `common/stunts/` (+ `common/render/` voir mission 3) | tout | core, vehicles |
| **Chef** | `chef/`, `assets/models/galerie.html`, `assets/licenses/`, racine (`index.html`, `sw.js`, `precache.json`…) | tout | — |
| **9 · Relecteur** | `docs/` (sauf fichiers des autres : il leur écrit une demande) | tout | — |

Dossiers partagés en écriture contrôlée : `assets/licenses/SOURCES-ET-LICENCES.md` (ajoute une ligne par ressource, ne réécris pas les autres), `docs/requests/` (une demande = un fichier à ton nom).

Ajout d'un dossier ou d'un agent : le chef met à jour ce fichier.
