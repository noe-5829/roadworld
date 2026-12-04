// Goofy est muet (demande de Noé) : le son de la v17 (moteur, craquements, sirène, coups de feu) est retiré.
// Les appels restent dans le code des systèmes ; ces fonctions ne font rien, aucun AudioContext n'est créé.
// Pour rendre le son plus tard : brancher ctx.audio (noyau) ici, sans toucher aux appelants.
import { GS } from '../engine/shared.js';

GS.actx = null;
GS.osc = null;
GS.engGain = null;
export function startAudio() {}
export function wrench() {}
export function crunch(_v) {}
export function sirenSet(_level, _t) {}
export function gunshot(_vol, _deep) {}
