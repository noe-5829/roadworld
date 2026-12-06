// Diagnostics visibles : bandeau d'erreurs lisible, écran « WebGL indisponible », incrustation F3 (FPS, ms, appels…).
// Le seul endroit du noyau (avec boot.js) qui écrit du DOM de diagnostic. Style volontairement sobre : aplats, pas d'effet de verre.
const INK = '#12120e', PAPER = '#f4f2e9', ALERT = '#f05b58', YELLOW = '#fad24c';

/** Bandeau d'erreurs : une seule boîte, messages dédoublonnés, clic pour la fermer. */
export function createErrorBanner(debug) {
  let box = null; const seen = new Map(); const lines = [];
  const ignore = /ResizeObserver loop|^Script error\.?$/i;
  /** @param {string} msg  @param {boolean} [logged] vrai si le navigateur a déjà écrit l'erreur dans la console */
  function show(msg, logged) {
    msg = String(msg || 'erreur inconnue').trim();
    if (ignore.test(msg)) return;
    const n = (seen.get(msg) || 0) + 1; seen.set(msg, n);
    if (n > 1) { const i = lines.findIndex((l) => l.msg === msg); if (i >= 0) lines[i].n = n; } else { lines.push({ msg, n }); if (lines.length > 4) lines.shift(); }
    if (!box) {
      box = document.createElement('pre');
      box.style.cssText = 'position:fixed;left:8px;bottom:8px;margin:0;padding:10px 12px;background:' + INK + ';color:' + ALERT + ';font:12px/1.4 monospace;z-index:99;max-width:min(90vw,820px);max-height:40vh;overflow:auto;white-space:pre-wrap;border:2px solid ' + ALERT + ';cursor:pointer';
      box.title = 'Cliquer pour fermer';
      box.addEventListener('click', () => { box.remove(); box = null; lines.length = 0; seen.clear(); });
      document.body.appendChild(box);
    }
    box.textContent = lines.map((l) => (l.n > 1 ? '(×' + l.n + ') ' : '') + l.msg).join('\n\n');
    if (!logged) console.error('[roadworld]', msg);
  }
  const text = (e) => {
    if (e && e.stack && debug) return String(e.stack).split('\n').slice(0, 7).join('\n');
    return String((e && (e.message || e.reason)) || e);
  };
  addEventListener('error', (e) => show(text(e.error || e.message), true));
  addEventListener('unhandledrejection', (e) => show(text(e.reason), true));
  return { show, text };
}

/** Plein écran d'explication quand le jeu ne peut pas démarrer (pas de WebGL, ressource manquante…). */
export function showFatal(title, detail) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:' + INK + ';color:' + PAPER + ';z-index:100;font:16px/1.5 \'RW Text\',\'Pixelify Sans\',system-ui,sans-serif;padding:24px;text-align:center';
  const card = document.createElement('div'); card.style.cssText = 'max-width:520px';
  const h = document.createElement('h1'); h.textContent = title; h.style.cssText = 'margin:0 0 12px;font:400 26px/1.2 \'RW Pixel\',\'Silkscreen\',system-ui,sans-serif;color:' + YELLOW + ';text-wrap:balance';
  // espaces insécables à l'intérieur des guillemets français : « un mot » ne se coupe plus sur deux lignes
  const p = document.createElement('p'); p.textContent = detail.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»'); p.style.cssText = 'margin:0 0 16px;white-space:pre-wrap;text-wrap:pretty;font:400 16px/1.5 \'RW Text\',\'Pixelify Sans\',system-ui,sans-serif';
  const a = document.createElement('a'); a.textContent = 'Recharger la page'; a.href = location.href; a.style.cssText = 'color:' + INK + ';background:' + YELLOW + ';padding:10px 16px;text-decoration:none;font:400 16px/1.2 \'RW Pixel\',\'Silkscreen\',system-ui,sans-serif;border:3px solid ' + PAPER + ';display:inline-block';
  card.append(h, p, a); d.appendChild(card); document.body.appendChild(d);
  return d;
}

/** Bandeau d'état (perte de contexte GPU, etc.). Retourne { show(texte), hide() }.
 *  Pendant qu'il est visible il publie sa hauteur dans --rw-strip-h : l'incrustation F3 se place en dessous au lieu d'être masquée. */
