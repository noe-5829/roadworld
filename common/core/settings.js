// Réglages communs aux trois jeux. Clé : roadworld.settings.v1 (voir docs/CONTRACT.md §4).
// Valeurs toujours validées : un réglage corrompu retombe sur sa valeur par défaut, jamais d'exception.
const KEY = 'roadworld.settings.v1';
const QUALITIES = ['auto', 'low', 'medium', 'high'];
const FPS_CAPS = [0, 30, 60];                // 0 = illimité

/** Le système demande-t-il moins d'animations ? (valeur par défaut « sûre » du réglage reducedMotion) */
const systemReducedMotion = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };

const DEFAULTS = {
  quality: 'auto',                       // 'auto' | 'low' | 'medium' | 'high'
  resolutionScale: 1,                    // 0.5 à 1 (le noyau le baisse tout seul en mode auto)
  fpsCap: 60,                            // 30 | 60 | 0 (illimité) — 60 économise beaucoup de batterie sur écran 120 Hz
  volume: { master: 0.8, music: 0.5, sfx: 0.8 },
  showFps: false,                        // incrustation F3
  reducedMotion: systemReducedMotion(),  // par défaut : la préférence du système
  language: 'fr',
  keybinds: {},                          // { <jeu>: { <action>: ['z','ArrowUp'] } }
};

/** { <jeu>: { <action>: ['z', …] } } — ne garde que les listes de chaînes (un réglage abîmé ne doit jamais casser les entrées). */
function cleanKeybinds(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const game of Object.keys(v)) {
    const g = v[game]; if (!g || typeof g !== 'object' || Array.isArray(g)) continue;
    const acts = {};
    for (const a of Object.keys(g)) if (Array.isArray(g[a]) && g[a].length && g[a].every((k) => typeof k === 'string' && k)) acts[a] = g[a].slice(0, 6);
    if (Object.keys(acts).length) out[game] = acts;
  }
  return out;
}

const clamp01 = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
const clone = (o) => JSON.parse(JSON.stringify(o));

/** Valide une valeur selon la clé ; renvoie la valeur sûre (ou la valeur telle quelle pour une clé inconnue). */
function sanitize(k, v) {
  switch (k) {
    case 'quality': return QUALITIES.includes(v) ? v : DEFAULTS.quality;
    case 'resolutionScale': return typeof v === 'number' && isFinite(v) ? Math.min(1, Math.max(0.5, v)) : 1;
    case 'fpsCap': return FPS_CAPS.includes(v) ? v : DEFAULTS.fpsCap;
    case 'volume': {
      const o = v && typeof v === 'object' ? v : {};
      return { master: clamp01(o.master, DEFAULTS.volume.master), music: clamp01(o.music, DEFAULTS.volume.music), sfx: clamp01(o.sfx, DEFAULTS.volume.sfx) };
    }
    case 'showFps': case 'reducedMotion': return !!v;
    case 'language': return typeof v === 'string' && v ? v : DEFAULTS.language;
    case 'keybinds': return cleanKeybinds(v);
    default: return v;
  }
}

export function createSettings(events) {
  let s = clone(DEFAULTS);
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw);
      if (j && typeof j === 'object') for (const k of Object.keys(j)) s[k] = sanitize(k, j[k]);
    }
  } catch (e) { /* illisible ou bloqué : on garde les défauts */ }

  let timer = 0;
  const persist = () => { timer = 0; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* quota ou blocage : ignoré */ } };
  // Écriture différée : un curseur de volume appelle set() des dizaines de fois par seconde.
  const later = () => { if (!timer) timer = setTimeout(persist, 300); };
  const flushNow = () => { if (timer) { clearTimeout(timer); persist(); } };
  addEventListener('pagehide', flushNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushNow(); });   // les navigateurs mobiles/Safari tuent parfois sans pagehide

  return {
    get: (k) => s[k],
    all: () => s,
    set(k, v) {
      const val = sanitize(k, v);
      s[k] = val; later();
      events.emit('settings:change', { key: k, value: val });
    },
    reset() { s = clone(DEFAULTS); persist(); events.emit('settings:change', { key: '*', value: s }); },
    /** Valeurs par défaut (copie), pour l'écran des réglages. */
    defaults: () => clone(DEFAULTS),
    /** Écrit tout de suite (avant de quitter vers le menu par exemple). */
    flush() { if (timer) { clearTimeout(timer); } persist(); },
  };
}
