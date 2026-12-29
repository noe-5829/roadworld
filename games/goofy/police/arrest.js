// Arrestation et prison. Un agent collé à toi (à pied, ou à ta portière si tu es arrêté à 1 ou 2 étoiles) fait monter la jauge :
// cours ou démarre pour t'en sortir.
// En prison : attendre la fin de la peine, payer la caution, ou tenter l'évasion (trois appuis dans le vert).
import { GS } from '../engine/shared.js';
import { showHint } from '../player/player-1.js';

const REACH = 2.3, HOLD = 2.0, SENTENCE = 20, EXTRA = 10;
const BAIL = [300, 300, 600, 1500, 3000, 6000];   // selon les étoiles au moment de l'arrestation

let gauge = 0, jail = null, bar = null, fill = null, box = null;

const CSS = `
.rw-arrest{position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:40;text-align:center;color:#fff;font:14px "RW Pixel",monospace;text-shadow:2px 2px 0 #111;pointer-events:none}
.rw-arrest i{display:block;width:220px;height:12px;margin-top:6px;border:3px solid #111;background:#333}
.rw-arrest b{display:block;height:100%;background:#ff5247}
.rw-jail{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;color:#f4f2ea;text-align:center;font:15px "RW Pixel",monospace;
  background:repeating-linear-gradient(90deg,rgba(10,10,14,.97) 0 46px,#55565e 46px 56px)}
.rw-jail>*{background:#14141a;padding:8px 14px}
.rw-jail h2{margin:0;font-size:30px}
.rw-jail button{touch-action:manipulation;font:inherit;color:#14141a;background:#f4f2ea;border:3px solid #000;padding:10px 18px;cursor:pointer;min-width:260px}
.rw-jail button:disabled{background:#77757a;cursor:default}
.rw-jail .track{position:relative;width:min(320px,80vw);height:22px;padding:0;border:3px solid #000;background:#333}
.rw-jail .zone{position:absolute;top:0;bottom:0;background:#3fbf5f}
.rw-jail .cur{position:absolute;top:-4px;bottom:-4px;width:6px;background:#fff}`;

const el = (tag, cls, text, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; if (parent) parent.appendChild(n); return n; };
function ensureCss() { if (!document.getElementById('rw-jail-css')) el('style', '', CSS, document.head).id = 'rw-jail-css'; }

function showGauge() {
  if (!bar) { ensureCss(); bar = el('div', 'rw-arrest', 'Arrestation · cours !', document.body); fill = el('b', '', '', el('i', '', '', bar)); }
  bar.hidden = gauge <= 0;
  bar.firstChild.textContent = GS.onFoot ? 'Arrestation · cours !' : 'Arrestation · démarre !';
  if (fill) fill.style.width = Math.min(100, gauge / HOLD * 100) + '%';
}

export const jailed = () => !!jail;

function arrest(stars) {
  ensureCss();
  gauge = 0; showGauge();
  pad = padHeld();
  GS.modalOpen = true;                              // les touches du jeu sont gelées
  if (document.exitPointerLock) document.exitPointerLock();
  jail = { foot: GS.onFoot, left: SENTENCE, bail: BAIL[Math.min(5, stars)], game: null, tried: false, hp: GS.footHp, carHp: GS.carHp };
  if (GS.jailNote) GS.jailNote(jail.bail);                   // rechargement en cellule : la caution sera retenue (economy-3.js)
  GS.heatClear();
  box = el('div', 'rw-jail', '', document.body);
  el('h2', '', 'Tu es arrêté', box);
  jail.text = el('p', '', '', box);
  jail.pay = el('button', '', 'Payer la caution · ' + GS.fmtMoney(jail.bail) + ' $ (Entrée · X)', box);
  jail.pay.disabled = GS.money < jail.bail;
  jail.pay.onclick = pay;
  jail.run = el('button', '', 'Tenter l’évasion (E · A)', box);
  jail.run.onclick = escapeStart;
}

