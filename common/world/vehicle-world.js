// Le monde vu par les véhicules du module 4 : { groundAt, blocked, surface }. Partagé par la voiture du joueur et le trafic.
import { nearestRoad, roadAllowed, settlementNear } from './roads.js';
import { SEA } from './shape.js';
import { P } from './cities/index.js';

export function createVehicleWorld(world, { solid = true } = {}) {
  return {
    /** Sol (relief, toits, rampes) ; l'eau est un fond plat juste sous la surface (la voiture flotte et ralentit : surface 'water'). */
    groundAt: (x, z) => {
      const g = world.groundAt(x, z);
      if (g < SEA - 0.4) return SEA - 0.4;
      if (g !== world.terrainAt(x, z)) return g;                          // toit, rampe : déjà la bonne hauteur
      const c = settlementNear(x, z);
      if (c && c.kind === 'city' && Math.abs(x - c.x) < 3 * P && Math.abs(z - c.z) < 3 * P) {    // rues de ville : tuiles posées 0,14 m au-dessus du sol aplati
        const dx = (((x - c.x) % P) + P) % P, dz = (((z - c.z) % P) + P) % P;
        if (dx < 5 || dx > P - 5 || dz < 5 || dz > P - 5) return g + 0.14;
      }
      const r = nearestRoad(x, z);                                       // la chaussée est dessinée 0,15 m au-dessus du relief : les roues roulent dessus
      return r.d < r.half + 0.3 && roadAllowed(x, z) > 0.95 ? g + 0.15 : g;
    },
    /** Obstacle (bâtiment, arbre, rocher…) → normale de l'obstacle vers le véhicule, sinon faux. */
    blocked: solid ? (x, z, r, alt) => { const o = world.push(x, z, world.groundAt(x, z) + (alt || 0), r); return o.hit ? { nx: o.nx, nz: o.nz } : false; } : () => false,
    surface(x, z) {
      const h = world.heightAt(x, z);
      if (h < SEA - 0.3) return 'water';
      const r = nearestRoad(x, z);
      if ((r.d < r.half + 0.6 && roadAllowed(x, z) > 0.5) || settlementNear(x, z)) return 'road';
      const b = world.biomeOf(x, z, h);
      return b === 'snow' ? 'snow' : b === 'desert' || b === 'badlands' || b === 'beach' ? 'sand' : 'grass';
    },
  };
}
