// API publique du module « cascades » (mission 12) : sauts, tricks, distance de route, argent, affichage.
// Les autres dossiers n'importent QUE ce fichier. Détail et exemples : AGENT.md.
export { createStuntTracker } from './tracker.js';
export { createAirControl } from './air.js';
export { createStuntHud } from './hud.js';
export { STUNT_PRESETS, resolveConfig as resolveStuntConfig } from './config.js';
export { planRamp, describePlan, trajectoryPoints, trickAirTime, needAirTime, runUpDistance, gravityOf, VY_MAX, GRAVITY, REACTION } from './ramps.js';
export { createRampGuide } from './guide.js';
export { jumpReward, trickReward, roadReward, comboMultiplier } from './money.js';

export const STUNTS_VERSION = '1.1.0';
