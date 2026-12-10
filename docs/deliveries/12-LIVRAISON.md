# Livraison — Agent 9, vague D, lot 2

Base : `main` au commit `41c9b29`. Écrit : `common/render/`, `common/stunts/`, `docs/PERFORMANCE.md`. Livré en petit : seulement ce qui est fini et vérifié.

## MESSAGE POUR LE CHEF
1. **Précache** : régénérer (`python3 chef/build_root.py`). Un seul fichier à ajouter par rapport à `main` : `common/render/proxy.js` (importé par `common/render/index.js`). Les pages `common/render/demo/` sont exclues comme toute démo.
2. **Décision 1 (gravité de Libre 16) : le chiffre annoncé n'est pas celui que je mesure.** Banc `node common/stunts/demo/patches/banc/banc.mjs gravite 16,24` (terrain réel, 30 trajets de 700 m, loi de vol corrigée) : à g = 16, **33 % des trajets décollent à 108 km/h** (10/30, vol max 27 m), **93 % à 144 km/h**, 100 % à 198 km/h (vol max 113 m). À g = 24 : 7 %, 53 %, 100 %. La décision écrit « ≈ 70 % des collines dès ~110 km/h » : mon banc donne un tiers. Si Noé veut vraiment ~70 % à 110 km/h il faut descendre vers g = 12 à 14 (g = 14 : 47 %) ; les rampes s'allongent d'autant. Je n'ai pas changé la valeur décidée : `GRAVITY.realistic = 16` dans `ramps.js`, et le tableau de `common/stunts/AGENT.md` est à jour. **À savoir** : `main` a toujours `realistic.gravity = 24` et l'ancienne loi de décollage dans `physics.js` ; mon correctif (`loi-de-vol-physics.patch`) **s'applique toujours sans conflit sur `main`**, c'est à l'Agent 8 de l'appliquer.
3. **Nouveau, pour Noé : `common/render/demo/mesure-m1.html`** (point 5 de ma fiche). Il l'ouvre dans Zen ou Helium, choisit le jeu, clique sur « Lancer » ; la page conduit seule et produit un JSON à coller (fps, p95 du temps d'image, appels, triangles, GPU, batterie). Mode d'emploi en haut de la page et dans `common/render/AGENT.md`. Testée sans GPU (Arcade, 20 s : JSON complet, aucune erreur) : les temps de cet environnement ne valent rien, ceux de son Mac vaudront. **C'est le seul moyen d'avoir une vraie mesure M1.**
4. `createFarProxy` (déjà annoncé au lot précédent) est maintenant dans le dépôt : à intégrer dans le trafic par l'Agent 8 ou les jeux.

## Fiche vague D : état
| # | Tâche | État |
|---|---|---|
| 1 | Goofy : appels de rendu et chargement (≤ 350 appels, ≤ 10 s en réseau lent, 112 requêtes, préchargement) | **Pas commencé.** Mesures déjà faites : Goofy 221 appels sans créatures fusionnées, 188 avec ; ≈ 150 appels viennent de `games/goofy/world/22-chunks.js`. La demande précise à l'agent 1 et le chargement sont le prochain lot |
| 2 | Pop-in et z-fighting (Libre, Goofy) | **Pas commencé** |
| 3 | Moto, backflips, touches lisibles, argent des sauts discret | **Partiel** : l'argent des sauts est en petit bloc dans le coin par défaut (déjà fusionné) ; touches et moto non faits |
| 4 | Resynchroniser `GRAVITY` et vérifier avec `banc.mjs gravite` | **Fait**, avec l'écart signalé ci-dessus |
| 5 | Mesures M1 réelles : script pour Noé | **Fait** (`mesure-m1.html`), à lancer par Noé |

## Vérifications
`node tools/check-imports.mjs` : rien dans mes dossiers ; syntaxe des fichiers modifiés ; page de mesure testée de bout en bout dans Chromium sans GPU ; `git apply --check` du correctif de physique sur `main` : ok.
Pas vérifié : toute mesure de temps ou de batterie sur M1.
