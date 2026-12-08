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
    tolerance: { flip: 0.6, roll: 0.6, spin: 0.4 },
    points: { barrelRoll: 200, backflip: 260, frontflip: 260, spin: 120, twoWheels: 100, perfectLanding: 30 },
    comboStep: 0.35,     // +35 % par type de trick différent dans le même saut
    repeatStep: 0.15,    // le 2e tour du même trick vaut +15 %, le 3e +30 %…
  },
  // Réception (degrés) : au-delà de `bailTilt` d'inclinaison, c'est raté (sur le toit, sur le nez) ; les points de tricks sont réduits à `bailKeep`.
  // Deux roues : inclinaison latérale entre twoWheelsMin et twoWheelsMax tenue `twoWheelsHold` s à plus de `twoWheelsMinSpeed` m/s.
  // bailTilt / perfectTilt / perfectImpact : Libre les relève à l'exécution avec les amortisseurs (games/libre/drive/car.js) : ne pas changer ces trois valeurs de base de Libre.
  landing: { bailTilt: 80, bailKeep: 0.1, perfectTilt: 10, perfectImpact: 8, twoWheelsMin: 30, twoWheelsMax: 80, twoWheelsHold: 0.6, twoWheelsMinSpeed: 10, twoWheelsRearm: 15 },
  // Distance : 'auto' = seulement la route si le monde sait donner la surface (world.surface), sinon tout le sol. 'road' | 'all' pour forcer.
  // `step` = un événement `distance` tous les N mètres de route. `capPerMinute` = plafond d'argent de route par minute (0 = aucun).
  distance: { mode: 'auto', surfaces: ['road'], step: 25, countReverse: false, capPerMinute: 0, sampleEvery: 0.1 },
  // Valeurs de base = Libre, calées sur ce que le jeu fait déjà (docs/requests/5-9) : 1 $ tous les 30 m de route, ≈ 0,6 $ par mètre de saut, saut compté au-delà de 0,7 s.
  money: { roadPerMeter: 1 / 30, jumpPerMeter: 0.4, jumpExponent: 1.1, airPerSecond: 0, heightPerMeter: 0, trickPerPoint: 0.1, multiplier: 1 },
  // Aide de pilotage en l'air (air.js) : vitesses de rotation maximales (rad/s), réactivité, maintien après réception.
  // Libre = voiture lourde : rotation lente à s'établir (response 7). Il faut ≈ 1,7 s en l'air pour un salto, 1,6 s pour un tonneau, 1,1 s pour une vrille 180°.
  air: { enabled: true, steerDeadzone: 0.4, pitchRate: 3.6, rollRate: 4.0, yawRate: 3.0, response: 7, holdTwoWheels: 1.0, bailHold: 0.6, recover: 0.35 },
  // Affichage : durées en secondes de jeu (pas de minuteur réel : le HUD se fige en pause). `tiers` = étiquettes selon la longueur du saut.
  hud: { holdTime: 2.8, trickTime: 2.2, countTime: 0.6, estimate: true, unit: 'm', tiers: [{ min: 40, label: 'Grand saut', rarity: 'rare' }, { min: 80, label: 'Saut énorme', rarity: 'epic' }, { min: 140, label: 'Saut légendaire', rarity: 'legendary' }] },
  ignoreFlying: true,    // vol de Goofy, hélicoptère, épave : ni saut ni distance
};

export const STUNT_PRESETS = {
  // Libre : balade, récompenses modestes (l'argent sert à améliorer la voiture), cascades « réalistes » (rotations plus lentes).
  libre: {},
  // Goofy : généreux et permissif (n'importe quoi permis), la progression repose dessus.
  goofy: {
    jump: { minAirTime: 0.45, minDistance: 5, farmWindow: 2.5, farmDecay: 0.8 },
    // fun : les tours se valident un peu avant la fin, les points et les enchaînements sont généreux, on pardonne presque tout.
    tricks: { tolerance: { flip: 0.95, roll: 0.95, spin: 0.8 }, points: { barrelRoll: 250, backflip: 300, frontflip: 300, spin: 150, twoWheels: 120, perfectLanding: 40 }, comboStep: 0.75, repeatStep: 0.5 },
    landing: { bailTilt: 100, bailKeep: 0.6, perfectTilt: 14, perfectImpact: 12, twoWheelsMin: 25, twoWheelsMax: 88, twoWheelsHold: 0.35, twoWheelsMinSpeed: 6 },
    distance: { step: 20 },
    money: { roadPerMeter: 0.08, jumpPerMeter: 2.4, jumpExponent: 1.2, airPerSecond: 14, heightPerMeter: 3, trickPerPoint: 0.9 },
    // ≈ 0,8 s en l'air pour un salto : une rampe moyenne suffit.
    air: { steerDeadzone: 0.3, pitchRate: 7.5, rollRate: 8.5, yawRate: 6.5, response: 14, holdTwoWheels: 1.3, bailHold: 0.3, recover: 0.2 },
  },
  // Arcade : peu d'argent facile (retour de Noé : « trop facile de gagner de l'argent »), les tremplins rapportent « un peu ».
  arcade: {
    jump: { minAirTime: 0.5, minDistance: 10, farmWindow: 3, farmDecay: 0.55 },
    landing: { bailKeep: 0 },
    distance: { step: 30, capPerMinute: 60 },
    money: { roadPerMeter: 0.012, jumpPerMeter: 0.8, jumpExponent: 1.05, airPerSecond: 2, heightPerMeter: 1, trickPerPoint: 0.25 },
    tricks: { tolerance: { flip: 0.75, roll: 0.75, spin: 0.5 }, points: { barrelRoll: 250, backflip: 300, frontflip: 300, spin: 150, twoWheels: 120, perfectLanding: 40 }, comboStep: 0.5, repeatStep: 0.25 },
    air: { steerDeadzone: 0.35, pitchRate: 5, rollRate: 5.5, yawRate: 4, response: 9, holdTwoWheels: 0.9, bailHold: 0.45, recover: 0.28 },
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
