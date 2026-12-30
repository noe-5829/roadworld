
## Message du chef (lot 21)
Goofy tourne sur `common/world/` mais son ciel est encore la v17 : prépare la migration vers `common/sky/` avec l'agent 2 (`docs/requests/5-2-sky-goofy.md`).

## Message du chef (13 déc.)
Ciel 3 : `common/sky` fusionné dans `main`. Le patch de Goofy est appliqué sur la branche `goofy-common-world` (pas sur `main`, Goofy v17). Il manquait l'export `SESSION_PLAN`/`SESSION_CYCLE` pour Libre : vérifie `games/libre/game.js` (il a son propre `NIGHT_PLAN`).

## Retour de test de Noé sur Libre (13 déc. soir) — À FAIRE
Noé a joué à Libre (version sauvegardée dans la branche `libre-beta-v1` sur GitHub, sauvegardée telle quelle). **Ce qu'il aime** : vitesse ×3 (la garder), mode vol, physique, mécanique de saut (« incroyable »), phares, compteur de vitesse, coucher de soleil, animaux écrasés. **Vision** : Libre = une **bêta pour Goofy** (on y teste les mécaniques) **et** un vrai jeu. Dans l'ordre :
1. **Réparation** : la voiture se répare toute seule quand elle est cassée, c'est nul. Plus de réparation automatique : réparer **à la demande, en payant** (boutique B ou une touche), voiture cassée = reste cassée (fumée, performances réduites).
2. **Caméra** : pouvoir **tourner la vue librement** (souris glissée et/ou touches), pas seulement changer de vue avec C.
3. **Vol** : l'info « X pour descendre » est introuvable : l'afficher dans le HUD en vol et dans Échap > Commandes.
4. **Modes de conduite comme Goofy** : boost/nitro bien visible, modes (croisière, turbo…), repris du `goofy` de `common/vehicles`.
5. Plus tard : voiture qui se transforme (eau → bateau…), améliorable.
Tout dans `games/libre/`, à livrer par étapes courtes.

## ASSETS — consigne de Noé du 14 déc.
Lis `docs/ASSETS-ADOPTION.md`. Pour Libre : **faune** avec `loadLibrary` (animaux animés de la bibliothèque, `games/libre/wildlife`), **train** (rails et wagons du Train Pack). Indique « assets utilisés : N » dans `LIVRAISON.md`.

## Demande en attente (14 déc.)
Boutique « garage » commune prête (agent 6) : fournis `garage` dans `ctx.getShop()` de ton jeu (véhicules avec valeurs 0–100 tirées de la vraie physique, équipements, actions d'achat) : voir `docs/requests/12-boutique-garage-donnees.md`. Goofy d'abord (agent 2, sur la v17 de `main`), Libre ensuite (agent 5, qui reprend le rôle de l'agent 1 sur le jeu), Arcade en dernier.

## Note du chef, 14 déc. (lot 47)
- Le bandeau d'aide des touches en bas de Libre déborde de l'écran à 800×450 (texte coupé des deux côtés). À mettre sur deux lignes ou à raccourcir.
- Goofy s'appelle « Chaos Road » à l'écran (voir AGENTS.md).
- Les villages utilisent maintenant `village-medieval` (agent 1, zip 32) : Libre est monté à 205 k triangles au smoke. Évite d'ajouter du poids dans Libre sans passer par les instances.

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 5 »). Utilise les assets de la bibliothèque.

## Passation (29 déc., projet en pause)

### Fait
- Ciel commun : météo par biome, horizon lointain (Libre et Chaos Road, biomes et routes), sol mouillé / neige / ombres de nuages (Libre), éclairs, arc-en-ciel, nuit lisible, page de mesure `common/sky/demo/mesure.html`.
- « Coût des effets » : mesuré au palier bas sans GPU (neige +9 à +10 %, sol mouillé +8 %, nuages +7 %, horizon +6 %, gouttes ≈ 0 %). Changement : plus de sol mouillé au palier bas (−1 % mesuré sous la pluie).

### Pas fini
- **Taches bleues** vues d'en haut (tâche 2) : non commencée. Il reste des taches bleues nettes là où `heightAt < SEA − 0,2` (voir `land()` dans `common/sky/horizon.js`) ; vérifier si ce sont de vrais lacs avant de changer la couleur. Reproduction : Libre `?at=-992,1100,0`, E puis Espace jusqu'à 350 m.
- Jamais mesuré sur une vraie carte graphique : demander à Noé le résultat de la page de mesure. La saccade au changement de temps (recompilation de `surface.js`) n'est pas connue.
- Pluie, neige et ombres de nuages absentes de Chaos Road (choix en attente).
- Aucun travail inachevé à mettre en patch : pas de `docs/reprise/agent-5.patch`.

### Prochaine étape
1. Résultat de la page de mesure sur le Mac de Noé, puis alléger ce qui y coûte.
2. Taches bleues.
3. Ensuite `docs/CONSIGNES/RESERVE-DE-TRAVAIL.md`.

### Pièges à connaître
- Three r128 : la brume est mélangée après l'encodage sRGB, sa couleur se donne en espace d'affichage (ne pas la repasser dans `pal.work`).
- `common/core/input.js` : le bouton droit est le bit 4 (`1 << e.button`).
- Chaos Road : `heightAt` / `biomeAt` écrivent les poids `BW` (sauvegardés puis rendus dans `games/goofy/sky/sky.js`) et le monde est recalé (`uOrigin`).
- `surface.js` reconnaît le décor à ses matériaux (Phong, couleurs de sommets, spéculaire noir) : si `common/world` change cela, l'effet disparaît sans erreur.
- L'horizon est un cylindre (rayon horizontal) : sur une sphère le plan d'eau fait une couronne de fausse mer.
