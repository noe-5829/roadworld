// Clavier et manette sur l'accueil. Deux rangées : les boutons du haut et les trois cartes.
//   flèches ou ZQSD / croix ou stick : se déplacer · Entrée / bouton A : valider · Échap / bouton B : fermer les réglages · 1 2 3 : lancer un jeu
// Quand un écran est ouvert par-dessus (réglages, fenêtre), la manette y est gérée par common/ui/padnav.js : ici on ne fait rien.

// par position de touche (e.code) : ZQSD sur un clavier français = WASD sur un clavier anglais, et 1 2 3 sans Maj
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
const DIGIT = /^(?:Digit|Numpad)([1-3])$/;
const OVER = '#rw-ui > .rw-screen:not([hidden]), .m-leave, dialog[open]';
const FIRST_DELAY = 380, REPEAT = 130;

export function createNav({ links, actions }) {
  const root = document.documentElement;
  const covered = () => !!document.querySelector(OVER);
  const usable = (e) => !e.hidden && !e.disabled && e.getClientRects().length > 0;
  const centre = (e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
  let lastGame = links[0];

  // le cadre de sélection n'apparaît que si l'on navigue au clavier ou à la manette
  const useKeys = () => root.classList.add('m-keys');
  addEventListener('pointermove', () => root.classList.remove('m-keys'), { passive: true });

  function go(el) { useKeys(); el.focus(); if (links.includes(el)) lastGame = el; }

  /** Déplace le focus ; renvoie false s'il n'y a rien dans cette direction. */
  function move(dir) {
    const cur = document.activeElement, top = actions.filter(usable);
    const inTop = top.includes(cur), row = inTop ? top : links, i = row.indexOf(cur);
    if (dir === 'left' || dir === 'right') {
      const step = dir === 'right' ? 1 : -1;
      go(i < 0 ? row[step > 0 ? 0 : row.length - 1] : row[(i + step + row.length) % row.length]);
      return true;
    }
    if (i < 0) { go(lastGame); return true; }
    if (dir === 'up' && !inTop && top.length) { go(top.reduce((a, b) => (Math.abs(centre(b) - centre(cur)) < Math.abs(centre(a) - centre(cur)) ? b : a))); return true; }
    if (dir === 'down' && inTop) { go(lastGame); return true; }
    return false;
  }

  function closePanel() {
    const back = document.querySelector('#rw-ui > .rw-screen:not([hidden]) .rw-settings .rw-foot button');
    if (back && !document.querySelector('.rw-modal')) back.click();
  }

  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { closePanel(); return; }
    if (e.key === 'Tab') { useKeys(); return; }
    if (covered()) return;
    const digit = DIGIT.exec(e.code);
    if (digit) { if (e.repeat) return; const a = links[Number(digit[1]) - 1]; go(a); a.click(); return; }
    const dir = KEYS[e.code];
    if (dir && move(dir)) e.preventDefault();
  });

  /* --- manette : la boucle ne tourne que si une manette est branchée --- */
  const next = { up: 0, down: 0, left: 0, right: 0, a: 0 };   // 0 = relâché, sinon heure de la prochaine répétition
  let raf = 0;
  const readPad = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((p) => p && p.connected) || null;
  function tick(now) {
    const pad = readPad();
    if (!pad) { raf = 0; return; }
    raf = requestAnimationFrame(tick);
    const b = (n) => !!(pad.buttons[n] && pad.buttons[n].pressed), x = pad.axes[0] || 0, y = pad.axes[1] || 0;
    const down = { up: b(12) || y < -.6, down: b(13) || y > .6, left: b(14) || x < -.6, right: b(15) || x > .6, a: b(0) };
    const blocked = covered();
    for (const k in next) {
      if (!down[k]) { next[k] = 0; continue; }
      if (blocked) { next[k] = Infinity; continue; }   // tenu pendant qu'un écran est ouvert : il faudra relâcher
      if (now < next[k]) continue;
      next[k] = k === 'a' ? Infinity : now + (next[k] ? REPEAT : FIRST_DELAY);
      if (k !== 'a') { move(k); continue; }
      const cur = document.activeElement;
      if (links.includes(cur) || actions.includes(cur)) { useKeys(); cur.click(); } else go(lastGame);
    }
  }
  const start = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener('gamepadconnected', start);
  if (readPad()) start();
}
