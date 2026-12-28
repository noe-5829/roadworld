# Pour le chef (propriétaire de `common/vehicles/`) : la voiture s’envole en heurtant une rampe (Libre, lot 96)

**Priorité proposée : haute. Remplace la version précédente, dont le correctif (pente limitée à 0,6) était trop large** : des pentes naturelles de Libre atteignent 1,21.

## Reproduire
Ouvrir `games/libre/?weather=clear&hour=12&at=30.0,-1090.3,0`, cliquer sur Jouer, avancer droit à environ 35 km/h (en dosant ↑). La voiture monte, tombe dans le vide, heurte la paroi de la descente et monte à environ 25 m.
Script : `python3 tools/smoke.py rampes --only lent`.

## Cause
`groundVy` (`common/vehicles/physics.js`) lit la paroi (marche de 2 à 3 m, « pente » d’environ 3,2) comme une pente et en tire jusqu’à 40 m/s vers le haut.

## Correctif proposé
```js
const k = (G(s.x + s.vx * d, s.z + s.vz * d) - G(s.x - s.vx * d, s.z - s.vz * d)) / 0.8;
return Math.abs(k) > 1.5 ? 0 : clamp(k * sp, -40, 40);   // au-delà : une paroi, pas une pente
```

## Vérifié sur une copie
- 9 passages lents (3 rampes, environ 25, 35 et 52 km/h) : envol de 0 à 1,2 m, au lieu de 0,4 à 56 m.
- Saut à pleine vitesse sur la rampe 2 : 4,0 m avec et sans correctif ; au turbo 7,9 m avec (7,7 m sans, passage précédent). La rampe 1 varie d’un essai à l’autre (le robot y zigzague).
- Libre, Chaos Road, Arcade : se chargent et roulent sans erreur. Figures de Libre : 5 sur 5 ; de Chaos Road : salto, tonneau, vrille OK, saut simple OK sur le passage comparatif.
- Terrain sondé (120 000 points par zone) : pentes naturelles de 1,21 au plus, donc inchangées. Seules des marches de 10 à 12 m près du départ de Libre dépassent le seuil.

Non essayé : conduite en montagne avec le correctif, sondage des pentes de Chaos Road au-delà de la zone de départ (0,66 au plus), ponts.

**Urgence : bloquant. État : ouverte.** Revérifié au lot 98 : envol de 23,7 et 25,4 m (`rampes --only lent`), `physics.js` inchangé, patch `inacheve/patches/rampes-envol-common-vehicles.patch` applicable.
