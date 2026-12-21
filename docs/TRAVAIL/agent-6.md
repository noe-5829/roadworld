
## Message du chef (11 déc. soir)
Lot 1 fusionné pour `common/ui` seulement. `games/goofy/` est revenu à la v17 sur `main` : refais sur cette base le masquage des panneaux d'aide/boutique et le branchement `shop/shop.js` (pars de `main`).

## Message du chef (lot 27)
Bug de jauge corrigé par le chef dans `common/ui/hud.css` : pas de `transition` sur les barres du HUD (valeur posée à chaque image). Garde cette ligne.

## Message du chef (14 déc.)
Lot 4 fusionné. Ton `games/goofy/ui/style.css` avait écrasé mes lignes d'accueil (plus de volet Commandes ni de carte Progression) : réappliquées par le chef à la fin du fichier, **garde-les**. Reclone `main` avant ta prochaine livraison.

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 6 »). Utilise les assets de la bibliothèque.

## Rappel du chef, 15 déc. : tes livraisons écrasent mes lignes
Ton lot 5 a effacé quatre ajouts du chef (je les ai remis). **Avant de livrer, reclone `main` et reporte tes changements dessus** ; ne copie pas tes anciens fichiers complets. Lignes à garder : `common/ui/screens.css` (pause à onglets), `common/ui/hud.css` (nitro sans transition, bandeau `.h-hint`), `games/goofy/ui/style.css` (accueil sans panneaux), `games/goofy/ui/ui-1.js` et `cheats-ui.js` (argent jusqu'à `1e7`), `games/goofy/index.html` (bouton 3 M).
