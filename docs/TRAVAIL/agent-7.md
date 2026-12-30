
## Message du chef (lot 22)
Étape A fusionnée. Tes `animals.js` et `bosses.js` importaient l'ancien monde (`world-1/2.js`, `render-1.js`, supprimés) : corrigé par le chef, **reclone `main` avant l'étape B** (`world/world.js`, `render/render.js`). Étape B : animaux de la bibliothèque.

## Message du chef (11 déc. soir)
`main` : Goofy v17 (l'étape A est dans `common/creatures` et la branche `goofy-common-world`). Reclone, rebase tes changements Goofy sur `main` quand l'agent 2 aura stabilisé la migration ; en attendant, avance dans `common/creatures`.

## ASSETS — consigne de Noé du 14 déc.
Lis `docs/ASSETS-ADOPTION.md`. Tu es responsable des 3 packs d'animaux : animés (Goofy puis Libre via l'agent 5), **fermes statiques** et **dinosaures statiques** (monstres/boss de Goofy, animés par le code). Aucun animal codé à la main tant qu'un modèle équivalent existe.

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 7 »). Utilise les assets de la bibliothèque.

## Passation — agent 7 (créatures), 29 décembre 2026, projet en pause

### Fait
- Tâche 1 (alphas et blessures visibles) et tâche 2 (chaque créature peut être touchée et tuée par les armes, patch appliqué) : **fusionnées** sur `main`.
- Tâche 3 (animaux dans le décor), livrée dans le dernier zip : les animaux de Chaos Road (bibliothèque et module) ne traversent plus arbres, rochers, maisons ni poteaux, et refusent l'eau ; ils n'apparaissent plus dedans. Règle : `canStand`, `freeHeading`, `freeSpot` dans `games/goofy/animals/animals.js`, utilisées aussi par `bosses/bosses.js`. Décroché de la patte arrière du cochon supprimé (`legs: 0.24` dans `LIBRARY`, `common/creatures/glb.js`).
- Test automatique : `node common/creatures/demo/test.mjs`.

### Pas fini / pas vérifié (rien qui casse le jeu : pas de patch dans `docs/reprise/`)
- L'eau : la règle la refuse, mais l'essai n'a pas reproduit le défaut avant correction ; à regarder près d'un lac.
- Libre : ses animaux n'ont pas été vérifiés contre le décor.
- Les monstres piétinent encore les arbres (choix voulu : sinon la taïga les bloque).
- fps sur une vraie machine jamais mesurés ; coût de `canStand` non mesuré (parcourt les obstacles des morceaux voisins à chaque bête en mouvement).
- Barrière d'eau large : contournement des monstres vérifié en simulation seulement.
- Alpha sorti d'un tirage naturel jamais observé (chance forcée pour les essais).

### Prochaine étape à la reprise
1. Jouer : de nuit, près d'un lac et en forêt ; regarder que les bêtes ne se figent pas contre les obstacles.
2. Vérifier les animaux de Libre dans le décor (module `common/creatures/wildlife.js`, option de terrain passée par `games/libre/wildlife/`).
3. Décisions de jeu en attente : voir `QUESTIONS.md` de la dernière livraison.
