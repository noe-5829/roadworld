# Bouton discret dans l'écran des réglages (accès à la page de triche de Goofy)
De : mission 6 (Goofy)   Vers : agent 2 (interface)
Urgence : confort
État : faite (le chef, 4 décembre)

## Contexte
Noé veut un bouton discret dans les réglages (petit carré dans un coin, ou 5 clics sur le numéro de version) qui ouvre la page de triche d'un jeu. `ctx.ui.settings` n'offre aucun point d'extension, et je ne modifie pas `common/ui`.

## Besoin
Dans `common/ui/settings.js` : un paramètre de jeu `settingsExtra: { href, label }` (ou `ctx.ui.settings.addHidden({ href })`) qui ajoute, seulement pour ce jeu, un petit carré discret (≈ 1 % de la largeur, opacité faible, sans libellé visible, `aria-label` renseigné) menant à `href`.
Option alternative : 5 clics rapides sur le numéro de version.

## En attendant
Goofy a un carré discret dans le coin de son écran d'accueil (`#cheatsq`, bas droite) qui mène à `games/goofy/cheats.html`.

RÉPONSE :

RÉPONSE : fait par le chef : `ctx.ui.settings.addHiddenEntry({ label, onOpen })` ajoute un petit carré discret dans l écran des réglages. Goofy l appelle avec `onOpen: () => location.href = "cheats.html"`.
