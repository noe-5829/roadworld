// Mesure des gains réels du joueur (pour régler les prix sur des chiffres, pas des suppositions). Touche J : le résumé en jeu.
// Pur JavaScript (testé par tools/test-gains.mjs). Les données vivent dans save.gains = { sec, total, lv: {niveau: [$, s]}, src: {nom: $} }.
export const emptyGains = () => ({ sec: 0, total: 0, lv: {}, src: {} });
const MAX_SRC = 30;
const srcName = label => (String(label || '').replace(/[0-9/·×$]+/g, '').replace(/\s+/g, ' ').trim() || 'Divers').slice(0, 40);
const row = (g, level) => g.lv[level] || (g.lv[level] = [0, 0]);
export function addGain(g, amount, level, label) {
  if (!(amount > 0) || !Number.isFinite(amount)) return;
  g.total += amount; row(g, level)[0] += amount;
  let k = srcName(label); if (!(k in g.src) && Object.keys(g.src).length >= MAX_SRC) k = 'Autres';
  g.src[k] = (g.src[k] || 0) + amount;
}
export function addTime(g, seconds, level) {
  if (!(seconds > 0) || !Number.isFinite(seconds)) return;
  g.sec += seconds; row(g, level)[1] += seconds;
}
const perMin = (money, sec) => sec > 0 ? Math.round(money / sec * 60) : 0;
export function report(g) {
  return {
    minutes: Math.floor(g.sec / 60), perMin: perMin(g.total, g.sec),
    byLevel: Object.keys(g.lv).map(Number).sort((a, b) => a - b).map(l => ({ level: l, perMin: perMin(...g.lv[l]), minutes: Math.floor(g.lv[l][1] / 60) })),
    top: Object.entries(g.src).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, money]) => ({ name, share: g.total ? Math.round(100 * money / g.total) : 0 })),
  };
}
export function summary(g) {
  const r = report(g);
  if (r.minutes < 5) return 'Mesure des gains : encore ' + (5 - r.minutes) + ' min de jeu pour un chiffre fiable.';
  return 'Gains : ' + r.perMin.toLocaleString('fr-FR') + ' $/min sur ' + r.minutes + ' min de jeu · ' + r.top.map(t => t.name + ' ' + t.share + ' %').join(', ');
}
// Temps réel écoulé entre deux images (et non le temps simulé, qui ralentit sous ≈ 12 images/s et gonflait les $/min).
// Plafonné à 1 s : une pause, un menu ou un onglet caché ne comptent pas. dt <= 0 (jeu figé) : rien.
export function createPlayClock() {
  let last = null;
  return (now, dt) => { const d = last === null || !(dt > 0) ? 0 : Math.max(0, Math.min(1, now - last)); last = now; return d; };
}
