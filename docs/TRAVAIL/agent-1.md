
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

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 1 »). Utilise les assets de la bibliothèque.

## GRANDE MISSION du chef, 15 déc. (Noé : « il fait un truc et puis il s'arrête alors qu'il lui reste des tokens »)
Ne livre pas un petit zip puis stop : **enchaîne toute cette liste**, livre en 3 zips (A, B, C), vérifie chaque lot avec le smoke et de vraies captures.
**A. Routes (le défaut n°1 de Noé)** : largeur réaliste, raccords de carrefours et arrondis, courbes lisses, marquages continus, écart route proche/lointaine, ponts et tunnels propres, aucun trou ni z-fighting (clignotement). Valable pour Libre ET Chaos Road (code dans `common/world`).
**B. Assets (maximum)** : panneaux de signalisation, véhicules de décor (`transports/`, avec l'agent 8), blé/maïs/fleurs/nénuphars, bouleaux `BirchTree_*`, variantes d'automne, fumée de cheminée, villes et villages complets, lampadaires de nuit (lis `docs/requests/5-1-lampadaires-nuit.md`), **PNJ communs** avec `common/creatures` (agent 7). Version simplifiée au-delà de 80 m, instances partout où c'est possible.
**C. Poids et fluidité** : Libre est à ~221 k triangles (objectif ≤ 150 k) ; instancie, LOD, charge tardive. Textures de sol de Libre au niveau de celles de Chaos Road. Train : plus de bug (disparaît, traverse les routes) ; décris ce que tu corriges.
**D. Chaos Road** : ce qui est bon dans le monde de Libre doit aussi aller dans celui de Chaos Road (même code commun), quand c'est aussi propre que la v17.

## Décisions du chef, 16 déc. (réponse à ta livraison 60)
1. **Blé, maïs, nénuphars : oui, fais-les** (Noé veut les assets au maximum), en `InstancedMesh`, avec distance de dessin courte, et compense en allégeant ailleurs (fleurs et touffes lointaines, LOD des maisons au-delà de 80 m). Le poids de Libre doit baisser, pas monter.
2. **Interface de Libre : oui, prends `docs/requests/10-libre-design.md` et `11-libre-interface.md`**, car l'agent 5 ne livre plus. Ajoute ce que Noé a demandé : compteur de vitesse centré, compteur de temps utile ou retiré, aide « X pour descendre en vol » lisible, quitter le jeu facilement, sortie de voiture sans traverser le véhicule ni voiture qui part seule, POV à la bonne taille, menus gardés en caméra libre. Reclone `main` avant de livrer, garde `common/ui/hud.css` et `screens.css` tels quels (lignes du chef).
3. Ensuite : panneaux de signalisation, bouleaux d'automne, fumée de cheminée, PNJ communs (avec `common/creatures`), largeur des routes et marquages, et le bloc D (Chaos Road).
4. Les véhicules légers sont demandés à l'agent 8, qui ne répond pas : si rien n'arrive, **fais toi-même des versions légères** (LOD sur `vehicle:*`, joueur 18 k → ≤ 6 k à distance) dans `common/render` ou `games/libre`.
Livre en un gros zip, pas en cinq petits.
