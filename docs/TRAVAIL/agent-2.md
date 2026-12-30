
## Message du chef (lot 21)
Livraison 2 reçue et fusionnée, merci. **Garde le correctif de `PLAYER_MODEL` dans `player/player-1.js`** (`save.car === 'evo' ? 'evo' : ((save.car && vehicleInfoSafe(save.car)) || 'evo')`) : ta livraison l'avait écrasé et Goofy ne se relançait plus. Reste à faire : HUD, menu Échap avec onglet boutique, vraies étoiles (avec l'agent 6), armes, physique de Libre, retour du trafic/piétons de ville (via `common/people`), migration du ciel sur `common/sky/` (avec l'agent 5).

## Message du chef (11 déc. soir) — IMPORTANT
Goofy sur `common/world` est **retiré de `main`** : routes qui disparaissent, sol traversable (Noé). `main` a retrouvé la v17 stable (`world-1..5.js`, `render-1/2.js`). Ta version migrée est dans la branche **`goofy-common-world`**. Mission : sur cette branche, corriger (a) routes qui apparaissent/disparaissent (chunks, origine flottante ?), (b) chute à travers le sol (collision voiture/entités vs sol dessiné), (c) routes laides ; livre un zip seulement quand tu as comparé en captures avec la v17 de `main`. Tant que ce n'est pas fait, travaille sur `main` : HUD, commandes (`ctx.input`), correctifs v17.

## Message du chef (13 déc.)
Livraison 4 reçue : elle est écrite pour le Goofy migré, donc **pas fusionnée dans `main`** (Goofy v17). Elle est dans la branche **`goofy-common-world`**, avec le ciel commun de l'agent 5 (patch appliqué) et `main` à jour. Smoke : 0 erreur, 115 appels, 72 k triangles. **Mais** la capture montre la voiture dans un terrain neigeux flou, loin de la route : le rendu est encore moins bon que la v17. Travaille **sur cette branche** (reclone-la) et livre quand : route nette et continue, sol sans chute, rendu comparable à la v17 en capture. Garde `PLAYER_MODEL` et `world.js` avec les biomes (`biomeWeights`, `BW`).

## ASSETS — consigne de Noé du 14 déc.
Lis `docs/ASSETS-ADOPTION.md`. Dans Goofy (branche migrée comme `main`) : plus de décors codés à la main quand la bibliothèque a l'équivalent.

## Demande en attente (14 déc.)
Boutique « garage » commune prête (agent 6) : fournis `garage` dans `ctx.getShop()` de ton jeu (véhicules avec valeurs 0–100 tirées de la vraie physique, équipements, actions d'achat) : voir `docs/requests/12-boutique-garage-donnees.md`. Goofy d'abord (agent 2, sur la v17 de `main`), Libre ensuite (agent 5, qui reprend le rôle de l'agent 1 sur le jeu), Arcade en dernier.

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 2 »). Utilise les assets de la bibliothèque.

## GRANDE MISSION du chef, 15 déc. (Noé : « tu dis que tu n'as plus rien à faire, il en a plein »)
Correction : `main` contient **Goofy v17 stable** (monde dans `games/goofy/world/`), pas une version sur le monde commun. La migration est sur la branche `goofy-common-world`. Ne t'arrête pas à une liste vide : enchaîne tout ça, livre en 3 zips (A, B, C) sans attendre de réponse. Mets à jour ta ligne « assets utilisés ».
**A. Contenu et jouabilité (priorité)**
1. **Menu triche** : « tout débloquer » (toutes les voitures, armes, améliorations, Bolide X, modes), météo, heure, vitesse, vol permanent, invincibilité, apparitions de véhicules (avec l'agent 6 pour l'interface).
2. **Raretés des voitures** : commune → rare → épique → mythique → légendaire, dans cet ordre, couleurs par rareté inspirées de Smashy Road, tri dans le garage (données : `docs/requests/12-boutique-garage-donnees.md`).
3. **Flèches = sauts et figures uniquement** (plus de conduite sur les flèches si Z Q S D sont là : à garder en secours seulement si on ne peut pas) ; figures en l'air avec points et argent.
4. **Hélicoptère** : boost possible ; **mode vol** plus rapide que la route pour tous les véhicules (avec l'agent 8, `physics.js`).
5. **Police** : escalade 0–5 étoiles complète et testée (voiture, SWAT, BRI, armée…), réutilisable par Arcade ; barrages et hélicos.
6. **Trafic de ville** avec les véhicules de `transports/`, piétons et PNJ de `common/creatures`.
7. **Armes** : brancher les armes de l'agent 8 (quand son lot arrive) ; sinon prépare les emplacements et les touches.
**B. Qualité**
8. **Allègement** : Chaos Road est à ~335 k triangles ; objectif ≤ 150 k et ≤ 100 appels. Instancie les arbres et le décor, regroupe les petits maillages, distance de dessin (avec l'agent 9).
9. Chargement ≤ 10 s, pas d'overlay, fluidité d'abord.
**C. Migration**
10. Reprends la migration sur `goofy-common-world` : routes continues, sol sans trous, voiture jamais hors-route (ce que Noé a refusé). Ne l'envoie sur `main` que si c'est aussi propre que la v17.

## 23 déc. : équilibrage des prix (tâche 1 de la liste du 22 au soir)
Prix et paliers au même endroit : `games/goofy/economy/prices.js`. Hypothèse : **2 000 $/min au niveau 1** (non mesuré en jeu réel).
À 1 000 $/min : 1re amélioration 6 min, véhicules toutes les 23 min (médiane), le plus cher à 6 h 19. À 4 000 $/min : 2 min, 6 min, 1 h 35.

```
=== Gain au niveau 1 : 2 000 $/min ===
     3 min  amélioration 1                          8 000 $
     9 min  kart (common)                          17 000 $   (+9 min depuis le véhicule précédent)
    12 min  blindage                               10 000 $
    18 min  sedan (common)                         22 000 $   (+9 min depuis le véhicule précédent)
    21 min  amélioration 2                         11 000 $
    28 min  taxi (common)                          24 000 $   (+10 min depuis le véhicule précédent)
    35 min  police_patrol (common)                 25 500 $   (+7 min depuis le véhicule précédent)
    40 min  mitrailleuse                           20 000 $
    47 min  glacier (rare)                         25 000 $   (+12 min depuis le véhicule précédent)
    54 min  buggy (rare)                           27 500 $   (+7 min depuis le véhicule précédent)
    58 min  amélioration 3                         15 500 $
    66 min  ambulance (rare)                       33 500 $   (+13 min depuis le véhicule précédent)
    75 min  truck (rare)                           35 500 $   (+9 min depuis le véhicule précédent)
    83 min  moteur renforcé                        30 000 $
    1 h 33  limousine (epic)                       39 000 $   (+17 min depuis le véhicule précédent)
    1 h 43  camion_militaire (epic)                41 500 $   (+10 min depuis le véhicule précédent)
    1 h 53  camion_pompiers (epic)                 44 000 $   (+11 min depuis le véhicule précédent)
    2 h 04  blinde (epic)                          47 000 $   (+11 min depuis le véhicule précédent)
    2 h 15  lance-roquettes                        45 000 $
    2 h 25  bolide (mythic)                        40 500 $   (+21 min depuis le véhicule précédent)
    2 h 38  char (mythic)                          52 500 $   (+13 min depuis le véhicule précédent)
    2 h 54  police_swat (legendary)                66 500 $   (+16 min depuis le véhicule précédent)
    3 h 10  monster (legendary)                    66 500 $   (+16 min depuis le véhicule précédent)
    3 h 24  canon automatique                      60 000 $
    4 h 24  Bolide X                              250 000 $
  → 1re amélioration : 3 min · véhicules : écart médian 11 min (de 7 à 21) · véhicule le plus cher à 3 h 10

Catalogue complet : 30 véhicules = 1 046 000 $ (hors parcours : le reste s'achète après ou à la place).
```
Armes (`player/weapons.js`, pas encore fusionné le 23) : voir `LIVRAISON.md`.

## 23 déc. : tâches 2 à 5 de la liste du 22 au soir
2 fait (nom + récompense des dinosaures, `DINO_REWARD`) · 3 fait côté cœur (`MYTHIC_IDS`, `tools/test-prix.mjs`, demande `mythic` au catalogue) · 4 fait (`player/commands.js`) · 5 en attente d'une demande de l'agent 14. Liste finie.

## 28 déc. : équilibrage sur les gains mesurés (`docs/requests/t-2-equilibre-gains.md`)
`python3 tools/smoke.py joueur --phase 190` (lot 106, missions comprises) : tranquille 1 429 $/min (5 épaves), fonceur 1 366 (6 épaves), tranquille 2 872 (2 épaves, un fourgon BRI à 3 800 $) ; moyenne ≈ 1 890 net.
Changé : 1re amélioration 8 000 → 6 000 $ ; prix de base des véhicules 17 000…35 000 → 12 500…26 000. Simulateur : le bonus de niveau ne porte plus que sur 20 % des gains (monstres, missions).
Résultat simulé à 1 900 $/min : amélioration à 3 min, véhicule toutes les 15 min (médiane), le plus cher à 4 h 20 (à 1 400 : 4 min, 21 min, 5 h 53 ; à 2 800 : 2 min, 10 min, 2 h 57).

## Passation (29 déc., mise en pause du projet)

### Fait (tout est dans `main`, rien ne manque)
- Progression : prix et paliers dans `games/goofy/economy/prices.js`, garage et raretés, série de cascades, missions (N), écran Progression (B), mesure des gains (J), conseils au débutant.
- Jeu : flèches = figures, armes à la main (G / T), hélico (boost, sortie, S = descendre), pas d'argent sur la chute après un vol, descente douce en ville, écran Commandes, compteur masqué à pied.
- Sauvegarde : validée et migrée (`save/migrate.js`), tout changement d'argent est enregistré, remorquage débité à la mort, caution retenue si on recharge en cellule.

### Pas fini
- Aucun code à moitié fait : pas de `docs/reprise/agent-2.patch`.
- Les prix reposent sur le robot joueur (≈ 1 890 $/min, 3 parties de 190 s), pas sur une partie de Noé. Difficulté et récompenses des missions jamais jugées par un humain.
- Jamais commencé : lames/pointes et canon amélioré (dossier `cannon/`).

### Prochaine étape
1. Noé joue 15 min sans triche et appuie sur J. Puis `node games/goofy/tools/simu-progression.mjs <chiffre>` et, si besoin, `TIER_PRICE` / `stepCost` dans `economy/prices.js` (dernière cible : 1re amélioration 3 à 5 min, une voiture toutes les 15 min).
2. Ensuite : ma section de `docs/CONSIGNES/RESERVE-DE-TRAVAIL.md`.

### Pour reprendre
- Tests : `for t in games/goofy/tools/test-*.mjs; do node $t; done` (7 suites), puis `check-imports`, `check-licenses`, `smoke.py pages --only goofy`, `smoke.py joueur`.
- Nouveau module dans Goofy : relancer `python3 games/goofy/make-preload.py .`.
- Nouvelle clé de sauvegarde : la valider dans `save/migrate.js` et l'ajouter à `tools/test-save.mjs`.
- `economy/prices.js` garde `MYTHIC_IDS` : la liste des véhicules mythiques de Chaos Road.
