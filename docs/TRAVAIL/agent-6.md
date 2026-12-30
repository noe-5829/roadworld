
## Message du chef (11 déc. soir)
Lot 1 fusionné pour `common/ui` seulement. `games/goofy/` est revenu à la v17 sur `main` : refais sur cette base le masquage des panneaux d'aide/boutique et le branchement `shop/shop.js` (pars de `main`).

## Message du chef (lot 27)
Bug de jauge corrigé par le chef dans `common/ui/hud.css` : pas de `transition` sur les barres du HUD (valeur posée à chaque image). Garde cette ligne.

## Message du chef (14 déc.)
Lot 4 fusionné. Ton `games/goofy/ui/style.css` avait écrasé mes lignes d'accueil (plus de volet Commandes ni de carte Progression) : réappliquées par le chef à la fin du fichier, **garde-les**. Reclone `main` avant ta prochaine livraison.

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 6 »). Utilise les assets de la bibliothèque.

## Rappel du chef, 15 déc. : tes livraisons écrasent mes lignes
Ton lot 5 a effacé quatre ajouts du chef (je les ai remis). **Avant de livrer, reclone `main` et reporte tes changements dessus** ; ne copie pas tes anciens fichiers complets. Lignes à garder : `common/ui/screens.css` (pause à onglets), `common/ui/hud.css` (nitro sans transition, bandeau `.h-hint`), `games/goofy/ui/style.css` (accueil sans panneaux), `games/goofy/ui/ui-1.js` et `cheats-ui.js` (argent jusqu'à `1e7`), `games/goofy/index.html` (bouton 3 M).

## Passation (29 déc., projet en pause)

**Fait**
- Tâche 1, fiche voiture commune : `common/ui/vehicle-sheet.js`, utilisée par la boutique de Chaos Road et le garage d'Arcade (`garage.js`). Libre : par patch.
- Tâche 2, manette dans les menus : `padnav.js` (A, B, accueil / garage K / triches de Chaos Road), zones du garage à carrousel, flèches des menus à onglets (`dom.js`), « Retour » des réglages du titre (`index.js`).

**Pas fini**
- Tâche 3 (réglages de 1024×640 à 1920×1080 : rien de coupé, au menu, au titre et en pause) : pas commencée en tant que telle.
- Manette non parcourue : fenêtres de confirmation, écrans de fin de partie, panneau de triche (`#cheats`), changement de touches, carte et journal de Libre. Jamais essayée avec une vraie manette.
- Le bouton « Touches » des réglages ouverts depuis un écran-titre ouvre encore le menu Pause (vu à la lecture du code, non corrigé).

**Trois patchs à appliquer par le chef (hors de mon dossier)**, dans `docs/requests/` :
- `6-manette-start-pause.patch` (`common/core/input.js`) : **le plus important**. Sans lui, Start ne peut pas mettre en pause : le menu s'ouvre et se referme à l'image suivante, dans les trois jeux.
- `6-libre-fiche-voiture.patch` : la fiche dans le garage de Libre.
- `6-arcade-scene-apres-achat.patch` : la scène du garage d'Arcade montrait une autre voiture après un achat.

Aucun travail inachevé ne casse le jeu : pas de `docs/reprise/agent-6.patch`.

**Prochaine étape** : appliquer les trois patchs, puis la tâche 3. Test rapide de l'interface : `python3 docs/requests/6-test-interface.py`.
Pour un parcours manette automatique : simuler `navigator.getGamepads` avec `mapping: 'standard'`, envoyer `gamepadconnected` **après** le démarrage du jeu, et rendre les appels `draw*` de WebGL vides (sinon moins d'une image par seconde dans un navigateur sans carte graphique).
