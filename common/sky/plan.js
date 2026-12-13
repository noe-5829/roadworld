// Horloge du ciel : relie le temps réel (secondes) à l'heure du jeu (0–24 h) par une courbe réglable.
//
// Un « plan » est une liste de points { hour, at } :
//   hour = heure du jeu atteinte (peut dépasser 24 : on déroule la journée, le dernier point = premier + 24),
//   at   = moment du cycle où elle est atteinte, de 0 à 1 (fraction de dayLengthSec) ; { hour, sec } est aussi accepté.
// Entre deux points la courbe est un PCHIP périodique : monotone (le soleil ne recule jamais) et sans à-coup de vitesse.
// Plan par défaut = la règle de Noé du 8 décembre (parties courtes) : le jour dure moins longtemps, la nuit tombe VITE, la nuit noire dure peu,
// et le ciel bouge en permanence (le soleil ne s'arrête jamais, la lune et les étoiles tournent, les nuages changent de forme).
// Le coucher de soleil, lui, garde son temps : c'est lui qui fait l'orange sur le sol au loin.

const WRAP = 24;

/** Plan par défaut (dayLengthSec = 600 s) : aube 54 s · plein jour 270 s · coucher de soleil 84 s · nuit qui tombe 42 s · nuit noire ~60 s · lueur d'avant-aube 96 s. */
export const DEFAULT_PLAN = [
  { at: 0.00, hour: 4.80 },   // début d'aube (soleil à −18°, première lueur)
  { at: 0.09, hour: 7.25 },   // le jour est levé
  { at: 0.54, hour: 16.75 },  // le soleil commence à descendre vers l'horizon
  { at: 0.68, hour: 19.25 },  // fin du coucher : le crépuscule a pris 84 s
  { at: 0.75, hour: 21.00 },  // nuit tombée : le ciel passe vite du pourpre au bleu nuit
  { at: 0.84, hour: 27.00 },  // le cœur de la nuit file : 6 h de jeu en 54 s (nuit noire ≈ 60 s)
  { at: 1.00, hour: 28.80 },  // = 4,8 h le lendemain : la lueur d'avant-aube monte lentement
];

/** Plan des parties courtes de Libre et de Goofy (demande de Noé, 8 décembre ; réglé par le chef pour Libre au lot 18) : cycle de 600 s,
 *  jour court, tombée de la nuit en ≈ 1 min, nuit noire ≈ 2 min, aube qui revient. Les deux jeux passent `plan: SESSION_PLAN, dayLengthSec: SESSION_CYCLE`. */
export const SESSION_CYCLE = 600;
export const SESSION_PLAN = [
  { at: 0.00, hour: 5.6 },    // aube
  { at: 0.06, hour: 7.3 },    // le jour est levé
  { at: 0.52, hour: 16.8 },   // le soleil descend
  { at: 0.60, hour: 18.4 },   // crépuscule rapide
  { at: 0.66, hour: 21 },     // nuit noire
  { at: 0.88, hour: 28.2 },   // la nuit file jusqu'à l'avant-aube
  { at: 1.00, hour: 29.6 },   // = 5,6 h le lendemain
];

/** Prépare les nœuds périodiques et les pentes (Fritsch–Carlson) d'un plan. */
function buildCurve(plan, dayLengthSec) {
  const pts = plan.map((p) => ({
    at: p.at !== undefined ? p.at : p.sec / dayLengthSec,
    hour: p.hour,
  })).sort((a, b) => a.at - b.at);
  if (pts.length < 2) throw new Error('sky.plan : au moins 2 points');
  // déroule les heures pour qu'elles croissent ; ferme la boucle avec premier + 24
  for (let i = 1; i < pts.length; i++) while (pts[i].hour <= pts[i - 1].hour) pts[i].hour += WRAP;
  if (pts[0].at > 0) pts.unshift({ at: 0, hour: pts[pts.length - 1].hour - WRAP });
  const last = pts[pts.length - 1];
  if (last.at < 1) pts.push({ at: 1, hour: pts[0].hour + WRAP });
  else last.hour = pts[0].hour + WRAP;
  const base = pts.length - 1;                      // nombre de segments d'un cycle
  const X = [], Y = [];
  for (let c = -1; c <= 1; c++) for (let i = 0; i < base; i++) { X.push(c + pts[i].at); Y.push(pts[i].hour + c * WRAP); }
  X.push(2); Y.push(pts[0].hour + 2 * WRAP);
  const n = X.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = X[i + 1] - X[i]; d[i] = (Y[i + 1] - Y[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return { X, Y, h, m, n };
}

/**
 * @param {{dayLengthSec?:number, startHour?:number, plan?:Array<{hour:number,at?:number,sec?:number}>}} o
 */
export function createClock(o = {}) {
  let dayLength = o.dayLengthSec || 600;
  let curve = buildCurve(o.plan || DEFAULT_PLAN, dayLength);
  let u = 0;                    // position dans le cycle, 0..1
  let speed = 1;                // multiplicateur de temps (0 = figé)

  function hourAt(x) {          // x : fraction de cycle (toute valeur) → heure du jeu 0..24
    const c = curve;
    const xx = x - Math.floor(x);                 // position dans le cycle, 0..1
    let lo = 0, hi = c.n - 2;                     // les nœuds couvrent le cycle précédent, le cycle courant et le suivant (pentes continues au raccord)
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (c.X[mid] <= xx) lo = mid; else hi = mid - 1; }
    const i = lo, s = (xx - c.X[i]) / c.h[i], s2 = s * s, s3 = s2 * s;      // interpolation d'Hermite entre les nœuds i et i+1
    const y = (2 * s3 - 3 * s2 + 1) * c.Y[i] + (s3 - 2 * s2 + s) * c.h[i] * c.m[i]
            + (-2 * s3 + 3 * s2) * c.Y[i + 1] + (s3 - s2) * c.h[i] * c.m[i + 1];
    return ((y % WRAP) + WRAP) % WRAP;
  }
  function uForHour(hour) {     // inverse par bisection (la courbe est monotone sur un cycle)
    const target = ((hour % WRAP) + WRAP) % WRAP;
    const h0 = hourAt(0);
    const rel = (((target - h0) % WRAP) + WRAP) % WRAP;       // heures écoulées depuis u = 0
    let lo = 0, hi = 1;
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      const got = (((hourAt(mid) - h0) % WRAP) + WRAP) % WRAP;
      if (mid > 0 && got < 1e-9) { hi = mid; continue; }
      if (got < rel) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  if (o.startHour !== undefined) u = uForHour(o.startHour); else u = uForHour(10);

  return {
    get hour() { return hourAt(u); },
    get u() { return u; },
    get dayLengthSec() { return dayLength; },
    get speed() { return speed; },
    advance(dt) { u += (dt * speed) / dayLength; u -= Math.floor(u); },
    setHour(h) { u = uForHour(h); },
    setSpeed(k) { speed = Math.max(0, k); },
    setDayLength(sec) { dayLength = Math.max(10, sec); },
    setPlan(plan) { curve = buildCurve(plan, dayLength); },
    hourAt,
  };
}
