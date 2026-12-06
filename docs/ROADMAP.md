# Feuille de route

## Vagues de fusion (le chef fusionne dans cet ordre)
1. **Vague 1 — Socle** (mission 1) : tout le monde dépend du noyau. Dès qu'il est livré et relu, il est poussé.
2. **Vague 2 — Briques communes** (missions 2, 3, 4, en parallèle) : interface, ciel/optimisation, véhicules/personnages/effets.
3. **Vague 3 — Les trois jeux** (missions 5, 6, 7) : Libre, Goofy, Arcade. Ils peuvent démarrer **dès le début** avec les stubs, puis basculer sur les versions finales des briques.
4. **Mise en ligne du menu** : quand `menu/index.html` et au moins un jeu sont prêts, le chef remplace `index.html` à la racine ; la v17 passe dans `legacy/route-infinie-v17.html` jusqu'à la fin de la migration de Goofy.

## Changement de cap du 5 décembre (voir `DIRECTION.md`)
Libre et Goofy partagent un monde commun (`common/world/`, extrait de Libre par Agent 1, ancienne mission 5). Arcade reste à part. Goofy est le premier jeu à finir. Ordre : (1) Agent 1 extrait `common/world/` (fait, fusionné le 6 décembre) ; (2) Goofy adopte le monde commun, en partant de ses biomes ; (3) Libre continue ; (4) Arcade en parallèle. Les noms d'agents : `AGENTS-NOMS.md`.

## Jalons
| Jalon | Contenu | Critère |
|---|---|---|
| J1 | Noyau v1 | `games/_template` charge, F3, sauvegarde, GLB chargeable |
| J2 | Identité | menu principal + HUD/pause/réglages dans le style, icône |
| J3 | Monde beau | ciel complet, chargement par zones, aucune pause au changement de vue |
| J4 | Véhicules | gamme complète, déformation réaliste, flammes, personnages |
| J5 | Goofy migré | mêmes mécaniques que la v17 ; la sauvegarde repart de zéro (décision du 6 décembre) |
| J6 | Libre jouable | monde infini, jour/nuit, easter eggs |
| J7 | Arcade jouable | recherche 0–6, missions, garage, billets |
| J8 | Menu en ligne | racine = menu, trois jeux accessibles |

## Après
Train (voie ferrée + navette), easter eggs qui rapportent de l'argent (Goofy), passerelles entre jeux, multijoueur (service externe).
