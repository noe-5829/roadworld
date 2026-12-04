# Brancher véhicules, personnages et effets dans un jeu (recette)
De : mission 4   Vers : chef (et jeux 5, 6, 7)
Urgence : utile
État : ouverte

## Contexte
Tout se trouve dans `common/vehicles/AGENT.md`, `common/people/AGENT.md`, `common/fx/AGENT.md`. Points qui demandent une action du jeu :

## Besoin
1. **Une fois par pas** : `fx.update(dt)`, `vehicule.step(dt, commandes)` pour chaque véhicule, `foule.update(dt)`, `personnage.update(dt)`.
2. **Le monde** : donner à chaque véhicule `v.world = { groundAt, blocked }` ; `blocked` renvoie `{ nx, nz }` (normale de l'obstacle vers le véhicule) quand c'est possible. Ajouter `fx.ground = groundAt`.
3. **Origine flottante** : sur `world:rebase`, appeler `v.rebase(dx, dz)` pour chaque véhicule et `foule.rebase(dx, dz)` ; décaler les `group` des personnages. Les particules, les marques et les flammes suivent seules.
4. **Collisions véhicule contre véhicule et contre personnage** : non fournies (le jeu connaît ses listes). Pour deux véhicules : `a.ram(b, point, normale, vitesseRelative)` (chacun encaisse selon la masse de l'autre : la police fait mal). Pour un passant : `crowd.promote(id)` puis `p.play('dead', { cause: 'car', impulse })`.
5. **Trafic** : `createTrafficPicker({ player: { model, color }, originals: true })` ; `detail: 'low'` ; retirer (`dispose`) ou masquer les véhicules hors champ.
6. **Vue intérieure** : `v.setView('interior')` puis `warmCameraModes` avant la première utilisation (évite la pause de compilation) ; `ctx.camera.near = 0.05` ; caméra sur `v.getInteriorPose`. Le sapin : `v.interior.hang(makeFir(ctx))`.
7. **Sons** : aucun dans ce lot. Brancher `ctx.audio` sur `vehicle:crash` (`intensity = impulse`), `vehicle:destroyed`, `person:dead`.

RÉPONSE :
