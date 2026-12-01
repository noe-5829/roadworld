// Sauvegarde d'un jeu : une clé localStorage par jeu (« roadworld.<jeu> »), versionnée, écriture différée.
// Jamais d'exception : si localStorage est bloqué, la partie continue sans sauvegarde.
function store() { try { return window.localStorage; } catch (e) { return null; } }

/**
 * @param {string} gameId
 * @param {number} schema  version du format des données du jeu
 * @param {Object<number, (old:object)=>object>} migrations  { 2: ancien => nouveau, ... } (vers la version N)
 */
export function createSave(gameId, schema = 1, migrations = {}) {
  const key = 'roadworld.' + gameId;
  let data = {};
  let dirty = false, timer = 0;

  try {
    const raw = store()?.getItem(key);
    if (raw) {
      const j = JSON.parse(raw);
      data = j.data || {};
      for (let v = j.v || 1; v < schema; v++) if (migrations[v + 1]) data = migrations[v + 1](data) || data;
    }
  } catch (e) { data = {}; }

  const flush = () => {
    dirty = false;
    try { store()?.setItem(key, JSON.stringify({ v: schema, data })); } catch (e) { /* ignoré */ }
  };
  const touch = () => {
    dirty = true;
    if (!timer) timer = setTimeout(() => { timer = 0; if (dirty) flush(); }, 2000);
  };
  addEventListener('pagehide', () => { if (dirty) flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && dirty) flush(); });

  return {
    get: (k, fallback) => (k in data ? data[k] : fallback),
    set(k, v) { data[k] = v; touch(); },
    update(k, fn, fallback) { data[k] = fn(k in data ? data[k] : fallback); touch(); },
    flush,
    /** Texte JSON téléchargeable (bouton « Exporter ma sauvegarde » des réglages). */
    export: () => JSON.stringify({ game: gameId, v: schema, data }),
    import(json) { const j = JSON.parse(json); data = j.data || {}; flush(); },
    clear() { data = {}; try { store()?.removeItem(key); } catch (e) { /* ignoré */ } },
  };
}
