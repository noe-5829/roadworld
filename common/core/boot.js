// Démarrage d'un jeu : vérifie WebGL, crée le rendu et les services (ctx), charge le jeu, lance la boucle.
// Utilisation (dans games/<id>/index.html) :  boot(() => import('./game.js'), { gameId: '<id>', title: '…' });
// Paramètres d'URL : ?debug (infos + pas de pause au changement de fenêtre) · ?quality=low|medium|high (cette session)
//                    · ?fps=1 (incrustation de performance sans passer par F3)
// boot() renvoie le contexte `ctx`, ou null si le jeu n'a pas pu démarrer (un écran d'explication est alors affiché).
import { createEventBus } from './events.js';
import { createSave } from './save.js';
import { createSettings } from './settings.js';
import { createInput } from './input.js';
import { createLoader } from './loader.js';
import { createPerf } from './perf.js';
import { createAudio } from './audio.js';
import { createOrigin } from './origin.js';
import { color } from './color.js';
import { detectGpu } from './gpu.js';
import { createLoop, STEP } from './loop.js';
import { createErrorBanner, createOverlay, createStatusStrip, showFatal } from './debug.js';
import { createUI } from '../ui/index.js';
import { API_VERSION } from './api-version.js';

const TIERS = ['low', 'medium', 'high'];

