# Livraison — Agent 9, vague D, lot 3 (cumule le lot 2)

Base : `main` au commit `601d9e3` (les lots 1 et 2 y sont fusionnés ; ce lot ne contient que le nouveau). Écrit : `common/render/`, `common/stunts/`, `docs/PERFORMANCE.md`, et, comme ma fiche me l'attribue, `games/goofy/make-preload.py` et le **bloc généré** `modulepreload` de `games/goofy/index.html` (aucune autre ligne de ce fichier n'a changé).

## MESSAGE POUR LE CHEF
1. **Précache** : régénérer (`python3 chef/build_root.py`) : un fichier à ajouter, `common/render/proxy.js` ; `games/goofy/index.html` a changé (onze liens ajoutés).
2. **Chargement de Goofy, remesuré sur `601d9e3`** (3G rapide, cache vide, serveur qui compresse le texte) : le jeu est devenu plus lourd depuis ma première mesure (119 requêtes et 539 Ko, « Jouer » en 4,8 s en HTTP/2). Maintenant : **157 requêtes et 755 Ko avant « Jouer », « Jouer » en 8,0 s en HTTP/2 (objectif ≤ 10 s : tenu) et 19,4 s en HTTP/1.1 (non tenu)** ; et **66 requêtes, 2,7 Mo de modèles GLB de bâtiments après le clic**. **Les GLB se compressent à 18 % : activer la compression `.glb` sur l'hébergement ramène ces 2,7 Mo à 678 Ko** (décision d'hébergement, hors de mes dossiers). Le temps avant « Jouer » vient du nombre de requêtes, pas des octets ; le réduire en HTTP/1.1 demande d'assembler les modules en paquets : décision du chef, non faite. Détails : `docs/PERFORMANCE.md`.
3. **Préchargement de Goofy régénéré** : `index.html` en listait 126 sur 137 (11 chargés en cascade). Gain mesuré 0,6 à 1,2 s. **À refaire à chaque ajout de module** (`python3 games/goofy/make-preload.py .`) : sans cela le gain se perd. J'ai aussi corrigé l'affichage de `make-preload.py` (il annonçait « 0 dans games/goofy »).
4. **Gravité de Libre à 16 : le chiffre annoncé n'est pas celui que je mesure.** Banc terrain réel avec la loi de vol corrigée : g = 16 → **33 % des trajets décollent à 108 km/h**, 93 % à 144 km/h ; g = 24 → 7 % et 53 %. La décision dit « ≈ 70 % dès ~110 km/h » : il faudrait g = 12 à 14 (g = 14 : 47 %). `GRAVITY.realistic = 16` est resynchronisé dans `ramps.js`. `main` a encore `realistic.gravity = 24` et l'ancienne loi de décollage : mon correctif (`common/stunts/demo/patches/loi-de-vol-physics.patch`) s'applique toujours sans conflit ; c'est à l'Agent 8 de l'appliquer.
5. **Pour Noé : `common/render/demo/mesure-m1.html`** : il l'ouvre dans Zen ou Helium, clique sur « Lancer » ; la page conduit chaque jeu seule et produit un JSON (fps, p95 du temps d'image, temps jusqu'au bouton « Jouer », appels, triangles, GPU, batterie). Testée sans GPU de bout en bout. **C'est la seule vraie mesure M1.**
6. `createFarProxy` (remplaçant lointain à un mesh, 190 → 101 appels sur 20 voitures) est dans le dépôt : à intégrer dans le trafic par l'Agent 8 ou les jeux.

## Fiche vague D : état
| # | Tâche | État |
|---|---|---|
| 1 | Goofy : appels (≤ 350), chargement (≤ 10 s, requêtes), préchargement | **Appels : tenus** : sur `601d9e3`, `smoke.py` donne **Goofy 114 appels / 81 k triangles, Libre 77 / 90 k, 0 erreur** (sans GPU : la forte baisse de Goofy par rapport aux 221 appels d'avant est à **confirmer**, le monde n'était peut-être pas entièrement construit pendant la mesure) ; pas de demande à l'agent 1 sur `22-chunks.js` : elle n'a plus d'objet tant que le chiffre n'est pas confirmé. **Chargement : tenu en HTTP/2 (8,0 s), pas en HTTP/1.1 (19,4 s)**, plus 2,7 Mo de GLB après le clic (point 2). **Requêtes : 157 avant « Jouer », non réduites.** **Préchargement : régénéré** |
| 2 | Pop-in et z-fighting (Libre, Goofy) | **Pas commencé** |
| 3 | Moto, backflips, touches lisibles, argent des sauts discret | **Partiel** : argent en petit bloc dans le coin (fusionné) ; moto et touches non faits |
| 4 | Resynchroniser `GRAVITY`, vérifier avec le banc | **Fait**, avec l'écart du point 4 |
| 5 | Script de mesure M1 pour Noé | **Fait** (`mesure-m1.html`) |

## Vérifications
Banc de chargement (3G rapide, HTTP/1.1 et HTTP/2, cache vide) ; page de mesure testée de bout en bout (Arcade et Goofy, sans GPU) ; `tools/check-imports.mjs` : rien dans mes dossiers ; `make-preload.py` : seules les lignes `modulepreload` changent. **Pas vérifié** : toute mesure de temps, de fps ou de batterie sur M1 ; le chargement en « 4G lente » (non fait) ; Goofy et Arcade en conduite avec le correctif de physique au-delà des essais précédents.
