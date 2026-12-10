// Contenu des blocs entre les routes : ville (immeubles), banlieue, campagne, désert, neige — tout en blocs de couleur, construit en code.
import { buildCity } from './city.js';
import { buildRural } from './rural.js';

// Lisière : près d'un bord, quelques éléments caractéristiques du biome voisin (pins vers la neige, cactus vers le désert…) → transition douce.
const FRINGE = { country: ['tree', 'bush'], suburb: ['tree', 'bush'], desert: ['cactus', 'rock'], snow: ['pine', 'pine', 'rock'], city: [], port: [] };
function fringe(G, id) {
  const { x0, z0, x1, z1 } = G, cx = G.cx, cz = G.cz, R = G.rnd;
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const nb = G.neighbor(cx + dx, cz + dz); if (!nb || nb === id || !(FRINGE[nb] || []).length) continue;
    for (let i = 0; i < 6; i++) {
      const t = R(), d = 11 + R() * 16;                                   // au-delà de la route et du trottoir
      const x = dx ? (dx < 0 ? x0 + d : x1 - d) : x0 + 8 + t * (x1 - x0 - 16), z = dz ? (dz < 0 ? z0 + d : z1 - d) : z0 + 8 + t * (z1 - z0 - 16);
      if (R() < (d - 11) / 18) continue;
      if (G.free(x, z, 2)) G.prop(FRINGE[nb][(R() * FRINGE[nb].length) | 0], x, z, R() * 6.28, 0.9 + R() * 0.3);
    }
  }
}

export function buildBlock(G, id) {
  if (id === 'city') buildCity(G); else buildRural(G, id);
  if (id !== 'city') fringe(G, id);
  if (id === 'country') G.deco(16); else if (id === 'suburb') G.deco(10); else if (id === 'city') G.deco(2);     // petites fleurs en blocs
}
