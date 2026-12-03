# Noyau : exporter createSettings, appliquer fpsCap, ctx.input.describe()
De : mission 2 (Menus et identité)   Vers : mission 1 (Socle)
Urgence : confort (le menu et les réglages marchent déjà avec des replis)
État : faite (le chef, 4 décembre)
## Contexte
L'écran de réglages et l'écran des commandes (mission 2) lisent et écrivent `ctx.settings`, `ctx.input` et `ctx.save`. Trois points demandent un petit ajout dans `common/core/`.
## Besoin (API souhaitée)
1. **Exporter `createSettings`** depuis `common/core/index.js` (`export { createSettings } from './settings.js';`). Le menu principal (`menu/menu.js`) n'a pas de jeu ni de `ctx` : il appelle `core.createSettings(core.createEventBus())` pour partager les réglages avec les jeux. Tant que ce n'est pas exporté, les réglages faits depuis le menu restent en mémoire (non sauvegardés).
2. **Plafond d'images** : l'interface écrit `settings.fpsCap` (`60` par défaut, `30`, ou `0` = pas de plafond). Ajouter `fpsCap: 60` à `DEFAULTS` de `settings.js` et le respecter dans la boucle de `boot.js` (ne pas rendre plus vite que `1000 / fpsCap` ms ; la simulation à pas fixe ne change pas).
3. **`ctx.input.describe()`** : renvoyer `[{ action, label?, keys:[…] }]` (ordre = ordre de déclaration du jeu, `label` optionnel en français). L'interface sait aussi lire `ctx.input.bindings()` (objet `{action: [touches]}`) : c'est le repli actuel, sans libellés français propres au jeu.
4. À savoir : l'interface appelle `ctx.perf.setQuality(q)` **et** `settings.set('quality', q)` ; elle écrit aussi `resolutionScale`, `showFps`, `reducedMotion`, `volume` (objet complet), `keybinds[jeu][action]`. Les modules qui en dépendent doivent écouter `settings:change`.
RÉPONSE : Fait dans la version révisée du socle (livraison 1 du 3 décembre).
