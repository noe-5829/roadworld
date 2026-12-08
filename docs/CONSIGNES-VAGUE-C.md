# Consignes — vague C (7 déc., soir)
Pour tous : lis `AGENTS.md` puis ton `AGENT.md`, reste dans ton dossier (`OWNERS.md`), teste avec captures, livre un zip + `LIVRAISON.md`. Demande aux autres via `docs/requests/`.

## Agent 1 — Libre : jeu extrêmement réaliste
Conduite réaliste (transfert de masse, suspension, adhérence selon sol : asphalte, herbe, neige, sable, boue), lumière et ombres soignées, phares et nuit, pluie et sol mouillé, végétation dense et variée, eau crédible, routes avec marquages et relief, caméra de qualité. Aucun compromis graphique, mais ≤ 10 s de chargement et budget `docs/PERFORMANCE.md` (M1). Tout est testé avec captures.

## Agent 2 — Goofy
1) Plus de boss qui apparaissent tout seuls (aucun boss sans déclencheur du joueur). 2) Remets la voiture rouge initiale. 3) Évolution de la voiture : au début une voiture verte moche, puis la rouge, puis, après beaucoup d'heures de jeu et d'améliorations, la jaune. 4) « Effacer la partie » remet aussi la voiture au départ, pas seulement l'argent. 5) Adopte `common/world/`, `common/creatures/`, `common/stunts/` si pas fait.

## Agent 3 — Arcade
Continue la copie fidèle de Smashy Road Wanted 2 : étoiles de recherche, hélicoptères, chars, missions, bris et destruction, parc de voitures. Fais tenir l'accueil à 800×450 (`8-7-arcade-hub-petite-fenetre`).

## Agent 4 — Testeur
Teste Libre (train décor, boutique B, créatures, cascades), Goofy (progression, reset), Arcade. Séance de 30 min par jeu : fuites mémoire, appels de rendu, temps de chargement. Hors connexion. Rapport `docs/TESTS.md`.

## Agent 5 — Relecteur
Relis lots 5 à 7 : créatures dans Libre, cascades, contrat 1.3.0, fichiers morts, sauvegardes (reset complet). Trie les 21 demandes ouvertes : lesquelles sont closes.

## Agent 6 — Noyau et interface
Grands accueils cohérents dans les trois jeux avec `createTitleScreen` (un accent par jeu), panneau Réglages et Commandes complets (`bindings` déclarés), « Effacer la partie » qui efface tout, y compris le véhicule (voir Goofy). Reprends les demandes `9-6-*`.

## Agent 7 — Créatures
Aucun monstre ne doit apparaître sans règle claire (chance au passage de biome, difficulté). Qualité des animations, instanciation pour le budget M1, faune d'ambiance (oiseaux, poissons) pour Libre.

## Agent 8 — Véhicules
Pas de freinage en l'air, rotation en l'air, rotor. Trois niveaux de look pour la voiture d'évolution de Goofy : verte moche, rouge, jaune (API `variant`/`tier`). Dégâts visibles.

## Agent 9 — Cascades
Réglage fin des sauts et tricks (Libre réaliste, Goofy fun), aide au placement de rampes, affichage argent/combo, tests de la démo.

## Agent « Interface et menus » (mission 2, `common/ui/` + `menu/`)
Les menus font une grande partie de l'expérience de jeu : ils doivent être **parfaits partout** (menu principal, accueils, pause, réglages, commandes, garage, boutique, fin de partie, messages d'erreur). Tu es libre d'être inventif, tant que la direction artistique (`docs/DESIGN.md`) est respectée : un accent par jeu (Libre vert, Goofy violet, Arcade jaune), pas de verre dépoli ni de dégradés néon, seulement des infos utiles. Fournis des composants prêts à l'emploi que les jeux n'ont qu'à brancher.


# Vague D (8 déc.) — décisions de Noé
- Voiture jaune de Goofy : après **5 heures** de jeu (et 8 améliorations).
- Libre : **réalisme d'abord** ; les paliers automatiques baissent seulement si c'est vraiment lent.
- Agents gardés tels quels : 4 Testeur, 8 Véhicules. Agents 5 et 9 changent de rôle (ci-dessous). Les autres : réalisme, graphismes, optimisation.

## Agent 2 — Goofy
Dans `games/goofy/economy/progress.js` : la voiture jaune demande 8 améliorations **et 5 heures** de jeu (au lieu de 2).

## Agent 5 (ex-Relecteur) → Mission 3 « Ciel et lumière » : `common/sky/`
Lis `common/sky/AGENT.md` et `docs/PERFORMANCE.md`. Objectif : ciel, soleil, ombres, brouillard, nuages, eau (reflets du ciel), pluie/neige, lever et coucher de soleil les plus beaux possible, pour Libre en premier puis Goofy. Pas de compromis graphique tant que le budget M1 est tenu. Demandes aux jeux via `docs/requests/`.

## Agent 9 (Cascades) → garde `common/stunts/`, prend aussi `common/render/` + `docs/PERFORMANCE.md`
Optimisation M1 : instanciation, fusion de maillages, LOD, chargement par morceaux, baisse de résolution adaptative, batterie. Mesure avec `tools/smoke.py` (appels, triangles), cible Libre max sans lag, Goofy ≤ 350 appels avec créatures. Propose aux jeux des correctifs via `docs/requests/`.

## Agent 6 (Noyau)
Chargement ≤ 10 s partout (mesure et optimise), robustesse des sauvegardes (export/import, effacer tout), plafond d'images, économie de batterie, gestion de la perte de contexte WebGL. Puis aide les agents interface/jeux sur les accueils.

## Agent 7 (Créatures)
Réalisme des animaux (marche, regard, fuite, troupeaux), faune d'ambiance de Libre (oiseaux, poissons, insectes), performance (instances, LOD).

## Agent 1 (Libre + monde)
Textures et matériaux plus réalistes (`assets/textures/`), villages vivants, panneaux, relief des routes, reflets dans l'eau avec l'Agent 5.

## Agent 1 — précision de Noé (8 déc., 9 h 46)
Libre garde son monde (celui de Goofy, dans `common/world/`). Objectif : **le pousser encore plus loin en beauté**, avec le coucher de soleil de la capture du chef (`?hour=18`) comme référence de qualité pour tous les moments de la journée et toutes les météos. Pas de reprise de l'aspect, de la conduite ou des menus de Goofy.

# Chargement ≤ 10 s — mesures de l'agent interface (8 déc.), serveur gzip, réseau lent 750 kb/s
Menu 2,7 s · Goofy 11,8 s (118 requêtes dont ~100 petits modules JS) · Libre 29,7 s et Arcade 27,5 s (70 .glb chargés avant de jouer, chacun redemande `colormap.png`). Rapide (1,6 Mb/s) : 1,3 / 6,2 / 14,7 / 13,7 s. Limite : serveur local bridé, pas GitHub Pages (HTTP/2 + CDN) ; ne vaut que pour la première visite (ensuite le cache hors connexion).

- Agent 6 (noyau) : le chargeur de modèles partage les textures identiques (une seule requête pour `colormap.png`), cache les modèles déjà chargés, expose un préchargement par priorité.
- Agents 1 et 3 (Libre, Arcade) : écran jouable d'abord ; charger seulement les modèles de la zone de départ, le reste en arrière-plan par zone après « Jouer ».
- Agent 2 (Goofy) : réduire les ~100 petits modules (regrouper les fichiers d'un même dossier en peu de modules, `modulepreload`), sans changer la structure des dossiers pour les autres.
- Agent interface : refaire la mesure après ces corrections.
