# Goofy dépasse le budget de rendu (appels et triangles)
De : mission 8 (Testeur)   Vers : mission 6 (Goofy), copie mission 5 (monde commun)
Urgence : confort (important pour le MacBook M1 de Noé)
État : ouverte (mise à jour du 6 décembre de la demande du 5 décembre : défaut toujours présent)

## Contexte
`renderer.info` pendant 30 s de conduite (`python3 tools/smoke.py pages --only goofy`, commit `2f12862` ; ces nombres ne dépendent pas du GPU) :
- **409 appels de rendu** par image (p95 ; max 410) pour un budget de **350** (`docs/PERFORMANCE.md`, palier high). Mesures : 437 le 5 décembre, 401 et 409 le 6 décembre (variation d'une passe à l'autre, jamais sous 350).
- **1 150 386 triangles** (p95) pour un budget de 1 200 000 : à 96 % du plafond (1 162 210 le 5 décembre).
- 286 géométries, 35 programmes de shader (Libre : 38 et 12 ; Arcade : 125 et 13).
- Aucun modèle GLB chargé (le module véhicules n'est pas branché) : le poids vient du décor et des véhicules maison.
Pour comparaison, même passe : Libre 47 appels / 123 k triangles, Arcade 131 / 293 k, garage 104 / 74 k.
Le temps de chargement est correct (prêt à jouer en 3,3 s en rendu logiciel, blocage de 2,3 s au clic sur « Jouer »).

## Besoin
Fusionner ou instancier les objets répétés (arbres, poteaux, lampadaires), alléger les arbres et montagnes, regrouper les matériaux. Cible : ≤ 350 appels et ≤ 800 000 triangles, y compris après le branchement des véhicules du module. Mesure à refaire : `python3 tools/smoke.py pages --only goofy`, puis `docs/TESTS.md`.

RÉPONSE :
