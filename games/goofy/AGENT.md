# Goofy — notes pour l'agent suivant

**Esprit** : un jeu pour le fun, sans réfléchir. On triche, on fait n'importe quoi, comme si on avait le Léviathan tout le temps. Pas de mécanique lourde, pas de punition. Petites idées drôles, design identique au menu (`common/ui`, thème `goofy`).

## Structure
- `index.html` : page, démarre `boot()` du noyau. `game.js` : `defineGame` (id `goofy`), charge les modules après avoir posé `host.ctx`.
- `engine/shared.js` : `GS` (état de jeu partagé) et `host` (contexte du noyau). `engine/modules.js` : ordre de chargement (= ordre de la v17, voir `manifest.js`).
- Dossiers par système : `world/ render/ player/ people/ traffic/ fx/ animals/ economy/ bosses/ cannon/ police/ foot/ gabriel/ ui/ audio/ tools/ save/`.
- `config.js` : interrupteurs de Noé (`POLICE_STARS`, `ALWAYS_LEVIATHAN`, `START_MONEY` — ce dernier n'est pas encore branché).
- `cheats.html` + `save/cheats.js` : page de triche (écrit la clé `cheats` de la sauvegarde).
- `fx/hood-fire.js` : flammes de capot ; `fx/goofy-stuff.js` : trucs goofy (touche G).
- `legacy/` (à la racine du dépôt) : la v17 d'origine, intacte.

## Dette connue
1. `GS` est un gros objet partagé : ce sont les anciennes variables globales de la v17 qui changent de valeur. À découper par système, un à la fois. Pour les fonctions des fichiers chargés plus tard, `GS.nom` est enregistré à la déclaration (lu à l'appel, jamais au chargement : voir `economy/62-shop.js`).
2. Les touches de conduite sont lues au clavier brut (`player/30-state.js`), pas par `ctx.input` : le menu « Commandes » du noyau ne les liste pas et ne peut pas les changer.
3. Ciel, brouillard et météo sont ceux de la v17 (`render/11-sky.js`), pas `common/sky`. Chunks de monde : ceux de la v17 (`world/22-chunks.js`), pas `common/render`.
4. Écran d'accueil : le décor 3D est dessiné dans un cadre grâce à `scissor` posé dans `beforeRender` (boot/90-boot.js).
5. `save/v17-import.js` : seule infraction à `check-imports` (voir `docs/requests/6-chef-import-sauvegarde-v17.md`).
6. Le shader de déformation (`tools/31-tools.js`) est toujours compilé mais ne reçoit que des profondeurs nulles ; à retirer avec la mission 4.
7. Pas de son : `audio/41-audio.js` est un ensemble de fonctions vides, les appelants sont intacts.
8. Gabriel : l'image « du dossier » de la v17 (cuite dans la page) n'existe plus ; on choisit l'image en cliquant sa ligne ou en la déposant.

## Étape 2 (mission 4 livrée)
Véhicules (`common/vehicles`), déformation réaliste, personnages (`common/people`), effets (`common/fx`) : remplacer `player/40-player-car.js`, `player/42-damage.js`, `people/43-people.js`, `fx/51-particles.js`.
