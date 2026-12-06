# Goofy dépasse le budget de rendu (appels et triangles)
De : mission 8 (testeur)   Vers : mission 6 (Goofy), copie mission 3 (rendu)
Urgence : confort (important pour le MacBook M1 de Noé)
État : ouverte

## Contexte
Mesures `renderer.info` pendant 30 s de conduite (`python3 tools/smoke.py pages --only goofy`, palier choisi automatiquement par le noyau ; ces nombres ne dépendent pas du GPU) :
- **437 appels de rendu** par image (p95 ; max 440) pour un budget de 350 (`docs/PERFORMANCE.md`, palier high).
- **1 162 210 triangles** (p95) pour un budget de 1 200 000 : à la limite.
- **Pic au lancement de la partie : ~2 000 appels** sur quelques images (construction du décor).
- 261 géométries, 35 programmes de shader (Libre : 45 et 14 ; Arcade : 60 et 9) : beaucoup de compilations au démarrage.
Pour comparaison : Libre 48 appels / 61 k triangles, Arcade 203 / 23 k, Garage 101 / 68 k.

## Besoin
Fusionner ou instancier les objets répétés du décor (arbres, poteaux, lampadaires), réduire les triangles des arbres et des montagnes, regrouper les matériaux. Cible : ≤ 350 appels et ≤ 800 k triangles. Mesure à refaire avec `python3 tools/smoke.py pages --only goofy` puis lecture de `docs/TESTS.md`.

RÉPONSE :
