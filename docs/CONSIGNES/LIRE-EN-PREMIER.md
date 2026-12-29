# PROJET EN PAUSE (29 déc.)
Ne commence **aucune nouvelle tâche**. Termine proprement celle en cours, puis :
1. À la fin de `docs/TRAVAIL/agent-N.md`, ajoute « Passation » : fait, pas fini, prochaine étape.
2. Travail inachevé qui casserait le jeu : ne le mets pas dans les fichiers du jeu, mets-le en patch dans `docs/reprise/agent-N.patch` et explique-le dans la passation.
3. Livre un dernier zip complet (voir « Le zip »), puis arrête-toi.

# À lire au début de CHAQUE session et à la fin de CHAQUE tâche (chef, 21 déc.)

1. Récupère la dernière version : `git clone https://github.com/noe-5829/roadworld` (ou `git pull origin main`). Ne travaille jamais sur une vieille copie : tes zips écraseraient le travail des autres.
2. Relis **ce fichier** puis **ton fichier** `docs/CONSIGNES/agent-N.md` (N = ton numéro). Il est mis à jour par le chef : c'est ta liste de tâches **actuelle**, dans l'ordre.
3. Exécute la **première tâche non faite**. À la fin de la tâche : retourne à l'étape 1 (nouveau `git pull`), relis ton fichier, enchaîne.
4. Ne t'arrête pas après une commande : lis le résultat, corrige, relance, avance. Tu ne rends la main qu'avec un zip complet (voir « Le zip » ci-dessous).

## Règles fixes
- **Assets d'abord** : utilise `assets/bibliotheque/` (voir `docs/ASSETS-ADOPTION.md`) avant de coder quoi que ce soit à la main. Jamais d'assets Kenney. Indique « assets utilisés : N modèles » dans `LIVRAISON.md`.
- **Ne sors pas de ton dossier** (`OWNERS.md`). Pour un autre dossier : une demande dans `docs/requests/`.
- **Lignes du chef à ne jamais écraser** : `common/ui/hud.css` (nitro sans transition, `.h-hint`), `common/ui/screens.css` (pause à onglets), `games/goofy/ui/style.css` (accueil sans panneaux), `games/goofy/ui/ui-1.js` + `cheats-ui.js` (argent `1e7`), `games/goofy/index.html` (bouton 3 M), `games/goofy/player/player-1.js` (`PLAYER_MODEL`, nitro Tab/Maj), `games/arcade` (touche A, nitro Tab, citerne), `common/vehicles/physics.js` (vol plus rapide que la route, gravité de Libre 14). Si tu y touches, fais un petit ajout, pas un remplacement de fichier.
- **Vérifie** : `node tools/check-imports.mjs`, `node tools/check-licenses.mjs`, `python3 tools/smoke.py pages --only <jeu>`, et regarde de vraies captures (les agents sans navigateur le disent dans `LIVRAISON.md`).
- Noé n'aime pas : le « design IA » (verre dépoli, néons génériques, étiquettes en majuscules espacées), les assets Kenney, les overlays au démarrage. Il veut de la fluidité d'abord.
- Jeux : **Chaos Road** (dossier `games/goofy`, ancien nom Goofy), **Libre**, **Arcade**. Les mots de Noé sont dans `docs/NOE/DEMANDES-BRUT.md`, le reste à faire dans `docs/NOE/DEMANDES-A-FAIRE.md`.

## Le zip (protocole du 28 déc. — remplace toutes les règles de livraison précédentes)
À la fin de **chaque** tâche, donne un zip qui contient **tout ce qui n'est pas encore sur GitHub et qui doit y être**, ou qui doit arriver au chef. Noé ne garde que le dernier : ce qui n'est pas dedans est perdu.

```
git add -A && git commit -qm travail      # ton travail en local
git pull --rebase origin main             # tu repars toujours de la dernière version
rm -f ../livraison.zip
git diff --name-only --diff-filter=AMR origin/main | zip -q ../livraison.zip -@
zip -q ../livraison.zip LIVRAISON.md QUESTIONS.md
```

- **`LIVRAISON.md`** (à la racine du zip, pour le chef) : « MESSAGE POUR LE CHEF » en tête, la **base** (`git rev-parse --short origin/main`), ce qui est fait, pas fait, les fichiers à **supprimer**, les choix faits, les vérifications.
- **`QUESTIONS.md`** (à la racine du zip, **toujours présent**) : toutes tes questions pour Noé, même celles des zips précédents restées sans réponse. Une par ligne, avec ton choix par défaut : `1. Question ? — Sinon : …`. Pas de question : écris « Aucune question. ».
- **Aucune question à Noé dans la conversation.** Prends ton choix par défaut et continue ; le chef rassemble les questions.
- Ce qui est hors de ton dossier : un fichier `.patch` dans `docs/requests/` **et** une ligne dans `LIVRAISON.md` pour que le chef l'applique.
- Nom : `agent-N_(ce-que-tu-as-fait-en-3-mots)_AAAA-MM-JJ_HHhMM.zip`. Moins de 20 Mo, jamais le dépôt entier.
- Ton message à Noé : trois lignes (fait / pas fait), plus le zip.

## Travailler longtemps
- **Enchaîne** : ta liste, puis ta section de `RESERVE-DE-TRAVAIL.md`. Une tâche bloquée : note pourquoi, passe à la suivante.
- **Quand tout est fait**, fais des tours de qualité dans ton périmètre : jouer 10 minutes avec captures, lister les défauts, corriger les plus visibles, mesurer la fluidité, livrer.

## Ce que Noé veut
- **Le jeu doit tourner sur un PC de bureautique** (Windows 11 ordinaire), pas seulement sur un M1.
- **Ordinateur uniquement** : pas de version téléphone.
- **Les triches sont un outil de test** : la progression normale doit être agréable sans elles.
- **Pas de code inventé quand une ressource existe** : personnages, véhicules et objets viennent de `assets/bibliotheque` ou d'un modèle libre de droits.
- **Le dépôt est public** : jamais de mot de passe, de clé ou d'information personnelle.
