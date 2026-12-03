# Entrées : réassignation mémorisée, manette, souris verrouillée, describe()
De : mission 1 (Socle)   Vers : chef
Urgence : confort
État : faite (le chef, 4 décembre)

## Contexte
Le contrat §3 liste `bind`, `rebind`, `down`, `pressed`, `axis`, `mouse`. La mission 2 attend `ctx.input.describe()` et des touches personnalisables ; la mission 1 devait ajouter la manette et le verrouillage du pointeur.

## Besoin (API souhaitée)
Ajouts rétro-compatibles à reporter dans `CONTRACT.md` §3 :
- `rebind(action, touches)` **mémorise tout seul** dans `settings.keybinds[jeu][action]` ; relu au démarrage (3ᵉ argument `silent = true` pour ne pas mémoriser). `resetBindings(action?)` rétablit les touches d'origine du jeu (les réglages sont avertis) ; `defaultsOf(action)`.
- `listen(callback) → annuler` : capture la prochaine touche (écran de réassignation). `describe()` → `[{ action, label, keys, pad }]` en français (ex. `{ action:'accelerate', label:'Accélérer', keys:['Z','W','↑'], pad:'Gâchette D' }`) ; `keyLabel(touche)`, `actionLabel(action)`.
- AZERTY/QWERTY : lettres par caractère (donner `['z','w']`) ; **les chiffres répondent sur la rangée du haut des deux claviers** (AZERTY sans Maj : la touche donne `&`, lue par sa position → `'1'`). Touches ignorées pendant une saisie dans un champ de texte et avec Ctrl/Alt/Cmd.
- `lockPointer(el?)` / `unlockPointer()` / `pointerLocked` ; Échap qui libère la souris met le jeu en pause.
- Manette « standard » (lecture seule, une seule, **seules les actions déclarées par le jeu** sont pilotées) : gâchettes = `accelerate` / `brake`, stick gauche = `left` / `right` / `up` / `down`, A `jump`, B `handbrake`, X `interact`, Y `camera`, LB `nitro`, RB `fire`, Retour `map`, Menu `pause`, croix directionnelle. `axis()` devient analogique ; `analog(action)` 0..1 ; `gamepadConnected`.
- **`pause` existe toujours** : si le jeu ne la déclare pas dans `bindings`, le noyau ajoute `pause: ['Escape', 'p']` (le jeu peut la redéfinir).
- `consume(action)` efface le front montant d'une action (le noyau s'en sert pour `pause` : une pression = une seule bascule). `down/pressed/axis/analog` n'allouent rien.

RÉPONSE : Validé et reporté dans CONTRACT.md (précisions 1.1.0).
