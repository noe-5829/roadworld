# Arcade (mission 7) — état : livré (v1)

Jeu de destruction et de poursuites en blocs, vue isométrique, police à 6 niveaux, inspiré de *Smashy Road: Wanted 2* pour la DA, le HUD et le gameplay.
**Aucun son. Aucune triche intégrée** (aucun code secret, aucune touche de debug, rien d'exposé sur `window`). **Hors connexion** : aucune ressource externe, tout est construit en code (blocs et couleurs plates).
Détail du fait / pas fait : `LIVRAISON.md`. La mission d'origine est reprise en bas de ce fichier.

## Jouer
Commandes (réassignables dans Réglages → Commandes) : **Z/S** accélérer/freiner-reculer · **Q/D** tourner · **Espace** frein à main (dérapage ; à pied : saut) · **Maj** ou **1** nitro (à pied : courir) · **E** sortir / monter (vole n'importe quel véhicule proche) · **F** ou **Entrée** tirer (véhicule armé : Char Pachyderme) · **2** kit de réparation · **M** tableau des missions · **Échap/P** pause. Le gros bouton rouge fait la même chose que E (ou F au volant d'un véhicule armé).

## Architecture (`games/arcade/`)
| Dossier | Rôle |
|---|---|
| `game.js` | `defineGame` : cycle titre → chargement → partie → fin ; caméra isométrique (azimut 45°, inclinaison 1,12 rad) ; HUD ; mini-carte |
| `hub.js` | état partagé `S` + règles transversales : dégâts, explosions en chaîne (`S.blast`), décor brisé (`S.smashProp`), piétons (`S.killPed`), chaleur |
| `world/` | `layout.js` biomes + routes (pur, déterministe), `gen.js` cellule → blocs, `city.js` `rural.js` `port.js` quartiers, `props.js` décor destructible, `index.js` streamer + collisions + rampes |
| `cars/` | `drive.js` conduite arcade, `collide.js` collisions (décor, véhicules, piétons), `vehicle.js` entité, dégâts, épave, explosion |
| `traffic/` | voitures civiles (voies, croisements), passants, animaux |
| `police/` | patrouilles → intercepteurs → fourgons → hélicos → blindés → armée ; barrages + herses ; agents à pied ; projectiles |
| `wanted/` | chaleur → niveau 0-6 (seuils dans `LEVELS`), décroissance |
| `onfoot/` | joueur au volant / à pied, monter, descendre, voler, tirer, réparer |
| `people/` `gfx/` | personnages en blocs, modèles de véhicules, particules en cubes (`gfx/fx.js`), constructeur de blocs (`gfx/voxel.js`) |
| `missions/` | 29 types × 3 paliers (`defs.js`), moteur + sauvegarde (`index.js`) |
| `eggs/` | 24 cachettes + 14 exploits (`defs.js`), détection (`index.js`), objets ramassables et défis à balise (`pickups.js`) |
| `economy/` `data/` | argent + sauvegarde ; catalogues véhicules / personnages / caractéristiques |
| `garage/` `screens/` | garage (`ui.garage`), fiches personnages (`ui.card`), scène 3D à part ; titre, missions, easter eggs, fin de partie |

Sauvegarde (`ctx.save`, clé `p`) : argent, record, véhicules possédés (+ niveau, peinture), personnages, easter eggs, missions, statistiques.

## Ajouter…
- **un véhicule** : un modèle `M.mon_modele = (vb, P) => …` dans `gfx/models.js` (repère : avant = −Z, `P` = peinture) + une ligne dans `data/vehicles.js` (`price: null, egg: 'id'` = secret). Il apparaît dans le garage et, si son `model` est dans `CIVIL_MODELS` (`data/specs.js`), dans le trafic.
- **un personnage** : une entrée dans `data/characters.js` (look, perk : `cashMul`, `hpMul`, `footSpeed`, `jump`, `heatDecay`, `repairMul`).
- **une mission** : `T(...)` dans `missions/defs.js` — `on: { 'arcade:…': (e) => valeur }` (événements : `destroyed prop jump drift wanted chain steal ped egg beacon delivery mission`) ou `tick(S)` (appelé chaque seconde).
- **un easter egg** : une cachette dans `PLACES` (`P(id, nom, T, récompense, {w,d,col,gap}, deco, {unlockVeh|unlockChar})`) ou un exploit dans `EVENTS` + sa détection dans `eggs/index.js`. Les cachettes sont placées par `spotFor` (spirale fixe autour du départ).
- **un biome / un quartier** : `biomeOf` dans `world/layout.js` + un constructeur dans `world/`.
- **un niveau de police** : `PLAN` dans `police/index.js` (effectifs par niveau) et `LEVELS` dans `wanted/index.js`.

## Conso attendue
≈ 85–130 appels de rendu et 8–25 k triangles en ville (plafond 350) ; une cellule = 1 maillage fusionné + 1 `InstancedMesh` par type de décor ; véhicule = 1 maillage fusionné ; particules = 1 `InstancedMesh` (≤ 900 × `tier.particles`). Trafic, passants, police plafonnés par `ctx.perf.tier` (`maxCars`, `maxPeople`, `particles`, `density`). Pas de rebase d'origine : le monde est en coordonnées absolues (précision ≈ 1 mm jusqu'à 10 km).

