// Missions dans le jeu : bandeau en haut à gauche, repère de livraison, récompense. N : passer à une autre mission.
import { GS, host } from '../engine/shared.js';
import { scene } from '../render/render-1.js';
import { save } from '../player/player-1.js';
import { surfaceAt, wig } from '../world/world-1.js';
import { createMission, describe, landMission, pickType, stepMission } from './missions.js';

const FIRST = 25, FIRST_NEW = 12, NEXT = 20, SKIP = 6;                        // secondes avant la première, la suivante, après un refus
let cur = null, wait = null, last = '', el = null, shown = null, mark = null, px = null, pz = null;

// même style que les menus (carte commune, tailles liées à l'écran). Placé sur le côté gauche, sous la zone des messages du haut.
function paint(txt) {
  if (txt === shown) return; shown = txt;
  if (!el) {
    el = document.createElement('div'); el.id = 'mission-hud'; el.className = 'rw-card';
    el.style.cssText = 'position:fixed;left:calc(var(--u) * 1.2);top:30%;max-width:min(calc(var(--u) * 30),34vw);z-index:6;pointer-events:none;padding:calc(var(--u) * 1) calc(var(--u) * 1.4);font:400 calc(var(--u) * 1.7) / 1.25 var(--rw-font-text)';
    const title = document.createElement('div'); title.className = 'rw-section'; title.textContent = 'Mission'; title.style.marginBottom = 'calc(var(--u) * .6)';
    el.append(title, document.createElement('div'));
    (document.getElementById('rw-ui') || document.body).appendChild(el);
  }
  el.lastChild.textContent = txt || ''; el.style.display = txt ? 'block' : 'none';
}
function marker(m) {                                          // colonne lumineuse au point de livraison (décalée comme le reste de la scène)
  if (!m || m.type !== 'livraison') { if (mark) mark.visible = false; return; }
  if (!mark) { mark = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, fog: false })); scene.add(mark); }
  mark.position.set(m.x - Math.round(GS.P.x / 1000) * 1000, Math.max(surfaceAt(m.x, m.z), 0) + 30, m.z - Math.round(GS.P.z / 1000) * 1000); mark.visible = true;
}
function drop(pause) { cur = null; wait = pause; marker(null); paint(null); }

export function missionLand(e) { if (cur) landMission(cur, e); }
export function updateMissions(dt) {
  if (!GS.started || GS.gameOver || !(dt > 0)) return;
  const P = GS.P, jump = px === null ? 0 : Math.hypot(P.x - px, P.z - pz); px = P.x; pz = P.z;
  if (jump > 60 && cur) { drop(SKIP); return; }               // téléporté (rappel, remorquage) : le contrat est annulé
  if (host.ctx.input.pressed('mission') && !GS.modalOpen) { drop(SKIP); showSoon(); return; }
  const heli = GS.carIsHeli && GS.carIsHeli();
  const driving = !GS.onFoot && !GS.flying && !GS.dashing && !heli && (P.alt || 0) < 1.5;
  if (!cur) {
    const debutant = !(save.missions && save.missions.done);
    if (wait === null) wait = debutant ? FIRST_NEW : FIRST;
    if ((wait -= dt) > 0 || GS.onFoot) return;
    const type = pickType(Math.random, last); last = type;
    cur = createMission(type, Math.random, { z: P.z, dir: Math.cos(P.yaw) >= 0 ? -1 : 1, road: z => wig(z, 0), k: GS.rewardK || 1 });
    host.ctx.ui.toast(debutant ? 'Ta mission (à gauche) rapporte de l’argent · N pour en changer' : 'Nouvelle mission · N pour en changer', { kind: 'good', duration: debutant ? 4000 : 2500 });
  }
  const r = stepMission(cur, { x: P.x, z: P.z, moved: jump, kmh: jump / dt * 3.6, driving }, dt);
  if (r === 'done') {
    const st = save.missions || (save.missions = { done: 0 }); st.done++;
    GS.addMoney(cur.reward, 'Mission'); host.ctx.ui.toast('Mission réussie (' + st.done + ')', { kind: 'good', duration: 2600 }); drop(NEXT);
  } else if (r === 'failed') { host.ctx.ui.toast('Trop tard : mission manquée', { kind: 'bad', duration: 2600 }); drop(NEXT); }
  else { marker(cur); paint(GS.modalOpen ? null : describe(cur)); }
}
function showSoon() { host.ctx.ui.toast('Mission abandonnée, une autre arrive', { kind: 'good', duration: 1800 }); }
// voiture détruite : le jeu n'appelle plus updateMissions, on range le bandeau d'ici
setInterval(() => { if (GS.gameOver && cur) drop(NEXT); }, 250);
// menu pause : le jeu est figé, on masque le bandeau d'ici (sinon il reste visible derrière le menu)
setInterval(() => { if (el) { const menu = [...document.querySelectorAll('.rw-pause')].some(m => m.getClientRects().length); el.style.visibility = menu ? 'hidden' : 'visible'; } }, 200);
GS.mission = () => cur;
