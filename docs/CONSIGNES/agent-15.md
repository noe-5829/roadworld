# Consignes agent 15

**Rôle :** Rangement : documentation, assets inutiles (soulage l'agent 9). Périmètre : `docs/` (sauf `docs/NOE/`, `docs/CONSIGNES/`), `assets/` (suppression d'inutiles seulement), `tools/assets-usage.mjs`.

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`.

## Tes tâches, dans l'ordre
1. Synthétise les vieux `.md` de `docs/` (`ARCHITECTURE`, `CONTRACT`, `DESIGN`, `DIRECTION`, `ROADMAP`, `PLAN`, `REVUE`, `BACKLOG`, `COLLAB`, `CONSIGNES-VAGUE-*`, `IDEES-AMIS`, `LEGACY-V17`…) en 5 fichiers au plus, à jour, courts. Supprime les obsolètes. Mets à jour `docs/README.md` et tous les liens (`grep -r`).
2. Lance `node tools/assets-usage.mjs` : liste les assets jamais utilisés ; propose la liste dans `docs/requests/15-assets-inutiles.md` puis supprime ceux qui ne servent à rien et n'ont aucune chance de servir (les autres restent). Mets à jour `assets/licenses` et `precache` (le chef reconstruit).
3. Supprime `docs/requests/` périmées (mets les demandes encore ouvertes dans un seul fichier).
4. Vérifie `check-imports`, `check-licenses`, smoke 0 erreur, puis livre un zip léger nommé `agent-15_(description)_date.zip`.
Ne touche à aucun code de jeu. Quand tout est fini : prends dans `RESERVE-DE-TRAVAIL.md` la section agent 9, tâche « chargement ≤ 10 s ».
