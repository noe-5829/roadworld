// Aide au placement des rampes : calcul balistique, sans THREE ni DOM (utilisable sous Node et dans un éditeur de monde).
// Question type : « à 55 m/s, quelle rampe pour un saut de 70 m ? », « quelle rampe pour qu'un salto passe en Goofy ? »,
// « que donne une rampe de 14 m de long pour 2,8 m de haut ? ». Les tricks tiennent compte du temps de réaction d'un joueur (0,3 s : il voit le saut avant d'agir). Le modèle reprend celui de common/vehicles/physics.js :
//   - le véhicule quitte la rampe avec vy = pente × vitesse (plafonné à 40 m/s : `vyG` dans la physique) et garde sa vitesse horizontale ;
//   - gravité propre à chaque préréglage physique (arcade 30, realistic 16, goofy 32) ; traînée longitudinale de 3 %/s en l'air (vitesse × e^(−0,03 t)) ;
//   - saut retenu par le tracker : distance à vol d'oiseau, du bout de la rampe (la « lèvre ») au point de réception.
import { resolveConfig } from './config.js';

const TAU = Math.PI * 2;
export const VY_MAX = 40;                                     // plafond de la montée sur rampe (physics.js)
export const MIN_LEAVE_VY = 2;                                // en dessous, le véhicule ne décolle pas (physics.js)
export const GRAVITY = { arcade: 30, realistic: 16, goofy: 32 };   // copie de physics.js : realistic = 16 depuis la décision du chef du 9 déc. (24 avant) ; à resynchroniser si l'Agent 8 les change. Avec un véhicule, planRamp lit vehicle.P.gravity
export const AIR_DRAG = 0.03;                                 // traînée longitudinale en l'air (physics.js : vf −= vf × 0,03 × dt)
export const REACTION = 0.3;                                  // temps de réaction du joueur (s), ajouté au temps de vol nécessaire à un trick
export const HARD_LANDING = 8;                                // au-delà, la physique abîme la voiture (state.landed > 8)

/** Gravité : un nombre, un véhicule (vehicle.P.gravity), un nom de physique ('goofy'…) ; 30 par défaut. */
export function gravityOf(src) {
  if (typeof src === 'number') return src;
  if (typeof src === 'string') return GRAVITY[src] || 30;
  if (src && src.P && typeof src.P.gravity === 'number') return src.P.gravity;
  return 30;
}

/** Temps en l'air (s) qu'il faut pour cumuler `angle` radians quand la rotation monte vers `rate` rad/s avec une réactivité `response`. */
export function needAirTime(angle, rate, response) {
  let lo = 0, hi = 30;
  for (let i = 0; i < 50; i++) { const t = (lo + hi) / 2; (rate * (t - (1 - Math.exp(-response * t)) / response) >= angle ? hi = t : lo = t); }
  return hi;
}

/** Temps en l'air nécessaire pour valider un trick avec ce préréglage ('spin180' 'spin360' 'backflip' 'frontflip' 'barrelRoll'). */
export function trickAirTime(trick, config) {
  const c = resolveConfig(config), A = c.air, T = c.tricks.tolerance;
  switch (trick) {
    case 'spin180': return needAirTime(Math.PI - T.spin, A.yawRate, A.response);
    case 'spin360': return needAirTime(TAU - T.spin, A.yawRate, A.response);
    case 'backflip': case 'frontflip': return needAirTime(TAU - T.flip, A.pitchRate, A.response);
    case 'barrelRoll': return needAirTime(TAU - T.roll, A.rollRate, A.response);
    default: throw new Error(`stunts : trick inconnu « ${trick} »`);
  }
}

/** Élan nécessaire (intégration du modèle de physics.js : v' = a (1 − v/vmax) − drag·v). P = vehicle.P. */
export function runUpDistance(P, speed, { from = 0, nitro = false, dt = 0.01 } = {}) {
  const acc = (nitro ? P.nitroAccel : P.accel) * (P.kAccel || 1) / (P.inertia ? Math.sqrt(P.mass || 1) : 1);
  const vmax = P.maxRoad * (P.kSpeed || 1) * (nitro ? P.nitroMax || 1 : 1), drag = P.drag || 0.03;
  const top = acc / (acc / vmax + drag);                       // vitesse d'équilibre
  if (speed >= top * 0.985) return { reachable: false, topSpeed: top, distance: Infinity, time: Infinity };
  let v = from, d = 0, t = 0;
  while (v < speed && t < 120) { v += (acc * Math.max(0, 1 - v / vmax) - drag * v) * dt; d += v * dt; t += dt; }
  return { reachable: true, topSpeed: top, distance: d, time: t };
}

/** Distance horizontale parcourue en `t` secondes de vol à la vitesse `v` (avec traînée). */
export const glide = (v, t) => v * (1 - Math.exp(-AIR_DRAG * t)) / AIR_DRAG;

/** Courbe du saut : [{ x, y }] (x = mètres en avant de la lèvre, y = mètres au-dessus de la lèvre), tous les `step` mètres. */
export function trajectoryPoints(plan, step = 2) {
  const pts = [], n = Math.max(2, Math.ceil(plan.distance / step));
  for (let i = 0; i <= n; i++) { const t = plan.airTime * i / n; pts.push({ x: glide(plan.speed, t), y: plan.vy * t - 0.5 * plan.gravity * t * t }); }
  return pts;
}