export function createStatusStrip() {
  let el = null;
  const root = document.documentElement.style;
  return {
    show(text) {
      if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;top:0;left:0;right:0;padding:8px 12px;background:' + YELLOW + ';color:' + INK + ';font:700 14px system-ui,sans-serif;text-align:center;z-index:98'; document.body.appendChild(el); }
      el.textContent = text; el.style.display = 'block';
      root.setProperty('--rw-strip-h', el.offsetHeight + 'px');
    },
    hide() { if (el) el.style.display = 'none'; root.setProperty('--rw-strip-h', '0px'); },
  };
}

/** Estimation grossière de la mémoire GPU (textures + géométries distinctes de la scène), en Mo. */
function estimateGpuMB(scene) {
  const seen = new Set(); let bytes = 0;
  scene.traverse((o) => {
    const g = o.geometry;
    if (g && !seen.has(g.uuid)) {
      seen.add(g.uuid);
      for (const k in g.attributes) { const a = g.attributes[k]; if (a && a.array) bytes += a.array.byteLength; }
      if (g.index && g.index.array) bytes += g.index.array.byteLength;
    }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) for (const k in m) {
      const t = m[k];
      if (t && t.isTexture && !seen.has(t.uuid)) {
        seen.add(t.uuid);
        const im = t.image; const w = (im && (im.width || im.videoWidth)) || 0, h = (im && (im.height || im.videoHeight)) || 0;
        bytes += w * h * 4 * (t.generateMipmaps ? 1.34 : 1);
      }
    }
  });
  return bytes / 1048576;
}

/**
 * Incrustation F3. `ctx` fourni par boot. force : ?fps=1 / ?debug (affichée cette session sans toucher aux réglages).
 * Le texte n'est réécrit que s'il change, 4 fois par seconde au plus ; la mémoire GPU est recalculée toutes les 2 s.
 */
export function createOverlay(ctx, { force = false, debug = false } = {}) {
  let el = null, last = '', nextText = 0, nextMem = 0, mem = 0;
  const visible = () => force || !!ctx.settings.get('showFps');
  function ensure() {
    if (el) return el;
    el = document.createElement('pre');
    el.style.cssText = 'position:fixed;top:calc(6px + var(--rw-strip-h, 0px));left:6px;margin:0;padding:6px 8px;background:' + INK + ';color:' + PAPER + ';font:12px/1.35 monospace;z-index:97;pointer-events:none;white-space:pre';
    document.body.appendChild(el); return el;
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'F3') return;
    e.preventDefault();
    ctx.settings.set('showFps', !ctx.settings.get('showFps'));
  });
  return {
    /** Appelé par le noyau à chaque image rendue. */
    update(now) {
      if (!visible()) { if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
      if (now < nextText) return;
      nextText = now + 250;
      const e = ensure(); if (e.style.display === 'none') e.style.display = 'block';
      const p = ctx.perf, s = p.stats;
      if (now >= nextMem) { nextMem = now + 2000; mem = estimateGpuMB(ctx.scene); }
      const cap = ctx.settings.get('fpsCap');
      const rows = [
        s.fps.toFixed(0).padStart(3) + ' i/s   ' + s.frameMs.toFixed(1) + ' ms   (plafond ' + (cap ? cap : 'aucun') + ')',
        'appels ' + s.drawCalls + '   triangles ' + (s.triangles >= 1000 ? (s.triangles / 1000).toFixed(0) + ' k' : s.triangles),
        'géométries ' + s.geometries + '   textures ' + s.textures + '   GPU ≈ ' + mem.toFixed(0) + ' Mo',
        'qualité ' + p.quality + (p.auto ? ' (auto)' : '') + '   résolution ×' + p.resolutionScale.toFixed(2) + '   ratio ' + ctx.renderer.getPixelRatio().toFixed(2),
      ];
      const heap = performance && performance.memory;
      if (heap) rows.push('mémoire JS ' + (heap.usedJSHeapSize / 1048576).toFixed(0) + ' Mo');
      if (debug) {
        rows.push('GPU : ' + (ctx.gpu.renderer || 'inconnu') + (ctx.gpu.software ? ' [logiciel]' : ''));
        rows.push('origine (' + ctx.origin.x + ', ' + ctx.origin.z + ')   pause ' + (ctx.paused ? 'oui' : 'non') + '   tâches ' + p.pending);
      }
      const txt = rows.join('\n');
      if (txt !== last) { last = txt; e.textContent = txt; }
    },
  };
}
