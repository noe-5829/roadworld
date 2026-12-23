// Mesure de performance sur la vraie machine de Noé. Lance chaque jeu dans un cadre de la même origine, branche un moniteur sur le rendu
// (temps par image, appels de rendu, triangles), conduit en ligne droite avec de légers virages, et produit un JSON à coller dans la conversation.
// Aucune dépendance, aucun envoi réseau : tout reste dans la page.
(() => {
  const $ = (id) => document.getElementById(id);
  const log = (t) => { $('log').textContent += t + '\n'; $('log').scrollTop = 1e9; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pct = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const r1 = (x) => Math.round(x * 10) / 10;
  const START = `(() => { for (const e of document.querySelectorAll('button,a,[role=button]')) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    if (/^\\s*(jouer|commencer|démarrer|lancer|conduire)/i.test(e.textContent || '')) { e.click(); return (e.textContent || '').trim(); } } return null; })()`;
  const START_TEST = START.replace('e.click(); return', 'return');                        // même recherche du bouton, sans cliquer
  let stopped = false, hiddenCount = 0;
  // onglet caché = le navigateur ne dessine plus : on attend le retour, et la mesure du jeu en cours est refaite
  document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenCount++; });
  async function visible() { while (document.hidden && !stopped) await sleep(500); }
  async function measure(g, q, sec) {
    let r;
    for (let essai = 1; essai <= 3 && !stopped; essai++) {
      await visible(); const n = hiddenCount; r = await runGame(g, q, sec);
      if (hiddenCount === n && (r.images > 0 || r.erreur)) return r;
      r.ongletCaché = hiddenCount !== n;
      if (essai < 3) log('   mesure interrompue ou sans image : on recommence (reste sur cet onglet)');
    }
    return r || { jeu: g, erreur: 'arrêté' };
  }

  async function machine() {
    const m = { userAgent: navigator.userAgent, cpus: navigator.hardwareConcurrency, memoryGo: navigator.deviceMemory || null, dpr: devicePixelRatio, screen: `${screen.width}×${screen.height}`, date: new Date().toISOString() };
    try { const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'), x = gl && gl.getExtension('WEBGL_debug_renderer_info'); m.gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : (gl ? 'webgl sans info' : 'pas de webgl'); } catch (e) { m.gpu = 'erreur : ' + e.message; }
    try { if (navigator.getBattery) { const b = await navigator.getBattery(); m.batterie = { niveau: Math.round(b.level * 100), surSecteur: b.charging }; } else m.batterie = 'non disponible dans ce navigateur'; } catch (e) { m.batterie = 'erreur'; }
    return m;
  }

  async function runGame(url, quality, seconds) {
    const frame = $('stage'), full = url + (quality ? '?quality=' + quality : '');
    const res = { jeu: url, qualité: quality || 'auto', secondes: seconds };
    const S = { t: [], calls: [], tris: [], long: 0, errors: [], last: 0, renderer: null };
    frame.src = 'about:blank'; await sleep(200);
    const base = new URL('../../../', location.href).href;             // racine du dépôt (cette page est dans common/render/demo/)
    frame.src = base + full;
    // le moniteur doit s'installer avant la création du moteur de rendu : on le branche dès que THREE existe dans le cadre
    let patched = false; const t0 = performance.now();
    const iv = setInterval(() => {
      try {
        const w = frame.contentWindow, T = w && w.THREE; if (!T || !T.WebGLRenderer || patched) return; patched = true; clearInterval(iv);
        const Orig = T.WebGLRenderer;
        class W extends Orig { constructor(...a) { super(...a); const o = this.render; this.render = function (sc, cam) { const r = o.call(this, sc, cam); const el = this.domElement;
          if (el && (el.id === 'game' || !S.renderer)) { S.renderer = this; if (S.clicked && !S.world && this.info.render.calls >= 15) S.world = performance.now(); if (S.on) { const n = performance.now(); if (S.last) S.t.push(n - S.last); S.last = n; S.calls.push(this.info.render.calls); S.tris.push(this.info.render.triangles); } } return r; }; } }
        W.__p = true; try { T.WebGLRenderer = W; } catch (e) { Object.defineProperty(T, 'WebGLRenderer', { value: W }); }
        w.addEventListener('error', (e) => S.errors.push(String(e.message).slice(0, 160)));
        try { new w.PerformanceObserver((l) => { S.long += l.getEntries().length; }).observe({ entryTypes: ['longtask'] }); } catch (e) { /* non disponible */ }
      } catch (e) { /* cadre pas encore prêt */ }
    }, 4);
    // 1) page → bouton « Jouer » visible (attente active, 40 s au plus) : c'est le chargement que le joueur perçoit avant de pouvoir cliquer
    let started = null; while (!started && performance.now() - t0 < 40000 && !stopped) { await sleep(100); try { if (patched) started = frame.contentWindow.eval(START_TEST); } catch (e) { /* pas prêt */ } }
    clearInterval(iv); if (!patched) { res.erreur = 'moniteur non installé (THREE introuvable dans le jeu)'; return res; }
    res.jouerVisibleS = r1((performance.now() - t0) / 1000); await sleep(400);
    // 2) clic → monde affiché (au moins 15 appels de rendu : le menu seul en fait moins) : génération du monde, calcul surtout
    S.clicked = performance.now(); S.world = 0; S.on0 = true; res.bouton = frame.contentWindow.eval(START);
    const tw = performance.now(); while (!S.world && performance.now() - tw < 30000 && !stopped) await sleep(100);
    res.clicVersMondeS = S.world ? r1((S.world - S.clicked) / 1000) : null; await sleep(3000);
    res.chargementS = r1((performance.now() - t0) / 1000);
    const d = frame.contentDocument, key = (type, k) => d.dispatchEvent(new frame.contentWindow.KeyboardEvent(type, { key: k, code: k.length === 1 ? 'Key' + k.toUpperCase() : k, bubbles: true }));
    const gas = ['z', 'ArrowUp']; for (const k of gas) key('keydown', k);
    S.on = true; S.t.length = 0; S.calls.length = 0; S.tris.length = 0; S.long = 0; S.last = 0;
    const tm = performance.now(); let turn = 0;
    while ((performance.now() - tm) < seconds * 1000 && !stopped) {
      await sleep(3000); const k = turn++ % 4 === 1 ? 'q' : turn % 4 === 3 ? 'd' : null;      // petits virages réguliers
      if (k) { key('keydown', k); await sleep(500); key('keyup', k); }
      $('status').textContent = `${url} : ${Math.round((performance.now() - tm) / 1000)} / ${seconds} s · ${S.t.length} images`;
    }
    S.on = false; for (const k of gas) key('keyup', k);
    const dt = S.t, tot = dt.reduce((a, b) => a + b, 0);
    Object.assign(res, {
      images: dt.length, fpsMoyen: r1(dt.length / (tot / 1000)), msImage: { p50: r1(pct(dt, .5)), p95: r1(pct(dt, .95)), p99: r1(pct(dt, .99)), max: r1(Math.max(0, ...dt)) },
      imagesLentesPct: r1(100 * dt.filter((x) => x > 20).length / Math.max(1, dt.length)), imagesTresLentesPct: r1(100 * dt.filter((x) => x > 33.4).length / Math.max(1, dt.length)), tâchesLongues: S.long,
      appels: { p50: pct(S.calls, .5), p95: pct(S.calls, .95), max: Math.max(0, ...S.calls) }, triangles: { p50: pct(S.tris, .5), p95: pct(S.tris, .95), max: Math.max(0, ...S.tris) }, erreurs: S.errors.slice(0, 5),
    });
    try { const mem = frame.contentWindow.performance.memory; if (mem) res.memoireJsMo = Math.round(mem.usedJSHeapSize / 1048576); } catch (e) { /* Chromium seulement */ }
    try { if (S.renderer) { const i = S.renderer.info; res.mémoireGpu = { géométries: i.memory.geometries, textures: i.memory.textures }; res.résolution = `${S.renderer.domElement.width}×${S.renderer.domElement.height}`; } } catch (e) { /* ignoré */ }
    return res;
  }

  $('go').onclick = async () => {
    stopped = false; $('go').disabled = true; $('stop').disabled = false; $('copy').disabled = $('save').disabled = true; $('log').textContent = ''; $('out').value = '';
    const sel = $('game').value, games = sel === 'all' ? ['games/libre/', 'games/goofy/', 'games/arcade/'] : [sel], q = $('quality').value, sec = +$('dur').value;
    const out = { machine: await machine(), résultats: [] }; log('Machine : ' + out.machine.gpu + ' · ' + out.machine.cpus + ' cœurs · batterie ' + JSON.stringify(out.machine.batterie));
    for (const g of games) { if (stopped) break; log('→ ' + g + ' (' + (q || 'auto') + ', ' + sec + ' s)'); try { const r = await measure(g, q, sec); out.résultats.push(r); log(`   ${r.fpsMoyen} i/s · p95 ${r.msImage && r.msImage.p95} ms · ${r.appels && r.appels.p95} appels · ${r.triangles && Math.round(r.triangles.p95 / 1000)} k triangles` + (r.erreurs && r.erreurs.length ? ' · ERREURS ' + r.erreurs.length : '')); } catch (e) { out.résultats.push({ jeu: g, erreur: String(e) }); log('   erreur : ' + e); } }
    $('stage').src = 'about:blank'; out.machine.batterieFin = (await machine()).batterie;
    $('out').value = JSON.stringify(out, null, 1); $('status').textContent = stopped ? 'Arrêté.' : 'Terminé : copie le résultat ci-dessous.'; $('go').disabled = false; $('stop').disabled = true; $('copy').disabled = $('save').disabled = false;
  };
  $('stop').onclick = () => { stopped = true; };
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('out').value); $('status').textContent = 'Copié.'; } catch (e) { $('out').select(); document.execCommand('copy'); $('status').textContent = 'Copié (méthode de secours).'; } };
  $('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('out').value], { type: 'application/json' })); a.download = 'mesure-roadworld-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json'; a.click(); };
})();

export {};   // module ES (règle du dépôt) : rien n'est exporté, la page se pilote seule
