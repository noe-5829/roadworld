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

## Décisions de Noé du 6 décembre
- **La plus belle carte est celle de Goofy** (biomes de la v17 : taïga, forêts, neige, lacs…). Le monde commun doit donc **partir de la carte de Goofy** : ses biomes et son terrain, auxquels Libre ajoute routes, villages, bâtiments (modèles Kenney) et train.
- Le travail de l'Agent 1 (extraction du monde de Libre dans `common/world/`) est **fusionné** : c'est la structure d'accueil (API `createWorld`, niveaux de qualité, collisions, chargement par morceaux). Les biomes de Goofy y sont portés (fait le 6 déc.) ; Goofy doit maintenant adopter ce monde commun.
- **Goofy repart de zéro** (pas de reprise de la sauvegarde de la v17) ; **Libre : train oui**.
- **Chargement : 10 s maximum**, on doit voir loin mais sans tout charger (par morceaux, optimisé).
- **« Effacer la partie »** réinitialise complètement le jeu (argent, Léviathan, tout) ; « Exporter » existe pour garder une copie. Pendant le développement, une sauvegarde peut être remise à zéro ; GitHub garde l'historique et le chef peut remettre une ancienne version en ligne.
- **Progression de Goofy** : on cumule argent et points, on améliore sa voiture de plus en plus, on débloque des voitures et des zones, et **le jeu devient de plus en plus difficile**. On garde tout ce qui existait (Léviathan, Gabriel Vatal, météores, chaos total, canon…) et on ajoute des nouveautés, des intermédiaires, une **araignée géante**.

## Goofy : précisions de Noé du 6 décembre (après-midi)
- **Monstres** : une **araignée géante**, plus **un monstre par biome**, qui a une chance plus ou moins forte d'apparaître quand on traverse le biome (selon des facteurs : heure, vitesse, argent, niveau de recherche…), « pour nous embêter ». Pas d'autres monstres au-delà de ça pour l'instant.
- **Voitures** : on peut toutes les débloquer, **par touche d'achat** dans la boutique.
- **Zones** : il n'y a **pas de zones à débloquer**. Les biomes sont tous accessibles ; seule la difficulté augmente.

## Conséquence technique : un monde commun
Le monde de Libre (`games/libre/world`, `cities`, `vegetation`, `models`…) devient un module commun **`common/world/`**, utilisé par Libre et par Goofy. Il contient tout ce qui fait « la carte » : terrain, eau, routes, villages et villes, bâtiments, végétation, éléments de décor, chargement par morceaux. Il ne contient **aucune règle de jeu**.

Il doit avoir **plusieurs niveaux de qualité** (`quality: 'max' | 'standard' | 'light'`) : Libre utilise le maximum, Goofy peut baisser (moins de végétation, distance de vue plus courte, moins de détails) pour rester fluide.

Les jeux ajoutent chacun leur couche : Libre (balade, easter eggs, cascades, caméra), Goofy (progression, argent, boutique, police à tuer, monstres, boss, triche).

## Qui fait quoi
- **Agent 1 (mission 5)** passe de « Libre » à **« Monde commun + Libre »** : il extrait le monde dans `common/world/`, définit l'API (proposée dans `docs/requests/5-monde-commun.md`, validée par le chef), puis continue Libre par-dessus.
- **Agent 2 (Goofy, mission 6)** : en attendant le monde commun, il peut faire ce qui ne dépend pas du monde (véhicule du module, flammes, vue intérieure, triche, touches, progression, boutique, monstres). Dès que `common/world/` est fusionné, il **remplace le monde infini de la v17** par le monde commun.
- **Agent 3 (Arcade, mission 7)** : inchangé, indépendant.
- **Agents 4 et 5 (testeur et relecteur, missions 8 et 9)** : testent et relisent aussi `common/world/`.

## Points qui restent à voir avec Noé (plus tard)
- (Réglé le 6 déc.) Monstres : une araignée géante + un monstre par biome (voir `RETOURS-NOE-6DEC.md`).
- (Réglé le 5 déc.) Goofy **garde les étoiles de police** et **la police à tuer**.
- (Réglé le 6 déc.) Progression : argent et points, voiture améliorée, voitures achetables, difficulté croissante, pas de zones à débloquer.

## Précisions de Noé du 6 décembre (soir)
- **Train de Libre : décor uniquement** (on ne le conduit pas, on ne monte pas dedans).
- **Argent dans Libre** : sert à **améliorer la voiture** (mieux rouler dans la neige, sauter plus loin, etc.). Pas de boutique de délire, pas de police.
- **Goofy, difficulté** : plus on progresse, plus il y a de police et de monstres.
- **Pas d'accessibilité** particulière (« ADA » = DA, le design artistique : tout doit rester cohérent visuellement).
- **Mission 3 (ciel, rendu)** : pas d'agent pour l'instant ; on regarde si ça rame sur le Mac de Noé avant d'en lancer un.
- **Ancienne v17** : supprimée du dépôt (`legacy/route-infinie-v17.html`) ; il reste `legacy/src/` pour que l'Agent 2 puisse reprendre du code.
- **Smashy Road** : Noé a déjà envoyé des captures, l'Agent 3 « y arrive très bien » ; il lui faut du temps et un objectif clair : copier au plus près Smashy Road Wanted 2.
