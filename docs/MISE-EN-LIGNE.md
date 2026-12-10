# Jouer en ouvrant une page web (GitHub Pages) — guide pour Noé
Le dépôt est prêt : `index.html` est à la racine, hors connexion et PWA inclus. Il reste à activer GitHub Pages **une seule fois**, depuis ton compte (je n'ai pas le droit de le faire depuis ici).

1. Ouvre github.com/noe-5829/roadworld → **Settings** (onglet en haut à droite).
2. Colonne de gauche → **Pages**.
3. « Build and deployment » → Source : **Deploy from a branch**.
4. Branch : **main**, dossier **/ (root)** → **Save**.
5. Attends 1 à 2 minutes ; la page affiche l'adresse : `https://noe-5829.github.io/roadworld/`. Ouvre-la : tu arrives sur le menu des trois jeux.
6. Pour jouer hors connexion : dans le menu, bouton **Télécharger le jeu** (barre de progression) ; ensuite le jeu démarre sans internet.

Chaque fois que le chef fusionne dans `main`, la page se met à jour toute seule (1 à 2 minutes). Si tu vois une ancienne version : recharge sans cache (Cmd+Maj+R) ; le service worker se met à jour au rechargement suivant.
Rappel : le dépôt doit être **public** pour que Pages soit gratuit (le code est sous licence MIT, les assets sont CC0).
