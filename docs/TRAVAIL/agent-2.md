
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
