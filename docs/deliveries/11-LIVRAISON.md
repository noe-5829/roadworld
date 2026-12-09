# Livraison — agent 7 · Créatures : combat, gore, IA des monstres, animaux tuables

## MESSAGE POUR LE CHEF
- **Fait** : les 8 points de `docs/TRAVAIL/agent-7-creatures.md` : monstres qui se séparent, dégâts sur la voiture (API), sang et gore léger, tuer à distance (balles, roquettes, lames, chocs), animaux tuables et plus faciles à toucher (marche à quatre temps), règle d'apparition stricte, IA propre à chaque boss, budget M1 (niveaux de détail des monstres, gore borné).
- **Bloquant** : rien. Une chose à décider côté jeux : comment la **voiture** appelle `combat.ram` / reçoit `onHitPlayer` (voir « Pour les agents 1, 2 et 8 »). Rien d'écrit hors de `common/creatures/`.
- **Assets** : aucun besoin (tout est construit par code, aucun fichier, pas de son). Idée de Noé « dinosaures animés (Goofy) » : faisable avec les mêmes gabarits (`quadruped`/`biped`), à lancer quand il le dit. Aucune demande de licence.

Base : `main` au lot 13 (`48192ec`). Ce zip contient tout `common/creatures/` (la v3 déjà fusionnée + cette étape) et ce fichier.

