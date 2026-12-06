# Plan des prochaines vagues (chef, 6 décembre 2026)

Noms : voir `AGENTS-NOMS.md`. Objectif de Noé : trois jeux beaux et cohérents (même DA), **Goofy fini en premier**, Libre le plus beau possible, Arcade au plus près de Smashy Road Wanted 2.

## Vague A — en cours (les modules et les bases)
| Agent | Travail |
|---|---|
| 1 Monde commun + Libre | villes et clôtures de Goofy dans `common/world/`, variété du train (décor), améliorations de la voiture (voir ci-dessous) |
| 2 Goofy | écran d'accueil, panneaux (H), Léviathan à acheter, Z Q S D, performance (≤ 350 appels), module véhicules, progression, villes progressives |
| 3 Arcade | copie au plus près de Smashy Road Wanted 2 : carte cliquable, garage, spectateur, transitions de biomes, graphismes |
| 4 Testeur | passes de test à chaque fusion |
| 5 Relecteur | revue de cohérence à chaque grande fusion |
| 6 Noyau et interface | DA cohérente sur tous les écrans |
| 7 Créatures | animaux et monstres par biome, araignée géante (module `common/creatures/`) |
| 8 Véhicules | solidité, vitesse, adhérence selon le terrain, bugs des camions |
| 9 Cascades | module `common/stunts/` : saut, distance, tricks, argent |

## Vague B — branchements (quand les modules A sont fusionnés)
1. **Goofy adopte `common/world/`** (Agent 2) : remplace son monde de la v17 ; qualité `standard` ou `light`.
2. **Goofy branche `creatures` et `stunts`** (Agent 2) : monstres de biome, araignée géante, apparition selon des facteurs, argent des sauts. La police et les monstres augmentent avec la progression.
3. **Libre branche `creatures` (animaux seulement, pas de monstres) et `stunts`** (Agent 1) : animaux par biome, compteur de longueur de saut, tricks.
4. **Arcade** (Agent 3) : peut brancher `stunts` pour les tremplins ; garde son monde.
5. Test complet (Agent 4), revue (Agent 5).

## Vague C — finition
Graphismes de Libre (aucune concession), optimisation M1 (seulement si ça rame ; sinon pas d'agent), easter eggs de Libre, équilibrage de Goofy et d'Arcade, retours de Noé.

## Idées pour le système d'améliorations de Libre (à valider avec Noé)
L'argent (distance + sauts) achète des **améliorations de la voiture**, sans boutique de délire :
- **Pneus neige / tout-terrain** : meilleure adhérence en neige, sable, boue.
- **Suspensions** : atterrissages plus doux, sauts plus longs.
- **Moteur** : vitesse maximale, accélération.
- **Boost** : réserve et puissance.
- **Peinture, jantes, accessoires** (sapin, plaque) : cosmétiques.
Interface : un petit garage dans le menu pause, même style que le reste. Chaque amélioration a 3 à 5 niveaux de prix croissants.

## Idées pour la progression de Goofy (à valider avec Noé)
Niveau de « chaos » qui monte avec l'argent et les points : plus de police (étoiles), plus de monstres de biome, monstres plus forts, mais gains plus gros. Boss à des paliers. Toutes les voitures achetables par touche. Léviathan = objectif final (1 000 000 $).

## Risques suivis
1. Goofy trop lourd (409 appels de rendu) : à corriger avant d'adopter `common/world/`.
2. Deux conventions de numérotation (agents / missions) : tableau dans `AGENTS-NOMS.md`.
3. Pas de test sur carte graphique réelle : seule la machine de Noé le dit.
4. Les agents ne se voient pas : toute décision passe par le chef et `docs/`.
