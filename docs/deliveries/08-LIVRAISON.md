# Livraison de la mission 8 (Agent 4, testeur) : ticket #31, passe du 7 décembre 2026

Testé sur `main` au commit `05e816e` (lot 4 : Goofy progression, Arcade v3, monde commun, cascades, créatures ; consignes de la vague B). Précache `6cbe6450a698`, 626 fichiers. Chromium 158, rendu logiciel SwiftShader, fenêtre 800×450.

## Tâches du ticket #31
- [x] **Rejouer `tools/smoke.py` sur tout le site, hors connexion aussi** : 11 pages (menu, Libre, Goofy, Arcade, garage des véhicules, démos créatures / ciel / cascades, vitrine, galerie, triches de Goofy), hors connexion, 365 modèles GLB. `tools/smoke.py` étendu à ces pages.
- [x] **Tester chaque jeu avec captures** : captures au titre, après lancement de la partie et après 30 s de touches dans `tools/results/screens/` (Libre, Goofy et Arcade relues à l'œil : HUD, décor, commandes cohérents).
- [x] **Signaler dans `docs/requests/8-*`** : aucun défaut nouveau ; trois demandes mises à jour (deux résolues, une ouverte), voir ci-dessous.
- [x] **Zip + `LIVRAISON.md`** : ce fichier.

## Résultats
| | Erreurs | Appels p95 (budget 350) | Triangles p95 (budget 1,2 M) | Prêt à jouer (max 10 s) |
|---|---|---|---|---|
| Libre | 0 | 70 | 105 k | 3,4 s |
| Goofy | 0 | 241 | 478 k | 2,8 s |
| Arcade | 0 | 145 | 321 k | 1,9 s |
| Garage des véhicules | 0 | 105 | 76 k | 1,3 s |
| Créatures (démo, catalogue entier) | 0 | 277 | 50 k | 1,1 s |
| Ciel / Cascades (démos) | 0 / 0 | 94 / 20 | 5 k / 20 k | 0,3 s / 1,2 s |
| Menu, vitrine, galerie, triches | 0 | — | — | ≤ 2,2 s |

- Aucun plantage, aucune requête hors du dépôt, aucun son.
- **Hors connexion** : menu, Libre, Goofy, Arcade et triches démarrent réseau coupé, sans erreur ; précache complet. Démos, vitrine et galerie sont exclues du précache par le chef : non évaluées.
- **Modèles** : 365 GLB chargés et dessinés, 0 échec, 0 défaut de texture (185 avertissements du chargeur sur `KHR_texture_transform`, sans effet).

## Demandes (`docs/requests/8-*`)
- `8-6-goofy-touches-qd` : **résolue** (Q/D tournent ; modes sur E/R/X). Vérifié par lecture du code.
- `8-6-goofy-poids-rendu` : **résolue** (401 à 437 appels → 241 ; 1,17 M → 478 k triangles).
- `8-chef-precache-dossiers-exclus` : résolue depuis le 6 décembre (inchangée).
- `8-7-arcade-hub-petite-fenetre` (mission 7) : **ouverte, mineur**. À 800×450 le bas du hub dépasse de 45 px (10 px le 6 déc.) ; à 1280×720 il reste 12 px de marge ; à 1440×900 tout tient.
Les demandes résolues sont à clore par leurs destinataires.

## Points d'attention (pas des défauts)
- Créatures : 277 appels pour le catalogue entier, mais 59 à 73 appels par biome ; à surveiller au branchement dans Libre et Goofy.
- Modèles Quaternius (6 à 8 matériaux chacun, aucune page ne les charge) : la règle des 2 matériaux jouera au premier usage.
- Goofy : `bindings` ne déclare toujours que la pause (dette connue).

## Ce que j'ai dû interpréter
- L'adresse du ticket donnée dans la consigne contenait « NN » : j'ai retrouvé le ticket dans la liste des tickets ouverts (**#31, « Agent 4 — Testeur »**). Aucun `AGENT.md` n'existe pour le testeur ; j'ai suivi `AGENTS.md`, `OWNERS.md`, `docs/AGENTS-NOMS.md`, `docs/CONSIGNES-VAGUE-B.md` et le ticket.
- Écrit uniquement dans `tools/smoke.py`, `tools/results/`, `docs/TESTS.md` et `docs/requests/8-*` (périmètre d'`OWNERS.md` pour la mission 8). La règle « pas de campagne de tests » d'`AGENTS.md` vise les autres agents ; elle ne s'applique pas à ce rôle.

## Limites
- Images/s et temps de chargement d'un rendu logiciel, pas d'un M1 : seuls les appels et triangles sont indépendants du GPU. Noé doit confirmer sur le MacBook (F3).
- Le clic sur le canvas n'est pas simulé (il plante Chromium sans écran) ; les touches ne vérifient pas la réaction du jeu (le virage de Goofy est vérifié par le code, pas mesuré).
- Temps de génération du monde après « Jouer » mesuré seulement par son blocage maximal (1,4 s Goofy, 1,7 s Arcade).
- Hors connexion testé en http sur `localhost`, pas en https sur GitHub Pages.

## Rejouer
```
pip install playwright && playwright install chromium
python3 tools/smoke.py all      # ~8 min (11 pages)
```
