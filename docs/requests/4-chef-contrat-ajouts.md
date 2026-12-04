# Contrat §8 : ajouts rétro-compatibles de la mission 4 (véhicules, personnages, effets)
De : mission 4 (Véhicules, dégâts, personnages, effets)   Vers : chef
Urgence : utile (les jeux 5, 6 et 7 s'en servent)
État : faite (le chef, 4 décembre)

## Contexte
Les signatures du §8 sont respectées : `createVehicle(ctx, spec) → { group, state, hp, step, damage, dispose }`, `createPerson(ctx, spec) → { group, play, update, dispose }`, `createFx(ctx) → { update, explosion, sparks, debris, flame, smoke, dispose }`. Des ajouts, tous facultatifs, sont à inscrire (version mineure du contrat).

## Besoin
Inscrire au §8 :
- **Véhicules** : `spec { model, style:'lowpoly'|'voxel', color, physics:'arcade'|'realistic'|'goofy', hp, detail:'high'|'normal'|'low', halos, world }` ; `controls { throttle (−1 = recule), steer (+ = droite), brake, handbrake, nitro, jump, fly, dash, lift, aim }` ; `vehicle.world = { groundAt(x,z), blocked(x,z,r,alt) → false | true | {nx,nz} }` ; `damage({ point (monde), normal (de l'obstacle vers le véhicule), impulse (≈ m/s), hp?:false, force? })` ; `explode()`, `repair(n)`, `reset({x,z,y,yaw})`, `ram(other, point, normal, vitesseRelative)`, `rebase(dx,dz)`, `place(x,z,yaw,y)`, `setColor`, `setHeadlights`, `siren`, `setView('interior'|'exterior')`, `getInteriorPose(pos, quat)`, `interior.hang(object3D)` ; `listVehicles()`, `vehicleInfo(id)`, `createTrafficPicker({ player })`, `makeFir(ctx)`.
- **Événements** : `vehicle:crash { vehicle, impulse, point }`, `vehicle:destroyed { vehicle }`, `person:dead { person, cause }` (le son et les points se branchent dessus ; ce lot ne joue **aucun son**).
- **Personnages** : `createCrowd(ctx, { max, style })` (+ `add`, `set`, `remove`, `promote`, `update`, `rebase`), `person.play('idle'|'walk'|'run'|'jump'|'fall'|'shoot'|'dead', { speed, impulse, cause, fire })`.
- **Effets** : `createFx(ctx)` renvoie la même instance pour un même ctx ; `fx.flame(obj, offset, taille, { extent })`, `fx.tireMark`, `fx.scorch`, `fx.setInteriorView(bool)`, `fx.ground = (x,z)=>…`.

RÉPONSE : Fait : reporté dans CONTRACT.md (« Ajouts de la mission 4 au §8 »).
