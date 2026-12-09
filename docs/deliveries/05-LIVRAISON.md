## MESSAGE POUR LE CHEF
- **Fait** : accueil de **Libre** avec `createTitleScreen` (grand, accent vert) : Jouer, Réglages, Commandes. Les commandes sont gelées tant que l'accueil est ouvert. Testé dans le navigateur : affichage, Réglages et retour, Jouer, aucune erreur console.
- **Hors de mon dossier** : cette modification est dans `games/libre/game.js` (mission 5). Je l'ai faite parce que ma liste de tâches (`agent-interface-menus.md`, « Grands accueils des trois jeux avec `createTitleScreen` ») me l'assigne ; elle est limitée à l'accueil (import, un indicateur `atTitle`, un bloc dans `start()`).
- **Arcade** : utilise déjà `createTitleScreen` (mission 7). **Goofy** : accueil violet propre, en HTML avec des identifiants partagés : **non migré**, décision à prendre avec la mission 6 (voir `docs/requests/11-goofy-interface.md`).
- **À décider par Noé** : migrer l'accueil de Goofy vers `createTitleScreen`, ou garder l'actuel en supprimant sa colonne Commandes.

## Ce qui change
- `games/libre/game.js` : import de `createTitleScreen`, variables `atTitle` et `title`, `dead = modalOpen || atTitle`, accueil dans `start()` ; les deux toasts de bienvenue passent au clic sur « Jouer ».
- `docs/requests/11-libre-interface.md`, `11-goofy-interface.md` : réponses.

## Vérifications
- Libre : accueil visible, Réglages s'ouvrent et reviennent à l'accueil, « Jouer » ferme l'accueil, conduite possible ensuite, aucune erreur console.
- Menu et jeux : contrôle de chargement sur `main` fait juste avant (aucune erreur).

## Non fait
- Migration de l'accueil de Goofy.
- Pas de test manette ni tactile de l'accueil de Libre.
