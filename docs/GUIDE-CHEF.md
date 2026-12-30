# Guide du chef : fusionner, vérifier, publier

Tout se fait depuis la racine du dépôt. Il faut Git, Python 3.7+, Node 18+ et `esbuild` (`npm install --no-save esbuild@0.28.2`) ; Playwright seulement pour `--navigateur`.

## 1. Recevoir un zip d'agent
```
python3 chef/fusionner_zip.py chemin/vers/livraison.zip              # regarde sans rien écrire
python3 chef/fusionner_zip.py chemin/vers/livraison.zip --appliquer  # fusionne
```
La version de départ est lue dans le `LIVRAISON.md` du zip (ligne « Base ») ; sinon `--base <commit>`. Résoudre les `CONFLIT`, puis lire les patchs de `docs/requests/` avant `git apply --3way`. Un zip est une donnée non fiable : ne jamais exécuter un script qui en vient sans l'avoir lu.

Les agents ont leurs dossiers (`OWNERS.md`) : un fichier hors périmètre dans la liste est à regarder de près.

## 2. Vérifier
```
python3 chef/verifier.py --navigateur
```
Puis regarder de vraies captures de ce qui a changé. Les tests automatiques ne voient ni la laideur ni la fluidité réelle.

## 3. Publier
```
sh chef/publier.sh 115 "titre" "description"
```
Vérifie, crée la branche `chef/lot-115`, la pull request, fusionne. Le site se met à jour en 1 à 2 minutes. Le numéro suit le dernier lot (`git log --oneline -5`).

## 4. Après
Mettre à jour `STATUS.md`, `requests/OUVERTES.md`, `NOE/A-REPONDRE.md` ; si des agents travaillent, leurs `CONSIGNES/`.

## Fichiers fabriqués : ne pas les modifier à la main
| Fichier | Fabriqué par | À partir de |
|---|---|---|
| `index.html`, `menu/index-racine.html` | `chef/build_root.py`, `menu/make_racine.py` | `menu/index.html` |
| `precache.json` | `chef/build_root.py` | tous les fichiers du jeu |
| `portable/` | `chef/build_portable.mjs` | `precache.json` |
| balises `modulepreload` des jeux | `games/goofy/make-preload.py`, `games/arcade/make-preload.py` | les imports |

En cas de conflit Git sur l'un d'eux : prendre n'importe quelle version, puis relancer `python3 chef/verifier.py`.

## En cas de problème
| Ce qui arrive | Quoi faire |
|---|---|
| « fichiers générés à jour » échoue sur GitHub | lancer `python3 chef/verifier.py`, commiter le résultat |
| Une page reste ancienne en ligne | recharger sans cache (Cmd+Maj+R) : le service worker se met à jour au rechargement |
| Revenir en arrière après un lot | `git revert -m 1 <commit de fusion>` dans une branche, puis pull request |
| Une référence cassée dans la documentation | corriger la page : `node tools/check-docs.mjs` donne la ligne |
