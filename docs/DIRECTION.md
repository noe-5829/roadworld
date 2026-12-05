# Direction des jeux — DÉCIDÉE par Noé le 5 décembre 2026

## En une phrase
**Arcade est à part. Libre et Goofy sont deux jeux sur le même monde.**

## Les trois jeux
| Jeu | Rôle | Monde | Graphismes |
|---|---|---|---|
| **Libre** | Jeu de voiture en monde ouvert, **le plus joli possible**. On se balade, on drifte, on fait des cascades (sauts, montagnes), on découvre des villages, montagnes, paysages, petits easter eggs. Pas de but imposé, pas de police. | **Monde commun** | **Aucune concession** (mais ça doit tourner dans un navigateur) |
| **Goofy** | **Libre + des choses en plus** : s'amuser, rouler, tuer des policiers, progresser, argent, boutique, faire apparaître des monstres et les battre, triche cachée. | **Même monde que Libre** | Concessions possibles pour rester fluide sur un PC modeste |
| **Arcade** | Inspiré de Smashy Road Wanted 2. **Totalement indépendant**, il évolue de son côté. | Son propre monde | Voxel, à part |

**Jeu à finir en premier : Goofy.**

## Ce qui est partagé
- **Libre ↔ Goofy** : la **carte** (terrain, routes, villages, bâtiments, végétation), les **véhicules**, les personnages, les effets, le ciel.
- **Pas partagé** : la **progression et la sauvegarde** (une sauvegarde par jeu, comme avant : Goofy et Libre n'ont **pas** de sauvegarde commune).
- **Arcade** : ne partage avec les autres que l'interface, le menu, les modules `common/ui`, `core`, et éventuellement `vehicles`/`people`/`fx` (déjà acquis).

## ⚠️ Point en suspens (5 déc., midi) : QUEL monde devient le monde commun ?
Noé trouve que **la carte de Goofy (biomes de la v17 : taïga, forêts, neige…) est la plus belle et la plus propre**, et se souvient que celle de Libre était « un enfer, très buguée » (il ne l'a pas retestée depuis). Le chef a testé Libre le 4 déc. : elle se lance sans erreur, villes et villages en modèles Kenney, mais elle n'a pas la variété de biomes de Goofy.
**Décision provisoire : on ne déplace rien tant que Noé n'a pas comparé les deux cartes sur son Mac.** Options : (a) le monde de Goofy devient le monde commun et Libre l'adopte, en y ajoutant routes, villages, bâtiments (modèles Kenney) ; (b) le monde de Libre reste la base. L'agent 5 attend ; l'agent 6 continue.

## Conséquence technique : un monde commun
Le monde de Libre (`games/libre/world`, `cities`, `vegetation`, `models`…) devient un module commun **`common/world/`**, utilisé par Libre et par Goofy. Il contient tout ce qui fait « la carte » : terrain, eau, routes, villages et villes, bâtiments, végétation, éléments de décor, chargement par morceaux. Il ne contient **aucune règle de jeu**.

Il doit avoir **plusieurs niveaux de qualité** (`quality: 'max' | 'standard' | 'light'`) : Libre utilise le maximum, Goofy peut baisser (moins de végétation, distance de vue plus courte, moins de détails) pour rester fluide.

Les jeux ajoutent chacun leur couche : Libre (balade, easter eggs, cascades, caméra), Goofy (progression, argent, boutique, police à tuer, monstres, boss, triche).

## Qui fait quoi
- **Agent 5** passe de « Libre » à **« Monde commun + Libre »** : il extrait le monde dans `common/world/`, définit l'API (proposée dans `docs/requests/5-monde-commun.md`, validée par le chef), puis continue Libre par-dessus.
- **Agent 6 (Goofy)** : en attendant le monde commun, il peut faire ce qui ne dépend pas du monde (véhicule du module, flammes, vue intérieure, triche, touches, progression, boutique, monstres). Dès que `common/world/` est fusionné, il **remplace le monde infini de la v17** par le monde commun.
- **Agent 7 (Arcade)** : inchangé, indépendant.
- **Agents 8 et 9** : testent et relisent aussi `common/world/`.

## Points qui restent à voir avec Noé (plus tard)
- Les monstres de Goofy : liste, comportement.
- (Réglé le 5 déc.) Goofy **garde les étoiles de police** et **la police à tuer**.
- Le but de progression de Goofy (niveaux, déblocages, boss).
