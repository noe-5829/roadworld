// Porté de legacy/src/js/30-state.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { camera, scene } from '../render/10-rendering.js';
import { surfaceAt } from '../world/00-core.js';
import { refreshChunks } from '../world/22-chunks.js';
// ================= état =================
// ---- sauvegarde : l'argent, les achats, les compteurs et les œufs de Pâques se retrouvent d'une partie à l'autre (ctx.save, clé « progress ») ----
export const save = { money: GOOFY.START_MONEY, armor: false, cannon: false, lev: false, a: 0, c: 0, p: 0, o: 0 };   // a : animaux, c : voitures, p : passants, o : policiers
{ const j = host.ctx.save.get('progress', null); if (j && typeof j === 'object') Object.assign(save, j); }
const P = { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, nit: 100 };
GS.P = P;
GS.onFoot = false;
GS.gameOver = false;               // à pied (la voiture reste garée) ; voiture détruite ou mort : écran d'attente
GS.started = false;
GS.time = 0;
GS.traveled = 0;
GS.steerVis = 0;
GS.pitchV = 0;
GS.rollV = 0;
GS.camYaw = 0;
GS.camMode = 1;
GS.braking = false;
GS.wheelAng = 0;
GS.cruise = false;
GS.curBiome = -1;
GS.biomeTimer = 0;
GS.flying = false;
GS.dashing = false;
GS.nitOn = false;
GS.nitK = 0;
GS.prevSpdS = 0;
GS.worldOn = true;
P.alt = 0; P.vy = 0; P.ay = 0; P.px = 0; P.pz = 0; P.nitLock = false;
// rayon des chunks selon le palier de performance du noyau (ctx.perf.tier) : 3 sur un PC modeste, 4 sinon
GS.viewR = () => (host.ctx.perf.tier && host.ctx.perf.tier.viewDistance < 400 ? 3 : 4);
export function setR(n) { if (GS.R !== n) { GS.R = n; refreshChunks(true); } }

export const keys = {};
export const $ = id => document.getElementById(id);
const vo = { cur: 0, tgt: 0, on: false };
GS.vo = vo;   // décalage de la caméra : la voiture reste centrée à droite du panneau

export function applyCamMode() {
  const inside = GS.camMode === 0 && !GS.onFoot;          // à pied, la vue 0 est « à la première personne » : la caméra n'est plus dans la voiture
  GS.setView(inside);                                   // habitacle du module (pavillon, sapin) ou vue extérieure
}

export const kk = {}; // touches par caractère : indépendant de la disposition du clavier
export function setMode(m) { // 0 conduite, 1 vol, 2 turbo
  if (m !== 0 && (GS.CITY.locksMode() || GS.onFoot || GS.gameOver)) return;     // en ville, à pied ou détruit : conduite normale uniquement
  const nf = m === 1, nd = m === 2;
  if (nf === GS.flying && nd === GS.dashing) return;
  GS.flying = nf; GS.dashing = nd; P.vy = 0;
  if (GS.flying) P.ay = surfaceAt(P.x, P.z) + P.alt + 3;
  setR(GS.viewR());                                     // même rayon en vol et en turbo : le budget de rendu (350 appels) l'impose
}