## Pièges connus
- `vehicles` / `people` / `fx` (communs) étaient des stubs : Arcade a ses **propres** modèles, personnages et particules en blocs (originaux) pour rester jouable et identique avec ou sans les versions finales. Si les versions finales arrivent, on peut les brancher sans toucher au reste (voir `LIVRAISON.md`).
- Les routes sont sur une grille de 64 m (lignes `x = i·64`, `z = j·64`) ; `hasV/hasH` décident quels tronçons existent ; une ligne sur 8 est une autoroute (pont au-dessus de la mer).
- Les toits sont « atterrissables » : un véhicule dont la hauteur dépasse (toit − 0,9 m) roule dessus (voir `world.groundAt`).

---

## Mission d'origine — ARCADE (inspiré à l'extrême de Smashy Road: Wanted 2)

**Tu es l'agent 7 sur 7.** Tu possèdes : `games/arcade/`. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/DESIGN.md` (**ta bible : à appliquer « noir sur blanc »**), `docs/BACKLOG.md` (section Arcade), `docs/CONTRACT.md`, `docs/PERFORMANCE.md`, `docs/reference/smashy/` (captures : étude seulement).

## But
Un jeu d'arcade de destruction et de poursuites, **dans l'esprit de *Smashy Road: Wanted 2*** : Noé y a joué cinq ans et veut s'en inspirer **le plus possible** pour la **direction artistique, les menus, les polices, le HUD et surtout le gameplay**. **Reprends les idées, jamais les fichiers** : pas de ressources, de noms, de logo, de véhicules ou de personnages du jeu de référence (tout est **original**). Un monde libre où l'on fait ce qu'on veut : la police ne poursuit **que si l'on fait trop de dégâts** (Noé : « pas vraiment l'optique d'échapper à la police »).

