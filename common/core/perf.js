// Gestion des performances : paliers de qualité, résolution adaptative, file de tâches à budget, statistiques.
// Cible : 60 i/s en 1080p sur MacBook Air M1 et sur PC portable à carte graphique intégrée (docs/PERFORMANCE.md).
const TIERS = {
  low:    { pixelRatio: 1,    shadowMapSize: 1024, shadowDistance: 60,  viewDistance: 300, density: 0.4, particles: 0.5, maxCars: 8,  maxPeople: 8 },
  medium: { pixelRatio: 1.25, shadowMapSize: 2048, shadowDistance: 90,  viewDistance: 500, density: 0.7, particles: 0.8, maxCars: 14, maxPeople: 16 },
  high:   { pixelRatio: 1.5,  shadowMapSize: 2048, shadowDistance: 130, viewDistance: 800, density: 1,   particles: 1,   maxCars: 22, maxPeople: 30 },
};

export function createPerf(renderer, settings, events) {
  let quality = settings.get('quality');
  let auto = quality === 'auto';
  if (auto) quality = 'medium';
  let scale = settings.get('resolutionScale') || 1;     // baisse vite, remonte lentement
  let ema = 16.7, slow = 0, fast = 0;
  const queue = [];
  const stats = { fps: 60, frameMs: 16.7, drawCalls: 0, triangles: 0 };

  const apply = () => {
    const t = TIERS[quality];
    renderer.setPixelRatio(Math.max(0.5, Math.min(window.devicePixelRatio || 1, t.pixelRatio) * scale));
    api.tier = t;
  };

  const api = {
    budget: { fps: 60, drawCalls: 350, triangles: 1200000 },
    stats,
    tier: TIERS[quality],
    get quality() { return quality; },
    setQuality(q) {
      auto = q === 'auto';
      quality = auto ? 'medium' : q;
      settings.set('quality', q);
      apply();
      events.emit('perf:quality', { quality, tier: api.tier });
    },
    /** Appelé par le noyau à chaque image avec la durée en millisecondes. */
    frame(dtMs) {
      ema += (dtMs - ema) * 0.05;
      stats.frameMs = ema; stats.fps = 1000 / ema;
      const info = renderer.info.render;
      stats.drawCalls = info.calls; stats.triangles = info.triangles;
      if (!auto) return;
      if (ema > 22) { slow += dtMs; fast = 0; } else if (ema < 14) { fast += dtMs; slow = 0; } else { slow = fast = 0; }
      if (slow > 1500 && scale > 0.6) { scale = Math.max(0.6, scale - 0.1); slow = 0; apply(); }
      else if (fast > 10000 && scale < 1) { scale = Math.min(1, scale + 0.05); fast = 0; apply(); }
    },
    /** Planifie un travail lourd (construction de morceaux de monde…) : exécuté par petites tranches, jamais en bloc. */
    schedule(fn, priority = 0) { queue.push({ fn, priority }); queue.sort((a, b) => b.priority - a.priority); },
    /** Appelé par le noyau chaque image : exécute des tâches pendant au plus budgetMs. */
    runScheduled(budgetMs = 3) {
      const end = performance.now() + budgetMs;
      while (queue.length && performance.now() < end) queue.shift().fn();
    },
  };
  apply();
  return api;
}
