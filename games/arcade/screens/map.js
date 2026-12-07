// Grande carte d'Arcade : toujours la même (monde fixe, nord en haut, même échelle), plus grande que la mini-carte, cliquable pour poser une
// destination. Les easter eggs non trouvés y sont des « ? ». Une seule fonction dessine : drawWorldMap (aussi utilisée pour la mini-carte).
import { biomeOf, hasV, hasH, isHw, CELL, GROUND } from '../world/layout.js';
import { PLACES, spotFor } from '../eggs/defs.js';

const R = 72;                                    // la carte couvre les cellules −R … +R−1 (± 4,6 km) : tous les easter eggs y tiennent
const PX = 5;                                    // pixels par cellule (carte de 720 × 720)
const COL = { city: '#9a9484', suburb: '#79b36a', country: '#69a957', desert: '#c9a56d', snow: '#eef3f6', port: '#aab1b3', sea: '#3f9fbd' };
let cache = null;

/** Fond de carte (biomes + routes), dessiné une fois puis réutilisé : la carte est donc identique à chaque ouverture. */
function base() {
  if (cache) return cache;
  const c = document.createElement('canvas'); c.width = c.height = 2 * R * PX; const g = c.getContext('2d');
  for (let i = -R; i < R; i++) for (let j = -R; j < R; j++) { g.fillStyle = COL[biomeOf(i, j).id]; g.fillRect((i + R) * PX, (j + R) * PX, PX, PX); }
  for (let i = -R; i <= R; i++) for (let j = -R; j < R; j++) {
    if (hasV(i, j)) { g.fillStyle = isHw(i) ? '#e9c46a' : 'rgba(244,242,233,.38)'; g.fillRect((i + R) * PX - (isHw(i) ? 1 : 0), (j + R) * PX, isHw(i) ? 2 : 1, PX); }
  }
  for (let j = -R; j <= R; j++) for (let i = -R; i < R; i++) if (hasH(i, j)) { g.fillStyle = isHw(j) ? '#e9c46a' : 'rgba(244,242,233,.38)'; g.fillRect((i + R) * PX, (j + R) * PX - (isHw(j) ? 1 : 0), PX, isHw(j) ? 2 : 1); }
  return (cache = c);
}
export const worldToMap = (x, z) => [x / CELL * PX + R * PX, z / CELL * PX + R * PX];
export const mapToWorld = (px, py) => [(px - R * PX) / PX * CELL, (py - R * PX) / PX * CELL];

export function createMapScreen(S) {
  const ui = S.ctx.ui;
  const spots = PLACES.map((d, i) => ({ id: d.id, name: d.name, cell: spotFor(i, biomeOf) }));
  function draw(cv, hover) {
    const g = cv.getContext('2d'), k = cv.width / (2 * R * PX);
    g.imageSmoothingEnabled = false; g.drawImage(base(), 0, 0, cv.width, cv.height);
    const P = (x, z) => { const [a, b] = worldToMap(x, z); return [a * k, b * k]; };
    // easter eggs : « ? » tant qu'ils ne sont pas trouvés
    g.font = `bold ${Math.round(15 * k * 1.5)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const s of spots) {
      const [a, b] = P(s.cell[0] * CELL + CELL / 2, s.cell[1] * CELL + CELL / 2), found = !!S.save.eggs[s.id];
      g.fillStyle = found ? '#65d69a' : '#fad24c'; g.strokeStyle = '#23242a'; g.lineWidth = 3;
      g.beginPath(); g.arc(a, b, 9 * k * 1.4, 0, 6.283); g.fill(); g.stroke();
      g.fillStyle = '#23242a'; g.fillText(found ? '✓' : '?', a, b + 1);
    }
    // destination posée, balise de défi, agents, joueur
    if (S.dest) { const [a, b] = P(S.dest.x, S.dest.z); g.fillStyle = '#e24b4b'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(a, b); g.lineTo(a, b - 26 * k); g.lineTo(a + 18 * k, b - 20 * k); g.lineTo(a, b - 14 * k); g.closePath(); g.fill(); g.stroke(); }
    const bc = S.pick && S.pick.beacon(); if (bc) { const [a, b] = P(bc.x, bc.z); g.fillStyle = '#fad24c'; g.fillRect(a - 7, b - 7, 14, 14); g.strokeRect(a - 7, b - 7, 14, 14); }
    for (const v of S.vehicles) if (v.team === 'law' && !v.destroyed) { const [a, b] = P(v.x, v.z); g.fillStyle = '#4a6cf0'; g.fillRect(a - 3, b - 3, 6, 6); }
    const p = S.player.pos(), [a, b] = P(p.x, p.z), yaw = (S.player.vehicle || S.player.person || { yaw: 0 }).yaw || 0;
    g.save(); g.translate(a, b); g.rotate(-yaw); g.fillStyle = '#fff'; g.strokeStyle = '#23242a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, -12 * k * 1.3); g.lineTo(9 * k * 1.3, 10 * k * 1.3); g.lineTo(-9 * k * 1.3, 10 * k * 1.3); g.closePath(); g.fill(); g.stroke(); g.restore();
    if (hover) { const [hx, hz] = hover, [ha, hb] = P(hx, hz); g.strokeStyle = '#e24b4b'; g.lineWidth = 2; g.beginPath(); g.arc(ha, hb, 10, 0, 6.283); g.stroke(); }
  }
  return {
    /** Ouvre la carte (la partie est en pause pendant ce temps). onClose est appelé à la fermeture. */
    open(onClose, onMissions) {
      const size = Math.round(Math.min(window.innerHeight * 0.6, window.innerWidth * 0.56)), body = document.createElement('div');
      body.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px';
      const cv = document.createElement('canvas'); cv.width = cv.height = 2 * R * PX; cv.style.cssText = `width:${size}px;height:${size}px;cursor:crosshair;image-rendering:pixelated;border:3px solid #23242a;background:#222`;
      const info = document.createElement('div'); info.className = 'ar-note';
      const upd = () => { info.textContent = S.dest ? `Destination posée à ${Math.round(Math.hypot(S.dest.x - S.player.pos().x, S.dest.z - S.player.pos().z))} m — clique ailleurs pour la déplacer.` : 'Clique sur la carte pour poser une destination. Les « ? » sont des easter eggs à découvrir.'; };
      const at = (e) => { const r = cv.getBoundingClientRect(); return mapToWorld((e.clientX - r.left) / r.width * 2 * R * PX, (e.clientY - r.top) / r.height * 2 * R * PX); };
      cv.addEventListener('mousemove', (e) => draw(cv, at(e)));
      cv.addEventListener('click', (e) => { const [x, z] = at(e); S.dest = { x, z }; upd(); draw(cv); });
      draw(cv); upd(); body.append(cv, info);
      return ui.modal({ title: 'Carte', body, actions: [
        { label: 'Missions', kind: 'secondary', onPress: () => { onMissions && onMissions(); } },
        ...(S.dest ? [{ label: 'Effacer la destination', kind: 'secondary', onPress: () => { S.dest = null; onClose && onClose(); } }] : []),
        { label: 'Fermer', kind: 'primary', onPress: () => onClose && onClose() }], dismissable: true });
    },
    draw,
  };
}
