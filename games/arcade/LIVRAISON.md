# Livraison — mission 7, Arcade (v1)

## Fait
- **Monde en blocs infini** (`createStreamer`, cellules de 64 m) : villes (immeubles à étages et rebords, parcs, stations-service, commerces avec rampes vers les toits), banlieues (maisons à toit en pente), campagne (fermes, moulins, champs, vaches et moutons), désert (cactus, dunes-tremplins, oasis, derricks, pistes d'atterrissage), neige (pins, cabanes, bonshommes), port (conteneurs, grues), mer avec ponts d'autoroute. Passages piétons, trottoirs, marquages, autoroutes.
- **Conduite arcade** : dérapage facile (frein à main), nitro avec jauge, sauts sur rampes et toits (bonus de saut par véhicule), eau dangereuse, destruction du décor (arbres, lampadaires, clôtures, caisses d'argent, bidons et pompes **explosifs**), collisions véhicule↔véhicule avec masses, véhicules lourds qui écrasent, explosions **en chaîne**.
- **Police 0–6** : patrouilles → intercepteurs → fourgons d'intervention (agents à pied qui tirent) → hélicoptères qui mitraillent → blindés → armée (chars qui tirent des obus, camions de soldats). Barrages de fourgons et **herses**. Chaleur par dégâts, décroissance quand on se fait oublier. Véhicules de police plus durs.
- **À pied** : descendre, courir, sauter, **voler** tout véhicule (chaleur), remonter.
- **Véhicule armé** : le Char Pachyderme tire des obus (touche F).
- **19 véhicules** (16 au garage + 3 secrets), **12 personnages** (dont 2 secrets) avec avantages ; fiches à l'aplat de rareté, repeinture 13 × 8, 5 niveaux d'amélioration.
- **29 types de missions × 3 paliers (87 missions)** avec récompenses et sauvegarde ; défis à balise (rejoindre / livrer à temps) avec chrono vert.
- **38 easter eggs** : 24 cachettes (structures uniques avec rampe d'accès et cube doré, dont 3 véhicules et 2 personnages secrets) + 14 exploits.
- **Écrans** : titre, garage, personnages, missions, easter eggs, fin de partie, pause/réglages (noyau), HUD `arcade` complet (mini-carte tournante, score, argent, lampes, chrono, objets, bouton rouge, santé, vitesse), billets animés.
- Aucun son, aucune triche, hors connexion, rien écrit hors de `games/arcade/`. `node tools/check-imports.mjs` : OK.

## Vérifié (navigateur sans carte graphique, Chromium + rendu logiciel)
Démarrage titre → partie, conduite, collisions, destruction, police niveau 6, sortie/montée à pied, tir du char, ramassage d'un easter egg, tableau des missions, garage, fin de partie, génération de 19 881 cellules sans erreur, 5 biomes visités. Un robot aux touches aléatoires pendant 40 s : aucune erreur console. ≈ 85–130 appels de rendu.

## Pas fait / limites
- **Pas testé sur une vraie carte graphique** ni sur tactile/manette (le bouton rouge accepte le toucher, mais il n'y a pas de stick virtuel).
- Les modules communs `vehicles`, `people`, `fx` n'ont **pas** été utilisés (stubs à l'époque) : Arcade embarque ses propres modèles et particules en blocs. Demande possible aux missions 4 : brancher `createVehicle(style 'voxel')` si l'on veut la déformation/les dégâts communs.
- Les agents ne remontent pas dans les véhicules ; pas de mission « sauver quelqu'un » ; pas de ponts au-dessus des routes (seulement au-dessus de la mer).
- `precache.json` / `sw.js` (propriété du chef d'orchestre) doivent être régénérés pour inclure `games/arcade/` hors connexion.
- Équilibrage (prix, difficulté, fréquence des défis) à ajuster en jouant.
