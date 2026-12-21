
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
