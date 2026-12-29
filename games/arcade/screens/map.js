// Grande carte d'Arcade : toujours la même (monde fixe, nord en haut, même échelle), plus grande que la mini-carte, cliquable pour poser une
// destination. S'ouvre centrée sur le joueur ; molette ou boutons pour zoomer, glisser pour se déplacer. Icônes communes avec les repères (pois.js).
import { biomeOf, hasV, hasH, isHw, CELL, GROUND } from '../world/layout.js';
import { PLACES, spotFor } from '../eggs/defs.js';
import { pois, sprite, KINDS } from './pois.js';
import { openModal } from './modal.js';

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
  const view = { x: 0, z: 0, zoom: 1 };                                   // centre (monde) et palier de zoom
  const SPANS = [12, 28, 64, 2 * R];                                      // largeur affichée, en cellules de 64 m
  let drawn = [];                                                         // icônes dessinées (pour l'infobulle)

  /** Fond de la zone visible : tracé à la demande quand on est zoomé (net), image mise en cache pour le monde entier. */
  function ground(g, W, left, top, span) {
    g.fillStyle = COL.sea; g.fillRect(0, 0, W, W);
    if (span >= 2 * R) { g.drawImage(base(), 0, 0, W, W); return; }
    const u = W / span, c0 = left / CELL, r0 = top / CELL;
    for (let i = Math.floor(c0); i < c0 + span; i++) for (let j = Math.floor(r0); j < r0 + span; j++) {
      const x = Math.floor((i - c0) * u), y = Math.floor((j - r0) * u);
      g.fillStyle = COL[biomeOf(i, j).id]; g.fillRect(x, y, Math.ceil(u) + 1, Math.ceil(u) + 1);
    }
    for (let i = Math.floor(c0); i <= c0 + span; i++) for (let j = Math.floor(r0) - 1; j <= r0 + span; j++) {
      const x = (i - c0) * u, y = (j - r0) * u;
      if (hasV(i, j)) { const w = Math.max(1.5, u * (isHw(i) ? 0.28 : 0.16)); g.fillStyle = isHw(i) ? '#e9c46a' : '#565349'; g.fillRect(x - w / 2, y, w, u + 1); }
    }
    for (let j = Math.floor(r0); j <= r0 + span; j++) for (let i = Math.floor(c0) - 1; i <= c0 + span; i++) {
      const x = (i - c0) * u, y = (j - r0) * u;
      if (hasH(i, j)) { const w = Math.max(1.5, u * (isHw(j) ? 0.28 : 0.16)); g.fillStyle = isHw(j) ? '#e9c46a' : '#565349'; g.fillRect(x, y - w / 2, u + 1, w); }
    }
  }
  const frame = () => {
    const span = SPANS[view.zoom], whole = span >= 2 * R, size = span * CELL;
    return { span, size, left: whole ? -R * CELL : view.x - size / 2, top: whole ? -R * CELL : view.z - size / 2 };
  };
  function draw(cv, hover) {
    const g = cv.getContext('2d'), W = cv.width, f = frame(), k = W / f.size;
    g.imageSmoothingEnabled = false; ground(g, W, f.left, f.top, f.span);
    const P = (x, z) => [(x - f.left) * k, (z - f.top) * k];
    drawn = [];
    const icon = (kind, x, z, name, color, s = 24) => {
      const [a, b] = P(x, z); if (a < -s || b < -s || a > W + s || b > W + s) return;
      g.drawImage(sprite(kind, color), Math.round(a - s / 2), Math.round(b - s / 2), s, s); drawn.push({ a, b, name, x, z });
    };
    const small = f.span > 64 ? 16 : 24;
    // easter eggs : « ? » tant qu'ils ne sont pas trouvés
    for (const s of spots) {
      const found = !!S.save.eggs[s.id];
      icon(found ? 'done' : 'egg', s.cell[0] * CELL + CELL / 2, s.cell[1] * CELL + CELL / 2, found ? s.name : 'Easter egg à découvrir', undefined, small);
    }
    // bonus, caisses, objectifs, police (les cubes d'easter eggs proches sont déjà couverts par les « ? »)
    for (const o of pois(S)) if (o.kind !== 'egg') icon(o.kind, o.x, o.z, KINDS[o.kind].name, o.color, o.kind === 'police' ? 16 : small);
    const p = S.player.pos(), [a, b] = P(p.x, p.z), yaw = (S.player.vehicle || S.player.person || { yaw: 0 }).yaw || 0;
    g.save(); g.translate(Math.max(10, Math.min(W - 10, a)), Math.max(10, Math.min(W - 10, b))); g.rotate(-yaw); g.fillStyle = '#fff'; g.strokeStyle = '#23242a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
    if (hover) {
      const [ha, hb] = hover, near = drawn.find((d) => Math.hypot(d.a - ha, d.b - hb) < 14);
      const wx = near ? near.x : f.left + ha / k, wz = near ? near.z : f.top + hb / k;
      const t = `${near ? near.name + ' · ' : ''}${Math.round(Math.hypot(wx - p.x, wz - p.z))} m`;
      g.font = '13px "Silkscreen", monospace'; g.textBaseline = 'middle'; g.textAlign = 'left';
      const tw = g.measureText(t).width + 12, tx = Math.max(2, Math.min(W - tw - 2, ha + 14)), ty = Math.max(14, Math.min(W - 14, hb - 16));
      g.fillStyle = '#23242a'; g.fillRect(tx, ty - 11, tw, 22); g.fillStyle = '#f4f2e9'; g.fillText(t, tx + 6, ty + 1);
    }
  }
  return {
    /** Ouvre la carte (la partie est en pause pendant ce temps). onClose est appelé à la fermeture. */
    open(onClose, onMissions) {
      const size = Math.max(240, Math.round(Math.min(window.innerHeight - 350, window.innerWidth * 0.7, 640)));
      const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
      const body = el('div', 'ar-map'), cv = el('canvas'), bar = el('div', 'ar-map-bar'), legend = el('div', 'ar-map-legend'), info = el('div', 'ar-note');
      cv.width = cv.height = size; cv.style.width = cv.style.height = size + 'px';
      const p0 = S.player.pos(); view.x = p0.x; view.z = p0.z; view.zoom = 1;
      const upd = () => { info.textContent = S.dest ? `Destination à ${Math.round(Math.hypot(S.dest.x - S.player.pos().x, S.dest.z - S.player.pos().z))} m` : 'Clic : poser une destination'; };
      const zoom = (d) => { view.zoom = Math.max(0, Math.min(SPANS.length - 1, view.zoom + d)); draw(cv); };
      const btn = (text, title, fn) => { const b = el('button', 'ar-map-btn', text); b.type = 'button'; b.title = title; b.addEventListener('click', fn); bar.append(b); };
      btn('+', 'Zoomer', () => zoom(-1)); btn('−', 'Dézoomer', () => zoom(1)); btn('Moi', 'Recentrer sur moi', () => { const p = S.player.pos(); view.x = p.x; view.z = p.z; zoom(0); });
      for (const kind of ['heart', 'bolt', 'cash', 'crate', 'flag', 'egg', 'police']) {
        const item = el('span'), c = el('canvas'); c.width = c.height = 24; c.getContext('2d').drawImage(sprite(kind), 0, 0); item.append(c, document.createTextNode(KINDS[kind].name)); legend.append(item);
      }
      const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
      let drag = null;
      cv.addEventListener('pointerdown', (e) => { drag = { at: at(e), x: view.x, z: view.z, moved: false }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', (e) => {
        const [a, b] = at(e);
        if (drag) {
          const k = frame().size / cv.width, dx = a - drag.at[0], dy = b - drag.at[1];
          if (Math.hypot(dx, dy) > 5) drag.moved = true;
          if (drag.moved && view.zoom < SPANS.length - 1) { view.x = drag.x - dx * k; view.z = drag.z - dy * k; draw(cv); return; }
        }
        draw(cv, [a, b]);
      });
      cv.addEventListener('pointerup', (e) => {
        if (drag && !drag.moved) {
          const [a, b] = at(e), f = frame(), k = cv.width / f.size;
          S.dest = { x: f.left + a / k, z: f.top + b / k }; upd(); draw(cv);
        }
        drag = null;
      });
      cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1 : -1); }, { passive: false });
      const row = el('div', 'ar-map-row'); row.append(cv, bar); body.append(row, legend, info);
      draw(cv); upd();
      const dlg = openModal(ui, { title: 'Carte', body, actions: [
        { label: 'Missions', kind: 'secondary', onPress: () => { onMissions && onMissions(); } },
        ...(S.dest ? [{ label: 'Effacer la destination', kind: 'secondary', onPress: () => { S.dest = null; onClose && onClose(); } }] : []),
        { label: 'Fermer', kind: 'primary', onPress: () => onClose && onClose() }] }, onClose);
      // M referme aussi la carte (le jeu est en pause, ses touches ne sont pas lues)
      const onKey = (e) => {
        if (!dlg.el.isConnected) { removeEventListener('keydown', onKey, true); return; }
        if (!e.repeat && (e.key === 'm' || e.key === 'M')) { e.preventDefault(); e.stopPropagation(); removeEventListener('keydown', onKey, true); dlg.close(); }
      };
      addEventListener('keydown', onKey, true);
      return dlg;
    },
    draw,
  };
}
