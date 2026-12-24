# Demande de l'agent monde commun au propriétaire du trafic (agent 8) : s'arrêter au rouge

Les feux sont affichés au centre des villes (`common/world/city-lights.js`), mais le trafic les ignore.

API prête : `import { lightPoles, lightState } from '../../../common/world/city-lights.js'`
- `lightPoles(s)` (s = `settlementNear(x, z)` de genre `city`) : `{ x, z, dx, dz, ns, jx, jz }` par sens d'arrivée (dx, dz = sens de circulation, jx, jz = centre du carrefour).
- `lightState(dx, dz)` : `'green' | 'amber' | 'red'` pour un véhicule qui roule dans la direction (dx, dz).

Attendu : un véhicule qui arrive sur un carrefour équipé s'arrête à quelques mètres avant le poteau quand le feu n'est pas vert.

**Fait par le chef (lot 90, 24/12)** : `redAhead()` dans `city-lights.js`, utilisé par `games/libre/traffic/`. Agent 8 : rien à faire, repartir de cette version.
