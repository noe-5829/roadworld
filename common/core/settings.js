// Réglages communs aux trois jeux (qualité, volume, touches personnalisées…). Clé : roadworld.settings.v1
const KEY = 'roadworld.settings.v1';
const DEFAULTS = {
  quality: 'auto',                       // 'auto' | 'low' | 'medium' | 'high'
  resolutionScale: 1,                    // 0.5 à 1 (le noyau peut le baisser tout seul en mode auto)
  volume: { master: 0.8, music: 0.5, sfx: 0.8 },
  showFps: false,
  reducedMotion: false,
  language: 'fr',
  keybinds: {},                          // { <jeu>: { <action>: ['z','ArrowUp'] } }
};

export function createSettings(events) {
  let s = JSON.parse(JSON.stringify(DEFAULTS));
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = { ...s, ...JSON.parse(raw) };
  } catch (e) { /* ignoré */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignoré */ } };
  return {
    get: (k) => s[k],
    all: () => s,
    set(k, v) { s[k] = v; persist(); events.emit('settings:change', { key: k, value: v }); },
    reset() { s = JSON.parse(JSON.stringify(DEFAULTS)); persist(); events.emit('settings:change', { key: '*', value: s }); },
  };
}