export async function boot(loadGame, opts = {}) {
  const THREE = window.THREE;
  const params = new URLSearchParams(location.search);
  const debug = params.has('debug');
  const forceQuality = TIERS.includes(params.get('quality')) ? params.get('quality') : null;
  const showFpsNow = params.has('fps') && params.get('fps') !== '0';
  const banner = createErrorBanner(debug);
  const status = createStatusStrip();

  if (!THREE) {
    showFatal('Three.js n\'est pas chargé', 'Le fichier vendor/three/three.min.js manque ou n\'a pas été inclus dans la page avant le script du jeu.');
    return null;
  }
  const container = document.getElementById('app') || document.body;
  const events = createEventBus();
  const settings = createSettings(events);

  // --- Rendu : un seul renderer pour tout le jeu ---
  const gpu = detectGpu();
  const saved = settings.get('quality');
  const wantedQuality = forceQuality || (TIERS.includes(saved) ? saved : gpu.tier);     // sert à décider de l'anticrénelage (non modifiable après coup)
  const canvas = document.createElement('canvas');
  canvas.id = 'game';
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  container.appendChild(canvas);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, antialias: wantedQuality !== 'low', alpha: false, stencil: false,
      powerPreference: gpu.integrated ? 'default' : 'high-performance',    // « default » évite de réveiller un GPU dédié inutilement
    });
    if (renderer.getContext().isContextLost()) throw new Error('contexte perdu au démarrage');
  } catch (e) {
    canvas.remove();
    showFatal('Ton navigateur ne peut pas afficher le jeu',
      'WebGL (l\'affichage 3D) est indisponible ou désactivé.\n\nEssaie : mettre à jour le navigateur, activer « l\'accélération matérielle » dans ses réglages, ou changer de navigateur (Chrome, Firefox, Edge, Safari).');
    console.error('[roadworld] WebGL indisponible :', e);
    return null;
  }
  renderer.outputEncoding = THREE.sRGBEncoding;               // règle des couleurs : voir color.js
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setSize(innerWidth, innerHeight, false);

  // --- Services ---
  const perf = createPerf(renderer, settings, events, { forceQuality, startTier: gpu.tier, gpuName: gpu.renderer });
  let loader = null;
  const audio = createAudio(settings, events, { getBuffer: (id) => loader && loader.get(id) });
  const origin = createOrigin(events);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2000);
  loader = createLoader(renderer, { getScene: () => ctx.scene, getCamera: () => ctx.camera, schedule: perf.schedule, decodeAudio: audio.decode });

  let started = false, ctxLost = false, loop = null, resizePending = false;
  const invalidate = () => { if (loop) loop.invalidate(); };
  const input = createInput(window, {
    lockElement: canvas,
    onRebind(action, keys) {
      const id = ctx.game ? ctx.game.id : opts.gameId; if (!id) return;
      const all = { ...settings.get('keybinds') }; const mine = { ...(all[id] || {}) };
      if (keys) mine[action] = keys; else delete mine[action];
      if (Object.keys(mine).length) all[id] = mine; else delete all[id];
      settings.set('keybinds', all);
    },
    onPointerLock(locked) { if (!locked && started && !ctx.paused && !debug) ctx.pause(); },   // Échap libère la souris : ça vaut pause
  });

  const ctx = {
    apiVersion: API_VERSION,
    THREE, renderer, scene, camera, canvas, container,
    events, settings, perf, input, loader, audio, origin, gpu, debug,
    color,                                   // color(hex) : voir color.js
    save: null, ui: null, game: null,
    paused: false,
    time: { now: 0, dt: STEP, scale: 1 },
    log: (...a) => console.log('[roadworld]', ...a),
    setCamera(c) { ctx.camera = c; fitCamera(); invalidate(); },
    /** À appeler si tu modifies la scène PENDANT la pause (en pause le décor n'est redessiné que si nécessaire). Sans effet en jeu. */
    requestRender() { invalidate(); },
    pause() {
      if (ctx.paused || ctx.noPause || !ctx.ui) return;          // noPause : écran de fin de partie, rien à mettre en pause
      ctx.paused = true; input.releaseAll(); input.unlockPointer();
      if (ctx.save) ctx.save.flush();
      invalidate(); ctx.ui.pause.open(); events.emit('game:pause');
    },
    resume() {
      if (!ctx.paused) return;
      ctx.paused = false; ctx.ui.pause.close();
      if (loop) loop.resetTiming();
      events.emit('game:resume');
    },
    quitToMenu() {
      events.emit('game:quit');
      if (ctx.save) ctx.save.flush();
      settings.flush();
      location.href = opts.menuUrl || '../../index.html';
    },
  };
  ctx.ui = createUI(ctx);
  const overlay = createOverlay(ctx, { force: showFpsNow || debug, debug });

  // --- Taille, plafond d'images, contexte GPU, visibilité ---
  function fitCamera() { if (ctx.camera.isPerspectiveCamera) { ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix(); } }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    fitCamera();
    invalidate();
    events.emit('core:resize', { width: innerWidth, height: innerHeight });
  }
  // Pendant le jeu, le redimensionnement est appliqué par la boucle juste AVANT le dessin (sinon le canvas, vidé par le
  // redimensionnement, clignoterait) ; avant le démarrage, tout de suite.
  addEventListener('resize', () => { if (loop) resizePending = true; else resize(); });

  const refreshCap = () => { const c = settings.get('fpsCap'); perf.setTargetMs(c > 0 ? 1000 / c : 1000 / 60); if (loop) loop.resetTiming(); };
  refreshCap();
  events.on('settings:change', ({ key }) => { if (key === 'fpsCap' || key === '*') refreshCap(); invalidate(); });
  events.on('perf:quality', invalidate);

  canvas.addEventListener('webglcontextlost', () => {
    ctxLost = true;
    status.show('L\'affichage a été interrompu par la carte graphique. Le jeu reprend tout seul dans un instant…');
    events.emit('core:contextlost');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    ctxLost = false; status.hide();
    renderer.setPixelRatio(renderer.getPixelRatio());       // reconstruit le tampon de dessin
    if (loop) loop.resetTiming();                           // (resetTiming demande aussi un redessin)
    events.emit('core:contextrestored');
  });

  // Perte de focus → pause (sauf ?debug, pour travailler dans les outils du navigateur). Onglet caché → la boucle ne rend plus rien.
  addEventListener('blur', () => { if (started && !debug) ctx.pause(); });
  document.addEventListener('visibilitychange', () => {
    if (loop) loop.resetTiming();
    if (document.hidden) { if (ctx.save) ctx.save.flush(); if (started && !debug) ctx.pause(); }
  });

  // --- Chargement du jeu ---
  ctx.ui.loading.show(opts.title || '');
  try {
    const mod = await loadGame();
    const game = mod && mod.default;
    if (!game || typeof game.init !== 'function' || typeof game.update !== 'function') throw new Error('game.js doit faire « export default defineGame({ id, title, init, update, … }) ».');
    ctx.game = game;
    ctx.save = createSave(game.id || opts.gameId || 'game', game.saveSchema || 1, game.saveMigrations || {}, { onError: (m) => ctx.log('sauvegarde :', m), legacy: game.legacySave });
    input.bind({ pause: ['Escape', 'p'], ...(game.bindings || {}) });          // « pause » existe toujours (le jeu peut la redéfinir)
    const mine = (settings.get('keybinds') || {})[game.id];
    if (mine) for (const [a, k] of Object.entries(mine)) if (a in input.bindings() && Array.isArray(k)) input.rebind(a, k, true);
    if (game.register) await game.register(ctx);        // le jeu y enregistre les manifestes de ressources : avant le chargement des `assets`
    if (game.assets && game.assets.length) await loader.load(game.assets, (p) => ctx.ui.loading.progress(p));
    await game.init(ctx);
    ctx.ui.loading.hide();
    loop = createLoop({ ctx, game, perf, input, overlay, isSuspended: () => ctxLost, onError: (e) => banner.show(banner.text(e)),
      onFrameStart: () => { if (resizePending) { resizePending = false; resize(); } } });
    started = true;
    if (game.start) game.start();
    events.emit('game:start', { id: game.id });
    loop.start();
    if (gpu.software) ctx.ui.toast('Accélération graphique désactivée : le jeu sera lent. Active l\'accélération matérielle du navigateur.', { kind: 'bad', duration: 8000 });
    if (debug) ctx.log('GPU :', gpu.renderer, '· palier de départ :', perf.quality, '· API', API_VERSION);
  } catch (e) {
    ctx.ui.loading.hide();
    showFatal('Impossible de lancer le jeu', banner.text(e));
    console.error('[roadworld]', e);
    return null;
  }
  return ctx;
}
