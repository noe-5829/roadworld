# Livraison de la mission 8 (testeur) : passe du 6 décembre 2026

Testé sur `main` au commit `2f12862` (aucun commit nouveau depuis ma passe précédente). Chromium 158, rendu logiciel SwiftShader, fenêtre 800×450.

## Contenu
- `tools/smoke.py` : mesure du temps de chargement (budget 10 s), exclusions voulues du précache (`demo/`, `legacy/`), titre du rapport. (`tools/serve.py` et les autres outils de la mission 1 ne sont pas dans le zip.)
- `tools/results/` : résultats bruts (JSON), captures d'écran, `notes.md`.
- `docs/TESTS.md` : rapport complet (erreurs, appels de rendu, triangles, temps de chargement, hors connexion, modèles).
- `docs/requests/8-*` : **renommage** de mes demandes `4-*` en `8-<mission cible>-<sujet>` (convention des anciens numéros de mission). Les trois fichiers `8-6-goofy-touches-qd`, `8-6-goofy-poids-rendu`, `8-7-arcade-hub-petite-fenetre` **remplacent** les versions du 5 décembre (même sujet, mesures du 6). `8-chef-precache-dossiers-exclus` est inchangé.

## Résultats
| | Erreurs | Appels p95 | Triangles p95 | Prêt à jouer |
|---|---|---|---|---|
| Menu | 0 | — | — | 0,2 s |
| Libre | 0 | 47 | 123 k | 2,7 s |
| Goofy | 0 | **409** (budget 350) | 1,15 M (budget 1,2 M) | 3,3 s |
| Arcade | 0 | 131 | 293 k | 2,0 s |
| Garage des véhicules | 0 | 104 | 74 k | 1,1 s |

- Chargement : **tous sous les 10 s**.
- Hors connexion : menu, Libre, Goofy, Arcade démarrent réseau coupé, sans erreur ; précache complet. Garage et `legacy/` exclus du précache par le chef : non évalués.
- Modèles : 365 GLB chargés et dessinés, 0 échec, 0 défaut de texture (185 avertissements du chargeur sur `KHR_texture_transform`, sans effet).

## Défauts et demandes
1. Goofy : Q et D ne tournent pas → `8-6-goofy-touches-qd` (mission 6).
2. Goofy : 409 appels de rendu pour un budget de 350 → `8-6-goofy-poids-rendu` (mission 6, copie mission 5).
3. Arcade : bas du hub coupé de 10 px à 800×450 → `8-7-arcade-hub-petite-fenetre` (mission 7, mineur).
4. Déjà résolu : `8-chef-precache-dossiers-exclus` (vérifié) : le chef peut la passer à « faite ».

## Limites
- Images/s et temps de chargement d'un rendu logiciel, pas d'un M1 : seuls les appels et triangles sont indépendants du GPU. Noé doit confirmer sur le MacBook (F3).
- Les mesures varient un peu d'une passe à l'autre (Goofy : 401 à 409 appels).
- Le clic sur le canvas n'est pas simulé (il plante Chromium sans écran) ; les touches ne vérifient pas la réaction du jeu.
- Le temps de génération du monde après « Jouer » n'est mesuré que par son blocage maximal.
- Hors connexion testé en http sur `localhost`, pas en https sur GitHub Pages.

## Rejouer
```
pip install playwright && playwright install chromium
python3 tools/smoke.py all      # ~6 min
```
