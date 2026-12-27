// Réglages communs vus depuis l'accueil : lus dès l'ouverture (« Mouvement réduit » s'applique tout de suite),
// relus au retour d'un jeu quand la page sort du cache du navigateur (sinon on réécrirait d'anciennes valeurs).

let ready = null;

/** Repli sans sauvegarde, seulement si le noyau ne peut pas être chargé. */
function memoryStore() {
  const s = { quality: 'auto', resolutionScale: 1, showFps: false, reducedMotion: false };
  return { get: (k) => s[k], set(k, v) { s[k] = v; }, all: () => s, reset() {} };
}

export function applyMotion(settings) {
  document.documentElement.classList.toggle('rw-reduced', !!settings.get('reducedMotion'));
}

/** Promesse d'un objet « réglages » stable : createUI le garde, son contenu se renouvelle au besoin. */
export function loadSettings() {
  if (!ready) ready = (async () => {
    let make = memoryStore;
    try {
      const core = await import('../common/core/index.js');
      if (core.createSettings && core.createEventBus) make = () => core.createSettings(core.createEventBus());
    } catch (e) { /* noyau absent : réglages en mémoire */ }
    let store = make();
    const settings = {
      get: (k) => store.get(k), set: (k, v) => store.set(k, v), all: () => store.all(), reset: () => store.reset(),
      defaults: () => (store.defaults ? store.defaults() : {}), flush: () => store.flush && store.flush(),
    };
    addEventListener('pageshow', (e) => { if (e.persisted) { store = make(); applyMotion(settings); } });
    return settings;
  })();
  return ready;
}
