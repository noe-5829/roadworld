// Météo : états nommés, passages en douceur de l'un à l'autre, mode automatique (enchaînement plausible, graine réglable).
// Ce fichier ne dessine rien : il calcule des nombres (couverture nuageuse, pluie, brouillard…) que le ciel, les particules et les jeux lisent.
//
//   sky.weather.set('rain', { duration: 20 });   // passe à la pluie en 20 s
//   sky.weather.auto(true);                      // la météo change toute seule
//   sky.weather.rain / .wetness / .wind          // à lire par les jeux (route mouillée, son de pluie, arbres qui bougent…)
//
// Événement `sky:weather { state, from, duration, done }` : au début d'un changement (done:false) puis à la fin (done:true).

/** Réglages cibles de chaque état. Tous les nombres vont de 0 à 1 (sauf fog : échelle de la distance de brouillard, 1 = normal, petit = dense). */
export const PRESETS = {
  //            couverture, douceur des bords, aplat (peu de relief), noirceur, grisaille, soleil voilé, brouillard, pluie, neige, vent, éclairs
  clear:    { cover: 0.18, soft: 0.20, flat: 0.00, dark: 0.00, overcast: 0.00, sunDim: 0.00, fog: 1.00, rain: 0.00, snow: 0.00, wind: 0.22, lightning: 0 },
  partly:   { cover: 0.45, soft: 0.20, flat: 0.00, dark: 0.00, overcast: 0.05, sunDim: 0.04, fog: 1.00, rain: 0.00, snow: 0.00, wind: 0.30, lightning: 0 },
  cloudy:   { cover: 0.74, soft: 0.34, flat: 0.30, dark: 0.12, overcast: 0.38, sunDim: 0.42, fog: 0.90, rain: 0.00, snow: 0.00, wind: 0.40, lightning: 0 },
  overcast: { cover: 1.00, soft: 0.62, flat: 0.80, dark: 0.28, overcast: 0.80, sunDim: 0.82, fog: 0.70, rain: 0.00, snow: 0.00, wind: 0.40, lightning: 0 },
  fog:      { cover: 1.00, soft: 0.70, flat: 0.80, dark: 0.04, overcast: 0.80, sunDim: 0.72, fog: 0.14, rain: 0.00, snow: 0.00, wind: 0.06, lightning: 0 },
  rain:     { cover: 1.00, soft: 0.72, flat: 0.88, dark: 0.52, overcast: 0.90, sunDim: 0.90, fog: 0.42, rain: 0.65, snow: 0.00, wind: 0.55, lightning: 0 },
  storm:    { cover: 1.00, soft: 0.78, flat: 0.50, dark: 0.88, overcast: 1.00, sunDim: 0.97, fog: 0.30, rain: 1.00, snow: 0.00, wind: 0.95, lightning: 1 },
  snow:     { cover: 1.00, soft: 0.85, flat: 0.90, dark: 0.12, overcast: 0.82, sunDim: 0.84, fog: 0.30, rain: 0.00, snow: 0.95, wind: 0.25, lightning: 0 },
};
export const WEATHER_NAMES = Object.keys(PRESETS);
export const WEATHER_LABELS_FR = { clear: 'Dégagé', partly: 'Éclaircies', cloudy: 'Nuageux', overcast: 'Couvert', fog: 'Brouillard', rain: 'Pluie', storm: 'Orage', snow: 'Neige' };

// Qui peut suivre qui en mode automatique (poids). L'orage ne vient qu'après la pluie ou le ciel couvert ; la neige est facultative.
const NEXT = {
  clear:    { partly: 5, cloudy: 2, fog: 1 },
  partly:   { clear: 4, cloudy: 4, overcast: 1, fog: 1 },
  cloudy:   { partly: 3, overcast: 3, rain: 3, clear: 1 },
  overcast: { cloudy: 3, rain: 4, fog: 1, partly: 1 },
  fog:      { partly: 3, clear: 2, overcast: 2, cloudy: 1 },
  rain:     { overcast: 4, storm: 2, cloudy: 3, partly: 1 },
  storm:    { rain: 5, overcast: 2, cloudy: 1 },
  snow:     { overcast: 4, cloudy: 3, partly: 2, clear: 1 },
};
const KEYS = Object.keys(PRESETS.clear);
const smooth = (t) => t * t * (3 - 2 * t);

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * @param {{initial?:string, seed?:number, emit?:(name:string, data:object)=>void}} o
 */
