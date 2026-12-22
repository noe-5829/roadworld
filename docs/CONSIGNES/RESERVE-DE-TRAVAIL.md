# Réserve de travail (21 déc.)
Règle : quand ta liste de `agent-N.md` est finie, prends ici la première tâche non faite de ta section, et note-la « faite » dans ton bloc de message. Tu ne rends jamais la main faute de travail. Chaque tâche : captures avant/après, 0 erreur, poids mesuré.

## Agent 1 — monde commun
1. Largeur des routes réaliste et marquages continus ; raccords de carrefours propres.
2. Les villes qui chargent mal : apparition progressive, pas de pop-in.
3. Cailloux et souches qui flottent : les poser au sol (hauteur du terrain sous chaque pied).
4. Ponts et tunnels : étude puis première version (voir `docs/NOE/QUESTIONS.md`, le terrain bloque).
5. Panneaux, fumée de cheminée, passants dans les villages (modèles de la bibliothèque).
6. Train de Libre : navette automatique sur rail de ville ou boucle, sans passage à travers les routes.
7. Libre ≤ 150 000 triangles : LOD, instanciation.
## Agent 2 — cœur de Chaos Road
1. Les « villes » (pas les vies) : vérifier le chargement des villes sur la v17.
2. Passer les passants à la foule instanciée (`createCrowd`) sans casser écrasement/gore.
3. Progression : équilibrer gains, prix et déblocages pour qu'on n'ait pas envie de tricher.
4. Sauvegarde : migration propre, sans compte.
5. Vitesse de vol/route : réglages fins (déjà 135 km/h route, 344 en vol).
## Agent 3 — Arcade
1. Policiers qui sortent de la voiture et arrêtent le joueur (puis prison) ; escalade blanche/bleue → SWAT → BRI → armée → aliens.
2. Caisses larguées : jamais sur les toits des maisons, seulement routes et surfaces roulables.
3. Camions qui bougent comme tremplins ; citerne qui explose (tester).
4. Mêmes biomes que Chaos Road ; icônes ; objets lâchés avec R visibles.
5. Vitres cassées : éclats d'une même couleur (avec l'agent 8).
## Agent 4 — testeur
1. z-fighting, sol, sauts, nitro, sessions de 30 min sur les 3 jeux → `docs/TESTS.md`.
2. Une commande unique pour Noé sur Mac qui mesure et colle le résultat (remplace `mesure-m1.html`) ; teste aussi un profil « PC de bureautique » (CPU bridé).
3. Vérifier chaque livraison fusionnée (liste dans `docs/LIVRAISONS.md`) : captures, régressions.
4. Tester les menus de l'agent 10 à 1440×900, 1280×720, téléphone.
## Agent 5 — ciel, météo, lumière
1. Horizon lointain (« distant horizons ») : montagnes en basse résolution au loin, plus de mer à tort quand on vole.
2. Soleil, ombres, ciel parfaits ; transitions jour/nuit/aube.
3. Brume et pop-in des chunks (`5-9-brume-pop-in.md`).
4. Eau : reflets sans clignotement.
## Agent 6 — interface de Chaos Road
1. Raretés dans le garage (commun → légendaire, couleurs type Smashy Road) : tester et peaufiner.
2. HUD : compteur centré, étoiles, aides courtes.
3. Boutique et garage : même style que le reste, scroll visible (avec l'agent 10).
## Agent 7 — créatures
1. Captures d'orientation des animaux de ferme et dinosaures (avec un navigateur ; sinon agent 4).
2. Marche à pattes alternées pour les animaux de ferme.
3. LOD des dinosaures (PC de bureautique).
4. Boss et monstres de biome qui contournent les obstacles.
5. Araignée géante + un monstre par biome (Chaos Road).
## Agent 8 — véhicules
1. Boost de l'hélicoptère ; supprimer `crest` ; armes.
2. Vitres cassées : éclats d'une seule teinte.
3. Véhicules légers (LOD) et pas de modèles inventés : bibliothèque d'abord.
4. Libre : dégâts visibles, éjection si la voiture est cassée, soin et réparation ; pédale dosable (appui progressif), Tab = boost.
## Agent 9 — rendu et performance
1. Chaos Road ≤ 150 000 triangles, ≤ 100 appels.
2. Compression des `.glb` : le décodeur est branché, reste à compresser sans casser les UV (voir `docs/PERFORMANCE.md`, « état au 22 déc. ») ; trier et supprimer les assets inutiles (liste `tools/assets-usage.mjs`).
3. Chargement ≤ 10 s ; profil PC de bureautique.
4. Synthétiser les vieux `.md` de `docs/` (ARCHITECTURE, CONTRACT, DESIGN, PERFORMANCE…) en peu de fichiers à jour ; supprimer les obsolètes.
## Agent 10 — menus
Voir la mission dans `agent-10.md`. Ensuite : cheats « tout débloquer », météo dans les triches, menu triches aussi dans Libre.
## Agent 12 — Arcade renfort / Agent 13 — Libre renfort / Agent 14 — police
Voir leurs fichiers ; si fini : Agent 12 écrit les easter eggs d'Arcade ; Agent 13 fait l'éjection et la réparation dans Libre avec l'agent 8 ; Agent 14 fait les LOD des véhicules de Chaos Road.
