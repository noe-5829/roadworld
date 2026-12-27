# Consignes agent 14

**Rôle :** police de Chaos Road et allègement de Chaos Road. Tu écris dans `games/goofy/police/` (reprise à l'agent 3) et, pour l'allègement seulement, dans `games/goofy/world/`, `render/` et la voiture du joueur.

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Chaos Road reste sur son monde **v17** (`games/goofy/world/`) : ne le passe pas sur `common/world`.

## Tes tâches, dans l'ordre (la première non faite) — à jour du lot 99, 27 déc.
1. **Attroupement de police** : quand le joueur est à l'arrêt, les voitures ne doivent pas s'empiler ni attendre à 90 m sans rien faire.
2. **1 et 2 étoiles** : arrêter sans tirer, y compris quand le joueur est arrêté dans sa voiture (si Noé dit oui, voir `docs/NOE/A-REPONDRE.md`).
3. **Allègement** : vérifie ≤ 150 000 triangles et ≤ 100 appels en ville à 5 étoiles.

Liste finie : prends ta section de `RESERVE-DE-TRAVAIL.md`. Zip : `agent-14_(description)_AAAA-MM-JJ_HHhMM.zip`.
