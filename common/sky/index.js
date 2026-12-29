// Ciel, soleil, lune, nuages, météo, brouillard, lumières et ombres — API du contrat §6 (docs/CONTRACT.md), détails dans AGENT.md.
//   const sky = createSky(ctx, { style:'realistic'|'flat', dayLengthSec, startHour, plan, weather, stars, clouds, shadows });
//   à chaque pas : sky.update(dt); sky.follow(positionCaméraOuJoueur);
//   météo : sky.weather.set('rain', { duration: 20 }); sky.weather.auto(true);
// Ce module possède : la lumière directionnelle (soleil le jour, lune la nuit), l'hémisphérique, le brouillard et la couleur de fond.
import { createBiomeClimate } from './biomes.js';
import { createClock } from './plan.js';
import { createPalette, isSrgbOut } from './palette.js';
import { createDome } from './dome.js';
import { createHorizon } from './horizon.js';
import { createSurface } from './surface.js';
import { createStars } from './stars.js';
import { createFlatClouds } from './flatclouds.js';
import { createShadowRig } from './shadows.js';
import { createWeather } from './weather.js';
import { createPrecip } from './precip.js';

export { DEFAULT_PLAN, SESSION_PLAN, SESSION_CYCLE } from './plan.js';
export { WEATHER_NAMES, WEATHER_LABELS_FR, PRESETS as WEATHER_PRESETS } from './weather.js';
export { attachSkyDebug } from './debug.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lum = (c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
/** Rapproche la couleur c d'un gris de luminance l (teinté par tr,tg,tb) de la fraction k. */
const toGrey = (c, k, l, tr, tg, tb) => { c.r += (l * tr - c.r) * k; c.g += (l * tg - c.g) * k; c.b += (l * tb - c.b) * k; return c; };
/** Plancher de luminosité (par composante), pondéré par k : empêche le ciel couvert de nuit de tomber au noir total. */
const floorCol = (c, r, g, b, k) => { c.r = Math.max(c.r, r * k); c.g = Math.max(c.g, g * k); c.b = Math.max(c.b, b * k); return c; };
const CLOUDQ = { low: 1, medium: 2, high: 3 };
const STARS = { low: 600, medium: 1000, high: 1400 };
const FALLBACK_TIER = { shadowMapSize: 1024, shadowDistance: 80, viewDistance: 500 };

/**
 * @param {object} ctx
 * @param {{style?:'realistic'|'flat', dayLengthSec?:number, startHour?:number, plan?:Array<{hour:number,at?:number,sec?:number}>,
 *   weather?:string, weatherAuto?:boolean|object, weatherSeed?:number, precipitation?:boolean,
 *   stars?:boolean, clouds?:boolean, cloudCover?:number, shadows?:boolean, shadowsHalfRate?:boolean, fog?:boolean, fogRange?:boolean,
 *   sunAzimuth?:number, moonPhase?:number, sunIntensity?:number, hemiIntensity?:number, nightLevel?:number, moonLight?:number, moonHeight?:number, surface?:boolean, horizon?:{heightAt:(x:number,z:number)=>number, sea?:number, biomeAt?:Function, roads?:{S:number,roadX:Function,roadZ:Function,halfWidth?:Function}}, autoFollow?:boolean, toneMapped?:boolean}} opts
 */
