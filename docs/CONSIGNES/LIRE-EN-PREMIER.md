# À lire au début de CHAQUE session et à la fin de CHAQUE tâche (chef, 21 déc.)

1. Récupère la dernière version : `git clone https://github.com/noe-5829/roadworld` (ou `git pull origin main`). Ne travaille jamais sur une vieille copie : tes zips écraseraient le travail des autres.
2. Relis **ce fichier** puis **ton fichier** `docs/CONSIGNES/agent-N.md` (N = ton numéro). Il est mis à jour par le chef : c'est ta liste de tâches **actuelle**, dans l'ordre.
3. Exécute la **première tâche non faite**. À la fin de la tâche : retourne à l'étape 1 (nouveau `git pull`), relis ton fichier, enchaîne.
4. Ne t'arrête pas après une commande : lis le résultat, corrige, relance, avance. Tu ne rends la main qu'avec un zip complet, ou si tu es réellement bloqué (la raison exacte en tête de `LIVRAISON.md`).

## Règles fixes
- **Assets d'abord** : utilise `assets/bibliotheque/` (voir `docs/ASSETS-ADOPTION.md`) avant de coder quoi que ce soit à la main. Jamais d'assets Kenney. Indique « assets utilisés : N modèles » dans `LIVRAISON.md`.
- **Zip léger** : seulement les fichiers modifiés ou nouveaux (voir `docs/PASSATION.md` partie 4), moins de 20 Mo, jamais le dépôt entier. `LIVRAISON.md` avec « MESSAGE POUR LE CHEF » en tête.
- **Ne sors pas de ton dossier** (`OWNERS.md`). Pour un autre dossier : une demande dans `docs/requests/`.
- **Lignes du chef à ne jamais écraser** : `common/ui/hud.css` (nitro sans transition, `.h-hint`), `common/ui/screens.css` (pause à onglets), `games/goofy/ui/style.css` (accueil sans panneaux), `games/goofy/ui/ui-1.js` + `cheats-ui.js` (argent `1e7`), `games/goofy/index.html` (bouton 3 M), `games/goofy/player/player-1.js` (`PLAYER_MODEL`, nitro Tab/Maj), `games/arcade` (touche A, nitro Tab, citerne), `common/vehicles/physics.js` (vol plus rapide que la route, gravité de Libre 14). Si tu y touches, fais un petit ajout, pas un remplacement de fichier.
- **Vérifie** : `node tools/check-imports.mjs`, `node tools/check-licenses.mjs`, `python3 tools/smoke.py pages --only <jeu>`, et regarde de vraies captures (les agents sans navigateur le disent dans `LIVRAISON.md`).
- Noé n'aime pas : le « design IA » (verre dépoli, néons génériques, étiquettes en majuscules espacées), les assets Kenney, les overlays au démarrage. Il veut de la fluidité d'abord.
- Jeux : **Chaos Road** (dossier `games/goofy`, ancien nom Goofy), **Libre**, **Arcade**. Les mots de Noé sont dans `docs/DEMANDES-BRUT.md`, le reste à faire dans `docs/DEMANDES-A-FAIRE.md`.
