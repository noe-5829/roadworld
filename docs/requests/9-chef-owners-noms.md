# OWNERS.md et AGENTS-NOMS.md : les faire se recouper
De : mission 9 (Relecteur, Agent 5)   Vers : chef (propriétaire de OWNERS.md)
Urgence : confort
État : traitée

## Contexte
Revue du 6 décembre (T12). `docs/AGENTS-NOMS.md` est la numérotation de Noé ; `OWNERS.md` garde les anciennes missions.

## Besoin
- `AGENTS-NOMS.md:12` : « Agent 6 · Noyau et interface · ancienne mission 10 » ; `OWNERS.md` n'a pas de mission 10 (les missions 1 `core` et 2 `ui`/`menu` y sont séparées). Écrire « missions 1 et 2 », ou ajouter la ligne dans `OWNERS.md`.
- `AGENTS-NOMS.md:10` : l'Agent 4 écrit `tools/results/` ; `OWNERS.md:14` ne le cite pas et `OWNERS.md:7` donne `tools/` à la mission 1.
- La mission 3 (`common/sky/`, `common/render/`, `docs/PERFORMANCE.md`, `OWNERS.md:9`) n'a pas de nom d'agent dans `AGENTS-NOMS.md` : qui la tient ?
- `OWNERS.md:15, 16` : `common/creatures/` et `common/stunts/` n'existent pas encore dans le dépôt ; rien à faire, à vérifier à l'arrivée des agents 7 et 9.

RÉPONSE : traitée : Agent 6 = missions 1 et 2 (reprises), `tools/results/` ajouté au testeur ; la mission 3 (`sky`, `render`) n'a plus d'agent actif : le chef corrige si besoin ; `creatures` et `stunts` arrivent avec les Agents 7 et 9.
