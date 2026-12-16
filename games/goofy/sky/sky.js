// Ciel de Goofy : c'est le ciel commun (`common/sky`), le même que Libre : soleil, nuages à relief, lune à phases, étoiles cachées par les nuages,
// météo, ombres en deux zones, jour court et nuit qui tombe vite (plan de Libre : `SESSION_PLAN`). Il remplace celui de la v17 (dôme maison, lune en sphère).
// Le violet de Goofy ne concerne que l'interface : le ciel garde ses vraies couleurs.
// Appelé UNE fois par `render/render.js`, APRÈS la création de `scene` et de la caméra (le ciel prend le brouillard de la scène) :
//   const gsky = createGoofySky(ctx, GS);  puis, à chaque pas : gsky.tick(dt) ; et, à chaque image de `syncScene` : gsky.sky.follow(joueur).
// Vérifications à la main : ?hour=22 · ?weather=rain|snow|fog|storm|clear|partly|cloudy|overcast (comme Libre).
import { createSky, SESSION_PLAN, SESSION_CYCLE } from '../../../common/sky/index.js';

export function createGoofySky(ctx, GS) {
  const qs = new URLSearchParams(location.search);
  const sky = createSky(ctx, {
    style: 'realistic', dayLengthSec: SESSION_CYCLE, plan: SESSION_PLAN,
    startHour: qs.has('hour') ? +qs.get('hour') : 9,
    weather: qs.get('weather') || 'partly', weatherAuto: qs.get('weather') ? false : { minSec: 100, maxSec: 280 },
    stars: true, clouds: true, shadows: true, nightLevel: 0.55,
  });
  GS.daylight = 1;
  return {
    sky, hemi: sky.hemi, sun: sky.sun, skyGroup: sky.group, lightDir: sky.lightDir,
    /** Un pas de ciel : avance l'heure et la météo, puis prévient le reste du jeu (jour/nuit : phares, fenêtres allumées). */
    tick(dt) {
      sky.update(dt);
      GS.daylight = sky.daylight;
      GS.head.intensity = (1 - GS.daylight) * 7;
      GS.updateWindows(GS.daylight);
    },
  };
}
