# Libre — monde ouvert réaliste et beau (mission 5)

**État : livré (v1), non testé en navigateur (consigne de Noé : pas de campagne de tests).** Détail du fait / pas fait : `LIVRAISON.md`. La mission d'origine est reprise en bas de ce fichier.

## Règles propres à Libre (demandes de Noé)
- **Aucun son** : Libre n'appelle jamais `ctx.audio`.
- **Aucune triche** : pas de téléportation, pas de changement d'heure, pas de touche de debug ; les récompenses ne viennent que des easter eggs.
- **Hors connexion** : aucun CDN ; seuls des fichiers locaux sont chargés (`assets/models/roads|buildings|nature` via `models/`). Si un GLB manque, les modèles de secours en code (`cities/code.js`, `vegetation/templates.js`) prennent le relais.
- Pas de police, pas d'arme, pas de sang ; dégâts de voiture cosmétiques (elle se répare toute seule).

## Lancer
`python3 tools/serve.py` puis http://localhost:8000/games/libre/index.html (ou via le menu).
Touches (voiture et à pied) : **Z Q S D + flèches** · Z/↑ avancer, S/↓ freiner puis reculer · Q/D (←/→) tourner · Espace frein à main (saut à pied) · Maj turbo (course à pied) · C caméra (arrière / intérieur / avant) · F descendre / monter · P mode photo · J journal des découvertes · G garage · Échap pause. Clic sur l'image = regarder à la souris.

