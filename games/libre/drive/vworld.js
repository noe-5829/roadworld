// Le monde vu par les véhicules du module 4 : { groundAt, blocked, surface }. Partagé par la voiture du joueur et le trafic.
import { nearestRoad, roadAllowed, settlementNear } from '../world/roads.js';
import { SEA } from '../world/index.js';

export function createVehicleWorld(world, { solid = true } = {}) {
  return {
    /** Sol (relief, toits, rampes) ; l'eau est un fond plat juste sous la surface (la voiture flotte et ralentit : surface 'water'). */
    groundAt: (x, z) => { const g = world.groundAt(x, z); return g < SEA - 0.4 ? SEA - 0.4 : g; },
    /** Obstacle (bâtiment, arbre, rocher…) → normale de l'obstacle vers le véhicule, sinon faux. */
    blocked: solid ? (x, z, r, alt) => { const o = world.push(x, z, world.groundAt(x, z) + (alt || 0), r); return o.hit ? { nx: o.nx, nz: o.nz } : false; } : () => false,
    surface(x, z) {
      const h = world.heightAt(x, z);
      if (h < SEA - 0.3) return 'water';
      const r = nearestRoad(x, z);
      if ((r.d < r.half + 0.6 && roadAllowed(x, z) > 0.5) || settlementNear(x, z)) return 'road';
      const b = world.biomeOf(x, z, h);
      return b === 'snow' ? 'snow' : b === 'desert' || b === 'beach' ? 'sand' : 'grass';
    },
  };
}
