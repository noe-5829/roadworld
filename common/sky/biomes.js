// Climat par biome : le ciel change de ton et de météo selon l'endroit où l'on roule, sans aucun coût de rendu en plus
// (la brume est celle qui existe déjà, juste teintée ; la pluie et la neige sont les mêmes particules, simplement choisies selon le froid).
//   sky.setBiome('desert')           // à appeler quand le biome sous le joueur change (ou toutes les secondes : c'est gratuit)
//   sky.setDrawDistance(380)         // distance à laquelle le décor apparaît (rayon chargé par le monde) : la brume s'arrête juste avant → plus de pop-in visible
// Les identifiants sont ceux de `common/world` (`BIOME_FR`) plus `tundra` (Goofy et le futur biome Toundra). Un biome inconnu = « plaines ».
//   haze [r,g,b] : teinte de la brume lointaine (gardée à la luminosité du jour ou de la nuit : jamais de brume claire la nuit)
//   hazeAmt      : force de la teinte, 0..1
//   view         : multiplie la distance de vue (marais 0,6 : on voit moins loin)
//   cold         : la pluie devient neige
//   bias         : poids de la météo automatique (× le poids normal) ; 0 = n'arrive jamais ici
export const BIOME_CLIMATES = {
  ocean:    { haze: [0.72, 0.83, 0.93], hazeAmt: 0.26, view: 1.00, bias: { partly: 1.3, fog: 1.2, storm: 1.3 } },
  beach:    { haze: [0.80, 0.88, 0.95], hazeAmt: 0.24, view: 1.00, bias: { clear: 1.5, partly: 1.2, rain: 0.6 } },
  plains:   { haze: [0.80, 0.86, 0.92], hazeAmt: 0.06, view: 1.00, bias: {} },
  forest:   { haze: [0.78, 0.88, 0.82], hazeAmt: 0.20, view: 0.92, bias: { rain: 1.4, fog: 1.5, clear: 0.8 } },
  birch:    { haze: [0.84, 0.90, 0.84], hazeAmt: 0.18, view: 0.94, bias: { fog: 1.3, partly: 1.2 } },
  taiga:    { haze: [0.82, 0.88, 0.95], hazeAmt: 0.30, view: 0.86, cold: true, bias: { overcast: 1.5, fog: 1.6, snow: 2.5, rain: 0.3, storm: 0 } },
  tundra:   { haze: [0.86, 0.91, 0.98], hazeAmt: 0.38, view: 0.80, cold: true, bias: { overcast: 1.6, fog: 1.8, snow: 3.0, rain: 0, storm: 0, clear: 0.8 } },
  snow:     { haze: [0.86, 0.91, 0.98], hazeAmt: 0.36, view: 0.82, cold: true, bias: { overcast: 1.5, fog: 1.4, snow: 3.0, rain: 0, storm: 0 } },
  desert:   { haze: [0.95, 0.83, 0.62], hazeAmt: 0.50, view: 0.92, bias: { clear: 2.4, partly: 1.2, cloudy: 0.5, overcast: 0.2, rain: 0, storm: 0, fog: 0.1 } },
  badlands: { haze: [0.93, 0.74, 0.56], hazeAmt: 0.48, view: 0.92, bias: { clear: 2.0, partly: 1.2, overcast: 0.3, rain: 0.1, storm: 0.2, fog: 0.2 } },
  savanna:  { haze: [0.95, 0.87, 0.68], hazeAmt: 0.32, view: 0.96, bias: { clear: 1.7, partly: 1.2, rain: 0.7, fog: 0.3 } },
  jungle:   { haze: [0.66, 0.83, 0.70], hazeAmt: 0.44, view: 0.74, bias: { rain: 2.3, storm: 1.7, fog: 2.5, overcast: 1.4, clear: 0.4 } },
  swamp:    { haze: [0.72, 0.82, 0.66], hazeAmt: 0.48, view: 0.62, bias: { fog: 3.0, rain: 1.4, overcast: 1.4, clear: 0.3, partly: 0.6 } },
};
const FALLBACK = BIOME_CLIMATES.plains;
export const climateOf = (id) => BIOME_CLIMATES[id] || FALLBACK;

/** État mélangé en douceur (≈ 6 s) quand on change de biome. Aucune allocation par image. */
export function createBiomeClimate(THREE) {
  const cur = { hazeAmt: FALLBACK.hazeAmt, view: 1, cold: 0 }, haze = new THREE.Color(...FALLBACK.haze);
  const goal = { hazeAmt: FALLBACK.hazeAmt, view: 1, cold: 0 }, goalHaze = new THREE.Color(...FALLBACK.haze);
  let id = 'plains';
  return {
    cur, haze,
    get id() { return id; },
    set(next) {
      const c = climateOf(next); id = BIOME_CLIMATES[next] ? next : 'plains';
      goal.hazeAmt = c.hazeAmt; goal.view = c.view; goal.cold = c.cold ? 1 : 0; goalHaze.setRGB(...c.haze);
      return c;
    },
    /** Retourne true tant que quelque chose bouge encore (le ciel sait alors qu'il doit se recalculer). */
    update(dt) {
      const k = 1 - Math.exp(-dt / 2.6);
      cur.hazeAmt += (goal.hazeAmt - cur.hazeAmt) * k; cur.view += (goal.view - cur.view) * k; cur.cold += (goal.cold - cur.cold) * k; haze.lerp(goalHaze, k);
      return Math.abs(goal.hazeAmt - cur.hazeAmt) + Math.abs(goal.view - cur.view) + Math.abs(goal.cold - cur.cold) > 0.003;
    },
  };
}
