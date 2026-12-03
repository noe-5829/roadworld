// Audio minimal (priorité basse de Noé) : Web Audio créé au PREMIER GESTE du joueur (jamais avant : aucun avertissement du
// navigateur), trois bus (master/music/sfx) liés aux réglages, sons PROCÉDURAUX (aucun fichier), lecture de sons chargés par
// le chargeur (type 'audio'). Inspiré de legacy/41-audio.js (écrit à nouveau).
// Suspendu quand l'onglet est caché ; les moteurs se taisent quand le jeu est en pause.
// Avant le premier geste : play() renvoie false sans erreur ; engine() et music() attendent le geste puis démarrent seuls.
const MAX_VOICES = 24;

/**
 * @param {object} settings  @param {object} events
 * @param {{getBuffer?:(id:string)=>AudioBuffer|undefined}} [deps]
 */
export function createAudio(settings, events, deps = {}) {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null, master = null, buses = null, noiseBuf = null;
  let voices = 0, gamePaused = false, wanted = false, current = null, pendingMusic = null;
  const lastPlayed = Object.create(null);
  const engines = new Set();
  const whenReady = [];                    // actions à lancer dès que le contexte existe (moteurs et musique demandés trop tôt)

  const vol = () => settings.get('volume') || { master: 0.8, music: 0.5, sfx: 0.8 };
  /** Règle un gain ; `fast` = tout de suite (sans courbe, compatible avec les anciens Safari). */
  const setGain = (node, v, fast) => {
    if (fast) { node.gain.cancelScheduledValues(ac.currentTime); node.gain.value = v; }
    else node.gain.setTargetAtTime(v, ac.currentTime, 0.05);
  };
  function applyVolumes(fast) {
    if (!ac) return;
    const v = vol();
    setGain(master, v.master * v.master, fast);          // courbe quadratique : le curseur « sonne » plus naturel
    setGain(buses.music, v.music, fast);
    setGain(buses.sfx, v.sfx, fast);
  }

  /** Crée le contexte (une seule fois) — seulement appelée depuis un geste du joueur (voir unlock). */
  function create() {
    if (ac || !AC) return ac;
    try {
      ac = new AC();
      master = ac.createGain(); master.connect(ac.destination);
      buses = { music: ac.createGain(), sfx: ac.createGain() };
      buses.music.connect(master); buses.sfx.connect(master);
      applyVolumes(true);
    } catch (e) { ac = null; return null; }
    while (whenReady.length) { try { whenReady.shift()(); } catch (e) { console.warn('[roadworld] audio :', e); } }
    return ac;
  }
  const running = () => !!ac && ac.state === 'running';

  /** Le navigateur reconnaît-il un vrai geste du joueur ? Échap, les touches de modification seules et un doigt qui touche
   *  seulement l'écran n'en sont pas (créer le son à ce moment-là provoque un avertissement dans la console). */
  const activated = () => !navigator.userActivation || navigator.userActivation.isActive;
  const MODIFIERS = new Set(['Escape', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'AltGraph']);

  function unlock() {
    if (!activated()) return;
    wanted = true;
    if (!create()) return;
    if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
  }
  // Premier vrai geste (puis chaque geste tant que ça ne tourne pas : Safari peut re-suspendre).
  const GESTURES = ['pointerdown', 'keydown', 'touchend'];
  const gesture = (e) => {
    if (e.type === 'keydown' && MODIFIERS.has(e.key)) return;
    unlock();
    if (running()) for (const t of GESTURES) removeEventListener(t, gesture, true);
  };
  for (const t of GESTURES) addEventListener(t, gesture, true);

  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend().catch(() => {});
    else if (wanted) ac.resume().catch(() => {});
  });
  events.on('settings:change', ({ key }) => { if (key === 'volume' || key === '*') applyVolumes(false); });
  events.on('game:pause', () => { gamePaused = true; for (const e of engines) e._mute(true); });
  events.on('game:resume', () => { gamePaused = false; for (const e of engines) e._mute(false); });

  const noise = () => {
    if (!noiseBuf) {
      const n = Math.floor(ac.sampleRate * 0.5); noiseBuf = ac.createBuffer(1, n, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  };
  const busOf = (name) => (name === 'music' ? buses.music : buses.sfx);
  /** Compte une voix ; false si on dépasse le plafond. Libère le nœud de sortie à la fin du son. */
  function voice(src, out) {
    if (voices >= MAX_VOICES) return false;
    voices++; src.onended = () => { voices--; try { out.disconnect(); } catch (e) { /* déjà débranché */ } };
    return true;
  }
  const throttle = (id, ms) => { const n = performance.now(); if (n - (lastPlayed[id] || 0) < ms) return true; lastPlayed[id] = n; return false; };

  // --- Sons procéduraux ---
  const SOUNDS = {
    /** Clic d'interface : tic court. */
    click(o) { return api.beep(o.freq || 900, 0.04, { type: 'square', volume: 0.18 * o.volume, bus: o.bus }); },
    /** Pièce / billet : deux notes montantes. */
    coin(o) {
      api.beep(988, 0.07, { type: 'square', volume: 0.16 * o.volume, bus: o.bus });
      return api.beep(1319, 0.16, { type: 'square', volume: 0.16 * o.volume, bus: o.bus, delay: 0.07 });
    },
    /** Impact : souffle de bruit filtré + coup sourd. intensity (≈ vitesse du choc en m/s) règle la force. */
    impact(o) {
      const v = o.intensity != null ? o.intensity : 10, t = ac.currentTime + (o.delay || 0);
      const src = ac.createBufferSource(); src.buffer = noise();
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 260 + Math.random() * 520; bp.Q.value = 0.8;
      const g = ac.createGain(); const level = Math.min(0.55, 0.07 + v * 0.013) * o.volume;
      g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      src.connect(bp); bp.connect(g); g.connect(busOf(o.bus));
      if (!voice(src, g)) return false;
      src.start(t, Math.random() * 0.2, 0.3);
      const oc = ac.createOscillator(), og = ac.createGain();
      oc.type = 'sine'; oc.frequency.setValueAtTime(120, t); oc.frequency.exponentialRampToValueAtTime(38, t + 0.22);
      og.gain.setValueAtTime(Math.min(0.45, 0.06 + v * 0.011) * o.volume, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      oc.connect(og); og.connect(busOf(o.bus)); oc.start(t); oc.stop(t + 0.27);
      return true;
    },
  };

  /** Construit la voix d'un moteur (le contexte existe). */
  function makeEngine(opts) {
    const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 40;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const g = ac.createGain(); g.gain.value = 0;
    osc.connect(lp); lp.connect(g); g.connect(busOf('sfx')); osc.start();
    let level = 0, muted = gamePaused, dead = false;
    const e = {
      set(speed01, throttle01) {
        if (dead) return;
        const t = ac.currentTime, s = Math.min(1, Math.max(0, speed01));
        osc.frequency.setTargetAtTime(38 + s * 120 + throttle01 * 22, t, 0.08);
        lp.frequency.setTargetAtTime(380 + s * 700 + throttle01 * 500, t, 0.1);
        level = (0.03 + throttle01 * 0.025) * (opts.volume != null ? opts.volume : 1);
        g.gain.setTargetAtTime(muted ? 0 : level, t, 0.1);
      },
      _mute(m) { muted = m; if (!dead) g.gain.setTargetAtTime(m ? 0 : level, ac.currentTime, 0.05); },
      stop() { if (dead) return; dead = true; engines.delete(e); try { g.gain.setTargetAtTime(0, ac.currentTime, 0.05); osc.stop(ac.currentTime + 0.3); } catch (x) { /* déjà arrêté */ } },
    };
    engines.add(e);
    return e;
  }

  function startMusic(id, opts) {
    const buf = deps.getBuffer && deps.getBuffer(id);
    if (!buf || !ac) return false;
    const fade = opts.fade != null ? opts.fade : 1;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(g); g.connect(buses.music); src.start();
    g.gain.setTargetAtTime(opts.volume != null ? opts.volume : 1, ac.currentTime, fade / 3 + 0.01);
    current = { src, g }; return true;
  }

  const api = {
    /** Le contexte Web Audio (null avant le premier geste ou si indisponible). */
    get context() { return ac; },
    get ready() { return running(); },
    /** Crée/réveille le contexte : à appeler depuis un geste du joueur (le noyau l'écoute déjà). */
    unlock,
    /** Décode un fichier audio en AudioBuffer SANS geste préalable (contexte hors-ligne). */
    decode(arrayBuffer) {
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC) return Promise.reject(new Error('Web Audio indisponible'));
      return new Promise((res, rej) => new OAC(2, 1, 44100).decodeAudioData(arrayBuffer, res, rej));
    },

    /**
     * Joue un son : procédural ('click' | 'coin' | 'impact') ou id d'une ressource 'audio' du chargeur.
     * @param {string} id  @param {{volume?:number, rate?:number, bus?:'sfx'|'music', intensity?:number, delay?:number}} [opts]
     * @returns {boolean} true si le son part (faux : pas encore de geste, trop de voix, id inconnu)
     */
    play(id, opts = {}) {
      if (!running()) return false;
      const o = { volume: 1, bus: 'sfx', ...opts };
      if (throttle(id, id === 'impact' ? 40 : 15)) return false;
      if (SOUNDS[id]) return !!SOUNDS[id](o);
      const buf = deps.getBuffer && deps.getBuffer(id);
      if (!buf || !buf.getChannelData) return false;
      const src = ac.createBufferSource(); src.buffer = buf; if (o.rate) src.playbackRate.value = o.rate;
      const g = ac.createGain(); g.gain.value = o.volume; src.connect(g); g.connect(busOf(o.bus));
      if (!voice(src, g)) return false;
      src.start(ac.currentTime + (o.delay || 0));
      return true;
    },

    /** Bip : onde simple. opts { type, volume, bus, delay }. */
    beep(freq = 440, dur = 0.1, opts = {}) {
      if (!running()) return false;
      const t = ac.currentTime + (opts.delay || 0), vv = opts.volume != null ? opts.volume : 0.2;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = opts.type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vv), t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.02, dur));
      o.connect(g); g.connect(busOf(opts.bus));
      if (!voice(o, g)) return false;
      o.start(t); o.stop(t + dur + 0.02);
      return true;
    },

    /**
     * Moteur : ronronnement continu. Retourne { set(speed01, throttle01), stop() }, utilisable tout de suite :
     * avant le premier geste du joueur il mémorise les valeurs et démarre dès que le son est permis.
     * Se tait tout seul quand le jeu est en pause. Une seule voix, aucun fichier.
     */
    engine(opts = {}) {
      let real = null, stopped = false, s = 0, t = 0;
      const start = () => { if (stopped) return; real = makeEngine(opts); real.set(s, t); };
      if (ac) start(); else whenReady.push(start);
      return {
        set(speed01 = 0, throttle01 = 0) { s = speed01; t = throttle01; if (real) real.set(s, t); },
        stop() { stopped = true; if (real) real.stop(); },
      };
    },

    /** Musique d'ambiance : id d'une ressource 'audio' du chargeur, en boucle. opts { volume, fade (s) }. Démarre au premier geste si besoin. */
    music(id, opts = {}) {
      api.stopMusic(opts.fade != null ? opts.fade : 1);
      if (ac) return startMusic(id, opts);
      pendingMusic = { id, opts };
      whenReady.push(() => { const p = pendingMusic; pendingMusic = null; if (p) startMusic(p.id, p.opts); });
      return true;
    },
    stopMusic(fade = 1) {
      pendingMusic = null;
      if (!current || !ac) return;
      const { src, g } = current; current = null;
      g.gain.setTargetAtTime(0, ac.currentTime, fade / 3 + 0.01);
      setTimeout(() => { try { src.stop(); } catch (e) { /* déjà arrêté */ } }, fade * 1000 + 200);
    },
  };
  return api;
}
