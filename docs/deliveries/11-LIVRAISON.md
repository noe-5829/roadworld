# Livraison — mission 11 · Créatures (`common/creatures/`)

Dépôt : `noe-5829/roadworld`, branche `main` (dernier commit lu : `2f12862`, fusion de la PR #19). **Seul `common/creatures/` a été écrit** ; `games/`, `docs/`, `assets/` et le reste sont intacts (`git status` : un seul dossier nouveau).

## Fait
- **Module indépendant des jeux**, sans dépendance (ni `core`, `vehicles`, `fx`), sans son, sans CDN, sans fichier à charger. API dans `index.js` :
  - `createCreature(type, { style: 'lowpoly' | 'voxel', variant, scale })` (accepte aussi la forme contrat `createCreature(ctx, type, opts)`), animation de marche par code : `play('idle'|'walk'|'run')`, `update(dt)`.
  - `spawnForBiome(biome, context)` + `planSpawn` (données seules), `monsterChance`, `spiderChance`, `createBiomeTracker` (un tirage par traversée), `listCreatures`, `setBiomeAlias`, `createRng`.
- **12 animaux** : taïga (cerf, loup), forêt de bouleaux (lièvre, renard), désert (lézard, scorpion), plaine (vache, mouton), montagne (bouquetin, **dahu**), ville (chien, pigeon). Plusieurs variantes de couleur.
- **Araignée géante** (3 variantes), 8 pattes, abdomen qui oscille, crochets.
- **6 monstres, un par biome** : Wendigo, Bouleau maudit, Colosse de sable, Vache mutante, Troll des roches, Roi des rats.
- **Chance d'apparition** = base du biome × heure × vitesse × niveau de recherche × difficulté × argent (plafond 0,8). Tous les facteurs viennent du jeu ; absent = neutre. Les nombres sont dans `biomes.js` (`BIOMES`, `TUNING`) et se règlent sans toucher au code. Une seule menace par tirage (monstre du biome, sinon araignée), devant le joueur, tournée vers lui.
- **Démo** `common/creatures/demo/index.html` : galerie des 19 créatures par biome, bascule lowpoly/voxel, repos/marche/course, curseurs heure/vitesse/recherche/difficulté avec le détail de la chance, bouton « Traverser le biome » qui appelle `spawnForBiome`. Lancer : `python3 tools/serve.py` puis `/common/creatures/demo/index.html` (adresses : voir l'en-tête de `demo.js`).
- `AGENT.md` à jour (API, tableau des créatures, coûts, pièges).

## Vérifié (sans campagne de tests, comme demandé)
- Chromium sans écran sur la démo : **aucune erreur ni avertissement dans la console**, 19 créatures × 2 styles affichées, marche vue image par image (captures jointes à part : galerie lowpoly, galerie voxel, planches de contrôle repos/marche, nuit en taïga avec 80 % de chance, traversée du désert).
- Sous Node avec le vrai Three r128 : 36 modèles (18 types × 2 styles) et leurs variantes construits, animés (marche, course, repos), **aucune valeur invalide** dans les sommets ni les rotations ; logique de chance et de tracker essayée (alias français, biome inconnu, tirages reproductibles).
- `node tools/check-imports.mjs` : **rien à signaler dans `common/creatures/`** (fichiers ≤ 190 lignes, aucune globale). Il signale 2 erreurs préexistantes dans `games/goofy/save/v17-import.js` (accès direct au stockage), que je n'ai pas le droit de toucher.

## Coût (Three r128)
Animal 550–1 600 triangles (lowpoly) et 350–1 000 (voxel), 4–7 appels de rendu (scorpion 12). Monstres 290–2 000. Araignée 2 800 / 3 500, 11 appels. Géométries cuites une fois par type/style/variante, un seul matériau, aucune allocation dans `update`.

## Pas fait / limites
- **Rendu GPU et fluidité sur MacBook Air M1 / PC à carte intégrée non mesurés** (captures en rendu logiciel). À regarder avec F3.
- Le module **ne déplace ni ne simule rien** : fuite, poursuite, dégâts, mort, collisions restent au jeu (`creature.group`, `speed`, `face`, `rebase`).
- Les biomes du monde `forest`, `snow`, `savanna`, `jungle`, `beach`, `ocean` n'ont pas de faune (la demande couvrait six biomes). `setBiomeAlias('snow', 'taiga')` les rattache côté jeu.
- Tailles « dessin animé » (pigeon, lézard, scorpion agrandis) ; `scale` les ajuste. Pas de variante de monstre.
- Les éléments qui « brillent » (yeux, cristal) sont des aplats clairs, sans lumière dynamique.

## Demandes pour le chef (je n'écris pas hors de mon dossier)
1. Ajouter `common/creatures/` à la table de `common/AGENT.md` et, si la démo doit marcher hors connexion, au précache (`chef/build_root.py`).
2. Goofy : appeler `createBiomeTracker().update(dt, { biome, hour|daylight, speed, research, money, difficulty })` à chaque pas, puis `spawnForBiome(…)` (ou lire `event.plan.threat`) sur l'événement `threat` ; `density` ← `ctx.perf.tier`. Prévoir côté Goofy le comportement du monstre et la mort.
3. Contrat : si l'on veut `createCreature` dans `docs/CONTRACT.md`, ajouter une ligne au §8 (la signature `createCreature(type, opts)` n'a pas de `ctx` obligatoire ; la forme `(ctx, type, opts)` est aussi acceptée).
4. Aucune ressource externe : rien à inscrire dans `assets/licenses/SOURCES-ET-LICENCES.md`. La démo réutilise `common/ui/` (polices Silkscreen et Pixelify Sans déjà au dépôt).