## À reproduire dans l'esprit (règles « noir sur blanc »)
- **Vue de dessus isométrique** (`DESIGN.md` §4) ; monde et véhicules **en blocs**, couleurs plates, longues ombres plates, débris en **cubes**.
- **HUD** exactement dans la disposition de `DESIGN.md` §3 : mini-carte haut-gauche, score, 2 emplacements d'objets, **lampes bleu/rouge** du niveau de recherche en haut au centre, **chrono vert** haut-droite, **gros bouton carré rouge** bas-droite.
- **Niveaux de recherche 0–6** : chaque niveau fait venir des forces plus lourdes (patrouilles → intercepteurs → fourgons d'intervention → hélicoptères → blindés → armée). Les lampes montrent le niveau.
- **Garage / déblocage** : fiches plein écran à l'aplat de **rareté** (commun/rare/épique/légendaire), nom, rareté, **3 barres de stats**, modèle qui tourne (`ui.card`, mission 2), et **repeinture** avec la palette 13 × 8 + améliorations (`ui.garage`, capture 07). Véhicules (≥ 14) **et personnages** (≥ 10) à débloquer.
- **Argent** : billets qui sortent des véhicules détruits et s'envolent vers le compteur (`ui.banknote`).

## Livrables
1. `games/arcade/index.html`, `game.js` (`defineGame`, `id: 'arcade'`), `manifest.js`, systèmes en dossiers (`world/`, `wanted/`, `police/`, `missions/`, `garage/`, `eggs/`, `onfoot/`, `economy/`…) avec `index.js` ; `AGENT.md`.
2. **Monde en blocs** généré en continu (via `createStreamer`) : villes en grille, banlieues, autoroutes, désert, neige, port, campagne ; bâtiments empilés avec toits, stations-service, pistes, ponts ; trafic et piétons (budget selon `ctx.perf.tier`).
3. **Conduite arcade** (`createVehicle`, preset `'arcade'`, style `'voxel'`) : dérapage facile, nitro, **sauts** (rampes, toits, tremplins) avec bonus de saut ; destruction en chaîne ; **la voiture du joueur peut être détruite** (écran de fin) ; réparation/vie.
4. **Police** : IA de poursuite (suivre, encadrer, percuter, barrages, herses, hélicoptère qui mitraille, blindés…), **niveaux 1 à 6**, montée par la « chaleur » (animaux/voitures/passants/policiers touchés…), décroissance si le joueur se fait oublier ; véhicules de police **qui font mal** ; agents qui **sortent des véhicules**, tirent, **montent dans d'autres véhicules** ; port de `66-police.js` comme référence.
5. **À pied** : descendre/remonter, **voler un véhicule**, marcher, courir, sauter ; les ennemis aussi (`67-foot.js` référence).
6. **Missions et quêtes secondaires** : ≥ **20 types** (détruire N véhicules, tenir X secondes au niveau N, atteindre un lieu, saut en longueur, livrer un véhicule, sauver quelqu'un…), tableau de missions (via `ui.modal`/menu), récompenses (argent, déblocages), progression sauvegardée.
7. **Easter eggs** : ≥ **30** cachés (rampes secrètes, véhicules rares, zones cachées, clins d'œil originaux), compteur et récompenses.
8. **Économie** : argent gagné en détruisant/missions, dépensé au garage (véhicules/personnages, améliorations) ; **sauvegarde** (`ctx.save`) de tout.
9. **Écrans** : titre, garage, missions, pause (`ui.pause`), **fin de partie** (`ui.gameOver` avec lignes de résultats), réglages.
10. Original partout : noms de véhicules, personnages, missions, lieux. `AGENT.md` à jour (architecture, comment ajouter un véhicule/une mission/un easter egg), conso attendue, `LIVRAISON.md`.

## Dépend de
`core`, `ui` (HUD `arcade`, `ui.card`, `ui.banknote`), `sky` (style `'flat'`), `render`, `vehicles` (style `'voxel'`), `people`, `fx` — **stubs v0** présents ; code contre le contrat et garde ton jeu fonctionnel avec les stubs *et* les versions finales. Demande ce qui te manque (`docs/requests/`).

## Entrées fournies (`inputs/`)
`repo/docs/reference/smashy/` (captures, **étude seulement**, ne jamais copier dans le dépôt), `legacy-v17/` : `66-police.js`, `67-foot.js`, `64-survival.js`, `68-cannon.js`, `65-city.js`, `61-entities.js`, `62-shop.js`, `60-economy.js` (références de mécaniques).

## Pièges
- Performance : le monde en blocs se prête à l'**instanciation** et à la fusion : budget ≤ 350 appels de rendu ; entités hors vue dormantes (`createRelevance`).
- **Légalité** : on copie la DA et les mécaniques, jamais les actifs. Vérifie que rien ne reproduit un véhicule ou un personnage du jeu de référence.
- Aucune écriture hors de `games/arcade/`.

## Fini quand
`games/arcade/index.html` démarre sur un écran-titre dans le style, on joue : conduire, détruire, monter en niveau de recherche, être poursuivi, sauter, gagner de l'argent, débloquer au garage, accomplir des missions, trouver des easter eggs, mourir/recommencer ; sauvegarde ; HUD fidèle à `DESIGN.md`.
