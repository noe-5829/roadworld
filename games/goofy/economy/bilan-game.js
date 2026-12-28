// Panneau « Progression » : B l'ouvre et le ferme (le jeu continue derrière, les commandes d'achat sont bloquées comme dans la liste K).
import { GS, host } from '../engine/shared.js';
import { save } from '../player/player-1.js';
import { collection, nextGoal, records } from './bilan.js';
import { report } from './gains.js';

let el = null, data = null;
// même gabarit que le menu pause (common/ui) : carte, titre, sections, lignes et tailles liées à l'écran (--u)
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const row = (label, value, color) => {
  const li = h('li', 'rw-row'), a = h('span', '', label), v = h('span', '', value);
  a.style.cssText = 'flex:1 1 auto' + (color ? ';color:' + color : ''); v.style.cssText = 'white-space:nowrap;text-align:right';
  li.style.cssText = 'min-height:0;padding:calc(var(--u) * .45) calc(var(--u) * 1);font-size:calc(var(--u) * 1.5)';   // plus serré que la pause : tout tient sans défiler à 1210×756
  li.append(a, v); return li;
};
const list = (rows, cols = 2) => { const ul = h('ul', 'rw-cmd-list'); ul.style.cssText = 'grid-template-columns:repeat(' + cols + ',minmax(0,1fr));gap:calc(var(--u) * .5)'; ul.append(...rows); return ul; };
function render(st) {
  el.textContent = '';
  const card = h('div', 'rw-card rw-pause rw-panel-wide'), body = h('div', 'rw-scroll');
  body.style.gap = 'calc(var(--u) * .8)';
  card.style.cssText = 'display:flex;flex-direction:column;width:min(calc(var(--u) * 58),94vw);max-height:94vh;gap:calc(var(--u) * 1);padding:calc(var(--u) * 1.6) calc(var(--u) * 2)';
  const section = t => body.appendChild(h('h2', 'rw-section', t));
  section('Prochain objectif');
  const g = nextGoal(st), goal = h('div');
  goal.style.cssText = 'display:flex;flex-direction:column;gap:calc(var(--u) * .6)';
  if (!g) goal.append(h('ul', 'rw-cmd-list'), row('Tout est à toi. Bravo !', ''));
  else {
    const bar = h('div', 'rw-bar'); bar.style.setProperty('--v', g.ratio.toFixed(3)); bar.style.setProperty('--c', 'var(--rw-accent)'); bar.appendChild(h('i'));
    const reste = g.missing ? 'Encore ' + g.missing.toLocaleString('fr-FR') + ' $' + (g.minutes ? ' · environ ' + g.minutes + ' min à ton rythme' : '') : 'Tu peux l’avoir maintenant';
    goal.append(row(g.name + (g.level > st.level ? ' · niveau ' + g.level : ''), g.price.toLocaleString('fr-FR') + ' $'), bar, h('div', '', reste));
    goal.lastChild.style.fontSize = 'calc(var(--u) * 1.4)';
  }
  body.appendChild(goal);
  section('Collection de voitures');
  body.appendChild(list(collection(st).map(c => row(c.nom, c.owned + ' / ' + c.total, c.color)), 3));
  section('Records');
  body.appendChild(list(records(st).map(([k, v]) => row(k, v))));
  const btn = h('button', 'rw-btn', 'Fermer (B ou Échap)'); btn.type = 'button'; btn.onclick = close;
  const title = h('h1', 'rw-title', 'Progression'); title.style.fontSize = 'calc(var(--u) * 2.8)'; btn.style.cssText = 'min-height:0;padding:calc(var(--u) * .7)';
  card.append(title, body, btn);
  el.appendChild(card);
}
// Échap (ou P) ferme le panneau sans ouvrir le menu pause par-dessus.
function onKey(e) { if (e.key !== 'Escape' && e.key !== 'p') return; e.preventDefault(); e.stopImmediatePropagation(); close(); }
const close = () => { if (el && el.style.display !== 'none') { el.style.display = 'none'; GS.modalOpen = false; removeEventListener('keydown', onKey, true); } };
export function updateBilan(stateOf) {                       // appelé à chaque image ; stateOf() fabrique l'état seulement à l'ouverture
  if (!host.ctx.input.pressed('bilan')) return;
  if (el && el.style.display !== 'none') { close(); return; }
  if (!GS.started || GS.gameOver || GS.modalOpen) return;
  if (!el) { el = h('div', 'rw-screen rw-dim'); el.id = 'bilan'; el.style.pointerEvents = 'auto'; (document.getElementById('rw-ui') || document.body).appendChild(el); }
  const g = save.gains && report(save.gains);
  data = { ...stateOf(), save, perMin: g && g.minutes >= 5 ? g.perMin : 0 };
  render(data); el.style.display = 'flex'; GS.modalOpen = true; addEventListener('keydown', onKey, true);
}
addEventListener('goofy:mort', close);