## Architecture (un dossier = un système, un `index.js` chacun quand c'est utile)
| Dossier | Rôle |
|---|---|
| `game.js` | `defineGame` : relie tout, commandes, modes voiture / à pied / photo, sauvegarde |
| `world/noise.js` `shape.js` | bruit déterministe ; relief naturel, rivières, climat, biomes (fonctions pures de x, z) |
| `models/` | `catalog.js` (liste, échelles), `index.js` (chargement unique + conversion en gabarits), `nature.js` (arbres/rochers GLB) |
| `traffic/` | trafic du module véhicules sur les grandes routes, allégé selon les images/s |
| `world/roads.js` | quadrillage infini de routes (grandes routes paires, chemins impairs), villes et villages aux carrefours, tremplins et plaques de vitesse |
| `world/terrain.js` | relief final (routes et villes aplatis), pente, couleur du sol |
| `world/builder.js` | `MeshBuilder` (triangles à couleurs de sommets) et primitives (boîte, cylindre, boule, toit, rampe) |
| `world/cell.js` | construit UNE cellule de 128 m : relief + routes + tremplins + villes + monuments + végétation → **1 géométrie, 1 appel de rendu** (+1 pour les fenêtres d'une ville) |
| `world/colliders.js` | obstacles solides par cellule (cercles, boîtes, rampes) ; `push()`, `surface()` |
| `world/index.js` `water.js` | `createWorld` (streamer, `groundAt`, `push`, préconstruction) ; plan d'eau unique qui suit la caméra |
| `vegetation/templates.js` | arbres (chêne, bouleau, pin, pin enneigé, acacia, jungle, palmier), cactus, buissons, rochers — **aucun feuillage rose ou violet** |
| `cities/` | `index.js` : villes et villages en modèles GLB (rues Kenney, maisons, parcs, lampadaires) ; `code.js` : version en code, modèle de secours |
| `wildlife/` | faune inoffensive (cerf, lapin, zèbre, girafe, chameau, oiseaux) |
| `eggs/` | `list.js` (28 easter eggs), `props.js` (monuments), `index.js` (placement, découverte, journal) |
| `drive/` | `car.js` (véhicule du module 4 + plaques de vitesse, turbo, réparation), `vworld.js` (monde vu par les véhicules), `walk.js` (à pied) |
| `camera/rig.js` | caméras arrière / intérieur (yeux du module véhicules) / avant, orbite à pied, caméra libre (photo) |
| `hud/index.js` | HUD `libre`, mini-carte, garage, journal |

## Comment ajouter…
**Un easter egg** : une ligne dans `eggs/list.js` (`id`, `kind`, `site`, `r`, `name`, `hint`, `reward`) et une fonction du même nom que `kind` dans `eggs/props.js` (dessine le monument avec `p.b`, déclare les obstacles avec `p.circle` / `p.rect`, et `p.ramp` pour une rampe). `site` ∈ `flat plains forest desert savanna jungle snow beach hill lake road`. Le placement est une recherche en spirale déterministe : même monde pour tout le monde.
**Un biome** : `world/shape.js` (`biomeAt`, nom français dans `BIOME_FR`), couleur du sol dans `world/terrain.js` (`groundColor`), espèces dans `species()` de `world/cell.js`, couleur de mini-carte dans `hud/index.js` (`MAP`).
**Une espèce d'arbre** : un modèle dans `vegetation/templates.js` (3 variantes) puis une entrée dans `species()`.

## Consommation attendue (à vérifier à vue avec F3)
Un appel de rendu par cellule visible (≈ 40 à 70 selon le palier), +1 par cellule de ville (fenêtres), +1 ciel, +1 étoiles, +1 eau, +1 par animal (≤ 20), +1 pour le rétroviseur en vue intérieure (une passe de rendu sur trois, sans refaire les ombres) : **≈ 120 à 200 appels**, sous le budget de 350. Triangles : relief 1 150 par cellule ; végétation jusqu'à ≈ 9 000 par cellule de forêt au palier `high` (réduit par `tier.density`) ; une cellule de ville dense ≈ 20 000. Mémoire par sommet : 21 octets (positions flottantes, normales en octets, couleurs 16 bits). Les cellules se construisent en tranches ≤ 1 ms via `ctx.perf.schedule` ; le monde autour du départ est préconstruit derrière l'écran de chargement.

## Contrat avec les autres modules
Utilise `createSky`, `createStreamer`, `warmCameraModes`, `createVehicle` (preset `realistic`, style `lowpoly`), `createPerson`, `createFx`, `ctx.ui.hud/modal/toast`. Le jeu gère lui-même le sol, les sauts et les collisions (il écrit `state.x/y/z/yaw/speed` et la rotation du groupe après `vehicle.step`), donc il marche avec les ébauches v0 comme avec les versions finales. Les identifiants de modèle de `eggs/list.js` (`sedan sport suv pickup van taxi truck bus`) sont à aligner avec le catalogue de la mission 4 ; en attendant, un identifiant inconnu donne le modèle par défaut.

---

# Mission 5 — LIBRE (monde ouvert réaliste et beau)

**Tu es l'agent 5 sur 7.** Tu possèdes : `games/libre/`, `assets/models/{roads,buildings,nature}/`, `assets/textures/`. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/BACKLOG.md` (section Libre), `docs/DESIGN.md` §4, `docs/CONTRACT.md`, `docs/LEGACY-V17.md`, `docs/PERFORMANCE.md`.

## But
Un jeu de **liberté totale** : monde ouvert, réaliste et beau (esprit GTA / Minecraft), où l'on se balade, on profite, on saute, on cherche des **petits easter eggs**. **Aucune police, aucun agent, pas de violence.** Noé : « tu te balades et c'est beau et tu profites ». Beauté et fluidité avant tout.

## Livrables
1. `games/libre/index.html` (copie de `games/_template/`), `game.js` (`defineGame`, `id: 'libre'`), `manifest.js`, organisation en systèmes (`world/`, `vegetation/`, `cities/`, `wildlife/`, `eggs/`, `camera/`…) chacun avec un `index.js`.
2. **Monde infini** : relief, biomes riches façon Minecraft (plaine, forêt, **bouleaux**, taïga, désert, savane, jungle, montagnes enneigées, plages, lacs/rivières) — **jamais d'arbres roses ou violets** ; routes (grandes routes avec lignes, chemins) ; généré par cellules via `createStreamer` (mission 3), construction étalée (`ctx.perf.schedule`), densités selon `ctx.perf.tier.density`. Porte et améliore `00-core.js`, `22-chunks.js`, `20-terrain-shader.js` (v17).
3. **Décor** : végétation instanciée (Kenney Nature Kit → GLB), rochers, eau animée simple, **villages et sites** (porte `23-structures.js`/`24-sites.js`), **villes** (porte `65-city.js` + `BIOME-VILLE.txt`, avec Kenney City Kit Roads/Suburban) — *les amis de Noé ont aimé les villes*. Tout ce qui est construit est solide. Faune **inoffensive** (animaux qui vivent, jamais de sang).
4. **Ciel et lumière** : utilise `createSky(ctx, { style: 'realistic', … })` (mission 3) avec un jour/nuit lent ; ambiance de **photo** : brume, lumière rasante, ombres propres.
5. **Conduite** : `createVehicle` (preset `'realistic'`, style `'lowpoly'`) avec choix de véhicule ; **marche arrière (S)** ; caméras intérieur / arrière / avant **sans aucune pause** au changement (préchauffage) ; **sauts** : rampes, tremplins, tremplins de vitesse ; dégâts **purement cosmétiques**, la voiture se répare toute seule (pas d'argent, pas de mort).
6. **À pied** (F) : marcher, courir, **sauter**, remonter en voiture ; un seul personnage (`createPerson`).
7. **Easter eggs** (système `eggs/`) : ≥ **25** cachés (lieux insolites, secrets sur les toits, cascades, grottes, monuments cachés, véhicules rares, clins d'œil à Route Infinie…), indice discret, journal des découvertes dans le menu pause (via `ui.modal`), **récompenses** cosmétiques (couleurs, véhicules) — pas d'argent. Sauvegarde : découvertes, position, réglages de journée.
8. **HUD `libre`** minimal + **mode photo** (touche dédiée : masque tout, caméra libre).
9. **Idée en attente** : **train** (voie ferrée + navette). *Les détails de design sont à re-discuter avec Noé : écris une demande au chef avant de t'y mettre.*
10. `AGENT.md` à jour (architecture du jeu, comment ajouter un biome/un easter egg), conso attendue, `LIVRAISON.md`.

## Dépend de
`core`, `ui`, `sky`, `render`, `vehicles`, `people`, `fx` — **stubs v0** présents ; code contre le contrat, et garde ton jeu fonctionnel avec les stubs *et* avec les versions finales.

## Entrées fournies (`inputs/`)
`kenney_nature-kit.zip`, `kenney_city-kit-roads.zip`, `kenney_city-kit-suburban_20.zip` (CC0 — convertis/choisis des GLB, n'embarque pas les milliers de fichiers inutiles : **choisis un sous-ensemble** soigné, ≈ 150 modèles max), `legacy-v17/` : `00-core.js`, `20-terrain-shader.js`, `22-chunks.js`, `23-structures.js`, `24-sites.js`, `65-city.js`, `BIOME-VILLE.txt`, `52-animals.js`, `21-models.js`, `31-tools.js`.

## Pièges
- Performance d'abord : instanciation, fusion, distance, LOD (`docs/PERFORMANCE.md`). Budget : ≤ 350 appels de rendu.
- Pas de police, pas d'arme, pas de sang. Pas de boutique.
- N'importe jamais un fichier interne d'un autre dossier. Aucune écriture hors de `games/libre/`, `assets/models/{roads,buildings,nature}/`, `assets/textures/`.

## Fini quand
`games/libre/index.html` démarre, on conduit/marche/saute dans un monde infini beau et fluide, jour/nuit, easter eggs découvrables, sauvegarde, pause ; ressources listées dans `SOURCES-ET-LICENCES.md`.
