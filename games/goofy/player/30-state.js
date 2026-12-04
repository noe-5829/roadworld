// Porté de legacy/src/js/30-state.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { camera, scene } from '../render/10-rendering.js';
import { surfaceAt } from '../world/00-core.js';
import { refreshChunks } from '../world/22-chunks.js';
// ================= état =================
// ---- sauvegarde : l'argent, les achats, les compteurs et les œufs de Pâques se retrouvent d'une partie à l'autre (ctx.save, clé « progress ») ----
export const save = { money: 100, armor: false, cannon: false, lev: false, a: 0, c: 0, p: 0, o: 0 };   // a : animaux, c : voitures, p : passants, o : policiers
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
export function setR(n) { if (GS.R !== n) { GS.R = n; refreshChunks(true); } }

export const keys = {};
export const $ = id => document.getElementById(id);
const vo = { cur: 0, tgt: 0, on: false };
GS.vo = vo;   // décalage de la caméra : la voiture reste centrée à droite du panneau

export function applyCamMode() {
  const inside = GS.camMode === 0 && !GS.onFoot;          // à pied, la vue 0 est « à la première personne » : la caméra n'est plus dans la voiture
  if (inside) {
    GS.car.add(camera);
    camera.position.set(-0.4, 1.25, 0.4);
    camera.rotation.set(0, 0, 0);
  } else {
    scene.add(camera);
  }
  GS.interior.visible = inside;
  GS.ext.visible = !inside;
}

export const kk = {}; // touches par caractère : indépendant de la disposition du clavier
export function setMode(m) { // 0 conduite, 1 vol, 2 turbo
  if (m !== 0 && (GS.CITY.locksMode() || GS.onFoot || GS.gameOver)) return;     // en ville, à pied ou détruit : conduite normale uniquement
  const nf = m === 1, nd = m === 2;
  if (nf === GS.flying && nd === GS.dashing) return;
  GS.flying = nf; GS.dashing = nd; P.vy = 0;
  if (GS.flying) P.ay = surfaceAt(P.x, P.z) + P.alt + 3;
  setR(GS.flying || GS.dashing ? 5 : 4);
}

// ----- masquer / afficher le panneau : A, Z et E à peu près en même temps -----
const CHORD_MS = 650;
const chord = { t: { a: -1e9, z: -1e9, e: -1e9 }, pre: null, last: -1e9 };
GS.hudOn = true;
let hintT = null;
// Le bandeau d'indice est celui de l'interface commune (ctx.ui.hud, clé « hint ») : texte simple, les <kbd> deviennent [F].
const plainHint = html => String(html).replace(/<kbd>(.*?)<\/kbd>/g, '[$1]').replace(/<[^>]+>/g, '');
export function showHint(html, ms) {
  const hud = host.ctx.ui.hud;
  hud.set('hint', plainHint(html));
  clearTimeout(hintT); hintT = setTimeout(() => hud.set('hint', null), ms || 2600);
}
function setHud(on) {
  GS.hudOn = on;
  host.ctx.ui.hud.panel(on);                           // panneau de gauche (aide, compteurs) : celui de l'interface commune
  $('gshop').hidden = !on;                             // la boutique suit le panneau
  vo.tgt = on ? GS.panelPx() : 0;
  if (!on) showHint('<kbd>A</kbd><kbd>Z</kbd><kbd>E</kbd> pour réafficher le panneau', 2800);
  else host.ctx.ui.hud.set('hint', null);
}
// renvoie true quand l'accord est complet : on annule alors ce que les trois touches ont déclenché une à une
function chordPress(k, now) {
  const others = ['a', 'z', 'e'].filter(x => x !== k);
  const recent = o => now - chord.t[o] <= CHORD_MS;       // pressée il y a moins de 650 ms
  const active = o => recent(o) || kk[o];                  // …ou encore maintenue enfoncée (ex. Z pendant qu'on roule)
  if (!others.some(recent)) chord.pre = { cruise: GS.cruise, flying: GS.flying, dashing: GS.dashing };   // état d'avant la première des trois touches
  chord.t[k] = now;
  if (now - chord.last > 900 && others.every(active)) {
    chord.last = now;
    if (chord.pre) { GS.cruise = chord.pre.cruise; setMode(chord.pre.flying ? 1 : chord.pre.dashing ? 2 : 0); }
    setHud(!GS.hudOn);
    return true;
  }
  return false;
}

addEventListener('keydown', e => {
  const key = (e.key || '').toLowerCase();
  if (e.metaKey || e.ctrlKey || e.altKey) return;      // laisse passer Cmd+R, Cmd+Q…
  if (host.ctx.paused) return;                         // menu pause / réglages du noyau ouverts : les touches du jeu sont gelées
  keys[e.code] = true; kk[key] = true;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (key === 'g') { if (e.shiftKey) GS.clearGabrielImage(); else GS.spawnGoofy(); return; }   // G : un truc goofy au hasard · Maj+G : retire l'image de Gabriel
  if (!GS.started) { if (e.code === 'Enter' || e.code === 'NumpadEnter') $('play').click(); return; }
  if (GS.gameOver) { if (e.code === 'Enter' || e.code === 'NumpadEnter') GS.respawn(); return; }   // voiture détruite : Entrée pour repartir
  const dm = /^(Digit|Numpad)([1-9])$/.exec(e.code);
  if (dm) { GS.buyShop(+dm[2] - 1); return; }
  if ((key === 'a' || key === 'z' || key === 'e') && chordPress(key, performance.now())) return;
  if (key === 'a') GS.cruise = !GS.cruise;
  if (key === 's' && !GS.flying && !GS.dashing) GS.cruise = false;
  if (key === 'q') setMode(0);
  if (key === 'e') setMode(1);
  if (key === 'd') setMode(2);
  if (key === 'v') { GS.camMode = (GS.camMode + 1) % 3; applyCamMode(); }
  if (key === 'f') GS.toggleCar();                   // descendre de la voiture / y remonter
  if (key === 'c') GS.callCar();                     // rappeler la voiture (ou en recevoir une neuve)
  if (key === 'h') setHud(!GS.hudOn);
});
addEventListener('keyup', e => { keys[e.code] = false; kk[(e.key || '').toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in kk) kk[k] = false; });

