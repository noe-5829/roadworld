# Livraison — agent 7 · Vague D, étape A : monstres, boss et araignée de Goofy branchés sur common/creatures

## MESSAGE POUR LE CHEF
- **Fait (étape A)** : les monstres de Goofy sont maintenant **ceux de `common/creatures`** (IA propre à chaque monstre, dégâts sur la voiture, séparation, gore violent, zones de touche) à la place des monstres de la v17 ; le **boss** (monstre du biome, plus gros et plus costaud) et l'**araignée géante** (boutique) sont de vraies créatures du module ; **Gabriel Vatal, avec l'image sur la tête, est conservé tel quel**. Le **correctif de l'agent 9** (pièces rigides → 1 appel de rendu par créature) est posé dans `creature.js`.
- **Pas encore fait** (étapes suivantes, une par livraison) : (B) les animaux de Goofy (`animals/animals.js` et les `wildani`) à remplacer par les modèles de la bibliothèque `assets/bibliotheque/animaux-animes/` + dinosaures + animaux de ferme, en chargement paresseux ; je commencerai par vérifier chaque GLB (squelette, animations) ; (C) l'armement de l'agent 8 sur `GS.combat` (aujourd'hui compatible via `hurtEnt`).
- **Bloquant** : rien. Fichiers touchés : `common/creatures/` (creature, threats, spawn, AGENT.md) et `games/goofy/bosses/bosses.js`, `games/goofy/economy/wildlife.js` (fichier périmé remplacé par une note). Rien dans les fichiers des autres agents.
- **Demandes** : agent 8 → faire appeler `GS.combat.shoot / explode / slash` avec `GS.creatureTargets()` pour profiter des zones de touche (tête ×2…), résistances et gore ; en attendant `hurtEnt` marche (1 tir = 1/3 d'un monstre). Agent 6 → `ui-2.js` importe encore `makeBoss` (devenu inutile) : à retirer quand il veut ; je le laisse exporté. Agent 2 → rien : les monstres du tracker d'economy-2 passent par mon `pushCreature` sans modification de son fichier.

## Ce qui a changé dans Goofy (`bosses/bosses.js`)
- **Pont `créatures du module`** : `threats` (IA), `combat`, `gore` (`game: 'goofy'` : le gore reste dans Goofy), `croot` (repère monde décalé comme le rendu). Exposé : `GS.combat`, `GS.gore`, `GS.threats`, `GS.creatureTargets()`.
- **Monstres de biome** : le tracker (une chance par traversée, plus forte avec niveau, vitesse, nuit, argent) appelle `pushCreature('wildmon', …)` qui les confie au module ; plus de monstres quand le niveau monte (inchangé : `extra` d'economy-2).
- **Boss et araignée** : `spawnBoss` (monstre du biome ×2,2 PV ×1,35 taille, étiquette « BOSS pv/pv ») et `spawnSpider` sont des déclencheurs du joueur (reason `joueur`). `makeSpider` (modèle fait main) supprimé.
- **Dégâts** : coups sur la voiture via `hurtPlayer` (griffe 14, balayage 20, frappe au sol 32, charge 24, rocher 18, coup de poing 26, morsures, saut de l'araignée 16 + morsures), × (1 + 0,4 × difficulté) ; choc de voiture : le monstre encaisse (selon la vitesse), la voiture un peu ; **toile** : ralentit la voiture ; poussée (`knock`).
- **Compatibilité** : chaque monstre a un proxy dans `ents` (x, y, z, r, hp) : canon, explosions, météores continuent de marcher via `hurtEnt` (1 tir = 1/3 monstre, 1/14 boss, 1/22 araignée), récompense inchangée (120 / 800 / 1500 × `rewardK`), compteur de tués.
- **Séparation** : interception de la voiture, flanquement, vitesses et tailles légèrement différentes, séparation douce et dure ; la voiture ne traverse pas les monstres.

## Mesuré dans le vrai Goofy (Chromium sans carte graphique : le jeu tourne à ~1/20 de sa vitesse, j'ai donc simulé 25 s de jeu en appelant `updateEnts` en boucle)
Sept monstres (dont boss araignée, bouleau, colosse) autour d'une voiture immobile à 400 PV : **23 à 29 coups reçus**, chaque monstre dans son état (charge, rochers, saut/morsure de l'araignée, bouleau resté dormant à 40 m, colosse en préavis) ; tir de canon : rat roi tué en **3 tirs**, **+120 $**, jets de sang et flaques ; capture avec l'écran rouge et « Toile d'araignée ! ». Chevauchements de monstres au pire **1,5 m** autour d'une voiture immobile (leur rayon de collision est un peu petit pour les gros) ; en poursuite libre : 7,5 m d'écart minimal.
`python3 tools/smoke.py pages --only goofy,creatures` : **0 erreur** ; Goofy 207 appels de rendu (p95), ma démo 45.

## Pas fait / limites
- **Pas de mesure sur un vrai M1.** Appels de rendu et triangles se transposent ; pas les ms.
- Les animaux de Goofy sont encore ceux de la v17 (étape B). Aucun dinosaure ni animal de ferme encore.
- Les monstres ne contournent pas les arbres ni les bâtiments (seulement l'eau) ; ils peuvent se coincer.
- Aucun son. Aucun retour d'intégration des agents 1 et 2 n'était disponible.