export function createWeather(o = {}) {
  const emit = o.emit || (() => {});
  const rnd = mulberry32(o.seed ?? 20261202);
  const cur = { ...PRESETS[o.initial] || PRESETS.partly };     // valeurs actuelles (mélangées), modifiées en place : aucune allocation par image
  const from = { ...cur };
  let to = { ...cur };
  let state = PRESETS[o.initial] ? o.initial : 'partly', target = state;
  let t = 1, duration = 1;                                     // progression du changement en cours
  let autoOn = false, autoCfg = { minSec: 70, maxSec: 200, snow: false }, hold = 0;
  let wetness = 0, snowCover = 0;
  let climate = { bias: null, cold: false };           // climat du biome (voir biomes.js) : pèse sur la météo automatique

  function pick(table) {
    // poids de chaque météo suivante : poids normal × tendance du biome ; au froid la pluie devient neige ; l'orage n'existe pas par grand froid
    const wts = []; let sum = 0;
    for (const k in table) {
      let key = k, wt = table[k], bias = climate.bias;
      if (climate.cold && k === 'rain') { key = 'snow'; wt *= (bias && bias.snow) ?? 1; }
      else if (k === 'snow' && !autoCfg.snow && !climate.cold) continue;
      else if (bias && bias[k] !== undefined) wt *= bias[k];
      if (wt > 0) { wts.push(key, wt); sum += wt; }
    }
    let r = rnd() * sum;
    for (let i = 0; i < wts.length; i += 2) { r -= wts[i + 1]; if (r <= 0) return wts[i]; }
    return 'partly';
  }

  const w = {
    /** Valeurs actuelles (lecture seule) : cover soft flat dark overcast sunDim fog rain snow wind lightning */
    params: cur,
    get state() { return state; },          // état d'où l'on vient / où l'on est (change à mi-parcours)
    get target() { return target; },        // état vers lequel on va
    get transitioning() { return t < 1; },
    get rain() { return cur.rain; },        // 0..1, intensité de la pluie
    get snow() { return cur.snow; },
    get wind() { return cur.wind; },        // 0..1
    get fog() { return cur.fog; },          // échelle de visibilité (1 = normal)
    get wetness() { return wetness; },      // 0..1, sol mouillé (monte sous la pluie, sèche ensuite)
    get snowCover() { return snowCover; },  // 0..1, neige au sol (monte sous la neige, fond ensuite)
    names: WEATHER_NAMES, labels: WEATHER_LABELS_FR,
    /** Passe à un état en `duration` secondes (0 = tout de suite). */
    set(name, opts = {}) {
      const p = PRESETS[name];
      if (!p) throw new Error('météo inconnue : ' + name + ' (choix : ' + WEATHER_NAMES.join(', ') + ')');
      const d = opts.duration ?? 25;
      for (const k of KEYS) { from[k] = cur[k]; to[k] = p[k]; }
      const prev = state;
      target = name; duration = Math.max(0.001, d); t = d <= 0 ? 1 : 0;
      if (d <= 0) { for (const k of KEYS) cur[k] = p[k]; state = name; }
      emit('sky:weather', { state: name, from: prev, duration: d, done: d <= 0 });
    },
    /** Règle une seule valeur tout de suite (ex. couverture nuageuse) sans changer d'état. */
    setParam(key, value) { cur[key] = value; from[key] = value; to[key] = value; },
    /** Mode automatique : `true`/`false`, ou { minSec, maxSec, snow, seed }. */
    auto(on = true) {
      if (typeof on === 'object') { autoCfg = { ...autoCfg, ...on }; autoOn = true; } else autoOn = !!on;
      hold = autoCfg.minSec + rnd() * (autoCfg.maxSec - autoCfg.minSec);
      return w;
    },
    get automatic() { return autoOn; },
    /** Climat du biome : { bias: { rain: 0, clear: 2, … }, cold }. En mode automatique, une météo devenue impossible (pluie dans le désert) se dissipe en ~25 s. */
    setClimate(c) {
      climate = { bias: (c && c.bias) || null, cold: !!(c && c.cold) };
      if (!autoOn) return;
      const bad = (k) => (climate.bias && climate.bias[k] === 0) || (climate.cold && (k === 'rain' || k === 'storm')) || (!climate.cold && k === 'snow' && !autoCfg.snow);
      if (bad(target)) { let n = pick(NEXT[target] || NEXT.cloudy); if (bad(n) || n === target) n = 'partly'; w.set(n, { duration: 22 + rnd() * 10 }); }
    },
    update(dt) {
      if (t < 1) {
        t = Math.min(1, t + dt / duration);
        const e = smooth(t);
        for (const k of KEYS) cur[k] = from[k] + (to[k] - from[k]) * e;
        if (t >= 0.5 && state !== target) state = target;
        if (t >= 1) emit('sky:weather', { state: target, from: state, duration, done: true });
      } else if (autoOn) {
        hold -= dt;
        if (hold <= 0) {
          w.set(pick(NEXT[target]), { duration: 20 + rnd() * 25 });
          hold = autoCfg.minSec + rnd() * (autoCfg.maxSec - autoCfg.minSec);
        }
      }
      // sol mouillé / enneigé : monte vite sous la précipitation, redescend lentement
      wetness = Math.min(1, Math.max(0, wetness + (cur.rain > 0.08 ? cur.rain * dt / 25 : -dt / (cur.sunDim < 0.5 ? 140 : 300))));
      snowCover = Math.min(1, Math.max(0, snowCover + (cur.snow > 0.08 ? cur.snow * dt / 90 : -dt / 400)));
    },
  };
  return w;
}
