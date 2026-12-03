# Cycle de vie de la page : pause, onglet caché, perte du GPU, paramètres d'URL, boot() qui peut renvoyer null
De : mission 1 (Socle)   Vers : chef
Urgence : confort
État : faite (le chef, 4 décembre)

## Contexte
Le contrat §2 et §10 décrivent l'ordre `assets` → `init` → `start` et les événements `game:*`, `core:resize`. Les comportements ci-dessous sont nouveaux ou précisés ; les jeux et l'interface doivent les connaître.

## Besoin (API souhaitée)
À reporter dans `CONTRACT.md` §2 et §10 :
- **Pause automatique** quand la fenêtre perd le focus (sauf `?debug`) et quand l'onglet est caché ; **rien n'est simulé ni dessiné** onglet caché ; Échap qui libère la souris verrouillée = pause ; **en pause le décor n'est redessiné que s'il change** (redimensionnement, réglage, tâche planifiée, `ctx.requestRender()`) puis une fois par seconde par sécurité (la v17 ne dessinait rien en pause) ; `ctx.pause()` vide aussi la sauvegarde. Nouveau : **`ctx.requestRender()`** (à appeler si la scène est modifiée pendant la pause).
- **Redimensionnement** appliqué par la boucle juste avant le dessin (le canvas vidé par un redimensionnement ne clignote pas) ; `core:resize {width,height}` une seule fois par changement.
- **Plafond d'images** `settings.fpsCap` (30 / 60 / illimité, défaut 60), pris en compte tout de suite. `update` reste à 1/60 (0 à 5 pas par image).
- **Perte du contexte WebGL** : bandeau d'état, jeu figé, reprise automatique. Événements ajoutés à la liste officielle : **`core:contextlost`** et **`core:contextrestored`** (sans charge utile, émis par le noyau).
- **Paramètres d'URL** : `?debug` (infos GPU/origine, erreurs avec pile, pas de pause au changement de fenêtre), `?quality=low|medium|high` (cette session seulement), `?fps=1`. Touche F3 = incrustation.
- **`boot()` renvoie `null`** (au lieu de `ctx`) si WebGL est indisponible ou si le jeu ne peut pas démarrer (ressource manquante, `game.js` mal formé) : un écran d'explication en français est alors affiché. `ctx` gagne `audio`, `origin`, `color`, `gpu {renderer, vendor, integrated, software, tier}`, `debug`, `apiVersion`.

RÉPONSE : Validé et reporté dans CONTRACT.md (précisions 1.1.0).
