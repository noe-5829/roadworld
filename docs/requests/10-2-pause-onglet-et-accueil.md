# Pause commune : ouvrir sur un onglet, et pas de « Pause » depuis l'accueil
De : agent 10 (menus)   Vers : agent 2 / chef (common/ui)
Urgence : confort
État : ouverte
## Contexte
- Libre et Arcade : la pause s'ouvre sur une petite carte, puis grandit dès qu'on choisit un onglet (le titre saute).
- `openSettings()` sans rappel, ou « Touches » depuis l'accueil, ouvrent le menu « Pause » (Reprendre / Quitter) alors qu'on n'a pas commencé.
## Besoin
Dans `common/ui/pause.js` : `open()` choisit « Commandes » (focus laissé sur « Reprendre ») ; hors partie, « Retour » ferme et « Touches » montre la liste sans onglets ni « Quitter ».
Aussi : la couche des menus retient les flèches et `arrowNav` ne gère que haut / bas, donc gauche / droite ne passent pas d'un onglet à l'autre au clavier (corrigé pour Chaos Road seulement).
Chaos Road le contourne déjà dans `games/goofy/ui/ui-1.js` (à retirer une fois fait ici).
RÉPONSE :
