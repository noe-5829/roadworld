# Livraison — Mission 12 · Cascades v1.1 (vague C)

Base : `main` au commit `e516cac` (fusion de la vague C) ; tâche de l'Agent 9 : « réglage fin des sauts et tricks (Libre réaliste, Goofy fun), aide au placement de rampes, affichage argent/combo, tests de la démo ». **Écrit : seulement `common/stunts/`.** L'API existante est inchangée (Libre l'utilise déjà et modifie `tracker.config.landing` à l'exécution : ces champs sont conservés).

## 1. Réglages fins (`config.js`)
Tableau complet dans `AGENT.md` § Tricks. L'idée :
- **Libre (réaliste)** : voiture lourde, rotation lente à s'établir (réactivité 7), tolérances serrées, combo +35 %, raté sévère (10 % des points gardés). Il faut ≈ 1,7 s en l'air pour un salto, 1,6 s pour un tonneau, 1,1 s pour une vrille 180° (+0,3 s de réaction du joueur). Argent inchangé (1 $ / 30 m, ≈ 0,6 $/m de saut) : un saut de 175 m rapporte 117 $.
- **Goofy (fun)** : rotation vive (réactivité 14), tolérances larges, combo +75 %, on pardonne presque tout (raté seulement au-delà de 100°, 60 % des points gardés), deux roues faciles (25–88°, 0,35 s). Un salto passe en ≈ 0,8 s en l'air.
- **Arcade** : entre les deux ; **tarifs de saut baissés** (0,8 $/m, exposant 1,05, tricks 0,25 $/pt) car 144 m rapportait 303 $, plus que Libre, à l'encontre du retour « un peu d'argent ».
`bailTilt` 80 / `perfectTilt` 10 / `perfectImpact` 8 restent les bases de Libre (il les relève avec les amortisseurs).
⚠ **Effet visible dans Libre** : la caisse y tourne maintenant plus lentement en l'air et les tricks y sont plus difficiles et moins payés. Agent 1 / Noé doivent le savoir et valider la sensation.

## 2. Aide au placement des rampes (`ramps.js`, `guide.js`, exportées par `index.js`)
- `planRamp({ speed, distance | airTime | trick(s) | slope, vehicle, config, length, landingRise })` : pente, hauteur, temps en l'air, distance, sommet, vitesse d'impact, **tricks possibles** (avec le temps de réaction du joueur), élan nécessaire, avertissements (pente plafonnée par la physique à vy 40 m/s, véhicule qui ne décolle pas, vitesse inaccessible…). `describePlan`, `trajectoryPoints`, `trickAirTime`, `runUpDistance`.
- `createRampGuide(ctx)` : repère 3D (trajectoire prévue, case d'atterrissage, contour de la rampe), lignes seulement.
- **Vérifié sur la vraie physique** : 24 sauts automatiques (8 scénarios × Libre/Goofy/Arcade) : distance mesurée à **1–4 %** de la prévision (au début l'écart était de 5 % : la traînée de l'air n'était pas modélisée, corrigé).
- Limite : la gravité de chaque physique est une **copie** de `physics.js` (arcade 30, realistic 24, goofy 32), à resynchroniser si l'Agent 8 les change.

## 3. Affichage de l'argent et du combo (`hud.js`, `stunts.css`)
Gain **estimé en vol** (« ≈ +$1 411 »), gain réel qui **monte** jusqu'à sa valeur à l'atterrissage, détail « saut $… · tricks $… », note « enchaîné ×0,7 » quand l'anti-bourrinage réduit le gain, **pastille de combo** (« Combo ×1,75 · +450 pts », rebondit à chaque palier, « Combo perdu » sur un raté), montants avec espaces (« 12 345 »), décimales avec virgule. Ajouts au tracker (sans allocation par image) : `tracker.state.estimate / trickPoints / combo / comboMult / farm`. Captures : `demo/screens/` (8).

## 4. Test de la démo (`demo/`)
Nouveautés de la démo : placement interactif (`+` / `−` hauteur de la rampe, `G` repère, `?view=side` profil), panneau « prévu / mesuré », `?panel=0`, antirebond des touches.
Ce qui a été fait (Chromium sans GPU, vrai module véhicules) :
- 8 scénarios automatiques × 3 jeux : tous produisent le résultat attendu (saut, deux roues, salto arrière/avant, combo salto + vrille, tonneau, vrille, raté) ; aucune erreur dans la console.
- **Au vrai clavier** (touches envoyées par le navigateur) : rien en l'air → atterrissage parfait ; S → salto ; D → tonneau ; Espace + D → vrille ; Z seul ne déclenche rien. En Libre le salto exige la grosse rampe et un maintien d'environ 2,4 s ; un tonneau tenu trop longtemps (1,4 tour) finit en raté, comme voulu.
- Vrai jeu **Libre** chargé (35 s) : HUD des cascades monté, aucune erreur.
- Coût mesuré sous Node : 0,5 µs par pas pour `air.update + tracker.update`, aucune croissance mémoire.
- `node tools/check-imports.mjs` : rien dans `common/stunts/`.
- Défauts trouvés et corrigés pendant ces tests : rampe qui changeait plusieurs fois par appui de touche à faible fréquence d'images (démo), planificateur trop optimiste de 5 % (traînée) et qui annonçait possibles des tricks irréalisables en Libre (temps de réaction).

## Pas vérifié
- Sensation de jeu avec de vraies mains sur le Mac de Noé, rendu sur vraie carte graphique (je n'ai testé que sans GPU, à ≈ 13 images/s).
- Goofy et Arcade n'utilisent pas encore `stunts` : leurs réglages n'ont été essayés que sur la démo. Montants de Goofy et d'Arcade : première passe.

## À faire par d'autres
- **Chef : régénérer le précache** (`python3 chef/build_root.py`). `index.js` importe maintenant `ramps.js` et `guide.js` qui ne sont pas encore dans `precache.json` (vérifié sur une copie : ce sont les deux seuls fichiers à ajouter, rien à retirer). Sans cela, `common/stunts/index.js` ne chargerait pas hors connexion.
- **Chef** : le § 10 quinquies du contrat peut mentionner `planRamp` / `createRampGuide` (hors événements, pas obligatoire).
- **Agent 8 (véhicules)** : toujours pas de rotation en l'air native ni de fin du freinage en l'air (demandes `12→4`) : `createAirControl` et `air.filter` restent nécessaires.
- **Agents 2 et 3** : brancher `createStuntTracker` (6 lignes dans `AGENT.md`) ; un éditeur de monde peut appeler `planRamp` pour placer les rampes.
