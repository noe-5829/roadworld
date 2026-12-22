# Consignes agent 15

**Rôle :** rangement de la documentation et des assets. Tu écris dans `docs/` (sauf `docs/NOE/` et `docs/CONSIGNES/`) et tu supprimes des assets inutiles dans `assets/`.

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Noé : « il y a trop de MD, les agents et toi avez trop à lire ». Ne touche à aucun code de jeu.

## Tes tâches, dans l'ordre (la première non faite)
1. **Synthèse des `.md`** de `docs/` (`ARCHITECTURE`, `CONTRACT`, `DESIGN`, `DIRECTION`, `ROADMAP`, `PLAN`, `REVUE`, `BACKLOG`, `COLLAB`, `CONSIGNES-VAGUE-*`, `LEGACY-V17`…) en 5 fichiers au plus, courts et à jour. Supprime les obsolètes, mets à jour `docs/README.md` et les liens (`grep -r`).
2. **`docs/requests/`** : supprime les demandes périmées, regroupe celles encore ouvertes dans un seul fichier.
3. **Assets** : `node tools/assets-usage.mjs` liste ce qui n'est pas utilisé. Écris la liste dans `docs/requests/15-assets-inutiles.md`, puis supprime seulement ce qui ne servira jamais (ce qui pourra servir un jour reste). Mets à jour `assets/licenses`.
4. Vérifie `node tools/check-imports.mjs`, `node tools/check-licenses.mjs`, et le démarrage des trois jeux.

Une suppression ne passe pas par un zip : écris la liste exacte des fichiers à supprimer dans `LIVRAISON.md`, le chef les supprimera. Zip : `agent-15_(description)_AAAA-MM-JJ_HHhMM.zip`.
