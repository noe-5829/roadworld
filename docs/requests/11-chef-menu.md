# Chef : menu, favicon et bouton hors connexion (suite de l'issue agent-interface-menus)
De : mission 2 (Interface et menus)   Vers : chef
Urgence : moyenne
État : résolue (9 déc., chef : index.html racine régénéré, PNG et ICO régénérés)

1. **Page racine** : relancer `python3 menu/make_racine.py` et copier `menu/index-racine.html` vers `index.html` (menu.css, menu.js et icon/ restent dans menu/). Le bouton « Télécharger pour jouer hors connexion » n'apparaît que sur la page racine : `offline.js` enregistre `sw.js` par un chemin relatif.
2. **Favicon** : `menu/icon/favicon.svg` est à jour (R jaune plein sur fond bleu). Les PNG et l'ICO (`icon-16/32/180/192/512`, `favicon.ico`) sont encore les anciens : les régénérer avec `menu/icon/make_icon.py`.
3. **Pages des jeux** : les liens vers `menu/icon/favicon.svg` restent valables.

RÉPONSE :
