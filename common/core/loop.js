// Boucle principale : pas de simulation fixe (1/60 s), rattrapage borné, interpolation au rendu, plafond d'images réglable.
//  - fpsCap 30 / 60 / 0 (illimité) : sur un écran 120 Hz, un plafond à 60 divise le travail GPU par deux (batterie).
//  - onglet caché ou contexte GPU perdu : RIEN n'est simulé ni dessiné (la boucle tourne à vide, coût nul).
//  - jeu en pause : le décor est redessiné à 20 i/s seulement (le menu pause reste fluide, la batterie respire).
const STEP = 1 / 60;
const MAX_STEPS = 5;                 // rattrapage maximum par image : au-delà, on abandonne le retard plutôt que de s'emballer
const TOL = 1.5;                     // ms de tolérance pour ne pas perdre une image sur un écran à 60 Hz pile
const PAUSE_CAP_MS = 50;

/**
 * @param {{ctx:object, game:object, perf:object, input:object, overlay:{update:(now:number)=>void}, isSuspended:()=>boolean, onError:(e:any)=>void}} h
 */
export function createLoop(h) {
  const { ctx, game, perf, input, overlay } = h;
  let raf = 0, stopped = true;
  let last = 0, nextTick = 0, acc = 0, wasPaused = false;

  const capMs = () => {
    if (ctx.paused) return PAUSE_CAP_MS;
    const cap = ctx.settings.get('fpsCap');
    return cap > 0 ? 1000 / cap : 0;
  };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (stopped) return;
    if (document.hidden || h.isSuspended()) { last = 0; nextTick = 0; return; }

    const cap = capMs();
    if (cap) {
      if (now < nextTick - TOL) return;
      nextTick += cap;
      if (nextTick < now - cap) nextTick = now;       // trop de retard : on repart de maintenant
    } else nextTick = now;

    const dtMs = last ? now - last : 1000 * STEP;
    last = now;
    const dt = Math.min(0.1, dtMs / 1000);

    // Deux blocs séparés : une erreur dans le jeu ne fige pas l'image, une erreur de rendu n'arrête pas la simulation.
    try {
      input.poll();
      if (input.pressed('pause')) { input.consume('pause'); ctx.paused ? ctx.resume() : ctx.pause(); }   // consommée : une pression = une seule bascule

      if (!ctx.paused) {
        if (wasPaused) { wasPaused = false; acc = 0; perf.skipFrames(3); }
        perf.frame(dtMs);
        acc += dt * ctx.time.scale;
        let n = 0;
        while (acc >= STEP && n < MAX_STEPS) {
          acc -= STEP; n++;                       // décompté AVANT l'appel : un update qui plante ne laisse pas le temps s'accumuler
          ctx.time.now += STEP;
          try { game.update(STEP); } finally { input.endStep(); }
        }
        if (n === MAX_STEPS) acc = 0;
        if (game.render) game.render(acc / STEP);
      } else { wasPaused = true; input.endStep(); }
    } catch (e) { h.onError(e); }

    try {
      perf.runScheduled(3);
      ctx.renderer.render(ctx.scene, ctx.camera);
      perf.afterRender();
      overlay.update(now);
    } catch (e) { h.onError(e); }
  }

  return {
    start() { if (!stopped) return; stopped = false; perf.skipFrames(3); raf = requestAnimationFrame(frame); },
    stop() { stopped = true; cancelAnimationFrame(raf); },
    /** Après une pause longue / onglet caché / perte de contexte : repart d'un temps propre (pas de gros pas de simulation). */
    resetTiming() { last = 0; nextTick = 0; acc = 0; perf.skipFrames(3); },
  };
}

export { STEP };
