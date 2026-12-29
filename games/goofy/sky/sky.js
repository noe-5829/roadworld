// Ciel de Goofy : c'est le ciel commun (`common/sky`), le même que Libre : soleil, nuages à relief, lune à phases, étoiles cachées par les nuages,
// météo, ombres en deux zones, jour court et nuit qui tombe vite (plan de Libre : `SESSION_PLAN`). Il remplace celui de la v17 (dôme maison, lune en sphère).
// Le violet de Goofy ne concerne que l'interface : le ciel garde ses vraies couleurs.
// Appelé UNE fois par `render/render.js`, APRÈS la création de `scene` et de la caméra (le ciel prend le brouillard de la scène) :
//   const gsky = createGoofySky(ctx, GS);  puis, à chaque pas : gsky.tick(dt) ; et, à chaque image de `syncScene` : gsky.sky.follow(joueur).
// `tick` suit aussi le biome du joueur (`GS.curBiome`) et le rayon de chunks (`GS.R` × `CH`) : voir `common/sky/biomes.js`.
// Vérifications à la main : ?hour=22 · ?weather=rain|snow|fog|storm|clear|partly|cloudy|overcast (comme Libre).
import { createSky, SESSION_PLAN, SESSION_CYCLE } from '../../../common/sky/index.js';
import { CH, heightAt, biomeAt, BW, WATER, ROAD_SP, wig, uOrigin } from '../world/world-1.js';

// Biomes de Chaos Road (indices `B_*` de world-1.js) → identifiants du climat de `common/sky/biomes.js`.
const CLIMATE_OF = ['tundra', 'taiga', 'plains', 'forest', 'jungle', 'savanna', 'desert', 'badlands', 'swamp', 'birch'];

// Horizon lointain : `heightAt` / `biomeAt` du monde écrivent les poids de biome `BW` (lus ensuite par le jeu) : on les rend tels qu'on les a trouvés.
const keptBW = new Float32Array(10);
const heightKept = (x, z) => { keptBW.set(BW); const h = heightAt(x, z); BW.set(keptBW); return h; };
const biomeKept = (x, z) => {
  keptBW.set(BW); biomeAt(x, z);
  let b = 0; for (let i = 1; i < BW.length; i++) if (BW[i] > BW[b]) b = i;
  BW.set(keptBW); return b === 0 ? 'snow' : CLIMATE_OF[b];                       // la toundra est enneigée
};

export function createGoofySky(ctx, GS) {
  const qs = new URLSearchParams(location.search);
  const sky = createSky(ctx, {
    horizon: { heightAt: heightKept, sea: WATER, biomeAt: biomeKept, origin: () => uOrigin.value,   // montagnes, biomes et autoroutes au loin
      roads: { S: ROAD_SP, roadX: (k, z) => k * ROAD_SP + wig(z, k) } },
    style: 'realistic', dayLengthSec: SESSION_CYCLE, plan: SESSION_PLAN,
    startHour: qs.has('hour') ? +qs.get('hour') : 9,
    weather: qs.get('weather') || 'partly', weatherAuto: qs.get('weather') ? false : { minSec: 100, maxSec: 280 },
    stars: true, clouds: true, shadows: true, nightLevel: 0.55,
    moonLight: 3, moonHeight: 0.5,                     // nuit lisible : la lune éclaire 3 fois plus et reste plus bas dans le ciel (visible derrière la voiture, ombres longues)
  });
  GS.daylight = 1; GS.sky = sky;                       // le panneau de triche règle l'heure et la météo par là
  let lastBiome = -2, lastDraw = -1;
  return {
    sky, hemi: sky.hemi, sun: sky.sun, skyGroup: sky.group, lightDir: sky.lightDir,
    /** Un pas de ciel : avance l'heure et la météo, puis prévient le reste du jeu (jour/nuit : phares, fenêtres allumées). */
    tick(dt) {
      // climat du pays traversé (brume teintée, météo plausible, pluie → neige au froid) et brume qui se ferme avant le bord des chunks chargés
      const b = GS.curBiome;
      if (b !== lastBiome) { lastBiome = b; sky.setBiome(CLIMATE_OF[b] || 'plains'); }
      const draw = (GS.R || 0) * CH;
      if (draw !== lastDraw) { lastDraw = draw; sky.setDrawDistance(draw); }
      sky.update(dt);
      GS.daylight = sky.daylight;
      GS.head.intensity = (1 - GS.daylight) * 4;
      GS.updateWindows(GS.daylight);
    },
  };
}
