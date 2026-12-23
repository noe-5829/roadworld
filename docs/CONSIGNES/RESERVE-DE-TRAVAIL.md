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
2. (Caisses larguées : passées à l'agent 12.)
3. Camions qui bougent comme tremplins ; citerne qui explose (tester).
4. Mêmes biomes que Chaos Road ; icônes ; objets lâchés avec R visibles.
5. Vitres cassées : éclats d'une même couleur (avec l'agent 8).
## Agent 4 — testeur
1. z-fighting, sol, sauts, nitro, sessions de 30 min sur les 3 jeux → `docs/TESTS.md`.
2. Une commande unique pour Noé sur Mac qui mesure et colle le résultat (remplace `mesure-m1.html`) ; teste aussi un profil « PC de bureautique » (CPU bridé).
3. Vérifier chaque livraison fusionnée (liste dans `docs/LIVRAISONS.md`) : captures, régressions.
4. Tester les menus de l'agent 10 à 1440×900 et 1280×720.
5. Parcourir une à une les demandes de `docs/NOE/DICTEES/` : faite, à moitié, pas faite, avec capture à l'appui, dans `docs/TESTS.md`.
6. Tester dans Firefox (le navigateur Zen de Noé) : les trois jeux démarrent et dessinent des images.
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

## Agent 10 — menus (suite)
1. Navigation au clavier et à la manette dans tous les menus ; Échap revient toujours en arrière.
2. Menus d'ouverture des trois jeux au même gabarit ; boutons Commandes et Réglages depuis l'accueil d'un jeu sans « Reprendre » ni « Quitter » hors sujet.
3. Messages en jeu (toasts) : jamais par-dessus le HUD ni l'un sur l'autre.
4. Liste des commandes par jeu : vraies touches, vérifiées une par une en jeu.
5. Écran de chargement commun, court et lisible, avec progression réelle.
## Agent 11 — accueil (suite)
1. Accueil parfait de 1280×720 à 2560×1440.
2. Transition vers un jeu sans écran noir ; retour à l'accueil sans rechargement visible.
3. Navigation manette et clavier.
4. Page « Crédits » (assets et licences), accessible depuis les réglages.
5. Hors connexion : progression en Mo, reprise après coupure, message clair si le navigateur n'a plus de place.
## Agent 12 — Arcade (suite)
1. Dix easter eggs différents, placés dans la ville, avec récompense.
2. Objets cassables : bornes, barrières, étals, avec débris.
3. Garage : raretés, aperçu 3D, déblocages progressifs.
4. À pied : entrer et sortir des véhicules sans blocage, animations.
5. Écran de fin de partie : score, record, rejouer en une touche.
## Agent 13 — Libre (suite)
1. Balades à faire : points de vue, photos, petites livraisons, sans chronomètre ni violence.
2. Carte plein écran avec destination au choix et guidage discret.
3. Mode photo confortable.
4. Stations-service et garages utiles (réparation, peinture).
5. Intérieur de la voiture : compteur et rétroviseurs lisibles.
## Agent 14 — police et Chaos Road (suite)
1. Arrestation à pied et prison, avec moyen de s'en sortir.
2. Comportement de la police : contourner les obstacles, ne pas apparaître sous les yeux du joueur.
3. Récompenses liées au niveau de recherche.
4. Chargement de Chaos Road ≤ 10 s : mesurer chaque étape, différer le reste.
5. Aucun objet flottant ni enfoncé sur 10 km de route, captures à l'appui.
## Agent 15 — rangement (suite)
1. Code mort : fichiers et fonctions jamais importés (liste pour le chef).
2. Un `README.md` public court, avec captures des trois jeux.
3. `tools/` : supprimer les outils périmés, documenter ceux qui restent en une ligne.
4. Licences : chaque asset livré a sa source.
5. Poids du téléchargement hors connexion : liste des 30 plus gros fichiers et quoi en faire.

Liste finie : tours de qualité (voir « Longue autonomie » dans `LIRE-EN-PREMIER.md`).