/**
 * Plan d'une rampe. Donner la vitesse à la lèvre et UN objectif : `distance` (m), `airTime` (s), `trick` / `tricks` (+ `config`), ou `slope`.
 * @param {object} o
 * @param {number} o.speed            vitesse horizontale au bout de la rampe (m/s)
 * @param {number|string|object} [o.gravity]   nombre, nom de physique ('goofy') ou véhicule
 * @param {number} [o.length=14]      longueur de la rampe, dans le sens de la route (m)
 * @param {number} [o.landingRise=0]  hauteur du sol de réception au-dessus du pied de la rampe (m ; négatif = en contrebas)
 * @param {string|object} [o.config='libre']  préréglage des cascades (pour les tricks)
 * @param {number} [o.margin=1.25]    marge sur le temps nécessaire à un trick
 * @param {number} [o.reaction=0.3]   temps de réaction du joueur (0 pour un pilote automatique)
 * @param {object} [o.vehicle]        véhicule (ou { P }) : ajoute l'élan nécessaire (`runUp`)
 */
export function planRamp(o) {
  if (!(o.speed > 0)) throw new Error('planRamp : speed (m/s) requis');
  const v = o.speed, g = gravityOf(o.gravity != null ? o.gravity : o.vehicle), L = o.length || 14, rise = o.landingRise || 0, warnings = [];
  const cfg = resolveConfig(o.config || 'libre');
  let t = o.airTime, slope = o.slope;
  if (o.distance != null) { const k = 1 - o.distance * AIR_DRAG / v; if (k <= 0) throw new Error('planRamp : distance inatteignable à cette vitesse (traînée)'); t = -Math.log(k) / AIR_DRAG; }
  const list = o.tricks || (o.trick ? [o.trick] : null);
  const react = o.reaction != null ? o.reaction : REACTION;
  if (list) { t = (list.reduce((n, k) => n + trickAirTime(k, cfg), 0) + react) * (o.margin || 1.25); }
  if (slope == null) {
    if (!(t > 0)) throw new Error('planRamp : donner distance, airTime, trick(s) ou slope');
    slope = (0.5 * g * t * t + rise) / (v * t + L);              // H + vy·t − g·t²/2 = rise, avec H = pente × L et vy = pente × v
    if (slope < 0) { slope = 0; warnings.push('objectif atteignable sans rampe (sol de réception plus bas) : pente nulle'); }
  }
  // calcul direct à partir de la pente (c'est lui qui fait foi, y compris quand la physique plafonne vy)
  let vy = slope * v, clamped = false;
  if (vy > VY_MAX) { vy = VY_MAX; clamped = true; warnings.push(`pente trop raide : la physique plafonne la montée à ${VY_MAX} m/s, le saut sera plus court que voulu`); }
  const H = slope * L, drop = H - rise, disc = vy * vy + 2 * g * drop;
  if (vy <= MIN_LEAVE_VY) warnings.push(`le véhicule ne décolle pas (vy ${vy.toFixed(1)} ≤ ${MIN_LEAVE_VY} m/s) : pente ou vitesse trop faible`);
  const airTime = disc > 0 ? (vy + Math.sqrt(disc)) / g : 0;
  if (disc <= 0) warnings.push('le sol de réception est trop haut : le véhicule n\'y arrive pas');
  const impactVy = disc > 0 ? Math.sqrt(disc) : 0, distance = glide(v, airTime);
  const need = {}; for (const k of ['spin180', 'spin360', 'backflip', 'frontflip', 'barrelRoll']) { const n = trickAirTime(k, cfg) + react; need[k] = { need: n, ok: airTime >= n }; }   // need = temps de vol requis, réaction comprise
  const plan = {
    speed: v, gravity: g, slope, angleDeg: Math.atan(slope) * 180 / Math.PI, length: L, height: H, landingRise: rise,
    vy, clamped, airTime, distance, apexAboveLip: vy * vy / (2 * g), apex: H + vy * vy / (2 * g),
    impactVy, landingAngleDeg: Math.atan2(impactVy, v) * 180 / Math.PI, hardLanding: impactVy > HARD_LANDING,
    // conseil de réception : un sol qui descend suit la trajectoire et adoucit le choc
    landing: { slope: Math.min(0.5, impactVy / v * 0.8), startAt: distance * 0.85 },
    tricks: need, preset: cfg.preset, warnings,
  };
  const P = o.vehicle && (o.vehicle.P || o.vehicle);
  if (P && P.accel) plan.runUp = runUpDistance(P, v);
  if (plan.runUp && !plan.runUp.reachable) warnings.push(`vitesse inaccessible : ce véhicule plafonne vers ${(plan.runUp.topSpeed).toFixed(0)} m/s`);
  return plan;
}

/** Résumé d'une ligne, pour une console ou un panneau d'éditeur. */
export function describePlan(p) {
  const ok = Object.keys(p.tricks).filter((k) => p.tricks[k].ok);
  return `${p.length.toFixed(0)} m de long × ${p.height.toFixed(1)} m de haut (${p.angleDeg.toFixed(0)}°) à ${(p.speed * 3.6).toFixed(0)} km/h : ${p.distance.toFixed(0)} m, ${p.airTime.toFixed(1)} s en l'air, sommet +${p.apexAboveLip.toFixed(1)} m` +
    ` · tricks possibles : ${ok.length ? ok.join(', ') : 'aucun'}` + (p.warnings.length ? ` · ⚠ ${p.warnings.join(' ; ')}` : '');
}
