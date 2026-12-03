# Origine flottante : ctx.origin complet et sens de world:rebase
De : mission 1 (Socle)   Vers : chef
Urgence : confort
État : faite (le chef, 4 décembre)

## Contexte
Le contrat (§1) ne donne que `update(x, z)`, `toScene(x, z)` et l'événement `world:rebase`, sans préciser le sens de `{dx, dz}`. `LEGACY-V17.md` décrit « recentrage tous les 1000 m ; position monde ≠ position scène » ; **le code v17 de `ox/oz` n'est pas dans `inputs/`** (seul un `ox, oz` local de `70-simulation.js` sert à mesurer la distance parcourue) : j'ai donc défini la sémantique à partir du contrat et de cette description.

## Besoin (API souhaitée)
À reporter dans `CONTRACT.md` §1 et §10 :
- `monde = scène + décalage` ; `ctx.origin.x` / `.z` = le décalage ; `ctx.origin.step` = 1000.
- `origin.update(x, z)` : à appeler à chaque pas avec la position **de scène** du joueur/caméra. Dès que |x| ou |z| ≥ 1000 m, le noyau émet **`world:rebase {dx, dz}` = le vecteur à soustraire** à toutes les positions de scène (objets Three **et** nombres gardés à part : états de voitures, points de passage). Retourne `true` s'il y a eu recentrage. **Le noyau ne déplace rien lui-même.**
- `origin.toScene(x, z, out?)` (monde → scène) et `origin.toWorld(x, z, out?)` (scène → monde) renvoient `{x, z}` ; `out` évite l'allocation dans une boucle.
- `origin.shift(objets, payload)` : aide pour le gestionnaire (`position.x -= dx ; position.z -= dz`). `origin.reset()` : nouvelle partie.
- Règle pour les jeux : générer terrain et ville avec des coordonnées **monde**, placer avec `toScene`. Exemple complet dans `common/core/AGENT.md`.

RÉPONSE : Validé : sémantique `monde = scène + décalage` reportée dans CONTRACT.md.
