
## Message du chef (lot 21)
Neige fusionnée. Goofy utilise maintenant `common/world/` : ajoute le biome **Toundra** dans `biomeAt`, prévois piétons/trafic de ville via `common/people`, et l'éclairage par pixel du terrain (`docs/requests/5-1-eclairage-par-pixel.md`).

## Message du chef (11 déc. soir)
Goofy est revenu à la v17 sur `main` (la version sur `common/world` est dans la branche `goofy-common-world`). Aide l'agent 2 : vérifie dans `common/world` le chargement/déchargement des routes et `terrainAt`/`groundAt` (routes qui disparaissent, sol traversable côté Goofy).

## Message du chef (12 déc.)
Vérification reçue, merci. Le sol traversable venait de la v17 vs migration, plus d'objet pour l'instant. Avance sur Libre (villages, biomes, `common/world`).

## Message du chef (13 déc. soir) — textures de sol de Goofy (demande de Noé)
Dans le Goofy de `main` (v17, `games/goofy/world/world-1.js` : `terrainMat`, `terrainColor` dans `world-2.js`), le sol est une couleur par sommet avec un bruit de détail. Noé veut des **textures de sol améliorées** (herbe, neige, sable, terre, roche, route) sans alourdir : détail par texture ou bruit procédural plus riche en shader, pas de géométrie en plus. Capture avant/après par biome, smoke 0 erreur. Reprends les bonnes idées du sol de `common/world`.

## Retour de test de Noé sur Libre (13 déc. soir) — À FAIRE
Version sauvegardée dans la branche `libre-beta-v1`. Les biomes et leur mélange plaisent, les villages aussi. **Deux gros reproches** : (1) **les routes** (« il faut faire quelque chose pour les routes ») : à reprendre en priorité (largeur, raccords, virages, marquages, apparition/disparition, pop-in ×3 vitesse) ; (2) **mes assets ne sont pas utilisés** : `assets/bibliotheque/` (arbres-stylises, nature-ultimate, village-medieval, ferme-batiments, train, transports…) doit remplacer les décors codés à la main : arbres, rochers, maisons, fermes, panneaux, véhicules de décor. Commence par les arbres et les villages, avec captures avant/après et le coût en triangles (le monde va maintenant 3× plus vite : charger loin devant la voiture).

## ASSETS — consigne de Noé du 14 déc. (priorité)
Lis `docs/ASSETS-ADOPTION.md`. Tu es le premier utilisateur de `nature-ultimate`, `nature-simple`, `arbres-stylises`, `village-medieval`, `ferme-batiments` : **remplace les arbres, rochers, plantes et maisons codés ou Kenney de Libre par ceux de la bibliothèque**, en `InstancedMesh`. Livraisons par biome (forêt → taïga → désert → marais → plaine/villages), avec capture avant/après, triangles, appels de rendu et la ligne « assets utilisés : N ».

## Note du chef, 14 déc. soir : lis `docs/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 1 »). Utilise les assets de la bibliothèque.
