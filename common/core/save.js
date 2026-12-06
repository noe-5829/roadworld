// Sauvegarde d'un jeu : une clé par jeu (« roadworld.<jeu> »), versionnée, écriture différée de 2 s.
//  - sauvegarde de SECOURS : avant chaque écriture, la version précédente valide est copiée dans « roadworld.<jeu>.bak » ;
//    si la principale est illisible, on repart de la copie (save.status().recovered).
//  - garde-fou de quota : une écriture refusée libère la copie de secours puis réessaie une fois ; sinon on le signale.
//  - migrations : { 2: ancien => nouveau, 3: … } appliquées dans l'ordre jusqu'à la version courante.
// Jamais d'exception vers le jeu : si localStorage est bloqué, la partie continue sans sauvegarde.
const WARN_BYTES = 1.5 * 1024 * 1024;        // au-delà, on prévient (le quota habituel est ~5 Mo pour tout le site)

function store() { try { return window.localStorage; } catch (e) { return null; } }
const parse = (raw) => { try { const j = JSON.parse(raw); return j && typeof j === 'object' && j.data && typeof j.data === 'object' ? j : null; } catch (e) { return null; } };

/**
 * @param {string} gameId
 * @param {number} schema  version du format des données du jeu
 * @param {Object<number, (old:object)=>object>} migrations  { 2: ancien => nouveau, ... } (vers la version N)
 * @param {{onError?:(msg:string)=>void}} [opts]
 */
