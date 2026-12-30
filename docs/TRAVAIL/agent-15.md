# Agent 15 : rangement des docs et des assets

La liste de tâches fait foi dans `docs/CONSIGNES/agent-15.md`.

## Passation (29 déc., projet en pause, base `9c14e1e`)

### Fait (fusionné jusqu'au lot 111)
- Docs resserrées en cinq références (`ARCHITECTURE`, `CONTRACT`, `DESIGN`, `PERFORMANCE`, `ASSETS-ADOPTION`) ; anciennes demandes regroupées dans `docs/requests/OUVERTES.md`.
- Assets : modèles Kenney jamais chargés et ancien fusil supprimés ; bibliothèque Quaternius gardée.
- Code mort : trois fichiers de Chaos Road supprimés. `README` public avec captures, règles d'`AGENTS.md` et `OWNERS.md` harmonisées.
- Tours de qualité : défauts notés dans `OUVERTES.md`.

### Pas fini
- `docs/requests/15-code-mort.md` : 13 fonctions jamais appelées, listées mais pas retirées (hors de mon dossier). Liste recontrôlée au lot de pause.
- `OUVERTES.md` : des lignes restent « à vérifier » ou « à remesurer ». Je n'ai pas revu à l'écran les correctifs des lots 109 à 111.
- `docs/requests/13-interieur-compteur-retroviseur.md` (agent 13) n'est pas encore regroupée dans `OUVERTES.md`.
- Jamais mesuré : la fluidité (pas de carte graphique dans mon environnement).
- Aucun travail inachevé dans le code du jeu : pas de `docs/reprise/agent-15.patch`.

### Prochaine étape à la reprise
1. `git pull`, puis revérifier chaque ligne d'`OUVERTES.md` dans le code avant de la garder.
2. Regrouper les nouvelles demandes, relancer la recherche de code mort, contrôler les chemins cités par les docs.
3. Tour de qualité des trois jeux à 1366×768. Attention : le navigateur de test masque les barres de défilement (`ignore_default_args=['--hide-scrollbars']` les rétablit).
