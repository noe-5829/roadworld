// Entrées par ACTIONS (pas par touches) : le jeu déclare { action: [touches] }, les réglages peuvent les remplacer.
//  - Clavier : les lettres sont comparées par caractère (event.key en minuscule) → AZERTY comme QWERTY :
//    donne les deux touches : accelerate: ['z', 'w', 'ArrowUp']. Les chiffres marchent aussi sans Maj sur AZERTY
//    (la rangée du haut donne « & é " … » : on la lit par sa position, donc '1' répond à la touche 1 des deux claviers).
//  - Réassignation : rebind(action, touches) ; le noyau la range dans settings.keybinds[jeu] (callback onRebind).
//  - Manette (lecture seule) : si le jeu déclare une action standard, la manette « standard » la pilote aussi.
//  - Souris : mouse {x,y,dx,dy,buttons} ; lockPointer() pour une caméra à la souris.
// Les touches sont des chaînes event.key : « ArrowUp », « Escape », « Tab », et ' ' pour Espace.
// Aucune allocation dans down / pressed / axis / analog / poll (appelés à chaque pas).
const BLOCK = new Set(['Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const EMPTY = Object.freeze([]);

// Boutons de la manette « standard » (disposition Xbox) → actions standard du contrat.
const PAD_BUTTONS = { jump: 0, handbrake: 1, interact: 2, camera: 3, nitro: 4, fire: 5, brake: 6, accelerate: 7, map: 8, pause: 9, up: 12, down: 13, left: 14, right: 15 };
const PAD_LIST = Object.entries(PAD_BUTTONS);           // calculé une fois : pas de tableau neuf à chaque image
const PAD_ACTIONS = PAD_LIST.map((e) => e[0]);
const DEAD = 0.18;                                      // zone morte des sticks

// Libellés français (écran « Commandes », mission 2).
const ACTION_LABELS = {
  accelerate: 'Accélérer', brake: 'Freiner / reculer', left: 'Tourner à gauche', right: 'Tourner à droite',
  handbrake: 'Frein à main', nitro: 'Turbo', camera: 'Changer de caméra', interact: 'Interagir', pause: 'Pause',
  fire: 'Tirer', jump: 'Sauter', up: 'Monter', down: 'Descendre', map: 'Carte',
  voler: 'Voler / atterrir', croisiere: 'Avance sans arrêt',
};
const KEY_LABELS = { ' ': 'Espace', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Échap', Enter: 'Entrée', Shift: 'Maj', Control: 'Ctrl', Tab: 'Tab', Backspace: 'Retour' };
const PAD_LABELS = {
  accelerate: 'Gâchette D', brake: 'Gâchette G', handbrake: 'B', jump: 'A', interact: 'X', camera: 'Y', nitro: 'Bumper G', fire: 'Bumper D',
  map: 'Retour', pause: 'Menu', up: 'Croix ↑', down: 'Croix ↓', left: 'Stick G ←', right: 'Stick G →',
};

const isTyping = (t) => !!(t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]'));
/** '1' pour la touche Digit1 même si event.key vaut '&' (AZERTY sans Maj) ; '' sinon. */
const digitOf = (e) => (e.code && e.code.length === 6 && e.code.startsWith('Digit') ? e.code[5] : '');

/**
 * @param {Window|HTMLElement} target
 * @param {{onRebind?:(action:string,keys:string[]|null)=>void, lockElement?:HTMLElement, onPointerLock?:(locked:boolean)=>void}} [opts]
 */
export function createInput(target = window, opts = {}) {
  const down = new Set();       // touches actuellement enfoncées
  const edge = new Set();       // touches pressées depuis la dernière étape de simulation
  let padDown = new Set(), padNext = new Set();     // actions tenues par la manette (deux ensembles réutilisés en alternance)
  const padEdge = new Set();                        // actions démarrées par la manette depuis la dernière étape
  const padAnalog = {};                             // action → 0..1 (gâchettes, sticks, boutons)
  for (const a of PAD_ACTIONS) padAnalog[a] = 0;
  let padCount = 0;                                 // manettes connectées (événements du navigateur)
  let binds = {}, defaults = {};                    // touches actuelles / touches d'origine du jeu
  let listener = null;                              // capture de la prochaine touche (écran de réassignation)
  const mouse = { x: 0, y: 0, dx: 0, dy: 0, buttons: 0 };
  const norm = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);

  const press = (k) => { if (!down.has(k)) edge.add(k); down.add(k); };
  target.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
    const k = norm(e);
    if (listener) { e.preventDefault(); const fn = listener; listener = null; fn(k); return; }
    if (BLOCK.has(k)) e.preventDefault();
    press(k);
    const d = digitOf(e); if (d && d !== k) press(d);
  });
  target.addEventListener('keyup', (e) => { down.delete(norm(e)); const d = digitOf(e); if (d) down.delete(d); });
  const releaseAll = () => { down.clear(); edge.clear(); padEdge.clear(); mouse.buttons = 0; };   // padDown est gardé : un bouton de manette encore tenu n'est pas un nouvel appui (sinon Start refermait la pause aussitôt)
  addEventListener('blur', releaseAll);
  target.addEventListener('mousemove', (e) => { mouse.dx += e.movementX || 0; mouse.dy += e.movementY || 0; mouse.x = e.clientX; mouse.y = e.clientY; });
  target.addEventListener('mousedown', (e) => { mouse.buttons |= 1 << e.button; });
  target.addEventListener('mouseup', (e) => { mouse.buttons &= ~(1 << e.button); });
  target.addEventListener('contextmenu', (e) => { if (!isTyping(e.target) && api.pointerLocked) e.preventDefault(); });
  document.addEventListener('pointerlockchange', () => { if (opts.onPointerLock) opts.onPointerLock(api.pointerLocked); });
  addEventListener('gamepadconnected', () => { padCount++; });
  addEventListener('gamepaddisconnected', () => { padCount = Math.max(0, padCount - 1); if (!padCount) clearPad(); });

  const markEdge = (a) => { if (!padDown.has(a)) padEdge.add(a); };      // créée une fois (pas de fonction neuve par image)
  function clearPad() { padDown.clear(); padEdge.clear(); for (let i = 0; i < PAD_ACTIONS.length; i++) padAnalog[PAD_ACTIONS[i]] = 0; }
  function keyHeld(action) { const l = binds[action] || EMPTY; for (let i = 0; i < l.length; i++) if (down.has(l[i])) return true; return false; }
  function keyEdge(action) { const l = binds[action] || EMPTY; for (let i = 0; i < l.length; i++) if (edge.has(l[i])) return true; return false; }
  function firstPad() {
    try {
      const list = navigator.getGamepads ? navigator.getGamepads() : EMPTY;
      for (let i = 0; i < list.length; i++) { const p = list[i]; if (p && p.connected && p.mapping === 'standard') return p; }
    } catch (e) { /* manettes bloquées : ignoré */ }
    return null;
  }

  const api = {
    mouse,
    /** Déclare les actions du jeu : { accelerate: ['z', 'w', 'ArrowUp'], ... } (remplace les précédentes ET les touches d'origine). */
    bind(map) { binds = {}; defaults = {}; for (const [a, k] of Object.entries(map)) { binds[a] = k.slice(); defaults[a] = k.slice(); } },
    /** Remplace les touches d'une action. `silent` : ne pas mémoriser dans les réglages (chargement initial). */
    rebind(action, keys, silent = false) {
      binds[action] = keys.slice();
      if (!silent && opts.onRebind) opts.onRebind(action, binds[action].slice());
    },
    /** Rétablit les touches d'origine du jeu (une action, ou toutes). Les réglages sont avertis avec keys = null. */
    resetBindings(action) {
      const list = action ? [action] : Object.keys(defaults);
      for (const a of list) if (defaults[a]) { binds[a] = defaults[a].slice(); if (opts.onRebind) opts.onRebind(a, null); }
    },
    defaultsOf: (action) => (defaults[action] || EMPTY).slice(),
    bindings: () => binds,

    down: (action) => padDown.has(action) || keyHeld(action),
    pressed: (action) => padEdge.has(action) || keyEdge(action),
    /** Efface le front montant d'une action (le noyau s'en sert pour « pause » : une pression = une seule bascule). */
    consume(action) { padEdge.delete(action); const l = binds[action] || EMPTY; for (let i = 0; i < l.length; i++) edge.delete(l[i]); },
    /** -1, 0 ou +1 selon deux actions ; sans touche, la manette donne une valeur analogique entre -1 et +1. */
    axis(neg, pos) {
      const d = (keyHeld(pos) ? 1 : 0) - (keyHeld(neg) ? 1 : 0);
      return d !== 0 ? d : (padAnalog[pos] || 0) - (padAnalog[neg] || 0);
    },
    /** Intensité 0..1 d'une action (gâchette de manette, sinon 0 ou 1). */
    analog: (action) => padAnalog[action] || (keyHeld(action) ? 1 : 0),

    /** Capture la PROCHAINE touche pressée (écran de réassignation) : callback(touche). Retourne une fonction d'annulation. */
    listen(callback) { listener = callback; return () => { if (listener === callback) listener = null; }; },

    /** Liste lisible pour l'écran « Commandes » : [{ action, label, keys:['Z','W','↑'], pad:'Gâchette D' }] */
    describe() {
      return Object.keys(binds).map((action) => ({
        action,
        label: ACTION_LABELS[action] || action,
        keys: binds[action].map(api.keyLabel),
        pad: PAD_LABELS[action] || '',
      }));
    },
    /** Libellé d'une touche : 'z' → 'Z', ' ' → 'Espace', 'ArrowUp' → '↑'. */
    keyLabel: (k) => KEY_LABELS[k] || (k.length === 1 ? k.toUpperCase() : k),
    actionLabel: (action) => ACTION_LABELS[action] || action,

    // --- Souris ---
    /** Verrouille le pointeur (caméra à la souris). À appeler depuis un clic ou une touche du joueur. */
    lockPointer(el) {
      const t = el || opts.lockElement || document.body;
      try { const p = t.requestPointerLock && t.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refusé : ignoré */ }
    },
    unlockPointer() { try { document.exitPointerLock && document.exitPointerLock(); } catch (e) { /* ignoré */ } },
    get pointerLocked() { return !!document.pointerLockElement; },

    // --- Manette : lecture seule, une seule à la fois (la première connectée en disposition « standard ») ---
    get gamepadConnected() { return padCount > 0; },
    /** Appelé par le noyau une fois par image, avant les étapes de simulation. Ne fait rien sans manette. */
    poll() {
      if (!padCount) return;
      const pad = firstPad();
      if (!pad) { clearPad(); return; }
      padNext.clear();
      for (let i = 0; i < PAD_LIST.length; i++) {
        const action = PAD_LIST[i][0], b = pad.buttons[PAD_LIST[i][1]];
        const on = action in binds && b && (b.pressed || b.value > 0.3);
        padAnalog[action] = on ? b.value : 0;
        if (on) padNext.add(action);
      }
      const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
      if (ax < -DEAD && 'left' in binds) { padNext.add('left'); padAnalog.left = Math.max(padAnalog.left, Math.min(1, -ax)); }
      else if (ax > DEAD && 'right' in binds) { padNext.add('right'); padAnalog.right = Math.max(padAnalog.right, Math.min(1, ax)); }
      if (ay < -DEAD && 'up' in binds) { padNext.add('up'); padAnalog.up = Math.max(padAnalog.up, Math.min(1, -ay)); }
      else if (ay > DEAD && 'down' in binds) { padNext.add('down'); padAnalog.down = Math.max(padAnalog.down, Math.min(1, ay)); }
      padNext.forEach(markEdge);
      const t = padDown; padDown = padNext; padNext = t;
    },
    /** À appeler par le noyau après chaque étape de simulation. */
    endStep() { edge.clear(); padEdge.clear(); mouse.dx = mouse.dy = 0; },
    /** Relâche tout (pause, perte de focus). */
    releaseAll,
  };
  return api;
}
