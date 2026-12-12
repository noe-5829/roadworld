// Étoiles de police (style GTA V) : vraies étoiles à 5 branches, jaunes si acquises, en contour vide sinon.
// Elles clignotent quand la police cherche. Goofy : 0 à 5. Arcade : 0 à 6. Libre : aucune. Aucun carré.
//   const stars = createStars({ max: 5, level: 0 });   // parent.append(stars.el)
//   stars.set(3);                                       // 3 étoiles acquises
//   stars.set(3, true);                                 // … et la police cherche : elles clignotent
const NS = 'http://www.w3.org/2000/svg';

/** Points d'une étoile à 5 branches (rayon extérieur 11, intérieur 4,6) dans un carré de 24. */
function starPoints() {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = (-90 + k * 36) * Math.PI / 180, r = k % 2 === 0 ? 11 : 4.6;
    pts.push((12 + r * Math.cos(a)).toFixed(2) + ',' + (12.8 + r * Math.sin(a)).toFixed(2));
  }
  return pts.join(' ');
}
const POINTS = starPoints();

function makeStar() {
  const i = document.createElement('i');
  i.className = 'rw-star';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  const poly = document.createElementNS(NS, 'polygon');
  poly.setAttribute('points', POINTS);
  svg.appendChild(poly); i.appendChild(svg);
  return i;
}

/**
 * @param {{ max?: number, level?: number, searching?: boolean }} [o]  max : 5 (Goofy) ou 6 (Arcade)
 * @returns {{ el: HTMLElement, set: (level: number, searching?: boolean) => void, max: number }}
 */
export function createStars(o = {}) {
  const max = Math.max(1, Math.min(6, Math.round(Number(o.max) || 5)));
  const el = document.createElement('span');
  el.className = 'rw-stars';
  el.setAttribute('aria-label', 'Niveau de recherche');
  const list = Array.from({ length: max }, makeStar);
  list.forEach((s) => el.appendChild(s));
  const api = {
    el, max,
    /** level : étoiles acquises (0 à max) ; searching : la police cherche (clignotement). */
    set(level, searching = false) {
      const n = Math.max(0, Math.min(max, Math.round(Number(level) || 0)));
      list.forEach((s, i) => s.classList.toggle('is-on', i < n));
      el.classList.toggle('is-off', n === 0);
      el.classList.toggle('is-searching', !!searching && n > 0);
      el.setAttribute('aria-label', 'Niveau de recherche : ' + n + ' sur ' + max);
    },
  };
  api.set(o.level || 0, o.searching);
  return api;
}
