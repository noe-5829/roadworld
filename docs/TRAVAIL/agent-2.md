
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

## Note du chef, 14 déc. soir : lis `docs/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 2 »). Utilise les assets de la bibliothèque.
