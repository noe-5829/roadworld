// Deux panneaux qu'une même touche fait tourner : les deux → le premier seul → le second seul → aucun → les deux…
// (demande de Noé du 6 décembre : touche H de Goofy). Le composant ne lit aucune touche : le jeu déclare sa touche
// et appelle next() quand elle est pressée. Pur DOM, aucun état partagé.
//
//   const cycle = createPanelCycle({ first: aideEl, second: carteEl }, { onChange: (etat) => … });
//   // dans update() du jeu : if (ctx.input.pressed('panneaux')) cycle.next();
//
// Un panneau est soit un élément HTML (il est caché avec l'attribut `hidden`), soit un objet { show(), hide() }.

export const PANEL_STATES = ['both', 'first', 'second', 'none'];

const setVisible = (panel, on) => {
  if (!panel) return;
  if (panel.nodeType === 1) panel.hidden = !on;               // élément HTML
  else if (on && panel.show) panel.show(); else if (!on && panel.hide) panel.hide();
};

/**
 * @param {{first?: HTMLElement|{show:Function,hide:Function}, second?: HTMLElement|{show:Function,hide:Function}}} panels
 * @param {{initial?: 'both'|'first'|'second'|'none', onChange?: (state:string)=>void}} [opts]
 * @returns {{state:()=>string, next:()=>string, set:(state:string)=>void, states:string[]}}
 */
export function createPanelCycle(panels = {}, opts = {}) {
  let i = Math.max(0, PANEL_STATES.indexOf(opts.initial || 'both'));

  function apply() {
    const s = PANEL_STATES[i];
    setVisible(panels.first, s === 'both' || s === 'first');
    setVisible(panels.second, s === 'both' || s === 'second');
    if (opts.onChange) opts.onChange(s);
  }

  apply();
  return {
    state: () => PANEL_STATES[i],
    /** Passe à l'état suivant du cycle et le renvoie. */
    next() { i = (i + 1) % PANEL_STATES.length; apply(); return PANEL_STATES[i]; },
    /** Impose un état (ignoré s'il n'existe pas). */
    set(state) { const k = PANEL_STATES.indexOf(state); if (k >= 0) { i = k; apply(); } },
    states: PANEL_STATES,
  };
}
