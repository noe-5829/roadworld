// Performances : paliers de qualité, résolution adaptative, file de tâches à budget, statistiques.
// Cible : 60 i/s en 1080p sur MacBook Air M1 et sur PC portable à carte graphique intégrée (docs/PERFORMANCE.md).
// Les jeux lisent ctx.perf.tier pour dimensionner végétation, trafic, particules et distance de vue.
const ORDER = ['low', 'medium', 'high'];
const TIERS = {
  low:    { pixelRatio: 1,    shadowMapSize: 1024, shadowDistance: 50,  viewDistance: 260, density: 0.35, particles: 0.4, maxCars: 6,  maxPeople: 6 },
  medium: { pixelRatio: 1.25, shadowMapSize: 2048, shadowDistance: 90,  viewDistance: 500, density: 0.7,  particles: 0.8, maxCars: 14, maxPeople: 16 },
  high:   { pixelRatio: 1.5,  shadowMapSize: 2048, shadowDistance: 130, viewDistance: 800, density: 1,    particles: 1,   maxCars: 22, maxPeople: 30 },
};
const MIN_SCALE = 0.6;
// Palier appris : quand le jeu a dû descendre, on s'en souvient 7 jours (même carte graphique), sinon il retombait dans le même piège à chaque lancement.
const CLE_APPRIS = 'rw-palier-appris', DUREE_APPRIS = 7 * 864e5, DELAI_APPRENTISSAGE = 20000;   // les à-coups du chargement ne comptent pas
function lireAppris(gpu) {
  try { const m = JSON.parse(localStorage.getItem(CLE_APPRIS)); if (m && m.gpu === gpu && Date.now() - m.quand < DUREE_APPRIS && ORDER.includes(m.tier)) return m.tier; } catch { /* pas de stockage */ }
  return null;
}
function noterAppris(gpu, tier) {
  try { if (tier) localStorage.setItem(CLE_APPRIS, JSON.stringify({ gpu, tier, quand: Date.now() })); else localStorage.removeItem(CLE_APPRIS); } catch { /* pas de stockage */ }
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {object} settings
 * @param {object} events
 * @param {{forceQuality?:string, startTier?:string}} [opts]  forceQuality : ?quality=… (cette session seulement) ; startTier : palier détecté pour 'auto'
 */
export function createPerf(renderer, settings, events, opts = {}) {
  const forced = ORDER.includes(opts.forceQuality) ? opts.forceQuality : null;
  const detected = ORDER.includes(opts.startTier) ? opts.startTier : 'medium';
  const gpuName = opts.gpuName || '', appris = lireAppris(gpuName);
  let startTier = appris && ORDER.indexOf(appris) < ORDER.indexOf(detected) ? appris : detected, age = 0;
  let setting = settings.get('quality');
  let auto = !forced && setting === 'auto';
  let quality = forced || (auto ? startTier : (ORDER.includes(setting) ? setting : startTier));
  let scale = Math.min(1, Math.max(MIN_SCALE, settings.get('resolutionScale') || 1));   // baisse vite, remonte lentement
  let ceiling = 1;                                    // plafond appris : si remonter échoue, on s'interdit d'y retourner
  let ema = 16.7, slow = 0, fast = 0, sinceRise = 99999, skip = 2, targetMs = 1000 / 60;
  let ownChange = false;
  const queue = [];
  const stats = { fps: 60, frameMs: 16.7, drawCalls: 0, triangles: 0, geometries: 0, textures: 0 };

  const apply = () => {
    const t = TIERS[quality];
    const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(Math.max(0.5, Math.min(dpr, t.pixelRatio) * scale));
    api.tier = t;
    skip = Math.max(skip, 2);                      // changer la taille du tampon coûte une image : on ne la mesure pas
  };

  /** Applique une qualité sans toucher aux réglages (appelée par setQuality et quand les réglages changent de l'extérieur). */
  function applyQuality(q) {
    auto = q === 'auto';
    if (auto) { startTier = detected; noterAppris(gpuName, null); }   // le joueur redemande « auto » : on réessaie le palier détecté
    quality = auto ? startTier : q;
    scale = 1; ceiling = 1; slow = fast = 0;
    apply();
    events.emit('perf:quality', { quality, tier: api.tier });
  }

  const api = {
    budget: { fps: 60, drawCalls: 350, triangles: 1200000 },
    stats,
    tier: TIERS[quality],
    get quality() { return quality; },
    get auto() { return auto; },
    /** Facteur de résolution actuel (1 = plein ; la résolution adaptative le baisse sous charge). */
    get resolutionScale() { return scale; },
    /** Nombre de tâches planifiées en attente. */
    get pending() { return queue.length; },
    TIERS,

    /** Change la qualité (et la mémorise dans les réglages). 'auto' = palier choisi selon le GPU + résolution adaptative. */
    setQuality(q) {
      if (!ORDER.includes(q) && q !== 'auto') return;
      ownChange = true; try { settings.set('quality', q); } finally { ownChange = false; }
      applyQuality(q);
    },

    /** Cadence visée en ms par image (fixée par le noyau selon settings.fpsCap) : sert à juger « trop lent ». */
    setTargetMs(ms) { targetMs = Math.max(1000 / 60, ms || 1000 / 60); },
    /** Ignore les n prochaines mesures (reprise après pause, onglet caché, chargement). */
    skipFrames(n = 2) { skip = Math.max(skip, n); },

    /** Appelé par le noyau à chaque image avec la durée en millisecondes. */
    frame(dtMs) {
      if (skip > 0) { skip--; return; }
      if (dtMs > 100) dtMs = 100;                  // un à-coup isolé (compilation, ramasse-miettes) ne doit pas faire baisser la résolution
      ema += (dtMs - ema) * 0.05;
      stats.frameMs = ema; stats.fps = 1000 / ema;
      sinceRise += dtMs; age += dtMs;
      if (!auto) return;
      if (ema > targetMs * 1.3) { slow += dtMs; fast = 0; }
      else if (ema < targetMs * 1.12) { fast += dtMs; slow = 0; }
      else { slow = fast = 0; }
      if (slow > 1500) {
        slow = 0;
        if (scale > MIN_SCALE + 0.001) {
          scale = Math.max(MIN_SCALE, scale - 0.1);
          if (sinceRise < 8000) ceiling = Math.max(MIN_SCALE, scale);      // on venait de remonter : ce niveau est le bon
          apply();
        } else if (quality !== 'low' && age > DELAI_APPRENTISSAGE) {   // pendant le chargement, seule la résolution baisse                                    // déjà au minimum de résolution : on descend d'un palier
          quality = ORDER[ORDER.indexOf(quality) - 1]; scale = 0.85; ceiling = 1;
          noterAppris(gpuName, quality);
          apply(); events.emit('perf:quality', { quality, tier: api.tier });
        }
      } else if (fast > 10000 && scale < ceiling - 0.001) {
        fast = 0; sinceRise = 0; scale = Math.min(ceiling, scale + 0.05); apply();
      }
    },
    /** Appelé par le noyau APRÈS le rendu : compteurs de la dernière image dessinée. */
    afterRender() {
      const i = renderer.info;
      stats.drawCalls = i.render.calls; stats.triangles = i.render.triangles;
      stats.geometries = i.memory.geometries; stats.textures = i.memory.textures;
    },

    /**
     * Planifie un travail lourd (construction de morceaux de monde…) exécuté par petites tranches (≤ 3 ms/image au total).
     * fn() est appelée une fois par tranche ; si elle renvoie true elle sera rappelée plus tard (travail en plusieurs morceaux).
     * Retourne une fonction d'annulation. Priorité plus haute = d'abord.
     */
    schedule(fn, priority = 0) {
      const t = { fn, priority, dead: false };
      queue.push(t); queue.sort((a, b) => b.priority - a.priority);
      return () => { t.dead = true; };
    },
    /** Appelé par le noyau chaque image : exécute des tâches pendant au plus budgetMs (réduit si l'image est déjà lente). Renvoie le nombre de tâches exécutées. */
    runScheduled(budgetMs = 3) {
      if (!queue.length) return 0;
      let ran = 0;
      if (ema > targetMs * 1.3) budgetMs = Math.min(budgetMs, 1.5);
      const end = performance.now() + budgetMs;
      let guard = queue.length + 8;                  // une tâche qui se replanifie ne bloque pas l'image
      while (queue.length && guard-- > 0 && performance.now() < end) {
        const t = queue.shift();
        if (t.dead) continue;
        ran++;
        let again = false;
        try { again = t.fn() === true; } catch (e) { console.error('[roadworld] tâche planifiée en échec :', e); }
        if (again && !t.dead) { queue.push(t); queue.sort((a, b) => b.priority - a.priority); }
      }
      return ran;
    },
  };

  // Réglages modifiés depuis l'extérieur (écran des réglages) : on suit.
  events.on('settings:change', ({ key, value }) => {
    if (ownChange) return;
    if (key === 'quality' && !forced && value !== (auto ? 'auto' : quality)) applyQuality(value);
    else if (key === 'resolutionScale' && typeof value === 'number') { scale = Math.min(1, Math.max(MIN_SCALE, value)); ceiling = Math.max(ceiling, scale); apply(); }
    else if (key === '*') { setting = settings.get('quality'); if (!forced && setting !== (auto ? 'auto' : quality)) applyQuality(setting); }
  });

  apply();
  return api;
}
