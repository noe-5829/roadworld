// Variété du trafic : les véhicules croisés ne doivent JAMAIS ressembler à celui du joueur (modèle ET couleur différents)
// et ne doivent pas se répéter à la suite. Le jeu appelle picker.next() à chaque apparition d'un véhicule de trafic.
import { ALL } from './build.js';
import { hasGlb } from './glb.js';

/** Peintures de trafic (couleurs d'écran) : assez variées pour que deux voisins se distinguent de loin. */
export const TRAFFIC_COLORS = [0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60, 0xecf0f1, 0x34495e, 0xe67e22, 0x8e44ad, 0x16a085, 0xe26858, 0x7f8c8d, 0x1abc9c, 0xd35400, 0x2c3e50, 0xf5cba7, 0x9b2335];
// modèles de trafic : poids (plus c'est courant, plus c'est fréquent)
const ROAD = { compact: 5, sedan: 6, taxi: 2, suv: 3, pickup: 3, van: 3, sport: 1.5, truck: 1.5, bus: 1, ambulance: 0.4 };
// modèles qui n'existent qu'avec les packs Kenney / Quaternius : proposés seulement s'ils sont chargés (opts.ctx)
const GLB_EXTRA = { berline_b: 3, coupe: 1.2 };
const QUIRKY = { tracteur: 1, moto: 1.5, glacier: 0.7, limousine: 0.6, citerne: 0.8, camion_pompiers: 0.4, kart: 0.5, buggy: 0.5 };

function hsl(hex) {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: ((h * 60) + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
}
/** Deux peintures « se ressemblent » : même teinte (±35°) et luminosité voisine, ou deux gris/blancs proches. */
export function similarColor(a, b) {
  const A = hsl(a), B = hsl(b);
  if (A.s < 0.18 && B.s < 0.18) return Math.abs(A.l - B.l) < 0.25;
  const dh = Math.min(Math.abs(A.h - B.h), 360 - Math.abs(A.h - B.h));
  return dh < 35 && Math.abs(A.l - B.l) < 0.3 && Math.abs(A.s - B.s) < 0.5;
}

/**
 * @param {{player?:{model:string,color?:number}, rng?:()=>number, originals?:boolean, include?:string[], exclude?:string[], memory?:number}} opts
 *   style : 'lowpoly' réduit la part des modèles en boîtes (camion, bus, fourgon, pick-up) ;
 *   ctx : si fourni, les modèles Kenney/Quaternius supplémentaires déjà chargés entrent dans le tirage (plus de variété) ;
 *   player : le véhicule du joueur (jamais le même modèle, jamais une peinture voisine) ; include : modèles en plus (ex. 'police_patrol') ;
 *   originals : autorise les silhouettes originales de trafic (tracteur, moto, glacier…) ; memory : combien de tirages récents à éviter.
 */
export function createTrafficPicker(opts = {}) {
  const rng = opts.rng || Math.random, recentM = [], recentC = [], mem = opts.memory ?? 4, pl = opts.player || {};
  const pool = { ...ROAD, ...(opts.originals ? QUIRKY : {}) };
  // style lowpoly : les modèles en code les moins jolis (boîtes) sont rares, les voitures Quaternius sont favorisées quand elles sont chargées
  if (opts.style === 'lowpoly') Object.assign(pool, { pickup: 1.2, van: 1.2, truck: 0.5, bus: 0.4, ambulance: 0.3, compact: 2 });
  if (opts.ctx) for (const [m, w] of Object.entries(GLB_EXTRA)) if (hasGlb(opts.ctx.THREE, m)) pool[m] = w;
  for (const m of opts.include || []) pool[m] = pool[m] || 1;
  for (const m of opts.exclude || []) delete pool[m];
  delete pool[pl.model];
  const ids = Object.keys(pool).filter((m) => ALL[m]);
  const pickWeighted = (list, w) => { let t = list.reduce((a, k) => a + w(k), 0), r = rng() * t; for (const k of list) { r -= w(k); if (r <= 0) return k; } return list[list.length - 1]; };
  return {
    /** Renvoie { model, color } : color est la peinture conseillée (fixe pour taxi, police, ambulance…). */
    next() {
      let model = pickWeighted(ids.filter((m) => !recentM.includes(m)).length ? ids.filter((m) => !recentM.includes(m)) : ids, (m) => pool[m]);
      const fixed = ALL[model].base ? ['taxi', 'ambulance', 'police_patrol', 'police_interceptor', 'police_swat'].includes(model) : model === 'taxi';
      let color = ALL[model].color ?? 0xcccccc;
      if (!fixed) {
        const ok = TRAFFIC_COLORS.filter((c) => !recentC.includes(c) && (pl.color === undefined || !similarColor(c, pl.color)));
        const list = ok.length ? ok : TRAFFIC_COLORS.filter((c) => pl.color === undefined || !similarColor(c, pl.color));
        color = list[(rng() * list.length) | 0] ?? TRAFFIC_COLORS[0];
      } else if (pl.color !== undefined && similarColor(color, pl.color) && !['taxi', 'ambulance'].includes(model)) { /* police : peinture d'office, le modèle diffère déjà */ }
      recentM.push(model); recentC.push(color);
      while (recentM.length > mem) recentM.shift(); while (recentC.length > mem + 2) recentC.shift();
      return { model, color };
    },
  };
}
