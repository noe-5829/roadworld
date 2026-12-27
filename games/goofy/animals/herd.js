// Réactions de troupeau : une bête qui prend peur entraîne les siennes ; le tricératops peut charger la voiture qui s'approche lentement.
// Aucune dépendance (testable seul). `animals` : les objets de animals.js ({ herd, x, z, sc, state, t, sp, tyaw, cool, dead, glb }).
export const ALARM_RADIUS = 60;                 // m : au-delà, le reste du troupeau n'a pas vu le danger
export const CHARGERS = { lib_triceratops: { dmg: 20, chance: 0.4, speed: 9 } };

/** La bête `src` fuit : ses voisines du même troupeau fuient aussi (dans la direction opposée à la voiture). Renvoie le nombre d'alertées. */
export function alarmHerd(animals, src, px, pz) {
  let n = 0;
  for (const a of animals) {
    if (a === src || a.dead || a.herd !== src.herd || a.state === 'flee' || a.state === 'charge') continue;
    if (Math.hypot(a.x - src.x, a.z - src.z) > ALARM_RADIUS) continue;
    a.state = 'flee'; a.t = 5; a.tyaw = Math.atan2(-(a.x - px), -(a.z - pz)) + (Math.random() - 0.5) * 0.5; a.sp = 8 * a.sc; n++;
  }
  return n;
}

/**
 * Charge. Règle : voiture lente (1 à 18 m/s) à moins de 30 m, un seul tirage par approche, puis 12 s de repos après un coup.
 * Renvoie true si la bête est en train de charger (le code de fuite ne doit alors pas la toucher) ; `hit(dmg)` est appelé au contact.
 */
export function chargeStep(a, dt, { pd, dx, dz, speed, reach, onFoot }, hit, rng = Math.random) {
  const C = a.glb && CHARGERS[a.glb.id]; if (!C) return false;
  a.cool = Math.max(0, (a.cool || 0) - dt);
  if (pd > 40) a.rolled = false;                              // nouvelle approche possible
  if (a.state !== 'charge') {
    if (onFoot || a.cool > 0 || a.rolled || pd > 30 || pd < reach + 2 || speed < 1 || speed > 18) return false;
    a.rolled = true; if (rng() >= C.chance) return false;
    a.state = 'charge'; a.t = 3.5;
  }
  a.t -= dt;
  a.tyaw = Math.atan2(dx, dz);                                // (dx, dz) = bête − voiture ; l'avant d'une bête est (−sin, −cos) : ce cap vise la voiture
  a.sp = C.speed * a.sc;
  if (pd <= reach + 1) { hit(C.dmg); a.cool = 12; a.state = 'flee'; a.t = 4; a.tyaw = Math.atan2(-dx, -dz); return true; }
  if (a.t <= 0 || onFoot || pd > 45) { a.state = 'idle'; a.sp = 0; a.t = 2; a.cool = 8; }
  return a.state === 'charge';
}

/**
 * Sommeil : la nuit (luminosité < 0,3), trois bêtes sur quatre se couchent. Elles se réveillent si la voiture roule à moins de 22 m,
 * si quelqu'un passe à moins de 6 m, ou au jour ; réveillées, elles restent debout 25 s. Renvoie true si la bête dort.
 */
export function sleepStep(a, dt, { daylight, pd, speed }, rng = Math.random) {
  if (a.sleeper === undefined) a.sleeper = rng() < 0.75;
  a.awake = Math.max(0, (a.awake || 0) - dt);
  const danger = (speed > 4 && pd < 22) || pd < 6;
  if (danger) a.awake = 25;
  return !!a.sleeper && daylight < 0.3 && !a.awake && !danger && a.state !== 'flee' && a.state !== 'charge';
}
