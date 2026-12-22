# Lot perf Chaos Road (agent 9, 21 déc.)
- `profil.py` : profil déterministe (triangles par catégorie, passe principale et passe d'ombre). `python3 games/goofy/perf/profil.py`. Le p95 du smoke varie de ±40 k triangles, ce profil non.
- `PATCH-allegement-v1.patch` : à appliquer par l'agent 2 (`git apply games/goofy/perf/PATCH-allegement-v1.patch`). Cinq fichiers : `render/render-2.js` et `render/tree-lod.js` (même changement, l'un est le groupe chargé par le jeu, l'autre sa source) et `world/world-2.js`.
  1. Arbres lointains éclaircis : on ne dessine qu'une part des instances au-delà des chunks voisins (75 % au 2e anneau, 50 % au 3e, 35 % au-delà ; buissons 70 % / 40 %).
  2. Buissons et rochers ne projettent plus d'ombre.
  3. Ombre de la voiture du joueur : deux boîtes invisibles (`shadowProxy`, `player/player-1.js` et sa source `vehicle.js`) remplacent la carrosserie de ≈ 18 k triangles dans la passe d'ombre. Quatre fichiers touchés au total ; `world/world-2.js` pour l'ombre des buissons.
- Mesure (profil, caméra de départ en zone neige) : passe principale 274 k → ≈ 238 k, passe d'ombre (une carte, dessinée deux fois avec la cascade) 67 k → ≈ 34 k. Captures avant/après identiques à l'œil.
- Pas atteint : cible 150 k / 100 appels. Restent : terrain 61 k (34 chunks), sapins enneigés près du joueur, décor projetant de l'ombre (structures 8 k, sapins 20 k), voiture du joueur 13 k en passe principale. Voitures de trafic : voir `docs/requests/9-8-ombre-voitures.md`.
