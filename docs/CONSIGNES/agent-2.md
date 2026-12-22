# Consignes agent 2

**Rôle :** cœur de Chaos Road (`games/goofy/` : `game.js`, `boot/`, `player/`, `economy/` sauf `wildlife.js`, `save/`, `tools/`).

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Historique : `docs/TRAVAIL/agent-2.md`. Liste du 22 déc. au soir (lot 81) : **elle remplace les précédentes**.

Fusionné : sauvegarde versionnée, série de cascades, flèches = figures, boost d'hélico. Réponses de Noé : série ×3 parfaite ; export/import de sauvegarde oui (l'interface est à l'agent 10) ; hélico inchangé.

## Tes tâches, dans l'ordre (la première non faite)
1. **Équilibrage des prix** (décision du chef, pour qu'on n'ait pas envie de tricher) : première amélioration après 3 à 5 min de jeu, un nouveau véhicule toutes les 10 à 15 min, le plus cher après 3 à 4 h. Vérifie avec `tools/simu-progression.mjs` et écris le tableau.
2. **Gros herbivores** : nom affiché et récompense pour chaque dinosaure (avec l'agent 7).
3. **Raretés** : chaque véhicule a son `rarity`, les cinq niveaux sont utilisés (commun, rare, épique, mythique, légendaire).
4. **Libellés français** des flèches dans l'écran Commandes.
5. **Police 5 étoiles** : fournis à l'agent 14 ce qu'il demande côté cœur.

Liste finie : écris-le dans ton message et propose trois grosses tâches. Zip : `agent-2_(description)_AAAA-MM-JJ_HHhMM.zip`.