function release(how) {
  if (GS.jailNote) GS.jailNote(0);
  if (!jail) return;
  const j = jail; jail = null;
  box.remove(); box = null; GS.modalOpen = false;
  GS.footHp = j.hp; GS.carHp = j.carHp;
  if (j.foot) GS.boardCar(true);                    // arrêté dans sa voiture : on la retrouve là où elle est
  GS.heatClear();                                   // on ne sort jamais de cellule déjà recherché (sauf évasion, juste après)
  if (how === 'escape') { GS.heatAdd(55, 'évasion'); showHint('Évadé ! La police te recherche', 2600); }
  else showHint(how === 'bail' ? 'Libéré sous caution' : 'Peine purgée', 2200);
}
function pay() {
  if (!jail || GS.money < jail.bail) return;
  GS.money -= jail.bail; GS.setMoney(); release('bail');
}
function escapeStart() {
  if (!jail || jail.tried) return;
  jail.tried = true; jail.run.textContent = 'Appuie dans le vert (E, A ou toucher)';
  const track = el('div', 'track', '', box), zone = el('div', 'zone', '', track), cur = el('div', 'cur', '', track);
  jail.game = { track, zone, cur, t: 0, ok: 0, z: 0 };
  track.onpointerdown = escapeHit; jail.run.onclick = null; jail.run.onpointerdown = escapeHit;
  newZone();
}
function newZone() {
  const g = jail.game, w = 0.24 - g.ok * 0.04;
  g.z = 0.1 + Math.random() * (0.8 - w); g.w = w;
  g.zone.style.left = g.z * 100 + '%'; g.zone.style.width = w * 100 + '%';
}
const cursorAt = t => 1 - Math.abs((t * 0.75) % 2 - 1);   // aller-retour
function escapeHit() {
  const g = jail && jail.game; if (!g) return;
  const x = cursorAt(g.t);
  if (x >= g.z && x <= g.z + g.w) {
    if (++g.ok >= 3) release('escape'); else newZone();
  } else {
    jail.left += EXTRA; g.track.remove(); jail.game = null;
    jail.run.textContent = 'Évasion ratée · peine allongée'; jail.run.disabled = true;
  }
}

// capture : en prison, aucune touche n'atteint le jeu (les relâchements passent, pour ne rien laisser enfoncé)
addEventListener('keydown', e => {
  if (!jail) return;
  e.stopPropagation(); e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Enter') pay();
  else if (e.code === 'KeyE' || e.code === 'Space') { if (jail.game) escapeHit(); else escapeStart(); }
}, true);

// manette : A tente l'évasion (ou vise), X paie la caution. Un appui compte une fois ; un bouton déjà tenu à l'arrestation ne compte pas.
const padHeld = () => {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let a = false, x = false;
  for (const g of pads) if (g) { a = a || !!(g.buttons[0] && g.buttons[0].pressed); x = x || !!(g.buttons[2] && g.buttons[2].pressed); }
  return { a, x };
};
let pad = { a: false, x: false };
function padStep() {
  const now = padHeld(), a = now.a && !pad.a, x = now.x && !pad.x;
  pad = now;
  if (x) pay();
  else if (a) { if (jail.game) escapeHit(); else escapeStart(); }
}

export function updateArrest(dt, officers, stars) {
  if (jail) {
    padStep();
    if (!jail) return false;
    if (GS.gameOver) { release('time'); return false; }
    GS.footHp = jail.hp; GS.carHp = jail.carHp;   // personne ne te frappe en cellule
    jail.left -= dt;
    jail.text.textContent = 'Libération dans ' + Math.max(0, Math.ceil(jail.left)) + ' s';
    if (jail.game) { jail.game.t += dt; jail.game.cur.style.left = 'calc(' + cursorAt(jail.game.t) * 100 + '% - 3px)'; }
    if (jail.left <= 0) release('time');
    return false;
  }
  let held = 0;
  const still = GS.onFoot || (stars <= 2 && Math.hypot(GS.P.vx, GS.P.vz) < 2.5);   // en voiture : seulement à l'arrêt, à 1 ou 2 étoiles
  if (still && !GS.gameOver && stars > 0 && GS.P.alt < 1) {
    const reach = GS.onFoot ? REACH : 2.7;
    for (const o of officers) if (o.state !== 'dead' && o.state !== 'board' && Math.hypot(o.x - GS.P.x, o.z - GS.P.z) < reach) held++;
  }
  gauge = held ? gauge + dt * (1 + (held - 1) * 0.4) : Math.max(0, gauge - dt * 2);
  if (gauge >= HOLD) { arrest(stars); return true; }
  if (gauge > 0 || bar) showGauge();
  return false;
}
