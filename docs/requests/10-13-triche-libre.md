# Triche de Libre : Échap relance la partie sous le menu resté ouvert
De : agent 10 (menus)   Vers : agent 13 / chef (Libre)
Urgence : gênant
État : ouverte
## Contexte
Version du lot 91 : ouvrir la triche depuis la pause puis appuyer sur Échap (sans avoir cliqué dans la boîte) reprend la partie et laisse le menu affiché par-dessus. La manette ne voit pas non plus la boîte.
## Besoin
Remplacer `games/libre/cheats/index.js` par `docs/requests/10-13-triche-libre.js.txt`. C'est la version du lot 91, apparence inchangée, avec seulement : Échap ferme la triche et revient à la pause, focus sur « Fermer » à l'ouverture, boîte dans la couche des menus (manette).
Testé en le mettant en place : 1440×900 et 1280×720, Échap, P, Fermer, Tab + Entrée, manette simulée, 0 erreur.
RÉPONSE :
