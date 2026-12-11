# Livraison 19 — Libre : train refait avec le Train Pack

Fichier changé : `games/libre/trains/index.js`.
- Les boîtes colorées sont remplacées par les vrais modèles du Train Pack (Quaternius, CC0) : train à vapeur + tender + wagons voyageurs, train de fret (wagons variés), ou TGV. Composition fixe pour un tronçon donné (ne change plus de couleur).
- Le train roule dans UN seul sens par tronçon (fixe), locomotive devant, ne repart plus en arrière. Il traverse le tronçon, disparaît hors de vue 25 s, puis repart du même bout. Horaire = horloge du jeu (pas d'état à sauvegarder).
- Modèles chargés en arrière-plan après « Jouer » (≈ 5 Mo, 12 fichiers) : pas de train avant la fin du chargement, aucun ralentissement du départ.
- Collision voiture ↔ train conservée (même boîtes, calées sur la longueur réelle des wagons). Voie inchangée.

Testé (Chromium logiciel, ~3 i/s) : train vu de loin, loco devant, sens constant ; 0 erreur ; `check-imports` OK. Non mesuré sur un vrai M1. Pas encore fait : gros plan du train sous tous les angles, voie avec les modèles de rails.

## MESSAGE POUR LE CHEF
- Seul fichier touché : `games/libre/trains/index.js`. Modèles `assets/bibliotheque/train/*.glb` à garder dans la version hors connexion (chemins écrits en clair dans le fichier).
- Suite possible : rails avec `RailwayTrack_Straight`, panneaux/passages, puis biomes avec les packs nature.
