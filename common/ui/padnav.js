// Navigation à la manette dans les menus (pause, réglages, boutique, garage, fiches, titre).
// Principe : les boutons de la manette sont traduits en touches clavier que les écrans gèrent déjà
// (flèches, Entrée, Échap). Aucune boucle ne tourne tant qu'aucune manette n'est branchée.
//   croix / stick gauche : déplacer · A (bouton 0) : valider · B (bouton 1) : retour (Échap)
// Hors menu (aucun écran ouvert) cette navigation ne fait rien : le jeu garde la manette (voir common/core/input.js).
const SCOPES = '#rw-ui > .rw-screen, #rw-ui > .rw-title-screen';
const PAGE_SCOPES = '#start, #garage, #cheats';        // écrans propres à Chaos Road (accueil, touche K, triches) : un écran commun ouvert par-dessus passe devant
const SKIP = '.rw-loading, .rw-toasts';
const FOCUSABLE = 'button:not([disabled]), input:not([type=file]):not([disabled]), [tabindex="0"]';
const PREFERRED = '.is-current, .is-selected, .is-sel, [aria-selected="true"]';
const DIRS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const FIRST_DELAY = 380, REPEAT = 130;

const visible = (e) => !e.hidden && !e.closest('[hidden]') && e.getClientRects().length > 0;

/** Écran de menu au premier plan (le dernier ouvert), ou null. */
export function topScope(doc = document) {
  const list = (q) => [...doc.querySelectorAll(q)].filter((e) => !e.matches(SKIP) && visible(e));
  const ui = list(SCOPES), all = ui.length ? ui : list(PAGE_SCOPES);
  return all.length ? all[all.length - 1] : null;
}

/** Envoie la touche et dit si l'ÉCRAN l'a traitée. On regarde au niveau de l'écran : plus haut, le noyau bloque les flèches
 *  dans tous les cas (BLOCK de common/core/input.js), ce qui laissait l'accueil de Chaos Road sans navigation. */
function key(target, k, scope) {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  let atScope = null;
  const seen = (e) => { if (e === ev) atScope = e.defaultPrevented; };
  scope.addEventListener('keydown', seen);
  target.dispatchEvent(ev);
  scope.removeEventListener('keydown', seen);
  return { defaultPrevented: atScope === null ? ev.defaultPrevented : atScope };
}

export function createPadNav() {
  let raf = 0, pads = 0;
  const held = { up: 0, down: 0, left: 0, right: 0, a: 0, b: 0 };   // 0 = relâché, sinon heure du prochain tir
  let prevScope = null;

  const readPad = () => {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected) return list[i];
    return null;
  };
  const down = (pad) => {
    const b = (n) => !!(pad.buttons[n] && pad.buttons[n].pressed);
    const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
    return { up: b(12) || y < -0.6, down: b(13) || y > 0.6, left: b(14) || x < -0.6, right: b(15) || x > 0.6, a: b(0), b: b(1) };
  };
  const fire = (name, scope) => {
    const cur = document.activeElement && scope.contains(document.activeElement) ? document.activeElement : null;
    if (name === 'a') {
      if (scope.id === 'garage') { key(scope, 'Enter', scope); return; }   // garage K de Chaos Road : la ligne choisie n'est pas un bouton ; A = Entrée (acheter / choisir), B = Fermer
      // sur l'élément déjà choisi d'une liste (personnage, voiture, fiche), A vaut Entrée : « choisir / acheter / jouer » ; un simple clic ne ferait que le resélectionner
      const clickable = cur && cur.matches('button, [role=button], input[type=checkbox]');
      if (clickable && !cur.matches('.is-selected, .is-sel')) cur.click();
      else if (!key(cur || scope, 'Enter', scope).defaultPrevented && clickable) cur.click();
      return;
    }
    if (name === 'b') {   // B = le bouton « Retour » ou « Fermer » visible (certains écrans n'écoutent pas Échap), sinon Échap
      const btns = [...scope.querySelectorAll('button:not([disabled])')].filter(visible);
      const find = (rx) => btns.find((x) => rx.test(x.textContent.trim()));
      const t = find(/^(retour|fermer|annuler|non)\b/i) || btns.find((x) => x.matches('.g-back, .rw-fiches-back')) || find(/^reprendre\b/i);
      if (t) t.click(); else key(cur || scope, 'Escape', scope);
      return;
    }
    // curseur de réglage : gauche/droite changent la valeur (un événement clavier simulé ne le ferait pas)
    if (cur && cur.matches('input[type=range]') && (name === 'left' || name === 'right')) {
      name === 'left' ? cur.stepDown() : cur.stepUp(); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return;
    }
    const ev = key(cur || scope, DIRS[name], scope);
    if (ev.defaultPrevented) return;                       // l'écran a géré la touche lui-même (garage, fiches, listes)
    // sinon : on déplace le focus entre les boutons visibles (gauche/droite comme haut/bas)
    const items = [...scope.querySelectorAll(FOCUSABLE)].filter(visible);
    if (!items.length) return;
    const d = name === 'down' || name === 'right' ? 1 : -1, i = items.indexOf(cur);
    items[(i < 0 ? (d > 0 ? 0 : items.length - 1) : (i + d + items.length) % items.length)].focus();
  };
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const scope = topScope();
    if (scope !== prevScope) {                              // un menu vient de s'ouvrir : on prend le focus pour que la croix agisse tout de suite
      prevScope = scope;
      for (const k in held) held[k] = now + FIRST_DELAY * 2;   // les boutons déjà tenus (l'appui qui a ouvert le menu) ne comptent pas
      if (scope && !scope.contains(document.activeElement)) { const f = scope.querySelector(PREFERRED) || [...scope.querySelectorAll(FOCUSABLE)].find(visible); if (f && f.matches(FOCUSABLE)) f.focus({ preventScroll: true }); }
    }
    const pad = readPad();
    if (!pad || !scope) { for (const k in held) held[k] = 0; return; }
    const d = down(pad);
    for (const k in held) {
      if (!d[k]) { held[k] = 0; continue; }
      if (held[k] === 0) { held[k] = now + FIRST_DELAY; fire(k, scope); }
      else if (held[k] > 0 && now >= held[k] && k !== 'a' && k !== 'b') { held[k] = now + REPEAT; fire(k, scope); }
    }
  };
  const start = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; prevScope = null; };
  addEventListener('gamepadconnected', () => { pads++; start(); });
  addEventListener('gamepaddisconnected', () => { pads = Math.max(0, pads - 1); if (!pads) stop(); });
  if (readPad()) { pads = 1; start(); }                       // manette déjà branchée avant le chargement
  return { start, stop, get active() { return !!raf; } };
}
