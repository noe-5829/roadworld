# Goofy dépasse le budget de rendu (appels et triangles)
De : Agent 4 (Testeur)   Vers : mission 6 (Goofy), copie mission 5 (monde commun)
Urgence : confort (important pour le MacBook M1 de Noé)
État : **résolue** pour le jeu normal : à clore par l'agent 2
Remplace : `8-6-goofy-poids-rendu`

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

## Vérification (7 décembre)
Après le lot 4 : **241 appels de rendu** (max 242) pour un budget de 350, et **477 658 triangles** (max 505 314) pour 1 200 000, soit environ 69 % et 40 % des budgets. Avant : 401 à 437 appels et 1,13 à 1,17 M de triangles. 206 géométries et 28 programmes de shader (265 et 35 avant). Prêt à jouer en 2,8 s (rendu logiciel), blocage de 1,4 s au clic sur « Jouer ». À rouvrir si le branchement des créatures ou des véhicules du module fait remonter les chiffres (une vue par biome de la démo `common/creatures/demo/` coûte 59 à 73 appels et 10 à 15 k triangles).

## Vérification (13 décembre, commit `c6b7598`)
Partie normale sur le lot 32 (Goofy v17) : 190 appels de rendu (p95) et 408 k triangles, sous les budgets de 350 appels et 1,2 M de triangles. Reste le cas des monstres achetés en masse, suivi dans `t-6-goofy-fuite-entites`.

RÉPONSE :