export function createSave(gameId, schema = 1, migrations = {}, opts = {}) {
  const key = 'roadworld.' + gameId, bak = key + '.bak', legacyMark = key + '.legacy';
  const legacyList = Array.isArray(opts.legacy) ? opts.legacy : [];
  const legacyMarked = (l) => { try { return l.getItem(legacyMark) === '1'; } catch (e) { return true; } };
  const markLegacy = (l) => { try { l.setItem(legacyMark, '1'); } catch (e) { /* ignoré */ } };
  const status = { recovered: false, newerThanGame: false, error: '', bytes: 0 };
  let data = {};
  let fileV = 1;                 // version du fichier lu : on ne la fait jamais redescendre (une sauvegarde d'un jeu plus récent reste intacte)
  let dirty = false, timer = 0;
  const fail = (msg) => { status.error = msg; if (opts.onError) opts.onError(msg); else console.warn('[roadworld] sauvegarde :', msg); };

  /** Applique les migrations. Renvoie { data } ou null si une migration a échoué. */
  function migrate(j) {
    let d = j.data;
    const from = Number(j.v) || 1;
    fileV = Math.max(fileV, from);
    if (from > schema) { status.newerThanGame = true; return d; }          // sauvegarde d'une version plus récente : on n'y touche pas
    try {
      for (let v = from; v < schema; v++) if (migrations[v + 1]) d = migrations[v + 1](d) || d;
    } catch (e) { fail('migration impossible (' + (e && e.message) + ')'); return null; }
    return d;
  }

  // Chargement : principale, sinon secours.
  const ls = store();
  if (ls) {
    let j = null, raw = null;
    try { raw = ls.getItem(key); } catch (e) { /* bloqué */ }
    if (raw) j = parse(raw);
    if (raw && !j) fail('sauvegarde principale illisible, tentative avec la copie de secours');
    let migrated = j && migrate(j);
    if (!migrated) {
      let braw = null; try { braw = ls.getItem(bak); } catch (e) { /* bloqué */ }
      const jb = braw && parse(braw);
      migrated = jb && migrate(jb);
      if (migrated) status.recovered = true;
    }
    if (migrated) data = migrated;
  }
  // Reprise d'anciennes clés (ex. v17 de Goofy), clé par clé : une clé n'est reprise que si la sauvegarde ne la contient pas déjà
  // (une page annexe ou une partie neuve ne bloque donc plus la reprise). Une seule fois : le marqueur « legacy » est conservé par clear().
  if (ls && legacyList.length && !legacyMarked(ls)) {
    const had = Object.keys(data).length > 0;
    let any = false;
    for (const l of legacyList) {
      try {
        if (!l || !l.into || l.into in data) continue;
        const v = ls.getItem(l.key);
        if (v == null) continue;
        data[l.into] = l.raw ? v : JSON.parse(v); any = true;
      } catch (e) { /* ancienne clé illisible : on l'ignore */ }
    }
    if (any) { dirty = true; timer = setTimeout(() => { timer = 0; if (dirty) flush(); markLegacy(ls); }, 0); }
    else if (had) markLegacy(ls);      // la partie existe déjà : on ne reprendra plus jamais d'ancienne clé
  }

  const flush = () => {
    dirty = false;
    const l = store();
    if (!l) { if (!status.error) fail('stockage du navigateur indisponible (navigation privée ?) : la partie ne sera pas sauvegardée'); return false; }
    const payload = JSON.stringify({ v: Math.max(schema, fileV, 1), data });
    status.bytes = payload.length;
    if (payload.length > WARN_BYTES) fail('sauvegarde volumineuse (' + Math.round(payload.length / 1024) + ' Ko)');
    try {
      const prev = l.getItem(key);
      if (prev && prev !== payload && parse(prev)) { try { l.setItem(bak, prev); } catch (e) { /* le secours est facultatif */ } }
      l.setItem(key, payload);
      return true;
    } catch (e) {
      try { l.removeItem(bak); l.setItem(key, payload); return true; }       // quota : on sacrifie le secours une fois
      catch (e2) { fail('écriture refusée (espace plein ou stockage bloqué)'); return false; }
    }
  };
  const touch = () => {
    dirty = true;
    if (!timer) timer = setTimeout(() => { timer = 0; if (dirty) flush(); }, 2000);
  };
  addEventListener('pagehide', () => { if (dirty) flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && dirty) flush(); });

  return {
    get: (k, fallback) => (k in data ? data[k] : fallback),
    has: (k) => k in data,
    set(k, v) { data[k] = v; touch(); },
    update(k, fn, fallback) { data[k] = fn(k in data ? data[k] : fallback); touch(); },
    flush,
    /** Texte JSON téléchargeable (bouton « Exporter ma sauvegarde » des réglages). */
    export: () => JSON.stringify({ app: 'roadworld', game: gameId, v: schema, data, exportedAt: new Date().toISOString() }),
    /** Remplace la sauvegarde par un export. Lève une Error en français si le fichier ne convient pas. La précédente va au secours. */
    import(json) {
      let j; try { j = JSON.parse(json); } catch (e) { throw new Error('Ce fichier n\'est pas une sauvegarde Road World valide.'); }
      if (!j || typeof j !== 'object' || !j.data || typeof j.data !== 'object') throw new Error('Ce fichier n\'est pas une sauvegarde Road World valide.');
      if (j.game && j.game !== gameId) throw new Error('Cette sauvegarde est celle du jeu « ' + j.game + ' », pas de « ' + gameId + ' ».');
      const d = migrate({ v: j.v, data: j.data });
      if (!d) throw new Error('Cette sauvegarde est trop ancienne ou abîmée pour être convertie.');
      flush();                       // fige l'état actuel (il passera en copie de secours à l'écriture suivante)
      data = d; flush();
    },
    /** Annule le dernier import / écrasement : recharge la copie de secours. Renvoie true si elle existait. */
    restoreBackup() {
      const l = store(); let braw = null; try { braw = l && l.getItem(bak); } catch (e) { /* bloqué */ }
      const jb = braw && parse(braw); const d = jb && migrate(jb);
      if (!d) return false; data = d; flush(); return true;
    },
    /** « Effacer la partie » : supprime la sauvegarde, sa copie de secours et les anciennes clés reprises (legacySave). */
    clear() {
      data = {}; dirty = false; clearTimeout(timer); timer = 0;
      const l = store();
      try {
        if (l) {
          l.removeItem(key); l.removeItem(bak);
          for (const x of legacyList) if (x && x.key) l.removeItem(x.key);
          markLegacy(l);                       // jamais de reprise d'une ancienne partie après un effacement
        }
      } catch (e) { /* ignoré */ }
    },
    status: () => ({ ...status }),
  };
}
