# Consignes agent 14

**Rôle :** police de Chaos Road et allègement de Chaos Road. Tu écris dans `games/goofy/police/` (reprise à l'agent 3) et, pour l'allègement seulement, dans `games/goofy/world/`, `render/` et la voiture du joueur.

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Chaos Road reste sur son monde **v17** (`games/goofy/world/`) : ne le passe pas sur `common/world`.

## Tes tâches, dans l'ordre (la première non faite) — à jour du lot 105, 28 déc.
1. **1 et 2 étoiles : arrêter sans tirer**, y compris quand le joueur est arrêté dans sa voiture : les agents viennent à la portière. (Choix retenu, fais-le.)
2. **Attroupement** : les voitures de police ne s'empilent pas et n'attendent pas à 90 m.
3. **Allègement** : ≤ 150 000 triangles (on est à 153 000) et ≤ 100 appels en ville à 5 étoiles.

Liste finie : prends ta section de `RESERVE-DE-TRAVAIL.md`. Livraison : voir « Le zip » dans `LIRE-EN-PREMIER.md` (avec `LIVRAISON.md` **et** `QUESTIONS.md`).
