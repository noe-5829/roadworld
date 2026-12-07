// Réglages des cascades : valeurs de base + un préréglage par jeu (libre, goofy, arcade).
// Tout est modifiable : createStuntTracker(v, { config: 'goofy' }) ou { config: { preset: 'goofy', money: { jumpPerMeter: 3 } } }.
// Unités : mètres, secondes, radians (sauf les angles de réception, en degrés) ; argent dans l'unité du jeu ($).

const BASE = {
  // Un saut est « confirmé » après `confirmTime` s en l'air (une bosse ne compte pas) ; il rapporte s'il atteint `minAirTime` ET `minDistance`.
  // Anti-bourrinage : un saut qui suit un autre de moins de `farmWindow` s rapporte ×`farmDecay` de plus à chaque fois (plancher `farmFloor`).
  jump: { confirmTime: 0.18, minAirTime: 0.7, minDistance: 6, farmWindow: 3, farmDecay: 0.7, farmFloor: 0.25 },
  // Tricks : angles cumulés depuis le décollage. `tolerance` = ce qu'il manque pour valider un tour (rad). Points par tour (vrille : par demi-tour).
  tricks: {
    enabled: true,
    tolerance: { flip: 0.75, roll: 0.75, spin: 0.5 },
    points: { barrelRoll: 250, backflip: 300, frontflip: 300, spin: 150, twoWheels: 120, perfectLanding: 40 },
    comboStep: 0.5,      // +50 % par type de trick différent dans le même saut
    repeatStep: 0.25,    // le 2e tour du même trick vaut +25 %, le 3e +50 %…
  },
  // Réception (degrés) : au-delà de `bailTilt` d'inclinaison, c'est raté (sur le toit, sur le nez) ; les points de tricks sont réduits à `bailKeep`.
  // Deux roues : inclinaison latérale entre twoWheelsMin et twoWheelsMax tenue `twoWheelsHold` s à plus de `twoWheelsMinSpeed` m/s.
  landing: { bailTilt: 80, bailKeep: 0.25, perfectTilt: 10, perfectImpact: 8, twoWheelsMin: 28, twoWheelsMax: 82, twoWheelsHold: 0.45, twoWheelsMinSpeed: 6, twoWheelsRearm: 15 },
  // Distance : 'auto' = seulement la route si le monde sait donner la surface (world.surface), sinon tout le sol. 'road' | 'all' pour forcer.
  // `step` = un événement `distance` tous les N mètres de route. `capPerMinute` = plafond d'argent de route par minute (0 = aucun).
  distance: { mode: 'auto', surfaces: ['road'], step: 25, countReverse: false, capPerMinute: 0, sampleEvery: 0.1 },
  // Valeurs de base = Libre, calées sur ce que le jeu fait déjà (docs/requests/5-9) : 1 $ tous les 30 m de route, ≈ 0,6 $ par mètre de saut, saut compté au-delà de 0,7 s.
  money: { roadPerMeter: 1 / 30, jumpPerMeter: 0.4, jumpExponent: 1.1, airPerSecond: 0, heightPerMeter: 0, trickPerPoint: 0.1, multiplier: 1 },
  // Aide de pilotage en l'air (air.js) : vitesses de rotation maximales (rad/s), réactivité, maintien après réception.
  air: { enabled: true, steerDeadzone: 0.35, pitchRate: 4.2, rollRate: 4.8, yawRate: 3.6, response: 9, holdTwoWheels: 0.9, bailHold: 0.45, recover: 0.28 },
  // Affichage : durées en secondes de jeu (pas de minuteur réel : le HUD se fige en pause). `tiers` = étiquettes selon la longueur du saut.
  hud: { holdTime: 2.6, trickTime: 2.2, unit: 'm', tiers: [{ min: 40, label: 'Grand saut', rarity: 'rare' }, { min: 80, label: 'Saut énorme', rarity: 'epic' }, { min: 140, label: 'Saut légendaire', rarity: 'legendary' }] },
  ignoreFlying: true,    // vol de Goofy, hélicoptère, épave : ni saut ni distance
};

export const STUNT_PRESETS = {
  // Libre : balade, récompenses modestes (l'argent sert à améliorer la voiture), cascades « réalistes » (rotations plus lentes).
  libre: {},
  // Goofy : généreux et permissif (n'importe quoi permis), la progression repose dessus.
  goofy: {
    jump: { minAirTime: 0.45, minDistance: 5, farmWindow: 2.5, farmDecay: 0.8 },
    tricks: { comboStep: 0.75 },
    landing: { bailKeep: 0.5 },
    distance: { step: 20 },
    money: { roadPerMeter: 0.08, jumpPerMeter: 2.4, jumpExponent: 1.2, airPerSecond: 14, heightPerMeter: 3, trickPerPoint: 0.9 },
    air: { pitchRate: 5.5, rollRate: 6.5, yawRate: 4.8 },
  },
  // Arcade : peu d'argent facile (retour de Noé : « trop facile de gagner de l'argent »), les tremplins rapportent « un peu ».
  arcade: {
    jump: { minAirTime: 0.5, minDistance: 10, farmWindow: 3, farmDecay: 0.55 },
    landing: { bailKeep: 0 },
    distance: { step: 30, capPerMinute: 60 },
    money: { roadPerMeter: 0.012, jumpPerMeter: 1.1, jumpExponent: 1.1, airPerSecond: 3, heightPerMeter: 1, trickPerPoint: 0.3 },
    air: { pitchRate: 5, rollRate: 5.5, yawRate: 4 },
  },
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Fusion profonde (objets simples) ; les tableaux et les valeurs remplacent. Ne modifie ni a ni b. */
export function deepMerge(a, b) {
  const out = Array.isArray(a) ? a.slice() : { ...a };
  if (!isObj(b)) return out;
  for (const k of Object.keys(b)) out[k] = isObj(b[k]) && isObj(out[k]) ? deepMerge(out[k], b[k]) : (Array.isArray(b[k]) ? b[k].slice() : b[k]);
  return out;
}

/**
 * Réglages complets à partir de : rien (= libre) · un nom de jeu · { preset | game: 'goofy', ...réglages à changer }.
 * Renvoie un nouvel objet (le tracker peut le modifier sans toucher aux préréglages).
 */
export function resolveConfig(input) {
  let name = 'libre', over = null;
  if (typeof input === 'string') name = input;
  else if (isObj(input)) { name = input.preset || input.game || 'libre'; over = input; }
  if (!STUNT_PRESETS[name]) throw new Error(`stunts : préréglage inconnu « ${name} » (libre, goofy, arcade)`);
  let cfg = deepMerge(deepMerge(BASE, STUNT_PRESETS[name]), over);
  cfg.preset = name; delete cfg.game;
  return cfg;
}
