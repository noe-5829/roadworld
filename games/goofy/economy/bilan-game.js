// Panneau « Progression » : B l'ouvre et le ferme (le jeu continue derrière, les commandes d'achat sont bloquées comme dans la liste K).
import { GS, host } from '../engine/shared.js';
import { save } from '../player/player-1.js';
import { collection, nextGoal, records } from './bilan.js';
import { report } from './gains.js';

let el = null, data = null;
const h = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };
function render(st) {
  el.textContent = '';
  const box = h('div', 'background:var(--rw-night,#2b1d33);color:var(--rw-paper,#f4f2e9);border:3px solid var(--rw-accent,#b794ff);padding:18px 22px;width:min(620px,92vw);max-height:90vh;overflow:auto;font-size:clamp(11px,1.9vh,14px);line-height:1.4');
  const title = t => box.appendChild(h('div', 'margin:12px 0 6px;font-size:1.28em;color:var(--rw-accent,#b794ff)', t));
  title('Prochain objectif');
  const g = nextGoal(st);
  if (!g) box.appendChild(h('div', '', 'Tout est à toi. Bravo !'));
  else {
    box.appendChild(h('div', '', g.name + ' · ' + g.price.toLocaleString('fr-FR') + ' $' + (g.level > st.level ? ' · niveau ' + g.level : '')));
    const bar = box.appendChild(h('div', 'height:12px;margin:6px 0;border:2px solid currentColor'));
    bar.appendChild(h('div', 'height:100%;width:' + Math.round(100 * g.ratio) + '%;background:var(--rw-accent,#b794ff)'));
    box.appendChild(h('div', '', g.missing ? 'Encore ' + g.missing.toLocaleString('fr-FR') + ' $' + (g.minutes ? ' · environ ' + g.minutes + ' min à ton rythme' : '') : 'Tu peux l’avoir maintenant'));
  }
  title('Collection de voitures');
  for (const t of collection(st)) { const r = box.appendChild(h('div', 'display:flex;justify-content:space-between')); r.appendChild(h('span', 'color:' + t.color, t.nom)); r.appendChild(h('span', '', t.owned + ' / ' + t.total)); }
  title('Records');
  const grid = box.appendChild(h('div', 'display:grid;grid-template-columns:1fr auto;column-gap:16px'));
  for (const [k, v] of records(st)) { grid.appendChild(h('span', '', k)); grid.appendChild(h('span', 'text-align:right', v)); }
  box.appendChild(h('div', 'margin-top:12px;opacity:.8', 'B ou Échap pour fermer'));
  el.appendChild(box);
}
// Échap (ou P) ferme le panneau sans ouvrir le menu pause par-dessus.
function onKey(e) { if (e.key !== 'Escape' && e.key !== 'p') return; e.preventDefault(); e.stopImmediatePropagation(); close(); }
const close = () => { if (el && el.style.display !== 'none') { el.style.display = 'none'; GS.modalOpen = false; removeEventListener('keydown', onKey, true); } };
export function updateBilan(stateOf) {                       // appelé à chaque image ; stateOf() fabrique l'état seulement à l'ouverture
  if (!host.ctx.input.pressed('bilan')) return;
  if (el && el.style.display !== 'none') { close(); return; }
  if (!GS.started || GS.gameOver || GS.modalOpen) return;
  if (!el) { el = h('div', 'position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(10,8,16,.6)'); el.id = 'bilan'; document.body.appendChild(el); }
  const g = save.gains && report(save.gains);
  data = { ...stateOf(), save, perMin: g && g.minutes >= 5 ? g.perMin : 0 };
  render(data); el.style.display = 'flex'; GS.modalOpen = true; addEventListener('keydown', onKey, true);
}
addEventListener('goofy:mort', close);
