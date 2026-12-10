# Consignes — vague D (9 déc., soir) — nouveau chef
Noé m'a donné carte blanche sur l'ordre et sur les détails (« tu te démerdes »). Le chef avance seul, sans s'arrêter, et pose ses questions dans le chat. Tout ce que Noé a demandé est déjà dans `BACKLOG.md`, `RETOURS-*.md`, `docs/TRAVAIL/agent-*.md` et `CHECKLIST-NOE.md` ; cette vague fixe **l'ordre** et les **décisions prises**.

## Décisions prises par le chef (Noé a délégué)
1. **Gravité des sauts** : Libre (`realistic`) passe de **24 à 16** (≈ 70 % des collines décollent dès ~110 km/h, rampes plus longues d'environ 50 %). Arcade (30) et Goofy (32) **ne changent pas** : Noé aime déjà leurs sauts. L'agent 8 applique `common/stunts/demo/patches/loi-de-vol-physics.patch` **et** met `realistic.gravity = 16` dans `common/vehicles/physics.js` ; l'agent 9 resynchronise `GRAVITY` dans `common/stunts/ramps.js`. Si Libre devient « flottant », la valeur se règle (14 à 18) sans autre changement.
2. **Étoiles de police** : on les garde (Goofy 0–5, Arcade 0–6). Ce sont de **vraies étoiles** : étoile pleine à 5 branches (SVG), jaune quand elle est acquise, **contour vide** sinon, clignotement quand la police cherche. Plus aucun carré bleu/rouge. Un seul composant, `common/ui` (agent 6), utilisé par Goofy et Arcade ; Libre n'en a pas.
3. **Livraisons (zips)** : le gestionnaire local « Noé Project Manager » **supprime automatiquement chaque zip après 72 h**. Voir « Message à tous les agents » ci-dessous et `AGENTS.md`.
4. **Noé Project Manager** : le JSON de création est validé, voir `chef/project.json`.

## Ordre de priorité (le plus évident d'abord)
1. **Bugs qui cassent le jeu** : on traverse le sol (ville de Goofy, Libre), collé au sol dans une pente en virage, nitro de Goofy qui ne descend pas. → agent 8 (loi de vol + gravité), agent 2 (ville, nitro), agent 4 (vérifie).
2. **Goofy, nettoyage** : plus aucun brain rot ni boss automatique, billets sur la route discrets, Léviathan → Bolide X (fin de partie seulement), Échap = menu unique avec onglet Boutique, vraies étoiles, HUD vie/nitro, remorquage proportionnel. → agents 2, 6.
3. **Goofy, contenu** : armes (mitrailleuse, lance-roquettes, lames/pointes, canon amélioré), boutique façon garage (véhicules, équipements, avant/après), monstres par biome + araignée, gore réaliste, trafic plus beau, voiture jaune après 5 h. → agents 2, 7, 8.
4. **Libre** : vol, A avance, Tab boost, boutique sous Échap (aéroglisseur, roues neige, réparation), animaux tuables, traces de drift, lune et nuits, biomes. → agents 1, 5, 9.
5. **Arcade** : accueil 800×450, boutons de couleurs distinctes, copie fidèle (sol, collisions, camions tremplins, étoiles, carte, boosts, police qui arrête). → agent 3.
6. **Chargement ≤ 10 s** (12 s en bridé aujourd'hui) et optimisation M1 (sans rien retirer). → agents 1, 2, 3, 9.
7. **Plus tard** : assets à ranger, train, passerelles entre jeux, son (tout dernier).

## Message à tous les agents (à coller tel quel)
> **Nouvelle règle (9 déc.)** : le gestionnaire local « Noé Project Manager » **supprime automatiquement ton zip 72 heures après sa réception**. Donc : (1) ne compte jamais sur un ancien zip : tout ce qui doit durer est dans le dépôt GitHub (`main`) ou dans le `LIVRAISON.md` ; (2) chaque zip est **complet et autonome** (dossier entier + `LIVRAISON.md`), jamais un « patch » qui suppose le zip précédent ; (3) ne renvoie pas de référence du genre « voir mon zip de lundi » ; (4) garde ta propre copie de travail. Reclone le dépôt avant chaque étape : `main` est la source de vérité. Rappel : `## MESSAGE POUR LE CHEF` en première section de `LIVRAISON.md`.

## Consignes ciblées
- **Agent 8** : applique `loi-de-vol-physics.patch` + `realistic.gravity = 16` (décision 1). Puis les points de `agent-8-vehicules.md`.
- **Agent 9** : resynchronise `GRAVITY` (`ramps.js`, tableau de `AGENT.md`) ; vérifie avec `banc.mjs gravite` que Libre décolle comme prévu. Le correctif créatures (`creatures-pieces-rigides.patch`) est à appliquer par l'agent 7 (`render` figure déjà dans ses dépendances, `OWNERS.md`).
- **Agent 6** : composant `createStars` (décision 2) avec démo ; nitro de Goofy (aide l'agent 2).
- **Agent 2** : commence par le point 1 puis 2 de `agent-2-goofy.md` ; ne livre pas tout d'un coup.
- **Agent 4 (testeur)** : captures ciblées sur le sol traversé en ville et la gravité de Libre après l'agent 8.

## Packs d'assets : qui les utilise (triés le 10 déc. : bibliothèque `assets/bibliotheque/`, catalogue dans `assets/bibliotheque/README.md`)
Tout est dans le dépôt ; **seuls les modèles dont le chemin complet `assets/bibliotheque/<dossier>/<x>.glb` apparaît dans le code partent hors connexion** (ou une ligne dans `assets/bibliotheque/utilises.txt`). Écris toujours le chemin en entier dans le code.
| Dossier de la bibliothèque (Quaternius, CC0) | Utilisateur | Pour quoi |
|---|---|---|
| `animaux-animes/` (12 animaux ANIMÉS : vache, taureau, cerf, chevaux, âne, renard, loup, husky, shiba, alpaga) | Agent 7 | animaux de Libre et Goofy, vrais squelettes et animations (Idle, Walk, Gallop, Attack, Death…) |
| `dinosaures-statiques/` (6), `animaux-ferme-statiques/` (7) | Agent 7 | monstres de biome de Goofy, animaux de ferme : **immobiles** pour l'instant (animations dans les FBX, non convertis) ; anime-les par code (balancement, pattes) en attendant |
| `ferme-batiments/` (13), `village-medieval/` (44) | Agent 1 | fermes, villages, maisons par biome |
| `nature-ultimate/` (150), `nature-simple/` (13), `arbres-stylises/` (45, teintés) | Agent 1 | arbres, rochers, plantes, forêt de bouleaux, taïga, arbres morts |
| `train/` (14 : locomotive, wagons, TGV, fret, rails) | Agent 1 | train décor de Libre |
| Realistic Car Pack : `assets/models/vehicles-quaternius/` | Agent 8 | trafic, voitures achetables |
| `transports/` (12 : bus, bus scolaire, taxi, ambulance, tram, vélos, feux, panneaux, cône ; couleurs choisies par nom de matériau) | Agent 8 | trafic de ville (bus, ambulance), Goofy et Libre |
| Kenney | personne | Noé n'aime pas Kenney |
**Tant qu'un modèle de la bibliothèque convient, ne code pas à la main un modèle équivalent.**

## Répartition équitable du 9 déc. soir (Noé : agent 2 surchargé, agents 1, 3, 9 presque libres)
Principe : on découpe `games/goofy/` par sous-dossier (voir `OWNERS.md`), chacun reçoit sa part dans son fichier `docs/TRAVAIL/agent-N.md`, section « Vague D ». L'agent 2 garde le cœur (boucle, progression, touches, sauvegarde) et **n'a plus à toucher** au monde, aux monstres, aux armes, à la police, à l'interface ni au rendu de Goofy.
| Agent | Garde | Reçoit en plus |
|---|---|---|
| 1 | Libre | adopter `common/world/` dans Goofy (`games/goofy/world/` : sol traversé en ville, villes, maisons par biome, montagnes) ; tous les packs nature/bâtiments/train |
| 2 | cœur de Goofy | touches dans `bindings` (débloque l'accueil), nitro, Léviathan → Bolide X, brain rot, billets |
| 3 | Arcade | police de Goofy (`games/goofy/police/`) : étoiles, poursuite, policiers à tuer, arrestation évitée |
| 4 | tests | tests ciblés sur les nouveaux dossiers (voir sa fiche) |
| 5 | ciel | ciel commun dans Goofy (`games/goofy/sky/`), nuit des villes et phares |
| 6 | noyau et interface | interface de Goofy (`games/goofy/ui/`, boutique `shop/`, triche), étoiles, HUD |
| 7 | créatures | monstres, boss, araignée, gore de Goofy (`animals/`, `bosses/`, `gabriel/`), dinosaures et animaux de ferme |
| 8 | véhicules | armes de Goofy (`cannon/`), trafic, piétons, personnage à pied (`traffic/`, `people/`, `foot/`) |
| 9 | cascades et rendu | rendu de Goofy (`render/`, `fx/`) : appels, chargement ≤ 10 s, pop-in, z-fighting ; moto et backflips |

## Réserve de travail (si ta liste est vide : prends dans cette liste, dans l'ordre, sans attendre le chef)
- **Agent 1** : eau jolie (pas besoin de réalisme), vue modifiable (hauteur/distance), maisons typiques par biome dans Goofy, montagnes plus escarpées, palmiers droits et dunes.
- **Agent 3** : assets Smashy-like (arbres, voitures, effets) en voxel, carte ouvrable, bus dans la circulation, missions secondaires.
- **Agent 4** : confirmer les traces de drift de Libre ; mesurer le chargement des trois jeux en réseau lent après chaque fusion ; vérifier que les packs de `assets/bibliotheque/` utilisés sont bien dans `precache.json`.
- **Agent 5** : nuit des villes de Goofy, brume lointaine par biome (cache le pop-in), orange du coucher de soleil conservé, ombres plus fines.
- **Agent 6** : « Réinitialiser » efface TOUT, import/export de sauvegarde, Réglages ouverts depuis le jeu (Retour et Reprendre), commandes modifiables, menu voiture détruite.
- **Agent 7** : marche des quatre pattes alternée, animaux plus faciles à tuer, séparation des monstres qui se confondent, araignée géante.
- **Agent 8** : préréglage `explore` pour Libre, voiture de départ vieille et stylée, moto, camions (en code), roues neige/aéroglisseur.
- **Agent 9** : pop-in et z-fighting, mesure M1 réelle (page `mesure-m1.html`), traces et particules plus légères.

