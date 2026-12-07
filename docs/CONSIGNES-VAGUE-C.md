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
