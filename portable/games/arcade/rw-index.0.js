(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // common/core/events.js
  function createEventBus() {
    const map = /* @__PURE__ */ new Map();
    const bus = {
      on(name, fn) {
        let set = map.get(name);
        if (!set) map.set(name, set = /* @__PURE__ */ new Set());
        set.add(fn);
        return () => bus.off(name, fn);
      },
      off(name, fn) {
        const set = map.get(name);
        if (set) set.delete(fn);
      },
      emit(name, payload) {
        const set = map.get(name);
        if (!set || !set.size) return;
        for (const fn of [...set]) {
          try {
            fn(payload);
          } catch (e) {
            report(e);
          }
        }
      }
    };
    return bus;
  }
  var report;
  var init_events = __esm({
    "common/core/events.js"() {
      report = (e) => {
        if (typeof reportError === "function") reportError(e);
        else setTimeout(() => {
          throw e;
        });
      };
    }
  });

  // common/core/save.js
  function store() {
    try {
      return window.localStorage;
    } catch (e) {
      return null;
    }
  }
  function createSave(gameId, schema = 1, migrations = {}, opts = {}) {
    const key5 = "roadworld." + gameId, bak = key5 + ".bak", legacyMark = key5 + ".legacy";
    const legacyList = Array.isArray(opts.legacy) ? opts.legacy : [];
    const legacyMarked = (l) => {
      try {
        return l.getItem(legacyMark) === "1";
      } catch (e) {
        return true;
      }
    };
    const markLegacy = (l) => {
      try {
        l.setItem(legacyMark, "1");
      } catch (e) {
      }
    };
    const status = { recovered: false, newerThanGame: false, error: "", bytes: 0 };
    let data = {};
    let fileV = 1;
    let dirty = false, timer = 0;
    const fail = (msg) => {
      status.error = msg;
      if (opts.onError) opts.onError(msg);
      else console.warn("[roadworld] sauvegarde :", msg);
    };
    function migrate(j) {
      let d = j.data;
      const from = Number(j.v) || 1;
      fileV = Math.max(fileV, from);
      if (from > schema) {
        status.newerThanGame = true;
        return d;
      }
      try {
        for (let v = from; v < schema; v++) if (migrations[v + 1]) d = migrations[v + 1](d) || d;
      } catch (e) {
        fail("migration impossible (" + (e && e.message) + ")");
        return null;
      }
      return d;
    }
    const ls = store();
    if (ls) {
      let j = null, raw = null;
      try {
        raw = ls.getItem(key5);
      } catch (e) {
      }
      if (raw) j = parse(raw);
      if (raw && !j) fail("sauvegarde principale illisible, tentative avec la copie de secours");
      let migrated = j && migrate(j);
      if (!migrated) {
        let braw = null;
        try {
          braw = ls.getItem(bak);
        } catch (e) {
        }
        const jb = braw && parse(braw);
        migrated = jb && migrate(jb);
        if (migrated) status.recovered = true;
      }
      if (migrated) data = migrated;
    }
    if (ls && legacyList.length && !legacyMarked(ls)) {
      const had = Object.keys(data).length > 0;
      let any = false;
      for (const l of legacyList) {
        try {
          if (!l || !l.into || l.into in data) continue;
          const v = ls.getItem(l.key);
          if (v == null) continue;
          data[l.into] = l.raw ? v : JSON.parse(v);
          any = true;
        } catch (e) {
        }
      }
      if (any) {
        dirty = true;
        timer = setTimeout(() => {
          timer = 0;
          if (dirty) flush();
          markLegacy(ls);
        }, 0);
      } else if (had) markLegacy(ls);
    }
    const flush = () => {
      dirty = false;
      const l = store();
      if (!l) {
        if (!status.error) fail("stockage du navigateur indisponible (navigation priv\xE9e ?) : la partie ne sera pas sauvegard\xE9e");
        return false;
      }
      const payload = JSON.stringify({ v: Math.max(schema, fileV, 1), data });
      status.bytes = payload.length;
      if (payload.length > WARN_BYTES) fail("sauvegarde volumineuse (" + Math.round(payload.length / 1024) + " Ko)");
      try {
        const prev = l.getItem(key5);
        if (prev && prev !== payload && parse(prev)) {
          try {
            l.setItem(bak, prev);
          } catch (e) {
          }
        }
        l.setItem(key5, payload);
        return true;
      } catch (e) {
        try {
          l.removeItem(bak);
          l.setItem(key5, payload);
          return true;
        } catch (e2) {
          fail("\xE9criture refus\xE9e (espace plein ou stockage bloqu\xE9)");
          return false;
        }
      }
    };
    const touch = () => {
      dirty = true;
      if (!timer) timer = setTimeout(() => {
        timer = 0;
        if (dirty) flush();
      }, 2e3);
    };
    addEventListener("pagehide", () => {
      if (dirty) flush();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && dirty) flush();
    });
    return {
      get: (k, fallback) => k in data ? data[k] : fallback,
      has: (k) => k in data,
      set(k, v) {
        data[k] = v;
        touch();
      },
      update(k, fn, fallback) {
        data[k] = fn(k in data ? data[k] : fallback);
        touch();
      },
      flush,
      /** Texte JSON téléchargeable (bouton « Exporter ma sauvegarde » des réglages). */
      export: () => JSON.stringify({ app: "roadworld", game: gameId, v: schema, data, exportedAt: (/* @__PURE__ */ new Date()).toISOString() }),
      /** Remplace la sauvegarde par un export. Lève une Error en français si le fichier ne convient pas. La précédente va au secours. */
      import(json) {
        let j;
        try {
          j = JSON.parse(json);
        } catch (e) {
          throw new Error("Ce fichier n'est pas une sauvegarde Road World valide.");
        }
        if (!j || typeof j !== "object" || !j.data || typeof j.data !== "object") throw new Error("Ce fichier n'est pas une sauvegarde Road World valide.");
        if (j.game && j.game !== gameId) throw new Error("Cette sauvegarde est celle du jeu \xAB " + j.game + " \xBB, pas de \xAB " + gameId + " \xBB.");
        const d = migrate({ v: j.v, data: j.data });
        if (!d) throw new Error("Cette sauvegarde est trop ancienne ou ab\xEEm\xE9e pour \xEAtre convertie.");
        flush();
        data = d;
        flush();
      },
      /** Annule le dernier import / écrasement : recharge la copie de secours. Renvoie true si elle existait. */
      restoreBackup() {
        const l = store();
        let braw = null;
        try {
          braw = l && l.getItem(bak);
        } catch (e) {
        }
        const jb = braw && parse(braw);
        const d = jb && migrate(jb);
        if (!d) return false;
        data = d;
        flush();
        return true;
      },
      /** « Effacer la partie » : supprime la sauvegarde, sa copie de secours et les anciennes clés reprises (legacySave). */
      clear() {
        data = {};
        dirty = false;
        clearTimeout(timer);
        timer = 0;
        const l = store();
        try {
          if (l) {
            l.removeItem(key5);
            l.removeItem(bak);
            for (const x of legacyList) if (x && x.key) l.removeItem(x.key);
            markLegacy(l);
          }
        } catch (e) {
        }
      },
      status: () => ({ ...status })
    };
  }
  var WARN_BYTES, parse;
  var init_save = __esm({
    "common/core/save.js"() {
      WARN_BYTES = 1.5 * 1024 * 1024;
      parse = (raw) => {
        try {
          const j = JSON.parse(raw);
          return j && typeof j === "object" && j.data && typeof j.data === "object" ? j : null;
        } catch (e) {
          return null;
        }
      };
    }
  });

  // common/core/settings.js
  function cleanKeybinds(v) {
    const out = {};
    if (!v || typeof v !== "object" || Array.isArray(v)) return out;
    for (const game of Object.keys(v)) {
      const g = v[game];
      if (!g || typeof g !== "object" || Array.isArray(g)) continue;
      const acts = {};
      for (const a of Object.keys(g)) if (Array.isArray(g[a]) && g[a].length && g[a].every((k) => typeof k === "string" && k)) acts[a] = g[a].slice(0, 6);
      if (Object.keys(acts).length) out[game] = acts;
    }
    return out;
  }
  function sanitize(k, v) {
    switch (k) {
      case "quality":
        return QUALITIES.includes(v) ? v : DEFAULTS.quality;
      case "resolutionScale":
        return typeof v === "number" && isFinite(v) ? Math.min(1, Math.max(0.5, v)) : 1;
      case "fpsCap":
        return FPS_CAPS.includes(v) ? v : DEFAULTS.fpsCap;
      case "showFps":
      case "reducedMotion":
        return !!v;
      case "language":
        return typeof v === "string" && v ? v : DEFAULTS.language;
      case "keybinds":
        return cleanKeybinds(v);
      default:
        return v;
    }
  }
  function createSettings(events) {
    let s = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const j = JSON.parse(raw);
        if (j && typeof j === "object") for (const k of Object.keys(j)) s[k] = sanitize(k, j[k]);
      }
    } catch (e) {
    }
    let timer = 0;
    const persist = () => {
      timer = 0;
      try {
        localStorage.setItem(KEY, JSON.stringify(s));
      } catch (e) {
      }
    };
    const later = () => {
      if (!timer) timer = setTimeout(persist, 300);
    };
    const flushNow = () => {
      if (timer) {
        clearTimeout(timer);
        persist();
      }
    };
    addEventListener("pagehide", flushNow);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) flushNow();
    });
    return {
      get: (k) => s[k],
      all: () => s,
      set(k, v) {
        const val = sanitize(k, v);
        s[k] = val;
        later();
        events.emit("settings:change", { key: k, value: val });
      },
      reset() {
        s = clone(DEFAULTS);
        persist();
        events.emit("settings:change", { key: "*", value: s });
      },
      /** Valeurs par défaut (copie), pour l'écran des réglages. */
      defaults: () => clone(DEFAULTS),
      /** Écrit tout de suite (avant de quitter vers le menu par exemple). */
      flush() {
        if (timer) {
          clearTimeout(timer);
        }
        persist();
      }
    };
  }
  var KEY, QUALITIES, FPS_CAPS, systemReducedMotion, DEFAULTS, clone;
  var init_settings = __esm({
    "common/core/settings.js"() {
      KEY = "roadworld.settings.v1";
      QUALITIES = ["auto", "low", "medium", "high"];
      FPS_CAPS = [0, 30, 60];
      systemReducedMotion = () => {
        try {
          return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
        } catch (e) {
          return false;
        }
      };
      DEFAULTS = {
        quality: "auto",
        // 'auto' | 'low' | 'medium' | 'high'
        resolutionScale: 1,
        // 0.5 à 1 (le noyau le baisse tout seul en mode auto)
        fpsCap: 60,
        // 30 | 60 | 0 (illimité) — 60 économise beaucoup de batterie sur écran 120 Hz
        showFps: false,
        // incrustation F3
        reducedMotion: systemReducedMotion(),
        // par défaut : la préférence du système
        language: "fr",
        keybinds: {}
        // { <jeu>: { <action>: ['z','ArrowUp'] } }
      };
      clone = (o) => JSON.parse(JSON.stringify(o));
    }
  });

  // common/core/input.js
  function createInput(target = window, opts = {}) {
    const down = /* @__PURE__ */ new Set();
    const edge = /* @__PURE__ */ new Set();
    let padDown = /* @__PURE__ */ new Set(), padNext = /* @__PURE__ */ new Set();
    const padEdge = /* @__PURE__ */ new Set();
    const padAnalog = {};
    for (const a of PAD_ACTIONS) padAnalog[a] = 0;
    let padCount = 0;
    let binds = {}, defaults = {};
    let listener = null;
    const mouse = { x: 0, y: 0, dx: 0, dy: 0, buttons: 0 };
    const norm2 = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const press = (k) => {
      if (!down.has(k)) edge.add(k);
      down.add(k);
    };
    target.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = norm2(e);
      if (listener) {
        e.preventDefault();
        const fn = listener;
        listener = null;
        fn(k);
        return;
      }
      if (BLOCK.has(k)) e.preventDefault();
      press(k);
      const d = digitOf(e);
      if (d && d !== k) press(d);
    });
    target.addEventListener("keyup", (e) => {
      down.delete(norm2(e));
      const d = digitOf(e);
      if (d) down.delete(d);
    });
    const releaseAll = () => {
      down.clear();
      edge.clear();
      padEdge.clear();
      mouse.buttons = 0;
    };
    addEventListener("blur", releaseAll);
    target.addEventListener("mousemove", (e) => {
      mouse.dx += e.movementX || 0;
      mouse.dy += e.movementY || 0;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    });
    target.addEventListener("mousedown", (e) => {
      mouse.buttons |= 1 << e.button;
    });
    target.addEventListener("mouseup", (e) => {
      mouse.buttons &= ~(1 << e.button);
    });
    target.addEventListener("contextmenu", (e) => {
      if (!isTyping(e.target) && api.pointerLocked) e.preventDefault();
    });
    document.addEventListener("pointerlockchange", () => {
      if (opts.onPointerLock) opts.onPointerLock(api.pointerLocked);
    });
    addEventListener("gamepadconnected", () => {
      padCount++;
    });
    addEventListener("gamepaddisconnected", () => {
      padCount = Math.max(0, padCount - 1);
      if (!padCount) clearPad();
    });
    const markEdge = (a) => {
      if (!padDown.has(a)) padEdge.add(a);
    };
    function clearPad() {
      padDown.clear();
      padEdge.clear();
      for (let i = 0; i < PAD_ACTIONS.length; i++) padAnalog[PAD_ACTIONS[i]] = 0;
    }
    function keyHeld(action) {
      const l = binds[action] || EMPTY;
      for (let i = 0; i < l.length; i++) if (down.has(l[i])) return true;
      return false;
    }
    function keyEdge(action) {
      const l = binds[action] || EMPTY;
      for (let i = 0; i < l.length; i++) if (edge.has(l[i])) return true;
      return false;
    }
    function firstPad() {
      try {
        const list = navigator.getGamepads ? navigator.getGamepads() : EMPTY;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (p && p.connected && p.mapping === "standard") return p;
        }
      } catch (e) {
      }
      return null;
    }
    const api = {
      mouse,
      /** Déclare les actions du jeu : { accelerate: ['z', 'w', 'ArrowUp'], ... } (remplace les précédentes ET les touches d'origine). */
      bind(map) {
        binds = {};
        defaults = {};
        for (const [a, k] of Object.entries(map)) {
          binds[a] = k.slice();
          defaults[a] = k.slice();
        }
      },
      /** Remplace les touches d'une action. `silent` : ne pas mémoriser dans les réglages (chargement initial). */
      rebind(action, keys, silent = false) {
        binds[action] = keys.slice();
        if (!silent && opts.onRebind) opts.onRebind(action, binds[action].slice());
      },
      /** Rétablit les touches d'origine du jeu (une action, ou toutes). Les réglages sont avertis avec keys = null. */
      resetBindings(action) {
        const list = action ? [action] : Object.keys(defaults);
        for (const a of list) if (defaults[a]) {
          binds[a] = defaults[a].slice();
          if (opts.onRebind) opts.onRebind(a, null);
        }
      },
      defaultsOf: (action) => (defaults[action] || EMPTY).slice(),
      bindings: () => binds,
      down: (action) => padDown.has(action) || keyHeld(action),
      pressed: (action) => padEdge.has(action) || keyEdge(action),
      /** Efface le front montant d'une action (le noyau s'en sert pour « pause » : une pression = une seule bascule). */
      consume(action) {
        padEdge.delete(action);
        const l = binds[action] || EMPTY;
        for (let i = 0; i < l.length; i++) edge.delete(l[i]);
      },
      /** -1, 0 ou +1 selon deux actions ; sans touche, la manette donne une valeur analogique entre -1 et +1. */
      axis(neg, pos) {
        const d = (keyHeld(pos) ? 1 : 0) - (keyHeld(neg) ? 1 : 0);
        return d !== 0 ? d : (padAnalog[pos] || 0) - (padAnalog[neg] || 0);
      },
      /** Intensité 0..1 d'une action (gâchette de manette, sinon 0 ou 1). */
      analog: (action) => padAnalog[action] || (keyHeld(action) ? 1 : 0),
      /** Capture la PROCHAINE touche pressée (écran de réassignation) : callback(touche). Retourne une fonction d'annulation. */
      listen(callback) {
        listener = callback;
        return () => {
          if (listener === callback) listener = null;
        };
      },
      /** Liste lisible pour l'écran « Commandes » : [{ action, label, keys:['Z','W','↑'], pad:'Gâchette D' }] */
      describe() {
        return Object.keys(binds).map((action) => ({
          action,
          label: ACTION_LABELS[action] || action,
          keys: binds[action].map(api.keyLabel),
          pad: PAD_LABELS[action] || ""
        }));
      },
      /** Libellé d'une touche : 'z' → 'Z', ' ' → 'Espace', 'ArrowUp' → '↑'. */
      keyLabel: (k) => KEY_LABELS[k] || (k.length === 1 ? k.toUpperCase() : k),
      actionLabel: (action) => ACTION_LABELS[action] || action,
      // --- Souris ---
      /** Verrouille le pointeur (caméra à la souris). À appeler depuis un clic ou une touche du joueur. */
      lockPointer(el4) {
        const t = el4 || opts.lockElement || document.body;
        try {
          const p = t.requestPointerLock && t.requestPointerLock();
          if (p && p.catch) p.catch(() => {
          });
        } catch (e) {
        }
      },
      unlockPointer() {
        try {
          document.exitPointerLock && document.exitPointerLock();
        } catch (e) {
        }
      },
      get pointerLocked() {
        return !!document.pointerLockElement;
      },
      // --- Manette : lecture seule, une seule à la fois (la première connectée en disposition « standard ») ---
      get gamepadConnected() {
        return padCount > 0;
      },
      /** Appelé par le noyau une fois par image, avant les étapes de simulation. Ne fait rien sans manette. */
      poll() {
        if (!padCount) return;
        const pad = firstPad();
        if (!pad) {
          clearPad();
          return;
        }
        padNext.clear();
        for (let i = 0; i < PAD_LIST.length; i++) {
          const action = PAD_LIST[i][0], b = pad.buttons[PAD_LIST[i][1]];
          const on = action in binds && b && (b.pressed || b.value > 0.3);
          padAnalog[action] = on ? b.value : 0;
          if (on) padNext.add(action);
        }
        const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
        if (ax < -DEAD && "left" in binds) {
          padNext.add("left");
          padAnalog.left = Math.max(padAnalog.left, Math.min(1, -ax));
        } else if (ax > DEAD && "right" in binds) {
          padNext.add("right");
          padAnalog.right = Math.max(padAnalog.right, Math.min(1, ax));
        }
        if (ay < -DEAD && "up" in binds) {
          padNext.add("up");
          padAnalog.up = Math.max(padAnalog.up, Math.min(1, -ay));
        } else if (ay > DEAD && "down" in binds) {
          padNext.add("down");
          padAnalog.down = Math.max(padAnalog.down, Math.min(1, ay));
        }
        padNext.forEach(markEdge);
        const t = padDown;
        padDown = padNext;
        padNext = t;
      },
      /** À appeler par le noyau après chaque étape de simulation. */
      endStep() {
        edge.clear();
        padEdge.clear();
        mouse.dx = mouse.dy = 0;
      },
      /** Relâche tout (pause, perte de focus). */
      releaseAll
    };
    return api;
  }
  var BLOCK, EMPTY, PAD_BUTTONS, PAD_LIST, PAD_ACTIONS, DEAD, ACTION_LABELS, KEY_LABELS, PAD_LABELS, isTyping, digitOf;
  var init_input = __esm({
    "common/core/input.js"() {
      BLOCK = /* @__PURE__ */ new Set(["Tab", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
      EMPTY = Object.freeze([]);
      PAD_BUTTONS = { jump: 0, handbrake: 1, interact: 2, camera: 3, nitro: 4, fire: 5, brake: 6, accelerate: 7, map: 8, pause: 9, up: 12, down: 13, left: 14, right: 15 };
      PAD_LIST = Object.entries(PAD_BUTTONS);
      PAD_ACTIONS = PAD_LIST.map((e) => e[0]);
      DEAD = 0.18;
      ACTION_LABELS = {
        accelerate: "Acc\xE9l\xE9rer",
        brake: "Freiner / reculer",
        left: "Tourner \xE0 gauche",
        right: "Tourner \xE0 droite",
        handbrake: "Frein \xE0 main",
        nitro: "Turbo",
        camera: "Changer de cam\xE9ra",
        interact: "Interagir",
        pause: "Pause",
        fire: "Tirer",
        jump: "Sauter",
        up: "Monter",
        down: "Descendre",
        map: "Carte",
        voler: "Voler / atterrir",
        croisiere: "Avance sans arr\xEAt"
      };
      KEY_LABELS = { " ": "Espace", ArrowUp: "\u2191", ArrowDown: "\u2193", ArrowLeft: "\u2190", ArrowRight: "\u2192", Escape: "\xC9chap", Enter: "Entr\xE9e", Shift: "Maj", Control: "Ctrl", Tab: "Tab", Backspace: "Retour" };
      PAD_LABELS = {
        accelerate: "G\xE2chette D",
        brake: "G\xE2chette G",
        handbrake: "B",
        jump: "A",
        interact: "X",
        camera: "Y",
        nitro: "Bumper G",
        fire: "Bumper D",
        map: "Retour",
        pause: "Menu",
        up: "Croix \u2191",
        down: "Croix \u2193",
        left: "Stick G \u2190",
        right: "Stick G \u2192"
      };
      isTyping = (t) => !!(t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]'));
      digitOf = (e) => e.code && e.code.length === 6 && e.code.startsWith("Digit") ? e.code[5] : "";
    }
  });

  // common/core/loader.js
  function createLoader(renderer, deps = {}) {
    const THREE = window.THREE;
    if (THREE && !THREE.__rwImageShare) {
      THREE.__rwImageShare = true;
      const images = /* @__PURE__ */ new Map();
      for (const C of [THREE.ImageLoader, THREE.ImageBitmapLoader]) {
        if (!C || !C.prototype || typeof C.prototype.load !== "function") continue;
        const orig = C.prototype.load;
        C.prototype.load = function(url, onLoad, onProgress, onError) {
          let p = images.get(url);
          if (!p) {
            p = new Promise((res, rej) => orig.call(this, url, res, void 0, rej));
            images.set(url, p);
            p.catch(() => images.delete(url));
          }
          p.then((img) => onLoad && onLoad(img), (e) => onError && onError(e));
          return null;
        };
      }
    }
    const registry = /* @__PURE__ */ new Map();
    const promises = /* @__PURE__ */ new Map();
    const values = /* @__PURE__ */ new Map();
    const shared = /* @__PURE__ */ new Map();
    const texLoader = new THREE.TextureLoader();
    let gltfLoaderPromise = null;
    const maxAniso = renderer && renderer.capabilities ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;
    const describe2 = (e) => e && e.message || e && e.type || String(e);
    function ensureGLTFLoader() {
      if (THREE.GLTFLoader && window.MeshoptDecoder) return Promise.resolve();
      if (!gltfLoaderPromise) {
        gltfLoaderPromise = new Promise((res, rej) => {
          const s = document.createElement("script");
          s.src = GLTF_URL;
          s.onload = () => THREE.GLTFLoader ? loadScript(MESHOPT_URL).then(res) : rej(new Error("GLTFLoader charg\xE9 mais THREE.GLTFLoader absent (mauvaise version ? il faut celui de three r128)"));
          s.onerror = () => rej(new Error("GLTFLoader introuvable : le fichier vendor/three/GLTFLoader.js manque (voir docs/requests/1-chef-gltfloader.md)"));
          document.head.appendChild(s);
        });
        gltfLoaderPromise.catch(() => {
          gltfLoaderPromise = null;
        });
      }
      return gltfLoaderPromise;
    }
    const fetchOk = (url, what) => fetch(url).then((r) => {
      if (!r.ok) throw new Error(what + " introuvable (HTTP " + r.status + ")");
      return r;
    });
    function start(id) {
      const e = registry.get(id);
      if (!e) return Promise.reject(new Error("ressource inconnue : \xAB " + id + " \xBB (pas enregistr\xE9e avec loader.register)"));
      let p;
      switch (e.type) {
        case "texture":
          p = new Promise((res, rej) => texLoader.load(e.url, (t) => {
            try {
              if (!e.data) t.encoding = THREE.sRGBEncoding;
              t.anisotropy = maxAniso;
              t.name = id;
              res(t);
            } catch (err) {
              rej(err);
            }
          }, void 0, () => rej(new Error("texture introuvable ou illisible"))));
          break;
        case "json":
          p = fetchOk(e.url, "fichier JSON").then((r) => r.json());
          break;
        case "audio":
          if (!deps.decodeAudio) {
            p = Promise.reject(new Error("audio indisponible"));
            break;
          }
          p = fetchOk(e.url, "son").then((r) => r.arrayBuffer()).then((b) => deps.decodeAudio(b));
          break;
        case "gltf":
          p = ensureGLTFLoader().then(() => new Promise((res, rej) => newGLTFLoader(THREE).load(
            e.url,
            res,
            void 0,
            (err) => rej(new Error("mod\xE8le introuvable ou illisible" + (err && err.message ? " : " + err.message : "")))
          )));
          break;
        default:
          return Promise.reject(new Error("type de ressource inconnu : \xAB " + e.type + " \xBB"));
      }
      return p.then(
        (v) => {
          values.set(id, v);
          return v;
        },
        (err) => {
          throw new Error("Impossible de charger \xAB " + id + " \xBB (" + e.url + ") : " + describe2(err));
        }
      );
    }
    function disposeObject2(root2) {
      const seen = /* @__PURE__ */ new Set();
      root2.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) {
          seen.add(o.geometry);
          o.geometry.dispose();
        }
        const mats3 = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats3) {
          if (seen.has(m)) continue;
          seen.add(m);
          for (const k in m) {
            const v = m[k];
            if (v && v.isTexture && !seen.has(v)) {
              seen.add(v);
              v.dispose();
            }
          }
          m.dispose();
        }
      });
    }
    const api = {
      /** @param {Object<string,{type:string,url:string,data?:boolean}>} manifest  @param {string} baseUrl  URL de référence des chemins relatifs */
      register(manifest2, baseUrl = location.href) {
        for (const [id, e] of Object.entries(manifest2)) registry.set(id, { ...e, url: new URL(e.url, baseUrl).href });
      },
      has: (id) => registry.has(id),
      /**
       * Charge des ressources (4 à la fois). onProgress(p 0..1, id) après chacune.
       * Si certaines échouent, toutes les autres sont quand même chargées puis une Error liste les échecs (en français).
       */
      async load(ids, onProgress) {
        const list = [...new Set(ids)];
        let n = 0, next = 0;
        const errors = [];
        const worker = async () => {
          while (next < list.length) {
            const id = list[next++];
            if (!promises.has(id)) promises.set(id, start(id));
            try {
              await promises.get(id);
            } catch (e) {
              promises.delete(id);
              errors.push(e.message);
            }
            if (onProgress) onProgress(++n / list.length, id);
          }
        };
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list.length) }, worker));
        if (errors.length) throw new Error(errors.join("\n"));
      },
      get: (id) => values.get(id),
      texture: (id) => values.get(id),
      json: (id) => values.get(id),
      /** Copie indépendante de la scène d'un modèle glTF déjà chargé (géométries et matériaux partagés). */
      gltf(id) {
        const v = values.get(id);
        return v ? v.scene.clone(true) : null;
      },
      /** Animations (THREE.AnimationClip[]) d'un modèle glTF chargé. */
      animations(id) {
        const v = values.get(id);
        return v ? v.animations : [];
      },
      /**
       * Préchauffe un objet AVANT qu'on le voie : compile ses shaders (ceux de l'écran ET ceux des ombres), envoie ses textures
       * et géométries au GPU. L'objet est dessiné une fois dans un carré de 2×2 pixels, SEUL (le reste de la scène est masqué
       * un instant), avec les lumières et le brouillard de la vraie scène : ce sont donc exactement les mêmes shaders que le
       * vrai rendu (un dessin dans une cible hors écran en compilerait d'autres). Tout est remis en l'état dans la foulée.
       * Les enfants masqués de l'objet (niveaux de détail, flammes, états de dégâts) sont aussi préchauffés.
       * Coût : une mise à jour des matrices de la scène + un dessin minuscule → à faire au chargement ou en tâche de fond.
       * @param {THREE.Object3D} object3D  @param {THREE.Camera} [camera] (défaut : ctx.camera)
       * @param {{scene?:THREE.Scene, shadows?:boolean}} [o]  shadows:false = ne pas préchauffer les shaders d'ombre
       */
      warm(object3D, camera2, o = {}) {
        const scene = o.scene || deps.getScene && deps.getScene();
        const cam = camera2 || deps.getCamera && deps.getCamera();
        if (!renderer || !object3D || !scene || !cam) return;
        let inScene = false;
        for (let p = object3D; p; p = p.parent) if (p === scene) {
          inScene = true;
          break;
        }
        const oldParent = inScene ? null : object3D.parent;
        const oldIndex = oldParent ? oldParent.children.indexOf(object3D) : -1;
        if (!inScene) scene.add(object3D);
        const mine = /* @__PURE__ */ new Set();
        object3D.traverse((m) => mine.add(m));
        const touched = [];
        const culled = [];
        scene.traverse((m) => {
          const drawable = m.isMesh || m.isLine || m.isPoints || m.isSprite;
          if (mine.has(m)) {
            if (!m.visible) {
              touched.push(m, false);
              m.visible = true;
            }
            if (m.frustumCulled) {
              culled.push(m);
              m.frustumCulled = false;
            }
          } else if (drawable && m.visible) {
            touched.push(m, true);
            m.visible = false;
          }
        });
        for (let p = object3D.parent; p && p !== scene; p = p.parent) if (!p.visible) {
          touched.push(p, false);
          p.visible = true;
        }
        const vp = shared.get("rw:warm-vp") || shared.set("rw:warm-vp", [new THREE.Vector4(), new THREE.Vector4()]).get("rw:warm-vp");
        renderer.getViewport(vp[0]);
        renderer.getScissor(vp[1]);
        const scissorTest = renderer.getScissorTest();
        const shadowMap = renderer.shadowMap;
        const prevShadowUpdate = shadowMap.needsUpdate;
        try {
          object3D.updateMatrixWorld(true);
          renderer.setScissorTest(true);
          renderer.setScissor(0, 0, 2, 2);
          renderer.setViewport(0, 0, 2, 2);
          if (o.shadows !== false && shadowMap.enabled && !shadowMap.autoUpdate) shadowMap.needsUpdate = true;
          renderer.render(scene, cam);
        } finally {
          renderer.setViewport(vp[0].x, vp[0].y, vp[0].z, vp[0].w);
          renderer.setScissor(vp[1].x, vp[1].y, vp[1].z, vp[1].w);
          renderer.setScissorTest(scissorTest);
          if (!shadowMap.autoUpdate) shadowMap.needsUpdate = prevShadowUpdate;
          for (let i = touched.length - 2; i >= 0; i -= 2) touched[i].visible = touched[i + 1];
          for (const m of culled) m.frustumCulled = true;
          if (!inScene) {
            scene.remove(object3D);
            if (oldParent) {
              oldParent.add(object3D);
              const k = oldParent.children.indexOf(object3D);
              if (oldIndex >= 0 && k !== oldIndex) {
                oldParent.children.splice(k, 1);
                oldParent.children.splice(oldIndex, 0, object3D);
              }
            }
          }
        }
      },
      /** Préchauffe plusieurs objets, un par image (budget perf.schedule). Promesse résolue à la fin ; onProgress(0..1). */
      warmMany(objects, camera2, onProgress) {
        return new Promise((resolve) => {
          const list = objects.slice();
          const total = list.length || 1;
          if (!list.length) return resolve();
          const step = () => {
            const o = list.shift();
            try {
              api.warm(o, camera2);
            } catch (e) {
              console.warn("[roadworld] pr\xE9chauffage ignor\xE9 :", e);
            }
            if (onProgress) onProgress(1 - list.length / total);
            if (!list.length) resolve();
            else if (deps.schedule) deps.schedule(step, 5);
            else setTimeout(step, 0);
          };
          if (deps.schedule) deps.schedule(step, 5);
          else setTimeout(step, 0);
        });
      },
      /** Objet partagé par clé (textures, matériaux, géométries communes) : créé une fois par factory(), jamais en double. */
      shared(key5, factory) {
        if (!shared.has(key5)) shared.set(key5, factory());
        return shared.get(key5);
      },
      /** Texture de halo : disque à dégradé radial blanc → transparent (pour sprites de flammes, phares, lueurs). Partagée. */
      radialGradient(size = 64) {
        return api.shared("rw:radial:" + size, () => {
          const c = document.createElement("canvas");
          c.width = c.height = size;
          const g = c.getContext("2d"), r = size / 2;
          const grad = g.createRadialGradient(r, r, 0, r, r, r);
          grad.addColorStop(0, "rgba(255,255,255,1)");
          grad.addColorStop(0.4, "rgba(255,255,255,0.45)");
          grad.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = grad;
          g.fillRect(0, 0, size, size);
          const t = new THREE.CanvasTexture(c);
          t.encoding = THREE.sRGBEncoding;
          return t;
        });
      },
      /** Libère une ressource (GPU compris) et la retire du cache : elle sera rechargée au prochain load(). */
      dispose(id) {
        const v = values.get(id);
        if (v) {
          if (v.isTexture) v.dispose();
          else if (v.scene) disposeObject2(v.scene);
        }
        values.delete(id);
        promises.delete(id);
      },
      /** Libère tout (changement de monde). */
      disposeAll() {
        for (const id of [...values.keys()]) api.dispose(id);
        for (const v of shared.values()) if (v && v.dispose) v.dispose();
        shared.clear();
      },
      /** Libère géométries, matériaux et textures d'un objet Three qui a les SIENS. Ne l'appelle pas sur une copie loader.gltf(id) : elle partage les siens avec le cache. */
      disposeObject: disposeObject2,
      /** Ids chargés et nombre d'objets partagés (diagnostic). */
      stats: () => ({ loaded: values.size, shared: shared.size })
    };
    return api;
  }
  var GLTF_URL, MESHOPT_URL, loadScript, newGLTFLoader, CONCURRENCY;
  var init_loader = __esm({
    "common/core/loader.js"() {
      GLTF_URL = new URL("../../vendor/three/GLTFLoader.js", window.__RW_BASE + "common/core/loader.js").href;
      MESHOPT_URL = new URL("../../vendor/meshopt/meshopt_decoder.js", window.__RW_BASE + "common/core/loader.js").href;
      loadScript = (url) => new Promise((res) => {
        if (window.MeshoptDecoder) return res();
        const s = document.createElement("script");
        s.src = url;
        s.onload = s.onerror = () => res();
        document.head.appendChild(s);
      });
      newGLTFLoader = (THREE) => {
        const l = new THREE.GLTFLoader();
        if (window.MeshoptDecoder) l.setMeshoptDecoder(window.MeshoptDecoder);
        return l;
      };
      CONCURRENCY = 4;
    }
  });

  // common/core/perf.js
  function lireAppris(gpu) {
    try {
      const m = JSON.parse(localStorage.getItem(CLE_APPRIS));
      if (m && m.gpu === gpu && Date.now() - m.quand < DUREE_APPRIS && ORDER.includes(m.tier)) return m.tier;
    } catch {
    }
    return null;
  }
  function noterAppris(gpu, tier) {
    try {
      if (tier) localStorage.setItem(CLE_APPRIS, JSON.stringify({ gpu, tier, quand: Date.now() }));
      else localStorage.removeItem(CLE_APPRIS);
    } catch {
    }
  }
  function createPerf(renderer, settings, events, opts = {}) {
    const forced = ORDER.includes(opts.forceQuality) ? opts.forceQuality : null;
    const detected = ORDER.includes(opts.startTier) ? opts.startTier : "medium";
    const gpuName = opts.gpuName || "", appris = lireAppris(gpuName);
    let startTier = appris && ORDER.indexOf(appris) < ORDER.indexOf(detected) ? appris : detected, age = 0;
    let setting = settings.get("quality");
    let auto = !forced && setting === "auto";
    let quality = forced || (auto ? startTier : ORDER.includes(setting) ? setting : startTier);
    let scale = Math.min(1, Math.max(MIN_SCALE, settings.get("resolutionScale") || 1));
    let ceiling = 1;
    let ema = 16.7, slow = 0, fast = 0, sinceRise = 99999, skip = 2, targetMs = 1e3 / 60;
    let ownChange = false;
    const queue = [];
    const stats = { fps: 60, frameMs: 16.7, drawCalls: 0, triangles: 0, geometries: 0, textures: 0 };
    const apply = () => {
      const t = TIERS[quality];
      const dpr = window.devicePixelRatio || 1;
      renderer.setPixelRatio(Math.max(0.5, Math.min(dpr, t.pixelRatio) * scale));
      api.tier = t;
      skip = Math.max(skip, 2);
    };
    function applyQuality(q) {
      auto = q === "auto";
      if (auto) {
        startTier = detected;
        noterAppris(gpuName, null);
      }
      quality = auto ? startTier : q;
      scale = 1;
      ceiling = 1;
      slow = fast = 0;
      apply();
      events.emit("perf:quality", { quality, tier: api.tier });
    }
    const api = {
      budget: { fps: 60, drawCalls: 350, triangles: 12e5 },
      stats,
      tier: TIERS[quality],
      get quality() {
        return quality;
      },
      get auto() {
        return auto;
      },
      /** Facteur de résolution actuel (1 = plein ; la résolution adaptative le baisse sous charge). */
      get resolutionScale() {
        return scale;
      },
      /** Nombre de tâches planifiées en attente. */
      get pending() {
        return queue.length;
      },
      TIERS,
      /** Change la qualité (et la mémorise dans les réglages). 'auto' = palier choisi selon le GPU + résolution adaptative. */
      setQuality(q) {
        if (!ORDER.includes(q) && q !== "auto") return;
        ownChange = true;
        try {
          settings.set("quality", q);
        } finally {
          ownChange = false;
        }
        applyQuality(q);
      },
      /** Cadence visée en ms par image (fixée par le noyau selon settings.fpsCap) : sert à juger « trop lent ». */
      setTargetMs(ms) {
        targetMs = Math.max(1e3 / 60, ms || 1e3 / 60);
      },
      /** Ignore les n prochaines mesures (reprise après pause, onglet caché, chargement). */
      skipFrames(n = 2) {
        skip = Math.max(skip, n);
      },
      /** Appelé par le noyau à chaque image avec la durée en millisecondes. */
      frame(dtMs) {
        if (skip > 0) {
          skip--;
          return;
        }
        if (dtMs > 100) dtMs = 100;
        ema += (dtMs - ema) * 0.05;
        stats.frameMs = ema;
        stats.fps = 1e3 / ema;
        sinceRise += dtMs;
        age += dtMs;
        if (!auto) return;
        if (ema > targetMs * 1.3) {
          slow += dtMs;
          fast = 0;
        } else if (ema < targetMs * 1.12) {
          fast += dtMs;
          slow = 0;
        } else {
          slow = fast = 0;
        }
        if (slow > 1500) {
          slow = 0;
          if (scale > MIN_SCALE + 1e-3) {
            scale = Math.max(MIN_SCALE, scale - 0.1);
            if (sinceRise < 8e3) ceiling = Math.max(MIN_SCALE, scale);
            apply();
          } else if (quality !== "low" && age > DELAI_APPRENTISSAGE) {
            quality = ORDER[ORDER.indexOf(quality) - 1];
            scale = 0.85;
            ceiling = 1;
            noterAppris(gpuName, quality);
            apply();
            events.emit("perf:quality", { quality, tier: api.tier });
          }
        } else if (fast > 1e4 && scale < ceiling - 1e-3) {
          fast = 0;
          sinceRise = 0;
          scale = Math.min(ceiling, scale + 0.05);
          apply();
        }
      },
      /** Appelé par le noyau APRÈS le rendu : compteurs de la dernière image dessinée. */
      afterRender() {
        const i = renderer.info;
        stats.drawCalls = i.render.calls;
        stats.triangles = i.render.triangles;
        stats.geometries = i.memory.geometries;
        stats.textures = i.memory.textures;
      },
      /**
       * Planifie un travail lourd (construction de morceaux de monde…) exécuté par petites tranches (≤ 3 ms/image au total).
       * fn() est appelée une fois par tranche ; si elle renvoie true elle sera rappelée plus tard (travail en plusieurs morceaux).
       * Retourne une fonction d'annulation. Priorité plus haute = d'abord.
       */
      schedule(fn, priority = 0) {
        const t = { fn, priority, dead: false };
        queue.push(t);
        queue.sort((a, b) => b.priority - a.priority);
        return () => {
          t.dead = true;
        };
      },
      /** Appelé par le noyau chaque image : exécute des tâches pendant au plus budgetMs (réduit si l'image est déjà lente). Renvoie le nombre de tâches exécutées. */
      runScheduled(budgetMs = 3) {
        if (!queue.length) return 0;
        let ran = 0;
        if (ema > targetMs * 1.3) budgetMs = Math.min(budgetMs, 1.5);
        const end = performance.now() + budgetMs;
        let guard = queue.length + 8;
        while (queue.length && guard-- > 0 && performance.now() < end) {
          const t = queue.shift();
          if (t.dead) continue;
          ran++;
          let again = false;
          try {
            again = t.fn() === true;
          } catch (e) {
            console.error("[roadworld] t\xE2che planifi\xE9e en \xE9chec :", e);
          }
          if (again && !t.dead) {
            queue.push(t);
            queue.sort((a, b) => b.priority - a.priority);
          }
        }
        return ran;
      }
    };
    events.on("settings:change", ({ key: key5, value }) => {
      if (ownChange) return;
      if (key5 === "quality" && !forced && value !== (auto ? "auto" : quality)) applyQuality(value);
      else if (key5 === "resolutionScale" && typeof value === "number") {
        scale = Math.min(1, Math.max(MIN_SCALE, value));
        ceiling = Math.max(ceiling, scale);
        apply();
      } else if (key5 === "*") {
        setting = settings.get("quality");
        if (!forced && setting !== (auto ? "auto" : quality)) applyQuality(setting);
      }
    });
    apply();
    return api;
  }
  var ORDER, TIERS, MIN_SCALE, CLE_APPRIS, DUREE_APPRIS, DELAI_APPRENTISSAGE;
  var init_perf = __esm({
    "common/core/perf.js"() {
      ORDER = ["low", "medium", "high"];
      TIERS = {
        low: { pixelRatio: 1, shadowMapSize: 1024, shadowDistance: 50, viewDistance: 260, density: 0.35, particles: 0.4, maxCars: 6, maxPeople: 6 },
        medium: { pixelRatio: 1.25, shadowMapSize: 2048, shadowDistance: 90, viewDistance: 500, density: 0.7, particles: 0.8, maxCars: 14, maxPeople: 16 },
        high: { pixelRatio: 1.5, shadowMapSize: 2048, shadowDistance: 130, viewDistance: 800, density: 1, particles: 1, maxCars: 22, maxPeople: 30 }
      };
      MIN_SCALE = 0.6;
      CLE_APPRIS = "rw-palier-appris";
      DUREE_APPRIS = 7 * 864e5;
      DELAI_APPRENTISSAGE = 2e4;
    }
  });

  // common/core/audio.js
  function createAudio() {
    const silentVoice = { set() {
    }, stop() {
    } };
    return {
      get context() {
        return null;
      },
      get ready() {
        return false;
      },
      unlock() {
      },
      decode() {
        return Promise.resolve(null);
      },
      play() {
        return false;
      },
      // Bip d'annonce (contrat 1.0.0) : version muette, comme le reste de l'audio.
      beep() {
        return false;
      },
      engine() {
        return silentVoice;
      },
      music() {
        return false;
      },
      stopMusic() {
      }
    };
  }
  var init_audio = __esm({
    "common/core/audio.js"() {
    }
  });

  // common/core/origin.js
  function createOrigin(events, step = STEP) {
    let ox = 0, oz = 0;
    const api = {
      /** Distance (m) à partir de laquelle on recentre. */
      step,
      get x() {
        return ox;
      },
      get z() {
        return oz;
      },
      /**
       * À appeler à chaque pas avec la position de SCÈNE de l'objet suivi (joueur / caméra).
       * Recentre si on s'est éloigné de plus de `step` mètres. Retourne true si un recentrage a eu lieu.
       */
      update(x, z) {
        if (Math.abs(x) < step && Math.abs(z) < step) return false;
        const dx = Math.abs(x) >= step ? Math.round(x / step) * step : 0;
        const dz = Math.abs(z) >= step ? Math.round(z / step) * step : 0;
        ox += dx;
        oz += dz;
        events.emit("world:rebase", { dx, dz });
        return true;
      },
      /** monde → scène. `out` optionnel pour éviter l'allocation. */
      toScene(x, z, out = {}) {
        out.x = x - ox;
        out.z = z - oz;
        return out;
      },
      /** scène → monde. */
      toWorld(x, z, out = {}) {
        out.x = x + ox;
        out.z = z + oz;
        return out;
      },
      /** Aide pour le gestionnaire de world:rebase : décale un Object3D (ou plusieurs) de −(dx, dz). */
      shift(objects, payload) {
        const list = Array.isArray(objects) ? objects : [objects];
        for (const o of list) {
          o.position.x -= payload.dx;
          o.position.z -= payload.dz;
        }
      },
      /** Remet le décalage à zéro (nouvelle partie / nouveau monde). Ne déplace rien et n'émet rien. */
      reset() {
        ox = 0;
        oz = 0;
      }
    };
    return api;
  }
  var STEP;
  var init_origin = __esm({
    "common/core/origin.js"() {
      STEP = 1e3;
    }
  });

  // common/core/color.js
  function color(hex3) {
    const THREE = window.THREE;
    const c = new THREE.Color(hex3);
    return c.convertSRGBToLinear();
  }
  var init_color = __esm({
    "common/core/color.js"() {
    }
  });

  // common/core/gpu.js
  function classifyGpu(name) {
    const r = String(name || "");
    const software = /swiftshader|llvmpipe|software|basic render|softpipe/i.test(r);
    const apple = /apple/i.test(r);
    const intelXe = /iris.*xe|\barc\b/i.test(r);
    const radeonIntegrated = /radeon(\(tm\))?\s+graphics/i.test(r) && !/\b(rx|pro|vii|xt)\b/i.test(r);
    const weakIntegrated = /intel|uhd|hd graphics|vega|mali|adreno|powervr|videocore/i.test(r) && !intelXe;
    const radeonM = /radeon\s+(6[16]0|680|740|760|780|880|890)m\b/i.test(r);
    const tinyDiscrete = /geforce\s+(gt\s?[2-7]\d{2}|210)\b|\bnvs\b|radeon\s+(hd\s?\d{4}|r5\s?\d{3})\b/i.test(r);
    const modestDiscrete = /geforce\s+(gt\s?10[13]0|mx\s?\d{3})\b|quadro\s+(k\d{3,4}|p[46]\d{2})\b/i.test(r);
    const integrated = apple || intelXe || weakIntegrated || radeonIntegrated || radeonM;
    let tier = "medium";
    if (software) tier = "low";
    else if (apple) tier = "high";
    else if (tinyDiscrete) tier = "low";
    else if (intelXe || radeonIntegrated || radeonM || modestDiscrete) tier = "medium";
    else if (weakIntegrated) tier = "low";
    else if (/nvidia|geforce|rtx|gtx|radeon|amd/i.test(r)) tier = "high";
    return { software, integrated, tier };
  }
  function detectGpu() {
    const info = { renderer: "", vendor: "", integrated: false, software: false, tier: "medium", webgl: false };
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl") || c.getContext("experimental-webgl");
      if (!gl) return info;
      info.webgl = true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      info.renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || "");
      info.vendor = String(ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR) || "");
      const lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
    } catch (e) {
      return info;
    }
    return { ...info, ...classifyGpu(info.renderer) };
  }
  var init_gpu = __esm({
    "common/core/gpu.js"() {
    }
  });

  // common/core/loop.js
  function createLoop(h2) {
    const { ctx: ctx2, game, perf, input, overlay } = h2;
    let raf = 0, stopped = true;
    let last = 0, nextTick = 0, acc = 0, wasPaused = false;
    let dirty = true, lastPausedDraw = 0;
    const capMs = () => {
      if (ctx2.paused) return PAUSE_CAP_MS;
      const cap = ctx2.settings.get("fpsCap");
      return cap > 0 ? 1e3 / cap : 0;
    };
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (stopped) return;
      if (document.hidden || h2.isSuspended()) {
        last = 0;
        nextTick = 0;
        return;
      }
      const cap = capMs();
      if (cap) {
        if (now < nextTick - TOL) return;
        nextTick += cap;
        if (nextTick < now - cap) nextTick = now;
      } else nextTick = now;
      const dtMs = last ? now - last : 1e3 * STEP2;
      last = now;
      const dt = Math.min(0.1, dtMs / 1e3);
      try {
        if (h2.onFrameStart) h2.onFrameStart();
        input.poll();
        if (input.pressed("pause")) {
          input.consume("pause");
          ctx2.paused ? ctx2.resume() : ctx2.pause();
        }
        if (!ctx2.paused) {
          if (wasPaused) {
            wasPaused = false;
            acc = 0;
            perf.skipFrames(3);
          }
          perf.frame(dtMs);
          acc += dt * ctx2.time.scale;
          let n = 0;
          while (acc >= STEP2 && n < MAX_STEPS) {
            acc -= STEP2;
            n++;
            ctx2.time.now += STEP2;
            try {
              game.update(STEP2);
            } finally {
              input.endStep();
            }
          }
          if (n === MAX_STEPS) acc = 0;
          if (game.render) game.render(acc / STEP2);
        } else {
          wasPaused = true;
          input.endStep();
        }
      } catch (e) {
        h2.onError(e);
      }
      try {
        if (perf.runScheduled(3)) dirty = true;
        if (!ctx2.paused || dirty || now - lastPausedDraw >= PAUSE_REDRAW_MS) {
          dirty = false;
          lastPausedDraw = now;
          ctx2.renderer.render(ctx2.scene, ctx2.camera);
          perf.afterRender();
          overlay.update(now);
        }
      } catch (e) {
        h2.onError(e);
      }
    }
    return {
      start() {
        if (!stopped) return;
        stopped = false;
        perf.skipFrames(3);
        raf = requestAnimationFrame(frame);
      },
      stop() {
        stopped = true;
        cancelAnimationFrame(raf);
      },
      /** Après une pause longue / onglet caché / perte de contexte : repart d'un temps propre (pas de gros pas de simulation). */
      resetTiming() {
        last = 0;
        nextTick = 0;
        acc = 0;
        dirty = true;
        perf.skipFrames(3);
      },
      /** L'image a changé (en pause) : à redessiner au prochain passage. Sans effet en jeu (tout est redessiné à chaque image). */
      invalidate() {
        dirty = true;
      }
    };
  }
  var STEP2, MAX_STEPS, TOL, PAUSE_CAP_MS, PAUSE_REDRAW_MS;
  var init_loop = __esm({
    "common/core/loop.js"() {
      STEP2 = 1 / 60;
      MAX_STEPS = 5;
      TOL = 1.5;
      PAUSE_CAP_MS = 50;
      PAUSE_REDRAW_MS = 1e3;
    }
  });

  // common/core/debug.js
  function createErrorBanner(debug) {
    let box2 = null;
    const seen = /* @__PURE__ */ new Map();
    const lines = [];
    const ignore = /ResizeObserver loop|^Script error\.?$/i;
    function show(msg, logged) {
      msg = String(msg || "erreur inconnue").trim();
      if (ignore.test(msg)) return;
      const n = (seen.get(msg) || 0) + 1;
      seen.set(msg, n);
      if (n > 1) {
        const i = lines.findIndex((l) => l.msg === msg);
        if (i >= 0) lines[i].n = n;
      } else {
        lines.push({ msg, n });
        if (lines.length > 4) lines.shift();
      }
      if (!box2) {
        box2 = document.createElement("pre");
        box2.style.cssText = "position:fixed;left:8px;bottom:8px;margin:0;padding:10px 12px;background:" + INK + ";color:" + ALERT + ";font:12px/1.4 monospace;z-index:99;max-width:min(90vw,820px);max-height:40vh;overflow:auto;white-space:pre-wrap;border:2px solid " + ALERT + ";cursor:pointer";
        box2.title = "Cliquer pour fermer";
        box2.addEventListener("click", () => {
          box2.remove();
          box2 = null;
          lines.length = 0;
          seen.clear();
        });
        document.body.appendChild(box2);
      }
      box2.textContent = lines.map((l) => (l.n > 1 ? "(\xD7" + l.n + ") " : "") + l.msg).join("\n\n");
      if (!logged) console.error("[roadworld]", msg);
    }
    const text = (e) => {
      if (e && e.stack && debug) return String(e.stack).split("\n").slice(0, 7).join("\n");
      return String(e && (e.message || e.reason) || e);
    };
    addEventListener("error", (e) => show(text(e.error || e.message), true));
    addEventListener("unhandledrejection", (e) => show(text(e.reason), true));
    return { show, text };
  }
  function showFatal(title, detail) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:" + INK + ";color:" + PAPER + ";z-index:100;font:16px/1.5 'RW Text','Pixelify Sans',system-ui,sans-serif;padding:24px;text-align:center";
    const card = document.createElement("div");
    card.style.cssText = "max-width:520px";
    const h2 = document.createElement("h1");
    h2.textContent = title;
    h2.style.cssText = "margin:0 0 12px;font:400 26px/1.2 'RW Pixel','Silkscreen',system-ui,sans-serif;color:" + YELLOW + ";text-wrap:balance";
    const p = document.createElement("p");
    p.textContent = detail.replace(/« /g, "\xAB\xA0").replace(/ »/g, "\xA0\xBB");
    p.style.cssText = "margin:0 0 16px;white-space:pre-wrap;text-wrap:pretty;font:400 16px/1.5 'RW Text','Pixelify Sans',system-ui,sans-serif";
    const a = document.createElement("a");
    a.textContent = "Recharger la page";
    a.href = location.href;
    a.style.cssText = "color:" + INK + ";background:" + YELLOW + ";padding:10px 16px;text-decoration:none;font:400 16px/1.2 'RW Pixel','Silkscreen',system-ui,sans-serif;border:3px solid " + PAPER + ";display:inline-block";
    card.append(h2, p, a);
    d.appendChild(card);
    document.body.appendChild(d);
    return d;
  }
  function createStatusStrip() {
    let el4 = null;
    const root2 = document.documentElement.style;
    return {
      show(text) {
        if (!el4) {
          el4 = document.createElement("div");
          el4.style.cssText = "position:fixed;top:0;left:0;right:0;padding:8px 12px;background:" + YELLOW + ";color:" + INK + ";font:700 14px system-ui,sans-serif;text-align:center;z-index:98";
          document.body.appendChild(el4);
        }
        el4.textContent = text;
        el4.style.display = "block";
        root2.setProperty("--rw-strip-h", el4.offsetHeight + "px");
      },
      hide() {
        if (el4) el4.style.display = "none";
        root2.setProperty("--rw-strip-h", "0px");
      }
    };
  }
  function estimateGpuMB(scene) {
    const seen = /* @__PURE__ */ new Set();
    let bytes = 0;
    scene.traverse((o) => {
      const g = o.geometry;
      if (g && !seen.has(g.uuid)) {
        seen.add(g.uuid);
        for (const k in g.attributes) {
          const a = g.attributes[k];
          if (a && a.array) bytes += a.array.byteLength;
        }
        if (g.index && g.index.array) bytes += g.index.array.byteLength;
      }
      const mats3 = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats3) for (const k in m) {
        const t = m[k];
        if (t && t.isTexture && !seen.has(t.uuid)) {
          seen.add(t.uuid);
          const im = t.image;
          const w = im && (im.width || im.videoWidth) || 0, h2 = im && (im.height || im.videoHeight) || 0;
          bytes += w * h2 * 4 * (t.generateMipmaps ? 1.34 : 1);
        }
      }
    });
    return bytes / 1048576;
  }
  function createOverlay(ctx2, { force = false, debug = false } = {}) {
    let el4 = null, last = "", nextText = 0, nextMem = 0, mem = 0;
    const visible2 = () => force || !!ctx2.settings.get("showFps");
    function ensure() {
      if (el4) return el4;
      el4 = document.createElement("pre");
      el4.style.cssText = "position:fixed;top:calc(6px + var(--rw-strip-h, 0px));left:6px;margin:0;padding:6px 8px;background:" + INK + ";color:" + PAPER + ";font:12px/1.35 monospace;z-index:97;pointer-events:none;white-space:pre";
      document.body.appendChild(el4);
      return el4;
    }
    addEventListener("keydown", (e) => {
      if (e.key !== "F3") return;
      e.preventDefault();
      ctx2.settings.set("showFps", !ctx2.settings.get("showFps"));
    });
    return {
      /** Appelé par le noyau à chaque image rendue. */
      update(now) {
        if (!visible2()) {
          if (el4 && el4.style.display !== "none") el4.style.display = "none";
          return;
        }
        if (now < nextText) return;
        nextText = now + 250;
        const e = ensure();
        if (e.style.display === "none") e.style.display = "block";
        const p = ctx2.perf, s = p.stats;
        if (now >= nextMem) {
          nextMem = now + 2e3;
          mem = estimateGpuMB(ctx2.scene);
        }
        const cap = ctx2.settings.get("fpsCap");
        const rows = [
          s.fps.toFixed(0).padStart(3) + " i/s   " + s.frameMs.toFixed(1) + " ms   (plafond " + (cap ? cap : "aucun") + ")",
          "appels " + s.drawCalls + "   triangles " + (s.triangles >= 1e3 ? (s.triangles / 1e3).toFixed(0) + " k" : s.triangles),
          "g\xE9om\xE9tries " + s.geometries + "   textures " + s.textures + "   GPU \u2248 " + mem.toFixed(0) + " Mo",
          "qualit\xE9 " + p.quality + (p.auto ? " (auto)" : "") + "   r\xE9solution \xD7" + p.resolutionScale.toFixed(2) + "   ratio " + ctx2.renderer.getPixelRatio().toFixed(2)
        ];
        const heap = performance && performance.memory;
        if (heap) rows.push("m\xE9moire JS " + (heap.usedJSHeapSize / 1048576).toFixed(0) + " Mo");
        if (debug) {
          rows.push("GPU : " + (ctx2.gpu.renderer || "inconnu") + (ctx2.gpu.software ? " [logiciel]" : ""));
          rows.push("origine (" + ctx2.origin.x + ", " + ctx2.origin.z + ")   pause " + (ctx2.paused ? "oui" : "non") + "   t\xE2ches " + p.pending);
        }
        const txt = rows.join("\n");
        if (txt !== last) {
          last = txt;
          e.textContent = txt;
        }
      }
    };
  }
  var INK, PAPER, ALERT, YELLOW;
  var init_debug = __esm({
    "common/core/debug.js"() {
      INK = "#12120e";
      PAPER = "#f4f2e9";
      ALERT = "#f05b58";
      YELLOW = "#fad24c";
    }
  });

  // common/ui/dom.js
  function h(tag, props, ...kids) {
    const el4 = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === "class") el4.className = v;
        else if (k === "text") el4.textContent = v;
        else if (k === "html") el4.innerHTML = v;
        else if (k === "on") for (const [ev, fn] of Object.entries(v)) el4.addEventListener(ev, fn);
        else if (k === "style") {
          for (const [n, val] of Object.entries(v)) {
            if (n.startsWith("--")) el4.style.setProperty(n, val);
            else el4.style[n] = val;
          }
        } else if (k === "data") Object.assign(el4.dataset, v);
        else if (k === "attrs") for (const [a, val] of Object.entries(v)) el4.setAttribute(a, val);
        else el4[k] = v;
      }
    }
    append(el4, kids);
    return el4;
  }
  function append(el4, kids) {
    for (const k of kids.flat(3)) {
      if (k == null || k === false) continue;
      el4.appendChild(typeof k === "object" ? k : document.createTextNode(String(k)));
    }
    return el4;
  }
  function clear(el4) {
    while (el4.firstChild) el4.removeChild(el4.firstChild);
    return el4;
  }
  function setText(el4, text) {
    const t = String(text);
    if (el4.textContent !== t) el4.textContent = t;
  }
  function setVar(el4, name, value) {
    const v = String(value);
    if (el4.style.getPropertyValue(name) !== v) el4.style.setProperty(name, v);
  }
  function setClass(el4, cls, on) {
    if (el4.classList.contains(cls) !== !!on) el4.classList.toggle(cls, !!on);
  }
  function root() {
    let r = document.getElementById("rw-ui");
    if (!r) {
      r = h("div", { attrs: { id: "rw-ui" } });
      r.addEventListener("keydown", (e) => {
        if (NAV_KEYS.has(e.key)) e.stopPropagation();
      });
      document.body.appendChild(r);
    }
    return r;
  }
  function ensureTheme(ctx2, fallback) {
    if (document.body.dataset.theme) return;
    const id = ctx2 && ctx2.game && ctx2.game.id || fallback;
    if (id === "arcade" || id === "libre" || id === "goofy") document.body.dataset.theme = id;
  }
  function arrowNav(container) {
    container.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowDown" || e.key === "s" ? 1 : e.key === "ArrowUp" || e.key === "z" ? -1 : 0;
      if (!d || e.target instanceof HTMLInputElement && !["checkbox", "range"].includes(e.target.type)) return;
      const items = [...container.querySelectorAll('button:not([disabled]), input:not([type=file]), [tabindex="0"]')].filter((x) => !x.closest("[hidden]") && x.getClientRects().length > 0);
      const i = items.indexOf(document.activeElement);
      const next = items[(i + d + items.length) % items.length];
      if (next) {
        next.focus();
        e.preventDefault();
        e.stopPropagation();
      }
    });
  }
  var NAV_KEYS;
  var init_dom = __esm({
    "common/ui/dom.js"() {
      NAV_KEYS = /* @__PURE__ */ new Set(["Tab", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
    }
  });

  // common/ui/icons.js
  function icon(name, cls = "rw-ico") {
    const key5 = name + cls;
    let s = cache.get(key5);
    if (s) return s;
    const g = G[name] || G.star, w = Math.max(...g.map((r) => r.length)), hh = g.length;
    let d = "";
    g.forEach((row2, y) => {
      for (let x = 0; x < row2.length; ) {
        if (row2[x] !== "X") {
          x++;
          continue;
        }
        let e = x;
        while (row2[e] === "X") e++;
        d += `M${x} ${y}h${e - x}v1h-${e - x}z`;
        x = e;
      }
    });
    s = `<svg class="${cls}" viewBox="0 0 ${w} ${hh}" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
    cache.set(key5, s);
    return s;
  }
  var G, iconNames, cache;
  var init_icons = __esm({
    "common/ui/icons.js"() {
      G = {
        heart: [".XX...XX.", "XXXX.XXXX", "XXXXXXXXX", "XXXXXXXXX", ".XXXXXXX.", "..XXXXX..", "...XXX...", "....X...."],
        engine: ["..XXXX....", "..XXXX....", "XXXXXXXXX.", "XXXXXXXXXX", "XXXXXXXXXX", "XXXXXXXXX.", "..XXXXX..."],
        shield: ["XXXXXXXX", "XXXXXXXX", "XXX..XXX", "XXX..XXX", "XXXXXXXX", ".XXXXXX.", ".XXXXXX.", "..XXXX..", "...XX..."],
        play: ["XX.....", "XXXX...", "XXXXXX.", "XXXXXXXX", "XXXXXXXXX", "XXXXXXXX", "XXXXXX.", "XXXX...", "XX....."],
        back: [".....XX", "...XXXX", ".XXXXXX", "XXXXXXXX", "XXXXXXXXX", "XXXXXXXX", ".XXXXXX", "...XXXX", ".....XX"],
        lock: ["..XXXXXX..", ".XX....XX.", ".XX....XX.", "XXXXXXXXXX", "XXXXXXXXXX", "XXXX..XXXX", "XXXX..XXXX", "XXXXXXXXXX", "XXXXXXXXXX"],
        car: ["....XXXXX....", "...XXXXXXX...", "..XXXXXXXXX..", "XXXXXXXXXXXXX", "XXXXXXXXXXXXX", "XXXXXXXXXXXXX", ".XXX.....XXX.", "..X.......X.."],
        cart: ["XX.........", ".X.........", ".XXXXXXXXXX", "..XXXXXXXX.", "..XXXXXXXX.", "...XXXXXX..", "...XXXXXX..", "...........", "...XX..XX.."],
        bolt: ["....XXX", "...XXX.", "..XXX..", ".XXXXXX", "XXXXXX.", "..XXX..", ".XX....", "XX....."],
        flame: ["....X...", "...XX...", "..XXX.X.", ".XXXXXXX", ".XXXXXXX", "XXXXXXXX", "XXXXXXXX", ".XXXXXX.", "..XXXX.."],
        jump: ["....X....", "...XXX...", "..XXXXX..", ".XXXXXXX.", "...XXX...", "...XXX...", "...XXX...", ".XXXXXXX."],
        exit: ["XXXXX....", "X...X.X..", "X...X.XX.", "X...XXXXX", "X...XXXXX", "X...X.XX.", "X...X.X..", "XXXXX...."],
        siren: ["...XXX...", "..XXXXX..", ".XXXXXXX.", ".XXXXXXX.", "XXXXXXXXX", "XXXXXXXXX"],
        note: ["XXXXXXXXXX", "X.XXXXXX.X", "X.XX..XX.X", "X.XXXXXX.X", "X.XXXXXX.X", "XXXXXXXXXX"],
        gear: ["...XX...", "X.XXXX.X", ".XXXXXX.", "XXX..XXX", "XXX..XXX", ".XXXXXX.", "X.XXXX.X", "...XX..."],
        key: [".XXX......", "X...X.....", "X...XXXXXX", "X...X.X.X.", ".XXX......"],
        star: ["....X....", "....X....", "...XXX...", "XXXXXXXXX", ".XXXXXXX.", "..XXXXX..", ".XXX.XXX.", ".XX...XX."],
        fire: ["..XXX..", ".XXXXX.", ".XXXXX.", ".XXXXX.", "XXXXXXX", "XXXXXXX", "XXXXXXX"],
        camera: ["..XXX...", "XXXXXXXX", "X.XXX..X", "X.X.X..X", "X.XXX..X", "XXXXXXXX"],
        check: [".......X", "......XX", "X....XX.", "XX..XX..", ".XXXX...", "..XX...."],
        cross: ["XX....XX", "XXX..XXX", ".XXXXXX.", "..XXXX..", ".XXXXXX.", "XXX..XXX", "XX....XX"],
        pin: ["..XXXX..", ".XXXXXX.", ".XX..XX.", ".XXXXXX.", "..XXXX..", "..XXXX..", "...XX...", "...XX..."]
      };
      iconNames = Object.keys(G);
      cache = /* @__PURE__ */ new Map();
    }
  });

  // common/ui/stars.js
  function starPoints() {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const a = (-90 + k * 36) * Math.PI / 180, r = k % 2 === 0 ? 11 : 4.6;
      pts.push((12 + r * Math.cos(a)).toFixed(2) + "," + (12.8 + r * Math.sin(a)).toFixed(2));
    }
    return pts.join(" ");
  }
  function makeStar() {
    const i = document.createElement("i");
    i.className = "rw-star";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const poly = document.createElementNS(NS, "polygon");
    poly.setAttribute("points", POINTS);
    svg.appendChild(poly);
    i.appendChild(svg);
    return i;
  }
  function createStars(o = {}) {
    const max = Math.max(1, Math.min(6, Math.round(Number(o.max) || 5)));
    const el4 = document.createElement("span");
    el4.className = "rw-stars";
    el4.setAttribute("aria-label", "Niveau de recherche");
    const list = Array.from({ length: max }, makeStar);
    list.forEach((s) => el4.appendChild(s));
    const api = {
      el: el4,
      max,
      /** level : étoiles acquises (0 à max) ; searching : la police cherche (clignotement). */
      set(level, searching = false) {
        const n = Math.max(0, Math.min(max, Math.round(Number(level) || 0)));
        list.forEach((s, i) => s.classList.toggle("is-on", i < n));
        el4.classList.toggle("is-off", n === 0);
        el4.classList.toggle("is-searching", !!searching && n > 0);
        el4.setAttribute("aria-label", "Niveau de recherche : " + n + " sur " + max);
      }
    };
    api.set(o.level || 0, o.searching);
    return api;
  }
  var NS, POINTS;
  var init_stars = __esm({
    "common/ui/stars.js"() {
      NS = "http://www.w3.org/2000/svg";
      POINTS = starPoints();
    }
  });

  // common/ui/money.js
  function createOdometer(suffix = "") {
    const el4 = h("span", { class: "rw-od rw-num", attrs: { "aria-live": "off" } });
    let cols = [], current = null, label = null;
    const strip = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";
    function build(digits) {
      el4.textContent = "";
      cols = [];
      for (let i = 0; i < digits.length; i++) {
        const i1 = h("i", { text: strip });
        const col = h("span", { class: "rw-od-d" }, i1);
        col.style.setProperty("--k", String(digits.length - 1 - i));
        cols.push(col);
        el4.appendChild(col);
      }
      if (suffix) el4.appendChild(h("small", { text: suffix }));
    }
    return {
      el: el4,
      /** Affiche la valeur (entier ≥ 0). `instant` : sans défilement. */
      set(v, instant) {
        v = Math.max(0, Math.floor(Number(v) || 0));
        if (v === current) return;
        const s = String(v);
        const prev = current == null ? -1 : String(current).length;
        current = v;
        if (s.length !== prev) {
          build(s);
          if (instant !== false) el4.classList.add("is-instant");
        } else if (instant) el4.classList.add("is-instant");
        for (let i = 0; i < cols.length; i++) {
          const d = s[i];
          if (cols[i].dataset.d !== d) {
            cols[i].dataset.d = d;
            cols[i].style.setProperty("--d", d);
          }
        }
        el4.setAttribute("aria-label", s);
        if (el4.classList.contains("is-instant")) requestAnimationFrame(() => requestAnimationFrame(() => el4.classList.remove("is-instant")));
      },
      get value() {
        return current;
      }
    };
  }
  function gainLine(amount) {
    const root2 = document.getElementById("rw-ui") || document.body;
    let feed = root2.querySelector(".rw-gains");
    if (!feed) {
      feed = h("div", { class: "rw-gains", attrs: { "aria-live": "off" } });
      root2.appendChild(feed);
    }
    const line = h("div", { class: "rw-gain rw-num", text: "+" + Math.round(Number(amount) || 0) + " $" });
    feed.appendChild(line);
    while (feed.children.length > 4) feed.firstChild.remove();
    setTimeout(() => line.classList.add("is-out"), 1400);
    setTimeout(() => line.remove(), 1800);
  }
  function createBanknotes(ctx2) {
    let active = 0;
    const reduced = () => !!(ctx2.settings && ctx2.settings.get && ctx2.settings.get("reducedMotion"));
    function cashTarget() {
      const el4 = document.querySelector("[data-hud-cash]");
      if (el4) {
        const r = el4.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, el: el4 };
      }
      return { x: innerWidth / 2, y: innerHeight * 0.06, el: null };
    }
    return function banknote(from, amount) {
      const to = cashTarget();
      const bump = () => {
        if (to.el && to.el.animate && !reduced()) to.el.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], { duration: 260, easing: "steps(3)" });
      };
      if (reduced() || !document.body.animate || active > 40) {
        bump();
        return;
      }
      const n = Math.max(1, Math.min(6, Math.ceil(Math.log10(Math.max(10, amount || 10)))));
      const w = Math.max(48, innerWidth * 0.042);
      const layer = h("div", { class: "rw-bills" });
      document.getElementById("rw-ui")?.appendChild(layer) || document.body.appendChild(layer);
      gainLine(amount);
      let left = n;
      for (let i = 0; i < n; i++) {
        const b = h("div", { class: "rw-bill", html: BILL });
        b.style.cssText = `left:${from.x - w / 2}px;top:${from.y - w / 4}px;width:${w}px;height:${w / 2}px`;
        layer.appendChild(b);
        active++;
        const side = (Math.random() - 0.5) * w * 3, hop = w * (1.2 + Math.random() * 0.8);
        const tx = to.x - from.x, ty = to.y - from.y;
        const P2 = (x, y, ry, s, o) => ({ transform: `translate(${x}px,${y}px) perspective(500px) rotateY(${ry}deg) scale(${s})`, opacity: o });
        const a = b.animate([
          { ...P2(0, 0, 0, 0.5, 0), offset: 0, easing: "ease-out" },
          { ...P2(side * 0.6, -hop, 270, 1, 1), offset: 0.14, easing: "ease-in" },
          { ...P2(side, 0, 540, 1, 1), offset: 0.3, easing: "ease-out" },
          { ...P2(side * 1.15, -hop * 0.35, 720, 1, 1), offset: 0.4, easing: "ease-in" },
          { ...P2(side * 1.25, 0, 900, 1, 1), offset: 0.48 },
          { ...P2(side * 1.25, 0, 900, 1, 1), offset: 0.6, easing: "steps(8, end)" },
          { ...P2(tx, ty, 1620, 0.45, 1), offset: 0.98 },
          { ...P2(tx, ty, 1620, 0.45, 0), offset: 1 }
        ], { duration: 1500, delay: i * 90, fill: "both" });
        a.onfinish = () => {
          b.remove();
          active--;
          if (--left === 0) {
            bump();
            layer.remove();
          }
        };
      }
    };
  }
  var BILL;
  var init_money = __esm({
    "common/ui/money.js"() {
      init_dom();
      BILL = (() => {
        const r = (x, y, w, hh, f) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" style="fill:${f}"/>`;
        return '<svg viewBox="0 0 24 12" shape-rendering="crispEdges" aria-hidden="true">' + r(0, 0, 24, 12, "var(--rw-ink)") + r(1, 1, 22, 10, "var(--rw-money)") + r(2, 2, 20, 8, "var(--rw-teal)") + r(3, 3, 18, 6, "var(--rw-money-light)") + r(9, 3, 6, 6, "var(--rw-ink)") + r(10, 4, 4, 4, "var(--rw-yellow)") + r(11, 5, 2, 2, "var(--rw-yellow-deep)") + r(4, 4, 3, 1, "var(--rw-teal)") + r(4, 7, 3, 1, "var(--rw-teal)") + r(17, 4, 3, 1, "var(--rw-teal)") + r(17, 7, 3, 1, "var(--rw-teal)") + r(1, 1, 22, 1, "var(--rw-money-pale)") + "</svg>";
      })();
    }
  });

  // common/ui/hud.js
  function parseKeys(text) {
    let rest = String(text), title = "";
    const m = /^([^:·]{2,20}) : (.+)$/.exec(rest);
    if (m) {
      title = m[1];
      rest = m[2];
    }
    const keys = rest.split(" \xB7 ").map((part) => KEY2.exec(part));
    return keys.length >= 3 && keys.every(Boolean) ? { title, keys: keys.map((k) => [k[1], k[2]]) } : null;
  }
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" || a.nodeType || b.nodeType) return false;
    const ka = Object.keys(a);
    if (ka.length !== Object.keys(b).length) return false;
    for (const k of ka) if (!same(a[k], b[k])) return false;
    return true;
  }
  function createHud(ctx2) {
    let el4 = null, layout = null, refs = {}, mini = null, minimapTimer = 0;
    const values = {};
    const handlers = { action: null };
    const starApi = /* @__PURE__ */ new WeakMap();
    const mkLamps = (max = 6) => {
      const st = createStars({ max });
      st.el.classList.add("h-lamps");
      starApi.set(st.el, st);
      return st.el;
    };
    const mkMap = () => h("div", { class: "h-map" });
    const mkSlots = () => h("div", { class: "h-slots" });
    const mkAction = () => {
      const b = h("button", { class: "rw-btn rw-btn--square h-action", attrs: { type: "button", "aria-label": "Action" }, hidden: true });
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        b.classList.add("is-down");
        handlers.action && handlers.action();
      });
      const up = () => b.classList.remove("is-down");
      b.addEventListener("pointerup", up);
      b.addEventListener("pointerleave", up);
      return b;
    };
    const mkScore = () => h("div", { class: "h-score rw-num", text: "0" });
    const mkCash = () => {
      const od = createOdometer();
      refs.odometer = od;
      return h("div", { class: "h-cash", data: { hudCash: "1" } }, od.el);
    };
    const mkTimer = () => h("div", { class: "h-timer rw-num", hidden: true });
    const mkHealth = () => h("div", { class: "h-health is-full", hidden: true }, h("span", { class: "h-tt", text: "VIE" }), h("div", { class: "rw-bar rw-bar--ticks" }, h("i")));
    const mkSpeed = () => h("div", { class: "h-speed rw-num", hidden: true });
    const mkAmmo = () => h("div", { class: "h-ammo rw-num", hidden: true });
    const mkNitro = () => h("div", { class: "g-bar", hidden: true }, h("span", { class: "h-tt", text: "NITRO" }), h("div", { class: "rw-bar", style: { "--c": "var(--rw-sky)" } }, h("i")));
    const mkHint = () => h("div", { class: "h-hint", hidden: true });
    const mkDock = (health, speed, ammo, nitro) => h("div", { class: "h-dock" }, health, h("div", { class: "h-mid" }, speed, ammo), nitro);
    const BUILD2 = {
      arcade() {
        const score = mkScore(), cash = mkCash(), map = mkMap(), slots = mkSlots(), lamps = mkLamps(6), timer = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint();
        Object.assign(refs, { score, map, slots, lamps, timer, action: act, health, speed, ammo, nitro, hint });
        return [
          h("div", { class: "a-tl" }, map, h("div", { class: "h-info" }, score, cash), slots),
          h("div", { class: "a-tc" }, lamps),
          h("div", { class: "a-tr" }, timer),
          h("div", { class: "a-br" }, act),
          mkDock(health, speed, ammo, nitro),
          hint
        ];
      },
      libre() {
        const cash = mkCash(), map = mkMap(), timer = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), nitro = mkNitro(), hint = mkHint(), slots = mkSlots();
        Object.assign(refs, { map, timer, action: act, health, speed, nitro, hint, slots, lamps: mkLamps() });
        act.classList.add("rw-btn--small");
        return [h("div", { class: "l-tl" }, map), h("div", { class: "l-tr" }, cash, timer), mkDock(health, speed, null, nitro), h("div", { class: "l-br" }, act), hint];
      },
      goofy() {
        const cash = mkCash(), score = mkScore(), lamps = mkLamps(5), timer = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint(), map = mkMap(), slots = mkSlots();
        const sign = h("div", { class: "g-sign rw-pixel-text" }, h("span", { text: "Plaines" }), h("span", { text: "Conduite" }));
        const cnt = (cls, ic) => {
          const v = h("b", { class: "rw-num", text: "0" });
          return { v, el: h("div", { class: "g-c " + cls, html: icon(ic) }, v) };
        };
        const an = cnt("an", "heart"), ca = cnt("ca", "car"), pe = cnt("pe", "jump"), po = cnt("po", "siren");
        const help = h("ul", { class: "g-help" });
        const panel = h("aside", { class: "g-panel", attrs: { "aria-label": "Aide" } }, sign, h("div", { class: "g-counters" }, an.el, ca.el, pe.el, po.el), help, h("div", { class: "g-foot" }, "Touche ", h("kbd", { text: "H" }), " : masquer ce panneau"));
        Object.assign(refs, { panel, sign, counters: { animals: an.v, cars: ca.v, people: pe.v, police: po.v }, help, score, lamps, timer, action: act, health, speed, ammo, nitro, hint, map, slots });
        score.hidden = true;
        return [
          panel,
          h("div", { class: "g-tc" }, lamps),
          h("div", { class: "g-top" }, cash, timer),
          mkDock(health, speed, ammo, nitro),
          h("div", { class: "g-br" }, act),
          hint
        ];
      },
      minimal() {
        const cash = mkCash(), speed = mkSpeed(), hint = mkHint(), timer = mkTimer(), act = mkAction();
        Object.assign(refs, { speed, hint, timer, action: act, lamps: mkLamps(), slots: mkSlots(), health: mkHealth() });
        act.classList.add("rw-btn--small");
        return [h("div", { class: "m-tr" }, cash, timer), h("div", { class: "m-br" }, speed, act), hint];
      }
    };
    const APPLY = {
      score: (v) => refs.score && setText(refs.score, Math.floor(Number(v) || 0)),
      cash: (v) => refs.odometer && refs.odometer.set(v),
      timer(v) {
        const t = refs.timer;
        if (!t) return;
        t.hidden = v == null;
        if (v == null) return;
        const txt = typeof v === "number" ? String(Math.max(0, Math.floor(v))) : String(v);
        if (t.dataset.v === txt) return;
        t.dataset.v = txt;
        t.textContent = "";
        t.append(txt, h("small", { text: typeof v === "number" ? "s" : "" }));
      },
      /** Niveau de recherche : un nombre (0 à max) ou { level, searching } ; searching fait clignoter les étoiles. */
      wanted(v) {
        const st = refs.lamps && starApi.get(refs.lamps);
        if (!st) return;
        const level = v && typeof v === "object" ? v.level : v;
        st.set(level, !!(v && typeof v === "object" && v.searching));
      },
      health(v) {
        const hb = refs.health;
        if (!hb) return;
        const p = clamp(Number(v), 0, 1);
        hb.hidden = !(v != null);
        setClass(hb, "is-full", p >= 1);
        const bar = hb.querySelector(".rw-bar");
        setVar(bar.firstChild, "--v", p.toFixed(3));
        setClass(bar, "is-low", p < 0.3);
      },
      speed(v) {
        const s = refs.speed;
        if (!s) return;
        s.hidden = v == null;
        if (v == null) return;
        const n = String(Math.round(Number(v) || 0));
        if (s.dataset.v === n) return;
        s.dataset.v = n;
        s.textContent = "";
        s.append(n);
      },
      ammo(v) {
        const a = refs.ammo;
        if (!a) return;
        a.hidden = v == null;
        if (v != null) setText(a, typeof v === "object" ? `${v.mag} / ${v.total}` : v);
      },
      nitro(v) {
        const n = refs.nitro;
        if (!n) return;
        n.hidden = v == null;
        if (v != null) setVar(n.lastChild.firstChild, "--v", clamp(Number(v), 0, 1).toFixed(3));
      },
      hint(v) {
        const e = refs.hint;
        if (!e) return;
        e.hidden = !v;
        if (!v || e._raw === v) return;
        e._raw = v;
        const p = parseKeys(v);
        e.classList.toggle("is-keys", !!p);
        if (!p) {
          e.textContent = v;
          return;
        }
        e.textContent = "";
        if (p.title) e.append(h("b", { class: "h-key-title", text: p.title }));
        for (const [k, label] of p.keys) e.append(h("span", { class: "h-key" }, h("kbd", { text: k }), h("span", { text: label })));
      },
      slots(list) {
        const box2 = refs.slots;
        if (!box2) return;
        list = Array.isArray(list) ? list : [];
        while (box2.children.length < list.length) box2.appendChild(h("div", { class: "h-slot" }, h("span"), h("b"), h("i")));
        while (box2.children.length > list.length) box2.lastChild.remove();
        list.forEach((it, i) => {
          const s = box2.children[i], o = typeof it === "string" ? { icon: it } : it || {};
          const ic = s.firstChild;
          if (ic.dataset.k !== (o.icon || o.label || "")) {
            ic.dataset.k = o.icon || o.label || "";
            ic.innerHTML = o.icon ? icon(o.icon) : "";
            if (!o.icon && o.label) ic.textContent = o.label;
          }
          setText(s.children[1], o.count != null ? o.count : "");
          setVar(s.lastChild, "--cd", clamp(Number(o.cooldown) || 0, 0, 1).toFixed(2));
        });
      },
      minimap(v) {
        if (minimapTimer) {
          clearInterval(minimapTimer);
          minimapTimer = 0;
        }
        const box2 = refs.map;
        if (!box2) return;
        box2.textContent = "";
        mini = null;
        if (!v) return;
        if (v.nodeType === 1) {
          v.classList.add("rw-pixel");
          box2.appendChild(v);
          return;
        }
        if (typeof v === "function") {
          const c = h("canvas", { class: "rw-pixel" });
          c.width = c.height = 96;
          box2.appendChild(c);
          const g = c.getContext("2d");
          mini = { v, g };
          minimapTimer = setInterval(() => {
            if (!document.hidden && !ctx2.paused) mini.v(mini.g, 96, 96);
          }, 125);
          v(g, 96, 96);
        }
      },
      action(v) {
        const b = refs.action;
        if (!b) return;
        handlers.action = v && v.onPress || null;
        b.hidden = !v;
        if (v && b.dataset.k !== (v.icon || "")) {
          b.dataset.k = v.icon || "";
          b.innerHTML = icon(v.icon || "fire");
        }
        if (v && v.label) b.setAttribute("aria-label", v.label);
      },
      // ---- ajouts rétro-compatibles (Goofy) ----
      biome(v) {
        if (!refs.sign || !v) return;
        setText(refs.sign.firstChild, v.name || "");
        setText(refs.sign.lastChild, v.mode || refs.sign.lastChild.textContent);
        if (v.tint) refs.panel.style.setProperty("--tint", v.tint);
      },
      counters(v) {
        if (!refs.counters || !v) return;
        for (const k in refs.counters) if (v[k] != null) setText(refs.counters[k], v[k]);
      },
      help(list) {
        const u = refs.help;
        if (!u) return;
        u.textContent = "";
        for (const r of list || []) u.appendChild(h("li", null, ...(r.keys || []).map((k) => h("kbd", { text: k })), h("span", { text: r.label || "" })));
      }
    };
    function applyAll() {
      for (const k in values) APPLY[k] && APPLY[k](values[k]);
    }
    const onKey = (e) => {
      if ((e.key === "h" || e.key === "H") && layout === "goofy" && !/INPUT|TEXTAREA/.test(e.target.tagName) && !e.metaKey && !e.ctrlKey) api.panel();
    };
    const api = {
      /** Monte la mise en page (remplace la précédente). Les valeurs déjà données sont réappliquées. */
      mount(layoutId = "minimal") {
        api.unmount();
        layout = BUILD2[layoutId] ? layoutId : "minimal";
        ensureTheme(ctx2, LAYOUT_THEME[layout]);
        refs = {};
        el4 = h("div", { class: "rw-hud hud--" + layout }, BUILD2[layout]());
        root().appendChild(el4);
        addEventListener("keydown", onKey);
        applyAll();
      },
      /** Pose une valeur : score cash timer wanted health speed ammo slots minimap action (+ nitro hint biome counters help). */
      set(key5, value) {
        if (key5 in values && same(values[key5], value)) return;
        values[key5] = value;
        if (el4 && APPLY[key5]) APPLY[key5](value);
      },
      unmount() {
        if (minimapTimer) {
          clearInterval(minimapTimer);
          minimapTimer = 0;
        }
        removeEventListener("keydown", onKey);
        if (el4) el4.remove();
        el4 = null;
        refs = {};
        layout = null;
      },
      /** Mode photo : masque tout le HUD (true/false, sans argument = bascule). */
      photo(on) {
        if (el4) setClass(el4, "is-photo", on == null ? !el4.classList.contains("is-photo") : on);
      },
      /** Panneau d'aide de Goofy (true/false, sans argument = bascule). */
      panel(on) {
        if (el4) setClass(el4, "is-panel-off", on == null ? !el4.classList.contains("is-panel-off") : !on);
      },
      get layout() {
        return layout;
      }
    };
    return api;
  }
  var KEY2, LAYOUT_THEME, clamp;
  var init_hud = __esm({
    "common/ui/hud.js"() {
      init_dom();
      init_icons();
      init_stars();
      init_money();
      KEY2 = /^((?:Échap|Espace|Maj|Tab|Entrée|ZQSD|[A-Z0-9])(?:\/(?:Maj|[A-Z0-9]))*) (.+)$/;
      LAYOUT_THEME = { arcade: "arcade", libre: "libre", goofy: "goofy" };
      clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    }
  });

  // common/ui/overlays.js
  function createOverlays(ctx2) {
    let loadEl = null, fill = null, titleEl = null, pct2 = null;
    const loading = {
      show(title) {
        if (!loadEl) {
          fill = h("i");
          titleEl = h("h1", { class: "rw-load-title" });
          pct2 = h("span", { class: "rw-num", text: "0" });
          loadEl = h(
            "div",
            { class: "rw-screen rw-loading", attrs: { role: "status" } },
            h("div", { class: "rw-load-box" }, titleEl, h("div", { class: "rw-load-bar" }, fill), h("div", { class: "rw-load-pct" }, pct2, "%"))
          );
          root().appendChild(loadEl);
        }
        titleEl.textContent = title || "Chargement";
        loadEl.hidden = false;
        loading.progress(0);
      },
      progress(p) {
        if (!loadEl) return;
        const v = Math.max(0, Math.min(1, Number(p) || 0));
        const step = Math.round(v * 20) / 20;
        if (fill._s !== step) {
          fill._s = step;
          fill.style.transform = "scaleX(" + step + ")";
        }
        const t = String(Math.round(v * 100));
        if (pct2.textContent !== t) pct2.textContent = t;
      },
      hide() {
        if (loadEl) loadEl.hidden = true;
      }
    };
    let stack = null;
    function toast(text, opts = {}) {
      if (!stack) {
        stack = h("div", { class: "rw-toasts", attrs: { role: "status", "aria-live": "polite" } });
        root().appendChild(stack);
      }
      const kind = opts.kind || "info", dur = opts.duration || 2600;
      while (stack.children.length >= 4) stack.firstChild.remove();
      const t = h("div", { class: "rw-toast rw-toast--" + kind, text: String(text) });
      stack.appendChild(t);
      setTimeout(() => {
        t.classList.add("is-out");
        setTimeout(() => t.remove(), 260);
      }, dur);
      return t;
    }
    function dialog(cls, title, bodyNode, actions, dismissable, tone) {
      const prevFocus = document.activeElement;
      const card = h("div", { class: "rw-card rw-pop " + cls, attrs: { role: "dialog", "aria-modal": "true" } });
      const overlay = h("div", { class: "rw-screen rw-dim" }, card);
      const close = () => {
        overlay.remove();
        removeEventListener("keydown", onKey, true);
        prevFocus && prevFocus.focus && prevFocus.focus();
      };
      const onKey = (e) => {
        if (e.key === "Escape" && dismissable) {
          e.stopPropagation();
          close();
        }
      };
      addEventListener("keydown", onKey, true);
      if (tone === "bad") card.classList.add("rw-modal--bad");
      if (title) card.appendChild(h("h2", { class: "rw-title" }, tone === "bad" ? h("span", { class: "rw-ico-lg", html: icon("cross") }) : null, title));
      if (bodyNode) card.appendChild(bodyNode);
      const bar = h("div", { class: "rw-actions" });
      (actions && actions.length ? actions : [{ label: "OK", kind: "primary" }]).forEach((a) => {
        bar.appendChild(h("button", { class: "rw-btn " + kindClass(a.kind), attrs: { type: "button" }, text: a.label, on: { click: () => {
          close();
          a.onPress && a.onPress();
        } } }));
      });
      card.appendChild(bar);
      arrowNav(card);
      root().appendChild(overlay);
      (bar.firstChild || card).focus({ preventScroll: true });
      return { close, el: overlay };
    }
    const kindClass = (k) => k === "danger" ? "rw-btn--danger" : k === "secondary" ? "rw-btn--secondary" : k === "good" ? "rw-btn--good" : "";
    const asNode = (b) => b == null ? null : typeof b === "object" ? b : h("p", { class: "rw-sub", text: String(b) });
    function modal(o = {}) {
      return dialog("rw-modal", o.title, asNode(o.body), o.actions, o.dismissable !== false, o.tone);
    }
    function gameOver(o = {}) {
      const rows = h("ul", { class: "rw-list rw-over-rows" }, (o.rows || []).map((r) => h("li", { class: "rw-row" }, h("span", { text: r.label }), h("b", { class: "rw-val", text: String(r.value) }))));
      return dialog("rw-over", o.title || "Termin\xE9", rows, o.actions, false);
    }
    return { loading, toast, modal, gameOver };
  }
  var init_overlays = __esm({
    "common/ui/overlays.js"() {
      init_dom();
      init_icons();
    }
  });

  // common/ui/settings.js
  function applyMotion(settings) {
    document.documentElement.classList.toggle("rw-reduced", !!(settings && settings.get && settings.get("reducedMotion")));
  }
  function segment(options, current, onPick) {
    const wrap5 = h("div", { class: "rw-tabs", attrs: { role: "group" } });
    const btns = options.map(([v, label]) => {
      const b = h("button", { class: "rw-tab", attrs: { type: "button", "aria-pressed": String(v === current) }, text: label, on: { click: () => {
        onPick(v);
        btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      } } });
      return b;
    });
    btns.forEach((b) => wrap5.appendChild(b));
    return wrap5;
  }
  function row(label, control, extra) {
    return h("div", { class: "rw-row" }, h("span", { text: label }), control, extra);
  }
  function slider(min, max, step, value, onInput, fmt5) {
    const val = h("span", { class: "rw-val", text: fmt5(value) });
    const input = h("input", { class: "rw-range", type: "range", min, max, step, value });
    input.addEventListener("input", () => {
      const v = parseFloat(input.value);
      setText(val, fmt5(v));
      onInput(v);
    });
    return [input, val];
  }
  function toggle(value, onChange, label) {
    const c = h("input", { class: "rw-switch", type: "checkbox", checked: !!value, attrs: { "aria-label": label } });
    c.addEventListener("change", () => onChange(c.checked));
    return c;
  }
  function download(name, text) {
    const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
  }
  function buildSettings(ctx2, onBack, openControls) {
    const S2 = ctx2.settings, tell = (t, k) => ctx2.ui && ctx2.ui.toast && ctx2.ui.toast(t, { kind: k });
    const pct2 = (v) => Math.round(v * 100) + " %";
    const colA = h(
      "div",
      { class: "rw-col" },
      h("h2", { class: "rw-section", text: "Image" }),
      row("Qualit\xE9", segment(QUALITY, S2.get("quality") || "auto", (v) => {
        S2.set("quality", v);
        ctx2.perf && ctx2.perf.setQuality && ctx2.perf.setQuality(v);
      })),
      row("Images max", segment(FPSCAP, S2.get("fpsCap") == null ? 60 : S2.get("fpsCap"), (v) => S2.set("fpsCap", v))),
      row("R\xE9solution", ...slider(0.5, 1, 0.05, S2.get("resolutionScale") || 1, (v) => S2.set("resolutionScale", v), pct2)),
      row("Compteur FPS", toggle(S2.get("showFps"), (v) => S2.set("showFps", v), "Afficher les images par seconde")),
      row("Plein \xE9cran", h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Plein \xE9cran", on: { click: () => {
        try {
          document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        } catch (e) {
        }
      } } })),
      row("Mouvement r\xE9duit", toggle(S2.get("reducedMotion"), (v) => {
        S2.set("reducedMotion", v);
        applyMotion(S2);
      }, "Mouvement r\xE9duit"))
    );
    const colB = h("div", { class: "rw-col" });
    if (ctx2.save) {
      const file = h("input", { type: "file", accept: "application/json,.json", hidden: true });
      const IMPORT_MAX = 2 * 1024 * 1024;
      const fail = (body) => ctx2.ui && ctx2.ui.modal ? ctx2.ui.modal({ tone: "bad", title: "Sauvegarde impossible", body, actions: [{ label: "Fermer", kind: "primary" }] }) : tell(body, "bad");
      file.addEventListener("change", async () => {
        const f = file.files && file.files[0];
        file.value = "";
        if (!f) return;
        if (f.size > IMPORT_MAX) return fail("Ce fichier fait plus de 2 Mo : ce n\u2019est pas une sauvegarde de Road World.");
        let text, data;
        try {
          text = await f.text();
          data = JSON.parse(text);
        } catch (e) {
          return fail("Ce fichier n\u2019est pas un JSON lisible. Choisis le fichier export\xE9 depuis les r\xE9glages.");
        }
        if (!data || typeof data !== "object" || Array.isArray(data)) return fail("Ce fichier ne contient pas une sauvegarde de Road World.");
        confirmModal(ctx2, { title: "Remplacer ta partie ?", body: "La partie en cours sera remplac\xE9e par la sauvegarde import\xE9e.", actions: [
          { label: "Annuler", kind: "secondary" },
          { label: "Importer", kind: "danger", onPress: () => {
            let ok = false;
            try {
              ok = ctx2.save.import(text) !== false;
            } catch (e) {
              ok = false;
            }
            if (!ok) return fail("La sauvegarde n\u2019a pas pu \xEAtre import\xE9e. Ta partie actuelle n\u2019a pas \xE9t\xE9 modifi\xE9e.");
            confirmModal(ctx2, { title: "Sauvegarde import\xE9e", body: "Recharge la page pour reprendre avec cette sauvegarde.", actions: [{ label: "Recharger", onPress: () => location.reload() }] });
          } }
        ] });
      });
      colB.append(
        h("h2", { class: "rw-section", text: "Sauvegarde" }),
        h(
          "div",
          { class: "rw-tabs" },
          h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Exporter", on: { click: () => {
            try {
              ctx2.save.flush && ctx2.save.flush();
              download("roadworld-" + (ctx2.game && ctx2.game.id || "sauvegarde") + ".json", ctx2.save.export());
              tell("Sauvegarde export\xE9e.", "good");
            } catch (e) {
              fail("L\u2019export a \xE9chou\xE9. Ta partie n\u2019a pas \xE9t\xE9 modifi\xE9e.");
            }
          } } }),
          h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Importer", on: { click: () => file.click() } }),
          h("button", { class: "rw-btn rw-btn--danger rw-btn--small", attrs: { type: "button" }, text: "Effacer", on: { click: () => confirmModal(ctx2, { title: "Effacer la partie ?", body: "Tout ton avancement dans ce jeu sera perdu.", actions: [{ label: "Garder", kind: "secondary" }, { label: "Effacer", kind: "danger", onPress: () => {
            try {
              ctx2.save.clear();
            } catch (e) {
              return fail("L\u2019effacement a \xE9chou\xE9 : le stockage du navigateur est indisponible. Ta partie n\u2019a pas \xE9t\xE9 effac\xE9e.");
            }
            location.reload();
          } }] }) } })
        ),
        file
      );
    }
    const resetBtn = h("button", { class: "rw-btn rw-btn--danger rw-btn--small", attrs: { type: "button" }, text: "R\xE9initialiser", on: { click: () => confirmModal(ctx2, { title: "R\xE9initialiser les r\xE9glages ?", body: "Qualit\xE9, affichage et touches reviennent \xE0 leur valeur de d\xE9part.", actions: [{ label: "Annuler", kind: "secondary" }, { label: "R\xE9initialiser", kind: "danger", onPress: () => {
      S2.reset();
      applyMotion(S2);
      if (ctx2.input && ctx2.input.resetBindings) ctx2.input.resetBindings();
      onBack && onBack();
    } }] }) } });
    const keysBtn = openControls && ctx2.input && h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Touches", on: { click: openControls } });
    if (keysBtn) colB.append(h("div", { class: "rw-tabs rw-tabs--gap" }, keysBtn));
    if (ctx2.save) colB.append(h("div", { class: "rw-tabs rw-tabs--gap-reset" }, resetBtn));
    const list = h("div", { class: "rw-scroll rw-cols" }, colA, colB);
    return h(
      "div",
      { class: "rw-settings", style: { display: "contents" } },
      h("h1", { class: "rw-title", text: "R\xE9glages" }),
      list,
      h(
        "div",
        { class: "rw-foot" },
        h("button", { class: "rw-btn rw-btn--secondary", attrs: { type: "button" }, html: icon("back"), on: { click: onBack } }, "Retour"),
        ...ctx2.save ? [] : [resetBtn],
        ...(ctx2.hiddenSettingsEntries || []).map((e) => h("button", { class: "rw-hidden-entry", attrs: { type: "button", "aria-label": e.label || "Entr\xE9e discr\xE8te" }, on: { click: () => e.onOpen && e.onOpen() } }))
      )
    );
  }
  function describe(ctx2) {
    const inp = ctx2.input;
    if (!inp) return [];
    let d = inp.describe ? inp.describe() : inp.bindings ? inp.bindings() : {};
    if (Array.isArray(d)) return d.map((r) => ({ action: r.action || r.id, label: r.label, keys: r.keys || [] }));
    return Object.entries(d).map(([action, v]) => ({ action, label: v && v.label, keys: Array.isArray(v) ? v : v && v.keys || [] }));
  }
  function buildControls(ctx2, onBack) {
    const list = h("div", { class: "rw-scroll" });
    let listening = null;
    const stop = () => {
      if (listening) {
        removeEventListener("keydown", listening.fn, true);
        listening = null;
      }
    };
    function save(action, keys) {
      ctx2.input.rebind && ctx2.input.rebind(action, keys);
    }
    const rawBindings = () => ctx2.input && ctx2.input.bindings ? ctx2.input.bindings() : {};
    function render() {
      stop();
      clear(list);
      const rows = describe(ctx2);
      if (!rows.length) list.appendChild(h("p", { class: "rw-note", text: "Aucune commande d\xE9clar\xE9e par ce jeu." }));
      const editable = !!(ctx2.input && ctx2.input.rebind);
      for (const r of rows) {
        const keys = h("div", { class: "rw-keys" });
        r.keys.forEach((k) => keys.appendChild(h("kbd", { text: k })));
        if (!r.keys.length) keys.appendChild(h("span", { class: "rw-note", text: "\u2014" }));
        const edit = editable && h("button", { class: "rw-tab", attrs: { type: "button" }, text: "Changer", on: { click: () => listen(r, keys, edit) } });
        list.appendChild(h("div", { class: "rw-row" }, h("span", { text: r.label || r.action }), keys, edit));
      }
      if (editable) list.appendChild(h("p", { class: "rw-note", text: "Clique sur \xAB Changer \xBB puis appuie sur la nouvelle touche. \xC9chap annule." }));
    }
    function listen(r, keysEl, btn) {
      stop();
      render();
      const idx = describe(ctx2).findIndex((x) => x.action === r.action);
      const rowEl = list.children[idx], k = rowEl.querySelector(".rw-keys");
      k.textContent = "";
      k.appendChild(h("kbd", { class: "is-listening", text: "Appuie sur une touche\u2026" }));
      const fn = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") {
          render();
          return;
        }
        if (["Shift", "Control", "Alt", "Meta"].includes(e.key) && e.key !== "Shift") return;
        const key5 = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const hit = Object.keys(rawBindings()).find((a) => a !== r.action && (rawBindings()[a] || []).includes(key5));
        const other = hit && (describe(ctx2).find((x) => x.action === hit) || { action: hit, label: hit });
        save(r.action, [key5]);
        render();
        if (other && ctx2.ui) ctx2.ui.toast("Cette touche sert aussi \xE0 : " + (other.label || other.action), { kind: "bad" });
      };
      listening = { fn };
      addEventListener("keydown", fn, true);
    }
    render();
    const reset = ctx2.input && ctx2.input.resetBindings && h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Touches par d\xE9faut", on: { click: () => {
      ctx2.input.resetBindings();
      render();
    } } });
    return h(
      "div",
      { class: "rw-controls", style: { display: "contents" } },
      h("h1", { class: "rw-title", text: "Commandes" }),
      list,
      h("div", { class: "rw-foot" }, h("button", { class: "rw-btn rw-btn--secondary", attrs: { type: "button" }, html: icon("back"), on: { click: () => {
        stop();
        onBack();
      } } }, "Retour"), reset)
    );
  }
  var QUALITY, FPSCAP, confirmModal;
  var init_settings2 = __esm({
    "common/ui/settings.js"() {
      init_dom();
      init_icons();
      QUALITY = [["auto", "Auto"], ["low", "Bas"], ["medium", "Moyen"], ["high", "\xC9lev\xE9"]];
      FPSCAP = [[30, "30"], [60, "60"], [0, "Libre"]];
      confirmModal = (ctx2, o) => ctx2.ui && ctx2.ui.modal ? ctx2.ui.modal(o) : o.actions.find((a) => a.kind === "danger").onPress();
    }
  });

  // common/ui/card.js
  function statBars(stats = {}) {
    const mk = (ic, v) => h("div", { class: "rw-stat" }, h("span", { class: "rw-stat-ico", html: icon(ic) }), h("div", { class: "rw-bar", style: { "--v": norm(v).toFixed(2), "--c": "var(--rw-paper)" } }, h("i")));
    return h("div", { class: "rw-stats" }, mk("engine", stats.engine), mk("shield", stats.armor), mk("heart", stats.health));
  }
  function createCard() {
    let el4 = null, cols = [], opts = null, index = 0, onKey = null;
    function build() {
      clear(el4);
      cols = [];
      opts.items.forEach((it, i) => {
        const r = RARITY[rarityKey(it.rarity)];
        const stage2 = h("div", { class: "rw-fiche-stage" });
        if (it.canvas) stage2.appendChild(it.canvas);
        const col = h(
          "button",
          { class: "rw-fiche", attrs: { type: "button", "aria-label": it.name + ", " + r.label }, style: { "--rar": r.color }, on: { click: () => select(i, true) } },
          h("div", { class: "rw-fiche-name rw-num", text: it.name }),
          h("div", { class: "rw-fiche-rar", text: r.label }),
          stage2,
          statBars(it.stats)
        );
        cols.push(col);
        el4.appendChild(col);
      });
      if (opts.onBack) el4.appendChild(h("button", { class: "rw-btn rw-btn--small rw-fiches-back", attrs: { type: "button" }, text: "Retour", on: { click: () => opts.onBack() } }));
      select(index, false);
    }
    function select(i, fire) {
      index = Math.max(0, Math.min(cols.length - 1, i));
      cols.forEach((c, k) => c.classList.toggle("is-selected", k === index));
      const cv = opts.items[index] && opts.items[index].canvas;
      if (cv && cols[index]) cols[index].querySelector(".rw-fiche-stage").appendChild(cv);
      if (cols[index]) cols[index].scrollIntoView({ block: "nearest", inline: "nearest" });
      if (fire && opts.onSelect) opts.onSelect(opts.items[index], index);
    }
    return {
      /** show({ items:[{name, rarity:'common'|'rare'|'epic'|'mythic'|'legendary', stats:{engine,armor,health} (0–1), canvas}], index, sortByRarity?, onSelect(item,i), onBack })
       *  sortByRarity: true → fiches triées commun → légendaire (onSelect reçoit alors l'index de la liste triée ; sans l'option, rien ne change). */
      show(o) {
        this.close();
        opts = o;
        index = o.index || 0;
        if (o.sortByRarity) {
          const cur = o.items[index];
          o.items = sortByRarity(o.items);
          index = Math.max(0, o.items.indexOf(cur));
        }
        el4 = h("div", { class: "rw-screen rw-fiches", attrs: { role: "listbox" } });
        el4.addEventListener("wheel", (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            e.currentTarget.scrollLeft += e.deltaY;
          }
        }, { passive: false });
        root().appendChild(el4);
        build();
        onKey = (e) => {
          if (e.key === "ArrowRight" || e.key === "d") select(index + 1, true);
          else if (e.key === "ArrowLeft" || e.key === "q") select(index - 1, true);
          else if (e.key === "Enter" && e.target.classList && e.target.classList.contains("rw-fiches-back")) return;
          else if (e.key === "Enter") {
            e.preventDefault();
            opts.onSelect && opts.onSelect(opts.items[index], index);
          } else if (e.key === "Escape" && opts.onBack) opts.onBack();
          else return;
          e.stopPropagation();
        };
        addEventListener("keydown", onKey, true);
        return this;
      },
      select: (i) => select(i, true),
      update(items) {
        if (opts) {
          opts.items = opts.sortByRarity ? sortByRarity(items) : items;
          build();
        }
      },
      close() {
        if (onKey) removeEventListener("keydown", onKey, true);
        onKey = null;
        if (el4) el4.remove();
        el4 = null;
      }
    };
  }
  var RARITY, RARITY_ORDER, ALIAS, rarityKey, sortByRarity, norm;
  var init_card = __esm({
    "common/ui/card.js"() {
      init_dom();
      init_icons();
      RARITY = {
        common: { label: "Commun", color: "var(--rw-rarity-common)" },
        rare: { label: "Rare", color: "var(--rw-rarity-rare)" },
        epic: { label: "\xC9pique", color: "var(--rw-rarity-epic)" },
        mythic: { label: "Mythique", color: "var(--rw-rarity-mythic)" },
        legendary: { label: "L\xE9gendaire", color: "var(--rw-rarity-legendary)" }
      };
      RARITY_ORDER = ["common", "rare", "epic", "mythic", "legendary"];
      ALIAS = { commun: "common", commune: "common", "\xE9pique": "epic", epique: "epic", mythique: "mythic", "l\xE9gendaire": "legendary", legendaire: "legendary" };
      rarityKey = (r) => {
        const k = String(r == null ? "" : r).toLowerCase();
        const v = ALIAS[k] || k;
        return RARITY[v] ? v : "common";
      };
      sortByRarity = (items, get = (x) => x.rarity) => items.map((x, i) => [x, i]).sort((a, b) => RARITY_ORDER.indexOf(rarityKey(get(a[0]))) - RARITY_ORDER.indexOf(rarityKey(get(b[0]))) || a[1] - b[1]).map((p) => p[0]);
      norm = (v) => {
        v = Number(v) || 0;
        return Math.max(0, Math.min(1, v > 1 ? v / 100 : v));
      };
    }
  });

  // common/ui/vehicle-sheet.js
  function totals(vehicle, equipment, stats = VEHICLE_STATS, scale = 1) {
    const t = {};
    for (const [k] of stats) t[k] = (vehicle && vehicle.stats && vehicle.stats[k] || 0) * scale;
    for (const e of equipment || []) if (e.equipped) for (const [k] of stats) t[k] += e.effect && e.effect[k] || 0;
    for (const [k] of stats) t[k] = Math.max(0, Math.min(100, Math.round(t[k])));
    return t;
  }
  function compareBars(before, after, stats = VEHICLE_STATS) {
    return stats.map(([k, label]) => {
      const b = before[k], a = after[k], lo = Math.min(a, b), d = Math.abs(a - b);
      return h(
        "div",
        { class: "rw-gs-stat" },
        h("span", { class: "rw-gs-label", text: label }),
        h("div", { class: "rw-gs-bar" }, h("i", { class: "f", style: { width: lo + "%" } }), d ? h("i", { class: "d " + (a > b ? "up" : "down"), style: { left: lo + "%", width: d + "%" } }) : null),
        h("span", { class: "rw-gs-num" + (a > b ? " is-up" : a < b ? " is-down" : ""), text: a === b ? String(b) : b + " \u2192 " + a })
      );
    });
  }
  function vehicleSheetNodes(o) {
    const v = o.vehicle, c = o.current || v, list = o.stats || VEHICLE_STATS;
    const tot = (x) => totals(x, o.equipment, list, o.scale || 1);
    const lvl = v.level ?? 1;
    const mine = v.id === c.id, max = !!v.maxLevel && lvl >= v.maxLevel;
    const rar = v.rarity ? RARITY[rarityKey(v.rarity)] : null;
    const next = mine && !max && v.statsNext ? tot({ ...v, stats: v.statsNext }) : null;
    const missing = (price) => o.cash >= price ? "" : "Il te manque " + formatCash(price - o.cash);
    let act = null, why = "";
    if (!v.owned) {
      why = v.locked ? v.why || (v.note || "Verrouill\xE9e") + " requis" : v.price == null ? "" : missing(v.price);
      if (o.onBuy && v.price != null) act = ["Acheter " + formatCash(v.price), !why, o.onBuy];
    } else if (!mine && o.onSelect) {
      act = ["Choisir", true, o.onSelect];
    } else if (max) {
      why = "Niveau maximum";
    } else if (o.onUpgrade && v.upgradePrice != null) {
      why = missing(v.upgradePrice);
      act = ["Am\xE9liorer " + formatCash(v.upgradePrice), !why, o.onUpgrade];
    }
    return [
      v.canvas ? h("div", { class: "rw-vs-art" }, v.canvas) : null,
      h("h3", { class: "rw-section rw-gc-title", text: v.name }),
      h(
        "div",
        { class: "rw-gc-meta", style: rar ? { "--rar": rar.color } : {} },
        rar ? h("span", { class: "rw-gs-rar", text: rar.label }) : null,
        v.maxLevel ? h(
          "span",
          { class: "rw-gc-pips", attrs: { role: "img", "aria-label": "Niveau " + lvl + " sur " + v.maxLevel } },
          Array.from({ length: v.maxLevel }, (_, i) => h("i", { class: v.owned && i < lvl ? "on" : "" }))
        ) : null
      ),
      act ? h("button", { class: "rw-btn rw-btn--small rw-gc-act" + (act[1] ? "" : " rw-btn--secondary"), attrs: { type: "button", ...act[1] ? {} : { disabled: "" } }, text: act[0], on: { click: () => act[1] && act[2](v) } }) : null,
      why ? h("p", { class: "rw-gc-why", text: why }) : null,
      h("p", { class: "rw-gc-cap", text: mine ? next ? "Au niveau suivant" : "Ta voiture" : "Compar\xE9e \xE0 ta voiture" }),
      ...compareBars(tot(mine ? v : c), next || tot(v), list)
    ].filter(Boolean);
  }
  var VEHICLE_STATS, formatCash, buildVehicleSheet;
  var init_vehicle_sheet = __esm({
    "common/ui/vehicle-sheet.js"() {
      init_dom();
      init_card();
      VEHICLE_STATS = [["speed", "Vitesse"], ["power", "Puissance"], ["life", "Vie"], ["nitro", "Nitro"]];
      formatCash = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " $";
      buildVehicleSheet = (o) => h("div", { class: "rw-gs-stats rw-vsheet" }, vehicleSheetNodes(o));
    }
  });

  // common/ui/garage-shop.js
  function buildGarageShopNode(g, articles) {
    let tab = g.vehicles && g.vehicles.length ? "vehicules" : g.equipment && g.equipment.length ? "equipements" : "articles";
    let preview = null;
    let sel = null;
    const cashEl = h("p", { class: "rw-shop-cash" });
    const tabBar = h("nav", { class: "rw-gs-tabs", attrs: { role: "tablist" } });
    const list = h("div", { class: "rw-gs-list" });
    const panel = h("div", { class: "rw-gs-stats" });
    const cur = () => (g.vehicles || []).find((v) => v.id === g.vehicleId) || (g.vehicles || [])[0] || null;
    const equipOf = () => g.equipment || [];
    const apply = (ok, local) => {
      preview = null;
      if (ok && g.refresh) {
        const r = g.refresh() || {};
        for (const k of ["cash", "vehicleId", "vehicles", "equipment"]) if (r[k] !== void 0) g[k] = r[k];
      } else if (ok) local();
      render();
      if (tab === "vehicules") {
        const f = panel.querySelector(".rw-gc-act:not([disabled])") || list.querySelector(".rw-gc.is-seen");
        if (f) f.focus({ preventScroll: true });
      }
    };
    const hover = (btn, after) => {
      const on = () => {
        preview = after();
        renderStats();
      }, off = () => {
        preview = null;
        renderStats();
      };
      btn.addEventListener("mouseenter", on);
      btn.addEventListener("focus", on);
      btn.addEventListener("mouseleave", off);
      btn.addEventListener("blur", off);
      return btn;
    };
    const button = (label, can, onClick, after) => hover(h("button", {
      class: "rw-btn rw-btn--small " + (can ? "" : "rw-btn--secondary"),
      attrs: { type: "button", ...can ? {} : { disabled: "" } },
      text: label,
      on: { click: () => can && onClick() }
    }), after);
    function renderStats() {
      if (tab === "vehicules") return renderDetail();
      clear(panel);
      const v = cur();
      const before = totals(v, equipOf());
      panel.append(h("h3", { class: "rw-section", text: v ? v.name + (v.maxLevel ? " \xB7 niveau " + (v.level || 1) + "/" + v.maxLevel : "") : "Aucun v\xE9hicule" }), ...compareBars(before, preview || before));
    }
    const selected = () => (g.vehicles || []).find((v) => v.id === sel) || cur();
    const rarOf = (v) => v.rarity ? RARITY[rarityKey(v.rarity)] : null;
    const stateOf = (v) => v.id === g.vehicleId ? "Choisie" : v.owned ? "\xC0 toi" : v.locked ? v.note || "Verrouill\xE9e" : fmt(v.price);
    const look = (v) => {
      sel = v.id;
      for (const t of list.querySelectorAll(".rw-gc")) t.classList.toggle("is-seen", t.dataset.id === String(v.id));
      renderDetail();
    };
    function vehicleGrid() {
      const seen = selected();
      for (const v of sortByRarity(g.vehicles || [])) {
        const mine = v.id === g.vehicleId, rar = rarOf(v);
        list.append(h(
          "button",
          {
            class: "rw-gc" + (mine ? " is-current" : "") + (seen && v.id === seen.id ? " is-seen" : "") + (v.owned ? " is-owned" : "") + (!v.owned && v.locked ? " is-locked" : ""),
            style: rar ? { "--rar": rar.color } : {},
            attrs: { type: "button", "data-id": String(v.id), "aria-label": v.name + (rar ? ", " + rar.label : "") + ", " + stateOf(v) },
            on: { focus: () => look(v), click: (e) => {
              look(v);
              if (e.detail === 0) {
                const a = panel.querySelector(".rw-gc-act:not([disabled])");
                if (a) a.focus({ preventScroll: true });
              }
            } }
          },
          h("b", { class: "rw-gc-name", text: v.name }),
          h("span", { class: "rw-gc-state" }, h("span", { text: stateOf(v) }), v.owned && v.maxLevel ? h("span", { text: (v.level || 1) + "/" + v.maxLevel }) : null)
        ));
      }
    }
    function renderDetail() {
      clear(panel);
      const v = selected(), c = cur();
      if (!v) {
        panel.append(h("h3", { class: "rw-section", text: "Aucun v\xE9hicule" }));
        return;
      }
      panel.append(...vehicleSheetNodes({
        // même fiche que dans les autres jeux (vehicle-sheet.js)
        vehicle: v,
        current: c,
        cash: g.cash,
        equipment: equipOf(),
        onBuy: () => apply(g.onBuyVehicle && g.onBuyVehicle(v), () => {
          v.owned = true;
          g.cash -= v.price;
        }),
        onSelect: () => apply(g.onSelectVehicle && g.onSelectVehicle(v), () => {
          g.vehicleId = v.id;
        }),
        onUpgrade: () => apply(g.onUpgrade && g.onUpgrade(v), () => {
          v.level = (v.level || 1) + 1;
          if (v.statsNext) v.stats = v.statsNext;
          g.cash -= v.upgradePrice;
        })
      }));
    }
    function equipmentRows() {
      const v = cur();
      for (const e of equipOf()) {
        const eff = STATS.filter(([k]) => e.effect && e.effect[k]).map(([k, l]) => (e.effect[k] > 0 ? "+" : "") + e.effect[k] + " " + l).join(" \xB7 ");
        const toggled = (on) => totals(v, equipOf().map((x) => x.id === e.id ? { ...x, equipped: on } : x));
        let act;
        if (!e.owned) act = button("Acheter " + fmt(e.price), g.cash >= e.price, () => apply(g.onBuyEquip && g.onBuyEquip(e), () => {
          e.owned = true;
          g.cash -= e.price;
        }), () => toggled(true));
        else if (!e.equipped) act = button("\xC9quiper", true, () => apply(g.onEquip && g.onEquip(e, true), () => {
          e.equipped = true;
        }), () => toggled(true));
        else act = button("Retirer", true, () => apply(g.onEquip && g.onEquip(e, false), () => {
          e.equipped = false;
        }), () => toggled(false));
        list.append(h(
          "div",
          { class: "rw-row rw-gs-row" + (e.equipped ? " is-current" : "") },
          h("span", { class: "rw-ico-lg", html: e.icon ? icon(e.icon) : "" }),
          h("span", { class: "rw-gs-name" }, h("b", { class: "rw-pixel-text", text: e.name }), h("small", { class: "rw-sub", text: eff || e.note || "" })),
          h("span", { class: "rw-gs-actions" }, act)
        ));
      }
    }
    function render() {
      clear(cashEl);
      cashEl.append(h("span", { class: "rw-sub", text: "Argent" }), h("span", { class: "rw-num rw-money", text: fmt(g.cash) }));
      clear(tabBar);
      const T3 = [];
      if (g.vehicles && g.vehicles.length) T3.push(["vehicules", "V\xE9hicules"]);
      if (g.equipment && g.equipment.length) T3.push(["equipements", "\xC9quipements"]);
      if (articles) T3.push(["articles", "Articles"]);
      for (const [id, label] of T3) tabBar.append(h("button", { class: "rw-btn rw-btn--small" + (id === tab ? " is-current" : " rw-btn--secondary"), attrs: { type: "button", role: "tab" }, text: label, on: { click: () => {
        tab = id;
        preview = null;
        render();
      } } }));
      const keep = list.scrollTop;
      clear(list);
      list.classList.toggle("is-grid", tab === "vehicules");
      if (tab === "vehicules") vehicleGrid();
      else if (tab === "equipements") equipmentRows();
      else if (articles) list.append(articles);
      renderStats();
      panel.hidden = tab === "articles";
      list.scrollTop = keep;
    }
    list.addEventListener("keydown", (e) => {
      const t = [...list.querySelectorAll(".rw-gc")], i = t.indexOf(document.activeElement);
      if (i < 0) return;
      const cols = t.filter((x) => x.offsetTop === t[0].offsetTop).length || 1;
      const n = t[i + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key] || 0)];
      if (!n || n === t[i]) return;
      e.preventDefault();
      e.stopPropagation();
      n.focus();
      n.scrollIntoView({ block: "nearest" });
    });
    render();
    requestAnimationFrame(() => {
      const t = list.querySelector(".rw-gc.is-current");
      if (t) list.scrollTop = Math.max(0, t.offsetTop - (list.clientHeight - t.offsetHeight) / 2);
    });
    return h("div", { class: "rw-gs" }, h("div", { class: "rw-gs-head" }, cashEl, tabBar), h("div", { class: "rw-gs-body" }, list, panel));
  }
  var STATS, fmt;
  var init_garage_shop = __esm({
    "common/ui/garage-shop.js"() {
      init_dom();
      init_icons();
      init_card();
      init_vehicle_sheet();
      STATS = VEHICLE_STATS;
      fmt = formatCash;
    }
  });

  // common/ui/shop.js
  function buildShopNode(o = {}) {
    if (o.garage) return buildGarageShopNode(o.garage, o.items && o.items.length ? buildItemsNode({ ...o, garage: null }) : null);
    return buildItemsNode(o);
  }
  function buildItemsNode(o = {}) {
    let items = (o.items || []).map((x) => ({ ...x }));
    let cash = Number(o.cash) || 0;
    const head = h("p", { class: "rw-shop-cash" });
    const body = h("div", { class: "rw-shop" });
    const render = () => {
      clear(head);
      head.append(h("span", { class: "rw-sub", text: "Argent" }), h("span", { class: "rw-num rw-money", text: fmt2(cash) }));
      clear(body);
      for (const it of items) {
        const can = !it.owned && !it.locked && cash >= (it.price || 0);
        const status = it.owned ? "Poss\xE9d\xE9" : it.locked ? it.note ? "" : "Verrouill\xE9" : it.price ? fmt2(it.price) : "Gratuit";
        const priceCls = it.owned || it.locked ? "rw-sub" : can || !it.price ? "rw-num rw-money" : "rw-num rw-bad";
        const btn = h("button", {
          class: "rw-btn rw-btn--small " + (can ? "" : "rw-btn--secondary"),
          attrs: { type: "button", ...can ? {} : { disabled: "" } },
          text: it.owned ? "OK" : it.locked ? "\u2014" : "Acheter",
          on: { click: () => {
            if (!can) return;
            const ok = o.onBuy ? o.onBuy(it) : false;
            if (!ok) return;
            if (o.refresh) {
              const r = o.refresh() || {};
              if (r.items) items = r.items.map((x) => ({ ...x }));
              if (r.cash != null) cash = Number(r.cash) || 0;
            } else {
              it.owned = true;
              cash -= it.price || 0;
            }
            render();
          } }
        });
        body.appendChild(h(
          "div",
          { class: "rw-row rw-shop-row" + (it.owned ? " is-owned" : "") },
          h("span", { class: "rw-ico-lg", html: it.icon ? icon(it.icon) : "" }),
          h("span", { class: "rw-shop-name" }, h("b", { class: "rw-pixel-text", text: it.name }), it.note ? h("small", { class: "rw-sub", text: it.note }) : null),
          h("span", { class: priceCls, text: status }),
          btn
        ));
      }
      if (!items.length) body.appendChild(h("p", { class: "rw-sub", text: "Rien \xE0 acheter pour le moment." }));
    };
    render();
    return h("div", { class: "rw-shop-wrap" }, head, body);
  }
  function createShop(ctx2) {
    return {
      show(o = {}) {
        ctx2.ui.modal({
          title: o.title || "Boutique",
          body: buildShopNode(o),
          actions: [{ label: "Fermer", kind: "primary", onPress: () => o.onClose && o.onClose() }]
        });
      }
    };
  }
  var fmt2;
  var init_shop = __esm({
    "common/ui/shop.js"() {
      init_dom();
      init_icons();
      init_garage_shop();
      fmt2 = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " $";
    }
  });

  // common/ui/pause.js
  function commandsNode(list) {
    return h("ul", { class: "rw-cmd-list" }, (list || []).map((r) => h(
      "li",
      { class: "rw-row" },
      h("span", { class: "rw-cmd-keys" }, (r.keys || []).map((k) => h("kbd", { text: k }))),
      h("span", { text: r.label || "" })
    )));
  }
  function createPause(ctx2, overlays) {
    let el4 = null, card = null, tabBar = null, body = null, title = null, quit = null, current = "reprendre";
    function setTab(id) {
      current = id;
      for (const b of tabBar.children) {
        const t = TABS.find((x) => x.id === b.dataset.tab);
        const on = !t.action && b.dataset.tab === id;
        b.classList.toggle("is-current", on);
        b.classList.toggle("rw-btn--secondary", !on && !t.action);
        b.setAttribute("aria-selected", on ? "true" : "false");
      }
      card.classList.toggle("rw-panel-wide", id === "boutique" || id === "commandes" || id === "reglages");
      clear(body);
      if (!id) return;
      if (id === "boutique") {
        const s = ctx2.getShop ? ctx2.getShop() : null;
        body.append(buildShopNode(s || { title: "Boutique", cash: 0, items: [] }));
      } else if (id === "commandes") {
        const list = ctx2.getCommands ? ctx2.getCommands() : null;
        body.append(list ? commandsNode(list) : buildControls(ctx2, () => setTab(null)));
      } else if (id === "reglages") {
        body.append(buildSettings(ctx2, () => setTab(null), () => setTab("commandes")));
      }
      const first = body.querySelector("button, input") || tabBar.querySelector(".is-current") || tabBar.querySelector("button");
      if (first) first.focus();
    }
    function build() {
      tabBar = h(
        "nav",
        { class: "m-pause-tabs", attrs: { role: "tablist", "aria-label": "Menu pause" } },
        TABS.map((t) => h("button", {
          class: "rw-btn rw-btn--small",
          data: { tab: t.id },
          attrs: { type: "button", role: "tab" },
          html: icon(t.ic),
          text: t.label,
          on: { click: () => t.action ? ctx2.resume() : setTab(t.id) }
        }))
      );
      body = h("div", { class: "m-pause-body" });
      quit = h("button", {
        class: "rw-btn rw-btn--danger rw-btn--small m-pause-quit",
        attrs: { type: "button" },
        html: icon("exit"),
        text: "Quitter",
        on: { click: () => overlays.modal({
          title: "Quitter ?",
          body: "La partie est sauvegard\xE9e automatiquement. Tu retournes au menu principal.",
          actions: [{ label: "Rester", kind: "secondary" }, { label: "Quitter", kind: "danger", onPress: () => ctx2.quitToMenu() }]
        }) }
      });
      card = h(
        "div",
        { class: "rw-card rw-pause", attrs: { role: "dialog", "aria-modal": "true", "aria-label": "Pause" } },
        title = h("h1", { class: "rw-title", text: "Pause" }),
        tabBar,
        body,
        quit
      );
      el4 = h("div", { class: "rw-screen rw-dim" }, card);
      arrowNav(card);
      root().appendChild(el4);
    }
    return {
      open() {
        ensureTheme(ctx2);
        if (!el4) build();
        el4.hidden = false;
        tabBar.hidden = false;
        title.textContent = "Pause";
        title.hidden = false;
        quit.hidden = false;
        for (const b of tabBar.children) if (b.dataset.tab === "boutique") b.hidden = !ctx2.getShop;
        setTab(null);
      },
      close() {
        if (el4) el4.hidden = true;
      },
      /** Ouvre les réglages seuls (hors pause) : utilisé par le menu principal. */
      openSettings(onClose) {
        if (!el4) build();
        el4.hidden = false;
        card.classList.add("rw-panel-wide");
        tabBar.hidden = true;
        quit.hidden = true;
        const back = () => {
          if (onClose) {
            el4.hidden = true;
            onClose();
          } else this.open();
        };
        const settings = () => {
          title.textContent = "R\xE9glages";
          title.hidden = false;
          clear(body);
          body.append(buildSettings(ctx2, back, keys));
        };
        const keys = () => {
          if (!onClose) {
            this.open();
            setTab("commandes");
            return;
          }
          clear(body);
          const list = ctx2.getCommands ? ctx2.getCommands() : null;
          title.textContent = "Touches";
          title.hidden = false;
          body.append(...list ? [commandsNode(list), h("button", { class: "rw-btn rw-btn--secondary", attrs: { type: "button" }, html: icon("back"), text: "Retour", on: { click: settings } })] : [buildControls(ctx2, settings)]);
          const first = body.querySelector("button");
          if (first) first.focus();
        };
        settings();
      },
      openControls() {
        this.open();
        setTab("commandes");
      }
    };
  }
  var TABS;
  var init_pause = __esm({
    "common/ui/pause.js"() {
      init_dom();
      init_icons();
      init_settings2();
      init_shop();
      TABS = [
        { id: "reprendre", label: "Reprendre", ic: "play", action: true },
        { id: "boutique", label: "Boutique", ic: "cart" },
        { id: "commandes", label: "Commandes", ic: "key" },
        { id: "reglages", label: "R\xE9glages", ic: "gear" }
      ];
    }
  });

  // common/ui/garage.js
  function createGarage() {
    let el4 = null, opts = null, index = 0, items = [], onKey = null, onWheel = null;
    const R3 = {};
    function thumb(it) {
      const t = it.thumb;
      if (t && t.nodeType === 1) return t;
      if (typeof t === "string") return h("img", { src: t, alt: "", class: "rw-pixel" });
      return h("span", { class: "g-ph", html: icon("car"), style: { color: it.locked ? "var(--rw-shade)" : cssColor(it.color) } });
    }
    function buildItems() {
      clear(R3.car);
      items.forEach((it, i) => R3.car.appendChild(h("button", { class: "g-car", attrs: { type: "button", "aria-label": it.name }, on: { click: () => select(i) } }, h("div", { class: "g-thumb" }, thumb(it)))));
    }
    function counts() {
      const c = { common: 0, rare: 0, epic: 0, mythic: 0, legendary: 0 };
      items.forEach((it) => {
        if (!it.locked && it.rarity) c[rarityKey(it.rarity)]++;
      });
      return opts.counts ? { ...c, ...opts.counts } : c;
    }
    function sheetFor(it) {
      const up = it.upgrade || {}, mine = items.find((x) => x.id === opts.currentId) || it;
      const buy = () => opts.onUpgrade && opts.onUpgrade(it);
      const el_ = buildVehicleSheet({
        vehicle: { id: it.id, name: it.name, rarity: it.rarity, level: up.level, maxLevel: up.max, price: it.price, upgradePrice: up.price, owned: !it.locked, stats: it.stats, locked: !!it.locked && it.price == null, why: "Voiture secr\xE8te : trouve un easter egg" },
        current: { id: mine.id, stats: mine.stats },
        cash: opts.cash == null ? Infinity : opts.cash,
        stats: opts.stats || GARAGE_STATS,
        scale: opts.scale || 100,
        onBuy: buy,
        onUpgrade: buy
      });
      el_.classList.add("g-box", "g-sheet");
      return el_;
    }
    function refresh() {
      const it = items[index];
      if (!it) return;
      const r = it.rarity && RARITY[rarityKey(it.rarity)] || RARITY.epic;
      el4.style.setProperty("--g-bg", it.rarity ? r.color : "var(--rw-garage-bg)");
      setText(R3.name, it.name);
      const cs = counts(), total = items.length, owned = items.filter((x) => !x.locked).length;
      setText(R3.total, owned + "/" + total);
      for (const k in R3.counts) setText(R3.counts[k], cs[k]);
      [...R3.car.children].forEach((b, i) => {
        const o = i - index;
        b.classList.toggle("is-far", Math.abs(o) > (el4.classList.contains("has-stage") ? 1 : 2));
        b.classList.toggle("is-sel", o === 0);
        b.style.setProperty("--o", o);
      });
      const hadFocus = R3.sheet.contains(document.activeElement);
      const next = sheetFor(it);
      R3.sheet.replaceWith(next);
      R3.sheet = next;
      if (hadFocus) {
        const b = next.querySelector(".rw-gc-act:not([disabled])") || R3.car.children[index];
        if (b) b.focus({ preventScroll: true });
      }
      const cur = it.color != null ? cssColor(it.color).toLowerCase() : null;
      R3.pal.forEach((b) => b.classList.toggle("is-sel", b.dataset.c === cur));
    }
    function select(i) {
      const n = Math.max(0, Math.min(items.length - 1, i));
      if (n === index && R3.ready) return;
      const onCar = document.activeElement && document.activeElement.matches(".g-car");
      index = n;
      R3.ready = true;
      refresh();
      if (onCar) R3.car.children[index].focus({ preventScroll: true });
      opts.onSelect && opts.onSelect(items[index], index);
    }
    function paint(c) {
      const it = items[index];
      if (!it || it.locked) return;
      it.color = c;
      refresh();
      opts.onPaint && opts.onPaint(it, c, R3.pal.findIndex((b) => b.dataset.c === c));
    }
    return {
      /** show({ items:[{id,name,rarity,stats,color,thumb,locked,price,upgrade:{level,max,price}}], index, stage:<canvas>, palette, cash,
       *   counts, sortByRarity?, currentId?, stats?, scale?, onSelect(item,i), onPaint(item,hex), onUpgrade(item), onPlay(item), onBack() }) */
      show(o) {
        this.close();
        opts = o;
        items = o.items || [];
        if (o.sortByRarity) {
          const cur = items[o.index || 0];
          items = sortByRarity(items);
          o = Object.assign({}, o, { index: Math.max(0, items.indexOf(cur)) });
          opts = o;
        }
        index = Math.max(0, Math.min(items.length - 1, o.index || 0));
        R3.ready = false;
        const pal = o.palette || PALETTE;
        R3.name = h("div", { class: "g-name rw-num" });
        R3.sheet = h("div");
        if (opts.currentId == null && items[index]) opts = Object.assign({}, opts, { currentId: items[index].id });
        R3.total = h("div", { class: "g-total rw-num" });
        R3.car = h("div", { class: "g-carousel", attrs: { role: "listbox" } });
        R3.counts = {};
        const chips = h("div", { class: "g-counts" }, Object.keys(COUNT_COLORS).map((k) => {
          const n = h("b", { class: "rw-num", text: "0" });
          R3.counts[k] = n;
          return h("div", { class: "g-chip", style: { color: COUNT_COLORS[k] }, attrs: { title: RARITY[k].label } }, n, h("span", { html: icon("car") }));
        }));
        R3.pal = pal.map((c) => {
          const k = cssColor(c).toLowerCase();
          return h("button", { class: "g-sw", data: { c: k }, style: { background: k }, attrs: { type: "button", "aria-label": "Couleur " + k }, on: { click: () => paint(k) } });
        });
        const play = h("button", { class: "rw-btn rw-btn--gray g-play", attrs: { type: "button", "aria-label": "Jouer" }, html: icon("play"), on: { click: () => opts.onPlay && opts.onPlay(items[index]) } }, "Jouer");
        const back = h("button", { class: "rw-btn rw-btn--gray g-back", attrs: { type: "button", "aria-label": "Retour" }, html: icon("back"), on: { click: () => opts.onBack && opts.onBack() } }, "Retour");
        const stage2 = h("div", { class: "g-stage" }, o.stage || null);
        el4 = h(
          "div",
          { class: "rw-screen rw-garage" + (o.stage ? " has-stage" : "") },
          h("div", { class: "g-head" }, R3.name),
          R3.total,
          stage2,
          R3.car,
          h(
            "aside",
            { class: "g-side" },
            h("div", { class: "g-box" }, chips),
            R3.sheet,
            h("div", { class: "g-box g-pal" }, R3.pal)
          ),
          play,
          back
        );
        root().appendChild(el4);
        buildItems();
        refresh();
        opts.onSelect && opts.onSelect(items[index], index);
        R3.ready = true;
        const zoneNav = (e) => {
          const a = document.activeElement, k = e.key;
          if (!a || !el4.contains(a) || !k.startsWith("Arrow")) return false;
          const car = () => R3.car.children[index], act = () => R3.sheet.querySelector(".rw-gc-act:not([disabled])"), sw = R3.pal.filter((x) => !x.hidden);
          const go = (t) => {
            if (t) t.focus({ preventScroll: true });
            return true;
          };
          if (a.matches(".g-car")) return k === "ArrowRight" ? go(act() || sw[0]) : k === "ArrowLeft" ? go(el4.querySelector(".g-back")) : false;
          if (a.matches(".rw-gc-act")) return k === "ArrowLeft" || k === "ArrowUp" ? go(car()) : k === "ArrowDown" ? go(sw[0]) : true;
          const i = sw.indexOf(a), cols = 13;
          if (i >= 0) {
            if (k === "ArrowLeft") return go(i % cols ? sw[i - 1] : car());
            if (k === "ArrowRight") return go(i % cols < cols - 1 ? sw[i + 1] : a);
            if (k === "ArrowUp") return go(i >= cols ? sw[i - cols] : act() || car());
            return go(sw[i + cols] || el4.querySelector(".g-play"));
          }
          if (a.matches(".g-play, .g-back")) return k === "ArrowUp" ? go(car()) : k === "ArrowDown" ? true : go(a.matches(".g-back") ? k === "ArrowRight" ? el4.querySelector(".g-play") : a : k === "ArrowLeft" ? el4.querySelector(".g-back") : act() || sw[0]);
          return false;
        };
        onKey = (e) => {
          if (e.target && e.target.closest && e.target.closest(".rw-modal")) return;
          const k = e.key;
          if (zoneNav(e)) {
          } else if (k === "Enter" && e.target && e.target.matches && e.target.matches("button:not(.g-car)")) return;
          else if (k === "ArrowDown" || k === "s") select(index + 1);
          else if (k === "ArrowUp" || k === "z") select(index - 1);
          else if (k === "Enter") opts.onPlay && opts.onPlay(items[index]);
          else if (k === "Escape") opts.onBack && opts.onBack();
          else return;
          e.preventDefault();
          e.stopPropagation();
        };
        addEventListener("keydown", onKey, true);
        let wheelLock = 0;
        onWheel = (e) => {
          const t = performance.now();
          if (t - wheelLock < 120) return;
          wheelLock = t;
          select(index + (e.deltaY > 0 ? 1 : -1));
        };
        el4.addEventListener("wheel", onWheel, { passive: true });
        return this;
      },
      select,
      /** Remplace la liste (après un achat, par exemple), en gardant l'élu. */
      update(newItems, extra) {
        if (!el4) return;
        items = opts.sortByRarity || extra && extra.sortByRarity ? sortByRarity(newItems) : newItems;
        if (extra) Object.assign(opts, extra);
        index = Math.max(0, Math.min(items.length - 1, index));
        buildItems();
        refresh();
        opts.onSelect && opts.onSelect(items[index], index);
      },
      // la scène montre de nouveau la voiture choisie (les vignettes viennent d'être redessinées)
      close() {
        if (onKey) removeEventListener("keydown", onKey, true);
        onKey = null;
        if (el4) el4.remove();
        el4 = null;
      },
      get current() {
        return items[index];
      }
    };
  }
  var GARAGE_STATS, hex, PALETTE, COUNT_COLORS, cssColor;
  var init_garage = __esm({
    "common/ui/garage.js"() {
      init_dom();
      init_icons();
      init_card();
      init_vehicle_sheet();
      GARAGE_STATS = [["engine", "Moteur"], ["armor", "Blindage"], ["health", "Vie"]];
      hex = (h_, s, l) => {
        const a = s * Math.min(l, 1 - l), f = (n) => {
          const k = (n + h_ / 30) % 12;
          return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
        };
        return "#" + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("");
      };
      PALETTE = (() => {
        const out = [];
        for (let c = 0; c < 13; c++) {
          const g = Math.round(242 - c * 19.5);
          out.push("#" + [g, g, g].map((v) => v.toString(16).padStart(2, "0")).join(""));
        }
        const L2 = [0.2, 0.34, 0.46, 0.58, 0.68, 0.78, 0.86];
        for (let r = 0; r < 7; r++) for (let c = 0; c < 13; c++) out.push(hex((c * 27 + 330) % 360, r === 0 ? 0.5 : 0.85, L2[r]));
        return out;
      })();
      COUNT_COLORS = { common: "var(--rw-green)", rare: "var(--rw-blue)", epic: "var(--rw-violet-light)", mythic: "var(--rw-rarity-mythic)", legendary: "var(--rw-rarity-legendary)" };
      cssColor = (c) => typeof c === "number" ? "#" + c.toString(16).padStart(6, "0") : c || "var(--rw-neutral)";
    }
  });

  // common/ui/panels.js
  var init_panels = __esm({
    "common/ui/panels.js"() {
    }
  });

  // common/ui/title.js
  function createTitleScreen(o = {}) {
    const logo = o.logo && typeof o.logo === "object" ? o.logo : h("h1", { class: "rw-title-logo", text: o.logo || "" });
    const tag = o.tagline ? h("p", { class: "rw-title-tag", text: o.tagline }) : null;
    const buttons = (o.buttons || []).map((b) => h("button", {
      class: "rw-btn rw-btn--block " + (KIND[b.kind] || ""),
      attrs: { type: "button", ...b.disabled ? { disabled: "" } : {} },
      text: b.label,
      on: { click: () => {
        if (b.onPress) b.onPress();
      } }
    }));
    const menu = h("nav", { class: "rw-title-menu", attrs: { "aria-label": "Menu principal" } }, ...buttons);
    const foot = o.footer ? h("p", { class: "rw-title-foot", text: o.footer }) : null;
    const el4 = h("div", { class: "rw-title-screen" }, h("div", { class: "rw-title-box" }, logo, tag, menu, foot));
    if (o.size === "large") el4.classList.add("rw-title-screen--large");
    arrowNav(el4);
    if (o.mount !== false) root().appendChild(el4);
    return {
      el: el4,
      buttons,
      show() {
        el4.hidden = false;
        if (buttons[0]) buttons[0].focus();
      },
      hide() {
        el4.hidden = true;
      },
      remove() {
        el4.remove();
      }
    };
  }
  var KIND;
  var init_title = __esm({
    "common/ui/title.js"() {
      init_dom();
      KIND = { danger: "rw-btn--danger", secondary: "rw-btn--secondary", good: "rw-btn--good" };
    }
  });

  // common/ui/padnav.js
  function topScope(doc = document) {
    const list = (q) => [...doc.querySelectorAll(q)].filter((e) => !e.matches(SKIP) && visible(e));
    const ui = list(SCOPES), all = ui.length ? ui : list(PAGE_SCOPES);
    return all.length ? all[all.length - 1] : null;
  }
  function key(target, k, scope) {
    const ev = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
    let atScope = null;
    const seen = (e) => {
      if (e === ev) atScope = e.defaultPrevented;
    };
    scope.addEventListener("keydown", seen);
    target.dispatchEvent(ev);
    scope.removeEventListener("keydown", seen);
    return { defaultPrevented: atScope === null ? ev.defaultPrevented : atScope };
  }
  function createPadNav() {
    let raf = 0, pads = 0;
    const held = { up: 0, down: 0, left: 0, right: 0, a: 0, b: 0 };
    let prevScope = null;
    const readPad = () => {
      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected) return list[i];
      return null;
    };
    const down = (pad) => {
      const b = (n) => !!(pad.buttons[n] && pad.buttons[n].pressed);
      const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
      return { up: b(12) || y < -0.6, down: b(13) || y > 0.6, left: b(14) || x < -0.6, right: b(15) || x > 0.6, a: b(0), b: b(1) };
    };
    const fire = (name, scope) => {
      const cur = document.activeElement && scope.contains(document.activeElement) ? document.activeElement : null;
      if (name === "a") {
        if (scope.id === "garage") {
          key(scope, "Enter", scope);
          return;
        }
        const clickable = cur && cur.matches("button, [role=button], input[type=checkbox]");
        if (clickable && !cur.matches(".is-selected, .is-sel")) cur.click();
        else if (!key(cur || scope, "Enter", scope).defaultPrevented && clickable) cur.click();
        return;
      }
      if (name === "b") {
        const btns = [...scope.querySelectorAll("button:not([disabled])")].filter(visible);
        const find = (rx) => btns.find((x) => rx.test(x.textContent.trim()));
        const t = find(/^(retour|fermer|annuler|non)\b/i) || btns.find((x) => x.matches(".g-back, .rw-fiches-back")) || find(/^reprendre\b/i);
        if (t) t.click();
        else key(cur || scope, "Escape", scope);
        return;
      }
      if (cur && cur.matches("input[type=range]") && (name === "left" || name === "right")) {
        name === "left" ? cur.stepDown() : cur.stepUp();
        cur.dispatchEvent(new Event("input", { bubbles: true }));
        cur.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      const ev = key(cur || scope, DIRS[name], scope);
      if (ev.defaultPrevented) return;
      const items = [...scope.querySelectorAll(FOCUSABLE)].filter(visible);
      if (!items.length) return;
      const d = name === "down" || name === "right" ? 1 : -1, i = items.indexOf(cur);
      items[i < 0 ? d > 0 ? 0 : items.length - 1 : (i + d + items.length) % items.length].focus();
    };
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const scope = topScope();
      if (scope !== prevScope) {
        prevScope = scope;
        for (const k in held) held[k] = now + FIRST_DELAY * 2;
        if (scope && !scope.contains(document.activeElement)) {
          const f = scope.querySelector(PREFERRED) || [...scope.querySelectorAll(FOCUSABLE)].find(visible);
          if (f && f.matches(FOCUSABLE)) f.focus({ preventScroll: true });
        }
      }
      const pad = readPad();
      if (!pad || !scope) {
        for (const k in held) held[k] = 0;
        return;
      }
      const d = down(pad);
      for (const k in held) {
        if (!d[k]) {
          held[k] = 0;
          continue;
        }
        if (held[k] === 0) {
          held[k] = now + FIRST_DELAY;
          fire(k, scope);
        } else if (held[k] > 0 && now >= held[k] && k !== "a" && k !== "b") {
          held[k] = now + REPEAT;
          fire(k, scope);
        }
      }
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      prevScope = null;
    };
    addEventListener("gamepadconnected", () => {
      pads++;
      start();
    });
    addEventListener("gamepaddisconnected", () => {
      pads = Math.max(0, pads - 1);
      if (!pads) stop();
    });
    if (readPad()) {
      pads = 1;
      start();
    }
    return { start, stop, get active() {
      return !!raf;
    } };
  }
  var SCOPES, PAGE_SCOPES, SKIP, FOCUSABLE, PREFERRED, DIRS, FIRST_DELAY, REPEAT, visible;
  var init_padnav = __esm({
    "common/ui/padnav.js"() {
      SCOPES = "#rw-ui > .rw-screen, #rw-ui > .rw-title-screen";
      PAGE_SCOPES = "#start, #garage, #cheats";
      SKIP = ".rw-loading, .rw-toasts";
      FOCUSABLE = 'button:not([disabled]), input:not([type=file]):not([disabled]), [tabindex="0"]';
      PREFERRED = '.is-current, .is-selected, .is-sel, [aria-selected="true"]';
      DIRS = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" };
      FIRST_DELAY = 380;
      REPEAT = 130;
      visible = (e) => !e.hidden && !e.closest("[hidden]") && e.getClientRects().length > 0;
    }
  });

  // common/ui/index.js
  function createUI(ctx2) {
    root();
    if (ctx2.settings) {
      applyMotion(ctx2.settings);
      ctx2.events && ctx2.events.on && ctx2.events.on("settings:change", (e) => {
        if (!e || e.key === "reducedMotion" || e.key === "*") applyMotion(ctx2.settings);
      });
    }
    const overlays = createOverlays(ctx2);
    if (!ctx2.padNav) ctx2.padNav = createPadNav();
    const ui = {
      hud: createHud(ctx2),
      pause: createPause(ctx2, overlays),
      loading: overlays.loading,
      toast: overlays.toast,
      modal: overlays.modal,
      gameOver: overlays.gameOver,
      banknote: createBanknotes(ctx2),
      // ---- ajouts rétro-compatibles ----
      card: createCard(),
      shop: createShop(ctx2),
      garage: createGarage(),
      settings: {
        open(onClose) {
          ui.pause.openSettings(onClose || (ctx2.paused ? void 0 : () => {
          }));
        },
        // hors pause (écran-titre), « Retour » referme au lieu d'ouvrir la Pause
        /** Entrée discrète de l'écran des réglages (un petit carré presque invisible, en bas à droite). Réservée à Goofy (page de triche). */
        addHiddenEntry(entry) {
          (ctx2.hiddenSettingsEntries = ctx2.hiddenSettingsEntries || []).push(entry);
        }
      },
      controls: { open() {
        ui.pause.openControls();
      } }
    };
    if (!ctx2.ui) ctx2.ui = ui;
    return ui;
  }
  var init_ui = __esm({
    "common/ui/index.js"() {
      init_hud();
      init_overlays();
      init_pause();
      init_money();
      init_card();
      init_card();
      init_garage();
      init_settings2();
      init_shop();
      init_dom();
      init_icons();
      init_garage();
      init_panels();
      init_title();
      init_shop();
      init_stars();
      init_vehicle_sheet();
      init_padnav();
      init_padnav();
    }
  });

  // common/core/api-version.js
  var API_VERSION;
  var init_api_version = __esm({
    "common/core/api-version.js"() {
      API_VERSION = "1.3.0";
    }
  });

  // common/core/boot.js
  async function boot(loadGame, opts = {}) {
    const THREE = window.THREE;
    const params = new URLSearchParams(location.search);
    const debug = params.has("debug");
    const forceQuality = TIERS2.includes(params.get("quality")) ? params.get("quality") : null;
    const showFpsNow = params.has("fps") && params.get("fps") !== "0";
    const banner = createErrorBanner(debug);
    const status = createStatusStrip();
    if (!THREE) {
      showFatal("Three.js n'est pas charg\xE9", "Le fichier vendor/three/three.min.js manque ou n'a pas \xE9t\xE9 inclus dans la page avant le script du jeu.");
      return null;
    }
    const container = document.getElementById("app") || document.body;
    const events = createEventBus();
    const settings = createSettings(events);
    const gpu = detectGpu();
    const saved = settings.get("quality");
    const wantedQuality = forceQuality || (TIERS2.includes(saved) ? saved : gpu.tier);
    const canvas = document.createElement("canvas");
    canvas.id = "game";
    canvas.style.cssText = "display:block;width:100%;height:100%";
    container.appendChild(canvas);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: wantedQuality !== "low",
        alpha: false,
        stencil: false,
        powerPreference: gpu.integrated ? "default" : "high-performance"
        // « default » évite de réveiller un GPU dédié inutilement
      });
      if (renderer.getContext().isContextLost()) throw new Error("contexte perdu au d\xE9marrage");
    } catch (e) {
      canvas.remove();
      showFatal(
        "Ton navigateur ne peut pas afficher le jeu",
        "WebGL (l'affichage 3D) est indisponible ou d\xE9sactiv\xE9.\n\nEssaie : mettre \xE0 jour le navigateur, activer \xAB l'acc\xE9l\xE9ration mat\xE9rielle \xBB dans ses r\xE9glages, ou changer de navigateur (Chrome, Firefox, Edge, Safari)."
      );
      console.error("[roadworld] WebGL indisponible :", e);
      return null;
    }
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setSize(innerWidth, innerHeight, false);
    const perf = createPerf(renderer, settings, events, { forceQuality, startTier: gpu.tier, gpuName: gpu.renderer });
    let loader = null;
    const audio = createAudio(settings, events, { getBuffer: (id) => loader && loader.get(id) });
    const origin = createOrigin(events);
    const scene = new THREE.Scene();
    const camera2 = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2e3);
    loader = createLoader(renderer, { getScene: () => ctx2.scene, getCamera: () => ctx2.camera, schedule: perf.schedule, decodeAudio: audio.decode });
    let started = false, ctxLost = false, loop = null, resizePending = false;
    const invalidate = () => {
      if (loop) loop.invalidate();
    };
    const input = createInput(window, {
      lockElement: canvas,
      onRebind(action, keys) {
        const id = ctx2.game ? ctx2.game.id : opts.gameId;
        if (!id) return;
        const all = { ...settings.get("keybinds") };
        const mine = { ...all[id] || {} };
        if (keys) mine[action] = keys;
        else delete mine[action];
        if (Object.keys(mine).length) all[id] = mine;
        else delete all[id];
        settings.set("keybinds", all);
      },
      onPointerLock(locked) {
        if (!locked && started && !ctx2.paused && !debug) ctx2.pause();
      }
      // Échap libère la souris : ça vaut pause
    });
    const ctx2 = {
      apiVersion: API_VERSION,
      THREE,
      renderer,
      scene,
      camera: camera2,
      canvas,
      container,
      events,
      settings,
      perf,
      input,
      loader,
      audio,
      origin,
      gpu,
      debug,
      color,
      // color(hex) : voir color.js
      save: null,
      ui: null,
      game: null,
      paused: false,
      time: { now: 0, dt: STEP2, scale: 1 },
      log: (...a) => console.log("[roadworld]", ...a),
      setCamera(c) {
        ctx2.camera = c;
        fitCamera();
        invalidate();
      },
      /** À appeler si tu modifies la scène PENDANT la pause (en pause le décor n'est redessiné que si nécessaire). Sans effet en jeu. */
      requestRender() {
        invalidate();
      },
      pause() {
        if (ctx2.paused || ctx2.noPause || !ctx2.ui) return;
        ctx2.paused = true;
        input.releaseAll();
        input.unlockPointer();
        if (ctx2.save) ctx2.save.flush();
        invalidate();
        ctx2.ui.pause.open();
        events.emit("game:pause");
      },
      resume() {
        if (!ctx2.paused) return;
        ctx2.paused = false;
        ctx2.ui.pause.close();
        if (loop) loop.resetTiming();
        events.emit("game:resume");
      },
      quitToMenu() {
        events.emit("game:quit");
        if (ctx2.save) ctx2.save.flush();
        settings.flush();
        location.href = opts.menuUrl || "../../index.html";
      }
    };
    ctx2.ui = createUI(ctx2);
    const overlay = createOverlay(ctx2, { force: showFpsNow || debug, debug });
    function fitCamera() {
      if (ctx2.camera.isPerspectiveCamera) {
        ctx2.camera.aspect = innerWidth / innerHeight;
        ctx2.camera.updateProjectionMatrix();
      }
    }
    function resize() {
      renderer.setSize(innerWidth, innerHeight, false);
      fitCamera();
      invalidate();
      events.emit("core:resize", { width: innerWidth, height: innerHeight });
    }
    addEventListener("resize", () => {
      if (loop) resizePending = true;
      else resize();
    });
    const refreshCap = () => {
      const c = settings.get("fpsCap");
      perf.setTargetMs(c > 0 ? 1e3 / c : 1e3 / 60);
      if (loop) loop.resetTiming();
    };
    refreshCap();
    events.on("settings:change", ({ key: key5 }) => {
      if (key5 === "fpsCap" || key5 === "*") refreshCap();
      invalidate();
    });
    events.on("perf:quality", invalidate);
    canvas.addEventListener("webglcontextlost", () => {
      ctxLost = true;
      status.show("L'affichage a \xE9t\xE9 interrompu par la carte graphique. Le jeu reprend tout seul dans un instant\u2026");
      events.emit("core:contextlost");
    });
    canvas.addEventListener("webglcontextrestored", () => {
      ctxLost = false;
      status.hide();
      renderer.setPixelRatio(renderer.getPixelRatio());
      if (loop) loop.resetTiming();
      events.emit("core:contextrestored");
    });
    addEventListener("blur", () => {
      if (started && !debug) ctx2.pause();
    });
    document.addEventListener("visibilitychange", () => {
      if (loop) loop.resetTiming();
      if (document.hidden) {
        if (ctx2.save) ctx2.save.flush();
        if (started && !debug) ctx2.pause();
      }
    });
    ctx2.ui.loading.show(opts.title || "");
    try {
      const mod = await loadGame();
      const game = mod && mod.default;
      if (!game || typeof game.init !== "function" || typeof game.update !== "function") throw new Error("game.js doit faire \xAB export default defineGame({ id, title, init, update, \u2026 }) \xBB.");
      ctx2.game = game;
      ctx2.save = createSave(game.id || opts.gameId || "game", game.saveSchema || 1, game.saveMigrations || {}, { onError: (m) => ctx2.log("sauvegarde :", m), legacy: game.legacySave });
      input.bind({ pause: ["Escape", "p"], ...game.bindings || {} });
      const mine = (settings.get("keybinds") || {})[game.id];
      if (mine) {
        for (const [a, k] of Object.entries(mine)) if (a in input.bindings() && Array.isArray(k)) input.rebind(a, k, true);
      }
      if (game.register) await game.register(ctx2);
      if (game.assets && game.assets.length) await loader.load(game.assets, (p) => ctx2.ui.loading.progress(p));
      await game.init(ctx2);
      ctx2.ui.loading.hide();
      loop = createLoop({
        ctx: ctx2,
        game,
        perf,
        input,
        overlay,
        isSuspended: () => ctxLost,
        onError: (e) => banner.show(banner.text(e)),
        onFrameStart: () => {
          if (resizePending) {
            resizePending = false;
            resize();
          }
        }
      });
      started = true;
      if (game.start) game.start();
      events.emit("game:start", { id: game.id });
      loop.start();
      if (gpu.software) ctx2.ui.toast("Acc\xE9l\xE9ration graphique d\xE9sactiv\xE9e : le jeu sera lent. Active l'acc\xE9l\xE9ration mat\xE9rielle du navigateur.", { kind: "bad", duration: 8e3 });
      if (debug) ctx2.log("GPU :", gpu.renderer, "\xB7 palier de d\xE9part :", perf.quality, "\xB7 API", API_VERSION);
    } catch (e) {
      ctx2.ui.loading.hide();
      showFatal("Impossible de lancer le jeu", banner.text(e));
      console.error("[roadworld]", e);
      return null;
    }
    return ctx2;
  }
  var TIERS2;
  var init_boot = __esm({
    "common/core/boot.js"() {
      init_events();
      init_save();
      init_settings();
      init_input();
      init_loader();
      init_perf();
      init_audio();
      init_origin();
      init_color();
      init_gpu();
      init_loop();
      init_debug();
      init_ui();
      init_api_version();
      TIERS2 = ["low", "medium", "high"];
    }
  });

  // common/core/index.js
  function defineGame(def) {
    for (const k of ["id", "title", "init", "update"]) if (!def[k]) throw new Error("defineGame : \xAB " + k + " \xBB manquant");
    return def;
  }
  var init_core = __esm({
    "common/core/index.js"() {
      init_boot();
      init_events();
      init_settings();
      init_save();
      init_api_version();
      init_color();
    }
  });

  // common/sky/biomes.js
  function createBiomeClimate(THREE) {
    const cur = { hazeAmt: FALLBACK.hazeAmt, view: 1, cold: 0 }, haze = new THREE.Color(...FALLBACK.haze);
    const goal = { hazeAmt: FALLBACK.hazeAmt, view: 1, cold: 0 }, goalHaze = new THREE.Color(...FALLBACK.haze);
    let id = "plains";
    return {
      cur,
      haze,
      get id() {
        return id;
      },
      set(next) {
        const c = climateOf(next);
        id = BIOME_CLIMATES[next] ? next : "plains";
        goal.hazeAmt = c.hazeAmt;
        goal.view = c.view;
        goal.cold = c.cold ? 1 : 0;
        goalHaze.setRGB(...c.haze);
        return c;
      },
      /** Retourne true tant que quelque chose bouge encore (le ciel sait alors qu'il doit se recalculer). */
      update(dt) {
        const k = 1 - Math.exp(-dt / 2.6);
        cur.hazeAmt += (goal.hazeAmt - cur.hazeAmt) * k;
        cur.view += (goal.view - cur.view) * k;
        cur.cold += (goal.cold - cur.cold) * k;
        haze.lerp(goalHaze, k);
        return Math.abs(goal.hazeAmt - cur.hazeAmt) + Math.abs(goal.view - cur.view) + Math.abs(goal.cold - cur.cold) > 3e-3;
      }
    };
  }
  var BIOME_CLIMATES, FALLBACK, climateOf;
  var init_biomes = __esm({
    "common/sky/biomes.js"() {
      BIOME_CLIMATES = {
        ocean: { haze: [0.72, 0.83, 0.93], hazeAmt: 0.26, view: 1, bias: { partly: 1.3, fog: 1.2, storm: 1.3 } },
        beach: { haze: [0.8, 0.88, 0.95], hazeAmt: 0.24, view: 1, bias: { clear: 1.5, partly: 1.2, rain: 0.6 } },
        plains: { haze: [0.8, 0.86, 0.92], hazeAmt: 0.06, view: 1, bias: {} },
        forest: { haze: [0.78, 0.88, 0.82], hazeAmt: 0.2, view: 0.92, bias: { rain: 1.4, fog: 1.5, clear: 0.8 } },
        birch: { haze: [0.84, 0.9, 0.84], hazeAmt: 0.18, view: 0.94, bias: { fog: 1.3, partly: 1.2 } },
        taiga: { haze: [0.82, 0.88, 0.95], hazeAmt: 0.3, view: 0.86, cold: true, bias: { overcast: 1.5, fog: 1.6, snow: 2.5, rain: 0.3, storm: 0 } },
        tundra: { haze: [0.86, 0.91, 0.98], hazeAmt: 0.38, view: 0.8, cold: true, bias: { overcast: 1.6, fog: 1.8, snow: 3, rain: 0, storm: 0, clear: 0.8 } },
        snow: { haze: [0.86, 0.91, 0.98], hazeAmt: 0.36, view: 0.82, cold: true, bias: { overcast: 1.5, fog: 1.4, snow: 3, rain: 0, storm: 0 } },
        desert: { haze: [0.95, 0.83, 0.62], hazeAmt: 0.5, view: 0.92, bias: { clear: 2.4, partly: 1.2, cloudy: 0.5, overcast: 0.2, rain: 0, storm: 0, fog: 0.1 } },
        badlands: { haze: [0.93, 0.74, 0.56], hazeAmt: 0.48, view: 0.92, bias: { clear: 2, partly: 1.2, overcast: 0.3, rain: 0.1, storm: 0.2, fog: 0.2 } },
        savanna: { haze: [0.95, 0.87, 0.68], hazeAmt: 0.32, view: 0.96, bias: { clear: 1.7, partly: 1.2, rain: 0.7, fog: 0.3 } },
        jungle: { haze: [0.66, 0.83, 0.7], hazeAmt: 0.44, view: 0.74, bias: { rain: 2.3, storm: 1.7, fog: 2.5, overcast: 1.4, clear: 0.4 } },
        swamp: { haze: [0.72, 0.82, 0.66], hazeAmt: 0.48, view: 0.62, bias: { fog: 3, rain: 1.4, overcast: 1.4, clear: 0.3, partly: 0.6 } }
      };
      FALLBACK = BIOME_CLIMATES.plains;
      climateOf = (id) => BIOME_CLIMATES[id] || FALLBACK;
    }
  });

  // common/sky/plan.js
  function buildCurve(plan, dayLengthSec) {
    const pts = plan.map((p) => ({
      at: p.at !== void 0 ? p.at : p.sec / dayLengthSec,
      hour: p.hour
    })).sort((a, b) => a.at - b.at);
    if (pts.length < 2) throw new Error("sky.plan : au moins 2 points");
    for (let i = 1; i < pts.length; i++) while (pts[i].hour <= pts[i - 1].hour) pts[i].hour += WRAP;
    if (pts[0].at > 0) pts.unshift({ at: 0, hour: pts[pts.length - 1].hour - WRAP });
    const last = pts[pts.length - 1];
    if (last.at < 1) pts.push({ at: 1, hour: pts[0].hour + WRAP });
    else last.hour = pts[0].hour + WRAP;
    const base2 = pts.length - 1;
    const X = [], Y = [];
    for (let c = -1; c <= 1; c++) for (let i = 0; i < base2; i++) {
      X.push(c + pts[i].at);
      Y.push(pts[i].hour + c * WRAP);
    }
    X.push(2);
    Y.push(pts[0].hour + 2 * WRAP);
    const n = X.length, h2 = [], d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) {
      h2[i] = X[i + 1] - X[i];
      d[i] = (Y[i + 1] - Y[i]) / h2[i];
    }
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      const w1 = 2 * h2[i] + h2[i - 1], w2 = h2[i] + 2 * h2[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
    return { X, Y, h: h2, m, n };
  }
  function createClock(o = {}) {
    let dayLength = o.dayLengthSec || 600;
    let curve = buildCurve(o.plan || DEFAULT_PLAN, dayLength);
    let u = 0;
    let speed = 1;
    function hourAt(x) {
      const c = curve;
      const xx = x - Math.floor(x);
      let lo = 0, hi = c.n - 2;
      while (lo < hi) {
        const mid = lo + hi + 1 >> 1;
        if (c.X[mid] <= xx) lo = mid;
        else hi = mid - 1;
      }
      const i = lo, s = (xx - c.X[i]) / c.h[i], s2 = s * s, s3 = s2 * s;
      const y = (2 * s3 - 3 * s2 + 1) * c.Y[i] + (s3 - 2 * s2 + s) * c.h[i] * c.m[i] + (-2 * s3 + 3 * s2) * c.Y[i + 1] + (s3 - s2) * c.h[i] * c.m[i + 1];
      return (y % WRAP + WRAP) % WRAP;
    }
    function uForHour(hour) {
      const target = (hour % WRAP + WRAP) % WRAP;
      const h0 = hourAt(0);
      const rel = ((target - h0) % WRAP + WRAP) % WRAP;
      let lo = 0, hi = 1;
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        const got = ((hourAt(mid) - h0) % WRAP + WRAP) % WRAP;
        if (mid > 0 && got < 1e-9) {
          hi = mid;
          continue;
        }
        if (got < rel) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    }
    if (o.startHour !== void 0) u = uForHour(o.startHour);
    else u = uForHour(10);
    return {
      get hour() {
        return hourAt(u);
      },
      get u() {
        return u;
      },
      get dayLengthSec() {
        return dayLength;
      },
      get speed() {
        return speed;
      },
      advance(dt) {
        u += dt * speed / dayLength;
        u -= Math.floor(u);
      },
      setHour(h2) {
        u = uForHour(h2);
      },
      setSpeed(k) {
        speed = Math.max(0, k);
      },
      setDayLength(sec) {
        dayLength = Math.max(10, sec);
      },
      setPlan(plan) {
        curve = buildCurve(plan, dayLength);
      },
      hourAt
    };
  }
  var WRAP, DEFAULT_PLAN;
  var init_plan = __esm({
    "common/sky/plan.js"() {
      WRAP = 24;
      DEFAULT_PLAN = [
        { at: 0, hour: 4.8 },
        // début d'aube (soleil à −18°, première lueur)
        { at: 0.09, hour: 7.25 },
        // le jour est levé
        { at: 0.54, hour: 16.75 },
        // le soleil commence à descendre vers l'horizon
        { at: 0.68, hour: 19.25 },
        // fin du coucher : le crépuscule a pris 84 s
        { at: 0.75, hour: 21 },
        // nuit tombée : le ciel passe vite du pourpre au bleu nuit
        { at: 0.84, hour: 27 },
        // le cœur de la nuit file : 6 h de jeu en 54 s (nuit noire ≈ 60 s)
        { at: 1, hour: 28.8 }
        // = 4,8 h le lendemain : la lueur d'avant-aube monte lentement
      ];
    }
  });

  // common/sky/palette.js
  function isSrgbOut(ctx2) {
    return !!(ctx2.renderer && ctx2.THREE && ctx2.renderer.outputEncoding === ctx2.THREE.sRGBEncoding);
  }
  function createPalette(ctx2, flat) {
    const THREE = ctx2.THREE;
    const keys = (flat ? KEYS_FLAT_HEX : KEYS_HEX).map((k) => ({ s: k[0], c: k.slice(1).map((h2) => new THREE.Color(h2)) }));
    const out = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), cloudLit: new THREE.Color(), cloudShade: new THREE.Color() };
    const names = ["top", "hor", "sun", "cloudLit", "cloudShade"];
    const api = {
      out,
      srgb: isSrgbOut(ctx2),
      glow: new THREE.Color(GLOW_HEX),
      belt: new THREE.Color(BELT_HEX),
      moon: new THREE.Color(MOON_HEX),
      moonLight: new THREE.Color(MOONLIGHT_HEX),
      /** Couleur d'affichage → espace de travail (copie dans `target`, qui est renvoyée). */
      work(c, target) {
        target.copy(c);
        if (api.srgb) target.convertSRGBToLinear();
        return target;
      },
      /** Remplit `out` pour la hauteur de soleil s. */
      sample(s) {
        let i = 0;
        while (i < keys.length - 2 && s >= keys[i + 1].s) i++;
        const a = keys[i], b = keys[i + 1];
        const t = smooth(Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))));
        for (let k = 0; k < names.length; k++) out[names[k]].copy(a.c[k]).lerp(b.c[k], t);
        return out;
      }
    };
    return api;
  }
  var KEYS_HEX, KEYS_FLAT_HEX, GLOW_HEX, BELT_HEX, MOON_HEX, MOONLIGHT_HEX, smooth;
  var init_palette = __esm({
    "common/sky/palette.js"() {
      KEYS_HEX = [
        [-0.32, 198159, 726312, 16742970, 1712696, 856608],
        // nuit
        [-0.12, 1189194, 8015684, 16742970, 9071200, 3819104],
        // crépuscule avancé
        [0, 2774415, 15767386, 16747077, 16759180, 8227496],
        // soleil à l'horizon
        [0.12, 3830461, 16107151, 16757611, 16769732, 8886456],
        // heure dorée
        [0.35, 3108560, 11457522, 16770752, 16777215, 9414344],
        // matin / après-midi
        [0.7, 2582223, 11064053, 16774364, 16777215, 9545932]
        // plein jour
      ];
      KEYS_FLAT_HEX = [
        [-0.32, 660016, 1451343, 16765803, 2767462, 1582408],
        [-0.12, 1783142, 13003338, 16751164, 13208172, 4872838],
        [0, 4159688, 16162906, 16751164, 16762778, 9085648],
        [0.12, 4695024, 16502926, 16761418, 16773334, 10928358],
        [0.35, 4703229, 12577534, 16769658, 16777215, 11851506],
        [0.7, 4177144, 12577534, 16769658, 16777215, 11851506]
      ];
      GLOW_HEX = 16750160;
      BELT_HEX = 14457492;
      MOON_HEX = 15331067;
      MOONLIGHT_HEX = 9414880;
      smooth = (t) => t * t * (3 - 2 * t);
    }
  });

  // common/sky/dome.js
  function createDome(ctx2, { flat = false, cloudQuality = 2, srgbOut = false } = {}) {
    const THREE = ctx2.THREE;
    const V3 = () => new THREE.Vector3(), C = () => new THREE.Color();
    const uniforms = {
      uX: { value: V3() },
      uY: { value: V3() },
      uZ: { value: V3() },
      uTan: { value: new THREE.Vector2(0.58, 0.58) },
      uTop: { value: C() },
      uHor: { value: C() },
      uGlow: { value: C() },
      uBelt: { value: C() },
      uSunDir: { value: V3() },
      uSunAz: { value: new THREE.Vector2(1, 0) },
      uSunCol: { value: C() },
      uSunAmt: { value: 1 },
      uDusk: { value: 0 },
      uCloudLit: { value: C() },
      uCloudShade: { value: C() },
      uCover: { value: 0.45 },
      uTime: { value: 0 },
      uWind: { value: new THREE.Vector2(6e-3, 2e-3) },
      uMoonR: { value: 0.03 },
      uPxAng: { value: 17e-4 },
      uMoonDir: { value: V3() },
      uMoonRight: { value: V3() },
      uMoonUp: { value: V3() },
      uMoonLight: { value: V3() },
      uMoonAmt: { value: 0 },
      uMoonCol: { value: C() },
      uSoft: { value: 0.2 },
      uFlat: { value: 0 },
      uDark: { value: 0 },
      uFog: { value: 0 },
      uFogCol: { value: C() },
      uSunVis: { value: 1 },
      uFlash: { value: 0 },
      uRainbow: { value: 0 },
      uFlashCol: { value: new THREE.Color(0.75, 0.82, 1) }
    };
    const defines = () => ({ CLOUDQ: cloudQuality | 0, ...flat ? { FLAT: 1 } : {}, ...srgbOut ? { SRGB_OUT: 1 } : {} });
    const material2 = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines: defines(),
      depthWrite: false,
      depthTest: true,
      fog: false
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new THREE.Mesh(geo, material2);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1e3;
    mesh.name = "sky-dome";
    mesh.matrixAutoUpdate = false;
    mesh.onBeforeRender = (renderer, scene, camera2) => {
      camera2.matrixWorld.extractBasis(uniforms.uX.value, uniforms.uY.value, uniforms.uZ.value);
      const p = camera2.projectionMatrix.elements;
      if (camera2.isOrthographicCamera) uniforms.uTan.value.set(0.55 * (p[5] / p[0]), 0.55);
      else uniforms.uTan.value.set(1 / p[0], 1 / p[5]);
      uniforms.uPxAng.value = 2 * uniforms.uTan.value.y / Math.max(1, renderer.domElement.height);
    };
    return {
      mesh,
      uniforms,
      setCloudQuality(q) {
        if (q === cloudQuality) return;
        cloudQuality = q;
        material2.defines = defines();
        material2.needsUpdate = true;
      },
      /** À rappeler si le noyau change l'encodage de sortie après la création du ciel. */
      setSrgbOut(on) {
        if (on === srgbOut) return;
        srgbOut = on;
        material2.defines = defines();
        material2.needsUpdate = true;
      },
      dispose() {
        geo.dispose();
        material2.dispose();
      }
    };
  }
  var VERT, CLOUD_GLSL, FRAG;
  var init_dome = __esm({
    "common/sky/dome.js"() {
      VERT = /* glsl */
      `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;
      CLOUD_GLSL = /* glsl */
      `
float skyHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float skyNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), u.x), mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float skyFbm2(vec2 p, float t) { vec2 m = vec2(t * 0.010, -t * 0.007); return 0.64 * skyNoise(p) + 0.36 * skyNoise(p * 2.13 + 7.1 + m); }
float skyFbm3(vec2 p, float t) { vec2 m = vec2(t * 0.010, -t * 0.007); return 0.56 * skyNoise(p) + 0.28 * skyNoise(p * 2.07 + 7.1 + m) + 0.16 * skyNoise(p * 4.3 + 3.3 - m * 2.0); }
// couverture nuageuse (0..1) dans la direction d : m\xEAme formule que le d\xF4me
float skyCloudCover(vec3 d, float cover, float soft, vec2 wind, float t) {
  float h = max(d.y, 0.0);
  vec2 cp = d.xz / (h + 0.18) * 1.8 + wind * t;
  float n = skyFbm2(cp, t);
  float thr = 0.80 - 0.60 * cover;
  float sheet = smoothstep(0.7, 1.0, cover) * 0.92;
  return mix(smoothstep(thr, thr + soft, n), 1.0, sheet) * smoothstep(0.0, 0.14, d.y) * step(0.004, cover);
}`;
      FRAG = /* glsl */
      `
uniform vec3 uX; uniform vec3 uY; uniform vec3 uZ;     // axes de la cam\xE9ra dans le monde
uniform vec2 uTan;                                      // demi-champ (tangentes)
uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uGlow; uniform vec3 uBelt;
uniform vec3 uSunDir; uniform vec2 uSunAz; uniform vec3 uSunCol; uniform float uSunAmt; uniform float uDusk;
uniform vec3 uCloudLit; uniform vec3 uCloudShade; uniform float uCover; uniform float uTime; uniform vec2 uWind;
uniform float uSoft; uniform float uFlat; uniform float uDark;                  // m\xE9t\xE9o : bords doux, aplat, noirceur des nuages
uniform float uFog; uniform vec3 uFogCol; uniform float uSunVis;                // m\xE9t\xE9o : brouillard, soleil voil\xE9
uniform float uFlash; uniform vec3 uFlashCol;                                    // \xE9clair
uniform float uRainbow;                                                            // arc-en-ciel (0 : aucun)
uniform vec3 uMoonDir; uniform vec3 uMoonRight; uniform vec3 uMoonUp; uniform vec3 uMoonLight; uniform float uMoonAmt; uniform vec3 uMoonCol;
uniform float uMoonR; uniform float uPxAng;            // rayon de la lune (radians) ; taille d'un pixel (radians)
varying vec2 vNdc;

${CLOUD_GLSL}

void main() {
  vec3 d = normalize(vNdc.x * uTan.x * uX + vNdc.y * uTan.y * uY - uZ);
  float y = d.y;
  float sd = dot(d, uSunDir);
  vec2 hz = d.xz / max(length(d.xz), 0.0001);
  float aw = max(dot(hz, uSunAz), 0.0);               // 1 = c\xF4t\xE9 du soleil, 0 = c\xF4t\xE9 oppos\xE9
  vec3 c;
  float covAll = 0.0;                                   // couverture nuageuse locale (sert au flash d'\xE9clair)

#ifdef FLAT
  // ----- style plat : trois aplats, disque de soleil franc, lune pleine -----
  c = uHor;
  c = mix(c, mix(uHor, uTop, 0.5), step(0.10, y));
  c = mix(c, uTop, step(0.34, y));
  c = mix(c, uHor * 0.9, step(y, 0.0));
  float sunMask = step(0.0, y + 0.02);
  c = mix(c, mix(c, uSunCol, 0.28), step(0.9925, sd) * sunMask);
  c = mix(c, uSunCol, step(0.9972, sd) * sunMask * uSunAmt);
  c = mix(c, uMoonCol, step(0.9984, dot(d, uMoonDir)) * uMoonAmt * step(0.0, y));
#else
  // ----- d\xE9grad\xE9 atmosph\xE9rique : plus p\xE2le vers l'horizon (\xE9paisseur d'air), sol = couleur du brouillard -----
  float e = 1.0 - clamp(y, 0.0, 1.0);
  c = mix(uTop, uHor, pow(e, 3.4));
  c = mix(c, uHor, smoothstep(0.0, -0.2, y));                // sous l'horizon : exactement la couleur de la brume (le grand plan d'eau lointain, fondu dans la brume, ne laisse plus de bord)
  // halos du soleil : voile large + couronne + disque
  float sPos = max(sd, 0.0);
  float ground = smoothstep(-0.12, 0.02, y);
  c += uSunCol * (pow(sPos, 5.0) * 0.10 + pow(sPos, 22.0) * 0.30 + pow(sPos, 420.0) * 1.1) * ground * uSunVis;
  float disc = smoothstep(0.99925, 0.99975, sd) * smoothstep(-0.012, 0.012, y) * uSunAmt;
  vec3 dc = mix(uSunCol * 1.6, vec3(1.6, 1.55, 1.4), smoothstep(0.9996, 0.99995, sd));   // c\u0153ur plus blanc
  c = mix(c, max(dc, c), disc);
  // lueur d'horizon c\xF4t\xE9 soleil (orang\xE9) et bande rose poudr\xE9 du c\xF4t\xE9 oppos\xE9 : seulement \xE0 l'aube et au cr\xE9puscule
  float band = exp(-abs(y) * 5.0) * smoothstep(-0.25, 0.0, y);
  c += uGlow * band * (pow(aw, 3.0) * 0.85 + 0.12) * uDusk;
  c += uBelt * exp(-max(y, 0.0) * 6.5) * smoothstep(-0.2, 0.0, y) * pow(1.0 - aw, 2.0) * uDusk * 0.32;
  // lune : disque \xE9clair\xE9 selon la phase (le c\xF4t\xE9 clair regarde le vrai soleil), bord adouci, c\xF4t\xE9 sombre quasi transparent (jamais un trou noir), lueur douce
  float md = dot(d, uMoonDir);
  if (uMoonAmt > 0.002 && md > 0.90) {
    float lf = 0.5 + 0.5 * uMoonLight.z;                                                     // part \xE9clair\xE9e : 0 nouvelle \xB7 1 pleine
    float mg = (pow(max(md, 0.0), 160.0) * 0.20 + pow(max(md, 0.0), 24.0) * 0.050) * (0.30 + 0.70 * lf);   // couronne serr\xE9e + voile large (plus faibles pour un croissant)
    c += uMoonCol * mg * uMoonAmt;
    if (md > 0.99) {
      float px = dot(d, uMoonRight) / uMoonR, py = dot(d, uMoonUp) / uMoonR;
      float r = sqrt(px * px + py * py);
      if (r < 1.3) {
        float nz = sqrt(max(1.0 - r * r, 0.0));
        vec3 n = vec3(px, py, nz);
        float term = smoothstep(-0.10, 0.50, dot(n, uMoonLight));                           // passage jour/nuit lunaire doux
        float tex = 0.82 + 0.18 * (0.5 + 0.5 * sin(px * 2.9 + 1.3) * sin(py * 2.4 + 0.7)) + 0.06 * sin(px * 6.0 + py * 4.0) * sin(py * 5.0 - px * 3.0);   // mers lunaires douces
        vec3 surf = uMoonCol * tex * (0.78 + 0.22 * nz) * term + vec3(0.020, 0.028, 0.045) * (1.0 - term);   // lumi\xE8re cendr\xE9e c\xF4t\xE9 ombre
        float feather = max(0.14, 1.8 * uPxAng / uMoonR);                                    // bord flou, jamais plus fin que ~2 pixels
        float edge = smoothstep(1.0 + feather * 0.5, 1.0 - feather, r);
        c = mix(c, surf, edge * mix(0.14, 1.0, term) * uMoonAmt);
      }
    }
  }
#endif

#if CLOUDQ > 0
  if (y > 0.0) {
  #ifdef FLAT
    // flat : pas de nuages dans le d\xF4me (voir flatclouds.js)
  #else
    float h = y;
    vec2 cp = d.xz / (h + 0.18) * 1.8 + uWind * uTime;
    #if CLOUDQ >= 2
      float n = skyFbm3(cp, uTime);
    #else
      float n = skyFbm2(cp, uTime);
    #endif
    float thr = 0.80 - 0.60 * uCover;                          // 0,45 \u2192 0,53 (\xE9claircies) ; 1 \u2192 0,20
    float sheet = smoothstep(0.7, 1.0, uCover) * 0.92;         // ciel couvert : une couche continue, le relief reste visible dedans
    float cov = mix(smoothstep(thr, thr + uSoft, n), 1.0, sheet) * smoothstep(0.0, 0.14, h);
    covAll = cov;
    if (cov > 0.002) {
      #if CLOUDQ >= 2
        float n2 = skyFbm3(cp + uSunAz * 0.06, uTime);
        float lit = clamp((n - n2) * 4.6 + 0.58, 0.0, 1.0);
      #else
        float lit = clamp(n * 1.5 - 0.15, 0.0, 1.0);
      #endif
      lit = mix(lit, 0.5, uFlat);                                 // temps couvert : peu de relief
      float thick = smoothstep(thr, thr + 0.38, n);
      vec3 litC = mix(uCloudLit, uGlow * 1.15, uDusk * aw * 0.75);
      vec3 cc = mix(uCloudShade, litC, lit * (1.0 - (0.38 + 0.55 * uDark) * thick));   // orage : base des nuages tr\xE8s sombre
      cc += uSunCol * pow(max(sd, 0.0), 9.0) * (1.0 - thick) * 0.55 * uSunAmt;   // liser\xE9 argent\xE9 face au soleil
      cc += uMoonCol * pow(max(md, 0.0), 12.0) * (1.0 - 0.5 * thick) * uMoonAmt * 0.30;   // nuages \xE9clair\xE9s par la lune
      c = mix(c, cc, cov * 0.97);
    }
    #if CLOUDQ >= 3
      float ci = skyNoise(vec2(cp.x * 0.35, cp.y * 2.4) + uTime * 0.004);
      c = mix(c, uCloudLit, smoothstep(0.55, 0.95, ci) * smoothstep(0.1, 0.5, h) * 0.22 * (1.0 - cov) * (1.0 - uFlat));
    #endif
  #endif
  }
#endif

  // brouillard : tout le bas du ciel prend la couleur du brouillard (m\xEAme couleur que celle du d\xE9cor lointain \u2192 aucun raccord visible)
  float dense = smoothstep(0.55, 1.0, uFog);            // brouillard \xE9pais : il monte jusqu'au z\xE9nith ; l\xE9ger : il reste coll\xE9 \xE0 l'horizon
  if (uRainbow > 0.001 && y > 0.0) {                                                // arc \xE0 42\xB0 du point oppos\xE9 au soleil : rouge dehors, violet dedans
    float t = (acos(clamp(dot(d, -uSunDir), -1.0, 1.0)) - 0.699) / 0.042;
    if (t > 0.0 && t < 1.0) {
      vec3 bow = clamp(vec3(1.5 - abs(4.0 * t - 3.0), 1.5 - abs(4.0 * t - 2.0), 1.5 - abs(4.0 * t - 1.0)), 0.0, 1.0);
      bow.r += 0.35 * (1.0 - smoothstep(0.0, 0.3, t));
      c = mix(c, bow, uRainbow * 0.42 * smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(0.75, 1.0, t)) * smoothstep(0.0, 0.07, y));
    }
  }
  c = mix(c, uFogCol, uFog * mix(1.0 - smoothstep(0.0, 0.55, max(y, 0.0)), 1.0, dense * 0.85));
  c += uFlashCol * uFlash * (0.30 + 0.70 * covAll);     // \xE9clair : le ciel s'\xE9claire, surtout les nuages
  c += (skyHash(gl_FragCoord.xy) - 0.5) / 255.0;          // tramage : supprime les bandes du d\xE9grad\xE9
#ifdef SRGB_OUT
  // tout ce qui pr\xE9c\xE8de est compos\xE9 en espace d'affichage ; le rendu va encoder en sRGB \u2192 on d\xE9code pour retrouver exactement ce qu'on a compos\xE9
  c = max(c, vec3(0.0));
  c = mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045))));
#endif
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
    }
  });

  // common/sky/horizon.js
  function createHorizon(ctx2, opts = {}) {
    const THREE = ctx2.THREE, heightAt = opts.heightAt, sea = opts.sea ?? 0, toOut = opts.srgb === false ? (c) => c : (c) => LUT[(c > 1 ? 1 : c > 0 ? c : 0) * 1023 | 0];
    if (!LUT) {
      LUT = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) LUT[i] = toLin((i + 0.5) / 1024);
    }
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(NV * 3), col = new Float32Array(NV * 3), base2 = new Float32Array(NV * 3);
    const origin = opts.origin;
    const biomeAt = opts.biomeAt, roads = opts.roads;
    const idx = new Uint16Array(AZ * (NR - 1) * 6 + 2 * RN * (RS - 1) * 6);
    {
      let k = 0;
      for (let r = 0; r < NR - 1; r++) for (let i = 0; i < AZ; i++) {
        const a = r * (AZ + 1) + i, b = a + 1, c = a + AZ + 1, d = c + 1;
        idx[k++] = a;
        idx[k++] = c;
        idx[k++] = b;
        idx[k++] = b;
        idx[k++] = c;
        idx[k++] = d;
      }
      for (let s = 0; s < 2 * RN; s++) for (let i = 0; i < RS - 1; i++) {
        const a = NT + s * RS * 2 + i * 2, b = a + 1, c = a + 2, d = a + 3;
        idx[k++] = a;
        idx[k++] = b;
        idx[k++] = c;
        idx[k++] = c;
        idx[k++] = b;
        idx[k++] = d;
      }
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    mesh.name = "sky-horizon";
    const usable = typeof heightAt === "function";
    let want = usable, built = 0;
    mesh.visible = false;
    const hs = new Float32Array(NT);
    const anchor = ROWS.map(() => ({ x: 1e9, y: 0, z: 1e9 }));
    const cosA = new Float32Array(AZ + 1), sinA = new Float32Array(AZ + 1);
    for (let i = 0; i <= AZ; i++) {
      const t = i % AZ * Math.PI * 2 / AZ;
      cosA[i] = Math.cos(t);
      sinA[i] = Math.sin(t);
    }
    let started = false, dirty = true, sig = "", lite = false, altitude = 0;
    const tmp = [0, 0, 0];
    function land(x, z, h2, out, id) {
      const t = clamp2((h2 - sea) / 240, 0, 1), rock = ss(0.1, 0.45, t), snow = ss(0.58, 0.8, t);
      if (h2 < sea - 0.2) {
        out[0] = 0.3;
        out[1] = 0.45;
        out[2] = 0.47;
        return out;
      }
      const c = id && BIOME_COL[id] || [0.3, 0.46, 0.26];
      const w = WOODS[id] || 0, n = w ? (Math.abs(Math.sin(Math.floor(x / 45) * 12.9898 + Math.floor(z / 45) * 78.233) * 43758.5453) % 1 - 0.5) * 2 * w : 0;
      out[0] = c[0] + n;
      out[1] = c[1] + n * 1.4;
      out[2] = c[2] + n;
      out[0] += (0.45 - out[0]) * rock * 0.8;
      out[1] += (0.4 - out[1]) * rock * 0.8;
      out[2] += (0.33 - out[2]) * rock * 0.8;
      out[0] += (0.92 - out[0]) * snow;
      out[1] += (0.94 - out[1]) * snow;
      out[2] += (0.98 - out[2]) * snow;
      return out;
    }
    function shellAt(D) {
      let r = 0;
      while (r < NR - 2 && D > ROWS[r + 1]) r++;
      const rf = r + clamp2((D - ROWS[r]) / (ROWS[r + 1] - ROWS[r]), -1, 1);
      return 1 - (NR - 1 - rf) * STEP3;
    }
    function put(v, vx, vy, vz, shell) {
      const s = shell / (Math.hypot(vx, vz) || 1), o = v * 3;
      pos[o] = vx * s;
      pos[o + 1] = vy * s;
      pos[o + 2] = vz * s;
    }
    function row2(r, cx, cy, cz) {
      const D = ROWS[r], first = r * (AZ + 1), shell = shellAt(D);
      let id = null;
      for (let i = 0; i <= AZ; i++) {
        const x = cx + D * cosA[i], z = cz + D * sinA[i];
        const h2 = i === AZ ? hs[first] : Math.max(heightAt(x, z), sea - 1.5);
        hs[first + i] = h2;
        put(first + i, D * cosA[i], h2 - cy, D * sinA[i], shell);
        if (biomeAt && (!lite || (i & 3) === 0)) id = biomeAt(x, z, h2);
        const c = land(x, z, h2, tmp, id), o = (first + i) * 3;
        base2[o] = c[0];
        base2[o + 1] = c[1];
        base2[o + 2] = c[2];
      }
      if (anchor[r].x === 1e9) built++;
      dirty = true;
      anchor[r].x = cx;
      anchor[r].y = cy;
      anchor[r].z = cz;
    }
    const slots = [];
    for (let s = 0; s < 2 * RN; s++) slots.push({ i: null, x: 1e9, y: 0, z: 1e9 });
    function road(s, cx, cy, cz) {
      const vertical2 = s < RN, k = s % RN - (RN >> 1), i = Math.round((vertical2 ? cx : cz) / roads.S) + k;
      const half = roads.halfWidth ? roads.halfWidth(i) : 5, along = vertical2 ? cz : cx, t0 = Math.round(along / RSTEP) * RSTEP - (RS - 1) / 2 * RSTEP;
      for (let n = 0; n < RS; n++) {
        const t = t0 + n * RSTEP, x = vertical2 ? roads.roadX(i, t) : t, z = vertical2 ? t : roads.roadZ(i, t);
        const h2 = heightAt(x, z), D = Math.hypot(x - cx, z - cz), v = NT + s * RS * 2 + n * 2;
        const w = h2 < sea + 0.3 || D > 2800 ? 0 : Math.max(half, D * 22e-4) * (1 - ss(2200, 2800, D));
        const shell = shellAt(Math.max(D, 120)) - 15e-4, hy = Math.max(h2, sea) + 1.5 - cy;
        put(v, x - cx + (vertical2 ? -w : 0), hy, z - cz + (vertical2 ? 0 : -w), shell);
        put(v + 1, x - cx + (vertical2 ? w : 0), hy, z - cz + (vertical2 ? 0 : w), shell);
        for (let j = 0; j < 2; j++) {
          const o = (v + j) * 3;
          base2[o] = 0.2;
          base2[o + 1] = 0.21;
          base2[o + 2] = 0.24;
        }
      }
      const a = slots[s];
      a.i = i;
      a.x = cx;
      a.y = cy;
      a.z = cz;
      dirty = true;
    }
    function roadStep(cam) {
      for (let s = 0; s < 2 * RN; s++) {
        if (s >= RN && !roads.roadZ) return;
        const a = slots[s], vertical2 = s < RN, i = Math.round((vertical2 ? cam.x : cam.z) / roads.S) + s % RN - (RN >> 1);
        if (a.i !== i || Math.hypot(cam.x - a.x, cam.y - a.y, cam.z - a.z) > 120) {
          road(s, cam.x, cam.y, cam.z);
          return;
        }
      }
    }
    return {
      mesh,
      /** Hauteur de la caméra au-dessus du sol (m), mise à jour par `update` : le ciel éloigne la brume avec elle. */
      get altitude() {
        return altitude;
      },
      /** À appeler ~20 fois par seconde. cam : position de la caméra ; fog : couleur de brume en espace d'AFFICHAGE ({r,g,b} 0..1) ; daylight : 0 nuit … 1 jour ; visibility : 1 temps clair … 0 bouché (les montagnes disparaissent dans la brume). */
      update(cam, fog, daylight, visibility = 1, snowCover = 0) {
        if (!want) return;
        const far = ctx2.camera.far || 1500, fg = ctx2.scene.fog;
        mesh.position.set(cam.x, cam.y, cam.z);
        if (origin) {
          const o = origin();
          cam = { x: cam.x + o.x, y: cam.y, z: cam.z + o.y };
        }
        altitude = Math.max(0, cam.y - Math.max(sea, heightAt(cam.x, cam.z)));
        const loaded = (ctx2.perf && ctx2.perf.tier && ctx2.perf.tier.viewDistance || 500) * 0.95, up = ss(60, 200, altitude);
        mesh.scale.setScalar(clamp2((fg ? fg.far : far) * 1.12 * (1 - up) + loaded * 1.03 / 0.92 * up, 250, far * 0.92));
        const edge = fg ? clamp2((Math.hypot(altitude, loaded) - fg.near) / Math.max(1, fg.far - fg.near), 0, 1) : 1;
        const low = !!(ctx2.perf && ctx2.perf.tier && ctx2.perf.tier.viewDistance <= 300);
        if (low !== lite) {
          lite = low;
          if (lite) {
            pos.fill(0, NT * 3);
            for (const a of slots) a.i = null;
            geo.attributes.position.needsUpdate = true;
            dirty = true;
          }
        }
        let todo = built < NR ? 3 : 1;
        for (let r = 0; r < NR && todo > 0; r++) {
          const a = anchor[r], moved = Math.hypot(cam.x - a.x, cam.y - a.y, cam.z - a.z);
          if (moved > Math.max(lite ? 90 : 30, ROWS[r] * (lite ? 0.2 : 0.05))) {
            row2(r, cam.x, cam.y, cam.z);
            todo--;
          }
        }
        if (roads && !lite) roadStep(cam);
        started = true;
        mesh.visible = built >= NR;
        const lk = 0.28 + 0.72 * clamp2(daylight, 0, 1), alt = ss(90, 420, cam.y);
        const haze = (D) => {
          const low2 = Math.max(0, 0.36 - 0.35 * Math.exp(-(D - 420) / 1900)), high = 0.82 - 0.4 * (D / ROWS[NR - 1]);
          const ground = 1 - (low2 + (high - low2) * alt), air = edge + (1 - high - edge) * ss(loaded, loaded * 4, D);
          return 1 - (1 - (ground + (air - ground) * up)) * visibility;
        };
        const now = `${fog.r * 255 | 0},${fog.g * 255 | 0},${fog.b * 255 | 0},${lk * 100 | 0},${alt * 50 | 0},${visibility * 50 | 0},${snowCover * 40 | 0},${up * 40 | 0},${edge * 40 | 0}`;
        if (!dirty && now === sig) return;
        if (dirty) geo.attributes.position.needsUpdate = true;
        dirty = false;
        sig = now;
        for (let r = 0; r < NR; r++) {
          const f = haze(ROWS[r]);
          for (let i = 0; i <= AZ; i++) tint((r * (AZ + 1) + i) * 3, f);
        }
        if (roads) for (let v = NT; v < NV; v++) {
          const o = v * 3, s = Math.hypot(pos[o], pos[o + 2]);
          if (!s) continue;
          const rf = NR - 1 - (1 - s - 15e-4) / STEP3, k = clamp2(Math.floor(rf), 0, NR - 2), D = ROWS[k] + (ROWS[k + 1] - ROWS[k]) * clamp2(rf - k, -1, 1);
          tint(o, haze(D));
        }
        function tint(o, f) {
          let r = base2[o], g = base2[o + 1], b = base2[o + 2];
          if (snowCover > 0 && b < g * 1.2) {
            const k = snowCover * (g < 0.22 ? 0.25 : 0.75);
            r += (0.85 - r) * k;
            g += (0.88 - g) * k;
            b += (0.94 - b) * k;
          }
          r *= lk;
          g *= lk;
          b *= lk;
          col[o] = toOut(r + (fog.r - r) * f);
          col[o + 1] = toOut(g + (fog.g - g) * f);
          col[o + 2] = toOut(b + (fog.b - b) * f);
        }
        geo.attributes.color.needsUpdate = true;
      },
      /** Force un recalcul complet (téléportation, nouveau monde). */
      reset() {
        for (const a of anchor) {
          a.x = 1e9;
          a.z = 1e9;
        }
        for (const a of slots) a.i = null;
        pos.fill(0, NT * 3);
        started = false;
        built = 0;
        dirty = true;
        mesh.visible = false;
      },
      setVisible(v) {
        want = !!v && usable;
        if (!want) mesh.visible = false;
      },
      dispose() {
        geo.dispose();
        mat.dispose();
      }
    };
  }
  var AZ, ROWS, STEP3, NR, NT, RN, RS, RSTEP, NV, BIOME_COL, WOODS, clamp2, LUT, ss, toLin;
  var init_horizon = __esm({
    "common/sky/horizon.js"() {
      AZ = 160;
      ROWS = [300, 330, 363, 399, 439, 483, 531, 585, 643, 707, 778, 856, 942, 1036, 1139, 1253, 1379, 1517, 1668, 1835, 2019, 2221, 2443, 2687, 2956, 3700, 4600, 5800, 7300, 9e3, 10500];
      STEP3 = 27e-4;
      NR = ROWS.length;
      NT = (AZ + 1) * NR;
      RN = 7;
      RS = 81;
      RSTEP = 70;
      NV = NT + 2 * RN * RS * 2;
      BIOME_COL = { ocean: [0.2, 0.38, 0.5], beach: [0.8, 0.74, 0.54], plains: [0.36, 0.5, 0.25], forest: [0.14, 0.3, 0.16], birch: [0.24, 0.4, 0.22], taiga: [0.14, 0.27, 0.23], jungle: [0.09, 0.3, 0.13], savanna: [0.6, 0.55, 0.28], desert: [0.8, 0.69, 0.44], badlands: [0.66, 0.37, 0.24], swamp: [0.24, 0.32, 0.21], snow: [0.9, 0.93, 0.97] };
      WOODS = { forest: 0.07, birch: 0.06, taiga: 0.07, jungle: 0.06, swamp: 0.04 };
      clamp2 = (x, a, b) => Math.min(b, Math.max(a, x));
      LUT = null;
      ss = (a, b, x) => {
        const t = clamp2((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      toLin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
  });

  // common/sky/surface.js
  function createSurface(ctx2) {
    const THREE = ctx2.THREE;
    const uniforms = { uRwWet: { value: 0 }, uRwDim: { value: 0.38 }, uRwSnow: { value: 0 }, uRwSky: { value: new THREE.Color() }, uRwShade: { value: 0 }, uRwCover: { value: 0 }, uRwDrift: { value: new THREE.Vector2() } };
    const done = /* @__PURE__ */ new WeakSet(), patched2 = [], undo = [];
    let mode = "";
    const N = 64, px = new Uint8Array(N * N * 4);
    for (let i = 0, h2 = 12345; i < N * N; i++) {
      h2 = h2 * 1103515245 + 12345 & 2147483647;
      const v = h2 >>> 16 & 255;
      px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
      px[i * 4 + 3] = 255;
    }
    const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    uniforms.uRwTex = { value: tex };
    let wet = 0, snow = 0, started = false, timer = 0, forced = null;
    const isScenery = (m) => !!(m && m.isMeshPhongMaterial && m.vertexColors && !m.transparent && m.specular && m.specular.getHex() === 0);
    function patch(m) {
      done.add(m);
      patched2.push(m);
      const own = [Object.prototype.hasOwnProperty.call(m, "onBeforeCompile"), Object.prototype.hasOwnProperty.call(m, "customProgramCacheKey"), m.customProgramCacheKey];
      const before = m.onBeforeCompile, key5 = m.customProgramCacheKey ? m.customProgramCacheKey.call(m) : "";
      m.onBeforeCompile = function(sh, renderer) {
        if (before) before.call(this, sh, renderer);
        if (!mode) return;
        const v = sh.vertexShader, f = sh.fragmentShader;
        if (!(v.includes("#include <common>") && v.includes("#include <fog_vertex>") && v.includes("#include <beginnormal_vertex>") && f.includes("#include <common>") && f.includes("#include <specularmap_fragment>") && f.includes("#include <fog_fragment>"))) return;
        Object.assign(sh.uniforms, uniforms);
        sh.vertexShader = v.replace("#include <common>", "#include <common>\n" + V_DECL).replace("#include <fog_vertex>", "#include <fog_vertex>\n" + V_CODE);
        sh.fragmentShader = (mode === "full" ? "#define RW_FULL\n" : "") + f.replace("#include <common>", "#include <common>\n" + F_DECL).replace("#include <specularmap_fragment>", F_COLOR + "#include <specularmap_fragment>").replace("#include <fog_fragment>", F_SHINE + "#include <fog_fragment>");
      };
      m.customProgramCacheKey = () => key5 + "|rw:" + mode;
      m.needsUpdate = true;
      undo.push(() => {
        if (own[0]) m.onBeforeCompile = before;
        else delete m.onBeforeCompile;
        if (own[1]) m.customProgramCacheKey = own[2];
        else delete m.customProgramCacheKey;
        m.needsUpdate = true;
      });
    }
    function scan() {
      ctx2.scene.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        if (Array.isArray(m)) {
          for (const x of m) if (isScenery(x) && !done.has(x)) patch(x);
        } else if (isScenery(m) && !done.has(m)) patch(m);
      });
    }
    return {
      /** Défait la greffe et libère la texture de bruit. */
      dispose() {
        mode = "";
        for (const u of undo) u();
        undo.length = 0;
        patched2.length = 0;
        tex.dispose();
      },
      get wet() {
        return wet;
      },
      get snow() {
        return snow;
      },
      /** Force l'état (essais, captures) ; set(null) rend la main à la météo. */
      set(w, s) {
        forced = w == null ? null : [clamp01(w), clamp01(s || 0)];
        started = false;
      },
      /** dt en secondes ; rain, snowing : intensités de la météo ; sky : couleur du ciel à l'horizon, en espace d'affichage. */
      update(dt, rain, snowing, sky2, shade2 = 0, cover = 0, wind = 0, light = 1) {
        uniforms.uRwDim.value = 0.06 + 0.32 * clamp01(light);
        const tw = forced ? forced[0] : clamp01(rain * 1.3), ts = forced ? forced[1] : clamp01(snowing * 1.3);
        if (!started || forced) {
          wet = tw;
          snow = ts;
          started = true;
        } else {
          wet += tw > wet ? Math.min(tw - wet, dt / 8) : -Math.min(wet - tw, dt / 45);
          snow += ts > snow ? Math.min(ts - snow, dt / 40) : -Math.min(snow - ts, dt / 60);
        }
        const low = !!(ctx2.perf && ctx2.perf.tier && ctx2.perf.tier.viewDistance <= 300), shown = low ? 0 : wet;
        uniforms.uRwShade.value = shade2;
        uniforms.uRwCover.value = cover;
        uniforms.uRwDrift.value.x = (uniforms.uRwDrift.value.x + dt * wind * 0.11) % 289;
        uniforms.uRwDrift.value.y = (uniforms.uRwDrift.value.y + dt * wind * 0.04) % 289;
        uniforms.uRwWet.value = shown;
        uniforms.uRwSnow.value = snow;
        uniforms.uRwSky.value.copy(sky2);
        const on = (v, was) => v > (was ? 2e-3 : 0.01);
        const next = on(shown, mode === "full") || on(snow, mode === "full") ? "full" : on(shade2, mode !== "") ? "shade" : "";
        if (next !== mode) {
          mode = next;
          for (const m of patched2) m.needsUpdate = true;
          timer = 0;
        }
        if (mode && (timer -= dt) <= 0) {
          timer = 1;
          scan();
        }
      }
    };
  }
  var clamp01, V_DECL, V_CODE, F_DECL, F_COLOR, F_SHINE;
  var init_surface = __esm({
    "common/sky/surface.js"() {
      clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
      V_DECL = "varying vec3 vRwPos;\nvarying float vRwUp;\n";
      V_CODE = `{
  vec4 rwP = vec4(transformed, 1.0); vec3 rwN = objectNormal;
  #ifdef USE_INSTANCING
    rwP = instanceMatrix * rwP; rwN = mat3(instanceMatrix) * rwN;
  #endif
  vRwPos = (modelMatrix * rwP).xyz; vRwUp = normalize(mat3(modelMatrix) * rwN).y;
}`;
      F_DECL = `varying vec3 vRwPos;
varying float vRwUp;
uniform float uRwWet;
uniform float uRwDim;
uniform float uRwShade;
uniform float uRwCover;
uniform vec2 uRwDrift;
uniform float uRwSnow;
uniform vec3 uRwSky;
uniform sampler2D uRwTex;
// bruit lu dans une texture 64\xD764 r\xE9p\xE9t\xE9e (une lecture au lieu de quatre sinus)
float rwNoise(vec2 p) { return texture2D(uRwTex, p / 64.0).r; }
`;
      F_COLOR = `{
  float rwUp = smoothstep(0.45, 0.85, vRwUp);
#ifdef RW_FULL
  if (uRwSnow > 0.001) {
    float n = rwNoise(vRwPos.xz * 0.23) * 0.65 + rwNoise(vRwPos.xz * 1.1) * 0.35;
    float road = 1.0 - smoothstep(0.02, 0.09, dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)));
    float k = smoothstep(n - 0.25, n + 0.25, uRwSnow * 1.5 - 0.25) * rwUp * (1.0 - 0.7 * road);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), k);
  }
  diffuseColor.rgb *= 1.0 - uRwDim * uRwWet * rwUp * (1.0 - uRwSnow);
#endif
  if (uRwShade > 0.001) {                                                            // ombres des nuages : grandes taches qui glissent avec le vent
    vec2 q = vRwPos.xz * 0.0065 + uRwDrift;
    float n = rwNoise(q) * 0.72 + rwNoise(q * 2.7) * 0.28;
    diffuseColor.rgb *= 1.0 - uRwShade * smoothstep(0.73 - 0.55 * uRwCover, 0.83 - 0.55 * uRwCover, n);
  }
}
`;
      F_SHINE = `#ifdef RW_FULL
if (uRwWet > 0.001) {
  vec3 rwV = normalize(cameraPosition - vRwPos);
  float rwUp = smoothstep(0.8, 0.95, vRwUp);
  float fres = pow(1.0 - clamp(rwV.y, 0.0, 1.0), 4.0);
  float puddle = smoothstep(0.52, 0.62, rwNoise(vRwPos.xz * 0.21)) * smoothstep(0.985, 0.999, vRwUp);
  float road = 1.0 - smoothstep(0.012, 0.06, dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)));   // bitume (sombre) : luisant et flaques ; herbe et terre : \xE0 peine
  float k = uRwWet * rwUp * (1.0 - uRwSnow) * (mix(0.03, 0.10, road) + mix(0.25, 0.62, road) * fres + puddle * mix(0.16, 0.45, road));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uRwSky, clamp(k, 0.0, 0.85));
}
#endif
`;
    }
  });

  // common/sky/stars.js
  function createStars2(ctx2, { count = 1400 } = {}) {
    const THREE = ctx2.THREE;
    const pos = new Float32Array(count * 3), attr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      pos[i * 3] = Math.cos(a) * s;
      pos[i * 3 + 1] = u;
      pos[i * 3 + 2] = Math.sin(a) * s;
      const m = Math.random();
      attr[i * 3] = m < 0.03 ? 2.4 : m < 0.2 ? 1.5 : 1;
      attr[i * 3 + 1] = Math.random() * 6.283;
      attr[i * 3 + 2] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aStar", new THREE.BufferAttribute(attr, 3));
    const uniforms = {
      uRot: { value: new THREE.Matrix4() },
      uVis: { value: 0 },
      uTime: { value: 0 },
      uPx: { value: 1 },
      uOrtho: { value: 0 },
      uSharp: { value: 0 },
      uCCover: { value: 0 },
      uCSoft: { value: 0.2 },
      uCWind: { value: new THREE.Vector2(6e-3, 2e-3) },
      uCT: { value: 0 },
      uMoonDirS: { value: new THREE.Vector3(0, -1, 0) },
      uMoonAmtS: { value: 0 }
    };
    const material2 = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform mat4 uRot; uniform float uTime; uniform float uPx; uniform float uOrtho;
      uniform float uCCover; uniform float uCSoft; uniform vec2 uCWind; uniform float uCT; uniform vec3 uMoonDirS; uniform float uMoonAmtS;
      ${CLOUD_GLSL}
      attribute vec3 aStar; varying float vA; varying float vT;
      void main() {
        vec3 w = (uRot * vec4(position, 1.0)).xyz;
        vec3 v = mat3(viewMatrix) * w;
        vec4 p = projectionMatrix * vec4(v, 1.0);
        gl_Position = uOrtho > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : p.xyww;
        gl_PointSize = (1.4 + aStar.x * 1.2) * uPx;
        float cov = skyCloudCover(w, uCCover, uCSoft, uCWind, uCT);
        float md = dot(w, uMoonDirS);
        float moon = (1.0 - uMoonAmtS * smoothstep(0.988, 0.9985, md)) * (1.0 - 0.55 * uMoonAmtS * smoothstep(0.95, 0.995, md));
        vA = smoothstep(0.0, 0.18, w.y) * (0.72 + 0.28 * sin(uTime * (1.5 + aStar.z * 2.0) + aStar.y)) * (1.0 - 0.97 * cov) * moon;
        vT = aStar.z;
      }`,
      fragmentShader: `uniform float uVis; uniform float uSharp; varying float vA; varying float vT;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = mix(smoothstep(0.5, 0.05, r), step(r, 0.4), uSharp) * vA * uVis;
        if (a < 0.01) discard;
        vec3 col = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.93, 0.8), vT);
        gl_FragColor = vec4(col, a);
        #include <encodings_fragment>
      }`
    });
    const points = new THREE.Points(geo, material2);
    points.frustumCulled = false;
    points.renderOrder = 999;
    points.name = "sky-stars";
    points.onBeforeRender = (renderer, scene, camera2) => {
      uniforms.uOrtho.value = camera2.isOrthographicCamera ? 1 : 0;
      uniforms.uPx.value = renderer.getPixelRatio();
    };
    return {
      points,
      uniforms,
      /** Branche les réglages de nuages et de lune du dôme (mêmes objets : rien n'est copié). */
      link(U) {
        uniforms.uCCover = U.uCover;
        uniforms.uCSoft = U.uSoft;
        uniforms.uCWind = U.uWind;
        uniforms.uCT = U.uTime;
        uniforms.uMoonDirS = U.uMoonDir;
        uniforms.uMoonAmtS = U.uMoonAmt;
      },
      setCount(n) {
        geo.setDrawRange(0, Math.max(0, Math.min(count, n | 0)));
      },
      dispose() {
        geo.dispose();
        material2.dispose();
      }
    };
  }
  var init_stars2 = __esm({
    "common/sky/stars.js"() {
      init_dome();
    }
  });

  // common/sky/flatclouds.js
  function createFlatClouds(ctx2, { clouds = 7, radius = 420, height = 150 } = {}) {
    const THREE = ctx2.THREE;
    const parts = [];
    const centers = [];
    for (let i = 0; i < clouds; i++) {
      const cx = (Math.random() * 2 - 1) * radius, cz = (Math.random() * 2 - 1) * radius, cy = height + Math.random() * 60;
      centers.push({ x: cx, y: cy, z: cz, first: parts.length });
      const n = 2 + (Math.random() * 3 | 0);
      for (let k = 0; k < n; k++) parts.push([(k - n / 2) * 22 + Math.random() * 8, Math.random() * 6, Math.random() * 14 - 7, 28 + Math.random() * 22, 12 + Math.random() * 8, 22 + Math.random() * 14]);
    }
    const mat = new THREE.MeshBasicMaterial({ color: 16777215, fog: false });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, parts.length);
    mesh.frustumCulled = false;
    mesh.name = "sky-flat-clouds";
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    let acc = 0, wind = 0;
    function write() {
      for (let i = 0; i < centers.length; i++) {
        const c = centers[i];
        const wx = ((c.x + wind + radius) % (2 * radius) + 2 * radius) % (2 * radius) - radius;
        const end = i + 1 < centers.length ? centers[i + 1].first : parts.length;
        for (let k = c.first; k < end; k++) {
          const t = parts[k];
          p.set(wx + t[0], c.y + t[1], c.z + t[2]);
          s.set(t[3], t[4], t[5]);
          m.compose(p, q, s);
          mesh.setMatrixAt(k, m);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    write();
    return {
      mesh,
      material: mat,
      update(dt, speed = 3) {
        wind += dt * speed;
        acc += dt;
        if (acc > 0.1) {
          acc = 0;
          write();
        }
      },
      follow(x, z) {
        mesh.position.x = x;
        mesh.position.z = z;
      },
      /** Couverture 0..1 → nombre de nuages visibles (les autres ne sont pas dessinés). */
      setCover(c) {
        const n = Math.max(0, Math.min(centers.length, Math.round(c * centers.length)));
        mesh.count = n < centers.length ? centers[n].first : parts.length;
      },
      dispose() {
        mesh.geometry.dispose();
        mat.dispose();
      }
    };
  }
  var init_flatclouds = __esm({
    "common/sky/flatclouds.js"() {
    }
  });

  // common/sky/shadows.js
  function installShadowShader(THREE) {
    if (patched.has(THREE)) return;
    patched.add(THREE);
    const C = THREE.ShaderChunk;
    const re = /directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
    if (!re.test(C.lights_fragment_begin) || !C.shadowmap_pars_fragment.includes("float getShadow")) return;
    const original = C.lights_fragment_begin.match(re)[0];
    C.lights_fragment_begin = C.lights_fragment_begin.replace(re, `
#if UNROLLED_LOOP_INDEX == 0
	{
		float sh = getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize * 0.8, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] );
		sh = mix( 1.0, sh, 1.0 - smoothstep( 0.80, 1.0, skyShadowEdge( vDirectionalShadowCoord[ 0 ] ) ) );
		#if NUM_DIR_LIGHT_SHADOWS >= 2
		float wn = 1.0 - smoothstep( 0.72, 0.94, skyShadowEdge( vDirectionalShadowCoord[ 1 ] ) );
		if ( wn > 0.0 ) sh = mix( sh, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize * 0.75, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), wn );
		#endif
		directLight.color *= all( bvec2( directLight.visible, receiveShadow ) ) ? sh : 1.0;
	}
#elif UNROLLED_LOOP_INDEX == 1 && NUM_DIR_LIGHT_SHADOWS >= 2
	// carte proche : sa lumi\xE8re est \xE0 z\xE9ro, tout passe par la lumi\xE8re 0
#else
	${original}
#endif
`);
    const end = C.shadowmap_pars_fragment.lastIndexOf("#endif");
    C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, end) + "	float skyShadowEdge( vec4 c ) { vec2 p = abs( c.xy / c.w * 2.0 - 1.0 ); return max( p.x, p.y ); }\n" + C.shadowmap_pars_fragment.slice(end);
  }
  function createShadowRig(ctx2, sun, { flat = false, enabled = true, halfRate = false } = {}) {
    const THREE = ctx2.THREE;
    const r = ctx2.renderer;
    installShadowShader(THREE);
    const near = new THREE.DirectionalLight(16777215, 0);
    near.shadow.camera.near = 1;
    near.castShadow = false;
    const rig = { enabled, halfRate, extent: 0, size: 0, near, cascade: false, nearSize: 0, lights: [near, near.target] };
    const right = new THREE.Vector3(), up = new THREE.Vector3(), snapped = new THREE.Vector3(), dir = new THREE.Vector3(), snappedN = new THREE.Vector3();
    const focus = new THREE.Vector3(), pending2 = new THREE.Vector3();
    let frame = 0, prevAuto = r.shadowMap.autoUpdate, prevEnabled = r.shadowMap.enabled, prevType = r.shadowMap.type;
    if (enabled) {
      r.shadowMap.enabled = true;
      r.shadowMap.type = flat ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      sun.castShadow = true;
      sun.shadow.camera.near = 1;
    }
    rig.configure = (tier) => {
      if (!enabled) return;
      const extent = tier.shadowDistance || 80;
      const cascade = !flat && extent >= 80;
      const size = Math.min(2048, Math.max(1024, tier.shadowMapSize || 1024)) / (cascade && extent < 110 ? 2 : 1);
      const cam = sun.shadow.camera;
      cam.left = -extent;
      cam.right = extent;
      cam.top = extent;
      cam.bottom = -extent;
      cam.far = extent * 4.5;
      cam.updateProjectionMatrix();
      if (size !== rig.size) {
        rig.size = size;
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
      rig.extent = extent;
      const texel = 2 * extent / size;
      sun.shadow.bias = -4e-4;
      sun.shadow.normalBias = texel * 1.6;
      sun.shadow.radius = flat ? 1 : 1.6;
      rig.cascade = cascade;
      near.castShadow = cascade;
      const nc = near.shadow.camera;
      nc.left = -NEAR_EXTENT;
      nc.right = NEAR_EXTENT;
      nc.top = NEAR_EXTENT;
      nc.bottom = -NEAR_EXTENT;
      nc.far = NEAR_EXTENT * 4.5;
      nc.updateProjectionMatrix();
      if (cascade && rig.nearSize !== 2048) {
        rig.nearSize = 2048;
        near.shadow.mapSize.set(2048, 2048);
        if (near.shadow.map) {
          near.shadow.map.dispose();
          near.shadow.map = null;
        }
      }
      near.shadow.bias = -2e-4;
      near.shadow.normalBias = 2 * NEAR_EXTENT / 2048 * 1.8;
    };
    rig.set = (x, y, z, lightDir) => {
      pending2.set(x, y, z);
      dir.copy(lightDir);
    };
    rig.apply = () => {
      if (!enabled) return false;
      frame++;
      const refresh = !rig.halfRate || (frame & 1) === 0;
      r.shadowMap.autoUpdate = !rig.halfRate;
      if (rig.halfRate) r.shadowMap.needsUpdate = refresh;
      if (!refresh) return false;
      focus.copy(pending2);
      if (Math.abs(dir.y) > 0.98) right.set(1, 0, 0);
      else right.set(0, 1, 0).cross(dir).normalize();
      up.copy(dir).cross(right);
      const texel = 2 * rig.extent / rig.size;
      const x = Math.round(focus.dot(right) / texel) * texel;
      const y = Math.round(focus.dot(up) / texel) * texel;
      const d = focus.dot(dir);
      snapped.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(dir, d);
      sun.target.position.copy(snapped);
      sun.position.copy(snapped).addScaledVector(dir, rig.extent * 2.2);
      if (rig.cascade) {
        const tn = 2 * NEAR_EXTENT / rig.nearSize;
        const xn = Math.round(focus.dot(right) / tn) * tn, yn = Math.round(focus.dot(up) / tn) * tn;
        snappedN.set(0, 0, 0).addScaledVector(right, xn).addScaledVector(up, yn).addScaledVector(dir, d);
        near.target.position.copy(snappedN);
        near.position.copy(snappedN).addScaledVector(dir, NEAR_EXTENT * 2.2);
      }
      return true;
    };
    rig.dispose = () => {
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      if (near.shadow.map) {
        near.shadow.map.dispose();
        near.shadow.map = null;
      }
      near.castShadow = false;
      r.shadowMap.autoUpdate = prevAuto;
      r.shadowMap.enabled = prevEnabled;
      r.shadowMap.type = prevType;
    };
    return rig;
  }
  var NEAR_EXTENT, patched;
  var init_shadows = __esm({
    "common/sky/shadows.js"() {
      NEAR_EXTENT = 40;
      patched = /* @__PURE__ */ new WeakSet();
    }
  });

  // common/sky/weather.js
  function mulberry32(a) {
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function createWeather(o = {}) {
    const emit = o.emit || (() => {
    });
    const rnd = mulberry32(o.seed ?? 20261202);
    const cur = { ...PRESETS[o.initial] || PRESETS.partly };
    const from = { ...cur };
    let to = { ...cur };
    let state = PRESETS[o.initial] ? o.initial : "partly", target = state;
    let t = 1, duration = 1;
    let autoOn = false, autoCfg = { minSec: 70, maxSec: 200, snow: false }, hold = 0;
    let wetness = 0, snowCover = 0;
    let climate = { bias: null, cold: false };
    function pick(table) {
      const wts = [];
      let sum = 0;
      for (const k in table) {
        let key5 = k, wt = table[k], bias = climate.bias;
        if (climate.cold && k === "rain") {
          key5 = "snow";
          wt *= (bias && bias.snow) ?? 1;
        } else if (k === "snow" && !autoCfg.snow && !climate.cold) continue;
        else if (bias && bias[k] !== void 0) wt *= bias[k];
        if (wt > 0) {
          wts.push(key5, wt);
          sum += wt;
        }
      }
      let r = rnd() * sum;
      for (let i = 0; i < wts.length; i += 2) {
        r -= wts[i + 1];
        if (r <= 0) return wts[i];
      }
      return "partly";
    }
    const w = {
      /** Valeurs actuelles (lecture seule) : cover soft flat dark overcast sunDim fog rain snow wind lightning */
      params: cur,
      get state() {
        return state;
      },
      // état d'où l'on vient / où l'on est (change à mi-parcours)
      get target() {
        return target;
      },
      // état vers lequel on va
      get transitioning() {
        return t < 1;
      },
      get rain() {
        return cur.rain;
      },
      // 0..1, intensité de la pluie
      get snow() {
        return cur.snow;
      },
      get wind() {
        return cur.wind;
      },
      // 0..1
      get fog() {
        return cur.fog;
      },
      // échelle de visibilité (1 = normal)
      get wetness() {
        return wetness;
      },
      // 0..1, sol mouillé (monte sous la pluie, sèche ensuite)
      get snowCover() {
        return snowCover;
      },
      // 0..1, neige au sol (monte sous la neige, fond ensuite)
      names: WEATHER_NAMES,
      labels: WEATHER_LABELS_FR,
      /** Passe à un état en `duration` secondes (0 = tout de suite). */
      set(name, opts = {}) {
        const p = PRESETS[name];
        if (!p) throw new Error("m\xE9t\xE9o inconnue : " + name + " (choix : " + WEATHER_NAMES.join(", ") + ")");
        const d = opts.duration ?? 25;
        for (const k of KEYS) {
          from[k] = cur[k];
          to[k] = p[k];
        }
        const prev = state;
        target = name;
        duration = Math.max(1e-3, d);
        t = d <= 0 ? 1 : 0;
        if (d <= 0) {
          for (const k of KEYS) cur[k] = p[k];
          state = name;
        }
        emit("sky:weather", { state: name, from: prev, duration: d, done: d <= 0 });
      },
      /** Règle une seule valeur tout de suite (ex. couverture nuageuse) sans changer d'état. */
      setParam(key5, value) {
        cur[key5] = value;
        from[key5] = value;
        to[key5] = value;
      },
      /** Mode automatique : `true`/`false`, ou { minSec, maxSec, snow, seed }. */
      auto(on = true) {
        if (typeof on === "object") {
          autoCfg = { ...autoCfg, ...on };
          autoOn = true;
        } else autoOn = !!on;
        hold = autoCfg.minSec + rnd() * (autoCfg.maxSec - autoCfg.minSec);
        return w;
      },
      get automatic() {
        return autoOn;
      },
      /** Climat du biome : { bias: { rain: 0, clear: 2, … }, cold }. En mode automatique, une météo devenue impossible (pluie dans le désert) se dissipe en ~25 s. */
      setClimate(c) {
        climate = { bias: c && c.bias || null, cold: !!(c && c.cold) };
        if (!autoOn) return;
        const bad = (k) => climate.bias && climate.bias[k] === 0 || climate.cold && (k === "rain" || k === "storm") || !climate.cold && k === "snow" && !autoCfg.snow;
        if (bad(target)) {
          let n = pick(NEXT[target] || NEXT.cloudy);
          if (bad(n) || n === target) n = "partly";
          w.set(n, { duration: 22 + rnd() * 10 });
        }
      },
      update(dt) {
        if (t < 1) {
          t = Math.min(1, t + dt / duration);
          const e = smooth2(t);
          for (const k of KEYS) cur[k] = from[k] + (to[k] - from[k]) * e;
          if (t >= 0.5 && state !== target) state = target;
          if (t >= 1) emit("sky:weather", { state: target, from: state, duration, done: true });
        } else if (autoOn) {
          hold -= dt;
          if (hold <= 0) {
            w.set(pick(NEXT[target]), { duration: 20 + rnd() * 25 });
            hold = autoCfg.minSec + rnd() * (autoCfg.maxSec - autoCfg.minSec);
          }
        }
        wetness = Math.min(1, Math.max(0, wetness + (cur.rain > 0.08 ? cur.rain * dt / 25 : -dt / (cur.sunDim < 0.5 ? 140 : 300))));
        snowCover = Math.min(1, Math.max(0, snowCover + (cur.snow > 0.08 ? cur.snow * dt / 90 : -dt / 400)));
      }
    };
    return w;
  }
  var PRESETS, WEATHER_NAMES, WEATHER_LABELS_FR, NEXT, KEYS, smooth2;
  var init_weather = __esm({
    "common/sky/weather.js"() {
      PRESETS = {
        //            couverture, douceur des bords, aplat (peu de relief), noirceur, grisaille, soleil voilé, brouillard, pluie, neige, vent, éclairs
        clear: { cover: 0.18, soft: 0.2, flat: 0, dark: 0, overcast: 0, sunDim: 0, fog: 1, rain: 0, snow: 0, wind: 0.22, lightning: 0 },
        partly: { cover: 0.45, soft: 0.2, flat: 0, dark: 0, overcast: 0.05, sunDim: 0.04, fog: 1, rain: 0, snow: 0, wind: 0.3, lightning: 0 },
        cloudy: { cover: 0.74, soft: 0.34, flat: 0.3, dark: 0.12, overcast: 0.38, sunDim: 0.42, fog: 0.9, rain: 0, snow: 0, wind: 0.4, lightning: 0 },
        overcast: { cover: 1, soft: 0.62, flat: 0.8, dark: 0.28, overcast: 0.8, sunDim: 0.82, fog: 0.7, rain: 0, snow: 0, wind: 0.4, lightning: 0 },
        fog: { cover: 1, soft: 0.7, flat: 0.8, dark: 0.04, overcast: 0.8, sunDim: 0.72, fog: 0.14, rain: 0, snow: 0, wind: 0.06, lightning: 0 },
        rain: { cover: 1, soft: 0.72, flat: 0.88, dark: 0.52, overcast: 0.9, sunDim: 0.9, fog: 0.42, rain: 0.65, snow: 0, wind: 0.55, lightning: 0 },
        storm: { cover: 1, soft: 0.78, flat: 0.5, dark: 0.88, overcast: 1, sunDim: 0.97, fog: 0.3, rain: 1, snow: 0, wind: 0.95, lightning: 1 },
        snow: { cover: 1, soft: 0.85, flat: 0.9, dark: 0.12, overcast: 0.82, sunDim: 0.84, fog: 0.3, rain: 0, snow: 0.95, wind: 0.25, lightning: 0 }
      };
      WEATHER_NAMES = Object.keys(PRESETS);
      WEATHER_LABELS_FR = { clear: "D\xE9gag\xE9", partly: "\xC9claircies", cloudy: "Nuageux", overcast: "Couvert", fog: "Brouillard", rain: "Pluie", storm: "Orage", snow: "Neige" };
      NEXT = {
        clear: { partly: 5, cloudy: 2, fog: 1 },
        partly: { clear: 4, cloudy: 4, overcast: 1, fog: 1 },
        cloudy: { partly: 3, overcast: 3, rain: 3, clear: 1 },
        overcast: { cloudy: 3, rain: 4, fog: 1, partly: 1 },
        fog: { partly: 3, clear: 2, overcast: 2, cloudy: 1 },
        rain: { overcast: 4, storm: 2, cloudy: 3, partly: 1 },
        storm: { rain: 5, overcast: 2, cloudy: 1 },
        snow: { overcast: 4, cloudy: 3, partly: 2, clear: 1 }
      };
      KEYS = Object.keys(PRESETS.clear);
      smooth2 = (t) => t * t * (3 - 2 * t);
    }
  });

  // common/sky/precip.js
  function createPrecip(ctx2, { flat = false, emit = () => {
  }, rnd = Math.random } = {}) {
    const THREE = ctx2.THREE;
    const group = new THREE.Group();
    group.name = "sky-precip";
    const H2 = 30;
    const V3 = () => new THREE.Vector3();
    const mk = (vert, frag, extra, blending) => new THREE.ShaderMaterial({
      uniforms: {
        uFocus: { value: V3() },
        uBox: { value: new THREE.Vector3(64, H2, 64) },
        uTime: { value: 0 },
        uInt: { value: 0 },
        uWind: { value: new THREE.Vector2() },
        uColor: { value: new THREE.Color(1, 1, 1) },
        uAlpha: { value: 0.4 },
        ...extra
      },
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      blending
    });
    const seeds = (n) => {
      const a = new Float32Array(n * 3);
      for (let i = 0; i < a.length; i++) a[i] = Math.random();
      return a;
    };
    const rg = new THREE.BufferGeometry(), rs = seeds(MAX_RAIN), rpos = new Float32Array(MAX_RAIN * 6), raw = new Float32Array(MAX_RAIN * 2), rend = new Float32Array(MAX_RAIN * 2);
    for (let i = 0; i < MAX_RAIN; i++) {
      const w = Math.random();
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k;
        rpos[j * 3] = rs[i * 3];
        rpos[j * 3 + 1] = rs[i * 3 + 1];
        rpos[j * 3 + 2] = rs[i * 3 + 2];
        raw[j] = w;
        rend[j] = k;
      }
    }
    rg.setAttribute("position", new THREE.BufferAttribute(rpos, 3));
    rg.setAttribute("aW", new THREE.BufferAttribute(raw, 1));
    rg.setAttribute("aEnd", new THREE.BufferAttribute(rend, 1));
    const rainMat = mk(RAIN_VERT, FRAG_LINE, { uLen: { value: 0.9 }, uSpeed: { value: 11 } }, THREE.NormalBlending);
    const rain = new THREE.LineSegments(rg, rainMat);
    rain.frustumCulled = false;
    rain.visible = false;
    rain.name = "sky-rain";
    rain.renderOrder = 5;
    const sg = new THREE.BufferGeometry(), sw = new Float32Array(MAX_SNOW);
    for (let i = 0; i < MAX_SNOW; i++) sw[i] = Math.random();
    sg.setAttribute("position", new THREE.BufferAttribute(seeds(MAX_SNOW), 3));
    sg.setAttribute("aW", new THREE.BufferAttribute(sw, 1));
    const snowMat = mk(SNOW_VERT, FRAG_POINT, { uSize: { value: 0.14 }, uScale: { value: 900 }, uOrtho: { value: 0 } }, THREE.NormalBlending);
    const snow = new THREE.Points(sg, snowMat);
    snow.frustumCulled = false;
    snow.visible = false;
    snow.name = "sky-snow";
    snow.renderOrder = 5;
    snow.onBeforeRender = (renderer, scene, camera2) => {
      const p = camera2.projectionMatrix.elements;
      snowMat.uniforms.uScale.value = p[5] * 0.5 * renderer.domElement.height;
      snowMat.uniforms.uOrtho.value = camera2.isOrthographicCamera ? 1 : 0;
    };
    group.add(rain, snow);
    const SEG = BOLT_STEPS + 12, bpos = new Float32Array(3 * SEG * 2 * 3);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.BufferAttribute(bpos, 3));
    const boltMat = new THREE.LineBasicMaterial({ color: 14674175, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const bolt = new THREE.LineSegments(bg, boltMat);
    bolt.frustumCulled = false;
    bolt.visible = false;
    bolt.name = "sky-bolt";
    bolt.renderOrder = 6;
    group.add(bolt);
    function buildBolt(bx, bz, gy) {
      const path = [];
      let x = bx, z = bz;
      const top2 = gy + 230 + rnd() * 70, step = (top2 - gy) / BOLT_STEPS;
      for (let i = 0; i <= BOLT_STEPS; i++) {
        path.push([x, top2 - i * step, z]);
        x += (rnd() - 0.5) * 22;
        z += (rnd() - 0.5) * 22;
      }
      const segs = [];
      for (let i = 0; i < BOLT_STEPS; i++) segs.push(path[i], path[i + 1]);
      for (let b = 0; b < 2; b++) {
        let [px, py, pz] = path[3 + (rnd() * 8 | 0)];
        const dx = (rnd() - 0.5) * 30, dz = (rnd() - 0.5) * 30;
        for (let i = 0; i < 6; i++) {
          const nx = px + dx * 0.5 + (rnd() - 0.5) * 12, ny = py - step * 0.8, nz = pz + dz * 0.5 + (rnd() - 0.5) * 12;
          segs.push([px, py, pz], [nx, ny, nz]);
          px = nx;
          py = ny;
          pz = nz;
        }
      }
      let o = 0;
      for (let c = 0; c < 3; c++) {
        const off = c === 0 ? 0 : c === 1 ? 0.35 : -0.35;
        for (let i = 0; i < SEG * 2; i++) {
          const s = segs[i] || segs[segs.length - 1];
          bpos[o++] = s[0] + off;
          bpos[o++] = s[1];
          bpos[o++] = s[2] + off;
        }
      }
      bg.attributes.position.needsUpdate = true;
    }
    const PULSES = [[0, 1], [0.09, 0.55], [0.21, 0.85]];
    let nextIn = 6, fl = -1, flAmp = 1, flash = 0;
    const thunder = [];
    const fx = { x: 0, y: 0, z: 0 };
    let camYaw = 0, time = 0, tierName = "medium", lastCfg = null;
    function strike(dist, intensity) {
      const d = dist ?? 160 + rnd() * 760;
      const az = rnd() < 0.55 ? camYaw + (rnd() - 0.5) * 1.4 : rnd() * Math.PI * 2;
      buildBolt(fx.x + Math.sin(az) * d, fx.z + Math.cos(az) * d, fx.y);
      fl = 0;
      flAmp = intensity ?? 1 - 0.5 * (d - 160) / 760;
      if (thunder.length < 6) thunder.push({ t: Math.min(6, d / 343), dist: d, k: flAmp, az });
      emit("sky:lightning", { distance: d, intensity: flAmp, azimuth: az });
    }
    return {
      group,
      rain,
      snow,
      bolt,
      get flash() {
        return flash;
      },
      strike,
      /** Tier de qualité : nombre de gouttes/flocons et taille de la boîte. */
      setQuality(name) {
        tierName = TIER[name] ? name : "medium";
        const t = TIER[tierName], f = flat ? 1.6 : 1;
        rg.setDrawRange(0, Math.min(MAX_RAIN, Math.round(t.rain * f)) * 2);
        sg.setDrawRange(0, Math.min(MAX_SNOW, Math.round(t.snow * f)));
        const r = t.r * (flat ? 1.5 : 1), box2 = rainMat.uniforms.uBox.value;
        box2.set(r * 2, H2, r * 2);
        snowMat.uniforms.uBox.value.copy(box2);
      },
      /**
       * @param {number} dt
       * @param {{rain:number,snow:number,wind:number,lightning:number}} W  paramètres actuels de la météo
       * @param {{x:number,y:number,z:number}} focus  joueur (scène)
       * @param {object} camera
       * @param {{color:THREE.Color, light:number}} look  couleur de travail des traits et luminosité ambiante 0..1
       */
      update(dt, W3, focus, camera2, look) {
        time += dt;
        fx.x = focus.x;
        fx.y = focus.y;
        fx.z = focus.z;
        const e = camera2.matrixWorld.elements;
        camYaw = Math.atan2(-e[8], -e[10]);
        const tm = time % 1e3;
        rain.visible = W3.rain > 0.02;
        snow.visible = W3.snow > 0.02;
        const cx = fx.x, cy = fx.y + H2 / 2 - 2, cz = fx.z;
        const wa = 0.6, wr = W3.wind * 6;
        if (rain.visible) {
          const u = rainMat.uniforms;
          u.uFocus.value.set(cx, cy, cz);
          u.uTime.value = tm;
          u.uInt.value = W3.rain;
          u.uWind.value.set(Math.cos(wa) * wr, Math.sin(wa) * wr);
          u.uColor.value.copy(look.color);
          u.uAlpha.value = (0.16 + 0.3 * W3.rain) * (0.7 + 0.3 * look.light);
        }
        if (snow.visible) {
          const u = snowMat.uniforms;
          u.uFocus.value.set(cx, cy, cz);
          u.uTime.value = tm;
          u.uInt.value = W3.snow;
          u.uWind.value.set(Math.cos(wa) * wr * 0.5, Math.sin(wa) * wr * 0.5);
          u.uColor.value.copy(look.color).lerp(look.white, 0.5);
          u.uAlpha.value = 0.85 * (0.45 + 0.55 * look.light);
        }
        if (W3.lightning > 0.05 && W3.rain > 0.3) {
          nextIn -= dt;
          if (nextIn <= 0) {
            strike();
            nextIn = (4 + rnd() * 14) / W3.lightning;
          }
        }
        flash = 0;
        if (fl >= 0) {
          fl += dt;
          for (let i = 0; i < PULSES.length; i++) {
            const d = fl - PULSES[i][0];
            if (d >= 0) flash += PULSES[i][1] * Math.exp(-d / 0.06);
          }
          flash = Math.min(1, flash * flAmp);
          bolt.visible = fl < 0.16;
          boltMat.opacity = Math.min(1, flash * 1.3);
          if (fl > 0.7) {
            fl = -1;
            bolt.visible = false;
          }
        }
        for (let i = thunder.length - 1; i >= 0; i--) {
          thunder[i].t -= dt;
          if (thunder[i].t <= 0) {
            emit("sky:thunder", { distance: thunder[i].dist, intensity: thunder[i].k, azimuth: thunder[i].az });
            thunder.splice(i, 1);
          }
        }
      },
      dispose() {
        rg.dispose();
        sg.dispose();
        bg.dispose();
        rainMat.dispose();
        snowMat.dispose();
        boltMat.dispose();
      }
    };
  }
  var RAIN_VERT, SNOW_VERT, FRAG_LINE, FRAG_POINT, MAX_RAIN, MAX_SNOW, BOLT_STEPS, TIER;
  var init_precip = __esm({
    "common/sky/precip.js"() {
      RAIN_VERT = /* glsl */
      `
uniform vec3 uFocus; uniform vec3 uBox; uniform float uTime; uniform float uInt; uniform float uLen; uniform float uSpeed; uniform vec2 uWind;
attribute float aW; attribute float aEnd; varying float vA;
void main() {
  if (aW > uInt) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
  float sp = uSpeed * (0.8 + 0.4 * fract(aW * 97.0));
  vec3 vel = vec3(uWind.x, -sp, uWind.y);
  vec3 o = mod(position * uBox + vel * uTime - uFocus + 0.5 * uBox, uBox) - 0.5 * uBox;
  vec3 wp = uFocus + o - normalize(vel) * uLen * aEnd;
  float d = length(o.xz) / (0.5 * uBox.x);
  vA = (1.0 - smoothstep(0.55, 1.0, d)) * (0.55 + 0.45 * fract(aW * 53.0)) * (1.0 - 0.55 * aEnd);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
      SNOW_VERT = /* glsl */
      `
uniform vec3 uFocus; uniform vec3 uBox; uniform float uTime; uniform float uInt; uniform vec2 uWind; uniform float uSize; uniform float uScale; uniform float uOrtho;
attribute float aW; varying float vA;
void main() {
  if (aW > uInt) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
  float ph = aW * 6283.0;
  vec3 vel = vec3(uWind.x, -(1.0 + 0.8 * fract(aW * 61.0)), uWind.y);
  vec3 q = position * uBox + vel * uTime;
  q.x += sin(uTime * (0.5 + fract(aW * 13.0)) + ph) * 0.7; q.z += cos(uTime * (0.4 + fract(aW * 29.0)) + ph) * 0.7;
  vec3 o = mod(q - uFocus + 0.5 * uBox, uBox) - 0.5 * uBox;
  vec4 mv = viewMatrix * vec4(uFocus + o, 1.0);
  gl_PointSize = clamp(uSize * uScale / (uOrtho > 0.5 ? 1.0 : max(-mv.z, 1.0)), 2.2, 14.0);
  vA = (1.0 - smoothstep(0.55, 1.0, length(o.xz) / (0.5 * uBox.x))) * (0.6 + 0.4 * fract(aW * 41.0));
  gl_Position = projectionMatrix * mv;
}`;
      FRAG_LINE = /* glsl */
      `uniform vec3 uColor; uniform float uAlpha; varying float vA;
void main() {
  gl_FragColor = vec4(uColor, vA * uAlpha);
  #include <encodings_fragment>
}`;
      FRAG_POINT = /* glsl */
      `uniform vec3 uColor; uniform float uAlpha; varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.15, r) * vA * uAlpha;
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor, a);
  #include <encodings_fragment>
}`;
      MAX_RAIN = 9e3;
      MAX_SNOW = 7e3;
      BOLT_STEPS = 16;
      TIER = { low: { r: 24, rain: 2500, snow: 2500 }, medium: { r: 32, rain: 5500, snow: 4500 }, high: { r: 40, rain: 9e3, snow: 7e3 } };
    }
  });

  // common/sky/debug.js
  var init_debug2 = __esm({
    "common/sky/debug.js"() {
    }
  });

  // common/sky/beams.js
  var init_beams = __esm({
    "common/sky/beams.js"() {
    }
  });

  // common/sky/nightlights.js
  var init_nightlights = __esm({
    "common/sky/nightlights.js"() {
    }
  });

  // common/sky/index.js
  function createSky(ctx2, opts = {}) {
    const THREE = ctx2.THREE;
    const flat = opts.style === "flat";
    const pal = createPalette(ctx2, flat);
    const clock = createClock({ dayLengthSec: opts.dayLengthSec, startHour: opts.startHour, plan: opts.plan });
    const tier = () => ctx2.perf && ctx2.perf.tier || FALLBACK_TIER;
    const quality = () => ctx2.perf && ctx2.perf.quality || "medium";
    const emit = (name, data) => {
      if (ctx2.events) ctx2.events.emit(name, data);
    };
    const weather = createWeather({ initial: opts.weather || "partly", seed: opts.weatherSeed, emit });
    if (opts.cloudCover !== void 0) weather.setParam("cover", clamp3(opts.cloudCover, 0, 1));
    if (opts.weatherAuto) weather.auto(opts.weatherAuto);
    const group = new THREE.Group();
    group.name = "sky";
    const hemi = new THREE.HemisphereLight(16777215, 16777215, 0.5);
    const sun = new THREE.DirectionalLight(16777215, 0.8);
    group.add(hemi, sun, sun.target);
    const cloudsOn = opts.clouds !== false;
    const dome = createDome(ctx2, { flat, cloudQuality: flat || !cloudsOn ? 0 : opts.cloudQuality ?? CLOUDQ[quality()] ?? 2, srgbOut: pal.srgb });
    if (opts.toneMapped === false) dome.mesh.material.toneMapped = false;
    group.add(dome.mesh);
    let rainMem = 0, bowForced = null;
    const horizon = opts.horizon && typeof opts.horizon.heightAt === "function" ? createHorizon(ctx2, { ...opts.horizon, srgb: pal.srgb }) : null;
    if (horizon) ctx2.scene.add(horizon.mesh);
    const surface = opts.surface ? createSurface(ctx2) : null;
    const stars = opts.stars === false ? null : createStars2(ctx2, { count: 1400 });
    if (stars) {
      group.add(stars.points);
      stars.uniforms.uSharp.value = flat ? 1 : 0;
      stars.setCount(STARS[quality()] || 1e3);
      if (!flat && cloudsOn) stars.link(dome.uniforms);
    }
    const flatClouds = flat && cloudsOn ? createFlatClouds(ctx2) : null;
    if (flatClouds) {
      if (opts.toneMapped === false) flatClouds.material.toneMapped = false;
      group.add(flatClouds.mesh);
    }
    const precip = opts.precipitation === false ? null : createPrecip(ctx2, { flat, emit });
    if (precip) {
      precip.setQuality(quality());
      group.add(precip.group);
    }
    weather.strike = (distance, intensity) => {
      if (precip) precip.strike(distance, intensity);
    };
    const rig = createShadowRig(ctx2, sun, { flat, enabled: opts.shadows !== false, halfRate: !!opts.shadowsHalfRate });
    group.add(...rig.lights);
    rig.configure(tier());
    if (!ctx2.scene.background || !ctx2.scene.background.isColor) ctx2.scene.background = new THREE.Color();
    let ownFog = false, fogScale = 1, camDist = 0, drawDist = 0;
    if (opts.fog !== false && !ctx2.scene.fog) {
      ctx2.scene.fog = new THREE.Fog(16777215, 100, 500);
      ownFog = true;
    }
    const fogRange = () => {
      const f = ctx2.scene.fog;
      if (!f || !f.isFog || opts.fogRange === false) return;
      const vd = tier().viewDistance || 500;
      let near = vd * 0.38 * fogScale, far = vd * 0.97 * fogScale;
      if (drawDist > 0 && far > drawDist * 0.94) {
        const k = drawDist * 0.94 / far;
        near *= k;
        far *= k;
      }
      f.near = near + camDist;
      f.far = far + camDist;
    };
    fogRange();
    ctx2.scene.add(group);
    const sunDir = new THREE.Vector3(0, 1, 0);
    const moonDir = new THREE.Vector3(0, -1, 0);
    const lightDir = new THREE.Vector3(0, 1, 0);
    const tmp = new THREE.Vector3(), tmpB = new THREE.Vector3(), moonRight = new THREE.Vector3(), moonUp = new THREE.Vector3();
    const groundDay = new THREE.Color(9207646), groundNight = new THREE.Color(1448484), white = new THREE.Color(1, 1, 1);
    const tmpCol = new THREE.Color(), fogCol = new THREE.Color(), hazeCol = new THREE.Color();
    const hemiSky = new THREE.Color(), hemiGnd = new THREE.Color(), flashFog = new THREE.Color(), flashLit = new THREE.Color();
    let lastFlash = 0;
    const climate = createBiomeClimate(THREE);
    const look = { color: new THREE.Color(), light: 1, white };
    const azimuth = opts.sunAzimuth || 0, cosAz = Math.cos(azimuth), sinAz = Math.sin(azimuth);
    const moonPhase = clamp3(opts.moonPhase ?? 0.8, 0, 1);
    const moonHeight = clamp3(opts.moonHeight ?? 1, 0.2, 1), moonLightK = clamp3(opts.moonLight ?? 1, 0, 4);
    const MOON_WARM = new THREE.Color(1, 0.8, 0.58);
    const U = dome.uniforms;
    U.uGlow.value.copy(pal.glow);
    U.uBelt.value.copy(pal.belt);
    U.uMoonCol.value.copy(pal.moon);
    {
      const ph = (1 - moonPhase) * Math.PI;
      U.uMoonLight.value.set(Math.sin(ph), 0, Math.cos(ph));
    }
    let daylight = 1, brightness = 1, phase = "", elapsed = 0, count = 0, dirty = true, hasFollow = false, hemiBase = 0.5;
    const fp = { x: 0, y: 0, z: 0 };
    const starAxis = new THREE.Vector3(0.3, 0.9, 0.3).normalize();
    const flatSun = 0.36;
    function setDir(out, a, flatten) {
      const s = Math.sin(a);
      let x = Math.cos(a), y = s * (flatten ? flatSun : 1), z = -0.35 * s;
      out.set(x * cosAz + z * sinAz, y, -x * sinAz + z * cosAz).normalize();
    }
    function refresh() {
      const hour = clock.hour;
      const a = (hour - 6) / 12 * Math.PI;
      const s = Math.sin(a);
      setDir(sunDir, a, flat);
      setDir(moonDir, a - Math.PI * Math.max(moonPhase, 0.04), flat);
      if (moonHeight < 1) {
        moonDir.y *= moonHeight;
        moonDir.normalize();
      }
      daylight = ss2(-0.15, 0.25, s - 0.08);
      const dusk = clamp3(1 - Math.abs(s) / 0.32, 0, 1);
      const p = pal.sample(s);
      const W3 = weather.params, ov = W3.overcast, dk = W3.dark, fogAmt = clamp3(1 - W3.fog, 0, 1);
      if (!flat && climate.cur.hazeAmt > 4e-3) {
        const lh0 = lum(p.hor), lt0 = Math.max(lum(climate.haze), 0.05);
        hazeCol.copy(climate.haze).multiplyScalar(lh0 / lt0);
        p.hor.lerp(hazeCol, climate.cur.hazeAmt * (1 - 0.55 * ov));
      }
      if (ov > 1e-3 || dk > 1e-3) {
        const lt = lum(p.top), lh = lum(p.hor), lc = lum(p.cloudLit), ls = lum(p.cloudShade);
        toGrey(p.top, ov, (lt + lh) * 0.5, 0.97, 1, 1.06);
        toGrey(p.hor, ov * 0.85, lh, 1, 1, 1);
        toGrey(p.cloudLit, ov * 0.8, lc * 0.88, 1, 1, 1.02);
        toGrey(p.cloudShade, ov, ls * 0.95, 1, 1, 1.05);
        p.top.multiplyScalar(1 - 0.64 * dk - 0.1 * ov);
        p.hor.multiplyScalar(1 - 0.4 * dk - 0.04 * ov);
        p.cloudLit.multiplyScalar(1 - 0.68 * dk);
        p.cloudShade.multiplyScalar(1 - 0.74 * dk);
        floorCol(p.top, 0.05, 0.06, 0.085, ov);
        floorCol(p.hor, 0.075, 0.085, 0.115, ov);
        floorCol(p.cloudLit, 0.065, 0.075, 0.1, ov);
        floorCol(p.cloudShade, 0.038, 0.044, 0.062, ov);
      }
      const ph = daylight < 0.03 ? "night" : s < 0.3 ? hour < 12 ? "dawn" : "dusk" : "day";
      if (ph !== phase) {
        phase = ph;
        emit("sky:phase", { phase });
      }
      brightness = daylight * (1 - 0.45 * ov - 0.25 * dk);
      U.uTop.value.copy(p.top);
      U.uHor.value.copy(p.hor);
      U.uSunDir.value.copy(sunDir);
      const hl = Math.hypot(sunDir.x, sunDir.z) || 1;
      U.uSunAz.value.set(sunDir.x / hl, sunDir.z / hl);
      U.uSunCol.value.copy(p.sun);
      U.uSunAmt.value = ss2(-0.05, 0.02, s) * (1 - W3.sunDim);
      U.uSunVis.value = 1 - 0.92 * W3.sunDim;
      U.uDusk.value = flat ? 0 : dusk * (1 - 0.7 * ov);
      U.uCloudLit.value.copy(p.cloudLit);
      U.uCloudShade.value.copy(p.cloudShade);
      U.uCover.value = W3.cover;
      U.uSoft.value = W3.soft;
      U.uFlat.value = W3.flat;
      U.uDark.value = W3.dark;
      const mEl = clamp3(moonDir.y, 0, 1);
      const moonAmt = ss2(-0.02, 0.12, moonDir.y) * (1 - daylight * 0.92) * (1 - 0.85 * ov) * (0.62 + 0.38 * Math.sqrt(mEl));
      U.uMoonCol.value.copy(pal.moon).lerp(MOON_WARM, Math.pow(1 - mEl, 3) * 0.6);
      U.uMoonR.value = 0.028 * (1 + 0.1 * (1 - mEl));
      U.uMoonAmt.value = moonAmt;
      U.uMoonDir.value.copy(moonDir);
      moonRight.copy(moonDir).cross(tmp.set(0, 1, 0));
      if (moonRight.lengthSq() < 1e-6) moonRight.set(1, 0, 0);
      moonRight.normalize();
      moonUp.copy(moonRight).cross(moonDir);
      U.uMoonRight.value.copy(moonRight);
      U.uMoonUp.value.copy(moonUp);
      U.uMoonLight.value.set(sunDir.dot(moonRight), sunDir.dot(moonUp), -sunDir.dot(moonDir)).normalize();
      if (stars) {
        const v = (1 - ss2(-0.2, 0, s)) * clamp3(1 - ss2(0.35, 0.9, W3.cover) * 0.97 - fogAmt, 0, 1);
        stars.uniforms.uVis.value = v;
        stars.points.visible = v > 0.01;
      }
      if (flatClouds) {
        pal.work(p.cloudLit, flatClouds.material.color);
        flatClouds.setCover(W3.cover);
      }
      fogCol.copy(p.hor);
      if (fogAmt > 1e-3) toGrey(fogCol, clamp3(fogAmt * 1.3, 0, 1), lum(p.hor), 0.98, 1, 1.03);
      fogCol.multiplyScalar(1 - 0.3 * dk);
      if (!flat && climate.cur.hazeAmt > 4e-3 && fogAmt > 1e-3) {
        tmpCol.copy(climate.haze).multiplyScalar(lum(fogCol) / Math.max(lum(climate.haze), 0.05));
        fogCol.lerp(tmpCol, clamp3(climate.cur.hazeAmt * 1.5, 0, 0.7) * Math.min(1, fogAmt * 1.4));
      }
      if (!flat) fogCol.lerp(pal.glow, dusk * 0.14 * (1 - fogAmt));
      U.uFogCol.value.copy(fogCol);
      U.uFog.value = clamp3(fogAmt * 1.1, 0, 1);
      pal.work(p.hor, ctx2.scene.background);
      if (ctx2.scene.fog) ctx2.scene.fog.color.copy(fogCol);
      fogScale = W3.fog * climate.cur.view;
      fogRange();
      const sunDay = opts.sunIntensity ?? (flat ? 1.25 : 0.85);
      const sunI = sunDay * Math.pow(daylight, 0.9) * (1 - W3.sunDim);
      const moonCloud = moonLightK > 1 ? (1 - 0.4 * ov) / (1 - 0.85 * ov) : 1;
      const moonI = (flat ? 0.22 : 0.17) * moonAmt * moonLightK * moonCloud;
      const wMoon = 1 - ss2(0, 0.12, daylight);
      tmp.copy(sunDir);
      tmp.y = Math.max(tmp.y, flat ? 0.12 : 0.1);
      tmp.normalize();
      tmpB.copy(moonDir);
      tmpB.y = Math.max(tmpB.y, 0.3);
      tmpB.normalize();
      lightDir.copy(tmp).multiplyScalar(1 - wMoon).addScaledVector(tmpB, wMoon).normalize();
      sun.intensity = sunI * (1 - wMoon) + moonI * wMoon;
      tmpCol.copy(p.sun).lerp(white, (flat ? 0.45 : 0.15) + 0.35 * ov).lerp(pal.moonLight, wMoon);
      pal.work(tmpCol, sun.color);
      const hemiDay = opts.hemiIntensity ?? (flat ? 0.5 : 0.52), hemiNight = opts.nightLevel ?? (flat ? 0.34 : 0.22);
      const amb = ss2(-0.3, 0.2, s);
      hemiBase = (hemiNight + (hemiDay - hemiNight) * amb) * (1 - 0.28 * dk) + 0.35 * sunDay * Math.pow(daylight, 0.9) * W3.sunDim;
      tmpCol.copy(p.top).lerp(p.hor, 0.45).lerp(white, 0.2 * daylight);
      floorCol(tmpCol, 0.056, 0.082, 0.16, 1 - daylight);
      pal.work(tmpCol, hemi.color);
      tmpCol.copy(groundNight).lerp(groundDay, daylight);
      pal.work(tmpCol, hemi.groundColor);
      tmpCol.copy(p.hor).lerp(white, 0.55).multiplyScalar(0.25 + 0.75 * amb);
      floorCol(tmpCol, 0.2, 0.22, 0.29, 1);
      pal.work(tmpCol, look.color);
      look.light = amb;
      const night = moonLightK > 1 ? 1 - daylight : 0;
      if (night > 1e-3) {
        const bad = W3.overcast;
        pal.work(tmpCol.setRGB(0.36, 0.43, 0.6), flashLit);
        hemi.color.lerp(flashLit, night * (0.55 + 0.3 * bad));
        pal.work(tmpCol.setRGB(0.2, 0.22, 0.28), flashLit);
        hemi.groundColor.lerp(flashLit, night * (0.45 + 0.3 * bad));
        hemiBase = Math.max(hemiBase, night * (0.75 + 0.2 * bad));
      }
      hemi.intensity = hemiBase;
      hemiSky.copy(hemi.color);
      hemiGnd.copy(hemi.groundColor);
      dirty = false;
    }
    refresh();
    const offs = [];
    if (ctx2.events) {
      offs.push(ctx2.events.on("perf:quality", () => {
        rig.configure(tier());
        fogRange();
        const srgb = isSrgbOut(ctx2);
        if (srgb !== pal.srgb) {
          pal.srgb = srgb;
          dome.setSrgbOut(srgb);
          dirty = true;
        }
        if (!flat && cloudsOn && opts.cloudQuality === void 0) dome.setCloudQuality(CLOUDQ[quality()] ?? 2);
        if (stars) stars.setCount(STARS[quality()] || 1e3);
        if (precip) precip.setQuality(quality());
      }));
    }
    const setWeather = weather.set;
    weather.set = (name, o) => {
      setWeather(name, o);
      dirty = true;
    };
    const api = {
      group,
      sun,
      hemi,
      sunDir,
      moonDir,
      lightDir,
      weather,
      get daylight() {
        return daylight;
      },
      /** Lumière réellement disponible (jour × météo) : à utiliser pour allumer les phares. */
      get brightness() {
        return brightness;
      },
      /** Anneau de relief lointain (ou null) : `horizon.reset()` après une téléportation, `horizon.setVisible(false)` pour le couper. */
      horizon,
      /** Sol mouillé / enneigé (ou null) : `surface.wet`, `surface.snow`, `surface.set(mouillé, neige)` pour forcer. */
      surface,
      /** Force l'arc-en-ciel (0..1) ; null rend la main à la météo (essais). */
      setRainbow(v) {
        bowForced = v;
      },
      get rainbow() {
        return U.uRainbow.value;
      },
      /** Déclenche un éclair maintenant (essais, triches). Distance en mètres et force 0..1 facultatives. */
      strike(dist, intensity) {
        if (precip) precip.strike(dist, intensity);
      },
      get hour() {
        return clock.hour;
      },
      get phase() {
        return phase;
      },
      get dayLengthSec() {
        return clock.dayLengthSec;
      },
      get cloudCover() {
        return weather.params.cover;
      },
      get shadowsHalfRate() {
        return rig.halfRate;
      },
      /** Biome sous le joueur (identifiants de `common/world`, plus `tundra`) : teinte de la brume, distance de vue, tendances de la météo automatique, pluie → neige par grand froid.
       *  À appeler quand le biome change (ou chaque seconde : un biome identique ne coûte rien). Fondu en ~6 s. */
      setBiome(id) {
        if (id === climate.id && id !== void 0) return;
        const c = climate.set(id);
        weather.setClimate({ bias: c.bias, cold: !!c.cold });
        dirty = true;
      },
      get biome() {
        return climate.id;
      },
      /** Distance (m) à laquelle le monde fait apparaître le décor : la brume se ferme juste avant (0 = ne rien faire). */
      setDrawDistance(m) {
        drawDist = Math.max(0, +m || 0);
        fogRange();
      },
      /** Règle l'heure (0–24) immédiatement. */
      setTime(h2) {
        clock.setHour(h2);
        dirty = true;
        refresh();
      },
      /** 0 = temps figé, 1 = normal, 10 = accéléré (pratique pour régler les couleurs). */
      setTimeScale(k) {
        clock.setSpeed(k);
      },
      setDayLength(sec) {
        clock.setDayLength(sec);
      },
      /** Remplace la courbe du temps (voir plan.js). */
      setPlan(plan) {
        clock.setPlan(plan);
        dirty = true;
      },
      /** Règle la couverture nuageuse (0 = ciel vide, 0,45 = éclaircies, 1 = couvert) sans changer d'état météo. */
      setCloudCover(c) {
        weather.setParam("cover", clamp3(c, 0, 1));
        dirty = true;
      },
      setShadowsHalfRate(on) {
        rig.halfRate = !!on;
      },
      /** Avance le cycle de dt secondes ; à appeler à chaque pas de jeu. */
      update(dt) {
        clock.advance(dt);
        weather.update(dt);
        if (climate.update(dt)) dirty = true;
        elapsed += dt;
        U.uTime.value = elapsed % 1e5;
        U.uWind.value.set(4e-3 + 0.012 * weather.wind, 15e-4 + 4e-3 * weather.wind);
        if (dirty || ++count % 3 === 0) {
          refresh();
          if (horizon) {
            const ce = ctx2.camera.matrixWorld.elements;
            const Wp = weather.params;
            horizon.update({ x: ce[12], y: ce[13], z: ce[14] }, fogCol, daylight * (1 - 0.6 * Wp.overcast), clamp3(Wp.fog * (1 - 0.7 * Wp.overcast), 0, 1), surface ? surface.snow : 0);
          }
          if (stars) stars.uniforms.uRot.value.makeRotationAxis(starAxis, clock.u * Math.PI * 2);
        }
        if (stars) stars.uniforms.uTime.value = elapsed % 1e3;
        const e = ctx2.camera.matrixWorld.elements;
        if (!hasFollow && opts.autoFollow !== false) {
          const fy = -e[9];
          if (fy < -0.25 && e[13] > 0.5) {
            const t = Math.min(300, e[13] / -fy);
            fp.x = e[12] - e[8] * t;
            fp.y = 0;
            fp.z = e[14] - e[10] * t;
          } else {
            fp.x = e[12];
            fp.y = e[13];
            fp.z = e[14];
          }
        }
        let reach = Math.hypot(e[12] - fp.x, e[13] - fp.y, e[14] - fp.z);
        if (horizon && ctx2.scene.fog) {
          const room = ctx2.camera.far * 0.95 - (ctx2.scene.fog.far - camDist);
          reach = Math.max(reach, Math.min(Math.max(0, horizon.altitude - 60) * 1.2, Math.max(0, room)));
        }
        camDist += (reach - camDist) * Math.min(1, dt * 3);
        let flash = 0;
        if (precip) {
          precip.update(dt, weather.params, fp, ctx2.camera, look);
          flash = precip.flash;
        }
        const Wb = weather.params;
        rainMem = weather.rain > 0.15 ? Math.min(1, rainMem + dt / 5) : Math.max(0, rainMem - dt / 60);
        const bow = bowForced ?? rainMem * clamp3(1 - (weather.rain - 0.05) / 0.3, 0, 1) * clamp3((0.75 - Wb.overcast) / 0.5, 0, 1) * daylight * (1 - weather.snow);
        U.uRainbow.value = bow;
        if (surface) surface.update(dt, weather.rain, weather.snow, fogCol, ctx2.perf.tier.viewDistance > 300 ? 0.44 * daylight * clamp3(1 - Wb.overcast * 1.25, 0, 1) * clamp3((Wb.cover - 0.22) / 0.2, 0, 1) : 0, Wb.cover, Wb.wind, daylight);
        U.uFlash.value = flash;
        hemi.intensity = hemiBase + flash * 1.4;
        if (flash > 0 || lastFlash > 0) {
          lastFlash = flash;
          pal.work(flashLit.setRGB(0.75, 0.82, 1), flashLit);
          const fk = flash * (1 - 0.7 * daylight);
          hemi.color.copy(hemiSky).lerp(flashLit, 0.6 * fk);
          hemi.groundColor.copy(hemiGnd).lerp(flashLit, 0.3 * fk);
          flashFog.setRGB(Math.min(1, fogCol.r + 0.225 * flash), Math.min(1, fogCol.g + 0.246 * flash), Math.min(1, fogCol.b + 0.3 * flash));
          if (ctx2.scene.fog) ctx2.scene.fog.color.copy(flashFog);
          if (horizon) {
            const ce = ctx2.camera.matrixWorld.elements, Wp = weather.params;
            horizon.update({ x: ce[12], y: ce[13], z: ce[14] }, flashFog, daylight * (1 - 0.6 * Wp.overcast), clamp3(Wp.fog * (1 - 0.7 * Wp.overcast) + 0.5 * flash, 0, 1));
          }
        }
        rig.set(fp.x, fp.y, fp.z, lightDir);
        rig.apply();
        if (flatClouds) {
          flatClouds.follow(fp.x, fp.z);
          flatClouds.update(dt, 2 + 6 * weather.wind);
        }
        hasFollow = false;
      },
      /** Position (scène) de la caméra ou du joueur : la lumière, les ombres et la pluie la suivent. Le dôme n'en a pas besoin (jamais rattrapé). */
      follow(position) {
        fp.x = position.x;
        fp.y = position.y || 0;
        fp.z = position.z;
        hasFollow = true;
      },
      dispose() {
        offs.forEach((off) => off && off());
        ctx2.scene.remove(group);
        rig.dispose();
        dome.dispose();
        if (horizon) {
          ctx2.scene.remove(horizon.mesh);
          horizon.dispose();
        }
        if (surface) surface.dispose();
        if (stars) stars.dispose();
        if (flatClouds) flatClouds.dispose();
        if (precip) precip.dispose();
        if (ownFog) ctx2.scene.fog = null;
      }
    };
    return api;
  }
  var clamp3, ss2, lum, toGrey, floorCol, CLOUDQ, STARS, FALLBACK_TIER;
  var init_sky = __esm({
    "common/sky/index.js"() {
      init_biomes();
      init_plan();
      init_palette();
      init_dome();
      init_horizon();
      init_surface();
      init_stars2();
      init_flatclouds();
      init_shadows();
      init_weather();
      init_precip();
      init_plan();
      init_weather();
      init_debug2();
      init_beams();
      init_biomes();
      init_nightlights();
      clamp3 = (v, a, b) => v < a ? a : v > b ? b : v;
      ss2 = (a, b, x) => {
        const t = clamp3((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      lum = (c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
      toGrey = (c, k, l, tr, tg, tb) => {
        c.r += (l * tr - c.r) * k;
        c.g += (l * tg - c.g) * k;
        c.b += (l * tb - c.b) * k;
        return c;
      };
      floorCol = (c, r, g, b, k) => {
        c.r = Math.max(c.r, r * k);
        c.g = Math.max(c.g, g * k);
        c.b = Math.max(c.b, b * k);
        return c;
      };
      CLOUDQ = { low: 1, medium: 2, high: 3 };
      STARS = { low: 600, medium: 1e3, high: 1400 };
      FALLBACK_TIER = { shadowMapSize: 1024, shadowDistance: 80, viewDistance: 500 };
    }
  });

  // common/render/streamer.js
  function createStreamer(ctx2, opts) {
    const cell = opts.cell, inv = 1 / cell;
    const parent = opts.parent || ctx2.scene;
    const backFactor = opts.backFactor ?? 0.4, maxQueue = opts.maxQueue ?? 8, place = opts.place !== false;
    const cells = /* @__PURE__ */ new Map();
    const stats = { loaded: 0, visible: 0, asleep: 0, pending: 0, built: 0, freed: 0 };
    let ox = 0, oz = 0;
    const cand = [];
    let lastX = NaN, lastZ = NaN, lastFx = 9, lastFz = 9, force = true, queued = 0;
    const tierVD = () => ctx2.perf && ctx2.perf.tier && ctx2.perf.tier.viewDistance || 600;
    const loadR = () => Math.min(opts.loadRadius ?? tierVD() * 0.9, tierVD());
    const unloadR = () => opts.unloadRadius ?? loadR() * 1.6;
    function readOrigin() {
      if (ctx2.origin && ctx2.origin.toWorld) {
        const w = ctx2.origin.toWorld(0, 0);
        ox = w.x;
        oz = w.z;
      } else {
        ox = 0;
        oz = 0;
      }
    }
    readOrigin();
    const offs = [];
    if (ctx2.events) {
      offs.push(ctx2.events.on("world:rebase", () => {
        readOrigin();
        for (const c of cells.values()) if (c.obj && place) c.obj.position.set(c.cx * cell - ox, c.obj.position.y, c.cz * cell - oz);
        force = true;
      }));
      offs.push(ctx2.events.on("perf:quality", () => {
        force = true;
      }));
    }
    function finish(c, obj) {
      c.building = false;
      stats.pending--;
      if (c.state === "dead" || !obj) {
        if (obj && c.state === "dead") dispose(obj, c);
        return;
      }
      c.obj = obj;
      if (place) obj.position.set(c.cx * cell - ox, obj.position.y, c.cz * cell - oz);
      obj.name = obj.name || "cell " + c.cx + "," + c.cz;
      c.state = "asleep";
      stats.built++;
      stats.loaded++;
      stats.asleep++;
      if (opts.onLoad) opts.onLoad(obj, c.cx, c.cz);
      force = true;
    }
    function dispose(obj, c) {
      if (opts.onUnload) opts.onUnload(obj, c.cx, c.cz);
      obj.traverse((o) => {
        if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
        if (opts.disposeMaterials && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        if (o.isInstancedMesh && o.dispose) o.dispose();
      });
    }
    function startBuild(c, priority) {
      c.state = "pending";
      c.building = true;
      stats.pending++;
      queued++;
      const run = () => {
        if (c.state === "dead") {
          queued--;
          c.building = false;
          stats.pending--;
          return;
        }
        let res;
        try {
          res = c.gen || opts.build(c.cx, c.cz);
        } catch (e) {
          queued--;
          c.building = false;
          stats.pending--;
          c.state = "dead";
          cells.delete(key2(c.cx, c.cz));
          console.error("[streamer] build", e);
          return;
        }
        if (res && typeof res.next === "function") {
          c.gen = res;
          const end = performance.now() + 1;
          let step;
          do {
            step = res.next();
          } while (!step.done && performance.now() < end && c.state !== "dead");
          if (!step.done) {
            schedule(run, priority);
            return;
          }
          c.gen = null;
          queued--;
          finish(c, step.value);
        } else if (res && typeof res.then === "function") {
          queued--;
          res.then((o) => finish(c, o), (e) => {
            c.building = false;
            stats.pending--;
            c.state = "dead";
            cells.delete(key2(c.cx, c.cz));
            console.error("[streamer] build", e);
          });
        } else {
          queued--;
          finish(c, res);
        }
      };
      schedule(run, priority);
    }
    const schedule = (fn, p) => ctx2.perf && ctx2.perf.schedule ? ctx2.perf.schedule(fn, p) : setTimeout(fn, 0);
    function show(c) {
      if (c.state !== "visible") {
        if (c.state === "asleep") stats.asleep--;
        c.state = "visible";
        stats.visible++;
        parent.add(c.obj);
      }
    }
    function sleep(c) {
      if (c.state === "visible") {
        stats.visible--;
        c.state = "asleep";
        stats.asleep++;
        parent.remove(c.obj);
      }
    }
    function free(c) {
      if (c.state === "visible") {
        stats.visible--;
        parent.remove(c.obj);
      } else if (c.state === "asleep") stats.asleep--;
      if (c.obj) {
        stats.loaded--;
        stats.freed++;
        dispose(c.obj, c);
        c.obj = null;
      }
      c.state = "dead";
      cells.delete(key2(c.cx, c.cz));
    }
    const streamer = {
      stats,
      /** @param {{x:number,z:number}} camPos position de la caméra (scène) @param {{x:number,z:number}} camForward direction avant (n'a pas besoin d'être normalisée) */
      update(camPos, camForward) {
        let fx = camForward.x, fz = camForward.z;
        const fl = Math.hypot(fx, fz);
        if (fl < 0.2) {
          fx = lastFx > 5 ? 0 : lastFx;
          fz = lastFx > 5 ? -1 : lastFz;
        } else {
          fx /= fl;
          fz /= fl;
        }
        const x = camPos.x + ox, z = camPos.z + oz;
        const moved = (x - lastX) * (x - lastX) + (z - lastZ) * (z - lastZ);
        const turned = (fx - lastFx) * (fx - lastFx) + (fz - lastFz) * (fz - lastFz);
        if (!force && moved < cell * cell * 0.0225 && turned < 36e-4) return;
        lastX = x;
        lastZ = z;
        lastFx = fx;
        lastFz = fz;
        force = false;
        const R3 = loadR(), U = unloadR(), back = R3 * backFactor;
        const n = Math.ceil(R3 * inv) + 1, ccx = Math.floor(x * inv), ccz = Math.floor(z * inv);
        for (let cx = ccx - n; cx <= ccx + n; cx++) for (let cz = ccz - n; cz <= ccz + n; cz++) {
          const mx = (cx + 0.5) * cell - x, mz = (cz + 0.5) * cell - z;
          const d = Math.sqrt(mx * mx + mz * mz);
          const w = d > 1e-3 ? 0.5 + 0.5 * (mx * fx + mz * fz) / d : 1;
          const lim = back + (R3 - back) * ss3(0.15, 0.95, w);
          const k = key2(cx, cz);
          const c = cells.get(k);
          if (!c) {
            if (d - cell * 0.7 <= lim) cand.push({ cx, cz, pri: 1e3 - d + w * 120 });
          } else if (c.obj) {
            const keep = c.state === "visible" ? lim * KEEP : lim;
            if (d - cell * 0.7 <= keep) show(c);
            else sleep(c);
          }
        }
        if (cand.length) {
          cand.sort((a, b) => b.pri - a.pri);
          for (let i = 0; i < cand.length && queued < maxQueue; i++) {
            const q = cand[i], c = { cx: q.cx, cz: q.cz, obj: null, state: "new", building: false, gen: null };
            cells.set(key2(q.cx, q.cz), c);
            startBuild(c, q.pri);
          }
          cand.length = 0;
        }
        for (const c of cells.values()) {
          const mx = (c.cx + 0.5) * cell - x, mz = (c.cz + 0.5) * cell - z;
          if (Math.abs(c.cx - ccx) > n || Math.abs(c.cz - ccz) > n) {
            if (c.obj && c.state === "visible") sleep(c);
          }
          if (mx * mx + mz * mz > U * U) {
            if (c.state === "pending") c.state = "dead", cells.delete(key2(c.cx, c.cz));
            else free(c);
          }
        }
      },
      /** Retire et libère toutes les cellules (changement de monde, retour au menu). */
      clear() {
        for (const c of [...cells.values()]) {
          if (c.state === "pending") {
            c.state = "dead";
            cells.delete(key2(c.cx, c.cz));
          } else free(c);
        }
        force = true;
      },
      /** Objet de la cellule qui contient le point monde (x, z), ou null si pas (encore) construite. */
      cellAt(x, z) {
        const c = cells.get(key2(Math.floor(x * inv), Math.floor(z * inv)));
        return c ? c.obj : null;
      },
      /** Parcourt les cellules construites : fn(obj, cx, cz, visible). */
      forEachLoaded(fn) {
        for (const c of cells.values()) if (c.obj) fn(c.obj, c.cx, c.cz, c.state === "visible");
      },
      /** Force une réévaluation au prochain update (après un changement de réglage). */
      refresh() {
        force = true;
      },
      dispose() {
        offs.forEach((off) => off && off());
        streamer.clear();
      }
    };
    return streamer;
  }
  var KEEP, key2, ss3;
  var init_streamer = __esm({
    "common/render/streamer.js"() {
      KEEP = 1.18;
      key2 = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
      ss3 = (a, b, x) => {
        const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
        return t * t * (3 - 2 * t);
      };
    }
  });

  // common/render/relevance.js
  var init_relevance = __esm({
    "common/render/relevance.js"() {
    }
  });

  // common/render/warm.js
  var init_warm = __esm({
    "common/render/warm.js"() {
    }
  });

  // common/render/pool.js
  var init_pool = __esm({
    "common/render/pool.js"() {
    }
  });

  // common/render/batch.js
  var init_batch = __esm({
    "common/render/batch.js"() {
    }
  });

  // common/render/lod.js
  var init_lod = __esm({
    "common/render/lod.js"() {
    }
  });

  // common/render/grid.js
  function createSpatialGrid(cell = 32) {
    const inv = 1 / cell;
    const buckets = /* @__PURE__ */ new Map();
    const recs = /* @__PURE__ */ new Map();
    let size = 0;
    function put(r) {
      let b = buckets.get(r.k);
      if (!b) {
        b = [];
        buckets.set(r.k, b);
      }
      r.i = b.length;
      b.push(r);
    }
    function take(r) {
      const b = buckets.get(r.k);
      const last = b.pop();
      if (last !== r) {
        b[r.i] = last;
        last.i = r.i;
      }
      if (b.length === 0) buckets.delete(r.k);
    }
    const grid = {
      get size() {
        return size;
      },
      /** Ajoute (ou déplace) une entité. */
      insert(item, x, z) {
        let r = recs.get(item);
        if (r) return grid.update(item, x, z);
        r = { item, x, z, k: key3(Math.floor(x * inv), Math.floor(z * inv)), i: 0 };
        recs.set(item, r);
        put(r);
        size++;
      },
      /** Met à jour la position : ne change de case que si nécessaire. */
      update(item, x, z) {
        const r = recs.get(item);
        if (!r) return grid.insert(item, x, z);
        r.x = x;
        r.z = z;
        const k = key3(Math.floor(x * inv), Math.floor(z * inv));
        if (k !== r.k) {
          take(r);
          r.k = k;
          put(r);
        }
      },
      remove(item) {
        const r = recs.get(item);
        if (!r) return false;
        take(r);
        recs.delete(item);
        size--;
        return true;
      },
      has(item) {
        return recs.has(item);
      },
      clear() {
        buckets.clear();
        recs.clear();
        size = 0;
      },
      /** Remplit `out` (vidé d'abord) avec les entités à moins de r mètres ; renvoie out. `filter(item)` optionnel. */
      query(x, z, r, out, filter) {
        out.length = 0;
        grid.forEachInRadius(x, z, r, (item) => {
          if (!filter || filter(item)) out.push(item);
        });
        return out;
      },
      /** Appelle fn(item, distanceCarrée) pour chaque entité dans le rayon (aucune allocation). */
      forEachInRadius(x, z, r, fn) {
        const r2 = r * r;
        const x0 = Math.floor((x - r) * inv), x1 = Math.floor((x + r) * inv);
        const z0 = Math.floor((z - r) * inv), z1 = Math.floor((z + r) * inv);
        for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
          const b = buckets.get(key3(cx, cz));
          if (!b) continue;
          for (let i = 0; i < b.length; i++) {
            const e = b[i], dx = e.x - x, dz = e.z - z, d2 = dx * dx + dz * dz;
            if (d2 <= r2) fn(e.item, d2);
          }
        }
      },
      /** L'entité la plus proche dans le rayon (ou null). */
      nearest(x, z, r, filter) {
        let best = null, bd = Infinity;
        grid.forEachInRadius(x, z, r, (item, d2) => {
          if (d2 < bd && (!filter || filter(item))) {
            bd = d2;
            best = item;
          }
        });
        return best;
      }
    };
    return grid;
  }
  var key3;
  var init_grid = __esm({
    "common/render/grid.js"() {
      key3 = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
    }
  });

  // common/render/dispose.js
  var init_dispose = __esm({
    "common/render/dispose.js"() {
    }
  });

  // common/render/inspect.js
  var init_inspect = __esm({
    "common/render/inspect.js"() {
    }
  });

  // common/render/rig.js
  var init_rig = __esm({
    "common/render/rig.js"() {
    }
  });

  // common/render/proxy.js
  var init_proxy = __esm({
    "common/render/proxy.js"() {
    }
  });

  // common/render/near-shrink.js
  var init_near_shrink = __esm({
    "common/render/near-shrink.js"() {
    }
  });

  // common/render/index.js
  var init_render = __esm({
    "common/render/index.js"() {
      init_streamer();
      init_relevance();
      init_warm();
      init_pool();
      init_batch();
      init_lod();
      init_grid();
      init_dispose();
      init_inspect();
      init_rig();
      init_proxy();
      init_near_shrink();
    }
  });

  // games/arcade/gfx/voxel.js
  function rgb(hex3) {
    let c = cache2.get(hex3);
    if (!c) {
      const t = color(hex3);
      c = [t.r, t.g, t.b];
      cache2.set(hex3, c);
    }
    return c;
  }
  function materials() {
    if (mats) return mats;
    const THREE = window.THREE;
    mats = {
      solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
      burnt: new THREE.MeshLambertMaterial({ vertexColors: true, color: color(5921370) }),
      hurt: new THREE.MeshLambertMaterial({ vertexColors: true, color: color(12169384) }),
      flash: new THREE.MeshLambertMaterial({ vertexColors: true, color: color(16777215), emissive: color(16777215) }),
      redLamp: new THREE.MeshBasicMaterial({ color: color(14830411) }),
      blueLamp: new THREE.MeshBasicMaterial({ color: color(4877552) }),
      tailDim: new THREE.MeshBasicMaterial({ color: color(10101539) }),
      tailOn: new THREE.MeshBasicMaterial({ color: color(16726832) }),
      lampOff: new THREE.MeshBasicMaterial({ color: color(2238e3) }),
      glow: new THREE.MeshBasicMaterial({ color: color(16437836) }),
      cube: new THREE.MeshLambertMaterial({ color: 16777215 }),
      water: new THREE.MeshLambertMaterial({ vertexColors: true })
    };
    return mats;
  }
  var cache2, VB, mats;
  var init_voxel = __esm({
    "games/arcade/gfx/voxel.js"() {
      init_core();
      cache2 = /* @__PURE__ */ new Map();
      VB = class {
        constructor() {
          this.p = [];
          this.n = [];
          this.c = [];
          this.count = 0;
        }
        /** Un triangle ou un quad ; pts = [[x,y,z]…] en repère local ; n = normale locale. */
        face(pts, n, hex3, ox, oy, oz, cs, sn) {
          const col = rgb(hex3);
          const nx = n[0] * cs + n[2] * sn, nz = -n[0] * sn + n[2] * cs;
          const tri = (a, b, c) => {
            for (const q of [a, b, c]) {
              const x = q[0] * cs + q[2] * sn, z = -q[0] * sn + q[2] * cs;
              this.p.push(ox + x, oy + q[1], oz + z);
              this.n.push(nx, n[1], nz);
              this.c.push(col[0], col[1], col[2]);
            }
            this.count += 3;
          };
          tri(pts[0], pts[1], pts[2]);
          if (pts.length === 4) tri(pts[0], pts[2], pts[3]);
        }
        /** Boîte. o.yaw : rotation autour de Y ; o.bottom : dessiner le dessous ; o.tilt : non géré (garder simple). */
        box(cx, y, cz, w, h2, d, hex3, o) {
          const yaw = o && o.yaw || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
          const hx = w / 2, hz = d / 2, F = (pts, n) => this.face(pts, n, hex3, cx, y, cz, cs, sn);
          F([[hx, 0, hz], [hx, 0, -hz], [hx, h2, -hz], [hx, h2, hz]], [1, 0, 0]);
          F([[-hx, 0, -hz], [-hx, 0, hz], [-hx, h2, hz], [-hx, h2, -hz]], [-1, 0, 0]);
          F([[-hx, 0, hz], [hx, 0, hz], [hx, h2, hz], [-hx, h2, hz]], [0, 0, 1]);
          F([[hx, 0, -hz], [-hx, 0, -hz], [-hx, h2, -hz], [hx, h2, -hz]], [0, 0, -1]);
          F([[-hx, h2, hz], [hx, h2, hz], [hx, h2, -hz], [-hx, h2, -hz]], [0, 1, 0]);
          if (o && o.bottom) F([[-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz]], [0, -1, 0]);
          return this;
        }
        /** Quad horizontal (sol, route, ligne) : centre (cx, cz), taille w × d, hauteur y. */
        top(cx, cz, w, d, y, hex3) {
          const hx = w / 2, hz = d / 2;
          this.face([[-hx, 0, hz], [hx, 0, hz], [hx, 0, -hz], [-hx, 0, -hz]], [0, 1, 0], hex3, cx, y, cz, 1, 0);
          return this;
        }
        /** Rampe : bas (hauteur 0) du côté −Z local, haut (h) du côté +Z local. */
        wedge(cx, y, cz, w, h2, d, hex3, o) {
          const yaw = o && o.yaw || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
          const hx = w / 2, hz = d / 2, F = (pts, n) => this.face(pts, n, hex3, cx, y, cz, cs, sn);
          const l = Math.hypot(2 * hz, h2), sy = 2 * hz / l, sz = -h2 / l;
          F([[-hx, h2, hz], [hx, h2, hz], [hx, 0, -hz], [-hx, 0, -hz]], [0, sy, sz]);
          F([[-hx, 0, hz], [hx, 0, hz], [hx, h2, hz], [-hx, h2, hz]], [0, 0, 1]);
          F([[hx, 0, hz], [hx, 0, -hz], [hx, h2, hz]], [1, 0, 0]);
          F([[-hx, 0, -hz], [-hx, 0, hz], [-hx, h2, hz]], [-1, 0, 0]);
          return this;
        }
        /** Toit à deux pentes, faîtage le long de Z local. */
        gable(cx, y, cz, w, h2, d, hex3, o) {
          const yaw = o && o.yaw || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
          const hx = w / 2, hz = d / 2, F = (pts, n) => this.face(pts, n, hex3, cx, y, cz, cs, sn);
          const l = Math.hypot(h2, hx), a = h2 / l, b = hx / l, shade2 = o && o.hex2 || hex3;
          F([[-hx, 0, -hz], [-hx, 0, hz], [0, h2, hz], [0, h2, -hz]], [-a, b, 0]);
          this.face([[0, h2, -hz], [0, h2, hz], [hx, 0, hz], [hx, 0, -hz]], [a, b, 0], shade2, cx, y, cz, cs, sn);
          F([[-hx, 0, hz], [hx, 0, hz], [0, h2, hz]], [0, 0, 1]);
          F([[hx, 0, -hz], [-hx, 0, -hz], [0, h2, -hz]], [0, 0, -1]);
          return this;
        }
        /** Fusionne une autre construction translatée. */
        add(other, dx = 0, dy = 0, dz = 0) {
          for (let i = 0; i < other.p.length; i += 3) this.p.push(other.p[i] + dx, other.p[i + 1] + dy, other.p[i + 2] + dz);
          for (let i = 0; i < other.n.length; i++) this.n.push(other.n[i]);
          for (let i = 0; i < other.c.length; i++) this.c.push(other.c[i]);
          this.count += other.count;
          return this;
        }
        geometry() {
          const THREE = window.THREE, g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
          g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
          g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
          g.computeBoundingSphere();
          g.computeBoundingBox();
          return g;
        }
      };
      mats = null;
    }
  });

  // games/arcade/world/noise.js
  function hash2(i, j, s = 0) {
    let h2 = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(s | 0, 2147483647) | 0;
    h2 = Math.imul(h2 ^ h2 >>> 13, 1274126177);
    h2 ^= h2 >>> 16;
    return (h2 >>> 0) / 4294967296;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function vnoise(x, y, s = 0) {
    const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, s = 0) {
    return vnoise(x, y, s) * 0.62 + vnoise(x * 2.1, y * 2.1, s + 7) * 0.38;
  }
  var sm;
  var init_noise = __esm({
    "games/arcade/world/noise.js"() {
      sm = (t) => t * t * (3 - 2 * t);
    }
  });

  // games/arcade/world/layout.js
  function biomeOf(cx, cz) {
    const k = cx * 100003 + cz;
    let b = cacheB.get(k);
    if (b) return b;
    const r = Math.hypot(cx + 0.5, cz + 0.5);
    const u = fbm(cx * 0.16 + 11, cz * 0.16 - 3, SEED), t = fbm(cx * 0.1 - 50, cz * 0.1 + 20, SEED + 1), w = fbm(cx * 0.12 + 90, cz * 0.12 + 40, SEED + 2);
    let id;
    if (r < 3.6) id = "city";
    else if (w > 0.7 && r > 6) id = "sea";
    else if (w > 0.62 && r > 6) id = "port";
    else if (u > 0.57) id = "city";
    else if (u > 0.46) id = "suburb";
    else id = t > 0.6 ? "desert" : t < 0.38 ? "snow" : "country";
    b = { id, u, t, w };
    cacheB.set(k, b);
    return b;
  }
  function hasV(i, j) {
    if (isHw(i)) return true;
    const a = biomeOf(i - 1, j).id, b = biomeOf(i, j).id;
    if (a === "sea" || b === "sea") return false;
    if (Math.hypot(i, j + 0.5) < 4.2) return true;
    return hash2(i, j, 91) < (ROAD_P[a] + ROAD_P[b]) / 2;
  }
  function hasH(i, j) {
    if (isHw(j)) return true;
    const a = biomeOf(i, j - 1).id, b = biomeOf(i, j).id;
    if (a === "sea" || b === "sea") return false;
    if (Math.hypot(i + 0.5, j) < 4.2) return true;
    return hash2(i, j, 53) < (ROAD_P[a] + ROAD_P[b]) / 2;
  }
  function roadAt(x, z) {
    const i = Math.round(x / CELL), j = Math.round(z / CELL);
    const dx = Math.abs(x - i * CELL), dz = Math.abs(z - j * CELL);
    let hit = null;
    if (dx < roadHalf(i) && hasV(i, Math.floor(z / CELL))) hit = { axis: "v", line: i, half: roadHalf(i) };
    if (dz < roadHalf(j) && hasH(Math.floor(x / CELL), j)) {
      const h2 = roadHalf(j);
      if (!hit || h2 > hit.half) hit = { axis: "h", line: j, half: h2 };
    }
    return hit;
  }
  function isWater(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    if (biomeOf(cx, cz).id !== "sea") return false;
    return !roadAt(x, z);
  }
  var CELL, ROAD_W, HW_W, SIDEWALK, SEED, cacheB, ROAD_P, isHw, roadHalf, GROUND, ROAD_COL;
  var init_layout = __esm({
    "games/arcade/world/layout.js"() {
      init_noise();
      CELL = 64;
      ROAD_W = 12;
      HW_W = 18;
      SIDEWALK = 2.6;
      SEED = 1337;
      cacheB = /* @__PURE__ */ new Map();
      ROAD_P = { city: 0.97, suburb: 0.88, country: 0.5, desert: 0.36, snow: 0.45, port: 0.9, sea: 0 };
      isHw = (i) => (i % 8 + 8) % 8 === 0;
      roadHalf = (i) => (isHw(i) ? HW_W : ROAD_W) / 2;
      GROUND = { city: 14274488, suburb: 8832111, country: 7518556, desert: 12754024, snow: 15857144, port: 10923696, sea: 4702166 };
      ROAD_COL = 8285278;
    }
  });

  // games/arcade/world/city.js
  function buildCity(G4) {
    const { ix0, iz0, ix1, iz1, S: S2, vb } = G4;
    const mx = (ix0 + ix1) / 2, mz = (iz0 + iz1) / 2;
    const r = G4.rnd();
    const kind = r < 0.3 ? 0 : r < 0.42 ? 1 : r < 0.6 ? 2 : r < 0.7 ? 3 : r < 0.82 ? 4 : 5;
    const tall = Math.min(1, Math.hypot(G4.cx, G4.cz) / 6 + 0.4);
    if (kind === 0) {
      const q = S2 / 4;
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const w = G4.range(15, 20), d = G4.range(15, 20);
        G4.tower(mx + a * q * 1.02, mz + b * q * 1.02, w, d, G4.range(6, 15) * (0.8 + tall * 0.2), G4.pick(G4.WALL));
      }
    } else if (kind === 1) {
      vb.box(mx, 0, mz, S2 - 4, 0.5, S2 - 4, 13617334);
      G4.tower(mx, mz, 24, 24, G4.range(22, 34), G4.pick(G4.WALL));
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) G4.prop("lamp", mx + a * 20, mz + b * 20);
    } else if (kind === 2) {
      const sw = S2 / 3 - 1.6, vertical2 = G4.chance(0.5);
      for (let i = -1; i <= 1; i++) {
        const h2 = G4.range(6, 14), x = vertical2 ? mx + i * (sw + 1.8) : mx, z = vertical2 ? mz : mz + i * (sw + 1.8);
        G4.tower(x, z, vertical2 ? sw : S2 - 4, vertical2 ? S2 - 4 : sw, h2, G4.pick(G4.WALL));
      }
    } else if (kind === 3) {
      G4.quad(mx, mz, S2, S2, 0.06, 7518556);
      G4.quad(mx + 8, mz - 6, 14, 10, 0.1, 4708093);
      G4.use(mx + 8, mz - 6, 14, 10);
      G4.scatter("tree", 12, 2);
      G4.scatter("bush", 5, 2);
      G4.scatter("bench", 4, 2);
      G4.scatter("bin", 3, 2);
      for (let i = -2; i <= 2; i++) vb.top(mx - 8 + i * 0.01, mz + i * 4 - 4, 1.6, 3.6, 0.08, 15129794);
      G4.solid(mx - 10, mz + 8, 3, 3, 1.4, 13225684);
      vb.box(mx - 10, 1.4, mz + 8, 1.2, 2.6, 1.2, 16437836);
    } else if (kind === 4) {
      vb.top(mx, mz, S2, S2, 0.06, 5988198);
      const cw = 16, cd = 9, cz = mz + 4;
      for (const a of [-1, 1]) for (const b of [-1, 1]) G4.solid(mx + a * (cw / 2 - 0.5), cz + b * (cd / 2 - 0.5), 0.5, 0.5, 4.6, 15262936, { free: true });
      vb.box(mx, 4.6, cz, cw + 1, 0.5, cd + 1, 14837848);
      vb.box(mx, 5.1, cz, cw + 1.2, 0.2, cd + 1.2, 16052969);
      G4.use(mx, cz, cw, cd);
      for (const a of [-1, 1]) {
        G4.prop("pump", mx + a * 3.5, cz - 1.2, 0);
        G4.prop("pump", mx + a * 3.5, cz + 1.2, Math.PI);
      }
      G4.solid(mx, iz0 + 5, 18, 7, 3.6, 16052969);
      vb.box(mx, 3.6, iz0 + 5, 19, 0.4, 8, 14837848);
      vb.box(mx, 1.4, iz0 + 8.6, 12, 1.2, 0.1, 10217727);
      G4.prop("barrel", ix1 - 3, iz1 - 3);
      G4.prop("barrel", ix1 - 4.2, iz1 - 3.2);
      G4.scatter("cone", 4, 2);
      G4.prop("sign", ix0 + 2, iz1 - 2);
    } else {
      const h2 = 3;
      for (const s of [-1, 1]) {
        let x = ix0 + 3;
        while (x < ix1 - 7) {
          const w = Math.min(G4.range(6, 10), ix1 - x - 0.5), col = G4.pick(SHOP);
          G4.solid(x + w / 2, mz + s * 15.5, w - 0.3, 9, h2, col);
          vb.box(x + w / 2, 2.1, mz + s * (15.5 - 4.55 * 1), w - 0.2, 0.28, 0.5, 16777215);
          vb.box(x + w / 2, h2, mz + s * 15.5, w - 0.3 + 0.4, 0.3, 9.4, 16052969);
          x += w;
        }
      }
      G4.scatter("cone", 5, 2);
      G4.scatter("lamp", 2, 3);
    }
    const n = Math.round(4 * (kind === 3 ? 0.5 : 1));
    for (let i = 0; i < n; i++) {
      const t = G4.range(ix0 + 4, ix1 - 4), side = i & 3;
      const x = side === 0 ? t : side === 1 ? t : side === 2 ? ix0 - 1.7 : ix1 + 1.7, z = side === 0 ? iz0 - 1.7 : side === 1 ? iz1 + 1.7 : t;
      G4.prop(i % 3 ? "lamp" : "hydrant", x, z, side * 1.57);
    }
  }
  var SHOP;
  var init_city = __esm({
    "games/arcade/world/city.js"() {
      SHOP = [14837848, 16437836, 5748981, 6674074, 15764011];
    }
  });

  // games/arcade/world/rural.js
  function buildRural(G4, id) {
    const { ix0, iz0, ix1, iz1, vb, S: S2 } = G4;
    const mx = (ix0 + ix1) / 2, mz = (iz0 + iz1) / 2;
    if (id === "suburb") {
      const q = S2 / 4;
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const x = mx + a * q * 1.05, z = mz + b * q * 1.05;
        vb.top(x, z, S2 / 2 - 2, S2 / 2 - 2, 0.06, 8375144);
        if (G4.chance(0.9)) {
          const w = G4.range(8, 11), d = G4.range(6.5, 8.5), h2 = G4.range(3, 4);
          G4.solid(x, z, w, d, h2, G4.pick(G4.WALL));
          vb.box(x, h2, z, w + 0.9, 0.55, d + 0.9, G4.pick(ROOFS));
          vb.box(x + w * 0.15, h2 + 0.55, z, w * 0.55, 1.4, d * 0.6, G4.pick(G4.WALL));
          vb.box(x + w / 4, h2, z, 0.9, 2.4, 0.9, 10134944);
          vb.box(x, 0, z - d / 2 - 0.02, 1.2, 2.1, 0.1, 8014378);
          for (const s of [-1, 1]) vb.box(x + s * w / 4, 1.4, z - d / 2 - 0.03, 1.4, 1.1, 0.08, 10217727);
          if (G4.chance(0.4)) {
            vb.top(x + 7 * -a * 0.3, z + 7 * b * 0.5, 6, 4, 0.1, 4708093);
            G4.use(x - a * 2, z + b * 4, 6, 4);
          }
        }
        G4.prop("fence", x - 4, z + b * 8.6, 0);
        G4.prop("fence", x + 0, z + b * 8.6, 0);
        G4.prop("fence", x + 4, z + b * 8.6, 0);
        G4.prop("tree", x + a * 8, z - b * 8);
        G4.prop("mailbox", x - a * 8, z + b * 9);
      }
      G4.scatter("bush", 4, 2);
      G4.scatter("lamp", 2, 3);
      return;
    }
    if (id === "country") {
      const farm = G4.chance(0.4), crops = G4.chance(0.6);
      if (crops) for (let i = 0; i < 5; i++) vb.top(mx, iz0 + 4 + i * 8.5, S2, 4.2, 0.08, i & 1 ? 14727498 : 9228122);
      if (farm) {
        G4.solid(mx - 8, mz - 6, 16, 11, 5, BARN);
        vb.gable(mx - 8, 5, mz - 6, 17, 3, 12, 16052969, { hex2: 14274488 });
        vb.box(mx - 8, 0, mz - 0.4, 6, 3.6, 0.1, 16052969);
        G4.solid(mx + 10, mz - 8, 3.4, 3.4, 11, 14274756);
        vb.box(mx + 10, 11, mz - 8, 3.8, 1, 3.8, 10134944);
        for (let i = 0; i < 4; i++) G4.prop("hay", G4.range(mx - 6, mx + 14), G4.range(mz + 6, iz1 - 3));
        for (let i = 0; i < 3; i++) G4.data.animals.push({ x: G4.range(ix0 + 4, ix1 - 4), z: G4.range(mz + 4, iz1 - 3), kind: "cow" });
      } else if (G4.chance(0.3)) {
        G4.solid(mx, mz, 3, 3, 12, 16052969);
        vb.box(mx, 12, mz, 0.8, 0.8, 1.6, 2303018);
        vb.box(mx, 12.2, mz - 1.2, 11, 0.6, 0.2, 14837848);
        vb.box(mx, 12.2, mz - 1.2, 0.6, 11, 0.2, 14837848);
      }
      G4.scatter("tree", 9, 2);
      G4.scatter("bush", 4, 2);
      G4.scatter("rock", 2, 2);
      if (G4.chance(0.4)) for (let i = 0; i < 3; i++) G4.data.animals.push({ x: G4.range(ix0, ix1), z: G4.range(iz0, iz1), kind: "sheep" });
      return;
    }
    if (id === "desert") {
      const r = G4.rnd();
      if (r < 0.28) {
        for (let i = 0; i < 3; i++) G4.prop("boulder", ix0 + 8 + i * 15, mz + (i - 1) * 6);
      } else if (r < 0.42) {
        vb.top(mx, mz, S2, 12, 0.07, 4869973);
        for (let x = ix0 + 2; x < ix1 - 4; x += 6) vb.top(x + 1.5, mz, 3, 0.4, 0.11, 16052969);
        G4.use(mx, mz, S2, 12);
        G4.solid(ix0 + 8, iz0 + 6, 14, 9, 5, 10134944);
        vb.gable(ix0 + 8, 5, iz0 + 6, 15, 2, 9, 14837848);
        G4.prop("barrel", ix1 - 4, iz0 + 5);
        G4.prop("barrel", ix1 - 5.2, iz0 + 5.4);
      } else if (r < 0.54) {
        vb.top(mx, mz, 16, 12, 0.1, 4708093);
        G4.use(mx, mz, 16, 12);
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05;
          G4.prop("palm", mx + Math.cos(a) * 10, mz + Math.sin(a) * 8);
        }
      } else if (r < 0.66) {
        G4.solid(mx, mz, 2, 2, 14, 2303018);
        vb.box(mx, 14, mz, 5, 0.6, 1, 2303018);
        vb.box(mx + 2.4, 8, mz, 0.4, 6, 0.4, 14837848);
        for (let i = 0; i < 5; i++) G4.prop("barrel", mx + G4.range(-8, 8), mz + G4.range(6, 14));
      } else if (r < 0.78) {
        for (let i = 0; i < 4; i++) G4.solid(G4.range(ix0 + 6, ix1 - 6), G4.range(iz0 + 6, iz1 - 6), G4.range(6, 12), G4.range(5, 9), G4.range(4, 9), G4.pick([12159566, 12754024, 10778684]));
      }
      G4.scatter("cactus", 8, 2);
      G4.scatter("rock", 3, 2);
      G4.scatter("boulder", 1, 4);
      return;
    }
    if (G4.chance(0.35)) {
      G4.solid(mx, mz, 9, 7, 3.2, 10250810);
      vb.box(mx, 3.2, mz, 10, 0.7, 8, 16052969);
      vb.box(mx + 2.5, 3.2, mz, 1, 2.4, 1, 7039851);
      vb.box(mx, 0, mz - 3.55, 1.3, 2.1, 0.1, 4860949);
      G4.prop("snowman", mx + 8, mz + 4);
    }
    if (G4.chance(0.18)) {
      vb.top(mx + 6, mz + 8, 22, 14, 0.09, 13625844);
      G4.use(mx + 6, mz + 8, 22, 14);
    }
    G4.scatter("pine", 14, 2);
    G4.scatter("rock", 3, 2);
    G4.scatter("snowman", 1, 3);
  }
  var ROOFS, BARN;
  var init_rural = __esm({
    "games/arcade/world/rural.js"() {
      ROOFS = [11280157, 8014378, 3820122, 10172974];
      BARN = 14837848;
    }
  });

  // games/arcade/world/blocks.js
  function fringe(G4, id) {
    const { x0, z0, x1, z1 } = G4, cx = G4.cx, cz = G4.cz, R3 = G4.rnd;
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nb = G4.neighbor(cx + dx, cz + dz);
      if (!nb || nb === id || !(FRINGE[nb] || []).length) continue;
      for (let i = 0; i < 6; i++) {
        const t = R3(), d = 11 + R3() * 16;
        const x = dx ? dx < 0 ? x0 + d : x1 - d : x0 + 8 + t * (x1 - x0 - 16), z = dz ? dz < 0 ? z0 + d : z1 - d : z0 + 8 + t * (z1 - z0 - 16);
        if (R3() < (d - 11) / 18) continue;
        if (G4.free(x, z, 2)) G4.prop(FRINGE[nb][R3() * FRINGE[nb].length | 0], x, z, R3() * 6.28, 0.9 + R3() * 0.3);
      }
    }
  }
  function buildBlock(G4, id) {
    if (id === "city") buildCity(G4);
    else buildRural(G4, id);
    if (id !== "city") fringe(G4, id);
    if (id === "country") G4.deco(16);
    else if (id === "suburb") G4.deco(10);
    else if (id === "city") G4.deco(2);
  }
  var FRINGE;
  var init_blocks = __esm({
    "games/arcade/world/blocks.js"() {
      init_city();
      init_rural();
      FRINGE = { country: ["tree", "bush"], suburb: ["tree", "bush"], desert: ["cactus", "rock"], snow: ["pine", "pine", "rock"], city: [], port: [] };
    }
  });

  // games/arcade/world/props.js
  function propGeo(type) {
    let g = geos.get(type);
    if (!g) {
      const v = new VB();
      PROPS[type].make(v);
      g = v.geometry();
      g.userData.shared = true;
      geos.set(type, g);
    }
    return g;
  }
  var G2, G22, DG, BR, GREY, DK, RED, YEL, WH, OR, PROPS, geos;
  var init_props = __esm({
    "games/arcade/world/props.js"() {
      init_voxel();
      G2 = 6402395;
      G22 = 5024131;
      DG = 4164170;
      BR = 8014378;
      GREY = 10134944;
      DK = 3028544;
      RED = 14837848;
      YEL = 16437836;
      WH = 16052969;
      OR = 15764011;
      PROPS = {
        tree: { r: 0.65, top: 4, tough: 0.09, debris: [G2, DG, BR], make: (v) => {
          v.box(0, 0, 0, 0.5, 1.5, 0.5, BR);
          v.box(0, 1.4, 0, 2.3, 1.6, 2.3, G2);
          v.box(0, 2.9, 0, 1.5, 1.2, 1.5, DG);
        } },
        pine: { r: 0.6, top: 5.4, tough: 0.09, debris: [DG, 2976325, WH], make: (v) => {
          v.box(0, 0, 0, 0.4, 1, 0.4, BR);
          v.box(0, 0.9, 0, 2.2, 1.2, 2.2, 2976325);
          v.box(0, 2, 0, 1.6, 1.2, 1.6, DG);
          v.box(0, 3.1, 0, 1, 1.2, 1, 2976325);
          v.box(0, 4.2, 0, 0.5, 1, 0.5, WH);
          v.box(0, 3.95, 0, 1.1, 0.14, 1.1, WH);
        } },
        palm: { r: 0.4, top: 4.2, tough: 0.05, debris: [G22, 12159566], make: (v) => {
          v.box(0, 0, 0, 0.36, 3.2, 0.36, 12159566);
          v.box(0, 3.1, 0, 2.8, 0.18, 0.5, G22);
          v.box(0, 3.15, 0, 0.5, 0.18, 2.8, G22);
          v.box(0, 3.3, 0, 0.7, 0.4, 0.7, 8018480);
        } },
        cactus: { r: 0.45, top: 2.6, tough: 0.04, debris: [G22, DG], make: (v) => {
          v.box(0, 0, 0, 0.7, 2.4, 0.7, G22);
          v.box(-0.6, 1, 0, 0.5, 0.4, 0.4, G22);
          v.box(-0.8, 1, 0, 0.3, 1, 0.4, G22);
          v.box(0.6, 1.3, 0, 0.5, 0.4, 0.4, G22);
          v.box(0.78, 1.3, 0, 0.3, 0.8, 0.4, G22);
        } },
        lamp: { r: 0.3, top: 4.6, tough: 0.06, debris: [GREY, YEL], spark: true, make: (v) => {
          v.box(0, 0, 0, 0.2, 4.4, 0.2, DK);
          v.box(0.35, 4.3, 0, 1, 0.18, 0.3, DK);
          v.box(0.7, 4.14, 0, 0.4, 0.14, 0.3, YEL);
        } },
        fence: { r: 0.95, top: 1.1, tough: 0.02, debris: [WH, GREY], make: (v) => {
          v.box(0, 0.15, 0, 3, 0.2, 0.14, WH);
          v.box(0, 0.65, 0, 3, 0.2, 0.14, WH);
          for (const x of [-1.4, 0, 1.4]) v.box(x, 0, 0, 0.18, 1.1, 0.18, WH);
        } },
        cone: { r: 0.3, top: 0.7, tough: 0.01, debris: [OR, WH], make: (v) => {
          v.box(0, 0, 0, 0.6, 0.1, 0.6, DK);
          v.box(0, 0.1, 0, 0.4, 0.3, 0.4, OR);
          v.box(0, 0.4, 0, 0.22, 0.28, 0.22, OR);
          v.box(0, 0.3, 0, 0.42, 0.08, 0.42, WH);
        } },
        bin: { r: 0.4, top: 1, tough: 0.02, debris: [G22, GREY], make: (v) => {
          v.box(0, 0, 0, 0.7, 0.95, 0.7, G22);
          v.box(0, 0.95, 0, 0.8, 0.12, 0.8, DK);
        } },
        hydrant: { r: 0.3, top: 0.8, tough: 0.03, debris: [RED, GREY], make: (v) => {
          v.box(0, 0, 0, 0.4, 0.7, 0.4, RED);
          v.box(0, 0.7, 0, 0.5, 0.12, 0.5, RED);
          v.box(0, 0.4, 0, 0.7, 0.16, 0.2, RED);
        } },
        bench: { r: 0.85, top: 1, tough: 0.03, debris: [BR, DK], make: (v) => {
          v.box(0, 0.4, 0, 1.6, 0.1, 0.5, BR);
          v.box(0, 0.7, 0.22, 1.6, 0.4, 0.08, BR);
          for (const x of [-0.7, 0.7]) v.box(x, 0, 0, 0.1, 0.4, 0.45, DK);
        } },
        crate: { r: 0.6, top: 1.1, tough: 0.03, reward: 110, debris: [YEL, 12754024, 6674074], make: (v) => {
          v.box(0, 0, 0, 1.1, 1.1, 1.1, 12754024);
          v.box(0, 1.1, 0, 1.14, 0.06, 1.14, 6674074);
          for (const s of [-1, 1]) v.box(s * 0.56, 0.1, 0, 0.06, 0.9, 1.14, YEL);
        } },
        barrel: { r: 0.5, top: 1.1, tough: 0.02, explosive: 1, debris: [RED, DK, OR], make: (v) => {
          v.box(0, 0, 0, 0.85, 1.1, 0.85, RED);
          v.box(0, 0.4, 0, 0.9, 0.12, 0.9, DK);
          v.box(0, 0.8, 0, 0.9, 0.1, 0.9, DK);
          v.box(0, 1.1, 0, 0.5, 0.06, 0.5, YEL);
        } },
        pump: { r: 0.65, top: 1.8, tough: 0.04, explosive: 2.2, debris: [RED, WH, DK], make: (v) => {
          v.box(0, 0, 0, 0.9, 1.7, 0.6, RED);
          v.box(0, 1, 0.31, 0.6, 0.4, 0.04, 10217727);
          v.box(0, 1.7, 0, 1, 0.16, 0.7, WH);
          v.box(0.55, 0.7, 0, 0.1, 0.6, 0.12, DK);
        } },
        hay: { r: 1, top: 1.5, tough: 0.05, debris: [YEL, 12754024], make: (v) => {
          v.box(0, 0, 0, 1.9, 1.5, 1.9, 14727498);
          v.box(0, 0.5, 0, 1.96, 0.1, 1.96, 12159566);
          v.box(0, 1, 0, 1.96, 0.1, 1.96, 12159566);
        } },
        snowman: { r: 0.5, top: 1.9, tough: 0.03, debris: [WH, OR], make: (v) => {
          v.box(0, 0, 0, 1.1, 0.8, 1.1, WH);
          v.box(0, 0.8, 0, 0.8, 0.7, 0.8, WH);
          v.box(0, 1.5, 0, 0.55, 0.5, 0.55, WH);
          v.box(0, 1.65, -0.3, 0.14, 0.14, 0.3, OR);
          v.box(0, 2, 0, 0.6, 0.24, 0.6, DK);
        } },
        mailbox: { r: 0.25, top: 1.2, tough: 0.01, debris: [4877552, GREY], make: (v) => {
          v.box(0, 0, 0, 0.12, 1, 0.12, DK);
          v.box(0, 1, 0, 0.4, 0.28, 0.5, 4877552);
        } },
        sign: { r: 0.25, top: 3.2, tough: 0.04, debris: [4877552, GREY, WH], make: (v) => {
          v.box(0, 0, 0, 0.14, 2.6, 0.14, DK);
          v.box(0, 2, 0, 1, 1, 0.1, 4877552);
          v.box(0, 2.3, 0.06, 0.6, 0.3, 0.04, WH);
        } },
        bush: { r: 0.7, top: 1.2, tough: 0.04, debris: [G2, DG], make: (v) => {
          v.box(0, 0, 0, 1.4, 1, 1.4, G2);
          v.box(0, 0.8, 0, 0.9, 0.5, 0.9, DG);
        } },
        rock: { r: 1.1, top: 1.6, solid: true, debris: [GREY], make: (v) => {
          v.box(0, 0, 0, 2, 1.2, 1.7, 9080716);
          v.box(0.2, 1.1, 0, 1.2, 0.6, 1, 10133661);
        } },
        boulder: { r: 2.3, top: 3.4, solid: true, debris: [GREY], make: (v) => {
          v.box(0, 0, 0, 4.2, 2.2, 3.6, 8287596);
          v.box(0.3, 2, 0, 2.8, 1.4, 2.4, 9274233);
        } }
      };
      geos = /* @__PURE__ */ new Map();
    }
  });

  // games/arcade/world/port.js
  function buildPort(G4) {
    const { ix0, iz0, ix1, iz1, vb } = G4;
    const mx = (ix0 + ix1) / 2, mz = (iz0 + iz1) / 2;
    const kind = G4.rnd();
    if (kind < 0.55) {
      for (let row2 = 0; row2 < 3; row2++) for (let col = 0; col < 3; col++) {
        if (G4.chance(0.18)) continue;
        const x = ix0 + 5 + col * 15, z = iz0 + 6 + row2 * 14, lvl = 1 + (G4.rnd() * 3 | 0);
        for (let l = 0; l < lvl; l++) vb.box(x, l * 2.7, z, 12, 2.7, 3.2, G4.pick(CONT));
        G4.data.boxes.push({ x0: x - 6, z0: z - 1.6, x1: x + 6, z1: z + 1.6, top: lvl * 2.7 });
        G4.use(x, z, 12, 3.2);
      }
    } else if (kind < 0.8) {
      G4.solid(mx - 6, mz - 8, 28, 16, 8, 10134944);
      vb.box(mx - 6, 8, mz - 8, 29, 0.4, 17, 16052969);
      vb.box(mx - 6, 5, mz, 8, 3, 0.2, 14837848);
      for (const a of [-1, 1]) for (const b of [-1, 1]) G4.solid(mx + 12 + a * 5, mz + 12 + b * 6, 1.2, 1.2, 22, 15764011, { free: true });
      vb.box(mx + 12, 22, mz + 12, 14, 1.6, 2.4, 15764011);
      vb.box(mx + 12, 22, mz + 12 + 14, 2, 1.2, 28, 16437836);
    } else {
      for (let i = 0; i < 6; i++) G4.prop("barrel", G4.range(ix0 + 3, ix1 - 3), G4.range(iz0 + 3, iz1 - 3));
    }
    G4.scatter("crate", 3, 2);
    G4.scatter("cone", 3, 2);
    G4.scatter("lamp", 3, 3);
  }
  var CONT;
  var init_port = __esm({
    "games/arcade/world/port.js"() {
      CONT = [14837848, 5748981, 16437836, 6402395, 15764011, 7755718, 16052969];
    }
  });

  // games/arcade/world/gen.js
  function genCell(cx, cz, opts = {}) {
    const biome = biomeOf(cx, cz), id = biome.id;
    const x0 = cx * CELL, z0 = cz * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
    const rnd = rng(hash2(cx, cz, 777) * 4294967296);
    const vb = new VB();
    const inL = roadHalf(cx) + SIDEWALK, inR = roadHalf(cx + 1) + SIDEWALK, inT = roadHalf(cz) + SIDEWALK, inB = roadHalf(cz + 1) + SIDEWALK;
    const data = { cx, cz, x0, z0, x1, z1, biome, boxes: [], props: [], ramps: [], animals: [], eggSpot: null, vb, roads: [], rails: [] };
    const used = [];
    const G4 = {
      cx,
      cz,
      x0,
      z0,
      x1,
      z1,
      ix0: x0 + inL,
      iz0: z0 + inT,
      ix1: x1 - inR,
      iz1: z1 - inB,
      S: Math.min(CELL - inL - inR, CELL - inT - inB),
      vb,
      biome,
      rnd,
      data,
      WALL,
      GLASSC,
      pick: (a) => a[rnd() * a.length | 0],
      chance: (p) => rnd() < p,
      range: (a, b) => a + rnd() * (b - a),
      quad: (x, z, w, d, y, col) => vb.top(x, z, w, d, y, col),
      use(x, z, w, d) {
        used.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
      },
      free(x, z, r) {
        for (const u of used) if (x + r > u[0] && x - r < u[2] && z + r > u[1] && z - r < u[3]) return false;
        return true;
      },
      /** Bâtiment plein (collision) : boîte simple. */
      solid(x, z, w, d, h2, col, o) {
        vb.box(x, 0, z, w, h2, d, col);
        data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h2 });
        if (!o || !o.free) G4.use(x, z, w, d);
      },
      /** Immeuble : étages alternés mur / bandeau de fenêtres, retrait, toit à rebord blanc, antennes. */
      tower(x, z, w, d, h2, col) {
        const floors = Math.max(1, Math.round(h2 / 3.2)), fh = h2 / floors;
        for (let f = 0; f < floors; f++) {
          const t = f === floors - 1 && h2 > 12 ? 0.9 : 1, ww = w * t, dd = d * t;
          vb.box(x, f * fh, z, ww, fh, dd, col);
          if (f > 0 || h2 > 5) vb.box(x, f * fh + fh * 0.4, z, ww + 0.1, fh * 0.45, dd + 0.1, GLASSC);
        }
        vb.box(x, h2, z, w * 0.9 + 0.5, 0.35, d * 0.9 + 0.5, 16777215);
        const rw = w * 0.9, rd = d * 0.9;
        if (G4.chance(0.7)) vb.box(x + G4.range(-rw / 4, rw / 4), h2 + 0.35, z + G4.range(-rd / 4, rd / 4), 1.6, 1, 1.6, 10134944);
        if (G4.chance(0.45)) vb.box(x + G4.range(-rw / 3, rw / 3), h2 + 0.35, z + G4.range(-rd / 3, rd / 3), 1, 2.4, 1, 15764011);
        if (h2 > 22 && G4.chance(0.6)) vb.box(x, h2 + 0.35, z, 0.2, 5, 0.2, 14830411);
        data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h2 + 0.35 });
        G4.use(x, z, w, d);
      },
      prop(type, x, z, yaw = 0, scale = 1) {
        if (type !== "lamp" && type !== "hydrant" && (x < G4.ix0 - 0.8 || x > G4.ix1 + 0.8 || z < G4.iz0 - 0.8 || z > G4.iz1 + 0.8)) return;
        if (PROPS[type]) data.props.push({ type, key: "vb:" + type, x, z, yaw, scale, sc: scale });
      },
      scatter(type, n, margin = 1.5) {
        for (let i = 0; i < n; i++) {
          const x = G4.range(G4.ix0 + margin, G4.ix1 - margin), z = G4.range(G4.iz0 + margin, G4.iz1 - margin);
          if (G4.free(x, z, 1.5)) G4.prop(type, x, z, rnd() * 6.28, 0.9 + rnd() * 0.3);
        }
      },
      /** Camion tremplin : rampe à sens UNIQUE (on monte par le bas ; par le haut c'est un mur, voir world/iface.js), flancs pleins en forme de
       *  châssis de camion (roues comprises). (x, z) centre ; dir 0–3 = direction de montée (N, E, S, O). */
      ramp(x, z, dir, w, len, h2, col = 16437836) {
        const [dx, dz] = DIRS2[dir], along = Math.abs(dz) > 0;
        vb.wedge(x, 0, z, w, h2, len, col, { yaw: Math.atan2(dx, dz) });
        for (const s of [-1, 1]) {
          const ox = along ? x + s * (w / 2 + 0.25) : x, oz = along ? z : z + s * (w / 2 + 0.25), sw = along ? 0.5 : len, sd = along ? len : 0.5;
          vb.box(ox, 0.5, oz, sw, h2 - 0.5, sd, 14837848);
          vb.box(ox, 0.1, oz, sw, 0.5, sd, 2303018);
          for (const t of [-0.28, 0.28]) vb.box(along ? ox + s * 0.35 : ox + t * len, 0, along ? oz + t * len : oz + s * 0.35, along ? 0.6 : 1.5, 1.4, along ? 1.5 : 0.6, 1776416);
          data.boxes.push({ x0: ox - sw / 2, z0: oz - sd / 2, x1: ox + sw / 2, z1: oz + sd / 2, top: h2, roof: false, rampSide: true });
        }
        vb.box(x - dx * (len / 2 - 0.2), 0, z - dz * (len / 2 - 0.2), along ? w : 0.4, 0.5, along ? 0.4 : w, 16437836);
        data.ramps.push({ x, z, dx, dz, w, len, h: h2 });
        G4.use(x, z, Math.abs(dx) ? len + 2 : w + 2, Math.abs(dx) ? w + 2 : len + 2);
      },
      neighbor: (i, j) => biomeOf(i, j).id,
      /** Petites fleurs en blocs (aucun obstacle). */
      deco(n) {
        const FL = [14830411, 16437836, 13074416, 16052969];
        for (let i = 0; i < n; i++) {
          const x = G4.range(G4.ix0 + 2, G4.ix1 - 2), z = G4.range(G4.iz0 + 2, G4.iz1 - 2);
          if (!G4.free(x, z, 1.2)) continue;
          vb.box(x, 0, z, 0.16, 0.45, 0.16, 4164170);
          vb.box(x, 0.45, z, 0.5, 0.32, 0.5, FL[rnd() * 4 | 0]);
        }
      },
      wall(x, z, w, d, h2, col) {
        vb.box(x, 0, z, w, h2, d, col);
        data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h2 });
      }
    };
    const sea = id === "sea", gy = sea ? -0.35 : 0;
    const NB = {};
    const colOf = (i, j, from) => {
      const k = i * 7919 + j;
      if (NB[k] !== void 0) return NB[k];
      const b = biomeOf(i, j).id;
      return NB[k] = b === "sea" && !sea ? SAND : b === "sea" ? GROUND.sea : from === "sea" ? SAND : GROUND[b];
    };
    const lerpC = (a, b, t) => {
      const f = (n) => Math.round((a >> n & 255) * (1 - t) + (b >> n & 255) * t);
      return f(16) << 16 | f(8) << 8 | f(0);
    };
    const sm2 = (t) => t * t * (3 - 2 * t), edge = (u) => 0.5 * sm2(Math.max(0, Math.min(1, (Math.abs(u) - 0.1) / 0.4)));
    const N = 8, q = CELL / N;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      const u = (a + 0.5) / N - 0.5, v = (b + 0.5) / N - 0.5, su = u < 0 ? -1 : 1, sv = v < 0 ? -1 : 1, wu = edge(u);
      const c0 = colOf(cx, cz, null), cu = colOf(cx + su, cz, id), cv = colOf(cx, cz + sv, id), cd = colOf(cx + su, cz + sv, id);
      const col = lerpC(lerpC(c0, cu, wu), lerpC(cv, cd, wu), edge(v)), k = a + b + cx + cz & 1, f = k ? 1 : 0.972, c = (n) => Math.round((col >> n & 255) * f);
      vb.top(x0 + (a + 0.5) * q, z0 + (b + 0.5) * q, q + 0.02, q + 0.02, gy, c(16) << 16 | c(8) << 8 | c(0));
    }
    drawRoads(G4, sea);
    if (opts.egg) {
      data.eggSpot = { def: opts.egg, x: x0 + CELL / 2, z: z0 + CELL / 2 };
      opts.egg.build(G4, x0 + CELL / 2, z0 + CELL / 2);
      if (!sea) G4.scatter(id === "snow" ? "pine" : id === "desert" ? "cactus" : "tree", 4);
    } else if (id === "port") buildPort(G4);
    else if (id !== "sea") buildBlock(G4, id);
    return data;
  }
  function drawRoads(G4, sea) {
    const { cx, cz, x0, z0, x1, z1, vb, data } = G4, y = 0.05;
    const segV = hasV(cx, cz), segH = hasH(cx, cz);
    const city = G4.biome.id === "city" || G4.biome.id === "suburb" || G4.biome.id === "port";
    const road = (x, z, w, d, hw) => {
      if (sea) {
        vb.box(x, -0.3, z, w, 0.35, d, 7170666);
      } else vb.top(x, z, w, d, y, hw ? 7233881 : ROAD_COL);
    };
    const rails = (x, z, w, d) => {
      vb.box(x, 0, z, w, 0.9, d, 15262936);
      data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: 0.9 });
    };
    if (segV) {
      const hwy = isHw(cx), w = hwy ? HW_W : ROAD_W, X = x0;
      road(X, (z0 + z1) / 2, w, CELL, hwy);
      data.roads.push({ axis: "v", line: cx, z0, z1 });
      markV(G4, X, z0, z1, hwy, y, hasH(cx - 1, cz) || hasH(cx, cz), hasH(cx - 1, cz + 1) || hasH(cx, cz + 1), city);
      if (sea) {
        rails(X - w / 2 + 0.15, (z0 + z1) / 2, 0.3, CELL);
        rails(X + w / 2 - 0.15, (z0 + z1) / 2, 0.3, CELL);
      }
    }
    if (segH) {
      const hwy = isHw(cz), d = hwy ? HW_W : ROAD_W, Z = z0;
      road((x0 + x1) / 2, Z, CELL, d, hwy);
      data.roads.push({ axis: "h", line: cz, x0, x1 });
      markH(G4, Z, x0, x1, hwy, y, hasV(cx, cz - 1) || hasV(cx, cz), hasV(cx + 1, cz - 1) || hasV(cx + 1, cz), city);
      if (sea) {
        rails((x0 + x1) / 2, Z - d / 2 + 0.15, CELL, 0.3);
        rails((x0 + x1) / 2, Z + d / 2 - 0.15, CELL, 0.3);
      }
    }
    if (city && G4.biome.id !== "sea") {
      const sw = SIDEWALK;
      const iL = roadHalf(cx), iR = roadHalf(cx + 1), iT = roadHalf(cz), iB = roadHalf(cz + 1);
      const sc = G4.biome.id === "port" ? 12041404 : 15129794;
      if (hasV(cx, cz)) vb.box(x0 + iL + sw / 2, 0, (z0 + z1) / 2, sw, 0.14, CELL - iT - iB, sc);
      if (hasV(cx + 1, cz)) vb.box(x1 - iR - sw / 2, 0, (z0 + z1) / 2, sw, 0.14, CELL - iT - iB, sc);
      if (hasH(cx, cz)) vb.box((x0 + x1) / 2, 0, z0 + iT + sw / 2, CELL - iL - iR, 0.14, sw, sc);
      if (hasH(cx, cz + 1)) vb.box((x0 + x1) / 2, 0, z1 - iB - sw / 2, CELL - iL - iR, 0.14, sw, sc);
    }
  }
  function markV(G4, X, z0, z1, hwy, y, endA, endB, city) {
    const { vb } = G4, hw = (hwy ? HW_W : ROAD_W) / 2, m = y + 0.04, a = z0 + hw + 3, b = z1 - hw - 3;
    if (hwy) {
      vb.top(X - 0.3, (z0 + z1) / 2, 0.18, CELL, m, 16437836);
      vb.top(X + 0.3, (z0 + z1) / 2, 0.18, CELL, m, 16437836);
      for (const s of [-1, 1]) {
        vb.top(X + s * (hw - 0.6), (z0 + z1) / 2, 0.22, CELL, m, 16052969);
        for (let z = a; z < b; z += 7) vb.top(X + s * hw / 2, z + 1.5, 0.2, 3, m, 16052969);
      }
    } else for (let z = a; z < b; z += 6) vb.top(X, z + 1.5, 0.22, 3, m, 16052969);
    if (city && !hwy) {
      if (endA) zebraV(vb, X, z0 + hw + 2.2, hw, m);
      if (endB) zebraV(vb, X, z1 - hw - 2.2, hw, m);
    }
  }
  function markH(G4, Z, x0, x1, hwy, y, endA, endB, city) {
    const { vb } = G4, hw = (hwy ? HW_W : ROAD_W) / 2, m = y + 0.04, a = x0 + hw + 3, b = x1 - hw - 3;
    if (hwy) {
      vb.top((x0 + x1) / 2, Z - 0.3, CELL, 0.18, m, 16437836);
      vb.top((x0 + x1) / 2, Z + 0.3, CELL, 0.18, m, 16437836);
      for (const s of [-1, 1]) {
        vb.top((x0 + x1) / 2, Z + s * (hw - 0.6), CELL, 0.22, m, 16052969);
        for (let x = a; x < b; x += 7) vb.top(x + 1.5, Z + s * hw / 2, 3, 0.2, m, 16052969);
      }
    } else for (let x = a; x < b; x += 6) vb.top(x + 1.5, Z, 3, 0.22, m, 16052969);
    if (city && !hwy) {
      if (endA) zebraH(vb, x0 + hw + 2.2, Z, hw, m);
      if (endB) zebraH(vb, x1 - hw - 2.2, Z, hw, m);
    }
  }
  var DIRS2, WALL, GLASSC, SAND, zebraV, zebraH;
  var init_gen = __esm({
    "games/arcade/world/gen.js"() {
      init_voxel();
      init_noise();
      init_layout();
      init_blocks();
      init_props();
      init_port();
      DIRS2 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      WALL = [16052969, 15260085, 14205861, 13621468, 15120546, 12178370, 11125984, 14995326, 14274756];
      GLASSC = 7244448;
      SAND = 14930848;
      zebraV = (vb, X, z, hw, m) => {
        for (let i = -3; i <= 3; i++) vb.top(X + i * 1.55, z, 0.8, 2.2, m, 16052969);
      };
      zebraH = (vb, x, Z, hw, m) => {
        for (let i = -3; i <= 3; i++) vb.top(x, Z + i * 1.55, 2.2, 0.8, m, 16052969);
      };
    }
  });

  // games/arcade/world/pool.js
  function createPool(ctx2) {
    const THREE = ctx2.THREE, meshes = /* @__PURE__ */ new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const dirty = /* @__PURE__ */ new Set();
    const group = new THREE.Group();
    group.name = "arcade-pool";
    ctx2.scene.add(group);
    return {
      group,
      /** Déclare un modèle (clé, géométrie, matériau, capacité). */
      register(key5, geo, mat, cap = 260) {
        if (meshes.has(key5)) return;
        const im = new THREE.InstancedMesh(geo, mat, cap);
        im.count = 0;
        im.frustumCulled = false;
        im.castShadow = true;
        im.receiveShadow = true;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.add(im);
        meshes.set(key5, { im, cap, free: [], top: 0 });
      },
      has: (key5) => meshes.has(key5),
      /** Place une instance ; renvoie son emplacement (ou -1 si plein). */
      add(key5, x, y, z, yaw, sx, sy = sx, sz = sx) {
        const m = meshes.get(key5);
        if (!m) return -1;
        const i = m.free.length ? m.free.pop() : m.top < m.cap ? m.top++ : -1;
        if (i < 0) return -1;
        e.set(0, yaw, 0);
        q.setFromEuler(e);
        m.im.setMatrixAt(i, m4.compose(p3.set(x, y, z), q, s3.set(sx, sy, sz)));
        m.im.count = m.top;
        dirty.add(m);
        return i;
      },
      /** Masque / libère un emplacement. */
      remove(key5, i) {
        const m = meshes.get(key5);
        if (!m || i < 0) return;
        m.im.setMatrixAt(i, zero);
        m.free.push(i);
        dirty.add(m);
      },
      flush() {
        for (const m of dirty) m.im.instanceMatrix.needsUpdate = true;
        dirty.clear();
      },
      stats() {
        let n = 0, t = 0;
        for (const m of meshes.values()) {
          n += m.top - m.free.length;
          t++;
        }
        return { instances: n, models: t };
      },
      dispose() {
        ctx2.scene.remove(group);
      }
    };
  }
  var init_pool2 = __esm({
    "games/arcade/world/pool.js"() {
    }
  });

  // games/arcade/world/index.js
  function createWorld(ctx2, opts = {}) {
    const THREE = ctx2.THREE, mats3 = materials();
    const cells = /* @__PURE__ */ new Map();
    const pool = createPool(ctx2);
    for (const t of Object.keys(PROPS)) if (PROPS[t].make) pool.register("vb:" + t, propGeo(t), mats3.solid, 120);
    const density = () => ctx2.perf.tier.density;
    function* build(cx, cz) {
      const egg = opts.eggAt ? opts.eggAt(cx, cz) : null;
      const data = genCell(cx, cz, { egg });
      yield;
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(data.vb.geometry(), mats3.solid);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      data.vb = null;
      yield;
      const d = density();
      data.props = data.props.filter((p, i) => !(SOFT.has(p.type) && i * 0.618034 % 1 > d + 0.25));
      data.slots = [];
      for (const p of data.props) {
        p.def = PROPS[p.type];
        p.r = p.def.r * p.scale;
        p.slot = pool.add(p.key, p.x, 0, p.z, p.yaw, p.sc);
        if (p.slot < 0) p.dead = true;
      }
      data.group = g;
      cells.set(key4(cx, cz), data);
      if (opts.onCell) opts.onCell(cx, cz, data);
      return g;
    }
    const streamer = createStreamer(ctx2, {
      cell: CELL,
      build,
      place: false,
      loadRadius: opts.loadRadius || 150,
      backFactor: 0.95,
      unloadRadius: (opts.loadRadius || 150) * 1.5,
      maxQueue: 10,
      onUnload: (obj, cx, cz) => {
        const d = cells.get(key4(cx, cz));
        if (d) {
          if (opts.onCellFree) opts.onCellFree(cx, cz, d);
          for (const [k, i] of d.slots) pool.remove(k, i);
          for (const p of d.props) if (!p.dead) pool.remove(p.key, p.slot);
        }
        cells.delete(key4(cx, cz));
      }
    });
    const world2 = {
      streamer,
      cells,
      pool,
      update(x, z, fx = 0, fz = -1) {
        streamer.update(new THREE.Vector3(x, 0, z), new THREE.Vector3(fx, 0, fz));
        pool.flush();
      },
      cellOf: (x, z) => cells.get(key4(Math.floor(x / CELL), Math.floor(z / CELL))),
      loaded: (x, z) => cells.has(key4(Math.floor(x / CELL), Math.floor(z / CELL))),
      /** Appelle fn(kind, ref) pour chaque obstacle statique qui chevauche le disque (x, z, r) à la hauteur y.
       *  kind = 'box' (bâtiment, ref = {x0,z0,x1,z1,top}) ou 'prop' (ref = décor vivant). */
      queryStatic(x, z, r, y, fn) {
        const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL), d0 = Math.floor((z - r) / CELL), d1 = Math.floor((z + r) / CELL);
        for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++) {
          const c = cells.get(key4(i, j));
          if (!c) continue;
          for (const b of c.boxes) if (y < b.top - 0.35 && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) fn("box", b);
          for (const p of c.props) {
            if (p.dead || y > p.def.top - 0.2) continue;
            const dx = x - p.x, dz = z - p.z, rr = r + p.r;
            if (dx * dx + dz * dz < rr * rr) fn("prop", p, c);
          }
        }
      },
      /** Hauteur du sol à (x, z) pour un véhicule à la hauteur y : rampes et toits qu'il peut atteindre. */
      groundAt(x, z, y = 0) {
        const c = cells.get(key4(Math.floor(x / CELL), Math.floor(z / CELL)));
        if (!c) return 0;
        let h2 = 0;
        for (const r of c.ramps) {
          const px = x - r.x, pz = z - r.z, u = px * r.dx + pz * r.dz, v = px * r.dz - pz * r.dx;
          if (Math.abs(v) < r.w / 2 && u > -r.len / 2 && u < r.len / 2) h2 = Math.max(h2, r.h * (u + r.len / 2) / r.len);
        }
        for (const b of c.boxes) if (b.roof !== false && b.top <= y + 0.9 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h2 = Math.max(h2, b.top);
        return h2;
      },
      /** Un tremplin à moins de 7 m (x, z) ? (pour récompenser les sauts) */
      nearRamp(x, z) {
        if (opts.ramps && opts.ramps(x, z)) return true;
        for (let i = Math.floor((x - 7) / CELL); i <= Math.floor((x + 7) / CELL); i++) for (let j = Math.floor((z - 7) / CELL); j <= Math.floor((z + 7) / CELL); j++) {
          const c = cells.get(key4(i, j));
          if (c) {
            for (const r of c.ramps) if (Math.abs(x - r.x) < Math.abs(r.dx) * r.len / 2 + Math.abs(r.dz) * r.w / 2 + 7 && Math.abs(z - r.z) < Math.abs(r.dz) * r.len / 2 + Math.abs(r.dx) * r.w / 2 + 7) return true;
          }
        }
        return false;
      },
      smash(p) {
        if (p.dead) return;
        p.dead = true;
        pool.remove(p.key, p.slot);
      },
      /** Position et cap sur une route, dans l'anneau [minR, maxR] autour de (x, z) ; null si rien de chargé. */
      roadSpawn(x, z, minR, maxR, rnd = Math.random) {
        for (let t = 0; t < 10; t++) {
          const a = rnd() * 6.283, rr = minR + rnd() * (maxR - minR), px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
          const vert = rnd() < 0.5;
          if (vert) {
            for (const di of [0, 1, -1]) {
              const i = Math.round(px / CELL) + di, j = Math.floor(pz / CELL);
              if (hasV(i, j) && world2.loaded(i * CELL, pz)) return lane(rnd, "v", i, pz, rnd() < 0.5 ? 0 : 2);
            }
          } else {
            for (const dj of [0, 1, -1]) {
              const j = Math.round(pz / CELL) + dj, i = Math.floor(px / CELL);
              if (hasH(i, j) && world2.loaded(px, j * CELL)) return lane(rnd, "h", j, px, rnd() < 0.5 ? 1 : 3);
            }
          }
        }
        return null;
      },
      laneOffset: (line, rnd = Math.random) => isHw(line) ? rnd() < 0.5 ? 2.5 : 6.5 : 3,
      dispose() {
        streamer.dispose();
        pool.dispose();
      }
    };
    function lane(rnd, axis, line, along, dir) {
      const [dx, dz] = DIRS2[dir], off = world2.laneOffset(line, rnd), rx = -dz, rz = dx;
      const x = axis === "v" ? line * CELL + rx * off : along, z = axis === "v" ? along : line * CELL + rz * off;
      return { x, z, dir, axis, line, yaw: Math.atan2(-dx, -dz) };
    }
    return world2;
  }
  var key4, SOFT;
  var init_world = __esm({
    "games/arcade/world/index.js"() {
      init_render();
      init_voxel();
      init_layout();
      init_gen();
      init_props();
      init_pool2();
      key4 = (cx, cz) => cx * 100003 + cz;
      SOFT = /* @__PURE__ */ new Set(["tree", "pine", "palm", "cactus", "bush", "bin", "cone", "bench", "fence", "hydrant", "mailbox", "sign", "snowman"]);
    }
  });

  // common/fx/particles.js
  function makeHaloTexture(THREE, size = 32) {
    const d = new Uint8Array(size * size * 4), r = size / 2;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const u = Math.hypot(i + 0.5 - r, j + 0.5 - r) / r, a = u >= 1 ? 0 : Math.pow(1 - u, 1.6), k = (j * size + i) * 4;
      d[k] = d[k + 1] = d[k + 2] = 255;
      d[k + 3] = Math.round(a * 255);
    }
    const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  function makeFlameTexture(THREE, W3 = 48, H2 = 96) {
    const d = new Uint8Array(W3 * H2 * 4);
    const ramp = [[0, 1, 0.97, 0.7], [0.28, 1, 0.74, 0.18], [0.6, 0.98, 0.34, 0.07], [0.88, 0.62, 0.1, 0.03], [1, 0.2, 0.03, 0.02]];
    const col = (t2) => {
      for (let i = 1; i < ramp.length; i++) if (t2 <= ramp[i][0]) {
        const a = ramp[i - 1], b = ramp[i], k = (t2 - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
      }
      return ramp[ramp.length - 1].slice(1);
    };
    for (let j = 0; j < H2; j++) {
      const v = (j + 0.5) / H2;
      const half = Math.pow(1 - v, 0.85) * (0.12 + 0.88 * Math.sin(Math.min(1, v / 0.22) * Math.PI / 2)) * 0.5, c = 0.5 + 0.09 * Math.sin(v * 5.2) * v;
      for (let i = 0; i < W3; i++) {
        const x = (i + 0.5) / W3, e = Math.abs(x - c) / Math.max(1e-4, half);
        const a = e >= 1 ? 0 : Math.pow(1 - e * e, 1.15) * Math.min(1, (1 - v) * 3.2) * Math.min(1, v * 14 + 0.25);
        const rgb2 = col(Math.min(1, v * 0.95 + e * 0.5)), k = (j * W3 + i) * 4;
        d[k] = Math.round(rgb2[0] * 255);
        d[k + 1] = Math.round(rgb2[1] * 255);
        d[k + 2] = Math.round(rgb2[2] * 255);
        d[k + 3] = Math.round(a * 255);
      }
    }
    const t = new THREE.DataTexture(d, W3, H2, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  function makeBillboardMaterial(THREE, map, additive, fade, bottom) {
    return new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, uFade: { value: fade ? 1 : 0 }, uBottom: { value: bottom ? 1 : 0 } },
      vertexShader: BILL_VERT,
      fragmentShader: BILL_FRAG,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
  }
  function createParticleSet(THREE, o) {
    const N = o.max, bill = !!o.billboard, g = o.gravity ?? 0, bounce = o.bounce ?? 0.3, drag = o.drag ?? 0, lick = !!o.lick, mats3 = o.mats || null;
    const mesh = new THREE.InstancedMesh(o.geometry, o.material, N);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    let alphaAttr = null;
    if (bill) {
      alphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
      alphaAttr.setUsage(THREE.DynamicDrawUsage);
      o.geometry.setAttribute("aAlpha", alphaAttr);
    }
    mesh.count = 0;
    const F = () => new Float32Array(N);
    const x = F(), y = F(), z = F(), vx = F(), vy = F(), vz = F(), age = F(), life = F(), s0 = F(), grow = F(), r = F(), gr = F(), b = F(), a0 = F(), ay = F(), ax = F(), sy = F(), sx = F(), asp = F();
    const on = new Uint8Array(N), still = new Uint8Array(N), own = new Int8Array(N);
    let ptr = 0, cap = N, live = 0;
    const set = {
      mesh,
      get live() {
        return live;
      },
      get cap() {
        return cap;
      },
      setCap(n) {
        cap = Math.max(1, Math.min(N, n | 0));
        if (ptr >= cap) ptr = 0;
      },
      /** opt : { alpha, grow, aspect (largeur/hauteur), own (emplacement porteur : x,y,z deviennent locaux) } */
      spawn(px, py, pz, ux, uy, uz, size, lifeS, cr, cg, cb, opt) {
        const i = ptr;
        ptr = (ptr + 1) % cap;
        if (!on[i]) live++;
        on[i] = 1;
        still[i] = 0;
        x[i] = px;
        y[i] = py;
        z[i] = pz;
        vx[i] = ux;
        vy[i] = uy;
        vz[i] = uz;
        s0[i] = size;
        age[i] = 0;
        life[i] = lifeS;
        r[i] = cr;
        gr[i] = cg;
        b[i] = cb;
        a0[i] = opt && opt.alpha !== void 0 ? opt.alpha : 1;
        grow[i] = opt && opt.grow || 0;
        asp[i] = opt && opt.aspect || 1;
        own[i] = opt && opt.own !== void 0 ? opt.own : -1;
        ay[i] = Math.random() * 6.283;
        ax[i] = Math.random() * 6.283;
        sy[i] = o.tumble ? (Math.random() - 0.5) * 14 : 0;
        sx[i] = o.tumble ? (Math.random() - 0.5) * 14 : 0;
        return i;
      },
      update(dt, ground) {
        for (let i = 0; i < N; i++) {
          if (!on[i]) continue;
          age[i] += dt;
          if (age[i] >= life[i]) {
            on[i] = 0;
            live--;
            continue;
          }
          if (still[i]) continue;
          if (own[i] >= 0) {
            x[i] += (vx[i] + Math.cos(age[i] * 9 + ay[i]) * 0.35) * dt;
            y[i] += vy[i] * dt;
            z[i] += vz[i] * dt;
            continue;
          }
          vy[i] -= g * dt;
          if (drag) {
            const k = Math.max(0, 1 - drag * dt);
            vx[i] *= k;
            vy[i] *= k;
            vz[i] *= k;
          }
          x[i] += vx[i] * dt;
          y[i] += vy[i] * dt;
          z[i] += vz[i] * dt;
          ay[i] += sy[i] * dt;
          ax[i] += sx[i] * dt;
          if (g > 0 && ground) {
            const h2 = ground(x[i], z[i]) + s0[i] * 0.45;
            if (y[i] < h2) {
              y[i] = h2;
              if (vy[i] < -1.2) {
                vy[i] = -vy[i] * bounce;
                vx[i] *= 0.6;
                vz[i] *= 0.6;
                sy[i] *= 0.5;
                sx[i] *= 0.5;
              } else {
                vx[i] = vy[i] = vz[i] = 0;
                still[i] = 1;
                sy[i] = sx[i] = 0;
              }
            }
          }
        }
      },
      flush() {
        const m = mesh.instanceMatrix.array, c = mesh.instanceColor.array;
        let n = 0;
        for (let i = 0; i < N; i++) {
          if (!on[i]) continue;
          const u = age[i] / life[i], o4 = n * 16;
          let px = x[i], py = y[i], pz = z[i];
          if (own[i] >= 0 && mats3) {
            const M = own[i] * 16;
            px = mats3[M] * x[i] + mats3[M + 4] * y[i] + mats3[M + 8] * z[i] + mats3[M + 12];
            py = mats3[M + 1] * x[i] + mats3[M + 5] * y[i] + mats3[M + 9] * z[i] + mats3[M + 13];
            pz = mats3[M + 2] * x[i] + mats3[M + 6] * y[i] + mats3[M + 10] * z[i] + mats3[M + 14];
          }
          if (bill) {
            let s, al = a0[i];
            if (lick) {
              s = s0[i] * Math.max(1e-3, Math.sin(Math.PI * Math.pow(u, 0.62)));
              al *= (0.78 + 0.22 * Math.sin(age[i] * 41 + ay[i])) * (u > 0.75 ? (1 - u) / 0.25 : 1);
            } else {
              s = Math.max(0.01, s0[i] * (1 + grow[i] * age[i]));
              al *= u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88;
            }
            alphaAttr.array[n] = al;
            m[o4] = s * asp[i];
            m[o4 + 1] = 0;
            m[o4 + 2] = 0;
            m[o4 + 4] = 0;
            m[o4 + 5] = s;
            m[o4 + 6] = 0;
            m[o4 + 8] = 0;
            m[o4 + 9] = 0;
            m[o4 + 10] = s;
          } else {
            const s = s0[i] * (u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1);
            const ca = Math.cos(ay[i]), sa = Math.sin(ay[i]), cb = Math.cos(ax[i]), sb = Math.sin(ax[i]);
            m[o4] = ca * s;
            m[o4 + 1] = 0;
            m[o4 + 2] = -sa * s;
            m[o4 + 4] = sa * sb * s;
            m[o4 + 5] = cb * s;
            m[o4 + 6] = ca * sb * s;
            m[o4 + 8] = sa * cb * s;
            m[o4 + 9] = -sb * s;
            m[o4 + 10] = ca * cb * s;
          }
          m[o4 + 3] = 0;
          m[o4 + 7] = 0;
          m[o4 + 11] = 0;
          m[o4 + 12] = px;
          m[o4 + 13] = py;
          m[o4 + 14] = pz;
          m[o4 + 15] = 1;
          c[n * 3] = r[i];
          c[n * 3 + 1] = gr[i];
          c[n * 3 + 2] = b[i];
          n++;
        }
        mesh.count = n;
        if (n) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
          if (alphaAttr) alphaAttr.needsUpdate = true;
        }
      },
      shift(dx, dz) {
        for (let i = 0; i < N; i++) if (on[i] && own[i] < 0) {
          x[i] -= dx;
          z[i] -= dz;
        }
      },
      clear() {
        on.fill(0);
        live = 0;
        mesh.count = 0;
      },
      dispose() {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    };
    return set;
  }
  var BILL_VERT, BILL_FRAG;
  var init_particles = __esm({
    "common/fx/particles.js"() {
      BILL_VERT = `
attribute float aAlpha;
varying vec2 vUv; varying vec3 vCol; varying float vA;
uniform float uFade; uniform float uBottom;
void main() {
  vUv = uv;
  #ifdef USE_INSTANCING_COLOR
    vCol = instanceColor;
  #else
    vCol = vec3(1.0);
  #endif
  vec4 mv = viewMatrix * modelMatrix * (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0));
  vec2 sc = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
  vec2 p = position.xy; if (uBottom > 0.5) p.y += 0.5;           // flammes : pos\xE9es par le bas
  mv.xy += p * sc;
  vA = aAlpha * (uFade > 0.5 ? smoothstep(3.0, 6.5, -mv.z) : 1.0);  // fum\xE9e : invisible \xE0 moins de 3 m de la cam\xE9ra
  gl_Position = projectionMatrix * mv;
}`;
      BILL_FRAG = `
#include <common>
uniform sampler2D map;
varying vec2 vUv; varying vec3 vCol; varying float vA;
void main() {
  vec4 t = texture2D(map, vUv);
  float a = t.a * vA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(t.rgb * vCol, a);
  #include <encodings_fragment>
}`;
    }
  });

  // common/fx/index.js
  function createFx(ctx2) {
    const known = instances.get(ctx2);
    if (known) return known;
    const THREE = ctx2.THREE;
    const tc2 = new THREE.Color();
    const lin = (hex3, out) => {
      tc2.set(hex3).convertSRGBToLinear();
      out[0] = tc2.r;
      out[1] = tc2.g;
      out[2] = tc2.b;
      return out;
    };
    const tmp = [0, 0, 0], tmp2 = [0, 0, 0], rnd = Math.random;
    const tier = () => ctx2.perf && ctx2.perf.tier && ctx2.perf.tier.particles || 1;
    const group = new THREE.Group();
    group.name = "fx";
    ctx2.scene.add(group);
    const halo = makeHaloTexture(THREE), flameTex = makeFlameTexture(THREE);
    const mats3 = new Float32Array(16 * SLOTS);
    const cubes = createParticleSet(THREE, { geometry: new THREE.BoxGeometry(1, 1, 1), material: new THREE.MeshBasicMaterial(), max: 520, gravity: 22, bounce: 0.35, tumble: true });
    const shards = createParticleSet(THREE, { geometry: new THREE.TetrahedronGeometry(0.7), material: new THREE.MeshBasicMaterial(), max: 320, gravity: 20, bounce: 0.3, tumble: true });
    const flames = createParticleSet(THREE, { geometry: new THREE.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE, flameTex, false, false, true), max: 320, billboard: true, lick: true, mats: mats3 });
    const glows = createParticleSet(THREE, { geometry: new THREE.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE, halo, true, false, false), max: 160, billboard: true, mats: mats3 });
    const smokeSet = createParticleSet(THREE, { geometry: new THREE.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE, halo, false, true, false), max: 100, billboard: true });
    const sets = [cubes, shards, flames, glows, smokeSet];
    const caps = [520, 320, 320, 160, 100];
    sets.forEach((s, i) => {
      s.mesh.renderOrder = i < 2 ? 2 : 3;
      group.add(s.mesh);
    });
    const flat = (geo, opacity, max) => {
      const mat = new THREE.MeshBasicMaterial({ color: color(920844), transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const m = new THREE.InstancedMesh(geo, mat, max);
      m.frustumCulled = false;
      m.count = 0;
      m.renderOrder = 1;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(m);
      return { m, max, n: 0, ptr: 0 };
    };
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    const disc = new THREE.CircleGeometry(0.5, 14);
    disc.rotateX(-Math.PI / 2);
    const marks = flat(quad, 0.5, 220), scorches = flat(disc, 0.55, 40);
    const mm = new THREE.Matrix4(), mq = new THREE.Quaternion(), mp = new THREE.Vector3(), ms = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    function stamp(set, x, y, z, yaw, sx, sz) {
      const i = set.ptr;
      set.ptr = (set.ptr + 1) % set.max;
      if (set.n < set.max) set.n++;
      mq.setFromAxisAngle(up, yaw);
      mm.compose(mp.set(x, y, z), mq, ms.set(sx, 1, sz));
      set.m.setMatrixAt(i, mm);
      set.m.count = set.n;
      set.m.instanceMatrix.needsUpdate = true;
    }
    const emitters = [];
    let interior = false, now = 0, lastExplicit = -9, lastAuto;
    const fx = {
      group,
      halo,
      /** Hauteur du sol pour les débris : le jeu peut la remplacer (fx.ground = (x, z) => …). */
      ground: (x, z) => 0,
      stats: { get live() {
        return cubes.live + shards.live + flames.live + glows.live + smokeSet.live;
      } },
      /** À appeler une fois par pas de simulation (dt = 1/60). */
      update(dt) {
        now += dt;
        lastExplicit = now;
        fx._step(dt);
      },
      /** Utilisé par les véhicules : n'avance les effets que si le jeu ne l'a pas fait lui-même depuis un moment. */
      autoUpdate(dt) {
        const st = ctx2.time ? ctx2.time.now : void 0;
        if (st !== void 0 && st === lastAuto) return;
        lastAuto = st;
        if (now - lastExplicit > 0.12) {
          now += dt;
          fx._step(dt);
        }
      },
      _step(dt) {
        const k = tier();
        sets.forEach((s, i) => s.setCap(caps[i] * k));
        for (let i = emitters.length - 1; i >= 0; i--) {
          const e = emitters[i];
          if (!e.on) {
            emitters.splice(i, 1);
            continue;
          }
          if (!e.obj.parent && !e.obj.isScene) {
            if ((e.lost += dt) > 0.5) {
              e.on = false;
              emitters.splice(i, 1);
              continue;
            }
          } else e.lost = 0;
          e.obj.updateWorldMatrix(true, false);
          e.obj.matrixWorld.toArray(mats3, e.slot * 16);
          fx._emit(e, dt, k);
        }
        const g = (x, z) => fx.ground(x, z);
        cubes.update(dt, g);
        shards.update(dt, g);
        flames.update(dt);
        glows.update(dt);
        smokeSet.update(dt);
        for (const s of sets) s.flush();
      },
      /** Langues de feu sur l'emplacement du capot : variées en taille, légèrement teintées, piquées de braises. */
      _emit(e, dt, k) {
        e.acc += dt * 20 * e.size * k;
        while (e.acc >= 1) {
          e.acc -= 1;
          const big = rnd() < 0.35, h2 = e.size * (big ? 0.85 + rnd() * 0.5 : 0.45 + rnd() * 0.4);
          const warm = 0.88 + rnd() * 0.12;
          flames.spawn(e.off.x + (rnd() - 0.5) * e.ext[0], e.off.y, e.off.z + (rnd() - 0.5) * e.ext[1], (rnd() - 0.5) * 0.5, 0.5 + rnd() * 0.6, (rnd() - 0.5) * 0.3, h2, 0.34 + rnd() * 0.3, 1, warm, warm * 0.85, { aspect: 0.46 + rnd() * 0.18, own: e.slot, alpha: big ? 0.95 : 0.85 });
        }
        e.glow -= dt;
        if (e.glow <= 0) {
          e.glow = 0.18;
          lin(16734740, tmp);
          glows.spawn(e.off.x, e.off.y + 0.08 * e.size, e.off.z, 0, 0, 0, 0.9 * e.size, 0.4, tmp[0], tmp[1], tmp[2], { alpha: 0.24, own: e.slot });
        }
        e.ember -= dt;
        if (e.ember <= 0) {
          e.ember = 0.22 / Math.max(0.4, k);
          lin(16757575, tmp);
          glows.spawn(e.off.x + (rnd() - 0.5) * e.ext[0], e.off.y + 0.15, e.off.z + (rnd() - 0.5) * e.ext[1], (rnd() - 0.5) * 0.9, 1.2 + rnd() * 1.4, (rnd() - 0.5) * 0.9, 0.07, 0.8 + rnd() * 0.5, tmp[0], tmp[1], tmp[2], { alpha: 0.9, own: e.slot });
        }
      },
      /** Explosion : éclair bref de taille fixe, langues de feu qui jaillissent, éclats ; jamais de boule qui gonfle.
       *  opts.style : 'normal' (éclats) ou 'cubes' (Arcade : cubes orange/jaunes puis noirs). */
      explosion(p, power = 1, opts) {
        const style = opts && opts.style || "normal", pw = Math.max(0.6, power), k = tier();
        const px = p.x, py = p.y + 0.5, pz = p.z;
        lin(16769712, tmp);
        glows.spawn(px, py + 0.4, pz, 0, 0, 0, 2.4 * pw, 0.1, tmp[0], tmp[1], tmp[2], { alpha: 0.85 });
        const nt = Math.ceil(16 * pw * k);
        for (let i = 0; i < nt; i++) {
          const a = rnd() * 6.283, sp = 1.5 + rnd() * 4 * Math.sqrt(pw), warm = 0.85 + rnd() * 0.15;
          flames.spawn(px + Math.cos(a) * rnd() * 0.9, py + rnd() * 0.6, pz + Math.sin(a) * rnd() * 0.9, Math.cos(a) * sp, 2.5 + rnd() * 5, Math.sin(a) * sp, (1.3 + rnd() * 1.6) * pw, 0.5 + rnd() * 0.5, 1, warm, warm * 0.85, { aspect: 0.5 + rnd() * 0.15, alpha: 0.95 });
        }
        if (style === "cubes") {
          const n = Math.ceil(46 * pw * k);
          for (let i = 0; i < n; i++) {
            const dark = i % 4 === 3;
            lin(dark ? BLACK : CUBE_FIRE[i % 3], tmp);
            const a = rnd() * 6.283, sp = 3 + rnd() * 11 * Math.sqrt(pw);
            cubes.spawn(px + (rnd() - 0.5), py + (rnd() - 0.3), pz + (rnd() - 0.5), Math.cos(a) * sp, 4 + rnd() * 12, Math.sin(a) * sp, 0.25 + rnd() * 0.5, (dark ? 1.6 : 0.9) + rnd() * 0.7, tmp[0], tmp[1], tmp[2]);
          }
        } else {
          const n = Math.ceil(30 * pw * k);
          for (let i = 0; i < n; i++) {
            lin(i % 5 === 4 ? BLACK : FIRE[i % 4], tmp);
            const a = rnd() * 6.283, sp = 3 + rnd() * 12 * Math.sqrt(pw);
            shards.spawn(px + (rnd() - 0.5), py + rnd() - 0.3, pz + (rnd() - 0.5), Math.cos(a) * sp, 3 + rnd() * 12, Math.sin(a) * sp, 0.16 + rnd() * 0.4, 0.8 + rnd() * 0.7, tmp[0], tmp[1], tmp[2]);
          }
        }
        fx.sparks(p, null, Math.ceil(12 * pw));
        fx.scorch(px, pz, 2.4 * Math.min(pw, 1.8));
      },
      /** Flash de bouche d'une arme : éclair bref de taille fixe + langue de feu vers l'avant (dir = direction du tir, unitaire). */
      muzzleFlash(p, dir, size = 1) {
        lin(16773296, tmp);
        glows.spawn(p.x, p.y, p.z, 0, 0, 0, 0.9 * size, 0.05, tmp[0], tmp[1], tmp[2], { alpha: 0.9 });
        flames.spawn(p.x + dir.x * 0.25 * size, p.y + dir.y * 0.25 * size, p.z + dir.z * 0.25 * size, dir.x * 5, dir.y * 5 + 0.5, dir.z * 5, 0.55 * size, 0.07 + rnd() * 0.04, 1, 0.9, 0.7, { aspect: 0.55, alpha: 0.95 });
      },
      /** Une flamme libre (traînée de roquette) : taille, vitesse initiale (opt.). */
      flameBit(p, size = 0.4, vx = 0, vy = 0, vz = 0) {
        const warm = 0.85 + rnd() * 0.15;
        flames.spawn(p.x, p.y, p.z, vx, vy + 0.4, vz, size, 0.16 + rnd() * 0.1, 1, warm, warm * 0.8, { aspect: 0.5, alpha: 0.95 });
      },
      /** Étincelles vives ; normal = direction d'éjection privilégiée (optionnelle). */
      sparks(p, normal, n = 8) {
        n = Math.ceil(n * tier());
        for (let i = 0; i < n; i++) {
          lin(i & 1 ? 16773800 : 16757575, tmp);
          const sp = 2 + rnd() * 8, a = rnd() * 6.283, nx = normal ? normal.x * sp : 0, nz = normal ? normal.z * sp : 0;
          cubes.spawn(p.x, p.y, p.z, nx + Math.cos(a) * 3, 1 + rnd() * 5, nz + Math.sin(a) * 3, 0.05 + rnd() * 0.06, 0.25 + rnd() * 0.3, tmp[0], tmp[1], tmp[2]);
        }
      },
      /** Débris : palette = couleurs d'écran (hex). opts.style 'cubes' (défaut) ou 'shards' ; opts.speed ; opts.size. */
      debris(p, palette, n = 12, opts) {
        const pal = palette && palette.length ? palette : [10132122], style = opts && opts.style || "cubes", sp0 = opts && opts.speed || 7, sz = opts && opts.size || 1;
        n = Math.ceil(n * tier());
        const set = style === "shards" ? shards : cubes;
        for (let i = 0; i < n; i++) {
          lin(pal[i % pal.length], tmp);
          const a = rnd() * 6.283, sp = sp0 * (0.4 + rnd() * 0.8);
          set.spawn(p.x, p.y, p.z, Math.cos(a) * sp, 2 + rnd() * sp * 0.8, Math.sin(a) * sp, (0.1 + rnd() * 0.22) * sz, 1.6 + rnd() * 1.4, tmp[0], tmp[1], tmp[2]);
        }
      },
      /** Flammes accrochées à un objet 3D (capot d'une voiture abîmée) : elles le suivent exactement.
       *  opts.extent = [largeur, profondeur] de la zone qui brûle (m). Renvoie { stop(), setSize(n) }. */
      flame(object3D, localOffset, size = 1, opts) {
        if (emitters.length >= SLOTS) {
          const old = emitters.shift();
          old.on = false;
        }
        const used = new Set(emitters.map((e2) => e2.slot));
        let slot = 0;
        while (used.has(slot)) slot++;
        const off2 = localOffset || { x: 0, y: 0, z: 0 };
        const e = { obj: object3D, off: { x: off2.x || 0, y: off2.y || 0, z: off2.z || 0 }, ext: opts && opts.extent || [0.9 * size, 0.7 * size], size, slot, acc: 0, glow: 0, ember: 0, lost: 0, on: true };
        emitters.push(e);
        return { stop() {
          e.on = false;
        }, setSize(n) {
          e.size = n;
        }, get active() {
          return e.on;
        } };
      },
      /** Mince filet de fumée (n'est plus utilisé par les flammes ni par l'explosion) : monte < 8 m, invisible près de la caméra, absent en vue intérieure. */
      smoke(p, size = 1, dark) {
        if (interior) return;
        lin(dark ? 3815477 : 9276036, tmp2);
        smokeSet.spawn(p.x + (rnd() - 0.5) * 0.3, p.y, p.z + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.6, 2.2 + rnd() * 1.2, (rnd() - 0.5) * 0.6, 0.55 * size, 1.5 + rnd() * 0.7, tmp2[0], tmp2[1], tmp2[2], { grow: 0.9, alpha: dark ? 0.5 : 0.4 });
      },
      /** Vue intérieure : plus aucune fumée (règle absolue). */
      setInteriorView(on) {
        interior = !!on;
        if (interior) smokeSet.clear();
      },
      tireMark(x, y, z, yaw, width = 0.3, length = 0.8) {
        stamp(marks, x, y + 0.03, z, yaw, width, length);
      },
      scorch(x, z, size = 2, y) {
        stamp(scorches, x, (y !== void 0 ? y : fx.ground(x, z)) + 0.04, z, rnd() * 6.283, size, size);
      },
      clear() {
        for (const s of sets) s.clear();
        for (const s of [marks, scorches]) {
          s.n = 0;
          s.ptr = 0;
          s.m.count = 0;
        }
        emitters.length = 0;
      },
      dispose() {
        off && off();
        for (const s of sets) s.dispose();
        for (const s of [marks, scorches]) {
          s.m.geometry.dispose();
          s.m.material.dispose();
          s.m.dispose();
        }
        halo.dispose();
        flameTex.dispose();
        ctx2.scene.remove(group);
        instances.delete(ctx2);
      }
    };
    const off = ctx2.events && ctx2.events.on ? ctx2.events.on("world:rebase", (p) => {
      for (const s of sets) s.shift(p.dx, p.dz);
      for (const s of [marks, scorches]) {
        const a = s.m.instanceMatrix.array;
        for (let i = 0; i < s.n; i++) {
          a[i * 16 + 12] -= p.dx;
          a[i * 16 + 14] -= p.dz;
        }
        s.m.instanceMatrix.needsUpdate = true;
      }
    }) : null;
    instances.set(ctx2, fx);
    return fx;
  }
  var instances, CUBE_FIRE, FIRE, BLACK, SLOTS;
  var init_fx = __esm({
    "common/fx/index.js"() {
      init_core();
      init_particles();
      instances = /* @__PURE__ */ new WeakMap();
      CUBE_FIRE = [16437836, 16751140, 14829082];
      FIRE = [16765514, 16747038, 14829082, 16773800];
      BLACK = 1710102;
      SLOTS = 8;
    }
  });

  // games/arcade/gfx/fx.js
  function createFx2(ctx2) {
    const m = createFx(ctx2), p = { x: 0, y: 0, z: 0 };
    const at = (x, y, z) => {
      p.x = x;
      p.y = y;
      p.z = z;
      return p;
    };
    return {
      module: m,
      debris(x, y, z, palette, count = 10, power = 1) {
        m.debris({ x, y, z }, palette, count, { style: "cubes", speed: 5 * power, size: 0.9 });
      },
      sparks(x, y, z, count = 6) {
        m.sparks({ x, y, z }, null, count);
      },
      explosion(x, y, z, power = 1) {
        m.explosion({ x, y, z }, power, { style: "cubes" });
      },
      smoke(x, y, z, size = 1) {
        m.smoke({ x, y, z }, size, true);
      },
      bullet(x, y, z, vx, vz, c = 16437836) {
        m.debris({ x, y, z }, [c], 1, { style: "cubes", speed: 0.2, size: 0.28 });
      },
      update(dt) {
        m.update(dt);
      },
      clear() {
        m.clear();
      },
      dispose() {
        m.dispose();
      }
    };
  }
  var init_fx2 = __esm({
    "games/arcade/gfx/fx.js"() {
      init_fx();
    }
  });

  // common/vehicles/catalog.js
  function lightBar(add, y, z, w = 0.9) {
    add(0, y, z, w + 0.1, 0.07, 0.3, TRIM, "", "fixed");
    add(-w / 4, y + 0.08, z, w / 2 - 0.02, 0.1, 0.24, 16722474, "siren_a", "lamp");
    add(w / 4, y + 0.08, z, w / 2 - 0.02, 0.1, 0.24, 2771711, "siren_b", "lamp");
  }
  var GLASS, TRIM, WHITE, REGULAR, REGULAR_IDS;
  var init_catalog = __esm({
    "common/vehicles/catalog.js"() {
      GLASS = 989992;
      TRIM = 1382170;
      WHITE = 15921900;
      REGULAR = {
        compact: {
          name: "Citadine",
          rarity: "common",
          kind: "car",
          color: 12597547,
          w: 1.8,
          sill: 0.32,
          wheelR: 0.34,
          track: 0.9,
          axles: [-1.2, 1.2],
          body: [[-1.96, 0.56], [-1.78, 0.72], [-1, 0.8], [-0.5, 0.84], [1.25, 0.84], [1.9, 0.76], [1.96, 0.5]],
          cabin: [[-0.5, 0.86], [0.02, 1.28], [0.95, 1.32], [1.45, 0.86]],
          cabW: 1.56,
          stats: { engine: 2, protection: 2, life: 2 },
          handling: { speed: 0.95, accel: 1, steer: 1.05, grip: 1, mass: 0.9 }
        },
        sedan: {
          name: "Berline",
          rarity: "common",
          kind: "car",
          color: 2719929,
          w: 1.84,
          sill: 0.32,
          wheelR: 0.35,
          track: 0.92,
          axles: [-1.4, 1.4],
          body: [[-2.1, 0.55], [-1.95, 0.72], [-1.3, 0.8], [-0.75, 0.86], [1.1, 0.86], [1.85, 0.8], [2.1, 0.68], [2.12, 0.5]],
          cabin: [[-0.7, 0.88], [-0.1, 1.3], [0.85, 1.33], [1.35, 0.88]],
          cabW: 1.6,
          stats: { engine: 3, protection: 2, life: 2 },
          handling: { speed: 1, accel: 1, steer: 1, grip: 1, mass: 1 }
        },
        taxi: {
          name: "Taxi",
          rarity: "common",
          kind: "car",
          color: 16098304,
          base: "sedan",
          stats: { engine: 3, protection: 2, life: 3 },
          extras(add, S2) {
            for (let i = 0; i < 12; i++) for (const s of [-1, 1]) add(s * (S2.w / 2 + 0.01), 0.62, -1.15 + i * 0.22, 0.04, 0.1, 0.2, i & 1 ? 1315860 : 16053486, "door_" + (s < 0 ? "l" : "r"), "fixed");
            add(0, 1.4, 0.35, 0.5, 0.05, 0.22, TRIM);
            add(0, 1.51, 0.35, 0.56, 0.17, 0.26, 16770186, "", "lamp");
          }
        },
        sport: {
          name: "Sportive",
          rarity: "rare",
          kind: "car",
          color: 14837848,
          w: 1.92,
          sill: 0.3,
          wheelR: 0.33,
          track: 0.93,
          axles: [-1.3, 1.3],
          body: [[-2.08, 0.5], [-1.9, 0.64], [-1.2, 0.7], [-0.7, 0.74], [1.2, 0.78], [1.9, 0.72], [1.98, 0.5]],
          cabin: [[-0.7, 0.76], [-0.1, 1.1], [0.7, 1.12], [1.3, 0.78]],
          cabW: 1.58,
          cabinScale: 1.6,
          stats: { engine: 5, protection: 1, life: 1 },
          handling: { speed: 1.18, accel: 1.25, steer: 1.12, grip: 1.15, mass: 0.85 },
          extras(add, S2) {
            add(0, 0.76, -1.3, 0.5, 0.06, 0.9, TRIM);
            add(0, 1.04, 1.84, 1.7, 0.05, 0.3, TRIM, "spoiler");
            for (const sx of [-1, 1]) add(sx * 0.7, 0.9, 1.82, 0.06, 0.26, 0.1, TRIM);
          }
        },
        suv: {
          name: "SUV",
          rarity: "rare",
          kind: "car",
          color: 2899536,
          w: 1.96,
          sill: 0.42,
          wheelR: 0.42,
          track: 0.99,
          axles: [-1.5, 1.5],
          body: [[-2.25, 0.72], [-2.12, 0.98], [-1.3, 1.04], [-0.75, 1.08], [2, 1.08], [2.2, 0.95], [2.24, 0.62]],
          cabin: [[-0.75, 1.1], [-0.25, 1.62], [1.95, 1.64], [2.08, 1.1]],
          cabW: 1.7,
          stats: { engine: 3, protection: 4, life: 4 },
          handling: { speed: 0.97, accel: 0.95, steer: 0.92, grip: 1, mass: 1.35 },
          extras(add, S2) {
            for (const sx of [-1, 1]) add(sx * 0.8, 1.7, 0.7, 0.05, 0.05, 2, TRIM);
          }
        },
        pickup: {
          name: "Pick-up",
          rarity: "common",
          kind: "car",
          color: 2600544,
          w: 1.9,
          sill: 0.34,
          wheelR: 0.4,
          track: 0.96,
          axles: [-1.55, 1.55],
          body: [[-2.36, 0.62], [-2.12, 0.78], [-1.2, 0.86], [-0.75, 0.88], [2.3, 0.88], [2.36, 0.62]],
          cabin: [[-0.95, 0.9], [-0.55, 1.42], [0.28, 1.46], [0.56, 0.9]],
          cabW: 1.64,
          stats: { engine: 3, protection: 3, life: 3 },
          handling: { speed: 0.96, accel: 0.95, steer: 0.95, grip: 0.95, mass: 1.3 },
          extras(add, S2) {
            add(0, 1, 1.5, 1.8, 0.3, 1.9, 2895668);
          }
        },
        van: {
          name: "Fourgonnette",
          rarity: "common",
          kind: "car",
          color: 15528177,
          w: 1.95,
          sill: 0.32,
          wheelR: 0.38,
          track: 0.97,
          axles: [-1.5, 1.5],
          hood: false,
          body: [[-2.28, 0.7], [-2.12, 1.3], [-1.72, 1.78], [2.15, 1.8], [2.25, 1.4], [2.25, 0.5]],
          cabin: [[-2, 1.22], [-1.72, 1.74], [-1.42, 1.74], [-1.46, 1.22]],
          cabW: 1.7,
          door: [-1.7, -0.7],
          stats: { engine: 2, protection: 2, life: 3 },
          handling: { speed: 0.88, accel: 0.8, steer: 0.9, grip: 0.9, mass: 1.5 },
          extras(add, S2) {
            for (const s of [-1, 1]) add(s * 1, 1.42, -0.2, 0.03, 0.42, 1, GLASS);
          }
        },
        ambulance: {
          name: "Ambulance",
          rarity: "rare",
          kind: "car",
          color: 16054007,
          base: "van",
          siren: true,
          stats: { engine: 3, protection: 3, life: 4 },
          extras(add, S2) {
            for (const sx of [-1, 1]) {
              add(sx * 1, 0.98, 0.15, 0.03, 0.2, 3.9, 14033691);
              add(sx * 1, 1.4, 1, 0.03, 0.46, 0.13, 14033691);
              add(sx * 1, 1.4, 1, 0.03, 0.13, 0.46, 14033691);
            }
            lightBar(add, 1.84, -1.1);
          }
        },
        truck: {
          eye: [-0.55, 2.25, -4.2],
          name: "Camion",
          rarity: "rare",
          kind: "car",
          color: 15105570,
          w: 2.3,
          sill: 0.55,
          wheelR: 0.5,
          track: 1,
          axles: [-3.6, 0.8, 2.6],
          hood: false,
          door: false,
          boxed: true,
          parts(add, S2) {
            add(0, 1.7, -4, 2.3, 2.1, 2.2, S2.hex, "", "paint");
            add(0, 2.3, -5.12, 2.1, 0.7, 0.06, GLASS, "glass");
            add(0, 2.2, 0.6, 2.5, 2.8, 6.4, 14474460, "", "fixed");
            add(0, 0.8, -0.2, 2.2, 0.4, 9.4, TRIM);
          },
          len: [-5.2, 4.2],
          lights: { hz: -5.16, tz: 4.24, y: 0.9, x: 0.8, w: 0.4 },
          stats: { engine: 2, protection: 4, life: 5 },
          handling: { speed: 0.78, accel: 0.55, steer: 0.7, grip: 0.8, mass: 3 }
        },
        bus: {
          eye: [-0.65, 2.3, -3.9],
          name: "Bus",
          rarity: "epic",
          kind: "car",
          color: 3108789,
          w: 2.4,
          sill: 0.55,
          wheelR: 0.5,
          track: 1.12,
          axles: [-3, 2.8],
          hood: false,
          door: false,
          boxed: true,
          parts(add, S2) {
            add(0, 1.75, 0, 2.4, 1.9, 9, S2.hex, "", "paint");
            add(0, 0.7, 0, 2.1, 0.5, 9, TRIM);
            add(0, 2.74, 0, 2.46, 0.14, 9.06, 15527921);
            add(0, 1.12, 0, 2.46, 0.12, 9.06, 15527921);
            for (const sx of [-1, 1]) {
              add(sx * 1.21, 2.1, 0.5, 0.04, 0.8, 7.6, GLASS, "glass");
              for (let i = 0; i < 6; i++) add(sx * 1.215, 2.1, -3.2 + i * 1.45, 0.06, 0.82, 0.12, S2.hex, "", "paint");
            }
            add(1.21, 1.7, -3.55, 0.04, 1.6, 1, 1777959);
            add(0, 2.15, -4.52, 2.1, 1, 0.05, GLASS, "glass");
            add(0, 2.62, -4.53, 1.5, 0.24, 0.05, 16757575, "", "lamp");
            add(0, 2.1, 4.52, 1.9, 0.7, 0.05, GLASS, "glass");
          },
          len: [-4.6, 4.6],
          lights: { hz: -4.6, tz: 4.6, y: 0.9, x: 0.9, w: 0.4 },
          stats: { engine: 1, protection: 5, life: 5 },
          handling: { speed: 0.72, accel: 0.5, steer: 0.62, grip: 0.8, mass: 4 }
        },
        police_patrol: {
          name: "Patrouille",
          rarity: "common",
          kind: "car",
          color: 1915530,
          base: "sedan",
          police: true,
          siren: true,
          stats: { engine: 3, protection: 3, life: 3 },
          handling: { speed: 1.05, accel: 1.05, steer: 1.05, grip: 1.05, mass: 1.1 },
          extras(add, S2) {
            for (const s of [-1, 1]) add(s * (S2.w / 2 + 0.012), 0.66, 0.25, 0.04, 0.34, 1.7, WHITE, "door_" + (s < 0 ? "l" : "r"));
            add(0, 0.86, -0.9, 1.4, 0.03, 0.9, 724242);
            lightBar(add, 1.37, 0.45);
          }
        },
        police_interceptor: {
          name: "Intercepteur",
          rarity: "epic",
          kind: "car",
          color: 1382170,
          base: "sport",
          police: true,
          siren: true,
          stats: { engine: 5, protection: 3, life: 2 },
          handling: { speed: 1.22, accel: 1.25, steer: 1.12, grip: 1.15, mass: 1 },
          extras(add, S2) {
            add(0, 0.82, -1.2, 0.12, 0.03, 1.8, WHITE);
            add(0, 0.835, 1.7, 0.12, 0.03, 0.5, WHITE);
            add(0, 0.42, -2.1, 1.7, 0.22, 0.16, TRIM, "bumper_f");
            lightBar(add, 1.14, 0.2, 0.8);
          }
        },
        police_swat: {
          name: "Fourgon d\u2019intervention",
          rarity: "legendary",
          kind: "car",
          color: 2303531,
          base: "van",
          police: true,
          siren: true,
          stats: { engine: 3, protection: 5, life: 5 },
          handling: { speed: 0.92, accel: 0.8, steer: 0.88, grip: 0.95, mass: 2 },
          extras(add, S2) {
            for (const sx of [-1, 1]) {
              add(sx * 1, 1.2, 0.4, 0.03, 0.28, 2.6, WHITE);
              add(sx * 1, 0.7, 0.1, 0.03, 0.14, 3.9, 15120176);
            }
            add(0, 0.5, -2.3, 2, 0.3, 0.2, TRIM, "bumper_f");
            lightBar(add, 1.84, -1, 1.1);
          }
        }
      };
      REGULAR_IDS = Object.keys(REGULAR);
    }
  });

  // common/vehicles/catalog-voxel.js
  var GLASS2, TRIM2, STEEL, OLIVE, DARK, WHITE2, YEL2, ORIGINALS, ORIGINAL_IDS;
  var init_catalog_voxel = __esm({
    "common/vehicles/catalog-voxel.js"() {
      GLASS2 = 989992;
      TRIM2 = 1382170;
      STEEL = 9278617;
      OLIVE = 5995066;
      DARK = 2303531;
      WHITE2 = 15921900;
      YEL2 = 16437836;
      ORIGINALS = {
        heli_police: {
          eye: [-0.4, 1.8, -1],
          name: "H\xE9lico Faucon",
          rarity: "legendary",
          kind: "heli",
          color: 1915530,
          w: 1.9,
          len: [-2.2, 4.8],
          wheels: [],
          hood: false,
          door: false,
          bumper: false,
          flyHeight: 11,
          lights: { hz: -2.2, tz: 4.86, y: 1.6, x: 0.16, w: 0.14 },
          // feux au bout de la queue et au nez (plus de feux qui flottent sous la poutre)
          parts(add, S2) {
            add(0, 1.4, -0.1, 1.8, 1.2, 3.2, S2.hex, "", "paint");
            add(0, 1.3, -2, 1.4, 0.9, 0.9, GLASS2, "glass");
            add(0, 1.55, -1.7, 1.6, 0.7, 0.5, GLASS2, "glass");
            add(0, 1.55, 3, 0.5, 0.45, 3.4, S2.hex, "", "paint");
            add(0, 2.35, 4.6, 0.12, 1.3, 0.8, S2.hex, "", "paint");
            add(0, 1.85, 4.3, 1.3, 0.08, 0.6, S2.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 0.9, 0.18, -0.2, 0.12, 0.12, 3.6, TRIM2);
              add(sx * 0.7, 0.62, -1, 0.1, 0.9, 0.1, TRIM2);
              add(sx * 0.7, 0.62, 0.8, 0.1, 0.9, 0.1, TRIM2);
            }
            add(0, 2.12, -0.1, 0.5, 0.28, 0.9, DARK);
            add(-0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 16722474, "siren_a", "lamp");
            add(0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 2771711, "siren_b", "lamp");
            add(0, 0.85, -1.9, 0.3, 0.25, 0.3, 16774869, "head", "lamp");
            add(-0.5, 1, 1, 0.04, 0.5, 0.9, WHITE2);
            add(0.5, 1, 1, 0.04, 0.5, 0.9, WHITE2);
          },
          pieces: [
            { name: "rotor", pivot: [0, 2.3, -0.1], spin: "y", rate: 38, disc: 3.85, parts(add) {
              add(0, 0, 0, 0.14, 0.22, 0.14, DARK);
              add(0, 0.12, 0, 0.42, 0.14, 0.42, DARK);
              add(0, 0.2, 0, 0.2, 0.08, 0.2, 7041144);
              for (const [w, d] of [[3.7, 0.34], [0.34, 3.7]]) for (const sg of [-1, 1]) {
                add(sg * (w > d ? 2.05 : 0), 0.12, sg * (w > d ? 0 : 2.05), w, 0.05, d, 3816770);
                add(sg * (w > d ? 3.7 : 0), 0.12, sg * (w > d ? 0 : 3.7), w > d ? 0.5 : 0.3, 0.05, w > d ? 0.2 : 0.5, 14033691);
              }
            } },
            { name: "rotor_tail", pivot: [0.12, 2.35, 4.7], spin: "x", rate: 45, disc: 0.78, parts(add) {
              add(0.04, 0, 0, 0.1, 0.16, 0.16, DARK);
              add(0.07, 0, 0, 0.04, 1.5, 0.12, 3816770);
              add(0.07, 0, 0, 0.04, 0.12, 1.5, 3816770);
            } }
          ],
          stats: { engine: 5, protection: 2, life: 3 },
          handling: { speed: 1, accel: 1, steer: 1, grip: 1, mass: 2 }
        },
        char: {
          eye: [0, 2.45, 0.2],
          name: "Char Mastodonte",
          rarity: "legendary",
          kind: "tank",
          color: OLIVE,
          w: 3,
          len: [-2.9, 2.9],
          wheels: [],
          hood: false,
          door: false,
          tracks: 1.55,
          parts(add, S2) {
            add(0, 0.95, 0, 2.5, 0.8, 5.2, S2.hex, "", "paint");
            add(0, 1.4, -1.9, 2.3, 0.4, 1.2, S2.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 1.55, 0.55, 0, 0.8, 1.1, 5.8, TRIM2);
              add(sx * 1.55, 1.18, -2.7, 0.8, 0.3, 0.5, DARK);
              add(sx * 1.55, 1.18, 2.7, 0.8, 0.3, 0.5, DARK);
              for (let i = 0; i < 5; i++) add(sx * 1.97, 0.55, -2.2 + i * 1.1, 0.06, 0.7, 0.7, STEEL);
            }
            add(0, 0.4, 3, 2.4, 0.3, 0.2, TRIM2, "bumper_r");
            add(0, 0.55, -3, 2.4, 0.5, 0.2, TRIM2, "bumper_f");
            add(-0.7, 1, -2.95, 0.4, 0.2, 0.06, 16774869, "head", "lamp");
            add(0.7, 1, -2.95, 0.4, 0.2, 0.06, 16774869, "head", "lamp");
            add(-0.7, 1, 2.62, 0.4, 0.2, 0.06, 12852252, "tail", "lamp");
            add(0.7, 1, 2.62, 0.4, 0.2, 0.06, 12852252, "tail", "lamp");
          },
          pieces: [{ name: "turret", pivot: [0, 1.4, 0.2], spin: "aim", parts(add) {
            add(0, 0.35, 0, 1.8, 0.7, 2.1, 4875824);
            add(0, 0.4, -2.3, 0.28, 0.28, 3, DARK);
            add(0, 0.9, 0.3, 0.6, 0.25, 0.6, 3822118);
          } }],
          stats: { engine: 1, protection: 5, life: 5 },
          handling: { speed: 0.3, accel: 0.5, steer: 1, grip: 1, mass: 8 }
        },
        camion_militaire: {
          eye: [-0.55, 2.35, -3.5],
          name: "Camion Convoi",
          rarity: "epic",
          kind: "car",
          color: OLIVE,
          w: 2.3,
          sill: 0.6,
          wheelR: 0.55,
          track: 1.05,
          axles: [-3, 0.5, 2.3],
          len: [-4.1, 3.9],
          hood: false,
          door: false,
          parts(add, S2) {
            add(0, 1.2, -3.1, 2.2, 1.4, 1.9, S2.hex, "", "paint");
            add(0, 1.55, -4, 2.2, 0.9, 0.3, S2.hex, "", "paint");
            add(0, 1.85, -3.05, 1.9, 0.6, 1.6, GLASS2, "glass");
            add(0, 1.85, 0.8, 2.3, 1.9, 5.8, 12037770);
            add(0, 0.8, 0.5, 2, 0.4, 7.2, TRIM2);
            add(0, 2.9, 0.8, 2.1, 0.2, 5.5, 10721912);
          },
          lights: { hz: -4.1, tz: 3.9, y: 1, x: 0.8, w: 0.3 },
          stats: { engine: 2, protection: 4, life: 4 },
          handling: { speed: 0.78, accel: 0.6, steer: 0.72, grip: 0.9, mass: 3 }
        },
        buggy: {
          eye: [-0.3, 1.35, 0.25],
          name: "Buggy des Dunes",
          rarity: "rare",
          kind: "car",
          color: 15105570,
          w: 1.7,
          sill: 0.35,
          wheelR: 0.5,
          track: 0.95,
          axles: [-1.3, 1.3],
          len: [-1.9, 2],
          hood: true,
          door: false,
          parts(add, S2) {
            add(0, 0.55, -0.1, 1.2, 0.35, 3.4, S2.hex, "", "paint");
            add(0, 0.72, -1.4, 1, 0.15, 1, S2.hex, "hood", "paint");
            add(0, 0.9, 0.35, 0.8, 0.5, 0.2, TRIM2);
            add(0, 0.75, 0.6, 0.8, 0.12, 0.6, 2895928);
            for (const sx of [-1, 1]) {
              add(sx * 0.62, 1.2, -0.25, 0.08, 1.1, 0.08, DARK);
              add(sx * 0.62, 1.2, 1.15, 0.08, 1.1, 0.08, DARK);
              add(sx * 0.62, 1.72, 0.45, 0.08, 0.08, 1.5, DARK);
            }
            add(0, 1, -0.55, 0.9, 0.08, 0.08, TRIM2);
            add(0, 0.9, 1.7, 1.3, 0.3, 0.3, DARK, "bumper_r");
          },
          lights: { hz: -1.95, tz: 1.85, y: 0.62, x: 0.38, w: 0.28 },
          stats: { engine: 4, protection: 1, life: 2 },
          handling: { speed: 1.05, accel: 1.15, steer: 1.15, grip: 1.1, mass: 0.7 }
        },
        moto: {
          eye: [0, 2, 0.05],
          name: "Moto Furtive",
          rarity: "common",
          kind: "car",
          bike: true,
          color: 14837848,
          w: 0.55,
          sill: 0.45,
          wheelR: 0.4,
          wheelW: 0.2,
          track: 0,
          axles: [-0.95, 0.95],
          len: [-1.5, 1.5],
          hood: false,
          door: false,
          bumper: false,
          parts(add, S2) {
            add(0, 0.7, 0.05, 0.26, 0.2, 1.4, DARK);
            add(0, 0.62, 0, 0.4, 0.42, 0.5, 4869719);
            add(0.2, 0.36, 0.8, 0.1, 0.1, 0.9, STEEL);
            add(0, 1, -0.4, 0.4, 0.3, 0.62, S2.hex, "", "paint");
            add(0, 0.92, 0.5, 0.34, 0.12, 0.8, 2895928);
            add(0, 0.86, 1.02, 0.3, 0.06, 0.5, S2.hex, "", "paint");
            add(0, 0.75, -0.95, 0.1, 0.9, 0.12, STEEL);
            add(0, 1.22, -0.85, 0.9, 0.07, 0.07, TRIM2);
            add(0, 1.08, -1.05, 0.3, 0.3, 0.2, 14014942);
            for (const sx of [-1, 1]) {
              add(sx * 0.15, 1, 0.25, 0.14, 0.5, 0.34, 1915530);
              add(sx * 0.3, 1.36, -0.4, 0.1, 0.12, 0.85, 12597547);
            }
            add(0, 1.52, 0.1, 0.4, 0.6, 0.3, 12597547);
            add(0, 2, 0, 0.36, 0.36, 0.36, 2303531);
            add(0, 1.98, -0.19, 0.3, 0.12, 0.04, GLASS2);
          },
          lights: { hz: -1, tz: 1.3, y: 0.9, x: 0, w: 0.2 },
          stats: { engine: 4, protection: 1, life: 1 },
          handling: { speed: 1.12, accel: 1.2, steer: 1.4, grip: 1, mass: 0.35 }
        },
        tracteur: {
          eye: [-0.1, 2.3, 0.9],
          name: "Tracteur Costaud",
          rarity: "common",
          kind: "car",
          color: 6402395,
          w: 2.2,
          sill: 0.7,
          wheelR: 0.5,
          track: 1.15,
          axles: [-1.6, 1.4],
          rear: 0.95,
          len: [-2.6, 2.4],
          hood: true,
          door: false,
          parts(add, S2) {
            add(0, 1.3, -1.6, 1.1, 0.9, 2, S2.hex, "hood", "paint");
            add(0, 1.8, 1, 1.7, 0.1, 1.8, S2.hex, "", "paint");
            add(0, 1.15, 0.9, 1.5, 0.6, 2.2, S2.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 0.8, 2.2, 0.3, 0.1, 0.9, 0.1, DARK);
              add(sx * 0.8, 2.2, 1.7, 0.1, 0.9, 0.1, DARK);
            }
            add(0, 1.6, 1, 1.3, 0.5, 1.3, GLASS2, "glass");
            add(-0.45, 2.3, -1.9, 0.14, 1, 0.14, TRIM2);
          },
          lights: { hz: -2.6, tz: 2.1, y: 1.4, x: 0.4, w: 0.3 },
          stats: { engine: 1, protection: 3, life: 4 },
          handling: { speed: 0.55, accel: 0.55, steer: 0.9, grip: 1, mass: 3 }
        },
        bulldozer: {
          eye: [0, 2.5, 0.6],
          name: "Bouteur Rasoir",
          rarity: "epic",
          kind: "tank",
          color: YEL2,
          w: 3,
          len: [-3.6, 2.6],
          wheels: [],
          hood: false,
          door: false,
          tracks: 1.35,
          parts(add, S2) {
            add(0, 1.1, -0.3, 1.8, 0.9, 3.2, S2.hex, "", "paint");
            add(0, 1.9, 0.8, 1.6, 1.1, 1.8, S2.hex, "", "paint");
            add(0, 2, 0.55, 1.4, 0.7, 1.3, GLASS2, "glass");
            add(0, 2.55, 0.8, 1.8, 0.1, 2, DARK);
            for (const sx of [-1, 1]) {
              add(sx * 1.35, 0.55, 0.2, 0.7, 1.1, 4.8, TRIM2);
              add(sx * 1.2, 1, -1.9, 0.18, 0.18, 2, DARK);
            }
            add(0, 0.95, -3.2, 3.3, 1.3, 0.35, DARK, "bumper_f");
            add(0, 0.4, -3.35, 3.3, 0.15, 0.2, STEEL);
            add(0.6, 2.4, -0.4, 0.14, 0.9, 0.14, TRIM2);
          },
          stats: { engine: 2, protection: 5, life: 5 },
          handling: { speed: 0.3, accel: 0.5, steer: 1, grip: 1, mass: 8 }
        },
        camion_pompiers: {
          eye: [-0.55, 2.45, -3.5],
          name: "Camion Lance-Flammes",
          rarity: "epic",
          kind: "car",
          color: 14033691,
          w: 2.4,
          sill: 0.55,
          wheelR: 0.52,
          track: 1.05,
          axles: [-2.9, 0.4, 2.2],
          len: [-4.2, 4.2],
          hood: false,
          door: false,
          siren: true,
          parts(add, S2) {
            add(0, 1.55, -3.2, 2.3, 1.9, 1.9, S2.hex, "", "paint");
            add(0, 1.95, -3.73, 2, 0.8, 0.96, GLASS2, "glass");
            add(0, 1.5, 0.8, 2.4, 1.5, 6.4, S2.hex, "", "paint");
            add(0, 0.8, 0.4, 2.2, 0.4, 8.2, TRIM2);
            for (const sx of [-1, 1]) {
              add(sx * 1.21, 1.5, 0.8, 0.05, 0.3, 6.2, WHITE2);
              add(sx * 1.21, 0.95, -3.2, 0.05, 0.25, 1.8, WHITE2);
            }
            add(0, 2.45, 1.2, 0.5, 0.18, 5.6, STEEL);
            for (let i = 0; i < 7; i++) add(0, 2.6, -1.4 + i * 0.8, 0.9, 0.06, 0.08, STEEL);
            add(0, 2.55, -3.1, 1.6, 0.08, 0.3, TRIM2);
            add(-0.4, 2.65, -3.1, 0.6, 0.1, 0.24, 16722474, "siren_a", "lamp");
            add(0.4, 2.65, -3.1, 0.6, 0.1, 0.24, 2771711, "siren_b", "lamp");
          },
          lights: { hz: -4.2, tz: 4.2, y: 0.9, x: 0.85, w: 0.4 },
          stats: { engine: 2, protection: 4, life: 5 },
          handling: { speed: 0.8, accel: 0.6, steer: 0.7, grip: 0.85, mass: 4 }
        },
        citerne: {
          eye: [-0.55, 2.35, -3.7],
          name: "Citerne Bonbonne",
          rarity: "rare",
          kind: "car",
          color: 5748981,
          w: 2.4,
          sill: 0.55,
          wheelR: 0.5,
          track: 1.05,
          axles: [-3.4, 0.9, 2.7],
          len: [-4.6, 4.2],
          hood: false,
          door: false,
          parts(add, S2) {
            add(0, 1.55, -3.6, 2.2, 1.7, 1.7, S2.hex, "", "paint");
            add(0, 1.9, -4.5, 1.9, 0.7, 0.12, GLASS2, "glass");
            add(0, 0.8, 0.4, 2, 0.4, 8.4, TRIM2);
            add(0, 1.55, 1, 1.7, 1.9, 6.2, STEEL);
            add(0, 2.2, 1, 1.3, 1.3, 6.2, 11844802);
            add(0, 1, 1, 1.9, 0.4, 6, 7041912);
            add(0, 2.95, 0.4, 0.5, 0.25, 0.6, TRIM2);
            add(0, 2.2, 4.15, 0.7, 0.7, 0.1, 14829082);
          },
          lights: { hz: -4.6, tz: 4.2, y: 0.9, x: 0.85, w: 0.4 },
          stats: { engine: 2, protection: 3, life: 4 },
          handling: { speed: 0.78, accel: 0.55, steer: 0.68, grip: 0.8, mass: 5 }
        },
        limousine: {
          name: "Limousine Gala",
          rarity: "epic",
          kind: "car",
          color: 1382170,
          w: 1.9,
          sill: 0.34,
          wheelR: 0.36,
          track: 0.95,
          axles: [-2.4, 2.4],
          len: [-3.4, 3.4],
          body: [[-3.3, 0.58], [-3.1, 0.78], [-2.3, 0.86], [3, 0.86], [3.3, 0.72], [3.35, 0.5]],
          cabin: [[-1.3, 0.88], [-0.8, 1.28], [2.5, 1.3], [2.9, 0.88]],
          cabW: 1.64,
          stats: { engine: 3, protection: 3, life: 3 },
          handling: { speed: 0.98, accel: 0.85, steer: 0.8, grip: 0.95, mass: 1.6 },
          extras(add, S2) {
            add(0, 1.3, -0.4, 0.08, 0.15, 0.6, YEL2);
          }
        },
        monster: {
          eye: [-0.45, 3, 0.7],
          name: "Monstre \xC9crase-Tout",
          rarity: "legendary",
          kind: "car",
          color: 7755718,
          w: 2.3,
          sill: 1.1,
          wheelR: 1,
          wheelW: 0.8,
          track: 1.5,
          axles: [-2, 2],
          len: [-3, 3],
          hood: false,
          door: false,
          parts(add, S2) {
            add(0, 1.4, 0, 1.8, 0.5, 5.6, TRIM2);
            add(0, 2, 0.2, 2.2, 1, 4.8, S2.hex, "", "paint");
            add(0, 2.3, -2.6, 2, 0.6, 1, S2.hex, "hood", "paint");
            add(0, 2.7, 0.8, 1.9, 0.8, 1.9, GLASS2, "glass");
            add(0, 3.15, 0.8, 2, 0.14, 2, S2.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 1, 1.1, -2, 0.14, 1, 0.14, STEEL);
              add(sx * 1, 1.1, 2, 0.14, 1, 0.14, STEEL);
            }
            add(0, 1.7, -3.1, 2.1, 0.3, 0.2, DARK, "bumper_f");
            add(0, 1.7, 3, 2.1, 0.3, 0.2, DARK, "bumper_r");
          },
          lights: { hz: -3, tz: 3, y: 2.2, x: 0.7, w: 0.4 },
          stats: { engine: 4, protection: 4, life: 5 },
          handling: { speed: 0.9, accel: 0.9, steer: 1, grip: 0.9, mass: 3 }
        },
        kart: {
          eye: [0, 1.1, 0.3],
          name: "Kart Moustique",
          rarity: "common",
          kind: "car",
          color: 16437836,
          w: 1.1,
          sill: 0.2,
          wheelR: 0.26,
          wheelW: 0.24,
          track: 0.6,
          axles: [-0.7, 0.7],
          len: [-1.35, 1.3],
          hood: false,
          door: false,
          parts(add, S2) {
            add(0, 0.3, 0.05, 1, 0.12, 2.2, S2.hex, "", "paint");
            add(0, 0.44, -0.85, 0.66, 0.22, 0.8, S2.hex, "hood", "paint");
            add(0, 0.36, -1.22, 0.9, 0.12, 0.3, S2.hex, "", "paint");
            add(0, 0.5, -1.2, 0.36, 0.2, 0.05, WHITE2);
            add(0, 0.5, -1.23, 0.12, 0.12, 0.03, 1381914);
            for (const sx of [-1, 1]) {
              add(sx * 0.55, 0.44, 0.05, 0.22, 0.3, 1.1, S2.hex, "", "paint");
              add(sx * 0.55, 0.44, 0.05, 0.24, 0.08, 1.12, DARK);
            }
            add(0, 0.32, -1.38, 1.14, 0.14, 0.1, DARK, "bumper_f");
            add(0, 0.34, 1.22, 1.1, 0.16, 0.12, DARK, "bumper_r");
            add(0, 0.6, 0.85, 0.56, 0.4, 0.5, 3816772);
            add(0.2, 0.84, 0.95, 0.1, 0.22, 0.1, STEEL);
            add(0, 0.5, 0.3, 0.5, 0.1, 0.5, 2895928);
            add(0, 0.82, 0.58, 0.5, 0.5, 0.1, 2895928);
            add(0, 0.7, -0.35, 0.06, 0.36, 0.06, TRIM2);
            add(0, 0.9, -0.42, 0.36, 0.05, 0.05, TRIM2);
            add(0, 0.9, -0.42, 0.05, 0.05, 0.3, TRIM2);
            add(0, 0.98, 0.34, 0.34, 0.4, 0.22, 12597547);
            add(0, 1.34, 0.34, 0.3, 0.3, 0.3, 14724201);
            add(0, 1.56, 0.34, 0.36, 0.2, 0.36, 1447963);
            add(0, 1.4, 0.14, 0.26, 0.1, 0.04, GLASS2);
          },
          lights: { hz: -1.3, tz: 1.3, y: 0.46, x: 0.28, w: 0.2 },
          stats: { engine: 2, protection: 1, life: 1 },
          handling: { speed: 0.8, accel: 1.1, steer: 1.3, grip: 1.2, mass: 0.3 }
        },
        blinde: {
          eye: [-0.5, 2.5, -3],
          name: "Blind\xE9 Rempart",
          rarity: "epic",
          kind: "car",
          color: 7041912,
          w: 2.6,
          sill: 0.6,
          wheelR: 0.6,
          track: 1.2,
          axles: [-2.4, 0, 2.4],
          len: [-3.9, 3.8],
          hood: false,
          door: false,
          parts(add, S2) {
            add(0, 1.4, 0, 2.5, 1.2, 7.4, S2.hex, "", "paint");
            add(0, 1.2, -3.6, 2.3, 0.8, 0.5, S2.hex, "", "paint");
            add(0, 2.2, -1.2, 2.4, 0.5, 3.6, S2.hex, "", "paint");
            add(0, 2, -3.2, 2, 0.4, 0.1, GLASS2, "glass");
            for (const sx of [-1, 1]) add(sx * 1.27, 1.9, -0.6, 0.04, 0.3, 0.5, GLASS2, "glass");
            add(0, 0.85, 0, 2.2, 0.4, 7.6, TRIM2);
            add(0, 2.65, 0.4, 0.9, 0.3, 0.9, DARK);
            add(0, 2.65, -0.2, 0.14, 0.14, 1.4, TRIM2);
          },
          lights: { hz: -3.9, tz: 3.8, y: 1, x: 0.9, w: 0.4 },
          stats: { engine: 2, protection: 5, life: 5 },
          handling: { speed: 0.82, accel: 0.65, steer: 0.75, grip: 0.9, mass: 5 }
        },
        bolide: {
          eye: [0, 1.2, 0.4],
          name: "Bolide \xC9clair",
          rarity: "legendary",
          kind: "car",
          color: 14837848,
          w: 1.5,
          sill: 0.25,
          wheelR: 0.38,
          wheelW: 0.45,
          track: 0.95,
          axles: [-1.6, 1.4],
          len: [-2.5, 2.4],
          hood: true,
          door: false,
          parts(add, S2) {
            add(0, 0.45, -0.2, 0.7, 0.35, 3.6, S2.hex, "", "paint");
            add(0, 0.5, -1.6, 0.5, 0.2, 1.4, S2.hex, "hood", "paint");
            add(0, 0.75, 0.2, 0.5, 0.35, 0.8, S2.hex, "", "paint");
            add(0, 0.95, 0.4, 0.4, 0.3, 0.3, 14724201);
            add(0, 1.12, 0.4, 0.46, 0.18, 0.46, 1447963);
            add(0, 0.3, -2.35, 1.9, 0.08, 0.5, DARK, "bumper_f");
            add(0, 0.95, 2.15, 1.6, 0.08, 0.5, DARK, "bumper_r");
            for (const sx of [-1, 1]) add(sx * 0.7, 0.75, 2.15, 0.06, 0.45, 0.4, DARK);
            add(0, 0.6, 1.5, 0.5, 0.4, 0.8, 2895928);
          },
          lights: { hz: -2, tz: 2, y: 0.5, x: 0.2, w: 0.16 },
          stats: { engine: 5, protection: 1, life: 1 },
          handling: { speed: 1.3, accel: 1.35, steer: 1.2, grip: 1.25, mass: 0.5 }
        },
        glacier: {
          eye: [-0.4, 1.9, -1.2],
          name: "Camion \xE0 Glaces",
          rarity: "rare",
          kind: "car",
          color: 16033472,
          w: 2,
          sill: 0.35,
          wheelR: 0.38,
          track: 0.98,
          axles: [-1.5, 1.5],
          len: [-2.5, 2.5],
          hood: false,
          door: false,
          parts(add, S2) {
            add(0, 1.2, -0.2, 2, 1.7, 4, S2.hex, "", "paint");
            add(0, 0.75, -2, 1.9, 0.9, 0.9, S2.hex, "", "paint");
            add(0, 1.6, -1.7, 1.7, 0.7, 0.1, GLASS2, "glass");
            add(0.99, 1.5, 0.3, 0.05, 0.7, 1.6, WHITE2);
            add(1.15, 1.2, 0.3, 0.3, 0.06, 1.7, 14829082);
            for (let i = 0; i < 5; i++) add(0, 2.2 + i * 0.12, 0.2, 2.1, 0.12, 4.1, i % 2 ? WHITE2 : 14837848);
            add(0, 2.95, 0.2, 0.5, 0.5, 0.5, 15843965);
            add(0, 3.35, 0.2, 0.4, 0.35, 0.4, 13010498);
            add(0, 3.65, 0.2, 0.2, 0.2, 0.2, 12597547);
          },
          lights: { hz: -2.5, tz: 2.5, y: 0.7, x: 0.7, w: 0.34 },
          stats: { engine: 1, protection: 2, life: 3 },
          handling: { speed: 0.85, accel: 0.75, steer: 0.9, grip: 0.9, mass: 1.7 }
        }
      };
      ORIGINAL_IDS = Object.keys(ORIGINALS);
    }
  });

  // common/vehicles/catalog-glb.js
  var GLB_ONLY, GLB_ONLY_IDS;
  var init_catalog_glb = __esm({
    "common/vehicles/catalog-glb.js"() {
      GLB_ONLY = {
        berline_b: { name: "Berline familiale", rarity: "common", kind: "car", base: "sedan", stats: { engine: 3, protection: 2, life: 2 } },
        coupe: { name: "Coup\xE9", rarity: "rare", kind: "car", base: "sport", stats: { engine: 4, protection: 1, life: 2 } }
      };
      GLB_ONLY_IDS = Object.keys(GLB_ONLY);
    }
  });

  // common/vehicles/catalog-evo.js
  var TRIM3, WHITE3, BLACK2, YEL3, RUST, TAPE, EVOLUTION, EVOLUTION_IDS;
  var init_catalog_evo = __esm({
    "common/vehicles/catalog-evo.js"() {
      TRIM3 = 1382170;
      WHITE3 = 15921900;
      BLACK2 = 1052948;
      YEL3 = 16761856;
      RUST = 10242594;
      TAPE = 12106946;
      EVOLUTION = {
        evolution: {
          name: "Voiture d\u2019\xE9volution",
          rarity: "common",
          kind: "car",
          tiers: [
            {
              // ---- 0 : la verte moche ----
              tierName: "La Verte",
              color: 7182901,
              w: 1.9,
              sill: 0.36,
              wheelR: 0.32,
              track: 0.93,
              axles: [-1.15, 1.2],
              flatCabin: true,
              body: [[-1.95, 0.6], [-1.9, 0.92], [-1.25, 1], [-0.6, 1.04], [1.5, 1.04], [1.95, 0.9], [1.98, 0.58]],
              cabin: [[-0.55, 1.06], [-0.33, 1.66], [1.25, 1.68], [1.55, 1.06]],
              cabW: 1.72,
              stats: { engine: 1, protection: 2, life: 2 },
              handling: { speed: 0.8, accel: 0.8, steer: 0.9, grip: 0.85, mass: 1.1 },
              extras(add, S2) {
                add(0.97, 0.82, 0.55, 0.05, 0.55, 1.15, RUST, "door_r");
                add(-0.35, 1.16, -1.3, 0.62, 0.03, 0.5, 9080210);
                add(0.3, 1.16, -1.55, 0.3, 0.03, 0.34, 13214282);
                add(0, 0.5, -2, 1.7, 0.05, 0.06, TAPE);
                add(0, 1.84, 0.3, 1.3, 0.16, 1.7, 13219740);
                add(0, 1.78, 0.3, 1.32, 0.04, 1.72, 7032627);
                add(0, 1.94, 0.35, 0.05, 0.05, 1.8, 3816772);
                add(-0.62, 0.3, 2.12, 0.13, 0.13, 0.5, 4869460);
                add(0.8, 1.2, -2, 0.28, 0.1, 0.06, 2763296, "head");
              }
            },
            {
              // ---- 1 : la rouge ----
              base: "sport",
              tierName: "La Rouge",
              color: 13837348,
              stats: { engine: 4, protection: 2, life: 3 },
              handling: { speed: 1.12, accel: 1.18, steer: 1.1, grip: 1.12, mass: 0.95 },
              cabinScale: 1.6,
              extras(add, S2) {
                add(0, 0.85, -1.22, 0.34, 0.03, 1.1, WHITE3);
                add(0, 0.862, 1.75, 0.34, 0.03, 0.5, WHITE3);
                add(0, 1.05, 1.86, 1.62, 0.05, 0.3, TRIM3, "spoiler");
                for (const sx of [-1, 1]) add(sx * 0.68, 0.9, 1.84, 0.06, 0.26, 0.1, TRIM3);
                for (const sx of [-1, 1]) add(sx * 0.98, 0.58, 0.1, 0.04, 0.1, 1.5, BLACK2);
              }
            },
            {
              // ---- 2 : la jaune ----
              tierName: "La Jaune",
              color: YEL3,
              w: 2.04,
              sill: 0.28,
              wheelR: 0.36,
              wheelW: 0.42,
              track: 1,
              axles: [-1.45, 1.4],
              cabinScale: 1.5,
              body: [[-2.25, 0.46], [-2, 0.58], [-1.2, 0.66], [-0.55, 0.7], [1.3, 0.76], [2, 0.7], [2.18, 0.52], [2.2, 0.46]],
              cabin: [[-0.55, 0.72], [0.05, 1.04], [0.8, 1.06], [1.35, 0.76]],
              cabW: 1.6,
              stats: { engine: 5, protection: 2, life: 3 },
              handling: { speed: 1.32, accel: 1.35, steer: 1.18, grip: 1.3, mass: 0.85 },
              extras(add, S2) {
                add(0, 0.82, -1.3, 0.5, 0.03, 1.3, BLACK2);
                add(0, 0.875, 1.1, 0.5, 0.03, 0.9, BLACK2);
                for (const sx of [-1, 1]) {
                  add(sx * 1.03, 0.4, 0, 0.06, 0.16, 2.3, BLACK2);
                  add(sx * 0.7, 0.5, -2.2, 0.5, 0.1, 0.1, BLACK2);
                  add(sx * 1.03, 0.62, 0.35, 0.05, 0.12, 0.5, BLACK2);
                }
                add(0, 1.18, 2, 1.9, 0.06, 0.4, BLACK2, "spoiler");
                for (const sx of [-1, 1]) add(sx * 0.8, 0.95, 1.98, 0.07, 0.5, 0.12, BLACK2);
                for (const sx of [-1, 1]) for (const dz of [-0.16, 0.16]) add(sx * 0.45 + dz * 0 + (dz > 0 ? 0.18 : -0.18) * 0, 0.4, 2.3, 0.14, 0.14, 0.12, 10133928);
              }
            },
            {
              // ---- 3 : Bolide X (voiture finale) ----
              tierName: "Bolide X",
              rarity: "legendary",
              color: 1382175,
              w: 2.16,
              sill: 0.26,
              wheelR: 0.38,
              wheelW: 0.46,
              track: 1.06,
              axles: [-1.55, 1.5],
              cabinScale: 1.35,
              body: [[-2.45, 0.42], [-2.2, 0.54], [-1.3, 0.62], [-0.6, 0.66], [1.4, 0.72], [2.2, 0.66], [2.38, 0.5], [2.4, 0.42]],
              cabin: [[-0.45, 0.68], [0.1, 1], [0.9, 1.02], [1.45, 0.72]],
              cabW: 1.5,
              stats: { engine: 5, protection: 3, life: 5 },
              handling: { speed: 1.4, accel: 1.45, steer: 1.2, grip: 1.35, mass: 0.9 },
              extras(add, S2) {
                const NEON = 2676735;
                add(0, 0.78, -1.35, 0.14, 0.03, 1.6, NEON);
                add(0, 0.9, 1.2, 0.14, 0.03, 1.1, NEON);
                for (const sx of [-1, 1]) {
                  add(sx * 1.09, 0.45, 0, 0.05, 0.05, 2.9, NEON);
                  add(sx * 1.09, 0.38, 0, 0.07, 0.14, 2.6, BLACK2);
                  add(sx * 0.9, 0.46, -2.42, 0.4, 0.06, 0.1, NEON);
                }
                add(0, 0.38, -2.45, 2, 0.1, 0.26, BLACK2, "bumper_f");
                add(0, 1.26, 2.05, 2.1, 0.06, 0.42, BLACK2, "spoiler");
                add(0, 1.4, 2.12, 1.8, 0.05, 0.3, 2764346);
                for (const sx of [-1, 1]) {
                  add(sx * 0.9, 0.98, 2.04, 0.07, 0.6, 0.14, BLACK2);
                  add(sx * 0.35, 0.5, 2.46, 0.2, 0.2, 0.14, 10133928);
                  add(sx * 0.62, 0.5, 2.46, 0.2, 0.2, 0.14, 10133928);
                }
                add(0, 1.12, 0.62, 0.1, 0.16, 1.1, BLACK2);
              }
            }
          ]
        }
      };
      EVOLUTION_IDS = Object.keys(EVOLUTION);
    }
  });

  // common/vehicles/geo.js
  function fromGeo(g, hex3, tag, layer) {
    if (g.index) g = g.toNonIndexed();
    return { pos: Float32Array.from(g.attributes.position.array), nor: Float32Array.from(g.attributes.normal.array), hex: hex3, tag: tag || "", layer: layer || "fixed" };
  }
  function boxPart(THREE, c, s, hex3, tag, layer, rot) {
    const g = new THREE.BoxGeometry(s[0], s[1], s[2]);
    if (rot) {
      if (rot[0]) g.rotateX(rot[0]);
      if (rot[1]) g.rotateY(rot[1]);
      if (rot[2]) g.rotateZ(rot[2]);
    }
    g.translate(c[0], c[1], c[2]);
    return fromGeo(g, hex3, tag, layer);
  }
  function cylPart(THREE, c, r, len, n, hex3, tag, layer) {
    const g = new THREE.CylinderGeometry(r, r, len, n);
    g.rotateZ(Math.PI / 2);
    g.translate(c[0], c[1], c[2]);
    return fromGeo(g, hex3, tag, layer);
  }
  function profilePart(THREE, pts, width, bevel, hex3, tag, layer, smoothDeg) {
    const sh = new THREE.Shape();
    pts.forEach((p2, i) => i ? sh.lineTo(p2[0], p2[1]) : sh.moveTo(p2[0], p2[1]));
    const dep = Math.max(0.02, width - 2 * bevel);
    const g = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevel > 0 ? 3 : 0, curveSegments: 1 });
    g.translate(0, 0, -dep / 2);
    g.rotateY(-Math.PI / 2);
    const p = fromGeo(g, hex3, tag, layer);
    g.dispose();
    if (smoothDeg) smooth3(p, smoothDeg);
    return p;
  }
  function smooth3(part, deg) {
    const pos = part.pos, nor = part.nor, n = pos.length / 3, cosT = Math.cos(deg * Math.PI / 180), groups = /* @__PURE__ */ new Map();
    for (let i = 0; i < n; i++) {
      const k = Math.round(pos[i * 3] * 300) + "," + Math.round(pos[i * 3 + 1] * 300) + "," + Math.round(pos[i * 3 + 2] * 300);
      let a = groups.get(k);
      if (!a) groups.set(k, a = []);
      a.push(i);
    }
    const out = new Float32Array(nor.length);
    for (const idx of groups.values()) for (const i of idx) {
      let x = 0, y = 0, z = 0;
      for (const j of idx) if (nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2] > cosT) {
        x += nor[j * 3];
        y += nor[j * 3 + 1];
        z += nor[j * 3 + 2];
      }
      const l = Math.hypot(x, y, z) || 1;
      out[i * 3] = x / l;
      out[i * 3 + 1] = y / l;
      out[i * 3 + 2] = z / l;
    }
    part.nor = out;
  }
  function empreinte(a, h2) {
    const u = new Uint32Array(a.buffer, a.byteOffset, a.length);
    for (let i = 0; i < u.length; i++) h2 = Math.imul(h2 ^ u[i], 16777619);
    return h2 >>> 0;
  }
  function refine(part, maxLen) {
    const cle = part.pos instanceof Float32Array && part.nor instanceof Float32Array ? maxLen + ":" + part.pos.length + ":" + empreinte(part.pos, 2166136261) + ":" + empreinte(part.nor, 84696351) : null;
    const deja = cle && vus.get(cle);
    if (deja) {
      part.pos = deja[0];
      part.nor = deja[1];
      return part;
    }
    const L2 = maxLen * maxLen, outP = [], outN = [], stack = [];
    const P2 = part.pos, N = part.nor;
    for (let t = P2.length / 9 - 1; t >= 0; t--) stack.push([Array.from(P2.subarray(t * 9, t * 9 + 9)), Array.from(N.subarray(t * 9, t * 9 + 9)), 0]);
    while (stack.length) {
      const [p, nn, d] = stack.pop();
      const e = [0, 1, 2].map((i) => {
        const j = (i + 1) % 3;
        return (p[i * 3] - p[j * 3]) ** 2 + (p[i * 3 + 1] - p[j * 3 + 1]) ** 2 + (p[i * 3 + 2] - p[j * 3 + 2]) ** 2;
      });
      let w = 0;
      if (e[1] > e[w]) w = 1;
      if (e[2] > e[w]) w = 2;
      if (e[w] <= L2 || d > 10) {
        outP.push(...p);
        outN.push(...nn);
        continue;
      }
      const a = w, b = (w + 1) % 3, c = (w + 2) % 3;
      const m = [0, 1, 2].map((k) => (p[a * 3 + k] + p[b * 3 + k]) / 2);
      let mn = [0, 1, 2].map((k) => nn[a * 3 + k] + nn[b * 3 + k]);
      const l = Math.hypot(mn[0], mn[1], mn[2]) || 1;
      mn = mn.map((v) => v / l);
      const V = (i) => p.slice(i * 3, i * 3 + 3), Nn = (i) => nn.slice(i * 3, i * 3 + 3);
      stack.push([[...V(a), ...m, ...V(c)], [...Nn(a), ...mn, ...Nn(c)], d + 1]);
      stack.push([[...m, ...V(b), ...V(c)], [...mn, ...Nn(b), ...Nn(c)], d + 1]);
    }
    part.pos = Float32Array.from(outP);
    part.nor = Float32Array.from(outN);
    if (cle) {
      if (vus.size >= MAX_VUS) vus.delete(vus.keys().next().value);
      vus.set(cle, [part.pos, part.nor]);
    }
    return part;
  }
  function topAt(pts, z) {
    if (z <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) {
      const a = pts[i - 1], b = pts[i], t = (z - a[0]) / (b[0] - a[0] || 1);
      return a[1] + (b[1] - a[1]) * t;
    }
    return pts[pts.length - 1][1];
  }
  function columnRange(poly, z) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if ((a[0] - z) * (b[0] - z) > 0 || a[0] === b[0]) continue;
      const y = a[1] + (b[1] - a[1]) * ((z - a[0]) / (b[0] - a[0]));
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    return lo === Infinity ? null : [lo, hi];
  }
  function assemble(parts, THREE) {
    let n = 0;
    for (const p of parts) n += p.pos.length / 3;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), regions = /* @__PURE__ */ new Map();
    const c = new THREE.Color();
    let o = 0;
    for (const p of parts) {
      const cnt = p.pos.length / 3;
      pos.set(p.pos, o * 3);
      nor.set(p.nor, o * 3);
      c.set(p.hex).convertSRGBToLinear();
      for (let i = 0; i < cnt; i++) {
        col[(o + i) * 3] = c.r;
        col[(o + i) * 3 + 1] = c.g;
        col[(o + i) * 3 + 2] = c.b;
      }
      if (p.tag) {
        let r = regions.get(p.tag);
        if (!r) regions.set(p.tag, r = []);
        r.push({ start: o, count: cnt });
      }
      o += cnt;
    }
    return { pos, nor, col, regions, count: n };
  }
  function refineAssemble(THREE, parts, maxLen0, budget, fixedLen) {
    let maxLen = maxLen0;
    for (const p of parts) {
      if (!p.raw) p.raw = [p.pos, p.nor];
    }
    for (let k = 0; k < 14; k++) {
      let tris = 0;
      for (const p of parts) {
        p.pos = p.raw[0];
        p.nor = p.raw[1];
        if (p.layer !== "lamp") refine(p, maxLen);
        tris += p.pos.length / 9;
      }
      if (tris <= budget || fixedLen) break;
      maxLen *= 1.18;
    }
    const layers = {};
    for (const name of ["paint", "fixed", "lamp"]) layers[name] = assemble(parts.filter((p) => p.layer === name), THREE);
    const plain = (name) => assemble(parts.filter((p) => p.layer === name).map((p) => ({ ...p, pos: p.raw[0], nor: p.raw[1] })), THREE);
    const lite = { paint: plain("paint"), fixed: plain("fixed") };
    const saved = layers.paint.count + layers.fixed.count - lite.paint.count - lite.fixed.count;
    if (saved > 500) Object.defineProperty(layers, "lite", { value: lite });
    return layers;
  }
  function separateCoplanar(parts) {
    const box2 = (p) => {
      if (p.pos.length !== 108) return null;
      const mn = [9, 9, 9], mx = [-9, -9, -9];
      for (let i = 0; i < 108; i += 3) for (let k = 0; k < 3; k++) {
        const v = p.pos[i + k];
        if (v < mn[k]) mn[k] = v;
        if (v > mx[k]) mx[k] = v;
      }
      for (let i = 0; i < 108; i += 3) for (let k = 0; k < 3; k++) {
        const v = p.pos[i + k];
        if (Math.abs(v - mn[k]) > 1e-4 && Math.abs(v - mx[k]) > 1e-4) return null;
      }
      return { mn, mx, vol: (mx[0] - mn[0]) * (mx[1] - mn[1]) * (mx[2] - mn[2]) };
    };
    const bx = parts.map((p) => ({ p, b: p.layer === "lamp" ? null : box2(p) })).filter((e) => e.b);
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) for (let ax = 0; ax < 3; ax++) for (const hi of [0, 1]) {
        const A = bx[i], B2 = bx[j], pa = hi ? A.b.mx[ax] : A.b.mn[ax], pb = hi ? B2.b.mx[ax] : B2.b.mn[ax];
        if (Math.abs(pa - pb) > 5e-3) continue;
        let ov = 1;
        for (let k = 0; k < 3; k++) if (k !== ax) {
          const o = Math.min(A.b.mx[k], B2.b.mx[k]) - Math.max(A.b.mn[k], B2.b.mn[k]);
          if (o <= 0.01) {
            ov = 0;
            break;
          }
          ov *= o;
        }
        if (ov <= 3e-3) continue;
        const small = A.b.vol <= B2.b.vol ? A : B2, d = hi ? 0.012 : -0.012;
        for (let v = ax; v < 108; v += 3) small.p.pos[v] += d;
        small.b.mn[ax] += d;
        small.b.mx[ax] += d;
        moved = true;
      }
      if (!moved) break;
    }
    return parts;
  }
  var vus, MAX_VUS, DETAIL, BUDGET;
  var init_geo = __esm({
    "common/vehicles/geo.js"() {
      vus = /* @__PURE__ */ new Map();
      MAX_VUS = 1500;
      DETAIL = { high: 0.17, normal: 0.26, low: 0.42 };
      BUDGET = { 0.17: 4400, 0.26: 4e3, 0.42: 2800 };
    }
  });

  // common/vehicles/manifest.js
  var manifest;
  var init_manifest = __esm({
    "common/vehicles/manifest.js"() {
      manifest = {
        "vehicles-quaternius/NormalCar1": { type: "gltf", url: "../../assets/models/vehicles-quaternius/NormalCar1.glb" },
        "vehicles-quaternius/NormalCar2": { type: "gltf", url: "../../assets/models/vehicles-quaternius/NormalCar2.glb" },
        "vehicles-quaternius/SportsCar": { type: "gltf", url: "../../assets/models/vehicles-quaternius/SportsCar.glb" },
        "vehicles-quaternius/SportsCar2": { type: "gltf", url: "../../assets/models/vehicles-quaternius/SportsCar2.glb" },
        "vehicles-quaternius/SUV": { type: "gltf", url: "../../assets/models/vehicles-quaternius/SUV.glb" },
        "vehicles-quaternius/Taxi": { type: "gltf", url: "../../assets/models/vehicles-quaternius/Taxi.glb" },
        "vehicles-quaternius/Cop": { type: "gltf", url: "../../assets/models/vehicles-quaternius/Cop.glb" },
        "transports/Bus": { type: "gltf", url: "../../assets/bibliotheque/transports/Bus.glb" },
        "transports/SchoolBus": { type: "gltf", url: "../../assets/bibliotheque/transports/SchoolBus.glb" },
        "transports/Ambulance": { type: "gltf", url: "../../assets/bibliotheque/transports/Ambulance.glb" }
      };
    }
  });

  // common/vehicles/glb.js
  function normalized(THREE, scene, entry) {
    const turned = new THREE.Group(), sized = new THREE.Group(), root2 = new THREE.Group();
    turned.add(scene.clone(true));
    turned.rotation.y = entry.yaw;
    sized.add(turned);
    sized.scale.set(...entry.size);
    root2.add(sized);
    root2.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(root2), c = box2.getCenter(new THREE.Vector3());
    sized.position.set(-c.x, -box2.min.y, -c.z);
    return root2;
  }
  function hsl(hex3) {
    const r = (hex3 >> 16 & 255) / 255, g = (hex3 >> 8 & 255) / 255, b = (hex3 & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h2 = 0;
    if (d) h2 = mx === r ? (g - b) / d % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h2 * 60 + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
  }
  function paletteOf(tex) {
    let f = palettes.get(tex);
    if (f) return f;
    const img = tex.image;
    let data, w, h2, ch;
    if (img && img.data) {
      data = img.data;
      w = img.width;
      h2 = img.height;
      ch = data.length / (w * h2);
    } else {
      const c = document.createElement("canvas");
      w = c.width = img.width;
      h2 = c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      data = g.getImageData(0, 0, w, h2).data;
      ch = 4;
    }
    const flip = !!tex.flipY;
    f = (u, v) => {
      u -= Math.floor(u);
      v -= Math.floor(v);
      const x = Math.min(w - 1, u * w | 0), y = Math.min(h2 - 1, (flip ? 1 - v : v) * h2 | 0), k = (y * w + x) * ch;
      return data[k] << 16 | data[k + 1] << 8 | data[k + 2];
    };
    palettes.set(tex, f);
    return f;
  }
  function bakeScene(THREE, scene, entry) {
    const lib = entry.pack === "transports", quat = lib || entry.pack === "quaternius", s = entry.scale || SCALE[entry.pack], repaint = entry.repaint !== false;
    if (lib) scene = normalized(THREE, scene, entry);
    scene.updateMatrixWorld(true);
    const tris = [], wheelMeshes = [], v3 = new THREE.Vector3(), nm = new THREE.Matrix3(), tcol = new THREE.Color();
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const g = o.geometry, P2 = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, idx = g.index, M = o.matrixWorld, mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const name = o.name || o.parent && o.parent.name || "", isWheel = /^wheel-(front|back)-(left|right)$/.test(name);
      nm.getNormalMatrix(M);
      const pal = mat && mat.map ? paletteOf(mat.map) : null;
      let matHex = 13421772;
      if (mat && mat.color) {
        tcol.copy(mat.color).convertLinearToSRGB();
        matHex = tcol.getHex();
      }
      const n = idx ? idx.count : P2.count, get = (i) => idx ? idx.getX(i) : i;
      const list = isWheel ? [] : tris;
      for (let t = 0; t < n; t += 3) {
        const a = get(t), b = get(t + 1), c = get(t + 2), pp = [], nn = [];
        for (const i of [a, b, c]) {
          v3.fromBufferAttribute(P2, i).applyMatrix4(M);
          pp.push(v3.x, v3.y, v3.z);
          v3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
          nn.push(v3.x, v3.y, v3.z);
        }
        let hex3 = matHex;
        if (pal && UV) hex3 = pal((UV.getX(a) + UV.getX(b) + UV.getX(c)) / 3, (UV.getY(a) + UV.getY(b) + UV.getY(c)) / 3);
        list.push({ P: pp, N: nn, hex: hex3, mat: mat ? mat.name || "" : "" });
      }
      if (isWheel) {
        const c = new THREE.Vector3().setFromMatrixPosition(M);
        wheelMeshes.push({ name, c, tris: list });
      }
    });
    let flip = !quat;
    if (quat) {
      let z = 0, k = 0;
      for (const t of tris) if (/headlight|whitelight/i.test(t.mat)) {
        z += (t.P[2] + t.P[5] + t.P[8]) / 3;
        k++;
      }
      flip = k ? z / k > 0 : false;
    }
    const X = (x) => (flip ? -x : x) * s, Z = (z) => (flip ? -z : z) * s;
    const conv = (t, cx = 0, cy = 0, cz = 0) => {
      const P2 = [], N = [];
      for (let i = 0; i < 9; i += 3) {
        P2.push(X(t.P[i]) - cx, t.P[i + 1] * s - cy, Z(t.P[i + 2]) - cz);
        N.push(flip ? -t.N[i] : t.N[i], t.N[i + 1], flip ? -t.N[i + 2] : t.N[i + 2]);
      }
      return { P: P2, N, hex: t.hex, mat: t.mat };
    };
    const cen = (t) => [(t.P[0] + t.P[3] + t.P[6]) / 3, (t.P[1] + t.P[4] + t.P[7]) / 3, (t.P[2] + t.P[5] + t.P[8]) / 3];
    let T3 = tris.map((t) => conv(t));
    let minY = 9;
    for (const t of T3) for (let i = 1; i < 9; i += 3) minY = Math.min(minY, t.P[i]);
    const lift = quat && minY < 0 ? -minY : 0;
    if (lift) for (const t of T3) for (let i = 1; i < 9; i += 3) t.P[i] += lift;
    const quatWheels = [];
    if (quat) {
      const key5 = (x, y, z) => Math.round(x * 200) + "," + Math.round(y * 200) + "," + Math.round(z * 200), parent = /* @__PURE__ */ new Map();
      const find = (a) => {
        let r = a;
        while (parent.get(r) !== r) r = parent.get(r);
        while (parent.get(a) !== r) {
          const n = parent.get(a);
          parent.set(a, r);
          a = n;
        }
        return r;
      };
      const blk = [], tire = entry.tire || /^black$/i;
      T3.forEach((t, i) => {
        if (tire.test(t.mat)) blk.push(i);
      });
      for (const i of blk) for (let k = 0; k < 9; k += 3) {
        const kk = key5(T3[i].P[k], T3[i].P[k + 1], T3[i].P[k + 2]);
        if (!parent.has(kk)) parent.set(kk, kk);
      }
      for (const i of blk) {
        const t = T3[i], k0 = key5(t.P[0], t.P[1], t.P[2]);
        for (const k of [3, 6]) {
          const a = find(k0), b = find(key5(t.P[k], t.P[k + 1], t.P[k + 2]));
          if (a !== b) parent.set(b, a);
        }
      }
      const comps = /* @__PURE__ */ new Map();
      for (const i of blk) {
        const r = find(key5(T3[i].P[0], T3[i].P[1], T3[i].P[2]));
        let c = comps.get(r);
        if (!c) comps.set(r, c = { ids: [], mn: [9, 9, 9], mx: [-9, -9, -9] });
        c.ids.push(i);
        for (let k = 0; k < 9; k += 3) for (let a = 0; a < 3; a++) {
          c.mn[a] = Math.min(c.mn[a], T3[i].P[k + a]);
          c.mx[a] = Math.max(c.mx[a], T3[i].P[k + a]);
        }
      }
      const wh = [...comps.values()].filter((c) => {
        const dx = c.mx[0] - c.mn[0], dy = c.mx[1] - c.mn[1], dz = c.mx[2] - c.mn[2], cx = (c.mx[0] + c.mn[0]) / 2;
        return dy > 0.35 && dy < 0.9 && Math.abs(dz - dy) < 0.25 * dy && dx < 0.45 && c.mn[1] < 0.15 && Math.abs(cx) > 0.4;
      });
      if (wh.length === 4) {
        const drop = /* @__PURE__ */ new Set(), zc = wh.reduce((a, c) => a + (c.mx[2] + c.mn[2]) / 2, 0) / 4;
        for (const c of wh) {
          const cx = (c.mx[0] + c.mn[0]) / 2, cy = (c.mx[1] + c.mn[1]) / 2, cz = (c.mx[2] + c.mn[2]) / 2, ids = [...c.ids];
          T3.forEach((t, i) => {
            if (!lib && /^grey$/i.test(t.mat)) {
              const m = cen(t);
              if (m[0] > c.mn[0] - 0.05 && m[0] < c.mx[0] + 0.05 && m[1] > c.mn[1] - 0.02 && m[1] < c.mx[1] + 0.02 && m[2] > c.mn[2] - 0.02 && m[2] < c.mx[2] + 0.02) ids.push(i);
            }
          });
          const g = /* @__PURE__ */ new Map();
          for (const i of ids) {
            drop.add(i);
            const t = T3[i], P2 = [], N = t.N;
            for (let k = 0; k < 9; k += 3) P2.push(t.P[k] - cx, t.P[k + 1] - cy, t.P[k + 2] - cz);
            let e = g.get(t.hex);
            if (!e) g.set(t.hex, e = { pos: [], nor: [] });
            e.pos.push(...P2);
            e.nor.push(...N);
          }
          quatWheels.push({ x: cx, y: cy, z: cz, front: cz < zc, r: (c.mx[1] - c.mn[1]) / 2, parts: [...g.entries()].map(([hex3, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex: hex3, tag: "", layer: "fixed" })) });
        }
        T3 = T3.filter((_, i) => !drop.has(i));
      }
    }
    const bb = { x: 0, y: 0, zmin: 9, zmax: -9 };
    for (const t of T3) for (let i = 0; i < 9; i += 3) {
      bb.x = Math.max(bb.x, Math.abs(t.P[i]));
      bb.y = Math.max(bb.y, t.P[i + 1]);
      bb.zmin = Math.min(bb.zmin, t.P[i + 2]);
      bb.zmax = Math.max(bb.zmax, t.P[i + 2]);
    }
    const L2 = bb.zmax - bb.zmin, H2 = bb.y;
    const area = (t) => {
      const a = t.P, ux = a[3] - a[0], uy = a[4] - a[1], uz = a[5] - a[2], vx = a[6] - a[0], vy = a[7] - a[1], vz = a[8] - a[2];
      return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    };
    const cls = new Array(T3.length).fill("fixed");
    let paintHue = null;
    if (!quat) {
      const bins = new Array(12).fill(0), total = T3.reduce((a, t) => a + area(t), 0), hs = [];
      T3.forEach((t, i) => {
        const c = hsl(t.hex);
        if (c.h >= 185 && c.h <= 232 && c.l > 0.8) {
          cls[i] = "glass";
          return;
        }
        if (c.s > 0.35 && c.l > 0.25 && c.l < 0.9) {
          const a = area(t);
          bins[Math.floor(c.h / 30) % 12] += a;
          hs.push([c.h, a]);
        }
      });
      if (repaint) {
        let best = -1, bv = 0;
        for (let b = 0; b < 12; b++) {
          const v = bins[(b + 11) % 12] + bins[b] + bins[(b + 1) % 12];
          if (v > bv) {
            bv = v;
            best = b;
          }
        }
        if (best >= 0 && bv > 0.06 * total) {
          let sx = 0, sy = 0;
          for (const [h2, a] of hs) if (hueDist(h2, best * 30 + 15) <= 45) {
            sx += Math.cos(h2 * Math.PI / 180) * a;
            sy += Math.sin(h2 * Math.PI / 180) * a;
          }
          paintHue = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360;
          T3.forEach((t, i) => {
            const c = hsl(t.hex);
            if (cls[i] === "fixed" && c.s > 0.3 && c.l > 0.25 && c.l < 0.92 && hueDist(c.h, paintHue) <= 24) cls[i] = "paint";
          });
        }
      }
    } else if (lib) {
      T3.forEach((t, i) => {
        const m = t.mat.toLowerCase(), c = cen(t), rear = c[2] > (bb.zmin + bb.zmax) / 2;
        if (rear && c[1] > 0.93 * H2 && /^(red|windows)$/.test(m)) cls[i] = m === "red" ? "siren_a" : "siren_b";
        else if (/window/.test(m)) cls[i] = "glass";
        else if (/^lights$/.test(m)) cls[i] = rear ? "tail" : "head";
        else if (repaint && entry.paint && entry.paint.test(t.mat)) cls[i] = "paint";
      });
      if (entry.glassOut) T3.forEach((t, i) => {
        const c = cen(t);
        if (cls[i] === "glass" && Math.abs(t.N[0]) > 0.7) for (let k = 0; k < 9; k += 3) t.P[k] += Math.sign(c[0]) * entry.glassOut;
      });
    } else {
      T3.forEach((t, i) => {
        const m = t.mat.toLowerCase(), c = cen(t);
        if (/window/.test(m)) cls[i] = "glass";
        else if (/headlight|whitelight/.test(m)) cls[i] = c[2] < (bb.zmin + bb.zmax) / 2 ? "head" : "rev";
        else if (/taillight|redlight/.test(m)) cls[i] = "tail";
        else if (/bluelight/.test(m)) cls[i] = "siren_b";
        else if (/black|grey|gray|dark(?!orange)|tire|wheel|chrome|metal/.test(m)) cls[i] = "fixed";
        else cls[i] = repaint ? "paint" : "fixed";
      });
    }
    if (!quat) T3.forEach((t, i) => {
      if (cls[i] !== "fixed") return;
      const c = hsl(t.hex), z = cen(t)[2], y = cen(t)[1];
      if (y > 0.8 * H2) return;
      if (z < bb.zmin + 0.3 * s && c.h >= 38 && c.h <= 65 && c.s > 0.75 && c.l > 0.5) cls[i] = "head";
      else if (z > bb.zmax - 0.3 * s && (c.h <= 8 || c.h >= 350) && c.s > 0.5 && c.l > 0.35 && c.l < 0.68 && (paintHue === null || hueDist(paintHue, 0) > 16)) cls[i] = "tail";
    });
    const parts = [], groups = /* @__PURE__ */ new Map();
    T3.forEach((t, i) => {
      const c = cls[i], lamp = c === "head" || c === "tail" || c === "rev" || c === "siren_a" || c === "siren_b";
      if (lamp) return;
      const layer = c === "paint" ? "paint" : "fixed", tag = c === "glass" ? "glass" : "", hex3 = c === "paint" ? 16777215 : t.hex, key5 = layer + "|" + tag + "|" + hex3;
      let g = groups.get(key5);
      if (!g) groups.set(key5, g = { pos: [], nor: [], hex: hex3, tag, layer });
      g.pos.push(...t.P);
      g.nor.push(...t.N);
    });
    for (const g of groups.values()) parts.push({ pos: Float32Array.from(g.pos), nor: Float32Array.from(g.nor), hex: g.hex, tag: g.tag, layer: g.layer });
    const idxOf = (c) => T3.map((_, i) => i).filter((i) => cls[i] === c);
    const W22 = bb.x, lw = 0.3 * s, lh = 0.1 * s;
    const lampGeom = (tag) => {
      const ids = idxOf(tag), pos = [], nor = [], sides = { l: false, r: false };
      let sx = 0, sy = 0, n = 0;
      for (const i of ids) {
        const t = T3[i], c = cen(t);
        pos.push(...t.P);
        nor.push(...t.N);
        sides[c[0] < 0 ? "l" : "r"] = true;
        sx += Math.abs(c[0]);
        sy += c[1];
        n++;
      }
      if (n) parts.push({ pos: Float32Array.from(pos), nor: Float32Array.from(nor), hex: tag === "tail" ? 12852252 : tag === "head" ? 16773577 : T3[ids[0]].hex, tag, layer: "lamp" });
      return { sides, x: n ? sx / n : 0.3 * W22, y: n ? sy / n : 0.5 * H2, n };
    };
    const hd = lampGeom("head"), tl = lampGeom("tail");
    const fillBoxes = (tag, info, zEdge, inward, hex3) => {
      for (const [side, sg] of [["l", -1], ["r", 1]]) if (!info.sides[side]) parts.push(boxPart(THREE, [sg * (info.n ? info.x : 0.3 * W22), info.n ? info.y : 0.5 * H2, zEdge + inward * 0.01], [lw, lh, 0.06], hex3, tag, "lamp"));
    };
    fillBoxes("head", hd, bb.zmin - 0.015, 1, 16773577);
    fillBoxes("tail", tl, bb.zmax + 0.015, -1, 12852252);
    const lampInfo = { lx: tl.n ? tl.x : hd.n ? hd.x : 0.3 * W22, ly: tl.n ? tl.y : hd.n ? hd.y : 0.5 * H2 };
    if (quat) lampGeom("rev");
    else for (const sg of [-1, 1]) parts.push(boxPart(THREE, [sg * lampInfo.lx * 0.62, Math.max(0.2 * H2, lampInfo.ly - 0.22 * s), bb.zmax + 0.012], [lw * 0.5, lh * 0.7, 0.05], 3485740, "rev", "lamp"));
    if (quat) {
      lampGeom("siren_b");
      lampGeom("siren_a");
    }
    if (quat && !idxOf("rev").length) for (const sg of [-1, 1]) parts.push(boxPart(THREE, [sg * lampInfo.lx * 0.62, Math.max(0.2 * H2, lampInfo.ly - 0.2 * s), bb.zmax + 0.012], [lw * 0.5, lh * 0.7, 0.05], 3485740, "rev", "lamp"));
    const rv = lampInfo;
    const wheels = [];
    for (const w of wheelMeshes) {
      const cx = X(w.c.x), cy = w.c.y * s + lift, cz = Z(w.c.z), wt = w.tris.map((t) => conv(t, cx, cy - lift, cz)), g = /* @__PURE__ */ new Map();
      for (const t of wt) {
        let e = g.get(t.hex);
        if (!e) g.set(t.hex, e = { pos: [], nor: [] });
        e.pos.push(...t.P);
        e.nor.push(...t.N);
      }
      const wp = [...g.entries()].map(([hex3, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex: hex3, tag: "", layer: "fixed" }));
      let ymax = -9;
      for (const t of wt) for (let i = 1; i < 9; i += 3) ymax = Math.max(ymax, t.P[i]);
      wheels.push({ x: cx, y: cy, z: cz, front: /front/.test(w.name), r: ymax, parts: wp });
    }
    for (const w of quatWheels) wheels.push(w);
    for (const w of wheels) bb.x = Math.max(bb.x, Math.abs(w.x) + 0.15 * s);
    const fw = wheels.filter((w) => w.front), rw = wheels.filter((w) => !w.front), mean = (a, k) => a.reduce((q, w) => q + w[k], 0) / Math.max(1, a.length);
    const dims = { length: L2, width: bb.x * 2, height: H2, zFront: bb.zmin, zBack: bb.zmax, wheelBase: wheels.length >= 4 ? Math.abs(mean(rw, "z") - mean(fw, "z")) : 0.62 * L2, track: wheels.length ? mean(wheels.map((w) => ({ a: Math.abs(w.x) })), "a") : 0.42 * bb.x * 2 };
    const glassIdx = idxOf("glass");
    let gy0 = 9, gy1 = -9, gz0 = 9, gz1 = -9, gx = 0;
    for (const i of glassIdx) for (let k = 0; k < 9; k += 3) {
      const P2 = T3[i].P;
      gy0 = Math.min(gy0, P2[k + 1]);
      gy1 = Math.max(gy1, P2[k + 1]);
      gz0 = Math.min(gz0, P2[k + 2]);
      gz1 = Math.max(gz1, P2[k + 2]);
      gx = Math.max(gx, Math.abs(P2[k]));
    }
    const hasGlass = glassIdx.length > 0;
    let rz0 = 9, rz1 = -9;
    if (hasGlass) for (const i of glassIdx) for (let k = 0; k < 9; k += 3) {
      const P2 = T3[i].P;
      if (P2[k + 1] > gy1 - 0.06 * s) {
        rz0 = Math.min(rz0, P2[k + 2]);
        rz1 = Math.max(rz1, P2[k + 2]);
      }
    }
    const interior = hasGlass ? { hasCabin: true, cabW: gx * 2, zmin: gz0, zmax: gz1, top: gy1, belt: gy0, roofZ0: rz0, roofZ1: rz1, eye: null } : { hasCabin: false, cabW: bb.x * 1.6, eye: [-bb.x * 0.2, H2 * 0.7, bb.zmin + L2 * 0.3] };
    if (hasGlass) interior.eye = [-gx * 0.4, gy0 + 0.5 * (gy1 - gy0), Math.min(rz0 + 0.3 * s, gz1 - 0.45 * s)];
    let hy = 0, hz = 0, hn = 0;
    for (const t of T3) {
      const c = cen(t);
      if (c[2] < bb.zmin + 0.38 * L2 && c[2] < (hasGlass ? gz0 : bb.zmin + 0.3 * L2) && Math.abs(c[0]) < 0.4 * bb.x && t.N[1] > 0.5) {
        hy = Math.max(hy, c[1]);
        hz += c[2];
        hn++;
      }
    }
    const hoodZ = hn ? hz / hn : bb.zmin + 0.25 * L2, hoodY = hn ? hy : 0.6 * H2;
    const midZ = hasGlass ? (gz0 + gz1) / 2 : (bb.zmin + bb.zmax) / 2, beltY = hasGlass ? gy0 : 0.5 * H2;
    const anchors = { hood: [0, hoodY + 0.05, hoodZ], door_l: [-bb.x, beltY - 0.15 * s, midZ], door_r: [bb.x, beltY - 0.15 * s, midZ], bumper_f: [0, 0.25 * H2, bb.zmin], bumper_r: [0, 0.25 * H2, bb.zmax], mirror_l: [-bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ], mirror_r: [bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ] };
    const glassHex = glassIdx.length ? T3[glassIdx[0]].hex : 989992;
    return { id: entry.id, lineFixed: lib, parts, wheels, dims, interior, lamps: { lx: rv.lx, ly: rv.ly, hz: bb.zmin - 0.02, tz: bb.zmax + 0.02 }, anchors, hoodAnchor: anchors.hood, hoodExtent: [Math.max(0.6, 0.55 * bb.x * 2), Math.max(0.6, hasGlass ? gz0 - bb.zmin - 0.3 : 0.25 * L2)], glassHex, paintable: parts.some((p) => p.layer === "paint"), scale: s };
  }
  function glbTemplateFor(THREE, id, spec, detailLen, budget) {
    const b = mapOf(bakedStore, THREE).get(id);
    if (!b) return null;
    const parts = b.parts.map((p) => ({ ...p }));
    if (!parts.some((p) => p.layer === "paint")) parts.push({ pos: new Float32Array(9), nor: Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0]), hex: 16777215, tag: "", layer: "paint" });
    const layers = refineAssemble(THREE, parts, detailLen * (b.lineFixed ? 2.2 : 1), budget, false);
    const wheelGeos = b.wheels.map((w) => {
      const a = assemble(w.parts, THREE), g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(a.pos, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(a.nor, 3));
      g.setAttribute("color", new THREE.BufferAttribute(a.col, 3));
      g.computeBoundingSphere();
      g.userData.shared = true;
      return g;
    });
    const d = b.dims, ip = { ...b.interior };
    return {
      spec: { ...spec, w: d.width, wheelR: b.wheels.length ? b.wheels[0].r : spec.wheelR },
      style: "lowpoly",
      layers,
      glb: true,
      source: "glb",
      lineFixed: b.lineFixed,
      paintable: b.paintable,
      glassHex: b.glassHex,
      anchors: b.anchors,
      scale: b.scale,
      wheels: b.wheels.map((w) => [w.x, w.z, w.front, w.r]),
      wheelY: b.wheels.map((w) => w.y),
      wheelGeos,
      rearMarks: b.wheels.length ? [] : [[-d.track, d.zBack - 0.5 * d.wheelBase * 0.3], [d.track, d.zBack - 0.5 * d.wheelBase * 0.3]],
      dims: { ...d },
      interior: ip,
      lamps: b.lamps,
      hoodExtent: b.hoodExtent,
      hoodAnchor: b.hoodAnchor,
      triangles: Object.values(layers).reduce((a, l) => a + l.count / 3, 0)
    };
  }
  async function preloadVehicles(ctx2, models = "all", onProgress) {
    const THREE = ctx2.THREE, ids = (models === "all" ? Object.keys(GLB_ENTRIES) : models).filter((id) => GLB_ENTRIES[id]);
    if (!ctx2.loader || !ctx2.loader.register || !ctx2.loader.load) return { loaded: ids.filter((id) => hasGlb(THREE, id)), failed: ids.filter((id) => !hasGlb(THREE, id)).map((id) => ({ id, reason: "pas de chargeur (ctx.loader)" })) };
    if (!registered.has(ctx2.loader)) {
      ctx2.loader.register(manifest, window.__RW_BASE + "common/vehicles/glb.js");
      registered.add(ctx2.loader);
    }
    const keys = [...new Set(ids.map((id) => GLB_ENTRIES[id].src))], failed = [];
    let loadErr = null;
    try {
      await ctx2.loader.load(keys, onProgress);
    } catch (e) {
      loadErr = e.message;
    }
    const loaded = [];
    for (const id of ids) {
      if (hasGlb(THREE, id)) {
        loaded.push(id);
        continue;
      }
      const v = ctx2.loader.get(GLB_ENTRIES[id].src);
      if (!v) {
        failed.push({ id, reason: loadErr || "mod\xE8le non charg\xE9" });
        continue;
      }
      try {
        storeBaked(THREE, id, v.scene);
        loaded.push(id);
      } catch (e) {
        failed.push({ id, reason: e.message });
      }
    }
    return { loaded, failed };
  }
  function storeBaked(THREE, id, scene) {
    const baked = bakeScene(THREE, scene, { ...GLB_ENTRIES[id], id });
    mapOf(bakedStore, THREE).set(id, baked);
    return baked;
  }
  function requestGlb(ctx2, id) {
    if (!ctx2.loader || !ctx2.loader.register || !GLB_ENTRIES[id]) return;
    let set = pending.get(ctx2.loader);
    if (!set) pending.set(ctx2.loader, set = /* @__PURE__ */ new Set());
    if (set.has(id) || hasGlb(ctx2.THREE, id)) return;
    set.add(id);
    preloadVehicles(ctx2, [id]).then((r) => {
      if (ctx2.events && r.loaded.length) ctx2.events.emit("vehicles:glb", r);
    }, () => {
    });
  }
  var GLB_ENTRIES, SCALE, bakedStore, registered, mapOf, hasGlb, hueDist, palettes, pending;
  var init_glb = __esm({
    "common/vehicles/glb.js"() {
      init_geo();
      init_manifest();
      GLB_ENTRIES = {
        sedan: { src: "vehicles-quaternius/NormalCar1", pack: "quaternius" },
        berline_b: { src: "vehicles-quaternius/NormalCar2", pack: "quaternius" },
        sport: { src: "vehicles-quaternius/SportsCar", pack: "quaternius" },
        coupe: { src: "vehicles-quaternius/SportsCar2", pack: "quaternius" },
        suv: { src: "vehicles-quaternius/SUV", pack: "quaternius" },
        taxi: { src: "vehicles-quaternius/Taxi", pack: "quaternius", repaint: false },
        police_patrol: { src: "vehicles-quaternius/Cop", pack: "quaternius", repaint: false },
        // Public Transport Pack (Quaternius, CC0). yaw : amène l'avant sur −Z ; size : échelle [largeur, hauteur, longueur] (hauteur = longueur : roues rondes) ;
        // tire : matériau des roues ; paint : seul matériau repeint.
        bus: { src: "transports/Bus", pack: "transports", yaw: -Math.PI / 2, size: [1.45, 1.8, 1.8], tire: /^material$/i, paint: /^top$/i, glassOut: 0.07 },
        // car scolaire : variante du bus (vehicle.js), livrée jaune fixe
        bus_scolaire: { src: "transports/SchoolBus", pack: "transports", yaw: -Math.PI / 2, size: [1.36, 1.45, 1.45], tire: /^wheel$/i, repaint: false, glassOut: 0.07 },
        ambulance: { src: "transports/Ambulance", pack: "transports", yaw: Math.PI, size: [0.78, 0.85, 0.85], tire: /^material$/i, repaint: false }
      };
      SCALE = { kenney: 1.5, quaternius: 1.05, transports: 1 };
      bakedStore = /* @__PURE__ */ new WeakMap();
      registered = /* @__PURE__ */ new WeakSet();
      mapOf = (store2, THREE) => {
        let m = store2.get(THREE);
        if (!m) store2.set(THREE, m = /* @__PURE__ */ new Map());
        return m;
      };
      hasGlb = (THREE, id) => mapOf(bakedStore, THREE).has(id);
      hueDist = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
      palettes = /* @__PURE__ */ new WeakMap();
      pending = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/vehicles/build.js
  function resolveSpec(id, tier = 0) {
    let raw = ALL[id];
    if (!raw) throw new Error("V\xE9hicule inconnu : \xAB " + id + " \xBB. Disponibles : " + MODEL_IDS.join(", "));
    let t;
    if (raw.tiers) {
      t = Math.max(0, Math.min(raw.tiers.length - 1, tier | 0));
      raw = { ...raw, ...raw.tiers[t], tier: t, tiers: void 0 };
    }
    const chain = [];
    for (let s = raw; s; s = s.base ? ALL[s.base] : null) chain.unshift(s);
    const spec = Object.assign({}, ...chain);
    spec.id = id;
    spec.tier = t;
    spec.extrasList = chain.map((s) => s.extras).filter(Boolean);
    return spec;
  }
  function getTemplate(THREE, id, style, detail = "normal", source = "auto", tier = 0, glbId = id) {
    let m = cache3.get(THREE);
    if (!m) cache3.set(THREE, m = /* @__PURE__ */ new Map());
    const spec = resolveSpec(id, tier), dl = DETAIL[detail] || DETAIL.normal;
    if (source !== "code" && style === "lowpoly") {
      const key6 = glbId + "|glb|" + detail;
      let t2 = m.get(key6);
      if (!t2) {
        t2 = glbTemplateFor(THREE, glbId, spec, dl, BUDGET[dl] || 9500);
        if (t2) m.set(key6, t2);
      }
      if (t2) return t2;
    }
    const key5 = id + "|" + style + "|" + detail + "|" + (spec.tier ?? 0);
    let t = m.get(key5);
    if (!t) m.set(key5, t = buildTemplate(THREE, spec, style, dl));
    return t;
  }
  function buildTemplate(THREE, spec, style, detailLen) {
    const vox = style === "voxel", parts = [], S2 = { w: spec.w, hex: 16777215 };
    const add = (x, y, z, w2, h2, d, hex3, tag, layer) => parts.push(boxPart(THREE, [x, y, z], [w2, h2, d], hex3, tag, layer));
    const w = spec.w, sill = spec.sill ?? 0.32;
    let zf, zb;
    const body = spec.body;
    if (body && spec.cabin && !spec.flatCabin) {
      const ref = Math.min(...spec.cabin.map((p) => p[1]));
      spec = { ...spec, cabin: spec.cabin.map(([z, y]) => [z, y > ref + 1e-6 ? ref + (y - ref) * (spec.cabinScale ?? 1.25) : y]) };
    }
    if (body) {
      zf = body[0][0];
      zb = body[body.length - 1][0];
      const shape = [[zf, sill], ...body, [zb, sill]];
      if (!vox) {
        parts.push(profilePart(THREE, shape, w, 0.1, 16777215, "", "paint", 40));
        if (spec.cabin) parts.push(profilePart(THREE, spec.cabin, spec.cabW, 0.04, GLASS3, "glass", "fixed", 40));
        if (spec.cabin) {
          const top2 = spec.cabin.reduce((a, p) => Math.max(a, p[1]), 0);
          const roofZ = spec.cabin.filter((p) => p[1] > top2 - 0.06).map((p) => p[0]);
          parts.push(profilePart(THREE, [[Math.min(...roofZ) - 0.1, top2 - 0.05], [Math.min(...roofZ), top2 + 0.03], [Math.max(...roofZ), top2 + 0.03], [Math.max(...roofZ) + 0.1, top2 - 0.05]], spec.cabW + 0.04, 0.04, 16777215, "roof", "paint", 40));
        }
      } else {
        const cell = Math.max(0.36, (zb - zf) / 11);
        for (let z = zf; z < zb - 1e-6; z += cell) {
          const zc = Math.min(zb, z + cell / 2), d = Math.min(cell, zb - z), top2 = topAt(body, zc);
          add(0, (sill + top2) / 2, zc - 0, w, top2 - sill, d + 1e-3, 16777215, "", "paint");
          parts[parts.length - 1].layer = "paint";
        }
        if (spec.cabin) {
          const zs = spec.cabin.map((p) => p[0]), z0 = Math.min(...zs), z1 = Math.max(...zs), cc = Math.max(0.36, (z1 - z0) / 5);
          let topAll = 0;
          for (let z = z0; z < z1 - 1e-6; z += cc) {
            const zc = Math.min(z1, z + cc / 2), r = columnRange(spec.cabin, zc);
            if (!r) continue;
            const d = Math.min(cc, z1 - z);
            add(0, (r[0] + r[1]) / 2, zc, spec.cabW, r[1] - r[0], d + 1e-3, GLASS3, "glass", "fixed");
            topAll = Math.max(topAll, r[1]);
          }
          add(0, topAll + 0.05, (z0 + z1) / 2, spec.cabW + 0.04, 0.1, z1 - z0 - 0.1, 16777215, "roof", "paint");
        }
      }
    } else {
      zf = spec.len[0];
      zb = spec.len[1];
    }
    S2.zf = zf;
    S2.zb = zb;
    if (spec.parts) spec.parts(add, S2);
    for (const ex of spec.extrasList) ex(add, S2);
    const sideTop = (z) => body ? topAt(body, z) : sill + 1;
    if (body && spec.hood !== false && spec.cabin) {
      const z0 = zf + 0.4, z1 = Math.min(...spec.cabin.map((p) => p[0])) - 0.05;
      if (z1 > z0 + 0.4) {
        const y0 = sideTop(z0), y1 = sideTop(z1), L3 = Math.hypot(z1 - z0, y1 - y0);
        parts.push(boxPart(THREE, [0, (y0 + y1) / 2 + 0.1 + 5e-3, (z0 + z1) / 2], [w - 0.28, 0.05, L3], 16777215, "hood", "paint", [-Math.atan2(y1 - y0, z1 - z0), 0, 0]));
        S2.hood = [0, (y0 + y1) / 2 + 0.2, (z0 + z1) / 2];
      }
    }
    if (body && spec.door !== false && spec.cabin) {
      const dz = spec.door || [Math.min(...spec.cabin.map((p) => p[0])) + 0.1, Math.max(...spec.cabin.map((p) => p[0])) - 0.3];
      const zc = (dz[0] + dz[1]) / 2, top2 = sideTop(zc) + 0.05, h2 = top2 - sill;
      for (const s of [-1, 1]) parts.push(boxPart(THREE, [s * (w / 2 + 5e-3), sill + h2 / 2, zc], [0.05, h2, dz[1] - dz[0]], 16777215, "door_" + (s < 0 ? "l" : "r"), "paint"));
    }
    if (spec.bumper !== false) {
      const bh = 0.22, by = sill + bh / 2 - 0.06, bw = (spec.boxed ? w : w) * 0.96;
      parts.push(boxPart(THREE, [0, by, zf - 0.06], [bw, bh, 0.16], TRIM4, "bumper_f", "fixed"), boxPart(THREE, [0, by, zb + 0.06], [bw, bh, 0.16], TRIM4, "bumper_r", "fixed"));
    }
    if (spec.mirrors !== false && body && spec.cabin) {
      const zm = Math.min(...spec.cabin.map((p) => p[0])) + 0.2, ym = sideTop(zm) + 0.2;
      for (const s of [-1, 1]) parts.push(boxPart(THREE, [s * (w / 2 + 0.1), ym, zm], [0.14, 0.11, 0.07], TRIM4, "mirror_" + (s < 0 ? "l" : "r"), "fixed"));
    }
    const L2 = spec.lights || {}, lx = L2.x ?? w * 0.31, lw = L2.w ?? 0.36;
    const hz = L2.hz ?? (body ? zf - 0.115 : zf - 0.03), tz = L2.tz ?? (body ? zb + 0.115 : zb + 0.03), ly = L2.y ?? (body ? topAt(body, zf + 0.25) - 0.15 : sill + 0.5);
    if (!spec.bike) for (const s of [-1, 1]) {
      parts.push(boxPart(THREE, [s * lx, ly, hz], [lw, 0.12, 0.06], HEADC, "head", "lamp"), boxPart(THREE, [s * lx, ly + 0.02, tz], [lw, 0.12, 0.06], TAILC, "tail", "lamp"), boxPart(THREE, [s * (lx - lw * 0.3), ly - 0.2, tz + 0.01], [lw * 0.5, 0.07, 0.05], REVC, "rev", "lamp"));
    }
    else {
      parts.push(boxPart(THREE, [0, ly, hz], [lw, 0.14, 0.06], HEADC, "head", "lamp"), boxPart(THREE, [0, ly, tz], [lw, 0.1, 0.06], TAILC, "tail", "lamp"), boxPart(THREE, [0, ly - 0.15, tz], [lw * 0.6, 0.06, 0.05], REVC, "rev", "lamp"));
    }
    separateCoplanar(parts);
    const maxLen = spec.refine ?? detailLen * (zb - zf > 6 ? 1.6 : 1) * (body ? 1 : 1.7);
    const layers = refineAssemble(THREE, parts, maxLen, BUDGET[detailLen] || 9500, !!spec.refine);
    const bb = { minY: 9, maxY: 0, maxX: 0 };
    for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) {
      bb.maxX = Math.max(bb.maxX, Math.abs(p.pos[i]));
      bb.maxY = Math.max(bb.maxY, p.pos[i + 1]);
      bb.minY = Math.min(bb.minY, p.pos[i + 1]);
    }
    const axles = spec.axles || [], wr = spec.wheelR ?? 0.34;
    let bodyX = 0;
    for (const p of parts) {
      if (p.layer === "lamp" || p.tag && p.tag.startsWith("mirror")) continue;
      for (let i = 0; i < p.pos.length; i += 3) if (p.pos[i + 1] > 0.3) bodyX = Math.max(bodyX, Math.abs(p.pos[i]));
    }
    const wideTrack = Math.max(spec.track ?? w / 2 - 0.1, bodyX - (spec.wheelW ?? (style === "voxel" ? 0.34 : 0.3)) / 2 + 0.07);
    let wheels = [];
    if (spec.wheels) wheels = spec.wheels.slice();
    else for (const az of axles) {
      const tr = spec.bike ? 0 : wideTrack;
      if (spec.bike) wheels.push([0, az, az < 0, wr]);
      else for (const s of [-1, 1]) wheels.push([s * tr, az, az === axles[0], az === axles[axles.length - 1] && spec.rear ? spec.rear : wr]);
    }
    const dims = { length: zb - zf, width: bb.maxX * 2, height: bb.maxY, zFront: zf, zBack: zb, wheelBase: axles.length ? axles[axles.length - 1] - axles[0] : zb - zf, track: spec.bike ? spec.track ?? w / 2 : wideTrack };
    const interior = { eye: spec.eye || null, hasCabin: !!(body && spec.cabin), cabW: spec.cabW || w * 0.85 };
    if (body && spec.cabin) {
      const zs = spec.cabin.map((p) => p[0]), z0 = Math.min(...zs), z1 = Math.max(...zs), top2 = Math.max(...spec.cabin.map((p) => p[1]));
      const roofZ = spec.cabin.filter((p) => p[1] > top2 - 0.06).map((p) => p[0]), belt = topAt(body, z0 + 0.15);
      Object.assign(interior, { zmin: z0, zmax: z1, top: top2, belt, roofZ0: Math.min(...roofZ), roofZ1: Math.max(...roofZ) });
      if (!interior.eye) interior.eye = [-spec.cabW * 0.2, belt + 0.1 + 0.25, Math.min(Math.max(Math.min(...roofZ) + 0.35, z0 + 0.52 + 0.1 + 0.55), z1 - 0.45)];
    } else if (!interior.eye) interior.eye = [-w * 0.2, sill + (bb.maxY - sill) * 0.7, zf + (zb - zf) * 0.3];
    const hoodExtent = [Math.max(0.5, w - 0.4), S2.hood ? Math.max(0.6, Math.min(1.4, (S2.hood[2] - zf) * 1.1)) : 0.9];
    if (globalThis.RW_DEBUG_PARTS) globalThis.RW_DEBUG_PARTS[spec.id + "|" + style] = parts.map((p) => ({ tag: p.tag, layer: p.layer, pos: p.raw ? p.raw[0] : p.pos }));
    return { spec, style, layers, wheels, dims, interior, lamps: { lx: spec.bike ? 0 : lx, ly, hz, tz }, hoodExtent, hoodAnchor: S2.hood || [0, sill + 0.6, zf + 0.9], triangles: Object.values(layers).reduce((a, l) => a + l.count / 3, 0) };
  }
  function wheelGeometry(THREE, r, width, style) {
    let m = wheelCache.get(THREE);
    if (!m) wheelCache.set(THREE, m = /* @__PURE__ */ new Map());
    const key5 = r.toFixed(2) + "|" + width.toFixed(2) + "|" + style;
    let g = m.get(key5);
    if (g) return g;
    const parts = [];
    if (style === "voxel") {
      parts.push(cylPart(THREE, [0, 0, 0], r, width, 8, 1250326), cylPart(THREE, [0, 0, 0], r * 0.58, width + 0.05, 6, 10134944), cylPart(THREE, [0, 0, 0], r * 0.2, width + 0.09, 6, 14014942));
    } else {
      const tire = new THREE.CylinderGeometry(r, r, width, 14);
      tire.rotateZ(Math.PI / 2);
      const rim = new THREE.CylinderGeometry(r * 0.62, r * 0.62, width + 0.02, 10);
      rim.rotateZ(Math.PI / 2);
      for (const [geo, hex3] of [[tire, 855311], [rim, 10133928]]) {
        const gg = geo.toNonIndexed();
        parts.push({ pos: Float32Array.from(gg.attributes.position.array), nor: Float32Array.from(gg.attributes.normal.array), hex: hex3, tag: "", layer: "fixed" });
      }
      for (let i = 0; i < 3; i++) {
        const q = boxPart(THREE, [0, 0, 0], [width + 0.04, r * 1.3, 0.07], 12896719, "", "fixed", [i * Math.PI / 3, 0, 0]);
        parts.push(q);
      }
    }
    const a = assemble(parts, THREE);
    g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    g.userData.shared = true;
    m.set(key5, g);
    return g;
  }
  function pieceGeometry(THREE, piece) {
    const parts = [], add = (x, y, z, w, h2, d, hex3) => parts.push(boxPart(THREE, [x, y, z], [w, h2, d], hex3, "", "fixed"));
    piece.parts(add);
    const a = assemble(parts, THREE), g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  var GLASS3, TRIM4, HEADC, TAILC, REVC, ALL, MODEL_IDS, cache3, wheelCache;
  var init_build = __esm({
    "common/vehicles/build.js"() {
      init_catalog();
      init_catalog_voxel();
      init_catalog_glb();
      init_catalog_evo();
      init_geo();
      init_glb();
      GLASS3 = 989992;
      TRIM4 = 1382170;
      HEADC = 16773577;
      TAILC = 12852252;
      REVC = 3485740;
      ALL = { ...REGULAR, ...ORIGINALS, ...GLB_ONLY, ...EVOLUTION };
      MODEL_IDS = Object.keys(ALL);
      cache3 = /* @__PURE__ */ new WeakMap();
      wheelCache = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/vehicles/materials.js
  function sharedMaterials(THREE, style) {
    let m = cache4.get(THREE);
    if (!m) cache4.set(THREE, m = {});
    if (m[style]) return m[style];
    const paints = /* @__PURE__ */ new Map();
    const shared = {
      fixed: new THREE.MeshLambertMaterial({ vertexColors: true }),
      lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
      wheel: new THREE.MeshLambertMaterial({ vertexColors: true }),
      /** burn : 0 neuve · 1 roussie · 2 calcinée */
      paint(hex3, burn = 0) {
        const key5 = hex3 + ":" + burn;
        let p = paints.get(key5);
        if (p) return p;
        const col = burn === 0 ? hex3 : burn === 1 ? mix(hex3, 3814706, 0.55) : 1907482;
        p = style === "voxel" ? new THREE.MeshLambertMaterial({ color: color(col), vertexColors: true }) : new THREE.MeshPhongMaterial({ color: color(col), vertexColors: true, specular: new THREE.Color(burn ? 328965 : 2763306), shininess: burn ? 6 : 55 });
        paints.set(key5, p);
        return p;
      },
      shadow: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      // ombre simplifiée : invisible, mais projette
      disc: new THREE.MeshBasicMaterial({ color: 14014942, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
      // disque flou des rotors
      halo: /* @__PURE__ */ new Map()
    };
    m[style] = shared;
    return shared;
  }
  var cache4, mix;
  var init_materials = __esm({
    "common/vehicles/materials.js"() {
      init_core();
      cache4 = /* @__PURE__ */ new WeakMap();
      mix = (a, b, k) => {
        const f = (s) => (a >> s & 255) * (1 - k) + (b >> s & 255) * k | 0;
        return f(16) << 16 | f(8) << 8 | f(0);
      };
    }
  });

  // common/vehicles/deform.js
  function createDeformer(meshes, lim) {
    const items = meshes.map((m) => {
      const g = m.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array;
      return { g, pos, nor, rest: Float32Array.from(pos), restNor: Float32Array.from(nor), dead: new Uint8Array(pos.length / 3), flag: new Uint8Array(pos.length / 9), hit: [], fn: null, gid: null, groups: null, col: g.attributes.color ? g.attributes.color.array : null, colRest: g.attributes.color ? Float32Array.from(g.attributes.color.array) : null, scuff: false, noScuff: null };
    });
    (lim.scuff || [0]).forEach((i) => {
      if (items[i] && items[i].col) items[i].scuff = true;
    });
    if (lim.glass && items[1] && items[1].scuff) {
      const m = new Uint8Array(items[1].pos.length / 3);
      for (const r of lim.glass) m.fill(1, r.start, r.start + r.count);
      items[1].noScuff = m;
    }
    const queue = [];
    let total = 0;
    const D = {
      items,
      get total() {
        return total;
      },
      get pending() {
        return queue.length;
      },
      /** c = point (repère véhicule), d = direction d'enfoncement unitaire (vers l'intérieur). */
      push(cx, cy, cz, dx, dy, dz, radius, depth) {
        for (const q of queue) if (Math.hypot(q[0] - cx, q[1] - cy, q[2] - cz) < 0.4) {
          q[6] = Math.max(q[6], radius);
          q[7] = Math.min(lim.maxDepth, Math.max(q[7], depth) + 0.2 * Math.min(q[7], depth));
          return;
        }
        if (queue.length < 8) queue.push([cx, cy, cz, dx, dy, dz, radius, depth]);
      },
      process(n = 2) {
        let done = 0;
        while (queue.length && done < n) {
          const q = queue.shift();
          apply(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]);
          done++;
        }
        return done;
      },
      kill(mi, start, count, px, py, pz) {
        const it = items[mi];
        for (let i = start; i < start + count; i++) {
          it.dead[i] = 1;
          it.pos[i * 3] = px;
          it.pos[i * 3 + 1] = py;
          it.pos[i * 3 + 2] = pz;
        }
        it.g.attributes.position.needsUpdate = true;
      },
      /** Remet en place une plage de sommets détachée (réparation d'une pièce). */
      revive(mi, start, count) {
        const it = items[mi];
        for (let i = start; i < start + count; i++) {
          it.dead[i] = 0;
          for (let k = 0; k < 3; k++) {
            it.pos[i * 3 + k] = it.rest[i * 3 + k];
            it.nor[i * 3 + k] = it.restNor[i * 3 + k];
          }
        }
        it.fn = null;
        it.g.attributes.position.needsUpdate = true;
        it.g.attributes.normal.needsUpdate = true;
      },
      /** Efface les éraflures de la peinture (sans toucher aux creux). */
      cleanPaint() {
        for (const it of items) if (it.scuff) {
          it.col.set(it.colRest);
          it.g.attributes.color.needsUpdate = true;
        }
      },
      /** Remet la tôle en forme : k = 1 → neuve. */
      relax(k) {
        for (const it of items) {
          if (k >= 0.999) {
            for (let i = 0; i < it.pos.length; i++) if (!it.dead[i / 3 | 0]) {
              it.pos[i] = it.rest[i];
              it.nor[i] = it.restNor[i];
            }
            it.fn = null;
            if (it.scuff) {
              it.col.set(it.colRest);
              it.g.attributes.color.needsUpdate = true;
            }
          } else {
            if (it.scuff) {
              for (let i = 0; i < it.col.length; i++) it.col[i] += (it.colRest[i] - it.col[i]) * k;
              it.g.attributes.color.needsUpdate = true;
            }
            for (let i = 0; i < it.pos.length; i++) if (!it.dead[i / 3 | 0]) it.pos[i] += (it.rest[i] - it.pos[i]) * k;
            prepare(it);
            for (let t = 0; t < it.pos.length / 9; t++) faceNormal(it, t, true);
            smoothGroups(it, it.groups.keys());
          }
          it.g.attributes.position.needsUpdate = true;
          it.g.attributes.normal.needsUpdate = true;
        }
        total *= 1 - Math.min(1, k);
      }
    };
    const COS_T = Math.cos(22 * Math.PI / 180);
    function faceNormal(it, t) {
      const p = it.pos, o = t * 9, f = it.fn;
      const ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) {
        f[t * 3] = f[t * 3 + 1] = f[t * 3 + 2] = 0;
        return;
      }
      f[t * 3] = nx / l;
      f[t * 3 + 1] = ny / l;
      f[t * 3 + 2] = nz / l;
    }
    function prepare(it) {
      if (!it.groups) {
        const m = /* @__PURE__ */ new Map(), r = it.rest, n = r.length / 3;
        it.gid = new Int32Array(n);
        it.groups = [];
        for (let i = 0; i < n; i++) {
          const k = Math.round(r[i * 3] * 300) + "," + Math.round(r[i * 3 + 1] * 300) + "," + Math.round(r[i * 3 + 2] * 300);
          let g = m.get(k);
          if (g === void 0) {
            g = it.groups.length;
            m.set(k, g);
            it.groups.push([]);
          }
          it.groups[g].push(i);
          it.gid[i] = g;
        }
      }
      if (!it.fn) {
        it.fn = new Float32Array(it.pos.length / 3);
        for (let t = 0; t < it.pos.length / 9; t++) faceNormal(it, t);
      }
    }
    function smoothGroups(it, gids) {
      const f = it.fn, nor = it.nor;
      for (const g of gids) {
        const grp = it.groups[g];
        for (const j of grp) {
          const tj = j / 3 | 0, fx = f[tj * 3], fy = f[tj * 3 + 1], fz = f[tj * 3 + 2];
          if (fx === 0 && fy === 0 && fz === 0) continue;
          let x = 0, y = 0, z = 0;
          for (const m of grp) {
            const tm = m / 3 | 0, mx = f[tm * 3], my = f[tm * 3 + 1], mz = f[tm * 3 + 2];
            if (fx * mx + fy * my + fz * mz > COS_T) {
              x += mx;
              y += my;
              z += mz;
            }
          }
          const l = Math.hypot(x, y, z) || 1;
          nor[j * 3] = x / l;
          nor[j * 3 + 1] = y / l;
          nor[j * 3 + 2] = z / l;
        }
      }
    }
    function apply(cx, cy, cz, dx, dy, dz, r, depth) {
      let ux = -dz, uy = 0, uz = dx;
      if (Math.abs(ux) + Math.abs(uz) < 1e-3) {
        ux = 1;
        uz = 0;
      }
      const ul = Math.hypot(ux, uy, uz);
      ux /= ul;
      uz /= ul;
      const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
      const phase = hash3(Math.round(cx * 4), Math.round(cy * 4), Math.round(cz * 4)) * 6.283;
      const maxD = lim.maxDepth;
      for (const it of items) {
        prepare(it);
        const p = it.pos, rs = it.rest, dead = it.dead;
        for (let i = 0, n = p.length / 3; i < n; i++) {
          if (dead[i]) continue;
          const ex = p[i * 3] - cx, ey = p[i * 3 + 1] - cy, ez = p[i * 3 + 2] - cz;
          const al = ex * dx + ey * dy + ez * dz;
          const pu = ex * ux + ez * uz, pv = ex * vx + ey * vy + ez * vz, lat = Math.hypot(pu, pv), t = lat / r;
          if (t >= 1.25) continue;
          const aw = 1 - sstep(0.45, 1, Math.abs(al) / r);
          if (aw <= 0) continue;
          if (it.scuff && t < 1.25 && !(it.noScuff && it.noScuff[i])) {
            const sc = (1 - sstep(0.75, 1.25, t)) * aw * Math.min(1, 0.45 + depth / 0.1), f = 1 - 0.5 * sc, o = i * 3, c = it.col;
            c[o] = Math.max(it.colRest[o] * 0.3, c[o] * f);
            c[o + 1] = Math.max(it.colRest[o + 1] * 0.3, c[o + 1] * f * 0.96);
            c[o + 2] = Math.max(it.colRest[o + 2] * 0.3, c[o + 2] * f * 0.92);
            it.colDirty = true;
          }
          let amt = depth * (1 - sstep(0.55, 0.95, t)) * aw;
          const th = Math.atan2(pv, pu), fold = Math.pow(Math.max(0, Math.cos(3 * th + phase)), 6);
          amt += depth * 0.16 * fold * sstep(0.5, 0.75, t) * (1 - sstep(0.85, 1.2, t)) * aw;
          if (amt < 1e-4) continue;
          let nx = p[i * 3] + dx * amt, ny = p[i * 3 + 1] + dy * amt, nz = p[i * 3 + 2] + dz * amt;
          const mx = nx - rs[i * 3], my = ny - rs[i * 3 + 1], mz = nz - rs[i * 3 + 2], ml = Math.hypot(mx, my, mz);
          if (ml > maxD) {
            const k = maxD / ml;
            nx = rs[i * 3] + mx * k;
            ny = rs[i * 3 + 1] + my * k;
            nz = rs[i * 3 + 2] + mz * k;
          }
          p[i * 3] = Math.min(lim.hi[0], Math.max(lim.lo[0], nx));
          p[i * 3 + 1] = Math.min(lim.hi[1], Math.max(lim.lo[1], ny));
          p[i * 3 + 2] = Math.min(lim.hi[2], Math.max(lim.lo[2], nz));
          const tri = i / 3 | 0;
          if (!it.flag[tri]) {
            it.flag[tri] = 1;
            it.hit.push(tri);
          }
        }
        if (it.colDirty) {
          it.g.attributes.color.needsUpdate = true;
          it.colDirty = false;
        }
        if (it.hit.length) {
          const touched = /* @__PURE__ */ new Set();
          for (const tri of it.hit) {
            faceNormal(it, tri);
            it.flag[tri] = 0;
            touched.add(it.gid[tri * 3]);
            touched.add(it.gid[tri * 3 + 1]);
            touched.add(it.gid[tri * 3 + 2]);
          }
          smoothGroups(it, touched);
          it.hit.length = 0;
          it.g.attributes.position.needsUpdate = true;
          it.g.attributes.normal.needsUpdate = true;
        }
      }
      total += depth;
    }
    return D;
  }
  var sstep, hash3;
  var init_deform = __esm({
    "common/vehicles/deform.js"() {
      sstep = (a, b, x) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
      };
      hash3 = (x, y, z) => {
        const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
        return s - Math.floor(s);
      };
    }
  });

  // common/vehicles/physics.js
  function resolvePreset(name, handling, stats) {
    const base2 = PRESETS2[name] || PRESETS2.arcade, h2 = handling || {}, eng = stats ? stats.engine : 3;
    return { ...base2, name, kSpeed: (h2.speed ?? 1) * (0.94 + 0.03 * eng), kAccel: (h2.accel ?? 1) * (0.9 + 0.05 * eng), kSteer: h2.steer ?? 1, kGrip: h2.grip ?? 1, mass: h2.mass ?? 1 };
  }
  function initState(s) {
    Object.assign(s, {
      x: 0,
      z: 0,
      y: 0,
      yaw: 0,
      speed: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      steer: 0,
      yawVel: 0,
      pitch: 0,
      roll: 0,
      alt: 0,
      nitro: 100,
      nitroLock: false,
      nitroOn: false,
      onGround: true,
      flying: false,
      dashing: false,
      braking: false,
      reversing: false,
      drifting: false,
      slip: 0,
      wheelAng: 0,
      rotor: 0,
      targetAlt: 10,
      hF: 0,
      hR: 0,
      hL: 0,
      hRt: 0,
      landed: 0,
      surface: "road",
      grip: 1,
      airTime: 0,
      rotorSpeed: 0
    });
    return s;
  }
  function stepGround(v, dt, c) {
    const s = v.state, P2 = v.P, W3 = v.world, d = v.dims, dead = v.destroyed, tank = v.spec.kind === "tank";
    const thrIn = dead ? 0 : clamp4(c.throttle || 0, -1, 1), brk0 = dead ? 0.35 : clamp4(c.brake || 0, 0, 1), st = dead ? 0 : clamp4(c.steer || 0, -1, 1);
    const grounded = s.onGround && !s.flying;
    const hb = !dead && !!c.handbrake && grounded && !tank;
    const brk = s.onGround && !s.flying || dead ? brk0 : 0;
    s.steer += (st - s.steer) * Math.min(1, dt * 7);
    if (!dead && c.fly !== void 0 && P2.fly) s.flying = !!c.fly;
    if (!P2.fly) s.flying = false;
    s.dashing = !dead && P2.dash && !!c.dash;
    if (W3 && W3.surface && s.onGround && !s.flying) {
      const dx = s.x - v._sx, dz = s.z - v._sz;
      if (!(dx * dx + dz * dz < 1.44) || v._sn++ > 12) {
        v._sx = s.x;
        v._sz = s.z;
        v._sn = 0;
        let nm = W3.surface(s.x, s.z);
        nm = ALIAS2[nm] || nm;
        s.surface = SURF[nm] ? nm : "road";
      }
    } else if (!W3 || !W3.surface) s.surface = "road";
    const base2 = SURF[s.surface] || SURF.road, K = P2.terrain ?? 1, steep = clamp4(Math.hypot(v.gx || 0, v.gz || 0) * 0.9, 0, 0.55) * K;
    const surf = [mixTo(base2[0], K) * (1 - steep * 0.6), mixTo(base2[1], K) * (1 - steep), mixTo(base2[2], K), 1 + (base2[3] - 1) * K];
    s.grip = surf[0];
    const road = s.surface === "road", air = !s.onGround || s.flying;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    let rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let vf = s.vx * fx + s.vz * fz, vl = s.vx * rx + s.vz * rz;
    const perf = v.perfK;
    if (s.nitroLock && s.nitro >= 25) s.nitroLock = false;
    const wantNit = !dead && !!c.nitro && P2.nitro && !s.nitroLock && s.nitro > 0 && s.surface !== "water" && thrIn >= 0;
    let thr = thrIn;
    if (wantNit && thr === 0) thr = 1;
    if (wantNit) {
      s.nitro = Math.max(0, s.nitro - 26 * dt);
      if (s.nitro <= 0) s.nitroLock = true;
    } else s.nitro = Math.min(100, s.nitro + (c.nitro ? 5 : 14) * dt);
    s.nitroOn = wantNit;
    const sf = clamp4(vf / 6, -1, 1), drift = hb && vf > 8;
    s.drifting = drift;
    let target;
    if (tank) target = -s.steer * 1.05 * (1 - 0.35 * Math.min(1, Math.abs(vf) / 12));
    else {
      const fall = P2.inertia ? 1 / (1 + Math.abs(vf) / P2.steerFalloff) : 1 / (1 + Math.abs(vf) / (s.dashing ? 160 : P2.steerFalloff));
      target = -s.steer * P2.steerRate * P2.kSteer * sf * fall * (drift ? P2.driftYaw : 1) * (0.55 + 0.45 * surf[0]) / (P2.inertia ? Math.sqrt(P2.mass) : 1) * (s.flying && P2.flyTurn ? P2.flyTurn : 1);
    }
    target += v.pull * clamp4(vf / 20, -1, 1);
    s.yawVel += (target - s.yawVel) * Math.min(1, dt / P2.yawTau);
    s.yaw += s.yawVel * dt * (air ? 0.25 : 1);
    const fx2 = -Math.sin(s.yaw), fz2 = -Math.cos(s.yaw);
    rx = Math.cos(s.yaw);
    rz = -Math.sin(s.yaw);
    vf = s.vx * fx2 + s.vz * fz2;
    vl = s.vx * rx + s.vz * rz;
    let maxV = (road ? P2.maxRoad : Math.min(P2.maxRoad, Math.max(P2.maxOff, P2.maxRoad * 0.8)) * surf[2]) * P2.kSpeed * perf * (wantNit ? P2.nitroMax : 1);
    let acc = (wantNit ? P2.nitroAccel : P2.accel) * P2.kAccel * perf * (0.3 + 0.7 * surf[1]) / (P2.inertia ? Math.sqrt(P2.mass) : 1);
    if (s.flying) {
      const roadV = P2.maxRoad * P2.kSpeed * perf * (wantNit ? P2.nitroMax : 1);
      maxV = Math.max(wantNit ? 260 : 120, roadV * 1.6);
      acc = wantNit ? 90 : 50;
      if (s.speed < roadV * 1.6) acc = Math.max(acc, roadV * 0.7);
    }
    if (s.dashing) {
      maxV = 190;
      acc = 160;
      thr = 1;
    }
    if (s.surface === "water") maxV = Math.min(maxV, 14);
    const onWheels = !air;
    s.braking = onWheels && thr < 0 && vf > 0.5;
    s.reversing = onWheels && thr < 0 && vf < -0.5;
    if (air && !wantNit && !s.dashing && !s.flying) thr = 0;
    if (thr > 0) vf += acc * Math.pow(Math.max(0, 1 - vf / maxV), P2.accelTaper || 1) * dt;
    else if (thr < 0) {
      if (vf > 0.5) vf -= P2.brake * (0.35 + 0.65 * surf[1]) * dt;
      else vf = Math.max(-P2.revMax, vf - 24 * Math.max(0.15, 1 + vf / P2.revMax) * dt * perf);
    }
    if (brk > 0) {
      vf -= Math.sign(vf) * Math.min(Math.abs(vf), P2.brake * (0.35 + 0.65 * surf[1]) * brk * dt);
      s.braking = s.braking || brk > 0.2 && vf > 0.5;
    }
    vf -= vf * (air ? 0.03 : P2.drag * surf[3]) * dt;
    if (thr === 0 && !brk) {
      const roll = (air ? 0.3 : 1.2 * surf[3]) * dt;
      vf = Math.abs(vf) < roll ? 0 : vf - Math.sign(vf) * roll;
    }
    if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (drift ? 5 : 18) * dt);
    let grip = hb ? P2.latDrift * (0.5 + 0.5 * surf[0]) : air ? 1.5 : (road ? P2.latRoad : Math.min(P2.latRoad, P2.latOff + (P2.latRoad - P2.latOff) * 0.35)) * surf[0];
    grip *= P2.kGrip * (tank ? 1.8 : 1);
    if (P2.speedGripLoss && !hb) grip *= 1 - P2.speedGripLoss * clamp4(Math.abs(vf) / 55, 0, 1);
    vl *= Math.exp(-grip * dt);
    s.vx = fx2 * vf + rx * vl;
    s.vz = fz2 * vf + rz * vl;
    if (s.onGround && !s.flying) {
      s.vx -= (v.gx || 0) * P2.slope * dt;
      s.vz -= (v.gz || 0) * P2.slope * dt;
    }
    s.slip = Math.abs(vl);
    let hit = null, left = dt;
    const alt = s.alt;
    for (let g = 0; g < 12 && left > 1e-5; g++) {
      const sp = Math.hypot(s.vx, s.vz), sub = sp > 1 ? Math.min(left, 1.5 / sp) : left;
      s.x += s.vx * sub;
      s.z += s.vz * sub;
      left -= sub;
      if (W3 && W3.blocked) {
        const h2 = collide(v, alt);
        if (h2 && (!hit || h2.sev > hit.sev)) hit = { ...h2 };
      }
    }
    vf = s.vx * fx2 + s.vz * fz2;
    s.speed = vf;
    s.wheelAng -= vf * dt / (v.spec.wheelR || 0.34);
    vertical(v, dt, c, fx2, fz2, rx, rz, vf);
    return hit;
  }
  function collide(v, alt) {
    const s = v.state, W3 = v.world, d = v.dims, r = Math.max(0.45, d.width * 0.46);
    const n = clamp4(Math.ceil(d.length / (1.7 * r)), 2, 5), z0 = d.zFront + r, z1 = d.zBack - r, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    let best = null;
    for (let i = 0; i < n; i++) {
      const zl = z0 + (z1 - z0) * (i / (n - 1));
      let cx = s.x + sn * zl, cz = s.z + cs * zl;
      let b = W3.blocked(cx, cz, r, alt);
      if (!b) continue;
      let nx, nz;
      if (b && typeof b === "object" && b.nx !== void 0) {
        nx = b.nx;
        nz = b.nz;
      } else {
        nx = 0;
        nz = 0;
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4, dx = Math.cos(a), dz = Math.sin(a);
          if (!W3.blocked(cx + dx * (r + 0.5), cz + dz * (r + 0.5), r * 0.5, alt)) {
            nx += dx;
            nz += dz;
          }
        }
        let l2 = Math.hypot(nx, nz);
        if (l2 < 1e-3) {
          const sp = Math.hypot(s.vx, s.vz) || 1;
          nx = -s.vx / sp;
          nz = -s.vz / sp;
        } else {
          nx /= l2;
          nz /= l2;
        }
      }
      let l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      for (let k = 0; k < 6; k++) {
        s.x += nx * 0.25;
        s.z += nz * 0.25;
        cx += nx * 0.25;
        cz += nz * 0.25;
        if (!W3.blocked(cx, cz, r, alt)) break;
      }
      const vn = s.vx * nx + s.vz * nz;
      if (vn < 0) {
        const e = v.P.restitution;
        s.vx -= (1 + e) * vn * nx;
        s.vz -= (1 + e) * vn * nz;
        const tx = -nz, tz = nx, vt = s.vx * tx + s.vz * tz;
        s.vx -= vt * 0.03 * tx;
        s.vz -= vt * 0.03 * tz;
        if (!best || -vn > best.sev) {
          best = tmpHit;
          best.sev = -vn;
          best.nx = nx;
          best.nz = nz;
          best.px = cx - nx * r;
          best.py = s.y + 0.6;
          best.pz = cz - nz * r;
        }
      }
    }
    return best;
  }
  function groundVy(s, G4, dt) {
    const sp = Math.hypot(s.vx, s.vz);
    if (!G4 || sp < 0.5) return 0;
    const d = 0.4 / sp;
    const k = (G4(s.x + s.vx * d, s.z + s.vz * d) - G4(s.x - s.vx * d, s.z - s.vz * d)) / 0.8;
    return Math.abs(k) > 1.5 ? 0 : clamp4(k * sp, -40, 40);
  }
  function vertical(v, dt, c, fx, fz, rx, rz, vf) {
    const s = v.state, P2 = v.P, W3 = v.world, d = v.dims, G4 = W3 && W3.groundAt ? W3.groundAt : null;
    const hw = d.track * 0.95, hl = d.wheelBase / 2;
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    let hFL = 0, hFR = 0, hRL = 0, hRR = 0;
    if (G4) {
      const gx = (lx, lz) => G4(s.x + rx * lx + sn * lz, s.z + rz * lx + cs * lz);
      hFL = gx(-hw, -hl);
      hFR = gx(hw, -hl);
      hRL = gx(-hw, hl);
      hRR = gx(hw, hl);
    }
    const gh = (hFL + hFR + hRL + hRR) / 4, hF = (hFL + hFR) / 2, hR = (hRL + hRR) / 2, hL = (hFL + hRL) / 2, hRt = (hFR + hRR) / 2;
    v.gx = (hF - hR) / Math.max(1, d.wheelBase) * fx + (hRt - hL) / Math.max(1, hw * 2) * rx;
    v.gz = (hF - hR) / Math.max(1, d.wheelBase) * fz + (hRt - hL) / Math.max(1, hw * 2) * rz;
    s.landed = 0;
    if (!s.onGround && !s.flying) s.airTime += dt;
    else if (s.onGround) s.airTime = 0;
    if (s.flying) {
      const lift = c.lift !== void 0 ? c.lift : (c.jump ? 1 : 0) - (c.throttle < 0 && c.down ? 1 : 0);
      s.vy += (lift * 55 - s.vy) * Math.min(1, dt * 3);
      s.y = Math.max(s.y + s.vy * dt, gh + 1.5);
      s.onGround = false;
    } else if (s.dashing) {
      let top2 = gh;
      if (G4) for (let k2 = 25; k2 <= 200; k2 += 25) top2 = Math.max(top2, G4(s.x + fx * k2, s.z + fz * k2));
      const want = Math.max(top2 - gh, 0) + 1.8, na = s.y - gh + (want - (s.y - gh)) * Math.min(1, dt * 6);
      s.vy = (gh + na - s.y) / dt;
      s.y = gh + na;
      s.onGround = false;
    } else if (s.onGround) {
      const yBall = s.y + s.vy * dt - 0.5 * P2.gravity * dt * dt, vBall = s.vy - P2.gravity * dt, travel = P2.travel != null ? P2.travel : 0.12;
      if (c.jump && P2.jumpV > 0 && !v.destroyed) {
        s.vy = P2.jumpV;
        s.onGround = false;
        s.y += s.vy * dt;
      } else if (yBall > gh + travel) {
        s.onGround = false;
        s.y = yBall;
        s.vy = vBall;
      } else if (yBall > gh) {
        s.y = yBall;
        s.vy = vBall;
      } else {
        s.y = gh;
        s.vy = groundVy(s, G4, dt);
      }
    } else {
      s.vy -= P2.gravity * dt;
      s.y += s.vy * dt;
      if (s.y <= gh) {
        const vg = groundVy(s, G4, dt);
        s.landed = Math.max(0, vg - s.vy);
        s.y = gh;
        s.vy = vg;
        s.onGround = true;
      }
    }
    s.alt = s.y - gh;
    const k = Math.min(1, dt * 12), ground = clamp4(1 - s.alt / 3, 0, 1);
    const wbase = Math.max(1, d.wheelBase);
    const tp = Math.atan2(hF - hR, wbase) * ground + clamp4(s.vy / Math.max(30, Math.abs(vf)), -0.6, 0.6) * (1 - ground);
    let tr = Math.atan2(hRt - hL, hw * 2) * ground + s.steer * 0.45 * (1 - ground);
    if (v.spec.bike) tr = -s.steer * 0.5 * clamp4(Math.abs(vf) / 15, 0, 1) + tr * 0.3;
    else if (s.flying) tr = -s.steer * 0.5;
    s.pitch += (tp - s.pitch) * k;
    s.roll += (tr - s.roll) * k;
  }
  function stepHeli(v, dt, c) {
    const s = v.state, P2 = v.P, W3 = v.world, dead = v.destroyed, G4 = W3 && W3.groundAt;
    const thr = dead ? 0 : clamp4(c.throttle || 0, -1, 1), st = dead ? 0 : clamp4(c.steer || 0, -1, 1);
    const lift = dead ? -1 : c.lift !== void 0 ? c.lift : (c.nitro ? 1 : 0) - (c.handbrake ? 1 : 0);
    s.steer += (st - s.steer) * Math.min(1, dt * 5);
    s.yawVel += (-s.steer * 1.6 - s.yawVel) * Math.min(1, dt * 4);
    s.yaw += s.yawVel * dt;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let vf = s.vx * fx + s.vz * fz, vl = s.vx * rx + s.vz * rz;
    s.braking = thr < 0 && vf > 0.5;
    s.reversing = thr < 0 && vf < -0.5;
    const maxV = 52 * P2.kSpeed * v.perfK;
    vf += (thr > 0 ? 26 * Math.max(0, 1 - vf / maxV) : thr < 0 ? -32 : 0) * dt;
    vf -= vf * (thr === 0 ? 0.55 : 0.12) * dt;
    vl *= Math.exp(-2.2 * dt);
    s.vx = fx * vf + rx * vl;
    s.vz = fz * vf + rz * vl;
    s.targetAlt = clamp4(s.targetAlt + lift * 14 * dt, 1.5, 70);
    let hit = null;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    if (W3 && W3.blocked && s.alt < 12) hit = collide(v, s.alt);
    const gh = G4 ? G4(s.x, s.z) : 0, want = gh + (dead ? 0 : s.targetAlt);
    s.vy = clamp4((want - s.y) * 1.6, -12, 12);
    if (dead) s.vy = -10;
    s.y += s.vy * dt;
    if (s.y < gh + (dead ? 0 : 1)) {
      s.landed = dead ? Math.max(0, -s.vy) : 0;
      s.y = gh + (dead ? 0 : 1);
    }
    s.alt = s.y - gh;
    s.onGround = s.alt < 1.1;
    s.speed = vf;
    const k = Math.min(1, dt * 4);
    s.pitch += (-thr * 0.22 - clamp4(vf / 200, -0.2, 0.2) - s.pitch) * k;
    s.roll += (-s.steer * 0.4 - s.roll) * k;
    s.rotorSpeed = (dead ? 4 : 38) * (1 - (dead && s.onGround ? 0.8 : 0));
    s.rotor += dt * s.rotorSpeed;
    return hit;
  }
  var clamp4, PRESETS2, SURF, ALIAS2, mixTo, tmpHit;
  var init_physics = __esm({
    "common/vehicles/physics.js"() {
      clamp4 = (v, a, b) => v < a ? a : v > b ? b : v;
      PRESETS2 = {
        // durability : { hp : multiplicateur de points de vie, dmg : multiplicateur des pertes } ; terrain : force de l'effet du sol (0 = aucun, 1 = plein)
        arcade: { maxRoad: 62, maxOff: 46, accel: 30, nitroAccel: 70, nitroMax: 1.45, revMax: 16, brake: 55, steerRate: 2.5, steerFalloff: 42, yawTau: 0.07, latRoad: 9, latOff: 5, latDrift: 1.1, drag: 0.035, driftYaw: 2.1, restitution: 0.25, jumpV: 9, gravity: 30, nitro: true, slope: 4.4, hpMul: 1.8, dmgMul: 0.6, terrain: 0.6, airSpin: true, airPitch: 4.8, airRoll: 5.6, airYaw: 2.6 },
        realistic: { maxRoad: 76, maxOff: 44, accel: 11, accelTaper: 0.8, nitroAccel: 11, nitroMax: 1, revMax: 11, brake: 17, steerRate: 1.8, steerFalloff: 32, yawTau: 0.18, latRoad: 6.8, latOff: 3.4, latDrift: 0.9, drag: 0.028, driftYaw: 1.5, restitution: 0.12, jumpV: 0, gravity: 14, nitro: false, slope: 6, speedGripLoss: 0.35, inertia: true, hpMul: 2, dmgMul: 0.55, terrain: 1, airSpin: false },
        // explore : conduite vive en monde ouvert, sans nitro (docs/requests/5-chef-vitesse-voiture.md)
        explore: { maxRoad: 68, maxOff: 46, accel: 30, accelTaper: 0.9, nitroAccel: 30, nitroMax: 1, revMax: 14, brake: 48, steerRate: 2, steerFalloff: 30, yawTau: 0.12, latRoad: 8, latOff: 4.2, latDrift: 1, drag: 0.03, driftYaw: 1.7, restitution: 0.15, jumpV: 0, gravity: 14, nitro: false, slope: 6, speedGripLoss: 0.25, inertia: true, hpMul: 2, dmgMul: 0.5, terrain: 1, airSpin: false },
        goofy: { maxRoad: 72, maxOff: 46, accel: 38, nitroAccel: 85, nitroMax: 1.5, revMax: 17, brake: 50, steerRate: 2.1, steerFalloff: 38, yawTau: 0.03, latRoad: 7.5, latOff: 3.5, latDrift: 0.8, drag: 0.04, driftYaw: 2.2, restitution: 0.4, jumpV: 11, gravity: 32, nitro: true, slope: 4.4, flyTurn: 2.6, fly: true, dash: true, hpMul: 2.4, dmgMul: 0.5, terrain: 0.35, airSpin: true, airPitch: 5.4, airRoll: 6.6, airYaw: 3 }
      };
      SURF = {
        road: [1, 1, 1, 1],
        dirt: [0.8, 0.88, 0.9, 3],
        grass: [0.7, 0.8, 0.8, 4.5],
        sand: [0.55, 0.62, 0.66, 7],
        snow: [0.38, 0.45, 0.74, 4.2],
        ice: [0.16, 0.2, 0.9, 1.2],
        water: [0.3, 0.3, 0.3, 24]
      };
      ALIAS2 = { rock: "dirt", gravel: "dirt", mud: "dirt", beach: "sand", desert: "sand", savanna: "dirt", asphalt: "road", concrete: "road", city: "road" };
      mixTo = (v, k) => 1 + (v - 1) * k;
      tmpHit = { sev: 0, nx: 0, nz: 0, px: 0, py: 0, pz: 0 };
    }
  });

  // common/vehicles/weapons.js
  function weaponSystem(ctx2) {
    let sys = systems.get(ctx2);
    if (sys) return sys;
    const THREE = ctx2.THREE, N = 256, fx = createFx(ctx2), extra = [];
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), N);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.renderOrder = 3;
    ctx2.scene.add(mesh);
    const P2 = Array.from({ length: N }, () => ({ on: false })), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), zf = new THREE.Vector3(0, 0, 1), dv = new THREE.Vector3(), cc = new THREE.Color();
    let ptr = 0;
    const circ = [];
    function circlesOf(v) {
      const s = v.state, d = v.dims, rad = Math.max(0.45, d.width * 0.44), n = clamp5(Math.ceil(d.length / (1.6 * rad)), 2, 5), z0 = d.zFront + rad, z1 = d.zBack - rad, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
      circ.length = 0;
      for (let i = 0; i < n; i++) {
        const zl = z0 + (z1 - z0) * (i / (n - 1));
        circ.push(s.x + sn * zl, s.z + cs * zl, rad);
      }
      return circ;
    }
    function hurtAt(t, hp, info) {
      return t.isVehicle ? t.v.hurt(hp, info) : t.hurt ? t.hurt(hp, info) : 0;
    }
    function targetsNear(x, y, z, reach, owner, out) {
      out.length = 0;
      if (sys.vehicles) for (const v of sys.vehicles) {
        if (v === owner || v.destroyed && false) continue;
        const s = v.state;
        if ((s.x - x) ** 2 + (s.z - z) ** 2 < (reach + v.dims.length) ** 2) out.push({ isVehicle: true, v, x: s.x, y: s.y, z: s.z, h: v.dims.height });
      }
      for (const fn of extra) for (const t of fn()) if ((t.x - x) ** 2 + (t.z - z) ** 2 < (reach + 4) ** 2) out.push(t);
      return out;
    }
    const near = [];
    function explode(p, x, y, z, nx, nz) {
      const owner = p.owner, R3 = p.splash;
      if (ctx2.events) ctx2.events.emit("weapon:hit", { vehicle: owner, weapon: p.weapon, kind: p.kind, point: { x, y, z }, splash: R3 });
      fx.explosion({ x, y: y - 0.4, z }, p.kind === "shell" ? 0.9 : 0.6, { style: owner && owner.style === "voxel" ? "cubes" : "normal" });
      for (const t of targetsNear(x, y, z, R3 + 4, owner, near)) {
        const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) - (t.isVehicle ? t.v.dims.width * 0.5 : t.r || 0.5);
        if (d > R3) continue;
        const k = 1 - clamp5(d, 0, R3) / R3, hp = p.dmg * (0.35 + 0.65 * k), info = { point: { x: t.x, y: t.y + 0.7, z: t.z }, normal: { x: dx / (Math.hypot(dx, dz) || 1), y: 0.2, z: dz / (Math.hypot(dx, dz) || 1) }, source: owner, weapon: p.weapon, kind: p.kind };
        const was = t.isVehicle ? t.v.destroyed : false;
        hurtAt(t, hp, info);
        if (t.isVehicle) {
          const s = t.v.state, nn = Math.hypot(dx, dz) || 1, imp = 14 * k / Math.sqrt(t.v.mass);
          s.vx += dx / nn * imp;
          s.vz += dz / nn * imp;
          if (s.onGround) s.vy = Math.max(s.vy, imp * 0.25);
        }
        if (ctx2.events && t.isVehicle && !was && t.v.destroyed) ctx2.events.emit("weapon:kill", { vehicle: owner, target: t.v, weapon: p.weapon });
      }
    }
    function impact(p, x, y, z, hit) {
      if (p.splash > 0) explode(p, x, y, z, 0, 0);
      else fx.sparks({ x, y, z }, hit.normal || null, 4);
      if (!hit.target) return;
      const t = hit.target, info = { point: { x, y, z }, normal: hit.normal || { x: 0, y: 0, z: 0 }, source: p.owner, weapon: p.weapon, kind: p.kind }, was = t.isVehicle ? t.v.destroyed : false;
      if (p.splash <= 0 || true) hurtAt(t, p.splash > 0 ? p.dmg : p.dmg, info);
      if (ctx2.events) ctx2.events.emit("weapon:hit", { vehicle: p.owner, weapon: p.weapon, kind: p.kind, target: t.isVehicle ? t.v : t.ref || t, point: { x, y, z }, damage: p.dmg });
      if (ctx2.events && t.isVehicle && !was && t.v.destroyed) ctx2.events.emit("weapon:kill", { vehicle: p.owner, target: t.v, weapon: p.weapon });
    }
    function testSegment(p, x1, y1, z1) {
      const owner = p.owner, W3 = owner && owner.world, dx = x1 - p.x, dy = y1 - p.y, dz = z1 - p.z, len = Math.hypot(dx, dy, dz), steps = Math.max(1, Math.ceil(len / 1.2));
      let have = false;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, x = p.x + dx * t, y = p.y + dy * t, z = p.z + dz * t, gh = W3 && W3.groundAt ? W3.groundAt(x, z) : 0;
        if (y < gh + 0.05) return { x, y: gh + 0.05, z, hit: { normal: { x: 0, y: 1, z: 0 } } };
        if (W3 && W3.blocked && !p.noWall) {
          const b = W3.blocked(x, z, 0.15, y - gh);
          if (b) return { x, y, z, hit: { normal: b.nx !== void 0 ? { x: b.nx, y: 0, z: b.nz } : { x: -dx / len, y: 0, z: -dz / len } } };
        }
        if (!have) {
          targetsNear(p.x, p.y, p.z, len + 6, owner, near);
          have = true;
        }
        for (const tg of near) {
          if (tg.isVehicle) {
            const v = tg.v, s = v.state;
            if (y < s.y - 0.3 || y > s.y + v.dims.height + 0.4) continue;
            const cs = circlesOf(v);
            for (let k = 0; k < cs.length; k += 3) if ((x - cs[k]) ** 2 + (z - cs[k + 1]) ** 2 < (cs[k + 2] + 0.15) ** 2) return { x, y, z, hit: { target: tg, normal: { x: -dx / len, y: 0, z: -dz / len } } };
          } else {
            const r = (tg.r || 0.5) + 0.1;
            if (y > tg.y - 0.3 && y < tg.y + (tg.h || 1.8) && (x - tg.x) ** 2 + (z - tg.z) ** 2 < r * r) return { x, y, z, hit: { target: tg, normal: { x: -dx / len, y: 0, z: -dz / len } } };
          }
        }
      }
      return null;
    }
    sys = {
      mesh,
      vehicles: null,
      stamp: void 0,
      /** Cible la plus proche devant (x, z, direction unitaire dx/dz, portée, demi-cône en radians) : renvoie { t, d } ou null. */
      nearestAhead(x, z, dx, dz, range, cone, owner) {
        let best = null;
        const cs = Math.cos(cone);
        for (const t of targetsNear(x, 0, z, range, owner, near)) {
          if (t.isVehicle && t.v.destroyed) continue;
          const ex = t.x - x, ez = t.z - z, d = Math.hypot(ex, ez);
          if (d < 6 || d > range) continue;
          if ((ex * dx + ez * dz) / d < cs) continue;
          if (!best || d < best.d) best = { t, d };
        }
        return best;
      },
      /** Déclare des cibles supplémentaires (piétons, créatures…) : fn() → [{ x, y, z, r, h, hurt(hp, info), ref }]. Renvoie un retrait. */
      addTargets(fn) {
        extra.push(fn);
        return () => {
          const i = extra.indexOf(fn);
          if (i >= 0) extra.splice(i, 1);
        };
      },
      /** Lance un projectile : { kind: 'bullet' | 'rocket' | 'shell', x, y, z, dir:{x,y,z}, speed, dmg, splash, range, owner, weapon, homing, grav }. */
      spawn(o) {
        for (let k = 0; k < N; k++) {
          const p = P2[ptr];
          ptr = (ptr + 1) % N;
          if (p.on && k < N - 1) continue;
          const n = Math.hypot(o.dir.x, o.dir.y, o.dir.z) || 1;
          Object.assign(p, { on: true, kind: o.kind, x: o.x, y: o.y, z: o.z, vx: o.dir.x / n * o.speed, vy: o.dir.y / n * o.speed, vz: o.dir.z / n * o.speed, dmg: o.dmg, splash: o.splash || 0, owner: o.owner, weapon: o.weapon, homing: o.homing || 0, grav: o.grav || 0, life: o.range / o.speed, age: 0, accel: o.accel || 0, vmax: o.speed, noWall: false });
          if (o.kind === "rocket") {
            const k2 = 0.4;
            p.vx *= k2;
            p.vy *= k2;
            p.vz *= k2;
          }
          return p;
        }
      },
      update(dt) {
        const st = ctx2.time ? ctx2.time.now : void 0;
        if (st !== void 0 && st === sys.stamp) return;
        sys.stamp = st;
        let n = 0;
        for (const p of P2) {
          if (!p.on) continue;
          p.age += dt;
          if (p.age >= p.life) {
            if (p.kind !== "bullet") impact(p, p.x, p.y, p.z, {});
            p.on = false;
            continue;
          }
          if (p.kind === "rocket") {
            let sp2 = Math.hypot(p.vx, p.vy, p.vz);
            const want = Math.min(p.vmax, sp2 + 120 * dt), k = want / (sp2 || 1);
            p.vx *= k;
            p.vy *= k;
            p.vz *= k;
            if (p.homing > 0) {
              if (!p.target || p.target.gone) {
                let best = 1e9;
                targetsNear(p.x, p.y, p.z, 140, p.owner, near);
                for (const t of near) {
                  const tx = t.x - p.x, tz = t.z - p.z, d = Math.hypot(tx, tz), dot = (tx * p.vx + tz * p.vz) / (d * (sp2 || 1) + 1e-6);
                  if (dot > 0.9 && d < best && !(t.isVehicle && t.v.destroyed)) {
                    best = d;
                    p.target = t;
                  }
                }
              }
              if (p.target) {
                const t = p.target, tx = t.x - p.x, ty = t.y + 0.8 - p.y, tz = t.z - p.z, tl = Math.hypot(tx, ty, tz) || 1;
                sp2 = Math.hypot(p.vx, p.vy, p.vz);
                const a = Math.min(1, p.homing * dt);
                p.vx += (tx / tl * sp2 - p.vx) * a;
                p.vy += (ty / tl * sp2 - p.vy) * a;
                p.vz += (tz / tl * sp2 - p.vz) * a;
              }
            }
            dv.set(-p.vx, -p.vy, -p.vz).normalize();
            pos.set(p.x, p.y, p.z);
            fx.flameBit(pos, 0.45, dv.x * 4, dv.y * 4, dv.z * 4);
          }
          if (p.grav) p.vy -= p.grav * dt;
          const x1 = p.x + p.vx * dt, y1 = p.y + p.vy * dt, z1 = p.z + p.vz * dt, h2 = testSegment(p, x1, y1, z1);
          if (h2) {
            impact(p, h2.x, h2.y, h2.z, h2.hit);
            p.on = false;
            continue;
          }
          p.x = x1;
          p.y = y1;
          p.z = z1;
          if (n >= N) continue;
          const sp = Math.hypot(p.vx, p.vy, p.vz) || 1;
          dv.set(p.vx / sp, p.vy / sp, p.vz / sp);
          q.setFromUnitVectors(zf, dv);
          const len = p.kind === "bullet" ? 1.6 : p.kind === "rocket" ? 0.9 : 0.7, wid = p.kind === "bullet" ? 0.05 : p.kind === "rocket" ? 0.14 : 0.24;
          pos.set(p.x, p.y, p.z);
          sc.set(wid, wid, len);
          m4.compose(pos, q, sc);
          mesh.setMatrixAt(n, m4);
          if (p.kind === "bullet") cc.setRGB(1, 0.9, 0.45);
          else if (p.kind === "rocket") cc.setRGB(0.9, 0.9, 0.9);
          else cc.setRGB(0.2, 0.2, 0.2);
          mesh.setColorAt(n, cc);
          n++;
        }
        mesh.count = n;
        mesh.visible = n > 0;
        if (n) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
        }
      },
      clear() {
        for (const p of P2) p.on = false;
        mesh.count = 0;
      },
      dispose() {
        ctx2.scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
        systems.delete(ctx2);
      }
    };
    systems.set(ctx2, sys);
    return sys;
  }
  function mountPoint(v, slot) {
    const tpl = v._R.tpl, d = tpl.dims, I = tpl.interior || {};
    switch (slot) {
      case "capot": {
        const a = tpl.hoodAnchor;
        return [a[0], a[1] + 0.02, a[2]];
      }
      case "flancs": {
        const w = tpl.wheels.find((q) => q[2]) || tpl.wheels[0];
        return [0, 0, w ? w[1] : d.zFront + d.length * 0.25];
      }
      case "avant":
        return [0, 0, d.zFront];
      case "arriere":
        return [0, d.height * 0.78, d.zBack - 0.55];
      default:
        return [0, d.height + 0.02, I.roofZ0 !== void 0 ? (I.roofZ0 + I.roofZ1) / 2 : (d.zFront + d.zBack) / 2];
    }
  }
  function buildModel(THREE, type, L2, v) {
    const d = v._R.tpl.dims, B2 = (c, s, hex3, tag) => boxPart(THREE, c, s, hex3, tag || "", "fixed"), root2 = new THREE.Group(), muzzles = [], spin = [];
    const mk = (parts) => {
      const a = assemble(parts, THREE), g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(a.pos, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(a.nor, 3));
      g.setAttribute("color", new THREE.BufferAttribute(a.col, 3));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, v._R.mats.fixed);
      m.castShadow = true;
      return m;
    };
    let turret = null;
    if (type === "mitrailleuse") {
      root2.add(mk([B2([0, 0.07, 0], [0.46, 0.14, 0.46], GUN.dark)]));
      turret = new THREE.Group();
      turret.position.y = 0.14;
      root2.add(turret);
      const nb = L2 < 3 ? 1 : L2 < 5 ? 2 : 3, bl = 0.95 + 0.06 * L2, parts = [B2([0, 0.13, 0.05], [0.3, 0.24, 0.55], GUN.color), B2([0.2, 0.1, 0.12], [0.14, 0.16, 0.3], GUN.olive)];
      if (L2 >= 2) parts.push(B2([0, 0.17, -0.22], [0.52, 0.28, 0.05], GUN.dark));
      for (let i = 0; i < nb; i++) {
        const x = (i - (nb - 1) / 2) * 0.1;
        parts.push(B2([x, 0.14, -0.3 - bl / 2], [0.05, 0.05, bl], GUN.steel), B2([x, 0.14, -0.3 - bl], [0.08, 0.08, 0.1], GUN.dark));
        muzzles.push(new THREE.Vector3(x, 0.14, -0.35 - bl));
      }
      turret.add(mk(parts));
    } else if (type === "roquettes") {
      const t = [1, 2, 3, 4, 4][L2 - 1], parts = [];
      for (const sx of [-1, 1]) {
        parts.push(B2([sx * 0.5, 0.2, -0.1], [0.34 + (t > 2 ? 0.1 : 0), 0.3 + (t > 1 ? 0.12 : 0), 1], GUN.olive));
        for (let i = 0; i < t; i++) {
          const cx = sx * 0.5 + (t > 2 ? (i % 2 - 0.5) * 0.18 : 0), cy = 0.2 + (t > 1 ? i < 2 || t === 2 ? i % 2 ? 0.1 : -0.1 : -0.04 : 0) + (t > 2 && i >= 2 ? 0.14 : 0);
          parts.push(B2([cx, cy, -0.62], [0.1, 0.1, 0.16], GUN.red));
          muzzles.push(new THREE.Vector3(cx, cy, -0.72));
        }
      }
      root2.add(mk(parts));
    } else if (type === "canon") {
      root2.add(mk([B2([0, 0.06, 0], [0.8, 0.12, 0.8], GUN.dark)]));
      turret = new THREE.Group();
      turret.position.y = 0.12;
      root2.add(turret);
      const bl = 1.5 + 0.22 * L2, parts = [B2([0, 0.26, 0.05], [0.56, 0.34, 0.66], GUN.color), B2([0, 0.3, -0.34], [0.64, 0.4, 0.06], GUN.dark)];
      const barrel = new THREE.Group();
      barrel.position.set(0, 0.3, -0.3);
      barrel.rotation.x = 0.12;
      turret.add(barrel);
      barrel.add(mk([B2([0, 0, -bl / 2], [0.2, 0.2, bl], GUN.steel), B2([0, 0, -bl], [0.3, 0.3, 0.26], GUN.dark), B2([0, 0, -bl * 0.3], [0.28, 0.28, 0.2], GUN.color)]));
      muzzles.push(new THREE.Vector3(0, 0, -bl - 0.2));
      turret.add(mk(parts));
      turret.userData.barrel = barrel;
    } else if (type === "lames") {
      const r = 0.4 + 0.05 * L2;
      for (const sx of [-1, 1]) {
        const arm = mk([B2([sx * (d.width / 2 + 0.04), 0.5, 0], [0.12, 0.1, 0.5], GUN.dark)]);
        root2.add(arm);
        const disc = mk([cylPart(THREE, [0, 0, 0], r, 0.06, 12, GUN.steel), cylPart(THREE, [0, 0, 0], r * 0.55, 0.1, 6, GUN.dark), cylPart(THREE, [0, 0, 0], r * 0.2, 0.14, 6, 14014942), ...[0, 1, 2, 3, 4, 5].map((i) => B2([0, Math.sin(i * 1.047) * r * 1.02, Math.cos(i * 1.047) * r * 1.02], [0.05, 0.12, 0.12], 13028562))]);
        const g = new THREE.Group();
        g.position.set(sx * (d.width / 2 + 0.22), 0.5, 0);
        g.add(disc);
        root2.add(g);
        spin.push(g);
      }
    } else if (type === "pointes") {
      const n = 5 + L2, parts = [B2([0, 0.36, -0.1], [d.width * 0.92, 0.14, 0.18], GUN.dark)], sl = 0.35 + 0.06 * L2;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (d.width * 0.84 / (n - 1));
        parts.push(B2([x, 0.36, -0.2 - sl / 2], [0.09, 0.09, sl], 13028562), B2([x, 0.36, -0.2 - sl - 0.04], [0.04, 0.04, 0.1], 15264750));
      }
      root2.add(mk(parts));
    }
    return { root: root2, turret, muzzles, spin };
  }
  function createWeapon(ctx2, v, type, opts = {}) {
    const THREE = ctx2.THREE, sys = weaponSystem(ctx2), fx = createFx(ctx2), S2 = WEAPON_STATS[type];
    if (!S2) throw new Error("Arme inconnue : \xAB " + type + " \xBB. Disponibles : " + WEAPON_TYPES.join(", "));
    const w = {
      type,
      slot: opts.slot || DEFAULT_SLOT[type],
      level: clamp5(opts.level | 0 || 1, 1, 5),
      ammo: 0,
      mag: 0,
      reloading: 0,
      cd: 0,
      salvo: 0,
      salvoT: 0,
      mesh: null,
      aim: 0,
      get stats() {
        const o = {};
        for (const k of Object.keys(S2)) o[k] = Array.isArray(S2[k]) && k !== "cost" ? S2[k][w.level - 1] : S2[k];
        return o;
      },
      upgradeCost() {
        return w.level >= 5 ? null : S2.cost[w.level - 1];
      },
      get passive() {
        return type === "lames" || type === "pointes";
      }
    };
    let lastAimRange = 0, model = null;
    const wp = new THREE.Vector3(), wd = new THREE.Vector3(), tq = new THREE.Quaternion(), muz = new THREE.Vector3();
    function build() {
      if (model) {
        v.group.remove(model.root);
        model.root.traverse((o) => {
          if (o.isMesh) o.geometry.dispose();
        });
      }
      model = buildModel(THREE, type, w.level, v);
      const mp = mountPoint(v, w.slot);
      model.root.position.set(mp[0], mp[1], mp[2]);
      v.group.add(model.root);
      w.mesh = model.root;
      const st = w.stats;
      w.mag = st.mag || 0;
      w.ammo = Math.min(w.ammo || w.mag, w.mag) || w.mag;
      applyContact();
    }
    function applyContact() {
      const m = v.contactMul || (v.contactMul = { front: 1, side: 1, rear: 1 });
      m.front = 1;
      m.side = 1;
      for (const o of Object.values(v.weapons || {})) {
        if (o.type === "pointes") m.front = Math.max(m.front, o.stats.mul);
        if (o.type === "lames") m.side = Math.max(m.side, o.stats.mul);
      }
    }
    w.applyContact = applyContact;
    w.reload = function reload() {
      if (w.passive || w.reloading > 0 || w.ammo >= w.mag) return false;
      w.reloading = w.stats.reload;
      w.salvo = 0;
      if (ctx2.events) ctx2.events.emit("weapon:reload", { vehicle: v, weapon: w });
      return true;
    };
    w.upgrade = function upgrade() {
      if (w.level >= 5) return w.level;
      w.level++;
      build();
      return w.level;
    };
    w.fire = function fire() {
      if (w.passive || w.reloading > 0 || w.cd > 0) return false;
      if (w.ammo <= 0) {
        if (ctx2.events) ctx2.events.emit("weapon:empty", { vehicle: v, weapon: w });
        w.reload();
        return false;
      }
      const st = w.stats;
      if (type === "roquettes") {
        if (w.salvo > 0) return false;
        w.salvo = Math.min(st.salvo, w.ammo);
        w.salvoT = 0;
        return true;
      }
      shoot(0);
      w.cd += type === "mitrailleuse" ? 1 / st.rate : st.cooldown;
      return true;
    };
    function shoot(mi) {
      const st = w.stats;
      (model.turret || model.root).updateWorldMatrix(true, false);
      const m = model.muzzles[mi % model.muzzles.length], node = type === "canon" ? model.turret.userData.barrel : model.turret || model.root;
      node.updateWorldMatrix(true, false);
      muz.copy(m).applyMatrix4(node.matrixWorld);
      wd.set(0, 0, -1).transformDirection(node.matrixWorld);
      if (type === "canon") {
        const g = 14, vv = st.speed, h2 = Math.hypot(wd.x, wd.z) || 1, lock = lastAimRange > 0 ? { d: lastAimRange } : sys.nearestAhead(muz.x, muz.z, wd.x / h2, wd.z / h2, st.range, 0.25, v);
        if (lock) {
          const th = 0.5 * Math.asin(clamp5(g * lock.d / (vv * vv), 0, 1));
          const hdir = Math.atan2(-wd.x, -wd.z);
          wd.set(-Math.sin(hdir) * Math.cos(th), Math.sin(th), -Math.cos(hdir) * Math.cos(th));
        }
      }
      if (type === "mitrailleuse") {
        const sp = st.spread * Math.PI / 180;
        wd.x += (Math.random() - 0.5) * sp;
        wd.y += (Math.random() - 0.5) * sp;
        wd.z += (Math.random() - 0.5) * sp;
        wd.normalize();
      }
      w.ammo--;
      const o = { x: muz.x, y: muz.y, z: muz.z, dir: wd, owner: v, weapon: w };
      if (type === "mitrailleuse") Object.assign(o, { kind: "bullet", speed: st.speed, dmg: st.dmg, range: st.range });
      else if (type === "roquettes") Object.assign(o, { kind: "rocket", speed: st.speed, dmg: st.dmg, splash: st.splash, range: st.range, homing: st.homing });
      else Object.assign(o, { kind: "shell", speed: st.speed, dmg: st.dmg, splash: st.splash, range: st.range, grav: 14 });
      sys.spawn(o);
      fx.muzzleFlash(muz, wd, type === "canon" ? 1.8 : type === "roquettes" ? 1.1 : 0.8);
      if (ctx2.events) ctx2.events.emit("weapon:fire", { vehicle: v, weapon: w, type, point: { x: muz.x, y: muz.y, z: muz.z } });
      if (w.ammo <= 0) w.reload();
    }
    w.update = function update(dt, c) {
      w.cd -= dt;
      if (w.cd < -dt) w.cd = -dt;
      if (w.reloading > 0) {
        w.reloading -= dt;
        if (w.reloading <= 0) {
          w.reloading = 0;
          w.ammo = w.mag;
        }
      }
      if (model.turret) {
        const want2 = c.aim !== void 0 ? c.aim - v.state.yaw : 0;
        let dd = want2 - w.aim;
        dd = Math.atan2(Math.sin(dd), Math.cos(dd));
        w.aim += clamp5(dd, -6 * dt, 6 * dt);
        model.turret.rotation.y = w.aim;
        if (type === "canon") {
          lastAimRange = c.aimRange || 0;
          if (c.aimPitch !== void 0) model.turret.userData.barrel.rotation.x = clamp5(c.aimPitch, 0, 0.7);
        }
      }
      for (const g of model.spin) g.rotation.x += (v.destroyed ? 0 : 14 + Math.abs(v.state.speed) * 0.6) * dt;
      if (w.salvo > 0 && w.reloading <= 0) {
        w.salvoT -= dt;
        while (w.salvoT <= 0 && w.salvo > 0 && w.ammo > 0) {
          shoot(w.ammo + w.salvo);
          w.salvo--;
          w.salvoT += 0.12;
        }
        if (w.salvo <= 0) w.cd = 0.4;
      }
      if (w.passive) return;
      const want = type === "mitrailleuse" ? c.fire : type === "roquettes" ? c.fire2 : c.fire3;
      if (want && !v.destroyed) {
        if (type === "mitrailleuse") {
          let guard = 4;
          while (w.cd <= 0 && guard-- > 0 && w.fire()) ;
        } else w.fire();
      }
      if (c.reload) w.reload();
    };
    w.dispose = function dispose() {
      if (model) {
        v.group.remove(model.root);
        model.root.traverse((o) => {
          if (o.isMesh) o.geometry.dispose();
        });
        model = null;
      }
    };
    build();
    w.ammo = w.mag;
    return w;
  }
  var clamp5, WEAPON_TYPES, DEFAULT_SLOT, GUN, WEAPON_STATS, systems;
  var init_weapons = __esm({
    "common/vehicles/weapons.js"() {
      init_fx();
      init_geo();
      clamp5 = (v, a, b) => v < a ? a : v > b ? b : v;
      WEAPON_TYPES = ["mitrailleuse", "roquettes", "canon", "lames", "pointes"];
      DEFAULT_SLOT = { mitrailleuse: "toit", roquettes: "capot", canon: "arriere", lames: "flancs", pointes: "avant" };
      GUN = { color: 3816772, steel: 9278617, dark: 2303531, olive: 4872750, red: 14033691 };
      WEAPON_STATS = {
        mitrailleuse: { dmg: [3, 4.5, 6.5, 9, 13], rate: [9, 11, 13, 15, 18], mag: [100, 140, 200, 280, 400], reload: [2.4, 2.1, 1.8, 1.5, 1.2], spread: [3.2, 2.8, 2.2, 1.6, 1.1], range: 95, speed: 170, cost: [300, 600, 1100, 1900] },
        roquettes: { dmg: [38, 50, 66, 86, 112], splash: [4, 4.4, 4.8, 5.2, 5.8], salvo: [2, 4, 6, 8, 8], mag: [4, 8, 12, 16, 20], reload: [5, 4.5, 4, 3.5, 3], speed: 62, range: 190, homing: [0, 0, 0.9, 1.3, 1.8], cost: [450, 900, 1600, 2800] },
        canon: { dmg: [90, 120, 155, 200, 260], splash: [5, 5.5, 6, 6.5, 7.5], mag: [6, 8, 10, 12, 16], reload: [3.2, 2.8, 2.4, 2, 1.6], cooldown: [0.9, 0.8, 0.7, 0.6, 0.5], speed: 85, range: 170, cost: [500, 1e3, 1800, 3e3] },
        lames: { mul: [1.5, 1.8, 2.2, 2.6, 3.2], cost: [250, 500, 900, 1500] },
        pointes: { mul: [1.6, 2, 2.5, 3, 3.8], cost: [250, 500, 900, 1500] }
      };
      systems = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/vehicles/collisions.js
  function vehicleCollisions(ctx2) {
    let r = regs.get(ctx2);
    if (r) return r;
    const set = /* @__PURE__ */ new Set(), cool = /* @__PURE__ */ new Map();
    const tmp = { x: 0, y: 0, z: 0 }, nrm = { x: 0, y: 0, z: 0 };
    function circles(v, out) {
      const s = v.state, d = v.dims, rad = Math.max(0.45, d.width * 0.44), n = clamp6(Math.ceil(d.length / (1.6 * rad)), 2, 5), z0 = d.zFront + rad, z1 = d.zBack - rad, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
      out.length = 0;
      for (let i = 0; i < n; i++) {
        const zl = z0 + (z1 - z0) * (i / (n - 1));
        out.push({ x: s.x + sn * zl, z: s.z + cs * zl, r: rad });
      }
      return out;
    }
    const ca = [], cb = [];
    function pair(a, b, dt) {
      const sa = a.state, sb = b.state, reach = (a.dims.length + b.dims.length) / 2 + 1.5;
      if ((sa.x - sb.x) ** 2 + (sa.z - sb.z) ** 2 > reach * reach) return;
      if (Math.abs(sa.y - sb.y) > 1.9 + (a.kind === "heli" || b.kind === "heli" ? 0 : 0)) return;
      if (a.kind === "heli" && a.state.alt > 3 || b.kind === "heli" && b.state.alt > 3) return;
      circles(a, ca);
      circles(b, cb);
      let best = 0, bi = -1, bj = -1;
      for (let i = 0; i < ca.length; i++) for (let j = 0; j < cb.length; j++) {
        const dx = ca[i].x - cb[j].x, dz = ca[i].z - cb[j].z, rr = ca[i].r + cb[j].r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const pen = rr - Math.sqrt(d2);
          if (pen > best) {
            best = pen;
            bi = i;
            bj = j;
          }
        }
      }
      if (bi < 0) return;
      let nx = ca[bi].x - cb[bj].x, nz = ca[bi].z - cb[bj].z;
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      const ma = a.mass, mb = b.mass, tot = ma + mb, ia = 1 / ma, ib = 1 / mb;
      const pa = best * (mb / tot) * 1.02, pb = best * (ma / tot) * 1.02;
      sa.x += nx * pa;
      sa.z += nz * pa;
      sb.x -= nx * pb;
      sb.z -= nz * pb;
      const vn = (sa.vx - sb.vx) * nx + (sa.vz - sb.vz) * nz;
      if (vn < 0) {
        const e = (a.P.restitution + b.P.restitution) / 2, j = -(1 + e) * vn / (ia + ib);
        sa.vx += j * ia * nx;
        sa.vz += j * ia * nz;
        sb.vx -= j * ib * nx;
        sb.vz -= j * ib * nz;
        const key5 = a.group.id < b.group.id ? a.group.id + ":" + b.group.id : b.group.id + ":" + a.group.id, t = cool.get(key5) || 0;
        if (-vn > 1.5 && t <= 0) {
          cool.set(key5, 0.2);
          const px = (ca[bi].x + cb[bj].x) / 2, pz = (ca[bi].z + cb[bj].z) / 2;
          tmp.x = px;
          tmp.y = (sa.y + sb.y) / 2 + 0.6;
          tmp.z = pz;
          nrm.x = nx;
          nrm.y = 0;
          nrm.z = nz;
          a.ram(b, tmp, nrm, -vn);
          if (ctx2.events) ctx2.events.emit("vehicle:collision", { a, b, relSpeed: -vn, point: { x: px, y: tmp.y, z: pz } });
        }
      }
      a.group.position.set(sa.x, a.group.position.y, sa.z);
      b.group.position.set(sb.x, b.group.position.y, sb.z);
    }
    const wsys = weaponSystem(ctx2);
    wsys.vehicles = set;
    r = {
      vehicles: set,
      add(v) {
        set.add(v);
      },
      remove(v) {
        set.delete(v);
      },
      /** Une fois par pas, après avoir avancé les véhicules. */
      update(dt) {
        wsys.update(dt);
        for (const [k, t] of cool) {
          if (t - dt <= 0) cool.delete(k);
          else cool.set(k, t - dt);
        }
        const list = [...set];
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) pair(list[i], list[j], dt);
      },
      /** Explosion en (x, y, z) : blesse et repousse les voisins (chute linéaire jusqu'à `radius`). from = le véhicule qui explose (épargné). */
      splash(x, y, z, radius, maxImpulse, from) {
        for (const v of set) {
          if (v === from) continue;
          const s = v.state, dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) - v.dims.width * 0.5;
          if (d > radius) continue;
          const k = 1 - clamp6(d, 0, radius) / radius, imp = maxImpulse * k, nx = dx / (Math.hypot(dx, dz) || 1), nz = dz / (Math.hypot(dx, dz) || 1);
          s.vx += nx * imp * 0.6 / Math.sqrt(v.mass);
          s.vz += nz * imp * 0.6 / Math.sqrt(v.mass);
          if (s.onGround) s.vy = Math.max(s.vy, imp * 0.18 / Math.sqrt(v.mass));
          v.damage({ point: { x: s.x - nx * v.dims.width * 0.4, y: s.y + 0.7, z: s.z - nz * v.dims.width * 0.4 }, normal: { x: nx, y: 0.2, z: nz }, impulse: imp });
        }
      }
    };
    regs.set(ctx2, r);
    return r;
  }
  var regs, clamp6;
  var init_collisions = __esm({
    "common/vehicles/collisions.js"() {
      init_weapons();
      regs = /* @__PURE__ */ new WeakMap();
      clamp6 = (v, a, b) => v < a ? a : v > b ? b : v;
    }
  });

  // common/vehicles/damage.js
  function installDamage(R3) {
    const { THREE, ctx: ctx2, v, tpl, fx } = R3;
    const tmpP = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpC = new THREE.Vector3(), tmpB = new THREE.Vector3();
    const sizeK = clamp7(Math.sqrt(tpl.dims.length / 4.2), 0.7, 1.5), W3 = tpl.dims.width;
    const center = new THREE.Vector3(0, tpl.dims.height * 0.45, (tpl.dims.zFront + tpl.dims.zBack) / 2);
    const partCenters = {};
    if (tpl.glb) {
      for (const tag of DETACH) if (tpl.anchors[tag]) partCenters[tag] = new THREE.Vector3(...tpl.anchors[tag]);
    }
    for (const tag of DETACH) {
      if (tpl.glb) break;
      for (const [li, name] of R3.layerNames.entries()) {
        for (const r of tpl.layers[name].regions.get(tag) || []) {
          const it = R3.deformer.items[li];
          let x = 0, y = 0, z = 0;
          for (let i = r.start; i < r.start + r.count; i++) {
            x += it.rest[i * 3];
            y += it.rest[i * 3 + 1];
            z += it.rest[i * 3 + 2];
          }
          const pc = partCenters[tag] || (partCenters[tag] = new THREE.Vector3());
          pc.set(x / r.count, y / r.count, z / r.count);
        }
      }
    }
    function setGlass(state) {
      R3.glassState = state;
      const L2 = tpl.layers.fixed, it = R3.deformer.items[1], c = new THREE.Color().set(state === "ok" && tpl.glassHex !== void 0 ? tpl.glassHex : GLASS_COL[state]).convertSRGBToLinear();
      for (const r of L2.regions.get("glass") || []) {
        const col = R3.meshes.fixed.geometry.attributes.color;
        for (let i = r.start; i < r.start + r.count; i++) col.setXYZ(i, c.r, c.g, c.b);
        col.needsUpdate = true;
      }
    }
    function debrisParts(tag) {
      const d = tpl.dims, W22 = d.width, paintHex = tpl.paintable ? v.color : 13620184, B2 = (c, sz, hex3) => boxPart(THREE, c, sz, hex3, "", "fixed");
      if (tag === "hood") return [B2([0, 0, 0], [W22 * 0.62, 0.05, 0.95], paintHex), B2([0, 0.04, 0], [W22 * 0.3, 0.03, 0.4], 2763825)];
      if (tag.startsWith("door")) return [B2([0, 0, 0], [0.06, 0.62, 1], paintHex), B2([0, 0.26, 0], [0.07, 0.24, 0.8], 989992)];
      if (tag.startsWith("bumper")) return [B2([0, 0, 0], [W22 * 0.8, 0.2, 0.18], 1382170), B2([0, 0.02, 0.05], [W22 * 0.7, 0.08, 0.1], 9278617)];
      return [B2([0, 0, 0], [0.16, 0.12, 0.08], 1382170)];
    }
    function detachGlb(tag, push, power, hanging) {
      if (v.parts[tag] === false || !tpl.anchors[tag]) return false;
      const a2 = assemble(debrisParts(tag), THREE), geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(a2.pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(a2.nor, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(a2.col, 3));
      geo.computeBoundingSphere();
      const g = new THREE.Group(), m = new THREE.Mesh(geo, R3.mats.fixed);
      m.castShadow = true;
      g.add(m);
      const a = tpl.anchors[tag];
      v.group.updateMatrixWorld(true);
      if (hanging) {
        g.position.set(a[0], a[1], a[2]);
        hang(tag, g, [geo]);
        v.parts[tag] = false;
        return true;
      }
      g.position.copy(v.group.localToWorld(tmpC.set(a[0], a[1], a[2])));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      if (tag.endsWith("_l")) g.rotateY(Math.PI);
      ctx2.scene.add(g);
      tmpB.set(a[0], a[1], a[2]).sub(center).normalize().applyQuaternion(v.group.getWorldQuaternion(tmpQ));
      const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
      R3.bits.push({ obj: g, geos: [geo], vel: new THREE.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
      trimBits();
      v.parts[tag] = false;
      return true;
    }
    function detach(tag, push, power, hanging) {
      if (tpl.glb) return detachGlb(tag, push, power, hanging);
      const parts = [];
      for (const [li, name] of R3.layerNames.entries()) {
        const meshes = R3.meshes[name], it = R3.deformer.items[li];
        for (const r of tpl.layers[name].regions.get(tag) || []) {
          if (it.dead[r.start]) continue;
          parts.push({ li, name, r, it });
        }
      }
      if (!parts.length) return false;
      const g = new THREE.Group();
      let cx = 0, cy = 0, cz = 0, n = 0;
      for (const { r, it } of parts) for (let i = r.start; i < r.start + r.count; i++) {
        cx += it.pos[i * 3];
        cy += it.pos[i * 3 + 1];
        cz += it.pos[i * 3 + 2];
        n++;
      }
      cx /= n;
      cy /= n;
      cz /= n;
      const geos2 = [];
      for (const { name, r, it } of parts) {
        const geo = new THREE.BufferGeometry(), P2 = new Float32Array(r.count * 3), N = new Float32Array(r.count * 3);
        for (let i = 0; i < r.count; i++) {
          P2[i * 3] = it.pos[(r.start + i) * 3] - cx;
          P2[i * 3 + 1] = it.pos[(r.start + i) * 3 + 1] - cy;
          P2[i * 3 + 2] = it.pos[(r.start + i) * 3 + 2] - cz;
        }
        N.set(it.nor.subarray(r.start * 3, (r.start + r.count) * 3));
        geo.setAttribute("position", new THREE.BufferAttribute(P2, 3));
        geo.setAttribute("normal", new THREE.BufferAttribute(N, 3));
        geo.setAttribute("color", new THREE.BufferAttribute(R3.meshes[name].geometry.attributes.color.array.slice(r.start * 3, (r.start + r.count) * 3), 3));
        geo.computeBoundingSphere();
        geos2.push(geo);
        const m = new THREE.Mesh(geo, R3.meshes[name].material);
        m.castShadow = name === "paint";
        g.add(m);
      }
      for (const { li, r } of parts) R3.deformer.kill(li, r.start, r.count, cx, cy, cz);
      if (hanging) {
        g.position.set(cx, cy, cz);
        hang(tag, g, geos2);
        v.parts[tag] = false;
        return true;
      }
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(cx, cy, cz)));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      ctx2.scene.add(g);
      tmpB.set(cx, cy, cz).sub(center).normalize().applyQuaternion(g.quaternion);
      const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
      R3.bits.push({ obj: g, geos: geos2, vel: new THREE.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
      trimBits();
      v.parts[tag] = false;
      return true;
    }
    function trimBits() {
      while (R3.bits.length > 12) freeBit(R3.bits.shift());
    }
    function freeBit(b) {
      ctx2.scene.remove(b.obj);
      if (b.geos) for (const g of b.geos) g.dispose();
    }
    function loseWheel(i, push) {
      const w = R3.wheels[i];
      if (!w || w.lost) return false;
      w.lost = true;
      w.pivot.visible = false;
      v.wheelsLost++;
      if (w.flat) setFlat(w, false);
      {
        const sg = R3.sag;
        sg.tr += (w.x < 0 ? 1 : -1) * 0.06;
        sg.tp += w.front ? -0.045 : 0.035;
        sg.ty -= 0.07;
      }
      v.pull = (v.pull || 0) + (w.x < 0 ? 0.28 : -0.28) * (w.front ? 1 : 0.5);
      const g = new THREE.Group(), m = new THREE.Mesh(w.mesh.geometry, w.mesh.material);
      g.add(m);
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(w.x, w.r, w.z)));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      ctx2.scene.add(g);
      const s = v.state, side = w.x < 0 ? -1 : 1;
      tmpB.set(side, 0, 0).applyQuaternion(g.quaternion);
      R3.bits.push({ obj: g, geos: null, vel: new THREE.Vector3(s.vx * 0.9 + tmpB.x * (push || 3), 4 + Math.random() * 4, s.vz * 0.9 + tmpB.z * (push || 3)), spin: new THREE.Vector3(side * 14, (Math.random() - 0.5) * 4, 0), age: 0, still: false });
      trimBits();
      return true;
    }
    function setFlat(w, on) {
      if (!!w.flat === on || on && w.lost) return false;
      w.flat = on;
      const k = on ? 1 : -1, side = w.x < 0 ? 1 : -1;
      w.pivot.scale.y = on ? 0.72 : 1;
      w.pivot.position.y -= k * w.r * 0.28;
      v.wheelsFlat += k;
      v.pull = (v.pull || 0) + k * side * 0.06 * (w.front ? 1 : 0.5);
      R3.sag.tr += k * side * 0.022;
      R3.sag.tp += k * (w.front ? -0.016 : 0.012);
      if (v.wheelsFlat <= 0 && !v.wheelsLost) v.pull = 0;
      return true;
    }
    function hang(tag, obj, geos2) {
      const box2 = new THREE.Box3();
      for (const g of geos2) {
        g.computeBoundingBox();
        box2.union(g.boundingBox);
      }
      const pivot = new THREE.Group(), side = obj.position.x < 0 ? -1 : 1;
      pivot.position.set(obj.position.x + side * 0.04, obj.position.y - 0.05, obj.position.z + box2.min.z);
      obj.position.set(0, 0, -box2.min.z);
      pivot.add(obj);
      v.group.add(pivot);
      R3.hang[tag] = { pivot, obj, geos: geos2, side, a: 0.35, va: 2.5 };
    }
    function dropHanging(tag, push, keep) {
      const h2 = R3.hang[tag];
      if (!h2) return false;
      delete R3.hang[tag];
      v.group.remove(h2.pivot);
      if (!keep) {
        for (const g2 of h2.geos) g2.dispose();
        return true;
      }
      v.group.updateMatrixWorld(true);
      const g = h2.obj;
      g.position.copy(v.group.localToWorld(tmpC.copy(h2.pivot.position)));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      ctx2.scene.add(g);
      tmpB.set(h2.side, 0, 0).applyQuaternion(g.quaternion);
      const s = v.state, k = push || 4;
      R3.bits.push({ obj: g, geos: h2.geos, vel: new THREE.Vector3(s.vx * 0.8 + tmpB.x * k, 2 + Math.random() * 3, s.vz * 0.8 + tmpB.z * k), spin: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8), age: 0, still: false });
      trimBits();
      return true;
    }
    R3.hang = {};
    R3.swingDoors = function swingDoors(dt) {
      for (const tag in R3.hang) {
        const h2 = R3.hang[tag], open = 0.3 + Math.min(0.55, Math.abs(v.state.speed) / 45);
        h2.va += ((open - h2.a) * 30 - h2.va * 3 + v.state.steer * h2.side * Math.abs(v.state.speed) * 0.25) * dt;
        h2.a += h2.va * dt;
        if (h2.a < 0.06) {
          h2.a = 0.06;
          h2.va = Math.abs(h2.va) * 0.5;
        } else if (h2.a > 1.15) {
          h2.a = 1.15;
          h2.va = -Math.abs(h2.va) * 0.5;
        }
        h2.pivot.rotation.y = h2.side * h2.a;
      }
    };
    function startFire(base2) {
      const size = base2 * clamp7(tpl.dims.height / 1.2, 1, 1.35);
      if (R3.flame) {
        R3.flame.setSize(size);
        return;
      }
      R3.flame = fx.flame(R3.hoodAnchor, null, size, { extent: R3.hoodExtent });
    }
    function setBurn(level) {
      if (R3.burn === level) return;
      R3.burn = level;
      R3.meshes.paint.material = R3.mats.paint(v.color, level);
      if (tpl.glb) {
        const col = R3.meshes.fixed.geometry.attributes.color, src = tpl.layers.fixed.col, k = level === 0 ? 1 : level === 1 ? 0.6 : 0.28, glass = tpl.layers.fixed.regions.get("glass") || [];
        const isGlass = (i) => glass.some((r) => i >= r.start && i < r.start + r.count);
        for (let i = 0; i < src.length / 3; i++) if (!isGlass(i)) col.setXYZ(i, src[i * 3] * k, src[i * 3 + 1] * k, src[i * 3 + 2] * k);
        col.needsUpdate = true;
      }
    }
    function lampsOff() {
      R3.lampsForced = true;
    }
    const breakable = !!(v.options && v.options.breakdown);
    function breakDown() {
      if (v.broken || v.destroyed) return;
      v.broken = true;
      v.hp = 0;
      detach("hood", 4);
      setGlass("cracked");
      R3.deformer.push(0, tpl.dims.height * 0.6, tpl.dims.zFront + 0.5, 0, -0.3, 1, 1, R3.maxDepth * 0.8);
      v.dent = R3.deformer.total;
      refreshHealth();
      ctx2.events.emit("vehicle:broken", { vehicle: v });
    }
    function die(power) {
      if (breakable) breakDown();
      else v.explode(power);
    }
    v.damage = function damage(info) {
      if (!info) return;
      const impulse = info.impulse || 0;
      if (impulse < 1.2 && !info.force) return;
      v.group.updateMatrixWorld(true);
      if (info.local) tmpP.copy(info.point);
      else v.group.worldToLocal(tmpP.set(info.point.x, info.point.y, info.point.z));
      const q = v.group.getWorldQuaternion(tmpQ).invert();
      const nrm = info.normal || { x: 0, y: 0, z: 0 };
      tmpN.set(nrm.x, nrm.y, nrm.z);
      if (!info.local) tmpN.applyQuaternion(q);
      if (tmpN.lengthSq() < 1e-6) tmpN.copy(center).sub(tmpP);
      tmpN.y *= 0.5;
      tmpN.normalize();
      if (tmpN.dot(tmpC.copy(center).sub(tmpP)) < 0) tmpN.negate();
      const depth = clamp7((0.03 + impulse * 7e-3) * sizeK * (breakable ? 1.5 : 1), 0.04, R3.maxDepth), radius = clamp7((0.42 + impulse * 0.016) * sizeK, 0.45, 1.1);
      if (impulse < (breakable ? 2.8 : 4.5) && !info.force) {
      } else if (!v.destroyed || info.force) R3.deformer.push(tmpP.x, tmpP.y, tmpP.z, tmpN.x, tmpN.y, tmpN.z, radius, depth);
      v.dent = R3.deformer.total;
      const wp = v.group.localToWorld(tmpC.copy(tmpP));
      const crash = { vehicle: v, impulse, point: wp.clone() };
      if (impulse >= 2.5 && R3.crashCd <= 0) {
        R3.crashCd = 0.12;
        fx.sparks(wp, { x: info.normal ? info.normal.x : 0, y: 0, z: info.normal ? info.normal.z : 0 }, Math.min(26, 4 + Math.floor(impulse * 0.8)));
        if (impulse > 10) fx.debris(wp, [v.color, 1382170, 10134944], Math.min(14, Math.floor(impulse * 0.5)), { style: v.style === "voxel" ? "cubes" : "shards", speed: 4 + impulse * 0.2, size: 0.8 });
        ctx2.events.emit("vehicle:crash", crash);
      }
      if (impulse > 8) for (const tag of DETACH) {
        const pc = partCenters[tag];
        if (!pc || v.parts[tag] === false && !R3.hang[tag]) continue;
        if (pc.distanceTo(tmpP) >= radius * 1.5 + 0.4) continue;
        if (R3.hang[tag]) dropHanging(tag, 2 + impulse * 0.15, true);
        else if (Math.random() < clamp7((impulse - 7) * 0.05, 0, 0.7)) detach(tag, 2 + impulse * 0.15, 1, tag.startsWith("door") && impulse < 18);
      }
      if (impulse > 9 && R3.glassState === "ok" && Math.random() < 0.7) setGlass("cracked");
      if (impulse > 10 && impulse <= 22) {
        for (const w of R3.wheels) if (!w.lost && !w.flat && Math.hypot(w.x - tmpP.x, w.z - tmpP.z) < 1.4 && Math.random() < 0.4) {
          if (setFlat(w, true)) refreshHealth();
          break;
        }
      }
      if (impulse > 22) for (let i = 0; i < R3.wheels.length; i++) {
        const w = R3.wheels[i];
        if (Math.hypot(w.x - tmpP.x, w.z - tmpP.z) < 1.4 && Math.random() < 0.45) {
          loseWheel(i, 2 + impulse * 0.1);
          break;
        }
      }
      if (info.hp !== false && !v.invulnerable && !v.destroyed) {
        const loss = Math.max(0, impulse - 3.5) * 1.7 * v.damageScale * (v.P.dmgMul ?? 1) * (1.3 - 0.14 * v.stats.protection);
        if (loss > 0) {
          v.hp = Math.max(0, v.hp - loss);
          refreshHealth();
          if (v.hp <= 0) die(info.power);
        }
      }
    };
    function refreshHealth() {
      const ratio = v.hp / v.maxHp;
      v.perfK = (ratio >= 0.35 ? 1 : 0.72 + ratio / 0.35 * 0.28) * Math.pow(0.88, v.wheelsLost) * Math.pow(0.95, v.wheelsFlat);
      if (v.destroyed) return;
      if (v.broken) startFire(0.9);
      else if (ratio < 0.4) startFire(1.15 + (0.4 - ratio) * 3.2);
      else if (R3.flame) {
        R3.flame.stop();
        R3.flame = null;
      }
    }
    R3.refreshHealth = refreshHealth;
    v.hurt = function hurt2(hp, info = {}) {
      if (v.invulnerable || v.destroyed || hp <= 0) return 0;
      const loss = hp * v.damageScale, before = v.hp;
      v.hp = Math.max(0, v.hp - loss);
      if (info.point) v.damage({ point: info.point, normal: info.normal, impulse: clamp7(4.5 + hp * 0.12, 4.5, 14), hp: false });
      refreshHealth();
      if (ctx2.events) ctx2.events.emit("vehicle:hurt", { vehicle: v, amount: before - v.hp, source: info.source, weapon: info.weapon });
      if (v.hp <= 0) die();
      return before - v.hp;
    };
    v.explode = function explode(power = 1) {
      if (v.destroyed) return;
      v.destroyed = true;
      v.broken = false;
      v.hp = 0;
      v.perfK = 0.4;
      v.group.updateMatrixWorld(true);
      const wp = v.group.localToWorld(tmpC.copy(center)).clone();
      fx.explosion(wp, clamp7(power * (0.8 + tpl.dims.length / 9), 0.8, 2.2), { style: v.style === "voxel" ? "cubes" : "normal" });
      fx.debris(wp, [v.color, 1382170, 10134944, 16437836], 18, { style: v.style === "voxel" ? "cubes" : "shards", speed: 9, size: 1.1 });
      for (const tag in R3.hang) dropHanging(tag, 6, true);
      for (const tag of ["hood", "door_l", "door_r", "mirror_l", "mirror_r"]) if (Math.random() < 0.85) detach(tag, 6, 1.4);
      if (Math.random() < 0.6) detach("bumper_f", 5);
      if (Math.random() < 0.5) detach("bumper_r", 5);
      const n = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) loseWheel(Math.random() * R3.wheels.length | 0, 5);
      R3.deformer.push(0, tpl.dims.height * 0.7, tpl.dims.zFront + 0.6, 0, -0.3, 1, 1.1, R3.maxDepth * 0.8);
      setGlass("burnt");
      setBurn(2);
      lampsOff();
      startFire(2.1);
      R3.wreckT = 0;
      v.state.vy = Math.max(v.state.vy, 4.5);
      v.state.onGround = false;
      v.state.vx *= 0.6;
      v.state.vz *= 0.6;
      v.state.flying = false;
      vehicleCollisions(ctx2).splash(wp.x, wp.y, wp.z, 7 * clamp7(power, 0.8, 2), 24 * clamp7(power, 0.8, 2), v);
      ctx2.events.emit("vehicle:destroyed", { vehicle: v });
    };
    v.repair = function repair(amount = v.maxHp) {
      const before = v.hp;
      v.hp = Math.min(v.maxHp, v.hp + amount);
      if (v.hp > 0) v.broken = false;
      if (v.hp >= v.maxHp * 0.999 && (before < v.maxHp || v.dent > 0 || v.destroyed)) fullReset();
      else if (v.hp > before) {
        R3.deformer.relax(clamp7((v.hp - before) / Math.max(1, v.maxHp - before), 0, 1) * 0.9);
        v.dent = R3.deformer.total;
        refreshHealth();
      }
    };
    function fullReset() {
      for (const it of R3.deformer.items) {
        it.dead.fill(0);
      }
      R3.deformer.relax(1);
      for (const b of R3.bits) freeBit(b);
      R3.bits.length = 0;
      for (const tag in R3.hang) dropHanging(tag, 0, false);
      for (const w of R3.wheels) {
        setFlat(w, false);
        w.lost = false;
        w.pivot.visible = true;
      }
      Object.assign(R3.sag, { tp: 0, tr: 0, ty: 0 });
      v.wheelsLost = 0;
      v.pull = 0;
      v.destroyed = false;
      v.broken = false;
      v.perfK = 1;
      v.dent = 0;
      R3.lampsForced = false;
      R3.exploded = false;
      for (const tag of DETACH) v.parts[tag] = true;
      setGlass("ok");
      setBurn(0);
      if (R3.flame) {
        R3.flame.stop();
        R3.flame = null;
      }
      v.hp = v.maxHp;
    }
    v.fix = function fix(what = "all") {
      if (what === "all") {
        const c = v.condition();
        v.repair(v.maxHp);
        return { all: true, before: c };
      }
      const done = [];
      if (what === "wheels") {
        for (const w of R3.wheels) if (setFlat(w, false)) done.push("pneu");
        for (const w of R3.wheels) if (w.lost) {
          w.lost = false;
          w.pivot.visible = true;
          v.wheelsLost = Math.max(0, v.wheelsLost - 1);
          done.push("roue");
        }
        v.pull = 0;
        Object.assign(R3.sag, { tp: 0, tr: 0, ty: 0 });
        refreshHealth();
      } else if (what === "parts") {
        for (const tag of DETACH) if (v.parts[tag] === false) {
          dropHanging(tag, 0, false);
          if (!tpl.glb) for (const [li, name] of R3.layerNames.entries()) for (const r of tpl.layers[name].regions.get(tag) || []) R3.deformer.revive(li, r.start, r.count);
          v.parts[tag] = true;
          done.push(tag);
        }
      } else if (what === "glass") {
        if (R3.glassState !== "ok") {
          setGlass("ok");
          done.push("vitres");
        }
      } else if (what === "paint") {
        R3.deformer.cleanPaint();
        done.push("peinture");
      } else if (what === "dents") {
        R3.deformer.relax(1);
        v.dent = 0;
        done.push("t\xF4le");
      } else if (what === "fire") {
        if (R3.flame) {
          R3.flame.stop();
          R3.flame = null;
        }
        R3.burnT = 0;
        setBurn(0);
        done.push("feu");
      }
      return done;
    };
    v.condition = function condition() {
      return { hp: v.hp, maxHp: v.maxHp, hp01: v.hp / v.maxHp, dent: v.dent, wheelsLost: v.wheelsLost, wheelsFlat: v.wheelsFlat, partsLost: DETACH.filter((t) => v.parts[t] === false), glass: R3.glassState, burning: !!R3.flame, burn: R3.burn, destroyed: v.destroyed, broken: v.broken };
    };
    v.repairCost = function repairCost(prices) {
      const p = { hp: 2, wheel: 80, part: 40, glass: 30, dent: 60, ...prices || {} }, c = v.condition();
      return Math.round((v.maxHp - v.hp) * p.hp + c.wheelsLost * p.wheel + (c.wheelsFlat || 0) * p.wheel * 0.4 + c.partsLost.length * p.part + (c.glass !== "ok" ? p.glass : 0) + Math.min(1, c.dent / 0.4) * p.dent);
    };
    v.reset = function reset(p) {
      fullReset();
      const s = v.state;
      Object.assign(s, { vx: 0, vz: 0, vy: 0, speed: 0, yawVel: 0, pitch: 0, roll: 0, onGround: true, flying: false, nitro: 100, nitroLock: false });
      if (p) {
        if (p.x !== void 0) s.x = p.x;
        if (p.z !== void 0) s.z = p.z;
        if (p.y !== void 0) s.y = p.y;
        if (p.yaw !== void 0) s.yaw = p.yaw;
      }
    };
    R3.sparkT = 0;
    R3.updateDamage = function(dt) {
      R3.crashCd -= dt;
      if (!v.destroyed && v.hp / v.maxHp < 0.3 && Math.abs(v.state.speed) > 6 && v.state.onGround) {
        R3.sparkT -= dt;
        if (R3.sparkT <= 0) {
          R3.sparkT = 0.25 + Math.random() * 0.35;
          v.group.updateMatrixWorld(true);
          const w = v.group.localToWorld(tmpC.set((Math.random() - 0.5) * W3 * 0.8, 0.15, tpl.dims.zBack - 0.4));
          fx.sparks(w, { x: -Math.sin(v.state.yaw) * -0.3, y: 0, z: -Math.cos(v.state.yaw) * -0.3 }, 5);
        }
      }
      const G4 = v.world && v.world.groundAt ? v.world.groundAt : fx.ground;
      for (let i = R3.bits.length - 1; i >= 0; i--) {
        const b = R3.bits[i];
        b.age += dt;
        if (b.age > 14) {
          freeBit(b);
          R3.bits.splice(i, 1);
          continue;
        }
        if (b.still) continue;
        b.vel.y -= 24 * dt;
        b.obj.position.addScaledVector(b.vel, dt);
        b.obj.rotation.x += b.spin.x * dt;
        b.obj.rotation.y += b.spin.y * dt;
        b.obj.rotation.z += b.spin.z * dt;
        const g = G4(b.obj.position.x, b.obj.position.z) + 0.12;
        if (b.obj.position.y < g) {
          b.obj.position.y = g;
          if (b.vel.y < -2.5) {
            b.vel.y *= -0.3;
            b.vel.x *= 0.6;
            b.vel.z *= 0.6;
            b.spin.multiplyScalar(0.55);
          } else {
            b.vel.set(0, 0, 0);
            b.spin.set(0, 0, 0);
            b.still = true;
          }
        }
      }
      if (R3.flame) {
        if (v.destroyed) {
          R3.wreckT += dt;
          if (R3.wreckT > 16) {
            R3.flame.stop();
            R3.flame = null;
          } else startFire(2.1 * (1 - R3.wreckT / 18));
        } else if (v.hp / v.maxHp < 0.4) {
          R3.burnT += dt;
          setBurn(R3.burnT > 25 ? 2 : R3.burnT > 8 ? 1 : R3.burn);
        }
      }
    };
    v.dispose = function dispose() {
      if (R3.disposed) return;
      R3.disposed = true;
      for (const t of Object.keys(v.weapons || {})) v.unmountWeapon(t);
      vehicleCollisions(ctx2).remove(v);
      if (R3.flame) R3.flame.stop();
      for (const b of R3.bits) freeBit(b);
      R3.bits.length = 0;
      v.group.parent && v.group.parent.remove(v.group);
      for (const name of R3.layerNames) R3.meshes[name].geometry.dispose();
      for (const p of R3.pieceGeos) p.dispose();
    };
    R3.setGlass = setGlass;
    R3.setBurn = setBurn;
  }
  var clamp7, GLASS_COL, DETACH;
  var init_damage = __esm({
    "common/vehicles/damage.js"() {
      init_geo();
      init_collisions();
      clamp7 = (v, a, b) => v < a ? a : v > b ? b : v;
      GLASS_COL = { ok: 989992, cracked: 11122884, burnt: 460551 };
      DETACH = ["hood", "door_l", "door_r", "bumper_f", "bumper_r", "mirror_l", "mirror_r"];
    }
  });

  // common/vehicles/interior.js
  function toGeo(THREE, parts) {
    const a = assemble(parts, THREE), g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  function liningGeo(THREE, tpl, meshes) {
    if (tpl.paintable && !tpl.lineFixed) return meshes.paint.geometry;
    const src = meshes.fixed.geometry, g = new THREE.BufferGeometry(), glass = tpl.layers.fixed.regions.get("glass") || [], idx = [];
    g.setAttribute("position", src.attributes.position);
    g.setAttribute("normal", src.attributes.normal);
    for (let i = 0; i < src.attributes.position.count; i++) if (!glass.some((r) => i >= r.start && i < r.start + r.count)) idx.push(i);
    g.setIndex(idx);
    g.boundingSphere = src.boundingSphere;
    return g;
  }
  function buildInterior(THREE, tpl, style, meshes) {
    const I = tpl.interior, w = tpl.spec.w, [ex, ey, ez] = I.eye, B2 = (c, s, hex3, rot) => boxPart(THREE, c, s, hex3, "", "fixed", rot);
    const GLB = !!tpl.glb, parts = [], sideX = Math.abs(ex) < 0.05 ? 0.5 : -ex;
    const cabW = I.cabW, dashW = I.hasCabin ? cabW * 0.96 : Math.min(w * 0.8, 1.6);
    const dashZ = I.hasCabin ? I.zmin + 0.3 : ez - 0.95, dashY = I.hasCabin ? I.belt + 0.1 - 0.05 : ey - 0.5;
    if (!GLB) {
      parts.push(B2([0, dashY, dashZ], [dashW, 0.16, 0.45], DASH), B2([0, dashY + 0.09, dashZ + 0.08], [dashW * 0.96, 0.04, 0.26], DASH2), B2([ex, dashY + 0.13, dashZ + 0.05], [0.5, 0.06, 0.26], MIRROR), B2([ex, dashY + 0.05, dashZ + 0.24], [0.46, 0.14, 0.04], DASH2));
      parts.push(B2([0, dashY - 0.12, dashZ + 0.35], [0.28, 0.35, 0.3], DASH2));
    }
    for (const sx of [ex, sideX]) {
      parts.push(B2([sx, ey - 0.64, ez + 0.4], [0.5, 0.16, 0.55], SEAT), B2([sx, ey - 0.3, Math.min(ez + 0.72, I.hasCabin ? I.zmax - 0.14 : 9)], [0.48, 0.66, 0.13], SEAT), B2([sx, ey + 0.1, Math.min(ez + 0.76, I.hasCabin ? I.zmax - 0.2 : 9)], [0.22, 0.17, 0.1], SEAT2));
    }
    if (I.hasCabin && I.zmax - ez > 1.6) {
      const bz = ez + 1.15;
      parts.push(B2([0, ey - 0.64, bz], [cabW * 0.82, 0.16, 0.55], SEAT), B2([0, ey - 0.3, bz + 0.32], [cabW * 0.82, 0.66, 0.13], SEAT));
    }
    let dial = { y: dashY + 0.125, z: dashZ + 0.29 };
    if (GLB && I.hasCabin) {
      const floorY = I.belt - 0.55, front = I.zmin - 0.25, back = Math.max(front + 0.3, Math.min(I.zmin + 0.34, ez - 0.55));
      dial = { y: I.belt + 0.02, z: back - 0.015 };
      parts.push(B2([ex, I.belt - 5e-3, back - 0.045], [0.27, 0.13, 0.05], DASH));
      parts.push(
        B2([0, I.belt - 0.14, (front + back) / 2], [cabW * 0.98, 0.18, back - front], DASH),
        // tableau de bord (passe sous le capot)
        B2([0, (floorY + I.belt - 0.2) / 2, front + 0.04], [cabW * 0.98, I.belt - 0.2 - floorY, 0.08], DASH2),
        // tablier
        B2([0, floorY, (front + I.zmax) / 2], [cabW * 0.98, 0.04, I.zmax - front], SEAT)
      );
    }
    let mirrorPos;
    if (I.hasCabin) {
      const x = cabW / 2 - 0.045, dy = I.top - I.belt, dz = I.roofZ0 - I.zmin, L2 = Math.hypot(dy, dz), ang = -Math.atan2(dy, dz);
      if (!GLB) for (const s of [-1, 1]) parts.push(B2([s * x, (I.belt + I.top) / 2, (I.zmin + I.roofZ0) / 2], [0.07, 0.07, L2], PILLAR, [ang, 0, 0]));
      if (!GLB) parts.push(B2([0, I.top - 0.06, I.roofZ0 - 0.03], [cabW - 0.02, 0.17, 0.2], PILLAR));
      if (!GLB) parts.push(B2([0, I.top - 0.102, (I.roofZ0 - 0.12 + I.zmax - 0.1) / 2], [cabW - 0.04, 0.024, I.zmax - I.roofZ0 - 0.1 + 0.12], SEAT2));
      mirrorPos = GLB ? [0, I.top - 0.14, I.roofZ0 - 0.15] : [0, I.top - 0.2, I.roofZ0 + 0.16];
    } else mirrorPos = [0, ey + 0.3, ez - 0.7];
    parts.push(B2([mirrorPos[0], mirrorPos[1] + 0.085, mirrorPos[2] - 0.02], [0.03, 0.12, 0.03], MIRROR), B2(mirrorPos, [0.3, 0.085, 0.04], MIRROR), B2([mirrorPos[0], mirrorPos[1], mirrorPos[2] + 0.022], [0.27, 0.06, 8e-3], MIRRORFACE));
    const geo = toGeo(THREE, parts);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const group = new THREE.Group();
    group.name = "interior";
    group.visible = false;
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
    const shell = GLB ? liningGeo(THREE, tpl, meshes) : null, both = GLB && tpl.lineFixed && tpl.paintable, lining = shell ? new THREE.MeshLambertMaterial({ color: 3816773, side: THREE.BackSide }) : null;
    if (lining) group.add(new THREE.Mesh(shell, lining));
    if (both) group.add(new THREE.Mesh(meshes.paint.geometry, lining));
    const wheelTilt = new THREE.Group();
    wheelTilt.position.set(ex, ey - (GLB ? 0.36 : 0.4), ez - (GLB ? 0.45 : 0.55));
    wheelTilt.rotation.x = -0.5;
    group.add(wheelTilt);
    const wheelSpin = new THREE.Group();
    wheelTilt.add(wheelSpin);
    const rim = [], rimHex = GLB ? 4869977 : WHEEL;
    if (style === "voxel") for (const [c, s] of [[[0, 0.17, 0], [0.38, 0.045, 0.05]], [[0, -0.17, 0], [0.38, 0.045, 0.05]], [[0.17, 0, 0], [0.045, 0.38, 0.05]], [[-0.17, 0, 0], [0.045, 0.38, 0.05]]]) rim.push(boxPart(THREE, c, s, rimHex, "", "fixed"));
    else {
      const t = new THREE.TorusGeometry(0.17, 0.02, 6, 16).toNonIndexed();
      rim.push({ pos: Float32Array.from(t.attributes.position.array), nor: Float32Array.from(t.attributes.normal.array), hex: rimHex, tag: "", layer: "fixed" });
    }
    rim.push(boxPart(THREE, [0, 0, 0], [0.09, 0.09, 0.05], CHROME, "", "fixed"), boxPart(THREE, [0, 0, 0], [0.34, 0.03, 0.03], rimHex, "", "fixed"), boxPart(THREE, [0, -0.08, 0], [0.03, 0.15, 0.03], rimHex, "", "fixed"));
    const wheelMesh = new THREE.Mesh(toGeo(THREE, rim), mat);
    wheelSpin.add(wheelMesh);
    const R0 = 0.05, gaugeMat = new THREE.MeshBasicMaterial({ vertexColors: true }), needleMat = new THREE.MeshBasicMaterial({ color: 16734768 }), lampMat = new THREE.MeshBasicMaterial({ color: 3657824 });
    const disc = (r, hex3) => {
      const g = new THREE.CircleGeometry(r, 20).toNonIndexed();
      return { pos: Float32Array.from(g.attributes.position.array), nor: Float32Array.from(g.attributes.normal.array), hex: hex3, tag: "", layer: "fixed" };
    };
    const face = [disc(R0, CHROME), disc(R0 * 0.9, 789776)];
    for (let i = 0; i < face[1].pos.length; i += 3) face[1].pos[i + 2] += 1e-3;
    for (let k = 0; k <= 8; k++) {
      const a = 2.36 - k * 0.59;
      face.push(boxPart(THREE, [-Math.sin(a) * R0 * 0.74, Math.cos(a) * R0 * 0.74, 3e-3], [4e-3, 9e-3, 1e-3], 15265266, "", "fixed", [0, 0, a]));
    }
    const faceGeo = toGeo(THREE, face), needleGeo = new THREE.BoxGeometry(4e-3, R0 * 0.8, 2e-3).translate(0, R0 * 0.3, 0), lampGeo = new THREE.CircleGeometry(8e-3, 10);
    const faces = [];
    const gauge = (x) => {
      const g = new THREE.Group();
      g.position.set(x, dial.y, dial.z);
      const needle = new THREE.Mesh(needleGeo, needleMat);
      needle.position.z = 6e-3;
      needle.rotation.z = 2.36;
      const own = faceGeo.clone();
      faces.push(own);
      g.add(new THREE.Mesh(own, gaugeMat), needle);
      group.add(g);
      return { g, needle };
    };
    const speedo = gauge(ex - 0.062), state = gauge(ex + 0.062), lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(0, -0.022, 7e-3);
    state.g.add(lamp);
    const turn = (needle, k, dt) => {
      needle.rotation.z += (2.36 - 4.72 * Math.max(0, Math.min(1, k)) - needle.rotation.z) * Math.min(1, dt * 10);
    };
    const hook = new THREE.Group();
    hook.position.set(mirrorPos[0], mirrorPos[1] - 0.05, mirrorPos[2] + 0.03);
    group.add(hook);
    const eyeAnchor = new THREE.Group();
    eyeAnchor.position.set(ex, ey, ez);
    group.add(eyeAnchor);
    const sw = { ax: 0, az: 0, vx: 0, vz: 0, held: null };
    const I2 = {
      group,
      eye: new THREE.Vector3(ex, ey, ez),
      eyeAnchor,
      hook,
      mirror: new THREE.Vector3(...mirrorPos),
      steeringWheel: wheelSpin,
      /** Suspend un objet 3D sous le rétroviseur (il pend vers le bas depuis son origine, décalée de `length` m, et se balance avec les accélérations). Un seul objet à la fois. */
      hang(obj, length = 0) {
        I2.unhang();
        hook.add(obj);
        obj.position.set(0, -length, 0);
        sw.held = obj;
        return obj;
      },
      unhang() {
        if (sw.held) {
          hook.remove(sw.held);
          sw.held = null;
        }
      },
      get held() {
        return sw.held;
      },
      speedNeedle: speedo.needle,
      stateGauge: state.g,
      stateLamp: lamp,
      /** aLat : accélération latérale (m/s², + = vers la droite) ; aFwd : accélération avant (m/s²) ; steer −1..1 ;
       *  speed01 : vitesse / vitesse maximale ; state01 : points de vie 0..1, ou null si le jeu les compte lui-même (cadran masqué). */
      update(dt, aLat, aFwd, steer, speed01 = 0, state01 = null) {
        if (!group.visible) return;
        wheelSpin.rotation.z += (-steer * 1.6 - wheelSpin.rotation.z) * Math.min(1, dt * 14);
        const tz = Math.max(-0.6, Math.min(0.6, -aLat * 0.035)), tx = Math.max(-0.6, Math.min(0.6, -aFwd * 0.028));
        sw.vz += ((tz - sw.az) * 110 - sw.vz * 3.2) * dt;
        sw.az += sw.vz * dt;
        sw.vx += ((tx - sw.ax) * 110 - sw.vx * 3.2) * dt;
        sw.ax += sw.vx * dt;
        hook.rotation.z = sw.az;
        hook.rotation.x = sw.ax;
        turn(speedo.needle, speed01, dt);
        state.g.visible = state01 !== null;
        speedo.g.position.x = state01 !== null ? ex - 0.062 : ex;
        if (state01 !== null) {
          turn(state.needle, state01, dt);
          lampMat.color.setHex(state01 > 0.6 ? 3657824 : state01 > 0.3 ? 16754208 : 16722464);
        }
      },
      dispose() {
        faceGeo.dispose();
        faces.forEach((g) => g.dispose());
        needleGeo.dispose();
        lampGeo.dispose();
        gaugeMat.dispose();
        needleMat.dispose();
        lampMat.dispose();
        geo.dispose();
        wheelMesh.geometry.dispose();
        mat.dispose();
        if (lining) {
          lining.dispose();
          if (shell !== meshes.paint.geometry) shell.dispose();
        }
      }
    };
    return I2;
  }
  var DASH, DASH2, SEAT, SEAT2, PILLAR, MIRROR, MIRRORFACE, WHEEL, CHROME;
  var init_interior = __esm({
    "common/vehicles/interior.js"() {
      init_geo();
      DASH = 1908515;
      DASH2 = 2566704;
      SEAT = 3093050;
      SEAT2 = 3817032;
      PILLAR = 1776929;
      MIRROR = 1513499;
      MIRRORFACE = 11124684;
      WHEEL = 1052947;
      CHROME = 10134443;
    }
  });

  // common/vehicles/vehicle.js
  function shadowGeometry(THREE, layers) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], all = [layers.paint.pos, layers.fixed.pos];
    for (const P2 of all) for (let i = 0; i < P2.length; i++) {
      const k = i % 3;
      lo[k] = Math.min(lo[k], P2[i]);
      hi[k] = Math.max(hi[k], P2[i]);
    }
    const mid = lo[1] + (hi[1] - lo[1]) * 0.55, a = [1e9, 1e9], c = [-1e9, -1e9];
    for (const P2 of all) for (let i = 0; i < P2.length; i += 3) if (P2[i + 1] > mid + 0.1) {
      a[0] = Math.min(a[0], P2[i]);
      c[0] = Math.max(c[0], P2[i]);
      a[1] = Math.min(a[1], P2[i + 2]);
      c[1] = Math.max(c[1], P2[i + 2]);
    }
    const box2 = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed().attributes.position.array;
    const low = box2(lo[0] * 0.9, hi[0] * 0.9, lo[1], mid, lo[2] * 0.97, hi[2] * 0.97), up = c[0] > a[0] ? box2(a[0], c[0], mid, hi[1], a[1], c[1]) : [];
    const pos = new Float32Array(low.length + up.length);
    pos.set(low);
    pos.set(up, low.length);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    return g;
  }
  function createVehicle(ctx2, spec = {}) {
    const THREE = ctx2.THREE, model = spec.model || "sedan", tier = spec.tier | 0, rs = resolveSpec(model, tier);
    const style = spec.style || (ORIGINALS[model] ? "voxel" : "lowpoly");
    const variant = model !== "bus" ? null : spec.variant !== void 0 ? spec.variant : spec.detail === "low" && Math.random() < 0.3 ? "scolaire" : null;
    if (variant) spec = { ...spec, variant };
    const glbId = variant === "scolaire" ? "bus_scolaire" : model;
    if (style === "lowpoly" && spec.source !== "code" && GLB_ENTRIES[glbId] && !hasGlb(THREE, glbId)) requestGlb(ctx2, glbId);
    const tpl = getTemplate(THREE, model, style, spec.detail || "normal", spec.source || "auto", tier, glbId), mats3 = sharedMaterials(THREE, style), fx = spec.fx || createFx(ctx2);
    const hex3 = spec.color != null ? spec.color : rs.color ?? 13421772;
    const stats = { ...rs.stats || { engine: 3, protection: 3, life: 3 } };
    const R3 = { ctx: ctx2, THREE, tpl, fx, mats: mats3, style, layerNames: ["paint", "fixed", "lamp"], meshes: {}, wheels: [], pieces: [], pieceGeos: [], bits: [], burn: 0, burnT: 0, crashCd: 0, glassState: "ok", lampCol: {}, lampsForced: false, flame: null, disposed: false, now: 0, turret: 0, interior: null };
    const group = new THREE.Group();
    group.name = "vehicle:" + model;
    group.rotation.order = "YXZ";
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const name of R3.layerNames) {
      const L2 = tpl.layers[name], g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(L2.pos.slice(), 3));
      g.setAttribute("normal", new THREE.BufferAttribute(L2.nor.slice(), 3));
      g.setAttribute("color", new THREE.BufferAttribute(name === "paint" ? new Float32Array(L2.count * 3).fill(1) : L2.col.slice(), 3));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 0.6;
      const m = new THREE.Mesh(g, name === "paint" ? mats3.paint(hex3, 0) : mats3[name]);
      m.castShadow = name === "paint";
      group.add(m);
      R3.meshes[name] = m;
      for (let i = 0; i < L2.pos.length; i += 3) for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], L2.pos[i + k]);
        hi[k] = Math.max(hi[k], L2.pos[i + k]);
      }
    }
    if (tpl.layers.lite && spec.lite !== false) {
      if (!tpl.liteGeos) {
        tpl.liteGeos = {};
        for (const n of ["paint", "fixed"]) {
          const L2 = tpl.layers.lite[n], g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(L2.pos, 3));
          g.setAttribute("normal", new THREE.BufferAttribute(L2.nor, 3));
          g.setAttribute("color", new THREE.BufferAttribute(n === "paint" ? new Float32Array(L2.count * 3).fill(1) : L2.col, 3));
          g.computeBoundingSphere();
          g.userData.shared = true;
          tpl.liteGeos[n] = g;
        }
      }
      R3.lite = {};
      for (const n of ["paint", "fixed"]) {
        const m = new THREE.Mesh(tpl.liteGeos[n], R3.meshes[n].material);
        m.name = "lite-" + n;
        m.raycast = () => {
        };
        group.add(m);
        R3.lite[n] = m;
      }
    }
    if ((rs.kind || "car") === "car" && tpl.wheels.length >= 4 && spec.shadowProxy !== false) {
      const g = shadowGeometry(THREE, tpl.layers), m = new THREE.Mesh(g, mats3.shadow);
      m.name = "shadow-proxy";
      m.castShadow = true;
      m.raycast = () => {
      };
      group.add(m);
      R3.shadow = m;
      R3.pieceGeos.push(g);
      R3.meshes.paint.castShadow = false;
    }
    R3.maxDepth = clamp8(tpl.dims.width * 0.12, 0.1, 0.24);
    R3.deformer = createDeformer(R3.layerNames.map((n) => R3.meshes[n]), { scuff: tpl.glb && !tpl.paintable ? [0, 1] : [0], glass: tpl.layers.fixed.regions.get("glass") || [], maxDepth: R3.maxDepth, lo: lo.map((x) => x - 0.03), hi: hi.map((x) => x + 0.03) });
    const ww = rs.wheelW ?? (style === "voxel" ? 0.34 : 0.3);
    tpl.wheels.forEach(([x, z, front, r], wi) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, tpl.wheelY ? tpl.wheelY[wi] : r, z);
      const mesh = new THREE.Mesh(tpl.wheelGeos ? tpl.wheelGeos[wi] : wheelGeometry(THREE, r, ww, style), mats3.wheel);
      pivot.add(mesh);
      group.add(pivot);
      R3.wheels.push({ x, z, r, front: !!front, pivot, mesh, lost: false });
    });
    for (const p of rs.pieces || []) {
      const g = pieceGeometry(THREE, p), pivot = new THREE.Group();
      pivot.position.set(...p.pivot);
      pivot.add(new THREE.Mesh(g, mats3.fixed));
      group.add(pivot);
      let disc = null;
      if (p.disc) {
        const dg = new THREE.CircleGeometry(p.disc, 24);
        if (p.spin === "y") dg.rotateX(-Math.PI / 2);
        else dg.rotateY(Math.PI / 2);
        disc = new THREE.Mesh(dg, mats3.disc);
        disc.visible = false;
        disc.renderOrder = 4;
        pivot.add(disc);
        R3.pieceGeos.push(dg);
      }
      R3.pieces.push({ name: p.name, spin: p.spin, pivot, disc });
      R3.pieceGeos.push(g);
    }
    R3.hoodAnchor = new THREE.Group();
    R3.hoodAnchor.position.set(...tpl.hoodAnchor);
    group.add(R3.hoodAnchor);
    R3.hoodExtent = tpl.hoodExtent;
    const lampMesh = R3.meshes.lamp, lampRegions = tpl.layers.lamp.regions, cc = new THREE.Color();
    function setLamp(tag, h2) {
      if (R3.lampCol[tag] === h2) return;
      R3.lampCol[tag] = h2;
      const col = lampMesh.geometry.attributes.color;
      cc.set(h2).convertSRGBToLinear();
      for (const r of lampRegions.get(tag) || []) for (let i = r.start; i < r.start + r.count; i++) col.setXYZ(i, cc.r, cc.g, cc.b);
      col.needsUpdate = true;
    }
    const halo = (h2, size, x, y, z) => {
      let m = mats3.halo.get(h2);
      if (!m) mats3.halo.set(h2, m = new THREE.SpriteMaterial({ map: fx.halo, color: color(h2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      const sp = new THREE.Sprite(m);
      sp.scale.set(size, size, 1);
      sp.position.set(x, y, z);
      sp.visible = false;
      group.add(sp);
      return sp;
    };
    const Lp = tpl.lamps, wantHalos = !!spec.halos, top2 = tpl.dims.height;
    R3.halos = { head: [], tail: [], rev: [], sirenA: null, sirenB: null };
    if (wantHalos) for (const s of rs.bike ? [0] : [-1, 1]) {
      R3.halos.head.push(halo(16773824, 1.5, s * Lp.lx, Lp.ly, Lp.hz - 0.12));
      R3.halos.tail.push(halo(16722458, 0.9, s * Lp.lx, Lp.ly + 0.02, Lp.tz + 0.1));
      R3.halos.rev.push(halo(16777215, 0.7, s * Lp.lx * 0.7, Lp.ly - 0.2, Lp.tz + 0.1));
    }
    if (rs.siren || spec.siren) {
      const zc = tpl.interior.roofZ0 !== void 0 ? (tpl.interior.roofZ0 + tpl.interior.roofZ1) / 2 : (tpl.dims.zFront + tpl.dims.zBack) / 2;
      R3.halos.sirenA = halo(16724016, 1.8, -0.3, top2 + 0.12, zc);
      R3.halos.sirenB = halo(3824383, 1.8, 0.3, top2 + 0.12, zc);
    }
    const P2 = resolvePreset(spec.physics || "arcade", rs.handling, stats);
    const v = {
      group,
      ctx: ctx2,
      model,
      tier: rs.tier ?? 0,
      name: rs.tierName ? rs.name + " \xB7 " + rs.tierName : rs.name,
      rarity: rs.rarity || "common",
      kind: rs.kind || "car",
      style,
      spec: rs,
      stats,
      color: hex3,
      P: P2,
      dims: tpl.dims,
      wheelsInfo: R3.wheels,
      state: initState({}),
      world: spec.world || null,
      maxHp: spec.hp ?? Math.round((20 + 40 * stats.life) * (P2.hpMul || 1) * (spec.durability ?? 1)),
      hp: 0,
      destroyed: false,
      broken: false,
      options: { breakdown: !!spec.breakdown },
      invulnerable: false,
      damageScale: 1,
      _sx: 1e9,
      _sz: 1e9,
      _sn: 99,
      headlights: false,
      siren: false,
      wheelsLost: 0,
      wheelsFlat: 0,
      pull: 0,
      perfK: 1,
      dent: 0,
      gx: 0,
      gz: 0,
      view: "exterior",
      parts: { hood: true, door_l: true, door_r: true, bumper_f: true, bumper_r: true, mirror_l: true, mirror_r: true },
      triangles: tpl.triangles,
      mass: P2.mass,
      contactDamage: 1,
      source: tpl.glb ? "glb" : "code",
      paintable: tpl.glb ? tpl.paintable : true
    };
    v.hp = v.maxHp;
    R3.v = v;
    installDamage(R3);
    R3.refreshHealth();
    v.ram = (other, point, normal, relSpeed) => {
      const mul2 = (me, nx, nz) => {
        const cm = me.contactMul;
        if (!cm) return 1;
        const yaw = me.state.yaw, front = nx * -Math.sin(yaw) + nz * -Math.cos(yaw), lat = Math.abs(nx * Math.cos(yaw) + nz * -Math.sin(yaw));
        return front > 0.5 ? cm.front : lat > 0.6 ? cm.side : 1;
      };
      const tot = v.mass + other.mass, a = relSpeed * 2 * other.mass / tot * (other.contactDamage || 1) * mul2(other, normal.x, normal.z), b = relSpeed * 2 * v.mass / tot * (v.contactDamage || 1) * mul2(v, -normal.x, -normal.z);
      v.damage({ point, normal, impulse: a });
      other.damage({ point, normal: { x: -normal.x, y: -normal.y, z: -normal.z }, impulse: b });
    };
    v.evolve = (t) => {
      const nv = createVehicle(ctx2, { ...spec, tier: t, color: void 0, world: v.world, parent: spec.parent });
      Object.assign(nv.state, v.state, { surface: v.state.surface });
      nv.place(v.state.x, v.state.z, v.state.yaw, v.state.y);
      nv.hp = Math.max(1, nv.maxHp * (v.hp / v.maxHp));
      nv.invulnerable = v.invulnerable;
      nv.damageScale = v.damageScale;
      nv.setHeadlights(v.headlights);
      nv.siren = v.siren;
      const view = v.view;
      v.dispose();
      if (view === "interior") nv.setView("interior");
      return nv;
    };
    R3.nW = 0;
    v.weapons = {};
    v.contactMul = { front: 1, side: 1, rear: 1 };
    v.mountWeapon = (type, o) => {
      if (v.weapons[type]) v.unmountWeapon(type);
      const w = createWeapon(ctx2, v, type, o);
      v.weapons[type] = w;
      R3.nW = Object.keys(v.weapons).length;
      w.applyContact();
      return w;
    };
    v.unmountWeapon = (type) => {
      const w = v.weapons[type];
      if (!w) return false;
      w.dispose();
      delete v.weapons[type];
      R3.nW = Object.keys(v.weapons).length;
      v.contactMul.front = 1;
      v.contactMul.side = 1;
      for (const o of Object.values(v.weapons)) o.applyContact();
      return true;
    };
    v.weapon = (type) => v.weapons[type] || null;
    v.upgradeWeapon = (type) => v.weapons[type] ? v.weapons[type].upgrade() : 0;
    v.fire = (type) => v.weapons[type] ? v.weapons[type].fire() : false;
    v.rearm = () => {
      for (const w of Object.values(v.weapons)) {
        w.ammo = w.mag;
        w.reloading = 0;
        w.salvo = 0;
      }
    };
    function syncLite() {
      if (!R3.lite) return;
      let intact = !v.destroyed && !v.broken && R3.burn === 0 && R3.glassState === "ok" && v.dent === 0 && R3.deformer.total === 0;
      for (const tag in v.parts) if (v.parts[tag] === false) intact = false;
      for (const n of ["paint", "fixed"]) {
        const fine = R3.meshes[n], light = R3.lite[n];
        fine.visible = !intact;
        light.visible = intact;
        light.material = fine.material;
        light.castShadow = fine.castShadow;
        light.receiveShadow = fine.receiveShadow;
      }
    }
    v.setColor = (h2) => {
      v.color = h2;
      R3.meshes.paint.material = mats3.paint(h2, R3.burn);
      syncLite();
    };
    v.setHeadlights = (on) => {
      v.headlights = !!on;
    };
    v.place = (x, z, yaw = 0, y) => {
      const s = v.state;
      s.x = x;
      s.z = z;
      s.yaw = yaw;
      if (y !== void 0) s.y = y;
      group.position.set(s.x, s.y, s.z);
      group.rotation.set(0, s.yaw, 0);
    };
    v.rebase = (dx, dz) => {
      v.state.x -= dx;
      v.state.z -= dz;
      group.position.x -= dx;
      group.position.z -= dz;
      for (const b of R3.bits) {
        b.obj.position.x -= dx;
        b.obj.position.z -= dz;
      }
    };
    Object.defineProperty(v, "interior", { get() {
      if (!R3.interior) {
        R3.interior = buildInterior(THREE, tpl, style, R3.meshes);
        group.add(R3.interior.group);
      }
      return R3.interior;
    } });
    v.setView = (view) => {
      const inside = view === "interior";
      v.view = inside ? "interior" : "exterior";
      v.interior.group.visible = inside;
      fx.setInteriorView(inside);
      for (const k of ["head", "tail", "rev"]) for (const sp of R3.halos[k]) if (inside) sp.visible = false;
      return v.view;
    };
    v.getInteriorPose = (outPos, outQuat) => {
      group.updateMatrixWorld(true);
      const a = v.interior.eyeAnchor;
      a.getWorldPosition(outPos);
      group.getWorldQuaternion(outQuat);
      return outPos;
    };
    const aq = new THREE.Quaternion(), dq = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, "YXZ"), de = new THREE.Euler(0, 0, 0, "XYZ");
    const wrap5 = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    R3.air = null;
    R3.sag = { p: 0, r: 0, y: 0, tp: 0, tr: 0, ty: 0 };
    function airAttitude(dt, c) {
      const s = v.state, P3 = v.P;
      if (!R3.air) {
        R3.air = { w: { x: 0, y: 0, z: 0 }, ap: 0, ar: 0, ay: 0 };
        aq.setFromEuler(eul.set(s.pitch, s.yaw, s.roll, "YXZ"));
      }
      const stunt = s.airTime > 0.22 && !v.destroyed, a = R3.air;
      const pin = stunt ? c.pitch !== void 0 ? c.pitch : -(c.throttle || 0) : 0, rin = stunt ? c.roll !== void 0 ? c.roll : c.steer || 0 : 0, yin = stunt ? c.yaw || 0 : 0;
      const k = Math.min(1, dt * (pin || rin || yin ? 6 : 2.2));
      a.w.x += (pin * P3.airPitch - a.w.x) * k;
      a.w.z += (-rin * P3.airRoll - a.w.z) * k;
      a.w.y += (-yin * P3.airYaw - a.w.y) * k;
      dq.setFromEuler(de.set(a.w.x * dt, a.w.y * dt, a.w.z * dt, "XYZ"));
      aq.multiply(dq).normalize();
      a.ap += a.w.x * dt;
      a.ar += a.w.z * dt;
      a.ay += a.w.y * dt;
      eul.setFromQuaternion(aq, "YXZ");
      s.pitch = eul.x;
      s.yaw = eul.y;
      s.roll = eul.z;
      group.quaternion.copy(aq);
    }
    function landAttitude() {
      const s = v.state, a = R3.air;
      R3.air = null;
      eul.setFromQuaternion(aq, "YXZ");
      const pitch = wrap5(eul.x), roll = wrap5(eul.z), upright = Math.cos(pitch) * Math.cos(roll);
      const flips = Math.floor(Math.abs(a.ap) / 6.283 + 0.35), rolls = Math.floor(Math.abs(a.ar) / 6.283 + 0.35), spins = Math.floor(Math.abs(a.ay) / 6.283 + 0.35);
      s.yaw = eul.y;
      const ok = upright > 0.3;
      if (ok) {
        s.pitch = clamp8(pitch, -1.2, 1.2);
        s.roll = clamp8(roll, -1.2, 1.2);
      } else {
        s.pitch = 0;
        s.roll = 0;
        v.damage({ point: { x: s.x, y: s.y + 0.4, z: s.z }, normal: { x: 0, y: 1, z: 0 }, impulse: 14, force: true });
      }
      const info = { vehicle: v, flips, rolls, spins, airTime: s.airTime, success: ok };
      s.stunt = info;
      if ((flips || rolls || spins || !ok) && s.airTime > 0.5 && ctx2.events) ctx2.events.emit("vehicle:stunt", info);
    }
    let pvx = 0, pvz = 0;
    const tp = new THREE.Vector3();
    let markDist = 0;
    v.step = function step(dt, controls) {
      if (R3.disposed) return v.state;
      let c = controls || {};
      const s = v.state;
      R3.now += dt;
      if (v.broken) c = { ...c, nitro: false, dash: false, jump: false, fly: false, throttle: s.speed > 1.5 ? c.throttle < 0 ? c.throttle : -0.35 : 0 };
      pvx = s.vx;
      pvz = s.vz;
      const hit = v.kind === "heli" ? stepHeli(v, dt, c) : stepGround(v, dt, c);
      const hitCopy = hit ? { ...hit } : null;
      const inAir = !s.onGround && !s.flying && v.kind !== "heli" && P2.airSpin && !v.destroyed && !s.dashing;
      group.position.set(s.x, s.y, s.z);
      if (inAir) airAttitude(dt, c);
      else {
        if (R3.air) landAttitude();
        const sg = R3.sag, k = Math.min(1, dt * 5);
        sg.p += (sg.tp - sg.p) * k;
        sg.r += (sg.tr - sg.r) * k;
        sg.y += (sg.ty - sg.y) * k;
        group.rotation.set(s.pitch + sg.p, s.yaw, s.roll + sg.r);
        group.position.y = s.y + sg.y;
      }
      group.updateMatrixWorld(true);
      if (hitCopy) v.damage({ point: { x: hitCopy.px, y: hitCopy.py, z: hitCopy.pz }, normal: { x: hitCopy.nx, y: 0, z: hitCopy.nz }, impulse: hitCopy.sev });
      if (s.landed > 10 && v.kind !== "heli") v.damage({ point: { x: s.x, y: s.y + 0.2, z: s.z }, normal: { x: 0, y: 1, z: 0 }, impulse: 2 + (s.landed - 10) * 0.7 });
      if (v.kind === "heli" && v.destroyed && s.landed > 4) {
      }
      const cam = ctx2.camera, far = cam ? tp.copy(cam.position).sub(group.position).lengthSq() > 4900 : false;
      for (const w of R3.wheels) {
        if (w.lost) continue;
        w.pivot.visible = !far;
        if (!far) {
          w.mesh.rotation.x = s.wheelAng * ((rs.wheelR || 0.34) / w.r);
          if (w.front && v.kind !== "tank") w.pivot.rotation.y = -s.steer * 0.5;
        }
      }
      const near = cam ? tp.copy(cam.position).sub(group.position).lengthSq() < 15600 : true;
      if (R3.shadow) {
        R3.shadow.castShadow = near && v.view !== "interior";
        for (const n of R3.layerNames) R3.meshes[n].castShadow = false;
      } else R3.meshes.paint.castShadow = near;
      syncLite();
      R3.swingDoors(dt);
      for (const p of R3.pieces) {
        if (p.disc) p.disc.visible = s.rotorSpeed > 16;
        if (p.spin === "y") p.pivot.rotation.y = s.rotor;
        else if (p.spin === "x") p.pivot.rotation.x = s.rotor * 1.2;
        else if (p.spin === "aim") {
          const want = c.aim !== void 0 ? c.aim - s.yaw : 0;
          let d = want - R3.turret;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          R3.turret += clamp8(d, -2.2 * dt, 2.2 * dt);
          p.pivot.rotation.y = R3.turret;
        }
      }
      if (R3.nW) {
        for (const k in v.weapons) v.weapons[k].update(dt, c);
        weaponSystem(ctx2).update(dt);
      }
      updateLamps();
      if (s.onGround && !s.flying && !v.destroyed && v.kind !== "heli" && (s.slip > 4.5 || s.drifting || s.braking && Math.abs(s.speed) > 9)) {
        markDist += Math.abs(s.speed) * dt;
        if (markDist > 0.55) {
          markDist = 0;
          const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
          for (const w of R3.wheels) if (!w.front && !w.lost) fx.tireMark(s.x + cs * w.x + sn * w.z, s.y, s.z - sn * w.x + cs * w.z, s.yaw, 0.24, 0.75);
          if (!R3.wheels.length && tpl.rearMarks) for (const [mx, mz] of tpl.rearMarks) fx.tireMark(s.x + cs * mx + sn * mz, s.y, s.z - sn * mx + cs * mz, s.yaw, 0.24, 0.75);
        }
      }
      if (R3.deformer.process(2)) v.dent = R3.deformer.total;
      R3.updateDamage(dt);
      if (R3.interior && R3.interior.group.visible) {
        const axw = (s.vx - pvx) / dt, azw = (s.vz - pvz) / dt, fx_ = -Math.sin(s.yaw), fz_ = -Math.cos(s.yaw);
        R3.interior.update(dt, axw * Math.cos(s.yaw) + azw * -Math.sin(s.yaw), axw * fx_ + azw * fz_, s.steer, Math.abs(s.speed) / v.P.maxRoad, v.invulnerable ? null : v.hp / v.maxHp);
      }
      fx.autoUpdate(dt);
      return s;
    };
    function updateLamps() {
      if (R3.lampsForced || v.destroyed) {
        for (const t of ["head", "tail", "rev", "siren_a", "siren_b"]) setLamp(t, LAMP.dead);
        setHalos(false, false, false, 0);
        return;
      }
      const s = v.state, night = v.headlights;
      setLamp("head", night ? LAMP.headOn : LAMP.headOff);
      setLamp("tail", s.braking ? LAMP.tailBrake : LAMP.tailOn);
      setLamp("rev", s.reversing ? LAMP.revOn : LAMP.revOff);
      let ph = -1;
      if (v.siren) {
        ph = R3.now * 3 % 1 < 0.5 ? 0 : 1;
        setLamp("siren_a", ph === 0 ? LAMP.sirenA[0] : LAMP.sirenA[1]);
        setLamp("siren_b", ph === 1 ? LAMP.sirenB[0] : LAMP.sirenB[1]);
      } else {
        setLamp("siren_a", LAMP.sirenA[1]);
        setLamp("siren_b", LAMP.sirenB[1]);
      }
      setHalos(night, true, s.reversing, ph);
    }
    function setHalos(head, tail, rev, ph) {
      const inside = v.view === "interior";
      for (const sp of R3.halos.head) sp.visible = head && !inside;
      for (const sp of R3.halos.tail) {
        sp.visible = tail && !inside;
        const k = v.state.braking ? 1.5 : 0.7;
        sp.scale.set(k, k, 1);
      }
      for (const sp of R3.halos.rev) sp.visible = rev && !inside;
      if (R3.halos.sirenA) {
        R3.halos.sirenA.visible = ph === 0;
        R3.halos.sirenB.visible = ph === 1;
      }
    }
    updateLamps();
    v.place(0, 0, 0, 0);
    if (spec.parent !== false && ctx2.scene) ctx2.scene.add(group);
    if (spec.parent !== false && spec.collide !== false) vehicleCollisions(ctx2).add(v);
    v._R = R3;
    syncLite();
    return v;
  }
  var clamp8, LAMP;
  var init_vehicle = __esm({
    "common/vehicles/vehicle.js"() {
      init_core();
      init_fx();
      init_build();
      init_catalog_voxel();
      init_materials();
      init_deform();
      init_physics();
      init_damage();
      init_interior();
      init_collisions();
      init_weapons();
      init_glb();
      clamp8 = (v, a, b) => v < a ? a : v > b ? b : v;
      LAMP = { headOn: 16774869, headOff: 12170138, tailOn: 14031386, tailBrake: 16734788, revOff: 3485740, revOn: 16777215, sirenA: [16724016, 5903380], sirenB: [3824383, 1317978], dead: 1579032 };
    }
  });

  // common/vehicles/traffic.js
  function hsl2(hex3) {
    const r = (hex3 >> 16 & 255) / 255, g = (hex3 >> 8 & 255) / 255, b = (hex3 & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h2 = 0;
    if (d) h2 = mx === r ? (g - b) / d % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h2 * 60 + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
  }
  function similarColor(a, b) {
    const A = hsl2(a), B2 = hsl2(b);
    if (A.s < 0.18 && B2.s < 0.18) return Math.abs(A.l - B2.l) < 0.25;
    const dh = Math.min(Math.abs(A.h - B2.h), 360 - Math.abs(A.h - B2.h));
    return dh < 35 && Math.abs(A.l - B2.l) < 0.3 && Math.abs(A.s - B2.s) < 0.5;
  }
  function createTrafficPicker(opts = {}) {
    const rng2 = opts.rng || Math.random, recentM = [], recentC = [], mem = opts.memory ?? 4, pl = opts.player || {};
    const pool = { ...ROAD, ...opts.originals ? QUIRKY : {} };
    if (opts.style === "lowpoly") Object.assign(pool, { pickup: 1.2, van: 1.2, truck: 0.5, bus: 0.4, ambulance: 0.3, compact: 2 });
    if (opts.ctx) {
      for (const [m, w] of Object.entries(GLB_EXTRA)) if (hasGlb(opts.ctx.THREE, m)) pool[m] = w;
    }
    for (const m of opts.include || []) pool[m] = pool[m] || 1;
    for (const m of opts.exclude || []) delete pool[m];
    delete pool[pl.model];
    const ids = Object.keys(pool).filter((m) => ALL[m]);
    const pickWeighted = (list, w) => {
      let t = list.reduce((a, k) => a + w(k), 0), r = rng2() * t;
      for (const k of list) {
        r -= w(k);
        if (r <= 0) return k;
      }
      return list[list.length - 1];
    };
    return {
      /** Renvoie { model, color } : color est la peinture conseillée (fixe pour taxi, police, ambulance…). */
      next() {
        let model = pickWeighted(ids.filter((m) => !recentM.includes(m)).length ? ids.filter((m) => !recentM.includes(m)) : ids, (m) => pool[m]);
        const fixed = ALL[model].base ? ["taxi", "ambulance", "police_patrol", "police_interceptor", "police_swat"].includes(model) : model === "taxi";
        let color2 = ALL[model].color ?? 13421772;
        if (!fixed) {
          const ok = TRAFFIC_COLORS.filter((c) => !recentC.includes(c) && (pl.color === void 0 || !similarColor(c, pl.color)));
          const list = ok.length ? ok : TRAFFIC_COLORS.filter((c) => pl.color === void 0 || !similarColor(c, pl.color));
          color2 = list[rng2() * list.length | 0] ?? TRAFFIC_COLORS[0];
        } else if (pl.color !== void 0 && similarColor(color2, pl.color) && !["taxi", "ambulance"].includes(model)) {
        }
        recentM.push(model);
        recentC.push(color2);
        while (recentM.length > mem) recentM.shift();
        while (recentC.length > mem + 2) recentC.shift();
        return { model, color: color2 };
      }
    };
  }
  var TRAFFIC_COLORS, ROAD, GLB_EXTRA, QUIRKY;
  var init_traffic = __esm({
    "common/vehicles/traffic.js"() {
      init_build();
      init_glb();
      TRAFFIC_COLORS = [12597547, 2719929, 15844367, 2600544, 15528177, 3426654, 15105570, 9323693, 1482885, 14837848, 8359053, 1752220, 13849600, 2899536, 16108455, 10167093];
      ROAD = { compact: 5, sedan: 6, taxi: 2, suv: 3, pickup: 3, van: 3, sport: 1.5, truck: 1.5, bus: 1, ambulance: 0.4 };
      GLB_EXTRA = { berline_b: 3, coupe: 1.2 };
      QUIRKY = { tracteur: 1, moto: 1.5, glacier: 0.7, limousine: 0.6, citerne: 0.8, camion_pompiers: 0.4, kart: 0.5, buggy: 0.5 };
    }
  });

  // common/vehicles/arsenal.js
  var init_arsenal = __esm({
    "common/vehicles/arsenal.js"() {
      init_weapons();
    }
  });

  // common/vehicles/index.js
  function vehicleInfo(id, tier = 0) {
    const s = resolveSpec(id, tier);
    return { id, name: s.name, rarity: s.rarity || "common", kind: s.kind || "car", glb: !!GLB_ENTRIES[id], defaultStyle: ORIGINAL_IDS.includes(id) ? "voxel" : "lowpoly", color: s.color, stats: { ...s.stats || {} }, police: !!s.police, siren: !!s.siren, original: ORIGINAL_IDS.includes(id), tier: s.tier ?? 0, tiers: EVOLUTION[id] ? EVOLUTION[id].tiers.map((t, i) => ({ tier: i, name: t.tierName, color: t.color ?? ALL[t.base]?.color, stats: t.stats })) : void 0 };
  }
  function listVehicles() {
    return MODEL_IDS.map(vehicleInfo);
  }
  var init_vehicles = __esm({
    "common/vehicles/index.js"() {
      init_catalog();
      init_catalog_voxel();
      init_build();
      init_glb();
      init_catalog_evo();
      init_vehicle();
      init_traffic();
      init_interior();
      init_collisions();
      init_weapons();
      init_glb();
      init_physics();
      init_manifest();
      init_arsenal();
      init_glb();
    }
  });

  // games/arcade/data/vehicles.js
  function statsOf(v, lvl = 0) {
    const k = 1 + lvl * 0.06, kh = 1 + lvl * 0.12;
    return { engine: Math.min(1, v.stats.engine / 5 * k), armor: Math.min(1, v.stats.protection / 5 * (1 + lvl * 0.04)), health: Math.min(1, v.stats.life / 5 * kh) };
  }
  var RARITIES, RARITY_NAME, RARITY_PRICE, EXCLUDE, SECRET, EXTRA, VEHICLES, VEHICLE_BY_ID, START_VEHICLE, UPGRADE_MAX, upgradePrice;
  var init_vehicles2 = __esm({
    "games/arcade/data/vehicles.js"() {
      init_vehicles();
      RARITIES = ["common", "rare", "epic", "legendary"];
      RARITY_NAME = { common: "Commun", rare: "Rare", epic: "\xC9pique", legendary: "L\xE9gendaire" };
      RARITY_PRICE = { common: 700, rare: 3800, epic: 14500, legendary: 46e3 };
      EXCLUDE = /* @__PURE__ */ new Set(["police_patrol", "police_interceptor", "police_swat", "heli_police", "camion_militaire", "ambulance"]);
      SECRET = { monster: "ufo", glacier: "duck", kart: "cart" };
      EXTRA = {
        char: { armed: "shell", crush: 1 },
        camion_pompiers: { armed: "flame", crush: 0.6 },
        limousine: { cashMul: 1.15 },
        bulldozer: { crush: 1 },
        monster: { crush: 1 },
        bus: { crush: 0.7 },
        truck: { crush: 0.6 },
        blinde: { crush: 0.8 },
        citerne: { crush: 0.4 },
        tracteur: { crush: 0.4 },
        suv: { crush: 0.3 },
        camion_militaire: { crush: 0.6 }
      };
      VEHICLES = listVehicles().filter((v) => !EXCLUDE.has(v.id)).map((v) => ({
        id: v.id,
        model: v.id,
        name: v.name,
        rarity: v.rarity,
        paint: v.color,
        kind: v.kind,
        stats: v.stats,
        price: v.id === "compact" ? 0 : SECRET[v.id] ? null : RARITY_PRICE[v.rarity] || 700,
        egg: SECRET[v.id],
        ...EXTRA[v.id] || {}
      }));
      VEHICLES.sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || (a.price || 1e9) - (b.price || 1e9));
      VEHICLE_BY_ID = Object.fromEntries(VEHICLES.map((v) => [v.id, v]));
      START_VEHICLE = "compact";
      UPGRADE_MAX = 5;
      upgradePrice = (v, lvl) => Math.round(((v.price == null ? 2e4 : v.price) * 0.12 + 400) * (lvl + 1));
    }
  });

  // games/arcade/cars/vehicle.js
  function createVehicle2(S2, o) {
    const mv = createVehicle(S2.ctx, { model: o.model, style: "voxel", physics: "arcade", color: o.paint, hp: o.hp, detail: o.detail || "normal", halos: !!o.halos, world: S2.wif, fx: S2.fx.module });
    const v = mv, st = mv.state, d = mv.dims;
    v.id = UID++;
    v.role = o.kind || "civil";
    v.team = o.team || "civil";
    v.def = VEHICLE_BY_ID[o.model] || {};
    for (const k of ALIAS3) Object.defineProperty(v, k, { get: () => st[k], set: (x) => {
      st[k] = x;
    }, configurable: true });
    Object.defineProperty(v, "air", { get: () => !st.onGround && v.kind !== "heli", set: (b) => {
      if (b) st.onGround = false;
    }, configurable: true });
    Object.defineProperty(v, "nitro", { get: () => st.nitro / 100, set: (x) => {
      st.nitro = Math.max(0, Math.min(100, x * 100));
    }, configurable: true });
    Object.defineProperty(v, "boosting", { get: () => st.nitroOn, configurable: true });
    v.fly = v.kind === "heli" ? 1 : 0;
    v.m = { l: d.length, w: d.width, h: d.height };
    v.r = Math.max(0.7, d.width * 0.46);
    v.cz = Math.max(0, d.length / 2 - v.r);
    v.ctrl = { throttle: 0, steer: 0, handbrake: false, nitro: false, brake: 0 };
    v.isPlayer = false;
    v.ai = null;
    v.hitCd = 0;
    v.slipT = 0;
    v.chainId = 0;
    v.lastHitBy = null;
    v.dead = false;
    v.wreckT = 0;
    v.reward = o.reward ?? Math.round(40 + v.mass * 55 + v.maxHp * 2.2);
    v.siren = !!o.siren;
    if (o.hpMul) {
      v.maxHp = Math.round(v.maxHp * o.hpMul);
      v.hp = v.maxHp;
    }
    v.place(o.x, o.z, o.yaw || 0, S2.world.groundAt(o.x, o.z, 0));
    S2.vehicles.push(v);
    S2.grid.insert(v, v.x, v.z);
    return v;
  }
  function removeVehicle(S2, v) {
    const i = S2.vehicles.indexOf(v);
    if (i >= 0) {
      S2.vehicles[i] = S2.vehicles[S2.vehicles.length - 1];
      S2.vehicles.pop();
    }
    S2.grid.remove(v);
    v.dead = true;
    v.dispose();
  }
  function hurt(S2, v, dmg, src) {
    if (v.destroyed || dmg <= 0.4 || v.invulnerable) return;
    v.lastHitBy = src || v.lastHitBy;
    const prot = v.stats.protection, impulse = dmg / (1.7 * (1.3 - 0.14 * prot)) + 3.5;
    v.damage({ point: { x: v.x, y: v.y + v.m.h * 0.5, z: v.z }, normal: { x: 0, y: 1, z: 0 }, impulse, force: true });
  }
  var UID, ALIAS3;
  var init_vehicle2 = __esm({
    "games/arcade/cars/vehicle.js"() {
      init_vehicles();
      init_vehicles2();
      UID = 1;
      ALIAS3 = ["x", "y", "z", "yaw", "vx", "vy", "vz", "speed", "pitch"];
    }
  });

  // games/arcade/world/iface.js
  function createWorldIface(S2) {
    const W3 = {
      cur: null,
      groundAt(x, z) {
        const y = W3.cur ? W3.cur.state.y : 0, h2 = S2.world.groundAt(x, z, y);
        return S2.ramps ? Math.max(h2, S2.ramps.groundAt(x, z, y)) : h2;
      },
      surface(x, z) {
        if (isWater(x, z)) return "water";
        if (roadAt(x, z)) return "road";
        const id = biomeOf(Math.floor(x / CELL), Math.floor(z / CELL)).id;
        return id === "city" || id === "port" ? "road" : id === "snow" ? "snow" : id === "desert" ? "sand" : "grass";
      },
      blocked(x, z, r) {
        const v = W3.cur, y = v ? v.state.y : 0;
        let nx = 0, nz = 0, hit = false;
        S2.world.queryStatic(x, z, r, y, (kind, ref) => {
          if (kind === "box") {
            const qx = Math.max(ref.x0, Math.min(x, ref.x1)), qz = Math.max(ref.z0, Math.min(z, ref.z1));
            let dx2 = x - qx, dz2 = z - qz, d2 = Math.hypot(dx2, dz2);
            if (d2 < 1e-4) {
              const l2 = x - ref.x0, rr = ref.x1 - x, t = z - ref.z0, b = ref.z1 - z, m = Math.min(l2, rr, t, b);
              dx2 = m === l2 ? -1 : m === rr ? 1 : 0;
              dz2 = m === t ? -1 : m === b ? 1 : 0;
              d2 = 1;
            }
            nx += dx2 / d2;
            nz += dz2 / d2;
            hit = true;
            return;
          }
          const def = ref.def, dx = x - ref.x, dz = z - ref.z, d = Math.hypot(dx, dz) || 0.01;
          if (!def.solid && v) {
            const sp = Math.hypot(v.state.vx, v.state.vz), kin = sp * Math.sqrt(Math.max(0.3, v.mass)) * (1 + (v.def.crush || 0));
            if (kin > 3.2) {
              S2.smashProp(ref, v, sp);
              const loss = Math.min(0.5, def.tough * Math.min(1.5, Math.max(0.15, 1 / v.mass)) * (1 - (v.def.crush || 0) * 0.85));
              v.state.vx *= 1 - loss;
              v.state.vz *= 1 - loss;
              return;
            }
          }
          nx += dx / d;
          nz += dz / d;
          hit = true;
        });
        const cell = S2.world.cellOf(x, z);
        if (cell && cell.ramps.length) for (const rp of cell.ramps) {
          const px = x - rp.x, pz = z - rp.z, u = px * rp.dx + pz * rp.dz, vv = px * rp.dz - pz * rp.dx;
          if (Math.abs(vv) < rp.w / 2 + 0.6 && u > rp.len / 2 - 0.3 && u < rp.len / 2 + 0.9 + r && y < rp.h - 0.4) {
            nx += rp.dx;
            nz += rp.dz;
            hit = true;
          }
        }
        const tr = S2.ramps && S2.ramps.blockedAt(x, z, r, y);
        if (tr) {
          nx += tr.nx;
          nz += tr.nz;
          hit = true;
        }
        if (!hit) return false;
        const l = Math.hypot(nx, nz) || 1;
        return { nx: nx / l, nz: nz / l };
      }
    };
    return W3;
  }
  var init_iface = __esm({
    "games/arcade/world/iface.js"() {
      init_layout();
    }
  });

  // games/arcade/gfx/people.js
  function personGeo(look) {
    const k = JSON.stringify(look);
    let g = cache5.get(k);
    if (g) return g;
    const b = new VB(), sk = look.skin, top2 = look.top, hc = look.hatColor;
    b.box(0, 0.78, 0, 0.62, 0.62, 0.34, top2);
    b.box(-0.4, 0.82, 0, 0.17, 0.56, 0.2, top2);
    b.box(0.4, 0.82, 0, 0.17, 0.56, 0.2, top2);
    b.box(-0.4, 0.74, 0, 0.17, 0.12, 0.2, sk);
    b.box(0.4, 0.74, 0, 0.17, 0.12, 0.2, sk);
    b.box(0, 1.4, 0, 0.44, 0.44, 0.44, sk);
    b.box(-0.1, 1.54, -0.225, 0.07, 0.07, 0.03, 1184270);
    b.box(0.1, 1.54, -0.225, 0.07, 0.07, 0.03, 1184270);
    switch (look.hat) {
      case "casquette":
        b.box(0, 1.78, 0, 0.5, 0.12, 0.5, hc);
        b.box(0, 1.76, -0.34, 0.5, 0.05, 0.3, hc);
        break;
      case "toque":
        b.box(0, 1.8, 0, 0.5, 0.4, 0.5, hc);
        break;
      case "cowboy":
        b.box(0, 1.78, 0, 0.84, 0.05, 0.84, hc);
        b.box(0, 1.82, 0, 0.46, 0.26, 0.46, hc);
        break;
      case "casque":
        b.box(0, 1.34, 0, 0.62, 0.62, 0.62, hc, {});
        b.box(0, 1.3, 0, 0.5, 0.5, 0.5, sk);
        break;
      case "couronne":
        b.box(0, 1.8, 0, 0.5, 0.12, 0.5, hc);
        for (const x of [-0.18, 0, 0.18]) b.box(x, 1.92, 0, 0.1, 0.14, 0.1, hc);
        break;
      case "bonnet":
        b.box(0, 1.8, 0, 0.48, 0.18, 0.48, hc);
        break;
      case "cagoule":
        b.box(0, 1.4, 0, 0.47, 0.47, 0.47, hc);
        b.box(0, 1.5, -0.24, 0.4, 0.1, 0.02, sk);
        break;
      case "bicorne":
        b.box(0, 1.8, 0, 0.8, 0.2, 0.4, hc);
        break;
      case "antenne":
        b.box(0, 1.84, 0, 0.06, 0.3, 0.06, hc);
        b.box(0, 2.12, 0, 0.16, 0.16, 0.16, hc);
        break;
      case "drap":
        b.box(0, 0.1, 0, 0.74, 1.6, 0.5, hc);
        break;
      case "poule":
        b.box(0, 1.84, 0, 0.14, 0.2, 0.3, hc);
        b.box(0, 1.35, -0.3, 0.16, 0.12, 0.14, 15764011);
        break;
      default:
        break;
    }
    const l = new VB();
    l.box(0, 0, 0, 0.26, 0.62, 0.3, look.bottom);
    l.box(0, 0, -0.02, 0.28, 0.1, 0.38, 2303018);
    g = { body: b.geometry(), leg: l.geometry() };
    g.body.userData.shared = g.leg.userData.shared = true;
    cache5.set(k, g);
    return g;
  }
  var cache5;
  var init_people = __esm({
    "games/arcade/gfx/people.js"() {
      init_voxel();
      cache5 = /* @__PURE__ */ new Map();
    }
  });

  // common/people/geo.js
  function box(THREE, w, h2, d, hex3, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
    let g = new THREE.BoxGeometry(w, h2, d).toNonIndexed();
    g.deleteAttribute("uv");
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    const c = (tc.c || (tc.c = new THREE.Color())).set(hex3).convertSRGBToLinear(), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = c.r;
      a[i * 3 + 1] = c.g;
      a[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  }
  function merge(THREE, list) {
    let n = 0;
    for (const g of list) n += g.attributes.position.count;
    const P2 = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
    let o = 0;
    for (const g of list) {
      P2.set(g.attributes.position.array, o * 3);
      N.set(g.attributes.normal.array, o * 3);
      C.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(P2, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    out.setAttribute("color", new THREE.BufferAttribute(C, 3));
    out.computeBoundingSphere();
    out.userData.shared = true;
    return out;
  }
  function lighten(hex3, k) {
    const r = Math.min(255, (hex3 >> 16 & 255) * k), g = Math.min(255, (hex3 >> 8 & 255) * k), b = Math.min(255, (hex3 & 255) * k);
    return Math.round(r) << 16 | Math.round(g) << 8 | Math.round(b);
  }
  var tc;
  var init_geo2 = __esm({
    "common/people/geo.js"() {
      tc = { c: null };
    }
  });

  // common/people/looks.js
  function civilLook(v) {
    v = ((v | 0) % CIVIL_VARIANTS + CIVIL_VARIANTS) % CIVIL_VARIANTS;
    const o = { skin: SKIN[(v * 5 + 1) % 6], hair: HAIR[(v * 7 + 2) % 6], hairStyle: STYLE[v], top: SHIRT[v], sleeves: v % 3 === 0 ? "long" : "short", pants: PANTS[v * 5 % 6], shoes: v % 2 ? 15790320 : 2829099 };
    if (v % 4 === 1) {
      o.hat = "cap";
      o.hatColor = SHIRT[(v + 5) % 12];
    }
    if (v % 5 === 2) o.bag = [3357252, 7027498, 2907466][v % 3];
    return o;
  }
  function resolveLook(spec) {
    const name = spec.look || "civil";
    let o;
    if (LOOKS[name]) o = { ...LOOKS[name] };
    else o = civilLook(spec.variant !== void 0 ? spec.variant : Math.random() * CIVIL_VARIANTS | 0);
    if (spec.color !== void 0) {
      o.top = spec.color;
      if (o.collar) o.collar = lighten(spec.color, 0.7);
    }
    return o;
  }
  var SHIRT, PANTS, SKIN, HAIR, STYLE, CIVIL_VARIANTS, LOOKS;
  var init_looks = __esm({
    "common/people/looks.js"() {
      init_geo2();
      SHIRT = [12597547, 2719929, 15844367, 2600544, 15528177, 9323693, 15105570, 1482885, 3426654, 14837848, 6402395, 5748981];
      PANTS = [2042436, 3881787, 5982778, 2899536, 7040886, 8022610];
      SKIN = [15843965, 14724201, 13010498, 9262372, 16767916, 14263668];
      HAIR = [2825486, 7029795, 13936202, 1118481, 12076842, 9079434];
      STYLE = ["short", "long", "short", "bald", "short", "long", "short", "short", "long", "short", "bald", "short"];
      CIVIL_VARIANTS = 12;
      LOOKS = {
        player: { skin: 14724201, hair: 2825486, hairStyle: "short", top: 12131356, sleeves: "long", pants: 2832981, shoes: 15790320, hat: "cap", hatColor: 1447963, collar: 1447963 },
        cop: { skin: 15251594, hair: 2825486, hairStyle: "short", top: 1911626, sleeves: "long", pants: 1384499, shoes: 921362, hat: "kepi", hatColor: 1450298, vest: 987672, patch: 14672872, belt: 855309, collar: 1450298, weapon: "pistol" },
        swat: { skin: 14263668, hair: 2825486, hairStyle: "none", top: 1382170, sleeves: "long", pants: 1382170, shoes: 657931, hat: "helmet", hatColor: 2303531, vest: 2764083, patch: 14672872, belt: 855309, weapon: "rifle" }
      };
    }
  });

  // common/people/build.js
  function personGeos(THREE, o, style) {
    let m = cache6.get(THREE);
    if (!m) cache6.set(THREE, m = /* @__PURE__ */ new Map());
    const key5 = style + JSON.stringify(o);
    let e = m.get(key5);
    if (e) return e;
    e = style === "voxel" ? buildVoxel(THREE, o) : buildLowpoly(THREE, o);
    m.set(key5, e);
    return e;
  }
  function buildLowpoly(THREE, o) {
    const HIP = 0.9, SH = 1.47, B2 = (w, h2, d, hex3, x, y, z) => box(THREE, w, h2, d, hex3, x, y, z);
    const skin = o.skin, dark = lighten(skin, 0.78), hc = o.hair || 2825486, parts = [];
    parts.push(B2(0.37, 0.2, 0.225, o.pants, 0, HIP + 0.02, 0), B2(0.385, 0.045, 0.235, o.belt || 1710618, 0, HIP + 0.14, 0));
    parts.push(B2(0.4, 0.2, 0.23, o.top, 0, HIP + 0.27, 0), B2(0.44, 0.3, 0.245, o.top, 0, HIP + 0.52, 0), B2(0.5, 0.1, 0.235, o.top, 0, SH - 0.04, 0));
    if (o.collar) parts.push(B2(0.22, 0.04, 0.19, o.collar, 0, SH + 0.045, 0));
    if (o.vest) {
      parts.push(B2(0.47, 0.4, 0.27, o.vest, 0, HIP + 0.46, 0), B2(0.1, 0.1, 0.05, lighten(o.vest, 1.25), -0.14, HIP + 0.28, -0.14), B2(0.1, 0.1, 0.05, lighten(o.vest, 1.25), 0.14, HIP + 0.28, -0.14));
      if (o.patch) parts.push(B2(0.22, 0.07, 0.012, o.patch, 0, HIP + 0.6, -0.141), B2(0.3, 0.1, 0.012, o.patch, 0, HIP + 0.56, 0.141));
    }
    parts.push(B2(0.09, 0.08, 0.09, dark, 0, SH + 0.085, 0), B2(0.205, 0.23, 0.215, skin, 0, SH + 0.25, 0));
    parts.push(B2(0.03, 0.065, 0.03, skin, -0.117, SH + 0.25, 5e-3), B2(0.03, 0.065, 0.03, skin, 0.117, SH + 0.25, 5e-3));
    parts.push(B2(0.036, 0.034, 0.01, 1381914, -0.052, SH + 0.275, -0.1125), B2(0.036, 0.034, 0.01, 1381914, 0.052, SH + 0.275, -0.1125));
    const br = lighten(hc, 1.1);
    parts.push(B2(0.05, 0.012, 0.01, br, -0.052, SH + 0.31, -0.1125), B2(0.05, 0.012, 0.01, br, 0.052, SH + 0.31, -0.1125), B2(0.032, 0.05, 0.035, dark, 0, SH + 0.245, -0.121), B2(0.07, 0.013, 0.01, 8010542, 0, SH + 0.19, -0.1125));
    const hs = o.hairStyle || "short", hy = SH + 0.25;
    if (hs !== "bald" && hs !== "none") {
      parts.push(B2(0.22, 0.07, 0.23, hc, 0, hy + 0.135, 5e-3), B2(0.22, 0.14, 0.05, hc, 0, hy + 0.05, 0.1), B2(0.045, 0.1, 0.2, hc, -0.11, hy + 0.07, 0.01), B2(0.045, 0.1, 0.2, hc, 0.11, hy + 0.07, 0.01), B2(0.2, 0.04, 0.04, hc, 0, hy + 0.1, -0.107));
      if (hs === "long") parts.push(B2(0.23, 0.3, 0.05, hc, 0, hy - 0.08, 0.11));
    }
    const tc2 = o.hatColor || 2236962;
    if (o.hat === "cap") parts.push(B2(0.23, 0.08, 0.24, tc2, 0, hy + 0.15, 5e-3), B2(0.19, 0.018, 0.11, tc2, 0, hy + 0.115, -0.16));
    else if (o.hat === "kepi") parts.push(B2(0.235, 0.075, 0.245, tc2, 0, hy + 0.15, 5e-3), B2(0.27, 0.025, 0.27, tc2, 0, hy + 0.2, 0), B2(0.2, 0.015, 0.085, 921104, 0, hy + 0.12, -0.16), B2(0.045, 0.045, 0.012, 15120176, 0, hy + 0.15, -0.126));
    else if (o.hat === "helmet") parts.push(B2(0.255, 0.15, 0.27, tc2, 0, hy + 0.12, 5e-3), B2(0.23, 0.065, 0.02, 460810, 0, hy + 0.05, -0.133), B2(0.04, 0.12, 0.2, tc2, -0.135, hy + 0.04, 0.01), B2(0.04, 0.12, 0.2, tc2, 0.135, hy + 0.04, 0.01));
    if (o.bag) parts.push(B2(0.3, 0.38, 0.14, o.bag, 0, HIP + 0.52, 0.2), B2(0.26, 0.12, 0.04, lighten(o.bag, 1.3), 0, HIP + 0.4, 0.28));
    if (o.weapon) parts.push(B2(0.06, 0.14, 0.05, 1381653, 0.225, HIP + 0.02, 0));
    const limb = (l) => merge(THREE, l.map(([w, h2, d, hex3, x, y, z]) => B2(w, h2, d, hex3, x, y, z)));
    const sh = o.shoes || 15790320, long = o.sleeves === "long";
    const leg = limb([[0.165, 0.82, 0.195, o.pants, 0, -0.41, 0], [0.175, 0.095, 0.3, sh, 0, -0.865, -0.05], [0.178, 0.03, 0.305, lighten(sh, 0.55), 0, -0.9, -0.05]]);
    const arm = limb([[0.115, 0.3, 0.135, o.top, 0, -0.15, 0], [0.098, 0.27, 0.115, long ? o.top : skin, 0, -0.44, 0], [0.09, 0.095, 0.095, skin, 0, -0.63, 0]]);
    const wp = o.weapon === "rifle" ? limb([[0.06, 0.1, 0.55, 1184534, 0, 0.02, -0.2], [0.04, 0.04, 0.3, 657931, 0, 0.03, -0.62], [0.05, 0.16, 0.05, 1184534, 0, -0.08, -0.15], [0.06, 0.12, 0.16, 1184534, 0, -0.01, 0.15]]) : o.weapon === "pistol" ? limb([[0.045, 0.07, 0.2, 1316119, 0, 0.02, -0.1], [0.04, 0.1, 0.045, 1316119, 0, -0.04, -0.02]]) : null;
    const body = merge(THREE, parts);
    return { body, leg, arm, wp, hip: HIP, sh: SH, hipX: 0.1, shX: 0.285, armLen: 0.63, h: 1.9 };
  }
  function buildVoxel(THREE, o) {
    const HIP = 0.5, SH = 0.98, B2 = (w, h2, d, hex3, x, y, z) => box(THREE, w, h2, d, hex3, x, y, z);
    const skin = o.skin, hc = o.hair || 2825486, hy = SH + 0.27, parts = [];
    parts.push(B2(0.42, 0.24, 0.3, o.pants, 0, HIP + 0.06, 0), B2(0.48, 0.46, 0.32, o.top, 0, HIP + 0.4, 0), B2(0.5, 0.05, 0.34, o.belt || 1447963, 0, HIP + 0.19, 0));
    if (o.vest) parts.push(B2(0.52, 0.4, 0.36, o.vest, 0, HIP + 0.42, 0));
    if (o.patch) parts.push(B2(0.2, 0.08, 0.02, o.patch, 0, HIP + 0.55, -0.19));
    parts.push(B2(0.4, 0.4, 0.4, skin, 0, hy, 0));
    parts.push(B2(0.07, 0.07, 0.02, 1381914, -0.1, hy + 0.04, -0.205), B2(0.07, 0.07, 0.02, 1381914, 0.1, hy + 0.04, -0.205));
    if (o.hairStyle !== "bald" && o.hairStyle !== "none") parts.push(B2(0.42, 0.1, 0.42, hc, 0, hy + 0.2, 0), B2(0.42, 0.3, 0.08, hc, 0, hy + 0.05, 0.17));
    const tc2 = o.hatColor || 2236962;
    if (o.hat === "cap" || o.hat === "kepi") parts.push(B2(0.44, 0.14, 0.44, tc2, 0, hy + 0.24, 0), B2(0.36, 0.04, 0.2, tc2, 0, hy + 0.2, -0.3));
    if (o.hat === "helmet") parts.push(B2(0.48, 0.28, 0.48, tc2, 0, hy + 0.14, 0), B2(0.4, 0.1, 0.04, 460810, 0, hy + 0.02, -0.245));
    if (o.bag) parts.push(B2(0.34, 0.4, 0.16, o.bag, 0, HIP + 0.42, 0.25));
    if (o.hat === "kepi") parts.push(B2(0.07, 0.07, 0.02, 15120176, 0, hy + 0.25, -0.225));
    const limb = (l) => merge(THREE, l.map(([w, h2, d, hex3, x, y, z]) => B2(w, h2, d, hex3, x, y, z)));
    const sh = o.shoes || 15790320, long = o.sleeves === "long";
    const leg = limb([[0.2, 0.46, 0.22, o.pants, 0, -0.23, 0], [0.22, 0.1, 0.3, sh, 0, -0.5, -0.04]]);
    const arm = limb([[0.16, 0.32, 0.18, o.top, 0, -0.16, 0], [0.14, 0.2, 0.16, long ? o.top : skin, 0, -0.42, 0], [0.13, 0.1, 0.14, skin, 0, -0.57, 0]]);
    const wp = o.weapon === "rifle" ? limb([[0.08, 0.12, 0.6, 1184534, 0, 0.02, -0.25]]) : o.weapon === "pistol" ? limb([[0.07, 0.1, 0.24, 1316119, 0, 0.02, -0.12]]) : null;
    return { body: merge(THREE, parts), leg, arm, wp, hip: HIP, sh: SH, hipX: 0.13, shX: 0.34, armLen: 0.57, h: 1.5 };
  }
  var cache6;
  var init_build2 = __esm({
    "common/people/build.js"() {
      init_geo2();
      cache6 = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/people/person.js
  function material(THREE, style) {
    let m = mats2.get(THREE);
    if (!m) mats2.set(THREE, m = {});
    return m[style] || (m[style] = new THREE.MeshLambertMaterial({ vertexColors: true }));
  }
  function createPerson(ctx2, spec = {}) {
    const THREE = ctx2.THREE, style = spec.style === "voxel" ? "voxel" : "lowpoly";
    const look = resolveLook(spec), e = personGeos(THREE, look, style), mat = material(THREE, style);
    const group = new THREE.Group(), root2 = new THREE.Group();
    group.add(root2);
    group.rotation.order = "YXZ";
    const body = new THREE.Mesh(e.body, mat);
    body.castShadow = true;
    root2.add(body);
    const mk = (geo, x, y) => {
      const pv = new THREE.Group();
      pv.position.set(x, y, 0);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      pv.add(m);
      root2.add(pv);
      return pv;
    };
    const legs = [mk(e.leg, -e.hipX, e.hip), mk(e.leg, e.hipX, e.hip)];
    const arms = [mk(e.arm, -e.shX, e.sh), mk(e.arm, e.shX, e.sh)];
    let wp = null;
    if (e.wp) {
      wp = new THREE.Group();
      wp.position.set(0, -e.armLen, 0);
      wp.add(new THREE.Mesh(e.wp, mat));
      wp.visible = false;
      arms[1].add(wp);
    }
    const P2 = {
      group,
      look: spec.look || "civil",
      style,
      height: e.h,
      dead: false,
      anim: "idle",
      speed: 0,
      ground: spec.ground || (() => 0),
      vel: new THREE.Vector3(),
      airborne: false,
      /** anim : 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'shoot' | 'dead' ; opts : { speed (m/s), cause, impulse:{x,y,z}, fire:boolean } */
      play(anim, opts) {
        if (P2.dead) return;
        if (opts && opts.speed !== void 0) P2.speed = opts.speed;
        else if (anim === "walk" && P2.speed < 0.3) P2.speed = 1.6;
        else if (anim === "run" && P2.speed < 3) P2.speed = 5.2;
        else if (anim === "idle") P2.speed = 0;
        if (anim === "shoot" && opts && opts.fire) kick = 1;
        if (anim === "dead") return die(opts || {});
        P2.anim = anim;
      },
      setSpeed(v) {
        P2.speed = v;
      },
      update(dt) {
        P2.dead ? ragdoll(dt) : pose(dt);
      },
      dispose() {
        group.parent && group.parent.remove(group);
      }
    };
    let ph = Math.random() * 6.28, aim = 0, jump = 0, fall = 0, kick = 0, breath = Math.random() * 6.28;
    function pose(dt) {
      const sp = P2.anim === "idle" || P2.anim === "jump" || P2.anim === "fall" ? P2.anim === "idle" ? 0 : P2.speed : P2.speed;
      const moving = sp > 0.15 && (P2.anim === "walk" || P2.anim === "run" || P2.anim === "shoot");
      if (moving) ph += dt * (4 + sp * 1.8);
      breath += dt * 2;
      const amp = moving ? Math.min(0.95, 0.25 + sp * 0.09) : 0, s = Math.sin(ph) * amp;
      aim += ((P2.anim === "shoot" ? 1 : 0) - aim) * Math.min(1, dt * 12);
      jump += ((P2.anim === "jump" ? 1 : 0) - jump) * Math.min(1, dt * 10);
      fall += ((P2.anim === "fall" ? 1 : 0) - fall) * Math.min(1, dt * 8);
      kick = Math.max(0, kick - dt * 7);
      const air = Math.max(jump, fall), free = (1 - aim) * (1 - air), sw = Math.sin(breath) * 0.02;
      legs[0].rotation.x = s * (1 - air) + air * (jump ? -0.7 : 0.35);
      legs[1].rotation.x = -s * (1 - air) + air * (jump ? 0.3 : -0.25);
      arms[0].rotation.x = -s * 0.9 * free + aim * 1.3 - air * 2.6;
      arms[1].rotation.x = s * 0.9 * free + aim * 1.5 - kick * 0.25 - air * 2.4;
      arms[0].rotation.z = -0.05 - sw * free - air * 0.4 + aim * 0.2;
      arms[1].rotation.z = 0.05 + sw * free + air * 0.4;
      if (wp) {
        wp.visible = aim > 0.4;
        wp.rotation.x = -arms[1].rotation.x;
      }
      root2.position.y = Math.abs(Math.cos(ph)) * amp * 0.08 + (moving ? 0 : sw * 0.4);
      root2.rotation.x = -(Math.min(0.2, sp * 0.022) * (1 - air)) + fall * 0.25;
      root2.rotation.z = 0;
    }
    let t = 0, tx = 0, spin = 0, lie = 0;
    const rest = { l: [0, 0], a: [0, 0], az: [0, 0] }, ang = { l: [0, 0], a: [0, 0] }, vel = { l: [0, 0], a: [0, 0] };
    function die(o) {
      P2.dead = true;
      P2.anim = "dead";
      t = 0;
      lie = 0;
      tx = 0;
      const im = o.impulse;
      if (im) {
        P2.vel.set(im.x || 0, im.y || 0, im.z || 0);
        P2.airborne = P2.vel.lengthSq() > 4;
        spin = -(4 + Math.hypot(P2.vel.x, P2.vel.z) * 0.6);
      } else {
        P2.vel.set(0, 0, 0);
        P2.airborne = false;
        spin = 0;
      }
      for (let i = 0; i < 2; i++) {
        rest.l[i] = (Math.random() - 0.5) * 1.2;
        rest.a[i] = (Math.random() - 0.3) * 2.4;
        rest.az[i] = (i ? 1 : -1) * (0.3 + Math.random() * 0.8);
        ang.l[i] = legs[i].rotation.x;
        ang.a[i] = arms[i].rotation.x;
      }
      if (wp) wp.visible = false;
      if (ctx2.events) ctx2.events.emit("person:dead", { person: P2, cause: o.cause || "unknown" });
    }
    function ragdoll(dt) {
      t += dt;
      const gp = group.position;
      if (P2.airborne) {
        P2.vel.y -= 24 * dt;
        gp.x += P2.vel.x * dt;
        gp.y += P2.vel.y * dt;
        gp.z += P2.vel.z * dt;
        tx += spin * dt;
        root2.rotation.x = tx;
        root2.position.y = 0.8;
        const g = P2.ground(gp.x, gp.z);
        if (gp.y <= g && P2.vel.y < 0) {
          gp.y = g;
          if (P2.vel.y < -6 && !P2.bounced) {
            P2.bounced = true;
            P2.vel.y *= -0.3;
            P2.vel.x *= 0.5;
            P2.vel.z *= 0.5;
            spin *= 0.5;
          } else P2.airborne = false;
        }
      } else {
        lie += (1 - lie) * Math.min(1, dt * 7);
        const g = P2.ground(gp.x, gp.z);
        gp.y += (g - gp.y) * Math.min(1, dt * 14);
        P2.vel.x *= Math.max(0, 1 - dt * 5);
        P2.vel.z *= Math.max(0, 1 - dt * 5);
        gp.x += P2.vel.x * dt;
        gp.z += P2.vel.z * dt;
        root2.rotation.x = tx % 6.283 * (1 - lie) + -1.5 * lie;
        root2.position.y = 0.12 * lie;
      }
      for (let i = 0; i < 2; i++) {
        vel.l[i] += ((rest.l[i] - ang.l[i]) * 40 - vel.l[i] * 7) * dt;
        ang.l[i] += vel.l[i] * dt;
        vel.a[i] += ((rest.a[i] - ang.a[i]) * 40 - vel.a[i] * 7) * dt;
        ang.a[i] += vel.a[i] * dt;
        legs[i].rotation.x = ang.l[i];
        arms[i].rotation.x = ang.a[i];
        arms[i].rotation.z = rest.az[i] * lie;
      }
    }
    return P2;
  }
  var mats2;
  var init_person = __esm({
    "common/people/person.js"() {
      init_looks();
      init_build2();
      mats2 = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/people/crowd.js
  function createCrowd(ctx2, opts = {}) {
    const THREE = ctx2.THREE, style = opts.style === "voxel" ? "voxel" : "lowpoly";
    const max = opts.max || (ctx2.perf && ctx2.perf.tier ? ctx2.perf.tier.maxPeople : 16);
    const nv = Math.min(opts.variants || CIVIL_VARIANTS, CIVIL_VARIANTS);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const group = new THREE.Group();
    group.name = "crowd";
    ctx2.scene.add(group);
    const poseGeo = (e, s) => {
      const mk = (geo, x, y, rx) => {
        const g = geo.clone();
        g.rotateX(rx);
        g.translate(x, y, 0);
        return g;
      };
      const a = 0.55 * s;
      return merge(THREE, [e.body, mk(e.leg, -e.hipX, e.hip, a), mk(e.leg, e.hipX, e.hip, -a), mk(e.arm, -e.shX, e.sh, -a * 0.9), mk(e.arm, e.shX, e.sh, a * 0.9)]);
    };
    const sets = [];
    for (let v = 0; v < nv; v++) {
      const e = personGeos(THREE, civilLook(v), style), row2 = [];
      for (const s of [1, -1]) {
        const mesh = new THREE.InstancedMesh(poseGeo(e, s), mat, max);
        mesh.count = 0;
        mesh.visible = false;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.add(mesh);
        row2.push(mesh);
      }
      sets.push(row2);
    }
    const people = [], free = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), ax = new THREE.Vector3(0, 1, 0), eul = new THREE.Euler();
    const crowd = {
      group,
      get count() {
        return people.length - free.length;
      },
      /** Ajoute un passant ; renvoie son identifiant (ou -1 si la foule est pleine). { x, y, z, yaw, speed, variant } */
      add(o = {}) {
        if (crowd.count >= max) return -1;
        const rec = { on: true, x: o.x || 0, y: o.y || 0, z: o.z || 0, yaw: o.yaw || 0, speed: o.speed ?? 1.4, v: (o.variant !== void 0 ? o.variant : Math.random() * nv | 0) % nv, ph: Math.random() * 6.28 };
        const id = free.length ? free.pop() : people.length;
        people[id] = rec;
        return id;
      },
      set(id, x, y, z, yaw, speed) {
        const r = people[id];
        if (!r || !r.on) return;
        r.x = x;
        r.y = y;
        r.z = z;
        r.yaw = yaw;
        if (speed !== void 0) r.speed = speed;
      },
      remove(id) {
        const r = people[id];
        if (r && r.on) {
          r.on = false;
          free.push(id);
        }
      },
      /** Remplace un passant par un vrai personnage articulé (pour le faire tomber, le faire voler…). */
      promote(id) {
        const r = people[id];
        if (!r || !r.on) return null;
        const per = createPerson(ctx2, { look: "civil", variant: r.v, style });
        per.group.position.set(r.x, r.y, r.z);
        per.group.rotation.y = r.yaw;
        crowd.remove(id);
        return per;
      },
      update(dt) {
        const counts = sets.map((row2) => [0, 0]);
        for (let i = 0; i < people.length; i++) {
          const r = people[i];
          if (!r || !r.on) continue;
          r.ph += dt * (4 + r.speed * 1.8) * (r.speed > 0.15 ? 1 : 0);
          const pose = Math.sin(r.ph) >= 0 ? 0 : 1, mesh = sets[r.v][pose], n = counts[r.v][pose]++;
          if (n >= max) continue;
          q.setFromAxisAngle(ax, r.yaw);
          p.set(r.x, r.y + (r.speed > 0.15 ? Math.abs(Math.cos(r.ph)) * 0.03 : 0), r.z);
          m4.compose(p, q, sc);
          mesh.setMatrixAt(n, m4);
        }
        for (let v = 0; v < sets.length; v++) for (let s = 0; s < 2; s++) {
          const mesh = sets[v][s];
          mesh.count = counts[v][s];
          mesh.visible = mesh.count > 0;
          if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
        }
      },
      /** Origine flottante. */
      rebase(dx, dz) {
        for (const r of people) if (r && r.on) {
          r.x -= dx;
          r.z -= dz;
        }
      },
      dispose() {
        for (const row2 of sets) for (const m of row2) {
          m.geometry.dispose();
          m.dispose();
        }
        mat.dispose();
        ctx2.scene.remove(group);
      }
    };
    return crowd;
  }
  var init_crowd = __esm({
    "common/people/crowd.js"() {
      init_looks();
      init_build2();
      init_person();
      init_geo2();
    }
  });

  // common/people/index.js
  var init_people2 = __esm({
    "common/people/index.js"() {
      init_person();
      init_crowd();
      init_looks();
    }
  });

  // games/arcade/people/ped.js
  function animal(kind) {
    if (animalGeo[kind]) return animalGeo[kind];
    const b = new VB();
    if (kind === "cow") {
      b.box(0, 0.6, 0, 0.95, 0.85, 1.9, 16052969);
      b.box(0.2, 0.9, -0.3, 0.6, 0.4, 0.7, 2303018);
      b.box(-0.2, 0.7, 0.5, 0.5, 0.4, 0.5, 2303018);
      b.box(0, 0.9, -1.1, 0.6, 0.6, 0.6, 16052969);
      b.box(0, 0.9, -1.4, 0.4, 0.3, 0.1, 14837848);
      for (const x of [-0.3, 0.3]) for (const z of [-0.7, 0.7]) b.box(x, 0, z, 0.2, 0.65, 0.2, 2303018);
    } else {
      b.box(0, 0.4, 0, 0.8, 0.7, 1.1, 16052969);
      b.box(0, 0.55, -0.7, 0.4, 0.4, 0.4, 2303018);
      for (const x of [-0.25, 0.25]) for (const z of [-0.35, 0.35]) b.box(x, 0, z, 0.14, 0.4, 0.14, 2303018);
    }
    const g = b.geometry();
    g.userData.shared = true;
    return animalGeo[kind] = g;
  }
  function createPed(S2, o) {
    const THREE = S2.ctx.THREE, mats3 = materials();
    const group = new THREE.Group();
    const p = {
      id: UID2++,
      kind: o.kind || "civil",
      team: o.team || "civil",
      x: o.x,
      z: o.z,
      y: o.y || 0,
      yaw: o.yaw || 0,
      vx: 0,
      vz: 0,
      vy: 0,
      state: "walk",
      look: o.look,
      group,
      walkT: Math.random() * 6,
      speed: o.speed || 1.6,
      hp: o.hp ?? 1,
      maxHp: o.hp ?? 1,
      t: 0,
      wander: Math.random() * 3,
      isAnimal: !!o.animal,
      r: 0.4,
      legL: null,
      legR: null,
      body: null,
      gun: !!o.gun,
      shootCd: 1 + Math.random(),
      air: false,
      carry: null,
      cid: void 0,
      person: null
    };
    if (o.crowd) {
      const cid = S2.crowd.add({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, speed: p.speed });
      if (cid < 0) return null;
      p.cid = cid;
      p.group = null;
      p.look = { top: 14837848, skin: 15778970, bottom: 3033722 };
    } else if (o.module) {
      p.person = createPerson(S2.ctx, { look: o.module, style: "voxel" });
      p.person.ground = (x, z) => S2.world.groundAt(x, z, 0);
      p.person.group.position.set(p.x, p.y, p.z);
      S2.scene.add(p.person.group);
      p.group = p.person.group;
      p.look = { top: 1916810, skin: 15778970, bottom: 1319498 };
    } else if (o.animal) {
      p.body = new THREE.Mesh(animal(o.animal), mats3.solid);
      p.body.castShadow = true;
      group.add(p.body);
      p.r = 0.6;
      S2.scene.add(group);
    } else {
      const g = personGeo(o.look);
      p.body = new THREE.Mesh(g.body, mats3.solid);
      p.body.castShadow = true;
      group.add(p.body);
      for (const s of [-1, 1]) {
        const piv = new THREE.Group();
        piv.position.set(s * 0.17, 0.62, 0);
        const leg = new THREE.Mesh(g.leg, mats3.solid);
        leg.position.y = -0.62;
        leg.castShadow = false;
        piv.add(leg);
        group.add(piv);
        if (s < 0) p.legL = piv;
        else p.legR = piv;
      }
      S2.scene.add(group);
    }
    if (p.group && !o.module) {
      p.group.position.set(p.x, p.y, p.z);
      p.group.rotation.y = p.yaw;
    }
    S2.peds.push(p);
    S2.pgrid.insert(p, p.x, p.z);
    return p;
  }
  function removePed(S2, p) {
    const i = S2.peds.indexOf(p);
    if (i >= 0) {
      S2.peds[i] = S2.peds[S2.peds.length - 1];
      S2.peds.pop();
    }
    S2.pgrid.remove(p);
    p.dead = true;
    if (p.cid !== void 0 && !p.promoted) S2.crowd.remove(p.cid);
    if (p.person) {
      S2.scene.remove(p.person.group);
      p.person.dispose && p.person.dispose();
    } else if (p.group) S2.scene.remove(p.group);
  }
  function movePed(S2, p, dx, dz, k, dt, keepYaw) {
    const d = Math.hypot(dx, dz);
    if (d > 0.01) {
      const sp = p.speed * k;
      p.vx += (dx / d * sp - p.vx) * Math.min(1, 10 * dt);
      p.vz += (dz / d * sp - p.vz) * Math.min(1, 10 * dt);
      if (!keepYaw) {
        const ty = Math.atan2(-dx, -dz);
        let df = ty - p.yaw;
        df = Math.atan2(Math.sin(df), Math.cos(df));
        p.yaw += df * Math.min(1, 12 * dt);
      }
    } else {
      p.vx *= Math.exp(-10 * dt);
      p.vz *= Math.exp(-10 * dt);
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    S2.world.queryStatic(p.x, p.z, p.r, p.y, (kind, ref) => {
      if (kind === "box") {
        const qx = Math.max(ref.x0, Math.min(p.x, ref.x1)), qz = Math.max(ref.z0, Math.min(p.z, ref.z1));
        let ex = p.x - qx, ez = p.z - qz, dd = Math.hypot(ex, ez);
        if (dd < 1e-4) {
          p.x = ref.x0 - p.r;
          return;
        }
        if (dd < p.r) {
          p.x += ex / dd * (p.r - dd);
          p.z += ez / dd * (p.r - dd);
        }
      } else {
        const ex = p.x - ref.x, ez = p.z - ref.z, dd = Math.hypot(ex, ez) || 0.01, rr = p.r + ref.r;
        if (dd < rr) {
          p.x += ex / dd * (rr - dd);
          p.z += ez / dd * (rr - dd);
        }
      }
    });
    const tr = S2.ramps && S2.ramps.blockedAt(p.x, p.z, p.r, p.y);
    if (tr) {
      p.x += tr.nx * 0.2;
      p.z += tr.nz * 0.2;
    }
    if (!p.air) p.y = Math.max(S2.world.groundAt(p.x, p.z, p.y), S2.ramps ? S2.ramps.groundAt(p.x, p.z, p.y) : 0);
    S2.pgrid.update(p, p.x, p.z);
    const spd = Math.hypot(p.vx, p.vz);
    p.walkT += spd * dt * 3.2;
    return spd;
  }
  function syncPed(S2, p, dt) {
    const spd = Math.hypot(p.vx, p.vz);
    if (p.cid !== void 0 && !p.promoted) {
      S2.crowd.set(p.cid, p.x, p.y, p.z, p.yaw, spd);
      return;
    }
    const g = p.group;
    if (!g) return;
    g.position.set(p.x, p.y, p.z);
    if (p.person) {
      if (!p.person.dead) {
        g.rotation.y = p.yaw;
        if (p.state === "walk") p.person.play(spd > 2.2 ? "run" : spd > 0.3 ? "walk" : "idle", { speed: spd });
      }
      p.person.update(dt);
      return;
    }
    g.rotation.y = p.yaw;
    const a = Math.min(1, spd / 2) * 0.9;
    if (p.legL) {
      p.legL.rotation.x = Math.sin(p.walkT) * a;
      p.legR.rotation.x = -Math.sin(p.walkT) * a;
    }
    if (p.body) p.body.position.y = Math.abs(Math.sin(p.walkT)) * 0.06 * Math.min(1, spd);
    if (p.air && p.legL) {
      p.legL.rotation.x = -0.7;
      p.legR.rotation.x = 0.7;
    }
  }
  var UID2, animalGeo;
  var init_ped = __esm({
    "games/arcade/people/ped.js"() {
      init_people();
      init_people2();
      init_voxel();
      init_voxel();
      UID2 = 1;
      animalGeo = {};
    }
  });

  // games/arcade/data/characters.js
  var CHARACTERS, CHAR_BY_ID;
  var init_characters = __esm({
    "games/arcade/data/characters.js"() {
      CHARACTERS = [
        { id: "max", name: "Max Casquette", rarity: "common", price: 0, look: { skin: 15778970, top: 14837848, bottom: 3033722, hat: "casquette", hatColor: 14837848 }, perk: {}, stats: { engine: 0.4, armor: 0.3, health: 0.4 } },
        { id: "fanny", name: "Fanny la Factrice", rarity: "common", price: 500, look: { skin: 14263418, top: 16437836, bottom: 3816006, hat: "casquette", hatColor: 16437836 }, perk: { footSpeed: 1.12 }, stats: { engine: 0.5, armor: 0.3, health: 0.4 } },
        { id: "gaston", name: "Gaston Marmiton", rarity: "common", price: 700, look: { skin: 15778970, top: 16052969, bottom: 3816006, hat: "toque", hatColor: 16052969 }, perk: { cashMul: 1.05 }, stats: { engine: 0.3, armor: 0.3, health: 0.5 } },
        { id: "bulle", name: "Docteur Bulle", rarity: "rare", price: 3e3, look: { skin: 14263418, top: 6402395, bottom: 6402395, hat: "bonnet", hatColor: 6402395 }, perk: { repairMul: 1.6 }, stats: { engine: 0.3, armor: 0.4, health: 0.8 } },
        { id: "ninja", name: "Ninja Sans-Bruit", rarity: "rare", price: 3500, look: { skin: 2303018, top: 2303018, bottom: 2303018, hat: "cagoule", hatColor: 2303018 }, perk: { heatDecay: 1.6 }, stats: { engine: 0.6, armor: 0.3, health: 0.4 } },
        { id: "jo", name: "Cowgirl Jo", rarity: "rare", price: 4e3, look: { skin: 15778970, top: 5748981, bottom: 8014378, hat: "cowboy", hatColor: 11565626 }, perk: { cashMul: 1.12 }, stats: { engine: 0.5, armor: 0.4, health: 0.5 } },
        { id: "zero", name: "Astronaute Z\xE9ro", rarity: "epic", price: 13e3, look: { skin: 16052969, top: 16052969, bottom: 13225684, hat: "casque", hatColor: 4708093 }, perk: { jump: 1.35 }, stats: { engine: 0.6, armor: 0.6, health: 0.5 } },
        { id: "rouquin", name: "Capitaine Rouquin", rarity: "epic", price: 15e3, look: { skin: 15778970, top: 11280157, bottom: 2303018, hat: "bicorne", hatColor: 2303018 }, perk: { cashMul: 1.2 }, stats: { engine: 0.5, armor: 0.5, health: 0.6 } },
        { id: "r8", name: "Robot R-8", rarity: "epic", price: 16e3, look: { skin: 13225684, top: 10134944, bottom: 7039851, hat: "antenne", hatColor: 14830411 }, perk: { hpMul: 1.25 }, stats: { engine: 0.5, armor: 0.9, health: 0.7 } },
        { id: "roi", name: "Roi Cubique", rarity: "legendary", price: 42e3, look: { skin: 15778970, top: 7755718, bottom: 16052969, hat: "couronne", hatColor: 16437836 }, perk: { cashMul: 1.3 }, stats: { engine: 0.5, armor: 0.7, health: 0.8 } },
        { id: "fantome", name: "Fant\xF4me Blanc", rarity: "legendary", price: 46e3, look: { skin: 16052969, top: 16052969, bottom: 16052969, hat: "drap", hatColor: 16052969 }, perk: { heatDecay: 2.2 }, stats: { engine: 0.8, armor: 0.5, health: 0.6 } },
        { id: "poulet", name: "Mascotte Poulet", rarity: "epic", price: null, egg: "chicken", look: { skin: 16052969, top: 16052969, bottom: 16437836, hat: "poule", hatColor: 14830411 }, perk: { footSpeed: 1.25, jump: 1.2 }, stats: { engine: 0.8, armor: 0.3, health: 0.4 } },
        { id: "zombie", name: "Zombie Poli", rarity: "rare", price: null, egg: "zombie", look: { skin: 8372074, top: 7035514, bottom: 3816006, hat: "aucun", hatColor: 0 }, perk: { hpMul: 1.15 }, stats: { engine: 0.3, armor: 0.5, health: 0.7 } }
      ];
      CHAR_BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
    }
  });

  // games/arcade/hub.js
  function createHub(ctx2) {
    const THREE = ctx2.THREE, v3 = new THREE.Vector3();
    const S2 = {
      ctx: ctx2,
      THREE,
      scene: ctx2.scene,
      camera: ctx2.camera,
      events: ctx2.events,
      mode: "title",
      vehicles: [],
      peds: [],
      grid: createSpatialGrid(24),
      pgrid: createSpatialGrid(16),
      mats: materials(),
      lampGeo: new THREE.BoxGeometry(0.5, 0.28, 0.4),
      perk: {},
      items: { repair: 1 },
      save: null,
      run: null,
      cam: { az: Math.PI / 4, cos: Math.cos(Math.PI / 4), sin: Math.sin(Math.PI / 4), shake: 0, x: 0, z: 0, d: 62, tilt: 1.12 },
      camFocus: { x: 0, z: 0, y: 0 },
      chainSeq: 0,
      chains: /* @__PURE__ */ new Map(),
      depth: 0
    };
    S2.wif = createWorldIface(S2);
    const newRun = () => ({ score: 0, cash: 0, time: 0, destroyed: 0, kills: 0, biomes: /* @__PURE__ */ new Set(), maxWanted: 0 });
    S2.newRun = newRun;
    S2.run = newRun();
    S2.vehSpec = (id) => VEHICLE_BY_ID[id] || VEHICLE_BY_ID[START_VEHICLE];
    S2.applyPerk = () => {
      const c = CHAR_BY_ID[S2.save.selChar] || CHAR_BY_ID.max;
      S2.perk = c.perk || {};
      S2.charLook = c.look;
    };
    S2.look = () => S2.charLook;
    S2.nextChain = () => ++S2.chainSeq;
    S2.shake = (a) => {
      S2.cam.shake = Math.max(S2.cam.shake, a);
    };
    S2.shakeAt = (x, z, a) => {
      const f = S2.camFocus, d = Math.hypot(x - f.x, z - f.z);
      if (d < 70) S2.shake(a * (1 - d / 70));
    };
    S2.project = (x, y, z) => {
      S2.camera.updateMatrixWorld();
      v3.set(x, y, z).project(S2.camera);
      if (v3.z > 1) return null;
      return { x: (v3.x * 0.5 + 0.5) * window.innerWidth, y: (-v3.y * 0.5 + 0.5) * window.innerHeight };
    };
    S2.hurt = (v, d, src) => hurt(S2, v, d, src);
    S2.hurtPerson = (p, dmg, src) => {
      if (p === S2.player.person) {
        if (S2.save.spectator || p.hitCd > 0) return;
        p.hitCd = 0.25;
        p.hp -= dmg;
        S2.shake(0.3);
        S2.fx.debris(p.x, p.y + 1, p.z, [14837848], 4, 0.4);
        if (p.hp <= 0 && S2.mode === "play") {
          S2.fx.debris(p.x, p.y + 0.8, p.z, [p.look.top, p.look.skin, p.look.bottom], 18, 1);
          S2.player.person.state = "dead";
          S2.player.person.group.visible = false;
          S2.onPlayerDeath("Mis K.O.");
        }
      } else {
        p.hp -= dmg;
        if (p.hp <= 0) S2.killPed(p, src, 10);
      }
    };
    S2.killPed = (p, src, speed) => {
      if (p.state === "dead" || p.state === "fly") return;
      if (p.kind === "player") {
        if (p.hitCd > 0) return;
        return S2.hurtPerson(p, 6 + speed * 0.8, src);
      }
      if (src && src.team === "law" && p.team === "law") return;
      const byPlayer = src && (src.isPlayer || src.team === "player");
      const dx = p.x - (src ? src.x : p.x), dz = p.z - (src ? src.z : p.z), d = Math.hypot(dx, dz) || 1, k = Math.min(14, 4 + speed * 0.5);
      const imp = { x: dx / d * k + (src && src.vx ? src.vx * 0.3 : 0), y: 6 + speed * 0.12, z: dz / d * k + (src && src.vz ? src.vz * 0.3 : 0) };
      p.state = "fly";
      p.t = 3.2;
      p.air = true;
      if (p.cid !== void 0) {
        const per = S2.crowd.promote(p.cid);
        p.promoted = true;
        if (per) {
          per.ground = (x, z) => S2.world.groundAt(x, z, 0);
          per.play("dead", { cause: "car", impulse: imp });
          p.person = per;
          p.group = per.group;
        }
      } else if (p.person) p.person.play("dead", { cause: "car", impulse: imp });
      else {
        p.vx = imp.x;
        p.vz = imp.z;
        p.vy = imp.y;
        p.palette = p.isAnimal ? [16052969, 2303018, 14837848] : [p.look.top, p.look.skin, p.look.bottom];
      }
      if (byPlayer) {
        S2.wanted.add(p.kind === "animal" ? 2 : p.team === "law" ? 8 : 5, "victime");
        S2.events.emit("arcade:ped", { kind: p.kind === "animal" ? "animal" : p.team === "law" ? "law" : "civil" });
        S2.run.kills++;
        S2.run.score += 40;
      }
    };
    S2.smashProp = (p, src, vn) => {
      if (p.dead) return;
      const def = p.def;
      S2.world.smash(p);
      S2.fx.debris(p.x, 0.8, p.z, def.debris, 7 + Math.min(8, vn * 0.4), 0.8);
      if (def.spark) S2.fx.sparks(p.x, 3, p.z, 8);
      const byPlayer = src && (src.isPlayer || src.team === "player");
      if (byPlayer) {
        S2.wanted.add(0.35, "d\xE9g\xE2t");
        S2.run.score += 5;
      }
      if (def.reward && byPlayer) S2.econ.earn(def.reward, { x: p.x, y: 1, z: p.z });
      const type = Object.keys(PROPS).find((k) => PROPS[k] === def);
      if (def.explosive) {
        if (S2.mode === "play") S2.run.score += 60;
        S2.fx.explosion(p.x, 0.4, p.z, 0.6 + def.explosive * 0.5);
        S2.shakeAt(p.x, p.z, 0.5);
        S2.blast(p.x, p.z, 5 * def.explosive, src, S2.nextChain(), 42 * def.explosive, true);
      }
      if (byPlayer || def.explosive) S2.events.emit("arcade:prop", { type, explosive: !!def.explosive });
    };
    S2.blast = (x, z, r, src, cid, dmg, withVeh) => {
      if (S2.police && S2.police.aliens && !(src && src.team === "law")) S2.police.aliens.hit(x, z, r);
      if (S2.depth > 24) return;
      S2.depth++;
      S2.world.queryStatic(x, z, r, 0, (k, ref) => {
        if (k === "prop" && ref.def.explosive && !ref.dead) S2.smashProp(ref, src, 20);
      });
      S2.pgrid.forEachInRadius(x, z, r + 1, (p) => {
        if (p.state === "walk") S2.killPed(p, { x, z, vx: 0, vz: 0, isPlayer: src && src.isPlayer, team: src && src.team }, 14);
      });
      S2.grid.forEachInRadius(x, z, r * 1.3 + 4, (v) => {
        const d = Math.hypot(v.x - x, v.z - z);
        if (v.destroyed && !v.fly) return;
        if (v.fly) {
          if (d < r * 1.3) S2.hurt(v, 70 * (1 - d / (r * 1.3)) + 12, src);
          return;
        }
        if (withVeh && dmg && d < r + 2) {
          v.chainId = cid;
          S2.hurt(v, dmg * Math.max(0.2, 1 - d / (r + 2)), src);
          const k = 14 / Math.max(900, v.mass) * 900;
          v.vx += (v.x - x) / (d || 1) * k;
          v.vz += (v.z - z) / (d || 1) * k;
          if (!v.fly) {
            v.vy = Math.max(v.vy, 3);
            v.air = true;
            v.airT = 0;
          }
        }
      });
      const pp = S2.player.person;
      if (pp && pp.state === "walk" && Math.hypot(pp.x - x, pp.z - z) < r) S2.hurtPerson(pp, 14, src);
      S2.depth--;
    };
    S2.onVehicleHit = (a, b, imp) => {
      const pl = a.isPlayer ? a : b.isPlayer ? b : null, o = pl === a ? b : a;
      if (pl) {
        if (o.team === "civil") {
          if (!pl.heatCd || pl.heatCd < S2.run.time) {
            pl.heatCd = S2.run.time + 0.5;
            S2.wanted.add(Math.min(3, 0.6 + imp * 0.12), "collision");
          }
          S2.traffic.stun(o, 3);
          S2.run.score += 10;
        } else if (o.team === "law") {
          if (!pl.heatCd || pl.heatCd < S2.run.time) {
            pl.heatCd = S2.run.time + 0.6;
            S2.wanted.add(0.4, "police");
          }
        }
        S2.events.emit("arcade:ram", { other: o, impulse: imp });
      } else {
        S2.traffic.stun(a, 2.5);
        S2.traffic.stun(b, 2.5);
      }
    };
    S2.events.on("vehicle:destroyed", ({ vehicle: v }) => {
      if (v.dead) return;
      if (S2.mode === "play" && Math.hypot(v.x - S2.camFocus.x, v.z - S2.camFocus.z) < 80) S2.run.score += 100;
      const src = v.lastHitBy, byPlayer = !!src && (src.isPlayer || src.team === "player" || src === S2.player.vehicle);
      const cid = v.chainId || (v.chainId = S2.nextChain()), big = Math.min(2.6, 0.6 + v.m.l * 0.14);
      S2.shakeAt(v.x, v.z, 0.6 * big);
      S2.grid.forEachInRadius(v.x, v.z, 8, (o) => {
        if (o !== v && !o.destroyed && !o.dead) o.chainId = cid;
      });
      S2.blast(v.x, v.z, 8 * big / 1.4, src, cid);
      if (v.model === "citerne") {
        for (let k = 0; k < 4; k++) S2.fx.explosion(v.x + (Math.random() - 0.5) * 5, 0.6 + k * 0.5, v.z + (Math.random() - 0.5) * 6, 1.4 + k * 0.2);
        S2.shakeAt(v.x, v.z, 1.4);
        S2.blast(v.x, v.z, 14, src, cid, 60, true);
        if (S2.mode === "play") S2.run.score += 150;
      }
      S2.events.emit("arcade:destroyed", { vehicle: v, kind: v.role, model: v.model, byPlayer, src, chain: cid });
      if (v.isPlayer) {
        S2.onPlayerDeath("\xC9pave");
        return;
      }
      if (byPlayer && S2.mode === "play") {
        const base2 = destroyReward(v);
        S2.wanted.add(v.team === "law" ? base2 > 1e3 ? 24 : 10 : 6, "destruction");
        const pm = S2.player.vehicle ? Math.max(0.4, Math.min(1, 1 / (0.55 + 0.45 * S2.player.vehicle.mass))) : 1;
        const now = S2.run.time;
        S2.kills = (S2.kills || []).filter((t) => now - t < 25);
        const streak = S2.kills.length;
        S2.kills.push(now);
        const gain = Math.max(5, Math.round(base2 * pm * Math.max(0.3, 1 - streak * 0.1)));
        S2.econ.earn(gain, { x: v.x, y: v.y + 1, z: v.z });
        S2.run.destroyed++;
        S2.save.stats.destroyed++;
        S2.run.score += 25;
        const c = S2.chains.get(cid) || { n: 0, t: S2.run.time };
        c.n++;
        c.t = S2.run.time;
        S2.chains.set(cid, c);
        S2.events.emit("arcade:chain", { count: c.n });
      }
    });
    return S2;
  }
  function destroyReward(v) {
    return LAW_REWARD[v.model] || Math.round(18 + v.maxHp * 0.22);
  }
  var LAW_REWARD;
  var init_hub = __esm({
    "games/arcade/hub.js"() {
      init_render();
      init_voxel();
      init_vehicle2();
      init_iface();
      init_ped();
      init_vehicles2();
      init_characters();
      init_props();
      LAW_REWARD = { police_patrol: 110, police_interceptor: 200, police_swat: 380, blinde: 800, camion_militaire: 650, char: 1500, heli_police: 1e3 };
    }
  });

  // games/arcade/cars/hit-peds.js
  function spine(v) {
    const n = Math.max(2, Math.min(5, Math.ceil(v.m.l / (v.r * 1.7)))), out = [], fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1) * 2 - 1) * v.cz;
      out.push(v.x + fx * t, v.z + fz * t);
    }
    return out;
  }
  function collidePeds(S2, v) {
    const sp = Math.hypot(v.vx, v.vz);
    if (v.fly) return;
    S2.pgrid.forEachInRadius(v.x, v.z, v.m.l * 0.7 + 1, (p) => {
      if (p.rescue || p.state === "dead" || p.state === "fly" || Math.abs(p.y - v.y) > 1.6) return;
      const S22 = spine(v);
      for (let k = 0; k < S22.length; k += 2) {
        const cx = S22[k], cz = S22[k + 1], dx = p.x - cx, dz = p.z - cz, rr = v.r + 0.45;
        if (dx * dx + dz * dz < rr * rr) {
          if (sp > 3.2) S2.killPed(p, v, sp);
          else {
            const d = Math.hypot(dx, dz) || 1;
            p.x += dx / d * 0.15;
            p.z += dz / d * 0.15;
          }
          return;
        }
      }
    });
  }
  var init_hit_peds = __esm({
    "games/arcade/cars/hit-peds.js"() {
    }
  });

  // games/arcade/cars/track.js
  function track(S2, v, dt) {
    const s = v.state, t = v.trk || (v.trk = { air: false, peak: 0, start: null, t: 0, drift: 0 });
    if (!s.onGround && v.kind !== "heli") {
      if (!t.air) {
        t.air = true;
        t.start = { x: s.x, z: s.z };
        t.peak = s.y;
        t.t = 0;
        t.ramp = S2.world.nearRamp(s.x, s.z);
      }
      t.t += dt;
      if (s.y > t.peak) t.peak = s.y;
    } else if (t.air) {
      t.air = false;
      if (t.t > 0.25) S2.events.emit("arcade:jump", { vehicle: v, dist: Math.hypot(s.x - t.start.x, s.z - t.start.z), height: t.peak - s.y, time: t.t, onRoof: s.y > 1.5, ramp: t.ramp });
    }
    if (s.drifting && s.onGround) t.drift += Math.hypot(s.vx, s.vz) * dt;
    else if (t.drift > 0) {
      S2.events.emit("arcade:drift", { vehicle: v, dist: t.drift });
      t.drift = 0;
    }
  }
  var init_track = __esm({
    "games/arcade/cars/track.js"() {
    }
  });

  // games/arcade/traffic/index.js
  function createTraffic(S2) {
    let carT = 0, pedT = 0, aniT = 0;
    const tier = S2.ctx.perf.tier;
    const maxCars = () => Math.max(6, Math.round(tier.maxCars * 0.55)), maxPeds = () => Math.max(6, Math.round(tier.maxPeople * 0.6));
    let picker = null;
    function spawnCar() {
      const p = S2.player.pos();
      const sp = S2.world.roadSpawn(p.x, p.z, 58, 100);
      if (!sp) return;
      if (!picker || picker.sel !== S2.save.selVeh) {
        picker = createTrafficPicker({ player: { model: S2.save.selVeh, color: (S2.save.owned[S2.save.selVeh] || {}).paint ?? S2.vehSpec(S2.save.selVeh).paint }, originals: true });
        picker.sel = S2.save.selVeh;
      }
      for (const o of S2.vehicles) if (Math.abs(o.x - sp.x) < 8 && Math.abs(o.z - sp.z) < 8) return;
      const pick = picker.next();
      const v = createVehicle2(S2, { kind: "civil", team: "civil", model: pick.model, paint: pick.color, detail: "low", hpMul: 1.6, x: sp.x, z: sp.z, yaw: sp.yaw });
      v.vx = -Math.sin(v.yaw) * 8;
      v.vz = -Math.cos(v.yaw) * 8;
      const cruise = (v.model === "tracteur" ? 8 : v.model === "moto" ? 20 : 15) * (0.8 + Math.random() * 0.3);
      v.ai = { type: "civil", dir: sp.dir, axis: sp.axis, line: sp.line, cruise, stun: 0, stuck: 0 };
      v.ai.next = nextCross(v);
    }
    function nextCross(v) {
      const a = v.ai, [dx, dz] = DIRS2[a.dir];
      return dx ? (dx > 0 ? Math.floor(v.x / CELL + 1e-3) + 1 : Math.ceil(v.x / CELL - 1e-3) - 1) * CELL : (dz > 0 ? Math.floor(v.z / CELL + 1e-3) + 1 : Math.ceil(v.z / CELL - 1e-3) - 1) * CELL;
    }
    function turnAt(v) {
      const a = v.ai, [dx] = DIRS2[a.dir], horizontal = dx !== 0;
      const i = horizontal ? Math.round(a.next / CELL) : a.line, j = horizontal ? a.line : Math.round(a.next / CELL);
      const arm = [hasV(i, j - 1), hasH(i, j), hasV(i, j), hasH(i - 1, j)];
      const opts = [];
      for (let d = 0; d < 4; d++) if (arm[d] && d !== (a.dir + 2) % 4) opts.push(d === a.dir ? [d, 4] : [d, 1.5]);
      let nd;
      if (!opts.length) nd = (a.dir + 2) % 4;
      else {
        let tot = opts.reduce((s, o) => s + o[1], 0), r = Math.random() * tot;
        for (const o of opts) {
          r -= o[1];
          if (r <= 0) {
            nd = o[0];
            break;
          }
        }
        if (nd === void 0) nd = opts[0][0];
      }
      a.dir = nd;
      a.axis = nd % 2 ? "h" : "v";
      a.line = nd % 2 ? j : i;
      a.cross = horizontal ? i * CELL : j * CELL;
      a.turnT = 1.2;
      a.next = nextCrossFrom(v, nd, i, j);
    }
    function nextCrossFrom(v, d, i, j) {
      const [dx, dz] = DIRS2[d];
      return dx ? (i + (dx > 0 ? 1 : -1)) * CELL : (j + (dz > 0 ? 1 : -1)) * CELL;
    }
    function driveCivil(v, dt) {
      const a = v.ai;
      if (a.stun > 0) {
        a.stun -= dt;
        v.ctrl.throttle = 0;
        v.ctrl.steer = 0;
        v.ctrl.handbrake = Math.hypot(v.vx, v.vz) > 6;
        if (a.stun <= 0) {
          a.dir = (Math.round(-v.yaw / 1.5708) % 4 + 4) % 4;
          realign(v);
        }
        return;
      }
      const [dx, dz] = DIRS2[a.dir], along = dx ? v.x : v.z, sgn = dx || dz;
      if (sgn * (along - a.next) >= 0) turnAt(v);
      const [ndx, ndz] = DIRS2[a.dir], rx = -ndz, rz = ndx, lane = S2.world.laneOffset(a.line);
      const lineC = a.line * CELL + (ndx ? rz * lane : rx * lane);
      const lat = ndx ? v.z - lineC : v.x - lineC;
      const latSign = ndx ? 1 : 1;
      const want = YAW(a.dir), he = wrap(want - v.yaw);
      const k = Math.max(-0.5, Math.min(0.5, (ndx ? -ndx : ndz) * lat * 0));
      void k;
      const corr = Math.max(-0.7, Math.min(0.7, lat * 0.12)) * (ndx ? ndx : -ndz) * latSign;
      v.ctrl.steer = Math.max(-1, Math.min(1, -(he + corr) * 2.2));
      let slow = 1;
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
      S2.grid.forEachInRadius(v.x + fx * 7, v.z + fz * 7, 6.5, (o) => {
        if (o === v) return;
        const ox = o.x - v.x, oz = o.z - v.z, ahead = ox * fx + oz * fz, side = Math.abs(ox * -fz + oz * fx);
        if (ahead > 0.5 && ahead < 13 && side < 2.6 + o.r * 0.5) slow = Math.min(slow, Math.max(0, (ahead - 4) / 9));
      });
      const pp = S2.player.pos(), pd = Math.hypot(pp.x - v.x, pp.z - v.z);
      if (pd < 14) {
        const ox = pp.x - v.x, oz = pp.z - v.z, ahead = ox * fx + oz * fz;
        if (ahead > 0 && ahead < 12 && Math.abs(ox * -fz + oz * fx) < 3) slow = Math.min(slow, 0.15);
      }
      if (S2.wif.blocked(v.x + fx * 6, v.z + fz * 6, 1.2)) {
        slow = 0;
        a.blockT = (a.blockT || 0) + dt;
        if (a.blockT > 2.2) {
          a.blockT = 0;
          a.dir = (a.dir + 2) % 4;
          a.next = nextCross(v);
          a.line = a.dir % 2 ? Math.round(v.z / CELL) : Math.round(v.x / CELL);
          a.axis = a.dir % 2 ? "h" : "v";
        }
      } else a.blockT = 0;
      if (a.turnT > 0) {
        a.turnT -= dt;
        slow = Math.min(slow, 0.6);
      }
      const target = a.cruise * slow, sp = v.speed;
      v.ctrl.throttle = sp < target - 1 ? 1 : sp > target + 1.5 ? -1 : 0;
      v.ctrl.handbrake = false;
      if (slow === 0 && sp < 0.6) {
        a.stuck += dt;
        if (a.stuck > 6) {
          a.stuck = 0;
          v.ctrl.throttle = -1;
        }
      } else a.stuck = 0;
    }
    function realign(v) {
      const a = v.ai, ax = Math.abs(v.x / CELL - Math.round(v.x / CELL)), az = Math.abs(v.z / CELL - Math.round(v.z / CELL));
      if (a.dir % 2 === 0) {
        a.axis = "v";
        a.line = Math.round(v.x / CELL);
      } else {
        a.axis = "h";
        a.line = Math.round(v.z / CELL);
      }
      void ax;
      void az;
      a.next = nextCross(v);
    }
    function spawnPed() {
      const p = S2.player.pos(), sp = S2.world.roadSpawn(p.x, p.z, 38, 85);
      if (!sp) return;
      const off = (roadHalf(sp.line) + 1.4) * (Math.random() < 0.5 ? 1 : -1);
      const bx = sp.axis === "v" ? sp.line * CELL + off : sp.x, bz = sp.axis === "v" ? sp.z : sp.line * CELL + off;
      const b = biomeOf(Math.floor(bx / CELL), Math.floor(bz / CELL)).id;
      if (b === "sea") return;
      const ped = createPed(S2, { x: bx, z: bz, crowd: true, speed: 1.4 + Math.random() * 0.5 });
      if (ped) ped.ai = { dir: Math.random() * 6.28, t: 2 + Math.random() * 4, axis: sp.axis, line: sp.line };
    }
    function updatePed(p, dt) {
      const pl = S2.player.pos(), dx = p.x - pl.x, dz = p.z - pl.z, d2 = dx * dx + dz * dz;
      if (d2 > 130 * 130) {
        removePed(S2, p);
        return;
      }
      if (p.state === "fly") {
        p.t -= dt;
        if (p.person) {
          p.person.update(dt);
          p.x = p.person.group.position.x;
          p.z = p.person.group.position.z;
          S2.pgrid.update(p, p.x, p.z);
        } else {
          p.vy -= 24 * dt;
          p.y += p.vy * dt;
          p.x += p.vx * dt;
          p.z += p.vz * dt;
          p.group.rotation.x += dt * 9;
          p.group.position.set(p.x, Math.max(0, p.y), p.z);
          S2.pgrid.update(p, p.x, p.z);
          if (p.y <= 0 && p.t < 2.6) {
            S2.fx.debris(p.x, 0.3, p.z, p.palette || [14837848], 9, 0.5);
            removePed(S2, p);
            return;
          }
        }
        if (p.t <= 0) removePed(S2, p);
        return;
      }
      if (p.state === "dead") return;
      let fleeX = 0, fleeZ = 0, flee = false;
      for (const v of S2.vehicles) {
        if (v.destroyed && !v.state) continue;
        const ox = p.x - v.x, oz = p.z - v.z, d = Math.hypot(ox, oz);
        if (d < 12 && (Math.abs(v.speed) > 6 || v.team === "law")) {
          flee = true;
          fleeX += ox / d;
          fleeZ += oz / d;
        }
      }
      if (flee) {
        movePed(S2, p, fleeX, fleeZ, p.isAnimal ? 3.2 : 2.6, dt);
      } else {
        p.ai.t -= dt;
        if (p.ai.t <= 0) {
          p.ai.t = 2 + Math.random() * 5;
          p.ai.dir += (Math.random() - 0.5) * 2.4;
          p.ai.pause = Math.random() < 0.25 ? 1.5 : 0;
        }
        if (p.ai.pause > 0) {
          p.ai.pause -= dt;
          movePed(S2, p, 0, 0, 1, dt);
        } else movePed(S2, p, Math.cos(p.ai.dir), Math.sin(p.ai.dir), p.isAnimal ? 0.5 : 1, dt);
      }
    }
    function spawnAnimals(cell) {
      for (const a of cell.animals) {
        if (S2.peds.length > maxPeds() + 12) return;
        const p = createPed(S2, { x: a.x, z: a.z, animal: a.kind, speed: a.kind === "cow" ? 1 : 1.3, hp: 1 });
        p.ai = { dir: Math.random() * 6.28, t: 1 + Math.random() * 5 };
        p.kind = "animal";
        p.home = cell;
      }
    }
    return {
      onCell(cx, cz, cell) {
        if (cell.animals.length && S2.mode !== "title") spawnAnimals(cell);
      },
      update(dt) {
        const cars = S2.vehicles.filter((v) => v.team === "civil" && !v.destroyed).length;
        carT -= dt;
        if (carT <= 0) {
          carT = 0.35;
          if (cars < maxCars()) spawnCar();
        }
        pedT -= dt;
        if (pedT <= 0) {
          pedT = 0.5;
          if (S2.peds.filter((p) => p.kind === "civil").length < maxPeds()) spawnPed();
        }
        const pp = S2.player.pos();
        for (const v of S2.vehicles.slice()) {
          if (v.team !== "civil") continue;
          const d = Math.hypot(v.x - pp.x, v.z - pp.z);
          if (v.destroyed) {
            v.wreckT += dt;
            if (v.wreckT > 28 && d > 25 || d > 140) removeVehicle(S2, v);
            continue;
          }
          if (d > 135 && !v.keep) {
            removeVehicle(S2, v);
            continue;
          }
          if (v.ai) driveCivil(v, dt);
        }
        for (const p of S2.peds.slice()) if (p.ai && (p.kind === "civil" || p.kind === "animal" || p.state === "fly")) updatePed(p, dt);
      },
      /** Un civil percuté : il s'étourdit un moment (puis repart, ou brûle). */
      /** Met un véhicule du jeu sous contrôle du trafic (voie, croisements) : utilisé par le défi « Cible ». */
      adopt(v, sp, cruise) {
        v.ai = { type: "civil", dir: sp.dir, axis: sp.axis, line: sp.line, cruise, stun: 0, stuck: 0 };
        v.ai.next = nextCross(v);
      },
      stun(v, s = 2.5) {
        if (v.ai && v.ai.type === "civil") v.ai.stun = s;
      },
      clear() {
        for (const v of S2.vehicles.slice()) if (v.team === "civil") removeVehicle(S2, v);
        for (const p of S2.peds.slice()) if (p.kind !== "player") removePed(S2, p);
      }
    };
  }
  var YAW, wrap;
  var init_traffic2 = __esm({
    "games/arcade/traffic/index.js"() {
      init_vehicle2();
      init_ped();
      init_vehicles();
      init_layout();
      init_gen();
      YAW = (d) => Math.atan2(-DIRS2[d][0], -DIRS2[d][1]);
      wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    }
  });

  // games/arcade/police/proj.js
  function createProjectiles(S2) {
    const list = [];
    const wrapHit = (x, y, z, r) => {
      for (const v of S2.vehicles) if (!v.destroyed && !v.fly && Math.hypot(v.x - x, v.z - z) < v.r + r + v.m.l * 0.3 && y < v.y + v.m.h + 0.5) return v;
      return null;
    };
    return {
      list,
      fire(o) {
        list.push({ x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy || 0, vz: o.vz, life: o.life || 1.6, dmg: o.dmg, kind: o.kind || "bullet", color: o.color, owner: o.owner, team: o.team, r: o.kind === "shell" ? 0.5 : 0.2 });
      },
      update(dt) {
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.life -= dt;
          if (p.kind === "shell") p.vy -= 16 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (p.kind === "bullet") S2.fx.bullet(p.x, p.y, p.z, p.vx * 0.02, p.vz * 0.02, p.color || (p.team === "law" ? 16437836 : 16052969));
          else S2.fx.sparks(p.x, p.y, p.z, 1);
          let hit = false, blocked = false;
          S2.world.queryStatic(p.x, p.z, 0.1, p.y - 0.5, (k) => {
            if (k === "box") blocked = true;
          });
          if (p.team === "law") {
            const pv = S2.player.vehicle;
            if (pv && !pv.destroyed && Math.hypot(pv.x - p.x, pv.z - p.z) < pv.r + 1.2 && p.y < pv.y + pv.m.h + 0.4) {
              hit = pv;
            } else if (!pv && S2.player.person && S2.player.person.state === "walk" && Math.hypot(S2.player.person.x - p.x, S2.player.person.z - p.z) < 0.8) hit = S2.player.person;
          } else {
            const v = wrapHit(p.x, p.y, p.z, p.r);
            if (v && v !== p.owner) hit = v;
          }
          const ground = p.kind === "shell" && p.y <= 0.2;
          if (hit || blocked || ground || p.life <= 0) {
            list.splice(i, 1);
            if (p.kind === "shell") {
              S2.fx.explosion(p.x, 0.2, p.z, 1.1);
              S2.shakeAt(p.x, p.z, 0.5);
              S2.blast(p.x, p.z, 6, p.owner, S2.nextChain(), p.dmg, true);
            } else if (hit) {
              S2.fx.sparks(p.x, p.y, p.z, 5);
              if (hit.hp !== void 0 && hit.group && hit.m) S2.hurt(hit, p.dmg, p.owner);
              else S2.hurtPerson(hit, p.dmg, p.owner);
            } else if (blocked) S2.fx.sparks(p.x, p.y, p.z, 3);
          }
        }
      },
      clear() {
        list.length = 0;
      }
    };
  }
  var init_proj = __esm({
    "games/arcade/police/proj.js"() {
    }
  });

  // games/arcade/police/aliens.js
  function createAliens(S2, proj) {
    const THREE = S2.ctx.THREE, list = [];
    let geo = null, held = 0, spawnT = 0, warned = false;
    function geometry() {
      const b = new VB();
      b.box(0, 0, 0, 5.2, 0.5, 5.2, 9081766);
      b.box(0, 0.5, 0, 4, 0.45, 4, 13225684);
      b.box(0, 0.95, 0, 2, 0.9, 2, 8257456);
      b.box(0, -0.35, 0, 2.6, 0.35, 2.6, 3883602);
      b.box(0, -0.55, 0, 1, 0.2, 1, 8257456);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        b.box(Math.sin(a) * 2.45, 0.15, Math.cos(a) * 2.45, 0.45, 0.35, 0.45, i % 2 ? 8257456 : 13074416);
      }
      return b.geometry();
    }
    function remove(i) {
      S2.scene.remove(list[i].mesh);
      list.splice(i, 1);
    }
    return {
      list,
      /** Une explosion en (x, z) de rayon r touche les soucoupes proches. */
      hit(x, z, r) {
        for (let i = list.length - 1; i >= 0; i--) {
          const u = list[i];
          if (Math.hypot(u.x - x, u.z - z) > r + 3) continue;
          if (--u.hp > 0) {
            S2.fx.sparks(u.x, u.y, u.z, 12);
            continue;
          }
          S2.fx.explosion(u.x, u.y - 1, u.z, 2.2);
          S2.fx.debris(u.x, u.y, u.z, [9081766, 8257456, 13074416], 24, 1.4);
          S2.run.score += 1e3;
          S2.econ.earn(1500, { x: u.x, y: u.y, z: u.z });
          remove(i);
        }
      },
      update(dt, t) {
        const lv = S2.wanted.level, p = S2.player.target();
        held = lv >= 6 ? held + dt : Math.max(0, held - dt * 2);
        if (lv >= 6 && held > 60) {
          spawnT -= dt;
          if (spawnT <= 0 && list.length < 2) {
            spawnT = 9;
            if (!geo) geo = geometry();
            const mesh = new THREE.Mesh(geo, materials().solid);
            mesh.castShadow = true;
            S2.scene.add(mesh);
            list.push({ mesh, x: p.x + 90, z: p.z - 60, y: 9, a: Math.random() * 6.28, hp: 3, fire: 2 });
            if (!warned) {
              warned = true;
              S2.ctx.ui.toast("DES EXTRATERRESTRES !", { kind: "bad", duration: 4e3 });
            }
          }
        }
        for (let i = list.length - 1; i >= 0; i--) {
          const u = list[i];
          u.a += dt * 0.6;
          const leave = lv < 4, gx = leave ? u.x + 40 : p.x + Math.cos(u.a) * 14, gz = leave ? u.z - 40 : p.z + Math.sin(u.a) * 14;
          const dx = gx - u.x, dz = gz - u.z, d = Math.hypot(dx, dz) || 1, v = Math.min(24, d * 1.4);
          u.x += dx / d * v * dt;
          u.z += dz / d * v * dt;
          u.y += ((leave ? 40 : 7 + Math.sin(t * 2 + u.a) * 0.6) - u.y) * Math.min(1, dt * 1.5);
          u.mesh.position.set(u.x, u.y, u.z);
          u.mesh.rotation.y += dt * 2.5;
          if (leave && Math.hypot(u.x - p.x, u.z - p.z) > 150) {
            remove(i);
            continue;
          }
          u.fire -= dt;
          const pd = Math.hypot(p.x - u.x, p.z - u.z);
          if (!leave && u.fire <= 0 && pd < 34) {
            u.fire = 1.5;
            const ang = Math.atan2(p.x - u.x, p.z - u.z), s = 30;
            proj.fire({ x: u.x, y: u.y - 0.8, z: u.z, vx: Math.sin(ang) * s, vz: Math.cos(ang) * s, vy: -(u.y - 1.6) / (Math.max(4, pd) / s), dmg: 9, kind: "bullet", color: 8257456, owner: u, team: "law", life: pd / s + 0.3 });
          }
        }
      },
      clear() {
        while (list.length) remove(0);
        held = 0;
        spawnT = 0;
        warned = false;
      }
    };
  }
  var init_aliens = __esm({
    "games/arcade/police/aliens.js"() {
      init_voxel();
    }
  });

  // games/arcade/police/index.js
  function createPolice(S2) {
    const proj = createProjectiles(S2), aliens = createAliens(S2, proj);
    let stuckT = 0;
    let spawnT = 0, blockT = 12;
    const spikes = [];
    let spikeGeo = null;
    function addSpikes(x, z, axis) {
      if (!spikeGeo) {
        const b = new VB();
        b.box(0, 0, 0, 9, 0.12, 0.8, 2303018);
        for (let i = -4; i <= 4; i++) b.box(i * 0.95, 0.12, 0, 0.26, 0.4, 0.26, 13225684);
        spikeGeo = b.geometry();
      }
      const m = new S2.THREE.Mesh(spikeGeo, materials().solid);
      m.position.set(x, 0.06, z);
      if (axis === "h") m.rotation.y = Math.PI / 2;
      m.castShadow = true;
      S2.scene.add(m);
      spikes.push({ m, x, z, axis, t: 0 });
    }
    function updateSpikes(dt) {
      const v = S2.player.vehicle;
      for (let i = spikes.length - 1; i >= 0; i--) {
        const k = spikes[i];
        k.t += dt;
        const far = Math.hypot(k.x - S2.camFocus.x, k.z - S2.camFocus.z) > 160;
        let hit = false;
        if (v && !v.destroyed && v.y < 0.6) {
          const dx = Math.abs(v.x - k.x), dz = Math.abs(v.z - k.z);
          hit = k.axis === "v" ? dx < 4.7 && dz < 1.2 : dz < 4.7 && dx < 1.2;
        }
        if (hit) {
          v.slipT = 4;
          v.perfK = 0.7;
          S2.hurt(v, 12, null);
          S2.fx.sparks(v.x, 0.3, v.z, 14);
          S2.ctx.ui.toast("Pneus crev\xE9s ! Plus de grip, moins de vitesse.", { kind: "bad", duration: 2500 });
        }
        if (hit || far || k.t > 40 || S2.wanted.level === 0) {
          S2.scene.remove(k.m);
          spikes.splice(i, 1);
        }
      }
    }
    const cops = () => S2.vehicles.filter((v) => v.team === "law");
    const countModel = (m) => S2.vehicles.reduce((n, v) => n + (v.team === "law" && v.model === m && !v.destroyed && !v.ai?.leave ? 1 : 0), 0);
    function spawn(model, at) {
      const p = S2.player.pos();
      let sp = at;
      if (!sp) {
        if (model === "heli_police") {
          const a = Math.random() * 6.28;
          sp = { x: p.x + Math.cos(a) * 90, z: p.z + Math.sin(a) * 90, yaw: 0 };
        } else {
          sp = S2.world.roadSpawn(p.x, p.z, 55, 95);
          if (!sp) return null;
        }
      }
      for (const o of S2.vehicles) if (!o.fly && Math.abs(o.x - sp.x) < 7 && Math.abs(o.z - sp.z) < 7) return null;
      const v = createVehicle2(S2, { kind: "cop", team: "law", model, siren: true, hpMul: 1.7, x: sp.x, z: sp.z, yaw: sp.yaw || 0 });
      v.perfK = model === "police_interceptor" ? 0.6 : model === "heli_police" ? 1 : 0.52;
      v.siren = true;
      v.ai = { type: "cop", role: model, t: 0, stuck: 0, rev: 0, deployed: false, fire: 1 + Math.random() * 2, leave: false, phase: Math.random() * 6.28 };
      if (v.fly) {
        v.place(sp.x, sp.z, sp.yaw || 0, 10);
        v.state.targetAlt = 10;
      } else {
        v.state.vx = -Math.sin(v.yaw) * 12;
        v.state.vz = -Math.cos(v.yaw) * 12;
      }
      return v;
    }
    function deploy(v, n, look, kind) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, ped = createPed(S2, { x: v.x + Math.cos(a) * 3, z: v.z + Math.sin(a) * 3, module: look, kind: "cop", team: "law", gun: true, hp: kind === "soldier" ? 3 : 2, speed: 3.6 });
        if (!ped) continue;
        ped.ai = { shoot: 0.8 + Math.random(), range: 10 + Math.random() * 8, soldier: kind === "soldier" };
      }
    }
    function steerTo(v, tx, ty, dt, o = {}) {
      const dx = tx - v.x, dz = ty - v.z, d = Math.hypot(dx, dz);
      const want = Math.atan2(-dx, -dz);
      let he = wrap2(want - v.yaw);
      const probe = (ang) => {
        const a = v.yaw + ang, px = v.x - Math.sin(a) * 8, pz = v.z - Math.cos(a) * 8;
        let hit = 0;
        S2.world.queryStatic(px, pz, 1.8, v.y, (k, r2) => {
          hit = 1;
        });
        return hit;
      };
      const f = probe(0), l = probe(0.5), r = probe(-0.5);
      if (f || l && Math.abs(he) < 0.8 || r && Math.abs(he) < 0.8) he = l && !r ? -0.9 : r && !l ? 0.9 : f ? v.ai.turnDir || (v.ai.turnDir = Math.random() < 0.5 ? 1 : -1) : he;
      else v.ai.turnDir = 0;
      v.ctrl.steer = Math.max(-1, Math.min(1, -he * 2.6));
      const blocked = f || l || r;
      v.ctrl.throttle = Math.abs(he) > 1.9 && d < 10 ? -1 : blocked ? 0.6 : 1;
      v.ctrl.handbrake = Math.abs(he) > 1 && d < 22 && Math.abs(v.speed) > 14;
      v.ctrl.nitro = !!o.nitro && d > 22 && Math.abs(he) < 0.4;
      if (v.ai.rev > 0) {
        v.ai.rev -= dt;
        v.ctrl.throttle = -1;
        v.ctrl.steer = -v.ctrl.steer || 1;
        v.ctrl.handbrake = false;
      } else if (Math.abs(v.speed) < 1.2 && d > 7) {
        v.ai.stuck += dt;
        if (v.ai.stuck > 1.1) {
          v.ai.stuck = 0;
          v.ai.rev = 1;
        }
      } else v.ai.stuck = 0;
      return d;
    }
    function updateCop(v, dt) {
      const a = v.ai, tgt = S2.player.target(), lv = S2.wanted.level;
      const dx = tgt.x - v.x, dz = tgt.z - v.z, d = Math.hypot(dx, dz);
      if (lv === 0 && !a.leave) {
        a.leave = true;
        a.goAng = Math.random() * 6.28;
        a.leaveT = 0;
      }
      if (a.leave) {
        a.leaveT += dt;
        v.siren = false;
        if (v.fly) {
          v.ctrl.throttle = 1;
          v.ctrl.lift = 1;
        } else {
          v.ctrl.throttle = 0.6;
          v.ctrl.steer = 0;
          v.ctrl.nitro = false;
        }
        if (d > 140 || a.leaveT > 14) removeVehicle(S2, v);
        return;
      }
      if (a.role === "heli_police") return;
      if (a.block) {
        v.ctrl.throttle = 0;
        v.ctrl.handbrake = true;
        v.ctrl.steer = 0;
        a.t += dt;
        if (d < 12 || a.t > 24) {
          a.block = false;
        }
        return;
      }
      const lead = Math.min(0.5, d / 60), tx = tgt.x + tgt.vx * lead, tz = tgt.z + tgt.vz * lead;
      if (a.role === "char") {
        const dd2 = steerTo(v, tx, tz, dt);
        v.ctrl.aim = Math.atan2(-(tgt.x - v.x), -(tgt.z - v.z));
        if (dd2 < 24) {
          v.ctrl.throttle = Math.min(v.ctrl.throttle, 0);
          v.ctrl.throttle = dd2 < 14 ? -0.4 : 0;
        }
        a.fire -= dt;
        if (a.fire <= 0 && dd2 < 46) {
          a.fire = 3.2;
          const ang = Math.atan2(tgt.x + tgt.vx * 0.6 - v.x, tgt.z + tgt.vz * 0.6 - v.z), sp = 26;
          proj.fire({ x: v.x, y: 2.2, z: v.z, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, vy: dd2 * 0.14, dmg: 45, kind: "shell", owner: v, team: "law", life: 3 });
          S2.fx.sparks(v.x - Math.sin(v.yaw) * 3, 2.2, v.z - Math.cos(v.yaw) * 3, 8);
        }
        return;
      }
      const dd = steerTo(v, tx, tz, dt, { nitro: a.role === "police_interceptor" });
      let closer = 0;
      for (const o of S2.vehicles) if (o !== v && o.team === "law" && !o.destroyed && !o.fly && Math.hypot(tgt.x - o.x, tgt.z - o.z) < d) closer++;
      if (closer >= 2 + (lv >= 5 ? 1 : 0) && dd < 17) {
        v.ctrl.throttle = v.speed > 5 ? -1 : 0;
        v.ctrl.nitro = false;
        a.stuck = 0;
      } else if (stuckT > 1 && dd < 7) {
        v.ctrl.throttle = v.speed > 1 ? -0.6 : 0;
        v.ctrl.nitro = false;
        v.ctrl.handbrake = v.speed > 4;
        a.stuck = 0;
      }
      if ((a.role === "police_swat" || a.role === "camion_militaire") && !a.deployed && dd < 20 && S2.peds.filter((p) => p.team === "law").length < 8) {
        a.deployed = true;
        v.ctrl.throttle = 0;
        deploy(v, a.role === "camion_militaire" ? 3 : 2, "swat", a.role === "camion_militaire" ? "soldier" : "swat");
      }
    }
    function updateHeli(v, dt, t) {
      const a = v.ai, tgt = S2.player.target(), s = v.state, c = v.ctrl;
      const dx = tgt.x - v.x, dz = tgt.z - v.z, d = Math.hypot(dx, dz);
      const he = wrap2(Math.atan2(-dx, -dz) - s.yaw);
      c.steer = Math.max(-1, Math.min(1, -he * 1.6));
      c.throttle = a.leave ? 1 : d > 22 ? 1 : d < 10 ? -0.6 : 0;
      c.lift = a.leave ? 1 : Math.max(-1, Math.min(1, (10 + Math.sin(t * 1.3 + a.phase) * 1.5 - s.alt) * 0.5));
      a.fire -= dt;
      if (!a.leave && d < 30 && a.fire <= 0) {
        a.fire = 0.14;
        a.burst = (a.burst || 0) + 1;
        if (a.burst >= 4) {
          a.burst = 0;
          a.fire = 2.2;
        }
        const ang = Math.atan2(tgt.x - v.x, tgt.z - v.z) + (Math.random() - 0.5) * 0.16, sp = 38;
        proj.fire({ x: v.x, y: v.y - 0.5, z: v.z, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, vy: -(v.y - 1) / (d / sp), dmg: 4, kind: "bullet", owner: v, team: "law", life: d / sp + 0.2 });
      }
    }
    function updateCopPed(p, dt) {
      if (p.arrest) return;
      const tgt = S2.player.target(), dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz);
      if (S2.wanted.level === 0 || d > 120) {
        removePed(S2, p);
        return;
      }
      const a = p.ai;
      if (d > a.range) movePed(S2, p, dx, dz, 1, dt);
      else {
        movePed(S2, p, 0, 0, 1, dt);
        p.yaw += wrap2(Math.atan2(-dx, -dz) - p.yaw) * Math.min(1, 10 * dt);
      }
      a.shoot -= dt;
      if (a.shoot <= 0 && d < 28) {
        a.shoot = a.soldier ? 0.5 : 0.85;
        if (p.person) p.person.play("shoot", { fire: true });
        const ang = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.2, s = 32;
        proj.fire({ x: p.x, y: 1.2, z: p.z, vx: Math.sin(ang) * s, vz: Math.cos(ang) * s, dmg: a.soldier ? 6 : 4, kind: "bullet", owner: p, team: "law", life: d / s + 0.2 });
      }
    }
    function roadblock() {
      const tgt = S2.player.target(), sp = Math.hypot(tgt.vx, tgt.vz);
      if (sp < 6) return;
      const fx = tgt.vx / sp, fz = tgt.vz / sp, px = tgt.x + fx * 75, pz = tgt.z + fz * 75;
      const r = S2.world.roadSpawn(px, pz, 0, 12);
      if (!r) return;
      addSpikes(r.axis === "v" ? r.line * 64 : r.x - fx * 14, r.axis === "v" ? r.z - fz * 14 : r.line * 64, r.axis === "v" ? "v" : "h");
      for (let i = -1; i <= 1; i += 2) {
        const [dx, dz] = [r.axis === "v" ? 1 : 0, r.axis === "v" ? 0 : 1];
        const v = spawn("police_swat", { x: r.x + dx * i * 3.4 - dx * 0, z: r.z + dz * i * 3.4, yaw: r.axis === "v" ? Math.PI / 2 : 0 });
        if (v) {
          v.ai.block = true;
          v.ai.t = 0;
          v.x = (r.axis === "v" ? r.line * 64 : r.x) + dx * i * 3.4;
          v.z = (r.axis === "v" ? r.z : r.line * 64) + dz * i * 3.4;
        }
      }
    }
    return {
      proj,
      aliens,
      nearestDist() {
        const p = S2.player.pos();
        let m = 1e9;
        for (const v of S2.vehicles) if (v.team === "law" && !v.destroyed) m = Math.min(m, Math.hypot(v.x - p.x, v.z - p.z));
        return m;
      },
      update(dt, t) {
        const lv = S2.wanted.level;
        spawnT -= dt;
        if (lv > 0 && spawnT <= 0) {
          spawnT = 0.9 - lv * 0.06;
          const cap = Math.max(8, Math.round(S2.ctx.perf.tier.maxCars * 0.9));
          if (cops().filter((v) => !v.destroyed).length < cap) {
            const plan = PLAN[lv];
            for (let k = 0; k < 7; k++) if (countModel(MODELS[k]) < plan[k]) {
              spawn(MODELS[k]);
              break;
            }
          }
        }
        if (lv >= 3) {
          blockT -= dt;
          if (blockT <= 0) {
            blockT = 16;
            roadblock();
          }
        }
        for (const v of cops().slice()) {
          if (v.destroyed) {
            v.wreckT += dt;
            if (v.wreckT > 25 && Math.hypot(v.x - S2.player.pos().x, v.z - S2.player.pos().z) > 30) removeVehicle(S2, v);
            continue;
          }
          if (v.ai) {
            if (v.ai.role === "heli_police") {
              updateCop(v, dt);
              updateHeli(v, dt, t);
            } else updateCop(v, dt);
          }
        }
        for (const p of S2.peds.slice()) if (p.team === "law" && p.state === "walk") updateCopPed(p, dt);
        {
          const q = S2.player.target();
          stuckT = Math.hypot(q.vx, q.vz) < 2.5 ? stuckT + dt : 0;
        }
        aliens.update(dt, t);
        proj.update(dt);
        updateSpikes(dt);
      },
      spawnNow: spawn,
      clear() {
        for (const v of cops()) removeVehicle(S2, v);
        for (const p of S2.peds.slice()) if (p.team === "law") removePed(S2, p);
        proj.clear();
        aliens.clear();
        for (const k of spikes) S2.scene.remove(k.m);
        spikes.length = 0;
        blockT = 12;
        spawnT = 0;
      }
    };
  }
  var wrap2, PLAN, MODELS;
  var init_police = __esm({
    "games/arcade/police/index.js"() {
      init_vehicle2();
      init_ped();
      init_proj();
      init_aliens();
      init_voxel();
      wrap2 = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      PLAN = [
        [0, 0, 0, 0, 0, 0, 0],
        [2, 0, 0, 0, 0, 0, 0],
        // 1 : deux petites patrouilles
        [3, 1, 0, 0, 0, 0, 0],
        // 2 : renforts
        [2, 0, 2, 0, 0, 0, 0],
        // 3 : SWAT
        [1, 2, 1, 2, 0, 0, 1],
        // 4 : BRI (intercepteurs, blindés, premier hélico)
        [0, 1, 1, 1, 2, 1, 2],
        // 5 : l'armée
        [0, 0, 1, 1, 3, 2, 3]
        // 6 : toute l'armée
      ];
      MODELS = ["police_patrol", "police_interceptor", "police_swat", "blinde", "camion_militaire", "char", "heli_police"];
    }
  });

  // games/arcade/wanted/index.js
  function createWanted(S2) {
    const w = {
      heat: 0,
      level: 0,
      max: 0,
      sinceCrime: 99,
      seen: false,
      add(n, why) {
        if (S2.mode !== "play" || n <= 0) return;
        w.heat = Math.min(LEVELS[6] + 40, w.heat + n);
        w.sinceCrime = 0;
        S2.events.emit("arcade:crime", { amount: n, why });
        w.refresh();
      },
      refresh() {
        let l = 0;
        while (l < 6 && w.heat >= LEVELS[l + 1]) l++;
        if (l !== w.level) {
          const up = l > w.level;
          w.level = l;
          w.max = Math.max(w.max, l);
          S2.events.emit("arcade:wanted", { level: l, up });
          if (up && l > 0) S2.ctx.ui.toast ? S2.ctx.ui.toast(["", "Recherch\xE9 !", "La police s'\xE9nerve !", "Barrages et fourgons !", "Les h\xE9licopt\xE8res arrivent !", "Blind\xE9s en approche !", "L'ARM\xC9E EST L\xC0 !"][l], { kind: l > 3 ? "bad" : "info" }) : 0;
        }
      },
      update(dt) {
        w.sinceCrime += dt;
        const floorLv = S2.run.time > 200 ? 2 : S2.run.time > 60 ? 1 : 0;
        if (floorLv && w.heat < LEVELS[floorLv] + 1) {
          w.heat = LEVELS[floorLv] + 1;
          w.refresh();
        }
        if (w.heat <= 0) return;
        const perk = S2.perk.heatDecay || 1;
        const dist = S2.police.nearestDist(), far = dist > 60;
        if (w.sinceCrime > (far ? 3 : 6)) {
          const near = dist < 34;
          w.heat = Math.max(floorLv ? LEVELS[floorLv] + 1 : 0, w.heat - dt * (near ? 1.5 : far ? 16 + w.level * 2.5 : 6 + w.level * 1.5) * perk);
          w.refresh();
        }
      },
      clear() {
        w.heat = 0;
        w.level = 0;
        w.sinceCrime = 99;
        S2.events.emit("arcade:wanted", { level: 0, up: false });
      }
    };
    return w;
  }
  var LEVELS;
  var init_wanted = __esm({
    "games/arcade/wanted/index.js"() {
      LEVELS = [0, 16, 55, 110, 190, 300, 450];
    }
  });

  // common/stunts/config.js
  function deepMerge(a, b) {
    const out = Array.isArray(a) ? a.slice() : { ...a };
    if (!isObj(b)) return out;
    for (const k of Object.keys(b)) out[k] = isObj(b[k]) && isObj(out[k]) ? deepMerge(out[k], b[k]) : Array.isArray(b[k]) ? b[k].slice() : b[k];
    return out;
  }
  function resolveConfig(input) {
    let name = "libre", over = null;
    if (typeof input === "string") name = input;
    else if (isObj(input)) {
      name = input.preset || input.game || "libre";
      over = input;
    }
    if (!STUNT_PRESETS[name]) throw new Error(`stunts : pr\xE9r\xE9glage inconnu \xAB ${name} \xBB (libre, goofy, arcade)`);
    let cfg = deepMerge(deepMerge(BASE, STUNT_PRESETS[name]), over);
    cfg.preset = name;
    delete cfg.game;
    return cfg;
  }
  var BASE, STUNT_PRESETS, isObj;
  var init_config = __esm({
    "common/stunts/config.js"() {
      BASE = {
        // Un saut est « confirmé » après `confirmTime` s en l'air (une bosse ne compte pas) ; il rapporte s'il atteint `minAirTime` ET `minDistance`.
        // Anti-bourrinage : un saut qui suit un autre de moins de `farmWindow` s rapporte ×`farmDecay` de plus à chaque fois (plancher `farmFloor`).
        jump: { confirmTime: 0.18, minAirTime: 0.7, minDistance: 6, farmWindow: 3, farmDecay: 0.7, farmFloor: 0.25 },
        // Tricks : angles cumulés depuis le décollage. `tolerance` = ce qu'il manque pour valider un tour (rad). Points par tour (vrille : par demi-tour).
        tricks: {
          enabled: true,
          tolerance: { flip: 0.6, roll: 0.6, spin: 0.4 },
          points: { barrelRoll: 200, backflip: 260, frontflip: 260, spin: 120, twoWheels: 100, perfectLanding: 30 },
          comboStep: 0.35,
          // +35 % par type de trick différent dans le même saut
          repeatStep: 0.15
          // le 2e tour du même trick vaut +15 %, le 3e +30 %…
        },
        // Réception (degrés) : au-delà de `bailTilt` d'inclinaison, c'est raté (sur le toit, sur le nez) ; les points de tricks sont réduits à `bailKeep`.
        // Deux roues : inclinaison latérale entre twoWheelsMin et twoWheelsMax tenue `twoWheelsHold` s à plus de `twoWheelsMinSpeed` m/s.
        // bailTilt / perfectTilt / perfectImpact : Libre les relève à l'exécution avec les amortisseurs (games/libre/drive/car.js) : ne pas changer ces trois valeurs de base de Libre.
        landing: { bailTilt: 80, bailKeep: 0.1, perfectTilt: 10, perfectImpact: 8, twoWheelsMin: 30, twoWheelsMax: 80, twoWheelsHold: 0.6, twoWheelsMinSpeed: 10, twoWheelsRearm: 15 },
        // Distance : 'auto' = seulement la route si le monde sait donner la surface (world.surface), sinon tout le sol. 'road' | 'all' pour forcer.
        // `step` = un événement `distance` tous les N mètres de route. `capPerMinute` = plafond d'argent de route par minute (0 = aucun).
        distance: { mode: "auto", surfaces: ["road"], step: 25, countReverse: false, capPerMinute: 0, sampleEvery: 0.1 },
        // Valeurs de base = Libre, calées sur ce que le jeu fait déjà (docs/requests/5-9) : 1 $ tous les 30 m de route, ≈ 0,6 $ par mètre de saut, saut compté au-delà de 0,7 s.
        money: { roadPerMeter: 1 / 30, jumpPerMeter: 0.4, jumpExponent: 1.1, airPerSecond: 0, heightPerMeter: 0, trickPerPoint: 0.1, multiplier: 1 },
        // Aide de pilotage en l'air (air.js) : vitesses de rotation maximales (rad/s), réactivité, maintien après réception.
        // Libre = voiture lourde : rotation lente à s'établir (response 7). Il faut ≈ 1,7 s en l'air pour un salto, 1,6 s pour un tonneau, 1,1 s pour une vrille 180°.
        air: { enabled: true, steerDeadzone: 0.4, pitchRate: 3.6, rollRate: 4, yawRate: 3, response: 7, holdTwoWheels: 1, bailHold: 0.6, recover: 0.35 },
        // Affichage : durées en secondes de jeu (pas de minuteur réel : le HUD se fige en pause). `tiers` = étiquettes selon la longueur du saut.
        hud: { holdTime: 2.8, trickTime: 2.2, countTime: 0.6, estimate: true, unit: "m", tiers: [{ min: 40, label: "Grand saut", rarity: "rare" }, { min: 80, label: "Saut \xE9norme", rarity: "epic" }, { min: 140, label: "Saut l\xE9gendaire", rarity: "legendary" }] },
        ignoreFlying: true
        // vol de Goofy, hélicoptère, épave : ni saut ni distance
      };
      STUNT_PRESETS = {
        // Libre : balade, récompenses modestes (l'argent sert à améliorer la voiture), cascades « réalistes » (rotations plus lentes).
        libre: {},
        // Goofy : généreux et permissif (n'importe quoi permis), la progression repose dessus.
        goofy: {
          jump: { minAirTime: 0.45, minDistance: 5, farmWindow: 2.5, farmDecay: 0.8 },
          // fun : les tours se valident un peu avant la fin, les points et les enchaînements sont généreux, on pardonne presque tout.
          tricks: { tolerance: { flip: 0.95, roll: 0.95, spin: 0.8 }, points: { barrelRoll: 250, backflip: 300, frontflip: 300, spin: 150, twoWheels: 120, perfectLanding: 40 }, comboStep: 0.75, repeatStep: 0.5 },
          landing: { bailTilt: 100, bailKeep: 0.6, perfectTilt: 14, perfectImpact: 12, twoWheelsMin: 25, twoWheelsMax: 88, twoWheelsHold: 0.35, twoWheelsMinSpeed: 6 },
          distance: { step: 20 },
          money: { roadPerMeter: 0.08, jumpPerMeter: 2.4, jumpExponent: 1.2, airPerSecond: 14, heightPerMeter: 3, trickPerPoint: 0.9 },
          // ≈ 0,8 s en l'air pour un salto : une rampe moyenne suffit.
          air: { steerDeadzone: 0.3, pitchRate: 7.5, rollRate: 8.5, yawRate: 6.5, response: 14, holdTwoWheels: 1.3, bailHold: 0.3, recover: 0.2 }
        },
        // Arcade : peu d'argent facile (retour de Noé : « trop facile de gagner de l'argent »), les tremplins rapportent « un peu ».
        arcade: {
          jump: { minAirTime: 0.5, minDistance: 10, farmWindow: 3, farmDecay: 0.55 },
          landing: { bailKeep: 0 },
          distance: { step: 30, capPerMinute: 60 },
          money: { roadPerMeter: 0.012, jumpPerMeter: 0.8, jumpExponent: 1.05, airPerSecond: 2, heightPerMeter: 1, trickPerPoint: 0.25 },
          tricks: { tolerance: { flip: 0.75, roll: 0.75, spin: 0.5 }, points: { barrelRoll: 250, backflip: 300, frontflip: 300, spin: 150, twoWheels: 120, perfectLanding: 40 }, comboStep: 0.5, repeatStep: 0.25 },
          air: { steerDeadzone: 0.35, pitchRate: 5, rollRate: 5.5, yawRate: 4, response: 9, holdTwoWheels: 0.9, bailHold: 0.45, recover: 0.28 }
        }
      };
      isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
    }
  });

  // common/stunts/quat.js
  function copy(a, out) {
    out.x = a.x;
    out.y = a.y;
    out.z = a.z;
    out.w = a.w;
    return out;
  }
  function fromEulerXYZ(ex, ey, ez, out) {
    const c1 = Math.cos(ex / 2), c2 = Math.cos(ey / 2), c3 = Math.cos(ez / 2);
    const s1 = Math.sin(ex / 2), s2 = Math.sin(ey / 2), s3 = Math.sin(ez / 2);
    out.x = s1 * c2 * c3 + c1 * s2 * s3;
    out.y = c1 * s2 * c3 - s1 * c2 * s3;
    out.z = c1 * c2 * s3 + s1 * s2 * c3;
    out.w = c1 * c2 * c3 - s1 * s2 * s3;
    return out;
  }
  function fromRotVec(vx, vy, vz, out) {
    const a = Math.hypot(vx, vy, vz);
    if (a < 1e-12) {
      out.x = out.y = out.z = 0;
      out.w = 1;
      return out;
    }
    const k = Math.sin(a / 2) / a;
    out.x = vx * k;
    out.y = vy * k;
    out.z = vz * k;
    out.w = Math.cos(a / 2);
    return out;
  }
  function mul(a, b, out) {
    const x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y;
    const y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x;
    const z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w;
    const w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z;
    out.x = x;
    out.y = y;
    out.z = z;
    out.w = w;
    return out;
  }
  function delta(a, b, out) {
    const x = a.w * b.x - a.x * b.w - a.y * b.z + a.z * b.y;
    const y = a.w * b.y + a.x * b.z - a.y * b.w - a.z * b.x;
    const z = a.w * b.z - a.x * b.y + a.y * b.x - a.z * b.w;
    const w = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
    out.x = x;
    out.y = y;
    out.z = z;
    out.w = w;
    return out;
  }
  function toRotVec(q, out) {
    const s = q.w < 0 ? -1 : 1;
    const x = q.x * s, y = q.y * s, z = q.z * s, w = q.w * s;
    const n = Math.hypot(x, y, z);
    if (n < 1e-12) {
      out.x = out.y = out.z = 0;
      return out;
    }
    const k = 2 * Math.atan2(n, w) / n;
    out.x = x * k;
    out.y = y * k;
    out.z = z * k;
    return out;
  }
  function axes(q, out) {
    out.upY = 1 - 2 * (q.x * q.x + q.z * q.z);
    out.rightY = 2 * (q.x * q.y + q.w * q.z);
    out.fwdY = 2 * (q.w * q.x - q.y * q.z);
    return out;
  }
  function normalize(q) {
    const n = Math.hypot(q.x, q.y, q.z, q.w) || 1;
    q.x /= n;
    q.y /= n;
    q.z /= n;
    q.w /= n;
    return q;
  }
  function easeToIdentity(q, t) {
    if (q.w < 0) {
      q.x = -q.x;
      q.y = -q.y;
      q.z = -q.z;
      q.w = -q.w;
    }
    q.x *= 1 - t;
    q.y *= 1 - t;
    q.z *= 1 - t;
    q.w = q.w * (1 - t) + t;
    return normalize(q);
  }
  var identity;
  var init_quat = __esm({
    "common/stunts/quat.js"() {
      identity = () => ({ x: 0, y: 0, z: 0, w: 1 });
    }
  });

  // common/stunts/money.js
  function jumpRewardRaw(cfg, distance, airTime, height) {
    const m = cfg.money;
    return Math.pow(Math.max(0, distance), m.jumpExponent) * m.jumpPerMeter + Math.max(0, airTime) * m.airPerSecond + Math.max(0, height) * m.heightPerMeter;
  }
  function trickReward(cfg, points, comboMult = 1) {
    return Math.max(0, points) * comboMult * cfg.money.trickPerPoint;
  }
  function roadReward(cfg, meters) {
    return Math.max(0, meters) * cfg.money.roadPerMeter;
  }
  function comboMultiplier(cfg, distinctTypes) {
    return distinctTypes > 1 ? 1 + cfg.tricks.comboStep * (distinctTypes - 1) : 1;
  }
  var init_money2 = __esm({
    "common/stunts/money.js"() {
    }
  });

  // common/stunts/tracker.js
  function createStuntTracker(vehicle, opts = {}) {
    if (!vehicle || !vehicle.state) throw new Error("createStuntTracker : il faut un v\xE9hicule avec .state");
    const cfg = resolveConfig(opts.config);
    const bus = opts.events && typeof opts.events.emit === "function" ? opts.events : null;
    const groundFn = () => opts.groundAt || vehicle.world && vehicle.world.groundAt || null;
    const surfaceFn = () => opts.surfaceAt || (vehicle.world && vehicle.world.surface ? (x, z) => vehicle.world.surface(x, z) : null);
    const listeners = {}, observers = /* @__PURE__ */ new Set();
    const on = (name, fn) => {
      (listeners[name] = listeners[name] || /* @__PURE__ */ new Set()).add(fn);
      return () => off(name, fn);
    };
    const off = (name, fn) => {
      listeners[name] && listeners[name].delete(fn);
    };
    function emit(name, payload) {
      const set = listeners[name];
      if (set) for (const fn of [...set]) {
        try {
          fn(payload);
        } catch (e) {
          reportError2(e);
        }
      }
      if (bus) bus.emit("stunts:" + name, payload);
    }
    function reportError2(e) {
      if (typeof globalThis.reportError === "function") globalThis.reportError(e);
      else setTimeout(() => {
        throw e;
      });
    }
    let paidStep = 0, lastJump = null;
    let enabled = true, clock = 0, mult = 1, prev = null, wasGrounded = null, air = null, lastLand = -1e9, chain = 0;
    let pendRoad = 0, roadFrac = 0, surfT = 0, surfOk = true, capT0 = 0, capSpent = 0;
    const tw = { armed: true, t: 0 };
    const stats = {
      jumps: 0,
      bails: 0,
      bestJump: 0,
      bestAirTime: 0,
      bestHeight: 0,
      bestTrickScore: 0,
      tricks: 0,
      trickPoints: 0,
      distanceRoad: 0,
      distanceAll: 0,
      money: { jump: 0, trick: 0, distance: 0, total: 0 }
    };
    const q = identity(), qPrev = identity(), dq = identity(), rv = { x: 0, y: 0, z: 0 }, ax = { upY: 1, rightY: 0, fwdY: 0 };
    const snap = { airborne: false, confirmed: false, airTime: 0, distance: 0, height: 0, maxHeight: 0, tilt: 0, estimate: 0, trickPoints: 0, combo: 0, comboMult: 1, farm: 1, rotation: { pitch: 0, roll: 0, yaw: 0 }, dt: 0, clock: 0 };
    function readAttitude(out) {
      const g = vehicle.group, gq = g && g.quaternion;
      if (gq && typeof gq.x === "number") return copy(gq, out);
      const s = vehicle.state;
      return fromEulerXYZ(s.pitch || 0, s.yaw || 0, s.roll || 0, out);
    }
    function isGrounded(s) {
      if (typeof s.onGround === "boolean") return s.onGround;
      const G4 = groundFn();
      return G4 ? s.y - G4(s.x, s.z) < 0.15 : true;
    }
    function heightAbove(s) {
      if (typeof s.alt === "number") return Math.max(0, s.alt);
      const G4 = groundFn();
      return G4 ? Math.max(0, s.y - G4(s.x, s.z)) : 0;
    }
    const scale = () => cfg.money.multiplier * mult;
    function pay(amount, source, extra) {
      amount = Math.round(amount);
      if (amount <= 0) return 0;
      stats.money[source] = (stats.money[source] || 0) + amount;
      stats.money.total += amount;
      paidStep += amount;
      emit("money", Object.assign({ amount, source, total: stats.money.total }, extra));
      return amount;
    }
    function onRoadNow(dt, s) {
      const fn = surfaceFn(), mode = cfg.distance.mode === "auto" ? fn ? "road" : "all" : cfg.distance.mode;
      if (mode === "all" || !fn) return true;
      surfT -= dt;
      if (surfT <= 0) {
        surfT = cfg.distance.sampleEvery;
        surfOk = cfg.distance.surfaces.includes(fn(s.x, s.z));
      }
      return surfOk;
    }
    function flushDistance() {
      if (pendRoad <= 0) return;
      const delta2 = pendRoad;
      pendRoad = 0;
      roadFrac += roadReward(cfg, delta2) * scale();
      let money2 = Math.floor(roadFrac);
      roadFrac -= money2;
      const cap = cfg.distance.capPerMinute;
      if (cap > 0) {
        if (clock - capT0 >= 60) {
          capT0 = clock;
          capSpent = 0;
        }
        money2 = Math.max(0, Math.min(money2, cap - capSpent));
        capSpent += money2;
      }
      emit("distance", { delta: delta2, road: stats.distanceRoad, all: stats.distanceAll, money: money2 });
      pay(money2, "distance", { delta: delta2 });
    }
    function addTrick(type, count, dir, points, pending2) {
      const prevT = air.tricks[type];
      const t = air.tricks[type] = { type, count, dir, points: (prevT ? prevT.points : 0) + points };
      t.degrees = type === "spin" ? count * 180 : count * 360;
      t.name = LABELS[type];
      t.label = type === "spin" ? `${LABELS[type]} ${t.degrees}\xB0` : count > 1 ? `${LABELS[type]} \xD7${count}` : LABELS[type];
      stats.tricks++;
      air.raw += points;
      const distinct = air.combo = ROTATION_TRICKS.filter((k) => air.tricks[k]).length;
      emit("trick", { type, name: t.name, label: t.label, count, degrees: t.degrees, dir, points, total: t.points, combo: distinct, pending: pending2 });
    }
    function bump(type, value, unit, tol, dir) {
      const n = Math.floor((value + tol) / unit);
      while (air.counts[type] < n) {
        const k = ++air.counts[type];
        addTrick(type, k, dir, Math.round(cfg.tricks.points[type] * (1 + cfg.tricks.repeatStep * (k - 1))), true);
      }
    }
    function checkTricks() {
      const a = air.acc, tol = cfg.tricks.tolerance;
      bump("barrelRoll", Math.abs(a.z), TAU, tol.roll, a.z > 0 ? "left" : "right");
      if (a.x >= 0) bump("backflip", a.x, TAU, tol.flip, "back");
      else bump("frontflip", -a.x, TAU, tol.flip, "front");
      bump("spin", Math.abs(a.y), Math.PI, tol.spin, a.y > 0 ? "left" : "right");
    }
    function twoWheelsStep(dt, s) {
      const L2 = cfg.landing, lean = Math.abs(Math.asin(clamp9(ax.rightY, -1, 1))) * DEG;
      const sp = Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0);
      const ok = lean >= L2.twoWheelsMin && lean <= L2.twoWheelsMax && ax.upY > 0.1 && sp >= L2.twoWheelsMinSpeed;
      if (ok && tw.armed) {
        tw.t += dt;
        if (tw.t >= L2.twoWheelsHold) {
          tw.armed = false;
          const points = cfg.tricks.points.twoWheels, money2 = Math.round(trickReward(cfg, points, 1) * scale());
          stats.tricks++;
          stats.trickPoints += points;
          emit("trick", { type: "twoWheels", name: LABELS.twoWheels, label: LABELS.twoWheels, count: 1, degrees: Math.round(lean), dir: ax.rightY > 0 ? "right" : "left", points, total: points, combo: 1, pending: false, landing: clock - lastLand < 1.5, money: money2 });
          pay(money2, "trick", { type: "twoWheels" });
        }
      } else if (!ok) {
        tw.t = 0;
        if (lean < L2.twoWheelsRearm) tw.armed = true;
      }
    }
    function takeoff(s) {
      copy(q, qPrev);
      const J = cfg.jump, chainNow = clock - lastLand < J.farmWindow ? chain + 1 : 0;
      air = { chain: chainNow, farm: Math.max(J.farmFloor, Math.pow(J.farmDecay, chainNow)), raw: 0, combo: 0, t: 0, clock0: clock, x0: s.x, z0: s.z, y0: s.y, maxAlt: 0, lastVy: s.vy || 0, confirmed: false, acc: { x: 0, y: 0, z: 0 }, counts: { barrelRoll: 0, backflip: 0, frontflip: 0, spin: 0 }, tricks: {} };
    }
    function airStep(dt, s) {
      air.t += dt;
      const alt = heightAbove(s);
      if (alt > air.maxAlt) air.maxAlt = alt;
      delta(qPrev, q, dq);
      toRotVec(dq, rv);
      air.acc.x += rv.x;
      air.acc.y += rv.y;
      air.acc.z += rv.z;
      if (cfg.tricks.enabled) checkTricks();
      air.lastVy = s.vy || 0;
      if (!air.confirmed && air.t >= cfg.jump.confirmTime) {
        air.confirmed = true;
        emit("jump", { x: air.x0, z: air.z0, y: air.y0, speed: Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0), vy: s.vy || 0 });
      }
    }
    function land(s) {
      const a = air;
      air = null;
      if (!a.confirmed) return;
      const J = cfg.jump, L2 = cfg.landing;
      const distance = Math.hypot(s.x - a.x0, s.z - a.z0), impact = Math.max(0, -a.lastVy);
      const tilt = Math.acos(clamp9(ax.upY, -1, 1)) * DEG, bail = tilt > L2.bailTilt;
      const counted = distance >= J.minDistance && a.t >= J.minAirTime;
      if (cfg.tricks.enabled && !bail && counted && tilt <= L2.perfectTilt && impact <= L2.perfectImpact) {
        air = a;
        addTrick("perfectLanding", 1, null, cfg.tricks.points.perfectLanding, false);
        air = null;
      }
      const list = Object.keys(a.tricks).map((k) => ({ type: k, name: a.tricks[k].name, label: a.tricks[k].label, count: a.tricks[k].count, degrees: a.tricks[k].degrees, dir: a.tricks[k].dir, points: a.tricks[k].points }));
      const rawPoints = list.reduce((n, t) => n + t.points, 0);
      const combo = ROTATION_TRICKS.filter((k) => a.tricks[k]).length, comboMult = comboMultiplier(cfg, combo);
      const trickPoints = Math.round(rawPoints * (bail ? L2.bailKeep : 1));
      chain = a.chain;
      const farm = a.farm;
      const jumpMoney = counted ? Math.round(jumpRewardRaw(cfg, distance, a.t, a.maxAlt) * farm * scale()) : 0;
      const trickMoney = Math.round(trickReward(cfg, trickPoints, comboMult) * scale());
      const money2 = jumpMoney + trickMoney;
      const record = { distance: counted && distance > stats.bestJump, airTime: counted && a.t > stats.bestAirTime, height: counted && a.maxAlt > stats.bestHeight, trickScore: trickPoints > stats.bestTrickScore };
      stats.jumps++;
      if (bail) stats.bails++;
      stats.trickPoints += trickPoints;
      if (counted) {
        stats.bestJump = Math.max(stats.bestJump, distance);
        stats.bestAirTime = Math.max(stats.bestAirTime, a.t);
        stats.bestHeight = Math.max(stats.bestHeight, a.maxAlt);
      }
      stats.bestTrickScore = Math.max(stats.bestTrickScore, trickPoints);
      lastLand = clock;
      tw.t = 0;
      lastJump = { x: s.x, z: s.z, from: { x: a.x0, z: a.z0 }, distance, airTime: a.t, height: a.maxAlt, impact, tilt, clean: !bail, bail, perfect: !!a.tricks.perfectLanding, counted, tricks: list, trickPoints, combo, comboMult, farm, jumpMoney, trickMoney, money: money2, record };
      emit("land", lastJump);
      pay(jumpMoney, "jump", { distance });
      pay(trickMoney, "trick", { tricks: list.length });
    }
    function cancelAir() {
      air = null;
    }
    function notify() {
      snap.airborne = !!air;
      snap.confirmed = !!(air && air.confirmed);
      if (air) {
        const s = vehicle.state;
        snap.airTime = air.t;
        snap.distance = Math.hypot(s.x - air.x0, s.z - air.z0);
        snap.height = heightAbove(s);
        snap.maxHeight = air.maxAlt;
        snap.rotation.pitch = air.acc.x * DEG;
        snap.rotation.roll = air.acc.z * DEG;
        snap.rotation.yaw = air.acc.y * DEG;
        const J = cfg.jump, counted = snap.distance >= J.minDistance && air.t >= J.minAirTime;
        snap.combo = air.combo;
        snap.comboMult = comboMultiplier(cfg, air.combo);
        snap.trickPoints = air.raw;
        snap.farm = air.farm;
        snap.estimate = Math.round((counted ? jumpRewardRaw(cfg, snap.distance, air.t, air.maxAlt) * air.farm : 0) * scale() + trickReward(cfg, air.raw, snap.comboMult) * scale());
      } else {
        snap.estimate = 0;
        snap.trickPoints = 0;
        snap.combo = 0;
        snap.comboMult = 1;
        snap.farm = 1;
        snap.airTime = 0;
        snap.height = 0;
        snap.rotation.pitch = snap.rotation.roll = snap.rotation.yaw = 0;
      }
      snap.tilt = Math.acos(clamp9(ax.upY, -1, 1)) * DEG;
      for (const fn of observers) fn(snap);
    }
    function update(dt) {
      paidStep = 0;
      clock += dt;
      snap.dt = dt;
      snap.clock = clock;
      const s = vehicle.state;
      if (!enabled || !s) {
        prev = null;
        wasGrounded = null;
        cancelAir();
        notify();
        return 0;
      }
      const suspended = cfg.ignoreFlying && (s.flying || vehicle.kind === "heli") || vehicle.destroyed;
      readAttitude(q);
      axes(q, ax);
      if (suspended) {
        cancelAir();
        wasGrounded = true;
        prev = { x: s.x, z: s.z };
        copy(q, qPrev);
        notify();
        return 0;
      }
      let moved = 0;
      if (prev) {
        moved = Math.hypot(s.x - prev.x, s.z - prev.z);
        const vh = Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0);
        if (moved > 8 + vh * Math.max(dt, 1 / 60) * 4) {
          cancelAir();
          moved = 0;
          wasGrounded = null;
        }
      }
      prev = prev || { x: s.x, z: s.z };
      prev.x = s.x;
      prev.z = s.z;
      const grounded = isGrounded(s);
      if (wasGrounded === null) {
        wasGrounded = grounded;
        copy(q, qPrev);
      }
      if (grounded) {
        if (wasGrounded && moved > 0 && (cfg.distance.countReverse || s.speed === void 0 || s.speed > -0.3)) {
          stats.distanceAll += moved;
          if (onRoadNow(dt, s)) {
            stats.distanceRoad += moved;
            pendRoad += moved;
            if (pendRoad >= cfg.distance.step) flushDistance();
          }
        }
        if (cfg.tricks.enabled) twoWheelsStep(dt, s);
      }
      if (wasGrounded && !grounded) takeoff(s);
      if (air) {
        airStep(dt, s);
        if (grounded) land(s);
      }
      wasGrounded = grounded;
      copy(q, qPrev);
      notify();
      return paidStep;
    }
    function rebase(dx, dz) {
      if (prev) {
        prev.x -= dx;
        prev.z -= dz;
      }
      if (air) {
        air.x0 -= dx;
        air.z0 -= dz;
      }
    }
    const offRebase = bus && bus.on ? bus.on("world:rebase", (p) => p && rebase(p.dx, p.dz)) : null;
    return {
      on,
      off,
      update,
      rebase,
      config: cfg,
      stats,
      /** Instantané de l'état en cours (même objet à chaque appel). */
      get state() {
        return snap;
      },
      get airborne() {
        return !!air;
      },
      /** Charge utile du dernier événement `land` (null avant le premier saut) : { distance, airTime, tricks, money… }. */
      get lastJump() {
        return lastJump;
      },
      /** Appelle fn(instantané) à la fin de chaque update (c'est ce qu'utilise le HUD). Renvoie la fonction qui arrête l'abonnement. */
      observe(fn) {
        observers.add(fn);
        return () => observers.delete(fn);
      },
      /** Active/désactive le suivi (désactivé : rien n'est compté, un saut en cours est abandonné). */
      setEnabled(on2) {
        enabled = !!on2;
        if (!enabled) {
          cancelAir();
          prev = null;
          wasGrounded = null;
        }
      },
      /** Multiplicateur d'argent à l'exécution (boutique, niveau, bonus…), en plus de config.money.multiplier. */
      setMultiplier(m) {
        mult = Math.max(0, Number(m) || 0);
      },
      /** Paie tout de suite la distance de route déjà parcourue mais pas encore versée (sinon elle l'est tous les `step` mètres). */
      flushDistance,
      /** Après une téléportation voulue (respawn) : abandonne le saut en cours et la distance en attente, sans payer. */
      reset() {
        cancelAir();
        prev = null;
        wasGrounded = null;
        pendRoad = 0;
        roadFrac = 0;
        tw.t = 0;
        tw.armed = true;
        lastLand = -1e9;
        chain = 0;
      },
      dispose() {
        if (offRebase) offRebase();
        observers.clear();
        for (const k in listeners) listeners[k].clear();
        air = null;
      }
    };
  }
  var TAU, DEG, clamp9, LABELS, ROTATION_TRICKS;
  var init_tracker = __esm({
    "common/stunts/tracker.js"() {
      init_config();
      init_quat();
      init_money2();
      TAU = Math.PI * 2;
      DEG = 180 / Math.PI;
      clamp9 = (v, a, b) => Math.max(a, Math.min(b, v));
      LABELS = { barrelRoll: "Tonneau", backflip: "Saut en arri\xE8re", frontflip: "Saut en avant", spin: "Vrille", twoWheels: "Deux roues", perfectLanding: "Atterrissage parfait" };
      ROTATION_TRICKS = ["barrelRoll", "backflip", "frontflip", "spin"];
    }
  });

  // common/stunts/air.js
  function createAirControl(vehicle, opts = {}) {
    const cfg = resolveConfig(opts.config), A = cfg.air, L2 = cfg.landing;
    let enabled = A.enabled, phase = "ground", timer = 0, hold = 0;
    const tilt = identity(), dq = identity(), base2 = identity(), comp = identity(), ax = { upY: 1, rightY: 0, fwdY: 0 };
    const w = { x: 0, y: 0, z: 0 };
    const apply = (g) => {
      copy(g.quaternion, base2);
      mul(base2, tilt, comp);
      g.quaternion.set(comp.x, comp.y, comp.z, comp.w);
    };
    const isIdentity = () => Math.abs(tilt.w) > 0.99999;
    function update(dt, controls = {}) {
      const g = vehicle.group, s = vehicle.state;
      if (!g || !g.quaternion || !s) return;
      const suspended = s.flying || vehicle.kind === "heli" || vehicle.destroyed;
      const air = !s.onGround && !suspended;
      if (air && enabled) {
        if (phase !== "air") {
          phase = "air";
          copy(identity(), tilt);
          w.x = w.y = w.z = 0;
        }
        let pitch, roll, yaw;
        const T3 = controls.trick;
        if (T3) {
          pitch = clamp10(T3.pitch || 0, -1, 1);
          roll = clamp10(T3.roll || 0, -1, 1);
          yaw = clamp10(T3.yaw || 0, -1, 1);
        } else {
          const spin = !!controls.handbrake, thr = controls.throttle || 0, st = Math.abs(controls.steer || 0) < A.steerDeadzone ? 0 : clamp10(controls.steer, -1, 1);
          pitch = thr < -0.5 || (controls.brake || 0) > 0.5 ? 1 : spin && thr > 0.5 ? -1 : 0;
          roll = spin ? 0 : st;
          yaw = spin ? st : 0;
        }
        const tx = pitch * A.pitchRate, ty = -yaw * A.yawRate, tz = -roll * A.rollRate;
        const k = Math.min(1, A.response * dt);
        w.x += (tx - w.x) * k;
        w.y += (ty - w.y) * k;
        w.z += (tz - w.z) * k;
        fromRotVec(w.x * dt, w.y * dt, w.z * dt, dq);
        mul(tilt, dq, tilt);
        normalize(tilt);
        apply(g);
        return;
      }
      if (phase === "air") {
        phase = "landed";
        timer = 0;
        w.x = w.y = w.z = 0;
        apply(g);
        axes(g.quaternion, ax);
        const tiltDeg = Math.acos(clamp10(ax.upY, -1, 1)) * DEG2, lean = Math.abs(Math.asin(clamp10(ax.rightY, -1, 1))) * DEG2;
        hold = tiltDeg > L2.bailTilt ? A.bailHold : lean >= L2.twoWheelsMin && lean <= L2.twoWheelsMax && ax.upY > 0.1 ? A.holdTwoWheels : 0;
        return;
      }
      if (phase === "landed") {
        timer += dt;
        if (timer > hold) easeToIdentity(tilt, Math.min(1, dt / Math.max(0.016, A.recover) * 3));
        if (isIdentity()) {
          copy(identity(), tilt);
          phase = "ground";
        } else apply(g);
        return;
      }
      if (!isIdentity()) {
        copy(identity(), tilt);
      }
    }
    const out = {};
    function filter(controls = {}) {
      const s = vehicle.state;
      if (!enabled || !s || s.onGround || s.flying || vehicle.kind === "heli") return controls;
      return Object.assign(out, controls, { throttle: 0, brake: 0, steer: 0, handbrake: false });
    }
    return {
      update,
      filter,
      /** Active/désactive l'aide (désactivée : la caisse ne tourne plus qu'avec la physique du module véhicules). */
      setEnabled(on) {
        enabled = !!on;
        if (!enabled) {
          copy(identity(), tilt);
          phase = "ground";
        }
      },
      /** Après une téléportation ou une réparation : remet la caisse droite. */
      reset() {
        copy(identity(), tilt);
        w.x = w.y = w.z = 0;
        phase = "ground";
      },
      get active() {
        return phase !== "ground";
      }
    };
  }
  var DEG2, clamp10;
  var init_air = __esm({
    "common/stunts/air.js"() {
      init_config();
      init_quat();
      DEG2 = 180 / Math.PI;
      clamp10 = (v, a, b) => Math.max(a, Math.min(b, v));
    }
  });

  // common/stunts/hud.js
  function ensureCss() {
    if (cssDone || typeof document === "undefined") return;
    cssDone = true;
    const href = new URL("./stunts.css", window.__RW_BASE + "common/stunts/hud.js").href;
    if (document.querySelector(`link[href="${href}"]`)) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    document.head.appendChild(l);
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function setText2(node, t) {
    t = String(t);
    if (node.textContent !== t) node.textContent = t;
  }
  function createStuntHud(ctx2, tracker, opts = {}) {
    ensureCss();
    const H2 = tracker.config.hud, unit = H2.unit || "m";
    const parent = opts.parent || document.getElementById("rw-ui") || document.body;
    const root2 = el("div", "rw-stunt");
    root2.dataset.state = "idle";
    root2.dataset.pos = opts.position || "corner";
    root2.hidden = true;
    root2.setAttribute("aria-live", "off");
    const tags = el("div", "rw-stunt__tags"), tagMain = el("span", "rw-tag rw-stunt__tag"), tagTier = el("span", "rw-tag"), tagNote = el("span", "rw-tag");
    tagMain.innerHTML = icon("jump") + "<span>Saut</span>";
    tagTier.hidden = tagNote.hidden = true;
    tags.append(tagMain, tagTier, tagNote);
    const distBox = el("div", "rw-stunt__dist rw-num"), distNum = document.createTextNode("0"), distUnit = el("small", null, unit);
    distBox.append(distNum, distUnit);
    const est = el("div", "rw-stunt__est rw-num"), gain = el("div", "rw-stunt__gain rw-num"), split = el("div", "rw-stunt__split");
    est.hidden = gain.hidden = split.hidden = true;
    const combo = el("div", "rw-stunt__combo rw-tag rw-tag--epic");
    combo.hidden = true;
    const K = Object.assign({ back: "S", front: "Espace+Z", roll: "Q/D", spin: "Espace+Q/D" }, opts.keys), hintMode = opts.hints === void 0 ? "learn" : opts.hints;
    const hint = el("div", "rw-stunt__hint", `${K.back} salto arri\xE8re
${K.front} salto avant
${K.roll} tonneau
${K.spin} vrille`);
    hint.hidden = true;
    const main = el("div", "rw-stunt__main");
    main.append(tags, distBox, est, gain, split, combo, hint);
    const feed = el("ul", "rw-stunt__feed");
    root2.append(main, feed);
    parent.appendChild(root2);
    let state = "idle", until = 0, clock = 0, jumpId = 0, best = 0, visible2 = true, lastDist = "", tierKey = "", noteKey = "", pops = 0;
    let countT0 = -1, countTarget = 0, comboKey = "", comboFlip = false;
    const items = [];
    const byKey = /* @__PURE__ */ new Map();
    function show(s) {
      if (state === s) return;
      state = s;
      root2.dataset.state = s;
      root2.hidden = !visible2 || s === "idle";
      if (s === "idle") {
        while (items.length) dropItem(0);
        countT0 = -1;
      }
    }
    function dropItem(i) {
      const it = items.splice(i, 1)[0];
      it.li.remove();
      byKey.delete(it.key);
    }
    function setTier(distance) {
      let t = null;
      for (const x of H2.tiers) if (distance >= x.min) t = x;
      const k = t ? t.label : "";
      if (k === tierKey) return;
      tierKey = k;
      tagTier.hidden = !t;
      if (t) {
        tagTier.className = "rw-tag rw-tag--" + t.rarity;
        tagTier.textContent = t.label;
      }
    }
    function setNote(kind, text) {
      const k = kind ? kind + text : "";
      if (k === noteKey) return;
      noteKey = k;
      tagNote.hidden = !kind;
      if (kind) {
        tagNote.className = "rw-tag rw-tag--" + kind;
        tagNote.textContent = text;
      }
    }
    function setDist(d) {
      const t = String(Math.max(0, Math.floor(d)));
      if (t !== lastDist) {
        lastDist = t;
        distNum.nodeValue = t;
      }
    }
    function setCombo(n, mult, pts, lost) {
      if (n < 2) {
        if (!combo.hidden) {
          combo.hidden = true;
          comboKey = "";
        }
        return;
      }
      const k = `${n}|${mult}|${pts}|${lost}`;
      if (k === comboKey) return;
      const up = comboKey && !lost && mult !== +comboKey.split("|")[1];
      comboKey = k;
      combo.hidden = false;
      combo.classList.toggle("is-lost", !!lost);
      combo.textContent = lost ? "Combo perdu" : `Combo \xD7${dec(mult)} \xB7 +${money(pts)} pts`;
      if (up) {
        comboFlip = !comboFlip;
        combo.style.animationName = comboFlip ? "rw-stunt-pop2" : "rw-pop";
      }
    }
    function pushTrick(e) {
      const key5 = e.type === "twoWheels" ? "tw" + ++pops : e.type + ":" + jumpId;
      let it = byKey.get(key5);
      if (!it) {
        const li = el("li", "rw-stunt__trick"), ic = el("span", "rw-stunt__ic"), b = el("b"), p = el("i");
        ic.innerHTML = icon(ICONS[e.type] || "star");
        li.append(ic, b, p);
        feed.appendChild(li);
        it = { key: key5, li, label: b, pts: p, expire: 0, flip: false };
        byKey.set(key5, it);
        items.push(it);
        while (items.length > 4) dropItem(0);
      } else {
        it.flip = !it.flip;
        it.li.style.animationName = it.flip ? "rw-stunt-pop2" : "rw-pop";
      }
      setText2(it.label, e.label);
      setText2(it.pts, "+" + e.total);
      it.expire = state === "air" ? Infinity : clock + H2.trickTime;
      if (state === "idle") {
        until = clock + H2.trickTime;
        show("tricks");
      }
    }
    const offs = [
      tracker.on("jump", () => {
        jumpId++;
        setNote(null);
        gain.hidden = split.hidden = true;
        est.hidden = true;
        hint.hidden = true;
        setCombo(0);
        tierKey = "\0";
        countT0 = -1;
        setDist(0);
        show("air");
      }),
      tracker.on("trick", pushTrick),
      tracker.on("land", (e) => {
        const hadTricks = e.tricks.length > 0;
        est.hidden = true;
        hint.hidden = true;
        if (!e.counted && !hadTricks && e.money === 0) {
          show("idle");
          return;
        }
        setDist(e.distance);
        setTier(e.counted ? e.distance : 0);
        gain.hidden = e.money <= 0;
        if (e.money > 0) {
          countTarget = e.money;
          countT0 = clock;
          setText2(gain, "+$0");
        }
        const parts = [];
        if (e.jumpMoney > 0 && e.trickMoney > 0) parts.push(`saut $${money(e.jumpMoney)}`, `tricks $${money(e.trickMoney)}`);
        if (e.farm < 1 && e.counted) parts.push(`encha\xEEn\xE9 \xD7${dec(e.farm)}`);
        split.hidden = !parts.length;
        if (parts.length) setText2(split, parts.join("\n"));
        setCombo(e.combo, e.comboMult, e.trickPoints, e.bail && e.combo >= 2);
        if (e.bail) {
          setNote("bad", "Rat\xE9");
          for (const it of items) it.li.classList.add("is-lost");
        } else if (e.record.distance && best > 0) setNote("legendary", "Record");
        else if (e.perfect) setNote("good", "Parfait");
        else setNote(null);
        if (e.counted) best = Math.max(best, e.distance);
        until = clock + H2.holdTime;
        for (const it of items) it.expire = clock + H2.trickTime;
        show("land");
        if (opts.banknotes && e.money > 0 && ctx2 && ctx2.ui && ctx2.ui.banknote) {
          const r = main.getBoundingClientRect();
          ctx2.ui.banknote({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, e.money);
        }
      })
    ];
    const unobserve = tracker.observe((snap) => {
      clock = snap.clock;
      if (state === "air") {
        if (!snap.confirmed) show("idle");
        else {
          setDist(snap.distance);
          setTier(snap.distance);
          setCombo(snap.combo, snap.comboMult, snap.trickPoints, false);
          const showEst = H2.estimate && snap.estimate > 0;
          est.hidden = !showEst;
          if (showEst) setText2(est, "\u2248 +$" + money(snap.estimate));
          hint.hidden = !(hintMode === "always" || hintMode === "learn" && tracker.stats.jumps < 8);
        }
      } else if (countT0 >= 0) {
        const p = Math.min(1, (clock - countT0) / H2.countTime);
        setText2(gain, "+$" + money(countTarget * (1 - (1 - p) * (1 - p))));
        if (p >= 1) countT0 = -1;
      }
      for (let i = items.length - 1; i >= 0; i--) if (clock >= items[i].expire) dropItem(i);
      if ((state === "land" || state === "tricks") && clock >= until) show("idle");
    });
    return {
      el: root2,
      /** Montre/masque l'affichage (mode photo, cinématique…). */
      setVisible(on) {
        visible2 = !!on;
        root2.hidden = !visible2 || state === "idle";
      },
      destroy() {
        unobserve();
        offs.forEach((o) => o());
        root2.remove();
      }
    };
  }
  var cssDone, money, dec, ICONS;
  var init_hud2 = __esm({
    "common/stunts/hud.js"() {
      init_ui();
      cssDone = false;
      money = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      dec = (x) => (Math.round(x * 100) / 100).toString().replace(".", ",");
      ICONS = { barrelRoll: "bolt", backflip: "jump", frontflip: "jump", spin: "star", twoWheels: "car", perfectLanding: "check" };
    }
  });

  // common/stunts/ramps.js
  var TAU2;
  var init_ramps = __esm({
    "common/stunts/ramps.js"() {
      init_config();
      TAU2 = Math.PI * 2;
    }
  });

  // common/stunts/guide.js
  var init_guide = __esm({
    "common/stunts/guide.js"() {
      init_ramps();
    }
  });

  // common/stunts/index.js
  var init_stunts = __esm({
    "common/stunts/index.js"() {
      init_tracker();
      init_air();
      init_hud2();
      init_config();
      init_ramps();
      init_guide();
      init_money2();
    }
  });

  // games/arcade/onfoot/kitfx.js
  function createKitFx(S2) {
    let geo = null, m = null, v = null, t = 0;
    const clear2 = () => {
      if (m) S2.scene.remove(m);
      m = v = null;
    };
    return {
      clear: clear2,
      drop(vehicle) {
        clear2();
        if (!geo) {
          const b = new VB();
          b.box(0, 0, 0, 1.3, 0.9, 1.3, 16052969);
          b.box(0, 0.9, 0, 0.9, 0.12, 0.3, 14828860);
          b.box(0, 0.9, 0, 0.3, 0.13, 0.9, 14828860);
          geo = b.geometry();
        }
        v = vehicle;
        t = 0;
        m = new S2.THREE.Mesh(geo, materials().solid);
        m.position.set(v.x, v.y + 6, v.z);
        S2.scene.add(m);
      },
      update(dt) {
        if (!m) return;
        if (v.destroyed || v.dead) {
          clear2();
          return;
        }
        t += dt;
        const k = Math.min(1, t / FALL);
        m.position.set(v.x, v.y + 6 - 4 * k * k, v.z);
        m.rotation.y += dt * 6;
        if (t >= FALL + HOLD) {
          S2.fx.debris(v.x, v.y + 1.4, v.z, [6674074, 16052969], 16, 0.6);
          clear2();
        }
      }
    };
  }
  var FALL, HOLD;
  var init_kitfx = __esm({
    "games/arcade/onfoot/kitfx.js"() {
      init_voxel();
      FALL = 0.55;
      HOLD = 0.3;
    }
  });

  // games/arcade/onfoot/player.js
  function createPlayer(S2) {
    let warnT = -99, flameT = 0, stunt = null;
    const kit = createKitFx(S2);
    const unbind = () => {
      if (!stunt) return;
      stunt.off();
      stunt.hud.destroy();
      stunt.tracker.dispose();
      stunt = S2.stunt = null;
    };
    const bindStunts = (v) => {
      unbind();
      const tracker = createStuntTracker(v, { config: { preset: "arcade", money: { roadPerMeter: 8e-3, jumpPerMeter: 0.55, heightPerMeter: 0.5, airPerSecond: 1.5, trickPerPoint: 0.18 }, distance: { step: 30, capPerMinute: 30 } }, events: S2.ctx.events, groundAt: (x, z) => S2.world.groundAt(x, z, 0) });
      const air = createAirControl(v, { config: "arcade" });
      const off = tracker.on("money", ({ amount, source }) => {
        if (S2.mode === "play" && source !== "distance") S2.econ.earn(amount, { x: v.x, y: v.y + 1.5, z: v.z }, { noMul: true });
        else if (S2.mode === "play") S2.econ.earn(amount, null, { noMul: true, silent: true });
      });
      const hud2 = createStuntHud(S2.ctx, tracker, { position: "top", banknotes: false });
      stunt = { tracker, air, off, hud: hud2 };
      S2.stunt = stunt;
    };
    const P2 = {
      vehicle: null,
      person: null,
      hp: 30,
      maxHp: 30,
      fireCd: 0,
      lastVeh: null,
      pos() {
        const e = P2.vehicle || P2.person;
        return e ? { x: e.x, z: e.z, y: e.y } : S2.camFocus;
      },
      target() {
        const e = P2.vehicle || P2.person;
        if (!e) return { x: S2.camFocus.x, z: S2.camFocus.z, vx: 0, vz: 0, r: 1 };
        return { x: e.x, z: e.z, vx: e.vx, vz: e.vz, r: e.r || 0.4 };
      },
      /** Crée le véhicule choisi dans le garage (niveau d'amélioration et peinture compris). */
      spawn(x, z, yaw) {
        const sel = S2.save.selVeh, def = S2.vehSpec(sel), lvl = (S2.save.owned[sel] || {}).lvl || 0, paint = (S2.save.owned[sel] || {}).paint ?? def.paint;
        P2.cleanup();
        const hp = Math.round((20 + 40 * def.stats.life) * DURABILITY * (1 + lvl * 0.12) * (S2.perk.hpMul || 1));
        const v = createVehicle2(S2, { kind: "player", team: "player", model: def.model, paint, detail: "high", halos: true, hp, x, z, yaw });
        v.isPlayer = true;
        v.nitro = 1;
        v.baseK = PERF * (1 + lvl * 0.05);
        v.perfK = v.baseK;
        v.reward = 0;
        v.invulnerable = !!S2.save.spectator;
        P2.vehicle = v;
        P2.person = null;
        P2.hp = P2.maxHp = Math.round(30 * (S2.perk.hpMul || 1));
        bindStunts(v);
        v.state.vx = -Math.sin(yaw) * 6;
        v.state.vz = -Math.cos(yaw) * 6;
        return v;
      },
      cleanup() {
        unbind();
        kit.clear();
        if (P2.vehicle) removeVehicle(S2, P2.vehicle);
        if (P2.person) removePed(S2, P2.person);
        P2.vehicle = P2.person = null;
      },
      nearestEnterable(x, z, r) {
        let best = null, bd = r;
        for (const v of S2.vehicles) {
          if (v.fly || v.destroyed) continue;
          const d = Math.hypot(v.x - x, v.z - z) - v.m.w * 0.5;
          if (d < bd) {
            bd = d;
            best = v;
          }
        }
        return best;
      },
      exit() {
        const v = P2.vehicle;
        if (!v || Math.abs(v.speed) > 14 || v.air) return false;
        const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), off = v.m.w * 0.5 + 1;
        const ped = createPed(S2, { x: v.x + rx * off, z: v.z + rz * off, look: S2.look(), kind: "player", team: "player", speed: 5.2 * (S2.perk.footSpeed || 1) });
        ped.y = v.y;
        ped.ai = null;
        ped.hp = P2.hp;
        ped.yaw = v.yaw;
        P2.person = ped;
        v.isPlayer = false;
        unbind();
        v.ctrl.throttle = 0;
        v.ctrl.steer = 0;
        v.ctrl.handbrake = true;
        P2.lastVeh = v;
        P2.vehicle = null;
        S2.events.emit("arcade:exit", {});
        return true;
      },
      enter(v) {
        if (!v || v.destroyed) return false;
        const stolen = v.team !== "player";
        if (stolen) {
          S2.events.emit("arcade:steal", { vehicle: v, from: v.team });
          S2.wanted.add(v.team === "law" ? 14 : 4, "vol");
        }
        v.team = "player";
        v.isPlayer = true;
        v.ai = null;
        v.role = "player";
        v.siren = false;
        v.hitCd = 0;
        v.invulnerable = !!S2.save.spectator;
        if (stolen) {
          v.reward = 0;
          v.baseK = PERF;
          v.perfK = PERF;
          v.setHeadlights(false);
        }
        if (P2.person) {
          P2.hp = P2.person.hp;
          removePed(S2, P2.person);
          P2.person = null;
        }
        P2.vehicle = v;
        bindStunts(v);
        S2.events.emit("arcade:enter", { vehicle: v, stolen });
        return true;
      },
      interact() {
        if (P2.vehicle) return P2.exit();
        if (P2.person) {
          const v = P2.nearestEnterable(P2.person.x, P2.person.z, 3.6);
          return v ? P2.enter(v) : false;
        }
        return false;
      },
      /** « Tirer » : le Char lance des obus (appui), le Camion Lance-Flammes crache du feu (maintenu). Les autres véhicules ne sont pas armés. */
      fire(held) {
        const v = P2.vehicle;
        if (!v || v.destroyed) return false;
        const arm = v.def.armed;
        if (!arm) {
          if (!held && S2.run.time - warnT > 6) {
            warnT = S2.run.time;
            S2.ctx.ui.toast("Ce v\xE9hicule n'a pas d'arme. Le Char Mastodonte tire des obus, le Camion Lance-Flammes crache du feu.", { kind: "info", duration: 3500 });
          }
          return false;
        }
        const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
        if (arm === "shell") {
          if (P2.fireCd > 0) return false;
          P2.fireCd = 1.2;
          S2.police.proj.fire({ x: v.x + fx * 3, y: 2.1, z: v.z + fz * 3, vx: fx * 38 + v.vx, vz: fz * 38 + v.vz, vy: 3, dmg: 70, kind: "shell", owner: v, team: "player", life: 2.2 });
          v.state.vx -= fx * 3;
          v.state.vz -= fz * 3;
          S2.shake(0.3);
          S2.fx.sparks(v.x + fx * 3, 2, v.z + fz * 3, 10);
          S2.events.emit("arcade:fire", {});
          return true;
        }
        if (arm === "flame") {
          flameT -= 1 / 60;
          if (flameT > 0) return true;
          flameT = 0.1;
          for (let k = 3; k <= 12; k += 3) S2.fx.module.explosion({ x: v.x + fx * k, y: 1.2 + k * 0.06, z: v.z + fz * k }, 0.18 + k * 0.015, { style: "cubes" });
          S2.grid.forEachInRadius(v.x + fx * 7, v.z + fz * 7, 8, (o) => {
            if (o === v || o.destroyed) return;
            const dx = o.x - v.x, dz = o.z - v.z, d = Math.hypot(dx, dz) || 1;
            if ((dx * fx + dz * fz) / d > 0.6 && d < 15) {
              S2.hurt(o, 4.5, v);
              if (o.team === "civil") S2.wanted.add(0.15, "feu");
            }
          });
          S2.pgrid.forEachInRadius(v.x + fx * 7, v.z + fz * 7, 8, (p) => {
            const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz) || 1;
            if (p.state === "walk" && p.kind !== "player" && (dx * fx + dz * fz) / d > 0.6 && d < 15) S2.killPed(p, v, 12);
          });
          S2.world.queryStatic(v.x + fx * 8, v.z + fz * 8, 6, 0.5, (k, ref) => {
            if (k === "prop" && ref.def.explosive && !ref.dead) S2.smashProp(ref, v, 20);
          });
          return true;
        }
        return false;
      },
      useRepair() {
        const v = P2.vehicle, no = (msg) => {
          S2.ctx.ui.toast(msg, { kind: "info", duration: 2200 });
          return false;
        };
        if (!v || v.destroyed) return no("Kit de soin : monte dans une voiture.");
        if (S2.items.repair <= 0) return no("Aucun kit de soin en r\xE9serve.");
        if (v.hp >= v.maxHp - 0.5) return no("Voiture intacte : kit gard\xE9.");
        S2.items.repair--;
        v.repair(v.maxHp * 0.5 * (S2.perk.repairMul || 1));
        kit.drop(v);
        S2.events.emit("arcade:repair", {});
        S2.ctx.ui.toast(`Kit de soin utilis\xE9 (reste ${S2.items.repair})`, { kind: "good", duration: 2200 });
        return true;
      },
      update(dt) {
        const i = S2.ctx.input;
        P2.fireCd -= dt;
        kit.update(dt);
        const v = P2.vehicle, p = P2.person;
        if (v && !v.destroyed) {
          const c = v.ctrl;
          if (i.pressed("cruise")) P2.autoRun = !P2.autoRun;
          if (i.down("brake")) P2.autoRun = false;
          c.throttle = i.down("accelerate") || P2.autoRun ? 1 : i.down("brake") ? -1 : 0;
          c.steer = i.axis("left", "right");
          c.handbrake = i.down("handbrake");
          c.nitro = i.down("nitro");
          c.jump = false;
          if (i.pressed("fire")) P2.fire(false);
          else if (i.down("fire") && v.def.armed) P2.fire(true);
        } else if (p && p.state === "walk") {
          const turn = i.axis("left", "right"), up = i.axis("brake", "accelerate");
          p.yaw -= turn * 3.4 * dt;
          const sp = up > 0 ? 1 : up < 0 ? -0.55 : 0;
          movePed(S2, p, -Math.sin(p.yaw) * sp, -Math.cos(p.yaw) * sp, (i.down("nitro") ? 1.5 : 1) * Math.abs(sp), dt, true);
          if (i.pressed("jump") && !p.air) {
            p.air = true;
            p.vy = 8.5 * (S2.perk.jump || 1);
          }
          if (p.air) {
            p.vy -= 28 * dt;
            p.y += p.vy * dt;
            const g = S2.world.groundAt(p.x, p.z, p.y);
            if (p.y <= g) {
              p.y = g;
              p.air = false;
              p.vy = 0;
            }
          }
          P2.hp = p.hp;
          if (i.pressed("fire") && S2.run.time - warnT > 6) {
            warnT = S2.run.time;
            S2.ctx.ui.toast("\xC0 pied, on n'a pas d'arme : monte dans le Char ou le Camion Lance-Flammes pour tirer.", { kind: "info", duration: 3500 });
          }
        }
      }
    };
    return P2;
  }
  var DURABILITY, PERF;
  var init_player = __esm({
    "games/arcade/onfoot/player.js"() {
      init_vehicle2();
      init_ped();
      init_stunts();
      init_kitfx();
      DURABILITY = 2.4;
      PERF = 0.55;
    }
  });

  // games/arcade/missions/defs.js
  var T, byP, prop, MISSIONS, MISSION_TYPES;
  var init_defs = __esm({
    "games/arcade/missions/defs.js"() {
      T = (id, title, desc, kind, goals, rewards, extra) => ({ id, title, desc, kind, goals, rewards, ...extra });
      byP = (e) => e.byPlayer;
      prop = (types) => (e) => types.includes(e.type) ? 1 : 0;
      MISSIONS = [
        T("demo", "D\xE9molisseur", (g) => `D\xE9truis ${g} v\xE9hicules`, "sum", [8, 40, 150], [400, 1500, 5e3], { on: { "arcade:destroyed": (e) => byP(e) ? 1 : 0 } }),
        T("antipolice", "Anti-flics", (g) => `D\xE9truis ${g} v\xE9hicules de police`, "sum", [4, 20, 80], [600, 2500, 8e3], { on: { "arcade:destroyed": (e) => byP(e) && e.kind === "cop" ? 1 : 0 } }),
        T("casse", "Casse-tout", (g) => `Brise ${g} \xE9l\xE9ments de d\xE9cor`, "sum", [30, 150, 600], [300, 1200, 4e3], { on: { "arcade:prop": () => 1 } }),
        T("arbres", "B\xFBcheron", (g) => `Abats ${g} arbres`, "sum", [12, 60, 250], [300, 1200, 4e3], { on: { "arcade:prop": prop(["tree", "pine", "palm", "cactus"]) } }),
        T("pompiste", "Pompiste distrait", (g) => `Fais exploser ${g} pompes ou bidons`, "sum", [4, 20, 70], [500, 2e3, 6e3], { on: { "arcade:prop": (e) => e.explosive ? 1 : 0 } }),
        T("caisses", "Chasseur de caisses", (g) => `Ouvre ${g} caisses d'argent`, "sum", [6, 30, 120], [400, 1500, 5e3], { on: { "arcade:prop": prop(["crate"]) } }),
        T("cascadeur", "Cascadeur", (g) => `Saute sur ${g} m d'un seul bond`, "max", [30, 60, 100], [500, 2e3, 6e3], { on: { "arcade:jump": (e) => Math.round(e.dist) } }),
        T("altitude", "T\xEAte dans les nuages", (g) => `Monte \xE0 ${g} m de haut en sautant`, "max", [4, 8, 14], [500, 2e3, 6e3], { on: { "arcade:jump": (e) => Math.round(e.height * 10) / 10 } }),
        T("toits", "Roi des toits", (g) => `Atterris ${g} fois sur un toit`, "sum", [3, 15, 50], [600, 2500, 7e3], { on: { "arcade:jump": (e) => e.onRoof ? 1 : 0 } }),
        T("drift", "D\xE9rapeur fou", (g) => `D\xE9rape sur ${g} m d'affil\xE9e`, "max", [40, 120, 300], [400, 1800, 6e3], { on: { "arcade:drift": (e) => Math.round(e.dist) } }),
        T("vitesse", "Pied au plancher", (g) => `Atteins ${g} km/h`, "max", [100, 160, 220], [400, 1600, 6e3], { tick: (S2) => S2.player.vehicle ? Math.round(Math.abs(S2.player.vehicle.speed) * 3.6) : 0 }),
        T("fugitif", "Ennemi public", (g) => `Atteins le niveau de recherche ${g}`, "max", [3, 5, 6], [800, 3500, 12e3], { on: { "arcade:wanted": (e) => e.level } }),
        T("insaisissable", "Insaisissable", (g) => `Tiens ${g} s avec 3 \xE9toiles ou plus`, "run", [30, 90, 240], [900, 3e3, 9e3], { tick: (S2, M) => S2.wanted.level >= 3 ? (M.runVal.insaisissable || 0) + 1 : M.runVal.insaisissable || 0 }),
        T("fortune", "Fortune express", (g) => `Gagne ${g} $ en une partie`, "run", [3e3, 12e3, 4e4], [800, 3e3, 9e3], { tick: (S2) => S2.run.cash }),
        T("routard", "Routard", (g) => `Parcours ${g} km au total`, "sum", [3, 15, 60], [400, 1800, 6e3], { tick: (S2, M) => S2.player.vehicle ? Math.hypot(S2.player.vehicle.vx, S2.player.vehicle.vz) / 1e3 : 0, fractional: true }),
        T("nitro", "Accro au nitro", (g) => `Utilise le nitro pendant ${g} s au total`, "sum", [20, 90, 300], [300, 1200, 4e3], { tick: (S2) => S2.player.vehicle && S2.player.vehicle.boosting ? 1 : 0 }),
        T("chaine", "R\xE9action en cha\xEEne", (g) => `D\xE9truis ${g} v\xE9hicules d'une seule explosion`, "max", [2, 4, 6], [700, 3e3, 9e3], { on: { "arcade:chain": (e) => e.count } }),
        T("helico", "Chasseur d'h\xE9licos", (g) => `Abats ${g} h\xE9licopt\xE8res`, "sum", [1, 5, 20], [900, 3500, 11e3], { on: { "arcade:destroyed": (e) => byP(e) && e.model === "heli_police" ? 1 : 0 } }),
        T("char", "Briseur de chars", (g) => `D\xE9truis ${g} chars de l'arm\xE9e`, "sum", [1, 4, 15], [1200, 4500, 14e3], { on: { "arcade:destroyed": (e) => byP(e) && e.model === "char" && e.kind === "cop" ? 1 : 0 } }),
        T("voleur", "Voleur de voitures", (g) => `Vole ${g} v\xE9hicules`, "sum", [3, 15, 50], [400, 1600, 5e3], { on: { "arcade:steal": () => 1 } }),
        T("passants", "Pi\xE9ton press\xE9", (g) => `Bouscule ${g} passants`, "sum", [10, 50, 200], [300, 1200, 4e3], { on: { "arcade:ped": (e) => e.kind === "civil" ? 1 : 0 } }),
        T("betail", "Meuh !", (g) => `Percute ${g} vaches ou moutons`, "sum", [3, 15, 50], [300, 1200, 4e3], { on: { "arcade:ped": (e) => e.kind === "animal" ? 1 : 0 } }),
        T("voyage", "Tour du monde", (g) => `Visite ${g} biomes diff\xE9rents en une partie`, "run", [3, 5, 6], [600, 2500, 8e3], { tick: (S2) => S2.run.biomes.size }),
        T("endurance", "Survivant", (g) => `Survis ${g} s en une partie`, "run", [120, 400, 1e3], [500, 2e3, 7e3], { tick: (S2) => Math.floor(S2.run.time) }),
        T("explorateur", "Chasseur d'\u0153ufs", (g) => `Trouve ${g} easter eggs`, "sum", [2, 8, 20], [800, 3500, 12e3], { on: { "arcade:egg": () => 1 } }),
        T("collection", "Collectionneur", (g) => `Poss\xE8de ${g} v\xE9hicules`, "max", [4, 8, 14], [1e3, 4e3, 12e3], { tick: (S2) => Object.keys(S2.save.owned).length }),
        T("balises", "Coursier", (g) => `Atteins ${g} balises \xE0 temps`, "sum", [2, 8, 25], [500, 2e3, 7e3], { on: { "arcade:beacon": () => 1 } }),
        T("livraisons", "Livreur express", (g) => `Livre ${g} v\xE9hicules \xE0 bon port`, "sum", [1, 5, 15], [700, 2800, 9e3], { on: { "arcade:delivery": () => 1 } }),
        T("sauveteur", "Ange gardien", (g) => `Sauve ${g} personnes (emm\xE8ne-les \xE0 l'h\xF4pital)`, "sum", [1, 5, 15], [700, 2800, 9e3], { on: { "arcade:rescue": () => 1 } }),
        T("cibles", "Chasseur de primes", (g) => `D\xE9truis ${g} voitures cibles marqu\xE9es`, "sum", [1, 5, 15], [800, 3e3, 9500], { on: { "arcade:target": () => 1 } }),
        T("agents", "Maintien de l'ordre invers\xE9", (g) => `Mets ${g} agents hors d'\xE9tat de nuire`, "sum", [5, 25, 90], [500, 2e3, 7e3], { on: { "arcade:ped": (e) => e.kind === "law" ? 1 : 0 } })
      ];
      MISSION_TYPES = MISSIONS.length;
    }
  });

  // games/arcade/missions/index.js
  function createMissions(S2) {
    const M = { defs: MISSIONS, runVal: {}, acc: 0, fracAcc: {} };
    const q = [];
    let qT = 0;
    const queueToast = (t) => {
      q.push(t);
    };
    const pump = (dt) => {
      qT -= dt;
      if (qT <= 0 && q.length) {
        S2.ctx.ui.toast(q.shift(), { kind: "good", duration: 2400 });
        qT = 2.5;
      }
    };
    const rec = (id) => S2.save.missions[id] = S2.save.missions[id] || { tier: 0, prog: 0 };
    const goalOf = (d, r) => d.goals[Math.min(r.tier, 2)];
    const REWARD_K = 0.4;
    const rewardOf = (d, t) => Math.round(d.rewards[Math.min(t, 2)] * REWARD_K);
    const done = (d, r) => r.tier >= 3;
    function progress(d, value) {
      const r = rec(d.id);
      if (r.tier >= 3 || !value) return;
      if (d.kind === "sum") r.prog += value;
      else if (d.kind === "max") r.prog = Math.max(r.prog, value);
      else if (d.kind === "run") {
        r.prog = Math.max(r.prog, value);
      }
      check(d, r);
      S2.ctx.save.set("p", S2.save);
    }
    function check(d, r) {
      while (r.tier < 3 && r.prog >= goalOf(d, r)) {
        const reward = rewardOf(d, r.tier);
        r.tier++;
        if (d.kind === "sum") r.prog = 0;
        S2.econ.earn(reward, null, { silent: false, noMul: true });
        queueToast(`Mission r\xE9ussie : ${d.title} \u2014 +${reward} $`);
        S2.events.emit("arcade:mission", { id: d.id, tier: r.tier });
      }
    }
    for (const d of MISSIONS) if (d.on) for (const ev in d.on) S2.events.on(ev, (e) => {
      if (S2.mode === "play" || ev === "arcade:egg") progress(d, d.on[ev](e, S2));
    });
    M.tick = (dt) => {
      pump(dt);
      M.acc += dt;
      if (M.acc < 1) return;
      M.acc -= 1;
      for (const d of MISSIONS) {
        if (!d.tick || rec(d.id).tier >= 3) continue;
        if (d.id === "insaisissable") {
          const v = d.tick(S2, M);
          M.runVal.insaisissable = v;
          progress(d, v);
          continue;
        }
        if (d.fractional) {
          M.fracAcc[d.id] = (M.fracAcc[d.id] || 0) + d.tick(S2, M);
          const k = Math.floor(M.fracAcc[d.id]);
          if (k >= 1) {
            M.fracAcc[d.id] -= k;
            progress(d, k * 1);
          }
          continue;
        }
        progress(d, d.tick(S2, M));
      }
    };
    M.resetRun = () => {
      M.runVal = {};
      M.fracAcc = {};
      for (const d of MISSIONS) if (d.kind === "run") rec(d.id).prog = 0;
    };
    M.view = () => MISSIONS.map((d) => {
      const r = rec(d.id), g = goalOf(d, r);
      return { id: d.id, title: d.title, text: done(d, r) ? "Termin\xE9 !" : d.desc(g), tier: r.tier, prog: Math.min(r.prog, g), goal: g, reward: d.rewards[Math.min(r.tier, 2)], done: done(d, r) };
    });
    M.completed = () => MISSIONS.reduce((n, d) => n + rec(d.id).tier, 0);
    M.total = MISSIONS.length * 3;
    return M;
  }
  var init_missions = __esm({
    "games/arcade/missions/index.js"() {
      init_defs();
    }
  });

  // games/arcade/eggs/defs.js
  function shrine(G4, x, z, o) {
    const { T: T3, w = 9, d = 9, col = STONE, gap = 0 } = o, len = Math.min(24, Math.max(10, T3 * 4.2));
    G4.solid(x, z, w, d, T3, col);
    G4.ramp(x, z + d / 2 + gap + len / 2, 0, 7, len, T3 + (gap ? 0.7 : 0), GOLD);
    if (o.deco) o.deco(G4, x, z, T3, w, d);
  }
  function CHROME2() {
    return 13225684;
  }
  function spotFor(i, biomeOf2) {
    const ang = i * 2.399963, rad = 7 + i * 1.7;
    let cx = Math.round(Math.cos(ang) * rad), cz = Math.round(Math.sin(ang) * rad);
    for (let k = 0; k < 30 && biomeOf2(cx, cz).id === "sea"; k++) {
      cx += 1;
    }
    return [cx, cz];
  }
  var GOLD, W, R, B, GR, DK2, SAND2, STONE, P, top, PLACES, letters, EVENTS, EGG_TOTAL;
  var init_defs2 = __esm({
    "games/arcade/eggs/defs.js"() {
      GOLD = 16437836;
      W = 16052969;
      R = 14837848;
      B = 5748981;
      GR = 6402395;
      DK2 = 2303018;
      SAND2 = 13937002;
      STONE = 10134944;
      P = (id, name, T3, reward, o, deco, extra) => ({ id, name, h: T3 + 1.4, reward, ...extra, build: (G4, x, z) => shrine(G4, x, z, { T: T3, ...o, deco }) });
      top = (G4, x, z, T3, dx, dy, dz, w, h2, d, c) => G4.vb.box(x + dx, T3 + dy, z + dz, w, h2, d, c);
      PLACES = [
        P("pyramide", "Pyramide dor\xE9e", 6, 1500, { w: 11, d: 11, col: SAND2 }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 0, 7, 0.8, 7, GOLD);
          top(G4, x, z, T3, 0, 0.8, 0, 4, 0.8, 4, SAND2);
        }),
        P("vache", "La vache perch\xE9e", 5, 1200, { w: 8, d: 8, col: W }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 1.8, 2.8, 1.2, 1.4, W);
          top(G4, x, z, T3, -1.4, 0.4, 1.8, 0.8, 0.8, 0.8, DK2);
          top(G4, x, z, T3, 0, 0.4, 0.7, 1.4, 1.2, 1.2, W);
        }),
        P("ufo", "Soucoupe en panne", 4, 2500, { w: 10, d: 10, col: 9430210 }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 3.4, 5, 0.7, 2.4, 13225684);
          top(G4, x, z, T3, 0, 0.7, 3.4, 2.4, 1, 1.4, 10217727);
        }, { unlockVeh: "monster" }),
        P("duck", "Le gros canard", 5, 2e3, { w: 8, d: 10, col: GOLD }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 3.4, 3.4, 2.4, 1.6, GOLD);
          top(G4, x, z, T3, 0, 1.2, 4.6, 1.6, 0.6, 1.1, 15764011);
        }, { unlockVeh: "glacier" }),
        P("cart", "Caddie \xE9gar\xE9", 3, 1e3, { w: 8, d: 8, col: 13225684, gap: 5 }, (G4, x, z, T3) => {
          G4.quad(x, z, 24, 18, 0.09, 4708093);
          top(G4, x, z, T3, 0, 0, 3.2, 2, 0.6, 1.2, CHROME2());
        }, { unlockVeh: "kart" }),
        P("chicken", "Poulailler secret", 4, 1500, { w: 10, d: 8, col: 13225684 }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 0, 4, 1.4, 3, R);
          top(G4, x, z, T3, 0, 1.4, 0, 4.4, 0.5, 3.4, 12159566);
        }, { unlockChar: "poulet" }),
        P("zombie", "Cimeti\xE8re", 3, 1500, { w: 8, d: 8, col: 8358020 }, (G4, x, z, T3) => {
          for (let i = 0; i < 5; i++) {
            G4.vb.box(x - 14 + i % 3 * 5, 0, z - 8 - (i / 3 | 0) * 4, 1.2, 1.6, 0.6, STONE);
            G4.vb.box(x + 9 + i % 3 * 4, 0, z - 7 - (i / 3 | 0) * 4, 1.2, 1.4, 0.6, STONE);
          }
        }, { unlockChar: "zombie" }),
        P("tour", "La tour solitaire", 7, 1800, { w: 6, d: 6, col: 14205861 }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 0, 7, 0.5, 7, DK2);
          top(G4, x, z, T3, 2.8, 0.5, 2.8, 0.6, 1.4, 0.6, R);
        }),
        P("caisses", "Le mur de caisses", 3, 1200, { w: 10, d: 8, col: 12754024 }, (G4, x, z) => {
          for (let i = -3; i <= 3; i++) G4.prop("crate", x + i * 1.6, z + 9.5);
        }),
        P("menhirs", "Cercle de menhirs", 3, 1e3, { w: 7, d: 7, col: STONE }, (G4, x, z) => {
          for (let i = 0; i < 8; i++) {
            const a = i / 8 * 6.283;
            G4.solid(x + Math.cos(a) * 14, z - 4 + Math.sin(a) * 9, 1.8, 1.8, 4 + i % 3, STONE);
          }
        }),
        P("phare", "Phare ray\xE9", 7, 1400, { w: 6, d: 6, col: R }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 0, 4, 1.2, 4, W);
          top(G4, x, z, T3, 0, 1.2, 0, 2.4, 1, 2.4, GOLD);
        }),
        P("roi", "Statue du Roi Cubique", 4, 2e3, { w: 7, d: 7, col: STONE }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 0, 2.6, 2.6, 1.8, GOLD);
          top(G4, x, z, T3, 0, 2.6, 0, 1.6, 1.6, 1.6, 15778970);
          top(G4, x, z, T3, 0, 4.2, 0, 2, 0.5, 2, GOLD);
        }),
        P("cible", "La cible g\xE9ante", 5, 1600, { w: 8, d: 8, col: R }, (G4, x, z) => {
          for (let i = 0; i < 4; i++) G4.quad(x, z - 6, 30 - i * 7, 20 - i * 4, 0.1 + i * 0.02, i % 2 ? W : R);
        }),
        P("montagnes", "Montagnes russes", 6, 1500, { w: 8, d: 8, col: 15260085, gap: 6 }, (G4, x, z) => {
          G4.ramp(x - 18, z - 14, 1, 7, 12, 3.4);
          G4.ramp(x + 18, z - 14, 3, 7, 12, 3.4);
        }),
        P("bunker", "Le bunker", 3, 1300, { w: 12, d: 9, col: 8358020 }, (G4, x, z) => {
          for (let i = 0; i < 6; i++) G4.prop("barrel", x - 8 + i % 3 * 1.6, z - 8 - (i / 3 | 0) * 1.6);
        }),
        P("moulin", "Moulin d\u2019or", 6, 1500, { w: 5, d: 5, col: GOLD }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0.4, -2.8, 9, 0.5, 0.3, GOLD);
          top(G4, x, z, T3, 0, -3.8, -2.8, 0.5, 9, 0.3, GOLD);
        }),
        P("arbre", "L\u2019arbre dor\xE9", 4, 1200, { w: 6, d: 6, col: 8014378 }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 0, 4.4, 1.4, 4.4, GOLD);
          top(G4, x, z, T3, 0, 1.4, 0, 2.6, 1.2, 2.6, 14727498);
        }),
        P("logo", "Panneau RW", 4, 1100, { w: 8, d: 8, col: STONE }, (G4, x, z) => letters(G4, x - 6.5, z - 9, 0)),
        P("piscine", "Piscine olympique", 3, 1300, { w: 7, d: 7, col: W, gap: 4 }, (G4, x, z) => {
          G4.quad(x + 18, z, 22, 14, 0.11, 4708093);
          G4.use(x + 18, z, 22, 14);
        }),
        P("escalier", "Escalier de rampes", 7, 1700, { w: 9, d: 9, col: 14205861 }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 0, 6, 0.4, 6, GOLD);
        }),
        P("dino", "Dinosaure de blocs", 4, 1400, { w: 6, d: 12, col: GR }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, -3.6, 2.6, 2.2, 2.6, GR);
          top(G4, x, z, T3, 0, 1.4, -5.6, 2, 1.2, 2.4, GR);
          for (let i = 0; i < 4; i++) top(G4, x, z, T3, 0, 0, i * 1.6 - 1.4, 0.5, 1.1, 0.8, 4164170);
        }),
        P("sphinx", "Le sphinx", 4, 1600, { w: 8, d: 14, col: SAND2 }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, -5, 3.4, 3.6, 3.4, 15778970);
          top(G4, x, z, T3, 0, 3.6, -5, 4.6, 0.4, 4.6, B);
        }),
        P("fusee", "La fus\xE9e", 7, 2200, { w: 6, d: 6, col: W }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, 0, 2.4, 3.2, 2.4, R);
          top(G4, x, z, T3, 0, 3.2, 0, 1.4, 1.6, 1.4, R);
        }),
        P("trone", "Le tr\xF4ne", 3, 1200, { w: 7, d: 6, col: 7755718 }, (G4, x, z, T3) => {
          top(G4, x, z, T3, 0, 0, -2.2, 6, 4.4, 1.2, 7755718);
          top(G4, x, z, T3, -2.8, 0, 0, 0.8, 2.4, 3.6, 7755718);
          top(G4, x, z, T3, 2.8, 0, 0, 0.8, 2.4, 3.6, 7755718);
        })
      ];
      letters = (G4, x, z, y) => {
        const v = G4.vb;
        for (const [dx, dy, w, h2] of [[0, 0, 1, 6], [1, 5, 2, 1], [3, 3.5, 1, 2.5], [1, 3, 2, 1], [2, 0.5, 1, 2.5]]) v.box(x + dx * 1.2, y + dy, z, w * 1.2, h2, 0.8, GOLD);
        for (const [dx, dy, w, h2] of [[7, 0, 1, 6], [8, 0, 1, 2], [9, 2, 1, 3], [10, 0, 1, 2], [11, 0, 1, 6]]) v.box(x + dx * 1.2, y + dy, z, w * 1.2, h2, 0.8, R);
      };
      EVENTS = [
        { id: "recul", name: "Marche arri\xE8re enrag\xE9e", hint: "Recule sur 300 m sans t'arr\xEAter.", reward: 800 },
        { id: "pause", name: "Pause caf\xE9", hint: "Reste immobile 45 s au volant, sans \xEAtre recherch\xE9.", reward: 600 },
        { id: "drift200", name: "Roi du d\xE9rapage", hint: "D\xE9rape sur 200 m d'affil\xE9e.", reward: 900 },
        { id: "saut60", name: "Saut de l'ange", hint: "Franchis 60 m en un seul saut.", reward: 1e3 },
        { id: "vrille", name: "Toupie", hint: "Fais 2 tours complets en l'air.", reward: 900 },
        { id: "pacifiste", name: "Pacifiste", hint: "Tiens 150 s sans rien d\xE9truire.", reward: 700 },
        { id: "carambolage", name: "Carambolage", hint: "D\xE9truis 5 v\xE9hicules d'une seule explosion.", reward: 1500 },
        { id: "pied", name: "Marcheur", hint: "Marche 400 m \xE0 pied.", reward: 700 },
        { id: "pompiers", name: "Feu d'artifice", hint: "Fais sauter 3 pompes en 6 s.", reward: 1200 },
        { id: "trio", name: "Toits en s\xE9rie", hint: "Atterris 3 fois sur un toit dans la m\xEAme partie.", reward: 1200 },
        { id: "monde", name: "Tour du monde", hint: "Visite les 6 biomes en une partie.", reward: 2e3 },
        { id: "max", name: "Public num\xE9ro un", hint: "Atteins 6 \xE9toiles.", reward: 2500 },
        { id: "nitro20", name: "Bouff\xE9e d\u2019air", hint: "Vide toute ta jauge de nitro d'un seul coup.", reward: 800 },
        { id: "sansfrein", name: "Sans freins", hint: "Roule \xE0 plus de 100 km/h pendant 60 s.", reward: 1e3 },
        { id: "strike", name: "Strike !", hint: "Renverse les 10 quilles g\xE9antes d'un seul passage.", reward: 900 },
        { id: "cartons", name: "Carton plein", hint: "Fais s'\xE9crouler 8 piles dans la m\xEAme partie.", reward: 800 },
        { id: "tirelire", name: "Cochon dor\xE9", hint: "Casse la tirelire g\xE9ante. Elle est rare.", reward: 1500 }
      ];
      EGG_TOTAL = PLACES.length + EVENTS.length;
    }
  });

  // games/arcade/eggs/dropzone.js
  function createDropZone(S2) {
    function free(x, z, clear2) {
      if (!S2.world.loaded(x, z) || isWater(x, z) || S2.world.nearRamp(x, z)) return false;
      let ok = true;
      S2.world.queryStatic(x, z, clear2, 0, (kind, ref) => {
        if (kind === "box" || ref.def.solid) ok = false;
      });
      return ok;
    }
    function onRoad(x, z) {
      const r = roadAt(x, z);
      if (!r) return false;
      const d = Math.abs((r.axis === "v" ? x : z) - r.line * CELL);
      return isHw(r.line) ? d > 2 && d < r.half - 1.5 : d <= r.half - SIDEWALK;
    }
    function spiral(tx, tz, accept) {
      for (let r = 0; r <= REACH; r += 2) {
        const n = Math.max(1, Math.ceil(r * 6.283 / 3));
        for (let k = 0; k < n; k++) {
          const a = k / n * 6.283, x = tx + Math.cos(a) * r, z = tz + Math.sin(a) * r;
          if (accept(x, z)) return { x, z };
        }
      }
      return null;
    }
    return {
      free,
      /** Le point (x, z) convient-il encore ? */
      ok: (x, z) => free(x, z, ROAD_CLEAR),
      find: (tx, tz) => spiral(tx, tz, (x, z) => onRoad(x, z) && free(x, z, ROAD_CLEAR)) || spiral(tx, tz, (x, z) => free(x, z, GROUND_CLEAR))
    };
  }
  var ROAD_CLEAR, GROUND_CLEAR, REACH;
  var init_dropzone = __esm({
    "games/arcade/eggs/dropzone.js"() {
      init_layout();
      ROAD_CLEAR = 2.2;
      GROUND_CLEAR = 4;
      REACH = 96;
    }
  });

  // games/arcade/eggs/smash.js
  function createSmash(S2, grant) {
    const zone = createDropZone(S2), groups = [], geos2 = {};
    const geo = (k) => {
      if (!geos2[k]) {
        const b = new VB();
        BUILD[k](b);
        geos2[k] = b.geometry();
      }
      return geos2[k];
    };
    function pile(g) {
      const key5 = "tas-" + g.kind;
      if (!geos2[key5]) {
        const b = new VB();
        for (const q of g.pieces) {
          const ox = q.x - g.x, oy = q.y, oz = q.z - g.z;
          BUILD[q.kind]({ box: (x, y, z, ...rest) => b.box(x + ox, y + oy, z + oz, ...rest) });
        }
        geos2[key5] = b.geometry();
      }
      g.idle = new S2.THREE.Mesh(geos2[key5], materials().solid);
      g.idle.position.set(g.x, 0, g.z);
      S2.scene.add(g.idle);
    }
    function split(g) {
      if (!g.idle) return;
      S2.scene.remove(g.idle);
      g.idle = null;
      for (const q of g.pieces) {
        q.m = new S2.THREE.Mesh(geo(q.kind), materials().solid);
        q.m.position.set(q.x, q.y, q.z);
        S2.scene.add(q.m);
      }
    }
    let spawnT = 4, stacks = 0;
    function spot(px, pz, clear2) {
      for (let n = 0; n < 40; n++) {
        const a = Math.random() * 6.283, d = 48 + Math.random() * 50, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
        if (isWater(x, z) || !zone.free(x, z, clear2)) continue;
        const r = roadAt(x, z);
        if (r && (isHw(r.line) || Math.abs((r.axis === "v" ? x : z) - r.line * CELL) < ROAD_W / 2 - SIDEWALK)) continue;
        return { x, z };
      }
      return null;
    }
    function piece(g, kind, x, y, z) {
      g.pieces.push({ m: null, kind, x, y, z, vx: 0, vy: 0, vz: 0, spin: 0, age: -1 });
    }
    function add(kind, x, z) {
      const g = { kind, x, z, pieces: [], hits: 0, first: 0, clock: 0, done: false };
      if (kind === "cartons" || kind === "hay") {
        const k = kind === "hay" ? "hay" : "carton", w = kind === "hay" ? 1.35 : 1, h2 = kind === "hay" ? 0.8 : 0.86;
        for (let row2 = 0; row2 < 3; row2++) for (let i = 0; i < 3 - row2; i++) piece(g, k, x + (i - (2 - row2) / 2) * w, row2 * h2, z);
      } else if (kind === "snow") {
        piece(g, "snowBody", x, 0, z);
        piece(g, "snowHead", x, 1.1, z);
      } else if (kind === "pins") {
        for (let row2 = 0; row2 < 4; row2++) for (let i = 0; i <= row2; i++) piece(g, "pin", x + (i - row2 / 2) * 0.95, 0, z + (row2 - 1.5) * 0.85);
      } else piece(g, "piggy", x, 0, z);
      pile(g);
      groups.push(g);
      return g;
    }
    function spawn() {
      const p = S2.player.pos(), here = biomeOf(Math.floor(p.x / CELL), Math.floor(p.z / CELL)).id, r = Math.random();
      const kind = r < 0.06 ? "piggy" : r < 0.3 ? "pins" : here === "snow" ? "snow" : here === "country" ? "hay" : "cartons";
      const at = spot(p.x, p.z, kind === "pins" ? 2.6 : 1.8);
      if (at) add(kind, at.x, at.z);
    }
    function burst(g, q, v) {
      split(g);
      q.age = 0;
      const s = Math.hypot(v.vx, v.vz);
      q.vx = v.vx * (0.8 + Math.random() * 0.5) + (Math.random() - 0.5) * 5;
      q.vz = v.vz * (0.8 + Math.random() * 0.5) + (Math.random() - 0.5) * 5;
      q.vy = 3 + Math.random() * 3 + s * 0.12;
      q.spin = (Math.random() - 0.5) * 14;
      if (g.kind !== "piggy") {
        v.vx *= 0.985;
        v.vz *= 0.985;
      }
    }
    function reward(g, v) {
      if (v !== S2.player.vehicle) return;
      S2.events.emit("arcade:prop", { type: g.kind === "cartons" ? "box" : g.kind, explosive: false });
      if (g.kind === "piggy") {
        S2.econ.earn(1500, { x: g.x, y: 2, z: g.z }, { noMul: true });
        S2.fx.debris(g.x, 1.6, g.z, [16437836, 16773552], 40, 1.6);
        S2.ctx.ui.toast("Tirelire cass\xE9e : +1 500 $ !", { kind: "good", duration: 3e3 });
        grant("tirelire");
      } else {
        S2.econ.earn(g.kind === "pins" ? 120 : 40, { x: v.x, y: 1.5, z: v.z });
        if ((g.kind === "cartons" || g.kind === "hay") && ++stacks >= 8) grant("cartons");
      }
    }
    function hit(g, v) {
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), hl = v.m.l / 2 + 0.5, hw = v.m.w / 2 + 0.5;
      for (const q of g.pieces) {
        if (q.age >= 0) continue;
        const dx = q.x - v.x, dz = q.z - v.z;
        if (Math.abs(dx * fx + dz * fz) > hl || Math.abs(dx * fz - dz * fx) > hw) continue;
        for (const o of g.pieces) if (o.age < 0 && (o === q || g.kind !== "pins" && g.kind !== "piggy")) burst(g, o, v);
        if (!g.hits++) g.first = g.clock;
        S2.fx.debris(q.x, q.y + 0.6, q.z, [16052969, 12159573], 5, 0.5);
        if (!g.done && g.kind !== "pins") {
          g.done = true;
          reward(g, v);
        }
      }
      if (g.kind === "pins" && !g.done && g.hits && g.pieces.every((q) => q.age >= 0)) {
        g.done = true;
        reward(g, v);
        if (v === S2.player.vehicle && g.clock - g.first < 1.5) {
          S2.ctx.ui.toast("STRIKE !", { kind: "good", duration: 2500 });
          S2.econ.earn(500, { x: v.x, y: 2, z: v.z }, { noMul: true });
          grant("strike");
        }
      }
    }
    function chain(g) {
      for (const a of g.pieces) {
        if (a.age < 0 || a.age > 0.45) continue;
        for (const q of g.pieces) if (q.age < 0 && Math.hypot(q.x - a.x, q.z - a.z) < 0.75) {
          q.age = 0;
          q.vx = a.vx * 0.6;
          q.vz = a.vz * 0.6;
          q.vy = 2 + Math.random() * 2;
          q.spin = (Math.random() - 0.5) * 10;
        }
      }
    }
    function drop(i) {
      const g = groups[i];
      if (g.idle) S2.scene.remove(g.idle);
      for (const q of g.pieces) if (q.m) S2.scene.remove(q.m);
      groups.splice(i, 1);
    }
    return {
      add,
      groups,
      update(dt) {
        if (S2.mode !== "play") return;
        const p = S2.player.pos();
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = 3.5;
          if (groups.length < MAX_GROUPS) spawn();
        }
        for (let i = groups.length - 1; i >= 0; i--) {
          const g = groups[i];
          g.clock += dt;
          if (Math.hypot(g.x - p.x, g.z - p.z) > 160) {
            drop(i);
            continue;
          }
          for (const o of S2.vehicles) {
            if (o.destroyed || o.dead || o.fly || Math.abs(o.y) > 2 || Math.abs(g.x - o.x) > 14 || Math.abs(g.z - o.z) > 14) continue;
            if (Math.hypot(o.vx, o.vz) > 3) hit(g, o);
          }
          if (g.kind === "pins" && g.hits) chain(g);
          for (let k = g.pieces.length - 1; k >= 0; k--) {
            const q = g.pieces[k];
            if (q.age < 0) continue;
            q.age += dt;
            q.vy -= GRAVITY2 * dt;
            q.x += q.vx * dt;
            q.z += q.vz * dt;
            q.y += q.vy * dt;
            if (q.y < 0) {
              q.y = 0;
              q.vy = -q.vy * 0.35;
              q.vx *= 0.7;
              q.vz *= 0.7;
              q.spin *= 0.6;
            }
            q.m.position.set(q.x, q.y, q.z);
            q.m.rotation.x += q.spin * dt;
            q.m.rotation.z += q.spin * 0.6 * dt;
            if (q.age > LIFE - 0.5) q.m.scale.setScalar(Math.max(0.01, (LIFE - q.age) * 2));
            if (q.age > LIFE) {
              S2.scene.remove(q.m);
              g.pieces.splice(k, 1);
            }
          }
          if (!g.pieces.length) groups.splice(i, 1);
        }
      },
      clear() {
        while (groups.length) drop(0);
        spawnT = 4;
        stacks = 0;
      }
    };
  }
  var GRAVITY2, LIFE, MAX_GROUPS, BUILD;
  var init_smash = __esm({
    "games/arcade/eggs/smash.js"() {
      init_voxel();
      init_layout();
      init_dropzone();
      GRAVITY2 = 22;
      LIFE = 2.6;
      MAX_GROUPS = 4;
      BUILD = {
        carton: (b) => {
          b.box(0, 0, 0, 0.95, 0.85, 0.95, 12159573);
          b.box(0, 0.85, 0, 0.97, 0.05, 0.2, 14203274);
          b.box(0, 0.35, 0.48, 0.3, 0.25, 0.02, 16052969);
        },
        hay: (b) => {
          b.box(0, 0, 0, 1.3, 0.8, 0.9, 14728527);
          b.box(-0.35, 0, 0, 0.1, 0.82, 0.92, 10254894);
          b.box(0.35, 0, 0, 0.1, 0.82, 0.92, 10254894);
        },
        snowBody: (b) => b.box(0, 0, 0, 1.3, 1.1, 1.3, 15922936),
        snowHead: (b) => {
          b.box(0, 0, 0, 0.8, 0.75, 0.8, 15922936);
          b.box(0, 0.3, -0.5, 0.14, 0.14, 0.35, 15764011);
          b.box(-0.18, 0.48, -0.41, 0.1, 0.1, 0.02, 2303018);
          b.box(0.18, 0.48, -0.41, 0.1, 0.1, 0.02, 2303018);
          b.box(0, 0.75, 0, 0.55, 0.45, 0.55, 2303018);
        },
        pin: (b) => {
          b.box(0, 0, 0, 0.55, 0.9, 0.55, 16052969);
          b.box(0, 0.9, 0, 0.3, 0.2, 0.3, 14828860);
          b.box(0, 1.1, 0, 0.42, 0.4, 0.42, 16052969);
        },
        piggy: (b) => {
          b.box(0, 0.45, 0, 1.6, 1.3, 2.2, 15899568);
          b.box(0, 0.75, -1.3, 0.8, 0.6, 0.4, 15039895);
          for (const x of [-0.5, 0.5]) b.box(x, 1.75, -0.8, 0.35, 0.35, 0.2, 15039895);
          for (const x of [-0.55, 0.55]) for (const z of [-0.75, 0.75]) b.box(x, 0, z, 0.35, 0.5, 0.35, 15039895);
          b.box(0, 1.76, 0.1, 0.18, 0.05, 0.8, 2303018);
          b.box(0, 1.8, 0.1, 0.1, 0.45, 0.45, 16437836);
        }
      };
    }
  });

  // games/arcade/eggs/index.js
  function createEggs(S2) {
    const THREE = S2.ctx.THREE;
    const spots = /* @__PURE__ */ new Map();
    PLACES.forEach((d, i) => {
      let [cx, cz] = spotFor(i, biomeOf);
      while (spots.has(cx * 100003 + cz)) cz++;
      spots.set(cx * 100003 + cz, d);
    });
    const markers = [];
    const goldMat = new THREE.MeshBasicMaterial({ color: 16437836 }), whiteMat = new THREE.MeshBasicMaterial({ color: 16777215 });
    const geo = new THREE.BoxGeometry(1.7, 1.7, 1.7), geo2 = new THREE.BoxGeometry(0.8, 0.8, 0.8);
    const st = { rev: 0, idle: 0, spin: 0, lastYaw: 0, lastDestroy: 0, fast: 0, walk: 0, roof: 0, pumps: [], boost: 0, boostFull: false };
    const found = (id) => !!S2.save.eggs[id];
    const def = (id) => PLACES.find((d) => d.id === id) || EVENTS.find((d) => d.id === id);
    function grant(id) {
      if (found(id)) return;
      const d = def(id);
      S2.save.eggs[id] = 1;
      S2.events.emit("arcade:egg", { id });
      S2.econ.earn(d.reward || 500, null, { silent: true, noMul: true });
      let extra = "";
      if (d.unlockVeh) {
        S2.save.owned[d.unlockVeh] = S2.save.owned[d.unlockVeh] || { lvl: 0, paint: null };
        extra = " \u2014 v\xE9hicule secret d\xE9bloqu\xE9 !";
      }
      if (d.unlockChar) {
        S2.save.chars[d.unlockChar] = 1;
        extra = " \u2014 personnage secret d\xE9bloqu\xE9 !";
      }
      S2.ctx.ui.toast(`Easter egg ${Object.keys(S2.save.eggs).length}/${EGG_TOTAL} : ${d.name}${extra}`, { kind: "good", duration: 4500 });
      S2.ctx.save.set("p", S2.save);
    }
    const E = {
      total: EGG_TOTAL,
      grant,
      markers: () => markers,
      // cubes dorés actuellement dans le monde (repères et carte)
      eggAt: (cx, cz) => {
        const d = spots.get(cx * 100003 + cz);
        return d && !found(d.id) ? d : d ? { ...d, build: d.build, found: true } : null;
      },
      onCell(cx, cz, cell) {
        if (!cell.eggSpot || found(cell.eggSpot.def.id)) return;
        const d = cell.eggSpot.def, m = new THREE.Mesh(geo, goldMat), m2 = new THREE.Mesh(geo2, whiteMat);
        m.position.set(cell.eggSpot.x, d.h, cell.eggSpot.z);
        m.add(m2);
        S2.scene.add(m);
        markers.push({ m, d, cell, x: cell.eggSpot.x, z: cell.eggSpot.z, t: Math.random() * 6 });
      },
      onCellFree(cx, cz, cell) {
        for (let i = markers.length - 1; i >= 0; i--) if (markers[i].cell === cell) {
          S2.scene.remove(markers[i].m);
          markers.splice(i, 1);
        }
      },
      update(dt, t) {
        smash.update(dt);
        const e = S2.player.vehicle || S2.player.person;
        for (let i = markers.length - 1; i >= 0; i--) {
          const k = markers[i];
          k.t += dt;
          k.m.rotation.y = k.t * 2;
          k.m.rotation.x = 0.6;
          k.m.position.y = k.d.h + Math.sin(k.t * 2.4) * 0.25;
          if (e) {
            const dx = e.x - k.x, dz = e.z - k.z, d2 = dx * dx + dz * dz;
            if (d2 < 3600 && Math.random() < 0.06) S2.fx.sparks(k.x + (Math.random() - 0.5) * 2, k.d.h + Math.random() * 1.5, k.z + (Math.random() - 0.5) * 2, 1);
            if (d2 < 11 && Math.abs(e.y + (S2.player.vehicle ? 1.1 : 0.9) - k.d.h) < 2.8) {
              S2.fx.explosion(k.x, k.d.h - 0.5, k.z, 0.5);
              S2.fx.debris(k.x, k.d.h, k.z, [16437836, 16777215], 18, 1.2);
              S2.scene.remove(k.m);
              markers.splice(i, 1);
              grant(k.d.id);
            }
          }
        }
      },
      /** Exploits : appelé à chaque pas de jeu en partie. */
      tick(dt) {
        const v = S2.player.vehicle, p = S2.player.person, run = S2.run;
        if (v && !v.destroyed) {
          st.rev = v.speed < -3 ? st.rev + -v.speed * dt : 0;
          if (st.rev >= 300) grant("recul");
          st.idle = Math.abs(v.speed) < 0.5 && S2.wanted.level === 0 && !v.air ? st.idle + dt : 0;
          if (st.idle >= 45) grant("pause");
          if (v.air) {
            let dy = v.yaw - st.lastYaw;
            dy = Math.atan2(Math.sin(dy), Math.cos(dy));
            st.spin += Math.abs(dy);
            if (st.spin >= 4 * Math.PI) grant("vrille");
          } else st.spin = 0;
          st.lastYaw = v.yaw;
          st.fast = Math.abs(v.speed) * 3.6 > 100 ? st.fast + dt : st.fast;
          if (st.fast >= 60) grant("sansfrein");
          if (v.boosting) {
            if (v.nitro > 0.9) st.boostFull = true;
            if (st.boostFull && v.nitro < 0.04) {
              grant("nitro20");
              st.boostFull = false;
            }
          } else st.boostFull = false;
        }
        if (p) {
          st.walk += Math.hypot(p.vx, p.vz) * dt;
          if (st.walk >= 400) grant("pied");
        }
        if (run.time - st.lastDestroy >= 150) grant("pacifiste");
        if (run.biomes.size >= 6) grant("monde");
      },
      reset() {
        smash.clear();
        Object.assign(st, { rev: 0, idle: 0, spin: 0, lastDestroy: 0, fast: 0, walk: 0, roof: 0, pumps: [], boostFull: false });
      },
      view() {
        return [...PLACES.map((d) => ({ id: d.id, name: d.name, found: found(d.id), hint: "Une cachette quelque part dans le monde\u2026" })), ...EVENTS.map((d) => ({ id: d.id, name: d.name, found: found(d.id), hint: d.hint }))];
      }
    };
    const smash = createSmash(S2, grant);
    E.smash = smash;
    S2.events.on("arcade:drift", (e) => {
      if (e.dist >= 200) grant("drift200");
    });
    S2.events.on("arcade:jump", (e) => {
      if (e.dist >= 60) grant("saut60");
      if (e.onRoof && ++st.roof >= 3) grant("trio");
    });
    S2.events.on("arcade:chain", (e) => {
      if (e.count >= 5) grant("carambolage");
    });
    S2.events.on("arcade:wanted", (e) => {
      if (e.level >= 6) grant("max");
    });
    S2.events.on("arcade:destroyed", (e) => {
      if (e.byPlayer) st.lastDestroy = S2.run.time;
    });
    S2.events.on("arcade:prop", (e) => {
      st.lastDestroy = S2.run.time;
      if (e.type === "pump") {
        const t = S2.run.time;
        st.pumps = st.pumps.filter((x) => t - x < 6);
        st.pumps.push(t);
        if (st.pumps.length >= 3) grant("pompiers");
      }
    });
    return E;
  }
  var init_eggs = __esm({
    "games/arcade/eggs/index.js"() {
      init_defs2();
      init_smash();
      init_layout();
    }
  });

  // games/arcade/screens/hudzone.js
  function belowHud(x, y, halfW, halfH) {
    let right = 0, bottom = 0;
    for (const sel of [".ar-slotcap", ".ar-boost"]) {
      const n = document.querySelector(sel);
      if (!n) continue;
      const r = n.getBoundingClientRect();
      if (r.width) {
        right = Math.max(right, r.right);
        bottom = Math.max(bottom, r.bottom);
      }
    }
    return x - halfW < right && y - halfH < bottom ? bottom + halfH + 6 : y;
  }
  var init_hudzone = __esm({
    "games/arcade/screens/hudzone.js"() {
    }
  });

  // games/arcade/eggs/pickups.js
  function createPickups(S2) {
    const THREE = S2.ctx.THREE, list = [];
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const M = { repair: new THREE.MeshBasicMaterial({ color: 5748981 }), cash: new THREE.MeshBasicMaterial({ color: 6674074 }), nitro: new THREE.MeshBasicMaterial({ color: 16437836 }), white: new THREE.MeshBasicMaterial({ color: 16777215 }) };
    const beaconMat = new THREE.MeshBasicMaterial({ color: 16437836, transparent: true, opacity: 0.55, depthWrite: false });
    let spawnT = 3, beacon = null, challengeT = 20, label = null;
    const P2 = { beacon: () => beacon, items: () => list };
    function add(kind, x, z) {
      const m = new THREE.Mesh(geo, M[kind]);
      m.scale.set(1.1, 1.1, 1.1);
      const c = new THREE.Mesh(geo, M.white);
      c.scale.set(0.5, 1.15, 0.2);
      m.add(c);
      const c2 = c.clone();
      c2.scale.set(1.15, 0.5, 0.2);
      if (kind === "repair") m.add(c2);
      m.position.set(x, 1.4, z);
      S2.scene.add(m);
      list.push({ kind, m, x, z, t: Math.random() * 6 });
    }
    function clearBeacon() {
      if (beacon) {
        S2.scene.remove(beacon.m);
        if (beacon.m2) S2.scene.remove(beacon.m2);
        beacon = null;
      }
      S2.ctx.ui.hud.set("timer", null);
      if (label) label.style.display = "none";
    }
    function startChallenge(force) {
      const p = S2.player.pos();
      if (!S2.player.vehicle) return;
      const r0 = force ? 1 : Math.random();
      if (r0 < 0.2 && S2.target.start()) return;
      if (r0 >= 0.2 && r0 < 0.45 && S2.rescue.start()) return;
      const cand = S2.vehicles.find((v) => v.team === "civil" && !v.destroyed && !v.keep && Math.hypot(v.x - p.x, v.z - p.z) < 70);
      const delivery = !!cand && (force ? force === "delivery" : Math.random() < 0.3);
      const r = S2.world.roadSpawn(p.x, p.z, 120, 190);
      if (!r) return;
      const dist = Math.hypot(r.x - p.x, r.z - p.z), time = Math.round(dist / 15 + 22);
      const m = new THREE.Mesh(new THREE.BoxGeometry(5, 60, 5), beaconMat);
      m.position.set(r.x, 30, r.z);
      S2.scene.add(m);
      beacon = { m, x: r.x, z: r.z, time, left: time, kind: delivery ? "delivery" : "reach" };
      if (delivery) {
        beacon.target = cand;
        beacon.picked = false;
        beacon.left = time + 20;
        beacon.pick = { x: cand.x, z: cand.z };
      }
      S2.ctx.ui.toast(delivery ? "Livraison : vole la voiture marqu\xE9e puis apporte-la \xE0 la balise !" : `Balise : rejoins-la en ${time} s !`, { kind: "info", duration: 4e3 });
    }
    if (!document.querySelector(".ar-beacon-label")) {
      label = document.createElement("div");
      label.className = "ar-beacon-label";
      label.style.display = "none";
      document.getElementById("rw-ui").append(label);
    } else label = document.querySelector(".ar-beacon-label");
    const v3 = new THREE.Vector3();
    return Object.assign(P2, {
      start: (k) => startChallenge(k),
      update(dt, t) {
        const pp = S2.player.pos(), e = S2.player.vehicle || S2.player.person;
        spawnT -= dt;
        if (spawnT <= 0 && list.length < 5) {
          spawnT = 8 + Math.random() * 6;
          const r = S2.world.roadSpawn(pp.x, pp.z, 35, 85);
          if (r) {
            const k = Math.random();
            add(k < 0.4 ? "repair" : k < 0.75 ? "cash" : "nitro", r.x, r.z);
          }
        }
        for (let i = list.length - 1; i >= 0; i--) {
          const k = list[i];
          k.t += dt;
          k.m.rotation.y = k.t * 2.2;
          k.m.position.y = 1.4 + Math.sin(k.t * 3) * 0.2;
          const d = Math.hypot(k.x - pp.x, k.z - pp.z);
          if (d > 140) {
            S2.scene.remove(k.m);
            list.splice(i, 1);
            continue;
          }
          if (e && d < 2.6) {
            if (k.kind === "repair") {
              S2.items.repair = Math.min(3, S2.items.repair + 1);
              S2.ctx.ui.toast("Kit de r\xE9paration +1", { kind: "good" });
            } else if (k.kind === "cash") S2.econ.earn(180 + (Math.random() * 200 | 0), { x: k.x, y: 1.5, z: k.z });
            else {
              const v = S2.player.vehicle;
              if (v) v.nitro = 1;
              S2.ctx.ui.toast("Nitro recharg\xE9 !", { kind: "good" });
            }
            S2.fx.debris(k.x, 1.4, k.z, [16777215, 16437836], 8, 0.7);
            S2.scene.remove(k.m);
            list.splice(i, 1);
          }
        }
        if (!beacon) {
          if (!S2.rescue.active() && !S2.target.active()) challengeT -= dt;
          if (challengeT <= 0 && !S2.rescue.active() && !S2.target.active() && S2.mode === "play" && S2.wanted.level < 3) {
            challengeT = 55 + Math.random() * 30;
            startChallenge();
          }
        } else {
          beacon.left -= dt;
          beacon.m.rotation.y += dt;
          S2.ctx.ui.hud.set("timer", Math.max(0, Math.ceil(beacon.left)));
          const v = S2.player.vehicle, tgtX = beacon.kind === "delivery" && !beacon.picked ? beacon.target.x : beacon.x, tgtZ = beacon.kind === "delivery" && !beacon.picked ? beacon.target.z : beacon.z;
          if (beacon.kind === "delivery" && !beacon.picked && v && v === beacon.target) {
            beacon.picked = true;
            S2.ctx.ui.toast("Bien jou\xE9 ! Apporte-la \xE0 la balise.", { kind: "good" });
          }
          if (beacon.kind === "delivery" && !beacon.picked && (!beacon.target || beacon.target.dead || beacon.target.destroyed)) {
            S2.ctx.ui.toast("D\xE9fi rat\xE9 : la voiture est d\xE9truite.", { kind: "bad" });
            clearBeacon();
          } else if (v && (beacon.kind === "reach" || beacon.picked) && Math.hypot(v.x - beacon.x, v.z - beacon.z) < 7) {
            S2.events.emit(beacon.kind === "delivery" ? "arcade:delivery" : "arcade:beacon", {});
            const gain = 400 + Math.round(beacon.left * 10);
            S2.econ.earn(gain, { x: v.x, y: 1, z: v.z });
            S2.ctx.ui.toast(`D\xE9fi r\xE9ussi ! +${gain} $`, { kind: "good" });
            S2.fx.debris(beacon.x, 2, beacon.z, [16437836, 16777215], 24, 1.5);
            clearBeacon();
          } else if (beacon.left <= 0) {
            S2.ctx.ui.toast("D\xE9fi rat\xE9 : trop tard.", { kind: "bad" });
            clearBeacon();
          } else if (beacon) {
            S2.camera.updateMatrixWorld();
            v3.set(tgtX, 2, tgtZ).project(S2.camera);
            const W3 = window.innerWidth, H2 = window.innerHeight;
            let sx = (v3.x * 0.5 + 0.5) * W3, sy = (-v3.y * 0.5 + 0.5) * H2;
            const behind = v3.z > 1, m = 110;
            sx = Math.max(m, Math.min(W3 - m, behind ? W3 - sx : sx));
            sy = belowHud(sx, Math.max(m + 40, Math.min(H2 - m, sy)), 90, 14);
            label.style.display = "block";
            label.style.left = sx + "px";
            label.style.top = sy + "px";
            label.textContent = (beacon.kind === "delivery" && !beacon.picked ? "VOITURE " : "BALISE ") + Math.round(Math.hypot(tgtX - pp.x, tgtZ - pp.z)) + " m";
          }
        }
      },
      clear() {
        for (const k of list) S2.scene.remove(k.m);
        list.length = 0;
        clearBeacon();
        challengeT = 20;
        spawnT = 3;
      }
    });
  }
  var init_pickups = __esm({
    "games/arcade/eggs/pickups.js"() {
      init_hudzone();
      init_layout();
    }
  });

  // games/arcade/eggs/rescue.js
  function createRescue(S2) {
    const THREE = S2.ctx.THREE, v3 = new THREE.Vector3();
    const mats3 = { person: new THREE.MeshBasicMaterial({ color: 6674074, transparent: true, opacity: 0.5, depthWrite: false }), hospital: new THREE.MeshBasicMaterial({ color: 14830411, transparent: true, opacity: 0.5, depthWrite: false }) };
    let st = null, label = null;
    const column = (x, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(4, 70, 4), mat);
      m.position.set(x, 35, z);
      S2.scene.add(m);
      return m;
    };
    const dropLabel = () => {
      if (label) {
        label.remove();
        label = null;
      }
    };
    function end(ok, msg) {
      if (st) {
        if (st.mesh) S2.scene.remove(st.mesh);
        if (st.ped && !st.ped.dead) removePed(S2, st.ped);
      }
      st = null;
      dropLabel();
      S2.ctx.ui.hud.set("timer", null);
      if (msg) S2.ctx.ui.toast(msg, { kind: ok ? "good" : "bad", duration: 3e3 });
    }
    function spot(near) {
      const r = S2.world.roadSpawn(near.x, near.z, 110, 170);
      if (!r) return null;
      const off = (roadHalf(r.line) + 1.2) * (Math.random() < 0.5 ? 1 : -1);
      return { x: r.axis === "v" ? r.line * CELL + off : r.x, z: r.axis === "v" ? r.z : r.line * CELL + off };
    }
    return {
      active: () => !!st,
      target: () => st ? { x: st.x, z: st.z, kind: st.stage } : null,
      start() {
        const p = S2.player.pos();
        if (!S2.player.vehicle) return false;
        const a = spot(p);
        if (!a) return false;
        const ped = createPed(S2, { x: a.x, z: a.z, module: "civil", kind: "civil", team: "civil", hp: 1 });
        if (!ped) return false;
        ped.rescue = true;
        ped.ai = null;
        st = { stage: "fetch", x: a.x, z: a.z, ped, mesh: column(a.x, a.z, mats3.person), left: Math.round(30 + Math.hypot(a.x - p.x, a.z - p.z) / 9) };
        S2.ctx.ui.toast("Sauvetage : une personne a besoin d'aide ! Arr\xEAte-toi pr\xE8s d'elle (colonne verte).", { kind: "info", duration: 4500 });
        return true;
      },
      update(dt) {
        if (!st) return;
        const v = S2.player.vehicle, pp = S2.player.pos();
        st.left -= dt;
        S2.ctx.ui.hud.set("timer", Math.max(0, Math.ceil(st.left)));
        if (st.left <= 0) return end(false, "Sauvetage rat\xE9 : trop tard.");
        if (st.stage === "fetch" && st.ped.dead) return end(false, "Sauvetage rat\xE9.");
        if (v && !v.destroyed) {
          const d = Math.hypot(v.x - st.x, v.z - st.z);
          if (st.stage === "fetch" && d < 6 && Math.abs(v.speed) < 9) {
            removePed(S2, st.ped);
            st.ped = null;
            S2.scene.remove(st.mesh);
            const h2 = spot(pp) || { x: pp.x + 140, z: pp.z };
            st.stage = "carry";
            st.x = h2.x;
            st.z = h2.z;
            st.mesh = column(h2.x, h2.z, mats3.hospital);
            st.left = Math.round(22 + Math.hypot(h2.x - pp.x, h2.z - pp.z) / 10);
            S2.ctx.ui.toast("\xC0 bord ! Emm\xE8ne-la \xE0 l'h\xF4pital (colonne rouge).", { kind: "good", duration: 3500 });
          } else if (st.stage === "carry" && d < 9) {
            const gain = 450 + Math.round(st.left * 8);
            S2.events.emit("arcade:rescue", {});
            S2.econ.earn(gain, { x: v.x, y: 1, z: v.z });
            S2.fx.debris(st.x, 2, st.z, [14830411, 16777215], 20, 1.2);
            end(true, `Sauvetage r\xE9ussi ! +${gain} $`);
            return;
          }
        }
        S2.camera.updateMatrixWorld();
        v3.set(st.x, 3, st.z).project(S2.camera);
        if (!label) {
          label = document.createElement("div");
          label.className = "ar-beacon-label";
          document.getElementById("rw-ui").append(label);
        }
        const W3 = window.innerWidth, H2 = window.innerHeight, behind = v3.z > 1;
        let sx = (v3.x * 0.5 + 0.5) * W3, sy = (-v3.y * 0.5 + 0.5) * H2;
        sx = Math.max(110, Math.min(W3 - 230, behind ? W3 - sx : sx));
        sy = belowHud(sx, Math.max(130, Math.min(H2 - 130, sy)), 100, 14);
        label.style.left = sx + "px";
        label.style.top = sy + "px";
        label.style.background = st.stage === "fetch" ? "#2e9e5a" : "#c0392b";
        label.textContent = (st.stage === "fetch" ? "PERSONNE " : "H\xD4PITAL ") + Math.round(Math.hypot(st.x - pp.x, st.z - pp.z)) + " m";
      },
      clear() {
        end(false, null);
      }
    };
  }
  var init_rescue = __esm({
    "games/arcade/eggs/rescue.js"() {
      init_ped();
      init_layout();
      init_hudzone();
    }
  });

  // games/arcade/eggs/target.js
  function createTarget(S2) {
    const THREE = S2.ctx.THREE, v3 = new THREE.Vector3(), mat = new THREE.MeshBasicMaterial({ color: 15764011, transparent: true, opacity: 0.55, depthWrite: false });
    let st = null, label = null, mesh = null;
    const end = (ok, msg) => {
      if (st && st.v && !st.v.dead) {
        st.v.keep = false;
        st.v.target = false;
        if (!ok && st.v.ai) st.v.ai.cruise = 12;
      }
      if (mesh) {
        S2.scene.remove(mesh);
        mesh.geometry.dispose();
        mesh = null;
      }
      if (label) {
        label.remove();
        label = null;
      }
      st = null;
      S2.ctx.ui.hud.set("timer", null);
      if (msg) S2.ctx.ui.toast(msg, { kind: ok ? "good" : "bad", duration: 3e3 });
    };
    S2.events.on("arcade:destroyed", (e) => {
      if (!st || e.vehicle !== st.v) return;
      if (e.byPlayer) {
        const gain = 380 + Math.round(st.left * 7);
        S2.events.emit("arcade:target", {});
        S2.econ.earn(gain, { x: e.vehicle.x, y: 1, z: e.vehicle.z });
        end(true, `Cible d\xE9truite ! +${gain} $`);
      } else end(false, "Cible perdue : elle a \xE9t\xE9 d\xE9truite par un autre.");
    });
    return {
      active: () => !!st,
      target: () => st && st.v && !st.v.dead ? { x: st.v.x, z: st.v.z } : null,
      start() {
        const p = S2.player.pos();
        if (!S2.player.vehicle) return false;
        const sp = S2.world.roadSpawn(p.x, p.z, 90, 140);
        if (!sp) return false;
        const v = createVehicle2(S2, { kind: "civil", team: "civil", model: "sport", paint: 14830411, detail: "normal", hpMul: 1.2, x: sp.x, z: sp.z, yaw: sp.yaw });
        v.vx = -Math.sin(v.yaw) * 14;
        v.vz = -Math.cos(v.yaw) * 14;
        v.keep = true;
        v.target = true;
        v.reward = 0;
        S2.traffic.adopt(v, sp, 24);
        st = { v, left: 70 };
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 40, 2.4), mat);
        S2.scene.add(mesh);
        S2.ctx.ui.toast("Cible : d\xE9truis la voiture rouge marqu\xE9e avant la fin du chrono !", { kind: "info", duration: 4500 });
        return true;
      },
      update(dt) {
        if (!st) return;
        if (st.v.dead) return end(false, null);
        st.left -= dt;
        S2.ctx.ui.hud.set("timer", Math.max(0, Math.ceil(st.left)));
        if (st.left <= 0) return end(false, "Cible \xE9chapp\xE9e : trop tard.");
        mesh.position.set(st.v.x, 20, st.v.z);
        const pp = S2.player.pos(), dist = Math.hypot(st.v.x - pp.x, st.v.z - pp.z);
        if (dist > 260) return end(false, "Cible perdue de vue.");
        S2.camera.updateMatrixWorld();
        v3.set(st.v.x, 3, st.v.z).project(S2.camera);
        if (!label) {
          label = document.createElement("div");
          label.className = "ar-beacon-label";
          label.style.background = "#c9651a";
          document.getElementById("rw-ui").append(label);
        }
        const W3 = window.innerWidth, H2 = window.innerHeight, behind = v3.z > 1;
        let sx = (v3.x * 0.5 + 0.5) * W3, sy = (-v3.y * 0.5 + 0.5) * H2;
        sx = Math.max(110, Math.min(W3 - 230, behind ? W3 - sx : sx));
        sy = belowHud(sx, Math.max(130, Math.min(H2 - 130, sy)), 100, 14);
        label.style.left = sx + "px";
        label.style.top = sy + "px";
        label.textContent = "CIBLE " + Math.round(dist) + " m";
      },
      clear() {
        if (st && st.v && !st.v.dead) {
          st.v.keep = false;
        }
        end(false, null);
      }
    };
  }
  var init_target = __esm({
    "games/arcade/eggs/target.js"() {
      init_vehicle2();
      init_hudzone();
    }
  });

  // games/arcade/eggs/airdrop.js
  function createAirdrop(S2) {
    const THREE = S2.ctx.THREE, v3 = new THREE.Vector3();
    let timer = 28, heli = null, crate = null, label = null, badge = null;
    S2.boost = { shield: 0, speed: 0, speedK: 1 };
    const zone = createDropZone(S2);
    const crateGeo = (col) => {
      const b = new VB();
      b.box(0, 0, 0, 1.6, 1.4, 1.6, col);
      b.box(0, 1.4, 0, 1.7, 0.2, 1.7, 16052969);
      b.box(0, 0.5, 0, 1.7, 0.3, 1.7, 2303018);
      return b.geometry();
    };
    const chuteGeo = (col) => {
      const b = new VB();
      b.box(0, 5.2, 0, 5, 0.4, 5, col);
      b.box(0, 5.6, 0, 3.4, 0.35, 3.4, 16052969);
      b.box(0, 5.95, 0, 1.8, 0.3, 1.8, col);
      for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) b.box(x * 0.6, 1.5, z * 0.6, 0.08, 3.7, 0.08, 2303018);
      return b.geometry();
    };
    const beamGeo = new THREE.CylinderGeometry(0.9, 0.9, 46, 10, 1, true).translate(0, 23, 0);
    const ringGeo = new THREE.RingGeometry(2.3, 3.1, 28).rotateX(-Math.PI / 2).translate(0, 0.14, 0);
    function marker(col, x, z) {
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
      const g = new THREE.Group(), ring = new THREE.Mesh(ringGeo, mat);
      g.add(new THREE.Mesh(beamGeo, mat), ring);
      g.position.set(x, 0, z);
      S2.scene.add(g);
      return { g, ring, mat };
    }
    const roll = () => {
      let r = Math.random() * 100;
      for (const x of RARITY2) {
        r -= x.w;
        if (r <= 0) return x;
      }
      return RARITY2[0];
    };
    const dropLabel = () => {
      if (label) {
        label.remove();
        label = null;
      }
    };
    function applyBoost(r, v) {
      const b = S2.boost;
      if (r.id === "common") {
        S2.items.repair = Math.min(3, S2.items.repair + 1);
        if (v) v.nitro = Math.min(1, v.nitro + 0.5);
      } else if (r.id === "rare") {
        if (v) v.nitro = 1;
        b.speed = 15;
        b.speedK = 1.12;
      } else if (r.id === "epic") {
        b.shield = 12;
        if (v) {
          v.nitro = 1;
          v.repair(v.maxHp * 0.5);
        }
      } else {
        b.shield = 20;
        b.speed = 20;
        b.speedK = 1.2;
        if (v) {
          v.nitro = 1;
          v.repair(v.maxHp);
        }
        S2.econ.earn(600, v ? { x: v.x, y: 2, z: v.z } : null, { noMul: true });
      }
      S2.events.emit("arcade:boost", { rarity: r.id });
    }
    function endCrate() {
      if (crate) {
        S2.scene.remove(crate.m, crate.mark.g);
        crate.mark.mat.dispose();
        crate = null;
      }
      dropLabel();
    }
    function newHeli() {
      const p = S2.player.pos(), a = Math.random() * 6.283;
      const v = createVehicle2(S2, { kind: "supply", team: "neutral", model: "heli_police", paint: 6674074, hpMul: 2, x: p.x + Math.cos(a) * 170, z: p.z + Math.sin(a) * 170, yaw: a + Math.PI });
      v.place(v.x, v.z, a + Math.PI, 14);
      v.state.targetAlt = 14;
      v.keep = true;
      v.invulnerable = true;
      v.siren = false;
      v.reward = 0;
      const sp = S2.player.vehicle, lead = sp ? 3.5 : 0;
      v.supply = { tx: p.x + (sp ? sp.vx : 0) * lead + (Math.random() - 0.5) * 30, tz: p.z + (sp ? sp.vz : 0) * lead + (Math.random() - 0.5) * 30, dropped: false, t: 0 };
      heli = v;
      S2.ctx.ui.toast("H\xE9licopt\xE8re de ravitaillement en approche : une caisse va tomber !", { kind: "info", duration: 3500 });
    }
    function aim(su) {
      const p = S2.player.pos(), spot = zone.find(su.tx, su.tz) || zone.find(p.x, p.z);
      if (spot) {
        su.tx = spot.x;
        su.tz = spot.z;
      }
      su.aimed = !!spot;
    }
    const geos2 = /* @__PURE__ */ new Map();
    const cached = (kind, make, col) => {
      const k = kind + col;
      if (!geos2.has(k)) geos2.set(k, make(col));
      return geos2.get(k);
    };
    function drop(spot) {
      const r = roll(), g = new THREE.Group(), box2 = new THREE.Mesh(cached("caisse", crateGeo, r.col), materials().solid), chute = new THREE.Mesh(cached("voile", chuteGeo, r.col), materials().solid);
      box2.castShadow = chute.castShadow = true;
      g.add(box2, chute);
      g.position.set(heli.x, heli.y - 1.5, heli.z);
      S2.scene.add(g);
      crate = { m: g, chute, mark: marker(r.col, spot.x, spot.z), r, y: heli.y - 1.5, x: spot.x, z: spot.z, fromX: heli.x, fromZ: heli.z, t: 0, landed: false };
      S2.ctx.ui.toast(`Largage ! Caisse ${r.name}`, { kind: r.id === "common" ? "info" : "good", duration: 3500 });
    }
    const tag = (txt, css, x, z) => {
      S2.camera.updateMatrixWorld();
      v3.set(x, 5.5, z).project(S2.camera);
      if (!label) {
        label = document.createElement("div");
        label.className = "ar-beacon-label";
        document.getElementById("rw-ui").append(label);
      }
      const W3 = window.innerWidth, H2 = window.innerHeight, behind = v3.z > 1;
      let sx = (v3.x * 0.5 + 0.5) * W3, sy = (-v3.y * 0.5 + 0.5) * H2;
      if (behind) {
        sx = W3 - sx;
        sy = H2 - sy;
      }
      const off = behind || sx < 0 || sx > W3 || sy < 0 || sy > H2, angle = Math.atan2(sy - H2 / 2, sx - W3 / 2);
      label.textContent = txt;
      if (off) {
        const a = document.createElement("i");
        a.className = "ar-arrow";
        a.style.transform = `rotate(${angle}rad)`;
        label.prepend(a);
      }
      const hw = (label.offsetWidth || 240) / 2 + 8;
      sx = Math.max(hw, Math.min(W3 - hw, sx));
      sy = belowHud(sx, Math.max(130, Math.min(H2 - 130, sy)), hw, 14);
      label.style.left = sx + "px";
      label.style.top = sy + "px";
      label.style.background = css;
    };
    function showBadge() {
      const b = S2.boost, parts = [];
      if (b.shield > 0) parts.push(`BOUCLIER ${Math.ceil(b.shield)} s`);
      if (b.speed > 0) parts.push(`VITESSE ${Math.ceil(b.speed)} s`);
      if (!parts.length) {
        if (badge) {
          badge.remove();
          badge = null;
        }
        return;
      }
      if (!badge) {
        badge = document.createElement("div");
        badge.className = "ar-boost";
        document.getElementById("rw-ui").append(badge);
      }
      badge.textContent = parts.join("  \xB7  ");
    }
    return {
      target: () => crate ? { x: crate.x, z: crate.z, rarity: crate.r.id } : null,
      update(dt) {
        const b = S2.boost;
        b.shield = Math.max(0, b.shield - dt);
        b.speed = Math.max(0, b.speed - dt);
        showBadge();
        if (S2.mode !== "play") return;
        const pl = S2.player.pos(), e = S2.player.vehicle || S2.player.person;
        timer -= dt;
        if (timer <= 0 && !heli && !crate && S2.player.vehicle) {
          newHeli();
          timer = 55 + Math.random() * 40;
        }
        if (heli) {
          const v = heli, s = v.state, su = v.supply;
          su.t += dt;
          if (!su.dropped && !su.aimed && su.t >= (su.retry || 0) && Math.hypot(su.tx - v.x, su.tz - v.z) < 70) {
            aim(su);
            su.retry = su.t + 0.5;
          }
          const tx = su.dropped ? pl.x + Math.cos(su.t) * 400 : su.tx, tz = su.dropped ? pl.z + Math.sin(su.t) * 400 : su.tz, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
          v.ctrl.steer = Math.max(-1, Math.min(1, -wrap3(Math.atan2(-dx, -dz) - s.yaw) * 1.8));
          v.ctrl.throttle = su.dropped ? 1 : d > 25 ? 1 : 0.3;
          v.ctrl.lift = Math.max(-1, Math.min(1, (14 - s.alt) * 0.5));
          if (!su.dropped && su.aimed && d < 14) {
            if (zone.ok(su.tx, su.tz)) {
              su.dropped = true;
              su.t = 0;
              drop({ x: su.tx, z: su.tz });
            } else aim(su);
          }
          if (Math.hypot(v.x - pl.x, v.z - pl.z) > 260 || su.t > 40) {
            removeVehicle(S2, v);
            heli = null;
          }
        }
        if (crate) {
          const c = crate;
          c.t += dt;
          if (!c.landed) {
            c.y -= 3.6 * dt;
            if (c.y <= 0.9) {
              c.y = 0.9;
              c.landed = true;
              c.chute.visible = false;
              S2.fx.sparks(c.x, 0.5, c.z, 8);
            }
          }
          const k = Math.min(1, c.t / 1.2);
          c.m.position.set(c.fromX + (c.x - c.fromX) * k, c.landed ? 0.9 + Math.sin(c.t * 3) * 0.12 : c.y, c.fromZ + (c.z - c.fromZ) * k);
          c.m.rotation.y += dt * (c.landed ? 1.2 : 0.3);
          const pulse = 1 + Math.sin(c.t * 5) * 0.14;
          c.mark.ring.scale.set(pulse, 1, pulse);
          c.mark.mat.opacity = c.landed ? 0.38 : 0.55;
          const d = e ? Math.hypot(e.x - c.x, e.z - c.z) : 999;
          if (c.landed && e && d < 3.6 && Math.abs(e.y - 0) < 3) {
            applyBoost(c.r, S2.player.vehicle);
            S2.fx.debris(c.x, 1.2, c.z, [c.r.col, 16777215], 22, 1.2);
            S2.ctx.ui.toast(c.r.id === "common" ? "Caisse commune : +1 kit de soin, nitro +50 %" : c.r.id === "rare" ? "Caisse RARE : nitro plein, vitesse +12 % (15 s)" : c.r.id === "epic" ? "Caisse \xC9PIQUE : bouclier 12 s, r\xE9paration 50 %, nitro plein" : "Caisse L\xC9GENDAIRE : bouclier 20 s, vitesse +20 %, r\xE9paration totale, +600 $", { kind: "good", duration: 4500 });
            endCrate();
          } else if (c.t > 75) {
            endCrate();
          } else tag(`CAISSE ${c.r.name} ${Math.round(Math.hypot(c.x - pl.x, c.z - pl.z))} m`, c.r.css, c.x, c.z);
        }
      },
      clear() {
        endCrate();
        if (heli && !heli.dead) removeVehicle(S2, heli);
        heli = null;
        S2.boost.shield = S2.boost.speed = 0;
        timer = 28;
        showBadge();
      }
    };
  }
  var RARITY2, wrap3;
  var init_airdrop = __esm({
    "games/arcade/eggs/airdrop.js"() {
      init_vehicle2();
      init_voxel();
      init_voxel();
      init_dropzone();
      init_hudzone();
      RARITY2 = [
        { id: "common", name: "COMMUNE", w: 55, col: 13225684, css: "#7d8a94" },
        { id: "rare", name: "RARE", w: 30, col: 5748981, css: "#2b7fc4" },
        { id: "epic", name: "\xC9PIQUE", w: 11, col: 7755718, css: "#5a3fa8" },
        { id: "legendary", name: "L\xC9GENDAIRE", w: 4, col: 16437836, css: "#c9971a" }
      ];
      wrap3 = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    }
  });

  // games/arcade/traffic/ramp-trucks.js
  function truckGeometry() {
    const b = new VB();
    b.box(0, 0.55, 0, 2.6, 0.4, L - 0.6, 2303018);
    for (const z of [-L / 2 + 1.3, 0.8, L / 2 - 1.6]) for (const s of [-1, 1]) {
      b.box(s * 1.55, 0, z, 0.6, 1.25, 1.25, 1776416);
      b.box(s * 1.88, 0.4, z, 0.08, 0.45, 0.45, 13225684);
    }
    b.box(0, 0.95, -L / 2 + 1.25, 2.8, 1.35, 2.2, 15764011);
    b.box(0, 1.7, -L / 2 + 0.12, 2.5, 0.55, 0.1, 3887976);
    for (const s of [-1, 1]) b.box(s * 1, 1.05, -L / 2 + 0.12, 0.4, 0.22, 0.1, 16774064);
    b.wedge(0, 0.12, 0, W2, H - 0.12, L, 16437836, { yaw: Math.PI });
    for (let i = 0; i < 8; i++) {
      const u = -L / 2 + (i + 0.5) * L / 8, h2 = H * (i + 0.5) / 8;
      for (const s of [-1, 1]) b.box(s * (W2 / 2 + 0.08), Math.max(0.05, h2 - 0.45), -u, 0.18, 0.75, L / 8, 14837848);
      b.box(0, h2 + 0.02, -u, 0.5, 0.06, L / 16, 2303018);
    }
    b.box(0, 0.02, L / 2 - 0.15, W2, 0.16, 0.3, 16052969);
    for (const s of [-1, 1]) b.box(s * 1.3, 0.35, L / 2 + 0.02, 0.4, 0.2, 0.1, 16726832);
    const g = b.geometry();
    g.userData.shared = true;
    return g;
  }
  function createRampTrucks(S2) {
    const THREE = S2.ctx.THREE, list = [];
    let geo = null, spawnT = 1.5;
    const max = () => S2.ctx.perf.tier.maxCars >= 14 ? 3 : 2;
    function local(t, x, z) {
      const fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw), dx = x - t.x, dz = z - t.z;
      return { u: dx * fx + dz * fz, v: -dx * fz + dz * fx, fx, fz };
    }
    const heightAt = (u) => H * Math.max(0, Math.min(1, (u + L / 2) / L));
    function spawn() {
      const p = S2.player.pos(), sp = S2.world.roadSpawn(p.x, p.z, list.length ? 55 : 35, 105);
      if (!sp) return;
      for (const o of list) if (Math.hypot(o.x - sp.x, o.z - sp.z) < 45) return;
      for (const v of S2.vehicles) if (Math.hypot(v.x - sp.x, v.z - sp.z) < 10) return;
      if (!geo) geo = truckGeometry();
      const mesh = new THREE.Mesh(geo, materials().solid);
      mesh.castShadow = true;
      S2.scene.add(mesh);
      const off = S2.world.laneOffset(sp.line);
      const t = { mesh, x: sp.x, z: sp.z, dir: sp.dir, yaw: yawOf(sp.dir), line: sp.line, off, next: 0 };
      t.next = nextCross(t);
      mesh.position.set(t.x, 0, t.z);
      mesh.rotation.y = t.yaw;
      list.push(t);
    }
    function nextCross(t) {
      const [dx, dz] = DIRS2[t.dir], a = dx ? t.x : t.z, s = dx || dz;
      return (s > 0 ? Math.floor(a / CELL + 0.01) + 1 : Math.ceil(a / CELL - 0.01) - 1) * CELL;
    }
    function turnAt(t) {
      const horizontal = DIRS2[t.dir][0] !== 0, i = horizontal ? Math.round(t.next / CELL) : t.line, j = horizontal ? t.line : Math.round(t.next / CELL);
      const arm = [hasV(i, j - 1), hasH(i, j), hasV(i, j), hasH(i - 1, j)];
      const turns = [1, 3].map((k) => (t.dir + k) % 4).filter((d) => arm[d]);
      let nd = t.dir;
      if (!arm[t.dir] || turns.length && Math.random() < 0.2) nd = turns.length ? turns[Math.random() * turns.length | 0] : (t.dir + 2) % 4;
      t.dir = nd;
      t.line = nd % 2 ? j : i;
      t.off = S2.world.laneOffset(t.line);
      const [dx, dz] = DIRS2[nd];
      t.next = dx ? (i + (dx > 0 ? 1 : -1)) * CELL : (j + (dz > 0 ? 1 : -1)) * CELL;
    }
    function shove(api, v) {
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
      for (const k of [-1, 0, 1]) {
        const h2 = api.blockedAt(v.x + fx * v.cz * k, v.z + fz * v.cz * k, v.r, v.y);
        if (!h2) continue;
        v.x += h2.nx * 0.14;
        v.z += h2.nz * 0.14;
        const vn = v.vx * h2.nx + v.vz * h2.nz;
        if (vn < SPEED * 0.8) {
          v.vx += h2.nx * (SPEED * 0.8 - vn);
          v.vz += h2.nz * (SPEED * 0.8 - vn);
        }
      }
    }
    return {
      list,
      /** Hauteur de la benne sous (x, z) pour un véhicule à la hauteur y (0 si on n'est pas dessus). */
      groundAt(x, z, y) {
        let h2 = 0;
        for (const t of list) {
          const { u, v } = local(t, x, z);
          if (Math.abs(v) > W2 / 2 || u < -L / 2 || u > L / 2) continue;
          const k = heightAt(u);
          if (k <= y + 0.9) h2 = Math.max(h2, k);
        }
        return h2;
      },
      /** Flancs et cabine pleins : normale de sortie pour un point qui heurte un camion par le côté ou par l'avant. */
      blockedAt(x, z, r, y) {
        for (const t of list) {
          const { u, v, fx, fz } = local(t, x, z);
          if (Math.abs(v) >= W2 / 2 + r || u <= -L / 2 + 2.6 || u >= L / 2 + r) continue;
          if (y >= heightAt(Math.min(u, L / 2)) - 0.9) continue;
          const side = W2 / 2 + r - Math.abs(v), front = L / 2 + r - u, s = v >= 0 ? 1 : -1;
          return side < front ? { nx: -fz * s, nz: fx * s } : { nx: fx, nz: fz };
        }
        return null;
      },
      near: (x, z) => list.some((t) => Math.hypot(t.x - x, t.z - z) < L),
      update(dt) {
        const p = S2.player.pos();
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = 1.2;
          if (list.length < max()) spawn();
        }
        for (let n = list.length - 1; n >= 0; n--) {
          const t = list[n];
          if (Math.hypot(t.x - p.x, t.z - p.z) > 170) {
            S2.scene.remove(t.mesh);
            list.splice(n, 1);
            continue;
          }
          const [dx, dz] = DIRS2[t.dir], s = dx || dz;
          if (s * ((dx ? t.x : t.z) - t.next) >= 0) turnAt(t);
          const [ndx, ndz] = DIRS2[t.dir];
          t.x += ndx * SPEED * dt;
          t.z += ndz * SPEED * dt;
          const lane = t.line * CELL + (ndx ? ndx * t.off : -ndz * t.off);
          if (ndx) t.z += Math.max(-5 * dt, Math.min(5 * dt, lane - t.z));
          else t.x += Math.max(-5 * dt, Math.min(5 * dt, lane - t.x));
          t.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, wrap4(yawOf(t.dir) - t.yaw)));
          t.mesh.position.set(t.x, 0, t.z);
          t.mesh.rotation.y = t.yaw;
        }
        for (const v of S2.vehicles) if (!v.fly && !v.dead) shove(this, v);
      },
      clear() {
        for (const t of list) S2.scene.remove(t.mesh);
        list.length = 0;
        spawnT = 1.5;
      }
    };
  }
  var L, W2, H, SPEED, yawOf, wrap4;
  var init_ramp_trucks = __esm({
    "games/arcade/traffic/ramp-trucks.js"() {
      init_voxel();
      init_layout();
      init_gen();
      L = 11;
      W2 = 3.4;
      H = 3.4;
      SPEED = 7;
      yawOf = (d) => Math.atan2(-DIRS2[d][0], -DIRS2[d][1]);
      wrap4 = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    }
  });

  // games/arcade/police/arrest.js
  function createArrest(S2) {
    let phase = "", t = 0, clock = 0, cops = [], driver = null, ride = null, gauge = null, warned = false, anchor = null;
    function showGauge(k, text) {
      if (k == null) {
        if (gauge) {
          gauge.remove();
          gauge = null;
        }
        return;
      }
      if (!gauge) {
        gauge = document.createElement("div");
        gauge.className = "ar-arrest";
        gauge.append(document.createElement("b"), document.createElement("i"));
        document.getElementById("rw-ui").append(gauge);
      }
      gauge.firstChild.textContent = text;
      gauge.lastChild.style.setProperty("--v", k.toFixed(2));
    }
    function release() {
      for (const c of cops) if (!c.dead) {
        c.arrest = false;
        c.rescue = false;
        c.ai = { range: 14, shoot: 1.2, soldier: false };
      }
      cops = [];
      phase = "";
      t = 0;
      clock = 0;
      warned = false;
      showGauge(null);
    }
    function clear2() {
      for (const c of cops) if (!c.dead) removePed(S2, c);
      if (driver && !driver.dead) removePed(S2, driver);
      cops = [];
      driver = null;
      ride = null;
      anchor = null;
      phase = "";
      t = 0;
      clock = 0;
      warned = false;
      showGauge(null);
    }
    const cruisers = (e, max) => S2.vehicles.filter((c) => c.team === "law" && !c.destroyed && !c.fly && !c.dead && Math.hypot(c.x - e.x, c.z - e.z) < max).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z));
    function hold(e) {
      for (const c of cruisers(e, 16)) {
        c.ctrl.throttle = 0;
        c.ctrl.steer = 0;
        c.ctrl.nitro = false;
        c.ctrl.handbrake = true;
        c.vx *= 0.85;
        c.vz *= 0.85;
      }
    }
    const enlist = (c, car) => {
      c.arrest = true;
      c.rescue = true;
      c.ai = { arrest: true };
      c.car = car;
      cops.push(c);
    };
    function sendCops(e) {
      const cars = cruisers(e, 40);
      if (!cars.length) {
        for (const q of S2.peds.filter((q2) => q2.team === "law" && !q2.arrest && q2.state === "walk" && Math.hypot(q2.x - e.x, q2.z - e.z) < 8).slice(0, 2)) enlist(q, null);
        return cops.length > 0;
      }
      for (let k = 0; k < 2; k++) {
        const car = cars[k] || cars[0], at = door(car, k === 1 && !cars[1] ? -1 : 1);
        const c = createPed(S2, { x: at.x, z: at.z, module: "cop", kind: "cop", team: "law", gun: false, hp: 3, speed: 5.5 });
        if (!c) continue;
        enlist(c, car);
        S2.fx.debris(at.x, 1.1, at.z, [1916810, 16052969], 5, 0.3);
      }
      return cops.length > 0;
    }
    function goTo(p, x, z, k, dt, near = 0.6) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < near) {
        movePed(S2, p, 0, 0, 1, dt, true);
        return true;
      }
      movePed(S2, p, x - p.x, z - p.z, k, dt);
      return false;
    }
    const face = (p, x, z) => {
      p.yaw = Math.atan2(p.x - x, p.z - z);
    };
    function lockPlayer(v, p) {
      if (v) {
        v.ctrl.throttle = 0;
        v.ctrl.steer = 0;
        v.ctrl.nitro = false;
        v.ctrl.handbrake = true;
        v.vx *= 0.7;
        v.vz *= 0.7;
      } else if (p) {
        if (!anchor) anchor = { x: p.x, z: p.z };
        p.x = anchor.x;
        p.z = anchor.z;
        p.vx = p.vz = 0;
        if (phase === "escort" && p.group) p.group.visible = false;
      }
      S2.police.proj.clear();
    }
    return {
      phase: () => phase,
      progress: () => phase ? 1 : Math.min(1, t / FILL),
      update(dt) {
        if (phase === "done") return;
        const v = S2.player.vehicle, p = S2.player.person, e = v || p;
        if (!e || S2.save.spectator || S2.protect || v && v.destroyed || phase !== "escort" && S2.wanted.level < 2) {
          if (phase || t > 0) release();
          return;
        }
        const speed = v ? Math.abs(v.speed) : Math.hypot(p.vx, p.vz);
        if (!phase) {
          const near = cruisers(e, 9).length + S2.peds.filter((q) => q.team === "law" && !q.arrest && Math.hypot(q.x - e.x, q.z - e.z) < 3).length;
          if (speed < ESCAPE && near) t += dt * (near > 1 ? 1 : 0.6);
          else t = Math.max(0, t - dt * 2.5);
          if (t <= 0) {
            warned = false;
            showGauge(null);
            return;
          }
          hold(e);
          showGauge(Math.min(1, t / FILL), "ARRESTATION");
          if (!warned && t > 0.3) {
            warned = true;
            S2.ctx.ui.toast("Encercl\xE9 ! Red\xE9marre ou tu es arr\xEAt\xE9 !", { kind: "bad", duration: 2500 });
          }
          if (t >= FILL && sendCops(e)) {
            phase = "walk";
            clock = 0;
          }
          return;
        }
        clock += dt;
        hold(e);
        cops = cops.filter((c) => !c.dead);
        if (!cops.length && phase !== "escort") {
          release();
          return;
        }
        if (phase === "walk") {
          if (speed > ESCAPE) {
            S2.ctx.ui.toast("Tu leur \xE9chappes !", { kind: "good", duration: 2e3 });
            release();
            return;
          }
          let first = false;
          cops.forEach((c, k) => {
            const at = v ? door(v, k ? -1 : 1) : { x: e.x + (k ? -1 : 1), z: e.z };
            if (goTo(c, at.x, at.z, 1.2, dt)) {
              face(c, e.x, e.z);
              if (!k) first = true;
            }
          });
          showGauge(1, "ARRESTATION");
          if (first || clock > WALK_MAX && Math.hypot(cops[0].x - e.x, cops[0].z - e.z) < 8) {
            phase = "pull";
            clock = 0;
            S2.ctx.ui.toast("\xAB Sors de l\xE0 ! \xBB", { kind: "bad", duration: 1800 });
          } else if (clock > WALK_MAX) release();
          return;
        }
        if (phase === "pull") {
          lockPlayer(v, p);
          for (const c of cops) {
            movePed(S2, c, 0, 0, 1, dt, true);
            face(c, e.x, e.z);
          }
          if (clock < PULL) return;
          const at = v ? door(v) : { x: p.x, z: p.z };
          const look = (CHARACTERS.find((c) => c.id === S2.save.selChar) || CHARACTERS[0]).look;
          driver = createPed(S2, { x: at.x, z: at.z, look, kind: "arrested", team: "arrest", speed: 2.6 });
          if (driver) driver.rescue = true;
          if (v) S2.fx.debris(v.x, 1.4, v.z, [10475503, 16052969], 8, 0.4);
          else if (p.group) p.group.visible = false;
          ride = cops[0].car && !cops[0].car.dead ? cops[0].car : cruisers(e, 60)[0] || null;
          anchor = null;
          phase = "escort";
          clock = 0;
          return;
        }
        lockPlayer(v, p);
        let there = !driver || !ride;
        if (!there) {
          const to = door(ride);
          there = goTo(driver, to.x, to.z, 1, dt, 0.9);
        }
        if (driver) cops.forEach((c, k) => goTo(c, driver.x + (k ? -0.9 : 0.9), driver.z + 0.6, 1.3, dt, 0.4));
        if (there || clock > ESCORT_MAX) {
          if (driver && !driver.dead) removePed(S2, driver);
          driver = null;
          phase = "done";
          showGauge(null);
          S2.onPlayerDeath("Arr\xEAt\xE9 !");
        }
      },
      clear: clear2
    };
  }
  var FILL, PULL, ESCAPE, WALK_MAX, ESCORT_MAX, door;
  var init_arrest = __esm({
    "games/arcade/police/arrest.js"() {
      init_ped();
      init_characters();
      FILL = 1.3;
      PULL = 0.9;
      ESCAPE = 4.5;
      WALK_MAX = 7;
      ESCORT_MAX = 4;
      door = (v, side = 1, d = v.m.w * 0.5 + 0.7) => ({ x: v.x - Math.cos(v.yaw) * d * side, z: v.z + Math.sin(v.yaw) * d * side });
    }
  });

  // games/arcade/economy/index.js
  function createEconomy(S2) {
    let pend = 0, pendPos = null, cd = 0;
    return {
      /** Gagne de l'argent (× bonus de personnage/véhicule sauf noMul) ; billets animés depuis (x, z) du monde si fourni. */
      earn(n, at, o = {}) {
        if (n <= 0) return 0;
        if (!o.noMul) n = Math.round(n * (S2.perk.cashMul || 1) * (S2.player.vehicle && S2.player.vehicle.def.cashMul || 1));
        S2.save.cash += n;
        S2.run.cash += n;
        S2.run.score += n;
        S2.ctx.ui.hud.set("cash", S2.save.cash);
        S2.ctx.save.set("p", S2.save);
        if (at && !o.silent) {
          pend += n;
          pendPos = at;
        }
        return n;
      },
      spend(n) {
        if (S2.save.cash < n) return false;
        S2.save.cash -= n;
        S2.ctx.ui.hud.set("cash", S2.save.cash);
        S2.ctx.save.set("p", S2.save);
        return true;
      },
      update(dt) {
        cd -= dt;
        if (pend > 0 && cd <= 0 && pendPos) {
          const px = S2.project(pendPos.x, pendPos.y ?? 1, pendPos.z);
          if (px) S2.ctx.ui.banknote(px, pend);
          pend = 0;
          cd = 0.22;
        }
      }
    };
  }
  var DEFAULT_SAVE;
  var init_economy = __esm({
    "games/arcade/economy/index.js"() {
      DEFAULT_SAVE = () => ({ cash: 0, best: 0, selVeh: "compact", spectator: false, selChar: "max", owned: { compact: { lvl: 0, paint: null } }, chars: { max: 1 }, eggs: {}, missions: {}, stats: { runs: 0, destroyed: 0, time: 0 }, repairKits: 1 });
    }
  });

  // games/arcade/garage/stage.js
  function createStage(ctx2) {
    const THREE = ctx2.THREE;
    let canvas = null, r = null;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 640 / 440, 0.1, 300);
    scene.add(new THREE.HemisphereLight(16777215, 10134965, 0.95));
    const sun = new THREE.DirectionalLight(16777215, 0.95);
    sun.position.set(-6, 10, 8);
    scene.add(sun);
    const holder = new THREE.Group();
    scene.add(holder);
    let cur = null, spin = 0.6, curKey = "", mv = null;
    const mats3 = () => materials();
    function clear2() {
      while (holder.children.length) holder.remove(holder.children[0]);
    }
    function fit(l, w, h2, aspect, tight) {
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
      const diag = Math.hypot(l, w), d = tight ? Math.max(diag * 1.12, h2 * 2.3) : Math.max(diag * (aspect > 1.6 ? 1.75 : 1.5), h2 * 3.2);
      cam.position.set(d * 0.55, d * 0.42 + h2 * 0.2, d * 0.8);
      cam.lookAt(0, h2 * 0.38, 0);
    }
    function frame(obj, aspect) {
      const box2 = new THREE.Box3().setFromObject(obj), h2 = box2.max.y - box2.min.y, mid = (box2.max.y + box2.min.y) / 2;
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
      const d = h2 * 0.62 / Math.tan(cam.fov * Math.PI / 360);
      cam.position.set(d * 0.45, mid + d * 0.2, d * 0.87);
      cam.lookAt(0, mid, 0);
    }
    const api = {
      get canvas() {
        return canvas;
      },
      /** Crée le rendu supplémentaire si besoin (renvoie false sans GPU). */
      ensure() {
        if (r) return true;
        canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 440;
        canvas.className = "ar-stage";
        try {
          r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
        } catch (e) {
          r = null;
          return false;
        }
        r.setClearColor(0, 0);
        r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        r.setSize(640, 440, false);
        r.outputEncoding = THREE.sRGBEncoding;
        return true;
      },
      /** Vide la scène (le rendu est conservé, les vignettes déjà dessinées restent). */
      release() {
        if (!r) return;
        if (mv) {
          mv.dispose();
          mv = null;
        }
        clear2();
        cur = null;
        curKey = "";
      },
      showVehicle(model, paint) {
        const k = "v" + model + paint;
        if (k === curKey) return;
        curKey = k;
        clear2();
        if (mv) {
          mv.dispose();
          mv = null;
        }
        mv = createVehicle(ctx2, { model, style: "voxel", color: paint, detail: "normal", halos: false, parent: false });
        mv.group.rotation.set(0, 0, 0);
        holder.add(mv.group);
        const d = mv.dims;
        fit(d.length, d.width, d.height, 640 / 440);
        cur = mv.group;
      },
      showPerson(look) {
        const k = "p" + JSON.stringify(look);
        if (k === curKey) return;
        curKey = k;
        clear2();
        if (mv) {
          mv.dispose();
          mv = null;
        }
        const g = personGeo(look), body = new THREE.Mesh(g.body, mats3().solid);
        holder.add(body);
        for (const s of [-1, 1]) {
          const l = new THREE.Mesh(g.leg, mats3().solid);
          l.position.set(s * 0.17, 0.62, 0);
          l.geometry = g.leg;
          body.add(l);
        }
        cur = body;
        frame(body, 640 / 440);
      },
      render(dt) {
        if (!r || !cur) return;
        cur.rotation.y += dt * spin;
        r.render(scene, cam);
      },
      /** Vignette 2D figée (carrousel du garage : cadre 2:1). */
      thumb(model, paint, w = 256, h2 = 128) {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h2;
        if (!api.ensure()) return c;
        const prev = curKey, rot = cur ? cur.rotation.y : 0;
        curKey = "";
        api.showVehicle(model, paint);
        cur.rotation.y = 0.78;
        const d = mv.dims;
        fit(d.length, d.width, d.height, w / h2, true);
        r.setPixelRatio(1);
        r.setSize(w, h2, false);
        r.render(scene, cam);
        c.getContext("2d").drawImage(canvas, 0, 0, w, h2);
        r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        r.setSize(640, 440, false);
        fit(d.length, d.width, d.height, 640 / 440);
        curKey = "";
        void prev;
        void rot;
        return c;
      },
      /** Vignette 2D figée d'un personnage (grille de choix). */
      personThumb(look, w = 128, h2 = 128) {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h2;
        if (!api.ensure()) return c;
        curKey = "";
        api.showPerson(look);
        cur.rotation.y = 0.5;
        frame(cur, w / h2);
        r.setPixelRatio(1);
        r.setSize(w, h2, false);
        r.render(scene, cam);
        c.getContext("2d").drawImage(canvas, 0, 0, w, h2);
        r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        r.setSize(640, 440, false);
        curKey = "";
        return c;
      },
      /** Rangée de véhicules pour l'écran-titre (dessinée sur un canvas 2D donné). */
      row(target, list) {
        const w = target.width, h2 = target.height, g = target.getContext("2d");
        g.imageSmoothingEnabled = true;
        g.clearRect(0, 0, w, h2);
        const n = list.length, cw = w / n;
        list.forEach((it, i) => {
          const t = api.thumb(it.model, it.paint, 256, 128);
          g.drawImage(t, i * cw - cw * 0.25, h2 * 0.05, cw * 1.5, cw * 0.75);
        });
      },
      dispose() {
        api.release();
      }
    };
    return api;
  }
  var init_stage = __esm({
    "games/arcade/garage/stage.js"() {
      init_vehicles();
      init_voxel();
      init_people();
    }
  });

  // games/arcade/garage/characters.js
  function showCharacters(S2, stage2, onClose) {
    const ui = S2.ctx.ui, root2 = el2("div", "rw-screen ar-chars"), grid = el2("div", "ar-chars-grid"), side = el2("div", "ar-chars-side");
    const name = el2("div", "ar-chars-name"), rar = el2("div", "ar-chars-rar"), perk = el2("div", "ar-chars-perk"), act = el2("button", "rw-btn rw-btn--good"), back = el2("button", "rw-btn rw-btn--secondary", "Retour"), cash = el2("div", "ar-chars-cash");
    act.type = back.type = "button";
    let index = Math.max(0, CHARACTERS.findIndex((c) => c.id === S2.save.selChar));
    const tiles = CHARACTERS.map((c, i) => {
      const t = el2("button", "ar-char");
      t.type = "button";
      t.style.setProperty("--rar", RAR[c.rarity][1]);
      t.append(stage2.personThumb(c.look), el2("b", "", c.name), el2("span"));
      t.addEventListener("click", () => select(i));
      t.addEventListener("dblclick", () => {
        select(i);
        use();
      });
      grid.append(t);
      return t;
    });
    function refresh() {
      cash.textContent = "$ " + fmt3(S2.save.cash);
      CHARACTERS.forEach((c2, i) => {
        const t = tiles[i], own2 = !!S2.save.chars[c2.id], used = S2.save.selChar === c2.id;
        t.classList.toggle("is-selected", i === index);
        t.classList.toggle("is-locked", !own2);
        t.classList.toggle("is-used", used);
        t.lastChild.textContent = used ? "\u2714 Choisi" : own2 ? "D\xE9bloqu\xE9" : c2.price == null ? "Secret" : `${fmt3(c2.price)} $`;
      });
      const c = CHARACTERS[index], own = !!S2.save.chars[c.id];
      name.textContent = c.name;
      rar.textContent = RAR[c.rarity][0];
      rar.style.background = RAR[c.rarity][1];
      perk.textContent = perkText(c);
      act.textContent = S2.save.selChar === c.id ? "Choisi" : own ? "Choisir" : c.price == null ? "Secret : trouve son easter egg" : `Acheter \xB7 ${fmt3(c.price)} $`;
      act.disabled = S2.save.selChar === c.id || !own && (c.price == null || S2.save.cash < c.price);
    }
    function select(i) {
      index = Math.max(0, Math.min(CHARACTERS.length - 1, i));
      stage2.showPerson(CHARACTERS[index].look);
      refresh();
      tiles[index].focus({ preventScroll: true });
      tiles[index].scrollIntoView({ block: "nearest" });
    }
    function use() {
      const c = CHARACTERS[index];
      if (!S2.save.chars[c.id]) {
        if (c.price == null) {
          ui.toast("Ce personnage secret se d\xE9bloque avec un easter egg.", { kind: "info", duration: 3e3 });
          return;
        }
        if (!S2.econ.spend(c.price)) {
          ui.toast("Pas assez d\u2019argent.", { kind: "bad" });
          return;
        }
        S2.save.chars[c.id] = 1;
        ui.toast(`${c.name} d\xE9bloqu\xE9 !`, { kind: "good" });
      }
      S2.save.selChar = c.id;
      S2.ctx.save.set("p", S2.save);
      S2.applyPerk();
      refresh();
    }
    const cols = () => getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const onKey = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols(), ArrowDown: cols() }[e.key];
      if (step) select(index + step);
      else if (e.key === "Escape") leave();
      else if (e.key === "Enter" && document.activeElement !== back) use();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    function close() {
      removeEventListener("keydown", onKey, true);
      root2.remove();
    }
    function leave() {
      close();
      onClose && onClose();
    }
    act.addEventListener("click", use);
    back.addEventListener("click", leave);
    const view = el2("div", "ar-chars-view");
    if (stage2.canvas) view.append(stage2.canvas);
    side.append(view, name, rar, perk, act, back);
    const main = el2("div", "ar-chars-main"), head = el2("div", "ar-chars-head");
    head.append(el2("h2", "rw-title", "Personnage"), cash);
    main.append(head, grid);
    root2.append(main, side);
    document.getElementById("rw-ui").append(root2);
    addEventListener("keydown", onKey, true);
    select(index);
    return { close };
  }
  var RAR, PERKS, pct, perkText, fmt3, el2;
  var init_characters2 = __esm({
    "games/arcade/garage/characters.js"() {
      init_characters();
      RAR = { common: ["Commun", "#9aa5a0"], rare: ["Rare", "#57b8f5"], epic: ["\xC9pique", "#8a6bd8"], legendary: ["L\xE9gendaire", "#e3b63a"] };
      PERKS = {
        footSpeed: (v) => `Court ${pct(v)} plus vite`,
        cashMul: (v) => `Argent gagn\xE9 +${pct(v)}`,
        repairMul: (v) => `Kits de soin +${pct(v)}`,
        heatDecay: () => "La police t\u2019oublie plus vite",
        jump: () => "Saute plus haut",
        hpMul: (v) => `Voiture : vie +${pct(v)}`
      };
      pct = (v) => `${Math.round((v - 1) * 100)} %`;
      perkText = (c) => Object.entries(c.perk).map(([k, v]) => PERKS[k] ? PERKS[k](v) : "").filter(Boolean).join(" \xB7 ") || "Aucun avantage particulier";
      fmt3 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      el2 = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
      };
    }
  });

  // games/arcade/garage/index.js
  function createGarage2(S2, stage2) {
    const ui = S2.ctx.ui;
    let open = null, cashEl = null;
    const begin = () => {
      open = true;
      stage2.ensure();
      showCash();
    };
    const stop = () => {
      open = null;
      stage2.release();
      if (cashEl) {
        cashEl.remove();
        cashEl = null;
      }
    };
    const fmt5 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    function showCash() {
      if (!cashEl) {
        cashEl = document.createElement("div");
        cashEl.className = "ar-cash";
        document.getElementById("rw-ui").append(cashEl);
      }
      cashEl.textContent = "$ " + fmt5(S2.save.cash);
    }
    const thumbCache = /* @__PURE__ */ new Map();
    const thumb = (v, paint, locked) => {
      const k = v.model + paint;
      let t = thumbCache.get(k);
      if (!t) {
        t = stage2.thumb(v.model, paint);
        thumbCache.set(k, t);
      }
      t.style.filter = locked ? "brightness(.3) saturate(.25)" : "";
      return t;
    };
    function items() {
      return VEHICLES.map((v) => {
        const o = S2.save.owned[v.id], lvl = o ? o.lvl : 0, paint = o && o.paint != null ? o.paint : v.paint;
        return {
          id: v.id,
          name: v.name,
          rarity: v.rarity,
          stats: statsOf(v, lvl),
          color: hex2(paint),
          thumb: thumb(v, paint, !o),
          locked: !o,
          price: v.price == null ? void 0 : v.price,
          upgrade: o ? { level: lvl, max: UPGRADE_MAX, price: lvl >= UPGRADE_MAX ? null : upgradePrice(v, lvl) } : void 0,
          secret: v.price == null
        };
      });
    }
    const show = (it) => {
      const v = VEHICLE_BY_ID[it.id];
      const o = S2.save.owned[v.id];
      stage2.showVehicle(v.model, o && o.paint != null ? o.paint : v.paint);
    };
    return {
      openVehicles({ onPlay, onBack }) {
        begin();
        let list = items();
        const idx = Math.max(0, VEHICLES.findIndex((v) => v.id === S2.save.selVeh));
        show(list[idx]);
        const refresh = (g2) => {
          list = items();
          g2.update(list, { cash: S2.save.cash });
          showCash();
        };
        const g = ui.garage.show({
          items: list,
          index: idx,
          stage: stage2.canvas,
          cash: S2.save.cash,
          onSelect: (it) => {
            show(it);
          },
          onPaint: (it, col) => {
            const o = S2.save.owned[it.id];
            const n = parseInt(String(col).replace("#", ""), 16);
            const v = VEHICLE_BY_ID[it.id];
            if (o) {
              o.paint = n;
              S2.ctx.save.set("p", S2.save);
              thumbCache.clear();
            }
            stage2.showVehicle(v.model, n);
            refresh(g);
          },
          onUpgrade: (it) => {
            const v = VEHICLE_BY_ID[it.id], o = S2.save.owned[v.id];
            if (!o) {
              if (v.price == null) {
                ui.toast("Ce v\xE9hicule secret se d\xE9bloque en trouvant un easter egg.", { kind: "info", duration: 3e3 });
                return;
              }
              if (!S2.econ.spend(v.price)) {
                ui.toast("Pas assez d'argent.", { kind: "bad" });
                return;
              }
              S2.save.owned[v.id] = { lvl: 0, paint: null };
              ui.toast(`${v.name} achet\xE9 !`, { kind: "good" });
            } else if (o.lvl < UPGRADE_MAX) {
              const p = upgradePrice(v, o.lvl);
              if (!S2.econ.spend(p)) {
                ui.toast("Pas assez d'argent.", { kind: "bad" });
                return;
              }
              o.lvl++;
              ui.toast(`${v.name} : niveau ${o.lvl}`, { kind: "good" });
            }
            thumbCache.clear();
            S2.ctx.save.set("p", S2.save);
            refresh(g);
          },
          onPlay: (it) => {
            if (!S2.save.owned[it.id]) {
              ui.toast("D\xE9bloque d'abord ce v\xE9hicule.", { kind: "bad" });
              return;
            }
            S2.save.selVeh = it.id;
            S2.ctx.save.set("p", S2.save);
            g.close && g.close();
            stop();
            onPlay && onPlay(it);
          },
          onBack: () => {
            stop();
            g.close && g.close();
            onBack && onBack();
          }
        });
      },
      openCharacters({ onBack }) {
        open = true;
        stage2.ensure();
        showCharacters(S2, stage2, () => {
          stop();
          onBack && onBack();
        });
      },
      tick(dt) {
        if (open) stage2.render(dt);
      },
      stop,
      rarityName: RARITY_NAME
    };
  }
  var hex2;
  var init_garage2 = __esm({
    "games/arcade/garage/index.js"() {
      init_vehicles2();
      init_characters2();
      hex2 = (n) => "#" + n.toString(16).padStart(6, "0");
    }
  });

  // games/arcade/screens/modal.js
  function openModal(ui, opts, onDismiss) {
    let acted = false;
    const actions = opts.actions.map((a) => ({ ...a, onPress: () => {
      acted = true;
      a.onPress && a.onPress();
    } }));
    const d = ui.modal({ ...opts, actions, dismissable: true });
    const watch = new MutationObserver(() => {
      if (d.el.isConnected) return;
      watch.disconnect();
      if (!acted && onDismiss) onDismiss();
    });
    watch.observe(d.el.parentNode, { childList: true });
    return d;
  }
  var init_modal = __esm({
    "games/arcade/screens/modal.js"() {
    }
  });

  // games/arcade/screens/index.js
  function createScreens(S2, stage2) {
    const ui = S2.ctx.ui;
    let title = null;
    const ctx_toast = (t) => ui.toast(t, { kind: "info", duration: 3e3 });
    const api = {
      showTitle(h2) {
        api.hideTitle();
        const spec = S2.save.spectator;
        const mk = (label, kind, fn) => ({ label, kind, onPress: fn });
        title = createTitleScreen({
          logo: "ARCADE",
          tagline: "D\xE9truis tout, s\xE8me la police.",
          buttons: [
            mk("Jouer", "primary", h2.play),
            mk("Garage", "secondary", h2.garage),
            mk("Personnage", "secondary", h2.chars),
            mk("Missions", "secondary", h2.missions),
            mk("Secrets", "secondary", h2.eggs),
            mk("R\xE9glages", "secondary", h2.settings),
            mk("Menu", "secondary", h2.quit),
            mk(spec ? "Spectateur : oui" : "Spectateur : non", spec ? "good" : "secondary", null)
          ],
          footer: `${fmt4(S2.save.cash)} $   \xB7   Record ${fmt4(S2.save.best)}   \xB7   Missions ${S2.missions.completed()}/${S2.missions.total}`
        });
        title.el.classList.add("ar-title");
        const sp = title.buttons[7];
        sp.addEventListener("click", () => {
          S2.save.spectator = !S2.save.spectator;
          S2.ctx.save.set("p", S2.save);
          sp.textContent = S2.save.spectator ? "Spectateur : oui" : "Spectateur : non";
          sp.classList.toggle("rw-btn--good", S2.save.spectator);
          sp.classList.toggle("rw-btn--secondary", !S2.save.spectator);
          ctx_toast(S2.save.spectator ? "Mode spectateur : ta voiture ne prend aucun d\xE9g\xE2t (pour tester)." : "Mode spectateur d\xE9sactiv\xE9.");
        });
        const cars = el3("canvas", "ar-cars");
        cars.width = 640;
        cars.height = 80;
        title.el.querySelector(".rw-title-box").insertBefore(cars, title.el.querySelector(".rw-title-menu"));
        const pick = ["compact", "taxi", "buggy", "suv", "sport", "bus", "bolide"].map((id) => VEHICLES.find((v) => v.id === id));
        setTimeout(() => {
          if (stage2.ensure()) {
            stage2.row(cars, pick);
          }
          stage2.release();
        }, 30);
      },
      hideTitle() {
        if (title) {
          title.remove();
          title = null;
        }
      },
      showMissions(onClose) {
        const body = el3("div", "ar-board");
        for (const m of S2.missions.view()) {
          const row2 = el3("div", "ar-mission" + (m.done ? " is-done" : ""));
          row2.append(el3("b", "", `${m.title}  \xB7  palier ${Math.min(3, m.tier + (m.done ? 0 : 1))}/3`), el3("span", "rw-num", m.done ? "\u2714" : `+${fmt4(m.reward)} $`), el3("span", "", m.text));
          const pc = el3("span", "rw-num", m.done ? "" : `${fmt4(m.prog)} / ${fmt4(m.goal)}`);
          const bar = el3("div", "rw-bar");
          bar.style.setProperty("--v", m.done ? 1 : Math.min(1, m.prog / m.goal));
          row2.append(pc, bar);
          body.append(row2);
        }
        return openModal(ui, { title: `Missions ${S2.missions.completed()}/${S2.missions.total}`, body, actions: [{ label: "Fermer", kind: "primary", onPress: () => onClose && onClose() }] }, onClose);
      },
      showEggs(onClose) {
        const body = el3("div", "ar-board"), all = S2.eggs.view(), places = all.filter((e) => PLACE_IDS.has(e.id)), feats = all.filter((e) => !PLACE_IDS.has(e.id));
        const count = (l) => `${l.filter((e) => e.found).length} / ${l.length}`;
        body.append(el3("h3", "ar-section", `Cachettes  ${count(places)}`), el3("div", "ar-note", "Des cubes dor\xE9s cach\xE9s dans le monde. Les \xAB ? \xBB sont sur la carte."));
        const grid = el3("div", "ar-eggs");
        for (const e of places) grid.append(el3("div", "ar-egg" + (e.found ? " is-done" : ""), e.found ? e.name : "?"));
        body.append(grid, el3("h3", "ar-section", `Exploits  ${count(feats)}`));
        for (const e of feats) {
          const row2 = el3("div", "ar-mission" + (e.found ? " is-done" : ""));
          row2.append(el3("b", "", e.found ? e.name : e.hint), el3("span", "rw-num", e.found ? "\u2714" : ""));
          body.append(row2);
        }
        return openModal(ui, { title: `Secrets ${Object.keys(S2.save.eggs).length}/${EGG_TOTAL}`, body, actions: [{ label: "Fermer", kind: "primary", onPress: () => onClose && onClose() }] }, onClose);
      },
      gameOver(info, h2) {
        ui.gameOver({
          title: info.title,
          rows: [
            { label: "Score", value: fmt4(info.score) },
            { label: "Argent gagn\xE9", value: fmt4(info.cash) + " $" },
            { label: "V\xE9hicules d\xE9truits", value: info.destroyed },
            { label: "Temps", value: Math.floor(info.time / 60) + " min " + String(Math.floor(info.time % 60)).padStart(2, "0") + " s" },
            { label: "Recherche max", value: "\u2605".repeat(info.maxWanted) || "\u2014" },
            ...info.record ? [{ label: "Nouveau record !", value: "\u2605" }] : []
          ],
          actions: [{ label: "Rejouer", kind: "good", onPress: h2.again }, { label: "Garage", kind: "secondary", onPress: h2.garage }, { label: "Titre", kind: "secondary", onPress: h2.title }]
        });
      }
    };
    return api;
  }
  var el3, fmt4, PLACE_IDS;
  var init_screens = __esm({
    "games/arcade/screens/index.js"() {
      init_vehicles2();
      init_defs2();
      init_ui();
      init_modal();
      el3 = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
      };
      fmt4 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      PLACE_IDS = new Set(PLACES.map((d) => d.id));
    }
  });

  // games/arcade/screens/pois.js
  function sprite(kind, color2 = KINDS[kind].color) {
    const key5 = kind + color2;
    let c = cache7.get(key5);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = c.height = 24;
    const g = c.getContext("2d");
    g.fillStyle = "#23242a";
    g.fillRect(1, 1, 22, 22);
    g.fillStyle = color2;
    g.fillRect(2, 2, 20, 20);
    g.fillStyle = "#23242a";
    g.fillRect(4, 4, 16, 16);
    g.fillStyle = color2;
    G3[KINDS[kind].glyph || kind].forEach((row2, y) => {
      for (let x = 0; x < 8; x++) if (row2[x] === "X") g.fillRect(4 + x * 2, 5 + y * 2, 2, 2);
    });
    cache7.set(key5, c);
    return c;
  }
  function pois(S2) {
    const out = [], add = (kind, p, extra) => {
      if (p) out.push({ kind, x: p.x, z: p.z, ...extra });
    };
    if (S2.pick) for (const k of S2.pick.items()) add(k.kind === "repair" ? "heart" : k.kind === "nitro" ? "bolt" : "cash", k);
    if (S2.eggs) for (const k of S2.eggs.markers()) add("egg", k);
    const crate = S2.airdrop && S2.airdrop.target();
    if (crate) add("crate", crate, { color: RARITY3[crate.rarity] });
    add("flag", S2.pick && S2.pick.beacon());
    add("target", S2.target && S2.target.target());
    add("help", S2.rescue && S2.rescue.target());
    add("dest", S2.dest);
    for (const v of S2.vehicles) if (v.team === "law" && !v.destroyed && !v.fly) add("police", v);
    return out;
  }
  var G3, KINDS, RARITY3, cache7;
  var init_pois = __esm({
    "games/arcade/screens/pois.js"() {
      G3 = {
        heart: [".XX..XX.", "XXXXXXXX", "XXXXXXXX", "XXXXXXXX", ".XXXXXX.", "..XXXX..", "...XX..."],
        bolt: ["....XX..", "...XX...", "..XX....", ".XXXXX..", "....XX..", "...XX...", "..XX...."],
        cash: ["...XX...", ".XXXXXX.", "XX.XX...", ".XXXXXX.", "...XX.XX", ".XXXXXX.", "...XX..."],
        egg: ["..XXXX..", ".XX..XX.", ".....XX.", "...XXX..", "...XX...", "........", "...XX..."],
        crate: ["..XXXX..", ".XXXXXX.", "XXXXXXXX", "X..XX..X", ".X.XX.X.", "..XXXX..", "..XXXX.."],
        flag: [".XXXXX..", ".XXXXXXX", ".XXXXX..", ".X......", ".X......", ".X......", "XXX....."],
        target: ["..XXXX..", ".X....X.", "X..XX..X", "X.XXXX.X", "X..XX..X", ".X....X.", "..XXXX.."],
        help: ["...XX...", "...XX...", "...XX...", "...XX...", "...XX...", "........", "...XX..."],
        police: ["...XX...", "..XXXX..", "..XXXX..", ".XXXXXX.", ".XXXXXX.", "XXXXXXXX", "XXXXXXXX"],
        done: ["........", "......XX", ".....XX.", "XX..XX..", ".XXXX...", "..XX....", "........"]
      };
      KINDS = {
        heart: { name: "Kit de soin", color: "#ff6b5e" },
        bolt: { name: "Nitro", color: "#5fd8ff" },
        cash: { name: "Argent", color: "#65d69a" },
        crate: { name: "Caisse", color: "#f4f2e9" },
        flag: { name: "Balise", color: "#fad24c" },
        target: { name: "Cible", color: "#f08a2b" },
        help: { name: "Sauvetage", color: "#65d69a" },
        egg: { name: "Easter egg", color: "#fad24c" },
        police: { name: "Police", color: "#6c8cff" },
        dest: { name: "Destination", color: "#57b8f5", glyph: "flag" },
        done: { name: "Trouv\xE9", color: "#65d69a" }
      };
      RARITY3 = { common: "#c9ced4", rare: "#57b8f5", epic: "#b79cff", legendary: "#fad24c" };
      cache7 = /* @__PURE__ */ new Map();
    }
  });

  // games/arcade/screens/map.js
  function base() {
    if (cache8) return cache8;
    const c = document.createElement("canvas");
    c.width = c.height = 2 * R2 * PX;
    const g = c.getContext("2d");
    for (let i = -R2; i < R2; i++) for (let j = -R2; j < R2; j++) {
      g.fillStyle = COL[biomeOf(i, j).id];
      g.fillRect((i + R2) * PX, (j + R2) * PX, PX, PX);
    }
    for (let i = -R2; i <= R2; i++) for (let j = -R2; j < R2; j++) {
      if (hasV(i, j)) {
        g.fillStyle = isHw(i) ? "#e9c46a" : "rgba(244,242,233,.38)";
        g.fillRect((i + R2) * PX - (isHw(i) ? 1 : 0), (j + R2) * PX, isHw(i) ? 2 : 1, PX);
      }
    }
    for (let j = -R2; j <= R2; j++) for (let i = -R2; i < R2; i++) if (hasH(i, j)) {
      g.fillStyle = isHw(j) ? "#e9c46a" : "rgba(244,242,233,.38)";
      g.fillRect((i + R2) * PX, (j + R2) * PX - (isHw(j) ? 1 : 0), PX, isHw(j) ? 2 : 1);
    }
    return cache8 = c;
  }
  function createMapScreen(S2) {
    const ui = S2.ctx.ui;
    const spots = PLACES.map((d, i) => ({ id: d.id, name: d.name, cell: spotFor(i, biomeOf) }));
    const view = { x: 0, z: 0, zoom: 1 };
    const SPANS = [12, 28, 64, 2 * R2];
    let drawn = [];
    function ground(g, W3, left, top2, span) {
      g.fillStyle = COL.sea;
      g.fillRect(0, 0, W3, W3);
      if (span >= 2 * R2) {
        g.drawImage(base(), 0, 0, W3, W3);
        return;
      }
      const u = W3 / span, c0 = left / CELL, r0 = top2 / CELL;
      for (let i = Math.floor(c0); i < c0 + span; i++) for (let j = Math.floor(r0); j < r0 + span; j++) {
        const x = Math.floor((i - c0) * u), y = Math.floor((j - r0) * u);
        g.fillStyle = COL[biomeOf(i, j).id];
        g.fillRect(x, y, Math.ceil(u) + 1, Math.ceil(u) + 1);
      }
      for (let i = Math.floor(c0); i <= c0 + span; i++) for (let j = Math.floor(r0) - 1; j <= r0 + span; j++) {
        const x = (i - c0) * u, y = (j - r0) * u;
        if (hasV(i, j)) {
          const w = Math.max(1.5, u * (isHw(i) ? 0.28 : 0.16));
          g.fillStyle = isHw(i) ? "#e9c46a" : "#565349";
          g.fillRect(x - w / 2, y, w, u + 1);
        }
      }
      for (let j = Math.floor(r0); j <= r0 + span; j++) for (let i = Math.floor(c0) - 1; i <= c0 + span; i++) {
        const x = (i - c0) * u, y = (j - r0) * u;
        if (hasH(i, j)) {
          const w = Math.max(1.5, u * (isHw(j) ? 0.28 : 0.16));
          g.fillStyle = isHw(j) ? "#e9c46a" : "#565349";
          g.fillRect(x, y - w / 2, u + 1, w);
        }
      }
    }
    const frame = () => {
      const span = SPANS[view.zoom], whole = span >= 2 * R2, size = span * CELL;
      return { span, size, left: whole ? -R2 * CELL : view.x - size / 2, top: whole ? -R2 * CELL : view.z - size / 2 };
    };
    function draw(cv, hover) {
      const g = cv.getContext("2d"), W3 = cv.width, f = frame(), k = W3 / f.size;
      g.imageSmoothingEnabled = false;
      ground(g, W3, f.left, f.top, f.span);
      const P2 = (x, z) => [(x - f.left) * k, (z - f.top) * k];
      drawn = [];
      const icon2 = (kind, x, z, name, color2, s = 24) => {
        const [a2, b2] = P2(x, z);
        if (a2 < -s || b2 < -s || a2 > W3 + s || b2 > W3 + s) return;
        g.drawImage(sprite(kind, color2), Math.round(a2 - s / 2), Math.round(b2 - s / 2), s, s);
        drawn.push({ a: a2, b: b2, name, x, z });
      };
      const small = f.span > 64 ? 16 : 24;
      for (const s of spots) {
        const found = !!S2.save.eggs[s.id];
        icon2(found ? "done" : "egg", s.cell[0] * CELL + CELL / 2, s.cell[1] * CELL + CELL / 2, found ? s.name : "Easter egg \xE0 d\xE9couvrir", void 0, small);
      }
      for (const o of pois(S2)) if (o.kind !== "egg") icon2(o.kind, o.x, o.z, KINDS[o.kind].name, o.color, o.kind === "police" ? 16 : small);
      const p = S2.player.pos(), [a, b] = P2(p.x, p.z), yaw = (S2.player.vehicle || S2.player.person || { yaw: 0 }).yaw || 0;
      g.save();
      g.translate(Math.max(10, Math.min(W3 - 10, a)), Math.max(10, Math.min(W3 - 10, b)));
      g.rotate(-yaw);
      g.fillStyle = "#fff";
      g.strokeStyle = "#23242a";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(9, 10);
      g.lineTo(0, 5);
      g.lineTo(-9, 10);
      g.closePath();
      g.stroke();
      g.fill();
      g.restore();
      if (hover) {
        const [ha, hb] = hover, near = drawn.find((d) => Math.hypot(d.a - ha, d.b - hb) < 14);
        const wx = near ? near.x : f.left + ha / k, wz = near ? near.z : f.top + hb / k;
        const t = `${near ? near.name + " \xB7 " : ""}${Math.round(Math.hypot(wx - p.x, wz - p.z))} m`;
        g.font = '13px "Silkscreen", monospace';
        g.textBaseline = "middle";
        g.textAlign = "left";
        const tw = g.measureText(t).width + 12, tx = Math.max(2, Math.min(W3 - tw - 2, ha + 14)), ty = Math.max(14, Math.min(W3 - 14, hb - 16));
        g.fillStyle = "#23242a";
        g.fillRect(tx, ty - 11, tw, 22);
        g.fillStyle = "#f4f2e9";
        g.fillText(t, tx + 6, ty + 1);
      }
    }
    return {
      /** Ouvre la carte (la partie est en pause pendant ce temps). onClose est appelé à la fermeture. */
      open(onClose, onMissions) {
        const size = Math.max(240, Math.round(Math.min(window.innerHeight - 350, window.innerWidth * 0.7, 640)));
        const el4 = (tag, cls, text) => {
          const n = document.createElement(tag);
          if (cls) n.className = cls;
          if (text) n.textContent = text;
          return n;
        };
        const body = el4("div", "ar-map"), cv = el4("canvas"), bar = el4("div", "ar-map-bar"), legend = el4("div", "ar-map-legend"), info = el4("div", "ar-note");
        cv.width = cv.height = size;
        cv.style.width = cv.style.height = size + "px";
        const p0 = S2.player.pos();
        view.x = p0.x;
        view.z = p0.z;
        view.zoom = 1;
        const upd = () => {
          info.textContent = S2.dest ? `Destination \xE0 ${Math.round(Math.hypot(S2.dest.x - S2.player.pos().x, S2.dest.z - S2.player.pos().z))} m` : "Clic : poser une destination";
        };
        const zoom = (d) => {
          view.zoom = Math.max(0, Math.min(SPANS.length - 1, view.zoom + d));
          draw(cv);
        };
        const btn = (text, title, fn) => {
          const b = el4("button", "ar-map-btn", text);
          b.type = "button";
          b.title = title;
          b.addEventListener("click", fn);
          bar.append(b);
        };
        btn("+", "Zoomer", () => zoom(-1));
        btn("\u2212", "D\xE9zoomer", () => zoom(1));
        btn("Moi", "Recentrer sur moi", () => {
          const p = S2.player.pos();
          view.x = p.x;
          view.z = p.z;
          zoom(0);
        });
        for (const kind of ["heart", "bolt", "cash", "crate", "flag", "egg", "police"]) {
          const item = el4("span"), c = el4("canvas");
          c.width = c.height = 24;
          c.getContext("2d").drawImage(sprite(kind), 0, 0);
          item.append(c, document.createTextNode(KINDS[kind].name));
          legend.append(item);
        }
        const at = (e) => {
          const r = cv.getBoundingClientRect();
          return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height];
        };
        let drag = null;
        cv.addEventListener("pointerdown", (e) => {
          drag = { at: at(e), x: view.x, z: view.z, moved: false };
          cv.setPointerCapture(e.pointerId);
        });
        cv.addEventListener("pointermove", (e) => {
          const [a, b] = at(e);
          if (drag) {
            const k = frame().size / cv.width, dx = a - drag.at[0], dy = b - drag.at[1];
            if (Math.hypot(dx, dy) > 5) drag.moved = true;
            if (drag.moved && view.zoom < SPANS.length - 1) {
              view.x = drag.x - dx * k;
              view.z = drag.z - dy * k;
              draw(cv);
              return;
            }
          }
          draw(cv, [a, b]);
        });
        cv.addEventListener("pointerup", (e) => {
          if (drag && !drag.moved) {
            const [a, b] = at(e), f = frame(), k = cv.width / f.size;
            S2.dest = { x: f.left + a / k, z: f.top + b / k };
            upd();
            draw(cv);
          }
          drag = null;
        });
        cv.addEventListener("wheel", (e) => {
          e.preventDefault();
          zoom(e.deltaY > 0 ? 1 : -1);
        }, { passive: false });
        const row2 = el4("div", "ar-map-row");
        row2.append(cv, bar);
        body.append(row2, legend, info);
        draw(cv);
        upd();
        const dlg = openModal(ui, { title: "Carte", body, actions: [
          { label: "Missions", kind: "secondary", onPress: () => {
            onMissions && onMissions();
          } },
          ...S2.dest ? [{ label: "Effacer la destination", kind: "secondary", onPress: () => {
            S2.dest = null;
            onClose && onClose();
          } }] : [],
          { label: "Fermer", kind: "primary", onPress: () => onClose && onClose() }
        ] }, onClose);
        const onKey = (e) => {
          if (!dlg.el.isConnected) {
            removeEventListener("keydown", onKey, true);
            return;
          }
          if (!e.repeat && (e.key === "m" || e.key === "M")) {
            e.preventDefault();
            e.stopPropagation();
            removeEventListener("keydown", onKey, true);
            dlg.close();
          }
        };
        addEventListener("keydown", onKey, true);
        return dlg;
      },
      draw
    };
  }
  var R2, PX, COL, cache8;
  var init_map = __esm({
    "games/arcade/screens/map.js"() {
      init_layout();
      init_defs2();
      init_pois();
      init_modal();
      R2 = 72;
      PX = 5;
      COL = { city: "#9a9484", suburb: "#79b36a", country: "#69a957", desert: "#c9a56d", snow: "#eef3f6", port: "#aab1b3", sea: "#3f9fbd" };
      cache8 = null;
    }
  });

  // games/arcade/gfx/xray.js
  function createXray(THREE) {
    const mat = new THREE.MeshBasicMaterial({ color: 16437836, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });
    let cur = null, list = [];
    const clear2 = () => {
      for (const s of list) {
        if (s.parent) {
          s.parent.renderOrder = 0;
          s.parent.remove(s);
        }
      }
      list = [];
    };
    return {
      /** À appeler à chaque image avec la voiture conduite (ou null à pied). */
      follow(v) {
        if (v !== cur) {
          clear2();
          cur = v;
          if (v) {
            const meshes = [];
            v.group.traverse((o) => {
              if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.name !== "shadow-proxy") meshes.push(o);
            });
            for (const m of meshes) {
              const s = new THREE.Mesh(m.geometry, mat);
              s.renderOrder = 1;
              s.raycast = () => {
              };
              m.renderOrder = 2;
              m.add(s);
              list.push(s);
            }
          }
        }
        for (const s of list) if (s.geometry !== s.parent.geometry) s.geometry = s.parent.geometry;
      }
    };
  }
  var init_xray = __esm({
    "games/arcade/gfx/xray.js"() {
    }
  });

  // games/arcade/screens/markers.js
  function createMarkers(S2) {
    const v3 = new S2.ctx.THREE.Vector3();
    let cv = null, g = null;
    const mount = () => {
      cv = document.createElement("canvas");
      cv.className = "ar-markers";
      document.getElementById("rw-ui").prepend(cv);
      g = cv.getContext("2d");
    };
    const clear2 = () => {
      if (cv) {
        cv.remove();
        cv = g = null;
      }
    };
    return {
      clear: clear2,
      update() {
        if (S2.mode !== "play") {
          if (g) g.clearRect(0, 0, cv.width, cv.height);
          return;
        }
        if (!cv) mount();
        const W3 = window.innerWidth, H2 = window.innerHeight;
        if (cv.width !== W3 || cv.height !== H2) {
          cv.width = W3;
          cv.height = H2;
        }
        g.clearRect(0, 0, W3, H2);
        g.imageSmoothingEnabled = false;
        const p = S2.player.pos(), size = Math.max(22, Math.round(H2 / 26)), away = {};
        S2.camera.updateMatrixWorld();
        for (const k of pois(S2)) {
          const range = RANGE[k.kind];
          if (!range) continue;
          const d = Math.hypot(k.x - p.x, k.z - p.z);
          if (d > range) continue;
          v3.set(k.x, 4.2, k.z).project(S2.camera);
          const sx = (v3.x * 0.5 + 0.5) * W3, sy = (-v3.y * 0.5 + 0.5) * H2;
          if (v3.z <= 1 && sx > 0 && sx < W3 && sy > 0 && sy < H2) g.drawImage(sprite(k.kind), Math.round(sx - size / 2), Math.round(sy - size), size, size);
          else if (k.kind !== "target" && k.kind !== "help" && (!away[k.kind] || d < away[k.kind].d)) away[k.kind] = { d, sx: v3.z > 1 ? W3 - sx : sx, sy: v3.z > 1 ? H2 - sy : sy };
        }
        const mx = 46, top2 = 150, bottom = 80, placed = [];
        g.font = `${Math.round(size * 0.46)}px "Silkscreen", monospace`;
        g.textAlign = "center";
        g.textBaseline = "top";
        g.lineWidth = 3;
        g.strokeStyle = "#23242a";
        for (const kind in away) {
          const a = away[kind], ang = Math.atan2(a.sy - H2 / 2, a.sx - W3 / 2);
          const x = Math.max(mx, Math.min(W3 - mx, a.sx));
          let y = belowHud(x, Math.max(top2, Math.min(H2 - bottom - size, a.sy)), size, size);
          while (placed.some((q) => Math.abs(q.x - x) < size * 1.5 && Math.abs(q.y - y) < size * 1.7)) y += size * 1.7;
          placed.push({ x, y });
          g.drawImage(sprite(kind), Math.round(x - size / 2), Math.round(y - size / 2), size, size);
          g.save();
          g.translate(x, y);
          g.rotate(ang);
          g.fillStyle = "#fff";
          g.beginPath();
          g.moveTo(size * 0.95, 0);
          g.lineTo(size * 0.62, -size * 0.22);
          g.lineTo(size * 0.62, size * 0.22);
          g.closePath();
          g.stroke();
          g.fill();
          g.restore();
          const t = `${Math.round(a.d)} m`;
          g.fillStyle = "#fff";
          g.strokeText(t, x, y + size * 0.6);
          g.fillText(t, x, y + size * 0.6);
        }
      }
    };
  }
  var RANGE;
  var init_markers = __esm({
    "games/arcade/screens/markers.js"() {
      init_pois();
      init_hudzone();
      RANGE = { heart: 80, bolt: 80, cash: 80, egg: 90, target: 1e9, help: 1e9 };
    }
  });

  // games/arcade/screens/dest.js
  function createDest(S2) {
    const markers = createMarkers(S2);
    const THREE = S2.ctx.THREE, mat = new THREE.MeshBasicMaterial({ color: 5748981, transparent: true, opacity: 0.5, depthWrite: false });
    let mesh = null, label = null;
    const v3 = new THREE.Vector3();
    const mk = () => {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(3, 90, 3), mat);
      S2.scene.add(mesh);
      label = document.createElement("div");
      label.className = "ar-beacon-label ar-dest-label";
      document.getElementById("rw-ui").append(label);
    };
    const rm = () => {
      if (mesh) {
        S2.scene.remove(mesh);
        mesh.geometry.dispose();
        mesh = null;
      }
      if (label) {
        label.remove();
        label = null;
      }
    };
    return {
      update() {
        markers.update();
        const d = S2.dest;
        if (!d || S2.mode !== "play") {
          if (!d) rm();
          else if (label) label.style.display = "none";
          return;
        }
        if (!mesh) mk();
        mesh.position.set(d.x, 45, d.z);
        const p = S2.player.pos(), dist = Math.hypot(d.x - p.x, d.z - p.z);
        if (dist < 12) {
          S2.ctx.ui.toast("Destination atteinte !", { kind: "good", duration: 2e3 });
          S2.dest = null;
          S2.ctx.save.set("p", S2.save);
          rm();
          return;
        }
        S2.camera.updateMatrixWorld();
        v3.set(d.x, 3, d.z).project(S2.camera);
        const W3 = window.innerWidth, H2 = window.innerHeight, behind = v3.z > 1;
        let sx = (v3.x * 0.5 + 0.5) * W3, sy = (-v3.y * 0.5 + 0.5) * H2;
        sx = Math.max(110, Math.min(W3 - 230, behind ? W3 - sx : sx));
        sy = belowHud(sx, Math.max(130, Math.min(H2 - 130, sy)), 100, 14);
        label.style.display = "block";
        label.style.left = sx + "px";
        label.style.top = sy + "px";
        label.style.background = "#3a78d0";
        label.textContent = "DESTINATION " + Math.round(dist) + " m";
      },
      clear() {
        S2.dest = null;
        rm();
        markers.clear();
      }
    };
  }
  var init_dest = __esm({
    "games/arcade/screens/dest.js"() {
      init_markers();
      init_hudzone();
    }
  });

  // games/arcade/game.js
  var game_exports = {};
  __export(game_exports, {
    default: () => game_default
  });
  function openMap() {
    if (S.mode !== "play") return;
    S.mode = "menu";
    const back = () => {
      if (S.mode === "menu") S.mode = "play";
    };
    S.mapScreen.open(back, () => {
      screens.showMissions(back);
    });
  }
  function showTitle() {
    ctx.noPause = false;
    S.mode = "title";
    ctx.ui.hud.unmount();
    sky.setTime && 0;
    S.camFocus.x = START.x;
    S.camFocus.z = START.z;
    screens.showTitle({
      play: () => {
        screens.hideTitle();
        startRun();
      },
      garage: () => {
        screens.hideTitle();
        garage.openVehicles({ onPlay: () => {
          startRun();
        }, onBack: showTitle });
      },
      chars: () => {
        screens.hideTitle();
        garage.openCharacters({ onBack: showTitle });
      },
      missions: () => {
        screens.showMissions(() => {
        });
      },
      eggs: () => {
        screens.showEggs(() => {
        });
      },
      settings: () => ctx.ui.settings.open(),
      quit: () => ctx.quitToMenu()
    });
  }
  function clearAll() {
    S.player.cleanup();
    S.traffic.clear();
    S.police.clear();
    S.pick.clear();
    S.fx.clear();
    for (const v of S.vehicles.slice()) removeVehicle(S, v);
    for (const p of S.peds.slice()) removePed(S, p);
    S.chains.clear();
    S.wanted.clear();
    S.eggs.reset();
  }
  function startRun() {
    ctx.noPause = false;
    clearAll();
    S.destMark.clear();
    S.rescue.clear();
    S.target.clear();
    S.airdrop.clear();
    S.ramps.clear();
    S.arrest.clear();
    S.protect = true;
    S.policeSeen = false;
    S.kills = [];
    S.mode = "loading";
    S.run = S.newRun();
    S.items.repair = Math.max(1, Math.min(3, S.save.repairKits || 1));
    S.camFocus.x = START.x;
    S.camFocus.z = START.z;
    S.missions.resetRun();
    secT = 0;
    lastAct = lastSlots = "";
    ctx.ui.loading.show("Chargement du monde\u2026");
  }
  function beginPlay() {
    ctx.ui.loading.hide();
    S.applyPerk();
    S.player.spawn(START.x, START.z, START.yaw);
    S.mode = "play";
    S.save.stats.runs++;
    ctx.ui.hud.mount("arcade");
    ctx.ui.hud.set("cash", S.save.cash);
    ctx.ui.hud.set("score", 0);
    ctx.ui.hud.set("wanted", 0);
    ctx.ui.hud.set("minimap", minimap);
    ctx.ui.hud.set("hint", "Fonce ! Et monte sur un camion-benne par l'arri\xE8re pour sauter.");
    setTimeout(() => ctx.ui.hud.set("hint", ""), 9e3);
    if (!document.querySelector(".ar-slotcap")) {
      const c = document.createElement("div");
      c.className = "ar-slotcap";
      c.innerHTML = "<b>1</b> NITRO (Tab ou Maj) &nbsp; <b>A</b> AUTO &nbsp; <b>2</b> KIT DE SOIN (R)";
      document.getElementById("rw-ui").append(c);
    }
  }
  function endRun() {
    S.mode = "over";
    ctx.noPause = true;
    const r = S.run, record = r.score > S.save.best;
    if (record) S.save.best = r.score;
    S.save.stats.time += r.time;
    S.save.repairKits = Math.max(1, S.items.repair);
    ctx.save.set("p", S.save);
    ctx.save.flush && ctx.save.flush();
    S.player.cleanup();
    ctx.ui.hud.unmount();
    S.airdrop.clear();
    S.arrest.clear();
    for (const q of [".ar-slotcap", ".ar-boost"]) {
      const n = document.querySelector(q);
      if (n) n.remove();
    }
    screens.gameOver({ title: S.deathWhy || "Fin de partie", score: r.score, cash: r.cash, destroyed: r.destroyed, time: r.time, maxWanted: r.maxWanted, record }, {
      again: () => startRun(),
      garage: () => garage.openVehicles({ onPlay: () => startRun(), onBack: showTitle }),
      title: showTitle
    });
  }
  function camera(dt) {
    const c = S.cam, f = S.camFocus, v = S.player.vehicle, e = v || S.player.person;
    let tx = f.x, tz = f.z, dist = 58;
    if (e && S.mode !== "title") {
      const lead = Math.min(10, Math.hypot(e.vx, e.vz) * 0.28);
      const sp = Math.hypot(e.vx, e.vz) || 1;
      tx += e.vx / sp * lead;
      tz += e.vz / sp * lead;
      dist = v ? 58 + Math.min(16, Math.abs(v.speed) * 0.35) : 44;
    }
    if (S.mode === "title") dist = 80;
    const k = Math.min(1, 5 * dt);
    c.x += (tx - c.x) * k;
    c.z += (tz - c.z) * k;
    c.d += (dist * [1, 0.8, 1.25][S.cam.zoom || 0] - c.d) * Math.min(1, 2 * dt);
    c.shake = Math.max(0, c.shake - dt * 2.2);
    const sx = (Math.random() - 0.5) * c.shake * 1.6, sz = (Math.random() - 0.5) * c.shake * 1.6, ty = e && !S.player.vehicle ? 0 : v ? v.y * 0.6 : 0;
    const cam = ctx.camera, cosT = Math.cos(c.tilt), sinT = Math.sin(c.tilt);
    cam.position.set(c.x + c.sin * cosT * c.d + sx, ty + sinT * c.d, c.z + c.cos * cosT * c.d + sz);
    cam.lookAt(c.x + sx, ty, c.z + sz);
  }
  function minimap(g, w, h2) {
    const p = S.player.pos(), c = S.cam.cos, sn = S.cam.sin, s = 2.2, step = 4;
    g.fillStyle = "#2f3a34";
    g.fillRect(0, 0, w, h2);
    for (let y = 0; y < h2; y += step) for (let x = 0; x < w; x += step) {
      const mx = (x + step / 2 - w / 2) * s, my = (y + step / 2 - h2 / 2) * s;
      const X = p.x + c * mx + sn * my, Z = p.z - sn * mx + c * my, r = roadAt(X, Z);
      g.fillStyle = r ? r.half > 8 ? "#e9c46a" : "#c9ced4" : isWater(X, Z) ? "#2a6f97" : biomeColor(X, Z);
      g.fillRect(x, y, step, step);
    }
    const dot = (x, z, col, sz = 3) => {
      const dx = x - p.x, dz = z - p.z, px = (c * dx - sn * dz) / s + w / 2, py = (sn * dx + c * dz) / s + h2 / 2;
      if (px < 2 || py < 2 || px > w - 2 || py > h2 - 2) return;
      g.fillStyle = col;
      g.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    };
    for (const v of S.vehicles) if (v.team === "law" && !v.destroyed) dot(v.x, v.z, (T2 * 4 | 0) % 2 ? "#e24b4b" : "#4a6cf0", 4);
    const b = S.pick.beacon();
    if (b) dot(b.x, b.z, "#fad24c", 6);
    const tg = S.target.target();
    if (tg) dot(tg.x, tg.z, "#f08a2b", 6);
    for (const t of S.ramps.list) dot(t.x, t.z, "#f08a2b", 4);
    const ad = S.airdrop.target();
    if (ad) dot(ad.x, ad.z, "#fad24c", 6);
    const rs = S.rescue.target();
    if (rs) dot(rs.x, rs.z, rs.kind === "fetch" ? "#65d69a" : "#e24b4b", 6);
    if (S.dest) {
      const dx = S.dest.x - p.x, dz = S.dest.z - p.z, mx = (c * dx - sn * dz) / s, my = (sn * dx + c * dz) / s, m = Math.max(Math.abs(mx), Math.abs(my), 1), k = Math.min(1, (w / 2 - 6) / m);
      g.fillStyle = "#e24b4b";
      g.fillRect(w / 2 + mx * k - 4, h2 / 2 + my * k - 4, 8, 8);
    }
    g.fillStyle = "#fff";
    g.fillRect(w / 2 - 2.5, h2 / 2 - 2.5, 5, 5);
  }
  function hud(dt) {
    const h2 = ctx.ui.hud, v = S.player.vehicle, p = S.player.person;
    h2.set("score", S.run.score);
    h2.set("wanted", { level: S.wanted.level, searching: S.wanted.sinceCrime > 4 && S.police.nearestDist() > 60 });
    if (v) {
      h2.set("health", Math.max(0, v.hp / v.maxHp));
      h2.set("speed", Math.round(Math.abs(v.speed) * 3.6));
      h2.set("nitro", v.nitro);
    } else if (p) {
      h2.set("health", Math.max(0, p.hp / S.player.maxHp));
      h2.set("speed", null);
    }
    const slots = JSON.stringify([v ? Math.round((1 - v.nitro) * 20) : 20, S.items.repair]);
    if (slots !== lastSlots) {
      lastSlots = slots;
      h2.set("slots", [{ icon: "bolt", cooldown: v ? 1 - v.nitro : 1 }, { icon: "heart", count: S.items.repair, cooldown: S.items.repair ? 0 : 1 }]);
    }
    let act = "";
    if (v && v.def.armed) act = "fire";
    if (act !== lastAct) {
      lastAct = act;
      h2.set("action", act ? { icon: act, onPress: () => act === "fire" ? S.player.fire() : S.player.interact() } : null);
    }
  }
  var ctx, S, sky, world, stage, garage, screens, T2, lastAct, lastSlots, deadT, titleA, secT, START, game_default, biomeColor;
  var init_game = __esm({
    "games/arcade/game.js"() {
      init_core();
      init_sky();
      init_world();
      init_layout();
      init_fx2();
      init_hub();
      init_hit_peds();
      init_vehicle2();
      init_track();
      init_people2();
      init_vehicles();
      init_ped();
      init_traffic2();
      init_police();
      init_wanted();
      init_player();
      init_missions();
      init_eggs();
      init_pickups();
      init_rescue();
      init_target();
      init_airdrop();
      init_ramp_trucks();
      init_arrest();
      init_player();
      init_economy();
      init_stage();
      init_garage2();
      init_screens();
      init_map();
      init_xray();
      init_dest();
      T2 = 0;
      lastAct = "";
      lastSlots = "";
      deadT = 0;
      titleA = 0;
      secT = 0;
      START = { x: 67, z: 96, yaw: 0 };
      game_default = defineGame({
        id: "arcade",
        title: "Arcade",
        saveSchema: 1,
        bindings: {
          accelerate: ["z", "ArrowUp"],
          brake: ["s", "ArrowDown"],
          left: ["q", "ArrowLeft"],
          right: ["d", "ArrowRight"],
          handbrake: [" "],
          jump: [" "],
          nitro: ["Tab", "Shift", "1"],
          cruise: ["a"],
          fire: ["f", "Enter"],
          interact: ["e"],
          map: ["m"],
          camera: ["c"],
          repair: ["r", "2"],
          pause: ["Escape", "p"]
        },
        async init(c) {
          ctx = c;
          S = createHub(ctx);
          S.save = Object.assign(DEFAULT_SAVE(), ctx.save.get("p", {}) || {});
          S.save.stats = Object.assign({ runs: 0, destroyed: 0, time: 0 }, S.save.stats);
          S.applyPerk();
          ctx.save.set("p", S.save);
          sky = createSky(ctx, { style: "flat", startHour: 14, weather: "clear", dayLengthSec: 1800 });
          ctx.camera.fov = 32;
          ctx.camera.updateProjectionMatrix();
          ctx.renderer.domElement.style.filter = "saturate(1.12) contrast(1.04)";
          S.fx = createFx2(ctx);
          S.crowd = createCrowd(ctx, { max: Math.max(12, ctx.perf.tier.maxPeople), style: "voxel" });
          S.econ = createEconomy(S);
          S.wanted = createWanted(S);
          S.player = createPlayer(S);
          S.police = createPolice(S);
          S.traffic = createTraffic(S);
          S.missions = createMissions(S);
          S.eggs = createEggs(S);
          S.rescue = createRescue(S);
          S.target = createTarget(S);
          S.ramps = createRampTrucks(S);
          S.airdrop = createAirdrop(S);
          S.arrest = createArrest(S);
          S.pick = createPickups(S);
          S.world = world = createWorld(ctx, {
            eggAt: (cx, cz) => S.eggs.eggAt(cx, cz),
            ramps: (x, z) => S.ramps.near(x, z),
            onCell: (cx, cz, d) => {
              S.eggs.onCell(cx, cz, d);
              S.traffic.onCell(cx, cz, d);
            },
            onCellFree: (cx, cz, d) => S.eggs.onCellFree(cx, cz, d),
            loadRadius: 118
          });
          S.fx.module.ground = (x, z) => world.groundAt(x, z, 0);
          S.vcol = vehicleCollisions(ctx);
          ctx.events.on("vehicle:collision", (e) => {
            const rel = e.relSpeed || 0;
            e.a.lastHitBy = e.b;
            e.b.lastHitBy = e.a;
            S.onVehicleHit(e.a, e.b, rel);
            const law = e.a.team === "law" ? e.a : e.b.team === "law" ? e.b : null, pl = e.a.isPlayer ? e.a : e.b.isPlayer ? e.b : null;
            if (law && pl && rel > 4) S.hurt(pl, (rel - 4) * 1.2, law);
            if (pl) S.shake(Math.min(0.8, rel / 20));
          });
          ctx.events.on("vehicle:crash", (e) => {
            if (e.vehicle.isPlayer) S.shake(Math.min(0.8, e.impulse / 22));
          });
          stage = createStage(ctx);
          garage = createGarage2(S, stage);
          screens = createScreens(S, stage);
          S.mapScreen = createMapScreen(S);
          S.destMark = createDest(S);
          S.dest = null;
          S.onPlayerDeath = (why) => {
            if (S.mode !== "play") return;
            S.mode = "dying";
            deadT = 2;
            S.deathWhy = why;
            S.shake(0.9);
          };
          S.camFocus.x = START.x;
          S.camFocus.z = START.z;
          ctx.ui.hud.set("cash", S.save.cash);
          showTitle();
        },
        update(dt) {
          T2 += dt;
          garage.tick(dt);
          if (S.mode === "title") {
            titleA += dt * 0.08;
            S.camFocus.x = START.x + Math.cos(titleA) * 30;
            S.camFocus.z = START.z + Math.sin(titleA) * 30;
            world.update(S.camFocus.x, S.camFocus.z);
            camera(dt);
            sky.update(dt);
            sky.follow(ctx.camera.position);
            return;
          }
          if (S.mode === "loading") {
            world.update(S.camFocus.x, S.camFocus.z);
            const st = world.streamer.stats;
            ctx.ui.loading.progress(Math.min(1, st.built / 14));
            camera(dt);
            if (world.loaded(START.x, START.z) && st.pending <= 2 && st.built >= 6) beginPlay();
            sky.update(dt);
            sky.follow(ctx.camera.position);
            return;
          }
          if (S.mode === "menu") {
            camera(dt);
            sky.follow(ctx.camera.position);
            return;
          }
          const playing = S.mode === "play";
          if (playing) {
            S.run.time += dt;
            S.run.score += dt * 2;
            if (S.protect) {
              if (!S.policeSeen) {
                for (const c of S.vehicles) if (c.team === "law" && !c.destroyed && !c.fly && Math.hypot(c.x - S.camFocus.x, c.z - S.camFocus.z) < 85) {
                  S.policeSeen = true;
                  break;
                }
              }
              if (S.policeSeen || S.run.time > 150) {
                S.protect = false;
                ctx.ui.toast("La police est l\xE0 : ta voiture n'est plus prot\xE9g\xE9e !", { kind: "bad", duration: 3500 });
              }
            }
          }
          const i = ctx.input;
          if (playing) {
            if (i.pressed("interact")) S.player.interact();
            if (i.pressed("repair")) S.player.useRepair();
            if (i.pressed("map")) openMap();
            if (i.pressed("camera")) S.cam.zoom = ((S.cam.zoom || 0) + 1) % 3;
            S.player.update(dt);
          }
          if (playing) {
            S.ramps.update(dt);
            S.traffic.update(dt);
            S.police.update(dt, T2);
            S.wanted.update(dt);
            S.arrest.update(dt);
          } else S.police.proj.update(dt);
          const list = S.vehicles.slice();
          for (const v of list) {
            if (v.dead) continue;
            v.hitCd -= dt;
            if (v.hitCd < 0) v.hitCd = 0;
            if (v.slipT > 0) v.slipT -= dt;
            if (v.isPlayer) {
              v.invulnerable = !!S.save.spectator || !!S.protect || S.boost.shield > 0;
              v.perfK = (v.baseK || PERF) * (S.boost.speed > 0 ? S.boost.speedK : 1) * (v.slipT > 0 ? 0.65 : 1);
            }
            const c = v.ctrl;
            if (v.destroyed) {
              c.throttle = 0;
              c.steer = 0;
              c.handbrake = false;
              c.nitro = false;
            }
            S.wif.cur = v;
            const st = v.isPlayer && S.stunt;
            v.step(dt, st ? st.air.filter(c) : c);
            S.wif.cur = null;
            if (st) {
              st.air.update(dt, c);
              st.tracker.update(dt);
            }
            if (v.isPlayer) track(S, v, dt);
            if (!v.fly && !v.destroyed && v.state.onGround && S.wif.surface(v.x, v.z) === "water") S.hurt(v, 22 * dt, null);
            S.grid.update(v, v.x, v.z);
          }
          S.vcol.update(dt);
          for (const v of list) if (!v.dead && !v.fly && Math.abs(v.vx) + Math.abs(v.vz) > 3 && !(v.team === "law" && S.peds.length === 0)) collidePeds(S, v);
          for (const p of S.peds.slice()) {
            if (p.hitCd > 0) p.hitCd -= dt;
            if (p.state !== "fly") syncPed(S, p, dt);
          }
          if (S.player.person && S.player.person.hitCd === void 0) S.player.person.hitCd = 0;
          S.crowd.update(dt);
          S.fx.update(dt);
          S.econ.update(dt);
          if (playing) {
            S.pick.update(dt, T2);
            S.rescue.update(dt);
            S.target.update(dt);
            S.airdrop.update(dt);
            S.destMark.update();
            S.eggs.update(dt, T2);
            S.eggs.tick(dt);
            S.missions.tick(dt);
            secT += dt;
            if (secT >= 1) {
              secT = 0;
              const f = S.camFocus;
              S.run.biomes.add(biomeOf(Math.floor(f.x / CELL), Math.floor(f.z / CELL)).id);
              S.run.maxWanted = Math.max(S.run.maxWanted, S.wanted.level);
            }
            if (S.chains.size > 40) {
              for (const [k, c] of S.chains) if (S.run.time - c.t > 6) S.chains.delete(k);
            }
          }
          if (S.mode === "dying") {
            deadT -= dt;
            if (deadT <= 0) endRun();
          }
          const fo = S.player.vehicle || S.player.person;
          if (fo) {
            S.camFocus.x = fo.x;
            S.camFocus.z = fo.z;
            S.camFocus.y = fo.y;
          }
          const sp = S.player.vehicle ? S.player.vehicle : null;
          (S.xray || (S.xray = createXray(ctx.THREE))).follow(sp && !sp.fly ? sp : null);
          world.update(S.camFocus.x, S.camFocus.z, sp ? -Math.sin(sp.yaw) : 0, sp ? -Math.cos(sp.yaw) : -1);
          camera(dt);
          sky.update(dt);
          sky.follow(ctx.camera.position);
          hud(dt);
        }
      });
      biomeColor = (x, z) => ({ city: "#8f8a7a", suburb: "#5f8f4f", country: "#4f8a3f", desert: "#a98852", snow: "#dfe8ee", port: "#7f8a8c", sea: "#2a6f97" })[biomeOf(Math.floor(x / CELL), Math.floor(z / CELL)).id] || "#444";
    }
  });

  // games/arcade/.portable-entry.js
  init_core();
  boot(() => Promise.resolve().then(() => (init_game(), game_exports)), { gameId: "arcade", title: "Arcade", menuUrl: "../../index.html" });
})();
