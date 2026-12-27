// Écran « Crédits », affiché à la place des réglages dans la même fenêtre (même style, même manette).
// Données : credits-data.js, fabriqué par make_credits.py à partir de assets/licenses/SOURCES-ET-LICENCES.md.
import { icon } from '../common/ui/index.js';
import { CREDITS, LICENCES_MIT } from './credits-data.js';

/** Petit fabricant d'élément : balise, attributs, puis enfants (texte ou éléments). */
function el(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  node.append(...kids.flat());
  return node;
}
const button = (cls, onClick, ...kids) => { const b = el('button', { class: cls, type: 'button' }, ...kids); b.addEventListener('click', onClick); return b; };

/** Remplace le contenu des réglages ouverts par les crédits. `onBack` doit reconstruire l'écran des réglages. */
export function showCredits(onBack) {
  const card = document.querySelector('#rw-ui .rw-pause'), body = card && card.querySelector('.m-pause-body');
  if (!body) return;

  const section = (title, ...kids) => el('section', { class: 'm-credit' }, el('h2', { class: 'rw-section' }, title), ...kids);
  const sections = CREDITS.map((s) => section(s.title, s.lines.map((l) => el('p', null, el('b', null, l.author), ' · ' + l.licence + ' : ' + l.items.join(', ')))));
  sections.push(section('Dessins', el('p', null, 'Logo, icône, vignettes, pictogrammes et décor de l’accueil : faits pour Road World.')));

  // texte complet de la licence MIT (obligatoire avec le code qu'elle couvre), replié par défaut
  const full = el('pre', { class: 'm-licence', tabindex: '0' }, LICENCES_MIT.map((l) => l.name + '\n\n' + l.text).join('\n\n———\n\n'));
  full.hidden = true;
  const list = el('div', { class: 'm-credits' }, sections, full);
  const toggle = button('rw-btn rw-btn--secondary rw-btn--small', () => {
    full.hidden = !full.hidden; toggle.setAttribute('aria-expanded', String(!full.hidden));
    if (!full.hidden) full.scrollIntoView({ block: 'nearest' });
  }, 'Licence MIT');
  toggle.setAttribute('aria-expanded', 'false');
  const back = button('rw-btn rw-btn--secondary', onBack);
  back.innerHTML = icon('back');
  back.append('Retour');

  card.querySelector('.rw-title').textContent = 'Crédits';
  // mêmes classes que les réglages : Échap et le bouton B de la manette reviennent en arrière
  body.replaceChildren(el('div', { class: 'rw-settings', style: 'display:contents' }, list, el('div', { class: 'rw-foot' }, back, toggle)));
  back.focus();
}