## Fait, point par point
1. **Monstres qui se confondent** : interception de la voiture, **flanquement** (chacun un côté différent), **séparation** active entre eux (+ séparation dure), vitesses ±12 % et tailles ±7 % différentes. Mesuré : 8 monstres autour d'une voiture pendant 40 s, écart minimal entre deux monstres **7,5 m** (jamais confondus).
2. **Dégâts sur le joueur** : `createThreats({ onHitPlayer })` → `{ damage, kind, monster, type, point, dir, knock }`, sur 100 PV de voiture (× `damageScale` × (1 + 0,4 × difficulté)). Tous les monstres et l'araignée : griffe 14, balayage 20, frappe au sol 32 (zone), charge 24, rocher 18 / coup de poing 26, morsures 9 répétées ; araignée : saut 16 puis morsures en continu et `onEffect` « toile » (ralentit) ; **collision** voiture-monstre (selon masse × vitesse), le monstre encaisse aussi.
3. **Sang et gore léger** (`gore.js`) : gerbes à l'impact, flaques qui s'étalent et s'effacent, **morceaux arrachés** (vrais membres/tête/queue de la bête) qui volent et rebondissent. Matière propre à chaque créature (rouge, sève ambrée, poussière de sable, bave verte, ichor de l'araignée). **Coût borné** : 1 appel pour toutes les gouttes, 1 pour toutes les taches, 8 morceaux au plus ; 0,07 ms/image sous Node ; `quality` selon le palier.
4. **Tuer à distance** (`combat.js`) : zones de touche par modèle (tête ×2, corps, jambes ×0,7, point faible du colosse ×2,4, abdomen de l'araignée), **balle** (`shoot`), **roquette** (`explode`, dégâts décroissants + poussée), **lame/pointe** (`slash`), **voiture** (`ram`, avec `selfDamage`). Résistances : colosse balles ×0,35, troll ×0,5, bouleau roquettes ×1,3. Les armes (agent 8, jeu) n'ont qu'à appeler ces fonctions avec `targets()`.
5. **Animaux** : tuables (`wild.targets()`, `life.targets()`), zones ×1,4 (insectes ×1,7), **esquive réduite** (`evasion` 0,5 : réaction plus lente, virages moins vifs) ; une bête touchée fait fuir son troupeau ; cadavres 12 s puis disparition ; oiseaux et insectes tombent, poissons remontent. **Marche alternée** : pas à 4 temps → trot → galop.
6. **Aucun brain rot, monstres seulement par règles claires** : `threats.add` n'accepte que `reason` = `'tirage'` / `'tracker'` (plan de `planSpawn`) ou `'joueur'` (boss déclenché), sinon `null` ; `'forcé'` n'existe qu'avec `allowForced: true` (démo) et est compté à part ; `planSpawn` ignore `threat: 'monster'` sans `force`. Testé : 0 monstre créé sans raison valide.
7. **Boss plus intelligents** : un style par monstre (wendigo rôde/bondit/recule, bouleau guette, colosse frappe après préavis, vache mutante racle puis charge droit, troll lance des rochers, roi des rats zigzague, araignée saute et mord, plus vite sous 50 %) ; blessés, les malins reculent ; **préavis lisible** avant chaque coup (esquivable).
8. **Budget M1** : monstres individuels avec **niveau de détail** (complet < 70 m, **fusionné = 1 appel** < 260 m, masqué au-delà) ; gore borné ; animaux et ambiance restent instanciés (v3). Combat de la démo (5 monstres + troupeau + gore) : **19 à 22 appels de rendu**.

## Vérifié
Démo `?mode=combat` (voiture qui roule en cercle, tir automatique, roquettes, lames) : captures lowpoly et voxel (sang rouge, flaques, bave verte, araignée retournée), console sans erreur. Sous Node (Three r128), avec de vrais scénarios : balle, tir à la tête (×2), résistance du colosse, roquette (décroissance), lame, mort + détachement + disparition du corps, niveau de détail à 10/200/400 m, 232 variantes de modèle sans valeur invalide (y compris matrices et géométries fusionnées), 40 s de poursuite à 8 monstres (écart minimal 7,5 m, 7 types de dégâts reçus, 8 tués), troupeau qui fuit après un tir léger puis 4 abattus à la roquette, 30 oiseaux/poissons/insectes abattus. `check-imports` : rien dans `common/creatures/` (plus gros fichier : 273 lignes).
Bugs trouvés par ce contrôle et corrigés avant livraison : couleur d'instance de Three r128 (sang noir : le tableau de couleurs était alloué à `count = 0`, et il faut `vertexColors` + un attribut `color` blanc) ; `PI` non défini ; pivot d'aile indéfini des insectes (v3).

## Mesures (démo, rendu **logiciel**, charge machine variable)
Les **appels de rendu** et les triangles se transposent ; les **ms CPU varient d'une exécution à l'autre** (de 2 à 7 ms pour la même scène selon la charge) et ne sont qu'indicatifs. 80 animaux : 428 appels individuels → 73 instanciés ; troupeaux (28 animaux) : 28 appels ; combat : 19–22 appels.

## Pas fait / limites
- **Pas de mesure sur un vrai M1** : à regarder avec F3 (appels de rendu surtout).
- Les armes elles-mêmes (mitrailleuse, lance-roquettes, lames, tir du fusil du personnage à pied) ne sont **pas** ici : ce module répond « qui est touché, où, combien » ; l'agent 8 / les jeux appellent `combat.*`. La démo les simule avec un tir automatique.
- L'araignée « toile » est un **événement** (`onEffect`), au jeu de ralentir la voiture. Les rochers du troll sont dessinés et calculés ici (4 au plus), leurs dégâts passent par `onHitPlayer`.
- Le gore ne s'accroche pas aux murs, seulement au sol ; pas de démembrement progressif (les morceaux partent à la mort). Aucun son.
- Les monstres ne se coincent pas derrière des obstacles : ils tournent seulement si `accept(x, z)` refuse le terrain.
- Aucun retour d'intégration des agents 1 et 2 n'était disponible.

## Pour les agents 1, 2 et 8 (rien à modifier dans mon dossier, demandes d'usage)
- **Goofy (2)** : `createThreats(...)` ; sur l'événement `threat` du tracker : `threats.addFromPlan(plan)` ; chaque image `threats.update(dt, voiture, { difficulty })` ; `onHitPlayer` → PV de la voiture ; `onEffect('web')` → ralentir ; boss déclenché : `threats.addBoss('spider', { x, z })` ; ne jamais passer `allowForced`.
- **Libre (1)** : animaux seulement : `wild.targets()`, `life.targets()` pour le fusil du personnage ; `evasion` à régler ; aucun `createThreats`.
- **Véhicules (8)** : pour chaque arme, `combat.shoot / explode / slash` avec `cibles = threats.targets().concat(wild.targets(), life.targets())` ; pour le choc : `combat.ram(cibles, arrière, avant, rayon, vitesse)` (la voiture lit `selfDamage`). Si l'agent 8 préfère un autre format de projectile, une demande dans `docs/requests/` suffit.
