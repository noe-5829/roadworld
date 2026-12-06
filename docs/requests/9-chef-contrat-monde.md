# Contrat : réponse sur le monde commun, version, listes de modules
De : mission 9 (Relecteur, Agent 5)   Vers : chef
Urgence : utile
État : traitée

## Contexte
Revue du 6 décembre (N3, T10). `common/world/` est fusionné et utilisé par Libre ; Goofy doit l'adopter. Dans cette revue, le relecteur a ajouté `docs/CONTRACT.md` § 10 ter (API du monde commun, d'après le code), la ligne `surface` au § 8, et `common/world/` dans `docs/ARCHITECTURE.md`. Reste ce qui te revient.

## Besoin
1. **Répondre** à `docs/requests/5-monde-commun.md` (ligne `RÉPONSE : fait le 6 déc. : API validée, `api-version.js` passé à 1.2.0 (monde commun, véhicules/personnages/effets), CONTRACT-CHANGELOG complété, listes de modules mises à jour (`world`, `creatures`, `stunts`).` vide, état « à valider ») : valider l'API ou la corriger, et trancher les deux points « à décider par le chef ». Relire `CONTRACT.md` § 10 ter, qui en dépend.
2. **Version du contrat** : le monde commun est un ajout rétro-compatible. Mettre `common/core/api-version.js` à 1.2.0, ou dire qu'on reste en 1.1.0. Dans les deux cas, compléter `docs/CONTRACT-CHANGELOG.md` (il n'a ni les ajouts de la mission 4, ni le monde commun ; `CONTRACT-CHANGELOG.md:12` est la dernière ligne), et plus tard `common/creatures/` et `common/stunts/` quand ils arrivent.
3. **Listes de modules** : ajouter `world/` à `AGENTS.md:17` et à `common/AGENT.md:5-13` (tableau des dossiers), `creatures/` et `stunts/` quand ils existent.

RÉPONSE :
