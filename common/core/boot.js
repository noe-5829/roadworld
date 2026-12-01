// Démarrage d'un jeu : crée le rendu, les services (ctx), charge le jeu, lance la boucle à pas fixe.
// Utilisation (dans games/<id>/index.html) :  boot(() => import('./game.js'), { gameId: '<id>' });
import { createEventBus } from './events.js';
import { createSave } from './save.js';
import { createSettings } from './settings.js';
import { createInput } from './input.js';
import { createLoader } from './loader.js';
import { createPerf } from './perf.js';
import { createUI } from '../ui/index.js';
import { API_VERSION } from './api-version.js';

const STEP = 1 / 60;

export async function boot(loadGame, opts = {}) {
  const THREE = window.THREE;
  const container = document.getElementById('app') || document.body;
  const showError = (msg) => {
    const d = document.createElement('pre');
    d.style.cssText = 'position:fixed;left:8px;bottom:8px;margin:0;padding:8px 10px;background:#12120e;color:#f05b58;font:12px monospace;z-index:99;max-width:90vw;white-space:pre-wrap';
    d.textContent = msg; document.body.appendChild(d);
  };
  addEventListener('error', (e) => showError(String(e.message || e.error)));
  addEventListener('unhandledrejection', (e) => showError(String(e.reason && e.reason.stack || e.reason)));

  const canvas = document.createElement('canvas');
  canvas.id = 'game';
  container.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight, false);

  const events = createEventBus();
  const settings = createSettings(events);
  const perf = createPerf(renderer, settings, events);
  const input = createInput(window);
  const loader = createLoader(renderer);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2000);

  const ctx = {
    apiVersion: API_VERSION,
    THREE, renderer, scene, camera, canvas, container,
    events, settings, perf, input, loader,
    save: null, ui: null, game: null,
    paused: false,
    time: { now: 0, dt: STEP, scale: 1 },
    log: (...a) => console.log('[roadworld]', ...a),
    setCamera(c) { ctx.camera = c; resize(); },
    pause() { if (ctx.paused) return; ctx.paused = true; ctx.ui.pause.open(); events.emit('game:pause'); },
    resume() { if (!ctx.paused) return; ctx.paused = false; ctx.ui.pause.close(); events.emit('game:resume'); },
    quitToMenu() { events.emit('game:quit'); location.href = opts.menuUrl || '../../index.html'; },
  };
  ctx.ui = createUI(ctx);

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    if (ctx.camera.isPerspectiveCamera) { ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix(); }
    events.emit('core:resize', { width: innerWidth, height: innerHeight });
  }
  addEventListener('resize', resize);

  ctx.ui.loading.show(opts.title || '');
  const mod = await loadGame();
  const game = mod.default;
  ctx.game = game;
  ctx.save = createSave(game.id || opts.gameId || 'game', game.saveSchema || 1, game.saveMigrations || {});
  if (game.bindings) input.bind(game.bindings);
  const saved = settings.get('keybinds')[game.id];
  if (saved) for (const [a, k] of Object.entries(saved)) input.rebind(a, k);
  if (game.assets && game.assets.length) await loader.load(game.assets, (p) => ctx.ui.loading.progress(p));
  await game.init(ctx);
  ctx.ui.loading.hide();
  game.start && game.start();
  events.emit('game:start', { id: game.id });

  // Pause automatique : touche « pause » ou perte de focus (la boucle ne consomme plus rien).
  addEventListener('blur', () => ctx.pause());
  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    perf.frame(dt * 1000);
    if (input.pressed('pause')) { ctx.paused ? ctx.resume() : ctx.pause(); }
    if (!ctx.paused) {
      acc += dt * ctx.time.scale;
      let n = 0;
      while (acc >= STEP && n < 5) { ctx.time.now += STEP; game.update(STEP); input.endStep(); acc -= STEP; n++; }
      if (n === 5) acc = 0;
      game.render && game.render(acc / STEP);
    } else input.endStep();
    perf.runScheduled(3);
    renderer.render(ctx.scene, ctx.camera);
  }
  requestAnimationFrame(frame);
  return ctx;
}
