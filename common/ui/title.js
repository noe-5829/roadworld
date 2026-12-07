// Écran-titre commun : logo, phrase, boutons. Même composition pour les trois jeux ; la couleur d'accent
// vient du thème (data-theme sur <body>). Les jeux l'utilisent pour leur accueil (demande docs/requests/10-<jeu>-design.md).
import { h, root, arrowNav } from './dom.js';

const KIND = { danger: 'rw-btn--danger', secondary: 'rw-btn--secondary', good: 'rw-btn--good' };

/**
 * @param {{
 *   logo?: string|Node,            titre du jeu (texte : Silkscreen, contour noir ; ou un nœud SVG)
 *   tagline?: string,              phrase sous le logo (Pixelify Sans)
 *   buttons?: Array<{label:string, kind?:'primary'|'secondary'|'danger'|'good', onPress?:()=>void, disabled?:boolean}>,
 *   footer?: string,               ligne discrète en bas (ex. record, missions)
 *   size?: 'normal'|'large',      'large' : accueil plein écran, logo et boutons plus grands
 *   mount?: boolean                ajoute l'écran à l'interface (défaut : oui)
 * }} o
 * @returns {{el:HTMLElement, buttons:HTMLButtonElement[], show:()=>void, hide:()=>void, remove:()=>void}}
 */
export function createTitleScreen(o = {}) {
  const logo = o.logo && typeof o.logo === 'object' ? o.logo : h('h1', { class: 'rw-title-logo', text: o.logo || '' });
  const tag = o.tagline ? h('p', { class: 'rw-title-tag', text: o.tagline }) : null;
  const buttons = (o.buttons || []).map((b) => h('button', {
    class: 'rw-btn rw-btn--block ' + (KIND[b.kind] || ''),
    attrs: { type: 'button', ...(b.disabled ? { disabled: '' } : {}) },
    text: b.label,
    on: { click: () => { if (b.onPress) b.onPress(); } },
  }));
  const menu = h('nav', { class: 'rw-title-menu', attrs: { 'aria-label': 'Menu principal' } }, ...buttons);
  const foot = o.footer ? h('p', { class: 'rw-title-foot', text: o.footer }) : null;
  const el = h('div', { class: 'rw-title-screen' }, h('div', { class: 'rw-title-box' }, logo, tag, menu, foot));
  if (o.size === 'large') el.classList.add('rw-title-screen--large');
  arrowNav(el);
  if (o.mount !== false) root().appendChild(el);
  return {
    el, buttons,
    show() { el.hidden = false; if (buttons[0]) buttons[0].focus(); },
    hide() { el.hidden = true; },
    remove() { el.remove(); },
  };
}
