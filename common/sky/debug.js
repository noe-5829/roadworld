// Petit panneau de réglage du ciel pour régler et juger « d'un seul coup d'œil » : heure, vitesse du temps, météo, nuages, ombres.
// Outil de développement : à activer par le jeu seulement avec ?debug (jamais dans le jeu final). Écrit dans le DOM uniquement quand une valeur change.
//   const dbg = attachSkyDebug(ctx, sky, { extra: () => 'texte libre' });   // puis dbg.update() à chaque pas, dbg.dispose() à la fin
export function attachSkyDebug(ctx, sky, opts = {}) {
  const w = sky.weather;
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:10px;top:10px;padding:10px 12px;background:#1b1b16;color:#f1ecdc;font:13px system-ui,sans-serif;border-radius:4px;z-index:5;width:262px';
  const btn = 'style="margin:0 2px 4px 0;padding:2px 6px"';
  d.innerHTML = '<div style="margin-bottom:6px"><b>Ciel</b> · <span data-t></span></div>' +
    '<input data-h type="range" min="0" max="24" step="0.05" style="width:100%">' +
    '<div style="margin:6px 0 4px">Vitesse du temps : <button data-k="1" ' + btn + '>x1</button><button data-k="30" ' + btn + '>x30</button><button data-k="150" ' + btn + '>x150</button><button data-k="0" ' + btn + '>Figer</button></div>' +
    '<div style="margin:8px 0 4px"><b>Météo</b> · <span data-w></span></div>' +
    '<div data-wb>' + w.names.map((n) => '<button data-n="' + n + '" ' + btn + '>' + w.labels[n] + '</button>').join('') + '</div>' +
    '<div style="margin:2px 0 6px"><button data-strike ' + btn + '>Éclair</button> <label><input data-auto type="checkbox"> Météo automatique</label></div>' +
    '<label style="display:block;margin-bottom:6px"><input data-s type="checkbox"> Ombres une image sur deux</label>' +
    '<div data-x style="opacity:.8;font-size:12px"></div>';
  (opts.parent || document.body).appendChild(d);
  const q = (s) => d.querySelector(s);
  const hour = q('[data-h]'), time = q('[data-t]'), extra = q('[data-x]'), wlabel = q('[data-w]');
  const wbtns = [...d.querySelectorAll('[data-n]')];
  q('[data-s]').checked = sky.shadowsHalfRate; q('[data-auto]').checked = w.automatic;      // reflète l'état réel du ciel
  let lastLabel = '', lastExtra = '', lastW = '';
  hour.addEventListener('input', () => sky.setTime(+hour.value));
  q('[data-s]').addEventListener('change', (e) => sky.setShadowsHalfRate(e.target.checked));
  q('[data-auto]').addEventListener('change', (e) => w.auto(e.target.checked));
  q('[data-strike]').addEventListener('click', (e) => { w.strike(); e.target.blur(); });
  d.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { sky.setTimeScale(+b.dataset.k); b.blur(); }));
  wbtns.forEach((b) => b.addEventListener('click', () => { w.set(b.dataset.n, { duration: 6 }); b.blur(); }));
  return {
    update() {
      const h = sky.hour;
      const label = String(Math.floor(h)).padStart(2, '0') + ' h ' + String(Math.floor((h % 1) * 60)).padStart(2, '0') + ' · ' + sky.phase;
      if (label !== lastLabel) { lastLabel = label; time.textContent = label; }
      if (document.activeElement !== hour) hour.value = h;
      const wl = w.labels[w.target] + (w.transitioning ? ' (en cours…)' : '');
      if (wl !== lastW) { lastW = wl; wlabel.textContent = wl; wbtns.forEach((b) => { b.style.fontWeight = b.dataset.n === w.target ? '700' : '400'; }); }
      if (opts.extra) { const t = opts.extra(); if (t !== lastExtra) { lastExtra = t; extra.textContent = t; } }
    },
    dispose() { d.remove(); },
  };
}
