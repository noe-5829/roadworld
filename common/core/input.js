// Entrées par ACTIONS (pas par touches) : le jeu déclare { action: [touches] }, les réglages peuvent les remplacer.
// Les lettres sont comparées par caractère (event.key en minuscule) : ça marche en AZERTY comme en QWERTY.
// Les autres touches utilisent event.key aussi (« ArrowUp », « Tab », « Escape », « » pour Espace).
export function createInput(target = window) {
  const down = new Set();       // touches actuellement enfoncées
  const edge = new Set();       // touches pressées depuis la dernière étape de simulation
  let binds = {};
  const mouse = { x: 0, y: 0, dx: 0, dy: 0, buttons: 0 };
  const norm = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const BLOCK = new Set(['Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  target.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey) return;
    const k = norm(e);
    if (BLOCK.has(k)) e.preventDefault();
    if (!down.has(k)) edge.add(k);
    down.add(k);
  });
  target.addEventListener('keyup', (e) => { down.delete(norm(e)); });
  addEventListener('blur', () => down.clear());
  target.addEventListener('mousemove', (e) => { mouse.dx += e.movementX || 0; mouse.dy += e.movementY || 0; mouse.x = e.clientX; mouse.y = e.clientY; });
  target.addEventListener('mousedown', (e) => { mouse.buttons |= 1 << e.button; });
  target.addEventListener('mouseup', (e) => { mouse.buttons &= ~(1 << e.button); });

  const keysOf = (action) => binds[action] || [];
  const api = {
    mouse,
    /** Déclare les actions du jeu : { accelerate: ['z', 'ArrowUp'], ... } (remplace les précédentes). */
    bind(map) { binds = { ...map }; },
    /** Remplace les touches d'une action (réglages). */
    rebind(action, keys) { binds[action] = keys.slice(); },
    bindings: () => binds,
    down: (action) => keysOf(action).some((k) => down.has(k)),
    pressed: (action) => keysOf(action).some((k) => edge.has(k)),
    /** -1, 0 ou +1 selon deux actions. */
    axis: (neg, pos) => (api.down(pos) ? 1 : 0) - (api.down(neg) ? 1 : 0),
    /** À appeler par le noyau après chaque étape de simulation. */
    endStep() { edge.clear(); mouse.dx = mouse.dy = 0; },
  };
  return api;
}