export { createHeadlightBeams } from './beams.js';
export { BIOME_CLIMATES } from './biomes.js';
export { createStreetLights, createCarLights } from './nightlights.js';
export function createSky(ctx, opts = {}) {
  const THREE = ctx.THREE;
  const flat = opts.style === 'flat';
  const pal = createPalette(ctx, flat);
  const clock = createClock({ dayLengthSec: opts.dayLengthSec, startHour: opts.startHour, plan: opts.plan });
  const tier = () => (ctx.perf && ctx.perf.tier) || FALLBACK_TIER;
  const quality = () => (ctx.perf && ctx.perf.quality) || 'medium';
  const emit = (name, data) => { if (ctx.events) ctx.events.emit(name, data); };

  // Météo (nombres seulement) : couverture, grisaille, brouillard, pluie, vent… lus par le ciel, les particules et les jeux
  const weather = createWeather({ initial: opts.weather || 'partly', seed: opts.weatherSeed, emit });
  if (opts.cloudCover !== undefined) weather.setParam('cover', clamp(opts.cloudCover, 0, 1));
  if (opts.weatherAuto) weather.auto(opts.weatherAuto);

  const group = new THREE.Group();
  group.name = 'sky';
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.5);
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  group.add(hemi, sun, sun.target);

  // Dôme (1 appel), étoiles (1 appel), nuages-cubes du style plat (1 appel), pluie/neige/éclair (1 appel chacun, seulement quand ils sont visibles)
  const cloudsOn = opts.clouds !== false;
  const dome = createDome(ctx, { flat, cloudQuality: flat || !cloudsOn ? 0 : (opts.cloudQuality ?? CLOUDQ[quality()] ?? 2), srgbOut: pal.srgb });
  if (opts.toneMapped === false) dome.mesh.material.toneMapped = false;   // couleurs du ciel exactes même si le rendu a un tone mapping (léger raccord avec le brouillard)
  group.add(dome.mesh);
  let rainMem = 0, bowForced = null;                                      // arc-en-ciel : souvenir de la pluie récente
  const horizon = opts.horizon && typeof opts.horizon.heightAt === 'function' ? createHorizon(ctx, { ...opts.horizon, srgb: pal.srgb }) : null;   // relief lointain (voir horizon.js)
  if (horizon) ctx.scene.add(horizon.mesh);
  const surface = opts.surface ? createSurface(ctx) : null;                // sol mouillé, flaques, neige au sol (voir surface.js)
  const stars = opts.stars === false ? null : createStars(ctx, { count: 1400 });
  if (stars) { group.add(stars.points); stars.uniforms.uSharp.value = flat ? 1 : 0; stars.setCount(STARS[quality()] || 1000); if (!flat && cloudsOn) stars.link(dome.uniforms); }   // étoiles cachées par les nuages et la lueur de la lune
  const flatClouds = flat && cloudsOn ? createFlatClouds(ctx) : null;
  if (flatClouds) { if (opts.toneMapped === false) flatClouds.material.toneMapped = false; group.add(flatClouds.mesh); }
  const precip = opts.precipitation === false ? null : createPrecip(ctx, { flat, emit });
  if (precip) { precip.setQuality(quality()); group.add(precip.group); }
  weather.strike = (distance, intensity) => { if (precip) precip.strike(distance, intensity); };

  const rig = createShadowRig(ctx, sun, { flat, enabled: opts.shadows !== false, halfRate: !!opts.shadowsHalfRate });
  group.add(...rig.lights);                                              // lumière à zéro de la carte d'ombre proche : ajoutée APRÈS le soleil (ordre des lumières)
  rig.configure(tier());

  // Fond et brouillard : leur couleur suit l'horizon du ciel, donc le décor lointain se fond dans le ciel sans couture.
  if (!ctx.scene.background || !ctx.scene.background.isColor) ctx.scene.background = new THREE.Color();
  let ownFog = false, fogScale = 1, camDist = 0, drawDist = 0;      // drawDist : distance à laquelle le monde fait apparaître le décor (0 = inconnue)
  if (opts.fog !== false && !ctx.scene.fog) { ctx.scene.fog = new THREE.Fog(0xffffff, 100, 500); ownFog = true; }
  const fogRange = () => {
    const f = ctx.scene.fog;
    if (!f || !f.isFog || opts.fogRange === false) return;
    const vd = tier().viewDistance || 500;
    let near = vd * 0.38 * fogScale, far = vd * 0.97 * fogScale;
    if (drawDist > 0 && far > drawDist * 0.94) { const k = drawDist * 0.94 / far; near *= k; far *= k; }   // la brume se ferme juste avant que le décor apparaisse : plus de pop-in visible
    f.near = near + camDist; f.far = far + camDist;                                   // météo : l'échelle rétrécit la distance de vue ; camDist = recul de la caméra (vue de dessus)
  };
  fogRange();
  ctx.scene.add(group);

  // ----- état courant -----
  const sunDir = new THREE.Vector3(0, 1, 0);       // direction (unitaire) vers le soleil, constante en identité
  const moonDir = new THREE.Vector3(0, -1, 0);
  const lightDir = new THREE.Vector3(0, 1, 0);     // direction réelle de la lumière qui ombre (soleil, lune ou mélange)
  const tmp = new THREE.Vector3(), tmpB = new THREE.Vector3(), moonRight = new THREE.Vector3(), moonUp = new THREE.Vector3();
  const groundDay = new THREE.Color(0x8c7f5e), groundNight = new THREE.Color(0x161a24), white = new THREE.Color(1, 1, 1);   // en espace d'affichage
  const tmpCol = new THREE.Color(), fogCol = new THREE.Color(), hazeCol = new THREE.Color();
  // éclair : couleurs de référence (hors flash) et couleurs éclairées, pour tout remettre à l'identique après
  const hemiSky = new THREE.Color(), hemiGnd = new THREE.Color(), flashFog = new THREE.Color(), flashLit = new THREE.Color(); let lastFlash = 0;
  const climate = createBiomeClimate(THREE);
  const look = { color: new THREE.Color(), light: 1, white };                      // aspect de la pluie/neige (espace de travail)
  const azimuth = opts.sunAzimuth || 0, cosAz = Math.cos(azimuth), sinAz = Math.sin(azimuth);
  const moonPhase = clamp(opts.moonPhase ?? 0.8, 0, 1);
  const moonHeight = clamp(opts.moonHeight ?? 1, 0.2, 1), moonLightK = clamp(opts.moonLight ?? 1, 0, 4);   // moonHeight < 1 : la lune reste plus bas dans le ciel (visible derrière la voiture) ; moonLight : force de sa lumière
  const MOON_WARM = new THREE.Color(1.0, 0.80, 0.58);
  const U = dome.uniforms;
  U.uGlow.value.copy(pal.glow); U.uBelt.value.copy(pal.belt); U.uMoonCol.value.copy(pal.moon);
  { const ph = (1 - moonPhase) * Math.PI; U.uMoonLight.value.set(Math.sin(ph), 0, Math.cos(ph)); }

  let daylight = 1, brightness = 1, phase = '', elapsed = 0, count = 0, dirty = true, hasFollow = false, hemiBase = 0.5;
  const fp = { x: 0, y: 0, z: 0 };
  const starAxis = new THREE.Vector3(0.3, 0.9, 0.3).normalize();
  const flatSun = 0.36;                            // style plat : soleil bas (≤ ~21°) → ombres longues et plates

  function setDir(out, a, flatten) {              // trajectoire : est → zénith (légèrement vers l'avant, −Z) → ouest
    const s = Math.sin(a);
    let x = Math.cos(a), y = s * (flatten ? flatSun : 1), z = -0.35 * s;
    out.set(x * cosAz + z * sinAz, y, -x * sinAz + z * cosAz).normalize();
  }

  function refresh() {
    const hour = clock.hour;
    const a = ((hour - 6) / 12) * Math.PI;
    const s = Math.sin(a);                                           // hauteur réelle du soleil, sert aux couleurs et à la lumière du jour
    setDir(sunDir, a, flat);
    setDir(moonDir, a - Math.PI * Math.max(moonPhase, 0.04), flat);        // la lune suit le soleil de loin : écart (élongation) = phase × 180° → croissant près du soleil, pleine lune à l'opposé
    if (moonHeight < 1) { moonDir.y *= moonHeight; moonDir.normalize(); }
    daylight = ss(-0.15, 0.25, s - 0.08);
    const dusk = clamp(1 - Math.abs(s) / 0.32, 0, 1);
    const p = pal.sample(s);
    const W = weather.params, ov = W.overcast, dk = W.dark, fogAmt = clamp(1 - W.fog, 0, 1);
    if (!flat && climate.cur.hazeAmt > 0.004) {                         // climat du biome : la brume lointaine prend la teinte du pays (sable, vert de jungle, bleu froid)
      const lh0 = lum(p.hor), lt0 = Math.max(lum(climate.haze), 0.05);
      hazeCol.copy(climate.haze).multiplyScalar(lh0 / lt0);                    // même luminosité : jamais de brume claire la nuit
      p.hor.lerp(hazeCol, climate.cur.hazeAmt * (1 - 0.55 * ov));
    }

    // météo : grisaille et noirceur des couleurs du ciel et des nuages
    if (ov > 0.001 || dk > 0.001) {
      const lt = lum(p.top), lh = lum(p.hor), lc = lum(p.cloudLit), ls = lum(p.cloudShade);
      toGrey(p.top, ov, (lt + lh) * 0.5, 0.97, 1.0, 1.06);
      toGrey(p.hor, ov * 0.85, lh, 1.0, 1.0, 1.0);
      toGrey(p.cloudLit, ov * 0.8, lc * 0.88, 1.0, 1.0, 1.02);
      toGrey(p.cloudShade, ov, ls * 0.95, 1.0, 1.0, 1.05);
      p.top.multiplyScalar(1 - 0.64 * dk - 0.10 * ov); p.hor.multiplyScalar(1 - 0.40 * dk - 0.04 * ov);
      p.cloudLit.multiplyScalar(1 - 0.68 * dk); p.cloudShade.multiplyScalar(1 - 0.74 * dk);
      // la nuit sous les nuages reste un bleu-gris sombre lisible (jamais noir total)
      floorCol(p.top, 0.050, 0.060, 0.085, ov); floorCol(p.hor, 0.075, 0.085, 0.115, ov);
      floorCol(p.cloudLit, 0.065, 0.075, 0.100, ov); floorCol(p.cloudShade, 0.038, 0.044, 0.062, ov);
    }

    // phase
    const ph = daylight < 0.03 ? 'night' : s < 0.3 ? (hour < 12 ? 'dawn' : 'dusk') : 'day';
    if (ph !== phase) { phase = ph; emit('sky:phase', { phase }); }
    brightness = daylight * (1 - 0.45 * ov - 0.25 * dk);             // pour les jeux : allumer les phares quand c'est sombre (nuit, orage…)

    // ciel
    U.uTop.value.copy(p.top); U.uHor.value.copy(p.hor);
    U.uSunDir.value.copy(sunDir);
    const hl = Math.hypot(sunDir.x, sunDir.z) || 1;
    U.uSunAz.value.set(sunDir.x / hl, sunDir.z / hl);
    U.uSunCol.value.copy(p.sun);
    U.uSunAmt.value = ss(-0.05, 0.02, s) * (1 - W.sunDim);
    U.uSunVis.value = 1 - 0.92 * W.sunDim;
    U.uDusk.value = flat ? 0 : dusk * (1 - 0.7 * ov);
    U.uCloudLit.value.copy(p.cloudLit); U.uCloudShade.value.copy(p.cloudShade);
    U.uCover.value = W.cover; U.uSoft.value = W.soft; U.uFlat.value = W.flat; U.uDark.value = W.dark;
    const mEl = clamp(moonDir.y, 0, 1);
    const moonAmt = ss(-0.02, 0.12, moonDir.y) * (1 - daylight * 0.92) * (1 - 0.85 * ov) * (0.62 + 0.38 * Math.sqrt(mEl));   // un peu voilée près de l'horizon (plus d'air)
    U.uMoonCol.value.copy(pal.moon).lerp(MOON_WARM, Math.pow(1 - mEl, 3) * 0.6);                                          // jaune-orangé quand elle est basse
    U.uMoonR.value = 0.028 * (1 + 0.10 * (1 - mEl));                                                                      // un peu plus grosse près de l'horizon
    U.uMoonAmt.value = moonAmt;
    U.uMoonDir.value.copy(moonDir);
    moonRight.copy(moonDir).cross(tmp.set(0, 1, 0));
    if (moonRight.lengthSq() < 1e-6) moonRight.set(1, 0, 0);
    moonRight.normalize(); moonUp.copy(moonRight).cross(moonDir);
    U.uMoonRight.value.copy(moonRight); U.uMoonUp.value.copy(moonUp);
    U.uMoonLight.value.set(sunDir.dot(moonRight), sunDir.dot(moonUp), -sunDir.dot(moonDir)).normalize();   // le côté éclairé regarde le vrai soleil (phase et inclinaison justes)
    if (stars) {                                                     // elles apparaissent quand le soleil passe sous l'horizon, et disparaissent sous les nuages ou la brume
      const v = (1 - ss(-0.2, 0.0, s)) * clamp(1 - ss(0.35, 0.9, W.cover) * 0.97 - fogAmt, 0, 1);
      stars.uniforms.uVis.value = v; stars.points.visible = v > 0.01;
    }
    if (flatClouds) { pal.work(p.cloudLit, flatClouds.material.color); flatClouds.setCover(W.cover); }

    // brouillard : couleur identique dans le ciel et sur le décor lointain (aucun raccord visible) ; distance rétrécie par la météo
    fogCol.copy(p.hor);
    if (fogAmt > 0.001) toGrey(fogCol, clamp(fogAmt * 1.3, 0, 1), lum(p.hor), 0.98, 1.0, 1.03);
    fogCol.multiplyScalar(1 - 0.30 * dk);
    if (!flat && climate.cur.hazeAmt > 0.004 && fogAmt > 0.001) {            // brouillard épais : il garde la teinte du pays (sable roux, vert de marais, bleu froid)
      tmpCol.copy(climate.haze).multiplyScalar(lum(fogCol) / Math.max(lum(climate.haze), 0.05));
      fogCol.lerp(tmpCol, clamp(climate.cur.hazeAmt * 1.5, 0, 0.7) * Math.min(1, fogAmt * 1.4));
    }
    if (!flat) fogCol.lerp(pal.glow, dusk * 0.14 * (1 - fogAmt));
    U.uFogCol.value.copy(fogCol); U.uFog.value = clamp(fogAmt * 1.1, 0, 1);
    pal.work(p.hor, ctx.scene.background);
    if (ctx.scene.fog) ctx.scene.fog.color.copy(fogCol);          // Three r128 mélange la brume APRÈS l'encodage sRGB : sa couleur doit être en espace d'AFFICHAGE (comme le ciel), pas en linéaire
    fogScale = W.fog * climate.cur.view; fogRange();

    // lumières : le soleil le jour, la lune la nuit — la MÊME lumière change de direction/couleur quand son intensité est quasi nulle
    const sunDay = opts.sunIntensity ?? (flat ? 1.25 : 0.85);
    const sunI = sunDay * Math.pow(daylight, 0.9) * (1 - W.sunDim);
    const moonCloud = moonLightK > 1 ? (1 - 0.4 * ov) / (1 - 0.85 * ov) : 1;     // lune renforcée : sous les nuages la lumière diffuse reste lisible (le disque, lui, est toujours voilé)
    const moonI = (flat ? 0.22 : 0.17) * moonAmt * moonLightK * moonCloud;
    const wMoon = 1 - ss(0.0, 0.12, daylight);
    tmp.copy(sunDir); tmp.y = Math.max(tmp.y, flat ? 0.12 : 0.1); tmp.normalize();
    tmpB.copy(moonDir); tmpB.y = Math.max(tmpB.y, 0.3); tmpB.normalize();
    lightDir.copy(tmp).multiplyScalar(1 - wMoon).addScaledVector(tmpB, wMoon).normalize();
    sun.intensity = sunI * (1 - wMoon) + moonI * wMoon;
    tmpCol.copy(p.sun).lerp(white, (flat ? 0.45 : 0.15) + 0.35 * ov).lerp(pal.moonLight, wMoon);
    pal.work(tmpCol, sun.color);

    const hemiDay = opts.hemiIntensity ?? (flat ? 0.5 : 0.52), hemiNight = opts.nightLevel ?? (flat ? 0.34 : 0.22);
    const amb = ss(-0.3, 0.2, s);                                    // la lumière ambiante dure plus longtemps que le soleil direct
    // sous les nuages, une partie de la lumière directe devient lumière diffuse : l'ambiante monte quand le soleil se voile
    hemiBase = (hemiNight + (hemiDay - hemiNight) * amb) * (1 - 0.28 * dk) + 0.35 * sunDay * Math.pow(daylight, 0.9) * W.sunDim;
    tmpCol.copy(p.top).lerp(p.hor, 0.45).lerp(white, 0.2 * daylight);          // teinte chaude à l'aube et au crépuscule
    floorCol(tmpCol, 0.056, 0.082, 0.16, 1 - daylight);                // nuit : la lumière ambiante reste lisible, quelle que soit la météo
    pal.work(tmpCol, hemi.color);
    tmpCol.copy(groundNight).lerp(groundDay, daylight);
    pal.work(tmpCol, hemi.groundColor);

    // aspect de la pluie et de la neige : couleur de l'horizon éclaircie, plus sombre quand la lumière baisse
    tmpCol.copy(p.hor).lerp(white, 0.55).multiplyScalar(0.25 + 0.75 * amb);
    floorCol(tmpCol, 0.20, 0.22, 0.29, 1);                          // de nuit, la pluie reste visible (faible lueur)
    pal.work(tmpCol, look.color); look.light = amb;
    // nuit lisible (jeux à lune renforcée) : l'ambiante, presque noire, tire vers un bleu-gris, davantage quand les nuages voilent la lune ;
    // les longues ombres de lune s'adoucissent du même coup. De jour : rien (poids 0).
    const night = moonLightK > 1 ? 1 - daylight : 0;
    if (night > 0.001) {
      const bad = W.overcast;
      pal.work(tmpCol.setRGB(0.36, 0.43, 0.60), flashLit); hemi.color.lerp(flashLit, night * (0.55 + 0.3 * bad));
      pal.work(tmpCol.setRGB(0.20, 0.22, 0.28), flashLit); hemi.groundColor.lerp(flashLit, night * (0.45 + 0.3 * bad));
      hemiBase = Math.max(hemiBase, night * (0.75 + 0.2 * bad));
    }
    hemi.intensity = hemiBase;
    hemiSky.copy(hemi.color); hemiGnd.copy(hemi.groundColor);
    dirty = false;
  }
  refresh();

  const offs = [];
  if (ctx.events) {
    offs.push(ctx.events.on('perf:quality', () => {
      rig.configure(tier()); fogRange();
      const srgb = isSrgbOut(ctx);
      if (srgb !== pal.srgb) { pal.srgb = srgb; dome.setSrgbOut(srgb); dirty = true; }     // le noyau a changé l'encodage depuis la création
      if (!flat && cloudsOn && opts.cloudQuality === undefined) dome.setCloudQuality(CLOUDQ[quality()] ?? 2);
      if (stars) stars.setCount(STARS[quality()] || 1000);
      if (precip) precip.setQuality(quality());
    }));
  }
  const setWeather = weather.set;                                  // un changement de météo se voit tout de suite, sans attendre le prochain rafraîchissement
  weather.set = (name, o) => { setWeather(name, o); dirty = true; };

  const api = {
    group, sun, hemi, sunDir, moonDir, lightDir, weather,
    get daylight() { return daylight; },
    /** Lumière réellement disponible (jour × météo) : à utiliser pour allumer les phares. */
    get brightness() { return brightness; },
    /** Anneau de relief lointain (ou null) : `horizon.reset()` après une téléportation, `horizon.setVisible(false)` pour le couper. */
    horizon,
    /** Sol mouillé / enneigé (ou null) : `surface.wet`, `surface.snow`, `surface.set(mouillé, neige)` pour forcer. */
    surface,
    /** Force l'arc-en-ciel (0..1) ; null rend la main à la météo (essais). */
    setRainbow(v) { bowForced = v; },
    get rainbow() { return U.uRainbow.value; },
    /** Déclenche un éclair maintenant (essais, triches). Distance en mètres et force 0..1 facultatives. */
    strike(dist, intensity) { if (precip) precip.strike(dist, intensity); },
    get hour() { return clock.hour; },
    get phase() { return phase; },
    get dayLengthSec() { return clock.dayLengthSec; },
    get cloudCover() { return weather.params.cover; },
    get shadowsHalfRate() { return rig.halfRate; },
    /** Biome sous le joueur (identifiants de `common/world`, plus `tundra`) : teinte de la brume, distance de vue, tendances de la météo automatique, pluie → neige par grand froid.
     *  À appeler quand le biome change (ou chaque seconde : un biome identique ne coûte rien). Fondu en ~6 s. */
    setBiome(id) {
      if (id === climate.id && id !== undefined) return;
      const c = climate.set(id); weather.setClimate({ bias: c.bias, cold: !!c.cold }); dirty = true;
    },
    get biome() { return climate.id; },
    /** Distance (m) à laquelle le monde fait apparaître le décor : la brume se ferme juste avant (0 = ne rien faire). */
    setDrawDistance(m) { drawDist = Math.max(0, +m || 0); fogRange(); },
    /** Règle l'heure (0–24) immédiatement. */
    setTime(h) { clock.setHour(h); dirty = true; refresh(); },
    /** 0 = temps figé, 1 = normal, 10 = accéléré (pratique pour régler les couleurs). */
    setTimeScale(k) { clock.setSpeed(k); },
    setDayLength(sec) { clock.setDayLength(sec); },
    /** Remplace la courbe du temps (voir plan.js). */
    setPlan(plan) { clock.setPlan(plan); dirty = true; },
    /** Règle la couverture nuageuse (0 = ciel vide, 0,45 = éclaircies, 1 = couvert) sans changer d'état météo. */
    setCloudCover(c) { weather.setParam('cover', clamp(c, 0, 1)); dirty = true; },
    setShadowsHalfRate(on) { rig.halfRate = !!on; },
    /** Avance le cycle de dt secondes ; à appeler à chaque pas de jeu. */
    update(dt) {
      clock.advance(dt);
      weather.update(dt);
      if (climate.update(dt)) dirty = true;                     // fondu doux du climat quand on change de biome
      elapsed += dt;
      U.uTime.value = elapsed % 100000;
      U.uWind.value.set(0.004 + 0.012 * weather.wind, 0.0015 + 0.004 * weather.wind);   // les nuages vont plus vite quand il y a du vent
      if (dirty || (++count % 3) === 0) {                       // l'état change lentement : 20 mises à jour/s suffisent
        refresh();
        if (horizon) { const ce = ctx.camera.matrixWorld.elements; const Wp = weather.params; horizon.update({ x: ce[12], y: ce[13], z: ce[14] }, fogCol, daylight * (1 - 0.6 * Wp.overcast), clamp(Wp.fog * (1 - 0.7 * Wp.overcast), 0, 1), surface ? surface.snow : 0); }   // temps bouché : montagnes plus sombres et noyées
        if (stars) stars.uniforms.uRot.value.makeRotationAxis(starAxis, clock.u * Math.PI * 2);
      }
      if (stars) stars.uniforms.uTime.value = elapsed % 1000;
      const e = ctx.camera.matrixWorld.elements;
      if (!hasFollow && opts.autoFollow !== false) {            // jeu qui n'appelle pas follow() : on suit la caméra, ou le point qu'elle regarde au sol si elle regarde vers le bas
        const fy = -e[9];
        if (fy < -0.25 && e[13] > 0.5) { const t = Math.min(300, e[13] / -fy); fp.x = e[12] - e[8] * t; fp.y = 0; fp.z = e[14] - e[10] * t; }
        else { fp.x = e[12]; fp.y = e[13]; fp.z = e[14]; }
      }
      let reach = Math.hypot(e[12] - fp.x, e[13] - fp.y, e[14] - fp.z);
      if (horizon && ctx.scene.fog) {                                        // en volant, la brume recule avec la hauteur au-dessus du sol (sinon le terrain chargé est entièrement noyé)
        const room = ctx.camera.far * 0.95 - (ctx.scene.fog.far - camDist);
        reach = Math.max(reach, Math.min(Math.max(0, horizon.altitude - 60) * 1.2, Math.max(0, room)));
      }
      camDist += (reach - camDist) * Math.min(1, dt * 3);   // lissé : le brouillard ne saute pas
      let flash = 0;
      if (precip) { precip.update(dt, weather.params, fp, ctx.camera, look); flash = precip.flash; }
      // arc-en-ciel : après la pluie (souvenir ≈ 60 s), quand elle cesse et que le ciel se dégage, de jour ; la géométrie le limite au soleil bas
      const Wb = weather.params;
      rainMem = weather.rain > 0.15 ? Math.min(1, rainMem + dt / 5) : Math.max(0, rainMem - dt / 60);
      const bow = bowForced ?? rainMem * clamp(1 - (weather.rain - 0.05) / 0.3, 0, 1) * clamp((0.75 - Wb.overcast) / 0.5, 0, 1) * daylight * (1 - weather.snow);
      U.uRainbow.value = bow;
      if (surface) surface.update(dt, weather.rain, weather.snow, fogCol, ctx.perf.tier.viewDistance > 300 ? 0.44 * daylight * clamp(1 - Wb.overcast * 1.25, 0, 1) * clamp((Wb.cover - 0.22) / 0.2, 0, 1) : 0, Wb.cover, Wb.wind, daylight);   // sous 0,22 de couverture (grand soleil) : pas d'ombre, donc shader d'origine
      U.uFlash.value = flash; hemi.intensity = hemiBase + flash * 1.4;     // éclair : le ciel et le décor s'éclairent un instant
      if (flash > 0 || lastFlash > 0) {                                    // et aussi la brume, la couleur ambiante (la nuit elle est trop sombre pour que l'intensité suffise) et les montagnes
        lastFlash = flash;
        pal.work(flashLit.setRGB(0.75, 0.82, 1.0), flashLit);
        const fk = flash * (1 - 0.7 * daylight);                          // de jour, l'intensité suffit (sinon tout est délavé)
        hemi.color.copy(hemiSky).lerp(flashLit, 0.6 * fk); hemi.groundColor.copy(hemiGnd).lerp(flashLit, 0.3 * fk);
        flashFog.setRGB(Math.min(1, fogCol.r + 0.225 * flash), Math.min(1, fogCol.g + 0.246 * flash), Math.min(1, fogCol.b + 0.3 * flash));   // même ajout que le dôme (0,3 × couleur d'éclair)
        if (ctx.scene.fog) ctx.scene.fog.color.copy(flashFog);
        if (horizon) { const ce = ctx.camera.matrixWorld.elements, Wp = weather.params; horizon.update({ x: ce[12], y: ce[13], z: ce[14] }, flashFog, daylight * (1 - 0.6 * Wp.overcast), clamp(Wp.fog * (1 - 0.7 * Wp.overcast) + 0.5 * flash, 0, 1)); }
      }
      rig.set(fp.x, fp.y, fp.z, lightDir);
      rig.apply();
      if (flatClouds) { flatClouds.follow(fp.x, fp.z); flatClouds.update(dt, 2 + 6 * weather.wind); }
      hasFollow = false;
    },
    /** Position (scène) de la caméra ou du joueur : la lumière, les ombres et la pluie la suivent. Le dôme n'en a pas besoin (jamais rattrapé). */
    follow(position) { fp.x = position.x; fp.y = position.y || 0; fp.z = position.z; hasFollow = true; },
    dispose() {
      offs.forEach((off) => off && off());
      ctx.scene.remove(group);
      rig.dispose(); dome.dispose();
      if (horizon) { ctx.scene.remove(horizon.mesh); horizon.dispose(); }
      if (surface) surface.dispose();
      if (stars) stars.dispose();
      if (flatClouds) flatClouds.dispose();
      if (precip) precip.dispose();
      if (ownFog) ctx.scene.fog = null;
    },
  };
  return api;
}
