# Projet en pause (29 déc. 2026) — comment reprendre

## Où on en est
- Lot 113 (30 déc., chef seul, agents toujours arrêtés) : nettoyage de Chaos Road (boutique sans doublons, nom et prime des gros dinosaures écrasés, arme de toit en un seul maillage). Lot 114 : « Touches » depuis l'accueil sans passer par la Pause, détail des gains de cascade lisible.
- `main` après le lot 112 (30 déc., derniers zips) : les trois jeux et les menus passent les tests (en ligne et hors connexion). Site : https://noe-5829.github.io/roadworld/
- Aucun programme ni tâche planifiée ne tourne. Rien à entretenir pendant la pause.
- Passations reçues et fusionnées : agents 1, 2, 5, 6, 7, 8, 9, 13, 14, 15 (fin de `docs/TRAVAIL/agent-N.md`).
- Pas de passation : agents 3, 4, 10, 11, 12, 16.
- La manette et la fiche voiture de Libre (agent 6) n'ont été essayées qu'en simulation.

## Reprendre (Noé)
Ouvre une discussion avec le chef (celle-ci ou une nouvelle) et colle :

> Tu es le chef de projet de Road World (github.com/noe-5829/roadworld). On reprend après une pause. Lis `docs/REPRISE.md`, puis dis-moi où on en est et quoi envoyer aux agents.

Si la discussion est nouvelle, ajoute le dépôt à la discussion. Joins les zips d'agents pas encore envoyés.

## Reprendre (chef)
1. Lire `CLAUDE.md`, `AGENTS.md`, `OWNERS.md`, ce fichier.
2. Fusionner les zips reçus : chacun dans un dossier neuf, fusion à trois voies depuis la « Base » de son `LIVRAISON.md` (`chef/merge_delivery.py` ou `git merge-file`), patchs de `docs/requests/` avec `git apply --3way`, recherche de secrets avant tout (dépôt public).
3. Vérifier : `python3 games/goofy/make-preload.py .`, `python3 games/arcade/make-preload.py .`, `python3 chef/build_root.py`, `node chef/build_portable.mjs`, `node tools/check-imports.mjs`, `node tools/check-licenses.mjs`, `games/goofy/tools/test*.mjs`, `python3 tools/serve.py 8791` puis `python3 tools/smoke.py pages --only <jeu>` et `offline` ; regarder de vraies captures.
4. Une branche, une PR, fusion dans `main`.

## Règles de Noé
- Priorité : bugs bloquants → nettoyage de Chaos Road → contenu → Libre → Arcade → chargement ≤ 10 s → reste.
- Ordinateur seulement, fluide sur MacBook Air M1 et PC correct. Jamais d'assets Kenney, pas de « design IA ».
- Pas de questions au fil de l'eau : `docs/NOE/A-REPONDRE.md` (33 en attente, chacune avec un choix par défaut déjà appliqué).

## Ce qui reste
- Défauts et points ouverts : `docs/requests/OUVERTES.md`.
- Prochaine tâche de chaque agent : `docs/CONSIGNES/agent-N.md`.
- Demandes de Noé : `docs/NOE/DEMANDES-A-FAIRE.md`.
- En ville à 5 étoiles, Chaos Road dépasse encore 100 appels de dessin.