// ----- masquer / afficher le panneau : A, Z et E à peu près en même temps -----
GS.hudOn = true;
let hintT = null;
// Le bandeau d'indice est celui de l'interface commune (ctx.ui.hud, clé « hint ») : texte simple, les <kbd> deviennent [F].
const plainHint = html => String(html).replace(/<kbd>(.*?)<\/kbd>/g, '[$1]').replace(/<[^>]+>/g, '');
export function showHint(html, ms) {
  const hud = host.ctx.ui.hud;
  hud.set('hint', plainHint(html));
  clearTimeout(hintT); hintT = setTimeout(() => hud.set('hint', null), ms || 2600);
}
// H : les deux panneaux (aide + boutique) tournent : les deux → l'aide seule → la boutique seule → aucun.
export function setPanels(mode) {
  GS.panelMode = mode;
  const left = mode === 0 || mode === 1, shop = mode === 0 || mode === 2;
  GS.hudOn = left;
  host.ctx.ui.hud.panel(left);                         // panneau de gauche (aide, compteurs) : celui de l'interface commune
  $('gshop').hidden = !shop;                           // boutique : panneau de Goofy
  vo.tgt = left ? GS.panelPx() : 0;
  host.ctx.ui.hud.set('hint', mode === 3 ? 'H : réafficher les panneaux' : null);
  if (mode === 3) { clearTimeout(hintT); hintT = setTimeout(() => host.ctx.ui.hud.set('hint', null), 2400); }
}
GS.panelMode = 0;

// Commandes classiques : Z / ↑ avancer, S / ↓ reculer-freiner, Q / ← gauche, D / → droite (en voiture comme à pied).
// Touches spéciales de Goofy : A croisière, Tab nitro, Espace drift/monter, E vol (re-appuie : retour), R turbo (re-appuie : retour), X conduite normale.
GS.isFwd = () => !!(kk.z || keys.ArrowUp);
GS.isBack = () => !!(kk.s || keys.ArrowDown);
GS.isLeft = () => !!(kk.q || keys.ArrowLeft);
GS.isRight = () => !!(kk.d || keys.ArrowRight);
// capture : on prend la touche avant le HUD commun, qui la traiterait aussi (le panneau clignoterait deux fois)
addEventListener('keydown', e => {
  if ((e.key || '').toLowerCase() !== 'h' || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  e.stopImmediatePropagation();
  if (!e.repeat && GS.started && !host.ctx.paused) setPanels((GS.panelMode + 1) % 4);
}, true);

addEventListener('keydown', e => {
  const key = (e.key || '').toLowerCase();
  if (e.metaKey || e.ctrlKey || e.altKey) return;      // laisse passer Cmd+R, Cmd+Q…
  if (host.ctx.paused || GS.modalOpen) return;         // menu pause / réglages / triches ouverts : les touches du jeu sont gelées
  keys[e.code] = true; kk[key] = true;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (key === 'g') { if (e.shiftKey) GS.clearGabrielImage(); else GS.spawnGoofy(); return; }   // G : un truc goofy au hasard · Maj+G : retire l'image de Gabriel
  if (!GS.started) { if (e.code === 'Enter' || e.code === 'NumpadEnter') $('play').click(); return; }
  if (GS.gameOver) { if (e.code === 'Enter' || e.code === 'NumpadEnter') GS.respawn(); return; }   // voiture détruite : Entrée pour repartir
  const dm = /^(Digit|Numpad)([0-9])$/.exec(e.code);
  if (dm) { GS.buyShop((+dm[2] + 9) % 10); return; }          // 1…9 puis 0 = dixième article
  if (key === 'a') GS.cruise = !GS.cruise;
  if ((key === 's' || e.code === 'ArrowDown') && !GS.flying && !GS.dashing) GS.cruise = false;
  if (key === 'x') setMode(0);
  if (key === 'e') setMode(GS.flying ? 0 : 1);
  if (key === 'r') setMode(GS.dashing ? 0 : 2);
  if (key === 'k') GS.toggleGarage();                  // concession : toutes les voitures
  if (key === 'u') GS.buyUpgrade();                    // voiture améliorée d'une étape
  if (key === 'v') { GS.camMode = (GS.camMode + 1) % 3; applyCamMode(); }
  if (key === 'f') GS.toggleCar();                   // descendre de la voiture / y remonter
  if (key === 'c') GS.callCar();                     // rappeler la voiture (ou en recevoir une neuve)
});
addEventListener('keyup', e => { keys[e.code] = false; kk[(e.key || '').toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in kk) kk[k] = false; });


host.ctx.events.on('perf:quality', () => setR(GS.viewR()));
