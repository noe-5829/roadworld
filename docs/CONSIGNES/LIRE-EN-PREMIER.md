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
- Jeux : **Chaos Road** (dossier `games/goofy`, ancien nom Goofy), **Libre**, **Arcade**. Les mots de Noé sont dans `docs/NOE/DEMANDES-BRUT.md`, le reste à faire dans `docs/NOE/DEMANDES-A-FAIRE.md`.

## Règles ajoutées le 21 déc. (après-midi)
- **Nom du zip** : `agent-N_(ce-que-tu-as-fait-en-3-mots)_AAAA-MM-JJ_HHhMM.zip`, par exemple `agent-7_(pnj-communs-dinos)_2026-12-21_16h30.zip`. Jamais « LIVRAISON.zip » : Noé a des doublons et ne sait plus lequel est le plus récent.
- **Message pour Noé** : un seul gros bloc, bien visible, au début de ta dernière réponse, qu'il peut copier d'un coup (fait / pas fait / questions). Pas de messages éparpillés.
- **Pas de code inventé quand une ressource existe** : personnages, véhicules, objets viennent de `assets/bibliotheque` ou d'un modèle libre de droits ; on ne fait coder à l'IA que ce qui n'existe pas.
- **Le jeu doit tourner sur un PC de bureautique** (Windows 11 ordinaire), pas seulement sur un M1.
- **Les triches sont un outil de test** : la progression normale doit être assez agréable pour qu'on n'ait pas envie de tricher.
- **Quand ta liste est vide** : ouvre `docs/CONSIGNES/RESERVE-DE-TRAVAIL.md` et prends la première tâche non faite de ta section. Mentionne dans ton message le numéro de ta livraison (le chef les liste dans `docs/LIVRAISONS.md`).
- **`LIVRAISON.md` dans le zip** : il est pour le chef, pas pour Noé (Noé ne le lit pas). Mets-y tous les détails techniques. Ton message à Noé reste court : fait / pas fait / questions, en quelques lignes.
- **Ordinateur uniquement** (Mac et PC ordinaire) : pas de version téléphone.

## Longue autonomie (23 déc.) — prime sur ce qui précède
Noé te lance pour très longtemps et ne répondra pas en route.
- **Aucune question en cours de route.** Prends le choix le plus raisonnable, note-le dans `LIVRAISON.md` (« choix faits ») et continue.
- **Enchaîne** : ta liste, puis ta section de `RESERVE-DE-TRAVAIL.md`. Une tâche bloquée : note pourquoi, passe à la suivante.
- **Un zip après chaque tâche finie**, **cumulatif** (tout ce que tu as modifié depuis le début) : Noé n'a besoin que du dernier. Donne-le, puis continue sans attendre.
- Avant un `git pull`, fais un commit local puis `git pull --rebase`, pour ne rien perdre.
- **Quand tout est fait**, recommence des tours de qualité dans ton périmètre : jouer 10 minutes avec captures, lister les défauts, corriger les plus visibles, mesurer la fluidité, livrer.
