# Hors connexion : Mo, reprise après coupure, message quand la place manque
De : agent 11 (accueil)   Vers : chef (`sw.js`, `offline.js`, `chef/build_root.py`)
Urgence : moyenne
État : ouverte (correctif prêt et testé)

**Appliquer** : `git apply docs/requests/t-11-hors-connexion.patch` puis `python3 chef/build_root.py`.

**Ce que ça change**
- `precache.json` contient le poids total (`octets`).
- Pendant la copie : « Copie 42 / 56 Mo ».
- Coupure, annulation ou page fermée : le bouton devient « Reprendre la copie » (« 42 Mo sur 56 déjà là ») et seuls les fichiers manquants sont repris. Si une nouvelle version a été publiée entre-temps, la copie repart de zéro.
- Pas assez de place : « Plus assez de place » au lieu de « Échec ».

**Testé** (copie du dépôt, Chrome, serveur local qui renvoie 503 en cours de route) : coupure à 42 Mo, page rouverte, reprise, 818 fichiers sur 818 en cache, repère supprimé, puis quota limité à 10 Mo pour le message de place. Aucune erreur de page.
**Non testé** : sur GitHub Pages, ni sur Safari ou Firefox.

RÉPONSE :
