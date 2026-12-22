# Consignes agent 2

**Rôle :** Chaos Road, cœur du jeu (`games/goofy/` : `game.js`, `boot/`, `player/`, `economy/`, `save/`)

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Ta mission détaillée et l'historique sont dans `docs/TRAVAIL/agent-2.md` (`docs/TRAVAIL/` pour les agents 10 à 14 : crée-le si besoin).

## Tes tâches, dans l'ordre (la première non faite)
1. Données du garage pour la boutique : `docs/requests/12-boutique-garage-donnees.md`
2. Flèches = sauts et figures uniquement (points et argent), Z Q S D pour conduire
3. Police : escalade complète (voiture → SWAT → BRI → armée) en réutilisant le travail de l'agent 14
4. Trafic de ville avec les véhicules de `transports/` et les PNJ de `common/creatures`
5. Allègement avec l'agent 9 : ≤ 150 k triangles, ≤ 100 appels

Quand tout est fait : écris-le en tête de `LIVRAISON.md` et demande une nouvelle liste au chef. Dernière mise à jour du chef : 21 déc.

## Ajouté le 22 déc. (chef)
- Réponds à la demande de l'agent 6 `docs/requests/6-raretes-champ-rarity-agents-2-et-3.md` : ajoute le champ `rarity` aux véhicules de Chaos Road (communs → mythique → légendaire). Cela débloque son menu du garage.
- Les questions que tu as posées (gain par minute, série ×3, boost hélico, export de sauvegarde) sont dans `admin/questions.json` ; attends les réponses de Noé, ne bloque pas dessus.
