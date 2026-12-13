# Livraison — Agent 9, lot 6 (touches de tricks lisibles)

Base : `main` au commit `c6b7598`. Écrit : `common/stunts/` uniquement (`hud.js`, `stunts.css`, `AGENT.md`, 4 captures de la démo).

## MESSAGE POUR LE CHEF

**Fait**
- **Touches de tricks lisibles** (fiche, point « moto et backflips ») : l'affichage des cascades montre maintenant, **pendant le vol**, un rappel en quatre lignes : `S` salto arrière · `Espace+Z` salto avant · `Q/D` tonneau · `Espace+Q/D` vrille. Il s'affiche pour les **8 premiers sauts de la session**, puis disparaît (`hints: 'learn'`, par défaut) ; `hints: 'always'` ou `false` pour changer ; `keys: { back, front, roll, spin }` pour donner les vraies touches d'un jeu. Libre et Goofy l'utilisent déjà sans rien changer (ils appellent `createStuntHud(ctx, tracker)`), donc **ils le montrent dès la prochaine fusion**. Capture vue : `common/stunts/demo/screens/01-goofy-combo-en-vol.png` (le rappel est le petit encadré noir sous le combo).
- Contrôles : `check-imports` OK, `check-licenses` OK (694 fichiers), `smoke.py` Libre 0 erreur (52 appels / 90 k triangles) et Goofy 0 erreur.
- Captures de la démo des cascades regénérées (01, 06, 07, 08) pour montrer la même interface.

**Pas fait**
- **« Moto »** : je n'ai rien fait de spécifique : les commandes de tricks sont les mêmes pour tout véhicule ; si Goofy a une moto avec d'autres touches ou d'autres cascades (wheelie), il me faut la liste de ce que l'Agent 8 prévoit.
- **GRAVITY de Libre à 14** : `physics.js` a toujours `realistic.gravity = 24` ; l'Agent 8 n'a pas livré, donc je n'ai pas touché `ramps.js` (16) ni le tableau de `AGENT.md`.
- Pop-in, apparition douce, z-fighting : voir le lot 5 (pas de correctif sans mesure sur le Mac de Noé).
- Arcade n'utilise pas encore les cascades ; Goofy ne montre pas les touches de tricks dans **son** panneau d'aide (fichier de l'Agent 2/3) : le rappel en vol de mon affichage y supplée.

**Correction de mes lots précédents sur les appels de rendu de Goofy.** J'avais écrit « Goofy 83 appels » (lot 4) : ce chiffre venait d'une mesure où le monde n'était pas entièrement construit (rendu sans GPU très lent). Sur cette mesure-ci, `smoke.py` donne **Goofy 213 appels / 411 k triangles** (budget 350 / 1,2 M : toujours tenu). Les mesures de Goofy sans GPU varient de 82 à 213 selon l'avancement du chargement du monde : **seule une mesure sur le Mac de Noé est fiable** (`common/render/demo/mesure-m1.html`).

**Bloquant** : rien. **Décisions du chef** : celles du lot 4 restent ouvertes (assemblage de Goofy en un fichier ; compression des `.glb`).
