// Mesure du coût de chaque effet du ciel sur CETTE machine : pilote le banc d'essai (lab.html) dans un cadre.
// Chaque image est rendue puis relue (readPixels) pour attendre la carte graphique : c'est une estimation comparative, pas des images par seconde.
// `?rapide=1` : moins de tours (essais automatiques).
const $ = (s) => document.querySelector(s), frame = $('#scene'), rapide = new URLSearchParams(location.search).has('rapide');
const TOURS = rapide ? 2 : 6, IMAGES = rapide ? 3 : 20, pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** [nom, horizon visible, mouillé, neige, ombres de nuages] */
const CAS = [['Base (beau temps, sans horizon)', false, 0, 0, 0], ['Horizon lointain', true, 0, 0, 0], ['Ombres de nuages', false, 0, 0, 0.44], ['Pluie au sol (+ ombres)', false, 1, 0, 0.2], ['Neige au sol', false, 0, 1, 0]];
const median = (t) => t.slice().sort((a, b) => a - b)[t.length >> 1];

async function charger() {
  frame.src = './lab.html?world=1&quality=medium&q=medium&surface=1&horizon=1&hour=12&weather=clear&at=-93,3199&h=14&pitch=-18&yaw=90';
  for (let i = 0; i < 600; i++) { await pause(200); const l = frame.contentWindow && frame.contentWindow.__lab; if (l && l.world && l.sky) return l; }
  throw new Error('la scène ne s’est pas chargée');
}
async function mesurer() {
  $('#go').disabled = true; $('#res').textContent = ''; $('#etat').textContent = 'Chargement de la scène…';
  const L = await charger(); await pause(rapide ? 3000 : 8000);
  const { sky, ctx } = L, gl = ctx.renderer.getContext(), px = new Uint8Array(4);
  const update = sky.surface.update.bind(sky.surface);
  let ombre = 0;
  sky.surface.update = (dt, r, s, ciel) => update(dt, 0, 0, ciel, ombre, 0.45, 0.3);
  sky.setTimeScale(0);
  const image = () => { const a = performance.now(); ctx.renderer.render(ctx.scene, ctx.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; };
  const temps = CAS.map(() => []), saccades = CAS.map(() => []);
  for (let tour = 0; tour < TOURS; tour++) {
    for (let c = 0; c < CAS.length; c++) {
      const [nom, horizon, mouille, neige, o] = CAS[c];
      $('#etat').textContent = `Tour ${tour + 1}/${TOURS} : ${nom}…`;
      sky.horizon.setVisible(horizon); sky.surface.set(mouille, neige); ombre = o;
      for (let i = 0; i < 4; i++) sky.update(0.5);                        // applique l'état (l'horizon se recalcule, la variante de shader est choisie)
      saccades[c].push(image());                                          // première image après le changement : compilation éventuelle
      await pause(30);
      for (let i = 0; i < IMAGES; i++) temps[c].push(image());
      await pause(30);
    }
  }
  const base = median(temps[0]);
  const lignes = CAS.map(([nom], c) => ({ effet: nom, image_ms: +median(temps[c]).toFixed(2), surcout_ms: c ? +(median(temps[c]) - base).toFixed(2) : 0, saccade_ms: +Math.max(0, median(saccades[c]) - median(temps[c])).toFixed(1) }));
  // recalcul du relief lointain en roulant à 60 m/s (20 mises à jour par seconde)
  sky.horizon.setVisible(true);
  const cam = ctx.camera.position, brume = { r: 0.66, g: 0.82, b: 0.95 }, t = [];
  for (let i = 0; i < 200; i++) { const a = performance.now(); sky.horizon.update({ x: cam.x + i * 3, y: cam.y, z: cam.z }, brume, 1); t.push(performance.now() - a); }
  const relief = +(t.reduce((s, x) => s + x, 0) / t.length).toFixed(2);
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const rapport = { date: new Date().toISOString(), carte: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'inconnue', image: `${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`, effets: lignes, relief_recalcul_ms_par_mise_a_jour: relief };
  const table = document.createElement('table');
  table.innerHTML = '<tr><th>Effet</th><th>Surcoût par image</th><th>Saccade au changement</th><th>Verdict</th></tr>' + lignes.slice(1).map((l) =>
    `<tr><td>${l.effet}</td><td>${l.surcout_ms} ms</td><td>${l.saccade_ms} ms</td><td>${l.surcout_ms < 1 ? 'négligeable' : l.surcout_ms < 3 ? 'raisonnable' : 'à alléger'}${l.saccade_ms > 50 ? ' · saccade visible' : ''}</td></tr>`).join('');
  const p = document.createElement('p'); p.textContent = `Relief lointain : ${relief} ms de calcul par mise à jour en roulant vite. Copie le texte ci-dessous et envoie-le :`;
  const zone = document.createElement('textarea'); zone.readOnly = true; zone.value = JSON.stringify(rapport); zone.addEventListener('focus', () => zone.select());
  if (/swiftshader|llvmpipe|software/i.test(rapport.carte)) { const w = document.createElement('p'); w.style.fontWeight = '700'; w.textContent = 'Attention : l’accélération graphique est désactivée (rendu par le processeur), ces chiffres ne disent rien de ta carte graphique.'; $('#res').append(w); }
  $('#res').append(table, p, zone);
  globalThis.__mesure = rapport;
  $('#etat').textContent = 'Terminé.'; $('#go').disabled = false;
}
$('#go').addEventListener('click', () => mesurer().catch((e) => { $('#etat').textContent = 'Échec : ' + e.message; $('#go').disabled = false; }));
