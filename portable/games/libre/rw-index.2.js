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
    const key3 = "roadworld." + gameId, bak = key3 + ".bak", legacyMark = key3 + ".legacy";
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
        raw = ls.getItem(key3);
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
        const prev = l.getItem(key3);
        if (prev && prev !== payload && parse(prev)) {
          try {
            l.setItem(bak, prev);
          } catch (e) {
          }
        }
        l.setItem(key3, payload);
        return true;
      } catch (e) {
        try {
          l.removeItem(bak);
          l.setItem(key3, payload);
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
            l.removeItem(key3);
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
    const norm4 = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const press = (k) => {
      if (!down.has(k)) edge.add(k);
      down.add(k);
    };
    target.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = norm4(e);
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
      down.delete(norm4(e));
      const d = digitOf(e);
      if (d) down.delete(d);
    });
    const releaseAll = () => {
      down.clear();
      edge.clear();
      padDown.clear();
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
      lockPointer(el2) {
        const t = el2 || opts.lockElement || document.body;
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
        map: "Carte"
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
    const THREE2 = window.THREE;
    if (THREE2 && !THREE2.__rwImageShare) {
      THREE2.__rwImageShare = true;
      const images = /* @__PURE__ */ new Map();
      for (const C2 of [THREE2.ImageLoader, THREE2.ImageBitmapLoader]) {
        if (!C2 || !C2.prototype || typeof C2.prototype.load !== "function") continue;
        const orig = C2.prototype.load;
        C2.prototype.load = function(url, onLoad, onProgress, onError) {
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
    const texLoader = new THREE2.TextureLoader();
    let gltfLoaderPromise = null;
    const maxAniso = renderer && renderer.capabilities ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;
    const describe2 = (e) => e && e.message || e && e.type || String(e);
    function ensureGLTFLoader() {
      if (THREE2.GLTFLoader && window.MeshoptDecoder) return Promise.resolve();
      if (!gltfLoaderPromise) {
        gltfLoaderPromise = new Promise((res, rej) => {
          const s = document.createElement("script");
          s.src = GLTF_URL;
          s.onload = () => THREE2.GLTFLoader ? loadScript(MESHOPT_URL).then(res) : rej(new Error("GLTFLoader charg\xE9 mais THREE.GLTFLoader absent (mauvaise version ? il faut celui de three r128)"));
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
              if (!e.data) t.encoding = THREE2.sRGBEncoding;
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
          p = ensureGLTFLoader().then(() => new Promise((res, rej) => newGLTFLoader(THREE2).load(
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
        const mats2 = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats2) {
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
      register(manifest3, baseUrl = location.href) {
        for (const [id, e] of Object.entries(manifest3)) registry.set(id, { ...e, url: new URL(e.url, baseUrl).href });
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
      warm(object3D, camera, o = {}) {
        const scene = o.scene || deps.getScene && deps.getScene();
        const cam = camera || deps.getCamera && deps.getCamera();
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
        const vp = shared.get("rw:warm-vp") || shared.set("rw:warm-vp", [new THREE2.Vector4(), new THREE2.Vector4()]).get("rw:warm-vp");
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
      warmMany(objects, camera, onProgress) {
        return new Promise((resolve) => {
          const list = objects.slice();
          const total = list.length || 1;
          if (!list.length) return resolve();
          const step = () => {
            const o = list.shift();
            try {
              api.warm(o, camera);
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
      shared(key3, factory) {
        if (!shared.has(key3)) shared.set(key3, factory());
        return shared.get(key3);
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
          const t = new THREE2.CanvasTexture(c);
          t.encoding = THREE2.sRGBEncoding;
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
      newGLTFLoader = (THREE2) => {
        const l = new THREE2.GLTFLoader();
        if (window.MeshoptDecoder) l.setMeshoptDecoder(window.MeshoptDecoder);
        return l;
      };
      CONCURRENCY = 4;
    }
  });

  // common/core/perf.js
  function createPerf(renderer, settings, events, opts = {}) {
    const forced = ORDER.includes(opts.forceQuality) ? opts.forceQuality : null;
    const startTier = ORDER.includes(opts.startTier) ? opts.startTier : "medium";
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
          } else if (quality !== "low") {
            quality = ORDER[ORDER.indexOf(quality) - 1];
            scale = 0.85;
            ceiling = 1;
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
    events.on("settings:change", ({ key: key3, value }) => {
      if (ownChange) return;
      if (key3 === "quality" && !forced && value !== (auto ? "auto" : quality)) applyQuality(value);
      else if (key3 === "resolutionScale" && typeof value === "number") {
        scale = Math.min(1, Math.max(MIN_SCALE, value));
        ceiling = Math.max(ceiling, scale);
        apply();
      } else if (key3 === "*") {
        setting = settings.get("quality");
        if (!forced && setting !== (auto ? "auto" : quality)) applyQuality(setting);
      }
    });
    apply();
    return api;
  }
  var ORDER, TIERS, MIN_SCALE;
  var init_perf = __esm({
    "common/core/perf.js"() {
      ORDER = ["low", "medium", "high"];
      TIERS = {
        low: { pixelRatio: 1, shadowMapSize: 1024, shadowDistance: 50, viewDistance: 260, density: 0.35, particles: 0.4, maxCars: 6, maxPeople: 6 },
        medium: { pixelRatio: 1.25, shadowMapSize: 2048, shadowDistance: 90, viewDistance: 500, density: 0.7, particles: 0.8, maxCars: 14, maxPeople: 16 },
        high: { pixelRatio: 1.5, shadowMapSize: 2048, shadowDistance: 130, viewDistance: 800, density: 1, particles: 1, maxCars: 22, maxPeople: 30 }
      };
      MIN_SCALE = 0.6;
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
    const THREE2 = window.THREE;
    const c = new THREE2.Color(hex3);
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
    const integrated = apple || intelXe || weakIntegrated || radeonIntegrated;
    let tier = "medium";
    if (software) tier = "low";
    else if (apple) tier = "high";
    else if (intelXe || radeonIntegrated) tier = "medium";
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
    let last = 0, nextTick2 = 0, acc = 0, wasPaused = false;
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
        nextTick2 = 0;
        return;
      }
      const cap = capMs();
      if (cap) {
        if (now < nextTick2 - TOL) return;
        nextTick2 += cap;
        if (nextTick2 < now - cap) nextTick2 = now;
      } else nextTick2 = now;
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
        nextTick2 = 0;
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
    let box3 = null;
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
      if (!box3) {
        box3 = document.createElement("pre");
        box3.style.cssText = "position:fixed;left:8px;bottom:8px;margin:0;padding:10px 12px;background:" + INK + ";color:" + ALERT + ";font:12px/1.4 monospace;z-index:99;max-width:min(90vw,820px);max-height:40vh;overflow:auto;white-space:pre-wrap;border:2px solid " + ALERT + ";cursor:pointer";
        box3.title = "Cliquer pour fermer";
        box3.addEventListener("click", () => {
          box3.remove();
          box3 = null;
          lines.length = 0;
          seen.clear();
        });
        document.body.appendChild(box3);
      }
      box3.textContent = lines.map((l) => (l.n > 1 ? "(\xD7" + l.n + ") " : "") + l.msg).join("\n\n");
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
  function showFatal(title2, detail) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:" + INK + ";color:" + PAPER + ";z-index:100;font:16px/1.5 'RW Text','Pixelify Sans',system-ui,sans-serif;padding:24px;text-align:center";
    const card = document.createElement("div");
    card.style.cssText = "max-width:520px";
    const h2 = document.createElement("h1");
    h2.textContent = title2;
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
    let el2 = null;
    const root2 = document.documentElement.style;
    return {
      show(text) {
        if (!el2) {
          el2 = document.createElement("div");
          el2.style.cssText = "position:fixed;top:0;left:0;right:0;padding:8px 12px;background:" + YELLOW + ";color:" + INK + ";font:700 14px system-ui,sans-serif;text-align:center;z-index:98";
          document.body.appendChild(el2);
        }
        el2.textContent = text;
        el2.style.display = "block";
        root2.setProperty("--rw-strip-h", el2.offsetHeight + "px");
      },
      hide() {
        if (el2) el2.style.display = "none";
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
      const mats2 = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats2) for (const k in m) {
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
    let el2 = null, last = "", nextText = 0, nextMem = 0, mem = 0;
    const visible2 = () => force || !!ctx2.settings.get("showFps");
    function ensure() {
      if (el2) return el2;
      el2 = document.createElement("pre");
      el2.style.cssText = "position:fixed;top:calc(6px + var(--rw-strip-h, 0px));left:6px;margin:0;padding:6px 8px;background:" + INK + ";color:" + PAPER + ";font:12px/1.35 monospace;z-index:97;pointer-events:none;white-space:pre";
      document.body.appendChild(el2);
      return el2;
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
          if (el2 && el2.style.display !== "none") el2.style.display = "none";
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
  function h(tag, props2, ...kids) {
    const el2 = document.createElement(tag);
    if (props2) {
      for (const [k, v] of Object.entries(props2)) {
        if (v == null || v === false) continue;
        if (k === "class") el2.className = v;
        else if (k === "text") el2.textContent = v;
        else if (k === "html") el2.innerHTML = v;
        else if (k === "on") for (const [ev, fn] of Object.entries(v)) el2.addEventListener(ev, fn);
        else if (k === "style") {
          for (const [n, val] of Object.entries(v)) {
            if (n.startsWith("--")) el2.style.setProperty(n, val);
            else el2.style[n] = val;
          }
        } else if (k === "data") Object.assign(el2.dataset, v);
        else if (k === "attrs") for (const [a, val] of Object.entries(v)) el2.setAttribute(a, val);
        else el2[k] = v;
      }
    }
    append(el2, kids);
    return el2;
  }
  function append(el2, kids) {
    for (const k of kids.flat(3)) {
      if (k == null || k === false) continue;
      el2.appendChild(typeof k === "object" ? k : document.createTextNode(String(k)));
    }
    return el2;
  }
  function clear(el2) {
    while (el2.firstChild) el2.removeChild(el2.firstChild);
    return el2;
  }
  function setText(el2, text) {
    const t = String(text);
    if (el2.textContent !== t) el2.textContent = t;
  }
  function setVar(el2, name, value) {
    const v = String(value);
    if (el2.style.getPropertyValue(name) !== v) el2.style.setProperty(name, v);
  }
  function setClass(el2, cls, on) {
    if (el2.classList.contains(cls) !== !!on) el2.classList.toggle(cls, !!on);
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
      const items = [...container.querySelectorAll('button:not([disabled]), input:not([type=file]), [tabindex="0"]')].filter((x) => !x.hidden);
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
    const key3 = name + cls;
    let s = cache.get(key3);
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
    cache.set(key3, s);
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
    const poly2 = document.createElementNS(NS, "polygon");
    poly2.setAttribute("points", POINTS);
    svg.appendChild(poly2);
    i.appendChild(svg);
    return i;
  }
  function createStars(o = {}) {
    const max = Math.max(1, Math.min(6, Math.round(Number(o.max) || 5)));
    const el2 = document.createElement("span");
    el2.className = "rw-stars";
    el2.setAttribute("aria-label", "Niveau de recherche");
    const list = Array.from({ length: max }, makeStar);
    list.forEach((s) => el2.appendChild(s));
    const api = {
      el: el2,
      max,
      /** level : étoiles acquises (0 à max) ; searching : la police cherche (clignotement). */
      set(level, searching = false) {
        const n = Math.max(0, Math.min(max, Math.round(Number(level) || 0)));
        list.forEach((s, i) => s.classList.toggle("is-on", i < n));
        el2.classList.toggle("is-off", n === 0);
        el2.classList.toggle("is-searching", !!searching && n > 0);
        el2.setAttribute("aria-label", "Niveau de recherche : " + n + " sur " + max);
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
    const el2 = h("span", { class: "rw-od rw-num", attrs: { "aria-live": "off" } });
    let cols = [], current = null, label = null;
    const strip = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";
    function build(digits) {
      el2.textContent = "";
      cols = [];
      for (let i = 0; i < digits.length; i++) {
        const i1 = h("i", { text: strip });
        const col = h("span", { class: "rw-od-d" }, i1);
        col.style.setProperty("--k", String(digits.length - 1 - i));
        cols.push(col);
        el2.appendChild(col);
      }
      if (suffix) el2.appendChild(h("small", { text: suffix }));
    }
    return {
      el: el2,
      /** Affiche la valeur (entier ≥ 0). `instant` : sans défilement. */
      set(v, instant) {
        v = Math.max(0, Math.floor(Number(v) || 0));
        if (v === current) return;
        const s = String(v);
        const prev = current == null ? -1 : String(current).length;
        current = v;
        if (s.length !== prev) {
          build(s);
          if (instant !== false) el2.classList.add("is-instant");
        } else if (instant) el2.classList.add("is-instant");
        for (let i = 0; i < cols.length; i++) {
          const d = s[i];
          if (cols[i].dataset.d !== d) {
            cols[i].dataset.d = d;
            cols[i].style.setProperty("--d", d);
          }
        }
        el2.setAttribute("aria-label", s);
        if (el2.classList.contains("is-instant")) requestAnimationFrame(() => requestAnimationFrame(() => el2.classList.remove("is-instant")));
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
      const el2 = document.querySelector("[data-hud-cash]");
      if (el2) {
        const r = el2.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, el: el2 };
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
        const P3 = (x, y, ry, s, o) => ({ transform: `translate(${x}px,${y}px) perspective(500px) rotateY(${ry}deg) scale(${s})`, opacity: o });
        const a = b.animate([
          { ...P3(0, 0, 0, 0.5, 0), offset: 0, easing: "ease-out" },
          { ...P3(side * 0.6, -hop, 270, 1, 1), offset: 0.14, easing: "ease-in" },
          { ...P3(side, 0, 540, 1, 1), offset: 0.3, easing: "ease-out" },
          { ...P3(side * 1.15, -hop * 0.35, 720, 1, 1), offset: 0.4, easing: "ease-in" },
          { ...P3(side * 1.25, 0, 900, 1, 1), offset: 0.48 },
          { ...P3(side * 1.25, 0, 900, 1, 1), offset: 0.6, easing: "steps(8, end)" },
          { ...P3(tx, ty, 1620, 0.45, 1), offset: 0.98 },
          { ...P3(tx, ty, 1620, 0.45, 0), offset: 1 }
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
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" || a.nodeType || b.nodeType) return false;
    const ka = Object.keys(a);
    if (ka.length !== Object.keys(b).length) return false;
    for (const k of ka) if (!same(a[k], b[k])) return false;
    return true;
  }
  function createHud(ctx2) {
    let el2 = null, layout = null, refs = {}, mini = null, minimapTimer = 0;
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
    const BUILD = {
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
        if (v) setText(e, v);
      },
      slots(list) {
        const box3 = refs.slots;
        if (!box3) return;
        list = Array.isArray(list) ? list : [];
        while (box3.children.length < list.length) box3.appendChild(h("div", { class: "h-slot" }, h("span"), h("b"), h("i")));
        while (box3.children.length > list.length) box3.lastChild.remove();
        list.forEach((it, i) => {
          const s = box3.children[i], o = typeof it === "string" ? { icon: it } : it || {};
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
        const box3 = refs.map;
        if (!box3) return;
        box3.textContent = "";
        mini = null;
        if (!v) return;
        if (v.nodeType === 1) {
          v.classList.add("rw-pixel");
          box3.appendChild(v);
          return;
        }
        if (typeof v === "function") {
          const c = h("canvas", { class: "rw-pixel" });
          c.width = c.height = 96;
          box3.appendChild(c);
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
        layout = BUILD[layoutId] ? layoutId : "minimal";
        ensureTheme(ctx2, LAYOUT_THEME[layout]);
        refs = {};
        el2 = h("div", { class: "rw-hud hud--" + layout }, BUILD[layout]());
        root().appendChild(el2);
        addEventListener("keydown", onKey);
        applyAll();
      },
      /** Pose une valeur : score cash timer wanted health speed ammo slots minimap action (+ nitro hint biome counters help). */
      set(key3, value) {
        if (key3 in values && same(values[key3], value)) return;
        values[key3] = value;
        if (el2 && APPLY[key3]) APPLY[key3](value);
      },
      unmount() {
        if (minimapTimer) {
          clearInterval(minimapTimer);
          minimapTimer = 0;
        }
        removeEventListener("keydown", onKey);
        if (el2) el2.remove();
        el2 = null;
        refs = {};
        layout = null;
      },
      /** Mode photo : masque tout le HUD (true/false, sans argument = bascule). */
      photo(on) {
        if (el2) setClass(el2, "is-photo", on == null ? !el2.classList.contains("is-photo") : on);
      },
      /** Panneau d'aide de Goofy (true/false, sans argument = bascule). */
      panel(on) {
        if (el2) setClass(el2, "is-panel-off", on == null ? !el2.classList.contains("is-panel-off") : !on);
      },
      get layout() {
        return layout;
      }
    };
    return api;
  }
  var LAYOUT_THEME, clamp;
  var init_hud = __esm({
    "common/ui/hud.js"() {
      init_dom();
      init_icons();
      init_stars();
      init_money();
      LAYOUT_THEME = { arcade: "arcade", libre: "libre", goofy: "goofy" };
      clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    }
  });

  // common/ui/overlays.js
  function createOverlays(ctx2) {
    let loadEl = null, fill = null, titleEl = null, pct = null;
    const loading = {
      show(title2) {
        if (!loadEl) {
          fill = h("i");
          titleEl = h("h1", { class: "rw-load-title" });
          pct = h("span", { class: "rw-num", text: "0" });
          loadEl = h(
            "div",
            { class: "rw-screen rw-loading", attrs: { role: "status" } },
            h("div", { class: "rw-load-box" }, titleEl, h("div", { class: "rw-load-bar" }, fill), h("div", { class: "rw-load-pct" }, pct, "%"))
          );
          root().appendChild(loadEl);
        }
        titleEl.textContent = title2 || "Chargement";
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
        if (pct.textContent !== t) pct.textContent = t;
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
    function dialog(cls, title2, bodyNode, actions, dismissable, tone) {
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
      if (title2) card.appendChild(h("h2", { class: "rw-title" }, tone === "bad" ? h("span", { class: "rw-ico-lg", html: icon("cross") }) : null, title2));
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
      (bar.firstChild || card).focus();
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
    const wrap2 = h("div", { class: "rw-tabs", attrs: { role: "group" } });
    const btns = options.map(([v, label]) => {
      const b = h("button", { class: "rw-tab", attrs: { type: "button", "aria-pressed": String(v === current) }, text: label, on: { click: () => {
        onPick(v);
        btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      } } });
      return b;
    });
    btns.forEach((b) => wrap2.appendChild(b));
    return wrap2;
  }
  function row(label, control, extra) {
    return h("div", { class: "rw-row" }, h("span", { text: label }), control, extra);
  }
  function slider(min, max, step, value, onInput, fmt3) {
    const val = h("span", { class: "rw-val", text: fmt3(value) });
    const input = h("input", { class: "rw-range", type: "range", min, max, step, value });
    input.addEventListener("input", () => {
      const v = parseFloat(input.value);
      setText(val, fmt3(v));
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
    const S4 = ctx2.settings, tell = (t, k) => ctx2.ui && ctx2.ui.toast && ctx2.ui.toast(t, { kind: k });
    const pct = (v) => Math.round(v * 100) + " %";
    const colA = h(
      "div",
      { class: "rw-col" },
      h("h2", { class: "rw-section", text: "Image" }),
      row("Qualit\xE9", segment(QUALITY, S4.get("quality") || "auto", (v) => {
        S4.set("quality", v);
        ctx2.perf && ctx2.perf.setQuality && ctx2.perf.setQuality(v);
      })),
      row("Images / s max", segment(FPSCAP, S4.get("fpsCap") == null ? 60 : S4.get("fpsCap"), (v) => S4.set("fpsCap", v))),
      row("R\xE9solution", ...slider(0.5, 1, 0.05, S4.get("resolutionScale") || 1, (v) => S4.set("resolutionScale", v), pct)),
      row("Compteur d'images/s", toggle(S4.get("showFps"), (v) => S4.set("showFps", v), "Afficher les images par seconde")),
      row("Plein \xE9cran", h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Plein \xE9cran", on: { click: () => {
        try {
          document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        } catch (e) {
        }
      } } })),
      row("Mouvement r\xE9duit", toggle(S4.get("reducedMotion"), (v) => {
        S4.set("reducedMotion", v);
        applyMotion(S4);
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
      S4.reset();
      applyMotion(S4);
      if (ctx2.input && ctx2.input.resetBindings) ctx2.input.resetBindings();
      onBack && onBack();
    } }] }) } });
    const keysBtn = openControls && ctx2.input && h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Touches", on: { click: openControls } });
    if (keysBtn) colB.append(h("div", { class: "rw-tabs rw-tabs--gap" }, keysBtn));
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
        resetBtn,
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
        const key3 = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const hit = Object.keys(rawBindings()).find((a) => a !== r.action && (rawBindings()[a] || []).includes(key3));
        const other = hit && (describe(ctx2).find((x) => x.action === hit) || { action: hit, label: hit });
        save(r.action, [key3]);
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
    let el2 = null, cols = [], opts = null, index = 0, onKey = null;
    function build() {
      clear(el2);
      cols = [];
      opts.items.forEach((it, i) => {
        const r = RARITY[rarityKey(it.rarity)];
        const stage = h("div", { class: "rw-fiche-stage" });
        if (it.canvas) stage.appendChild(it.canvas);
        const col = h(
          "button",
          { class: "rw-fiche", attrs: { type: "button", "aria-label": it.name + ", " + r.label }, style: { "--rar": r.color }, on: { click: () => select(i, true) } },
          h("div", { class: "rw-fiche-name rw-num", text: it.name }),
          h("div", { class: "rw-fiche-rar", text: r.label }),
          stage,
          statBars(it.stats)
        );
        cols.push(col);
        el2.appendChild(col);
      });
      select(index, false);
    }
    function select(i, fire) {
      index = Math.max(0, Math.min(cols.length - 1, i));
      cols.forEach((c, k) => c.classList.toggle("is-selected", k === index));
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
          const cur2 = o.items[index];
          o.items = sortByRarity(o.items);
          index = Math.max(0, o.items.indexOf(cur2));
        }
        el2 = h("div", { class: "rw-screen rw-fiches", attrs: { role: "listbox" } });
        root().appendChild(el2);
        build();
        onKey = (e) => {
          if (e.key === "ArrowRight" || e.key === "d") select(index + 1, true);
          else if (e.key === "ArrowLeft" || e.key === "q") select(index - 1, true);
          else if (e.key === "Enter") opts.onSelect && opts.onSelect(opts.items[index], index);
          else if (e.key === "Escape" && opts.onBack) opts.onBack();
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
        if (el2) el2.remove();
        el2 = null;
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

  // common/ui/garage-shop.js
  function totals(vehicle, equipment) {
    const t = {};
    for (const [k] of STATS) t[k] = vehicle && vehicle.stats && vehicle.stats[k] || 0;
    for (const e of equipment || []) if (e.equipped) for (const [k] of STATS) t[k] += e.effect && e.effect[k] || 0;
    for (const [k] of STATS) t[k] = clamp2(t[k]);
    return t;
  }
  function buildGarageShopNode(g, articles) {
    let tab = g.vehicles && g.vehicles.length ? "vehicules" : g.equipment && g.equipment.length ? "equipements" : "articles";
    let preview = null;
    let sel = null;
    const cashEl = h("p", { class: "rw-shop-cash" });
    const tabBar = h("nav", { class: "rw-gs-tabs", attrs: { role: "tablist" } });
    const list = h("div", { class: "rw-gs-list" });
    const panel = h("div", { class: "rw-gs-stats" });
    const cur2 = () => (g.vehicles || []).find((v) => v.id === g.vehicleId) || (g.vehicles || [])[0] || null;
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
    function bars(before, after) {
      return STATS.map(([k, label]) => {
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
    function renderStats() {
      if (tab === "vehicules") return renderDetail();
      clear(panel);
      const v = cur2();
      const before = totals(v, equipOf());
      panel.append(h("h3", { class: "rw-section", text: v ? v.name + (v.maxLevel ? " \xB7 niveau " + (v.level || 1) + "/" + v.maxLevel : "") : "Aucun v\xE9hicule" }), ...bars(before, preview || before));
    }
    const selected = () => (g.vehicles || []).find((v) => v.id === sel) || cur2();
    const rarOf = (v) => v.rarity ? RARITY[rarityKey(v.rarity)] : null;
    const maxed = (v) => !!v.maxLevel && (v.level || 1) >= v.maxLevel;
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
      const v = selected(), c = cur2();
      if (!v) {
        panel.append(h("h3", { class: "rw-section", text: "Aucun v\xE9hicule" }));
        return;
      }
      const eq = equipOf(), mine = v.id === g.vehicleId, rar = rarOf(v);
      const next = mine && !maxed(v) && v.statsNext ? totals({ ...v, stats: v.statsNext }, eq) : null;
      let act = null, why = "";
      const buy = (price) => g.cash >= price ? "" : "Il te manque " + fmt(price - g.cash);
      if (!v.owned) {
        why = v.locked ? (v.note || "Verrouill\xE9e") + " requis" : buy(v.price);
        act = ["Acheter " + fmt(v.price), !why, () => apply(g.onBuyVehicle && g.onBuyVehicle(v), () => {
          v.owned = true;
          g.cash -= v.price;
        })];
      } else if (!mine) {
        act = ["Choisir", true, () => apply(g.onSelectVehicle && g.onSelectVehicle(v), () => {
          g.vehicleId = v.id;
        })];
      } else if (maxed(v)) {
        why = "Niveau maximum";
      } else {
        why = buy(v.upgradePrice);
        act = ["Am\xE9liorer " + fmt(v.upgradePrice), !why, () => apply(g.onUpgrade && g.onUpgrade(v), () => {
          v.level = (v.level || 1) + 1;
          if (v.statsNext) v.stats = v.statsNext;
          g.cash -= v.upgradePrice;
        })];
      }
      panel.append(...[
        h("h3", { class: "rw-section rw-gc-title", text: v.name }),
        h(
          "div",
          { class: "rw-gc-meta", style: rar ? { "--rar": rar.color } : {} },
          rar ? h("span", { class: "rw-gs-rar", text: rar.label }) : null,
          v.maxLevel ? h(
            "span",
            { class: "rw-gc-pips", attrs: { role: "img", "aria-label": "Niveau " + (v.level || 1) + " sur " + v.maxLevel } },
            Array.from({ length: v.maxLevel }, (_, i) => h("i", { class: v.owned && i < (v.level || 1) ? "on" : "" }))
          ) : null
        ),
        act ? h("button", { class: "rw-btn rw-btn--small rw-gc-act" + (act[1] ? "" : " rw-btn--secondary"), attrs: { type: "button", ...act[1] ? {} : { disabled: "" } }, text: act[0], on: { click: () => act[1] && act[2]() } }) : null,
        why ? h("p", { class: "rw-gc-why", text: why }) : null,
        h("p", { class: "rw-gc-cap", text: mine ? next ? "Au niveau suivant" : "Ta voiture" : "Compar\xE9e \xE0 ta voiture" }),
        ...bars(mine ? totals(v, eq) : totals(c, eq), mine ? next || totals(v, eq) : totals(v, eq))
      ].filter(Boolean));
    }
    function equipmentRows() {
      const v = cur2();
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
      const T5 = [];
      if (g.vehicles && g.vehicles.length) T5.push(["vehicules", "V\xE9hicules"]);
      if (g.equipment && g.equipment.length) T5.push(["equipements", "\xC9quipements"]);
      if (articles) T5.push(["articles", "Articles"]);
      for (const [id, label] of T5) tabBar.append(h("button", { class: "rw-btn rw-btn--small" + (id === tab ? " is-current" : " rw-btn--secondary"), attrs: { type: "button", role: "tab" }, text: label, on: { click: () => {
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
  var STATS, fmt, clamp2;
  var init_garage_shop = __esm({
    "common/ui/garage-shop.js"() {
      init_dom();
      init_icons();
      init_card();
      STATS = [["speed", "Vitesse"], ["power", "Puissance"], ["life", "Vie"], ["nitro", "Nitro"]];
      fmt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " $";
      clamp2 = (n) => Math.max(0, Math.min(100, Math.round(n)));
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
        const status = it.owned ? "Poss\xE9d\xE9" : it.locked ? "Verrouill\xE9" : it.price ? fmt2(it.price) : "Gratuit";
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
    let el2 = null, card = null, tabBar = null, body = null, title2 = null, quit = null, current = "reprendre";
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
        title2 = h("h1", { class: "rw-title", text: "Pause" }),
        tabBar,
        body,
        quit
      );
      el2 = h("div", { class: "rw-screen rw-dim" }, card);
      arrowNav(card);
      root().appendChild(el2);
    }
    return {
      open() {
        ensureTheme(ctx2);
        if (!el2) build();
        el2.hidden = false;
        tabBar.hidden = false;
        title2.textContent = "Pause";
        quit.hidden = false;
        setTab(null);
      },
      close() {
        if (el2) el2.hidden = true;
      },
      /** Ouvre les réglages seuls (hors pause) : utilisé par le menu principal. */
      openSettings(onClose) {
        if (!el2) build();
        el2.hidden = false;
        card.classList.add("rw-panel-wide");
        tabBar.hidden = true;
        title2.textContent = "R\xE9glages";
        quit.hidden = true;
        clear(body);
        body.append(buildSettings(ctx2, () => {
          if (onClose) {
            el2.hidden = true;
            onClose();
          } else this.open();
        }, () => {
          this.open();
          setTab("commandes");
        }));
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
    let el2 = null, opts = null, index = 0, items = [], onKey = null, onWheel = null;
    const R5 = {};
    function thumb(it) {
      const t = it.thumb;
      if (t && t.nodeType === 1) return t;
      if (typeof t === "string") return h("img", { src: t, alt: "", class: "rw-pixel" });
      return h("span", { class: "g-ph", html: icon("car"), style: { color: it.locked ? "var(--rw-shade)" : cssColor(it.color) } });
    }
    function buildItems() {
      clear(R5.car);
      items.forEach((it, i) => R5.car.appendChild(h("button", { class: "g-car", attrs: { type: "button", "aria-label": it.name }, on: { click: () => select(i) } }, h("div", { class: "g-thumb" }, thumb(it)))));
    }
    function counts() {
      const c = { common: 0, rare: 0, epic: 0, mythic: 0, legendary: 0 };
      items.forEach((it) => {
        if (!it.locked && it.rarity) c[rarityKey(it.rarity)]++;
      });
      return opts.counts ? { ...c, ...opts.counts } : c;
    }
    function refresh() {
      const it = items[index];
      if (!it) return;
      const r = it.rarity && RARITY[rarityKey(it.rarity)] || RARITY.epic;
      el2.style.setProperty("--g-bg", it.rarity ? r.color : "var(--rw-garage-bg)");
      setText(R5.name, it.name);
      setText(R5.rar, r.label);
      R5.stats.replaceWith(R5.stats = statBars(it.stats));
      const cs = counts(), total = items.length, owned = items.filter((x) => !x.locked).length;
      setText(R5.total, owned + "/" + total);
      for (const k in R5.counts) setText(R5.counts[k], cs[k]);
      [...R5.car.children].forEach((b, i) => {
        const o = i - index;
        b.classList.toggle("is-far", Math.abs(o) > 2);
        b.classList.toggle("is-sel", o === 0);
        b.style.setProperty("--o", o);
      });
      const up = it.upgrade || { level: 0, max: 1 };
      setVar(R5.upBar.firstChild, "--v", (up.max ? up.level / up.max : 0).toFixed(2));
      const maxed = up.level >= up.max, poor = opts.cash != null && up.price != null && opts.cash < up.price;
      R5.buy.disabled = it.locked ? false : maxed || poor;
      setText(R5.price, it.locked ? it.price != null ? it.price : "" : maxed ? "Max" : up.price != null ? up.price : "");
      const cur2 = it.color != null ? cssColor(it.color).toLowerCase() : null;
      R5.pal.forEach((b) => b.classList.toggle("is-sel", b.dataset.c === cur2));
    }
    function select(i) {
      const n = Math.max(0, Math.min(items.length - 1, i));
      if (n === index && R5.ready) return;
      index = n;
      R5.ready = true;
      refresh();
      opts.onSelect && opts.onSelect(items[index], index);
    }
    function paint(c) {
      const it = items[index];
      if (!it || it.locked) return;
      it.color = c;
      refresh();
      opts.onPaint && opts.onPaint(it, c, R5.pal.findIndex((b) => b.dataset.c === c));
    }
    return {
      /** show({ items:[{id,name,rarity,stats,color,thumb,locked,price,upgrade:{level,max,price}}], index, stage:<canvas>, palette, cash,
       *   counts, sortByRarity?, onSelect(item,i), onPaint(item,hex), onUpgrade(item), onPlay(item), onBack() }) */
      show(o) {
        this.close();
        opts = o;
        items = o.items || [];
        if (o.sortByRarity) {
          const cur2 = items[o.index || 0];
          items = sortByRarity(items);
          o = Object.assign({}, o, { index: Math.max(0, items.indexOf(cur2)) });
          opts = o;
        }
        index = Math.max(0, Math.min(items.length - 1, o.index || 0));
        R5.ready = false;
        const pal = o.palette || PALETTE;
        R5.name = h("div", { class: "g-name rw-num" });
        R5.rar = h("div", { class: "g-rar rw-num" });
        R5.stats = h("div");
        R5.total = h("div", { class: "g-total rw-num" });
        R5.car = h("div", { class: "g-carousel", attrs: { role: "listbox" } });
        R5.counts = {};
        const chips = h("div", { class: "g-counts" }, Object.keys(COUNT_COLORS).map((k) => {
          const n = h("b", { class: "rw-num", text: "0" });
          R5.counts[k] = n;
          return h("div", { class: "g-chip", style: { color: COUNT_COLORS[k] }, attrs: { title: RARITY[k].label } }, n, h("span", { html: icon("car") }));
        }));
        R5.upBar = h("div", { class: "rw-bar rw-bar--ticks g-upbar", style: { "--c": "var(--rw-money)" } }, h("i"));
        R5.price = h("b", { class: "rw-num" });
        R5.buy = h("button", { class: "rw-btn g-buy", attrs: { type: "button", "aria-label": "Acheter" }, style: { "--b": "var(--rw-upgrade)", "--b-deep": "var(--rw-violet-deep)", "--b-ink": "var(--rw-white)", borderColor: "var(--rw-white)" }, html: icon("cart"), on: { click: () => {
          const it = items[index];
          opts.onUpgrade && opts.onUpgrade(it);
        } } });
        R5.buy.append(R5.price);
        R5.pal = pal.map((c) => {
          const k = cssColor(c).toLowerCase();
          return h("button", { class: "g-sw", data: { c: k }, style: { background: k }, attrs: { type: "button", "aria-label": "Couleur " + k }, on: { click: () => paint(k) } });
        });
        const play = h("button", { class: "rw-btn rw-btn--gray g-play", attrs: { type: "button", "aria-label": "Jouer" }, html: icon("play"), on: { click: () => opts.onPlay && opts.onPlay(items[index]) } });
        const back = h("button", { class: "rw-btn rw-btn--gray g-back", attrs: { type: "button", "aria-label": "Retour" }, html: icon("back"), on: { click: () => opts.onBack && opts.onBack() } });
        const stage = h("div", { class: "g-stage" }, o.stage || null);
        el2 = h(
          "div",
          { class: "rw-screen rw-garage" + (o.stage ? " has-stage" : "") },
          h("div", { class: "g-head" }, R5.name, R5.rar, R5.stats),
          R5.total,
          stage,
          R5.car,
          h(
            "aside",
            { class: "g-side" },
            h("div", { class: "g-box" }, chips),
            h("div", { class: "g-box g-up" }, h("h2", { class: "rw-num", text: "Am\xE9lioration" }), h("div", { class: "g-uprow" }, h("span", { class: "rw-ico-lg", html: icon("star"), style: { color: "var(--rw-amber)" } }), R5.upBar, h("span", { class: "rw-ico-lg", html: icon("star"), style: { color: "var(--rw-paper-cool)" } })), R5.buy),
            h("div", { class: "g-box g-pal" }, R5.pal)
          ),
          play,
          back
        );
        root().appendChild(el2);
        buildItems();
        refresh();
        opts.onSelect && opts.onSelect(items[index], index);
        R5.ready = true;
        onKey = (e) => {
          if (e.target && e.target.closest && e.target.closest(".rw-modal")) return;
          const k = e.key;
          if (k === "ArrowDown" || k === "s") select(index + 1);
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
        el2.addEventListener("wheel", onWheel, { passive: true });
        return this;
      },
      select,
      /** Remplace la liste (après un achat, par exemple), en gardant l'élu. */
      update(newItems, extra) {
        if (!el2) return;
        items = opts.sortByRarity || extra && extra.sortByRarity ? sortByRarity(newItems) : newItems;
        if (extra) Object.assign(opts, extra);
        index = Math.max(0, Math.min(items.length - 1, index));
        buildItems();
        refresh();
      },
      close() {
        if (onKey) removeEventListener("keydown", onKey, true);
        onKey = null;
        if (el2) el2.remove();
        el2 = null;
      },
      get current() {
        return items[index];
      }
    };
  }
  var hex, PALETTE, COUNT_COLORS, cssColor;
  var init_garage = __esm({
    "common/ui/garage.js"() {
      init_dom();
      init_icons();
      init_card();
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
        const L3 = [0.2, 0.34, 0.46, 0.58, 0.68, 0.78, 0.86];
        for (let r = 0; r < 7; r++) for (let c = 0; c < 13; c++) out.push(hex((c * 27 + 330) % 360, r === 0 ? 0.5 : 0.85, L3[r]));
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
    const el2 = h("div", { class: "rw-title-screen" }, h("div", { class: "rw-title-box" }, logo, tag, menu, foot));
    if (o.size === "large") el2.classList.add("rw-title-screen--large");
    arrowNav(el2);
    if (o.mount !== false) root().appendChild(el2);
    return {
      el: el2,
      buttons,
      show() {
        el2.hidden = false;
        if (buttons[0]) buttons[0].focus();
      },
      hide() {
        el2.hidden = true;
      },
      remove() {
        el2.remove();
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
    const all = [...doc.querySelectorAll(SCOPES)].filter((e) => !e.matches(SKIP) && visible(e));
    return all.length ? all[all.length - 1] : null;
  }
  function key(target, k) {
    const ev = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
    target.dispatchEvent(ev);
    return ev;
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
      const cur2 = document.activeElement && scope.contains(document.activeElement) ? document.activeElement : null;
      if (name === "a") {
        if (cur2 && cur2.matches("button, [role=button], input[type=checkbox]")) cur2.click();
        else key(cur2 || scope, "Enter");
        return;
      }
      if (name === "b") {
        key(cur2 || scope, "Escape");
        return;
      }
      if (cur2 && cur2.matches("input[type=range]") && (name === "left" || name === "right")) {
        name === "left" ? cur2.stepDown() : cur2.stepUp();
        cur2.dispatchEvent(new Event("input", { bubbles: true }));
        cur2.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      const ev = key(cur2 || scope, DIRS[name]);
      if (ev.defaultPrevented) return;
      const items = [...scope.querySelectorAll(FOCUSABLE)].filter(visible);
      if (!items.length) return;
      const d = name === "down" || name === "right" ? 1 : -1, i = items.indexOf(cur2);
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
  var SCOPES, SKIP, FOCUSABLE, PREFERRED, DIRS, FIRST_DELAY, REPEAT, visible;
  var init_padnav = __esm({
    "common/ui/padnav.js"() {
      SCOPES = "#rw-ui > .rw-screen, #rw-ui > .rw-title-screen";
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
          ui.pause.openSettings(onClose);
        },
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
    const THREE2 = window.THREE;
    const params = new URLSearchParams(location.search);
    const debug = params.has("debug");
    const forceQuality = TIERS2.includes(params.get("quality")) ? params.get("quality") : null;
    const showFpsNow = params.has("fps") && params.get("fps") !== "0";
    const banner = createErrorBanner(debug);
    const status = createStatusStrip();
    if (!THREE2) {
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
      renderer = new THREE2.WebGLRenderer({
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
    renderer.outputEncoding = THREE2.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE2.PCFShadowMap;
    renderer.setSize(innerWidth, innerHeight, false);
    const perf = createPerf(renderer, settings, events, { forceQuality, startTier: gpu.tier });
    let loader = null;
    const audio = createAudio(settings, events, { getBuffer: (id) => loader && loader.get(id) });
    const origin = createOrigin(events);
    const scene = new THREE2.Scene();
    const camera = new THREE2.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2e3);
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
      THREE: THREE2,
      renderer,
      scene,
      camera,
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
        if (ctx2.paused || !ctx2.ui) return;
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
    events.on("settings:change", ({ key: key3 }) => {
      if (key3 === "fpsCap" || key3 === "*") refreshCap();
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
  function createBiomeClimate(THREE2) {
    const cur2 = { hazeAmt: FALLBACK.hazeAmt, view: 1, cold: 0 }, haze = new THREE2.Color(...FALLBACK.haze);
    const goal = { hazeAmt: FALLBACK.hazeAmt, view: 1, cold: 0 }, goalHaze = new THREE2.Color(...FALLBACK.haze);
    let id = "plains";
    return {
      cur: cur2,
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
        cur2.hazeAmt += (goal.hazeAmt - cur2.hazeAmt) * k;
        cur2.view += (goal.view - cur2.view) * k;
        cur2.cold += (goal.cold - cur2.cold) * k;
        haze.lerp(goalHaze, k);
        return Math.abs(goal.hazeAmt - cur2.hazeAmt) + Math.abs(goal.view - cur2.view) + Math.abs(goal.cold - cur2.cold) > 3e-3;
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
    const base = pts.length - 1;
    const X = [], Y = [];
    for (let c = -1; c <= 1; c++) for (let i = 0; i < base; i++) {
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
    const THREE2 = ctx2.THREE;
    const keys = (flat ? KEYS_FLAT_HEX : KEYS_HEX).map((k) => ({ s: k[0], c: k.slice(1).map((h2) => new THREE2.Color(h2)) }));
    const out = { top: new THREE2.Color(), hor: new THREE2.Color(), sun: new THREE2.Color(), cloudLit: new THREE2.Color(), cloudShade: new THREE2.Color() };
    const names = ["top", "hor", "sun", "cloudLit", "cloudShade"];
    const api = {
      out,
      srgb: isSrgbOut(ctx2),
      glow: new THREE2.Color(GLOW_HEX),
      belt: new THREE2.Color(BELT_HEX),
      moon: new THREE2.Color(MOON_HEX),
      moonLight: new THREE2.Color(MOONLIGHT_HEX),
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
    const THREE2 = ctx2.THREE;
    const V3 = () => new THREE2.Vector3(), C2 = () => new THREE2.Color();
    const uniforms = {
      uX: { value: V3() },
      uY: { value: V3() },
      uZ: { value: V3() },
      uTan: { value: new THREE2.Vector2(0.58, 0.58) },
      uTop: { value: C2() },
      uHor: { value: C2() },
      uGlow: { value: C2() },
      uBelt: { value: C2() },
      uSunDir: { value: V3() },
      uSunAz: { value: new THREE2.Vector2(1, 0) },
      uSunCol: { value: C2() },
      uSunAmt: { value: 1 },
      uDusk: { value: 0 },
      uCloudLit: { value: C2() },
      uCloudShade: { value: C2() },
      uCover: { value: 0.45 },
      uTime: { value: 0 },
      uWind: { value: new THREE2.Vector2(6e-3, 2e-3) },
      uMoonR: { value: 0.03 },
      uPxAng: { value: 17e-4 },
      uMoonDir: { value: V3() },
      uMoonRight: { value: V3() },
      uMoonUp: { value: V3() },
      uMoonLight: { value: V3() },
      uMoonAmt: { value: 0 },
      uMoonCol: { value: C2() },
      uSoft: { value: 0.2 },
      uFlat: { value: 0 },
      uDark: { value: 0 },
      uFog: { value: 0 },
      uFogCol: { value: C2() },
      uSunVis: { value: 1 },
      uFlash: { value: 0 },
      uFlashCol: { value: new THREE2.Color(0.75, 0.82, 1) }
    };
    const defines = () => ({ CLOUDQ: cloudQuality | 0, ...flat ? { FLAT: 1 } : {}, ...srgbOut ? { SRGB_OUT: 1 } : {} });
    const material2 = new THREE2.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines: defines(),
      depthWrite: false,
      depthTest: true,
      fog: false
    });
    const geo2 = new THREE2.BufferGeometry();
    geo2.setAttribute("position", new THREE2.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new THREE2.Mesh(geo2, material2);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1e3;
    mesh.name = "sky-dome";
    mesh.matrixAutoUpdate = false;
    mesh.onBeforeRender = (renderer, scene, camera) => {
      camera.matrixWorld.extractBasis(uniforms.uX.value, uniforms.uY.value, uniforms.uZ.value);
      const p = camera.projectionMatrix.elements;
      if (camera.isOrthographicCamera) uniforms.uTan.value.set(0.55 * (p[5] / p[0]), 0.55);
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
        geo2.dispose();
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
    const THREE2 = ctx2.THREE, heightAt2 = opts.heightAt, sea = opts.sea ?? 0, toOut = opts.srgb === false ? (c) => c : toLin;
    const geo2 = new THREE2.BufferGeometry();
    const pos = new Float32Array(NV * 3), col = new Float32Array(NV * 3);
    const idx = new Uint16Array(AZ * (NR - 1) * 6);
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
    }
    geo2.setAttribute("position", new THREE2.BufferAttribute(pos, 3).setUsage(THREE2.DynamicDrawUsage));
    geo2.setAttribute("color", new THREE2.BufferAttribute(col, 3).setUsage(THREE2.DynamicDrawUsage));
    geo2.setIndex(new THREE2.BufferAttribute(idx, 1));
    const mat = new THREE2.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE2.DoubleSide });
    const mesh = new THREE2.Mesh(geo2, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    mesh.name = "sky-horizon";
    const usable = typeof heightAt2 === "function";
    let want = usable, built = 0;
    mesh.visible = false;
    const hs = new Float32Array(NV);
    const anchor = ROWS.map(() => ({ x: 1e9, y: 0, z: 1e9 }));
    const cosA = new Float32Array(AZ + 1), sinA = new Float32Array(AZ + 1);
    for (let i = 0; i <= AZ; i++) {
      const t = i % AZ * Math.PI * 2 / AZ;
      cosA[i] = Math.cos(t);
      sinA[i] = Math.sin(t);
    }
    let started = false;
    function row2(r, cx, cy, cz) {
      const D = ROWS[r], base = r * (AZ + 1);
      const shell = 1 - (NR - 1 - r) * 6e-3;
      for (let i = 0; i <= AZ; i++) {
        const h2 = i === AZ ? hs[base] : Math.max(heightAt2(cx + D * cosA[i], cz + D * sinA[i]), sea - 1.5);
        hs[base + i] = h2;
        const vx = D * cosA[i], vy = h2 - cy, vz = D * sinA[i], s = shell / Math.hypot(vx, vy, vz), o = (base + i) * 3;
        pos[o] = vx * s;
        pos[o + 1] = vy * s;
        pos[o + 2] = vz * s;
      }
      if (anchor[r].x === 1e9) built++;
      anchor[r].x = cx;
      anchor[r].y = cy;
      anchor[r].z = cz;
    }
    function land(h2, out) {
      const t = clamp3((h2 - sea) / 240, 0, 1), rock = ss(0.1, 0.45, t), snow = ss(0.58, 0.8, t);
      if (h2 < sea + 0.5) {
        out[0] = 0.2;
        out[1] = 0.38;
        out[2] = 0.5;
        return out;
      }
      out[0] = 0.3 + 0.15 * rock;
      out[1] = 0.46 - 0.06 * rock;
      out[2] = 0.26 + 0.07 * rock;
      out[0] += (0.92 - out[0]) * snow;
      out[1] += (0.94 - out[1]) * snow;
      out[2] += (0.98 - out[2]) * snow;
      return out;
    }
    const tmp = [0, 0, 0];
    return {
      mesh,
      /** À appeler ~20 fois par seconde. cam : position de la caméra ; fog : couleur de brume en espace d'AFFICHAGE ({r,g,b} 0..1) ; daylight : 0 nuit … 1 jour ; visibility : 1 temps clair … 0 bouché (les montagnes disparaissent dans la brume). */
      update(cam, fog, daylight, visibility = 1) {
        if (!want) return;
        const far = ctx2.camera.far || 1500, fg = ctx2.scene.fog;
        mesh.scale.setScalar(clamp3((fg ? fg.far : far) * 1.12, 300, far * 0.92));
        mesh.position.set(cam.x, cam.y, cam.z);
        let todo = started ? 1 : 4;
        for (let r = 0; r < NR && todo > 0; r++) {
          const a = anchor[r], moved = Math.hypot(cam.x - a.x, cam.y - a.y, cam.z - a.z);
          if (moved > ROWS[r] * 0.05) {
            row2(r, cam.x, cam.y, cam.z);
            todo--;
          }
        }
        started = true;
        mesh.visible = built >= NR;
        geo2.attributes.position.needsUpdate = true;
        const lk = 0.28 + 0.72 * clamp3(daylight, 0, 1), alt = ss(90, 420, cam.y);
        for (let r = 0; r < NR; r++) {
          const D = ROWS[r], low = 0.36 - 0.35 * Math.exp(-(D - 420) / 1900);
          const high = 0.82 - 0.4 * (D / ROWS[NR - 1]), f = 1 - (low + (high - low) * alt) * visibility;
          for (let i = 0; i <= AZ; i++) {
            const v = r * (AZ + 1) + i, c = land(hs[v], tmp), o = v * 3;
            col[o] = toOut(c[0] * lk + (fog.r - c[0] * lk) * f);
            col[o + 1] = toOut(c[1] * lk + (fog.g - c[1] * lk) * f);
            col[o + 2] = toOut(c[2] * lk + (fog.b - c[2] * lk) * f);
          }
        }
        geo2.attributes.color.needsUpdate = true;
      },
      /** Force un recalcul complet (téléportation, nouveau monde). */
      reset() {
        for (const a of anchor) {
          a.x = 1e9;
          a.z = 1e9;
        }
        started = false;
        built = 0;
        mesh.visible = false;
      },
      setVisible(v) {
        want = !!v && usable;
        if (!want) mesh.visible = false;
      },
      dispose() {
        geo2.dispose();
        mat.dispose();
      }
    };
  }
  var AZ, ROWS, NR, NV, clamp3, ss, toLin;
  var init_horizon = __esm({
    "common/sky/horizon.js"() {
      AZ = 128;
      ROWS = [420, 560, 760, 1e3, 1350, 1800, 2400, 3200, 4300, 5800, 7800, 10500];
      NR = ROWS.length;
      NV = (AZ + 1) * NR;
      clamp3 = (x, a, b) => Math.min(b, Math.max(a, x));
      ss = (a, b, x) => {
        const t = clamp3((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      toLin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
  });

  // common/sky/stars.js
  function createStars2(ctx2, { count = 1400 } = {}) {
    const THREE2 = ctx2.THREE;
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
    const geo2 = new THREE2.BufferGeometry();
    geo2.setAttribute("position", new THREE2.BufferAttribute(pos, 3));
    geo2.setAttribute("aStar", new THREE2.BufferAttribute(attr, 3));
    const uniforms = {
      uRot: { value: new THREE2.Matrix4() },
      uVis: { value: 0 },
      uTime: { value: 0 },
      uPx: { value: 1 },
      uOrtho: { value: 0 },
      uSharp: { value: 0 },
      uCCover: { value: 0 },
      uCSoft: { value: 0.2 },
      uCWind: { value: new THREE2.Vector2(6e-3, 2e-3) },
      uCT: { value: 0 },
      uMoonDirS: { value: new THREE2.Vector3(0, -1, 0) },
      uMoonAmtS: { value: 0 }
    };
    const material2 = new THREE2.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      blending: THREE2.AdditiveBlending,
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
    const points = new THREE2.Points(geo2, material2);
    points.frustumCulled = false;
    points.renderOrder = 999;
    points.name = "sky-stars";
    points.onBeforeRender = (renderer, scene, camera) => {
      uniforms.uOrtho.value = camera.isOrthographicCamera ? 1 : 0;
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
        geo2.setDrawRange(0, Math.max(0, Math.min(count, n | 0)));
      },
      dispose() {
        geo2.dispose();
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
    const THREE2 = ctx2.THREE;
    const parts = [];
    const centers = [];
    for (let i = 0; i < clouds; i++) {
      const cx = (Math.random() * 2 - 1) * radius, cz = (Math.random() * 2 - 1) * radius, cy = height + Math.random() * 60;
      centers.push({ x: cx, y: cy, z: cz, first: parts.length });
      const n = 2 + (Math.random() * 3 | 0);
      for (let k = 0; k < n; k++) parts.push([(k - n / 2) * 22 + Math.random() * 8, Math.random() * 6, Math.random() * 14 - 7, 28 + Math.random() * 22, 12 + Math.random() * 8, 22 + Math.random() * 14]);
    }
    const mat = new THREE2.MeshBasicMaterial({ color: 16777215, fog: false });
    const mesh = new THREE2.InstancedMesh(new THREE2.BoxGeometry(1, 1, 1), mat, parts.length);
    mesh.frustumCulled = false;
    mesh.name = "sky-flat-clouds";
    const m = new THREE2.Matrix4(), q = new THREE2.Quaternion(), p = new THREE2.Vector3(), s = new THREE2.Vector3();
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
  function installShadowShader(THREE2) {
    if (patched.has(THREE2)) return;
    patched.add(THREE2);
    const C2 = THREE2.ShaderChunk;
    const re = /directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
    if (!re.test(C2.lights_fragment_begin) || !C2.shadowmap_pars_fragment.includes("float getShadow")) return;
    const original = C2.lights_fragment_begin.match(re)[0];
    C2.lights_fragment_begin = C2.lights_fragment_begin.replace(re, `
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
    const end = C2.shadowmap_pars_fragment.lastIndexOf("#endif");
    C2.shadowmap_pars_fragment = C2.shadowmap_pars_fragment.slice(0, end) + "	float skyShadowEdge( vec4 c ) { vec2 p = abs( c.xy / c.w * 2.0 - 1.0 ); return max( p.x, p.y ); }\n" + C2.shadowmap_pars_fragment.slice(end);
  }
  function createShadowRig(ctx2, sun, { flat = false, enabled = true, halfRate = false } = {}) {
    const THREE2 = ctx2.THREE;
    const r = ctx2.renderer;
    installShadowShader(THREE2);
    const near = new THREE2.DirectionalLight(16777215, 0);
    near.shadow.camera.near = 1;
    near.castShadow = false;
    const rig2 = { enabled, halfRate, extent: 0, size: 0, near, cascade: false, nearSize: 0, lights: [near, near.target] };
    const right = new THREE2.Vector3(), up = new THREE2.Vector3(), snapped = new THREE2.Vector3(), dir = new THREE2.Vector3(), snappedN = new THREE2.Vector3();
    const focus = new THREE2.Vector3(), pending2 = new THREE2.Vector3();
    let frame = 0, prevAuto = r.shadowMap.autoUpdate, prevEnabled = r.shadowMap.enabled, prevType = r.shadowMap.type;
    if (enabled) {
      r.shadowMap.enabled = true;
      r.shadowMap.type = flat ? THREE2.PCFShadowMap : THREE2.PCFSoftShadowMap;
      sun.castShadow = true;
      sun.shadow.camera.near = 1;
    }
    rig2.configure = (tier) => {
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
      if (size !== rig2.size) {
        rig2.size = size;
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
      rig2.extent = extent;
      const texel = 2 * extent / size;
      sun.shadow.bias = -4e-4;
      sun.shadow.normalBias = texel * 1.6;
      sun.shadow.radius = flat ? 1 : 1.6;
      rig2.cascade = cascade;
      near.castShadow = cascade;
      const nc = near.shadow.camera;
      nc.left = -NEAR_EXTENT;
      nc.right = NEAR_EXTENT;
      nc.top = NEAR_EXTENT;
      nc.bottom = -NEAR_EXTENT;
      nc.far = NEAR_EXTENT * 4.5;
      nc.updateProjectionMatrix();
      if (cascade && rig2.nearSize !== 2048) {
        rig2.nearSize = 2048;
        near.shadow.mapSize.set(2048, 2048);
        if (near.shadow.map) {
          near.shadow.map.dispose();
          near.shadow.map = null;
        }
      }
      near.shadow.bias = -2e-4;
      near.shadow.normalBias = 2 * NEAR_EXTENT / 2048 * 1.8;
    };
    rig2.set = (x, y, z, lightDir) => {
      pending2.set(x, y, z);
      dir.copy(lightDir);
    };
    rig2.apply = () => {
      if (!enabled) return false;
      frame++;
      const refresh = !rig2.halfRate || (frame & 1) === 0;
      r.shadowMap.autoUpdate = !rig2.halfRate;
      if (rig2.halfRate) r.shadowMap.needsUpdate = refresh;
      if (!refresh) return false;
      focus.copy(pending2);
      if (Math.abs(dir.y) > 0.98) right.set(1, 0, 0);
      else right.set(0, 1, 0).cross(dir).normalize();
      up.copy(dir).cross(right);
      const texel = 2 * rig2.extent / rig2.size;
      const x = Math.round(focus.dot(right) / texel) * texel;
      const y = Math.round(focus.dot(up) / texel) * texel;
      const d = focus.dot(dir);
      snapped.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(dir, d);
      sun.target.position.copy(snapped);
      sun.position.copy(snapped).addScaledVector(dir, rig2.extent * 2.2);
      if (rig2.cascade) {
        const tn = 2 * NEAR_EXTENT / rig2.nearSize;
        const xn = Math.round(focus.dot(right) / tn) * tn, yn = Math.round(focus.dot(up) / tn) * tn;
        snappedN.set(0, 0, 0).addScaledVector(right, xn).addScaledVector(up, yn).addScaledVector(dir, d);
        near.target.position.copy(snappedN);
        near.position.copy(snappedN).addScaledVector(dir, NEAR_EXTENT * 2.2);
      }
      return true;
    };
    rig2.dispose = () => {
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
    return rig2;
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
    const rnd2 = mulberry32(o.seed ?? 20261202);
    const cur2 = { ...PRESETS[o.initial] || PRESETS.partly };
    const from = { ...cur2 };
    let to = { ...cur2 };
    let state = PRESETS[o.initial] ? o.initial : "partly", target = state;
    let t = 1, duration = 1;
    let autoOn = false, autoCfg = { minSec: 70, maxSec: 200, snow: false }, hold = 0;
    let wetness = 0, snowCover = 0;
    let climate = { bias: null, cold: false };
    function pick4(table) {
      const wts = [];
      let sum = 0;
      for (const k in table) {
        let key3 = k, wt = table[k], bias = climate.bias;
        if (climate.cold && k === "rain") {
          key3 = "snow";
          wt *= (bias && bias.snow) ?? 1;
        } else if (k === "snow" && !autoCfg.snow && !climate.cold) continue;
        else if (bias && bias[k] !== void 0) wt *= bias[k];
        if (wt > 0) {
          wts.push(key3, wt);
          sum += wt;
        }
      }
      let r = rnd2() * sum;
      for (let i = 0; i < wts.length; i += 2) {
        r -= wts[i + 1];
        if (r <= 0) return wts[i];
      }
      return "partly";
    }
    const w = {
      /** Valeurs actuelles (lecture seule) : cover soft flat dark overcast sunDim fog rain snow wind lightning */
      params: cur2,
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
        return cur2.rain;
      },
      // 0..1, intensité de la pluie
      get snow() {
        return cur2.snow;
      },
      get wind() {
        return cur2.wind;
      },
      // 0..1
      get fog() {
        return cur2.fog;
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
          from[k] = cur2[k];
          to[k] = p[k];
        }
        const prev = state;
        target = name;
        duration = Math.max(1e-3, d);
        t = d <= 0 ? 1 : 0;
        if (d <= 0) {
          for (const k of KEYS) cur2[k] = p[k];
          state = name;
        }
        emit("sky:weather", { state: name, from: prev, duration: d, done: d <= 0 });
      },
      /** Règle une seule valeur tout de suite (ex. couverture nuageuse) sans changer d'état. */
      setParam(key3, value) {
        cur2[key3] = value;
        from[key3] = value;
        to[key3] = value;
      },
      /** Mode automatique : `true`/`false`, ou { minSec, maxSec, snow, seed }. */
      auto(on = true) {
        if (typeof on === "object") {
          autoCfg = { ...autoCfg, ...on };
          autoOn = true;
        } else autoOn = !!on;
        hold = autoCfg.minSec + rnd2() * (autoCfg.maxSec - autoCfg.minSec);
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
          let n = pick4(NEXT[target] || NEXT.cloudy);
          if (bad(n) || n === target) n = "partly";
          w.set(n, { duration: 22 + rnd2() * 10 });
        }
      },
      update(dt) {
        if (t < 1) {
          t = Math.min(1, t + dt / duration);
          const e = smooth2(t);
          for (const k of KEYS) cur2[k] = from[k] + (to[k] - from[k]) * e;
          if (t >= 0.5 && state !== target) state = target;
          if (t >= 1) emit("sky:weather", { state: target, from: state, duration, done: true });
        } else if (autoOn) {
          hold -= dt;
          if (hold <= 0) {
            w.set(pick4(NEXT[target]), { duration: 20 + rnd2() * 25 });
            hold = autoCfg.minSec + rnd2() * (autoCfg.maxSec - autoCfg.minSec);
          }
        }
        wetness = Math.min(1, Math.max(0, wetness + (cur2.rain > 0.08 ? cur2.rain * dt / 25 : -dt / (cur2.sunDim < 0.5 ? 140 : 300))));
        snowCover = Math.min(1, Math.max(0, snowCover + (cur2.snow > 0.08 ? cur2.snow * dt / 90 : -dt / 400)));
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
  }, rnd: rnd2 = Math.random } = {}) {
    const THREE2 = ctx2.THREE;
    const group = new THREE2.Group();
    group.name = "sky-precip";
    const H = 30;
    const V3 = () => new THREE2.Vector3();
    const mk = (vert, frag, extra, blending) => new THREE2.ShaderMaterial({
      uniforms: {
        uFocus: { value: V3() },
        uBox: { value: new THREE2.Vector3(64, H, 64) },
        uTime: { value: 0 },
        uInt: { value: 0 },
        uWind: { value: new THREE2.Vector2() },
        uColor: { value: new THREE2.Color(1, 1, 1) },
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
    const rg = new THREE2.BufferGeometry(), rs = seeds(MAX_RAIN), rpos = new Float32Array(MAX_RAIN * 6), raw = new Float32Array(MAX_RAIN * 2), rend = new Float32Array(MAX_RAIN * 2);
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
    rg.setAttribute("position", new THREE2.BufferAttribute(rpos, 3));
    rg.setAttribute("aW", new THREE2.BufferAttribute(raw, 1));
    rg.setAttribute("aEnd", new THREE2.BufferAttribute(rend, 1));
    const rainMat = mk(RAIN_VERT, FRAG_LINE, { uLen: { value: 0.9 }, uSpeed: { value: 11 } }, THREE2.NormalBlending);
    const rain = new THREE2.LineSegments(rg, rainMat);
    rain.frustumCulled = false;
    rain.visible = false;
    rain.name = "sky-rain";
    rain.renderOrder = 5;
    const sg = new THREE2.BufferGeometry(), sw = new Float32Array(MAX_SNOW);
    for (let i = 0; i < MAX_SNOW; i++) sw[i] = Math.random();
    sg.setAttribute("position", new THREE2.BufferAttribute(seeds(MAX_SNOW), 3));
    sg.setAttribute("aW", new THREE2.BufferAttribute(sw, 1));
    const snowMat = mk(SNOW_VERT, FRAG_POINT, { uSize: { value: 0.14 }, uScale: { value: 900 }, uOrtho: { value: 0 } }, THREE2.NormalBlending);
    const snow = new THREE2.Points(sg, snowMat);
    snow.frustumCulled = false;
    snow.visible = false;
    snow.name = "sky-snow";
    snow.renderOrder = 5;
    snow.onBeforeRender = (renderer, scene, camera) => {
      const p = camera.projectionMatrix.elements;
      snowMat.uniforms.uScale.value = p[5] * 0.5 * renderer.domElement.height;
      snowMat.uniforms.uOrtho.value = camera.isOrthographicCamera ? 1 : 0;
    };
    group.add(rain, snow);
    const SEG4 = BOLT_STEPS + 12, bpos = new Float32Array(3 * SEG4 * 2 * 3);
    const bg = new THREE2.BufferGeometry();
    bg.setAttribute("position", new THREE2.BufferAttribute(bpos, 3));
    const boltMat = new THREE2.LineBasicMaterial({ color: 14674175, transparent: true, opacity: 0, blending: THREE2.AdditiveBlending, depthWrite: false, fog: false });
    const bolt = new THREE2.LineSegments(bg, boltMat);
    bolt.frustumCulled = false;
    bolt.visible = false;
    bolt.name = "sky-bolt";
    bolt.renderOrder = 6;
    group.add(bolt);
    function buildBolt(bx, bz, gy) {
      const path = [];
      let x = bx, z = bz;
      const top = gy + 230 + rnd2() * 70, step = (top - gy) / BOLT_STEPS;
      for (let i = 0; i <= BOLT_STEPS; i++) {
        path.push([x, top - i * step, z]);
        x += (rnd2() - 0.5) * 22;
        z += (rnd2() - 0.5) * 22;
      }
      const segs = [];
      for (let i = 0; i < BOLT_STEPS; i++) segs.push(path[i], path[i + 1]);
      for (let b = 0; b < 2; b++) {
        let [px, py, pz] = path[3 + (rnd2() * 8 | 0)];
        const dx = (rnd2() - 0.5) * 30, dz = (rnd2() - 0.5) * 30;
        for (let i = 0; i < 6; i++) {
          const nx = px + dx * 0.5 + (rnd2() - 0.5) * 12, ny = py - step * 0.8, nz = pz + dz * 0.5 + (rnd2() - 0.5) * 12;
          segs.push([px, py, pz], [nx, ny, nz]);
          px = nx;
          py = ny;
          pz = nz;
        }
      }
      let o = 0;
      for (let c = 0; c < 3; c++) {
        const off = c === 0 ? 0 : c === 1 ? 0.35 : -0.35;
        for (let i = 0; i < SEG4 * 2; i++) {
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
    const fx2 = { x: 0, y: 0, z: 0 };
    let camYaw = 0, time = 0, tierName = "medium", lastCfg = null;
    function strike(dist, intensity) {
      const d = dist ?? 160 + rnd2() * 760;
      const az = rnd2() < 0.55 ? camYaw + (rnd2() - 0.5) * 1.4 : rnd2() * Math.PI * 2;
      buildBolt(fx2.x + Math.sin(az) * d, fx2.z + Math.cos(az) * d, fx2.y);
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
        const r = t.r * (flat ? 1.5 : 1), box3 = rainMat.uniforms.uBox.value;
        box3.set(r * 2, H, r * 2);
        snowMat.uniforms.uBox.value.copy(box3);
      },
      /**
       * @param {number} dt
       * @param {{rain:number,snow:number,wind:number,lightning:number}} W  paramètres actuels de la météo
       * @param {{x:number,y:number,z:number}} focus  joueur (scène)
       * @param {object} camera
       * @param {{color:THREE.Color, light:number}} look  couleur de travail des traits et luminosité ambiante 0..1
       */
      update(dt, W, focus, camera, look) {
        time += dt;
        fx2.x = focus.x;
        fx2.y = focus.y;
        fx2.z = focus.z;
        const e = camera.matrixWorld.elements;
        camYaw = Math.atan2(-e[8], -e[10]);
        const tm = time % 1e3;
        rain.visible = W.rain > 0.02;
        snow.visible = W.snow > 0.02;
        const cx = fx2.x, cy = fx2.y + H / 2 - 2, cz = fx2.z;
        const wa = 0.6, wr = W.wind * 6;
        if (rain.visible) {
          const u = rainMat.uniforms;
          u.uFocus.value.set(cx, cy, cz);
          u.uTime.value = tm;
          u.uInt.value = W.rain;
          u.uWind.value.set(Math.cos(wa) * wr, Math.sin(wa) * wr);
          u.uColor.value.copy(look.color);
          u.uAlpha.value = (0.16 + 0.3 * W.rain) * (0.7 + 0.3 * look.light);
        }
        if (snow.visible) {
          const u = snowMat.uniforms;
          u.uFocus.value.set(cx, cy, cz);
          u.uTime.value = tm;
          u.uInt.value = W.snow;
          u.uWind.value.set(Math.cos(wa) * wr * 0.5, Math.sin(wa) * wr * 0.5);
          u.uColor.value.copy(look.color).lerp(look.white, 0.5);
          u.uAlpha.value = 0.85 * (0.45 + 0.55 * look.light);
        }
        if (W.lightning > 0.05 && W.rain > 0.3) {
          nextIn -= dt;
          if (nextIn <= 0) {
            strike();
            nextIn = (4 + rnd2() * 14) / W.lightning;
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
  function createHeadlightBeams(ctx2, group, o = {}) {
    const THREE2 = ctx2.THREE;
    const length = o.length ?? 30, radius = o.radius ?? 5.2, segments = o.segments ?? 24;
    const p0 = group.position.clone(), q0 = group.quaternion.clone(), s0 = group.scale.clone();
    group.position.set(0, 0, 0);
    group.quaternion.identity();
    group.scale.set(1, 1, 1);
    group.updateMatrixWorld(true);
    const box3 = new THREE2.Box3().setFromObject(group), size = box3.getSize(new THREE2.Vector3());
    group.position.copy(p0);
    group.quaternion.copy(q0);
    group.scale.copy(s0);
    group.updateMatrixWorld(true);
    const sx = o.spacing ?? Math.max(1.2, size.x) * 0.3, y = o.y ?? box3.min.y + size.y * 0.42, z = o.z ?? box3.min.z - 0.05;
    const geo2 = new THREE2.ConeGeometry(radius, length, segments, 1, true);
    geo2.translate(0, -length / 2, 0);
    geo2.rotateX(Math.PI / 2);
    const vert = `varying vec3 vPos;
    void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
    const frag = `uniform vec3 uColor; uniform float uOpacity; uniform vec3 uCam; uniform float uLen; uniform float uRad; varying vec3 vPos;
    vec3 O; vec3 D;
    // densit\xE9 de lumi\xE8re en un point du regard : forte pr\xE8s de l'axe, nulle au bord, plus forte pr\xE8s du phare
    float dens(float t) {
      vec3 P = O + D * t;
      float u = -P.z / uLen, R = uRad * max(u, 0.0);
      return smoothstep(R, R * 0.3, length(P.xy)) * smoothstep(0.0, 0.10, u) * (1.0 - smoothstep(0.55, 1.0, u));
    }
    // int\xE9grale de la densit\xE9 sur [ta, tb] : 6 points fixes dans l'intervalle (aucun tirage au hasard, donc aucun grain)
    float integ(float ta, float tb) {
      if (tb <= ta) return 0.0;
      float acc = 0.0;
      for (int i = 0; i < 6; i++) acc += dens(mix(ta, tb, (float(i) + 0.5) / 6.0));
      return acc * (tb - ta) / 6.0;
    }
    void main() {
      O = uCam;
      float tx = length(vPos - uCam);
      D = (vPos - uCam) / tx;
      // Cam\xE9ra hors du faisceau : on regarde la paroi d'entr\xE9e (face avant). Dedans : on regarde la paroi de sortie (face arri\xE8re).
      float uc = -O.z / uLen;
      bool inside = uc > 0.0 && uc < 1.0 && length(O.xy) < uRad * uc;
      if (gl_FrontFacing == inside) discard;
      // tranche du faisceau : 0 \u2264 \u2212z \u2264 L
      float tz0 = -O.z / D.z, tzL = (-uLen - O.z) / D.z;
      float tA = max(min(tz0, tzL), 0.0), tB = max(tz0, tzL);
      if (abs(D.z) < 1e-5) { tA = 0.0; tB = (O.z < 0.0 && O.z > -uLen) ? 400.0 : -1.0; }
      // intersection exacte du regard et du c\xF4ne x\xB2+y\xB2 = k\xB2z\xB2
      float k = uRad / uLen, k2 = k * k;
      float a = dot(D.xy, D.xy) - k2 * D.z * D.z, b = dot(O.xy, D.xy) - k2 * O.z * D.z, c = dot(O.xy, O.xy) - k2 * O.z * O.z;
      float disc = b * b - a * c, I = 0.0;
      if (abs(a) < 1e-6) {                                              // regard parall\xE8le \xE0 la paroi : \xE9quation du premier degr\xE9
        float tr = -c / (2.0 * b);
        I = b > 0.0 ? integ(tA, min(tB, tr)) : integ(max(tA, tr), tB);
      } else if (a > 0.0) {                                             // l'int\xE9rieur est entre les deux racines
        if (disc > 0.0) { float sq = sqrt(disc); I = integ(max((-b - sq) / a, tA), min((-b + sq) / a, tB)); }
      } else {                                                          // regard presque dans l'axe : l'int\xE9rieur est en dehors des racines
        if (disc > 0.0) { float sq = sqrt(disc), r1 = (-b + sq) / a, r2 = (-b - sq) / a; I = integ(tA, min(tB, min(r1, r2))) + integ(max(tA, max(r1, r2)), tB); }
        else I = integ(tA, tB);
      }
      float thick = 1.0 - exp(-I / 7.0);                                // la lumi\xE8re diffus\xE9e sature (Beer-Lambert) : jamais de boule blanche
      float phase = 0.20 + 0.80 * pow(0.5 + 0.5 * D.z, 2.0);            // diffusion vers l'avant : le faisceau \xE9blouit de face, il est discret vu de derri\xE8re
      gl_FragColor = vec4(uColor, uOpacity * thick * phase);
    }`;
    const cones = [-1, 1].map((s) => {
      const mat = new THREE2.ShaderMaterial({
        uniforms: { uColor: { value: new THREE2.Color(o.color ?? 16773583) }, uOpacity: { value: 0 }, uCam: { value: new THREE2.Vector3() }, uLen: { value: length }, uRad: { value: radius } },
        transparent: true,
        depthWrite: false,
        blending: THREE2.AdditiveBlending,
        side: THREE2.DoubleSide,
        vertexShader: vert,
        fragmentShader: frag
      });
      const m = new THREE2.Mesh(geo2, mat);
      m.position.set(s * sx, y, z);
      m.rotation.x = 0.04;
      m.renderOrder = 3;
      m.frustumCulled = false;
      const tmp = new THREE2.Vector3();
      m.onBeforeRender = (renderer, scene, camera) => {
        m.updateWorldMatrix(true, false);
        mat.uniforms.uCam.value.copy(m.worldToLocal(tmp.setFromMatrixPosition(camera.matrixWorld)));
        mat.uniformsNeedUpdate = true;
      };
      group.add(m);
      return m;
    });
    return {
      cones,
      /** night : 0 (jour) … 1 (nuit) ; haze : 0..1 (brume, pluie, neige : plus il y en a, plus le faisceau se voit). */
      update(night, haze = 0) {
        const k = night > 0.4 ? Math.min(1, (night - 0.4) * 2) : 0, op = k * (0.45 + 1.3 * haze);
        for (const c of cones) {
          c.material.uniforms.uOpacity.value = op;
          c.visible = k > 4e-3;
        }
      },
      dispose() {
        geo2.dispose();
        for (const c of cones) {
          c.material.dispose();
          group.remove(c);
        }
      }
    };
  }
  var init_beams = __esm({
    "common/sky/beams.js"() {
    }
  });

  // common/sky/nightlights.js
  function createStreetLights(ctx2, o = {}) {
    const THREE2 = ctx2.THREE, max = o.max ?? 192, height = o.height ?? 6.2, radius = o.radius ?? 5.5, range = o.range ?? 150;
    const cells = /* @__PURE__ */ new Map();
    const color2 = new THREE2.Color(o.color ?? 16766106);
    const aPos = new THREE2.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    aPos.setUsage(THREE2.DynamicDrawUsage);
    const shared = { uNight: { value: 0 }, uColor: { value: color2 }, uFogNear: { value: 1e5 }, uFogFar: { value: 2e5 }, uRange: { value: range }, uHeight: { value: height }, uRadius: { value: radius } };
    const fogFn = `uniform float uFogNear; uniform float uFogFar; uniform float uRange; uniform float uNight; uniform vec3 uColor;
    float lightFade(float dist) { return (1.0 - smoothstep(uRange * 0.55, uRange, dist)) * (1.0 - smoothstep(uFogNear, uFogFar, dist)) * smoothstep(0.30, 0.70, uNight); }`;
    const glowGeo = new THREE2.InstancedBufferGeometry();
    glowGeo.index = new THREE2.PlaneGeometry(2, 2).index;
    glowGeo.setAttribute("position", new THREE2.PlaneGeometry(2, 2).getAttribute("position"));
    glowGeo.setAttribute("aPos", aPos);
    const glow = new THREE2.Mesh(glowGeo, new THREE2.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      blending: THREE2.AdditiveBlending,
      vertexShader: `attribute vec3 aPos; uniform float uHeight; varying vec2 vUv; varying float vDist;
      void main() { vec4 mv = viewMatrix * vec4(aPos + vec3(0.0, uHeight, 0.0), 1.0); vDist = -mv.z; vUv = position.xy; mv.xy += position.xy * (0.8 + 0.10 * vDist); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `${fogFn} varying vec2 vUv; varying float vDist;
      void main() { float d = length(vUv); float g = exp(-d * d * 4.5) + 0.22 * exp(-d * 2.2); float edge = 1.0 - smoothstep(0.45, 1.0, d); gl_FragColor = vec4(uColor, min(1.0, g * 0.85) * edge * edge * lightFade(vDist)); }`
    }));
    const poolGeo = new THREE2.InstancedBufferGeometry();
    const quad = new THREE2.PlaneGeometry(2, 2);
    quad.rotateX(-Math.PI / 2);
    poolGeo.index = quad.index;
    poolGeo.setAttribute("position", quad.getAttribute("position"));
    poolGeo.setAttribute("aPos", aPos);
    const pool = new THREE2.Mesh(poolGeo, new THREE2.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      blending: THREE2.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexShader: `attribute vec3 aPos; uniform float uRadius; varying vec2 vUv; varying float vDist;
      void main() { vec3 p = aPos + vec3(position.x * uRadius, 0.08, position.z * uRadius); vec4 mv = viewMatrix * vec4(p, 1.0); vDist = -mv.z; vUv = position.xz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `${fogFn} varying vec2 vUv; varying float vDist;
      void main() { float d = length(vUv); float g = (1.0 - smoothstep(0.0, 1.0, d)); gl_FragColor = vec4(uColor, g * g * 0.42 * lightFade(vDist)); }`
    }));
    for (const m of [glow, pool]) {
      m.frustumCulled = false;
      m.renderOrder = 4;
      m.visible = false;
      m.geometry.instanceCount = 0;
      ctx2.scene.add(m);
    }
    let dirty = true, lastX = 1e9, lastZ = 1e9;
    const tmp = [];
    function rebuild(cx, cz) {
      tmp.length = 0;
      const r2 = range * range;
      for (const arr of cells.values()) for (let i = 0; i < arr.length; i += 3) {
        const dx = arr[i] - cx, dz = arr[i + 2] - cz, d = dx * dx + dz * dz;
        if (d < r2) tmp.push(d, arr[i], arr[i + 1], arr[i + 2]);
      }
      const n = tmp.length / 4, idx = [];
      for (let i = 0; i < n; i++) idx.push(i);
      idx.sort((a2, b) => tmp[a2 * 4] - tmp[b * 4]);
      const m = Math.min(n, max), a = aPos.array;
      for (let k = 0; k < m; k++) {
        const t = idx[k] * 4;
        a[k * 3] = tmp[t + 1];
        a[k * 3 + 1] = tmp[t + 2];
        a[k * 3 + 2] = tmp[t + 3];
      }
      aPos.needsUpdate = true;
      glow.geometry.instanceCount = pool.geometry.instanceCount = m;
    }
    return {
      glow,
      pool,
      /** Lampadaires d'une cellule : [x, ySol, z, …] (remplace ceux de la même clé). */
      set(key3, positions) {
        cells.set(key3, Float32Array.from(positions));
        dirty = true;
      },
      drop(key3) {
        if (cells.delete(key3)) dirty = true;
      },
      /** night 0..1 ; camPos : position de la caméra (pour ne garder que les lampadaires proches). */
      update(night, camPos) {
        shared.uNight.value = night;
        const f = ctx2.scene.fog;
        if (f) {
          shared.uFogNear.value = f.near ?? 1e5;
          shared.uFogFar.value = f.far ?? 2e5;
        }
        const on = night > 0.28 && cells.size > 0;
        glow.visible = pool.visible = on;
        if (!on) return;
        if (dirty || Math.abs(camPos.x - lastX) + Math.abs(camPos.z - lastZ) > 14) {
          dirty = false;
          lastX = camPos.x;
          lastZ = camPos.z;
          rebuild(camPos.x, camPos.z);
        }
      },
      dispose() {
        for (const m of [glow, pool]) {
          ctx2.scene.remove(m);
          m.geometry.dispose();
          m.material.dispose();
        }
        cells.clear();
      }
    };
  }
  function createCarLights(ctx2, o = {}) {
    const THREE2 = ctx2.THREE, max = o.max ?? 24;
    const aCar = new THREE2.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    aCar.setUsage(THREE2.DynamicDrawUsage);
    const U = { uNight: { value: 0 }, uColor: { value: new THREE2.Color(o.color ?? 16773330) }, uFogNear: { value: 1e5 }, uFogFar: { value: 2e5 } };
    const head = `uniform float uNight; uniform float uFogNear; uniform float uFogFar; uniform vec3 uColor;
    float carFade(float dist) { return (1.0 - smoothstep(90.0, 150.0, dist)) * (1.0 - smoothstep(uFogNear, uFogFar, dist)) * smoothstep(0.35, 0.75, uNight); }`;
    const quad = new THREE2.PlaneGeometry(2, 2);
    quad.rotateX(-Math.PI / 2);
    const geo2 = new THREE2.InstancedBufferGeometry();
    geo2.index = quad.index;
    geo2.setAttribute("position", quad.getAttribute("position"));
    geo2.setAttribute("aCar", aCar);
    const pool = new THREE2.Mesh(geo2, new THREE2.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      blending: THREE2.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexShader: `attribute vec4 aCar; varying vec2 vUv; varying float vDist;
      void main() {
        float c = cos(aCar.w), s = sin(aCar.w);
        vec2 q = vec2(position.x * 3.6, position.z * 9.0 - 9.5);              // largeur 7 m, longueur 18 m, centr\xE9e 9,5 m devant (avant = \u2212Z)
        vec3 p = vec3(aCar.x + q.x * c + q.y * s, aCar.y + 0.08, aCar.z - q.x * s + q.y * c);
        vec4 mv = viewMatrix * vec4(p, 1.0); vDist = -mv.z; vUv = position.xz; gl_Position = projectionMatrix * mv;
      }`,
      fragmentShader: `${head} varying vec2 vUv; varying float vDist;
      void main() { float d = length(vUv * vec2(1.0, 1.0)); float g = 1.0 - smoothstep(0.0, 1.0, d); float front = 0.55 + 0.45 * smoothstep(1.0, -1.0, vUv.y); gl_FragColor = vec4(uColor, g * g * 0.40 * front * carFade(vDist)); }`
    }));
    pool.frustumCulled = false;
    pool.renderOrder = 4;
    pool.visible = false;
    pool.geometry.instanceCount = 0;
    ctx2.scene.add(pool);
    return {
      pool,
      /** cars : [{ x, y, z, yaw }, …] (les `max` premières). */
      update(night, cars) {
        U.uNight.value = night;
        const f = ctx2.scene.fog;
        if (f) {
          U.uFogNear.value = f.near ?? 1e5;
          U.uFogFar.value = f.far ?? 2e5;
        }
        const n = night > 0.3 ? Math.min(cars.length, max) : 0;
        pool.visible = n > 0;
        pool.geometry.instanceCount = n;
        if (!n) return;
        const a = aCar.array;
        for (let i = 0; i < n; i++) {
          const c = cars[i];
          a[i * 4] = c.x;
          a[i * 4 + 1] = c.y;
          a[i * 4 + 2] = c.z;
          a[i * 4 + 3] = c.yaw || 0;
        }
        aCar.needsUpdate = true;
      },
      dispose() {
        ctx2.scene.remove(pool);
        geo2.dispose();
        pool.material.dispose();
      }
    };
  }
  var init_nightlights = __esm({
    "common/sky/nightlights.js"() {
    }
  });

  // common/sky/index.js
  function createSky(ctx2, opts = {}) {
    const THREE2 = ctx2.THREE;
    const flat = opts.style === "flat";
    const pal = createPalette(ctx2, flat);
    const clock2 = createClock({ dayLengthSec: opts.dayLengthSec, startHour: opts.startHour, plan: opts.plan });
    const tier = () => ctx2.perf && ctx2.perf.tier || FALLBACK_TIER;
    const quality = () => ctx2.perf && ctx2.perf.quality || "medium";
    const emit = (name, data) => {
      if (ctx2.events) ctx2.events.emit(name, data);
    };
    const weather = createWeather({ initial: opts.weather || "partly", seed: opts.weatherSeed, emit });
    if (opts.cloudCover !== void 0) weather.setParam("cover", clamp4(opts.cloudCover, 0, 1));
    if (opts.weatherAuto) weather.auto(opts.weatherAuto);
    const group = new THREE2.Group();
    group.name = "sky";
    const hemi = new THREE2.HemisphereLight(16777215, 16777215, 0.5);
    const sun = new THREE2.DirectionalLight(16777215, 0.8);
    group.add(hemi, sun, sun.target);
    const cloudsOn = opts.clouds !== false;
    const dome = createDome(ctx2, { flat, cloudQuality: flat || !cloudsOn ? 0 : opts.cloudQuality ?? CLOUDQ[quality()] ?? 2, srgbOut: pal.srgb });
    if (opts.toneMapped === false) dome.mesh.material.toneMapped = false;
    group.add(dome.mesh);
    const horizon = opts.horizon && typeof opts.horizon.heightAt === "function" ? createHorizon(ctx2, { ...opts.horizon, srgb: pal.srgb }) : null;
    if (horizon) ctx2.scene.add(horizon.mesh);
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
    const rig2 = createShadowRig(ctx2, sun, { flat, enabled: opts.shadows !== false, halfRate: !!opts.shadowsHalfRate });
    group.add(...rig2.lights);
    rig2.configure(tier());
    if (!ctx2.scene.background || !ctx2.scene.background.isColor) ctx2.scene.background = new THREE2.Color();
    let ownFog = false, fogScale = 1, camDist = 0, drawDist = 0;
    if (opts.fog !== false && !ctx2.scene.fog) {
      ctx2.scene.fog = new THREE2.Fog(16777215, 100, 500);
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
    const sunDir = new THREE2.Vector3(0, 1, 0);
    const moonDir = new THREE2.Vector3(0, -1, 0);
    const lightDir = new THREE2.Vector3(0, 1, 0);
    const tmp = new THREE2.Vector3(), tmpB = new THREE2.Vector3(), moonRight = new THREE2.Vector3(), moonUp = new THREE2.Vector3();
    const groundDay = new THREE2.Color(9207646), groundNight = new THREE2.Color(1448484), white = new THREE2.Color(1, 1, 1);
    const tmpCol = new THREE2.Color(), fogCol = new THREE2.Color(), hazeCol = new THREE2.Color();
    const climate = createBiomeClimate(THREE2);
    const look = { color: new THREE2.Color(), light: 1, white };
    const azimuth = opts.sunAzimuth || 0, cosAz = Math.cos(azimuth), sinAz = Math.sin(azimuth);
    const moonPhase = clamp4(opts.moonPhase ?? 0.8, 0, 1);
    const moonHeight = clamp4(opts.moonHeight ?? 1, 0.2, 1), moonLightK = clamp4(opts.moonLight ?? 1, 0, 4);
    const MOON_WARM = new THREE2.Color(1, 0.8, 0.58);
    const U = dome.uniforms;
    U.uGlow.value.copy(pal.glow);
    U.uBelt.value.copy(pal.belt);
    U.uMoonCol.value.copy(pal.moon);
    {
      const ph = (1 - moonPhase) * Math.PI;
      U.uMoonLight.value.set(Math.sin(ph), 0, Math.cos(ph));
    }
    let daylight = 1, brightness = 1, phase2 = "", elapsed = 0, count = 0, dirty = true, hasFollow = false, hemiBase = 0.5;
    const fp = { x: 0, y: 0, z: 0 };
    const starAxis = new THREE2.Vector3(0.3, 0.9, 0.3).normalize();
    const flatSun = 0.36;
    function setDir(out, a, flatten) {
      const s = Math.sin(a);
      let x = Math.cos(a), y = s * (flatten ? flatSun : 1), z = -0.35 * s;
      out.set(x * cosAz + z * sinAz, y, -x * sinAz + z * cosAz).normalize();
    }
    function refresh() {
      const hour = clock2.hour;
      const a = (hour - 6) / 12 * Math.PI;
      const s = Math.sin(a);
      setDir(sunDir, a, flat);
      setDir(moonDir, a - Math.PI * Math.max(moonPhase, 0.04), flat);
      if (moonHeight < 1) {
        moonDir.y *= moonHeight;
        moonDir.normalize();
      }
      daylight = ss2(-0.15, 0.25, s - 0.08);
      const dusk = clamp4(1 - Math.abs(s) / 0.32, 0, 1);
      const p = pal.sample(s);
      const W = weather.params, ov = W.overcast, dk = W.dark, fogAmt = clamp4(1 - W.fog, 0, 1);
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
      if (ph !== phase2) {
        phase2 = ph;
        emit("sky:phase", { phase: phase2 });
      }
      brightness = daylight * (1 - 0.45 * ov - 0.25 * dk);
      U.uTop.value.copy(p.top);
      U.uHor.value.copy(p.hor);
      U.uSunDir.value.copy(sunDir);
      const hl = Math.hypot(sunDir.x, sunDir.z) || 1;
      U.uSunAz.value.set(sunDir.x / hl, sunDir.z / hl);
      U.uSunCol.value.copy(p.sun);
      U.uSunAmt.value = ss2(-0.05, 0.02, s) * (1 - W.sunDim);
      U.uSunVis.value = 1 - 0.92 * W.sunDim;
      U.uDusk.value = flat ? 0 : dusk * (1 - 0.7 * ov);
      U.uCloudLit.value.copy(p.cloudLit);
      U.uCloudShade.value.copy(p.cloudShade);
      U.uCover.value = W.cover;
      U.uSoft.value = W.soft;
      U.uFlat.value = W.flat;
      U.uDark.value = W.dark;
      const mEl = clamp4(moonDir.y, 0, 1);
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
        const v = (1 - ss2(-0.2, 0, s)) * clamp4(1 - ss2(0.35, 0.9, W.cover) * 0.97 - fogAmt, 0, 1);
        stars.uniforms.uVis.value = v;
        stars.points.visible = v > 0.01;
      }
      if (flatClouds) {
        pal.work(p.cloudLit, flatClouds.material.color);
        flatClouds.setCover(W.cover);
      }
      fogCol.copy(p.hor);
      if (fogAmt > 1e-3) toGrey(fogCol, clamp4(fogAmt * 1.3, 0, 1), lum(p.hor), 0.98, 1, 1.03);
      fogCol.multiplyScalar(1 - 0.3 * dk);
      if (!flat && climate.cur.hazeAmt > 4e-3 && fogAmt > 1e-3) {
        tmpCol.copy(climate.haze).multiplyScalar(lum(fogCol) / Math.max(lum(climate.haze), 0.05));
        fogCol.lerp(tmpCol, clamp4(climate.cur.hazeAmt * 1.5, 0, 0.7) * Math.min(1, fogAmt * 1.4));
      }
      if (!flat) fogCol.lerp(pal.glow, dusk * 0.14 * (1 - fogAmt));
      U.uFogCol.value.copy(fogCol);
      U.uFog.value = clamp4(fogAmt * 1.1, 0, 1);
      pal.work(p.hor, ctx2.scene.background);
      if (ctx2.scene.fog) ctx2.scene.fog.color.copy(fogCol);
      fogScale = W.fog * climate.cur.view;
      fogRange();
      const sunDay = opts.sunIntensity ?? (flat ? 1.25 : 0.85);
      const sunI = sunDay * Math.pow(daylight, 0.9) * (1 - W.sunDim);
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
      hemiBase = (hemiNight + (hemiDay - hemiNight) * amb) * (1 - 0.28 * dk) + 0.35 * sunDay * Math.pow(daylight, 0.9) * W.sunDim;
      tmpCol.copy(p.top).lerp(p.hor, 0.45).lerp(white, 0.2 * daylight);
      floorCol(tmpCol, 0.056, 0.082, 0.16, 1 - daylight);
      pal.work(tmpCol, hemi.color);
      tmpCol.copy(groundNight).lerp(groundDay, daylight);
      pal.work(tmpCol, hemi.groundColor);
      tmpCol.copy(p.hor).lerp(white, 0.55).multiplyScalar(0.25 + 0.75 * amb);
      floorCol(tmpCol, 0.2, 0.22, 0.29, 1);
      pal.work(tmpCol, look.color);
      look.light = amb;
      hemi.intensity = hemiBase;
      dirty = false;
    }
    refresh();
    const offs = [];
    if (ctx2.events) {
      offs.push(ctx2.events.on("perf:quality", () => {
        rig2.configure(tier());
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
      get hour() {
        return clock2.hour;
      },
      get phase() {
        return phase2;
      },
      get dayLengthSec() {
        return clock2.dayLengthSec;
      },
      get cloudCover() {
        return weather.params.cover;
      },
      get shadowsHalfRate() {
        return rig2.halfRate;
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
        clock2.setHour(h2);
        dirty = true;
        refresh();
      },
      /** 0 = temps figé, 1 = normal, 10 = accéléré (pratique pour régler les couleurs). */
      setTimeScale(k) {
        clock2.setSpeed(k);
      },
      setDayLength(sec) {
        clock2.setDayLength(sec);
      },
      /** Remplace la courbe du temps (voir plan.js). */
      setPlan(plan) {
        clock2.setPlan(plan);
        dirty = true;
      },
      /** Règle la couverture nuageuse (0 = ciel vide, 0,45 = éclaircies, 1 = couvert) sans changer d'état météo. */
      setCloudCover(c) {
        weather.setParam("cover", clamp4(c, 0, 1));
        dirty = true;
      },
      setShadowsHalfRate(on) {
        rig2.halfRate = !!on;
      },
      /** Avance le cycle de dt secondes ; à appeler à chaque pas de jeu. */
      update(dt) {
        clock2.advance(dt);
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
            horizon.update({ x: ce[12], y: ce[13], z: ce[14] }, fogCol, daylight * (1 - 0.6 * Wp.overcast), clamp4(Wp.fog * (1 - 0.7 * Wp.overcast), 0, 1));
          }
          if (stars) stars.uniforms.uRot.value.makeRotationAxis(starAxis, clock2.u * Math.PI * 2);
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
        camDist += (Math.hypot(e[12] - fp.x, e[13] - fp.y, e[14] - fp.z) - camDist) * Math.min(1, dt * 3);
        let flash = 0;
        if (precip) {
          precip.update(dt, weather.params, fp, ctx2.camera, look);
          flash = precip.flash;
        }
        U.uFlash.value = flash;
        hemi.intensity = hemiBase + flash * 1.4;
        rig2.set(fp.x, fp.y, fp.z, lightDir);
        rig2.apply();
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
        rig2.dispose();
        dome.dispose();
        if (horizon) {
          ctx2.scene.remove(horizon.mesh);
          horizon.dispose();
        }
        if (stars) stars.dispose();
        if (flatClouds) flatClouds.dispose();
        if (precip) precip.dispose();
        if (ownFog) ctx2.scene.fog = null;
      }
    };
    return api;
  }
  var clamp4, ss2, lum, toGrey, floorCol, CLOUDQ, STARS, FALLBACK_TIER;
  var init_sky = __esm({
    "common/sky/index.js"() {
      init_biomes();
      init_plan();
      init_palette();
      init_dome();
      init_horizon();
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
      clamp4 = (v, a, b) => v < a ? a : v > b ? b : v;
      ss2 = (a, b, x) => {
        const t = clamp4((x - a) / (b - a), 0, 1);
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
        let fx2 = camForward.x, fz = camForward.z;
        const fl = Math.hypot(fx2, fz);
        if (fl < 0.2) {
          fx2 = lastFx > 5 ? 0 : lastFx;
          fz = lastFx > 5 ? -1 : lastFz;
        } else {
          fx2 /= fl;
          fz /= fl;
        }
        const x = camPos.x + ox, z = camPos.z + oz;
        const moved = (x - lastX) * (x - lastX) + (z - lastZ) * (z - lastZ);
        const turned = (fx2 - lastFx) * (fx2 - lastFx) + (fz - lastFz) * (fz - lastFz);
        if (!force && moved < cell * cell * 0.0225 && turned < 36e-4) return;
        lastX = x;
        lastZ = z;
        lastFx = fx2;
        lastFz = fz;
        force = false;
        const R5 = loadR(), U = unloadR(), back = R5 * backFactor;
        const n = Math.ceil(R5 * inv) + 1, ccx = Math.floor(x * inv), ccz = Math.floor(z * inv);
        for (let cx = ccx - n; cx <= ccx + n; cx++) for (let cz = ccz - n; cz <= ccz + n; cz++) {
          const mx = (cx + 0.5) * cell - x, mz = (cz + 0.5) * cell - z;
          const d = Math.sqrt(mx * mx + mz * mz);
          const w = d > 1e-3 ? 0.5 + 0.5 * (mx * fx2 + mz * fz) / d : 1;
          const lim = back + (R5 - back) * ss3(0.15, 0.95, w);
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
  function textures(root2, set) {
    root2.traverse((o) => {
      const ms = o.material ? Array.isArray(o.material) ? o.material : [o.material] : [];
      for (const m of ms) for (const k in m) {
        const v = m[k];
        if (v && v.isTexture) set.add(v);
      }
      if (o.isMesh && o.material && o.material.uniforms) for (const k in o.material.uniforms) {
        const v = o.material.uniforms[k].value;
        if (v && v.isTexture) set.add(v);
      }
    });
  }
  async function warmCameraModes(ctx2, cameras, objects, opts = {}) {
    const THREE2 = ctx2.THREE, r = ctx2.renderer, scene = ctx2.scene;
    const list = (Array.isArray(objects) ? objects : objects ? [objects] : []).filter(Boolean);
    const views = (cameras && cameras.length ? cameras : [ctx2.camera]).map((c) => c.isCamera ? { camera: c } : c);
    const temp = list.filter((o) => !o.parent);
    temp.forEach((o) => scene.add(o));
    const hidden = [];
    if (opts.reveal !== false) for (const o of list) o.traverse((n) => {
      if (!n.visible) {
        hidden.push(n);
        n.visible = true;
      }
    });
    const culled = [];
    scene.traverse((o) => {
      if (o.frustumCulled === true) {
        culled.push(o);
        o.frustumCulled = false;
      }
    });
    if (r.initTexture) {
      const set = /* @__PURE__ */ new Set();
      textures(scene, set);
      set.forEach((t) => r.initTexture(t));
    }
    const size = opts.size || 16;
    let rt = null;
    try {
      rt = new THREE2.WebGLRenderTarget(size, size);
      rt.texture.encoding = r.outputEncoding;
    } catch (e) {
      rt = null;
    }
    const prevTarget = r.getRenderTarget();
    const prevAuto = r.shadowMap.autoUpdate;
    try {
      for (let i = 0; i < views.length; i++) {
        const v = views[i];
        if (v.enter) v.enter();
        try {
          scene.updateMatrixWorld(true);
          if (rt) {
            r.shadowMap.needsUpdate = true;
            r.setRenderTarget(rt);
            r.render(scene, v.camera);
            r.setRenderTarget(prevTarget);
          } else r.compile(scene, v.camera);
        } finally {
          if (v.leave) v.leave();
        }
        if (opts.onProgress) opts.onProgress((i + 1) / views.length);
        await nextTick();
      }
    } finally {
      r.setRenderTarget(prevTarget);
      r.shadowMap.autoUpdate = prevAuto;
      if (rt) rt.dispose();
      culled.forEach((o) => {
        o.frustumCulled = true;
      });
      hidden.forEach((n) => {
        n.visible = false;
      });
      temp.forEach((o) => scene.remove(o));
    }
  }
  var nextTick;
  var init_warm = __esm({
    "common/render/warm.js"() {
      nextTick = () => new Promise((r) => setTimeout(r, 0));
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
  var init_grid = __esm({
    "common/render/grid.js"() {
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
  function skinnedVariant(mat) {
    let s = skinnedMats.get(mat);
    if (!s) {
      s = mat.clone();
      s.skinning = true;
      s.userData = Object.assign({}, mat.userData, { skinnedOf: mat.uuid });
      skinnedMats.set(mat, s);
    }
    return s;
  }
  function batchRigidMeshes(THREE2, root2, opts = {}) {
    root2.updateMatrixWorld(true);
    const minParts = opts.minParts || 2;
    const byMat = /* @__PURE__ */ new Map();
    root2.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.visible || Array.isArray(o.material) || !o.geometry || !o.geometry.attributes.position) return;
      if (opts.filter && !opts.filter(o)) return;
      let l = byMat.get(o.material);
      if (!l) byMat.set(o.material, l = []);
      l.push(o);
    });
    const handle = { skinned: [], hidden: [], stats: { meshes: 0, skinned: 0 }, restore, dispose };
    const rootInv = new THREE2.Matrix4().copy(root2.matrixWorld).invert();
    const cacheMap = (() => {
      let m = geoCache.get(THREE2);
      if (!m) geoCache.set(THREE2, m = /* @__PURE__ */ new Map());
      return m;
    })();
    for (const [mat, meshes] of byMat) {
      if (meshes.length < minParts) continue;
      const mats2 = meshes.map((m) => new THREE2.Matrix4().multiplyMatrices(rootInv, m.matrixWorld));
      const key3 = opts.cacheKey ? opts.cacheKey + "|" + mat.uuid : meshes.map((m, i) => m.geometry.uuid + ":" + mats2[i].elements.map((x) => Math.round(x * 1e4)).join(",")).join("|") + "|" + mat.uuid;
      let entry = cacheMap.get(key3);
      if (!entry) {
        let total = 0, hasColor = true;
        for (const m of meshes) {
          total += m.geometry.attributes.position.count;
          hasColor = hasColor && !!m.geometry.attributes.color;
        }
        const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = hasColor ? new Float32Array(total * 3) : null;
        const idx = new Uint16Array(total * 4), wgt = new Float32Array(total * 4);
        const index = [];
        let o = 0, anyIndex = false;
        const v = new THREE2.Vector3(), nm = new THREE2.Matrix3();
        meshes.forEach((m, bi) => {
          const g = m.geometry, P3 = g.attributes.position, N2 = g.attributes.normal, C2 = g.attributes.color;
          nm.getNormalMatrix(mats2[bi]);
          for (let i = 0; i < P3.count; i++) {
            v.fromBufferAttribute(P3, i).applyMatrix4(mats2[bi]);
            pos[(o + i) * 3] = v.x;
            pos[(o + i) * 3 + 1] = v.y;
            pos[(o + i) * 3 + 2] = v.z;
            if (N2) {
              v.fromBufferAttribute(N2, i).applyMatrix3(nm).normalize();
              nor[(o + i) * 3] = v.x;
              nor[(o + i) * 3 + 1] = v.y;
              nor[(o + i) * 3 + 2] = v.z;
            }
            if (col) {
              col[(o + i) * 3] = C2.getX(i);
              col[(o + i) * 3 + 1] = C2.getY(i);
              col[(o + i) * 3 + 2] = C2.getZ(i);
            }
            idx[(o + i) * 4] = bi;
            wgt[(o + i) * 4] = 1;
          }
          if (g.index) {
            anyIndex = true;
            for (let i = 0; i < g.index.count; i++) index.push(g.index.getX(i) + o);
          } else for (let i = 0; i < P3.count; i++) index.push(o + i);
          o += P3.count;
        });
        const geo2 = new THREE2.BufferGeometry();
        geo2.setAttribute("position", new THREE2.BufferAttribute(pos, 3));
        geo2.setAttribute("normal", new THREE2.BufferAttribute(nor, 3));
        if (col) geo2.setAttribute("color", new THREE2.BufferAttribute(col, 3));
        geo2.setAttribute("skinIndex", new THREE2.BufferAttribute(idx, 4));
        geo2.setAttribute("skinWeight", new THREE2.BufferAttribute(wgt, 4));
        geo2.setIndex(total > 65535 ? new THREE2.BufferAttribute(new Uint32Array(index), 1) : new THREE2.BufferAttribute(new Uint16Array(index), 1));
        geo2.computeBoundingSphere();
        geo2.boundingSphere.radius = geo2.boundingSphere.radius * (opts.inflate || 1.6) + 0.2;
        geo2.userData.shared = true;
        entry = { geometry: geo2 };
        cacheMap.set(key3, entry);
      }
      const skel = new THREE2.Skeleton(meshes);
      const sm = new THREE2.SkinnedMesh(entry.geometry, skinnedVariant(mat));
      sm.name = opts.name || "rigid-batch";
      sm.frustumCulled = opts.frustumCulled !== false;
      sm.castShadow = meshes.some((m) => m.castShadow);
      sm.receiveShadow = meshes.some((m) => m.receiveShadow);
      sm.renderOrder = meshes[0].renderOrder;
      root2.add(sm);
      sm.updateMatrixWorld(true);
      sm.bind(skel, sm.matrixWorld);
      for (const m of meshes) {
        m.visible = false;
        handle.hidden.push(m);
      }
      handle.skinned.push(sm);
      handle.stats.meshes += meshes.length;
      handle.stats.skinned++;
      handle._skeletons = (handle._skeletons || []).concat(skel);
    }
    function restore() {
      for (const s of handle.skinned) s.parent && s.parent.remove(s);
      for (const m of handle.hidden) m.visible = true;
      handle.skinned.length = 0;
      handle.hidden.length = 0;
      if (handle._skeletons) handle._skeletons.forEach((k) => k.dispose());
      handle._skeletons = [];
    }
    function dispose() {
      restore();
    }
    return handle;
  }
  var skinnedMats, geoCache;
  var init_rig = __esm({
    "common/render/rig.js"() {
      skinnedMats = /* @__PURE__ */ new WeakMap();
      geoCache = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/render/proxy.js
  var init_proxy = __esm({
    "common/render/proxy.js"() {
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
    }
  });

  // common/fx/particles.js
  function makeHaloTexture(THREE2, size = 32) {
    const d = new Uint8Array(size * size * 4), r = size / 2;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const u = Math.hypot(i + 0.5 - r, j + 0.5 - r) / r, a = u >= 1 ? 0 : Math.pow(1 - u, 1.6), k = (j * size + i) * 4;
      d[k] = d[k + 1] = d[k + 2] = 255;
      d[k + 3] = Math.round(a * 255);
    }
    const t = new THREE2.DataTexture(d, size, size, THREE2.RGBAFormat);
    t.magFilter = t.minFilter = THREE2.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  function makeFlameTexture(THREE2, W = 48, H = 96) {
    const d = new Uint8Array(W * H * 4);
    const ramp = [[0, 1, 0.97, 0.7], [0.28, 1, 0.74, 0.18], [0.6, 0.98, 0.34, 0.07], [0.88, 0.62, 0.1, 0.03], [1, 0.2, 0.03, 0.02]];
    const col = (t2) => {
      for (let i = 1; i < ramp.length; i++) if (t2 <= ramp[i][0]) {
        const a = ramp[i - 1], b = ramp[i], k = (t2 - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
      }
      return ramp[ramp.length - 1].slice(1);
    };
    for (let j = 0; j < H; j++) {
      const v = (j + 0.5) / H;
      const half = Math.pow(1 - v, 0.85) * (0.12 + 0.88 * Math.sin(Math.min(1, v / 0.22) * Math.PI / 2)) * 0.5, c = 0.5 + 0.09 * Math.sin(v * 5.2) * v;
      for (let i = 0; i < W; i++) {
        const x = (i + 0.5) / W, e = Math.abs(x - c) / Math.max(1e-4, half);
        const a = e >= 1 ? 0 : Math.pow(1 - e * e, 1.15) * Math.min(1, (1 - v) * 3.2) * Math.min(1, v * 14 + 0.25);
        const rgb = col(Math.min(1, v * 0.95 + e * 0.5)), k = (j * W + i) * 4;
        d[k] = Math.round(rgb[0] * 255);
        d[k + 1] = Math.round(rgb[1] * 255);
        d[k + 2] = Math.round(rgb[2] * 255);
        d[k + 3] = Math.round(a * 255);
      }
    }
    const t = new THREE2.DataTexture(d, W, H, THREE2.RGBAFormat);
    t.magFilter = t.minFilter = THREE2.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  function makeBillboardMaterial(THREE2, map, additive, fade, bottom) {
    return new THREE2.ShaderMaterial({
      uniforms: { map: { value: map }, uFade: { value: fade ? 1 : 0 }, uBottom: { value: bottom ? 1 : 0 } },
      vertexShader: BILL_VERT,
      fragmentShader: BILL_FRAG,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: additive ? THREE2.AdditiveBlending : THREE2.NormalBlending
    });
  }
  function createParticleSet(THREE2, o) {
    const N2 = o.max, bill = !!o.billboard, g = o.gravity ?? 0, bounce = o.bounce ?? 0.3, drag = o.drag ?? 0, lick = !!o.lick, mats2 = o.mats || null;
    const mesh = new THREE2.InstancedMesh(o.geometry, o.material, N2);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE2.Color(1, 1, 1));
    mesh.instanceColor.setUsage(THREE2.DynamicDrawUsage);
    let alphaAttr = null;
    if (bill) {
      alphaAttr = new THREE2.InstancedBufferAttribute(new Float32Array(N2), 1);
      alphaAttr.setUsage(THREE2.DynamicDrawUsage);
      o.geometry.setAttribute("aAlpha", alphaAttr);
    }
    mesh.count = 0;
    const F = () => new Float32Array(N2);
    const x = F(), y = F(), z = F(), vx = F(), vy = F(), vz = F(), age = F(), life = F(), s0 = F(), grow = F(), r = F(), gr = F(), b = F(), a0 = F(), ay = F(), ax = F(), sy = F(), sx = F(), asp = F();
    const on = new Uint8Array(N2), still = new Uint8Array(N2), own = new Int8Array(N2);
    let ptr = 0, cap = N2, live = 0;
    const set = {
      mesh,
      get live() {
        return live;
      },
      get cap() {
        return cap;
      },
      setCap(n) {
        cap = Math.max(1, Math.min(N2, n | 0));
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
        for (let i = 0; i < N2; i++) {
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
        for (let i = 0; i < N2; i++) {
          if (!on[i]) continue;
          const u = age[i] / life[i], o4 = n * 16;
          let px = x[i], py = y[i], pz = z[i];
          if (own[i] >= 0 && mats2) {
            const M = own[i] * 16;
            px = mats2[M] * x[i] + mats2[M + 4] * y[i] + mats2[M + 8] * z[i] + mats2[M + 12];
            py = mats2[M + 1] * x[i] + mats2[M + 5] * y[i] + mats2[M + 9] * z[i] + mats2[M + 13];
            pz = mats2[M + 2] * x[i] + mats2[M + 6] * y[i] + mats2[M + 10] * z[i] + mats2[M + 14];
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
        for (let i = 0; i < N2; i++) if (on[i] && own[i] < 0) {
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
    const THREE2 = ctx2.THREE;
    const tc2 = new THREE2.Color();
    const lin2 = (hex3, out) => {
      tc2.set(hex3).convertSRGBToLinear();
      out[0] = tc2.r;
      out[1] = tc2.g;
      out[2] = tc2.b;
      return out;
    };
    const tmp = [0, 0, 0], tmp2 = [0, 0, 0], rnd2 = Math.random;
    const tier = () => ctx2.perf && ctx2.perf.tier && ctx2.perf.tier.particles || 1;
    const group = new THREE2.Group();
    group.name = "fx";
    ctx2.scene.add(group);
    const halo = makeHaloTexture(THREE2), flameTex = makeFlameTexture(THREE2);
    const mats2 = new Float32Array(16 * SLOTS);
    const cubes = createParticleSet(THREE2, { geometry: new THREE2.BoxGeometry(1, 1, 1), material: new THREE2.MeshBasicMaterial(), max: 520, gravity: 22, bounce: 0.35, tumble: true });
    const shards = createParticleSet(THREE2, { geometry: new THREE2.TetrahedronGeometry(0.7), material: new THREE2.MeshBasicMaterial(), max: 320, gravity: 20, bounce: 0.3, tumble: true });
    const flames = createParticleSet(THREE2, { geometry: new THREE2.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE2, flameTex, false, false, true), max: 320, billboard: true, lick: true, mats: mats2 });
    const glows = createParticleSet(THREE2, { geometry: new THREE2.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE2, halo, true, false, false), max: 160, billboard: true, mats: mats2 });
    const smokeSet = createParticleSet(THREE2, { geometry: new THREE2.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE2, halo, false, true, false), max: 100, billboard: true });
    const sets = [cubes, shards, flames, glows, smokeSet];
    const caps = [520, 320, 320, 160, 100];
    sets.forEach((s, i) => {
      s.mesh.renderOrder = i < 2 ? 2 : 3;
      group.add(s.mesh);
    });
    const flat = (geo2, opacity, max) => {
      const mat = new THREE2.MeshBasicMaterial({ color: color(920844), transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const m = new THREE2.InstancedMesh(geo2, mat, max);
      m.frustumCulled = false;
      m.count = 0;
      m.renderOrder = 1;
      m.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
      group.add(m);
      return { m, max, n: 0, ptr: 0 };
    };
    const quad = new THREE2.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    const disc = new THREE2.CircleGeometry(0.5, 14);
    disc.rotateX(-Math.PI / 2);
    const marks = flat(quad, 0.5, 220), scorches = flat(disc, 0.55, 40);
    const mm = new THREE2.Matrix4(), mq = new THREE2.Quaternion(), mp = new THREE2.Vector3(), ms = new THREE2.Vector3(), up = new THREE2.Vector3(0, 1, 0);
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
    const fx2 = {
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
        fx2._step(dt);
      },
      /** Utilisé par les véhicules : n'avance les effets que si le jeu ne l'a pas fait lui-même depuis un moment. */
      autoUpdate(dt) {
        const st = ctx2.time ? ctx2.time.now : void 0;
        if (st !== void 0 && st === lastAuto) return;
        lastAuto = st;
        if (now - lastExplicit > 0.12) {
          now += dt;
          fx2._step(dt);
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
          e.obj.matrixWorld.toArray(mats2, e.slot * 16);
          fx2._emit(e, dt, k);
        }
        const g = (x, z) => fx2.ground(x, z);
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
          const big = rnd2() < 0.35, h2 = e.size * (big ? 0.85 + rnd2() * 0.5 : 0.45 + rnd2() * 0.4);
          const warm = 0.88 + rnd2() * 0.12;
          flames.spawn(e.off.x + (rnd2() - 0.5) * e.ext[0], e.off.y, e.off.z + (rnd2() - 0.5) * e.ext[1], (rnd2() - 0.5) * 0.5, 0.5 + rnd2() * 0.6, (rnd2() - 0.5) * 0.3, h2, 0.34 + rnd2() * 0.3, 1, warm, warm * 0.85, { aspect: 0.46 + rnd2() * 0.18, own: e.slot, alpha: big ? 0.95 : 0.85 });
        }
        e.glow -= dt;
        if (e.glow <= 0) {
          e.glow = 0.18;
          lin2(16734740, tmp);
          glows.spawn(e.off.x, e.off.y + 0.08 * e.size, e.off.z, 0, 0, 0, 0.9 * e.size, 0.4, tmp[0], tmp[1], tmp[2], { alpha: 0.24, own: e.slot });
        }
        e.ember -= dt;
        if (e.ember <= 0) {
          e.ember = 0.22 / Math.max(0.4, k);
          lin2(16757575, tmp);
          glows.spawn(e.off.x + (rnd2() - 0.5) * e.ext[0], e.off.y + 0.15, e.off.z + (rnd2() - 0.5) * e.ext[1], (rnd2() - 0.5) * 0.9, 1.2 + rnd2() * 1.4, (rnd2() - 0.5) * 0.9, 0.07, 0.8 + rnd2() * 0.5, tmp[0], tmp[1], tmp[2], { alpha: 0.9, own: e.slot });
        }
      },
      /** Explosion : éclair bref de taille fixe, langues de feu qui jaillissent, éclats ; jamais de boule qui gonfle.
       *  opts.style : 'normal' (éclats) ou 'cubes' (Arcade : cubes orange/jaunes puis noirs). */
      explosion(p, power = 1, opts) {
        const style = opts && opts.style || "normal", pw = Math.max(0.6, power), k = tier();
        const px = p.x, py = p.y + 0.5, pz = p.z;
        lin2(16769712, tmp);
        glows.spawn(px, py + 0.4, pz, 0, 0, 0, 2.4 * pw, 0.1, tmp[0], tmp[1], tmp[2], { alpha: 0.85 });
        const nt = Math.ceil(16 * pw * k);
        for (let i = 0; i < nt; i++) {
          const a = rnd2() * 6.283, sp = 1.5 + rnd2() * 4 * Math.sqrt(pw), warm = 0.85 + rnd2() * 0.15;
          flames.spawn(px + Math.cos(a) * rnd2() * 0.9, py + rnd2() * 0.6, pz + Math.sin(a) * rnd2() * 0.9, Math.cos(a) * sp, 2.5 + rnd2() * 5, Math.sin(a) * sp, (1.3 + rnd2() * 1.6) * pw, 0.5 + rnd2() * 0.5, 1, warm, warm * 0.85, { aspect: 0.5 + rnd2() * 0.15, alpha: 0.95 });
        }
        if (style === "cubes") {
          const n = Math.ceil(46 * pw * k);
          for (let i = 0; i < n; i++) {
            const dark = i % 4 === 3;
            lin2(dark ? BLACK : CUBE_FIRE[i % 3], tmp);
            const a = rnd2() * 6.283, sp = 3 + rnd2() * 11 * Math.sqrt(pw);
            cubes.spawn(px + (rnd2() - 0.5), py + (rnd2() - 0.3), pz + (rnd2() - 0.5), Math.cos(a) * sp, 4 + rnd2() * 12, Math.sin(a) * sp, 0.25 + rnd2() * 0.5, (dark ? 1.6 : 0.9) + rnd2() * 0.7, tmp[0], tmp[1], tmp[2]);
          }
        } else {
          const n = Math.ceil(30 * pw * k);
          for (let i = 0; i < n; i++) {
            lin2(i % 5 === 4 ? BLACK : FIRE[i % 4], tmp);
            const a = rnd2() * 6.283, sp = 3 + rnd2() * 12 * Math.sqrt(pw);
            shards.spawn(px + (rnd2() - 0.5), py + rnd2() - 0.3, pz + (rnd2() - 0.5), Math.cos(a) * sp, 3 + rnd2() * 12, Math.sin(a) * sp, 0.16 + rnd2() * 0.4, 0.8 + rnd2() * 0.7, tmp[0], tmp[1], tmp[2]);
          }
        }
        fx2.sparks(p, null, Math.ceil(12 * pw));
        fx2.scorch(px, pz, 2.4 * Math.min(pw, 1.8));
      },
      /** Flash de bouche d'une arme : éclair bref de taille fixe + langue de feu vers l'avant (dir = direction du tir, unitaire). */
      muzzleFlash(p, dir, size = 1) {
        lin2(16773296, tmp);
        glows.spawn(p.x, p.y, p.z, 0, 0, 0, 0.9 * size, 0.05, tmp[0], tmp[1], tmp[2], { alpha: 0.9 });
        flames.spawn(p.x + dir.x * 0.25 * size, p.y + dir.y * 0.25 * size, p.z + dir.z * 0.25 * size, dir.x * 5, dir.y * 5 + 0.5, dir.z * 5, 0.55 * size, 0.07 + rnd2() * 0.04, 1, 0.9, 0.7, { aspect: 0.55, alpha: 0.95 });
      },
      /** Une flamme libre (traînée de roquette) : taille, vitesse initiale (opt.). */
      flameBit(p, size = 0.4, vx = 0, vy = 0, vz = 0) {
        const warm = 0.85 + rnd2() * 0.15;
        flames.spawn(p.x, p.y, p.z, vx, vy + 0.4, vz, size, 0.16 + rnd2() * 0.1, 1, warm, warm * 0.8, { aspect: 0.5, alpha: 0.95 });
      },
      /** Étincelles vives ; normal = direction d'éjection privilégiée (optionnelle). */
      sparks(p, normal, n = 8) {
        n = Math.ceil(n * tier());
        for (let i = 0; i < n; i++) {
          lin2(i & 1 ? 16773800 : 16757575, tmp);
          const sp = 2 + rnd2() * 8, a = rnd2() * 6.283, nx = normal ? normal.x * sp : 0, nz = normal ? normal.z * sp : 0;
          cubes.spawn(p.x, p.y, p.z, nx + Math.cos(a) * 3, 1 + rnd2() * 5, nz + Math.sin(a) * 3, 0.05 + rnd2() * 0.06, 0.25 + rnd2() * 0.3, tmp[0], tmp[1], tmp[2]);
        }
      },
      /** Débris : palette = couleurs d'écran (hex). opts.style 'cubes' (défaut) ou 'shards' ; opts.speed ; opts.size. */
      debris(p, palette, n = 12, opts) {
        const pal = palette && palette.length ? palette : [10132122], style = opts && opts.style || "cubes", sp0 = opts && opts.speed || 7, sz = opts && opts.size || 1;
        n = Math.ceil(n * tier());
        const set = style === "shards" ? shards : cubes;
        for (let i = 0; i < n; i++) {
          lin2(pal[i % pal.length], tmp);
          const a = rnd2() * 6.283, sp = sp0 * (0.4 + rnd2() * 0.8);
          set.spawn(p.x, p.y, p.z, Math.cos(a) * sp, 2 + rnd2() * sp * 0.8, Math.sin(a) * sp, (0.1 + rnd2() * 0.22) * sz, 1.6 + rnd2() * 1.4, tmp[0], tmp[1], tmp[2]);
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
        lin2(dark ? 3815477 : 9276036, tmp2);
        smokeSet.spawn(p.x + (rnd2() - 0.5) * 0.3, p.y, p.z + (rnd2() - 0.5) * 0.3, (rnd2() - 0.5) * 0.6, 2.2 + rnd2() * 1.2, (rnd2() - 0.5) * 0.6, 0.55 * size, 1.5 + rnd2() * 0.7, tmp2[0], tmp2[1], tmp2[2], { grow: 0.9, alpha: dark ? 0.5 : 0.4 });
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
        stamp(scorches, x, (y !== void 0 ? y : fx2.ground(x, z)) + 0.04, z, rnd2() * 6.283, size, size);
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
    instances.set(ctx2, fx2);
    return fx2;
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

  // games/libre/eggs/list.js
  var COLORS, START_COLORS, VEHICLES, START_VEHICLES, EGGS;
  var init_list = __esm({
    "games/libre/eggs/list.js"() {
      COLORS = {
        or: { name: "Or", hex: 14725152 },
        turquoise: { name: "Turquoise", hex: 2078125 },
        orange: { name: "Orange", hex: 15234076 },
        nacre: { name: "Blanc nacr\xE9", hex: 15789798 },
        noir: { name: "Noir mat", hex: 2369066 },
        foret: { name: "Vert for\xEAt", hex: 2911043 },
        creme: { name: "Cr\xE8me", hex: 15129006 },
        cerise: { name: "Rouge cerise", hex: 11739181 },
        nuit: { name: "Bleu nuit", hex: 1912414 },
        sable: { name: "Sable", hex: 13809532 },
        citron: { name: "Citron", hex: 14997562 },
        violet: { name: "Violet", hex: 6963104 },
        ciel: { name: "Bleu ciel", hex: 5941734 },
        argent: { name: "Argent", hex: 12172998 }
      };
      START_COLORS = ["creme", "cerise", "ciel", "nacre"];
      VEHICLES = {
        vieille: { name: "Vieille citadine", model: "compact" },
        berline: { name: "Berline", model: "sedan" },
        sport: { name: "Sportive", model: "sport" },
        suv: { name: "4\xD74", model: "suv" },
        pickup: { name: "Pick-up", model: "pickup" },
        van: { name: "Fourgonnette", model: "van" },
        taxi: { name: "Taxi", model: "taxi" },
        truck: { name: "Camion", model: "truck" },
        bus: { name: "Bus", model: "bus" }
      };
      START_VEHICLES = ["vieille", "berline"];
      EGGS = [
        { id: "canard", kind: "duck", site: "hill", r: 9, name: "Le canard dor\xE9", hint: "Un g\xE9ant jaune surveille la campagne depuis une colline.", reward: { color: "or" } },
        { id: "soucoupe", kind: "ufo", site: "plains", r: 10, name: "Atterrissage discret", hint: "Quelqu\u2019un s\u2019est gar\xE9 dans un champ, mais pas en voiture.", reward: { vehicle: "sport" } },
        { id: "cercle", kind: "henge", site: "flat", r: 11, name: "Le cercle des anciens", hint: "Des pierres dress\xE9es gardent un secret que personne ne comprend.", reward: { color: "argent" } },
        { id: "aiguille", kind: "obelisk", site: "desert", r: 8, name: "L\u2019aiguille", hint: "Dans le sable, une pointe d\u2019or attrape le soleil.", reward: { color: "sable" } },
        { id: "pyramide", kind: "pyramid", site: "desert", r: 16, name: "Pyramide oubli\xE9e", hint: "Plus loin dans le d\xE9sert, un escalier de pierre vers le ciel.", reward: { vehicle: "pickup" } },
        { id: "arbredor", kind: "lonetree", site: "plains", r: 9, name: "L\u2019arbre d\u2019or", hint: "Un seul arbre, dans la plaine, a chang\xE9 de couleur.", reward: { color: "citron" } },
        { id: "canape", kind: "sofa", site: "forest", r: 7, name: "Le canap\xE9", hint: "Quelqu\u2019un a fait le salon au milieu des arbres.", reward: { color: "cerise" } },
        { id: "champignon", kind: "mushroom", site: "forest", r: 8, name: "Champignon g\xE9ant", hint: "Sous la for\xEAt, un parasol pousse plus haut que les arbres.", reward: { color: "orange" } },
        { id: "bonhomme", kind: "snowman", site: "snow", r: 7, name: "Bonhomme de neige", hint: "L\xE0 o\xF9 il fait froid, quelqu\u2019un vous attend avec une carotte.", reward: { color: "nacre" } },
        { id: "arche", kind: "arch", site: "hill", r: 9, name: "L\u2019arche de pierre", hint: "Une porte naturelle cache un coffre dans les hauteurs.", reward: { vehicle: "suv" } },
        { id: "ilot", kind: "islet", site: "lake", r: 11, name: "L\u2019\xEElot", hint: "Au milieu d\u2019un lac profond, un petit bout de terre avec un palmier.", reward: { color: "turquoise" } },
        { id: "cascade", kind: "waterfall", site: "hill", r: 11, name: "Cascade bleue", hint: "On l\u2019entend presque : un filet d\u2019eau claire tombe d\u2019une falaise.", reward: { color: "ciel" } },
        { id: "toit1", kind: "rooftop", site: "flat", r: 8, name: "Sur le toit", hint: "Un immeuble seul, et une longue rampe qui monte tout en haut.", reward: { color: "noir" } },
        { id: "toit2", kind: "rooftop2", site: "flat", r: 8, name: "Encore plus haut", hint: "Pour celui-l\xE0, il faut prendre de l\u2019\xE9lan.", reward: { vehicle: "van" } },
        { id: "panneau", kind: "billboard", site: "road", r: 14, name: "Route Infinie", hint: "Au bord d\u2019une grande route, un vieux souvenir en forme de huit couch\xE9.", reward: { color: "nuit" } },
        { id: "leviathan", kind: "leviathan", site: "lake", r: 14, name: "Le L\xE9viathan endormi", hint: "Dans l\u2019eau, quelque chose de tr\xE8s long dort. Ne le r\xE9veillez pas.", reward: { vehicle: "truck" } },
        { id: "moteur", kind: "engine", site: "road", r: 9, name: "Le moteur d\u2019or", hint: "Au bord du bitume, un monument \xE0 la m\xE9canique.", reward: { color: "or" } },
        { id: "statue", kind: "statue", site: "flat", r: 8, name: "Le conducteur inconnu", hint: "Une statue tient un volant, sans voiture.", reward: { vehicle: "taxi" } },
        { id: "theiere", kind: "teapot", site: "savanna", r: 9, name: "Th\xE9i\xE8re g\xE9ante", hint: "Sous le soleil, l\u2019heure du th\xE9 ne finit jamais.", reward: { color: "foret" } },
        { id: "fontaine", kind: "fountain", site: "forest", r: 8, name: "Fontaine secr\xE8te", hint: "Cach\xE9e dans un bois, une pi\xE8ce brille au fond du bassin.", reward: { color: "violet" } },
        { id: "phare", kind: "lighthouse", site: "beach", r: 12, name: "Le phare", hint: "Au bord de l\u2019eau, une tour ray\xE9e guide les navires.", reward: { color: "cerise" } },
        { id: "moulin", kind: "windmill", site: "plains", r: 10, name: "Le moulin", hint: "Ses ailes tournent\u2026 dans votre imagination.", reward: { color: "sable" } },
        { id: "observatoire", kind: "observatory", site: "hill", r: 11, name: "L\u2019observatoire", hint: "L\xE0-haut, on regarde les \xE9toiles. Ou peut-\xEAtre vous.", reward: { vehicle: "bus" } },
        { id: "cabane", kind: "treehouse", site: "jungle", r: 10, name: "La cabane perch\xE9e", hint: "Dans la jungle, un tr\xE8s grand arbre a un \xE9tage de plus.", reward: { color: "foret" } },
        { id: "dino", kind: "dino", site: "desert", r: 12, name: "Squelette de g\xE9ant", hint: "Des os blanchis, plus grands qu\u2019une voiture, dans le sable.", reward: { color: "nacre" } },
        { id: "totem", kind: "totem", site: "jungle", r: 7, name: "Le totem", hint: "Cinq visages empil\xE9s surveillent la jungle.", reward: { color: "turquoise" } },
        { id: "pile", kind: "carstack", site: "flat", r: 9, name: "La pile de voitures", hint: "Quelqu\u2019un a rang\xE9 ses voitures\u2026 en hauteur.", reward: { color: "orange" } },
        { id: "arc", kind: "gate", site: "road", r: 9, name: "L\u2019arc du voyageur", hint: "Une grande arche enjambe la route : passez dessous.", reward: { color: "ciel" } }
      ];
    }
  });

  // common/world/colliders.js
  function createColliders(cell) {
    const map = /* @__PURE__ */ new Map();
    const key3 = (cx, cz) => cx * 73856 + cz * 19349 + 1e7;
    const inv = 1 / cell;
    const out = { x: 0, z: 0, nx: 0, nz: 0, hit: false };
    const EMPTY2 = [];
    const get = (cx, cz) => map.get(key3(cx, cz));
    return {
      /** Enregistre la cellule (cx, cz) : { circles:[x,z,r,top,…], boxes:[x,z,hw,hd,top,…], wedges:[x,z,fx,fz,len,wid,h0,h1,…] }. */
      set(cx, cz, data) {
        map.set(key3(cx, cz), data);
      },
      remove(cx, cz) {
        map.delete(key3(cx, cz));
      },
      has: (cx, cz) => map.has(key3(cx, cz)),
      clear() {
        map.clear();
      },
      /**
       * Repousse un disque (x, z, r) hors des obstacles qui dépassent l'altitude y. Renvoie out {x, z, nx, nz, hit} :
       * position corrigée et normale du dernier contact. L'objet est réutilisé.
       */
      push(x, z, y, r) {
        out.hit = false;
        out.nx = 0;
        out.nz = 0;
        const ccx = Math.floor(x * inv), ccz = Math.floor(z * inv);
        for (let a = ccx - 1; a <= ccx + 1; a++) for (let b = ccz - 1; b <= ccz + 1; b++) {
          const d = get(a, b);
          if (!d) continue;
          const C2 = d.circles || EMPTY2;
          for (let i = 0; i < C2.length; i += 4) {
            if (y >= C2[i + 3] - 0.4) continue;
            const dx = x - C2[i], dz = z - C2[i + 1], rr = r + C2[i + 2], d2 = dx * dx + dz * dz;
            if (d2 < rr * rr) {
              const l = Math.sqrt(d2) || 1e-4;
              x = C2[i] + dx / l * rr;
              z = C2[i + 1] + dz / l * rr;
              out.nx = dx / l;
              out.nz = dz / l;
              out.hit = true;
            }
          }
          const B3 = d.boxes || EMPTY2;
          for (let i = 0; i < B3.length; i += 5) {
            if (y >= B3[i + 4] - 0.5) continue;
            const hw = B3[i + 2] + r, hd = B3[i + 3] + r, dx = x - B3[i], dz = z - B3[i + 1];
            if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
              const px = hw - Math.abs(dx), pz = hd - Math.abs(dz);
              if (px < pz) {
                x = B3[i] + Math.sign(dx || 1) * hw;
                out.nx = Math.sign(dx || 1);
                out.nz = 0;
              } else {
                z = B3[i + 1] + Math.sign(dz || 1) * hd;
                out.nx = 0;
                out.nz = Math.sign(dz || 1);
              }
              out.hit = true;
            }
          }
        }
        out.x = x;
        out.z = z;
        return out;
      },
      /** Altitude de la surface « praticable » la plus haute sous (x, z) atteignable depuis l'altitude y (toits, rampes), sinon -Infinity. */
      surface(x, z, y, base) {
        let best = -Infinity;
        const ccx = Math.floor(x * inv), ccz = Math.floor(z * inv);
        for (let a = ccx - 1; a <= ccx + 1; a++) for (let b = ccz - 1; b <= ccz + 1; b++) {
          const d = get(a, b);
          if (!d) continue;
          const B3 = d.boxes || EMPTY2;
          for (let i = 0; i < B3.length; i += 5) {
            const top = B3[i + 4];
            if (top > best && y >= top - 0.6 && Math.abs(x - B3[i]) < B3[i + 2] && Math.abs(z - B3[i + 1]) < B3[i + 3]) best = top;
          }
          const W = d.wedges || EMPTY2;
          for (let i = 0; i < W.length; i += 8) {
            const dx = x - W[i], dz = z - W[i + 1], u = dx * W[i + 2] + dz * W[i + 3], v = -dx * W[i + 3] + dz * W[i + 2];
            if (u < 0 || u > W[i + 4] || Math.abs(v) > W[i + 5] * 0.5) continue;
            const h2 = base + W[i + 6] + (W[i + 7] - W[i + 6]) * (u / W[i + 4]);
            if (h2 > best && y >= h2 - 0.9) best = h2;
          }
        }
        return best;
      }
    };
  }
  var init_colliders = __esm({
    "common/world/colliders.js"() {
    }
  });

  // common/world/noise.js
  function setWorldSeed(s) {
    SEED = Math.imul(s | 0, 40503);
  }
  function hash2(ix, iz, seed = 0) {
    let h2 = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul((seed | 0) + 2654435769 + SEED, 2246822519);
    h2 = Math.imul(h2 ^ h2 >>> 13, 1274126177);
    h2 ^= h2 >>> 16;
    return (h2 >>> 0) / 4294967296;
  }
  function noise2(x, z, seed = 0) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx2 = x - ix, fz = z - iz;
    const u = fx2 * fx2 * fx2 * (fx2 * (fx2 * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t = t + 1831565813 >>> 0;
      let r = Math.imul(t ^ t >>> 15, 1 | t);
      r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r;
      return ((r ^ r >>> 14) >>> 0) / 4294967296;
    };
  }
  var clamp5, lerp, ss4, SEED;
  var init_noise = __esm({
    "common/world/noise.js"() {
      clamp5 = (v, a, b) => v < a ? a : v > b ? b : v;
      lerp = (a, b, t) => a + (b - a) * t;
      ss4 = (a, b, x) => {
        const t = clamp5((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      SEED = 0;
    }
  });

  // common/world/relief.js
  function gh2(ix, iz) {
    let h2 = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ SEED;
    h2 = Math.imul(h2 ^ h2 >>> 13, 1274126177);
    h2 ^= h2 >>> 16;
    return (h2 >>> 0) / 4294967296;
  }
  function vn(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx2 = x - ix, fz = z - iz;
    const u = fx2 * fx2 * (3 - 2 * fx2), v = fz * fz * (3 - 2 * fz);
    const a = gh2(ix, iz), b = gh2(ix + 1, iz), c = gh2(ix, iz + 1), d = gh2(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function gfbm(x, z) {
    return (0.5 * vn(x, z) + 0.25 * vn(x * 2.03 + 11, z * 2.03 + 7) + 0.125 * vn(x * 4.1 + 3, z * 4.1 + 19) + 0.0625 * vn(x * 8.3 + 23, z * 8.3 + 5)) / 0.9375;
  }
  function mulberry322(a) {
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function biomeWeights(x, z) {
    const T5 = 0.65 * vn(x * 6e-4 + 300, z * 6e-4 + 120) + 0.35 * vn(x * 13e-4 + 50, z * 13e-4 + 70);
    const M = 0.65 * vn(x * 6e-4 + 900, z * 6e-4 + 40) + 0.35 * vn(x * 13e-4 + 400, z * 13e-4 + 20);
    const cold = 1 - ss5(0.29, 0.45, T5), hot = ss5(0.55, 0.71, T5), tmp = 1 - cold - hot;
    const dry = 1 - ss5(0.33, 0.49, M), wet = ss5(0.51, 0.67, M), mid = 1 - dry - wet;
    BW[B_TUNDRA] = cold * dry;
    BW[B_TAIGA] = cold * (1 - dry);
    BW[B_PLAINS] = tmp * (dry + mid * 0.35);
    BW[B_FOREST] = tmp * (mid * 0.65 + wet);
    BW[B_JUNGLE] = hot * wet;
    BW[B_SAVANNA] = hot * mid;
    const wd = hot * dry, bm = ss5(0.5, 0.75, vn(x * 9e-4 + 40, z * 9e-4 + 80));
    BW[B_BADLANDS] = wd * bm;
    BW[B_DESERT] = wd * (1 - bm);
    const swN = ss5(0.77, 0.85, vn(x * 11e-4 + 500, z * 11e-4 + 300)), bN = ss5(0.72, 0.8, vn(x * 1e-3 + 700, z * 1e-3 + 900));
    BW[B_SWAMP] = 0;
    BW[B_BIRCH] = 0;
    const pf0 = BW[B_PLAINS] + BW[B_FOREST];
    if (swN > 0 && pf0 > 1e-4) {
      const sw = pf0 * swN, f = 1 - sw / pf0;
      BW[B_SWAMP] = sw;
      BW[B_PLAINS] *= f;
      BW[B_FOREST] *= f;
    }
    const pf = BW[B_PLAINS] + BW[B_FOREST];
    if (bN > 0 && pf > 1e-4) {
      const ch = pf * bN, f = 1 - ch / pf;
      BW[B_BIRCH] = ch;
      BW[B_PLAINS] *= f;
      BW[B_FOREST] *= f;
    }
    return BW;
  }
  function dominant() {
    let b = 0;
    for (let i = 1; i < 10; i++) if (BW[i] > BW[b]) b = i;
    return b;
  }
  function roulette(u) {
    let acc = 0;
    for (let i = 0; i < 10; i++) {
      acc += BW[i];
      if (u < acc) return i;
    }
    return dominant();
  }
  function reliefHeight(x, z) {
    const n = gfbm(x * 35e-4, z * 35e-4), m = vn(x * 7e-4 + 100, z * 7e-4 + 50);
    let t = (n - 0.5) * 80;
    t += mountainRise(x, z);
    biomeWeights(x, z);
    const wd = BW[B_DESERT], wb = BW[B_BADLANDS], wsw = BW[B_SWAMP];
    if (wsw > 1e-3) t += (0.6 - LIFT + (vn(x * 0.018 + 31, z * 0.018 + 77) - 0.5) * 10 + (vn(x * 0.06, z * 0.06) - 0.5) * 1.2 - t) * wsw * 0.9;
    if (wd > 1e-3) t += ((vn(x * 0.012 + 5, z * 0.012 + 9) - 0.5) * 16 + (vn(x * 0.03, z * 0.03) - 0.5) * 3) * wd;
    if (wb > 1e-3) {
      const s = t / 7, f = Math.floor(s), fr = s - f;
      t += ((f + ss5(0.3, 0.7, fr)) * 7 - t) * wb * 0.85;
    }
    return t + LIFT;
  }
  function mountainRise(x, z) {
    return Math.pow(Math.max(0, vn(x * 7e-4 + 100, z * 7e-4 + 50) - 0.5) * 2, 1.5) * 300;
  }
  function baseHeight(x, z) {
    return (gfbm(x * 35e-4, z * 35e-4) - 0.5) * 80 + LIFT;
  }
  function mountainMass(x, z) {
    return ss5(0.47, 0.56, vn(x * 7e-4 + 100, z * 7e-4 + 50));
  }
  var LIFT, clamp6, ss5, mixv, B_TUNDRA, B_TAIGA, B_PLAINS, B_FOREST, B_JUNGLE, B_SAVANNA, B_DESERT, B_BADLANDS, B_SWAMP, B_BIRCH, BW;
  var init_relief = __esm({
    "common/world/relief.js"() {
      init_noise();
      LIFT = 13;
      clamp6 = (v, a, b) => Math.max(a, Math.min(b, v));
      ss5 = (a, b, x) => {
        const t = clamp6((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      mixv = (a, b, t) => a + (b - a) * t;
      B_TUNDRA = 0;
      B_TAIGA = 1;
      B_PLAINS = 2;
      B_FOREST = 3;
      B_JUNGLE = 4;
      B_SAVANNA = 5;
      B_DESERT = 6;
      B_BADLANDS = 7;
      B_SWAMP = 8;
      B_BIRCH = 9;
      BW = new Float32Array(10);
    }
  });

  // common/world/shape.js
  function smoothHeight(x, z) {
    return Math.max(1.4, baseHeight(x, z) * 0.85 + 1.5) + mountainRise(x, z);
  }
  function roadAllowed() {
    return 1;
  }
  function flatLand(x, z) {
    return (1 - mountainMass(x, z)) * ss5(3, 8, baseHeight(x, z));
  }
  function biomeAt(x, z, h2) {
    if (h2 < SEA - 0.2) return "ocean";
    biomeWeights(x, z);
    if (h2 < SEA + 2.5 && dominant() !== B_SWAMP) return "beach";
    if (h2 > snowLine() + 6) return "snow";
    return NAME[dominant()];
  }
  var SEA, BIOME_FR, NAME, naturalHeight, snowLine;
  var init_shape = __esm({
    "common/world/shape.js"() {
      init_relief();
      SEA = 0;
      BIOME_FR = { ocean: "Lac", beach: "Plage", plains: "Plaine", forest: "For\xEAt", birch: "Bois de bouleaux", taiga: "Ta\xEFga", desert: "D\xE9sert", savanna: "Savane", jungle: "Jungle", snow: "Neige", badlands: "Badlands", swamp: "Marais" };
      NAME = [];
      NAME[B_TUNDRA] = "snow";
      NAME[B_TAIGA] = "taiga";
      NAME[B_PLAINS] = "plains";
      NAME[B_FOREST] = "forest";
      NAME[B_JUNGLE] = "jungle";
      NAME[B_SAVANNA] = "savanna";
      NAME[B_DESERT] = "desert";
      NAME[B_BADLANDS] = "badlands";
      NAME[B_SWAMP] = "swamp";
      NAME[B_BIRCH] = "birch";
      naturalHeight = reliefHeight;
      snowLine = () => mixv(96, 26, BW[B_TUNDRA] + BW[B_TAIGA]) + LIFT;
    }
  });

  // common/world/roads.js
  function readHwyHalf() {
    try {
      const q = typeof location !== "undefined" && new URLSearchParams(location.search).get("routeW");
      const v = parseFloat(q || "");
      if (v >= 3.2 && v <= 8) return v;
    } catch (e) {
    }
    return HWY_HALF_DEFAULT;
  }
  function envelope(t) {
    const f = t / S, d = Math.abs(f - Math.round(f)) * S;
    return ss4(70, 260, d);
  }
  function roadX(i, z) {
    return i * S + WARP * Math.sin(z * FREQ + i * 2.1) * envelope(z);
  }
  function roadZ(j, x) {
    return j * S + WARP * Math.sin(x * FREQ + j * 1.7 + 4) * envelope(x);
  }
  function nearestRoad(x, z) {
    _r.d = Infinity;
    const i0 = Math.round(x / S);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      const d = Math.abs(x - roadX(i, z));
      if (d < _r.d) {
        _r.d = d;
        _r.idx = i;
        _r.vertical = true;
      }
    }
    const j0 = Math.round(z / S);
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const d = Math.abs(z - roadZ(j, x));
      if (d < _r.d) {
        _r.d = d;
        _r.idx = j;
        _r.vertical = false;
      }
    }
    _r.hwy = isHwy(_r.idx);
    _r.half = halfWidth(_r.idx);
    return _r;
  }
  function roadTangent(vertical2, idx, t, out) {
    if (vertical2) {
      const dx = roadX(idx, t + 1) - roadX(idx, t - 1);
      const l = Math.hypot(dx, 2);
      out.x = dx / l;
      out.z = 2 / l;
    } else {
      const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1);
      const l = Math.hypot(dz, 2);
      out.x = 2 / l;
      out.z = dz / l;
    }
    return out;
  }
  function roadHeight(x, z) {
    return smoothHeight(x, z);
  }
  function settlementAt(i, j) {
    const k = i * 100003 + j;
    if (cache2.has(k)) return cache2.get(k);
    let s = null;
    const x = i * S, z = j * S;
    const h0 = hash2(i, j, 77);
    if (flatLand(x, z) > 0.98 && smoothHeight(x, z) < 60) {
      const both = isHwy(i) && isHwy(j);
      if (both && h0 < 0.35 && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => flatLand(x + a * 330, z + b * 330) > 0.6)) s = { kind: "city", x, z, r0: 470, r1: 560, size: 2, seed: Math.floor(h0 * 1e6) };
      else if (h0 < 0.7) s = { kind: "village", x, z, r0: 60, r1: 110, size: 1, seed: Math.floor(h0 * 1e6) };
      if (s) s.h = Math.max(1.8, smoothHeight(x, z));
    }
    cache2.set(k, s);
    return s;
  }
  function settlementNear(x, z) {
    const i = Math.round(x / S), j = Math.round(z / S);
    let best = null, bd = 1e9;
    const s = settlementAt(i, j);
    if (s) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.r1) {
        best = s;
        bd = d / s.r1;
      }
    }
    if (!best || best.kind !== "city") {
      const fx2 = Math.abs(x - i * S), fz = Math.abs(z - j * S);
      if (fx2 > 200 || fz > 200) {
        for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
          if (!a && !c) continue;
          const n = settlementAt(i + a, j + c);
          if (n && n.kind === "city") {
            const d = Math.hypot(x - n.x, z - n.z);
            if (d < n.r1 && d / n.r1 < bd) {
              best = n;
              bd = d / n.r1;
            }
          }
        }
      }
    }
    return best;
  }
  function settlementWeight(x, z, s) {
    return 1 - ss4(s.r0, s.r1, Math.hypot(x - s.x, z - s.z));
  }
  function roadFeatures(cx, cz, cell) {
    const key3 = cx * 70001 + cz + cell * 13;
    let f = featCache.get(key3);
    if (f) return f;
    f = { ramps: [], pads: [] };
    featCache.set(key3, f);
    if (featCache.size > 400) featCache.delete(featCache.keys().next().value);
    const x0 = cx * cell, z0 = cz * cell, x1 = x0 + cell, z1 = z0 + cell;
    const t = { x: 0, z: 0 };
    for (let i = Math.floor((x0 - WARP) / S); i <= Math.ceil((x1 + WARP) / S); i++) {
      if (!isHwy(i)) continue;
      for (let k = Math.floor(z0 / SEG) - 1; k <= Math.ceil(z1 / SEG); k++) {
        if (hash2(i, k, 301) > 0.3) continue;
        const zc = (k + 0.25 + 0.5 * hash2(i, k, 302)) * SEG;
        if (zc < z0 || zc >= z1) continue;
        addRamp(f, roadX(i, zc), zc, true, i, zc, x0, x1, z0, z1, t, hash2(i, k, 303));
      }
    }
    for (let j = Math.floor((z0 - WARP) / S); j <= Math.ceil((z1 + WARP) / S); j++) {
      if (!isHwy(j)) continue;
      for (let k = Math.floor(x0 / SEG) - 1; k <= Math.ceil(x1 / SEG); k++) {
        if (hash2(j, k, 311) > 0.3) continue;
        const xc = (k + 0.25 + 0.5 * hash2(j, k, 312)) * SEG;
        if (xc < x0 || xc >= x1) continue;
        addRamp(f, xc, roadZ(j, xc), false, j, xc, x0, x1, z0, z1, t, hash2(j, k, 313));
      }
    }
    return f;
  }
  function addRamp(f, x, z, vertical2, idx, tc2, x0, x1, z0, z1, t, hr) {
    if (x < x0 || x >= x1 || z < z0 || z >= z1) return;
    if (flatLand(x, z) < 0.97) return;
    if (settlementNear(x, z) || settlementNear(x + (vertical2 ? 0 : 70), z + (vertical2 ? 70 : 0)) || settlementNear(x - (vertical2 ? 0 : 70), z - (vertical2 ? 70 : 0))) return;
    roadTangent(vertical2, idx, tc2, t);
    const yaw = Math.atan2(-t.x, -t.z);
    f.ramps.push({ x, z, yaw, len: 14, gap: 15, wid: 7.4, rise: 2.1 + hr * 0.9 });
    for (const s of [-1, 1]) {
      const o = s * (14 + 15 / 2 + 14 + 14);
      f.pads.push({ x: x + t.x * o, z: z + t.z * o, yaw, dir: -s });
    }
  }
  var S, WARP, HWY_HALF_DEFAULT, HWY_HALF, LANE_HALF, FREQ, isHwy, halfWidth, _r, cache2, SEG, featCache;
  var init_roads = __esm({
    "common/world/roads.js"() {
      init_noise();
      init_shape();
      S = 700;
      WARP = 46;
      HWY_HALF_DEFAULT = 5.2;
      HWY_HALF = readHwyHalf();
      LANE_HALF = 3.3;
      FREQ = 34e-4;
      isHwy = (idx) => (idx & 1) === 0;
      halfWidth = (idx) => isHwy(idx) ? HWY_HALF : LANE_HALF;
      _r = { d: Infinity, half: 0, hwy: false, vertical: true, idx: 0 };
      cache2 = /* @__PURE__ */ new Map();
      SEG = 260;
      featCache = /* @__PURE__ */ new Map();
    }
  });

  // common/world/builder.js
  function lin(hex3) {
    const f = (v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return [f(hex3 >> 16 & 255), f(hex3 >> 8 & 255), f(hex3 & 255)];
  }
  function template(fn) {
    const b = new MeshBuilder(256);
    fn(b);
    return { n: b.n, pos: b.pos.slice(0, b.n * 3), nor: b.nor.slice(0, b.n * 3), col: b.col.slice(0, b.n * 3) };
  }
  function box(b, x, y, z, w, h2, d, c, yaw = 0, top = null) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), hw = w / 2, hd = d / 2;
    const R5 = (lx, lz, ly) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const a = R5(-hw, hd, 0), bb = R5(hw, hd, 0), cc = R5(hw, -hd, 0), dd = R5(-hw, -hd, 0);
    const e = R5(-hw, hd, h2), f = R5(hw, hd, h2), g = R5(hw, -hd, h2), hh = R5(-hw, -hd, h2);
    b.quad(a, bb, f, e, shade(c, 0.9));
    b.quad(bb, cc, g, f, shade(c, 0.78));
    b.quad(cc, dd, hh, g, shade(c, 0.9));
    b.quad(dd, a, e, hh, shade(c, 0.78));
    b.quad(e, f, g, hh, top || c);
  }
  function cyl(b, x, y, z, rb, rt, h2, seg, c, yaw = 0, cTop = null) {
    for (let i = 0; i < seg; i++) {
      const a0 = yaw + i / seg * 6.2832, a1 = yaw + (i + 1) / seg * 6.2832;
      const x0 = Math.cos(a0), z0 = Math.sin(a0), x1 = Math.cos(a1), z1 = Math.sin(a1);
      const col = i & 1 ? c : shade(c, 0.9);
      const ax = x + x0 * rb, az = z + z0 * rb, bx = x + x1 * rb, bz = z + z1 * rb;
      const cx = x + x1 * rt, cz = z + z1 * rt, dx = x + x0 * rt, dz = z + z0 * rt;
      b.tri(ax, y, az, cx, y + h2, cz, bx, y, bz, cTop && rt === 0 ? cTop : col);
      if (rt > 0) b.tri(ax, y, az, dx, y + h2, dz, cx, y + h2, cz, col);
    }
  }
  function blob(b, x, y, z, rx, ry, rz, c, seed = 0, jitter = 0.18) {
    const V3 = IV.map((v, i) => {
      const j = 1 + ((Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453 % 1 + 1) % 1 - 0.5) * 2 * jitter;
      return [x + v[0] * rx * j, y + v[1] * ry * j, z + v[2] * rz * j];
    });
    IF.forEach((f, k) => {
      const up = (V3[f[0]][1] + V3[f[1]][1] + V3[f[2]][1]) / 3 - y;
      const col = shade(c, 0.82 + 0.3 * Math.max(0, Math.min(1, up / (ry || 1) + 0.5)) + k % 3 * 0.02);
      b.tri(V3[f[0]][0], V3[f[0]][1], V3[f[0]][2], V3[f[1]][0], V3[f[1]][1], V3[f[1]][2], V3[f[2]][0], V3[f[2]][1], V3[f[2]][2], col);
    });
  }
  function gable(b, x, y, z, w, d, h2, c, yaw = 0, overhang = 0.4) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), hw = w / 2 + overhang, hd = d / 2 + overhang;
    const R5 = (lx, lz, ly) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const a = R5(-hw, hd, 0), bb = R5(hw, hd, 0), cc = R5(hw, -hd, 0), dd = R5(-hw, -hd, 0), r1 = R5(-hw, 0, h2), r2 = R5(hw, 0, h2);
    b.quad(a, bb, r2, r1, shade(c, 1.05));
    b.quad(cc, dd, r1, r2, shade(c, 0.8));
    b.tri(...bb, ...cc, ...r2, shade(c, 0.7));
    b.tri(...dd, ...a, ...r1, shade(c, 0.7));
  }
  function wedge(b, ox, oz, fx2, fz, u0, len, wid, y0, h0, h1) {
    const rx = -fz, rz = fx2, hw = wid / 2;
    const P3 = (u, v, h2) => [ox + fx2 * u + rx * v, y0 + h2, oz + fz * u + rz * v];
    const in_ = P3(u0 + len / 2, 0, (h0 + h1) / 4 - 0.05);
    const seg = 4;
    for (let s = 0; s < seg; s++) {
      const ua = u0 + len * s / seg, ub = u0 + len * (s + 1) / seg, ha = h0 + (h1 - h0) * s / seg, hb = h0 + (h1 - h0) * (s + 1) / seg;
      b.quadOut(P3(ua, -hw, ha + 0.02), P3(ua, hw, ha + 0.02), P3(ub, hw, hb + 0.02), P3(ub, -hw, hb + 0.02), s & 1 ? WEDGE_D : WEDGE_Y, in_);
    }
    b.quadOut(P3(u0, -hw, 0), P3(u0 + len, -hw, 0), P3(u0 + len, -hw, h1), P3(u0, -hw, h0), WEDGE_S, in_);
    b.quadOut(P3(u0, hw, 0), P3(u0 + len, hw, 0), P3(u0 + len, hw, h1), P3(u0, hw, h0), WEDGE_S, in_);
    if (h1 > h0) b.quadOut(P3(u0 + len, -hw, 0), P3(u0 + len, hw, 0), P3(u0 + len, hw, h1), P3(u0 + len, -hw, h1), shade(WEDGE_S, 0.8), in_);
    else b.quadOut(P3(u0, -hw, 0), P3(u0, hw, 0), P3(u0, hw, h0), P3(u0, -hw, h0), shade(WEDGE_S, 0.8), in_);
  }
  var mix, shade, MeshBuilder, T, IV, IF, WEDGE_Y, WEDGE_D, WEDGE_S;
  var init_builder = __esm({
    "common/world/builder.js"() {
      mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      shade = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
      MeshBuilder = class {
        constructor(cap = 2048) {
          this.n = 0;
          this.pos = new Float32Array(cap * 3);
          this.nor = new Float32Array(cap * 3);
          this.col = new Float32Array(cap * 3);
        }
        grow(extra) {
          if ((this.n + extra) * 3 <= this.pos.length) return;
          const cap = Math.max(this.pos.length * 2, (this.n + extra) * 3);
          for (const k of ["pos", "nor", "col"]) {
            const a = new Float32Array(cap);
            a.set(this[k].subarray(0, this.n * 3));
            this[k] = a;
          }
        }
        /** Triangle (sens trigonométrique vu de face) à normale plate. c = [r,g,b]. */
        tri(ax, ay, az, bx, by, bz, cx, cy, cz, c) {
          const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const l = Math.hypot(nx, ny, nz) || 1;
          nx /= l;
          ny /= l;
          nz /= l;
          this.tris(ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz, nx, ny, nz, nx, ny, nz, c, c, c);
        }
        /** Triangle à normales fournies et couleurs par sommet (relief lisse). */
        tris(ax, ay, az, bx, by, bz, cx, cy, cz, n1x, n1y, n1z, n2x, n2y, n2z, n3x, n3y, n3z, c1, c2, c3) {
          this.grow(3);
          const p = this.pos, n = this.nor, c = this.col;
          let i = this.n * 3;
          p[i] = ax;
          p[i + 1] = ay;
          p[i + 2] = az;
          n[i] = n1x;
          n[i + 1] = n1y;
          n[i + 2] = n1z;
          c[i] = c1[0];
          c[i + 1] = c1[1];
          c[i + 2] = c1[2];
          i += 3;
          p[i] = bx;
          p[i + 1] = by;
          p[i + 2] = bz;
          n[i] = n2x;
          n[i + 1] = n2y;
          n[i + 2] = n2z;
          c[i] = c2[0];
          c[i + 1] = c2[1];
          c[i + 2] = c2[2];
          i += 3;
          p[i] = cx;
          p[i + 1] = cy;
          p[i + 2] = cz;
          n[i] = n3x;
          n[i + 1] = n3y;
          n[i + 2] = n3z;
          c[i] = c3[0];
          c[i + 1] = c3[1];
          c[i + 2] = c3[2];
          this.n += 3;
        }
        /** Quadrilatère a-b-c-d (sens trigonométrique vu de face). */
        quad(a, b, c, d, col) {
          this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col);
          this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], col);
        }
        /** Ajoute un modèle précalculé (voir template()) : position, rotation yaw, échelle, teinte multiplicative. */
        add(t, x, y, z, yaw = 0, sx = 1, sy = sx, tint2 = null) {
          this.grow(t.n);
          const cs = Math.cos(yaw), sn = Math.sin(yaw);
          const P3 = this.pos, N2 = this.nor, C2 = this.col, tp = t.pos, tn = t.nor, tc2 = t.col;
          const tr = tint2 ? tint2[0] : 1, tg = tint2 ? tint2[1] : 1, tb = tint2 ? tint2[2] : 1;
          let o = this.n * 3;
          for (let i = 0, e = t.n * 3; i < e; i += 3, o += 3) {
            const px = tp[i] * sx, py = tp[i + 1] * sy, pz = tp[i + 2] * sx;
            P3[o] = px * cs + pz * sn + x;
            P3[o + 1] = py + y;
            P3[o + 2] = -px * sn + pz * cs + z;
            N2[o] = tn[i] * cs + tn[i + 2] * sn;
            N2[o + 1] = tn[i + 1];
            N2[o + 2] = -tn[i] * sn + tn[i + 2] * cs;
            C2[o] = tc2[i] * tr;
            C2[o + 1] = tc2[i + 1] * tg;
            C2[o + 2] = tc2[i + 2] * tb;
          }
          this.n += t.n;
        }
        /** Ajoute à la suite tous les triangles d'un autre constructeur. */
        append(o) {
          this.grow(o.n);
          const at = this.n * 3, end = o.n * 3;
          this.pos.set(o.pos.subarray(0, end), at);
          this.nor.set(o.nor.subarray(0, end), at);
          this.col.set(o.col.subarray(0, end), at);
          this.n += o.n;
        }
        /** Comme tri() mais le sens est corrigé pour que la face regarde à l'opposé du point `inside` (formes fermées). */
        triOut(a, b, c, col, inside) {
          const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const out = nx * (a[0] - inside[0]) + ny * (a[1] - inside[1]) + nz * (a[2] - inside[2]) >= 0;
          if (out) this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col);
          else this.tri(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2], col);
        }
        quadOut(a, b, c, d, col, inside) {
          this.triOut(a, b, c, col, inside);
          this.triOut(a, c, d, col, inside);
        }
        get tris3() {
          return this.n / 3;
        }
        /** Géométrie Three : positions flottantes, normales en octets, couleurs en 16 bits (assez fin pour les tons sombres). */
        build(THREE2) {
          const n = this.n, g = new THREE2.BufferGeometry();
          const nor = new Int8Array(n * 3), col = new Uint16Array(n * 3);
          for (let i = 0; i < n * 3; i++) {
            nor[i] = Math.round(this.nor[i] * 127);
            const v = this.col[i];
            col[i] = v <= 0 ? 0 : v >= 1 ? 65535 : v * 65535 | 0;
          }
          g.setAttribute("position", new THREE2.BufferAttribute(this.pos.slice(0, n * 3), 3));
          g.setAttribute("normal", new THREE2.BufferAttribute(nor, 3, true));
          g.setAttribute("color", new THREE2.BufferAttribute(col, 3, true));
          g.computeBoundingSphere();
          g.computeBoundingBox();
          return g;
        }
      };
      T = (1 + Math.sqrt(5)) / 2;
      IV = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map((v) => {
        const l = Math.hypot(v[0], v[1], v[2]);
        return [v[0] / l, v[1] / l, v[2] / l];
      });
      IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      WEDGE_Y = lin(15316270);
      WEDGE_D = lin(2763308);
      WEDGE_S = lin(7829370);
    }
  });

  // common/world/terrain.js
  function heightAt(x, z) {
    let h2 = naturalHeight(x, z);
    let iV = Math.round(x / S), dV = Infinity, cxV = 0;
    for (let i = iV - 1; i <= iV + 1; i++) {
      const c = roadX(i, z), d = Math.abs(x - c);
      if (d < dV) {
        dV = d;
        iV = i;
        cxV = c;
      }
    }
    let jH = Math.round(z / S), dH = Infinity, czH = 0;
    for (let j = jH - 1; j <= jH + 1; j++) {
      const c = roadZ(j, x), d = Math.abs(z - c);
      if (d < dH) {
        dH = d;
        jH = j;
        czH = c;
      }
    }
    const hwV = halfWidth(iV), hwH = halfWidth(jH);
    let kV = 0, kH = 0, hV = 0, hH = 0;
    if (dV < hwV + 2 + TALUS_MAX) {
      hV = roadHeight(cxV, z);
      kV = (1 - ss4(hwV + 2, hwV + 2 + talus(hV - h2), dV)) * ss4(0.5, 0.95, roadAllowed(cxV, z));
    }
    if (dH < hwH + 2 + TALUS_MAX) {
      hH = roadHeight(x, czH);
      kH = (1 - ss4(hwH + 2, hwH + 2 + talus(hH - h2), dH)) * ss4(0.5, 0.95, roadAllowed(x, czH));
    }
    if (kV > 0 || kH > 0) {
      const jx = iV * S, jz = jH * S;
      const pV = 1 - ss4(9, 40, Math.abs(z - jz)), pH = 1 - ss4(9, 40, Math.abs(x - jx));
      if (kV > 0 && pV > 0 || kH > 0 && pH > 0) {
        const hJ = roadHeight(jx, jz);
        if (kV > 0 && pV > 0) hV = lerp(hV, hJ, pV);
        if (kH > 0 && pH > 0) hH = lerp(hH, hJ, pH);
      }
      const t = kV > 0 && kH > 0 ? (kV * hV + kH * hH) / (kV + kH) : kV > 0 ? hV : hH;
      h2 = lerp(h2, t, 1 - (1 - kV) * (1 - kH));
    }
    const s = settlementNear(x, z);
    if (s) h2 = lerp(h2, s.h, settlementWeight(x, z, s));
    return h2;
  }
  function biomeOf(x, z, h2 = heightAt(x, z)) {
    const s = settlementNear(x, z);
    if (s && settlementWeight(x, z, s) > 0.6 && h2 > SEA + 0.5) return "plains";
    return biomeAt(x, z, h2);
  }
  function groundColor(x, z, h2, ny, out) {
    biomeWeights(x, z);
    const hg = h2 - LIFT, slope = Math.sqrt(Math.max(0, 1 - ny * ny)) / Math.max(0.2, ny);
    const dn = vn(x * 0.06, z * 0.06), big = vn(x * 0.012 + 77, z * 0.012 + 13), mid = vn(x * 0.03 + 5, z * 0.03 + 3);
    const sh = 0.78 + dn * 0.28 + big * 0.22;
    let r = 0, g = 0, b = 0, w;
    w = BW[B_TUNDRA];
    if (w > 0) {
      const pt = ss5(0.62, 0.8, big);
      r += w * (0.9 - 0.25 * pt);
      g += w * (0.93 - 0.22 * pt);
      b += w * (0.96 - 0.18 * pt);
    }
    w = BW[B_TAIGA];
    if (w > 0) {
      const ps = ss5(0.4, 0.6, mid);
      r += w * mixv(0.14 * sh, 0.88, ps);
      g += w * mixv(0.27 * sh, 0.92, ps);
      b += w * mixv(0.18 * sh, 0.94, ps);
    }
    w = BW[B_PLAINS];
    if (w > 0) {
      const l = ss5(0.45, 0.7, big);
      r += w * mixv(0.3, 0.42, l) * sh;
      g += w * mixv(0.56, 0.64, l) * sh;
      b += w * mixv(0.18, 0.2, l) * sh;
    }
    w = BW[B_FOREST];
    if (w > 0) {
      r += w * 0.15 * sh;
      g += w * 0.38 * sh;
      b += w * 0.14 * sh;
    }
    w = BW[B_JUNGLE];
    if (w > 0) {
      r += w * 0.08 * sh;
      g += w * 0.46 * sh;
      b += w * 0.1 * sh;
    }
    w = BW[B_SAVANNA];
    if (w > 0) {
      const p = ss5(0.4, 0.65, mid);
      r += w * mixv(0.66, 0.5, p) * sh;
      g += w * mixv(0.57, 0.42, p) * sh;
      b += w * mixv(0.22, 0.18, p) * sh;
    }
    w = BW[B_DESERT];
    if (w > 0) {
      const rp = 0.9 + 0.2 * dn;
      r += w * 0.83 * rp;
      g += w * 0.72 * rp;
      b += w * 0.47 * rp;
    }
    w = BW[B_BADLANDS];
    if (w > 0) {
      const band = 0.5 + 0.5 * Math.sin(hg * 1.1 + big * 3), band2 = 0.5 + 0.5 * Math.sin(hg * 0.37 + 1.3);
      const cr = mixv(0.72, 0.88, band), cg = mixv(0.36, 0.64, band), cb = mixv(0.2, 0.38, band);
      r += w * mixv(cr, 0.6, band2 * 0.5);
      g += w * mixv(cg, 0.28, band2 * 0.5);
      b += w * mixv(cb, 0.22, band2 * 0.5);
    }
    w = BW[B_SWAMP];
    if (w > 0) {
      r += w * (0.16 + 0.05 * dn) * sh;
      g += w * (0.27 + 0.05 * dn) * sh;
      b += w * 0.13 * sh;
    }
    w = BW[B_BIRCH];
    if (w > 0) {
      r += w * 0.33 * sh;
      g += w * 0.58 * sh;
      b += w * 0.17 * sh;
    }
    const sand = (1 - ss5(-12, -7, hg)) * (1 - 0.85 * Math.min(1, BW[B_SWAMP] * 1.2)), sk = 0.85 + dn * 0.2;
    r = mixv(r, 0.78 * sk, sand);
    g = mixv(g, 0.7 * sk, sand);
    b = mixv(b, 0.5 * sk, sand);
    const hotW = BW[B_DESERT] + BW[B_BADLANDS] + BW[B_SAVANNA];
    const rock = Math.max(ss5(48, 80, hg), ss5(0.6, 1.6, slope)), rk = 0.8 + dn * 0.35;
    r = mixv(r, mixv(0.43, 0.6, hotW) * rk, rock);
    g = mixv(g, mixv(0.42, 0.45, hotW) * rk, rock);
    b = mixv(b, mixv(0.43, 0.35, hotW) * rk, rock);
    const ss0 = snowLine() - LIFT, snow = ss5(ss0, ss0 + 14, hg) * (1 - ss5(0.8, 1.8, slope) * 0.6);
    r = mixv(r, 0.93, snow);
    g = mixv(g, 0.95, snow);
    b = mixv(b, 0.98, snow);
    out[0] = Math.pow(r, 2.2);
    out[1] = Math.pow(g, 2.2);
    out[2] = Math.pow(b, 2.2);
    const rr = nearestRoad(x, z);
    if (rr.d < rr.half + 3.5) {
      const k = 1 - ss4(rr.half, rr.half + 3.5, rr.d);
      const a = mix(out, P.verge, k * 0.8 * roadAllowed(x, z));
      out[0] = a[0];
      out[1] = a[1];
      out[2] = a[2];
    }
    const s = settlementNear(x, z);
    if (s) {
      const w2 = s.kind === "city" ? 1 - ss4(0, 30, Math.max(Math.abs(x - s.x) - 345, Math.abs(z - s.z) - 357)) : ss4(s.r0, s.r0 - 30, Math.hypot(x - s.x, z - s.z)) * 0.5;
      const a = mix(out, P.concrete, w2);
      out[0] = a[0];
      out[1] = a[1];
      out[2] = a[2];
    }
    return out;
  }
  var TALUS_MAX, talus, P;
  var init_terrain = __esm({
    "common/world/terrain.js"() {
      init_noise();
      init_shape();
      init_roads();
      init_builder();
      init_relief();
      init_shape();
      TALUS_MAX = 80;
      talus = (dh) => Math.min(TALUS_MAX, Math.max(26, 2.3 * Math.abs(dh)));
      P = { concrete: lin(9277588), verge: lin(7301709) };
    }
  });

  // common/world/models/catalog.js
  var TILE, R, B, N, MODELS, HOUSES;
  var init_catalog = __esm({
    "common/world/models/catalog.js"() {
      TILE = 10;
      R = (n, s = TILE) => ["roads", n, s];
      B = (n, s = TILE) => ["buildings", n, s];
      N = (n, s) => ["nature", n, s];
      MODELS = {
        // routes
        straight: R("road-straight"),
        crossroad: R("road-crossroad"),
        bend: R("road-bend"),
        tee: R("road-intersection"),
        crossing: R("road-crossing"),
        endcap: R("road-end"),
        lamp: R("light-square"),
        lampDouble: R("light-square-double"),
        trafficLight: R("traffic-light"),
        stopSign: R("road-sign-stop"),
        streetSign: R("road-sign-street"),
        pole: R("electricity-pole-single"),
        // maisons et jardins
        house_a: B("building-type-a"),
        house_b: B("building-type-b"),
        house_c: B("building-type-c"),
        house_d: B("building-type-d"),
        house_e: B("building-type-e"),
        house_f: B("building-type-f"),
        house_g: B("building-type-g"),
        house_h: B("building-type-h"),
        house_i: B("building-type-i"),
        house_j: B("building-type-j"),
        house_k: B("building-type-k"),
        house_l: B("building-type-l"),
        house_m: B("building-type-m"),
        house_n: B("building-type-n"),
        house_o: B("building-type-o"),
        house_p: B("building-type-p"),
        house_q: B("building-type-q"),
        house_r: B("building-type-r"),
        house_s: B("building-type-s"),
        house_t: B("building-type-t"),
        house_u: B("building-type-u"),
        fence: B("fence"),
        fenceLow: B("fence-low"),
        planter: B("planter"),
        driveway: B("driveway-short"),
        path: B("path-short"),
        gardenTree: B("tree-large"),
        gardenTreeSmall: B("tree-small"),
        // nature
        oak: N("tree_oak", 5),
        oakDark: N("tree_oak_dark", 5),
        fall: N("tree_oak_fall", 5),
        tree: N("tree_default", 5),
        treeDark: N("tree_default_dark", 5),
        treeTall: N("tree_tall", 5),
        treeFat: N("tree_fat", 5),
        treeThin: N("tree_thin", 5),
        simple: N("tree_simple", 5),
        pineA: N("tree_pineTallA", 5),
        pineB: N("tree_pineTallB", 5),
        pineC: N("tree_pineTallC", 5),
        pineRound: N("tree_pineRoundA", 5),
        pineRoundB: N("tree_pineRoundC", 5),
        pineSmall: N("tree_pineSmallA", 5),
        palm: N("tree_palm", 5),
        palmTall: N("tree_palmTall", 5),
        plateau: N("tree_plateau", 5),
        bush: N("plant_bush", 5),
        bushLarge: N("plant_bushLarge", 5),
        bushSmall: N("plant_bushSmall", 5),
        bushDetailed: N("plant_bushDetailed", 5),
        rockL_a: N("rock_largeA", 5),
        rockL_b: N("rock_largeB", 5),
        rockL_c: N("rock_largeC", 5),
        rockT_a: N("rock_tallA", 5),
        rockT_b: N("rock_tallB", 5),
        rockS_a: N("rock_smallA", 5),
        rockS_b: N("rock_smallB", 5),
        stoneL: N("stone_largeA", 5),
        stoneS: N("stone_smallA", 5),
        cactus: N("cactus_tall", 5),
        cactusShort: N("cactus_short", 5),
        grass: N("grass_large", 4),
        flowerR: N("flower_redA", 3),
        flowerY: N("flower_yellowA", 3),
        flowerP: N("flower_purpleA", 3),
        // bibliothèque de Noé (Quaternius, CC0) : arbres, cactus, palmiers, buissons, rochers ; clé « lib_<espèce>_<n> »
        lib_oak_0: ["bib-arbres-stylises", "Tree_1", 1.3],
        lib_oak_1: ["bib-arbres-stylises", "Tree_10", 1.6],
        lib_oak_2: ["bib-nature-simple", "Tree3", 1.7],
        lib_birch_0: ["bib-arbres-stylises", "Birch_2", 1],
        lib_birch_1: ["bib-arbres-stylises", "Birch_9", 1],
        lib_birch_2: ["bib-arbres-stylises", "Birch_4", 1],
        lib_pine_0: ["bib-arbres-stylises", "Pine_4", 1.8],
        lib_pine_1: ["bib-arbres-stylises", "Pine_3", 1.25],
        lib_pine_2: ["bib-arbres-stylises", "Pine_2", 1.2],
        lib_jungle_0: ["bib-arbres-stylises", "Tree_5", 2.2],
        lib_jungle_1: ["bib-arbres-stylises", "Tree_3", 2.4],
        lib_jungle_2: ["bib-arbres-stylises", "Tree_6", 1.7],
        lib_acacia_0: ["bib-nature-simple", "Tree2", 1.2],
        lib_acacia_1: ["bib-nature-simple", "Tree4", 0.9],
        lib_acacia_2: ["bib-arbres-stylises", "Tree_8", 1.1],
        lib_palm_0: ["bib-nature-ultimate", "PalmTree_2", 3.4],
        lib_palm_1: ["bib-nature-ultimate", "PalmTree_4", 3],
        lib_palm_2: ["bib-nature-ultimate", "PalmTree_3", 2.6],
        lib_cactus_0: ["bib-nature-ultimate", "Cactus_2", 2.4],
        lib_cactus_1: ["bib-nature-ultimate", "Cactus_3", 3],
        lib_cactus_2: ["bib-nature-ultimate", "Cactus_1", 4],
        lib_willow_0: ["bib-nature-ultimate", "Willow_1", 3],
        lib_willow_1: ["bib-nature-ultimate", "Willow_2", 3],
        lib_bush_0: ["bib-nature-simple", "Bush1", 3],
        lib_bush_1: ["bib-nature-simple", "Bush2", 4.5],
        lib_bush_2: ["bib-nature-simple", "Bush3", 3.5],
        lib_rock_0: ["bib-nature-ultimate", "Rock_2", 3.3],
        lib_rock_1: ["bib-nature-ultimate", "Rock_4", 1.6],
        lib_rock_2: ["bib-nature-ultimate", "Rock_6", 1.9],
        lib_rock_3: ["bib-nature-ultimate", "Rock_7", 1.9],
        // village médiéval de la bibliothèque de Noé (maisons, auberge, forge, moulin, puits, étal, props)
        lib_v_house1: ["bib-village-medieval", "House_1", 3.4],
        lib_v_house2: ["bib-village-medieval", "House_2", 3.2],
        lib_v_house3: ["bib-village-medieval", "House_3", 3.8],
        lib_v_house4: ["bib-village-medieval", "House_4", 4],
        lib_v_inn: ["bib-village-medieval", "Inn", 2.6],
        lib_v_smith: ["bib-village-medieval", "Blacksmith", 2.6],
        lib_v_mill: ["bib-village-medieval", "Mill", 2.6],
        lib_v_well: ["bib-village-medieval", "Well", 3],
        lib_v_stand: ["bib-village-medieval", "MarketStand_1", 3],
        lib_v_hay: ["bib-village-medieval", "Hay", 4],
        lib_v_barrel: ["bib-village-medieval", "Barrel", 3],
        lib_v_crate: ["bib-village-medieval", "Crate", 3],
        lib_v_cart: ["bib-village-medieval", "Cart", 3],
        // lot 33 : pins enneigés, arbres morts, souches, troncs, rochers de neige/mousse, buissons de neige (nature-ultimate) et fermes (ferme-batiments)
        lib_snowpine_0: ["bib-nature-ultimate", "PineTree_Snow_1", 3.4],
        lib_snowpine_1: ["bib-nature-ultimate", "PineTree_Snow_2", 2.8],
        lib_snowpine_2: ["bib-nature-ultimate", "PineTree_Snow_3", 3],
        lib_dead_0: ["bib-nature-ultimate", "CommonTree_Dead_1", 3.4],
        lib_dead_1: ["bib-nature-ultimate", "CommonTree_Dead_2", 2.8],
        lib_dead_2: ["bib-nature-ultimate", "CommonTree_Dead_3", 2.6],
        lib_stump_0: ["bib-nature-ultimate", "TreeStump", 1.3],
        lib_stump_1: ["bib-nature-ultimate", "TreeStump_Moss", 1.3],
        lib_log_0: ["bib-nature-ultimate", "WoodLog", 1.2],
        lib_log_1: ["bib-nature-ultimate", "WoodLog_Moss", 1.2],
        lib_snowstump_0: ["bib-nature-ultimate", "TreeStump_Snow", 1.3],
        lib_snowstump_1: ["bib-nature-ultimate", "WoodLog_Snow", 1.2],
        lib_rockS_0: ["bib-nature-ultimate", "Rock_Snow_1", 3.4],
        lib_rockS_1: ["bib-nature-ultimate", "Rock_Snow_2", 2.6],
        lib_rockS_2: ["bib-nature-ultimate", "Rock_Snow_3", 2.4],
        lib_rockM_0: ["bib-nature-ultimate", "Rock_Moss_1", 3.4],
        lib_rockM_1: ["bib-nature-ultimate", "Rock_Moss_2", 2.6],
        lib_rockM_2: ["bib-nature-ultimate", "Rock_Moss_3", 2.4],
        lib_cone: ["bib-transports", "TrafficCone", 0.55],
        lib_crop_wheat: ["bib-nature-ultimate", "Wheat", 1],
        lib_crop_corn: ["bib-nature-ultimate", "Corn_1", 1],
        lib_crop_lily: ["bib-nature-ultimate", "Lilypad", 1],
        lib_flower_0: ["bib-nature-ultimate", "Flowers", 2.4],
        lib_bushS_0: ["bib-nature-ultimate", "Bush_Snow_1", 3.2],
        lib_bushS_1: ["bib-nature-ultimate", "Bush_Snow_2", 3.4],
        lib_f_barn: ["bib-ferme-batiments", "Barn", 1],
        lib_f_small: ["bib-ferme-batiments", "SmallBarn", 1],
        lib_f_open: ["bib-ferme-batiments", "OpenBarn", 1],
        lib_f_silo: ["bib-ferme-batiments", "Silo", 1],
        lib_f_siloh: ["bib-ferme-batiments", "Silo_House", 1],
        lib_f_mill: ["bib-ferme-batiments", "Windmill", 1],
        lib_f_coop: ["bib-ferme-batiments", "ChickenCoop", 1.3],
        lib_f_tower: ["bib-ferme-batiments", "WaterTower", 1],
        lib_v_stable: ["bib-village-medieval", "Stable", 2.2],
        lib_v_sawmill: ["bib-village-medieval", "Sawmill", 2.4],
        lib_v_gazebo: ["bib-village-medieval", "Gazebo", 5],
        log: N("log", 5),
        stump: N("stump_old", 5),
        mushroom: N("mushroom_redGroup", 4)
      };
      HOUSES = "abcdefghijklmnopqrstu".split("").map((c) => "house_" + c);
    }
  });

  // common/world/cities/buildings.js
  function windows(win, cx, cz, w, d, y0, h2, r, step = 3.4, density = 0.4) {
    const rows0 = Math.max(1, Math.floor((h2 - 3) / step));
    let k = 1;
    const cols0 = Math.floor(Math.max(w, d) / step);
    while (rows0 * cols0 * 4 / (k * k) > 380) k++;
    const sx = step * k, sy = step * k;
    const face = (ox, oz, ax, az, nx, nz, len) => {
      const n = Math.max(1, Math.floor(len / sx));
      for (let c = 0; c < n; c++) {
        const u = (c + 0.5 - n / 2) * sx;
        for (let y = y0 + 2.4; y + 2.1 < y0 + h2; y += sy) {
          const lit = r() < density, col = lit ? WIN_LIT : WIN_OFF, hw = 0.85 * (1 + (k - 1) * 0.3);
          const px = ox + ax * u + nx * 0.07, pz = oz + az * u + nz * 0.07;
          const a = [px - ax * hw, y, pz - az * hw], b = [px + ax * hw, y, pz + az * hw], c2 = [px + ax * hw, y + 1.9, pz + az * hw], e = [px - ax * hw, y + 1.9, pz - az * hw];
          win.quad(a, b, c2, e, col);
        }
      }
    };
    face(cx, cz + d / 2, 1, 0, 0, 1, w);
    face(cx, cz - d / 2, -1, 0, 0, -1, w);
    face(cx + w / 2, cz, 0, -1, 1, 0, d);
    face(cx - w / 2, cz, 0, 1, -1, 0, d);
  }
  function house(b, win, x, y, z, w, d, h2, yaw, r) {
    const wall = WALLS[Math.floor(r() * 5)], roof2 = ROOFS[Math.floor(r() * ROOFS.length)];
    box(b, x, y, z, w, h2, d, wall, yaw);
    gable(b, x, y + h2, z, w, d, Math.min(w, d) * 0.45 + 0.4, roof2, yaw);
    box(b, x + Math.cos(yaw) * w * 0.28, y + h2 + 0.8, z - Math.sin(yaw) * w * 0.28, 0.9, 2.2, 0.9, lin(9071448));
    const turned = Math.abs(Math.sin(yaw)) > 0.5;
    windows(win, x, z, turned ? d : w, turned ? w : d, y + 0.2, h2 - 0.2, r, 3.4, 0.45);
    return h2 + Math.min(w, d) * 0.45 + 0.4;
  }
  var WALLS, GLASS, ROOFS, WIN_LIT, WIN_OFF;
  var init_buildings = __esm({
    "common/world/cities/buildings.js"() {
      init_builder();
      WALLS = [13222838, 14932153, 15723748, 11032382, 12035466, 10134957, 14208432, 9399122].map(lin);
      GLASS = [7245480, 6259350, 8231856, 7049098].map(lin);
      ROOFS = [11883067, 8014644, 5595243, 9191219, 6969928].map(lin);
      WIN_LIT = [1, 0.84, 0.52];
      WIN_OFF = [0.16, 0.2, 0.3];
    }
  });

  // common/world/cities/code.js
  function buildCodeSettlements(env2) {
    const { x0, z0, cell } = env2;
    for (let i = Math.floor((x0 - 320) / S); i <= Math.floor((x0 + cell + 320) / S) + 1; i++) {
      for (let j = Math.floor((z0 - 320) / S); j <= Math.floor((z0 + cell + 320) / S) + 1; j++) {
        const s = settlementAt(i, j);
        if (!s || s.x + s.r1 < x0 || s.x - s.r1 > x0 + cell || s.z + s.r1 < z0 || s.z - s.r1 > z0 + cell) continue;
        if (s.kind !== "city") village(env2, s);
      }
    }
  }
  function village(env2, s) {
    const { b, win, boxes, circles, T: T5 } = env2;
    const r = rng(s.seed * 7 + 5), y = s.h;
    const n = 6 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const a = r() * 6.2832, rr = 24 + r() * 32;
      let hx = s.x + Math.cos(a) * rr, hz = s.z + Math.sin(a) * rr;
      if (Math.abs(hx - s.x) < 13 || Math.abs(hz - s.z) < 13) continue;
      if (!inCell(env2, hx, hz)) continue;
      const w = 7 + r() * 4, d = 6 + r() * 3, h2 = 3 + r() * 0.8, yaw = r() < 0.5 ? 0 : Math.PI / 2;
      const [lx, lz] = L(env2, hx, hz);
      house(b, win, lx, y, lz, w, d, h2, yaw, r);
      const turned = yaw > 1;
      boxes.push(hx, hz, (turned ? d : w) / 2, (turned ? w : d) / 2, y + h2 + 3);
    }
    if (inCell(env2, s.x + 17, s.z + 17)) {
      const [lx, lz] = L(env2, s.x + 17, s.z + 17);
      cyl(b, lx, y, lz, 1.3, 1.2, 0.9, 8, STONE);
      cyl(b, lx, y + 0.8, lz, 1, 1, 0.1, 8, lin(3832997));
      box(b, lx - 1.1, y + 0.9, lz, 0.2, 1.8, 0.2, lin(7031343));
      box(b, lx + 1.1, y + 0.9, lz, 0.2, 1.8, 0.2, lin(7031343));
      box(b, lx, y + 2.6, lz, 2.8, 0.25, 1.6, lin(9191219));
      circles.push(s.x + 17, s.z + 17, 1.4, y + 1);
    }
    if (r() < 0.6 && inCell(env2, s.x - 22, s.z + 24)) {
      const [lx, lz] = L(env2, s.x - 22, s.z + 24);
      box(b, lx, y, lz, 8, 6, 14, lin(15657178));
      box(b, lx, y + 6, lz, 8, 0.2, 14, lin(9191219));
      box(b, lx, y, lz + 8.5, 4, 14, 4, lin(15657178));
      box(b, lx, y + 14, lz + 8.5, 4.4, 0.3, 4.4, lin(6969928));
      cyl(b, lx, y + 14.3, lz + 8.5, 2.2, 0, 5, 4, lin(9191219), Math.PI / 4);
      boxes.push(s.x - 22, s.z + 24, 4, 7, y + 7);
      boxes.push(s.x - 22, s.z + 32.5, 2, 2, y + 14);
    }
    env2.excl.push(s.x, s.z, s.r0 + 10);
  }
  var ASPHALT, LINE, SIDEWALK, LAWN, PARK, STONE, inCell, L;
  var init_code = __esm({
    "common/world/cities/code.js"() {
      init_roads();
      init_noise();
      init_builder();
      init_buildings();
      ASPHALT = lin(4474700);
      LINE = lin(15255114);
      SIDEWALK = lin(12171182);
      LAWN = lin(7909458);
      PARK = lin(6989899);
      STONE = lin(10132120);
      inCell = (env2, x, z) => x >= env2.x0 && x < env2.x0 + env2.cell && z >= env2.z0 && z < env2.z0 + env2.cell;
      L = (env2, x, z) => [x - env2.x0, z - env2.z0];
    }
  });

  // common/world/city-lights.js
  function lightPoles(s) {
    const out = [];
    for (const j of junctions(s)) {
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const ns = dx === 0, own = ns ? j.hx : j.hz, cross = ns ? j.hz : j.hx;
        const before = cross + j.back, side = own + 1;
        out.push({ x: j.x - dx * before - dz * side, z: j.z - dz * before + dx * side, dx, dz, ns, jx: j.x, jz: j.z });
      }
    }
    return out;
  }
  function phase(ns, t) {
    let u = t % PERIOD;
    if (!ns) u = (u + PERIOD / 2) % PERIOD;
    return u < 9 ? "green" : u < 11 ? "amber" : "red";
  }
  function createCityLights(ctx2, { material: material2 }) {
    const THREE2 = ctx2.THREE, group = new THREE2.Group();
    group.name = "city-lights";
    group.visible = false;
    let city = null, timer = 0, meshes = null;
    const lamps = [];
    function mesh(t, mat, name) {
      const g = new THREE2.BufferGeometry();
      g.setAttribute("position", new THREE2.BufferAttribute(t.pos, 3));
      g.setAttribute("normal", new THREE2.BufferAttribute(t.nor, 3));
      g.setAttribute("color", new THREE2.BufferAttribute(t.col, 3));
      const m = new THREE2.Mesh(g, mat);
      m.name = name;
      m.castShadow = false;
      group.add(m);
      return m;
    }
    function build(s) {
      if (meshes) meshes.forEach((m) => {
        group.remove(m);
        m.geometry.dispose();
      });
      meshes = [];
      lamps.forEach((l) => l.mat.dispose());
      lamps.length = 0;
      const poles = lightPoles(s), dark = lin(2435116), metal = lin(3817285);
      meshes.push(mesh(template((b) => {
        for (const p of poles) {
          const x = p.x - s.x, z = p.z - s.z, w = p.ns ? 0.46 : 0.3, d = p.ns ? 0.3 : 0.46;
          box(b, x, 0, z, 0.16, 3.35, 0.16, metal);
          box(b, x, 3.35, z, w, 1.1, d, dark);
        }
      }), material2, "city-lights:poles"));
      for (const ns of [true, false]) for (const color2 of ["red", "amber", "green"]) {
        const t = template((b) => {
          for (const p of poles) {
            if (p.ns !== ns) continue;
            const x = p.x - s.x - p.dx * 0.17, z = p.z - s.z - p.dz * 0.17, y = HEIGHT[color2];
            box(b, x, y - 0.12, z, ns ? 0.24 : 0.06, 0.24, ns ? 0.06 : 0.24, [1, 1, 1]);
          }
        });
        const mat = new THREE2.MeshBasicMaterial({ color: 16777215, toneMapped: false });
        meshes.push(mesh(t, mat, "city-lights:" + (ns ? "ns-" : "ew-") + color2));
        lamps.push({ mat, ns, color: color2, on: null });
      }
    }
    ctx2.scene.add(group);
    return {
      update(dt, cam) {
        clock += dt;
        const o = ctx2.origin && ctx2.origin.toWorld ? ctx2.origin.toWorld(0, 0) : { x: 0, z: 0 };
        if ((timer -= dt) <= 0) {
          timer = 0.7;
          const s = settlementNear(cam.x + o.x, cam.z + o.z);
          const near = s && s.kind === "city" && Math.hypot(cam.x + o.x - s.x, cam.z + o.z - s.z) < SHOW ? s : null;
          if (near && near !== city) {
            city = near;
            build(city);
          }
          group.visible = !!near;
        }
        if (!group.visible) return;
        group.position.set(city.x - o.x, city.h, city.z - o.z);
        for (const l of lamps) {
          const on = phase(l.ns, clock) === l.color;
          if (on === l.on) continue;
          l.on = on;
          const c = COLORS2[l.color][on ? 0 : 1];
          l.mat.color.setRGB(c[0], c[1], c[2]);
        }
      },
      dispose() {
        ctx2.scene.remove(group);
        if (meshes) meshes.forEach((m) => m.geometry.dispose());
        lamps.forEach((l) => l.mat.dispose());
      }
    };
  }
  var PERIOD, STREET_HALF, SHOW, clock, junctions, COLORS2, HEIGHT;
  var init_city_lights = __esm({
    "common/world/city-lights.js"() {
      init_roads();
      init_builder();
      PERIOD = 24;
      STREET_HALF = 8;
      SHOW = 420;
      clock = 0;
      junctions = (s) => [
        { x: s.x, z: s.z, hx: HWY_HALF, hz: HWY_HALF, back: 4.4 },
        { x: s.x, z: s.z - 40, hx: HWY_HALF, hz: STREET_HALF, back: 1.6 },
        { x: s.x, z: s.z + 40, hx: HWY_HALF, hz: STREET_HALF, back: 1.6 }
      ];
      COLORS2 = { red: [[1, 0.12, 0.08], [0.16, 0.03, 0.02]], amber: [[1, 0.65, 0.05], [0.16, 0.1, 0.02]], green: [[0.1, 1, 0.35], [0.02, 0.15, 0.06]] };
      HEIGHT = { red: 4.22, amber: 3.9, green: 3.58 };
    }
  });

  // common/world/cities/goofy.js
  function goofyCity(env2, s) {
    const { b, win, x0, z0, cell } = env2, y = s.h;
    const far = !!env2.far, I = far ? 0.25 : 0;
    const rng2 = mulberry322(s.seed * 2654435761 >>> 0);
    const inC = (x, z) => x >= x0 && x < x0 + cell && z >= z0 && z < z0 + cell;
    const near = (x, z, m) => x > x0 - m && x < x0 + cell + m && z > z0 - m && z < z0 + cell + m;
    const L3 = (x, z) => [x - x0, z - z0];
    const flat = (cx, cz, w, d, off, col) => {
      if (!near(cx, cz, w / 2 + d / 2 + 2)) return;
      const [lx, lz] = L3(cx, cz), yy = y + off;
      b.quadOut([lx - w / 2, yy, lz + d / 2], [lx + w / 2, yy, lz + d / 2], [lx + w / 2, yy, lz - d / 2], [lx - w / 2, yy, lz - d / 2], col, [lx, yy - 5, lz]);
    };
    if (!far) {
      for (const p of lightPoles(s)) if (inC(p.x, p.z)) env2.circles.push(p.x, p.z, 0.2, y + 3.4);
    }
    if (!far) {
      for (const v of VS) {
        if (near(s.x, s.z + v, CITY_HU + 20)) {
          for (const [a, e] of [[-340, -28], [28, 340]]) {
            const cx = s.x + (a + e) / 2;
            if (near(cx, s.z + v, (e - a) / 2 + 12)) flat(cx, s.z + v, e - a, 16, 0.1, ASPH);
          }
        }
      }
      for (const u of US) for (let j = 0; j < VS.length - 1; j++) {
        const cz = s.z + (VS[j] + VS[j + 1]) / 2;
        flat(s.x + u, cz, 16, VS[j + 1] - VS[j] - 16, 0.1, ASPH);
      }
      for (const u of US) for (let j = 0; j < VS.length - 1; j++) for (let t = VS[j] + 14; t < VS[j + 1] - 18; t += 12) if (inC(s.x + u, s.z + t + 3)) flat(s.x + u, s.z + t + 3, 0.3, 6, 0.14, YEL);
    }
    const doLamp = (u, v) => {
      const wx = s.x + u, wz = s.z + v;
      if (!inC(wx, wz)) return;
      const [lx, lz] = L3(wx, wz);
      box(b, lx, y + 0.2, lz, 0.2, 6, 0.2, POLE);
      box(b, lx, y + 6.2, lz, 1, 0.25, 0.4, G2([1, 0.85, 0.5]));
      env2.circles.push(wx, wz, 0.35, y + 6);
    };
    const windows2 = (cx, cz, hw, hd, ya, yb, lit) => {
      const step = far ? 7.2 : 3.6, high = far ? 3.2 : 1.6;
      const fl = Math.max(1, Math.floor((yb - ya) / step)), col = lit ? WIN_LIT2 : WIN_DARK;
      for (let f = 0; f < fl; f++) {
        const y0 = ya + 1.2 + f * step, y1 = y0 + high, ins = [cx, y0, cz];
        if (y1 > yb - 0.4) break;
        const c = lit && (f * 7 + Math.floor(cx) & 3) === 0 ? WIN_DARK : col;
        win.quadOut([cx - hw + 1, y0, cz + hd + 0.06], [cx + hw - 1, y0, cz + hd + 0.06], [cx + hw - 1, y1, cz + hd + 0.06], [cx - hw + 1, y1, cz + hd + 0.06], c, ins);
        win.quadOut([cx + hw - 1, y0, cz - hd - 0.06], [cx - hw + 1, y0, cz - hd - 0.06], [cx - hw + 1, y1, cz - hd - 0.06], [cx + hw - 1, y1, cz - hd - 0.06], c, ins);
        win.quadOut([cx + hw + 0.06, y0, cz + hd - 1], [cx + hw + 0.06, y0, cz - hd + 1], [cx + hw + 0.06, y1, cz - hd + 1], [cx + hw + 0.06, y1, cz + hd - 1], c, ins);
        win.quadOut([cx - hw - 0.06, y0, cz - hd + 1], [cx - hw - 0.06, y0, cz + hd - 1], [cx - hw - 0.06, y1, cz + hd - 1], [cx - hw - 0.06, y1, cz - hd + 1], c, ins);
      }
    };
    const lot = (cu, cv, cf, sv) => {
      const wx = s.x + cu, wz = s.z + cv, rr = rng2(), col = WALL[rng2() * 6 | 0], tw0 = rng2(), tw1 = rng2(), tw2 = rng2(), tw3 = rng2(), ac = rng2(), neon = NEON[rng2() * 4 | 0], gl = GLASS2[rng2() * 3 | 0];
      if (nearestRoad(wx, wz).d < 32 || nearestRoad(wx + 14, wz + 14).d < 18 || nearestRoad(wx - 14, wz - 14).d < 18) return;
      if (!inC(wx, wz)) return;
      const [lx, lz] = L3(wx, wz);
      if (rr < 0.1) {
        if (far) return;
        flat(wx, wz, 28, 28, 0.28, GRASS);
        for (let i = 0; i < 6; i++) {
          const tx = wx + (tw0 + i * 0.37 % 1 - 0.5) * 24, tz = wz + (tw1 * (i + 3) % 1 - 0.5) * 24, sc = 0.8 + tw2 * (i + 1) % 1 * 0.6;
          if (env2.G && env2.G.oak) {
            env2.b.add(env2.G.oak, tx - x0, y + 0.24, tz - z0, i * 1.7, sc, sc, [0.9 + i % 3 * 0.1, 1, 0.9]);
            env2.circles.push(tx, tz, 0.55 * sc + 0.1, y + 0.24 + 9 * sc);
          }
        }
        return;
      }
      let top;
      if (cf > 0.3 && rr < 0.22 + cf * 0.5) {
        const H = 45 + cf * 95 * (0.4 + tw0 * 0.6), pod = 9 + tw1 * 5, tw = 8 + tw2 * 2;
        box(b, lx, y, lz, 27 - 2 * I, pod, 27 - 2 * I, col);
        windows2(lx, lz, 13.5 - I, 13.5 - I, y, y + pod, tw3 < 0.5);
        box(b, lx, y + pod - 1, lz, (tw + 2.5 - I) * 2, H - pod + 1, (tw + 2.5 - I) * 2, gl);
        windows2(lx, lz, tw + 2.5 - I, tw + 2.5 - I, y + pod, y + H, tw3 < 0.5);
        box(b, lx, y + H - 1, lz, (tw - 1 - I) * 2, H * 0.12 + 1, (tw - 1 - I) * 2, gl);
        if (!far) box(b, lx, y + H * 1.12, lz, 0.4, 10 + ac * 14, 0.4, [0.45, 0.45, 0.48]);
        env2.boxes.push(wx, wz, 13.5, 13.5, y + pod);
        env2.boxes.push(wx, wz, tw + 2.5, tw + 2.5, y + H);
        top = y + pod;
      } else if (rr < 0.78) {
        const H = 14 + tw0 * 26 * (0.5 + cf), w = 11.5 + tw1 * 2;
        box(b, lx, y, lz, (w - I) * 2, H, (w - I) * 2, col);
        windows2(lx, lz, w - I, w - I, y, y + H, tw3 < 0.5);
        env2.boxes.push(wx, wz, w, w, y + H);
        top = y + H;
      } else {
        const H = 7 + tw0 * 5;
        box(b, lx, y, lz, 27 - 2 * I, H, 27 - 2 * I, col);
        windows2(lx, lz, 13.5 - I, 13.5 - I, y, y + H, true);
        const zf = lz + sv * (13.8 - 2 * I);
        win.quadOut([lx - 4, y + 4, zf], [lx + 4, y + 4, zf], [lx + 4, y + 5.6, zf], [lx - 4, y + 5.6, zf], neon, [lx, y + 4, zf - sv * 6]);
        win.quadOut([lx + 4, y + 4, zf], [lx - 4, y + 4, zf], [lx - 4, y + 5.6, zf], [lx + 4, y + 5.6, zf], neon, [lx, y + 4, zf + sv * 6]);
        env2.boxes.push(wx, wz, 13.5, 13.5, y + H);
        top = y + H;
      }
      for (let i = 0; i < 2 && !far; i++) box(b, lx + (tw1 * (i + 1) % 1 - 0.5) * 12, top, lz + (tw2 * (i + 2) % 1 - 0.5) * 12, 2.4, 1.4, 2.4, [0.2, 0.21, 0.22]);
    };
    for (const side of [-1, 1]) for (let n = 0; n < 4; n++) for (let r = -4; r <= 4; r++) {
      const bu = side * (60 + 80 * n), bv = 80 * r, cf = 1 - clamp6(Math.hypot(bu * 0.8, bv) / 420, 0, 1);
      const bx = s.x + bu, bz = s.z + bv;
      const lamps = [];
      for (const sU of [-1, 1]) for (const sV of [-1, 1]) lamps.push([bu + sU * 31, bv + sV * 20]);
      if (!far && near(bx, bz, 50)) {
        if (nearestRoad(bx, bz).d > 40) flat(bx, bz, 64, 64, 0.24, SIDE);
        for (const [u, v] of lamps) doLamp(u, v);
      }
      for (const lu of [-15, 15]) for (const lv of [-15, 15]) lot(bu + lu, bv + lv, cf, lv < 0 ? -1 : 1);
    }
    env2.excl.push(s.x, s.z, CITY_HU + 10);
  }
  function picketFence(env2, cx, cz, y, len, axis = 0) {
    if (cx < env2.x0 - len || cx > env2.x0 + env2.cell + len || cz < env2.z0 - len || cz > env2.z0 + env2.cell + len) return;
    const W = lin(15921126), n = Math.max(2, Math.round(len / 1.2));
    const lx = cx - env2.x0, lz = cz - env2.z0;
    for (let i = 0; i <= n; i++) {
      const t = -len / 2 + len * i / n;
      box(env2.b, lx + (axis ? 0 : t), y, lz + (axis ? t : 0), 0.11, 0.95, 0.11, W);
    }
    box(env2.b, lx, y + 0.35, lz, axis ? 0.07 : len, 0.07, axis ? len : 0.07, W);
    box(env2.b, lx, y + 0.7, lz, axis ? 0.07 : len, 0.07, axis ? len : 0.07, W);
  }
  var G2, WALL, GLASS2, NEON, ASPH, SIDE, GRASS, WHITE, YEL, POLE, WIN_LIT2, WIN_DARK, US, VS, CITY_HU;
  var init_goofy = __esm({
    "common/world/cities/goofy.js"() {
      init_relief();
      init_roads();
      init_builder();
      init_city_lights();
      G2 = (c) => [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)];
      WALL = [[0.8, 0.76, 0.7], [0.66, 0.7, 0.76], [0.74, 0.52, 0.44], [0.6, 0.64, 0.62], [0.86, 0.84, 0.76], [0.55, 0.58, 0.66]].map(G2);
      GLASS2 = [[0.34, 0.56, 0.72], [0.3, 0.52, 0.58], [0.42, 0.5, 0.66]].map(G2);
      NEON = [[1, 0.25, 0.4], [0.2, 0.9, 1], [1, 0.85, 0.2], [0.7, 0.35, 1]].map(G2);
      ASPH = G2([0.15, 0.16, 0.17]);
      SIDE = G2([0.45, 0.45, 0.43]);
      GRASS = G2([0.26, 0.5, 0.2]);
      WHITE = G2([0.85, 0.85, 0.82]);
      YEL = G2([0.9, 0.7, 0.15]);
      POLE = G2([0.2, 0.22, 0.25]);
      WIN_LIT2 = [1.6, 1.35, 0.9];
      WIN_DARK = [0.5, 0.62, 0.8];
      US = [-260, -180, -100, 100, 180, 260];
      VS = [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360];
      CITY_HU = 360;
    }
  });

  // common/world/models/tree-lod.js
  function slice(t, Y) {
    const P3 = t.pos, C2 = t.col, pts = [];
    let sx = 0, sz = 0, len = 0, r = 0, g = 0, b = 0;
    for (let i = 0; i < t.n; i += 3) {
      const q = [];
      for (let e = 0; e < 3; e++) {
        const a = (i + e) * 3, c = (i + (e + 1) % 3) * 3, ya = P3[a + 1], yc = P3[c + 1];
        if ((ya - Y) * (yc - Y) < 0) {
          const k = (Y - ya) / (yc - ya);
          q.push(P3[a] + (P3[c] - P3[a]) * k, P3[a + 2] + (P3[c + 2] - P3[a + 2]) * k);
        }
      }
      if (q.length !== 4) continue;
      const l = Math.hypot(q[2] - q[0], q[3] - q[1]) + 1e-6;
      sx += (q[0] + q[2]) / 2 * l;
      sz += (q[1] + q[3]) / 2 * l;
      len += l;
      for (let v = 0; v < 3; v++) {
        const o = (i + v) * 3;
        r += C2[o] * l / 3;
        g += C2[o + 1] * l / 3;
        b += C2[o + 2] * l / 3;
      }
      pts.push(q[0], q[1], q[2], q[3]);
    }
    if (!len) return null;
    const x = sx / len, z = sz / len, d = [];
    for (let i = 0; i < pts.length; i += 2) d.push(Math.hypot(pts[i] - x, pts[i + 1] - z));
    d.sort((u, v) => u - v);
    return { y: Y, x, z, r: d[Math.floor((d.length - 1) * 0.9)], c: [r / len, g / len, b / len] };
  }
  function lathe(b, rings, sides, bottom, top) {
    const at = (q, i) => {
      const a = i / sides * 6.2832;
      return [q.x + Math.cos(a) * q.r, q.y, q.z + Math.sin(a) * q.r];
    };
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
    for (let i = 0; i < sides; i++) {
      const first = rings[0], last = rings[rings.length - 1];
      b.triOut([first.x, bottom, first.z], at(first, i), at(first, i + 1), first.c, [first.x, first.y + 0.1, first.z]);
      for (let k = 0; k + 1 < rings.length; k++) {
        const p = rings[k], q = rings[k + 1], inside = [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2];
        b.quadOut(at(p, i), at(p, i + 1), at(q, i + 1), at(q, i), mid(p.c, q.c), inside);
      }
      b.triOut(at(last, i), at(last, i + 1), [last.x, top, last.z], last.c, [last.x, last.y - 0.1, last.z]);
    }
  }
  function make(t, bush, far) {
    let top = 0;
    for (let i = 1; i < t.n * 3; i += 3) if (t.pos[i] > top) top = t.pos[i];
    const s = [];
    for (let k = 0; k < SLICES; k++) {
      const q = slice(t, top * (k + 0.5) / SLICES);
      if (q) s.push(q);
    }
    if (s.length < 3) return t;
    const rmax = Math.max(...s.map((q) => q.r));
    let start = 0;
    if (!bush) {
      const foot = s[0].r;
      start = s.findIndex((q) => q.r > Math.max(foot * 1.8, rmax * 0.3));
      if (start < 0) start = 0;
    }
    const crown = s.slice(start), n = Math.min(bush || far ? 2 : 4, crown.length), rings = [];
    for (let k = 0; k < n; k++) {
      const part = crown.slice(Math.floor(k * crown.length / n), Math.floor((k + 1) * crown.length / n));
      const av = (f) => part.reduce((a, q) => a + f(q), 0) / part.length;
      const r = (av((q) => q.r) + Math.max(...part.map((q) => q.r))) / 2;
      rings.push({ x: av((q) => q.x), y: av((q) => q.y), z: av((q) => q.z), r: r * 0.9, c: [av((q) => q.c[0]), av((q) => q.c[1]), av((q) => q.c[2])] });
    }
    return template((b) => {
      if (start > 0) {
        const f = s[0], h2 = s[start].y, r = Math.max(0.08, f.r * 0.8);
        for (let i = 0; i < 3; i++) {
          const a0 = i / 3 * 6.2832, a1 = (i + 1) / 3 * 6.2832, p = (a, y) => [f.x + Math.cos(a) * r, y, f.z + Math.sin(a) * r];
          b.quadOut(p(a0, 0), p(a1, 0), p(a1, h2), p(a0, h2), f.c, [f.x, h2 / 2, f.z]);
        }
      }
      const step = top / SLICES;
      lathe(b, rings, bush || far ? 5 : 6, Math.max(0, crown[0].y - step / 2), top);
    });
  }
  function treeLod(t, kind, far = false) {
    const c = far ? farCache : cache3;
    let l = c.get(t);
    if (!l) {
      const bush = kind === "bush" || kind === "bushS";
      l = t.n / 3 <= (bush || far ? 24 : 70) ? t : make(t, bush, far);
      c.set(t, l);
    }
    return l;
  }
  function houseLod(t) {
    let l = houseCache.get(t);
    if (l) return l;
    const P3 = t.pos, C2 = t.col;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h2 = 0;
    for (let i = 0; i < t.n * 3; i += 3) {
      x0 = Math.min(x0, P3[i]);
      x1 = Math.max(x1, P3[i]);
      z0 = Math.min(z0, P3[i + 2]);
      z1 = Math.max(z1, P3[i + 2]);
      h2 = Math.max(h2, P3[i + 1]);
    }
    const sum = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (let i = 0; i < t.n; i += 3) {
      const a = i * 3, b = a + 3, c = a + 6, ux = P3[b] - P3[a], uy = P3[b + 1] - P3[a + 1], uz = P3[b + 2] - P3[a + 2], vx = P3[c] - P3[a], vy = P3[c + 1] - P3[a + 1], vz = P3[c + 2] - P3[a + 2];
      const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), s = sum[(P3[a + 1] + P3[b + 1] + P3[c + 1]) / 3 > h2 * 0.55 ? 1 : 0];
      for (let k = 0; k < 3; k++) s[k] += area * (C2[a + k] + C2[b + k] + C2[c + k]) / 3;
      s[3] += area;
    }
    const [wall, roof2] = sum.map((s) => [s[0] / (s[3] || 1), s[1] / (s[3] || 1), s[2] / (s[3] || 1)]);
    const ix = (x1 - x0) * 0.08, iz = (z1 - z0) * 0.08, ax = x0 + ix, bx = x1 - ix, az = z0 + iz, bz = z1 - iz, e = h2 * 0.55, mx = (ax + bx) / 2, mz = (az + bz) / 2, top = h2 * 0.92;
    l = template((m) => {
      const inside = [mx, e * 0.5, mz], along = bx - ax >= bz - az;
      const q = (a, b, c, d, col) => m.quadOut(a, b, c, d, col, inside);
      q([ax, 0, az], [bx, 0, az], [bx, e, az], [ax, e, az], wall);
      q([ax, 0, bz], [bx, 0, bz], [bx, e, bz], [ax, e, bz], wall);
      q([ax, 0, az], [ax, 0, bz], [ax, e, bz], [ax, e, az], wall);
      q([bx, 0, az], [bx, 0, bz], [bx, e, bz], [bx, e, az], wall);
      const r1 = along ? [ax, top, mz] : [mx, top, az], r2 = along ? [bx, top, mz] : [mx, top, bz];
      if (along) {
        q([ax, e, az], [bx, e, az], r2, r1, roof2);
        q([ax, e, bz], [bx, e, bz], r2, r1, roof2);
        m.triOut([ax, e, az], [ax, e, bz], r1, wall, inside);
        m.triOut([bx, e, az], [bx, e, bz], r2, wall, inside);
      } else {
        q([ax, e, az], [ax, e, bz], r2, r1, roof2);
        q([bx, e, az], [bx, e, bz], r2, r1, roof2);
        m.triOut([ax, e, az], [bx, e, az], r1, wall, inside);
        m.triOut([ax, e, bz], [bx, e, bz], r2, wall, inside);
      }
    });
    houseCache.set(t, l);
    return l;
  }
  function farModels(models) {
    return {
      ready: models.ready,
      has: (n) => models.has(n),
      get(n) {
        const t = models.get(n);
        if (!t) return null;
        let l;
        if (/^lib_(oak|birch)_|^(gardenTree|oak|tree)$/.test(n)) l = treeLod(t, "oak", true);
        else if (/house|inn|smith|mill|barn|stable|sawmill|gazebo/i.test(n)) l = houseLod(t);
        else l = NOTHING;
        return { ...l, w: t.w, h: t.h, d: t.d };
      }
    };
  }
  var LOD_KINDS, SLICES, cache3, farCache, houseCache, NOTHING;
  var init_tree_lod = __esm({
    "common/world/models/tree-lod.js"() {
      init_builder();
      LOD_KINDS = /* @__PURE__ */ new Set(["oak", "birch", "pine", "snowpine", "jungle", "acacia", "palm", "willow", "bush", "bushS"]);
      SLICES = 24;
      cache3 = /* @__PURE__ */ new WeakMap();
      farCache = /* @__PURE__ */ new WeakMap();
      houseCache = /* @__PURE__ */ new WeakMap();
      NOTHING = template(() => {
      });
    }
  });

  // common/world/cities/index.js
  function buildSettlements(env2) {
    const M = env2.M;
    const ready = !!(M && M.ready && M.has("straight") && M.has("crossroad") && M.has("house_a"));
    if (!ready && !env2.far) buildCodeSettlements(env2);
    const { x0, z0, cell } = env2;
    for (let i = Math.floor((x0 - 320) / S); i <= Math.floor((x0 + cell + 320) / S) + 1; i++) {
      for (let j = Math.floor((z0 - 320) / S); j <= Math.floor((z0 + cell + 320) / S) + 1; j++) {
        const s = settlementAt(i, j);
        if (!s || s.x + s.r1 < x0 || s.x - s.r1 > x0 + cell || s.z + s.r1 < z0 || s.z - s.r1 > z0 + cell) continue;
        if (s.kind === "city") {
          try {
            goofyCity(env2, s);
          } catch (e) {
            console.error("[ville] " + e.message + " " + (e.stack || "").split("\n")[1]);
          }
        } else if (ready) village2(env2.far ? { ...env2, b: env2.deco, M: farModels(M) } : env2, s);
      }
    }
  }
  function smoke(env2, x, y, z, sc) {
    if (!SMOKE) SMOKE = template((b) => {
      for (let i = 0; i < 6; i++) blob(b, 0.35 * i * i * 0.35 + 0.15 * i, i * 1.15, 0.05 * i, 0.42 + 0.2 * i, 0.38 + 0.17 * i, 0.42 + 0.2 * i, lin(i < 2 ? 13224396 : i < 4 ? 14474464 : 15658738), i * 3 + 1, 0.22);
    });
    env2.b.add(SMOKE, x - env2.x0, y, z - env2.z0, 0, sc, sc);
  }
  function put(env2, name, x, y, z, yaw = 0, sc = 1, tint2 = null) {
    const t = env2.M.get(name);
    if (!t || !inCell2(env2, x, z)) return false;
    env2.b.add(t, x - env2.x0, y, z - env2.z0, yaw, sc, sc, tint2);
    return true;
  }
  function solid(env2, name, x, z, yaw, sc, y) {
    const t = env2.M.get(name);
    if (!t) return;
    const turned = Math.abs(Math.sin(yaw)) > 0.5, hw = (turned ? t.d : t.w) * sc / 2, hd = (turned ? t.w : t.d) * sc / 2;
    env2.boxes.push(x, z, hw, hd, y + t.h * sc);
  }
  function tree(env2, name, x, y, z, r, sc) {
    const t = env2.M.get(name);
    if (!t) return;
    if (put(env2, name, x, y, z, r() * 6.28, sc)) env2.circles.push(x, z, 0.5 * sc, y + t.h * sc);
  }
  function village2(env2, s) {
    const med = MED.every((m) => env2.M.has(m)) && env2.M.has("lib_v_inn");
    const r = rng(s.seed * 7 + 5), y = s.h, n = 7 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const a = r() * 6.2832, rr = 26 + r() * 34, hx = s.x + Math.cos(a) * rr, hz = s.z + Math.sin(a) * rr;
      if (Math.abs(hx - s.x) < 14 || Math.abs(hz - s.z) < 14 || !inCell2(env2, hx, hz)) continue;
      const nm = pick(r, med ? MED : HOUSES), yaw = Math.round(Math.atan2(s.x - hx, s.z - hz) / (Math.PI / 2)) * (Math.PI / 2), sc = med ? 0.9 + r() * 0.25 : 0.85 + r() * 0.3;
      if (put(env2, nm, hx, y, hz, yaw, sc)) {
        solid(env2, nm, hx, hz, yaw, sc, y);
        if (!med && hash2(Math.round(hx), Math.round(hz), 41) < 0.6) smoke(env2, hx + 1.2, y + 6.6 * sc, hz - 0.8, 0.8 * sc);
        if (r() < 0.7) tree(env2, pick(r, med ? ["lib_oak_0", "lib_oak_1", "lib_oak_2", "lib_birch_0"] : ["gardenTree", "oak", "tree"]), hx + (r() < 0.5 ? -9 : 9), y, hz + (r() - 0.5) * 8, r, 0.9);
        if (r() < 0.55) picketFence(env2, hx, hz + 8.5, y, 12, 0);
      }
    }
    if (med) {
      if (put(env2, "lib_v_well", s.x + 17, y, s.z + 17, 0, 1)) env2.circles.push(s.x + 17, s.z + 17, 1.6, y + 2);
      if (put(env2, "lib_v_stand", s.x + 17, y, s.z - 17, Math.PI, 1)) env2.circles.push(s.x + 17, s.z - 17, 1.6, y + 3);
      if (put(env2, "lib_v_cart", s.x - 17, y, s.z - 17, 0.7, 1)) env2.circles.push(s.x - 17, s.z - 17, 1.4, y + 2);
      for (const [dx, dz, nm] of [[19.5, 18.5, "lib_v_barrel"], [15, 19, "lib_v_crate"], [-19, -19, "lib_v_hay"], [-15, -19.5, "lib_v_barrel"]]) put(env2, nm, s.x + dx, y, s.z + dz, dx * 7, 1);
    } else if (put(env2, "stoneL", s.x + 17, y, s.z + 17, 0.6, 0.5)) env2.circles.push(s.x + 17, s.z + 17, 1.6, y + 1.5);
    if (inCell2(env2, s.x - 24, s.z + 26)) {
      const big = med ? s.seed % 3 === 0 ? "lib_v_smith" : "lib_v_inn" : "house_u", k = med ? 1 : 1.5;
      put(env2, big, s.x - 24, y, s.z + 26, Math.PI, k);
      solid(env2, big, s.x - 24, s.z + 26, Math.PI, k, y);
    }
    for (const [dx, dz] of [[-12, -12], [12, 12], [-12, 12], [12, -12]]) {
      if (put(env2, "lamp", s.x + dx, y + Y0, s.z + dz, 0, 1)) env2.lamps.push(s.x + dx, y + Y0, s.z + dz);
    }
    env2.excl.push(s.x, s.z, s.r0 + 10);
  }
  var P2, SLAB, LAWN2, PARK2, SOIL, Y0, inCell2, pick, SMOKE, MED;
  var init_cities = __esm({
    "common/world/cities/index.js"() {
      init_roads();
      init_noise();
      init_builder();
      init_noise();
      init_catalog();
      init_code();
      init_goofy();
      init_tree_lod();
      P2 = 60;
      SLAB = lin(12171182);
      LAWN2 = lin(7909458);
      PARK2 = lin(6989899);
      SOIL = lin(10193507);
      Y0 = 0.14;
      inCell2 = (env2, x, z) => x >= env2.x0 && x < env2.x0 + env2.cell && z >= env2.z0 && z < env2.z0 + env2.cell;
      pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
      SMOKE = null;
      MED = ["lib_v_house1", "lib_v_house3", "lib_v_house4", "lib_v_house1", "lib_v_house3", "lib_v_house2"];
    }
  });

  // common/world/sites.js
  function makeSites(env2) {
    const { b, x0, z0, cell } = env2;
    const cx = Math.round(x0 / cell), cz = Math.round(z0 / cell);
    const k = hash2(cx, cz, 4001);
    if (k > 0.11) return;
    const px = x0 + 28 + hash2(cx, cz, 4002) * (cell - 56), pz = z0 + 28 + hash2(cx, cz, 4003) * (cell - 56);
    const y = heightAt(px, pz);
    if (y < SEA + 1.5 || biomeAt(px, pz, y) === "snow") return;
    if (Math.abs(heightAt(px + 7, pz) - y) > 1.3 || Math.abs(heightAt(px, pz + 7) - y) > 1.3 || Math.abs(heightAt(px - 7, pz) - y) > 1.3) return;
    const r = nearestRoad(px, pz);
    if (r.d < r.half + 14 && roadAllowed(px, pz) > 0.2 || settlementNear(px, pz) || settlementNear(px + 30, pz) || settlementNear(px - 30, pz)) return;
    const R5 = rng(cx * 7919 + cz * 104729), lx = px - x0, lz = pz - z0, y0 = y - 0.1;
    const kind = Math.floor(hash2(cx, cz, 4004) * 4);
    env2.excl.push(px, pz, 14);
    if (kind === 0) {
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.2832, rr = 6 + R5() * 1.5, hh = 1.5 + R5() * 4;
        cyl(b, lx + Math.cos(a) * rr, y0, lz + Math.sin(a) * rr, 0.65, 0.55, hh, 8, STONE2);
        env2.circles.push(px + Math.cos(a) * rr, pz + Math.sin(a) * rr, 0.7, y + hh);
      }
      box(b, lx - 3, y0, lz - 7.5, 6, 2.2, 0.8, shade(STONE2, 0.9));
      env2.boxes.push(px - 3, pz - 7.5, 3, 0.4, y + 2.2);
      box(b, lx + 2, y0, lz + 7.4, 4, 1.2, 0.8, shade(STONE2, 0.85));
      env2.boxes.push(px + 2, pz + 7.4, 2, 0.4, y + 1.2);
    } else if (kind === 1) {
      box(b, lx, y0, lz, 6, 2.8, 5, WOOD);
      gable(b, lx, y0 + 2.8, lz, 6, 5, 1.8, DARK, 0, 0.5);
      box(b, lx + 1, y0, lz + 2.52, 1, 2, 0.1, lin(3877663));
      box(b, lx - 1.6, y0, lz + 2.52, 1.2, 1.1, 0.1, lin(10274006));
      box(b, lx + 2.2, y0 + 2.5, lz - 1.2, 0.7, 2.2, 0.7, lin(8219228));
      for (let i = 0; i < 3; i++) box(b, lx - 4.2, y0 + i * 0.4, lz + 0.6, 0.5, 0.4, 2.2, lin(7031343));
      env2.boxes.push(px, pz, 3, 2.5, y + 4.6);
    } else if (kind === 2) {
      for (const s of [-1, 1]) {
        const tx = lx + s * 4, tz = lz + (s > 0 ? 1.5 : -1), col = s > 0 ? lin(13199663) : lin(5144501);
        gable(b, tx, y0, tz, 3.4, 2.6, 2.1, col, s > 0 ? 0 : Math.PI / 2, 0);
        env2.circles.push(px + s * 4, pz + (s > 0 ? 1.5 : -1), 1.7, y + 2.1);
      }
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.2832;
        cyl(b, lx + Math.cos(a) * 0.9, y0, lz + Math.sin(a) * 0.9, 0.22, 0.2, 0.3, 5, lin(9079432));
      }
      cyl(b, lx, y0, lz, 0.5, 0.1, 0.9, 5, lin(15763514));
      cyl(b, lx, y0, lz, 0.4, 0.4, 0.15, 5, lin(2761248));
      for (const a of [0.8, 3.6]) cyl(b, lx + Math.cos(a) * 2.4, y0 + 0.3, lz + Math.sin(a) * 2.4, 0.25, 0.25, 1.2, 6, lin(7031343), a);
      env2.circles.push(px, pz, 1.1, y + 0.9);
    } else {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(b, lx + sx * 1.7, y0, lz + sz * 1.7, 0.4, 9, 0.4, WOOD);
        env2.circles.push(px + sx * 1.7, pz + sz * 1.7, 0.45, y + 9);
      }
      box(b, lx, y0 + 9, lz, 4.4, 0.4, 4.4, shade(WOOD, 0.9));
      gable(b, lx, y0 + 12, lz, 4.8, 4.8, 1.6, DARK, 0, 0.3);
      for (const sx of [-1, 1]) box(b, lx + sx * 1.9, y0 + 12 - 3, lz, 0.2, 3, 0.2, WOOD);
      for (let i = 0; i < 9; i++) box(b, lx, y0 + i + 0.2, lz + 2.1, 1, 0.12, 0.1, DARK);
    }
  }
  var STONE2, WOOD, DARK;
  var init_sites = __esm({
    "common/world/sites.js"() {
      init_terrain();
      init_shape();
      init_builder();
      init_roads();
      init_noise();
      STONE2 = lin(11841183);
      WOOD = lin(9136709);
      DARK = lin(5981750);
    }
  });

  // common/world/signs.js
  function poly(b, pts, col, z, flip) {
    const P3 = pts.map(([x, y]) => [flip ? -x : x, y]);
    for (let i = 1; i < P3.length - 1; i++) {
      const a = P3[0], c = flip ? P3[i + 1] : P3[i], d = flip ? P3[i] : P3[i + 1];
      b.tri(a[0], a[1], flip ? -z : z, c[0], c[1], flip ? -z : z, d[0], d[1], flip ? -z : z, col);
    }
  }
  function digit(b, d, x, y, w, h2, t, col, z, flip) {
    const s = SEG2[d] || "", x1 = x + w, ym = y + h2 / 2, y1 = y + h2;
    const R5 = { a: [x, y1 - t, x1, y1], b: [x1 - t, ym, x1, y1], c: [x1 - t, y, x1, ym], d: [x, y, x1, y + t], e: [x, y, x + t, ym], f: [x, ym, x + t, y1], g: [x, ym - t / 2, x1, ym + t / 2] };
    for (const k of s) poly(b, rect(...R5[k]), col, z, flip);
  }
  function faces(b, draw) {
    draw(false);
    draw(true);
  }
  function speedSign(v) {
    const [a, c] = String(v).split("").map(Number);
    return template((b) => {
      post(b);
      const cy = 2.5 + 0.1;
      faces(b, (f) => {
        poly(b, ngon(0, cy, 0.56, 20), BACK, f ? -0.03 : 0.03, f);
        poly(b, ngon(0, cy, 0.54, 20), RED, 0.045, f);
        poly(b, ngon(0, cy, 0.4, 20), WHITE2, 0.055, f);
        digit(b, a, -0.27, cy - 0.17, 0.2, 0.34, 0.06, BLACK2, 0.065, f);
        digit(b, c, 0.04, cy - 0.17, 0.2, 0.34, 0.06, BLACK2, 0.065, f);
      });
    });
  }
  function roadsideSigns(env2) {
    const { b, x0, z0, cell } = env2, M = tpl();
    const put2 = (name, x, z, yaw) => {
      if (x < x0 || x >= x0 + cell || z < z0 || z >= z0 + cell) return;
      const y = heightAt(x, z);
      if (y < SEA + 0.6 || settlementNear(x, z)) return;
      b.add(M[name], x - x0, y - 0.05, z - z0, yaw);
    };
    const along = (vertical2, idx) => {
      const lo = vertical2 ? z0 : x0;
      for (let k = Math.floor((lo - 40) / SPACING); k <= Math.ceil((lo + cell + 40) / SPACING); k++) {
        const h2 = hash2(idx, k, 777 + (vertical2 ? 0 : 1));
        if (h2 > 0.55) continue;
        const t = (k + 0.2 + 0.6 * hash2(idx, k, 778)) * SPACING;
        const side = h2 < 0.2 || hash2(idx, k, 779) > 0.5 ? 1 : -1;
        let x, z, tx, tz;
        if (vertical2) {
          x = roadX(idx, t);
          z = t;
          const dx = roadX(idx, t + 1) - roadX(idx, t - 1);
          const l = Math.hypot(dx, 2);
          tx = dx / l;
          tz = 2 / l;
        } else {
          z = roadZ(idx, t);
          x = t;
          const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1);
          const l = Math.hypot(2, dz);
          tx = 2 / l;
          tz = dz / l;
        }
        const off = HWY_HALF + 3.4, px = x + -tz * off * side, pz = z + tx * off * side;
        const n = nearestRoad(px, pz);
        if (n.d < HWY_HALF + 1.5 || n.d > HWY_HALF + 8) continue;
        const yaw = Math.atan2(-tx, -tz) + Math.PI / 2 * 0;
        const ahead = settlementNear(x + tx * 140, z + tz * 140), behind = settlementNear(x - tx * 140, z - tz * 140);
        let name;
        if ((ahead || behind) && !(ahead && behind)) name = "village";
        else name = h2 < 0.12 ? "curve" : h2 < 0.2 ? "stop" : h2 < 0.3 ? "s50" : h2 < 0.4 ? "s90" : h2 < 0.47 ? "s70" : h2 < 0.51 ? "s30" : "arrow";
        put2(name, px, pz, yaw);
      }
    };
    for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + cell + 60) / S); i++) if (isHwy(i)) along(true, i);
    for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + cell + 60) / S); j++) if (isHwy(j)) along(false, j);
  }
  var WHITE2, RED, BLUE, BLACK2, YEL2, GREY, BACK, ngon, rect, SEG2, post, curveSign, stopSign, villageSign, arrowSign, T2, tpl, SPACING;
  var init_signs = __esm({
    "common/world/signs.js"() {
      init_builder();
      init_terrain();
      init_shape();
      init_noise();
      init_roads();
      WHITE2 = lin(15987694);
      RED = lin(12853291);
      BLUE = lin(1924528);
      BLACK2 = lin(1579035);
      YEL2 = lin(15909656);
      GREY = lin(9277591);
      BACK = lin(7830144);
      ngon = (cx, cy, r, n, rot = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(rot + i * 2 * Math.PI / n), cy + r * Math.sin(rot + i * 2 * Math.PI / n)]);
      rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      SEG2 = { 0: "abcdef", 3: "abcdg", 5: "afgcd", 7: "abc", 9: "abcdfg", 1: "bc" };
      post = (b, h2 = 2.5) => cyl(b, 0, 0, 0, 0.045, 0.045, h2, 6, GREY);
      curveSign = () => template((b) => {
        post(b, 2.4);
        const cy = 2.5;
        faces(b, (f) => {
          const tri = (r, rot) => ngon(0, cy, r, 3, rot);
          poly(b, tri(0.72, Math.PI / 2), BACK, 0.03, f);
          poly(b, tri(0.7, Math.PI / 2), RED, 0.045, f);
          poly(b, tri(0.46, Math.PI / 2), WHITE2, 0.055, f);
          poly(b, [[-0.04, cy - 0.28], [0.06, cy - 0.28], [0.06, cy + 0.02], [0.2, cy + 0.12], [0.14, cy + 0.2], [-0.04, cy + 0.08]], BLACK2, 0.065, f);
        });
      });
      stopSign = () => template((b) => {
        post(b, 2.3);
        const cy = 2.5;
        faces(b, (f) => {
          poly(b, ngon(0, cy, 0.5, 8, Math.PI / 8), WHITE2, 0.03, f);
          poly(b, ngon(0, cy, 0.46, 8, Math.PI / 8), RED, 0.045, f);
          poly(b, rect(-0.32, cy - 0.06, 0.32, cy + 0.06), WHITE2, 0.055, f);
        });
      });
      villageSign = () => template((b) => {
        cyl(b, -0.55, 0, 0, 0.04, 0.04, 2, 6, GREY);
        cyl(b, 0.55, 0, 0, 0.04, 0.04, 2, 6, GREY);
        faces(b, (f) => {
          poly(b, rect(-0.95, 1.65, 0.95, 2.45), BLACK2, 0.03, f);
          poly(b, rect(-0.9, 1.7, 0.9, 2.4), WHITE2, 0.045, f);
          poly(b, rect(-0.55, 1.82, 0.55, 2), BLACK2, 0.06, f);
          poly(b, rect(-0.3, 2.08, 0.3, 2.22), BLACK2, 0.06, f);
          poly(b, [[-0.36, 2.22], [0, 2.34], [0.36, 2.22]], RED, 0.06, f);
        });
      });
      arrowSign = () => template((b) => {
        cyl(b, -0.8, 0, 0, 0.04, 0.04, 1.9, 6, GREY);
        cyl(b, 0.8, 0, 0, 0.04, 0.04, 1.9, 6, GREY);
        faces(b, (f) => {
          poly(b, rect(-1.2, 1.5, 1.2, 2.3), WHITE2, 0.03, f);
          poly(b, rect(-1.14, 1.56, 1.14, 2.24), BLUE, 0.045, f);
          poly(b, rect(-0.7, 1.86, 0.35, 1.96), WHITE2, 0.06, f);
          poly(b, [[0.2, 1.7], [0.85, 1.91], [0.2, 2.12]], WHITE2, 0.06, f);
        });
      });
      T2 = null;
      tpl = () => T2 || (T2 = { s30: speedSign(30), s50: speedSign(50), s70: speedSign(70), s90: speedSign(90), curve: curveSign(), stop: stopSign(), village: villageSign(), arrow: arrowSign() });
      SPACING = 230;
    }
  });

  // common/world/houses.js
  function kindFor(biome, a, village3) {
    switch (biome) {
      case "plains":
        return village3 ? a < 0.62 ? "house" : a < 0.82 ? "barn" : null : a < 0.3 ? "house" : a < 0.55 ? "barn" : null;
      case "forest":
      case "birch":
        return a < 0.55 ? "cabin" : a < 0.8 ? "house" : null;
      case "taiga":
        return a < 0.65 ? "cabinS" : a < 0.8 ? "house" : null;
      case "snow":
        return a < 0.45 ? "igloo" : a < 0.85 ? "cabinS" : null;
      case "desert":
        return a < 0.9 ? "adobe" : null;
      case "savanna":
        return a < 0.55 ? "hut" : a < 0.9 ? "adobe" : null;
      case "jungle":
        return a < 0.85 ? "hutJ" : null;
      case "badlands":
        return a < 0.9 ? "west" : null;
      case "swamp":
        return a < 0.6 ? "stilt" : a < 0.85 ? "cabin" : null;
      default:
        return null;
    }
  }
  function libTpl(M, kind, h2) {
    const list = LIBH[kind];
    if (!M || !M.ready || !list || !list.every((n) => M.has(n))) return null;
    const t = M.get(list[Math.floor(h2 * list.length) % list.length]);
    return { t, hx: t.w / 2, hz: t.d / 2, top: t.h, r: 0 };
  }
  function roadsideHouses(env2) {
    const { b, x0, z0, cell } = env2;
    const put2 = (idx, k, vertical2) => {
      const village3 = hash2(idx, Math.floor(k / 5), 801 + (vertical2 ? 0 : 7)) > 0.6;
      const h2 = hash2(idx, k, 811 + (vertical2 ? 0 : 3));
      if (h2 > (village3 ? 0.75 : 0.22)) return;
      const t = (k + 0.15 + 0.7 * hash2(idx, k, 812)) * SPACING2;
      const side = hash2(idx, k, 813) > 0.5 ? 1 : -1;
      let x, z, tx, tz;
      if (vertical2) {
        x = roadX(idx, t);
        z = t;
        const dx = roadX(idx, t + 1) - roadX(idx, t - 1), l = Math.hypot(dx, 2);
        tx = dx / l;
        tz = 2 / l;
      } else {
        z = roadZ(idx, t);
        x = t;
        const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1), l = Math.hypot(2, dz);
        tx = 2 / l;
        tz = dz / l;
      }
      const off = (isHwy(idx) ? HWY_HALF : 3.3) + 16 + 18 * hash2(idx, k, 814), px = x + -tz * off * side, pz = z + tx * off * side;
      if (px < x0 + 6 || px >= x0 + cell - 6 || pz < z0 + 6 || pz >= z0 + cell - 6) return;
      const y = heightAt(px, pz);
      if (y < SEA + 1.6 || flatLand(px, pz) < 0.5) return;
      const biome = biomeAt(px, pz, y), kind = kindFor(biome, hash2(idx, k, 815), village3);
      if (!kind) return;
      if (settlementNear(px, pz) || settlementNear(px + 40, pz) || settlementNear(px - 40, pz) || settlementNear(px, pz + 40) || settlementNear(px, pz - 40)) return;
      const n = nearestRoad(px, pz);
      if (n.d < off * 0.7 || n.d > off + 6) return;
      for (const [ex, ez] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) if (Math.abs(heightAt(px + ex, pz + ez) - y) > 2.2) return;
      const tpl2 = libTpl(env2.M, kind, hash2(idx, k, 816));
      if (!tpl2) return;
      const qx = -tz * side, qz = tx * side;
      const yaw = Math.round(Math.atan2(-qx, -qz) / (Math.PI / 2)) * (Math.PI / 2);
      const ca = Math.round(Math.sin(yaw)), sa = Math.round(Math.cos(yaw));
      const ground = y + 0.05;
      b.add(tpl2.t, px - x0, ground, pz - z0, yaw);
      env2.excl.push(px, pz, (tpl2.r || Math.max(tpl2.hx, tpl2.hz)) + 5);
      if (tpl2.r) env2.circles.push(px, pz, tpl2.r, ground + tpl2.top);
      else {
        const swap = Math.abs(ca) === 1;
        env2.boxes.push(px, pz, swap ? tpl2.hz : tpl2.hx, swap ? tpl2.hx : tpl2.hz, ground + tpl2.top);
      }
    };
    const run = (vertical2, idx) => {
      const lo = vertical2 ? z0 : x0;
      for (let k = Math.floor((lo - 40) / SPACING2); k <= Math.ceil((lo + cell + 40) / SPACING2); k++) put2(idx, k, vertical2);
    };
    for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + cell + 60) / S); i++) run(true, i);
    for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + cell + 60) / S); j++) run(false, j);
  }
  var SPACING2, LIBH;
  var init_houses = __esm({
    "common/world/houses.js"() {
      init_terrain();
      init_shape();
      init_noise();
      init_roads();
      SPACING2 = 120;
      LIBH = {
        house: ["lib_v_house4", "lib_v_house3", "lib_v_house1", "lib_v_house4"],
        cabin: ["lib_v_house3", "lib_v_house1"],
        cabinS: ["lib_v_house3", "lib_v_house1"],
        barn: ["lib_f_barn", "lib_f_small", "lib_f_open", "lib_f_barn", "lib_f_silo", "lib_f_siloh", "lib_f_mill", "lib_f_coop"],
        igloo: ["lib_v_house4", "lib_v_house3"],
        adobe: ["lib_v_house4", "lib_v_house3", "lib_v_house1"],
        hut: ["lib_v_gazebo", "lib_v_house4"],
        hutJ: ["lib_v_gazebo"],
        west: ["lib_f_open", "lib_f_coop", "lib_v_house4", "lib_f_open"],
        stilt: ["lib_v_house4", "lib_v_gazebo"]
      };
    }
  });

  // common/world/vegetation/goofy.js
  function perturb(geo2, amp, seed) {
    const p = geo2.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + amp * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 1.9 + seed * 1.7);
      p.setXYZ(i, x * f, y * f, z * f);
    }
    return geo2;
  }
  function makeGoofyTemplates(THREE2) {
    const o = new THREE2.Object3D();
    const M4 = (x, y, z, rx, ry, rz, sx, sy, sz) => {
      o.position.set(x, y, z);
      o.rotation.set(rx || 0, ry || 0, rz || 0);
      o.scale.set(sx === void 0 ? 1 : sx, sy === void 0 ? 1 : sy, sz === void 0 ? 1 : sz);
      o.updateMatrix();
      return o.matrix.clone();
    };
    const TR = (x, y, z) => M4(x, y, z);
    function merged(parts, minY, H, solidR) {
      const pos = [], col = [];
      for (const part of parts) {
        const g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
        g.applyMatrix4(part.m);
        const a = g.attributes.position;
        for (let t = 0; t < a.count; t += 3) {
          const cx = (a.getX(t) + a.getX(t + 1) + a.getX(t + 2)) / 3, cy = (a.getY(t) + a.getY(t + 1) + a.getY(t + 2)) / 3, cz = (a.getZ(t) + a.getZ(t + 1) + a.getZ(t + 2)) / 3;
          const rf = 0.88 + 0.24 * gh2(Math.floor(cx * 40), Math.floor(cz * 40) + Math.floor(cy * 40) * 7);
          for (let v = 0; v < 3; v++) {
            const y = a.getY(t + v);
            pos.push(a.getX(t + v), y, a.getZ(t + v));
            const k = (0.62 + 0.55 * clamp6((y - minY) / H, 0, 1)) * rf;
            col.push(lg(part.c[0] * k), lg(part.c[1] * k), lg(part.c[2] * k));
          }
        }
      }
      const geo2 = new THREE2.BufferGeometry();
      geo2.setAttribute("position", new THREE2.Float32BufferAttribute(pos, 3));
      geo2.computeVertexNormals();
      return { n: pos.length / 3, pos: new Float32Array(pos), nor: new Float32Array(geo2.attributes.normal.array), col: new Float32Array(col), r: solidR, h: H };
    }
    const BROWN = [0.3, 0.2, 0.12], LEAF = [0.14, 0.4, 0.18], LEAF2 = [0.22, 0.5, 0.2];
    const Cyl = (a, b, h2, s) => new THREE2.CylinderGeometry(a, b, h2, s), Cone = (r, h2, s) => new THREE2.ConeGeometry(r, h2, s), Ico = (r, d) => new THREE2.IcosahedronGeometry(r, d);
    const T5 = {};
    T5.pine = merged([{ geo: Cyl(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN }, { geo: Cone(3, 4.2, 8), m: TR(0, 3.5, 0), c: LEAF }, { geo: Cone(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: LEAF }, { geo: Cone(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: LEAF }, { geo: Cone(0.85, 2.6, 8), m: TR(0, 9, 0), c: LEAF }], 0, 10.3, 0.5);
    T5.snowpine = merged([{ geo: Cyl(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN }, { geo: Cone(3, 4.2, 8), m: TR(0, 3.5, 0), c: [0.5, 0.66, 0.58] }, { geo: Cone(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: [0.78, 0.86, 0.84] }, { geo: Cone(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: [0.86, 0.92, 0.92] }, { geo: Cone(0.85, 2.6, 8), m: TR(0, 9, 0), c: [0.95, 0.98, 1] }], 0, 10.3, 0.5);
    T5.oak = merged([{ geo: Cyl(0.35, 0.55, 3.6, 7), m: TR(0, 1.8, 0), c: BROWN }, { geo: perturb(Ico(2.9, 1), 0.16, 1), m: TR(0, 5.9, 0), c: LEAF2 }, { geo: perturb(Ico(2.3, 1), 0.16, 2.3), m: TR(1.7, 5, 0.9), c: LEAF2 }, { geo: perturb(Ico(2.4, 1), 0.16, 3.7), m: TR(-1.6, 5.3, -1), c: LEAF2 }, { geo: perturb(Ico(2, 1), 0.16, 4.9), m: TR(0.3, 7.6, 0.3), c: LEAF2 }], 0, 9.7, 0.6);
    const BL = [0.3, 0.46, 0.14];
    T5.birch = merged([{ geo: Cyl(0.2, 0.3, 5.2, 6), m: TR(0, 2.6, 0), c: [0.88, 0.87, 0.8] }, { geo: perturb(Ico(2.1, 1), 0.14, 6.1), m: TR(0, 6.2, 0), c: BL }, { geo: perturb(Ico(1.7, 1), 0.14, 7.2), m: TR(1.2, 5.4, 0.6), c: BL }, { geo: perturb(Ico(1.7, 1), 0.14, 8.3), m: TR(-1.1, 5.6, -0.7), c: BL }, { geo: perturb(Ico(1.5, 1), 0.14, 9.4), m: TR(0.1, 7.5, 0.1), c: BL }], 0, 8.6, 0.4);
    const CA = [0.2, 0.5, 0.25];
    T5.cactus = merged([{ geo: Cyl(0.45, 0.5, 4.2, 8), m: TR(0, 2.1, 0), c: CA }, { geo: Ico(0.46, 1), m: TR(0, 4.2, 0), c: CA }, { geo: Cyl(0.28, 0.3, 1.3, 7), m: M4(0.85, 2.4, 0, 0, 0, Math.PI / 2), c: CA }, { geo: Cyl(0.26, 0.28, 1.4, 7), m: TR(1.5, 3.1, 0), c: CA }, { geo: Ico(0.27, 1), m: TR(1.5, 3.8, 0), c: CA }, { geo: Cyl(0.26, 0.28, 1.2, 7), m: M4(-0.75, 1.7, 0, 0, 0, Math.PI / 2), c: CA }, { geo: Cyl(0.24, 0.26, 1.2, 7), m: TR(-1.35, 2.3, 0), c: CA }, { geo: Ico(0.25, 1), m: TR(-1.35, 2.9, 0), c: CA }], 0, 4.7, 0.65);
    {
      const parts = [{ geo: Cyl(0.28, 0.34, 2.9, 6), m: M4(0, 1.4, 0, 0, 0, 0.05), c: BROWN }, { geo: Cyl(0.24, 0.28, 2.7, 6), m: M4(0.25, 4.1, 0, 0, 0, 0.1), c: BROWN }, { geo: Cyl(0.2, 0.24, 2.4, 6), m: M4(0.7, 6.6, 0, 0, 0, 0.18), c: BROWN }];
      for (let i = 0; i < 7; i++) {
        const g = Cone(0.55, 4.4, 4);
        g.translate(0, 2.2, 0);
        parts.push({ geo: g, m: M4(1.1, 7.9, 0, 0, i / 7 * Math.PI * 2, -(Math.PI / 2 + 0.45), 1, 1, 0.3), c: [0.2, 0.55, 0.18] });
      }
      T5.palm = merged(parts, 0, 9, 0.4);
    }
    T5.jungle = merged([{ geo: Cyl(0.5, 0.85, 11, 7), m: TR(0, 5.5, 0), c: BROWN }, { geo: perturb(Ico(4.4, 1), 0.12, 2), m: M4(0, 11.6, 0, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }, { geo: perturb(Ico(3.4, 1), 0.12, 3), m: M4(3.4, 10.2, 1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }, { geo: perturb(Ico(3.2, 1), 0.12, 4), m: M4(-3.1, 10.6, -1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }], 0, 14, 0.8);
    T5.acacia = merged([{ geo: Cyl(0.25, 0.4, 5.5, 6), m: M4(0, 2.7, 0, 0, 0, 0.1), c: BROWN }, { geo: perturb(Ico(3.8, 1), 0.12, 5), m: M4(0.5, 5.9, 0, 0, 0, 0, 1.4, 0.28, 1.4), c: [0.42, 0.5, 0.18] }, { geo: perturb(Ico(2.4, 1), 0.12, 6), m: M4(-1.5, 5.3, 0.8, 0, 0, 0, 1, 0.3, 1), c: [0.42, 0.5, 0.18] }], 0, 7, 0.5);
    T5.rock = merged([{ geo: perturb(Ico(1, 0), 0.35, 5.5), m: TR(0, 0.4, 0), c: [0.48, 0.47, 0.46] }], -0.6, 2, 0);
    T5.dead = T5.cactus;
    T5.stump = T5.rock;
    T5.log = T5.rock;
    T5.snowstump = T5.rock;
    T5.bushS = T5.oak;
    T5.rockS = T5.rock;
    T5.rockM = T5.rock;
    T5.flower = merged([{ geo: Cyl(0.03, 0.04, 0.5, 4), m: TR(0, 0.25, 0), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.2, 0), m: TR(0, 0.55, 0), c: [1, 1, 1] }, { geo: Cyl(0.03, 0.04, 0.4, 4), m: TR(0.3, 0.2, 0.15), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.17, 0), m: TR(0.3, 0.45, 0.15), c: [1, 1, 1] }, { geo: Cyl(0.03, 0.04, 0.35, 4), m: TR(-0.25, 0.17, -0.2), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.16, 0), m: TR(-0.25, 0.4, -0.2), c: [1, 1, 1] }], 0, 0.8, 0);
    {
      const parts = [{ geo: Cyl(0.4, 0.65, 4.2, 7), m: M4(0, 2.1, 0, 0, 0, 0.06), c: [0.28, 0.2, 0.14] }, { geo: perturb(Ico(3.7, 1), 0.12, 5), m: M4(0.2, 5.4, 0, 0, 0, 0, 1.2, 0.55, 1.2), c: [0.2, 0.36, 0.15] }];
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2;
        parts.push({ geo: Cyl(0.05, 0.08, 3, 4), m: TR(Math.cos(a) * 3.3, 3.5, Math.sin(a) * 3.3), c: [0.22, 0.4, 0.16] });
      }
      T5.willow = merged(parts, 0, 8, 0.6);
    }
    {
      const parts = [];
      for (let i = 0; i < 6; i++) {
        const g = Cone(0.06, 0.75, 3);
        g.translate(0, 0.37, 0);
        parts.push({ geo: g, m: M4(Math.cos(i * 1.05) * 0.1, 0, Math.sin(i * 1.05) * 0.1, Math.sin(i * 2.3) * 0.35, i, Math.cos(i * 1.7) * 0.35), c: [0.32, 0.62, 0.2] });
      }
      T5.grass = merged(parts, 0, 0.8, 0);
    }
    T5.bush = T5.oak;
    return T5;
  }
  function vegKind(b, r) {
    switch (b) {
      case B_TUNDRA:
        return "snowpine";
      case B_TAIGA:
        return r < 0.85 ? "snowpine" : "pine";
      case B_PLAINS:
        return r < 0.7 ? "oak" : "birch";
      case B_FOREST:
        return r < 0.5 ? "oak" : r < 0.65 ? "pine" : "birch";
      case B_JUNGLE:
        return r < 0.55 ? "jungle" : r < 0.8 ? "palm" : "oak";
      case B_SAVANNA:
        return r < 0.85 ? "acacia" : "oak";
      case B_DESERT:
        return r < 0.6 ? "cactus" : r < 0.75 ? "dead" : "palm";
      case B_SWAMP:
        return r < 0.6 ? "willow" : r < 0.75 ? "dead" : "oak";
      case B_BADLANDS:
        return r < 0.5 ? "dead" : "cactus";
      case B_BIRCH:
        return r < 0.9 ? "birch" : "oak";
      default:
        return "cactus";
    }
  }
  function leafTint(b, rng2, kind) {
    const s = 0.85 + rng2() * 0.35;
    if (kind === "pine") return [s * (0.95 + rng2() * 0.1), s, s * (0.95 + rng2() * 0.15)];
    if (kind === "snowpine") {
      const q = 0.95 + rng2() * 0.1;
      return [q, q, q];
    }
    if (kind === "cactus") return [s * 0.95, s, s * 0.9];
    if (kind === "palm") return [s, s * 1.05, s * 0.9];
    if (kind === "jungle") return [s * 0.8, s * 1.15, s * 0.8];
    if (kind === "acacia") return [s * 1.05, s, s * 0.8];
    if (kind === "rock") {
      if (b === B_DESERT || b === B_BADLANDS) return [1.4 * s, 1.05 * s, 0.75 * s];
      if (b === B_TUNDRA || b === B_TAIGA) return [1.1 * s, 1.15 * s, 1.2 * s];
      return [s, s * 0.98, s * 0.95];
    }
    if (kind === "willow") return [s * 0.8, s * 0.95, s * 0.7];
    if (kind === "birch") {
      const v2 = rng2();
      return v2 < 0.12 ? [1.55, 1.35, 0.5] : v2 < 0.2 ? [1.7, 0.95, 0.4] : v2 < 0.26 ? [1.5, 0.6, 0.35] : [s * 1.2, s * 1.4, s * 1];
    }
    if (kind === "grass") {
      if (b === B_SAVANNA || b === B_DESERT || b === B_BADLANDS) return [1.9 * s, 1.5 * s, 0.7];
      if (b <= B_TAIGA) return [1.7, 1.7, 1.6];
      if (b === B_SWAMP) return [0.65 * s, 0.85 * s, 0.55 * s];
      return [s * 0.95, s * (1 + rng2() * 0.25), s * 0.8];
    }
    if (b <= B_TAIGA) return [2.6 + rng2() * 0.3, 1.9, 2.7];
    if (b === B_SAVANNA || b === B_DESERT || b === B_BADLANDS) return [1.7 * s, 1.25 * s, 0.65];
    if (b === B_JUNGLE) return [0.7 * s, 1.2 * s, 0.7 * s];
    const v = rng2();
    if (v < 0.09) return [1.9, 0.85, 0.3];
    if (v < 0.2) return [1.35, 1.1, 0.55];
    if (v < 0.3) return [0.75, 0.95, 0.9];
    return [s, s * (1 + rng2() * 0.1), s * 0.95];
  }
  function scatterGoofy(env2, h2, density, G_T) {
    const { b, x0, z0, N: N2, STEP: STEP6 } = env2, CELL2 = env2.cell;
    const rng2 = mulberry322((gh2(Math.floor(x0 / CELL2), Math.floor(z0 / CELL2)) * 4294967296 | 0) + 12345);
    const ex = env2.excl, ok = (x, z) => {
      for (let e = 0; e < ex.length; e += 3) {
        const dx = x - ex[e], dz = z - ex[e + 1];
        if (dx * dx + dz * dz < ex[e + 2] * ex[e + 2]) return false;
      }
      return true;
    };
    const hAt = (x, z) => {
      const fi = (x - x0) / STEP6, fj = (z - z0) / STEP6, i = clamp6(Math.floor(fi), 0, N2 - 1), j = clamp6(Math.floor(fj), 0, N2 - 1), u = fi - i, v = fj - j;
      const A = h2(i, j), B3 = h2(i + 1, j), C2 = h2(i, j + 1), D = h2(i + 1, j + 1);
      if ((i + j & 1) === 0) return u >= v ? A + (B3 - A) * u + (D - B3) * v : A + (C2 - A) * v + (D - C2) * u;
      return u + v <= 1 ? A + (B3 - A) * u + (C2 - A) * v : D + (C2 - D) * (1 - u) + (B3 - D) * (1 - v);
    };
    const sit = (x, z, y, w, l, yaw, max) => {
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      let low = y;
      for (const [a, c] of [[-w, -l], [w, -l], [-w, l], [w, l]]) low = Math.min(low, hAt(x + a * cs + c * sn, z - a * sn + c * cs));
      return Math.max(low, y - max);
    };
    const near = (x, z, margin) => {
      const r = nearestRoad(x, z);
      if (r.d < r.half + margin && roadAllowed(x, z) > 0.2) return true;
      const s = settlementNear(x, z);
      return !!(s && settlementWeight(x, z, s) > 0.02);
    };
    const put2 = (kind, x, z, y, sx, sy, sz, dy, tint2, yaw) => {
      const tp = G_T[kind], m = tp.alt ? tp.alt[Math.floor(gh2(Math.floor(x * 3.1), Math.floor(z * 3.1)) * tp.alt.length)] : tp;
      const c = tint2 ? m.lib ? gtl(tint2) : gt(tint2) : null, lx = x - x0, lz = z - z0;
      if (env2.far) {
        b.add(treeLod(m, kind, true), lx, (env2.ground ? Math.min(y, env2.ground(lx, lz)) : y) + dy, lz, yaw, sx, sy, c, sz);
        return;
      }
      const small = kind === "grass" || kind === "flower";
      if (!env2.vf || !(small || LOD_KINDS.has(kind))) {
        b.add(m, lx, y + dy, lz, yaw, sx, sy, c, sz);
        return;
      }
      env2.vf.add(m, lx, y + dy, lz, yaw, sx, sy, c, sz);
      if (!small) env2.vl.add(treeLod(m, kind), lx, y + dy, lz, yaw, sx, sy, c, sz);
    };
    const own = (x, z) => mulberry322(gh2(Math.floor(x * 10), Math.floor(z * 10)) * 4294967296 | 0);
    let count = 0;
    for (let t = 0; t < 70 && count < 38; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick4 = rng2(), kr = rng2(), s = 0.75 + rng2() * 0.85, ry = rng2() * 6.283;
      if (near(x, z, 6.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -9 || hg > 66) continue;
      if (Math.abs(hAt(x + 2, z) - y) / 2 > 0.7) continue;
      biomeWeights(x, z);
      const bi = roulette(pick4);
      if (keep > DENS[bi] * 1.25 * density) continue;
      const kind = hg > 38 && bi !== B_DESERT && bi !== B_BADLANDS ? bi <= B_TAIGA ? "snowpine" : "pine" : vegKind(bi, kr);
      const r2 = own(x, z);
      const sc = kind === "jungle" ? s * 1.15 : kind === "cactus" || kind === "dead" ? 0.7 + r2() * 0.7 : s, syy = sc * (0.9 + r2() * 0.3);
      put2(kind, x, z, y, sc, syy, sc, -0.15, kind === "dead" ? null : leafTint(bi, r2, kind), ry);
      env2.circles.push(x, z, (kind === "jungle" ? 0.8 : 0.55) * sc + 0.1, y + G_T[kind].h * syy);
      count++;
    }
    for (let t = 0, ns = 0; t < 50 && ns < 8; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick4 = rng2(), s = 0.9 + rng2() * 0.6, ry = rng2() * 6.283, v = rng2();
      if (near(x, z, 6) || !ok(x, z)) continue;
      const y = hAt(x, z);
      if (y < 0.5 || y > 3.4 || Math.abs(hAt(x + 2, z) - y) / 2 > 0.5) continue;
      biomeWeights(x, z);
      const bi = roulette(pick4);
      if (bi <= B_TAIGA || keep > 0.4 * density) continue;
      if ((bi === B_JUNGLE || bi === B_SAVANNA || bi === B_DESERT) && v < 0.75) {
        const r2 = own(x, z);
        put2("palm", x, z, y, s, s * (0.95 + r2() * 0.3), s, -0.15, leafTint(bi, r2, "palm"), ry);
        env2.circles.push(x, z, 0.45 * s, y + G_T.palm.h * s);
        ns++;
      } else if (!env2.far) {
        const r2 = own(x, z);
        for (let q = 0; q < 3; q++) put2("grass", x + (r2() - 0.5) * 2, z + (r2() - 0.5) * 2, y, 1.1, 2.2 + r2() * 1.2, 1.1, -0.05, leafTint(bi, r2, "grass"), r2() * 6.283);
        ns++;
      }
    }
    if (env2.far) return;
    let nb = 0;
    for (let t = 0; t < 32 && nb < 18; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick4 = rng2(), s = 0.28 + rng2() * 0.3, ry = rng2() * 6.283;
      if (near(x, z, 3.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -9 || hg > 60) continue;
      biomeWeights(x, z);
      const bi = roulette(pick4);
      if (keep > BUSHD[bi] * density) continue;
      put2(bi <= B_TAIGA ? "bushS" : "bush", x, z, y, s * 1.5, s, s * 1.5, -0.1, bi <= B_TAIGA ? null : leafTint(bi, rng2, "oak"), ry);
      nb++;
    }
    let nf = 0;
    for (let t = 0; t < 51 && nf < 18; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick4 = rng2(), s = 0.9 + rng2() * 0.9, ry = rng2() * 6.283, ci = Math.floor(rng2() * FLOWER_COLORS.length);
      if (near(x, z, 1.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -8 || hg > 55) continue;
      biomeWeights(x, z);
      const bi = roulette(pick4);
      if (keep > FLOWD[bi] * density) continue;
      put2("flower", x, z, y, s, s, s, -0.05, FLOWER_COLORS[ci], ry);
      nf++;
    }
    let ng = 0;
    for (let t = 0; t < 90 && ng < 58; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick4 = rng2(), s = 0.8 + rng2() * 0.9, ry = rng2() * 6.283;
      if (near(x, z, 1.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -8 || hg > 50) continue;
      biomeWeights(x, z);
      const bi = roulette(pick4);
      if (keep > GRASSD[bi] * density) continue;
      const reed = bi === B_SWAMP ? 2.3 : 1;
      put2("grass", x, z, y, s * (reed > 1 ? 1.1 : 1), s * (0.8 + rng2() * 0.6) * reed, s * (reed > 1 ? 1.1 : 1), -0.05, leafTint(bi, rng2, "grass"), ry);
      ng++;
    }
    let nr = 0;
    for (let t = 0; t < 36 && nr < 14; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick4 = rng2(), s = 0.7 + rng2() * 2.6, ry = rng2() * 6.283, sy = 0.55 + rng2() * 0.5, sz = 0.8 + rng2() * 0.5;
      if (near(x, z, 3.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -9) continue;
      biomeWeights(x, z);
      const bi = roulette(pick4);
      if (keep > (hg > 35 ? 0.55 : ROCKD[bi]) * Math.max(density, 0.5)) continue;
      const tall = bi === B_BADLANDS ? 1.8 + rng2() * 2.4 : 1;
      const rk = bi <= B_TAIGA || hg > 38 ? "rockS" : (bi === B_FOREST || bi === B_JUNGLE || bi === B_SWAMP || bi === B_BIRCH) && keep < 0.02 ? "rockM" : "rock";
      const yr = sit(x, z, y, 0.85 * s, 0.9 * s * sz, ry, 0.6 * s);
      put2(rk, x, z, yr, s, s * sy * tall, s * sz, -0.2 * s, leafTint(bi, rng2, "rock"), ry);
      nr++;
      if (s > 1.4) env2.circles.push(x, z, 0.9 * s, yr + Math.max(0.6, 1.5 * sy * tall - 0.2) * s);
    }
    for (let t = 0, nl = 0; t < 30 && nl < 8; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick4 = rng2(), s = 0.8 + rng2() * 0.7, ry = rng2() * 6.283, kd = rng2();
      if (near(x, z, 3.5) || !ok(x, z)) continue;
      const y = hAt(x, z);
      biomeWeights(x, z);
      const bi = roulette(pick4);
      if (keep > LOGD[bi] * density) continue;
      const kind = bi <= B_TAIGA ? "snowstump" : kd < 0.5 ? "stump" : "log";
      const yl = kind === "log" ? sit(x, z, y, 0.4 * s, 1.5 * s, ry, 0.5 * s) : sit(x, z, y, 0.8 * s, 0.65 * s, ry, 0.4 * s);
      put2(kind, x, z, yl, s, s, s, -0.08, null, ry);
      nl++;
      if (kind === "stump") env2.circles.push(x, z, 0.6 * s, yl + 0.7 * s);
    }
  }
  var G3, lg, DENS, GRASSD, BUSHD, FLOWD, ROCKD, LOGD, FLOWER_COLORS, gtl, gt;
  var init_goofy2 = __esm({
    "common/world/vegetation/goofy.js"() {
      init_relief();
      init_roads();
      init_shape();
      init_tree_lod();
      G3 = 2.2;
      lg = (v) => Math.pow(v, G3);
      DENS = [0.07, 0.55, 0.11, 0.75, 0.88, 0.13, 0.025, 8e-3, 0.62, 0.85];
      GRASSD = [0.05, 0.2, 0.85, 0.55, 0.7, 0.7, 0.02, 0.04, 0.7, 0.85];
      BUSHD = [0.02, 0.25, 0.1, 0.35, 0.5, 0.1, 0.04, 0.02, 0.35, 0.3];
      FLOWD = [0.05, 0, 0.95, 0.3, 0.15, 0.1, 0, 0, 0.05, 0.6];
      ROCKD = [0.3, 0.06, 0.04, 0.05, 0.04, 0.08, 0.22, 0.6, 0.05, 0.03];
      LOGD = [0.1, 0.3, 0.05, 0.35, 0.1, 0, 0, 0, 0.3, 0.3];
      FLOWER_COLORS = [[1.5, 0.2, 0.2], [1.6, 1.4, 0.2], [1.3, 1.3, 1.3], [1.6, 0.8, 0.2]];
      gtl = (t) => [lg(1 + (t[0] - 1) * 0.45), lg(1 + (t[1] - 1) * 0.45), lg(1 + (t[2] - 1) * 0.45)];
      gt = (t) => [lg(t[0]), lg(t[1]), lg(t[2])];
    }
  });

  // common/world/cell.js
  function createCellBuilder(ctx2, deps) {
    const THREE2 = ctx2.THREE;
    const T5 = deps.templates;
    const mat = deps.materials, prof = deps.profile, F = deps.features;
    const N2 = prof.res, STEP6 = CELL / N2, M = N2 + 3;
    return function* build(cx, cz) {
      const x0 = cx * CELL, z0 = cz * CELL, gv = deps.gen ? { ...deps.gen() } : null;
      const b = new MeshBuilder(8192), win = new MeshBuilder(256);
      const env2 = { b, win, x0, z0, cell: CELL, boxes: [], circles: [], lamps: [], wedges: [], T: T5, excl: [], G: deps.gtemplates, M: deps.models, far: !!deps.far, N: N2, STEP: STEP6 };
      const H = new Float32Array(M * M);
      for (let j = 0; j < M; j++) {
        for (let i = 0; i < M; i++) H[j * M + i] = heightAt(x0 + (i - 1) * STEP6, z0 + (j - 1) * STEP6);
        if ((j & 3) === 3) yield;
      }
      const h2 = (i, j) => H[(j + 1) * M + (i + 1)];
      const V3 = N2 + 1, VN = new Float32Array(V3 * V3 * 3), VC = new Array(V3 * V3), cc = [0, 0, 0];
      for (let j = 0; j < V3; j++) {
        for (let i = 0; i < V3; i++) {
          const gx = (h2(i - 1, j) - h2(i + 1, j)) / (2 * STEP6), gz = (h2(i, j - 1) - h2(i, j + 1)) / (2 * STEP6), l = Math.hypot(gx, 1, gz), k = j * V3 + i;
          VN[k * 3] = gx / l;
          VN[k * 3 + 1] = 1 / l;
          VN[k * 3 + 2] = gz / l;
          groundColor(x0 + i * STEP6, z0 + j * STEP6, h2(i, j), 1 / l, cc);
          VC[k] = [cc[0], cc[1], cc[2]];
        }
        if ((j & 1) === 1) yield;
      }
      const tv = (i, j) => (j * V3 + i) * 3;
      for (let j = 0; j < N2; j++) {
        for (let i = 0; i < N2; i++) {
          const ax = i * STEP6, az = j * STEP6, bx = ax + STEP6, dz = az + STEP6;
          const A = h2(i, j), B3 = h2(i + 1, j), C2 = h2(i + 1, j + 1), D = h2(i, j + 1);
          const ia = tv(i, j), ib = tv(i + 1, j), ic = tv(i + 1, j + 1), id = tv(i, j + 1);
          const ca = VC[j * V3 + i], cb = VC[j * V3 + i + 1], c_ = VC[(j + 1) * V3 + i + 1], cd = VC[(j + 1) * V3 + i];
          const n = VN;
          if ((i + j & 1) === 0) {
            b.tris(ax, A, az, ax, D, dz, bx, C2, dz, n[ia], n[ia + 1], n[ia + 2], n[id], n[id + 1], n[id + 2], n[ic], n[ic + 1], n[ic + 2], ca, cd, c_);
            b.tris(ax, A, az, bx, C2, dz, bx, B3, az, n[ia], n[ia + 1], n[ia + 2], n[ic], n[ic + 1], n[ic + 2], n[ib], n[ib + 1], n[ib + 2], ca, c_, cb);
          } else {
            b.tris(ax, A, az, ax, D, dz, bx, B3, az, n[ia], n[ia + 1], n[ia + 2], n[id], n[id + 1], n[id + 2], n[ib], n[ib + 1], n[ib + 2], ca, cd, cb);
            b.tris(bx, B3, az, ax, D, dz, bx, C2, dz, n[ib], n[ib + 1], n[ib + 2], n[id], n[id + 1], n[id + 2], n[ic], n[ic + 1], n[ic + 2], cb, cd, c_);
          }
        }
      }
      yield;
      roads(b, x0, z0, (lx, lz) => meshAt(H, M, STEP6, lx, lz));
      yield;
      if (F.ramps || F.pads) features(env2, cx, cz, F);
      if (F.signs !== false && !deps.far) roadsideSigns(env2);
      if (F.houses !== false && !deps.far && F.villages) roadsideHouses(env2);
      if (deps.far) env2.deco = new MeshBuilder(256);
      if (F.villages || deps.far && F.silhouettes) buildSettlements(env2);
      yield;
      if (F.sites) makeSites(env2, h2);
      if (deps.decorate) deps.decorate(env2, h2);
      yield;
      env2.far = !!deps.far;
      const np = deps.nearProfile || prof, density = (ctx2.perf && ctx2.perf.tier ? ctx2.perf.tier.density : 1) * np.vegetation * (deps.thin ? deps.thin() : 1);
      if (F.vegetation && !deps.far) {
        env2.vf = new MeshBuilder(8192);
        env2.vl = new MeshBuilder(1024);
        scatterGoofy(env2, h2, density, deps.gtemplates);
      }
      if (F.vegetation && deps.far) {
        const res = np.res, step = CELL / res, memo = /* @__PURE__ */ new Map();
        const hn = (i, j) => {
          const k = j * 1e3 + i;
          let v = memo.get(k);
          if (v === void 0) memo.set(k, v = heightAt(x0 + i * step, z0 + j * step));
          return v;
        };
        scatterGoofy({ ...env2, b: env2.deco, N: res, STEP: step, ground: (lx, lz) => meshAt(H, M, STEP6, lx, lz) }, hn, density, deps.gtemplates);
      }
      const group = new THREE2.Group();
      let all = b, lod = null, ground = 0;
      if (env2.deco && env2.deco.n) {
        ground = b.n;
        b.append(env2.deco);
      }
      if (env2.vf && env2.vf.n) {
        lod = { detail: env2.vf.n, base: b.n, far: env2.vl.n };
        all = env2.vf;
        all.append(b);
        all.append(env2.vl);
      }
      const geo2 = all.build(THREE2);
      if (lod) {
        geo2.userData.lod = lod;
        geo2.setDrawRange(0, lod.detail + lod.base);
      }
      if (ground) geo2.userData.ground = ground;
      const mesh = new THREE2.Mesh(geo2, mat.world);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      if (win.n) {
        const w = new THREE2.Mesh(win.build(THREE2), mat.windows);
        w.matrixAutoUpdate = false;
        group.add(w);
      }
      group.userData.tris = (lod ? lod.detail + lod.base : b.n) / 3 + win.n / 3;
      if (gv) {
        group.userData.genSet = gv.set;
        group.userData.genNat = gv.nat;
      }
      group.userData.colliders = { circles: env2.circles, boxes: env2.boxes, wedges: env2.wedges };
      deps.colliders.set(cx, cz, group.userData.colliders);
      if (deps.lamps && env2.lamps.length) deps.lamps.set(cx + "," + cz, env2.lamps);
      return group;
    };
  }
  function meshAt(H, M, STEP6, lx, lz) {
    const N2 = M - 3, lim = N2 + 1 - 1e-6, gx = Math.max(-1, Math.min(lim, lx / STEP6)), gz = Math.max(-1, Math.min(lim, lz / STEP6)), i = Math.floor(gx), j = Math.floor(gz), fx2 = gx - i, fz = gz - j;
    const k = (j + 1) * M + (i + 1), A = H[k], B3 = H[k + 1], D = H[k + M], C2 = H[k + M + 1];
    if ((i + j & 1) === 0) return fx2 >= fz ? A + (B3 - A) * fx2 + (C2 - B3) * fz : A + (D - A) * fz + (C2 - D) * fx2;
    return fx2 + fz <= 1 ? A + (B3 - A) * fx2 + (D - A) * fz : C2 + (D - C2) * (1 - fx2) + (B3 - C2) * (1 - fz);
  }
  function roads(b, x0, z0, mh) {
    const Q = [0, 0, 0], tt2 = { x: 0, z: 0 };
    const run = (vertical2, idx) => {
      const hw = halfWidth(idx), hwy = isHwy(idx), base = vertical2 ? z0 : x0, seg = CELL / 32;
      const road = hwy ? ASPHALT2 : DIRT;
      const pt = (t, k) => {
        const wx = vertical2 ? roadX(idx, t) : t, wz = vertical2 ? t : roadZ(idx, t);
        roadTangent(vertical2, idx, t, tt2);
        return [wx + tt2.z * k - x0, 0, wz - tt2.x * k - z0];
      };
      const cross = (t) => {
        const k = Math.round(t / S), wx = vertical2 ? roadX(idx, t) : t, wz = vertical2 ? t : roadZ(idx, t);
        return Math.abs(vertical2 ? wz - roadZ(k, wx) : wx - roadX(k, wz)) - halfWidth(k);
      };
      for (let n = 0; n < 32; n++) {
        const t0 = base + n * seg, t1 = t0 + seg;
        const cx0 = vertical2 ? roadX(idx, t0) : t0, cz0 = vertical2 ? t0 : roadZ(idx, t0);
        const cx1 = vertical2 ? roadX(idx, t1) : t1, cz1 = vertical2 ? t1 : roadZ(idx, t1);
        if (roadAllowed(cx0, cz0) < 0.95 || roadAllowed(cx1, cz1) < 0.95) continue;
        const lat = vertical2 ? (cx0 + cx1) / 2 - x0 : (cz0 + cz1) / 2 - z0;
        if (lat < 0 || lat >= CELL) continue;
        let y0 = ROAD_Y, y1 = ROAD_Y;
        const junc = Math.min(cross(t0), cross(t1), cross((t0 + t1) / 2)) < 1.4;
        if (junc && !hwy) {
          y0 -= 0.06;
          y1 -= 0.06;
        }
        const strip = (k0, k1, ya, yb, c) => {
          const a = pt(t0, k0), d = pt(t0, k1), e = pt(t1, k1), f = pt(t1, k0);
          a[1] = mh(a[0], a[2]) + ya;
          d[1] = mh(d[0], d[2]) + ya;
          e[1] = mh(e[0], e[2]) + yb;
          f[1] = mh(f[0], f[2]) + yb;
          const under = [a[0], a[1] - 5, a[2]];
          b.triOut(a, d, e, c, under);
          b.triOut(a, e, f, c, under);
        };
        strip(-hw, hw, y0, y1, road);
        if (hwy && isHwy(Math.round((t0 + t1) / 2 / S)) && !junc) {
          const c0 = cross(t0) - 12, c1 = cross(t1) - 12;
          if (c0 * c1 <= 0 && c0 !== c1) {
            const tb = t0 + seg * c0 / (c0 - c1), bar = (k0, k1) => {
              const a = pt(tb - 0.25, k0), d = pt(tb - 0.25, k1), e = pt(tb + 0.25, k1), f = pt(tb + 0.25, k0);
              for (const q of [a, d, e, f]) q[1] = mh(q[0], q[2]) + y0 + 0.03;
              const under = [a[0], a[1] - 5, a[2]];
              b.triOut(a, d, e, WHITE3, under);
              b.triOut(a, e, f, WHITE3, under);
            };
            bar(-hw + 0.7, -0.25);
            bar(0.25, hw - 0.7);
          }
          const z0c = cross(t0) - 8, z1c = cross(t1) - 8;
          if (z0c * z1c <= 0 && z0c !== z1c) {
            const tz = t0 + seg * z0c / (z0c - z1c), mid = pt(tz, 0), sn = settlementNear(mid[0] + x0, mid[2] + z0);
            if (sn) for (let k = -hw + 0.9; k < hw - 1.2; k += 1) {
              const a = pt(tz - 1.5, k), d = pt(tz - 1.5, k + 0.5), e = pt(tz + 1.5, k + 0.5), f = pt(tz + 1.5, k);
              for (const q of [a, d, e, f]) q[1] = mh(q[0], q[2]) + y0 + 0.03;
              const under = [a[0], a[1] - 5, a[2]];
              b.triOut(a, d, e, WHITE3, under);
              b.triOut(a, e, f, WHITE3, under);
            }
          }
        }
        if (hwy && !junc) {
          const at = (k, h2, y) => {
            const p = pt(y === 0 ? t0 : t1, k);
            p[1] = mh(p[0], p[2]) + (y === 0 ? y0 : y1) + h2;
            return p;
          };
          const wall = (k, h0, h1, kIn, col) => {
            const A = at(k, h0, 0), B3 = at(k, h0, 1), C2 = at(k, h1, 1), D = at(k, h1, 0), I = pt(t0, kIn);
            I[1] = mh(I[0], I[2]) + y0 + (h0 + h1) / 2;
            b.triOut(A, B3, C2, col, I);
            b.triOut(A, C2, D, col, I);
          };
          const slab = (k0, k1, h0, h1, col) => {
            const A = at(k0, h0, 0), B3 = at(k1, h1, 0), C2 = at(k1, h1, 1), D = at(k0, h0, 1), I = pt(t0, (k0 + k1) / 2);
            I[1] = mh(I[0], I[2]) + y0 - 5;
            b.triOut(A, B3, C2, col, I);
            b.triOut(A, C2, D, col, I);
          };
          for (const sg of [-1, 1]) {
            const e = sg * hw, o = sg * (hw + 0.4), q = sg * (hw + 0.7);
            wall(e, 0, 0.1, sg * (hw + 1), KERB_SIDE);
            slab(e, o, 0.1, 0.1, KERB_TOP);
            slab(o, q, 0.1, -0.1, KERB_SIDE);
          }
          strip(-hw + 0.35, -hw + 0.6, y0 + 0.03, y1 + 0.03, WHITE3);
          strip(hw - 0.6, hw - 0.35, y0 + 0.03, y1 + 0.03, WHITE3);
          const m = (t0 % S + S) % S;
          if (n % 4 < 2 && m > 20 && m < S - 20) strip(-0.14, 0.14, y0 + 0.03, y1 + 0.03, YEL3);
        }
      }
    };
    for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + CELL + 60) / S); i++) run(true, i);
    for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + CELL + 60) / S); j++) run(false, j);
    fillets(b, x0, z0, mh);
  }
  function fillets(b, x0, z0, mh) {
    const t1 = { x: 0, z: 0 }, t2 = { x: 0, z: 0 };
    for (let i = Math.floor((x0 - 80) / S); i <= Math.ceil((x0 + CELL + 80) / S); i++) {
      for (let j = Math.floor((z0 - 80) / S); j <= Math.ceil((z0 + CELL + 80) / S); j++) {
        const hV = isHwy(i), hH = isHwy(j);
        if (!hV && !hH) continue;
        let px = roadX(i, j * S), pz = roadZ(j, px);
        px = roadX(i, pz);
        pz = roadZ(j, px);
        if (px < x0 || px >= x0 + CELL || pz < z0 || pz >= z0 + CELL) continue;
        roadTangent(true, i, pz, t1);
        roadTangent(false, j, px, t2);
        const wV = halfWidth(i), wH = halfWidth(j), R5 = hV && hH ? 9 : 5.5, road = hV && hH ? ASPHALT2 : DIRT, dy = hV && hH ? 0 : -0.06;
        const lx = -t1.z, lz = t1.x, mx = -t2.z, mz = t2.x;
        for (const su of [-1, 1]) for (const sv of [-1, 1]) {
          const Kx = px + lx * su * wV + mx * sv * wH, Kz = pz + lz * su * wV + mz * sv * wH;
          const eVx = t1.x * (mx * t1.x + mz * t1.z >= 0 ? sv : -sv), eVz = t1.z * (mx * t1.x + mz * t1.z >= 0 ? sv : -sv);
          const eHx = t2.x * (lx * t2.x + lz * t2.z >= 0 ? su : -su), eHz = t2.z * (lx * t2.x + lz * t2.z >= 0 ? su : -su);
          const Ox = Kx + (eVx + eHx) * R5, Oz = Kz + (eVz + eHz) * R5;
          const P3 = (x, z, yy = 0) => [x - x0, mh(x - x0, z - z0) + ROAD_Y + dy + yy, z - z0];
          const K = P3(Kx, Kz), under = [K[0], K[1] - 5, K[2]], N2 = 6;
          let prev = P3(Kx + eVx * R5, Kz + eVz * R5);
          for (let q = 1; q <= N2; q++) {
            const a0 = Math.atan2(-eHz, -eHx), a1 = Math.atan2(-eVz, -eVx);
            let d = a1 - a0;
            if (d > Math.PI) d -= 2 * Math.PI;
            if (d < -Math.PI) d += 2 * Math.PI;
            const ang = a0 + d * (q / N2), cur2 = P3(Ox + Math.cos(ang) * R5, Oz + Math.sin(ang) * R5);
            b.triOut(K, prev, cur2, road, under);
            prev = cur2;
          }
        }
      }
    }
  }
  function features(env2, cx, cz, F) {
    const f = roadFeatures(cx, cz, CELL), { b, x0, z0 } = env2;
    for (const r of F.ramps ? f.ramps : []) {
      const fx2 = -Math.sin(r.yaw), fz = -Math.cos(r.yaw), y0 = heightAt(r.x, r.z) + ROAD_Y;
      const up = { u0: -(r.gap / 2 + r.len), h0: 0, h1: r.rise }, down = { u0: r.gap / 2, h0: r.rise, h1: 0 };
      for (const w of [up, down]) {
        wedge(b, r.x - x0, r.z - z0, fx2, fz, w.u0, r.len, r.wid, y0, w.h0, w.h1);
        env2.wedges.push(r.x + fx2 * w.u0, r.z + fz * w.u0, fx2, fz, r.len, r.wid, w.h0, w.h1);
      }
    }
    for (const p of F.pads ? f.pads : []) {
      const fx2 = -Math.sin(p.yaw) * p.dir, fz = -Math.cos(p.yaw) * p.dir, rx = -fz, rz = fx2, y = heightAt(p.x, p.z) + ROAD_Y + 0.04;
      const P3 = (u, v) => [p.x - x0 + fx2 * u + rx * v, y, p.z - z0 + fz * u + rz * v];
      b.quadOut(P3(-4, -3), P3(4, -3), P3(4, 3), P3(-4, 3), PADO, [p.x - x0, y - 5, p.z - z0]);
      for (const u of [-2.6, -0.2, 2.2]) b.triOut(P3(u - 1.1, -2.2), P3(u - 1.1, 2.2), P3(u + 1, 0), PADL, [p.x - x0, y - 5, p.z - z0]);
    }
  }
  var CELL, ASPHALT2, DIRT, WHITE3, YEL3, RAMPY, RAMPD, RAMPS, PADO, PADL, ROAD_Y, KERB_TOP, KERB_SIDE;
  var init_cell = __esm({
    "common/world/cell.js"() {
      init_terrain();
      init_shape();
      init_builder();
      init_roads();
      init_noise();
      init_cities();
      init_sites();
      init_signs();
      init_houses();
      init_goofy2();
      CELL = 128;
      ASPHALT2 = lin(3948356);
      DIRT = lin(10850152);
      WHITE3 = lin(15658730);
      YEL3 = lin(15320133);
      RAMPY = lin(15316270);
      RAMPD = lin(2763308);
      RAMPS = lin(7829370);
      PADO = lin(14909724);
      PADL = lin(16766046);
      ROAD_Y = 0.15;
      KERB_TOP = lin(11118755);
      KERB_SIDE = lin(7171177);
    }
  });

  // common/world/vegetation/templates.js
  function makeTemplates() {
    const T5 = {};
    const make2 = (name, r, h2, fn) => {
      T5[name] = [];
      for (let i = 0; i < V; i++) {
        const t = template((b) => fn(b, i));
        t.r = r;
        t.h = h2;
        T5[name].push(t);
      }
    };
    make2("oak", 0.55, 7, (b, i) => {
      const bark = pick2(BARK, i, 1), g = pick2(OAK, i, 2), h2 = 2.6 + rnd(i, 3) * 1.2;
      cyl(b, 0, 0, 0, 0.42, 0.28, h2, 5, bark);
      blob(b, 0, h2 + 1.6, 0, 3.2, 2.5, 3.2, g, i * 2 + 1);
      blob(b, 1.4, h2 + 0.7, 0.6, 2.1, 1.7, 2.1, shade(g, 0.94), i * 2 + 2);
    });
    make2("birch", 0.4, 9, (b, i) => {
      const h2 = 5 + rnd(i, 4) * 1.5, g = pick2(BIRCH, i, 5);
      cyl(b, 0, 0, 0, 0.26, 0.2, h2, 5, BIRCH_BARK);
      for (let k = 0; k < 3; k++) box(b, 0, 0.8 + k * 1.5, 0, 0.5, 0.12, 0.5, lin(3815990));
      blob(b, 0, h2 + 1.2, 0, 1.9, 2.8, 1.9, g, i + 7, 0.14);
    });
    make2("pine", 0.45, 10, (b, i) => {
      const g = pick2(PINE, i, 6), s = 0.9 + rnd(i, 7) * 0.4;
      cyl(b, 0, 0, 0, 0.35, 0.25, 2.2, 4, pick2(BARK, i, 8));
      cyl(b, 0, 1.6, 0, 2.7 * s, 0, 3.6, 6, g);
      cyl(b, 0, 3.6, 0, 2.1 * s, 0, 3.2, 6, shade(g, 1.06));
      cyl(b, 0, 5.5, 0, 1.4 * s, 0, 3, 6, shade(g, 1.12));
    });
    make2("snowpine", 0.45, 10, (b, i) => {
      const g = pick2(PINE, i, 9), s = 0.9 + rnd(i, 10) * 0.4;
      cyl(b, 0, 0, 0, 0.35, 0.25, 2.2, 4, pick2(BARK, i, 8));
      cyl(b, 0, 1.6, 0, 2.7 * s, 0, 3.6, 6, mix(g, SNOWCAP, 0.45));
      cyl(b, 0, 3.6, 0, 2.1 * s, 0, 3.2, 6, mix(g, SNOWCAP, 0.6));
      cyl(b, 0, 5.5, 0, 1.4 * s, 0, 3, 6, SNOWCAP);
    });
    make2("acacia", 0.4, 6, (b, i) => {
      const h2 = 3.6 + rnd(i, 11) * 1.4, g = pick2(ACACIA, i, 12);
      cyl(b, 0, 0, 0, 0.3, 0.2, h2, 5, lin(8018490));
      blob(b, 0, h2 + 0.5, 0, 4.4, 1, 4.4, g, i + 3, 0.12);
    });
    make2("jungle", 0.7, 14, (b, i) => {
      const h2 = 6 + rnd(i, 13) * 3, g = pick2(JUNGLE, i, 14);
      cyl(b, 0, 0, 0, 0.6, 0.38, h2, 6, lin(6243888));
      blob(b, 0, h2 + 2.2, 0, 4.2, 3.1, 4.2, g, i + 5);
      blob(b, 2.6, h2 + 0.6, 1, 2.6, 2.1, 2.6, shade(g, 1.08), i + 6);
      blob(b, -2.2, h2 + 1, -1.4, 2.4, 2, 2.4, shade(g, 0.92), i + 8);
    });
    make2("palm", 0.3, 9, (b, i) => {
      const h2 = 5.5 + rnd(i, 15) * 2, lean = 0.5 + rnd(i, 16) * 0.5, tr = lin(10321237);
      cyl(b, 0, 0, 0, 0.26, 0.2, h2 * 0.5, 5, tr);
      cyl(b, lean * 0.4, h2 * 0.5, 0, 0.2, 0.16, h2 * 0.5, 5, tr);
      const tx = lean * 0.8, ty = h2;
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * 6.2832, c = Math.cos(a), s = Math.sin(a), g = FROND[k % 3];
        b.tri(tx, ty, 0, tx + c * 3.4 - s * 0.55, ty - 1, s * 3.4 + c * 0.55, tx + c * 3.4 + s * 0.55, ty - 1, s * 3.4 - c * 0.55, g);
        b.tri(tx, ty, 0, tx + c * 3.4 + s * 0.55, ty - 1, s * 3.4 - c * 0.55, tx + c * 3.4 - s * 0.55, ty - 1, s * 3.4 + c * 0.55, shade(g, 0.8));
      }
    });
    make2("cactus", 0.5, 4, (b, i) => {
      const h2 = 2.2 + rnd(i, 17) * 1.8;
      cyl(b, 0, 0, 0, 0.36, 0.3, h2, 6, CACTUS);
      cyl(b, 0.9, h2 * 0.45, 0, 0.2, 0.18, 1.2, 5, CACTUS);
      cyl(b, 0.55, h2 * 0.45, 0, 0.2, 0.2, 0.6, 5, CACTUS);
      if (i !== 1) {
        cyl(b, -0.85, h2 * 0.6, 0, 0.18, 0.16, 1, 5, CACTUS);
        cyl(b, -0.5, h2 * 0.6, 0, 0.18, 0.18, 0.5, 5, CACTUS);
      }
    });
    make2("bush", 0, 1.4, (b, i) => blob(b, 0, 0.55, 0, 1.2 + rnd(i, 18) * 0.5, 0.85, 1.2, pick2(BUSH, i, 19), i + 20, 0.2));
    make2("drybush", 0, 1, (b, i) => blob(b, 0, 0.4, 0, 1 + rnd(i, 21) * 0.4, 0.6, 1, shade(DRY, 0.9 + rnd(i, 22) * 0.2), i + 30, 0.25));
    make2("rock", 1.2, 2, (b, i) => {
      const g = pick2(ROCK, i, 23), s = 1 + rnd(i, 24) * 1.2;
      blob(b, 0, 0.5 * s, 0, 1.6 * s, 1 * s, 1.3 * s, g, i + 40, 0.3);
      if (i !== 0) blob(b, 1.3 * s, 0.3 * s, 0.5, 0.9 * s, 0.6 * s, 0.8 * s, shade(g, 1.08), i + 50, 0.3);
    });
    T5.rock.forEach((t, i) => {
      t.r = 1.4 + i * 0.4;
    });
    return T5;
  }
  var V, rnd, pick2, BARK, OAK, BIRCH_BARK, BIRCH, PINE, SNOWCAP, ACACIA, JUNGLE, FROND, CACTUS, ROCK, BUSH, DRY;
  var init_templates = __esm({
    "common/world/vegetation/templates.js"() {
      init_builder();
      V = 3;
      rnd = (i, k) => {
        const s = Math.sin((i + 1) * 91.7 + k * 17.3) * 43758.5453;
        return s - Math.floor(s);
      };
      pick2 = (arr, i, k) => arr[Math.floor(rnd(i, k) * arr.length) % arr.length];
      BARK = [lin(7031343), lin(6111529), lin(7886138)];
      OAK = [lin(5216830), lin(5940806), lin(4425782), lin(6991946)];
      BIRCH_BARK = lin(15328988);
      BIRCH = [lin(9420623), lin(10864474), lin(8237126)];
      PINE = [lin(3107653), lin(2777408), lin(3634251)];
      SNOWCAP = lin(15003122);
      ACACIA = [lin(9675325), lin(8820282), lin(10528836)];
      JUNGLE = [lin(2062900), lin(2788924), lin(1601584)];
      FROND = [lin(4169802), lin(4960341), lin(3510335)];
      CACTUS = lin(5805388);
      ROCK = [lin(8749434), lin(8025711), lin(9473156)];
      BUSH = [lin(5016124), lin(5937734), lin(4160052)];
      DRY = lin(10127946);
    }
  });

  // common/world/crops.js
  function createCrops(ctx2, { models, material: material2, heightAt: heightAt2 }) {
    const THREE2 = ctx2.THREE;
    const meshes = {}, group = new THREE2.Group();
    group.name = "crops";
    const tmpM = new THREE2.Matrix4(), tmpQ = new THREE2.Quaternion(), tmpP = new THREE2.Vector3(), tmpS = new THREE2.Vector3(), UP = new THREE2.Vector3(0, 1, 0);
    let lastX = 1e9, lastZ = 1e9, timer = 0, ready = false;
    function init() {
      for (const [k, [name]] of Object.entries(SPEC)) {
        const t = models.has(name) && models.get(name);
        if (!t) return false;
        const g = new THREE2.BufferGeometry();
        g.setAttribute("position", new THREE2.BufferAttribute(t.pos, 3));
        g.setAttribute("normal", new THREE2.BufferAttribute(t.nor, 3));
        g.setAttribute("color", new THREE2.BufferAttribute(t.col.map((c) => Math.min(1, 1.6 * Math.pow(c, 0.6))), 3));
        const m = new THREE2.InstancedMesh(g, material2, CAP[k]);
        m.count = 0;
        m.frustumCulled = false;
        m.castShadow = false;
        m.name = "crop:" + k;
        meshes[k] = m;
        group.add(m);
      }
      ctx2.scene.add(group);
      return true;
    }
    const field = (x, z) => noise2(x / 70, z / 70, 11) > 0.6;
    const kind = (x, z) => noise2(x / 260 + 9, z / 260, 12) > 0.5 ? "corn" : "wheat";
    function crop(x, z, h2) {
      if (h2 < SEA + 3 || h2 > 60 || !field(x, z) || biomeAt(x, z, h2) !== "plains") return false;
      if (nearestRoad(x, z).d < 16 || settlementNear(x, z)) return false;
      return true;
    }
    function rebuild(cx, cz) {
      const list = { wheat: [], corn: [], lily: [] };
      const x0 = Math.floor((cx - R2) / STEP3) * STEP3, z0 = Math.floor((cz - R2) / STEP3) * STEP3;
      for (let x = x0; x < cx + R2; x += STEP3) for (let z = z0; z < cz + R2; z += STEP3) {
        const gx = Math.round(x / STEP3), gz = Math.round(z / STEP3), jx = (hash2(gx, gz, 1) - 0.5) * 1.2, jz = (hash2(gx, gz, 2) - 0.5) * 1.2, px = x + jx, pz = z + jz, d = Math.hypot(px - cx, pz - cz);
        if (d > R2) continue;
        const h2 = heightAt2(px, pz);
        if (crop(px, pz, h2)) list[kind(px, pz)].push([d, px, h2, pz, hash2(gx, gz, 3) * 6.283, 0.85 + hash2(gx, gz, 4) * 0.35]);
      }
      const xl = Math.floor((cx - R2) / LILY_STEP) * LILY_STEP, zl = Math.floor((cz - R2) / LILY_STEP) * LILY_STEP;
      for (let x = xl; x < cx + R2; x += LILY_STEP) for (let z = zl; z < cz + R2; z += LILY_STEP) {
        const gx = Math.round(x / LILY_STEP), gz = Math.round(z / LILY_STEP), px = x + (hash2(gx, gz, 5) - 0.5) * 2.2, pz = z + (hash2(gx, gz, 6) - 0.5) * 2.2, d = Math.hypot(px - cx, pz - cz);
        if (d > R2 || noise2(px / 38, pz / 38, 13) < 0.25 || hash2(gx, gz, 7) > 0.55) continue;
        const h2 = heightAt2(px, pz);
        if (h2 < SEA - 1.3 || h2 > SEA - 0.25) continue;
        list.lily.push([d, px, SEA - 0.02, pz, hash2(gx, gz, 8) * 6.283, 0.8 + hash2(gx, gz, 9) * 0.5]);
      }
      for (const k of Object.keys(list)) {
        const m = meshes[k], a = list[k].sort((p, q) => p[0] - q[0]).slice(0, CAP[k]), [, sh, sv] = SPEC[k];
        for (let i = 0; i < a.length; i++) {
          const [, x, y, z, yaw, s] = a[i];
          tmpQ.setFromAxisAngle(UP, yaw);
          tmpP.set(x, y - 0.05, z);
          tmpS.set(sh * s, sv * s, sh * s);
          tmpM.compose(tmpP, tmpQ, tmpS);
          m.setMatrixAt(i, tmpM);
        }
        m.count = a.length;
        m.instanceMatrix.needsUpdate = true;
        m.visible = a.length > 0;
      }
    }
    return {
      update(dt, cam) {
        if (!ready) {
          timer -= dt;
          if (timer > 0) return;
          timer = 1;
          ready = init();
          if (!ready) return;
        }
        timer -= dt;
        if (timer > 0 && Math.hypot(cam.x - lastX, cam.z - lastZ) < 5) return;
        timer = 0.35;
        lastX = cam.x;
        lastZ = cam.z;
        rebuild(cam.x, cam.z);
      },
      dispose() {
        ctx2.scene.remove(group);
        for (const m of Object.values(meshes)) m.geometry.dispose();
      }
    };
  }
  var CAP, R2, STEP3, LILY_STEP, SPEC;
  var init_crops = __esm({
    "common/world/crops.js"() {
      init_noise();
      init_shape();
      init_roads();
      CAP = { wheat: 40, corn: 30, lily: 36 };
      R2 = 24;
      STEP3 = 3.4;
      LILY_STEP = 3;
      SPEC = { wheat: ["lib_crop_wheat", 3, 1.1], corn: ["lib_crop_corn", 2.4, 1], lily: ["lib_crop_lily", 1.6, 1] };
    }
  });

  // common/world/roadworks.js
  function createRoadworks(ctx2, { models, material: material2, heightAt: heightAt2 }) {
    const THREE2 = ctx2.THREE, group = new THREE2.Group();
    group.name = "roadworks";
    const tmpM = new THREE2.Matrix4(), tmpQ = new THREE2.Quaternion(), tmpP = new THREE2.Vector3(), tmpS = new THREE2.Vector3(), UP = new THREE2.Vector3(0, 1, 0);
    let mesh = null, lastX = 1e9, lastZ = 1e9, timer = 0;
    function init() {
      const t = models.has("lib_cone") && models.get("lib_cone");
      if (!t) return false;
      const g = new THREE2.BufferGeometry();
      g.setAttribute("position", new THREE2.BufferAttribute(t.pos, 3));
      g.setAttribute("normal", new THREE2.BufferAttribute(t.nor, 3));
      g.setAttribute("color", new THREE2.BufferAttribute(t.col, 3));
      mesh = new THREE2.InstancedMesh(g, material2, CAP2);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.name = "roadworks:cones";
      group.add(mesh);
      ctx2.scene.add(group);
      return true;
    }
    function onRoad(vertical2, idx, t) {
      let x, z, tx, tz;
      if (vertical2) {
        x = roadX(idx, t);
        z = t;
        const dx = roadX(idx, t + 1) - roadX(idx, t - 1), l = Math.hypot(dx, 2);
        tx = dx / l;
        tz = 2 / l;
      } else {
        z = roadZ(idx, t);
        x = t;
        const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1), l = Math.hypot(2, dz);
        tx = 2 / l;
        tz = dz / l;
      }
      return { x, z, tx, tz };
    }
    function rebuild(cx, cz) {
      const list = [];
      const along = (vertical2, idx) => {
        const c = vertical2 ? cz : cx;
        for (let k = Math.floor((c - R3 - 60) / SPACING3); k <= Math.ceil((c + R3 + 60) / SPACING3); k++) {
          if (hash2(idx, k, 931 + (vertical2 ? 0 : 1)) > 0.3) continue;
          const side = hash2(idx, k, 932) > 0.5 ? 1 : -1, t0 = (k + 0.15) * SPACING3;
          for (let n = 0; n < PER_ZONE; n++) {
            const p = onRoad(vertical2, idx, t0 + n * GAP), px = p.x - p.tz * SIDE2 * side, pz = p.z + p.tx * SIDE2 * side, d = Math.hypot(px - cx, pz - cz);
            if (d > R3) continue;
            const nr = nearestRoad(px, pz);
            if (nr.d < HWY_HALF + 1 || nr.d > HWY_HALF + 4) continue;
            const y = heightAt2(px, pz);
            if (y < SEA + 0.4 || settlementNear(px, pz)) continue;
            list.push([d, px, y, pz, hash2(idx, k * 31 + n, 933) * 6.283]);
          }
        }
      };
      for (let i = Math.floor((cx - R3 - 60) / S); i <= Math.ceil((cx + R3 + 60) / S); i++) if (isHwy(i)) along(true, i);
      for (let j = Math.floor((cz - R3 - 60) / S); j <= Math.ceil((cz + R3 + 60) / S); j++) if (isHwy(j)) along(false, j);
      list.sort((a2, b) => a2[0] - b[0]);
      const a = list.slice(0, CAP2);
      for (let i = 0; i < a.length; i++) {
        const [, x, y, z, yaw] = a[i];
        tmpQ.setFromAxisAngle(UP, yaw);
        tmpP.set(x, y - 0.02, z);
        tmpS.set(SCALE, SCALE, SCALE);
        tmpM.compose(tmpP, tmpQ, tmpS);
        mesh.setMatrixAt(i, tmpM);
      }
      mesh.count = a.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = a.length > 0;
    }
    return {
      update(dt, cam) {
        timer -= dt;
        if (!mesh) {
          if (timer > 0) return;
          timer = 1;
          if (!init()) return;
        }
        if (timer > 0 && Math.hypot(cam.x - lastX, cam.z - lastZ) < 6) return;
        timer = 0.5;
        lastX = cam.x;
        lastZ = cam.z;
        rebuild(cam.x, cam.z);
      },
      dispose() {
        ctx2.scene.remove(group);
        if (mesh) mesh.geometry.dispose();
      }
    };
  }
  var R3, CAP2, SPACING3, GAP, PER_ZONE, SIDE2, SCALE;
  var init_roadworks = __esm({
    "common/world/roadworks.js"() {
      init_noise();
      init_shape();
      init_roads();
      R3 = 110;
      CAP2 = 48;
      SPACING3 = 420;
      GAP = 4.2;
      PER_ZONE = 9;
      SIDE2 = HWY_HALF + 1.7;
      SCALE = 0.55;
    }
  });

  // common/world/guardrails.js
  function createGuardrails(ctx2, { material: material2, heightAt: heightAt2 }) {
    const THREE2 = ctx2.THREE, group = new THREE2.Group();
    group.name = "guardrails";
    const tmpM = new THREE2.Matrix4(), tmpQ = new THREE2.Quaternion(), tmpP = new THREE2.Vector3(), tmpS = new THREE2.Vector3(1, 1, 1), UP = new THREE2.Vector3(0, 1, 0);
    let mesh = null, lastX = 1e9, lastZ = 1e9, timer = 0;
    function init() {
      const g = new THREE2.BoxGeometry(LEN, 0.32, 0.12).toNonIndexed();
      const post2 = new THREE2.BoxGeometry(0.1, 0.75, 0.1).toNonIndexed();
      post2.translate(0, -0.2, 0);
      const parts = [g, post2], pos = [], nor = [];
      for (const p of parts) {
        pos.push(...p.attributes.position.array);
        nor.push(...p.attributes.normal.array);
      }
      const geo2 = new THREE2.BufferGeometry();
      geo2.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(pos), 3));
      geo2.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(nor), 3));
      const col = new Float32Array(pos.length);
      for (let i = 0; i < col.length; i += 3) {
        col[i] = 0.62;
        col[i + 1] = 0.64;
        col[i + 2] = 0.66;
      }
      geo2.setAttribute("color", new THREE2.BufferAttribute(col, 3));
      mesh = new THREE2.InstancedMesh(geo2, material2, CAP3);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.name = "guardrails:rails";
      group.add(mesh);
      ctx2.scene.add(group);
    }
    const onRoad = (vertical2, idx, t) => {
      if (vertical2) {
        const x = roadX(idx, t), dx = roadX(idx, t + 1) - roadX(idx, t - 1), l2 = Math.hypot(dx, 2);
        return { x, z: t, tx: dx / l2, tz: 2 / l2 };
      }
      const z = roadZ(idx, t), dz = roadZ(idx, t + 1) - roadZ(idx, t - 1), l = Math.hypot(2, dz);
      return { x: t, z, tx: 2 / l, tz: dz / l };
    };
    function rebuild(cx, cz) {
      const list = [];
      const along = (vertical2, idx) => {
        const c = vertical2 ? cz : cx;
        for (let t = Math.floor((c - R4) / STEP4) * STEP4; t <= c + R4; t += STEP4) {
          const p = onRoad(vertical2, idx, t), h2 = roadHeight(p.x, p.z);
          if (Math.min(h2 - naturalHeight(p.x - p.tz * 22, p.z + p.tx * 22), h2 - naturalHeight(p.x + p.tz * 22, p.z - p.tx * 22)) < FILL) continue;
          for (const side of [1, -1]) {
            const px = p.x - p.tz * SIDE3 * side, pz = p.z + p.tx * SIDE3 * side, d = Math.hypot(px - cx, pz - cz);
            if (d > R4 || settlementNear(px, pz)) continue;
            list.push([d, px, heightAt2(px, pz) + 0.62, pz, Math.atan2(-p.tz, p.tx)]);
          }
        }
      };
      for (let i = Math.floor((cx - R4) / S); i <= Math.ceil((cx + R4) / S); i++) if (isHwy(i)) along(true, i);
      for (let j = Math.floor((cz - R4) / S); j <= Math.ceil((cz + R4) / S); j++) if (isHwy(j)) along(false, j);
      list.sort((a2, b) => a2[0] - b[0]);
      const a = list.slice(0, CAP3);
      for (let i = 0; i < a.length; i++) {
        tmpQ.setFromAxisAngle(UP, a[i][4]);
        tmpP.set(a[i][1], a[i][2], a[i][3]);
        tmpM.compose(tmpP, tmpQ, tmpS);
        mesh.setMatrixAt(i, tmpM);
      }
      mesh.count = a.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = a.length > 0;
    }
    return {
      update(dt, cam) {
        timer -= dt;
        if (!mesh) init();
        if (timer > 0 && Math.hypot(cam.x - lastX, cam.z - lastZ) < 8) return;
        timer = 0.6;
        lastX = cam.x;
        lastZ = cam.z;
        rebuild(cam.x, cam.z);
      },
      dispose() {
        ctx2.scene.remove(group);
        if (mesh) mesh.geometry.dispose();
      }
    };
  }
  var R4, CAP3, STEP4, SIDE3, FILL, LEN;
  var init_guardrails = __esm({
    "common/world/guardrails.js"() {
      init_shape();
      init_roads();
      R4 = 120;
      CAP3 = 160;
      STEP4 = 4;
      SIDE3 = HWY_HALF + 1;
      FILL = 5;
      LEN = 4.05;
    }
  });

  // common/world/manifest.js
  var manifest;
  var init_manifest = __esm({
    "common/world/manifest.js"() {
      manifest = {
        "bib-transports/TrafficCone": { type: "gltf", url: "../../assets/bibliotheque/transports/TrafficCone.glb" },
        "bib-village-medieval/Stable": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Stable.glb" },
        "bib-village-medieval/Sawmill": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Sawmill.glb" },
        "bib-village-medieval/Gazebo": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Gazebo.glb" },
        // lot 33 : nature-ultimate (neige, morts, souches) et ferme-batiments
        "bib-nature-ultimate/PineTree_Snow_1": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/PineTree_Snow_1.glb" },
        "bib-nature-ultimate/PineTree_Snow_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/PineTree_Snow_2.glb" },
        "bib-nature-ultimate/PineTree_Snow_3": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/PineTree_Snow_3.glb" },
        "bib-nature-ultimate/CommonTree_Dead_1": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/CommonTree_Dead_1.glb" },
        "bib-nature-ultimate/CommonTree_Dead_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/CommonTree_Dead_2.glb" },
        "bib-nature-ultimate/CommonTree_Dead_3": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/CommonTree_Dead_3.glb" },
        "bib-nature-ultimate/TreeStump": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/TreeStump.glb" },
        "bib-nature-ultimate/TreeStump_Moss": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/TreeStump_Moss.glb" },
        "bib-nature-ultimate/WoodLog": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/WoodLog.glb" },
        "bib-nature-ultimate/WoodLog_Moss": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/WoodLog_Moss.glb" },
        "bib-nature-ultimate/TreeStump_Snow": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/TreeStump_Snow.glb" },
        "bib-nature-ultimate/WoodLog_Snow": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/WoodLog_Snow.glb" },
        "bib-nature-ultimate/Wheat": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Wheat.glb" },
        "bib-nature-ultimate/Corn_1": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Corn_1.glb" },
        "bib-nature-ultimate/Lilypad": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Lilypad.glb" },
        "bib-nature-ultimate/Flowers": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Flowers.glb" },
        "bib-nature-ultimate/Rock_Snow_1": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_Snow_1.glb" },
        "bib-nature-ultimate/Rock_Snow_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_Snow_2.glb" },
        "bib-nature-ultimate/Rock_Snow_3": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_Snow_3.glb" },
        "bib-nature-ultimate/Rock_Moss_1": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_Moss_1.glb" },
        "bib-nature-ultimate/Rock_Moss_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_Moss_2.glb" },
        "bib-nature-ultimate/Rock_Moss_3": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_Moss_3.glb" },
        "bib-nature-ultimate/Bush_Snow_1": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Bush_Snow_1.glb" },
        "bib-nature-ultimate/Bush_Snow_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Bush_Snow_2.glb" },
        "bib-ferme-batiments/Barn": { type: "gltf", url: "../../assets/bibliotheque/ferme-batiments/Barn.glb" },
        "bib-ferme-batiments/SmallBarn": { type: "gltf", url: "../../assets/bibliotheque/ferme-batiments/SmallBarn.glb" },
        "bib-ferme-batiments/OpenBarn": { type: "gltf", url: "../../assets/bibliotheque/ferme-batiments/OpenBarn.glb" },
        "bib-ferme-batiments/Silo": { type: "gltf", url: "../../assets/bibliotheque/ferme-batiments/Silo.glb" },
        "bib-ferme-batiments/Silo_House": { type: "gltf", url: "../../assets/bibliotheque/ferme-batiments/Silo_House.glb" },
        "bib-ferme-batiments/Windmill": { type: "gltf", url: "../../assets/bibliotheque/ferme-batiments/Windmill.glb" },
        "bib-ferme-batiments/ChickenCoop": { type: "gltf", url: "../../assets/bibliotheque/ferme-batiments/ChickenCoop.glb" },
        "bib-ferme-batiments/WaterTower": { type: "gltf", url: "../../assets/bibliotheque/ferme-batiments/WaterTower.glb" },
        // village médiéval de la bibliothèque de Noé
        "bib-village-medieval/House_1": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/House_1.glb" },
        "bib-village-medieval/House_2": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/House_2.glb" },
        "bib-village-medieval/House_3": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/House_3.glb" },
        "bib-village-medieval/House_4": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/House_4.glb" },
        "bib-village-medieval/Inn": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Inn.glb" },
        "bib-village-medieval/Blacksmith": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Blacksmith.glb" },
        "bib-village-medieval/Mill": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Mill.glb" },
        "bib-village-medieval/Well": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Well.glb" },
        "bib-village-medieval/MarketStand_1": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/MarketStand_1.glb" },
        "bib-village-medieval/Hay": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Hay.glb" },
        "bib-village-medieval/Barrel": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Barrel.glb" },
        "bib-village-medieval/Crate": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Crate.glb" },
        "bib-village-medieval/Cart": { type: "gltf", url: "../../assets/bibliotheque/village-medieval/Cart.glb" },
        // bibliothèque de Noé (Quaternius, CC0) : végétation du monde commun
        "bib-arbres-stylises/Tree_1": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Tree_1.glb" },
        "bib-arbres-stylises/Tree_10": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Tree_10.glb" },
        "bib-nature-simple/Tree3": { type: "gltf", url: "../../assets/bibliotheque/nature-simple/Tree3.glb" },
        "bib-arbres-stylises/Birch_2": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Birch_2.glb" },
        "bib-arbres-stylises/Birch_9": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Birch_9.glb" },
        "bib-arbres-stylises/Birch_4": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Birch_4.glb" },
        "bib-arbres-stylises/Pine_4": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Pine_4.glb" },
        "bib-arbres-stylises/Pine_3": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Pine_3.glb" },
        "bib-arbres-stylises/Pine_2": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Pine_2.glb" },
        "bib-arbres-stylises/Tree_5": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Tree_5.glb" },
        "bib-arbres-stylises/Tree_3": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Tree_3.glb" },
        "bib-arbres-stylises/Tree_6": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Tree_6.glb" },
        "bib-nature-simple/Tree2": { type: "gltf", url: "../../assets/bibliotheque/nature-simple/Tree2.glb" },
        "bib-nature-simple/Tree4": { type: "gltf", url: "../../assets/bibliotheque/nature-simple/Tree4.glb" },
        "bib-arbres-stylises/Tree_8": { type: "gltf", url: "../../assets/bibliotheque/arbres-stylises/Tree_8.glb" },
        "bib-nature-ultimate/PalmTree_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/PalmTree_2.glb" },
        "bib-nature-ultimate/PalmTree_4": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/PalmTree_4.glb" },
        "bib-nature-ultimate/PalmTree_3": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/PalmTree_3.glb" },
        "bib-nature-ultimate/Cactus_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Cactus_2.glb" },
        "bib-nature-ultimate/Cactus_3": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Cactus_3.glb" },
        "bib-nature-ultimate/Cactus_1": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Cactus_1.glb" },
        "bib-nature-ultimate/Willow_1": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Willow_1.glb" },
        "bib-nature-ultimate/Willow_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Willow_2.glb" },
        "bib-nature-simple/Bush1": { type: "gltf", url: "../../assets/bibliotheque/nature-simple/Bush1.glb" },
        "bib-nature-simple/Bush2": { type: "gltf", url: "../../assets/bibliotheque/nature-simple/Bush2.glb" },
        "bib-nature-simple/Bush3": { type: "gltf", url: "../../assets/bibliotheque/nature-simple/Bush3.glb" },
        "bib-nature-ultimate/Rock_2": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_2.glb" },
        "bib-nature-ultimate/Rock_4": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_4.glb" },
        "bib-nature-ultimate/Rock_6": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_6.glb" },
        "bib-nature-ultimate/Rock_7": { type: "gltf", url: "../../assets/bibliotheque/nature-ultimate/Rock_7.glb" },
        "textures/world-detail": { type: "texture", data: true, url: "../../assets/textures/world-detail.png" },
        // grain du sol, bitume, taches (fabriquée par assets/textures/make-world-textures.py)
        "roads/road-straight": { type: "gltf", url: "../../assets/models/roads/road-straight.glb" },
        "roads/road-crossroad": { type: "gltf", url: "../../assets/models/roads/road-crossroad.glb" },
        "roads/road-bend": { type: "gltf", url: "../../assets/models/roads/road-bend.glb" },
        "roads/road-intersection": { type: "gltf", url: "../../assets/models/roads/road-intersection.glb" },
        "roads/road-crossing": { type: "gltf", url: "../../assets/models/roads/road-crossing.glb" },
        "roads/road-end": { type: "gltf", url: "../../assets/models/roads/road-end.glb" },
        "roads/light-square": { type: "gltf", url: "../../assets/models/roads/light-square.glb" },
        "roads/light-square-double": { type: "gltf", url: "../../assets/models/roads/light-square-double.glb" },
        "roads/traffic-light": { type: "gltf", url: "../../assets/models/roads/traffic-light.glb" },
        "roads/road-sign-stop": { type: "gltf", url: "../../assets/models/roads/road-sign-stop.glb" },
        "roads/road-sign-street": { type: "gltf", url: "../../assets/models/roads/road-sign-street.glb" },
        "roads/electricity-pole-single": { type: "gltf", url: "../../assets/models/roads/electricity-pole-single.glb" },
        "buildings/building-type-a": { type: "gltf", url: "../../assets/models/buildings/building-type-a.glb" },
        "buildings/building-type-b": { type: "gltf", url: "../../assets/models/buildings/building-type-b.glb" },
        "buildings/building-type-c": { type: "gltf", url: "../../assets/models/buildings/building-type-c.glb" },
        "buildings/building-type-d": { type: "gltf", url: "../../assets/models/buildings/building-type-d.glb" },
        "buildings/building-type-e": { type: "gltf", url: "../../assets/models/buildings/building-type-e.glb" },
        "buildings/building-type-f": { type: "gltf", url: "../../assets/models/buildings/building-type-f.glb" },
        "buildings/building-type-g": { type: "gltf", url: "../../assets/models/buildings/building-type-g.glb" },
        "buildings/building-type-h": { type: "gltf", url: "../../assets/models/buildings/building-type-h.glb" },
        "buildings/building-type-i": { type: "gltf", url: "../../assets/models/buildings/building-type-i.glb" },
        "buildings/building-type-j": { type: "gltf", url: "../../assets/models/buildings/building-type-j.glb" },
        "buildings/building-type-k": { type: "gltf", url: "../../assets/models/buildings/building-type-k.glb" },
        "buildings/building-type-l": { type: "gltf", url: "../../assets/models/buildings/building-type-l.glb" },
        "buildings/building-type-m": { type: "gltf", url: "../../assets/models/buildings/building-type-m.glb" },
        "buildings/building-type-n": { type: "gltf", url: "../../assets/models/buildings/building-type-n.glb" },
        "buildings/building-type-o": { type: "gltf", url: "../../assets/models/buildings/building-type-o.glb" },
        "buildings/building-type-p": { type: "gltf", url: "../../assets/models/buildings/building-type-p.glb" },
        "buildings/building-type-q": { type: "gltf", url: "../../assets/models/buildings/building-type-q.glb" },
        "buildings/building-type-r": { type: "gltf", url: "../../assets/models/buildings/building-type-r.glb" },
        "buildings/building-type-s": { type: "gltf", url: "../../assets/models/buildings/building-type-s.glb" },
        "buildings/building-type-t": { type: "gltf", url: "../../assets/models/buildings/building-type-t.glb" },
        "buildings/building-type-u": { type: "gltf", url: "../../assets/models/buildings/building-type-u.glb" },
        "buildings/fence": { type: "gltf", url: "../../assets/models/buildings/fence.glb" },
        "buildings/fence-low": { type: "gltf", url: "../../assets/models/buildings/fence-low.glb" },
        "buildings/planter": { type: "gltf", url: "../../assets/models/buildings/planter.glb" },
        "buildings/driveway-short": { type: "gltf", url: "../../assets/models/buildings/driveway-short.glb" },
        "buildings/path-short": { type: "gltf", url: "../../assets/models/buildings/path-short.glb" },
        "buildings/tree-large": { type: "gltf", url: "../../assets/models/buildings/tree-large.glb" },
        "buildings/tree-small": { type: "gltf", url: "../../assets/models/buildings/tree-small.glb" },
        "nature/tree_oak": { type: "gltf", url: "../../assets/models/nature/tree_oak.glb" },
        "nature/tree_oak_dark": { type: "gltf", url: "../../assets/models/nature/tree_oak_dark.glb" },
        "nature/tree_oak_fall": { type: "gltf", url: "../../assets/models/nature/tree_oak_fall.glb" },
        "nature/tree_default": { type: "gltf", url: "../../assets/models/nature/tree_default.glb" },
        "nature/tree_default_dark": { type: "gltf", url: "../../assets/models/nature/tree_default_dark.glb" },
        "nature/tree_tall": { type: "gltf", url: "../../assets/models/nature/tree_tall.glb" },
        "nature/tree_fat": { type: "gltf", url: "../../assets/models/nature/tree_fat.glb" },
        "nature/tree_thin": { type: "gltf", url: "../../assets/models/nature/tree_thin.glb" },
        "nature/tree_simple": { type: "gltf", url: "../../assets/models/nature/tree_simple.glb" },
        "nature/tree_pineTallA": { type: "gltf", url: "../../assets/models/nature/tree_pineTallA.glb" },
        "nature/tree_pineTallB": { type: "gltf", url: "../../assets/models/nature/tree_pineTallB.glb" },
        "nature/tree_pineTallC": { type: "gltf", url: "../../assets/models/nature/tree_pineTallC.glb" },
        "nature/tree_pineRoundA": { type: "gltf", url: "../../assets/models/nature/tree_pineRoundA.glb" },
        "nature/tree_pineRoundC": { type: "gltf", url: "../../assets/models/nature/tree_pineRoundC.glb" },
        "nature/tree_pineSmallA": { type: "gltf", url: "../../assets/models/nature/tree_pineSmallA.glb" },
        "nature/tree_palm": { type: "gltf", url: "../../assets/models/nature/tree_palm.glb" },
        "nature/tree_palmTall": { type: "gltf", url: "../../assets/models/nature/tree_palmTall.glb" },
        "nature/tree_plateau": { type: "gltf", url: "../../assets/models/nature/tree_plateau.glb" },
        "nature/plant_bush": { type: "gltf", url: "../../assets/models/nature/plant_bush.glb" },
        "nature/plant_bushLarge": { type: "gltf", url: "../../assets/models/nature/plant_bushLarge.glb" },
        "nature/plant_bushSmall": { type: "gltf", url: "../../assets/models/nature/plant_bushSmall.glb" },
        "nature/plant_bushDetailed": { type: "gltf", url: "../../assets/models/nature/plant_bushDetailed.glb" },
        "nature/rock_largeA": { type: "gltf", url: "../../assets/models/nature/rock_largeA.glb" },
        "nature/rock_largeB": { type: "gltf", url: "../../assets/models/nature/rock_largeB.glb" },
        "nature/rock_largeC": { type: "gltf", url: "../../assets/models/nature/rock_largeC.glb" },
        "nature/rock_tallA": { type: "gltf", url: "../../assets/models/nature/rock_tallA.glb" },
        "nature/rock_tallB": { type: "gltf", url: "../../assets/models/nature/rock_tallB.glb" },
        "nature/rock_smallA": { type: "gltf", url: "../../assets/models/nature/rock_smallA.glb" },
        "nature/rock_smallB": { type: "gltf", url: "../../assets/models/nature/rock_smallB.glb" },
        "nature/stone_largeA": { type: "gltf", url: "../../assets/models/nature/stone_largeA.glb" },
        "nature/stone_smallA": { type: "gltf", url: "../../assets/models/nature/stone_smallA.glb" },
        "nature/cactus_tall": { type: "gltf", url: "../../assets/models/nature/cactus_tall.glb" },
        "nature/cactus_short": { type: "gltf", url: "../../assets/models/nature/cactus_short.glb" },
        "nature/grass_large": { type: "gltf", url: "../../assets/models/nature/grass_large.glb" },
        "nature/flower_redA": { type: "gltf", url: "../../assets/models/nature/flower_redA.glb" },
        "nature/flower_yellowA": { type: "gltf", url: "../../assets/models/nature/flower_yellowA.glb" },
        "nature/flower_purpleA": { type: "gltf", url: "../../assets/models/nature/flower_purpleA.glb" },
        "nature/log": { type: "gltf", url: "../../assets/models/nature/log.glb" },
        "nature/stump_old": { type: "gltf", url: "../../assets/models/nature/stump_old.glb" },
        "nature/mushroom_redGroup": { type: "gltf", url: "../../assets/models/nature/mushroom_redGroup.glb" }
      };
    }
  });

  // common/world/models/index.js
  function createModels(ctx2) {
    const THREE2 = ctx2.THREE, loader = ctx2.loader;
    const templates2 = /* @__PURE__ */ new Map(), pixels = /* @__PURE__ */ new Map();
    const api = { ready: false, loaded: 0, errors: [], get: (n) => templates2.get(n) || null, has: (n) => templates2.has(n) };
    loader.register(manifest, new URL("../manifest.js", window.__RW_BASE + "common/world/models/index.js").href);
    function palette(map) {
      if (!map || !map.image) return null;
      let p = pixels.get(map);
      if (!p) {
        const img = map.image, w = img.width || img.naturalWidth, h2 = img.height || img.naturalHeight;
        try {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h2;
          const g = c.getContext("2d", { willReadFrequently: true });
          g.drawImage(img, 0, 0);
          p = { w, h: h2, d: g.getImageData(0, 0, w, h2).data };
        } catch (e) {
          p = { w: 0, h: 0, d: null };
        }
        pixels.set(map, p);
      }
      return p.d ? p : null;
    }
    function bake(name, scene, scale) {
      scene.updateMatrixWorld(true);
      const P3 = [], Nn = [], C2 = [];
      const v = new THREE2.Vector3(), nv = new THREE2.Vector3(), nm = new THREE2.Matrix3();
      scene.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        const g = m.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, idx = g.index;
        const mats2 = Array.isArray(m.material) ? m.material : [m.material];
        nm.getNormalMatrix(m.matrixWorld);
        const groups = g.groups && g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
        for (const gr of groups) {
          const mat = mats2[gr.materialIndex] || mats2[0], pal = palette(mat.map), col = mat.color || { r: 1, g: 1, b: 1 };
          for (let k = gr.start; k < gr.start + gr.count; k++) {
            const i = idx ? idx.getX(k) : k;
            v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).multiplyScalar(scale);
            P3.push(v.x, v.y, v.z);
            if (nor) nv.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
            else nv.set(0, 1, 0);
            Nn.push(nv.x, nv.y, nv.z);
            let r = col.r, gg = col.g, b = col.b;
            if (pal && uv) {
              const x = Math.min(pal.w - 1, Math.max(0, Math.floor(uv.getX(i) * pal.w))), y = Math.min(pal.h - 1, Math.max(0, Math.floor(uv.getY(i) * pal.h))), o = (y * pal.w + x) * 4;
              r *= lin1(pal.d[o]);
              gg *= lin1(pal.d[o + 1]);
              b *= lin1(pal.d[o + 2]);
            }
            C2.push(r, gg, b);
          }
        }
      });
      const n = P3.length / 3;
      if (!n) return null;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < P3.length; i += 3) {
        x0 = Math.min(x0, P3[i]);
        x1 = Math.max(x1, P3[i]);
        y0 = Math.min(y0, P3[i + 1]);
        y1 = Math.max(y1, P3[i + 1]);
        z0 = Math.min(z0, P3[i + 2]);
        z1 = Math.max(z1, P3[i + 2]);
      }
      const lift = -y0;
      for (let i = 1; i < P3.length; i += 3) P3[i] += lift;
      return { name, n, pos: new Float32Array(P3), nor: new Float32Array(Nn), col: new Float32Array(C2), w: x1 - x0, h: y1 - y0, d: z1 - z0, r: Math.max(x1 - x0, z1 - z0) / 2, tris: n / 3 };
    }
    const names = Object.keys(MODELS), fam = (f) => names.filter((n) => MODELS[n][0] === f);
    const START = ["straight", "crossroad", "house_a"];
    api.groups = {
      start: START,
      roads: fam("roads").filter((n) => !START.includes(n)),
      houses: fam("buildings").filter((n) => !START.includes(n)),
      nature: names.filter((n) => MODELS[n][0] === "nature" || MODELS[n][0].startsWith("bib-"))
    };
    const pending2 = /* @__PURE__ */ new Set();
    api.load = async (onProgress, only) => {
      const list = (only || names).filter((n2) => MODELS[n2] && !templates2.has(n2) && !pending2.has(n2));
      list.forEach((n2) => pending2.add(n2));
      const ids = list.map((n2) => MODELS[n2][0] + "/" + MODELS[n2][1]);
      try {
        if (ids.length) await loader.load(ids, onProgress);
      } catch (e) {
        api.errors.push(String(e.message || e));
      }
      let n = 0;
      for (const name of list) {
        const [pack, file, scale] = MODELS[name];
        const v = loader.get(pack + "/" + file);
        pending2.delete(name);
        if (!v || !v.scene) continue;
        try {
          const t = bake(name, v.scene, scale);
          if (t) {
            templates2.set(name, t);
            n++;
          }
        } catch (e) {
          api.errors.push(name + " : " + (e.message || e));
        }
        if ((n & 3) === 3) await new Promise((r) => setTimeout(r, 0));
      }
      api.loaded = templates2.size;
      api.ready = templates2.size > 0;
    };
    return api;
  }
  var lin1;
  var init_models = __esm({
    "common/world/models/index.js"() {
      init_catalog();
      init_manifest();
      lin1 = (v) => {
        v /= 255;
        return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
    }
  });

  // common/world/models/nature.js
  function applyNature(T5, models) {
    for (const [sp, names] of Object.entries(MAP)) {
      const list = names.map((n) => models.get(n));
      if (list.some((t) => !t)) continue;
      T5[sp] = list.map((t) => ({ ...t, r: sp === "rock" ? Math.min(t.w, t.d) * 0.35 : TRUNK[sp], h: t.h }));
    }
  }
  function grade(t) {
    const col = new Float32Array(t.col);
    for (let i = 0; i < t.n; i++) {
      const r = col[i * 3], g = col[i * 3 + 1], b = col[i * 3 + 2];
      if (!(g > r * 1.05 && g >= b * 1.1)) continue;
      const l = 0.3 * r + 0.55 * g + 0.15 * b;
      col[i * 3] = Math.max(0, l + (r - l) * 1.7) * 0.62;
      col[i * 3 + 1] = Math.max(0, l + (g - l) * 1.7) * 0.66;
      col[i * 3 + 2] = Math.max(0, l + (b - l) * 1.7) * 0.6;
    }
    return { ...t, col };
  }
  function applyLibrary(G4, models) {
    const out = [];
    for (const n of VILLAGE) {
      const t = models.has(n) ? models.get(n) : null;
      if (!t || t.lifted) continue;
      const col = new Float32Array(t.col.length);
      for (let i = 0; i < col.length; i++) col[i] = Math.min(1, 1.5 * Math.pow(t.col[i], 0.6));
      t.col = col;
      t.lifted = true;
    }
    for (const sp of LIB_KINDS) {
      const list = [];
      for (let i = 0; models.has("lib_" + sp + "_" + i); i++) list.push(models.get("lib_" + sp + "_" + i));
      if (!list.length || !G4[sp]) continue;
      const base = G4[sp].orig || G4[sp];
      const alt = list.map((t) => ({ ...["rock", "cactus", "palm", "snowpine", "dead", "stump", "log", "snowstump", "rockS", "rockM", "bushS", "flower"].includes(sp) ? t : grade(t), r: base.r, h: t.h, lib: true }));
      G4[sp] = { ...alt[0], alt, orig: base };
      out.push(sp);
    }
    return out;
  }
  var MAP, TRUNK, LIB_KINDS, VILLAGE;
  var init_nature = __esm({
    "common/world/models/nature.js"() {
      MAP = {
        oak: ["oak", "oakDark", "tree"],
        birch: ["treeTall", "treeThin", "simple"],
        pine: ["pineA", "pineB", "pineC"],
        snowpine: ["pineRound", "pineRoundB", "pineSmall"],
        acacia: ["plateau", "treeFat", "tree"],
        jungle: ["treeDark", "oakDark", "treeFat"],
        palm: ["palm", "palmTall", "palm"],
        cactus: ["cactus", "cactusShort", "cactus"],
        bush: ["bush", "bushLarge", "bushDetailed"],
        drybush: ["grass", "bushSmall", "grass"],
        rock: ["rockL_a", "rockL_b", "rockT_a"]
      };
      TRUNK = { oak: 0.5, birch: 0.4, pine: 0.4, snowpine: 0.4, acacia: 0.5, jungle: 0.5, palm: 0.35, cactus: 0.5, bush: 0, drybush: 0, rock: 1 };
      LIB_KINDS = ["oak", "birch", "pine", "jungle", "acacia", "palm", "cactus", "willow", "bush", "rock", "snowpine", "dead", "stump", "log", "snowstump", "rockS", "rockM", "bushS", "flower"];
      VILLAGE = ["house1", "house2", "house3", "house4", "inn", "smith", "mill", "well", "stand", "hay", "barrel", "crate", "cart", "stable", "sawmill", "gazebo"].map((n) => "lib_v_" + n).concat(["barn", "small", "open", "silo", "siloh", "mill", "coop", "tower"].map((n) => "lib_f_" + n));
    }
  });

  // common/world/water.js
  function createWater(ctx2) {
    const THREE2 = ctx2.THREE;
    const geo2 = new THREE2.PlaneGeometry(4e3, 4e3, 1, 1);
    geo2.rotateX(-Math.PI / 2);
    const N2 = 128, cv = document.createElement("canvas");
    cv.width = cv.height = N2;
    {
      const g = cv.getContext("2d"), im = g.createImageData(N2, N2), h2 = new Float32Array(N2 * N2);
      const ph = [[2, 3, 0.4], [3, 2, 1.7], [5, 4, 2.9], [4, 7, 4.1], [8, 5, 0.9], [7, 9, 5.3]];
      for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) {
        let v = 0;
        for (const [a, b, p] of ph) v += Math.sin((x * a + y * b) * 2 * Math.PI / N2 + p) / (a + b);
        h2[y * N2 + x] = v;
      }
      for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) {
        const dx = h2[y * N2 + (x + 1) % N2] - h2[y * N2 + (x + N2 - 1) % N2], dy = h2[(y + 1) % N2 * N2 + x] - h2[(y + N2 - 1) % N2 * N2 + x], i = (y * N2 + x) * 4;
        im.data[i] = 128 + dx * 220;
        im.data[i + 1] = 128 + dy * 220;
        im.data[i + 2] = 255;
        im.data[i + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    }
    const nm = new THREE2.CanvasTexture(cv);
    nm.wrapS = nm.wrapT = THREE2.RepeatWrapping;
    nm.repeat.set(160, 160);
    const mat = new THREE2.MeshPhongMaterial({ color: new THREE2.Color(3114676).convertSRGBToLinear(), specular: 13623536, shininess: 140, transparent: true, opacity: 0.84, depthWrite: false, normalMap: nm, normalScale: new THREE2.Vector2(0.35, 0.35) });
    const RW = 256, RH = 128, rc = document.createElement("canvas");
    rc.width = RW;
    rc.height = RH;
    const refl = new THREE2.CanvasTexture(rc);
    refl.wrapS = THREE2.RepeatWrapping;
    refl.minFilter = THREE2.LinearFilter;
    refl.generateMipmaps = false;
    const U = { uSky: { value: refl }, uAmount: { value: 0 }, uRefl: { value: null }, uTexMat: { value: new THREE2.Matrix4() }, uReflOn: { value: 0 } };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSky = U.uSky;
      sh.uniforms.uAmount = U.uAmount;
      sh.uniforms.uRefl = U.uRefl;
      sh.uniforms.uTexMat = U.uTexMat;
      sh.uniforms.uReflOn = U.uReflOn;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform mat4 uTexMat;\nvarying vec4 vRefl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRefl = uTexMat * vec4(position, 1.0);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uSky;\nuniform float uAmount;\nuniform sampler2D uRefl;\nuniform float uReflOn;\nvarying vec4 vRefl;").replace("#include <envmap_fragment>", `
      {
        vec3 vd = normalize(vViewPosition);
        vec3 wr = inverseTransformDirection(reflect(-vd, normal), viewMatrix);
        vec2 suv = vec2(atan(wr.z, wr.x) * 0.15915 + 0.5, asin(clamp(wr.y, -1.0, 1.0)) * 0.31831 + 0.5);
        vec3 sky = pow(texture2D(uSky, suv).rgb, vec3(2.2));
        if (uReflOn > 0.5) { vec4 ruv = vRefl; ruv.xy += normal.xy * 0.05 * ruv.w; sky = texture2DProj(uRefl, ruv).rgb; }
        float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(vd, normal), 0.0, 1.0), 4.0);
        outgoingLight = mix(outgoingLight, sky, clamp(fres * 1.1, 0.0, 0.85) * uAmount);
      }`);
    };
    mat.customProgramCacheKey = () => "water-refl";
    const hexs = (c) => "#" + new THREE2.Color(c).getHexString();
    function setSky(o) {
      const g = rc.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, RH);
      gr.addColorStop(0, hexs(o.zenith));
      gr.addColorStop(0.5, hexs(o.horizon));
      gr.addColorStop(0.5001, hexs(new THREE2.Color(o.horizon).multiplyScalar(0.55)));
      gr.addColorStop(1, hexs(new THREE2.Color(o.horizon).multiplyScalar(0.4)));
      g.fillStyle = gr;
      g.fillRect(0, 0, RW, RH);
      const n = Math.round(10 + 30 * (o.cover || 0));
      for (let i = 0; i < n; i++) {
        const x = i * 97 % RW, y = 10 + i * 53 % 46, w = 14 + i * 31 % 26, c = g.createRadialGradient(x, y, 1, x, y, w);
        c.addColorStop(0, "rgba(255,255,255," + (0.1 + 0.35 * (o.cover || 0)) + ")");
        c.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = c;
        g.fillRect(x - w, y - w, 2 * w, 2 * w);
      }
      const d = o.sunDir;
      if (d && d.y > -0.1) {
        const x = (Math.atan2(d.z, d.x) / (2 * Math.PI) + 0.5) * RW, y = (1 - (Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI + 0.5)) * RH, r = 16;
        const c = g.createRadialGradient(x, y, 0, x, y, r);
        c.addColorStop(0, hexs(o.sunColor || 16777215));
        c.addColorStop(0.18, hexs(o.sunColor || 16777215));
        c.addColorStop(1, "rgba(255,240,200,0)");
        g.fillStyle = c;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      refl.needsUpdate = true;
      U.uAmount.value = o.amount === void 0 ? 1 : o.amount;
    }
    setSky({ zenith: 4884180, horizon: 12375790, sunDir: { x: 0.3, y: 0.7, z: 0.3 }, cover: 0.3, amount: 1 });
    const mesh = new THREE2.Mesh(geo2, mat);
    mesh.position.y = SEA - 0.05;
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    const mir = { on: false, size: 384, rt: null, cam: new THREE2.PerspectiveCamera(), frame: 0, busy: false, tm: new THREE2.Matrix4() };
    const mp = new THREE2.Plane(), mq = new THREE2.Vector3(), mv = new THREE2.Vector4(), mq4 = new THREE2.Vector4();
    const v1 = new THREE2.Vector3(), v2 = new THREE2.Vector3(), v3 = new THREE2.Vector3(), nrm = new THREE2.Vector3(0, 1, 0), rot = new THREE2.Matrix4();
    mesh.onBeforeRender = (renderer, scene, camera) => {
      if (!mir.on || mir.busy || camera === mir.cam) return;
      if (!mir.rt || mir.rt.width !== mir.size) {
        if (mir.rt) mir.rt.dispose();
        mir.rt = new THREE2.WebGLRenderTarget(mir.size, Math.round(mir.size / 2), { minFilter: THREE2.LinearFilter, magFilter: THREE2.LinearFilter, depthBuffer: true });
        U.uRefl.value = mir.rt.texture;
      }
      const c = mir.cam, wp = v1.setFromMatrixPosition(mesh.matrixWorld), cp = v2.setFromMatrixPosition(camera.matrixWorld);
      U.uReflOn.value = 1;
      if (cp.y < SEA + 0.1) {
        U.uReflOn.value = 0;
        return;
      }
      mir.frame++;
      if (mir.frame % 2 === 0 && mir.have) {
        return;
      }
      const view = v3.copy(wp).sub(cp);
      view.reflect(nrm).negate().add(wp);
      rot.extractRotation(camera.matrixWorld);
      const look = new THREE2.Vector3(0, 0, -1).applyMatrix4(rot).add(cp), tgt = new THREE2.Vector3().copy(wp).sub(look).reflect(nrm).negate().add(wp);
      c.position.copy(view);
      c.up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm);
      c.lookAt(tgt);
      c.far = Math.min(camera.far, 1400);
      c.near = camera.near;
      c.fov = camera.fov;
      c.aspect = camera.aspect;
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
      c.matrixWorldInverse.copy(c.matrixWorld).invert();
      {
        const P3 = c.projectionMatrix, e = P3.elements;
        mp.setFromNormalAndCoplanarPoint(nrm, mq.set(0, SEA - 0.02, 0)).applyMatrix4(c.matrixWorldInverse);
        mv.set(mp.normal.x, mp.normal.y, mp.normal.z, mp.constant);
        mq4.set((Math.sign(mv.x) + e[8]) / e[0], (Math.sign(mv.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
        mv.multiplyScalar(2 / mv.dot(mq4));
        e[2] = mv.x;
        e[6] = mv.y;
        e[10] = mv.z + 1 - 3e-3;
        e[14] = mv.w;
      }
      U.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(mesh.matrixWorld);
      const prevRT = renderer.getRenderTarget(), shAuto = renderer.shadowMap.autoUpdate, xr = renderer.xr.enabled;
      mir.busy = true;
      mesh.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.xr.enabled = false;
      renderer.setRenderTarget(mir.rt);
      renderer.clear();
      renderer.render(scene, c);
      renderer.setRenderTarget(prevRT);
      renderer.shadowMap.autoUpdate = shAuto;
      renderer.xr.enabled = xr;
      mesh.visible = true;
      mir.busy = false;
      mir.have = true;
    };
    const base = new THREE2.Color(3114676).convertSRGBToLinear(), alt = new THREE2.Color(3839933).convertSRGBToLinear();
    return {
      mesh,
      setSky,
      /** Miroir réel : on = actif ; size = largeur de l'image (384 conseillé ; 0 = coupé). */
      setReflection(on, size) {
        mir.on = !!on && size !== 0;
        if (size) mir.size = size;
        if (!mir.on) {
          U.uReflOn.value = 0;
        }
      },
      update(cam, t) {
        mesh.position.x = Math.round(cam.x / 64) * 64;
        mesh.position.z = Math.round(cam.z / 64) * 64;
        mesh.position.y = SEA - 0.05 + Math.sin(t * 0.8) * 0.04;
        nm.offset.set(t * 4e-3 % 1, t * 27e-4 % 1);
        mat.color.copy(base).lerp(alt, 0.5 + 0.5 * Math.sin(t * 0.5));
      }
    };
  }
  var init_water = __esm({
    "common/world/water.js"() {
      init_shape();
    }
  });

  // common/world/vehicle-world.js
  function createVehicleWorld(world2, { solid: solid2 = true } = {}) {
    return {
      /** Sol (relief, toits, rampes) ; l'eau est un fond plat juste sous la surface (la voiture flotte et ralentit : surface 'water'). */
      groundAt: (x, z) => {
        const g = world2.groundAt(x, z);
        if (g < SEA - 0.4) return SEA - 0.4;
        if (g !== world2.terrainAt(x, z)) return g;
        const c = settlementNear(x, z);
        if (c && c.kind === "city" && Math.abs(x - c.x) < 3 * P2 && Math.abs(z - c.z) < 3 * P2) {
          const dx = ((x - c.x) % P2 + P2) % P2, dz = ((z - c.z) % P2 + P2) % P2;
          if (dx < 5 || dx > P2 - 5 || dz < 5 || dz > P2 - 5) return g + 0.14;
        }
        const r = nearestRoad(x, z);
        return r.d < r.half + 0.3 && roadAllowed(x, z) > 0.95 ? g + 0.15 : g;
      },
      /** Obstacle (bâtiment, arbre, rocher…) → normale de l'obstacle vers le véhicule, sinon faux. */
      blocked: solid2 ? (x, z, r, alt) => {
        const o = world2.push(x, z, world2.groundAt(x, z) + (alt || 0), r);
        return o.hit ? { nx: o.nx, nz: o.nz } : false;
      } : () => false,
      surface(x, z) {
        const h2 = world2.heightAt(x, z);
        if (h2 < SEA - 0.3) return "water";
        const r = nearestRoad(x, z);
        if (r.d < r.half + 0.6 && roadAllowed(x, z) > 0.5 || settlementNear(x, z)) return "road";
        const b = world2.biomeOf(x, z, h2);
        return b === "snow" ? "snow" : b === "desert" || b === "badlands" || b === "beach" ? "sand" : "grass";
      }
    };
  }
  var init_vehicle_world = __esm({
    "common/world/vehicle-world.js"() {
      init_roads();
      init_shape();
      init_cities();
    }
  });

  // common/world/index.js
  function createWorld(ctx2, opts = {}) {
    const THREE2 = ctx2.THREE;
    const quality = QUALITY2[opts.quality] ? opts.quality : "max", profile = QUALITY2[quality];
    const features2 = { ...FEATURES, ...opts.features || {} };
    if (opts.seed) setWorldSeed(opts.seed);
    const hooks = opts.hooks || {};
    const world2 = new THREE2.MeshPhongMaterial({ vertexColors: true, specular: 0, shininess: 0 });
    const grey = new THREE2.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, THREE2.RGBAFormat);
    grey.needsUpdate = true;
    const detail = { value: grey };
    world2.onBeforeCompile = (sh) => {
      sh.uniforms.uDetail = detail;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vWxz;\nvarying float vDist;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWxz = (modelMatrix * vec4(position, 1.0)).xz; vDist = length((modelViewMatrix * vec4(position, 1.0)).xyz);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vWxz;\nvarying float vDist;\nuniform sampler2D uDetail;").replace("#include <color_fragment>", `#include <color_fragment>
      {
        float dist = vDist;
        float near = 1.0 - smoothstep(15.0, 80.0, dist);
        vec3 fine = texture2D(uDetail, vWxz * 0.55).rgb, mid = (texture2D(uDetail, vWxz * 0.031).rgb + texture2D(uDetail, vWxz * 0.0137 + 0.37).rgb) * 0.5;
        float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        float asph = (1.0 - smoothstep(0.03, 0.10, (mx - mn) / max(mx, 0.001))) * (1.0 - smoothstep(0.07, 0.22, lum));
        float snowy = (1.0 - smoothstep(0.14, 0.3, (mx - mn) / max(mx, 0.001))) * smoothstep(0.28, 0.42, lum);
        float calm = 1.0 - 0.95 * snowy;                                  // la neige (claire, peu color\xE9e) n'a presque pas de grain : \xE0 plat il se lisait en bandes
        float grain = (fine.r - 0.5) * 0.55 * near * calm, blotch = (mid.b - 0.5) * 0.6 * calm;
        diffuseColor.rgb *= mix(1.0 + grain + blotch, 0.62 + 0.8 * mix(0.5, fine.g, near) + (mid.g - 0.5) * 0.3, asph);
      }`);
    };
    world2.customProgramCacheKey = () => "world-detail";
    const windows2 = new THREE2.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const colliders = createColliders(CELL);
    const prebuilt = /* @__PURE__ */ new Map(), farPre = /* @__PURE__ */ new Map(), lastCam = { x: 1e9, z: 1e9, n: 0 };
    const templates2 = makeTemplates();
    const gtemplates = makeGoofyTemplates(THREE2);
    const models = createModels(ctx2);
    const gen = { set: 0, nat: 0 };
    const state = { thin: 1 };
    const lampSink = { set() {
    }, drop() {
    } };
    const build = createCellBuilder(ctx2, {
      lamps: lampSink,
      models,
      gen: () => gen,
      thin: () => state.thin,
      templates: templates2,
      gtemplates,
      profile,
      features: features2,
      materials: { world: world2, windows: windows2 },
      colliders,
      decorate: hooks.decorate
    });
    const vdist = () => ctx2.perf && ctx2.perf.tier && ctx2.perf.tier.viewDistance || 600;
    const ahead = { lead: 0, v: 0, px: 0, pz: 0 };
    const nearR = () => Math.max(140, Math.min(420, vdist() * 0.55 * profile.view)) + ahead.lead;
    const farR = () => vdist() * 0.95 + ahead.lead * 1.5;
    const streamer = createStreamer(ctx2, {
      cell: CELL,
      get loadRadius() {
        return nearR();
      },
      build(cx, cz) {
        const k = cx + "," + cz, p = prebuilt.get(k);
        if (p) {
          prebuilt.delete(k);
          return p;
        }
        return build(cx, cz);
      },
      onUnload(obj, cx, cz) {
        colliders.remove(cx, cz);
        lampSink.drop(cx + "," + cz);
      },
      maxQueue: 10
    });
    const farMat = new THREE2.MeshPhongMaterial({ vertexColors: true, specular: 0, shininess: 0, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
    const farBuild = createCellBuilder(ctx2, {
      models,
      gen: () => gen,
      thin: () => state.thin,
      templates: templates2,
      gtemplates,
      far: true,
      profile: { res: 8, vegetation: 0, view: 1 },
      nearProfile: profile,
      features: { ramps: false, pads: false, villages: false, silhouettes: features2.villages, sites: false, vegetation: features2.vegetation, water: true },
      materials: { world: farMat, windows: windows2 },
      colliders: { set() {
      }, remove() {
      } },
      decorate: null
    });
    const farStreamer = createStreamer(ctx2, {
      cell: CELL,
      get loadRadius() {
        return farR();
      },
      get unloadRadius() {
        return farR() * 1.4;
      },
      backFactor: 0.7,
      build(cx, cz) {
        const k = cx + "," + cz, p = farPre.get(k);
        if (p) {
          farPre.delete(k);
          return p;
        }
        return farBuild(cx, cz);
      },
      onLoad(obj, cx, cz) {
        obj.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            o.receiveShadow = false;
          }
        });
        farFix(obj, cx, cz);
      },
      maxQueue: 6
    });
    const water = createWater(ctx2);
    water.mesh.visible = features2.water;
    ctx2.scene.add(water.mesh);
    function finishModels(g) {
      if (models.ready) {
        applyNature(templates2, models);
        applyLibrary(gtemplates, models);
      }
      if (g === void 0 || g === "roads" || g === "houses") gen.set++;
      if (g === void 0 || g === "nature") gen.nat++;
      if (g === void 0) {
        gen.set = 0;
        gen.nat = 0;
      }
      if (models.errors.length && g === void 0) console.warn("[world] mod\xE8les :", models.errors.join(" | "));
    }
    let job = null;
    const hasSettlement = (cx, cz) => {
      const x = (cx + 0.5) * CELL, z = (cz + 0.5) * CELL;
      for (const [a, b] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) if (settlementNear(x + a * CELL, z + b * CELL)) return true;
      return false;
    };
    function restream(cam) {
      if (!job) {
        const g0 = gen.set, g1 = gen.nat;
        let best = null, bd = 1e18;
        const look = (make2, penalty) => (obj, cx2, cz2) => {
          const u = obj.userData, vs = u.genSet || 0, vn2 = u.genNat || 0;
          if (vs >= g0 && vn2 >= g1) return;
          if (vs < g0 && vn2 >= g1 && !hasSettlement(cx2, cz2)) {
            u.genSet = g0;
            return;
          }
          const d = Math.hypot((cx2 + 0.5) * CELL - cam.x, (cz2 + 0.5) * CELL - cam.z) + penalty;
          if (d < bd) {
            bd = d;
            best = { obj, cx: cx2, cz: cz2, make: make2, far: make2 === farBuild };
          }
        };
        streamer.forEachLoaded(look(build, 0));
        farStreamer.forEachLoaded(look(farBuild, 1e6));
        if (!best) return;
        job = { ...best, it: best.make(best.cx, best.cz) };
      }
      const t0 = performance.now();
      let r;
      do {
        r = job.it.next();
      } while (!r.done && performance.now() - t0 < 3);
      if (!r.done) return;
      const fresh = r.value, { obj: old, far, cx, cz } = job;
      job = null;
      for (const c of [...old.children]) {
        old.remove(c);
        if (c.geometry) c.geometry.dispose();
      }
      for (const c of [...fresh.children]) {
        fresh.remove(c);
        old.add(c);
      }
      Object.assign(old.userData, fresh.userData);
      if (far) {
        old.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            o.receiveShadow = false;
          }
        });
        farFix(old, cx, cz);
      }
    }
    async function loadDetail() {
      try {
        await ctx2.loader.load(["textures/world-detail"]);
        const t = ctx2.loader.get("textures/world-detail");
        t.wrapS = t.wrapT = THREE2.RepeatWrapping;
        t.anisotropy = 4;
        detail.value = t;
        world2.needsUpdate = true;
      } catch (e) {
        console.warn("[world] texture de d\xE9tail :", e.message || e);
      }
    }
    const nodeH = /* @__PURE__ */ new Map();
    function meshHeight(x, z) {
      const S4 = CELL / profile.res, gx = x / S4, gz = z / S4, i = Math.floor(gx), j = Math.floor(gz), fx2 = gx - i, fz = gz - j;
      const H = (a, b) => {
        const k = a * 100003 + b;
        let v = nodeH.get(k);
        if (v === void 0) {
          if (nodeH.size > 8e4) nodeH.clear();
          v = heightAt(a * S4, b * S4);
          nodeH.set(k, v);
        }
        return v;
      };
      const A = H(i, j), B3 = H(i + 1, j), C2 = H(i + 1, j + 1), D = H(i, j + 1);
      if ((i + j & 1) === 0) return fx2 >= fz ? A + (B3 - A) * fx2 + (C2 - B3) * fz : A + (D - A) * fz + (C2 - D) * fx2;
      return fx2 + fz <= 1 ? A + (B3 - A) * fx2 + (D - A) * fz : C2 + (D - C2) * (1 - fx2) + (B3 - C2) * (1 - fz);
    }
    const nearShown = (cx, cz) => {
      const o = streamer.cellAt((cx + 0.5) * CELL, (cz + 0.5) * CELL);
      return !!(o && o.parent);
    };
    function farFix(obj, cx, cz) {
      const own = nearShown(cx, cz);
      let all = own;
      for (let a = -1; a <= 1 && all; a++) for (let b = -1; b <= 1; b++) if (!nearShown(cx + a, cz + b)) {
        all = false;
        break;
      }
      obj.visible = !all;
      obj.position.y = own ? -1.4 : 0;
      const geo2 = obj.children[0] && obj.children[0].geometry;
      if (geo2 && geo2.userData.ground) geo2.setDrawRange(0, own ? geo2.userData.ground : geo2.attributes.position.count);
    }
    let farT = 0;
    function treeDistance(camPos) {
      const lodDist = Math.max(80, Math.min(160, vdist() * 0.22));
      streamer.forEachLoaded((obj) => {
        const mesh = obj.children[0], geo2 = mesh && mesh.geometry, lod = geo2 && geo2.userData.lod;
        if (!lod) return;
        const dx = Math.max(obj.position.x - camPos.x, 0, camPos.x - obj.position.x - CELL), dz = Math.max(obj.position.z - camPos.z, 0, camPos.z - obj.position.z - CELL);
        const d = Math.hypot(dx, dz), far = geo2.userData.far ? d > lodDist - 12 : d > lodDist;
        if (far === !!geo2.userData.far) return;
        geo2.userData.far = far;
        geo2.setDrawRange(far ? lod.detail : 0, far ? lod.base + lod.far : lod.detail + lod.base);
      });
    }
    let surf = null, wetK = 1;
    const crops = createCrops(ctx2, { models, material: world2, heightAt: (x, z) => api.terrainAt(x, z) });
    const roadworks = createRoadworks(ctx2, { models, material: world2, heightAt: (x, z) => api.terrainAt(x, z) });
    const cityLights = createCityLights(ctx2, { material: world2 });
    const guardrails = createGuardrails(ctx2, { material: world2, heightAt: (x, z) => api.terrainAt(x, z) });
    const api = {
      quality,
      config: { seed: opts.seed || 0, quality, features: features2, profile },
      lamps: lampSink,
      colliders,
      streamer,
      farStreamer,
      water,
      state,
      models,
      materials: { world: world2, windows: windows2 },
      heightAt,
      biomeOf,
      /** Avant « Jouer » : la texture de détail + SEULEMENT les modèles de la zone de départ (zone = { x, z, r } ; un village dans le rayon → le minimum de routes et de maisons, sinon rien : le sol, l'eau et la nature en code suffisent).
       *  Sans zone : tout est chargé (ancien comportement). Un échec laisse les modèles de secours en code. À appeler avant prebuild ; le reste : loadRest(). */
      async load(onProgress, zone) {
        if (!zone) await loadDetail();
        if (!zone) {
          await models.load(onProgress);
          finishModels();
          return;
        }
        let village3 = false;
        for (let dx = -zone.r; dx <= zone.r && !village3; dx += 48) for (let dz = -zone.r; dz <= zone.r && !village3; dz += 48) if (Math.hypot(dx, dz) <= zone.r + 48 && settlementNear(zone.x + dx, zone.z + dz)) village3 = true;
        if (village3) await models.load(onProgress, models.groups.start);
        else if (onProgress) onProgress(1);
        finishModels();
      },
      /** Après « Jouer » : charge le reste des modèles par familles (routes, maisons, nature), sans bloquer le jeu ; les cellules déjà construites sont refaites peu à peu (update). Rend la main à la fin. */
      async loadRest() {
        await loadDetail();
        for (const g of ["roads", "houses", "nature"]) {
          await models.load(null, models.groups[g]);
          finishModels(g);
          await new Promise((r) => setTimeout(r, 50));
        }
        if (models.errors.length) console.warn("[world] mod\xE8les :", models.errors.join(" | "));
      },
      /** Sol sous (x, z) pour un corps à l'altitude y : relief, toits, rampes. */
      /** Relief tel qu'il est DESSINÉ (triangles de la cellule), sans toits ni rampes : la base du sol de la physique. */
      terrainAt: (x, z) => meshHeight(x, z),
      groundAt(x, z, y = 1e9) {
        const g = meshHeight(x, z), s = colliders.surface(x, z, y, g);
        return s > g ? s : g;
      },
      /** Repousse un disque hors des obstacles : { x, z, nx, nz, hit } (normale de l'obstacle vers le corps). */
      push: (x, z, y, r) => colliders.push(x, z, y, r),
      /** Vrai si (x, z) est sur une plaque de vitesse dessinée par le monde (l'effet est une règle du jeu). */
      padAt(x, z) {
        if (!features2.pads) return false;
        const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          for (const p of roadFeatures(cx + a, cz + b, CELL).pads) {
            const fx2 = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), dx = x - p.x, dz = z - p.z;
            if (Math.abs(dx * fx2 + dz * fz) < 4 && Math.abs(-dx * fz + dz * fx2) < 3) return true;
          }
        }
        return false;
      },
      /** Le monde tel que le voient les véhicules (createVehicle) : { groundAt, blocked, surface }. solid:false = pas de collisions (trafic). */
      vehicleWorld: (o) => createVehicleWorld(api, o),
      /** Sol mouillé (0..1, donné par le ciel : sky.weather.wetness) : assombrit la terre, les routes et le lointain. */
      setWetness(w) {
        const k = 1 - 0.32 * Math.max(0, Math.min(1, w));
        if (Math.abs(k - wetK) > 4e-3) {
          wetK = k;
          world2.color.setScalar(k);
          farMat.color.setScalar(k);
        }
      },
      /** Matière du sol en (x, z) : 'road' | 'water' | 'snow' | 'sand' | 'grass' (les routes et les villes donnent 'road'). */
      surface: (x, z) => (surf || (surf = createVehicleWorld(api, { solid: false }))).surface(x, z),
      /** 0.25..1 : moins d'objets dans les NOUVELLES cellules si le jeu rame (jamais moins de qualité). */
      setThin(k) {
        state.thin = Math.max(0.25, Math.min(1, k));
      },
      /** Construit d'avance les cellules autour de (x, z) ; rend la main entre chaque cellule. */
      /** Construit d'avance, derrière l'écran de chargement : d'abord le détail près du départ, puis la vue lointaine, avec un budget de temps (le reste arrive par morceaux en jouant). */
      async prebuild(x, z, radius, onProgress, budgetMs = 8e3) {
        const t0 = performance.now(), ccx = Math.floor(x / CELL), ccz = Math.floor(z / CELL);
        const ring2 = (R5, near2) => {
          const n = Math.ceil(R5 / CELL), list = [];
          for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (Math.hypot((ccx + a + 0.5) * CELL - x, (ccz + b + 0.5) * CELL - z) <= R5) list.push([ccx + a, ccz + b, a * a + b * b]);
          return list.sort((p, q) => p[2] - q[2]);
        };
        const near = ring2(Math.min(radius, nearR() * 0.85)), far = ring2(farR());
        const total = near.length + far.length;
        let done = 0;
        const run = async (list, fn, share) => {
          for (const [cx, cz] of list) {
            if (performance.now() - t0 > budgetMs * share) break;
            fn(cx, cz);
            if (++done % 3 === 0) {
              if (onProgress) onProgress(Math.min(1, done / total));
              await new Promise((r) => setTimeout(r, 0));
            }
          }
        };
        const drain = (g) => {
          let s;
          do {
            s = g.next();
          } while (!s.done);
          return s.value;
        };
        await run(near, (cx, cz) => prebuilt.set(cx + "," + cz, drain(build(cx, cz))), 0.65);
        await run(far, (cx, cz) => farPre.set(cx + "," + cz, drain(farBuild(cx, cz))), 1);
        if (onProgress) onProgress(1);
      },
      update(camPos, forward, dt, time, daylight) {
        if (Math.abs(camPos.x - lastCam.x) + Math.abs(camPos.z - lastCam.z) > CELL * 2) lastCam.n = 120;
        lastCam.x = camPos.x;
        lastCam.z = camPos.z;
        if (lastCam.n > 0) {
          lastCam.n--;
          streamer.refresh();
          farStreamer.refresh();
        }
        if (dt > 0 && dt < 0.5) {
          const sp = Math.hypot(camPos.x - ahead.px, camPos.z - ahead.pz) / dt;
          if (sp < 400) ahead.v += (sp - ahead.v) * Math.min(1, dt * 2);
          ahead.lead = Math.min(260, Math.max(0, ahead.v - 25) * 1.3);
        }
        ahead.px = camPos.x;
        ahead.pz = camPos.z;
        const fl = Math.hypot(forward.x, forward.z) || 1, sh = ahead.lead * 0.5;
        const aheadPos = { x: camPos.x + forward.x / fl * sh, z: camPos.z + forward.z / fl * sh };
        streamer.update(aheadPos, forward);
        if (gen.set || gen.nat) restream(camPos);
        treeDistance(camPos);
        if ((farT -= dt) <= 0) {
          farT = 0.35;
          farStreamer.forEachLoaded((obj, cx, cz) => farFix(obj, cx, cz));
        }
        farStreamer.update(aheadPos, forward);
        water.update(camPos, time);
        crops.update(dt, camPos);
        roadworks.update(dt, camPos);
        guardrails.update(dt, camPos);
        cityLights.update(dt, camPos);
        const k = 1 - daylight;
        windows2.color.setRGB(0.22 + 0.78 * k, 0.32 + 0.68 * k, 0.5 + 0.5 * k);
      },
      biomeName: (x, z) => BIOME_FR[biomeOf(x, z)] || ""
    };
    return api;
  }
  var QUALITY2, FEATURES;
  var init_world = __esm({
    "common/world/index.js"() {
      init_render();
      init_colliders();
      init_cell();
      init_templates();
      init_goofy2();
      init_crops();
      init_roadworks();
      init_guardrails();
      init_city_lights();
      init_models();
      init_nature();
      init_terrain();
      init_shape();
      init_water();
      init_noise();
      init_roads();
      init_vehicle_world();
      init_terrain();
      init_shape();
      init_relief();
      init_roads();
      init_builder();
      init_noise();
      QUALITY2 = {
        max: { res: 32, vegetation: 1.35, view: 1 },
        standard: { res: 16, vegetation: 0.7, view: 0.8 },
        light: { res: 12, vegetation: 0.4, view: 0.6 }
      };
      FEATURES = { ramps: true, pads: true, villages: true, sites: true, vegetation: true, water: true };
    }
  });

  // games/libre/eggs/props.js
  function roof(p, h2) {
    const { b, lx, lz, y } = p, wall = lin(14932153), w = 16;
    box(b, lx, y - 0.3, lz, w, h2 + 0.3, w, wall, 0, shade(wall, 0.8));
    box(b, lx, y + h2, lz, w + 0.6, 0.7, w + 0.6, shade(wall, 0.85));
    for (let i = 0; i < 3; i++) for (let k = 0; k < Math.floor(h2 / 3.4); k++) box(b, lx - 4.5 + i * 4.5, y + 2 + k * 3.4, lz - w / 2 - 0.05, 1.8, 1.9, 0.1, lin(6258581));
    box(b, lx - 0.6, y + h2 + 0.7, lz - 0.6, 1.2, 0.2, 1.2, shade(GOLD, 0.9));
    blob(b, lx, y + h2 + 2.1, lz, 0.9, 0.9, 0.9, GOLD, 70, 0.05);
    p.rect(0, 0, w / 2, w / 2, y + h2);
    p.ramp(h2 / 0.27, 6, h2, w / 2);
  }
  var GOLD, STONE3, SAND, WHITE4, RED2, BLUE2, WOOD2, DARK2, ring, props;
  var init_props = __esm({
    "games/libre/eggs/props.js"() {
      init_world();
      GOLD = lin(15251747);
      STONE3 = lin(10197653);
      SAND = lin(14272928);
      WHITE4 = lin(15855592);
      RED2 = lin(13777195);
      BLUE2 = lin(3835592);
      WOOD2 = lin(8018490);
      DARK2 = lin(2763310);
      ring = (b, cx, cy, cz, R5, t, col, n = 8, yaw = 0, from = 0, to = 6.2832) => {
        for (let i = 0; i < n; i++) {
          const a = from + (to - from) * (i + 0.5) / n, len = t;
          const px = Math.cos(a) * R5, py = Math.sin(a) * R5;
          box(b, cx + px * Math.cos(yaw) - t / 2, cy + py - t / 2, cz - px * Math.sin(yaw) - t / 2, t * 1.3, t, t * 1.3, col, 0);
        }
      };
      props = {
        duck(p) {
          const { b, lx, lz, y } = p;
          cyl(b, lx, y, lz, 4.4, 4, 0.9, 10, STONE3);
          blob(b, lx, y + 3.6, lz, 3.4, 2.7, 4, GOLD, 1, 0.08);
          blob(b, lx, y + 3.3, lz - 3.4, 1.6, 1.5, 1.6, shade(GOLD, 0.95), 2, 0.08);
          blob(b, lx, y + 6.4, lz + 2.4, 1.9, 1.9, 1.9, GOLD, 3, 0.06);
          box(b, lx - 0.7, y + 5.7, lz + 3.6, 1.4, 0.45, 1.5, lin(15234076));
          box(b, lx - 1.15, y + 6.8, lz + 3.9, 0.3, 0.3, 0.3, DARK2);
          box(b, lx + 0.85, y + 6.8, lz + 3.9, 0.3, 0.3, 0.3, DARK2);
          p.circle(0, 0, 3.6, y + 7.5);
        },
        ufo(p) {
          const { b, lx, lz, y } = p;
          for (let i = 0; i < 3; i++) {
            const a = i * 2.094;
            cyl(b, lx + Math.cos(a) * 3, y, lz + Math.sin(a) * 3, 0.25, 0.2, 1.4, 4, lin(7041144));
          }
          cyl(b, lx, y + 1.2, lz, 6.4, 3.4, 1, 12, lin(11844034));
          cyl(b, lx, y + 2.2, lz, 3.4, 2, 0.7, 12, lin(9278364));
          blob(b, lx, y + 2.7, lz, 2.2, 1.7, 2.2, lin(10477808), 4, 0.04);
          for (let i = 0; i < 10; i++) {
            const a = i / 10 * 6.2832;
            box(b, lx + Math.cos(a) * 6, y + 1.5, lz + Math.sin(a) * 6, 0.45, 0.45, 0.45, [lin(15913802), lin(14698044), lin(4890080)][i % 3]);
          }
          p.circle(0, 0, 6.4, y + 3.2);
        },
        henge(p) {
          const { b, lx, lz, y, R: R5 } = p;
          for (let i = 0; i < 9; i++) {
            const a = i / 9 * 6.2832, x = Math.cos(a) * 8, z = Math.sin(a) * 8, h2 = 4 + R5() * 1.2;
            box(b, lx + x, y - 0.3, lz + z, 1.5, h2, 1.1, shade(STONE3, 0.9 + R5() * 0.2), -a);
            p.circle(x, z, 0.95, y + h2);
          }
          for (const i of [0, 3, 6]) {
            const a0 = i / 9 * 6.2832, a1 = (i + 1) / 9 * 6.2832, am = (a0 + a1) / 2;
            box(b, lx + Math.cos(am) * 7.9, y + 4, lz + Math.sin(am) * 7.9, 5.6, 0.8, 1.3, shade(STONE3, 1.05), -am - 1.5708);
          }
        },
        obelisk(p) {
          const { b, lx, lz, y } = p;
          box(b, lx, y - 0.3, lz, 4, 1.2, 4, shade(SAND, 0.9));
          cyl(b, lx, y + 0.9, lz, 1.5, 0.9, 12, 4, SAND, Math.PI / 4);
          cyl(b, lx, y + 12.9, lz, 0.9, 0, 2, 4, GOLD, Math.PI / 4);
          p.circle(0, 0, 1.9, y + 14);
        },
        pyramid(p) {
          const { b, lx, lz, y } = p;
          for (let i = 0; i < 3; i++) {
            const w = 24 - i * 7.5;
            box(b, lx, y - 0.4 + i * 6, lz, w, 6.2, w, shade(SAND, 1 - i * 0.05), 0, shade(SAND, 0.8));
            p.rect(0, 0, w / 2, w / 2, y + (i + 1) * 6 - 0.2);
          }
          cyl(b, lx, y + 17.8, lz, 3.2, 0, 3.4, 4, GOLD, Math.PI / 4);
        },
        lonetree(p) {
          const { b, lx, lz, y } = p;
          cyl(b, lx, y - 0.2, lz, 1, 0.6, 7.5, 6, lin(7031343));
          blob(b, lx, y + 10, lz, 6, 4.6, 6, lin(15778618), 5);
          blob(b, lx + 3, y + 8, lz + 1, 3.6, 3, 3.6, lin(15054124), 6);
          p.circle(0, 0, 1.1, y + 12);
        },
        sofa(p) {
          const { b, lx, lz, y } = p, red = lin(11745582);
          box(b, lx, y, lz, 8, 0.08, 6, lin(4165514));
          box(b, lx, y + 0.1, lz, 3.8, 0.9, 1.5, red);
          box(b, lx, y + 0.5, lz - 0.75, 3.8, 1.3, 0.4, shade(red, 0.9));
          box(b, lx - 1.95, y + 0.1, lz, 0.3, 1.2, 1.5, shade(red, 0.85));
          box(b, lx + 1.95, y + 0.1, lz, 0.3, 1.2, 1.5, shade(red, 0.85));
          cyl(b, lx + 3.2, y + 0.1, lz - 1.5, 0.08, 0.08, 2.4, 4, DARK2);
          cyl(b, lx + 3.2, y + 2.4, lz - 1.5, 0.5, 0.35, 0.6, 6, lin(15984304));
          box(b, lx, y + 0.1, lz + 2.2, 1.6, 0.45, 0.9, WOOD2);
          p.rect(0, 0, 2.2, 1, y + 1.8);
        },
        mushroom(p) {
          const { b, lx, lz, y, R: R5 } = p;
          cyl(b, lx, y - 0.2, lz, 1.4, 1, 5.4, 7, lin(15788240));
          blob(b, lx, y + 5.6, lz, 5, 2.8, 5, RED2, 7, 0.07);
          for (let i = 0; i < 7; i++) {
            const a = R5() * 6.2832, d = 1 + R5() * 2.8;
            blob(b, lx + Math.cos(a) * d, y + 7.4 - d * 0.28, lz + Math.sin(a) * d, 0.7, 0.35, 0.7, WHITE4, i, 0.05);
          }
          p.circle(0, 0, 1.5, y + 6);
        },
        snowman(p) {
          const { b, lx, lz, y } = p, W = lin(16054266);
          blob(b, lx, y + 1.5, lz, 1.8, 1.6, 1.8, W, 8, 0.05);
          blob(b, lx, y + 3.7, lz, 1.35, 1.25, 1.35, W, 9, 0.05);
          blob(b, lx, y + 5.5, lz, 1, 1, 1, W, 10, 0.05);
          box(b, lx - 0.15, y + 5.45, lz + 0.9, 0.3, 0.3, 1.2, lin(15234076));
          box(b, lx - 0.6, y + 5.9, lz + 0.8, 0.2, 0.2, 0.2, DARK2);
          box(b, lx + 0.4, y + 5.9, lz + 0.8, 0.2, 0.2, 0.2, DARK2);
          cyl(b, lx, y + 6.3, lz, 0.9, 0.9, 0.12, 8, DARK2);
          cyl(b, lx, y + 6.4, lz, 0.55, 0.55, 0.8, 8, DARK2);
          box(b, lx - 2.6, y + 3.9, lz, 1.8, 0.12, 0.12, WOOD2, 0.4);
          box(b, lx + 1, y + 3.9, lz, 1.8, 0.12, 0.12, WOOD2, -0.4);
          p.circle(0, 0, 1.9, y + 7);
        },
        arch(p) {
          const { b, lx, lz, y } = p, g = lin(8815227);
          blob(b, lx - 4, y + 3.5, lz, 2.6, 4.6, 2.8, g, 11, 0.12);
          blob(b, lx + 4, y + 3.5, lz, 2.6, 4.6, 2.8, shade(g, 1.06), 12, 0.12);
          blob(b, lx, y + 8, lz, 6.4, 1.9, 2.6, shade(g, 0.95), 13, 0.1);
          box(b, lx - 0.5, y, lz, 1, 0.7, 0.8, GOLD);
          box(b, lx - 0.5, y + 0.7, lz, 1, 0.12, 0.8, shade(GOLD, 1.1));
          p.circle(-4, 0, 2.8, y + 8);
          p.circle(4, 0, 2.8, y + 8);
        },
        islet(p) {
          const { b, lx, lz, y } = p, bed = p.ground;
          const top = y + 0.7;
          cyl(b, lx, bed - 0.5, lz, 8, 4.8, top - bed + 0.5, 9, lin(15063460));
          b.add(p.T.palm[0], lx - 0.5, top - 0.1, lz, 0.6, 1.2);
          box(b, lx + 1.8, top, lz + 1.2, 1, 0.7, 0.7, WOOD2);
          box(b, lx + 1.8, top + 0.7, lz + 1.2, 1.02, 0.15, 0.72, GOLD);
          p.circle(0, 0, 5, top + 1);
        },
        waterfall(p) {
          const { b, lx, lz, y } = p, g = lin(8419706);
          box(b, lx, y - 0.5, lz, 9, 13, 4.5, g, 0, shade(g, 1.1));
          blob(b, lx, y + 12.8, lz, 5.2, 1.6, 2.8, shade(g, 1.05), 14, 0.1);
          box(b, lx - 1.2, y + 0.4, lz + 2.3, 2.4, 12.4, 0.25, lin(9425904));
          cyl(b, lx, y - 0.05, lz + 5.2, 5, 5, 0.12, 10, lin(6141664));
          p.rect(0, 0, 4.6, 2.3, y + 13);
        },
        rooftop(p) {
          roof(p, 9);
        },
        rooftop2(p) {
          roof(p, 14);
        },
        billboard(p) {
          const { b, lx, lz, y } = p, yaw = p.yaw;
          const L3 = (u, v, h2) => [lx + u * Math.cos(yaw) + v * Math.sin(yaw), y + h2, lz - u * Math.sin(yaw) + v * Math.cos(yaw)];
          for (const s of [-1, 1]) {
            const q = L3(s * 6, 0, 0);
            box(b, q[0] - 0.3, y - 0.2, q[2] - 0.3, 0.6, 8, 0.6, lin(5592924));
            p.circle(s * 6 * Math.cos(yaw), -s * 6 * Math.sin(yaw), 0.5, y + 8);
          }
          const c = L3(0, 0, 4.2);
          box(b, c[0], c[1], c[2], 15, 6.4, 0.5, lin(1914199), yaw, lin(1319995));
          for (const s of [-1, 1]) ring(b, ...L3(s * 2.4, 0.33, 7.2).slice(0, 1), L3(0, 0, 7.2)[1], L3(s * 2.4, 0.33, 7.2)[2], 1.9, 0.5, WHITE4, 8, yaw);
          box(b, ...[L3(0, 0.2, 5.2)[0], L3(0, 0.2, 5.2)[1], L3(0, 0.2, 5.2)[2]], 11, 0.35, 0.2, lin(15234076), yaw);
        },
        leviathan(p) {
          const { b, lx, lz, y } = p, g = lin(4165482);
          for (let i = 0; i < 8; i++) {
            const x = (i - 3.5) * 4.2, h2 = Math.abs(Math.sin(i * 0.9 + 0.4)) * 3.2, r = 2.3 - i * 0.12;
            blob(b, lx + x, y + h2 - 0.6, lz + Math.sin(i * 0.7) * 2, r * 1.2, r, r, i === 0 ? shade(g, 1.1) : shade(g, 0.9 + i % 2 * 0.15), 20 + i, 0.1);
            if (i > 0 && i < 7) box(b, lx + x - 0.15, y + h2 + r - 0.4, lz + Math.sin(i * 0.7) * 2, 0.3, 1.1, 1.4, lin(13228394));
            if (h2 + r > 1) p.circle(x, Math.sin(i * 0.7) * 2, r * 0.9, y + h2 + r);
          }
          box(b, lx - 14.3, y + 2.2, lz - 0.8, 0.4, 0.4, 0.4, lin(15913802));
          box(b, lx - 14.3, y + 2.2, lz + 0.8, 0.4, 0.4, 0.4, lin(15913802));
        },
        engine(p) {
          const { b, lx, lz, y } = p, ST = shade(STONE3, 0.8);
          box(b, lx, y - 0.2, lz, 6, 1.2, 4, ST);
          box(b, lx, y + 1, lz, 4.4, 1.8, 2.6, GOLD, 0, shade(GOLD, 1.1));
          for (let i = 0; i < 4; i++) cyl(b, lx - 1.65 + i * 1.1, y + 2.8, lz, 0.38, 0.32, 1.1, 6, shade(GOLD, 1.12));
          cyl(b, lx + 2.6, y + 1.6, lz, 0.9, 0.9, 0.35, 8, lin(5592924));
          p.rect(0, 0, 3, 2, y + 4);
        },
        statue(p) {
          const { b, lx, lz, y } = p;
          box(b, lx, y - 0.2, lz, 3.4, 1.4, 3.4, shade(STONE3, 0.85));
          box(b, lx - 0.7, y + 1.2, lz - 0.4, 1.4, 2.6, 0.9, STONE3);
          blob(b, lx, y + 4.4, lz - 0.4, 0.8, 0.85, 0.8, shade(STONE3, 1.1), 30, 0.05);
          box(b, lx - 1.3, y + 3, lz + 0.2, 0.4, 0.4, 1.2, STONE3);
          box(b, lx + 0.9, y + 3, lz + 0.2, 0.4, 0.4, 1.2, STONE3);
          ring(b, lx, y + 3.2, lz + 1.2, 0.8, 0.18, lin(5988198), 8, 0);
          p.circle(0, 0, 1.9, y + 5);
        },
        teapot(p) {
          const { b, lx, lz, y } = p, c = lin(4883140);
          blob(b, lx, y + 2.6, lz, 3.6, 2.8, 3.6, c, 31, 0.05);
          blob(b, lx, y + 5.3, lz, 1.5, 0.8, 1.5, shade(c, 1.15), 32, 0.04);
          cyl(b, lx + 3.2, y + 2.4, lz, 0.9, 0.35, 2.4, 6, c);
          box(b, lx - 4.5, y + 2, lz - 0.2, 0.5, 2.6, 0.5, shade(c, 0.9));
          box(b, lx - 4.1, y + 4.2, lz - 0.2, 1, 0.5, 0.5, shade(c, 0.9));
          box(b, lx - 4.1, y + 1.6, lz - 0.2, 1, 0.5, 0.5, shade(c, 0.9));
          for (let i = 0; i < 6; i++) box(b, lx + Math.cos(i) * 3.5, y + 2.2 + Math.sin(i * 2) * 1, lz + Math.sin(i) * 3.5, 0.5, 0.5, 0.5, WHITE4);
          p.circle(0, 0, 3.8, y + 5.5);
        },
        fountain(p) {
          const { b, lx, lz, y } = p;
          cyl(b, lx, y - 0.2, lz, 4.4, 4.2, 1, 12, STONE3);
          cyl(b, lx, y + 0.78, lz, 3.8, 3.8, 0.1, 12, lin(6141664));
          cyl(b, lx, y + 0.8, lz, 0.6, 0.45, 2.4, 7, shade(STONE3, 1.05));
          cyl(b, lx, y + 3, lz, 1.7, 0.7, 0.5, 8, shade(STONE3, 1.05));
          box(b, lx + 1.6, y + 0.9, lz + 1.2, 0.5, 0.06, 0.5, GOLD);
          p.circle(0, 0, 4.4, y + 1);
        },
        lighthouse(p) {
          const { b, lx, lz, y } = p;
          for (let i = 0; i < 5; i++) cyl(b, lx, y - 0.2 + i * 3, lz, 3.4 - i * 0.3, 3.1 - i * 0.3, 3.05, 10, i & 1 ? WHITE4 : RED2);
          box(b, lx - 2.2, y + 14.8, lz - 2.2, 4.4, 0.4, 4.4, DARK2);
          blob(b, lx, y + 16.2, lz, 1.5, 1.4, 1.5, lin(16773280), 33, 0.03);
          cyl(b, lx, y + 17.6, lz, 2.2, 0, 2.4, 10, RED2);
          p.circle(0, 0, 3.6, y + 20);
        },
        windmill(p) {
          const { b, lx, lz, y } = p;
          cyl(b, lx, y - 0.2, lz, 3.4, 2.2, 10, 8, lin(15327172));
          cyl(b, lx, y + 9.8, lz, 2.9, 0, 3.4, 8, lin(8014644));
          box(b, lx - 0.1, y + 8.4, lz + 2.4, 0.2, 7, 0.2, WOOD2, 0);
          box(b, lx - 3.5, y + 8.3, lz + 2.4, 7, 0.2, 0.2, WOOD2);
          for (const [dx, dy] of [[0, 3.2], [0, -3.2], [3.2, 0], [-3.2, 0]]) box(b, lx + dx - (dy ? 0.55 : 0), y + 8.4 + dy - (dy ? 0 : 0.2), lz + 2.5, dy ? 1.1 : 2, dy ? 2.4 : 0.4, 0.1, lin(16118504));
          p.circle(0, 0, 3.5, y + 13);
        },
        observatory(p) {
          const { b, lx, lz, y } = p;
          cyl(b, lx, y - 0.3, lz, 5.2, 5, 4.4, 12, WHITE4);
          blob(b, lx, y + 4.2, lz, 5.2, 4.2, 5.2, shade(WHITE4, 0.95), 34, 0.02);
          box(b, lx - 0.7, y + 5, lz + 4.2, 1.4, 5, 1, lin(3159099));
          cyl(b, lx + 5, y + 5.6, lz, 0.3, 0.3, 2.4, 5, lin(4474959));
          p.circle(0, 0, 5.2, y + 8);
        },
        treehouse(p) {
          const { b, lx, lz, y } = p;
          cyl(b, lx, y - 0.3, lz, 1.7, 1.1, 10, 7, lin(6243888));
          blob(b, lx, y + 13, lz, 7, 4.6, 7, lin(2062900), 35);
          blob(b, lx + 4, y + 10.5, lz + 1, 3.6, 2.8, 3.6, lin(2788924), 36);
          box(b, lx - 3, y + 6, lz - 3, 6, 0.4, 6, WOOD2, 0, shade(WOOD2, 1.1));
          box(b, lx - 2, y + 6.4, lz - 2, 4, 2.4, 4, lin(10648142));
          gable(b, lx, y + 8.8, lz - 0.2, 4, 4, 1.4, lin(7031343), 0, 0.4);
          for (let i = 0; i < 8; i++) box(b, lx + 2.2, y + i * 0.8 + 0.3, lz + 0.9, 0.12, 0.1, 1.2, WOOD2);
          p.circle(0, 0, 1.8, y + 12);
        },
        dino(p) {
          const { b, lx, lz, y } = p, W = lin(15591123);
          for (let i = 0; i < 12; i++) {
            const x = (i - 6) * 1.6, h2 = 1.6 + Math.sin(i * 0.5) * 0.8;
            blob(b, lx + x, y + 1.2 + h2 * 0.3, lz, 0.55, 0.45, 0.55, W, 40 + i, 0.15);
          }
          for (let i = 1; i < 10; i += 1) for (const s of [-1, 1]) {
            ring(b, lx + (i - 6) * 1.6, y + 1.4, lz + s * 0.15, 2.4, 0.2, W, 6, 1.5708, s > 0 ? 0.1 : Math.PI - 3.04 + 0.1, s > 0 ? 1.5708 : Math.PI);
          }
          blob(b, lx + 11, y + 1.5, lz, 2.2, 1.1, 1.2, W, 60, 0.12);
          box(b, lx + 12.5, y + 0.4, lz - 0.5, 1.8, 0.4, 1, shade(W, 0.9));
          p.circle(0, 0, 3, y + 3);
          p.circle(11, 0, 1.8, y + 2.5);
        },
        totem(p) {
          const { b, lx, lz, y } = p, cols = [lin(13187372), lin(15251747), lin(3054240), lin(3039136), WHITE4];
          for (let i = 0; i < 5; i++) {
            box(b, lx, y - 0.2 + i * 1.9, lz, 2.2, 1.9, 2.2, cols[i], i * 0.25);
            box(b, lx - 0.7, y + 0.9 + i * 1.9, lz + 1.12, 0.4, 0.4, 0.15, DARK2, i * 0.25);
            box(b, lx + 0.3, y + 0.9 + i * 1.9, lz + 1.12, 0.4, 0.4, 0.15, DARK2, i * 0.25);
          }
          box(b, lx - 3, y + 8.6, lz, 6, 0.5, 0.5, cols[1]);
          p.circle(0, 0, 1.6, y + 9.5);
        },
        carstack(p) {
          const { b, lx, lz, y } = p, cols = [lin(13187372), lin(3835592), lin(15251747), lin(2920282)];
          for (let i = 0; i < 4; i++) {
            const yaw = i * 0.45 + 0.2;
            box(b, lx + i % 2 * 0.3, y - 0.1 + i * 1.5, lz, 4.4, 1, 2, cols[i], yaw);
            box(b, lx + i % 2 * 0.3, y + 1 + i * 1.5, lz, 2.4, 0.5, 1.8, shade(cols[i], 0.8), yaw);
          }
          p.circle(0, 0, 2.6, y + 6.5);
        },
        gate(p) {
          const { b, lx, lz, y, yaw } = p, ax = Math.cos(yaw), az = -Math.sin(yaw);
          const px = lx, pz = lz;
          ring(b, px, y + 0, pz, 7.2, 0.9, GOLD, 12, yaw, 0, Math.PI);
          for (const s of [-1, 1]) p.circle(ax * s * 7.2, az * s * 7.2, 0.9, y + 3);
        }
      };
    }
  });

  // games/libre/eggs/index.js
  function flatAround(x, z, h2, tol, far) {
    for (const [dx, dz] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) if (Math.abs(heightAt(x + dx, z + dz) - h2) > tol) return false;
    if (far) {
      for (const d of [20, 40, 60]) if (Math.abs(heightAt(x, z + d) - h2) > 1.3) return false;
    }
    return true;
  }
  function test(site, def, x, z) {
    const h2 = heightAt(x, z);
    if (site === "lake") {
      if (h2 > SEA - 3) return null;
      for (const [dx, dz] of [[10, 0], [-10, 0], [0, 10], [0, -10], [18, 18]]) if (heightAt(x + dx, z + dz) > SEA - 1.8) return null;
      return { y: SEA, ground: h2 };
    }
    if (h2 < SEA + 0.25) return null;
    const biome = biomeAt(x, z, h2);
    if (site === "beach") {
      if (biome !== "beach" || !flatAround(x, z, h2, 1.4)) return null;
      return { y: h2, ground: h2 };
    }
    if (!clearOfBuilt(x, z, 26) || biome === "ocean") return null;
    const ramp = def.kind === "rooftop" || def.kind === "rooftop2";
    if (site === "hill") {
      if (h2 < 28 || h2 > 88 || biome === "snow" || !flatAround(x, z, h2, 2.2)) return null;
      return { y: h2, ground: h2 };
    }
    if (site === "flat") {
      if (h2 < SEA + 2 || biome === "snow" || !flatAround(x, z, h2, 0.9, ramp)) return null;
      return { y: h2, ground: h2 };
    }
    const want = { plains: ["plains"], forest: ["forest", "birch"], desert: ["desert"], savanna: ["savanna"], jungle: ["jungle"], snow: ["snow"] }[site];
    if (!want || !want.includes(biome) || !flatAround(x, z, h2, site === "snow" ? 1.6 : 1)) return null;
    return { y: h2, ground: h2 };
  }
  function findSite(def, k, taken) {
    const a0 = k * 2.399963 + 0.7;
    if (def.site === "road") {
      const i = 2 * Math.round(Math.cos(a0) * (260 + k * 190) / (2 * S)), zc = Math.sin(a0) * (260 + k * 190), t = { x: 0, z: 0 };
      for (let n = 0; n < 900; n++) {
        const z = zc + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 18, x = roadX(i, z);
        if (flatLand(x, z) < 0.99 || settlementNear(x, z) || settlementNear(x, z + 60) || settlementNear(x, z - 60)) continue;
        const near = Math.abs(z - Math.round(z / S) * S);
        if (near < 120) continue;
        roadTangent(true, i, z, t);
        const nx = -t.z, nz = t.x, side = k % 2 ? 1 : -1, off = def.kind === "gate" ? 0 : 16;
        const sx = x + nx * side * off, sz = z + nz * side * off, h2 = heightAt(sx, sz);
        if (Math.abs(heightAt(sx + 6, sz) - h2) > 1.2 || Math.abs(heightAt(sx - 6, sz) - h2) > 1.2) continue;
        if (taken.some((q) => Math.hypot(q.x - sx, q.z - sz) < 150)) continue;
        const yaw = def.kind === "billboard" ? Math.atan2(-nx * side, -nz * side) : def.kind === "gate" ? Math.atan2(-nz, nx) : 0;
        return { x: sx, z: sz, y: h2, ground: h2, yaw };
      }
      return null;
    }
    for (let pass = 0; pass < 3; pass++) {
      const r0 = (230 + k * 190) * (1 + pass * 0.9);
      for (let n = 0; n < 1300; n++) {
        const r = r0 + 22 * Math.sqrt(n), a = a0 + n * 2.399963, x = Math.cos(a) * r, z = Math.sin(a) * r;
        const t = test(def.site, def, x, z);
        if (!t || taken.some((q) => Math.hypot(q.x - x, q.z - z) < 150)) continue;
        return { x, z, y: t.y, ground: t.ground, yaw: 0 };
      }
    }
    return null;
  }
  function createEggs(ctx2) {
    const sites = [], found = new Set(ctx2.save.get("eggs", []));
    EGGS.forEach((def, k) => {
      const s = findSite(def, k, sites);
      if (s) {
        s.def = def;
        sites.push(s);
      }
    });
    const colors = () => /* @__PURE__ */ new Set([...START_COLORS, ...sites.filter((s) => found.has(s.def.id) && s.def.reward.color).map((s) => s.def.reward.color)]);
    const vehicles = () => /* @__PURE__ */ new Set([...START_VEHICLES, ...sites.filter((s) => found.has(s.def.id) && s.def.reward.vehicle).map((s) => s.def.reward.vehicle)]);
    const api = {
      sites,
      found,
      get total() {
        return sites.length;
      },
      get count() {
        return found.size;
      },
      unlocked: () => ({ colors: [...colors()], vehicles: [...vehicles()] }),
      /** Dessine, dans la cellule de env, les monuments dont le centre y tombe ; réserve la place autour pour la végétation. */
      draw(env2, h2) {
        const { x0, z0, cell } = env2;
        for (const s of sites) {
          const rad = RADIUS[s.def.kind] || 12, k = s.def.kind;
          if (s.x < x0 - 70 || s.x > x0 + cell + 70 || s.z < z0 - 70 || s.z > z0 + cell + 70) continue;
          env2.excl.push(s.x, s.z, k === "rooftop" || k === "rooftop2" ? 36 : rad + 8);
          if (s.x < x0 || s.x >= x0 + cell || s.z < z0 || s.z >= z0 + cell) continue;
          const p = {
            b: env2.b,
            lx: s.x - x0,
            lz: s.z - z0,
            y: s.y,
            x: s.x,
            z: s.z,
            yaw: s.yaw,
            ground: s.ground,
            T: env2.T,
            R: mulberry(s.def.id),
            circle: (dx, dz, r, top) => env2.circles.push(s.x + dx, s.z + dz, r, top),
            rect: (dx, dz, hw, hd, top) => env2.boxes.push(s.x + dx, s.z + dz, hw, hd, top),
            ramp: (len, wid, height, half) => {
              const sz = s.z + half + len;
              wedge(env2.b, s.x - x0, sz - z0, 0, -1, 0, len, wid, s.y, 0, height);
              env2.wedges.push(s.x, sz, 0, -1, len, wid, 0, height);
            }
          };
          props[k](p);
        }
      },
      /** À appeler avec la position du joueur : renvoie le premier egg tout juste découvert (ou null). */
      check(px, pz) {
        for (const s of sites) {
          if (found.has(s.def.id)) continue;
          const dx = px - s.x, dz = pz - s.z, r = s.def.r;
          if (dx * dx + dz * dz < r * r) {
            found.add(s.def.id);
            ctx2.save.set("eggs", [...found]);
            ctx2.events.emit("libre:easteregg", { id: s.def.id, name: s.def.name });
            return s.def;
          }
        }
        return null;
      },
      /** Contenu du journal (nœud DOM) : trouvés avec leur récompense, les autres avec leur indice. */
      journal() {
        const root2 = document.createElement("div");
        root2.style.cssText = "max-height:56vh;overflow:auto;display:flex;flex-direction:column;gap:6px;text-align:left";
        const head = document.createElement("div");
        head.textContent = found.size + " / " + sites.length + " easter eggs d\xE9couverts";
        head.style.cssText = "font-weight:700;margin-bottom:4px";
        root2.append(head);
        for (const s of sites) {
          const ok = found.has(s.def.id), row2 = document.createElement("div");
          const rw = s.def.reward.color ? "Couleur : " + COLORS[s.def.reward.color].name : "V\xE9hicule : " + VEHICLES[s.def.reward.vehicle].name;
          row2.textContent = ok ? "\u2714 " + s.def.name + " \u2014 " + rw : "? " + s.def.hint;
          row2.style.cssText = "padding:4px 6px;border-left:4px solid " + (ok ? "#5fc58a" : "#777") + ";opacity:" + (ok ? 1 : 0.8);
          root2.append(row2);
        }
        return root2;
      }
    };
    return api;
  }
  function mulberry(str) {
    let t = 0;
    for (let i = 0; i < str.length; i++) t = Math.imul(t, 31) + str.charCodeAt(i) >>> 0;
    return () => {
      t = t + 1831565813 >>> 0;
      let r = Math.imul(t ^ t >>> 15, 1 | t);
      r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r;
      return ((r ^ r >>> 14) >>> 0) / 4294967296;
    };
  }
  var RADIUS, clearOfBuilt;
  var init_eggs = __esm({
    "games/libre/eggs/index.js"() {
      init_list();
      init_props();
      init_world();
      RADIUS = { pyramid: 22, henge: 18, billboard: 16, leviathan: 22, windmill: 16, rooftop: 22, rooftop2: 22, dino: 20, islet: 14, waterfall: 14, treehouse: 16, gate: 14 };
      clearOfBuilt = (x, z, margin) => {
        const r = nearestRoad(x, z);
        return !(r.d < r.half + margin && roadAllowed(x, z) > 0.1) && !settlementNear(x, z) && !settlementNear(x + 40, z) && !settlementNear(x - 40, z);
      };
    }
  });

  // games/libre/drive/skids.js
  function createSkids(ctx2, groundAt, roadAt) {
    const T5 = ctx2.THREE;
    const pos = new Float32Array(MAX * 6 * 3), col = new Float32Array(MAX * 6 * 4), base = new Float32Array(MAX * 6), idx = new Uint32Array(MAX * 12);
    const birth = new Float32Array(MAX).fill(-1e9), life = new Float32Array(MAX).fill(1);
    for (let i = 0; i < MAX; i++) {
      const v = i * 6, k = i * 12;
      idx.set([v, v + 3, v + 1, v + 1, v + 3, v + 4, v + 1, v + 4, v + 2, v + 2, v + 4, v + 5], k);
    }
    const g = new T5.BufferGeometry();
    const aPos = new T5.BufferAttribute(pos, 3).setUsage(T5.DynamicDrawUsage), aCol = new T5.BufferAttribute(col, 4).setUsage(T5.DynamicDrawUsage);
    g.setAttribute("position", aPos);
    g.setAttribute("color", aCol);
    g.setIndex(new T5.BufferAttribute(idx, 1));
    const mat = new T5.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T5.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    g.setDrawRange(0, 0);
    const mesh = new T5.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.name = "skids";
    ctx2.scene.add(mesh);
    mesh.onAfterRender = () => {
      lo = 1e9;
      hi = -1;
    };
    let head = 0, t = 0, fadeT = 0, lo = 1e9, hi = -1, full = false;
    const wheels = [];
    function seg(w, x, z, y, a, look) {
      const dx = x - w.x, dz = z - w.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, hw = look[4] * 0.5;
      const i = head;
      head = (head + 1) % MAX;
      if (head === 0) full = true;
      const p = i * 18, c = i * 24;
      const row2 = (o, px, pz, py, aa) => {
        for (let k = 0; k < 3; k++) {
          const s = k - 1, q = p + o * 9 + k * 3;
          pos[q] = px + nx * hw * s;
          pos[q + 1] = py;
          pos[q + 2] = pz + nz * hw * s;
          const ci = c + o * 12 + k * 4, al = k === 1 ? aa : aa * 0.3;
          col[ci] = look[0];
          col[ci + 1] = look[1];
          col[ci + 2] = look[2];
          col[ci + 3] = al;
          base[i * 6 + o * 3 + k] = al;
        }
      };
      row2(0, w.x, w.z, w.y, w.a);
      row2(1, x, z, y, a);
      birth[i] = t;
      life[i] = look[5];
      lo = Math.min(lo, i);
      hi = Math.max(hi, i);
    }
    return {
      mesh,
      /** À appeler à chaque image après la physique. veh : la voiture (state, wheelsInfo) ; wet : sol mouillé 0..1 ; night : 0..1. */
      update(dt, veh, wet = 0, night = 0) {
        t += dt;
        const s = veh.state, ws = veh.wheelsInfo || [];
        if (!ws.length) return;
        const fast = Math.abs(s.speed) > 2.5 && s.onGround && !s.flying && !veh.destroyed && s.surface !== "water";
        const hard = s.braking && Math.abs(s.speed) > 9, slide = s.slip > 3.5 || s.drifting;
        let I = 0;
        if (fast) I = Math.max(slide ? Math.min(1, 0.35 + (s.slip - 3.5) / 7) : 0, s.drifting ? 0.95 : 0, hard ? 0.5 + Math.min(0.4, Math.abs(s.speed) / 80) : 0);
        const onRoad = !LOOK[s.surface] || s.surface === "road", lift = (x, z) => onRoad ? roadAt(x, z) + 0.15 + 0.07 : groundAt(x, z) + 0.035;
        const look = LOOK[s.surface] || LOOK.road, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
        while (wheels.length < ws.length) wheels.push({ on: false, x: 0, z: 0, y: 0, a: 0, len: 0 });
        ws.forEach((wi, k) => {
          const w = wheels[k], rear = !wi.front;
          const mine = I > 0 && !wi.lost && (rear || hard && !slide);
          if (!mine) {
            if (w.on) {
              w.on = false;
            }
            return;
          }
          const x = s.x + cs * wi.x + sn * wi.z, z = s.z - sn * wi.x + cs * wi.z;
          const a = look[3] * I * (1 + 0.25 * wet) * Math.min(1, (w.len + STEP5) / 1.6);
          if (!w.on) {
            w.on = true;
            w.x = x;
            w.z = z;
            w.y = lift(x, z);
            w.a = 0;
            w.len = 0;
            return;
          }
          const d = Math.hypot(x - w.x, z - w.z);
          if (d < STEP5) return;
          if (d > 6) {
            w.x = x;
            w.z = z;
            w.y = lift(x, z);
            w.a = 0;
            w.len = 0;
            return;
          }
          const y = lift(x, z);
          seg(w, x, z, y, a, look);
          w.x = x;
          w.z = z;
          w.y = y;
          w.a = a;
          w.len += d;
        });
        mat.color.setScalar(1 - 0.55 * night);
        g.setDrawRange(0, (full ? MAX : head) * 12);
        if (hi >= 0) {
          aPos.updateRange.offset = full ? 0 : lo * 18;
          aPos.updateRange.count = full ? pos.length : (hi - lo + 1) * 18;
          aPos.needsUpdate = true;
          aCol.updateRange.offset = full ? 0 : lo * 24;
          aCol.updateRange.count = full ? col.length : (hi - lo + 1) * 24;
          aCol.needsUpdate = true;
        }
        if ((fadeT -= dt) <= 0) {
          fadeT = 0.5;
          let any = false;
          const n = full ? MAX : head;
          for (let i = 0; i < n; i++) {
            const age = (t - birth[i]) / life[i], f = age < 0.55 ? 1 : Math.max(0, 1 - (age - 0.55) / 0.45);
            for (let o = 0; o < 2; o++) for (let k = 0; k < 3; k++) col[i * 24 + o * 12 + k * 4 + 3] = base[i * 6 + o * 3 + k] * f;
            any = any || f > 0;
          }
          if (any || n) {
            aCol.updateRange.offset = 0;
            aCol.updateRange.count = col.length;
            aCol.needsUpdate = true;
          }
        }
      },
      clear() {
        col.fill(0);
        base.fill(0);
        head = 0;
        full = false;
        g.setDrawRange(0, 0);
        aCol.needsUpdate = true;
        wheels.length = 0;
      },
      dispose() {
        ctx2.scene.remove(mesh);
        g.dispose();
        mat.dispose();
      }
    };
  }
  var MAX, STEP5, LOOK;
  var init_skids = __esm({
    "games/libre/drive/skids.js"() {
      MAX = 2600;
      STEP5 = 0.4;
      LOOK = {
        road: [0.02, 0.02, 0.025, 0.8, 0.3, 50],
        dirt: [0.2, 0.15, 0.1, 0.55, 0.36, 25],
        grass: [0.1, 0.12, 0.04, 0.65, 0.36, 30],
        sand: [0.5, 0.4, 0.27, 0.55, 0.36, 25],
        snow: [0.45, 0.52, 0.62, 0.7, 0.36, 40],
        ice: [0.8, 0.88, 0.95, 0.35, 0.2, 30]
      };
    }
  });

  // common/vehicles/catalog.js
  function lightBar(add, y, z, w = 0.9) {
    add(0, y, z, w + 0.1, 0.07, 0.3, TRIM, "", "fixed");
    add(-w / 4, y + 0.08, z, w / 2 - 0.02, 0.1, 0.24, 16722474, "siren_a", "lamp");
    add(w / 4, y + 0.08, z, w / 2 - 0.02, 0.1, 0.24, 2771711, "siren_b", "lamp");
  }
  var GLASS3, TRIM, WHITE5, REGULAR, REGULAR_IDS;
  var init_catalog2 = __esm({
    "common/vehicles/catalog.js"() {
      GLASS3 = 989992;
      TRIM = 1382170;
      WHITE5 = 15921900;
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
          extras(add, S4) {
            for (let i = 0; i < 12; i++) for (const s of [-1, 1]) add(s * (S4.w / 2 + 0.01), 0.62, -1.15 + i * 0.22, 0.04, 0.1, 0.2, i & 1 ? 1315860 : 16053486, "door_" + (s < 0 ? "l" : "r"), "fixed");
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
          extras(add, S4) {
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
          extras(add, S4) {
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
          extras(add, S4) {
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
          extras(add, S4) {
            for (const s of [-1, 1]) add(s * 1, 1.42, -0.2, 0.03, 0.42, 1, GLASS3);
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
          extras(add, S4) {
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
          parts(add, S4) {
            add(0, 1.7, -4, 2.3, 2.1, 2.2, S4.hex, "", "paint");
            add(0, 2.3, -5.12, 2.1, 0.7, 0.06, GLASS3, "glass");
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
          parts(add, S4) {
            add(0, 1.75, 0, 2.4, 1.9, 9, S4.hex, "", "paint");
            add(0, 0.7, 0, 2.1, 0.5, 9, TRIM);
            add(0, 2.74, 0, 2.46, 0.14, 9.06, 15527921);
            add(0, 1.12, 0, 2.46, 0.12, 9.06, 15527921);
            for (const sx of [-1, 1]) {
              add(sx * 1.21, 2.1, 0.5, 0.04, 0.8, 7.6, GLASS3, "glass");
              for (let i = 0; i < 6; i++) add(sx * 1.215, 2.1, -3.2 + i * 1.45, 0.06, 0.82, 0.12, S4.hex, "", "paint");
            }
            add(1.21, 1.7, -3.55, 0.04, 1.6, 1, 1777959);
            add(0, 2.15, -4.52, 2.1, 1, 0.05, GLASS3, "glass");
            add(0, 2.62, -4.53, 1.5, 0.24, 0.05, 16757575, "", "lamp");
            add(0, 2.1, 4.52, 1.9, 0.7, 0.05, GLASS3, "glass");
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
          extras(add, S4) {
            for (const s of [-1, 1]) add(s * (S4.w / 2 + 0.012), 0.66, 0.25, 0.04, 0.34, 1.7, WHITE5, "door_" + (s < 0 ? "l" : "r"));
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
          extras(add, S4) {
            add(0, 0.82, -1.2, 0.12, 0.03, 1.8, WHITE5);
            add(0, 0.835, 1.7, 0.12, 0.03, 0.5, WHITE5);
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
          extras(add, S4) {
            for (const sx of [-1, 1]) {
              add(sx * 1, 1.2, 0.4, 0.03, 0.28, 2.6, WHITE5);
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
  var GLASS4, TRIM2, STEEL, OLIVE, DARK3, WHITE6, YEL4, ORIGINALS, ORIGINAL_IDS;
  var init_catalog_voxel = __esm({
    "common/vehicles/catalog-voxel.js"() {
      GLASS4 = 989992;
      TRIM2 = 1382170;
      STEEL = 9278617;
      OLIVE = 5995066;
      DARK3 = 2303531;
      WHITE6 = 15921900;
      YEL4 = 16437836;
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
          parts(add, S4) {
            add(0, 1.4, -0.1, 1.8, 1.2, 3.2, S4.hex, "", "paint");
            add(0, 1.3, -2, 1.4, 0.9, 0.9, GLASS4, "glass");
            add(0, 1.55, -1.7, 1.6, 0.7, 0.5, GLASS4, "glass");
            add(0, 1.55, 3, 0.5, 0.45, 3.4, S4.hex, "", "paint");
            add(0, 2.35, 4.6, 0.12, 1.3, 0.8, S4.hex, "", "paint");
            add(0, 1.85, 4.3, 1.3, 0.08, 0.6, S4.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 0.9, 0.18, -0.2, 0.12, 0.12, 3.6, TRIM2);
              add(sx * 0.7, 0.62, -1, 0.1, 0.9, 0.1, TRIM2);
              add(sx * 0.7, 0.62, 0.8, 0.1, 0.9, 0.1, TRIM2);
            }
            add(0, 2.12, -0.1, 0.5, 0.28, 0.9, DARK3);
            add(-0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 16722474, "siren_a", "lamp");
            add(0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 2771711, "siren_b", "lamp");
            add(0, 0.85, -1.9, 0.3, 0.25, 0.3, 16774869, "head", "lamp");
            add(-0.5, 1, 1, 0.04, 0.5, 0.9, WHITE6);
            add(0.5, 1, 1, 0.04, 0.5, 0.9, WHITE6);
          },
          pieces: [
            { name: "rotor", pivot: [0, 2.3, -0.1], spin: "y", rate: 38, disc: 3.85, parts(add) {
              add(0, 0, 0, 0.14, 0.22, 0.14, DARK3);
              add(0, 0.12, 0, 0.42, 0.14, 0.42, DARK3);
              add(0, 0.2, 0, 0.2, 0.08, 0.2, 7041144);
              for (const [w, d] of [[3.7, 0.34], [0.34, 3.7]]) for (const sg of [-1, 1]) {
                add(sg * (w > d ? 2.05 : 0), 0.12, sg * (w > d ? 0 : 2.05), w, 0.05, d, 3816770);
                add(sg * (w > d ? 3.7 : 0), 0.12, sg * (w > d ? 0 : 3.7), w > d ? 0.5 : 0.3, 0.05, w > d ? 0.2 : 0.5, 14033691);
              }
            } },
            { name: "rotor_tail", pivot: [0.12, 2.35, 4.7], spin: "x", rate: 45, disc: 0.78, parts(add) {
              add(0.04, 0, 0, 0.1, 0.16, 0.16, DARK3);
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
          parts(add, S4) {
            add(0, 0.95, 0, 2.5, 0.8, 5.2, S4.hex, "", "paint");
            add(0, 1.4, -1.9, 2.3, 0.4, 1.2, S4.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 1.55, 0.55, 0, 0.8, 1.1, 5.8, TRIM2);
              add(sx * 1.55, 1.18, -2.7, 0.8, 0.3, 0.5, DARK3);
              add(sx * 1.55, 1.18, 2.7, 0.8, 0.3, 0.5, DARK3);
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
            add(0, 0.4, -2.3, 0.28, 0.28, 3, DARK3);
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
          parts(add, S4) {
            add(0, 1.2, -3.1, 2.2, 1.4, 1.9, S4.hex, "", "paint");
            add(0, 1.55, -4, 2.2, 0.9, 0.3, S4.hex, "", "paint");
            add(0, 1.85, -3.05, 1.9, 0.6, 1.6, GLASS4, "glass");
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
          parts(add, S4) {
            add(0, 0.55, -0.1, 1.2, 0.35, 3.4, S4.hex, "", "paint");
            add(0, 0.72, -1.4, 1, 0.15, 1, S4.hex, "hood", "paint");
            add(0, 0.9, 0.35, 0.8, 0.5, 0.2, TRIM2);
            add(0, 0.75, 0.6, 0.8, 0.12, 0.6, 2895928);
            for (const sx of [-1, 1]) {
              add(sx * 0.62, 1.2, -0.25, 0.08, 1.1, 0.08, DARK3);
              add(sx * 0.62, 1.2, 1.15, 0.08, 1.1, 0.08, DARK3);
              add(sx * 0.62, 1.72, 0.45, 0.08, 0.08, 1.5, DARK3);
            }
            add(0, 1, -0.55, 0.9, 0.08, 0.08, TRIM2);
            add(0, 0.9, 1.7, 1.3, 0.3, 0.3, DARK3, "bumper_r");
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
          parts(add, S4) {
            add(0, 0.7, 0.05, 0.26, 0.2, 1.4, DARK3);
            add(0, 0.62, 0, 0.4, 0.42, 0.5, 4869719);
            add(0.2, 0.36, 0.8, 0.1, 0.1, 0.9, STEEL);
            add(0, 1, -0.4, 0.4, 0.3, 0.62, S4.hex, "", "paint");
            add(0, 0.92, 0.5, 0.34, 0.12, 0.8, 2895928);
            add(0, 0.86, 1.02, 0.3, 0.06, 0.5, S4.hex, "", "paint");
            add(0, 0.75, -0.95, 0.1, 0.9, 0.12, STEEL);
            add(0, 1.22, -0.85, 0.9, 0.07, 0.07, TRIM2);
            add(0, 1.08, -1.05, 0.3, 0.3, 0.2, 14014942);
            for (const sx of [-1, 1]) {
              add(sx * 0.15, 1, 0.25, 0.14, 0.5, 0.34, 1915530);
              add(sx * 0.3, 1.36, -0.4, 0.1, 0.12, 0.85, 12597547);
            }
            add(0, 1.52, 0.1, 0.4, 0.6, 0.3, 12597547);
            add(0, 2, 0, 0.36, 0.36, 0.36, 2303531);
            add(0, 1.98, -0.19, 0.3, 0.12, 0.04, GLASS4);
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
          parts(add, S4) {
            add(0, 1.3, -1.6, 1.1, 0.9, 2, S4.hex, "hood", "paint");
            add(0, 1.8, 1, 1.7, 0.1, 1.8, S4.hex, "", "paint");
            add(0, 1.15, 0.9, 1.5, 0.6, 2.2, S4.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 0.8, 2.2, 0.3, 0.1, 0.9, 0.1, DARK3);
              add(sx * 0.8, 2.2, 1.7, 0.1, 0.9, 0.1, DARK3);
            }
            add(0, 1.6, 1, 1.3, 0.5, 1.3, GLASS4, "glass");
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
          color: YEL4,
          w: 3,
          len: [-3.6, 2.6],
          wheels: [],
          hood: false,
          door: false,
          tracks: 1.35,
          parts(add, S4) {
            add(0, 1.1, -0.3, 1.8, 0.9, 3.2, S4.hex, "", "paint");
            add(0, 1.9, 0.8, 1.6, 1.1, 1.8, S4.hex, "", "paint");
            add(0, 2, 0.55, 1.4, 0.7, 1.3, GLASS4, "glass");
            add(0, 2.55, 0.8, 1.8, 0.1, 2, DARK3);
            for (const sx of [-1, 1]) {
              add(sx * 1.35, 0.55, 0.2, 0.7, 1.1, 4.8, TRIM2);
              add(sx * 1.2, 1, -1.9, 0.18, 0.18, 2, DARK3);
            }
            add(0, 0.95, -3.2, 3.3, 1.3, 0.35, DARK3, "bumper_f");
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
          parts(add, S4) {
            add(0, 1.55, -3.2, 2.3, 1.9, 1.9, S4.hex, "", "paint");
            add(0, 1.95, -3.73, 2, 0.8, 0.96, GLASS4, "glass");
            add(0, 1.5, 0.8, 2.4, 1.5, 6.4, S4.hex, "", "paint");
            add(0, 0.8, 0.4, 2.2, 0.4, 8.2, TRIM2);
            for (const sx of [-1, 1]) {
              add(sx * 1.21, 1.5, 0.8, 0.05, 0.3, 6.2, WHITE6);
              add(sx * 1.21, 0.95, -3.2, 0.05, 0.25, 1.8, WHITE6);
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
          parts(add, S4) {
            add(0, 1.55, -3.6, 2.2, 1.7, 1.7, S4.hex, "", "paint");
            add(0, 1.9, -4.5, 1.9, 0.7, 0.12, GLASS4, "glass");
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
          extras(add, S4) {
            add(0, 1.3, -0.4, 0.08, 0.15, 0.6, YEL4);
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
          parts(add, S4) {
            add(0, 1.4, 0, 1.8, 0.5, 5.6, TRIM2);
            add(0, 2, 0.2, 2.2, 1, 4.8, S4.hex, "", "paint");
            add(0, 2.3, -2.6, 2, 0.6, 1, S4.hex, "hood", "paint");
            add(0, 2.7, 0.8, 1.9, 0.8, 1.9, GLASS4, "glass");
            add(0, 3.15, 0.8, 2, 0.14, 2, S4.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 1, 1.1, -2, 0.14, 1, 0.14, STEEL);
              add(sx * 1, 1.1, 2, 0.14, 1, 0.14, STEEL);
            }
            add(0, 1.7, -3.1, 2.1, 0.3, 0.2, DARK3, "bumper_f");
            add(0, 1.7, 3, 2.1, 0.3, 0.2, DARK3, "bumper_r");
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
          parts(add, S4) {
            add(0, 0.3, 0.05, 1, 0.12, 2.2, S4.hex, "", "paint");
            add(0, 0.44, -0.85, 0.66, 0.22, 0.8, S4.hex, "hood", "paint");
            add(0, 0.36, -1.22, 0.9, 0.12, 0.3, S4.hex, "", "paint");
            add(0, 0.5, -1.2, 0.36, 0.2, 0.05, WHITE6);
            add(0, 0.5, -1.23, 0.12, 0.12, 0.03, 1381914);
            for (const sx of [-1, 1]) {
              add(sx * 0.55, 0.44, 0.05, 0.22, 0.3, 1.1, S4.hex, "", "paint");
              add(sx * 0.55, 0.44, 0.05, 0.24, 0.08, 1.12, DARK3);
            }
            add(0, 0.32, -1.38, 1.14, 0.14, 0.1, DARK3, "bumper_f");
            add(0, 0.34, 1.22, 1.1, 0.16, 0.12, DARK3, "bumper_r");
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
            add(0, 1.4, 0.14, 0.26, 0.1, 0.04, GLASS4);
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
          parts(add, S4) {
            add(0, 1.4, 0, 2.5, 1.2, 7.4, S4.hex, "", "paint");
            add(0, 1.2, -3.6, 2.3, 0.8, 0.5, S4.hex, "", "paint");
            add(0, 2.2, -1.2, 2.4, 0.5, 3.6, S4.hex, "", "paint");
            add(0, 2, -3.2, 2, 0.4, 0.1, GLASS4, "glass");
            for (const sx of [-1, 1]) add(sx * 1.27, 1.9, -0.6, 0.04, 0.3, 0.5, GLASS4, "glass");
            add(0, 0.85, 0, 2.2, 0.4, 7.6, TRIM2);
            add(0, 2.65, 0.4, 0.9, 0.3, 0.9, DARK3);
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
          parts(add, S4) {
            add(0, 0.45, -0.2, 0.7, 0.35, 3.6, S4.hex, "", "paint");
            add(0, 0.5, -1.6, 0.5, 0.2, 1.4, S4.hex, "hood", "paint");
            add(0, 0.75, 0.2, 0.5, 0.35, 0.8, S4.hex, "", "paint");
            add(0, 0.95, 0.4, 0.4, 0.3, 0.3, 14724201);
            add(0, 1.12, 0.4, 0.46, 0.18, 0.46, 1447963);
            add(0, 0.3, -2.35, 1.9, 0.08, 0.5, DARK3, "bumper_f");
            add(0, 0.95, 2.15, 1.6, 0.08, 0.5, DARK3, "bumper_r");
            for (const sx of [-1, 1]) add(sx * 0.7, 0.75, 2.15, 0.06, 0.45, 0.4, DARK3);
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
          parts(add, S4) {
            add(0, 1.2, -0.2, 2, 1.7, 4, S4.hex, "", "paint");
            add(0, 0.75, -2, 1.9, 0.9, 0.9, S4.hex, "", "paint");
            add(0, 1.6, -1.7, 1.7, 0.7, 0.1, GLASS4, "glass");
            add(0.99, 1.5, 0.3, 0.05, 0.7, 1.6, WHITE6);
            add(1.15, 1.2, 0.3, 0.3, 0.06, 1.7, 14829082);
            for (let i = 0; i < 5; i++) add(0, 2.2 + i * 0.12, 0.2, 2.1, 0.12, 4.1, i % 2 ? WHITE6 : 14837848);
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
  var TRIM3, WHITE7, BLACK3, YEL5, RUST, TAPE, EVOLUTION, EVOLUTION_IDS;
  var init_catalog_evo = __esm({
    "common/vehicles/catalog-evo.js"() {
      TRIM3 = 1382170;
      WHITE7 = 15921900;
      BLACK3 = 1052948;
      YEL5 = 16761856;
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
              extras(add, S4) {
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
              extras(add, S4) {
                add(0, 0.85, -1.22, 0.34, 0.03, 1.1, WHITE7);
                add(0, 0.862, 1.75, 0.34, 0.03, 0.5, WHITE7);
                add(0, 1.05, 1.86, 1.62, 0.05, 0.3, TRIM3, "spoiler");
                for (const sx of [-1, 1]) add(sx * 0.68, 0.9, 1.84, 0.06, 0.26, 0.1, TRIM3);
                for (const sx of [-1, 1]) add(sx * 0.98, 0.58, 0.1, 0.04, 0.1, 1.5, BLACK3);
              }
            },
            {
              // ---- 2 : la jaune ----
              tierName: "La Jaune",
              color: YEL5,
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
              extras(add, S4) {
                add(0, 0.82, -1.3, 0.5, 0.03, 1.3, BLACK3);
                add(0, 0.875, 1.1, 0.5, 0.03, 0.9, BLACK3);
                for (const sx of [-1, 1]) {
                  add(sx * 1.03, 0.4, 0, 0.06, 0.16, 2.3, BLACK3);
                  add(sx * 0.7, 0.5, -2.2, 0.5, 0.1, 0.1, BLACK3);
                  add(sx * 1.03, 0.62, 0.35, 0.05, 0.12, 0.5, BLACK3);
                }
                add(0, 1.18, 2, 1.9, 0.06, 0.4, BLACK3, "spoiler");
                for (const sx of [-1, 1]) add(sx * 0.8, 0.95, 1.98, 0.07, 0.5, 0.12, BLACK3);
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
              extras(add, S4) {
                const NEON2 = 2676735;
                add(0, 0.78, -1.35, 0.14, 0.03, 1.6, NEON2);
                add(0, 0.9, 1.2, 0.14, 0.03, 1.1, NEON2);
                for (const sx of [-1, 1]) {
                  add(sx * 1.09, 0.45, 0, 0.05, 0.05, 2.9, NEON2);
                  add(sx * 1.09, 0.38, 0, 0.07, 0.14, 2.6, BLACK3);
                  add(sx * 0.9, 0.46, -2.42, 0.4, 0.06, 0.1, NEON2);
                }
                add(0, 0.38, -2.45, 2, 0.1, 0.26, BLACK3, "bumper_f");
                add(0, 1.26, 2.05, 2.1, 0.06, 0.42, BLACK3, "spoiler");
                add(0, 1.4, 2.12, 1.8, 0.05, 0.3, 2764346);
                for (const sx of [-1, 1]) {
                  add(sx * 0.9, 0.98, 2.04, 0.07, 0.6, 0.14, BLACK3);
                  add(sx * 0.35, 0.5, 2.46, 0.2, 0.2, 0.14, 10133928);
                  add(sx * 0.62, 0.5, 2.46, 0.2, 0.2, 0.14, 10133928);
                }
                add(0, 1.12, 0.62, 0.1, 0.16, 1.1, BLACK3);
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
  function boxPart(THREE2, c, s, hex3, tag, layer, rot) {
    const g = new THREE2.BoxGeometry(s[0], s[1], s[2]);
    if (rot) {
      if (rot[0]) g.rotateX(rot[0]);
      if (rot[1]) g.rotateY(rot[1]);
      if (rot[2]) g.rotateZ(rot[2]);
    }
    g.translate(c[0], c[1], c[2]);
    return fromGeo(g, hex3, tag, layer);
  }
  function cylPart(THREE2, c, r, len, n, hex3, tag, layer) {
    const g = new THREE2.CylinderGeometry(r, r, len, n);
    g.rotateZ(Math.PI / 2);
    g.translate(c[0], c[1], c[2]);
    return fromGeo(g, hex3, tag, layer);
  }
  function profilePart(THREE2, pts, width, bevel, hex3, tag, layer, smoothDeg) {
    const sh = new THREE2.Shape();
    pts.forEach((p2, i) => i ? sh.lineTo(p2[0], p2[1]) : sh.moveTo(p2[0], p2[1]));
    const dep = Math.max(0.02, width - 2 * bevel);
    const g = new THREE2.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevel > 0 ? 3 : 0, curveSegments: 1 });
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
  function refine(part, maxLen) {
    const L22 = maxLen * maxLen, outP = [], outN = [], stack = [];
    const P3 = part.pos, N2 = part.nor;
    for (let t = P3.length / 9 - 1; t >= 0; t--) stack.push([Array.from(P3.subarray(t * 9, t * 9 + 9)), Array.from(N2.subarray(t * 9, t * 9 + 9)), 0]);
    while (stack.length) {
      const [p, nn, d] = stack.pop();
      const e = [0, 1, 2].map((i) => {
        const j = (i + 1) % 3;
        return (p[i * 3] - p[j * 3]) ** 2 + (p[i * 3 + 1] - p[j * 3 + 1]) ** 2 + (p[i * 3 + 2] - p[j * 3 + 2]) ** 2;
      });
      let w = 0;
      if (e[1] > e[w]) w = 1;
      if (e[2] > e[w]) w = 2;
      if (e[w] <= L22 || d > 10) {
        outP.push(...p);
        outN.push(...nn);
        continue;
      }
      const a = w, b = (w + 1) % 3, c = (w + 2) % 3;
      const m = [0, 1, 2].map((k) => (p[a * 3 + k] + p[b * 3 + k]) / 2);
      let mn = [0, 1, 2].map((k) => nn[a * 3 + k] + nn[b * 3 + k]);
      const l = Math.hypot(mn[0], mn[1], mn[2]) || 1;
      mn = mn.map((v) => v / l);
      const V3 = (i) => p.slice(i * 3, i * 3 + 3), Nn = (i) => nn.slice(i * 3, i * 3 + 3);
      stack.push([[...V3(a), ...m, ...V3(c)], [...Nn(a), ...mn, ...Nn(c)], d + 1]);
      stack.push([[...m, ...V3(b), ...V3(c)], [...mn, ...Nn(b), ...Nn(c)], d + 1]);
    }
    part.pos = Float32Array.from(outP);
    part.nor = Float32Array.from(outN);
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
  function columnRange(poly2, z) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < poly2.length; i++) {
      const a = poly2[i], b = poly2[(i + 1) % poly2.length];
      if ((a[0] - z) * (b[0] - z) > 0 || a[0] === b[0]) continue;
      const y = a[1] + (b[1] - a[1]) * ((z - a[0]) / (b[0] - a[0]));
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    return lo === Infinity ? null : [lo, hi];
  }
  function assemble(parts, THREE2) {
    let n = 0;
    for (const p of parts) n += p.pos.length / 3;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), regions = /* @__PURE__ */ new Map();
    const c = new THREE2.Color();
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
  function refineAssemble(THREE2, parts, maxLen0, budget, fixedLen) {
    let maxLen = maxLen0;
    for (const p of parts) {
      if (!p.raw) p.raw = [p.pos, p.nor];
    }
    for (let k = 0; k < 8; k++) {
      let tris = 0;
      for (const p of parts) {
        p.pos = p.raw[0];
        p.nor = p.raw[1];
        if (p.layer !== "lamp") refine(p, maxLen);
        tris += p.pos.length / 9;
      }
      if (tris <= budget || fixedLen) break;
      maxLen *= 1.14;
    }
    const layers = {};
    for (const name of ["paint", "fixed", "lamp"]) layers[name] = assemble(parts.filter((p) => p.layer === name), THREE2);
    return layers;
  }
  function separateCoplanar(parts) {
    const box3 = (p) => {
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
    const bx = parts.map((p) => ({ p, b: p.layer === "lamp" ? null : box3(p) })).filter((e) => e.b);
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) for (let ax = 0; ax < 3; ax++) for (const hi of [0, 1]) {
        const A = bx[i], B3 = bx[j], pa = hi ? A.b.mx[ax] : A.b.mn[ax], pb = hi ? B3.b.mx[ax] : B3.b.mn[ax];
        if (Math.abs(pa - pb) > 5e-3) continue;
        let ov = 1;
        for (let k = 0; k < 3; k++) if (k !== ax) {
          const o = Math.min(A.b.mx[k], B3.b.mx[k]) - Math.max(A.b.mn[k], B3.b.mn[k]);
          if (o <= 0.01) {
            ov = 0;
            break;
          }
          ov *= o;
        }
        if (ov <= 3e-3) continue;
        const small = A.b.vol <= B3.b.vol ? A : B3, d = hi ? 0.012 : -0.012;
        for (let v = ax; v < 108; v += 3) small.p.pos[v] += d;
        small.b.mn[ax] += d;
        small.b.mx[ax] += d;
        moved = true;
      }
      if (!moved) break;
    }
    return parts;
  }
  var DETAIL, BUDGET;
  var init_geo = __esm({
    "common/vehicles/geo.js"() {
      DETAIL = { high: 0.17, normal: 0.26, low: 0.42 };
      BUDGET = { 0.17: 18e3, 0.26: 9500, 0.42: 4500 };
    }
  });

  // common/vehicles/manifest.js
  var manifest2;
  var init_manifest2 = __esm({
    "common/vehicles/manifest.js"() {
      manifest2 = {
        "vehicles-quaternius/NormalCar1": { type: "gltf", url: "../../assets/models/vehicles-quaternius/NormalCar1.glb" },
        "vehicles-quaternius/NormalCar2": { type: "gltf", url: "../../assets/models/vehicles-quaternius/NormalCar2.glb" },
        "vehicles-quaternius/SportsCar": { type: "gltf", url: "../../assets/models/vehicles-quaternius/SportsCar.glb" },
        "vehicles-quaternius/SportsCar2": { type: "gltf", url: "../../assets/models/vehicles-quaternius/SportsCar2.glb" },
        "vehicles-quaternius/SUV": { type: "gltf", url: "../../assets/models/vehicles-quaternius/SUV.glb" },
        "vehicles-quaternius/Taxi": { type: "gltf", url: "../../assets/models/vehicles-quaternius/Taxi.glb" },
        "vehicles-quaternius/Cop": { type: "gltf", url: "../../assets/models/vehicles-quaternius/Cop.glb" }
      };
    }
  });

  // common/vehicles/glb.js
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
  function bakeScene(THREE2, scene, entry) {
    const quat = entry.pack === "quaternius", s = entry.scale || SCALE2[quat ? "quaternius" : "kenney"], repaint = entry.repaint !== false;
    scene.updateMatrixWorld(true);
    const tris = [], wheelMeshes = [], v3 = new THREE2.Vector3(), nm = new THREE2.Matrix3(), tcol = new THREE2.Color();
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const g = o.geometry, P3 = g.attributes.position, N2 = g.attributes.normal, UV = g.attributes.uv, idx = g.index, M = o.matrixWorld, mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const name = o.name || o.parent && o.parent.name || "", isWheel = /^wheel-(front|back)-(left|right)$/.test(name);
      nm.getNormalMatrix(M);
      const pal = mat && mat.map ? paletteOf(mat.map) : null;
      let matHex = 13421772;
      if (mat && mat.color) {
        tcol.copy(mat.color).convertLinearToSRGB();
        matHex = tcol.getHex();
      }
      const n = idx ? idx.count : P3.count, get = (i) => idx ? idx.getX(i) : i;
      const list = isWheel ? [] : tris;
      for (let t = 0; t < n; t += 3) {
        const a = get(t), b = get(t + 1), c = get(t + 2), pp = [], nn = [];
        for (const i of [a, b, c]) {
          v3.fromBufferAttribute(P3, i).applyMatrix4(M);
          pp.push(v3.x, v3.y, v3.z);
          v3.fromBufferAttribute(N2, i).applyMatrix3(nm).normalize();
          nn.push(v3.x, v3.y, v3.z);
        }
        let hex3 = matHex;
        if (pal && UV) hex3 = pal((UV.getX(a) + UV.getX(b) + UV.getX(c)) / 3, (UV.getY(a) + UV.getY(b) + UV.getY(c)) / 3);
        list.push({ P: pp, N: nn, hex: hex3, mat: mat ? mat.name || "" : "" });
      }
      if (isWheel) {
        const c = new THREE2.Vector3().setFromMatrixPosition(M);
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
      const P3 = [], N2 = [];
      for (let i = 0; i < 9; i += 3) {
        P3.push(X(t.P[i]) - cx, t.P[i + 1] * s - cy, Z(t.P[i + 2]) - cz);
        N2.push(flip ? -t.N[i] : t.N[i], t.N[i + 1], flip ? -t.N[i + 2] : t.N[i + 2]);
      }
      return { P: P3, N: N2, hex: t.hex, mat: t.mat };
    };
    const cen = (t) => [(t.P[0] + t.P[3] + t.P[6]) / 3, (t.P[1] + t.P[4] + t.P[7]) / 3, (t.P[2] + t.P[5] + t.P[8]) / 3];
    let T5 = tris.map((t) => conv(t));
    let minY = 9;
    for (const t of T5) for (let i = 1; i < 9; i += 3) minY = Math.min(minY, t.P[i]);
    const lift = quat && minY < 0 ? -minY : 0;
    if (lift) for (const t of T5) for (let i = 1; i < 9; i += 3) t.P[i] += lift;
    const quatWheels = [];
    if (quat) {
      const key3 = (x, y, z) => Math.round(x * 200) + "," + Math.round(y * 200) + "," + Math.round(z * 200), parent = /* @__PURE__ */ new Map();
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
      const blk = [];
      T5.forEach((t, i) => {
        if (/^black$/i.test(t.mat)) blk.push(i);
      });
      for (const i of blk) for (let k = 0; k < 9; k += 3) {
        const kk = key3(T5[i].P[k], T5[i].P[k + 1], T5[i].P[k + 2]);
        if (!parent.has(kk)) parent.set(kk, kk);
      }
      for (const i of blk) {
        const t = T5[i], k0 = key3(t.P[0], t.P[1], t.P[2]);
        for (const k of [3, 6]) {
          const a = find(k0), b = find(key3(t.P[k], t.P[k + 1], t.P[k + 2]));
          if (a !== b) parent.set(b, a);
        }
      }
      const comps = /* @__PURE__ */ new Map();
      for (const i of blk) {
        const r = find(key3(T5[i].P[0], T5[i].P[1], T5[i].P[2]));
        let c = comps.get(r);
        if (!c) comps.set(r, c = { ids: [], mn: [9, 9, 9], mx: [-9, -9, -9] });
        c.ids.push(i);
        for (let k = 0; k < 9; k += 3) for (let a = 0; a < 3; a++) {
          c.mn[a] = Math.min(c.mn[a], T5[i].P[k + a]);
          c.mx[a] = Math.max(c.mx[a], T5[i].P[k + a]);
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
          T5.forEach((t, i) => {
            if (/^grey$/i.test(t.mat)) {
              const m = cen(t);
              if (m[0] > c.mn[0] - 0.05 && m[0] < c.mx[0] + 0.05 && m[1] > c.mn[1] - 0.02 && m[1] < c.mx[1] + 0.02 && m[2] > c.mn[2] - 0.02 && m[2] < c.mx[2] + 0.02) ids.push(i);
            }
          });
          const g = /* @__PURE__ */ new Map();
          for (const i of ids) {
            drop.add(i);
            const t = T5[i], P3 = [], N2 = t.N;
            for (let k = 0; k < 9; k += 3) P3.push(t.P[k] - cx, t.P[k + 1] - cy, t.P[k + 2] - cz);
            let e = g.get(t.hex);
            if (!e) g.set(t.hex, e = { pos: [], nor: [] });
            e.pos.push(...P3);
            e.nor.push(...N2);
          }
          quatWheels.push({ x: cx, y: cy, z: cz, front: cz < zc, r: (c.mx[1] - c.mn[1]) / 2, parts: [...g.entries()].map(([hex3, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex: hex3, tag: "", layer: "fixed" })) });
        }
        T5 = T5.filter((_, i) => !drop.has(i));
      }
    }
    const bb = { x: 0, y: 0, zmin: 9, zmax: -9 };
    for (const t of T5) for (let i = 0; i < 9; i += 3) {
      bb.x = Math.max(bb.x, Math.abs(t.P[i]));
      bb.y = Math.max(bb.y, t.P[i + 1]);
      bb.zmin = Math.min(bb.zmin, t.P[i + 2]);
      bb.zmax = Math.max(bb.zmax, t.P[i + 2]);
    }
    const L3 = bb.zmax - bb.zmin, H = bb.y;
    const area = (t) => {
      const a = t.P, ux = a[3] - a[0], uy = a[4] - a[1], uz = a[5] - a[2], vx = a[6] - a[0], vy = a[7] - a[1], vz = a[8] - a[2];
      return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    };
    const cls = new Array(T5.length).fill("fixed");
    let paintHue = null;
    if (!quat) {
      const bins = new Array(12).fill(0), total = T5.reduce((a, t) => a + area(t), 0), hs = [];
      T5.forEach((t, i) => {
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
          T5.forEach((t, i) => {
            const c = hsl(t.hex);
            if (cls[i] === "fixed" && c.s > 0.3 && c.l > 0.25 && c.l < 0.92 && hueDist(c.h, paintHue) <= 24) cls[i] = "paint";
          });
        }
      }
    } else {
      T5.forEach((t, i) => {
        const m = t.mat.toLowerCase(), c = cen(t);
        if (/window/.test(m)) cls[i] = "glass";
        else if (/headlight|whitelight/.test(m)) cls[i] = c[2] < (bb.zmin + bb.zmax) / 2 ? "head" : "rev";
        else if (/taillight|redlight/.test(m)) cls[i] = "tail";
        else if (/bluelight/.test(m)) cls[i] = "siren_b";
        else if (/black|grey|gray|dark(?!orange)|tire|wheel|chrome|metal/.test(m)) cls[i] = "fixed";
        else cls[i] = repaint ? "paint" : "fixed";
      });
    }
    if (!quat) T5.forEach((t, i) => {
      if (cls[i] !== "fixed") return;
      const c = hsl(t.hex), z = cen(t)[2], y = cen(t)[1];
      if (y > 0.8 * H) return;
      if (z < bb.zmin + 0.3 * s && c.h >= 38 && c.h <= 65 && c.s > 0.75 && c.l > 0.5) cls[i] = "head";
      else if (z > bb.zmax - 0.3 * s && (c.h <= 8 || c.h >= 350) && c.s > 0.5 && c.l > 0.35 && c.l < 0.68 && (paintHue === null || hueDist(paintHue, 0) > 16)) cls[i] = "tail";
    });
    const parts = [], groups = /* @__PURE__ */ new Map();
    T5.forEach((t, i) => {
      const c = cls[i], lamp2 = c === "head" || c === "tail" || c === "rev" || c === "siren_a" || c === "siren_b";
      if (lamp2) return;
      const layer = c === "paint" ? "paint" : "fixed", tag = c === "glass" ? "glass" : "", hex3 = c === "paint" ? 16777215 : t.hex, key3 = layer + "|" + tag + "|" + hex3;
      let g = groups.get(key3);
      if (!g) groups.set(key3, g = { pos: [], nor: [], hex: hex3, tag, layer });
      g.pos.push(...t.P);
      g.nor.push(...t.N);
    });
    for (const g of groups.values()) parts.push({ pos: Float32Array.from(g.pos), nor: Float32Array.from(g.nor), hex: g.hex, tag: g.tag, layer: g.layer });
    const idxOf = (c) => T5.map((_, i) => i).filter((i) => cls[i] === c);
    const W2 = bb.x, lw = 0.3 * s, lh = 0.1 * s;
    const lampGeom = (tag) => {
      const ids = idxOf(tag), pos = [], nor = [], sides = { l: false, r: false };
      let sx = 0, sy = 0, n = 0;
      for (const i of ids) {
        const t = T5[i], c = cen(t);
        pos.push(...t.P);
        nor.push(...t.N);
        sides[c[0] < 0 ? "l" : "r"] = true;
        sx += Math.abs(c[0]);
        sy += c[1];
        n++;
      }
      if (n) parts.push({ pos: Float32Array.from(pos), nor: Float32Array.from(nor), hex: tag === "tail" ? 12852252 : tag === "head" ? 16773577 : T5[ids[0]].hex, tag, layer: "lamp" });
      return { sides, x: n ? sx / n : 0.3 * W2, y: n ? sy / n : 0.5 * H, n };
    };
    const hd = lampGeom("head"), tl = lampGeom("tail");
    const fillBoxes = (tag, info, zEdge, inward, hex3) => {
      for (const [side, sg] of [["l", -1], ["r", 1]]) if (!info.sides[side]) parts.push(boxPart(THREE2, [sg * (info.n ? info.x : 0.3 * W2), info.n ? info.y : 0.5 * H, zEdge + inward * 0.01], [lw, lh, 0.06], hex3, tag, "lamp"));
    };
    fillBoxes("head", hd, bb.zmin - 0.015, 1, 16773577);
    fillBoxes("tail", tl, bb.zmax + 0.015, -1, 12852252);
    const lampInfo = { lx: tl.n ? tl.x : hd.n ? hd.x : 0.3 * W2, ly: tl.n ? tl.y : hd.n ? hd.y : 0.5 * H };
    if (quat) lampGeom("rev");
    else for (const sg of [-1, 1]) parts.push(boxPart(THREE2, [sg * lampInfo.lx * 0.62, Math.max(0.2 * H, lampInfo.ly - 0.22 * s), bb.zmax + 0.012], [lw * 0.5, lh * 0.7, 0.05], 3485740, "rev", "lamp"));
    if (quat) {
      lampGeom("siren_b");
      lampGeom("siren_a");
    }
    if (quat && !idxOf("rev").length) for (const sg of [-1, 1]) parts.push(boxPart(THREE2, [sg * lampInfo.lx * 0.62, Math.max(0.2 * H, lampInfo.ly - 0.2 * s), bb.zmax + 0.012], [lw * 0.5, lh * 0.7, 0.05], 3485740, "rev", "lamp"));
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
    const dims = { length: L3, width: bb.x * 2, height: H, zFront: bb.zmin, zBack: bb.zmax, wheelBase: wheels.length >= 4 ? Math.abs(mean(rw, "z") - mean(fw, "z")) : 0.62 * L3, track: wheels.length ? mean(wheels.map((w) => ({ a: Math.abs(w.x) })), "a") : 0.42 * bb.x * 2 };
    const glassIdx = idxOf("glass");
    let gy0 = 9, gy1 = -9, gz0 = 9, gz1 = -9, gx = 0;
    for (const i of glassIdx) for (let k = 0; k < 9; k += 3) {
      const P3 = T5[i].P;
      gy0 = Math.min(gy0, P3[k + 1]);
      gy1 = Math.max(gy1, P3[k + 1]);
      gz0 = Math.min(gz0, P3[k + 2]);
      gz1 = Math.max(gz1, P3[k + 2]);
      gx = Math.max(gx, Math.abs(P3[k]));
    }
    const hasGlass = glassIdx.length > 0;
    let rz0 = 9, rz1 = -9;
    if (hasGlass) for (const i of glassIdx) for (let k = 0; k < 9; k += 3) {
      const P3 = T5[i].P;
      if (P3[k + 1] > gy1 - 0.06 * s) {
        rz0 = Math.min(rz0, P3[k + 2]);
        rz1 = Math.max(rz1, P3[k + 2]);
      }
    }
    const interior = hasGlass ? { hasCabin: true, cabW: gx * 2, zmin: gz0, zmax: gz1, top: gy1, belt: gy0, roofZ0: rz0, roofZ1: rz1, eye: null } : { hasCabin: false, cabW: bb.x * 1.6, eye: [-bb.x * 0.2, H * 0.7, bb.zmin + L3 * 0.3] };
    if (hasGlass) interior.eye = [-gx * 0.4, gy0 + 0.5 * (gy1 - gy0), Math.min(rz0 + 0.3 * s, gz1 - 0.45 * s)];
    let hy = 0, hz = 0, hn = 0;
    for (const t of T5) {
      const c = cen(t);
      if (c[2] < bb.zmin + 0.38 * L3 && c[2] < (hasGlass ? gz0 : bb.zmin + 0.3 * L3) && Math.abs(c[0]) < 0.4 * bb.x && t.N[1] > 0.5) {
        hy = Math.max(hy, c[1]);
        hz += c[2];
        hn++;
      }
    }
    const hoodZ = hn ? hz / hn : bb.zmin + 0.25 * L3, hoodY = hn ? hy : 0.6 * H;
    const midZ = hasGlass ? (gz0 + gz1) / 2 : (bb.zmin + bb.zmax) / 2, beltY = hasGlass ? gy0 : 0.5 * H;
    const anchors = { hood: [0, hoodY + 0.05, hoodZ], door_l: [-bb.x, beltY - 0.15 * s, midZ], door_r: [bb.x, beltY - 0.15 * s, midZ], bumper_f: [0, 0.25 * H, bb.zmin], bumper_r: [0, 0.25 * H, bb.zmax], mirror_l: [-bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ], mirror_r: [bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ] };
    const glassHex = glassIdx.length ? T5[glassIdx[0]].hex : 989992;
    return { id: entry.id, parts, wheels, dims, interior, lamps: { lx: rv.lx, ly: rv.ly, hz: bb.zmin - 0.02, tz: bb.zmax + 0.02 }, anchors, hoodAnchor: anchors.hood, hoodExtent: [Math.max(0.6, 0.55 * bb.x * 2), Math.max(0.6, hasGlass ? gz0 - bb.zmin - 0.3 : 0.25 * L3)], glassHex, paintable: parts.some((p) => p.layer === "paint"), scale: s };
  }
  function glbTemplateFor(THREE2, id, spec, detailLen, budget) {
    const b = mapOf(bakedStore, THREE2).get(id);
    if (!b) return null;
    const parts = b.parts.map((p) => ({ ...p }));
    if (!parts.some((p) => p.layer === "paint")) parts.push({ pos: new Float32Array(9), nor: Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0]), hex: 16777215, tag: "", layer: "paint" });
    const layers = refineAssemble(THREE2, parts, detailLen, budget, false);
    const wheelGeos = b.wheels.map((w) => {
      const a = assemble(w.parts, THREE2), g = new THREE2.BufferGeometry();
      g.setAttribute("position", new THREE2.BufferAttribute(a.pos, 3));
      g.setAttribute("normal", new THREE2.BufferAttribute(a.nor, 3));
      g.setAttribute("color", new THREE2.BufferAttribute(a.col, 3));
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
    const THREE2 = ctx2.THREE, ids = (models === "all" ? Object.keys(GLB_ENTRIES) : models).filter((id) => GLB_ENTRIES[id]);
    if (!ctx2.loader || !ctx2.loader.register || !ctx2.loader.load) return { loaded: ids.filter((id) => hasGlb(THREE2, id)), failed: ids.filter((id) => !hasGlb(THREE2, id)).map((id) => ({ id, reason: "pas de chargeur (ctx.loader)" })) };
    if (!registered.has(ctx2.loader)) {
      ctx2.loader.register(manifest2, window.__RW_BASE + "common/vehicles/glb.js");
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
      if (hasGlb(THREE2, id)) {
        loaded.push(id);
        continue;
      }
      const v = ctx2.loader.get(GLB_ENTRIES[id].src);
      if (!v) {
        failed.push({ id, reason: loadErr || "mod\xE8le non charg\xE9" });
        continue;
      }
      try {
        storeBaked(THREE2, id, v.scene);
        loaded.push(id);
      } catch (e) {
        failed.push({ id, reason: e.message });
      }
    }
    return { loaded, failed };
  }
  function storeBaked(THREE2, id, scene) {
    const baked = bakeScene(THREE2, scene, { ...GLB_ENTRIES[id], id });
    mapOf(bakedStore, THREE2).set(id, baked);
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
  var GLB_ENTRIES, SCALE2, bakedStore, registered, mapOf, hasGlb, hueDist, palettes, pending;
  var init_glb = __esm({
    "common/vehicles/glb.js"() {
      init_geo();
      init_manifest2();
      GLB_ENTRIES = {
        sedan: { src: "vehicles-quaternius/NormalCar1", pack: "quaternius" },
        berline_b: { src: "vehicles-quaternius/NormalCar2", pack: "quaternius" },
        sport: { src: "vehicles-quaternius/SportsCar", pack: "quaternius" },
        coupe: { src: "vehicles-quaternius/SportsCar2", pack: "quaternius" },
        suv: { src: "vehicles-quaternius/SUV", pack: "quaternius" },
        taxi: { src: "vehicles-quaternius/Taxi", pack: "quaternius", repaint: false },
        police_patrol: { src: "vehicles-quaternius/Cop", pack: "quaternius", repaint: false }
      };
      SCALE2 = { kenney: 1.5, quaternius: 1.05 };
      bakedStore = /* @__PURE__ */ new WeakMap();
      registered = /* @__PURE__ */ new WeakSet();
      mapOf = (store3, THREE2) => {
        let m = store3.get(THREE2);
        if (!m) store3.set(THREE2, m = /* @__PURE__ */ new Map());
        return m;
      };
      hasGlb = (THREE2, id) => mapOf(bakedStore, THREE2).has(id);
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
  function getTemplate(THREE2, id, style, detail = "normal", source = "auto", tier = 0) {
    let m = cache4.get(THREE2);
    if (!m) cache4.set(THREE2, m = /* @__PURE__ */ new Map());
    const spec = resolveSpec(id, tier), dl = DETAIL[detail] || DETAIL.normal;
    if (source !== "code" && style === "lowpoly") {
      const key4 = id + "|glb|" + detail;
      let t2 = m.get(key4);
      if (!t2) {
        t2 = glbTemplateFor(THREE2, id, spec, dl, BUDGET[dl] || 9500);
        if (t2) m.set(key4, t2);
      }
      if (t2) return t2;
    }
    const key3 = id + "|" + style + "|" + detail + "|" + (spec.tier ?? 0);
    let t = m.get(key3);
    if (!t) m.set(key3, t = buildTemplate(THREE2, spec, style, dl));
    return t;
  }
  function buildTemplate(THREE2, spec, style, detailLen) {
    const vox = style === "voxel", parts = [], S4 = { w: spec.w, hex: 16777215 };
    const add = (x, y, z, w2, h2, d, hex3, tag, layer) => parts.push(boxPart(THREE2, [x, y, z], [w2, h2, d], hex3, tag, layer));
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
        parts.push(profilePart(THREE2, shape, w, 0.1, 16777215, "", "paint", 40));
        if (spec.cabin) parts.push(profilePart(THREE2, spec.cabin, spec.cabW, 0.04, GLASS5, "glass", "fixed", 40));
        if (spec.cabin) {
          const top = spec.cabin.reduce((a, p) => Math.max(a, p[1]), 0);
          const roofZ = spec.cabin.filter((p) => p[1] > top - 0.06).map((p) => p[0]);
          parts.push(profilePart(THREE2, [[Math.min(...roofZ) - 0.1, top - 0.05], [Math.min(...roofZ), top + 0.03], [Math.max(...roofZ), top + 0.03], [Math.max(...roofZ) + 0.1, top - 0.05]], spec.cabW + 0.04, 0.04, 16777215, "roof", "paint", 40));
        }
      } else {
        const cell = Math.max(0.36, (zb - zf) / 11);
        for (let z = zf; z < zb - 1e-6; z += cell) {
          const zc = Math.min(zb, z + cell / 2), d = Math.min(cell, zb - z), top = topAt(body, zc);
          add(0, (sill + top) / 2, zc - 0, w, top - sill, d + 1e-3, 16777215, "", "paint");
          parts[parts.length - 1].layer = "paint";
        }
        if (spec.cabin) {
          const zs = spec.cabin.map((p) => p[0]), z0 = Math.min(...zs), z1 = Math.max(...zs), cc = Math.max(0.36, (z1 - z0) / 5);
          let topAll = 0;
          for (let z = z0; z < z1 - 1e-6; z += cc) {
            const zc = Math.min(z1, z + cc / 2), r = columnRange(spec.cabin, zc);
            if (!r) continue;
            const d = Math.min(cc, z1 - z);
            add(0, (r[0] + r[1]) / 2, zc, spec.cabW, r[1] - r[0], d + 1e-3, GLASS5, "glass", "fixed");
            topAll = Math.max(topAll, r[1]);
          }
          add(0, topAll + 0.05, (z0 + z1) / 2, spec.cabW + 0.04, 0.1, z1 - z0 - 0.1, 16777215, "roof", "paint");
        }
      }
    } else {
      zf = spec.len[0];
      zb = spec.len[1];
    }
    S4.zf = zf;
    S4.zb = zb;
    if (spec.parts) spec.parts(add, S4);
    for (const ex of spec.extrasList) ex(add, S4);
    const sideTop = (z) => body ? topAt(body, z) : sill + 1;
    if (body && spec.hood !== false && spec.cabin) {
      const z0 = zf + 0.4, z1 = Math.min(...spec.cabin.map((p) => p[0])) - 0.05;
      if (z1 > z0 + 0.4) {
        const y0 = sideTop(z0), y1 = sideTop(z1), L4 = Math.hypot(z1 - z0, y1 - y0);
        parts.push(boxPart(THREE2, [0, (y0 + y1) / 2 + 0.1 + 5e-3, (z0 + z1) / 2], [w - 0.28, 0.05, L4], 16777215, "hood", "paint", [-Math.atan2(y1 - y0, z1 - z0), 0, 0]));
        S4.hood = [0, (y0 + y1) / 2 + 0.2, (z0 + z1) / 2];
      }
    }
    if (body && spec.door !== false && spec.cabin) {
      const dz = spec.door || [Math.min(...spec.cabin.map((p) => p[0])) + 0.1, Math.max(...spec.cabin.map((p) => p[0])) - 0.3];
      const zc = (dz[0] + dz[1]) / 2, top = sideTop(zc) + 0.05, h2 = top - sill;
      for (const s of [-1, 1]) parts.push(boxPart(THREE2, [s * (w / 2 + 5e-3), sill + h2 / 2, zc], [0.05, h2, dz[1] - dz[0]], 16777215, "door_" + (s < 0 ? "l" : "r"), "paint"));
    }
    if (spec.bumper !== false) {
      const bh = 0.22, by = sill + bh / 2 - 0.06, bw = (spec.boxed ? w : w) * 0.96;
      parts.push(boxPart(THREE2, [0, by, zf - 0.06], [bw, bh, 0.16], TRIM4, "bumper_f", "fixed"), boxPart(THREE2, [0, by, zb + 0.06], [bw, bh, 0.16], TRIM4, "bumper_r", "fixed"));
    }
    if (spec.mirrors !== false && body && spec.cabin) {
      const zm = Math.min(...spec.cabin.map((p) => p[0])) + 0.2, ym = sideTop(zm) + 0.2;
      for (const s of [-1, 1]) parts.push(boxPart(THREE2, [s * (w / 2 + 0.1), ym, zm], [0.14, 0.11, 0.07], TRIM4, "mirror_" + (s < 0 ? "l" : "r"), "fixed"));
    }
    const L3 = spec.lights || {}, lx = L3.x ?? w * 0.31, lw = L3.w ?? 0.36;
    const hz = L3.hz ?? (body ? zf - 0.115 : zf - 0.03), tz = L3.tz ?? (body ? zb + 0.115 : zb + 0.03), ly = L3.y ?? (body ? topAt(body, zf + 0.25) - 0.15 : sill + 0.5);
    if (!spec.bike) for (const s of [-1, 1]) {
      parts.push(boxPart(THREE2, [s * lx, ly, hz], [lw, 0.12, 0.06], HEADC, "head", "lamp"), boxPart(THREE2, [s * lx, ly + 0.02, tz], [lw, 0.12, 0.06], TAILC, "tail", "lamp"), boxPart(THREE2, [s * (lx - lw * 0.3), ly - 0.2, tz + 0.01], [lw * 0.5, 0.07, 0.05], REVC, "rev", "lamp"));
    }
    else {
      parts.push(boxPart(THREE2, [0, ly, hz], [lw, 0.14, 0.06], HEADC, "head", "lamp"), boxPart(THREE2, [0, ly, tz], [lw, 0.1, 0.06], TAILC, "tail", "lamp"), boxPart(THREE2, [0, ly - 0.15, tz], [lw * 0.6, 0.06, 0.05], REVC, "rev", "lamp"));
    }
    separateCoplanar(parts);
    const maxLen = spec.refine ?? detailLen * (zb - zf > 6 ? 1.6 : 1) * (body ? 1 : 1.7);
    const layers = refineAssemble(THREE2, parts, maxLen, BUDGET[detailLen] || 9500, !!spec.refine);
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
      const zs = spec.cabin.map((p) => p[0]), z0 = Math.min(...zs), z1 = Math.max(...zs), top = Math.max(...spec.cabin.map((p) => p[1]));
      const roofZ = spec.cabin.filter((p) => p[1] > top - 0.06).map((p) => p[0]), belt = topAt(body, z0 + 0.15);
      Object.assign(interior, { zmin: z0, zmax: z1, top, belt, roofZ0: Math.min(...roofZ), roofZ1: Math.max(...roofZ) });
      if (!interior.eye) interior.eye = [-spec.cabW * 0.2, belt + 0.1 + 0.25, Math.min(Math.max(Math.min(...roofZ) + 0.35, z0 + 0.52 + 0.1 + 0.55), z1 - 0.45)];
    } else if (!interior.eye) interior.eye = [-w * 0.2, sill + (bb.maxY - sill) * 0.7, zf + (zb - zf) * 0.3];
    const hoodExtent = [Math.max(0.5, w - 0.4), S4.hood ? Math.max(0.6, Math.min(1.4, (S4.hood[2] - zf) * 1.1)) : 0.9];
    if (globalThis.RW_DEBUG_PARTS) globalThis.RW_DEBUG_PARTS[spec.id + "|" + style] = parts.map((p) => ({ tag: p.tag, layer: p.layer, pos: p.raw ? p.raw[0] : p.pos }));
    return { spec, style, layers, wheels, dims, interior, lamps: { lx: spec.bike ? 0 : lx, ly, hz, tz }, hoodExtent, hoodAnchor: S4.hood || [0, sill + 0.6, zf + 0.9], triangles: Object.values(layers).reduce((a, l) => a + l.count / 3, 0) };
  }
  function wheelGeometry(THREE2, r, width, style) {
    let m = wheelCache.get(THREE2);
    if (!m) wheelCache.set(THREE2, m = /* @__PURE__ */ new Map());
    const key3 = r.toFixed(2) + "|" + width.toFixed(2) + "|" + style;
    let g = m.get(key3);
    if (g) return g;
    const parts = [];
    if (style === "voxel") {
      parts.push(cylPart(THREE2, [0, 0, 0], r, width, 8, 1250326), cylPart(THREE2, [0, 0, 0], r * 0.58, width + 0.05, 6, 10134944), cylPart(THREE2, [0, 0, 0], r * 0.2, width + 0.09, 6, 14014942));
    } else {
      const tire = new THREE2.CylinderGeometry(r, r, width, 14);
      tire.rotateZ(Math.PI / 2);
      const rim = new THREE2.CylinderGeometry(r * 0.62, r * 0.62, width + 0.02, 10);
      rim.rotateZ(Math.PI / 2);
      for (const [geo2, hex3] of [[tire, 855311], [rim, 10133928]]) {
        const gg = geo2.toNonIndexed();
        parts.push({ pos: Float32Array.from(gg.attributes.position.array), nor: Float32Array.from(gg.attributes.normal.array), hex: hex3, tag: "", layer: "fixed" });
      }
      for (let i = 0; i < 3; i++) {
        const q = boxPart(THREE2, [0, 0, 0], [width + 0.04, r * 1.3, 0.07], 12896719, "", "fixed", [i * Math.PI / 3, 0, 0]);
        parts.push(q);
      }
    }
    const a = assemble(parts, THREE2);
    g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE2.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE2.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    g.userData.shared = true;
    m.set(key3, g);
    return g;
  }
  function pieceGeometry(THREE2, piece) {
    const parts = [], add = (x, y, z, w, h2, d, hex3) => parts.push(boxPart(THREE2, [x, y, z], [w, h2, d], hex3, "", "fixed"));
    piece.parts(add);
    const a = assemble(parts, THREE2), g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE2.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE2.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  var GLASS5, TRIM4, HEADC, TAILC, REVC, ALL, MODEL_IDS, cache4, wheelCache;
  var init_build = __esm({
    "common/vehicles/build.js"() {
      init_catalog2();
      init_catalog_voxel();
      init_catalog_glb();
      init_catalog_evo();
      init_geo();
      init_glb();
      GLASS5 = 989992;
      TRIM4 = 1382170;
      HEADC = 16773577;
      TAILC = 12852252;
      REVC = 3485740;
      ALL = { ...REGULAR, ...ORIGINALS, ...GLB_ONLY, ...EVOLUTION };
      MODEL_IDS = Object.keys(ALL);
      cache4 = /* @__PURE__ */ new WeakMap();
      wheelCache = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/vehicles/materials.js
  function sharedMaterials(THREE2, style) {
    let m = cache5.get(THREE2);
    if (!m) cache5.set(THREE2, m = {});
    if (m[style]) return m[style];
    const paints = /* @__PURE__ */ new Map();
    const shared = {
      fixed: new THREE2.MeshLambertMaterial({ vertexColors: true }),
      lamp: new THREE2.MeshBasicMaterial({ vertexColors: true }),
      wheel: new THREE2.MeshLambertMaterial({ vertexColors: true }),
      /** burn : 0 neuve · 1 roussie · 2 calcinée */
      paint(hex3, burn = 0) {
        const key3 = hex3 + ":" + burn;
        let p = paints.get(key3);
        if (p) return p;
        const col = burn === 0 ? hex3 : burn === 1 ? mix2(hex3, 3814706, 0.55) : 1907482;
        p = style === "voxel" ? new THREE2.MeshLambertMaterial({ color: color(col), vertexColors: true }) : new THREE2.MeshPhongMaterial({ color: color(col), vertexColors: true, specular: new THREE2.Color(burn ? 328965 : 2763306), shininess: burn ? 6 : 55 });
        paints.set(key3, p);
        return p;
      },
      shadow: new THREE2.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      // ombre simplifiée : invisible, mais projette
      disc: new THREE2.MeshBasicMaterial({ color: 14014942, transparent: true, opacity: 0.14, depthWrite: false, side: THREE2.DoubleSide }),
      // disque flou des rotors
      halo: /* @__PURE__ */ new Map()
    };
    m[style] = shared;
    return shared;
  }
  var cache5, mix2;
  var init_materials = __esm({
    "common/vehicles/materials.js"() {
      init_core();
      cache5 = /* @__PURE__ */ new WeakMap();
      mix2 = (a, b, k) => {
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
          const tj = j / 3 | 0, fx2 = f[tj * 3], fy = f[tj * 3 + 1], fz = f[tj * 3 + 2];
          if (fx2 === 0 && fy === 0 && fz === 0) continue;
          let x = 0, y = 0, z = 0;
          for (const m of grp) {
            const tm = m / 3 | 0, mx = f[tm * 3], my = f[tm * 3 + 1], mz = f[tm * 3 + 2];
            if (fx2 * mx + fy * my + fz * mz > COS_T) {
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
      const phase2 = hash3(Math.round(cx * 4), Math.round(cy * 4), Math.round(cz * 4)) * 6.283;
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
          const th = Math.atan2(pv, pu), fold = Math.pow(Math.max(0, Math.cos(3 * th + phase2)), 6);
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
    const base = PRESETS2[name] || PRESETS2.arcade, h2 = handling || {}, eng = stats ? stats.engine : 3;
    return { ...base, name, kSpeed: (h2.speed ?? 1) * (0.94 + 0.03 * eng), kAccel: (h2.accel ?? 1) * (0.9 + 0.05 * eng), kSteer: h2.steer ?? 1, kGrip: h2.grip ?? 1, mass: h2.mass ?? 1 };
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
    const s = v.state, P3 = v.P, W = v.world, d = v.dims, dead = v.destroyed, tank = v.spec.kind === "tank";
    const thrIn = dead ? 0 : clamp7(c.throttle || 0, -1, 1), brk0 = dead ? 0.35 : clamp7(c.brake || 0, 0, 1), st = dead ? 0 : clamp7(c.steer || 0, -1, 1);
    const grounded = s.onGround && !s.flying;
    const hb = !dead && !!c.handbrake && grounded && !tank;
    const brk = s.onGround && !s.flying || dead ? brk0 : 0;
    s.steer += (st - s.steer) * Math.min(1, dt * 7);
    if (!dead && c.fly !== void 0 && P3.fly) s.flying = !!c.fly;
    if (!P3.fly) s.flying = false;
    s.dashing = !dead && P3.dash && !!c.dash;
    if (W && W.surface && s.onGround && !s.flying) {
      const dx = s.x - v._sx, dz = s.z - v._sz;
      if (!(dx * dx + dz * dz < 1.44) || v._sn++ > 12) {
        v._sx = s.x;
        v._sz = s.z;
        v._sn = 0;
        let nm = W.surface(s.x, s.z);
        nm = ALIAS2[nm] || nm;
        s.surface = SURF[nm] ? nm : "road";
      }
    } else if (!W || !W.surface) s.surface = "road";
    const base = SURF[s.surface] || SURF.road, K = P3.terrain ?? 1, steep = clamp7(Math.hypot(v.gx || 0, v.gz || 0) * 0.9, 0, 0.55) * K;
    const surf = [mixTo(base[0], K) * (1 - steep * 0.6), mixTo(base[1], K) * (1 - steep), mixTo(base[2], K), 1 + (base[3] - 1) * K];
    s.grip = surf[0];
    const road = s.surface === "road", air = !s.onGround || s.flying;
    const fx2 = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    let rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let vf = s.vx * fx2 + s.vz * fz, vl = s.vx * rx + s.vz * rz;
    const perf = v.perfK;
    if (s.nitroLock && s.nitro >= 25) s.nitroLock = false;
    const wantNit = !dead && !!c.nitro && P3.nitro && !s.nitroLock && s.nitro > 0 && s.surface !== "water" && thrIn >= 0;
    let thr = thrIn;
    if (wantNit && thr === 0) thr = 1;
    if (wantNit) {
      s.nitro = Math.max(0, s.nitro - 26 * dt);
      if (s.nitro <= 0) s.nitroLock = true;
    } else s.nitro = Math.min(100, s.nitro + (c.nitro ? 5 : 14) * dt);
    s.nitroOn = wantNit;
    const sf = clamp7(vf / 6, -1, 1), drift = hb && vf > 8;
    s.drifting = drift;
    let target;
    if (tank) target = -s.steer * 1.05 * (1 - 0.35 * Math.min(1, Math.abs(vf) / 12));
    else {
      const fall = P3.inertia ? 1 / (1 + Math.abs(vf) / P3.steerFalloff) : 1 / (1 + Math.abs(vf) / (s.dashing ? 160 : P3.steerFalloff));
      target = -s.steer * P3.steerRate * P3.kSteer * sf * fall * (drift ? P3.driftYaw : 1) * (0.55 + 0.45 * surf[0]) / (P3.inertia ? Math.sqrt(P3.mass) : 1) * (s.flying && P3.flyTurn ? P3.flyTurn : 1);
    }
    target += v.pull * clamp7(vf / 20, -1, 1);
    s.yawVel += (target - s.yawVel) * Math.min(1, dt / P3.yawTau);
    s.yaw += s.yawVel * dt * (air ? 0.25 : 1);
    const fx22 = -Math.sin(s.yaw), fz2 = -Math.cos(s.yaw);
    rx = Math.cos(s.yaw);
    rz = -Math.sin(s.yaw);
    vf = s.vx * fx22 + s.vz * fz2;
    vl = s.vx * rx + s.vz * rz;
    let maxV = (road ? P3.maxRoad : Math.min(P3.maxRoad, Math.max(P3.maxOff, P3.maxRoad * 0.8)) * surf[2]) * P3.kSpeed * perf * (wantNit ? P3.nitroMax : 1);
    let acc = (wantNit ? P3.nitroAccel : P3.accel) * P3.kAccel * perf * (0.3 + 0.7 * surf[1]) / (P3.inertia ? Math.sqrt(P3.mass) : 1);
    if (s.flying) {
      const roadV = P3.maxRoad * P3.kSpeed * perf * (wantNit ? P3.nitroMax : 1);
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
    if (thr > 0) vf += acc * Math.pow(Math.max(0, 1 - vf / maxV), P3.accelTaper || 1) * dt;
    else if (thr < 0) {
      if (vf > 0.5) vf -= P3.brake * (0.35 + 0.65 * surf[1]) * dt;
      else vf = Math.max(-P3.revMax, vf - 24 * Math.max(0.15, 1 + vf / P3.revMax) * dt * perf);
    }
    if (brk > 0) {
      vf -= Math.sign(vf) * Math.min(Math.abs(vf), P3.brake * (0.35 + 0.65 * surf[1]) * brk * dt);
      s.braking = s.braking || brk > 0.2 && vf > 0.5;
    }
    vf -= vf * (air ? 0.03 : P3.drag * surf[3]) * dt;
    if (thr === 0 && !brk) {
      const roll = (air ? 0.3 : 1.2 * surf[3]) * dt;
      vf = Math.abs(vf) < roll ? 0 : vf - Math.sign(vf) * roll;
    }
    if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (drift ? 5 : 18) * dt);
    let grip = hb ? P3.latDrift * (0.5 + 0.5 * surf[0]) : air ? 1.5 : (road ? P3.latRoad : Math.min(P3.latRoad, P3.latOff + (P3.latRoad - P3.latOff) * 0.35)) * surf[0];
    grip *= P3.kGrip * (tank ? 1.8 : 1);
    if (P3.speedGripLoss && !hb) grip *= 1 - P3.speedGripLoss * clamp7(Math.abs(vf) / 55, 0, 1);
    vl *= Math.exp(-grip * dt);
    s.vx = fx22 * vf + rx * vl;
    s.vz = fz2 * vf + rz * vl;
    if (s.onGround && !s.flying) {
      s.vx -= (v.gx || 0) * P3.slope * dt;
      s.vz -= (v.gz || 0) * P3.slope * dt;
    }
    s.slip = Math.abs(vl);
    let hit = null, left = dt;
    const alt = s.alt;
    for (let g = 0; g < 12 && left > 1e-5; g++) {
      const sp = Math.hypot(s.vx, s.vz), sub = sp > 1 ? Math.min(left, 1.5 / sp) : left;
      s.x += s.vx * sub;
      s.z += s.vz * sub;
      left -= sub;
      if (W && W.blocked) {
        const h2 = collide(v, alt);
        if (h2 && (!hit || h2.sev > hit.sev)) hit = { ...h2 };
      }
    }
    vf = s.vx * fx22 + s.vz * fz2;
    s.speed = vf;
    s.wheelAng -= vf * dt / (v.spec.wheelR || 0.34);
    vertical(v, dt, c, fx22, fz2, rx, rz, vf);
    return hit;
  }
  function collide(v, alt) {
    const s = v.state, W = v.world, d = v.dims, r = Math.max(0.45, d.width * 0.46);
    const n = clamp7(Math.ceil(d.length / (1.7 * r)), 2, 5), z0 = d.zFront + r, z1 = d.zBack - r, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    let best = null;
    for (let i = 0; i < n; i++) {
      const zl = z0 + (z1 - z0) * (i / (n - 1));
      let cx = s.x + sn * zl, cz = s.z + cs * zl;
      let b = W.blocked(cx, cz, r, alt);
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
          if (!W.blocked(cx + dx * (r + 0.5), cz + dz * (r + 0.5), r * 0.5, alt)) {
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
        if (!W.blocked(cx, cz, r, alt)) break;
      }
      const vn2 = s.vx * nx + s.vz * nz;
      if (vn2 < 0) {
        const e = v.P.restitution;
        s.vx -= (1 + e) * vn2 * nx;
        s.vz -= (1 + e) * vn2 * nz;
        const tx = -nz, tz = nx, vt = s.vx * tx + s.vz * tz;
        s.vx -= vt * 0.03 * tx;
        s.vz -= vt * 0.03 * tz;
        if (!best || -vn2 > best.sev) {
          best = tmpHit;
          best.sev = -vn2;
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
    return clamp7((G4(s.x + s.vx * d, s.z + s.vz * d) - G4(s.x - s.vx * d, s.z - s.vz * d)) / (2 * d), -40, 40);
  }
  function vertical(v, dt, c, fx2, fz, rx, rz, vf) {
    const s = v.state, P3 = v.P, W = v.world, d = v.dims, G4 = W && W.groundAt ? W.groundAt : null;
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
    v.gx = (hF - hR) / Math.max(1, d.wheelBase) * fx2 + (hRt - hL) / Math.max(1, hw * 2) * rx;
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
      let top = gh;
      if (G4) for (let k2 = 25; k2 <= 200; k2 += 25) top = Math.max(top, G4(s.x + fx2 * k2, s.z + fz * k2));
      const want = Math.max(top - gh, 0) + 1.8, na = s.y - gh + (want - (s.y - gh)) * Math.min(1, dt * 6);
      s.vy = (gh + na - s.y) / dt;
      s.y = gh + na;
      s.onGround = false;
    } else if (s.onGround) {
      const yBall = s.y + s.vy * dt - 0.5 * P3.gravity * dt * dt, vBall = s.vy - P3.gravity * dt, travel = P3.travel != null ? P3.travel : 0.12;
      if (c.jump && P3.jumpV > 0 && !v.destroyed) {
        s.vy = P3.jumpV;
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
      s.vy -= P3.gravity * dt;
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
    const k = Math.min(1, dt * 12), ground = clamp7(1 - s.alt / 3, 0, 1);
    const wbase = Math.max(1, d.wheelBase);
    const tp = Math.atan2(hF - hR, wbase) * ground + clamp7(s.vy / Math.max(30, Math.abs(vf)), -0.6, 0.6) * (1 - ground);
    let tr = Math.atan2(hRt - hL, hw * 2) * ground + s.steer * 0.45 * (1 - ground);
    if (v.spec.bike) tr = -s.steer * 0.5 * clamp7(Math.abs(vf) / 15, 0, 1) + tr * 0.3;
    else if (s.flying) tr = -s.steer * 0.5;
    s.pitch += (tp - s.pitch) * k;
    s.roll += (tr - s.roll) * k;
  }
  function stepHeli(v, dt, c) {
    const s = v.state, P3 = v.P, W = v.world, dead = v.destroyed, G4 = W && W.groundAt;
    const thr = dead ? 0 : clamp7(c.throttle || 0, -1, 1), st = dead ? 0 : clamp7(c.steer || 0, -1, 1);
    const lift = dead ? -1 : c.lift !== void 0 ? c.lift : (c.nitro ? 1 : 0) - (c.handbrake ? 1 : 0);
    s.steer += (st - s.steer) * Math.min(1, dt * 5);
    s.yawVel += (-s.steer * 1.6 - s.yawVel) * Math.min(1, dt * 4);
    s.yaw += s.yawVel * dt;
    const fx2 = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let vf = s.vx * fx2 + s.vz * fz, vl = s.vx * rx + s.vz * rz;
    s.braking = thr < 0 && vf > 0.5;
    s.reversing = thr < 0 && vf < -0.5;
    const maxV = 52 * P3.kSpeed * v.perfK;
    vf += (thr > 0 ? 26 * Math.max(0, 1 - vf / maxV) : thr < 0 ? -32 : 0) * dt;
    vf -= vf * (thr === 0 ? 0.55 : 0.12) * dt;
    vl *= Math.exp(-2.2 * dt);
    s.vx = fx2 * vf + rx * vl;
    s.vz = fz * vf + rz * vl;
    s.targetAlt = clamp7(s.targetAlt + lift * 14 * dt, 1.5, 70);
    let hit = null;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    if (W && W.blocked && s.alt < 12) hit = collide(v, s.alt);
    const gh = G4 ? G4(s.x, s.z) : 0, want = gh + (dead ? 0 : s.targetAlt);
    s.vy = clamp7((want - s.y) * 1.6, -12, 12);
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
    s.pitch += (-thr * 0.22 - clamp7(vf / 200, -0.2, 0.2) - s.pitch) * k;
    s.roll += (-s.steer * 0.4 - s.roll) * k;
    s.rotorSpeed = (dead ? 4 : 38) * (1 - (dead && s.onGround ? 0.8 : 0));
    s.rotor += dt * s.rotorSpeed;
    return hit;
  }
  var clamp7, PRESETS2, SURF, ALIAS2, mixTo, tmpHit;
  var init_physics = __esm({
    "common/vehicles/physics.js"() {
      clamp7 = (v, a, b) => v < a ? a : v > b ? b : v;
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
    const THREE2 = ctx2.THREE, N2 = 256, fx2 = createFx(ctx2), extra = [];
    const mesh = new THREE2.InstancedMesh(new THREE2.BoxGeometry(1, 1, 1), new THREE2.MeshBasicMaterial(), N2);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.setColorAt(0, new THREE2.Color(1, 1, 1));
    mesh.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE2.DynamicDrawUsage);
    mesh.renderOrder = 3;
    ctx2.scene.add(mesh);
    const P3 = Array.from({ length: N2 }, () => ({ on: false })), m4 = new THREE2.Matrix4(), q = new THREE2.Quaternion(), pos = new THREE2.Vector3(), sc = new THREE2.Vector3(), zf = new THREE2.Vector3(0, 0, 1), dv = new THREE2.Vector3(), cc = new THREE2.Color();
    let ptr = 0;
    const circ = [];
    function circlesOf(v) {
      const s = v.state, d = v.dims, rad = Math.max(0.45, d.width * 0.44), n = clamp8(Math.ceil(d.length / (1.6 * rad)), 2, 5), z0 = d.zFront + rad, z1 = d.zBack - rad, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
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
      const owner = p.owner, R5 = p.splash;
      if (ctx2.events) ctx2.events.emit("weapon:hit", { vehicle: owner, weapon: p.weapon, kind: p.kind, point: { x, y, z }, splash: R5 });
      fx2.explosion({ x, y: y - 0.4, z }, p.kind === "shell" ? 0.9 : 0.6, { style: owner && owner.style === "voxel" ? "cubes" : "normal" });
      for (const t of targetsNear(x, y, z, R5 + 4, owner, near)) {
        const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) - (t.isVehicle ? t.v.dims.width * 0.5 : t.r || 0.5);
        if (d > R5) continue;
        const k = 1 - clamp8(d, 0, R5) / R5, hp = p.dmg * (0.35 + 0.65 * k), info = { point: { x: t.x, y: t.y + 0.7, z: t.z }, normal: { x: dx / (Math.hypot(dx, dz) || 1), y: 0.2, z: dz / (Math.hypot(dx, dz) || 1) }, source: owner, weapon: p.weapon, kind: p.kind };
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
      else fx2.sparks({ x, y, z }, hit.normal || null, 4);
      if (!hit.target) return;
      const t = hit.target, info = { point: { x, y, z }, normal: hit.normal || { x: 0, y: 0, z: 0 }, source: p.owner, weapon: p.weapon, kind: p.kind }, was = t.isVehicle ? t.v.destroyed : false;
      if (p.splash <= 0 || true) hurtAt(t, p.splash > 0 ? p.dmg : p.dmg, info);
      if (ctx2.events) ctx2.events.emit("weapon:hit", { vehicle: p.owner, weapon: p.weapon, kind: p.kind, target: t.isVehicle ? t.v : t.ref || t, point: { x, y, z }, damage: p.dmg });
      if (ctx2.events && t.isVehicle && !was && t.v.destroyed) ctx2.events.emit("weapon:kill", { vehicle: p.owner, target: t.v, weapon: p.weapon });
    }
    function testSegment(p, x1, y1, z1) {
      const owner = p.owner, W = owner && owner.world, dx = x1 - p.x, dy = y1 - p.y, dz = z1 - p.z, len = Math.hypot(dx, dy, dz), steps = Math.max(1, Math.ceil(len / 1.2));
      let have = false;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, x = p.x + dx * t, y = p.y + dy * t, z = p.z + dz * t, gh = W && W.groundAt ? W.groundAt(x, z) : 0;
        if (y < gh + 0.05) return { x, y: gh + 0.05, z, hit: { normal: { x: 0, y: 1, z: 0 } } };
        if (W && W.blocked && !p.noWall) {
          const b = W.blocked(x, z, 0.15, y - gh);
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
        for (let k = 0; k < N2; k++) {
          const p = P3[ptr];
          ptr = (ptr + 1) % N2;
          if (p.on && k < N2 - 1) continue;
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
        for (const p of P3) {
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
            fx2.flameBit(pos, 0.45, dv.x * 4, dv.y * 4, dv.z * 4);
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
          if (n >= N2) continue;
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
        for (const p of P3) p.on = false;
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
    const tpl2 = v._R.tpl, d = tpl2.dims, I = tpl2.interior || {};
    switch (slot) {
      case "capot": {
        const a = tpl2.hoodAnchor;
        return [a[0], a[1] + 0.02, a[2]];
      }
      case "flancs": {
        const w = tpl2.wheels.find((q) => q[2]) || tpl2.wheels[0];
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
  function buildModel(THREE2, type, L3, v) {
    const d = v._R.tpl.dims, B3 = (c, s, hex3, tag) => boxPart(THREE2, c, s, hex3, tag || "", "fixed"), root2 = new THREE2.Group(), muzzles = [], spin = [];
    const mk = (parts) => {
      const a = assemble(parts, THREE2), g = new THREE2.BufferGeometry();
      g.setAttribute("position", new THREE2.BufferAttribute(a.pos, 3));
      g.setAttribute("normal", new THREE2.BufferAttribute(a.nor, 3));
      g.setAttribute("color", new THREE2.BufferAttribute(a.col, 3));
      g.computeBoundingSphere();
      const m = new THREE2.Mesh(g, v._R.mats.fixed);
      m.castShadow = true;
      return m;
    };
    let turret = null;
    if (type === "mitrailleuse") {
      root2.add(mk([B3([0, 0.07, 0], [0.46, 0.14, 0.46], GUN.dark)]));
      turret = new THREE2.Group();
      turret.position.y = 0.14;
      root2.add(turret);
      const nb = L3 < 3 ? 1 : L3 < 5 ? 2 : 3, bl = 0.95 + 0.06 * L3, parts = [B3([0, 0.13, 0.05], [0.3, 0.24, 0.55], GUN.color), B3([0.2, 0.1, 0.12], [0.14, 0.16, 0.3], GUN.olive)];
      if (L3 >= 2) parts.push(B3([0, 0.17, -0.22], [0.52, 0.28, 0.05], GUN.dark));
      for (let i = 0; i < nb; i++) {
        const x = (i - (nb - 1) / 2) * 0.1;
        parts.push(B3([x, 0.14, -0.3 - bl / 2], [0.05, 0.05, bl], GUN.steel), B3([x, 0.14, -0.3 - bl], [0.08, 0.08, 0.1], GUN.dark));
        muzzles.push(new THREE2.Vector3(x, 0.14, -0.35 - bl));
      }
      turret.add(mk(parts));
    } else if (type === "roquettes") {
      const t = [1, 2, 3, 4, 4][L3 - 1], parts = [];
      for (const sx of [-1, 1]) {
        parts.push(B3([sx * 0.5, 0.2, -0.1], [0.34 + (t > 2 ? 0.1 : 0), 0.3 + (t > 1 ? 0.12 : 0), 1], GUN.olive));
        for (let i = 0; i < t; i++) {
          const cx = sx * 0.5 + (t > 2 ? (i % 2 - 0.5) * 0.18 : 0), cy = 0.2 + (t > 1 ? i < 2 || t === 2 ? i % 2 ? 0.1 : -0.1 : -0.04 : 0) + (t > 2 && i >= 2 ? 0.14 : 0);
          parts.push(B3([cx, cy, -0.62], [0.1, 0.1, 0.16], GUN.red));
          muzzles.push(new THREE2.Vector3(cx, cy, -0.72));
        }
      }
      root2.add(mk(parts));
    } else if (type === "canon") {
      root2.add(mk([B3([0, 0.06, 0], [0.8, 0.12, 0.8], GUN.dark)]));
      turret = new THREE2.Group();
      turret.position.y = 0.12;
      root2.add(turret);
      const bl = 1.5 + 0.22 * L3, parts = [B3([0, 0.26, 0.05], [0.56, 0.34, 0.66], GUN.color), B3([0, 0.3, -0.34], [0.64, 0.4, 0.06], GUN.dark)];
      const barrel = new THREE2.Group();
      barrel.position.set(0, 0.3, -0.3);
      barrel.rotation.x = 0.12;
      turret.add(barrel);
      barrel.add(mk([B3([0, 0, -bl / 2], [0.2, 0.2, bl], GUN.steel), B3([0, 0, -bl], [0.3, 0.3, 0.26], GUN.dark), B3([0, 0, -bl * 0.3], [0.28, 0.28, 0.2], GUN.color)]));
      muzzles.push(new THREE2.Vector3(0, 0, -bl - 0.2));
      turret.add(mk(parts));
      turret.userData.barrel = barrel;
    } else if (type === "lames") {
      const r = 0.4 + 0.05 * L3;
      for (const sx of [-1, 1]) {
        const arm = mk([B3([sx * (d.width / 2 + 0.04), 0.5, 0], [0.12, 0.1, 0.5], GUN.dark)]);
        root2.add(arm);
        const disc = mk([cylPart(THREE2, [0, 0, 0], r, 0.06, 12, GUN.steel), cylPart(THREE2, [0, 0, 0], r * 0.55, 0.1, 6, GUN.dark), cylPart(THREE2, [0, 0, 0], r * 0.2, 0.14, 6, 14014942), ...[0, 1, 2, 3, 4, 5].map((i) => B3([0, Math.sin(i * 1.047) * r * 1.02, Math.cos(i * 1.047) * r * 1.02], [0.05, 0.12, 0.12], 13028562))]);
        const g = new THREE2.Group();
        g.position.set(sx * (d.width / 2 + 0.22), 0.5, 0);
        g.add(disc);
        root2.add(g);
        spin.push(g);
      }
    } else if (type === "pointes") {
      const n = 5 + L3, parts = [B3([0, 0.36, -0.1], [d.width * 0.92, 0.14, 0.18], GUN.dark)], sl = 0.35 + 0.06 * L3;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (d.width * 0.84 / (n - 1));
        parts.push(B3([x, 0.36, -0.2 - sl / 2], [0.09, 0.09, sl], 13028562), B3([x, 0.36, -0.2 - sl - 0.04], [0.04, 0.04, 0.1], 15264750));
      }
      root2.add(mk(parts));
    }
    return { root: root2, turret, muzzles, spin };
  }
  function createWeapon(ctx2, v, type, opts = {}) {
    const THREE2 = ctx2.THREE, sys = weaponSystem(ctx2), fx2 = createFx(ctx2), S4 = WEAPON_STATS[type];
    if (!S4) throw new Error("Arme inconnue : \xAB " + type + " \xBB. Disponibles : " + WEAPON_TYPES.join(", "));
    const w = {
      type,
      slot: opts.slot || DEFAULT_SLOT[type],
      level: clamp8(opts.level | 0 || 1, 1, 5),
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
        for (const k of Object.keys(S4)) o[k] = Array.isArray(S4[k]) && k !== "cost" ? S4[k][w.level - 1] : S4[k];
        return o;
      },
      upgradeCost() {
        return w.level >= 5 ? null : S4.cost[w.level - 1];
      },
      get passive() {
        return type === "lames" || type === "pointes";
      }
    };
    let lastAimRange = 0, model = null;
    const wp = new THREE2.Vector3(), wd = new THREE2.Vector3(), tq = new THREE2.Quaternion(), muz = new THREE2.Vector3();
    function build() {
      if (model) {
        v.group.remove(model.root);
        model.root.traverse((o) => {
          if (o.isMesh) o.geometry.dispose();
        });
      }
      model = buildModel(THREE2, type, w.level, v);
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
          const th = 0.5 * Math.asin(clamp8(g * lock.d / (vv * vv), 0, 1));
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
      fx2.muzzleFlash(muz, wd, type === "canon" ? 1.8 : type === "roquettes" ? 1.1 : 0.8);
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
        w.aim += clamp8(dd, -6 * dt, 6 * dt);
        model.turret.rotation.y = w.aim;
        if (type === "canon") {
          lastAimRange = c.aimRange || 0;
          if (c.aimPitch !== void 0) model.turret.userData.barrel.rotation.x = clamp8(c.aimPitch, 0, 0.7);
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
  var clamp8, WEAPON_TYPES, DEFAULT_SLOT, GUN, WEAPON_STATS, systems;
  var init_weapons = __esm({
    "common/vehicles/weapons.js"() {
      init_fx();
      init_geo();
      clamp8 = (v, a, b) => v < a ? a : v > b ? b : v;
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
      const s = v.state, d = v.dims, rad = Math.max(0.45, d.width * 0.44), n = clamp9(Math.ceil(d.length / (1.6 * rad)), 2, 5), z0 = d.zFront + rad, z1 = d.zBack - rad, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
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
      const vn2 = (sa.vx - sb.vx) * nx + (sa.vz - sb.vz) * nz;
      if (vn2 < 0) {
        const e = (a.P.restitution + b.P.restitution) / 2, j = -(1 + e) * vn2 / (ia + ib);
        sa.vx += j * ia * nx;
        sa.vz += j * ia * nz;
        sb.vx -= j * ib * nx;
        sb.vz -= j * ib * nz;
        const key3 = a.group.id < b.group.id ? a.group.id + ":" + b.group.id : b.group.id + ":" + a.group.id, t = cool.get(key3) || 0;
        if (-vn2 > 1.5 && t <= 0) {
          cool.set(key3, 0.2);
          const px = (ca[bi].x + cb[bj].x) / 2, pz = (ca[bi].z + cb[bj].z) / 2;
          tmp.x = px;
          tmp.y = (sa.y + sb.y) / 2 + 0.6;
          tmp.z = pz;
          nrm.x = nx;
          nrm.y = 0;
          nrm.z = nz;
          a.ram(b, tmp, nrm, -vn2);
          if (ctx2.events) ctx2.events.emit("vehicle:collision", { a, b, relSpeed: -vn2, point: { x: px, y: tmp.y, z: pz } });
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
          const k = 1 - clamp9(d, 0, radius) / radius, imp = maxImpulse * k, nx = dx / (Math.hypot(dx, dz) || 1), nz = dz / (Math.hypot(dx, dz) || 1);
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
  var regs, clamp9;
  var init_collisions = __esm({
    "common/vehicles/collisions.js"() {
      init_weapons();
      regs = /* @__PURE__ */ new WeakMap();
      clamp9 = (v, a, b) => v < a ? a : v > b ? b : v;
    }
  });

  // common/vehicles/damage.js
  function installDamage(R5) {
    const { THREE: THREE2, ctx: ctx2, v, tpl: tpl2, fx: fx2 } = R5;
    const tmpP = new THREE2.Vector3(), tmpN = new THREE2.Vector3(), tmpQ = new THREE2.Quaternion(), tmpC = new THREE2.Vector3(), tmpB = new THREE2.Vector3();
    const sizeK = clamp10(Math.sqrt(tpl2.dims.length / 4.2), 0.7, 1.5), W = tpl2.dims.width;
    const center = new THREE2.Vector3(0, tpl2.dims.height * 0.45, (tpl2.dims.zFront + tpl2.dims.zBack) / 2);
    const partCenters = {};
    if (tpl2.glb) {
      for (const tag of DETACH) if (tpl2.anchors[tag]) partCenters[tag] = new THREE2.Vector3(...tpl2.anchors[tag]);
    }
    for (const tag of DETACH) {
      if (tpl2.glb) break;
      for (const [li, name] of R5.layerNames.entries()) {
        for (const r of tpl2.layers[name].regions.get(tag) || []) {
          const it = R5.deformer.items[li];
          let x = 0, y = 0, z = 0;
          for (let i = r.start; i < r.start + r.count; i++) {
            x += it.rest[i * 3];
            y += it.rest[i * 3 + 1];
            z += it.rest[i * 3 + 2];
          }
          const pc = partCenters[tag] || (partCenters[tag] = new THREE2.Vector3());
          pc.set(x / r.count, y / r.count, z / r.count);
        }
      }
    }
    function setGlass(state) {
      R5.glassState = state;
      const L3 = tpl2.layers.fixed, it = R5.deformer.items[1], c = new THREE2.Color().set(state === "ok" && tpl2.glassHex !== void 0 ? tpl2.glassHex : GLASS_COL[state]).convertSRGBToLinear();
      for (const r of L3.regions.get("glass") || []) {
        const col = R5.meshes.fixed.geometry.attributes.color;
        for (let i = r.start; i < r.start + r.count; i++) {
          const t = i / 3 | 0, h2 = Math.sin(t * 12.9898 + 4.1414) * 43758.5453, f = state === "cracked" ? 0.55 + 0.9 * (h2 - Math.floor(h2)) : 1;
          col.setXYZ(i, Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f));
        }
        col.needsUpdate = true;
      }
    }
    function debrisParts(tag) {
      const d = tpl2.dims, W2 = d.width, paintHex = tpl2.paintable ? v.color : 13620184, B3 = (c, sz, hex3) => boxPart(THREE2, c, sz, hex3, "", "fixed");
      if (tag === "hood") return [B3([0, 0, 0], [W2 * 0.62, 0.05, 0.95], paintHex), B3([0, 0.04, 0], [W2 * 0.3, 0.03, 0.4], 2763825)];
      if (tag.startsWith("door")) return [B3([0, 0, 0], [0.06, 0.62, 1], paintHex), B3([0, 0.26, 0], [0.07, 0.24, 0.8], 989992)];
      if (tag.startsWith("bumper")) return [B3([0, 0, 0], [W2 * 0.8, 0.2, 0.18], 1382170), B3([0, 0.02, 0.05], [W2 * 0.7, 0.08, 0.1], 9278617)];
      return [B3([0, 0, 0], [0.16, 0.12, 0.08], 1382170)];
    }
    function detachGlb(tag, push, power) {
      if (v.parts[tag] === false || !tpl2.anchors[tag]) return false;
      const a2 = assemble(debrisParts(tag), THREE2), geo2 = new THREE2.BufferGeometry();
      geo2.setAttribute("position", new THREE2.BufferAttribute(a2.pos, 3));
      geo2.setAttribute("normal", new THREE2.BufferAttribute(a2.nor, 3));
      geo2.setAttribute("color", new THREE2.BufferAttribute(a2.col, 3));
      geo2.computeBoundingSphere();
      const g = new THREE2.Group(), m = new THREE2.Mesh(geo2, R5.mats.fixed);
      m.castShadow = true;
      g.add(m);
      const a = tpl2.anchors[tag];
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(a[0], a[1], a[2])));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      if (tag.endsWith("_l")) g.rotateY(Math.PI);
      ctx2.scene.add(g);
      tmpB.set(a[0], a[1], a[2]).sub(center).normalize().applyQuaternion(v.group.getWorldQuaternion(tmpQ));
      const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
      R5.bits.push({ obj: g, geos: [geo2], vel: new THREE2.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE2.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
      trimBits();
      v.parts[tag] = false;
      return true;
    }
    function detach(tag, push, power) {
      if (tpl2.glb) return detachGlb(tag, push, power);
      const parts = [];
      for (const [li, name] of R5.layerNames.entries()) {
        const meshes = R5.meshes[name], it = R5.deformer.items[li];
        for (const r of tpl2.layers[name].regions.get(tag) || []) {
          if (it.dead[r.start]) continue;
          parts.push({ li, name, r, it });
        }
      }
      if (!parts.length) return false;
      const g = new THREE2.Group();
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
      const geos = [];
      for (const { name, r, it } of parts) {
        const geo2 = new THREE2.BufferGeometry(), P3 = new Float32Array(r.count * 3), N2 = new Float32Array(r.count * 3);
        for (let i = 0; i < r.count; i++) {
          P3[i * 3] = it.pos[(r.start + i) * 3] - cx;
          P3[i * 3 + 1] = it.pos[(r.start + i) * 3 + 1] - cy;
          P3[i * 3 + 2] = it.pos[(r.start + i) * 3 + 2] - cz;
        }
        N2.set(it.nor.subarray(r.start * 3, (r.start + r.count) * 3));
        geo2.setAttribute("position", new THREE2.BufferAttribute(P3, 3));
        geo2.setAttribute("normal", new THREE2.BufferAttribute(N2, 3));
        geo2.setAttribute("color", new THREE2.BufferAttribute(R5.meshes[name].geometry.attributes.color.array.slice(r.start * 3, (r.start + r.count) * 3), 3));
        geo2.computeBoundingSphere();
        geos.push(geo2);
        const m = new THREE2.Mesh(geo2, R5.meshes[name].material);
        m.castShadow = name === "paint";
        g.add(m);
      }
      for (const { li, r } of parts) R5.deformer.kill(li, r.start, r.count, cx, cy, cz);
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(cx, cy, cz)));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      ctx2.scene.add(g);
      tmpB.set(cx, cy, cz).sub(center).normalize().applyQuaternion(g.quaternion);
      const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
      R5.bits.push({ obj: g, geos, vel: new THREE2.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE2.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
      trimBits();
      v.parts[tag] = false;
      return true;
    }
    function trimBits() {
      while (R5.bits.length > 12) freeBit(R5.bits.shift());
    }
    function freeBit(b) {
      ctx2.scene.remove(b.obj);
      if (b.geos) for (const g of b.geos) g.dispose();
    }
    function loseWheel(i, push) {
      const w = R5.wheels[i];
      if (!w || w.lost) return false;
      w.lost = true;
      w.pivot.visible = false;
      v.wheelsLost++;
      {
        const sg = R5.sag;
        sg.tr += (w.x < 0 ? 1 : -1) * 0.06;
        sg.tp += w.front ? -0.045 : 0.035;
        sg.ty -= 0.07;
      }
      const g = new THREE2.Group(), m = new THREE2.Mesh(w.mesh.geometry, w.mesh.material);
      g.add(m);
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(w.x, w.r, w.z)));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      ctx2.scene.add(g);
      const s = v.state, side = w.x < 0 ? -1 : 1;
      tmpB.set(side, 0, 0).applyQuaternion(g.quaternion);
      R5.bits.push({ obj: g, geos: null, vel: new THREE2.Vector3(s.vx * 0.9 + tmpB.x * (push || 3), 4 + Math.random() * 4, s.vz * 0.9 + tmpB.z * (push || 3)), spin: new THREE2.Vector3(side * 14, (Math.random() - 0.5) * 4, 0), age: 0, still: false });
      trimBits();
      return true;
    }
    function startFire(base) {
      const size = base * clamp10(tpl2.dims.height / 1.2, 1, 1.35);
      if (R5.flame) {
        R5.flame.setSize(size);
        return;
      }
      R5.flame = fx2.flame(R5.hoodAnchor, null, size, { extent: R5.hoodExtent });
    }
    function setBurn(level) {
      if (R5.burn === level) return;
      R5.burn = level;
      R5.meshes.paint.material = R5.mats.paint(v.color, level);
      if (tpl2.glb) {
        const col = R5.meshes.fixed.geometry.attributes.color, src = tpl2.layers.fixed.col, k = level === 0 ? 1 : level === 1 ? 0.6 : 0.28, glass = tpl2.layers.fixed.regions.get("glass") || [];
        const isGlass = (i) => glass.some((r) => i >= r.start && i < r.start + r.count);
        for (let i = 0; i < src.length / 3; i++) if (!isGlass(i)) col.setXYZ(i, src[i * 3] * k, src[i * 3 + 1] * k, src[i * 3 + 2] * k);
        col.needsUpdate = true;
      }
    }
    function lampsOff() {
      R5.lampsForced = true;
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
      const depth = clamp10((0.03 + impulse * 7e-3) * sizeK, 0.04, R5.maxDepth), radius = clamp10((0.42 + impulse * 0.016) * sizeK, 0.45, 1.1);
      if (impulse < 4.5 && !info.force) {
      } else if (!v.destroyed || info.force) R5.deformer.push(tmpP.x, tmpP.y, tmpP.z, tmpN.x, tmpN.y, tmpN.z, radius, depth);
      v.dent = R5.deformer.total;
      const wp = v.group.localToWorld(tmpC.copy(tmpP));
      const crash = { vehicle: v, impulse, point: wp.clone() };
      if (impulse >= 2.5 && R5.crashCd <= 0) {
        R5.crashCd = 0.12;
        fx2.sparks(wp, { x: info.normal ? info.normal.x : 0, y: 0, z: info.normal ? info.normal.z : 0 }, Math.min(26, 4 + Math.floor(impulse * 0.8)));
        if (impulse > 10) fx2.debris(wp, [v.color, 1382170, 10134944], Math.min(14, Math.floor(impulse * 0.5)), { style: v.style === "voxel" ? "cubes" : "shards", speed: 4 + impulse * 0.2, size: 0.8 });
        ctx2.events.emit("vehicle:crash", crash);
      }
      if (impulse > 8) for (const tag of DETACH) {
        const pc = partCenters[tag];
        if (!pc || v.parts[tag] === false) continue;
        if (pc.distanceTo(tmpP) < radius * 1.5 + 0.4 && Math.random() < clamp10((impulse - 7) * 0.05, 0, 0.7)) detach(tag, 2 + impulse * 0.15);
      }
      if (impulse > 9 && R5.glassState === "ok" && Math.random() < 0.7) setGlass("cracked");
      if (impulse > 22) for (let i = 0; i < R5.wheels.length; i++) {
        const w = R5.wheels[i];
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
          if (v.hp <= 0) v.explode(info.power);
        }
      }
    };
    function refreshHealth() {
      const ratio = v.hp / v.maxHp;
      v.perfK = (ratio >= 0.35 ? 1 : 0.72 + ratio / 0.35 * 0.28) * Math.pow(0.88, v.wheelsLost);
      if (v.destroyed) return;
      if (ratio < 0.4) startFire(1.15 + (0.4 - ratio) * 3.2);
      else if (R5.flame) {
        R5.flame.stop();
        R5.flame = null;
      }
    }
    R5.refreshHealth = refreshHealth;
    v.hurt = function hurt(hp, info = {}) {
      if (v.invulnerable || v.destroyed || hp <= 0) return 0;
      const loss = hp * v.damageScale, before = v.hp;
      v.hp = Math.max(0, v.hp - loss);
      if (info.point) v.damage({ point: info.point, normal: info.normal, impulse: clamp10(4.5 + hp * 0.12, 4.5, 14), hp: false });
      refreshHealth();
      if (ctx2.events) ctx2.events.emit("vehicle:hurt", { vehicle: v, amount: before - v.hp, source: info.source, weapon: info.weapon });
      if (v.hp <= 0) v.explode();
      return before - v.hp;
    };
    v.explode = function explode(power = 1) {
      if (v.destroyed) return;
      v.destroyed = true;
      v.hp = 0;
      v.perfK = 0.4;
      v.group.updateMatrixWorld(true);
      const wp = v.group.localToWorld(tmpC.copy(center)).clone();
      fx2.explosion(wp, clamp10(power * (0.8 + tpl2.dims.length / 9), 0.8, 2.2), { style: v.style === "voxel" ? "cubes" : "normal" });
      fx2.debris(wp, [v.color, 1382170, 10134944, 16437836], 18, { style: v.style === "voxel" ? "cubes" : "shards", speed: 9, size: 1.1 });
      for (const tag of ["hood", "door_l", "door_r", "mirror_l", "mirror_r"]) if (Math.random() < 0.85) detach(tag, 6, 1.4);
      if (Math.random() < 0.6) detach("bumper_f", 5);
      if (Math.random() < 0.5) detach("bumper_r", 5);
      const n = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) loseWheel(Math.random() * R5.wheels.length | 0, 5);
      R5.deformer.push(0, tpl2.dims.height * 0.7, tpl2.dims.zFront + 0.6, 0, -0.3, 1, 1.1, R5.maxDepth * 0.8);
      setGlass("burnt");
      setBurn(2);
      lampsOff();
      startFire(2.1);
      R5.wreckT = 0;
      v.state.vy = Math.max(v.state.vy, 4.5);
      v.state.onGround = false;
      v.state.vx *= 0.6;
      v.state.vz *= 0.6;
      v.state.flying = false;
      vehicleCollisions(ctx2).splash(wp.x, wp.y, wp.z, 7 * clamp10(power, 0.8, 2), 24 * clamp10(power, 0.8, 2), v);
      ctx2.events.emit("vehicle:destroyed", { vehicle: v });
    };
    v.repair = function repair(amount = v.maxHp) {
      const before = v.hp;
      v.hp = Math.min(v.maxHp, v.hp + amount);
      if (v.hp >= v.maxHp * 0.999 && (before < v.maxHp || v.dent > 0 || v.destroyed)) fullReset();
      else if (v.hp > before) {
        R5.deformer.relax(clamp10((v.hp - before) / Math.max(1, v.maxHp - before), 0, 1) * 0.9);
        v.dent = R5.deformer.total;
        refreshHealth();
      }
    };
    function fullReset() {
      for (const it of R5.deformer.items) {
        it.dead.fill(0);
      }
      R5.deformer.relax(1);
      for (const b of R5.bits) freeBit(b);
      R5.bits.length = 0;
      for (const w of R5.wheels) {
        w.lost = false;
        w.pivot.visible = true;
      }
      Object.assign(R5.sag, { tp: 0, tr: 0, ty: 0 });
      v.wheelsLost = 0;
      v.pull = 0;
      v.destroyed = false;
      v.perfK = 1;
      v.dent = 0;
      R5.lampsForced = false;
      R5.exploded = false;
      for (const tag of DETACH) v.parts[tag] = true;
      setGlass("ok");
      setBurn(0);
      if (R5.flame) {
        R5.flame.stop();
        R5.flame = null;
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
        for (const w of R5.wheels) if (w.lost) {
          w.lost = false;
          w.pivot.visible = true;
          v.wheelsLost = Math.max(0, v.wheelsLost - 1);
          done.push("roue");
        }
        v.pull = 0;
        Object.assign(R5.sag, { tp: 0, tr: 0, ty: 0 });
        refreshHealth();
      } else if (what === "parts") {
        for (const tag of DETACH) if (v.parts[tag] === false) {
          if (!tpl2.glb) for (const [li, name] of R5.layerNames.entries()) for (const r of tpl2.layers[name].regions.get(tag) || []) R5.deformer.revive(li, r.start, r.count);
          v.parts[tag] = true;
          done.push(tag);
        }
      } else if (what === "glass") {
        if (R5.glassState !== "ok") {
          setGlass("ok");
          done.push("vitres");
        }
      } else if (what === "paint") {
        R5.deformer.cleanPaint();
        done.push("peinture");
      } else if (what === "dents") {
        R5.deformer.relax(1);
        v.dent = 0;
        done.push("t\xF4le");
      } else if (what === "fire") {
        if (R5.flame) {
          R5.flame.stop();
          R5.flame = null;
        }
        R5.burnT = 0;
        setBurn(0);
        done.push("feu");
      }
      return done;
    };
    v.condition = function condition() {
      return { hp: v.hp, maxHp: v.maxHp, hp01: v.hp / v.maxHp, dent: v.dent, wheelsLost: v.wheelsLost, partsLost: DETACH.filter((t) => v.parts[t] === false), glass: R5.glassState, burning: !!R5.flame, burn: R5.burn, destroyed: v.destroyed };
    };
    v.repairCost = function repairCost2(prices) {
      const p = { hp: 2, wheel: 80, part: 40, glass: 30, dent: 60, ...prices || {} }, c = v.condition();
      return Math.round((v.maxHp - v.hp) * p.hp + c.wheelsLost * p.wheel + c.partsLost.length * p.part + (c.glass !== "ok" ? p.glass : 0) + Math.min(1, c.dent / 0.4) * p.dent);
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
    R5.sparkT = 0;
    R5.updateDamage = function(dt) {
      R5.crashCd -= dt;
      if (!v.destroyed && v.hp / v.maxHp < 0.3 && Math.abs(v.state.speed) > 6 && v.state.onGround) {
        R5.sparkT -= dt;
        if (R5.sparkT <= 0) {
          R5.sparkT = 0.25 + Math.random() * 0.35;
          v.group.updateMatrixWorld(true);
          const w = v.group.localToWorld(tmpC.set((Math.random() - 0.5) * W * 0.8, 0.15, tpl2.dims.zBack - 0.4));
          fx2.sparks(w, { x: -Math.sin(v.state.yaw) * -0.3, y: 0, z: -Math.cos(v.state.yaw) * -0.3 }, 5);
        }
      }
      const G4 = v.world && v.world.groundAt ? v.world.groundAt : fx2.ground;
      for (let i = R5.bits.length - 1; i >= 0; i--) {
        const b = R5.bits[i];
        b.age += dt;
        if (b.age > 14) {
          freeBit(b);
          R5.bits.splice(i, 1);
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
      if (R5.flame) {
        if (v.destroyed) {
          R5.wreckT += dt;
          if (R5.wreckT > 16) {
            R5.flame.stop();
            R5.flame = null;
          } else startFire(2.1 * (1 - R5.wreckT / 18));
        } else if (v.hp / v.maxHp < 0.4) {
          R5.burnT += dt;
          setBurn(R5.burnT > 25 ? 2 : R5.burnT > 8 ? 1 : R5.burn);
        }
      }
    };
    v.dispose = function dispose() {
      if (R5.disposed) return;
      R5.disposed = true;
      for (const t of Object.keys(v.weapons || {})) v.unmountWeapon(t);
      vehicleCollisions(ctx2).remove(v);
      if (R5.flame) R5.flame.stop();
      for (const b of R5.bits) freeBit(b);
      R5.bits.length = 0;
      v.group.parent && v.group.parent.remove(v.group);
      for (const name of R5.layerNames) R5.meshes[name].geometry.dispose();
      for (const p of R5.pieceGeos) p.dispose();
    };
    R5.setGlass = setGlass;
    R5.setBurn = setBurn;
  }
  var clamp10, GLASS_COL, DETACH;
  var init_damage = __esm({
    "common/vehicles/damage.js"() {
      init_geo();
      init_collisions();
      clamp10 = (v, a, b) => v < a ? a : v > b ? b : v;
      GLASS_COL = { ok: 989992, cracked: 11122884, burnt: 460551 };
      DETACH = ["hood", "door_l", "door_r", "bumper_f", "bumper_r", "mirror_l", "mirror_r"];
    }
  });

  // common/vehicles/interior.js
  function toGeo(THREE2, parts) {
    const a = assemble(parts, THREE2), g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE2.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE2.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  function liningGeo(THREE2, tpl2, meshes) {
    if (tpl2.paintable) return meshes.paint.geometry;
    const src = meshes.fixed.geometry, g = new THREE2.BufferGeometry(), glass = tpl2.layers.fixed.regions.get("glass") || [], idx = [];
    g.setAttribute("position", src.attributes.position);
    g.setAttribute("normal", src.attributes.normal);
    for (let i = 0; i < src.attributes.position.count; i++) if (!glass.some((r) => i >= r.start && i < r.start + r.count)) idx.push(i);
    g.setIndex(idx);
    g.boundingSphere = src.boundingSphere;
    return g;
  }
  function buildInterior(THREE2, tpl2, style, meshes) {
    const I = tpl2.interior, w = tpl2.spec.w, [ex, ey, ez] = I.eye, B3 = (c, s, hex3, rot) => boxPart(THREE2, c, s, hex3, "", "fixed", rot);
    const GLB = !!tpl2.glb, parts = [], sideX = Math.abs(ex) < 0.05 ? 0.5 : -ex;
    const cabW = I.cabW, dashW = I.hasCabin ? cabW * 0.96 : Math.min(w * 0.8, 1.6);
    const dashZ = I.hasCabin ? I.zmin + 0.3 : ez - 0.95, dashY = I.hasCabin ? I.belt + 0.1 - 0.05 : ey - 0.5;
    if (!GLB) {
      parts.push(B3([0, dashY, dashZ], [dashW, 0.16, 0.45], DASH), B3([0, dashY + 0.09, dashZ + 0.08], [dashW * 0.96, 0.04, 0.26], DASH2), B3([ex, dashY + 0.13, dashZ + 0.05], [0.5, 0.06, 0.26], MIRROR), B3([ex, dashY + 0.05, dashZ + 0.24], [0.46, 0.14, 0.04], DASH2));
      parts.push(B3([0, dashY - 0.12, dashZ + 0.35], [0.28, 0.35, 0.3], DASH2));
      for (const sx of [ex, sideX]) {
        parts.push(B3([sx, ey - 0.64, ez + 0.4], [0.5, 0.16, 0.55], SEAT), B3([sx, ey - 0.3, Math.min(ez + 0.72, I.hasCabin ? I.zmax - 0.14 : 9)], [0.48, 0.66, 0.13], SEAT), B3([sx, ey + 0.1, Math.min(ez + 0.76, I.hasCabin ? I.zmax - 0.2 : 9)], [0.22, 0.17, 0.1], SEAT2));
      }
      if (I.hasCabin && I.zmax - ez > 1.6) {
        const bz = ez + 1.15;
        parts.push(B3([0, ey - 0.64, bz], [cabW * 0.82, 0.16, 0.55], SEAT), B3([0, ey - 0.3, bz + 0.32], [cabW * 0.82, 0.66, 0.13], SEAT));
      }
    }
    if (GLB && I.hasCabin) {
      const floorY = I.belt - 0.55, front = I.zmin - 0.25, back = Math.max(front + 0.3, Math.min(I.zmin + 0.34, ez - 0.55));
      parts.push(
        B3([0, I.belt - 0.14, (front + back) / 2], [cabW * 0.98, 0.18, back - front], DASH),
        // tableau de bord (passe sous le capot)
        B3([0, (floorY + I.belt - 0.2) / 2, front + 0.04], [cabW * 0.98, I.belt - 0.2 - floorY, 0.08], DASH2),
        // tablier
        B3([0, floorY, (front + I.zmax) / 2], [cabW * 0.98, 0.04, I.zmax - front], SEAT)
      );
    }
    let mirrorPos;
    if (I.hasCabin) {
      const x = cabW / 2 - 0.045, dy = I.top - I.belt, dz = I.roofZ0 - I.zmin, L3 = Math.hypot(dy, dz), ang = -Math.atan2(dy, dz);
      if (!GLB) for (const s of [-1, 1]) parts.push(B3([s * x, (I.belt + I.top) / 2, (I.zmin + I.roofZ0) / 2], [0.07, 0.07, L3], PILLAR, [ang, 0, 0]));
      if (!GLB) parts.push(B3([0, I.top - 0.06, I.roofZ0 - 0.03], [cabW - 0.02, 0.17, 0.2], PILLAR));
      if (!GLB) parts.push(B3([0, I.top - 0.102, (I.roofZ0 - 0.12 + I.zmax - 0.1) / 2], [cabW - 0.04, 0.024, I.zmax - I.roofZ0 - 0.1 + 0.12], SEAT2));
      mirrorPos = GLB ? [0, I.top - 0.14, I.roofZ0 - 0.15] : [0, I.top - 0.2, I.roofZ0 + 0.16];
    } else mirrorPos = [0, ey + 0.3, ez - 0.7];
    parts.push(B3([mirrorPos[0], mirrorPos[1] + 0.085, mirrorPos[2] - 0.02], [0.03, 0.12, 0.03], MIRROR), B3(mirrorPos, [0.3, 0.085, 0.04], MIRROR), B3([mirrorPos[0], mirrorPos[1], mirrorPos[2] + 0.022], [0.27, 0.06, 8e-3], MIRRORFACE));
    const geo2 = toGeo(THREE2, parts);
    const mat = new THREE2.MeshLambertMaterial({ vertexColors: true });
    const group = new THREE2.Group();
    group.name = "interior";
    group.visible = false;
    const mesh = new THREE2.Mesh(geo2, mat);
    group.add(mesh);
    const shell = GLB ? liningGeo(THREE2, tpl2, meshes) : null, lining = shell ? new THREE2.MeshLambertMaterial({ color: 3816773, side: THREE2.BackSide }) : null;
    if (lining) group.add(new THREE2.Mesh(shell, lining));
    const wheelTilt = new THREE2.Group();
    wheelTilt.position.set(ex, ey - (GLB ? 0.36 : 0.4), ez - (GLB ? 0.45 : 0.55));
    wheelTilt.rotation.x = -0.5;
    group.add(wheelTilt);
    const wheelSpin = new THREE2.Group();
    wheelTilt.add(wheelSpin);
    const rim = [], rimHex = GLB ? 4869977 : WHEEL;
    if (style === "voxel") for (const [c, s] of [[[0, 0.17, 0], [0.38, 0.045, 0.05]], [[0, -0.17, 0], [0.38, 0.045, 0.05]], [[0.17, 0, 0], [0.045, 0.38, 0.05]], [[-0.17, 0, 0], [0.045, 0.38, 0.05]]]) rim.push(boxPart(THREE2, c, s, rimHex, "", "fixed"));
    else {
      const t = new THREE2.TorusGeometry(0.17, 0.02, 6, 16).toNonIndexed();
      rim.push({ pos: Float32Array.from(t.attributes.position.array), nor: Float32Array.from(t.attributes.normal.array), hex: rimHex, tag: "", layer: "fixed" });
    }
    rim.push(boxPart(THREE2, [0, 0, 0], [0.09, 0.09, 0.05], CHROME, "", "fixed"), boxPart(THREE2, [0, 0, 0], [0.34, 0.03, 0.03], rimHex, "", "fixed"), boxPart(THREE2, [0, -0.08, 0], [0.03, 0.15, 0.03], rimHex, "", "fixed"));
    const wheelMesh = new THREE2.Mesh(toGeo(THREE2, rim), mat);
    wheelSpin.add(wheelMesh);
    const hook = new THREE2.Group();
    hook.position.set(mirrorPos[0], mirrorPos[1] - 0.05, mirrorPos[2] + 0.03);
    group.add(hook);
    const eyeAnchor = new THREE2.Group();
    eyeAnchor.position.set(ex, ey, ez);
    group.add(eyeAnchor);
    const sw = { ax: 0, az: 0, vx: 0, vz: 0, held: null };
    const I2 = {
      group,
      eye: new THREE2.Vector3(ex, ey, ez),
      eyeAnchor,
      hook,
      mirror: new THREE2.Vector3(...mirrorPos),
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
      /** aLat : accélération latérale (m/s², + = vers la droite) ; aFwd : accélération avant (m/s²) ; steer −1..1. */
      update(dt, aLat, aFwd, steer) {
        if (!group.visible) return;
        wheelSpin.rotation.z += (-steer * 1.6 - wheelSpin.rotation.z) * Math.min(1, dt * 14);
        const tz = Math.max(-0.6, Math.min(0.6, -aLat * 0.035)), tx = Math.max(-0.6, Math.min(0.6, -aFwd * 0.028));
        sw.vz += ((tz - sw.az) * 110 - sw.vz * 3.2) * dt;
        sw.az += sw.vz * dt;
        sw.vx += ((tx - sw.ax) * 110 - sw.vx * 3.2) * dt;
        sw.ax += sw.vx * dt;
        hook.rotation.z = sw.az;
        hook.rotation.x = sw.ax;
      },
      dispose() {
        geo2.dispose();
        wheelMesh.geometry.dispose();
        mat.dispose();
        if (lining) {
          lining.dispose();
          if (!tpl2.paintable) shell.dispose();
        }
      }
    };
    return I2;
  }
  function makeFir(ctx2) {
    const THREE2 = ctx2.THREE, c = new THREE2.Color(), pos = [], col = [];
    const tri = (a, b, d, hex3) => {
      c.set(hex3).convertSRGBToLinear();
      for (const p of [a, b, d]) {
        pos.push(p[0], p[1], p[2]);
        col.push(c.r, c.g, c.b);
      }
    };
    const quad = (x0, y0, x1, y1, hex3) => {
      tri([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], hex3);
      tri([x0, y0, 0], [x1, y1, 0], [x0, y1, 0], hex3);
    };
    quad(-15e-4, -0.095, 15e-4, 0, 1447963);
    tri([0, -0.1, 0], [-0.03, -0.135, 0], [0.03, -0.135, 0], 3119685);
    tri([0, -0.12, 0], [-0.042, -0.162, 0], [0.042, -0.162, 0], 3516493);
    tri([0, -0.145, 0], [-0.055, -0.195, 0], [0.055, -0.195, 0], 2787902);
    quad(-8e-3, -0.195, 8e-3, -0.215, 7029795);
    const g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE2.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE2.Mesh(g, new THREE2.MeshLambertMaterial({ vertexColors: true, side: THREE2.DoubleSide }));
    const o = new THREE2.Group();
    o.name = "sapin";
    o.add(m);
    o.userData.height = 0.215;
    o.rotation.y = 0.35;
    return o;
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
  function shadowGeometry(THREE2, layers) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], all = [layers.paint.pos, layers.fixed.pos];
    for (const P3 of all) for (let i = 0; i < P3.length; i++) {
      const k = i % 3;
      lo[k] = Math.min(lo[k], P3[i]);
      hi[k] = Math.max(hi[k], P3[i]);
    }
    const mid = lo[1] + (hi[1] - lo[1]) * 0.55, a = [1e9, 1e9], c = [-1e9, -1e9];
    for (const P3 of all) for (let i = 0; i < P3.length; i += 3) if (P3[i + 1] > mid + 0.1) {
      a[0] = Math.min(a[0], P3[i]);
      c[0] = Math.max(c[0], P3[i]);
      a[1] = Math.min(a[1], P3[i + 2]);
      c[1] = Math.max(c[1], P3[i + 2]);
    }
    const box3 = (x0, x1, y0, y1, z0, z1) => new THREE2.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed().attributes.position.array;
    const low = box3(lo[0] * 0.9, hi[0] * 0.9, lo[1], mid, lo[2] * 0.97, hi[2] * 0.97), up = c[0] > a[0] ? box3(a[0], c[0], mid, hi[1], a[1], c[1]) : [];
    const pos = new Float32Array(low.length + up.length);
    pos.set(low);
    pos.set(up, low.length);
    const g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    return g;
  }
  function createVehicle(ctx2, spec = {}) {
    const THREE2 = ctx2.THREE, model = spec.model || "sedan", tier = spec.tier | 0, rs = resolveSpec(model, tier);
    const style = spec.style || (ORIGINALS[model] ? "voxel" : "lowpoly");
    if (style === "lowpoly" && spec.source !== "code" && GLB_ENTRIES[model] && !hasGlb(THREE2, model)) requestGlb(ctx2, model);
    const tpl2 = getTemplate(THREE2, model, style, spec.detail || "normal", spec.source || "auto", tier), mats2 = sharedMaterials(THREE2, style), fx2 = spec.fx || createFx(ctx2);
    const hex3 = spec.color != null ? spec.color : rs.color ?? 13421772;
    const stats = { ...rs.stats || { engine: 3, protection: 3, life: 3 } };
    const R5 = { ctx: ctx2, THREE: THREE2, tpl: tpl2, fx: fx2, mats: mats2, style, layerNames: ["paint", "fixed", "lamp"], meshes: {}, wheels: [], pieces: [], pieceGeos: [], bits: [], burn: 0, burnT: 0, crashCd: 0, glassState: "ok", lampCol: {}, lampsForced: false, flame: null, disposed: false, now: 0, turret: 0, interior: null };
    const group = new THREE2.Group();
    group.name = "vehicle:" + model;
    group.rotation.order = "YXZ";
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const name of R5.layerNames) {
      const L3 = tpl2.layers[name], g = new THREE2.BufferGeometry();
      g.setAttribute("position", new THREE2.BufferAttribute(L3.pos.slice(), 3));
      g.setAttribute("normal", new THREE2.BufferAttribute(L3.nor.slice(), 3));
      g.setAttribute("color", new THREE2.BufferAttribute(name === "paint" ? new Float32Array(L3.count * 3).fill(1) : L3.col.slice(), 3));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 0.6;
      const m = new THREE2.Mesh(g, name === "paint" ? mats2.paint(hex3, 0) : mats2[name]);
      m.castShadow = name === "paint";
      group.add(m);
      R5.meshes[name] = m;
      for (let i = 0; i < L3.pos.length; i += 3) for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], L3.pos[i + k]);
        hi[k] = Math.max(hi[k], L3.pos[i + k]);
      }
    }
    if ((rs.kind || "car") === "car" && tpl2.wheels.length >= 4 && spec.shadowProxy !== false) {
      const g = shadowGeometry(THREE2, tpl2.layers), m = new THREE2.Mesh(g, mats2.shadow);
      m.name = "shadow-proxy";
      m.castShadow = true;
      m.raycast = () => {
      };
      group.add(m);
      R5.shadow = m;
      R5.pieceGeos.push(g);
      R5.meshes.paint.castShadow = false;
    }
    R5.maxDepth = clamp11(tpl2.dims.width * 0.12, 0.1, 0.24);
    R5.deformer = createDeformer(R5.layerNames.map((n) => R5.meshes[n]), { scuff: tpl2.glb && !tpl2.paintable ? [0, 1] : [0], glass: tpl2.layers.fixed.regions.get("glass") || [], maxDepth: R5.maxDepth, lo: lo.map((x) => x - 0.03), hi: hi.map((x) => x + 0.03) });
    const ww = rs.wheelW ?? (style === "voxel" ? 0.34 : 0.3);
    tpl2.wheels.forEach(([x, z, front, r], wi) => {
      const pivot = new THREE2.Group();
      pivot.position.set(x, tpl2.wheelY ? tpl2.wheelY[wi] : r, z);
      const mesh = new THREE2.Mesh(tpl2.wheelGeos ? tpl2.wheelGeos[wi] : wheelGeometry(THREE2, r, ww, style), mats2.wheel);
      pivot.add(mesh);
      group.add(pivot);
      R5.wheels.push({ x, z, r, front: !!front, pivot, mesh, lost: false });
    });
    for (const p of rs.pieces || []) {
      const g = pieceGeometry(THREE2, p), pivot = new THREE2.Group();
      pivot.position.set(...p.pivot);
      pivot.add(new THREE2.Mesh(g, mats2.fixed));
      group.add(pivot);
      let disc = null;
      if (p.disc) {
        const dg = new THREE2.CircleGeometry(p.disc, 24);
        if (p.spin === "y") dg.rotateX(-Math.PI / 2);
        else dg.rotateY(Math.PI / 2);
        disc = new THREE2.Mesh(dg, mats2.disc);
        disc.visible = false;
        disc.renderOrder = 4;
        pivot.add(disc);
        R5.pieceGeos.push(dg);
      }
      R5.pieces.push({ name: p.name, spin: p.spin, pivot, disc });
      R5.pieceGeos.push(g);
    }
    R5.hoodAnchor = new THREE2.Group();
    R5.hoodAnchor.position.set(...tpl2.hoodAnchor);
    group.add(R5.hoodAnchor);
    R5.hoodExtent = tpl2.hoodExtent;
    const lampMesh = R5.meshes.lamp, lampRegions = tpl2.layers.lamp.regions, cc = new THREE2.Color();
    function setLamp(tag, h2) {
      if (R5.lampCol[tag] === h2) return;
      R5.lampCol[tag] = h2;
      const col = lampMesh.geometry.attributes.color;
      cc.set(h2).convertSRGBToLinear();
      for (const r of lampRegions.get(tag) || []) for (let i = r.start; i < r.start + r.count; i++) col.setXYZ(i, cc.r, cc.g, cc.b);
      col.needsUpdate = true;
    }
    const halo = (h2, size, x, y, z) => {
      let m = mats2.halo.get(h2);
      if (!m) mats2.halo.set(h2, m = new THREE2.SpriteMaterial({ map: fx2.halo, color: color(h2), blending: THREE2.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      const sp = new THREE2.Sprite(m);
      sp.scale.set(size, size, 1);
      sp.position.set(x, y, z);
      sp.visible = false;
      group.add(sp);
      return sp;
    };
    const Lp = tpl2.lamps, wantHalos = !!spec.halos, top = tpl2.dims.height;
    R5.halos = { head: [], tail: [], rev: [], sirenA: null, sirenB: null };
    if (wantHalos) for (const s of rs.bike ? [0] : [-1, 1]) {
      R5.halos.head.push(halo(16773824, 1.5, s * Lp.lx, Lp.ly, Lp.hz - 0.12));
      R5.halos.tail.push(halo(16722458, 0.9, s * Lp.lx, Lp.ly + 0.02, Lp.tz + 0.1));
      R5.halos.rev.push(halo(16777215, 0.7, s * Lp.lx * 0.7, Lp.ly - 0.2, Lp.tz + 0.1));
    }
    if (rs.siren || spec.siren) {
      const zc = tpl2.interior.roofZ0 !== void 0 ? (tpl2.interior.roofZ0 + tpl2.interior.roofZ1) / 2 : (tpl2.dims.zFront + tpl2.dims.zBack) / 2;
      R5.halos.sirenA = halo(16724016, 1.8, -0.3, top + 0.12, zc);
      R5.halos.sirenB = halo(3824383, 1.8, 0.3, top + 0.12, zc);
    }
    const P3 = resolvePreset(spec.physics || "arcade", rs.handling, stats);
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
      P: P3,
      dims: tpl2.dims,
      wheelsInfo: R5.wheels,
      state: initState({}),
      world: spec.world || null,
      maxHp: spec.hp ?? Math.round((20 + 40 * stats.life) * (P3.hpMul || 1) * (spec.durability ?? 1)),
      hp: 0,
      destroyed: false,
      invulnerable: false,
      damageScale: 1,
      _sx: 1e9,
      _sz: 1e9,
      _sn: 99,
      headlights: false,
      siren: false,
      wheelsLost: 0,
      pull: 0,
      perfK: 1,
      dent: 0,
      gx: 0,
      gz: 0,
      view: "exterior",
      parts: { hood: true, door_l: true, door_r: true, bumper_f: true, bumper_r: true, mirror_l: true, mirror_r: true },
      triangles: tpl2.triangles,
      mass: P3.mass,
      contactDamage: 1,
      source: tpl2.glb ? "glb" : "code",
      paintable: tpl2.glb ? tpl2.paintable : true
    };
    v.hp = v.maxHp;
    R5.v = v;
    installDamage(R5);
    R5.refreshHealth();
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
    R5.nW = 0;
    v.weapons = {};
    v.contactMul = { front: 1, side: 1, rear: 1 };
    v.mountWeapon = (type, o) => {
      if (v.weapons[type]) v.unmountWeapon(type);
      const w = createWeapon(ctx2, v, type, o);
      v.weapons[type] = w;
      R5.nW = Object.keys(v.weapons).length;
      w.applyContact();
      return w;
    };
    v.unmountWeapon = (type) => {
      const w = v.weapons[type];
      if (!w) return false;
      w.dispose();
      delete v.weapons[type];
      R5.nW = Object.keys(v.weapons).length;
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
    v.setColor = (h2) => {
      v.color = h2;
      R5.meshes.paint.material = mats2.paint(h2, R5.burn);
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
      for (const b of R5.bits) {
        b.obj.position.x -= dx;
        b.obj.position.z -= dz;
      }
    };
    Object.defineProperty(v, "interior", { get() {
      if (!R5.interior) {
        R5.interior = buildInterior(THREE2, tpl2, style, R5.meshes);
        group.add(R5.interior.group);
      }
      return R5.interior;
    } });
    v.setView = (view) => {
      const inside = view === "interior";
      v.view = inside ? "interior" : "exterior";
      v.interior.group.visible = inside;
      fx2.setInteriorView(inside);
      for (const k of ["head", "tail", "rev"]) for (const sp of R5.halos[k]) if (inside) sp.visible = false;
      return v.view;
    };
    v.getInteriorPose = (outPos, outQuat) => {
      group.updateMatrixWorld(true);
      const a = v.interior.eyeAnchor;
      a.getWorldPosition(outPos);
      group.getWorldQuaternion(outQuat);
      return outPos;
    };
    const aq = new THREE2.Quaternion(), dq = new THREE2.Quaternion(), eul = new THREE2.Euler(0, 0, 0, "YXZ"), de = new THREE2.Euler(0, 0, 0, "XYZ");
    const wrap2 = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    R5.air = null;
    R5.sag = { p: 0, r: 0, y: 0, tp: 0, tr: 0, ty: 0 };
    function airAttitude(dt, c) {
      const s = v.state, P4 = v.P;
      if (!R5.air) {
        R5.air = { w: { x: 0, y: 0, z: 0 }, ap: 0, ar: 0, ay: 0 };
        aq.setFromEuler(eul.set(s.pitch, s.yaw, s.roll, "YXZ"));
      }
      const stunt = s.airTime > 0.22 && !v.destroyed, a = R5.air;
      const pin = stunt ? c.pitch !== void 0 ? c.pitch : -(c.throttle || 0) : 0, rin = stunt ? c.roll !== void 0 ? c.roll : c.steer || 0 : 0, yin = stunt ? c.yaw || 0 : 0;
      const k = Math.min(1, dt * (pin || rin || yin ? 6 : 2.2));
      a.w.x += (pin * P4.airPitch - a.w.x) * k;
      a.w.z += (-rin * P4.airRoll - a.w.z) * k;
      a.w.y += (-yin * P4.airYaw - a.w.y) * k;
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
      const s = v.state, a = R5.air;
      R5.air = null;
      eul.setFromQuaternion(aq, "YXZ");
      const pitch = wrap2(eul.x), roll = wrap2(eul.z), upright = Math.cos(pitch) * Math.cos(roll);
      const flips = Math.floor(Math.abs(a.ap) / 6.283 + 0.35), rolls = Math.floor(Math.abs(a.ar) / 6.283 + 0.35), spins = Math.floor(Math.abs(a.ay) / 6.283 + 0.35);
      s.yaw = eul.y;
      const ok = upright > 0.3;
      if (ok) {
        s.pitch = clamp11(pitch, -1.2, 1.2);
        s.roll = clamp11(roll, -1.2, 1.2);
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
    const tp = new THREE2.Vector3();
    let markDist = 0;
    v.step = function step(dt, controls) {
      if (R5.disposed) return v.state;
      const c = controls || {}, s = v.state;
      R5.now += dt;
      pvx = s.vx;
      pvz = s.vz;
      const hit = v.kind === "heli" ? stepHeli(v, dt, c) : stepGround(v, dt, c);
      const hitCopy = hit ? { ...hit } : null;
      const inAir = !s.onGround && !s.flying && v.kind !== "heli" && P3.airSpin && !v.destroyed && !s.dashing;
      group.position.set(s.x, s.y, s.z);
      if (inAir) airAttitude(dt, c);
      else {
        if (R5.air) landAttitude();
        const sg = R5.sag, k = Math.min(1, dt * 5);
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
      for (const w of R5.wheels) {
        if (w.lost) continue;
        w.pivot.visible = !far;
        if (!far) {
          w.mesh.rotation.x = s.wheelAng * ((rs.wheelR || 0.34) / w.r);
          if (w.front && v.kind !== "tank") w.pivot.rotation.y = -s.steer * 0.5;
        }
      }
      const near = cam ? tp.copy(cam.position).sub(group.position).lengthSq() < 15600 : true;
      if (R5.shadow) {
        R5.shadow.castShadow = near && v.view !== "interior";
        for (const n of R5.layerNames) R5.meshes[n].castShadow = false;
      } else R5.meshes.paint.castShadow = near;
      for (const p of R5.pieces) {
        if (p.disc) p.disc.visible = s.rotorSpeed > 16;
        if (p.spin === "y") p.pivot.rotation.y = s.rotor;
        else if (p.spin === "x") p.pivot.rotation.x = s.rotor * 1.2;
        else if (p.spin === "aim") {
          const want = c.aim !== void 0 ? c.aim - s.yaw : 0;
          let d = want - R5.turret;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          R5.turret += clamp11(d, -2.2 * dt, 2.2 * dt);
          p.pivot.rotation.y = R5.turret;
        }
      }
      if (R5.nW) {
        for (const k in v.weapons) v.weapons[k].update(dt, c);
        weaponSystem(ctx2).update(dt);
      }
      updateLamps();
      if (s.onGround && !s.flying && !v.destroyed && v.kind !== "heli" && (s.slip > 4.5 || s.drifting || s.braking && Math.abs(s.speed) > 9)) {
        markDist += Math.abs(s.speed) * dt;
        if (markDist > 0.55) {
          markDist = 0;
          const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
          for (const w of R5.wheels) if (!w.front && !w.lost) fx2.tireMark(s.x + cs * w.x + sn * w.z, s.y, s.z - sn * w.x + cs * w.z, s.yaw, 0.24, 0.75);
          if (!R5.wheels.length && tpl2.rearMarks) for (const [mx, mz] of tpl2.rearMarks) fx2.tireMark(s.x + cs * mx + sn * mz, s.y, s.z - sn * mx + cs * mz, s.yaw, 0.24, 0.75);
        }
      }
      if (R5.deformer.process(2)) v.dent = R5.deformer.total;
      R5.updateDamage(dt);
      if (R5.interior && R5.interior.group.visible) {
        const axw = (s.vx - pvx) / dt, azw = (s.vz - pvz) / dt, fx_ = -Math.sin(s.yaw), fz_ = -Math.cos(s.yaw);
        R5.interior.update(dt, axw * Math.cos(s.yaw) + azw * -Math.sin(s.yaw), axw * fx_ + azw * fz_, s.steer);
      }
      fx2.autoUpdate(dt);
      return s;
    };
    function updateLamps() {
      if (R5.lampsForced || v.destroyed) {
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
        ph = R5.now * 3 % 1 < 0.5 ? 0 : 1;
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
      for (const sp of R5.halos.head) sp.visible = head && !inside;
      for (const sp of R5.halos.tail) {
        sp.visible = tail && !inside;
        const k = v.state.braking ? 1.5 : 0.7;
        sp.scale.set(k, k, 1);
      }
      for (const sp of R5.halos.rev) sp.visible = rev && !inside;
      if (R5.halos.sirenA) {
        R5.halos.sirenA.visible = ph === 0;
        R5.halos.sirenB.visible = ph === 1;
      }
    }
    updateLamps();
    v.place(0, 0, 0, 0);
    if (spec.parent !== false && ctx2.scene) ctx2.scene.add(group);
    if (spec.parent !== false && spec.collide !== false) vehicleCollisions(ctx2).add(v);
    v._R = R5;
    return v;
  }
  var clamp11, LAMP;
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
      clamp11 = (v, a, b) => v < a ? a : v > b ? b : v;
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
    const A = hsl2(a), B3 = hsl2(b);
    if (A.s < 0.18 && B3.s < 0.18) return Math.abs(A.l - B3.l) < 0.25;
    const dh = Math.min(Math.abs(A.h - B3.h), 360 - Math.abs(A.h - B3.h));
    return dh < 35 && Math.abs(A.l - B3.l) < 0.3 && Math.abs(A.s - B3.s) < 0.5;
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

  // common/vehicles/index.js
  var init_vehicles = __esm({
    "common/vehicles/index.js"() {
      init_catalog2();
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
      init_manifest2();
    }
  });

  // games/libre/drive/realism.js
  function createRealism() {
    const r = { ax: 0, pitch: 0, pv: 0, roll: 0, rv: 0, heave: 0, hv: 0, lastSpeed: 0, lastYaw: 0, lastY: 0, lastVy: 0, yawRate: 0, p0: null, ready: false, surface: "road", grip: 1, mud: 0 };
    const clamp16 = (v, a, b) => v < a ? a : v > b ? b : v;
    r.base = (P3) => {
      r.p0 = { latRoad: P3.latRoad, latOff: P3.latOff, maxOff: P3.maxOff, brake: P3.brake };
    };
    r.prepare = (veh, world2, wet) => {
      if (!r.p0) return;
      const s = veh.state, P3 = veh.P;
      const surf = s.onGround ? world2.surface(s.x, s.z) : "road";
      r.surface = surf;
      const road = surf === "road";
      const mud = !road && (surf === "grass" || surf === "dirt") ? wet : 0;
      r.mud = mud;
      const wetGrip = road ? 1 - 0.34 * wet : 1 - 0.3 * mud;
      const comb = Math.min(1, Math.hypot(r.ax / 9, r.yawRate * s.speed / 15));
      const circle = 1 - 0.2 * comb;
      r.grip = wetGrip * circle;
      P3.latRoad = r.p0.latRoad * r.grip;
      P3.latOff = r.p0.latOff * (1 - 0.3 * mud) * circle;
      P3.maxOff = r.p0.maxOff * (1 - 0.14 * mud);
      P3.brake = r.p0.brake * (road ? 1 - 0.28 * wet : 1);
    };
    r.visual = (dt, veh, susp = 0) => {
      const s = veh.state, g = veh.group;
      dt = clamp16(dt, 1 / 240, 1 / 20);
      if (!r.ready) {
        r.lastSpeed = s.speed;
        r.lastYaw = s.yaw;
        r.lastY = s.y;
        r.ready = true;
      }
      const ax = (s.speed - r.lastSpeed) / dt;
      let dyaw = s.yaw - r.lastYaw;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      const yr = dyaw / dt, vy = (s.y - r.lastY) / dt, az = (vy - r.lastVy) / dt;
      r.lastSpeed = s.speed;
      r.lastYaw = s.yaw;
      r.lastY = s.y;
      r.lastVy = vy;
      const f = 1 - Math.exp(-dt * 6);
      r.ax += (clamp16(ax, -30, 30) - r.ax) * f;
      r.yawRate += (clamp16(yr, -4, 4) - r.yawRate) * f;
      const k = 95, c = 12 + 3 * susp;
      const ground = s.onGround;
      const ay = r.yawRate * s.speed;
      const tp = ground ? clamp16(r.ax * 28e-4, -0.055, 0.045) : 0, tr = ground ? clamp16(-ay * 32e-4, -0.075, 0.075) : 0;
      r.pv += ((tp - r.pitch) * k - r.pv * c) * dt;
      r.pitch += r.pv * dt;
      r.rv += ((tr - r.roll) * k - r.rv * c) * dt;
      r.roll += r.rv * dt;
      const forced = ground ? clamp16(-az * 0.012, -0.5, 0.5) : 0;
      r.hv += ((forced - r.heave) * 160 - r.hv * (14 + 4 * susp)) * dt;
      r.heave += r.hv * dt;
      if (s.landed > 1.5) r.hv -= Math.min(2.4, s.landed * 0.18) / (1 + 0.4 * susp);
      r.heave = clamp16(r.heave, -0.16, 0.08);
      g.rotation.x += r.pitch;
      g.rotation.z += r.roll;
      g.position.y += r.heave;
    };
    return r;
  }
  var init_realism = __esm({
    "games/libre/drive/realism.js"() {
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
    let enabled = true, clock2 = 0, mult = 1, prev = null, wasGrounded = null, air = null, lastLand = -1e9, chain = 0;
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
      const fn = surfaceFn(), mode2 = cfg.distance.mode === "auto" ? fn ? "road" : "all" : cfg.distance.mode;
      if (mode2 === "all" || !fn) return true;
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
      let money3 = Math.floor(roadFrac);
      roadFrac -= money3;
      const cap = cfg.distance.capPerMinute;
      if (cap > 0) {
        if (clock2 - capT0 >= 60) {
          capT0 = clock2;
          capSpent = 0;
        }
        money3 = Math.max(0, Math.min(money3, cap - capSpent));
        capSpent += money3;
      }
      emit("distance", { delta: delta2, road: stats.distanceRoad, all: stats.distanceAll, money: money3 });
      pay(money3, "distance", { delta: delta2 });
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
      const L3 = cfg.landing, lean = Math.abs(Math.asin(clamp12(ax.rightY, -1, 1))) * DEG;
      const sp = Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0);
      const ok = lean >= L3.twoWheelsMin && lean <= L3.twoWheelsMax && ax.upY > 0.1 && sp >= L3.twoWheelsMinSpeed;
      if (ok && tw.armed) {
        tw.t += dt;
        if (tw.t >= L3.twoWheelsHold) {
          tw.armed = false;
          const points = cfg.tricks.points.twoWheels, money3 = Math.round(trickReward(cfg, points, 1) * scale());
          stats.tricks++;
          stats.trickPoints += points;
          emit("trick", { type: "twoWheels", name: LABELS.twoWheels, label: LABELS.twoWheels, count: 1, degrees: Math.round(lean), dir: ax.rightY > 0 ? "right" : "left", points, total: points, combo: 1, pending: false, landing: clock2 - lastLand < 1.5, money: money3 });
          pay(money3, "trick", { type: "twoWheels" });
        }
      } else if (!ok) {
        tw.t = 0;
        if (lean < L3.twoWheelsRearm) tw.armed = true;
      }
    }
    function takeoff(s) {
      copy(q, qPrev);
      const J = cfg.jump, chainNow = clock2 - lastLand < J.farmWindow ? chain + 1 : 0;
      air = { chain: chainNow, farm: Math.max(J.farmFloor, Math.pow(J.farmDecay, chainNow)), raw: 0, combo: 0, t: 0, clock0: clock2, x0: s.x, z0: s.z, y0: s.y, maxAlt: 0, lastVy: s.vy || 0, confirmed: false, acc: { x: 0, y: 0, z: 0 }, counts: { barrelRoll: 0, backflip: 0, frontflip: 0, spin: 0 }, tricks: {} };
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
      const J = cfg.jump, L3 = cfg.landing;
      const distance = Math.hypot(s.x - a.x0, s.z - a.z0), impact = Math.max(0, -a.lastVy);
      const tilt = Math.acos(clamp12(ax.upY, -1, 1)) * DEG, bail = tilt > L3.bailTilt;
      const counted = distance >= J.minDistance && a.t >= J.minAirTime;
      if (cfg.tricks.enabled && !bail && counted && tilt <= L3.perfectTilt && impact <= L3.perfectImpact) {
        air = a;
        addTrick("perfectLanding", 1, null, cfg.tricks.points.perfectLanding, false);
        air = null;
      }
      const list = Object.keys(a.tricks).map((k) => ({ type: k, name: a.tricks[k].name, label: a.tricks[k].label, count: a.tricks[k].count, degrees: a.tricks[k].degrees, dir: a.tricks[k].dir, points: a.tricks[k].points }));
      const rawPoints = list.reduce((n, t) => n + t.points, 0);
      const combo = ROTATION_TRICKS.filter((k) => a.tricks[k]).length, comboMult = comboMultiplier(cfg, combo);
      const trickPoints = Math.round(rawPoints * (bail ? L3.bailKeep : 1));
      chain = a.chain;
      const farm = a.farm;
      const jumpMoney = counted ? Math.round(jumpRewardRaw(cfg, distance, a.t, a.maxAlt) * farm * scale()) : 0;
      const trickMoney = Math.round(trickReward(cfg, trickPoints, comboMult) * scale());
      const money3 = jumpMoney + trickMoney;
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
      lastLand = clock2;
      tw.t = 0;
      lastJump = { x: s.x, z: s.z, from: { x: a.x0, z: a.z0 }, distance, airTime: a.t, height: a.maxAlt, impact, tilt, clean: !bail, bail, perfect: !!a.tricks.perfectLanding, counted, tricks: list, trickPoints, combo, comboMult, farm, jumpMoney, trickMoney, money: money3, record };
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
      snap.tilt = Math.acos(clamp12(ax.upY, -1, 1)) * DEG;
      for (const fn of observers) fn(snap);
    }
    function update(dt) {
      paidStep = 0;
      clock2 += dt;
      snap.dt = dt;
      snap.clock = clock2;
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
  var TAU, DEG, clamp12, LABELS, ROTATION_TRICKS;
  var init_tracker = __esm({
    "common/stunts/tracker.js"() {
      init_config();
      init_quat();
      init_money2();
      TAU = Math.PI * 2;
      DEG = 180 / Math.PI;
      clamp12 = (v, a, b) => Math.max(a, Math.min(b, v));
      LABELS = { barrelRoll: "Tonneau", backflip: "Saut en arri\xE8re", frontflip: "Saut en avant", spin: "Vrille", twoWheels: "Deux roues", perfectLanding: "Atterrissage parfait" };
      ROTATION_TRICKS = ["barrelRoll", "backflip", "frontflip", "spin"];
    }
  });

  // common/stunts/air.js
  function createAirControl(vehicle, opts = {}) {
    const cfg = resolveConfig(opts.config), A = cfg.air, L3 = cfg.landing;
    let enabled = A.enabled, phase2 = "ground", timer = 0, hold = 0;
    const tilt = identity(), dq = identity(), base = identity(), comp = identity(), ax = { upY: 1, rightY: 0, fwdY: 0 };
    const w = { x: 0, y: 0, z: 0 };
    const apply = (g) => {
      copy(g.quaternion, base);
      mul(base, tilt, comp);
      g.quaternion.set(comp.x, comp.y, comp.z, comp.w);
    };
    const isIdentity = () => Math.abs(tilt.w) > 0.99999;
    function update(dt, controls = {}) {
      const g = vehicle.group, s = vehicle.state;
      if (!g || !g.quaternion || !s) return;
      const suspended = s.flying || vehicle.kind === "heli" || vehicle.destroyed;
      const air = !s.onGround && !suspended;
      if (air && enabled) {
        if (phase2 !== "air") {
          phase2 = "air";
          copy(identity(), tilt);
          w.x = w.y = w.z = 0;
        }
        let pitch, roll, yaw;
        const T5 = controls.trick;
        if (T5) {
          pitch = clamp13(T5.pitch || 0, -1, 1);
          roll = clamp13(T5.roll || 0, -1, 1);
          yaw = clamp13(T5.yaw || 0, -1, 1);
        } else {
          const spin = !!controls.handbrake, thr = controls.throttle || 0, st = Math.abs(controls.steer || 0) < A.steerDeadzone ? 0 : clamp13(controls.steer, -1, 1);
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
      if (phase2 === "air") {
        phase2 = "landed";
        timer = 0;
        w.x = w.y = w.z = 0;
        apply(g);
        axes(g.quaternion, ax);
        const tiltDeg = Math.acos(clamp13(ax.upY, -1, 1)) * DEG2, lean = Math.abs(Math.asin(clamp13(ax.rightY, -1, 1))) * DEG2;
        hold = tiltDeg > L3.bailTilt ? A.bailHold : lean >= L3.twoWheelsMin && lean <= L3.twoWheelsMax && ax.upY > 0.1 ? A.holdTwoWheels : 0;
        return;
      }
      if (phase2 === "landed") {
        timer += dt;
        if (timer > hold) easeToIdentity(tilt, Math.min(1, dt / Math.max(0.016, A.recover) * 3));
        if (isIdentity()) {
          copy(identity(), tilt);
          phase2 = "ground";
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
          phase2 = "ground";
        }
      },
      /** Après une téléportation ou une réparation : remet la caisse droite. */
      reset() {
        copy(identity(), tilt);
        w.x = w.y = w.z = 0;
        phase2 = "ground";
      },
      get active() {
        return phase2 !== "ground";
      }
    };
  }
  var DEG2, clamp13;
  var init_air = __esm({
    "common/stunts/air.js"() {
      init_config();
      init_quat();
      DEG2 = 180 / Math.PI;
      clamp13 = (v, a, b) => Math.max(a, Math.min(b, v));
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
    const H = tracker.config.hud, unit = H.unit || "m";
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
    let state = "idle", until = 0, clock2 = 0, jumpId = 0, best = 0, visible2 = true, lastDist = "", tierKey = "", noteKey = "", pops = 0;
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
      for (const x of H.tiers) if (distance >= x.min) t = x;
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
      const key3 = e.type === "twoWheels" ? "tw" + ++pops : e.type + ":" + jumpId;
      let it = byKey.get(key3);
      if (!it) {
        const li = el("li", "rw-stunt__trick"), ic = el("span", "rw-stunt__ic"), b = el("b"), p = el("i");
        ic.innerHTML = icon(ICONS[e.type] || "star");
        li.append(ic, b, p);
        feed.appendChild(li);
        it = { key: key3, li, label: b, pts: p, expire: 0, flip: false };
        byKey.set(key3, it);
        items.push(it);
        while (items.length > 4) dropItem(0);
      } else {
        it.flip = !it.flip;
        it.li.style.animationName = it.flip ? "rw-stunt-pop2" : "rw-pop";
      }
      setText2(it.label, e.label);
      setText2(it.pts, "+" + e.total);
      it.expire = state === "air" ? Infinity : clock2 + H.trickTime;
      if (state === "idle") {
        until = clock2 + H.trickTime;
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
          countT0 = clock2;
          setText2(gain, "+$0");
        }
        const parts = [];
        if (e.jumpMoney > 0 && e.trickMoney > 0) parts.push(`saut $${money(e.jumpMoney)}`, `tricks $${money(e.trickMoney)}`);
        if (e.farm < 1 && e.counted) parts.push(`encha\xEEn\xE9 \xD7${dec(e.farm)}`);
        split.hidden = !parts.length;
        if (parts.length) setText2(split, parts.join(" \xB7 "));
        setCombo(e.combo, e.comboMult, e.trickPoints, e.bail && e.combo >= 2);
        if (e.bail) {
          setNote("bad", "Rat\xE9");
          for (const it of items) it.li.classList.add("is-lost");
        } else if (e.record.distance && best > 0) setNote("legendary", "Record");
        else if (e.perfect) setNote("good", "Parfait");
        else setNote(null);
        if (e.counted) best = Math.max(best, e.distance);
        until = clock2 + H.holdTime;
        for (const it of items) it.expire = clock2 + H.trickTime;
        show("land");
        if (opts.banknotes && e.money > 0 && ctx2 && ctx2.ui && ctx2.ui.banknote) {
          const r = main.getBoundingClientRect();
          ctx2.ui.banknote({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, e.money);
        }
      })
    ];
    const unobserve = tracker.observe((snap) => {
      clock2 = snap.clock;
      if (state === "air") {
        if (!snap.confirmed) show("idle");
        else {
          setDist(snap.distance);
          setTier(snap.distance);
          setCombo(snap.combo, snap.comboMult, snap.trickPoints, false);
          const showEst = H.estimate && snap.estimate > 0;
          est.hidden = !showEst;
          if (showEst) setText2(est, "\u2248 +$" + money(snap.estimate));
          hint.hidden = !(hintMode === "always" || hintMode === "learn" && tracker.stats.jumps < 8);
        }
      } else if (countT0 >= 0) {
        const p = Math.min(1, (clock2 - countT0) / H.countTime);
        setText2(gain, "+$" + money(countTarget * (1 - (1 - p) * (1 - p))));
        if (p >= 1) countT0 = -1;
      }
      for (let i = items.length - 1; i >= 0; i--) if (clock2 >= items[i].expire) dropItem(i);
      if ((state === "land" || state === "tricks") && clock2 >= until) show("idle");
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

  // games/libre/drive/car.js
  function createCar(ctx2, world2, fx2) {
    let veh = null, view = "exterior", tracker = null, air = null, stuntHud = null;
    const moneyListeners = [];
    const up = { tires: 0, susp: 0, engine: 0, boost: 0 };
    let baseP = null, beams = null;
    const real = createRealism();
    const vworld = world2.vehicleWorld();
    fx2.ground = (x, z) => world2.groundAt(x, z);
    fx2.tireMark = () => {
    };
    const skids = createSkids(ctx2, (x, z) => world2.terrainAt(x, z), (x, z) => world2.terrainAt(x, z));
    let flyOn = false;
    let pedal = PEDAL_MIN;
    const st = { pitch: 0, roll: 0, air: false, airTime: 0, boost: 0, onPad: false };
    const api = {
      st,
      night: 0,
      skids,
      get stunts() {
        return tracker;
      },
      get realism() {
        return real;
      },
      /** Mouillé du sol, 0..1 (donné par le ciel). */
      wet: 0,
      haze: 0,
      upgrades: up,
      /** Applique les niveaux d'amélioration à la voiture actuelle (appelé à la création et à chaque achat). */
      applyUpgrades() {
        if (!veh || !baseP) return;
        const P3 = veh.P;
        P3.latOff = baseP.latOff * (1 + 0.35 * up.tires);
        P3.maxOff = baseP.maxOff * (1 + 0.18 * up.tires);
        P3.accel = baseP.accel * (1 + 0.12 * up.engine);
        P3.maxRoad = baseP.maxRoad * (1 + 0.06 * up.engine);
        P3.restitution = baseP.restitution * (1 - 0.2 * up.susp);
        veh.damageScale = 0.5 / (1 + 0.5 * up.susp);
        real.base(P3);
        if (tracker) {
          const L3 = tracker.config.landing;
          L3.perfectImpact = 8 + 3 * up.susp;
          L3.perfectTilt = 10 + 4 * up.susp;
          L3.bailTilt = 80 + 3 * up.susp;
        }
      },
      /** fn({ amount, source, total }) à chaque versement d'argent (route, saut, trick). */
      onMoney(fn) {
        moneyListeners.push(fn);
      },
      setStuntsVisible(on) {
        if (stuntHud) stuntHud.setVisible(on);
      },
      get vehicle() {
        return veh;
      },
      get view() {
        return view;
      },
      /** Crée (ou remplace) la voiture. spec : { model, color }. */
      spawn(spec, x, z, yaw, keepSpeed = 0) {
        if (veh) {
          ctx2.scene.remove(veh.group);
          veh.dispose && veh.dispose();
        }
        if (beams) beams.dispose();
        if (stuntHud) stuntHud.destroy();
        if (tracker) tracker.dispose();
        veh = createVehicle(ctx2, { model: spec.model, style: "lowpoly", color: spec.color, physics: "realistic", detail: "normal", halos: true, world: vworld });
        Object.assign(veh.P, { accel: 13, maxRoad: 38, maxOff: 30, brake: 36, steerRate: 2, steerFalloff: 30, latRoad: 8, latOff: 4.2 });
        Reflect.set(globalThis, "__rw", { veh });
        baseP = { accel: veh.P.accel, maxRoad: veh.P.maxRoad, maxOff: veh.P.maxOff, latOff: veh.P.latOff, restitution: veh.P.restitution };
        veh.damageScale = 0.5;
        veh.group.traverse((o) => {
          if (o.isMesh) o.castShadow = true;
        });
        beams = createHeadlightBeams(ctx2, veh.group);
        veh.place(x, z, yaw, world2.groundAt(x, z));
        veh.state.speed = keepSpeed;
        ctx2.scene.add(veh.group);
        veh.setView("interior");
        veh.interior.hang(makeFir(ctx2));
        ctx2.loader.warm(veh.group);
        veh.setView("exterior");
        view = "exterior";
        st.pitch = 0;
        st.roll = 0;
        st.air = false;
        st.airTime = 0;
        st.boost = 0;
        pedal = PEDAL_MIN;
        tracker = createStuntTracker(veh, { config: "libre", events: ctx2.events });
        air = createAirControl(veh, { config: "libre" });
        stuntHud = createStuntHud(ctx2, tracker);
        tracker.on("money", (e) => moneyListeners.forEach((f) => f(e)));
        api.applyUpgrades();
        return veh;
      },
      /** 'interior' | 'exterior'. */
      setView(v) {
        if (veh && v !== view) {
          veh.setView(v);
          view = v;
        }
      },
      /** Position et orientation (monde) des yeux du conducteur. */
      eyePose(pos, quat) {
        veh.getInteriorPose(pos, quat);
      },
      /** c : { throttle, steer, brake, handbrake, nitro }. active=false : la voiture reste là, sans conducteur. */
      update(dt, c, active = true) {
        const s = veh.state;
        if (active) {
          const ctl = { throttle: c.throttle, steer: c.steer, brake: c.brake, handbrake: c.handbrake, nitro: false, jump: false };
          if (!!c.fly !== flyOn) {
            flyOn = !!c.fly;
            veh.P.fly = true;
            tracker.reset();
          }
          real.prepare(veh, world2, api.wet);
          pedal = c.throttle > 0 ? Math.min(1, pedal + (1 - PEDAL_MIN) * dt / PEDAL_TIME) : PEDAL_MIN;
          if (flyOn || s.flying) {
            veh.step(dt, { ...ctl, fly: flyOn, lift: c.lift, nitro: !!c.nitro });
          } else {
            const boost = c.nitro && c.throttle > 0 || st.boost > 0, P3 = veh.P, v0 = P3.maxRoad, o0 = P3.maxOff, a0 = P3.accel;
            if (boost) {
              const k = 1.85 + 0.12 * up.boost;
              P3.maxRoad *= k;
              P3.maxOff *= k;
              P3.accel *= 3.2;
            }
            const d = air.filter(ctl);
            veh.step(dt, d.throttle > 0 ? { ...d, throttle: boost ? 1 : d.throttle * pedal } : d);
            P3.maxRoad = v0;
            P3.maxOff = o0;
            P3.accel = a0;
            air.update(dt, ctl);
          }
        } else {
          veh.step(dt, { throttle: 0, steer: 0, brake: 0.6, handbrake: true, nitro: false, jump: false });
        }
        const gy = vworld.groundAt(s.x, s.z);
        if (s.y < gy - 0.25) {
          s.y = gy;
          if (s.vy < 0) s.vy = 0;
          veh.group.position.y = gy;
        }
        real.visual(dt, veh, up.susp);
        skids.update(dt, veh, api.wet, api.night);
        veh.setHeadlights(api.night > 0.45);
        if (beams) beams.update(api.night, api.haze);
        st.onPad = s.onGround && world2.padAt(s.x, s.z);
        if (st.onPad) st.boost = 0.7 + 0.2 * up.boost;
        if (st.boost > 0) st.boost -= dt;
        if (active && !flyOn && !s.flying) tracker.update(dt);
        st.air = !s.onGround;
        st.airTime = st.air ? st.airTime + dt : 0;
        st.pitch = s.pitch;
        st.roll = s.roll;
        return s;
      },
      dispose() {
        skids.dispose();
        if (veh) {
          ctx2.scene.remove(veh.group);
          veh.dispose && veh.dispose();
        }
      }
    };
    return api;
  }
  var PEDAL_MIN, PEDAL_TIME;
  var init_car = __esm({
    "games/libre/drive/car.js"() {
      init_skids();
      init_vehicles();
      init_sky();
      init_realism();
      init_stunts();
      PEDAL_MIN = 0.25;
      PEDAL_TIME = 2.5;
    }
  });

  // common/people/geo.js
  function box2(THREE2, w, h2, d, hex3, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
    let g = new THREE2.BoxGeometry(w, h2, d).toNonIndexed();
    g.deleteAttribute("uv");
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    const c = (tc.c || (tc.c = new THREE2.Color())).set(hex3).convertSRGBToLinear(), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = c.r;
      a[i * 3 + 1] = c.g;
      a[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE2.BufferAttribute(a, 3));
    return g;
  }
  function merge(THREE2, list) {
    let n = 0;
    for (const g of list) n += g.attributes.position.count;
    const P3 = new Float32Array(n * 3), N2 = new Float32Array(n * 3), C2 = new Float32Array(n * 3);
    let o = 0;
    for (const g of list) {
      P3.set(g.attributes.position.array, o * 3);
      N2.set(g.attributes.normal.array, o * 3);
      C2.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE2.BufferGeometry();
    out.setAttribute("position", new THREE2.BufferAttribute(P3, 3));
    out.setAttribute("normal", new THREE2.BufferAttribute(N2, 3));
    out.setAttribute("color", new THREE2.BufferAttribute(C2, 3));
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
  function personGeos(THREE2, o, style) {
    let m = cache6.get(THREE2);
    if (!m) cache6.set(THREE2, m = /* @__PURE__ */ new Map());
    const key3 = style + JSON.stringify(o);
    let e = m.get(key3);
    if (e) return e;
    e = style === "voxel" ? buildVoxel(THREE2, o) : buildLowpoly(THREE2, o);
    m.set(key3, e);
    return e;
  }
  function buildLowpoly(THREE2, o) {
    const HIP = 0.9, SH = 1.47, B3 = (w, h2, d, hex3, x, y, z) => box2(THREE2, w, h2, d, hex3, x, y, z);
    const skin = o.skin, dark = lighten(skin, 0.78), hc = o.hair || 2825486, parts = [];
    parts.push(B3(0.37, 0.2, 0.225, o.pants, 0, HIP + 0.02, 0), B3(0.385, 0.045, 0.235, o.belt || 1710618, 0, HIP + 0.14, 0));
    parts.push(B3(0.4, 0.2, 0.23, o.top, 0, HIP + 0.27, 0), B3(0.44, 0.3, 0.245, o.top, 0, HIP + 0.52, 0), B3(0.5, 0.1, 0.235, o.top, 0, SH - 0.04, 0));
    if (o.collar) parts.push(B3(0.22, 0.04, 0.19, o.collar, 0, SH + 0.045, 0));
    if (o.vest) {
      parts.push(B3(0.47, 0.4, 0.27, o.vest, 0, HIP + 0.46, 0), B3(0.1, 0.1, 0.05, lighten(o.vest, 1.25), -0.14, HIP + 0.28, -0.14), B3(0.1, 0.1, 0.05, lighten(o.vest, 1.25), 0.14, HIP + 0.28, -0.14));
      if (o.patch) parts.push(B3(0.22, 0.07, 0.012, o.patch, 0, HIP + 0.6, -0.141), B3(0.3, 0.1, 0.012, o.patch, 0, HIP + 0.56, 0.141));
    }
    parts.push(B3(0.09, 0.08, 0.09, dark, 0, SH + 0.085, 0), B3(0.205, 0.23, 0.215, skin, 0, SH + 0.25, 0));
    parts.push(B3(0.03, 0.065, 0.03, skin, -0.117, SH + 0.25, 5e-3), B3(0.03, 0.065, 0.03, skin, 0.117, SH + 0.25, 5e-3));
    parts.push(B3(0.036, 0.034, 0.01, 1381914, -0.052, SH + 0.275, -0.1125), B3(0.036, 0.034, 0.01, 1381914, 0.052, SH + 0.275, -0.1125));
    const br = lighten(hc, 1.1);
    parts.push(B3(0.05, 0.012, 0.01, br, -0.052, SH + 0.31, -0.1125), B3(0.05, 0.012, 0.01, br, 0.052, SH + 0.31, -0.1125), B3(0.032, 0.05, 0.035, dark, 0, SH + 0.245, -0.121), B3(0.07, 0.013, 0.01, 8010542, 0, SH + 0.19, -0.1125));
    const hs = o.hairStyle || "short", hy = SH + 0.25;
    if (hs !== "bald" && hs !== "none") {
      parts.push(B3(0.22, 0.07, 0.23, hc, 0, hy + 0.135, 5e-3), B3(0.22, 0.14, 0.05, hc, 0, hy + 0.05, 0.1), B3(0.045, 0.1, 0.2, hc, -0.11, hy + 0.07, 0.01), B3(0.045, 0.1, 0.2, hc, 0.11, hy + 0.07, 0.01), B3(0.2, 0.04, 0.04, hc, 0, hy + 0.1, -0.107));
      if (hs === "long") parts.push(B3(0.23, 0.3, 0.05, hc, 0, hy - 0.08, 0.11));
    }
    const tc2 = o.hatColor || 2236962;
    if (o.hat === "cap") parts.push(B3(0.23, 0.08, 0.24, tc2, 0, hy + 0.15, 5e-3), B3(0.19, 0.018, 0.11, tc2, 0, hy + 0.115, -0.16));
    else if (o.hat === "kepi") parts.push(B3(0.235, 0.075, 0.245, tc2, 0, hy + 0.15, 5e-3), B3(0.27, 0.025, 0.27, tc2, 0, hy + 0.2, 0), B3(0.2, 0.015, 0.085, 921104, 0, hy + 0.12, -0.16), B3(0.045, 0.045, 0.012, 15120176, 0, hy + 0.15, -0.126));
    else if (o.hat === "helmet") parts.push(B3(0.255, 0.15, 0.27, tc2, 0, hy + 0.12, 5e-3), B3(0.23, 0.065, 0.02, 460810, 0, hy + 0.05, -0.133), B3(0.04, 0.12, 0.2, tc2, -0.135, hy + 0.04, 0.01), B3(0.04, 0.12, 0.2, tc2, 0.135, hy + 0.04, 0.01));
    if (o.bag) parts.push(B3(0.3, 0.38, 0.14, o.bag, 0, HIP + 0.52, 0.2), B3(0.26, 0.12, 0.04, lighten(o.bag, 1.3), 0, HIP + 0.4, 0.28));
    if (o.weapon) parts.push(B3(0.06, 0.14, 0.05, 1381653, 0.225, HIP + 0.02, 0));
    const limb = (l) => merge(THREE2, l.map(([w, h2, d, hex3, x, y, z]) => B3(w, h2, d, hex3, x, y, z)));
    const sh = o.shoes || 15790320, long = o.sleeves === "long";
    const leg = limb([[0.165, 0.82, 0.195, o.pants, 0, -0.41, 0], [0.175, 0.095, 0.3, sh, 0, -0.865, -0.05], [0.178, 0.03, 0.305, lighten(sh, 0.55), 0, -0.9, -0.05]]);
    const arm = limb([[0.115, 0.3, 0.135, o.top, 0, -0.15, 0], [0.098, 0.27, 0.115, long ? o.top : skin, 0, -0.44, 0], [0.09, 0.095, 0.095, skin, 0, -0.63, 0]]);
    const wp = o.weapon === "rifle" ? limb([[0.06, 0.1, 0.55, 1184534, 0, 0.02, -0.2], [0.04, 0.04, 0.3, 657931, 0, 0.03, -0.62], [0.05, 0.16, 0.05, 1184534, 0, -0.08, -0.15], [0.06, 0.12, 0.16, 1184534, 0, -0.01, 0.15]]) : o.weapon === "pistol" ? limb([[0.045, 0.07, 0.2, 1316119, 0, 0.02, -0.1], [0.04, 0.1, 0.045, 1316119, 0, -0.04, -0.02]]) : null;
    const body = merge(THREE2, parts);
    return { body, leg, arm, wp, hip: HIP, sh: SH, hipX: 0.1, shX: 0.285, armLen: 0.63, h: 1.9 };
  }
  function buildVoxel(THREE2, o) {
    const HIP = 0.5, SH = 0.98, B3 = (w, h2, d, hex3, x, y, z) => box2(THREE2, w, h2, d, hex3, x, y, z);
    const skin = o.skin, hc = o.hair || 2825486, hy = SH + 0.27, parts = [];
    parts.push(B3(0.42, 0.24, 0.3, o.pants, 0, HIP + 0.06, 0), B3(0.48, 0.46, 0.32, o.top, 0, HIP + 0.4, 0), B3(0.5, 0.05, 0.34, o.belt || 1447963, 0, HIP + 0.19, 0));
    if (o.vest) parts.push(B3(0.52, 0.4, 0.36, o.vest, 0, HIP + 0.42, 0));
    if (o.patch) parts.push(B3(0.2, 0.08, 0.02, o.patch, 0, HIP + 0.55, -0.19));
    parts.push(B3(0.4, 0.4, 0.4, skin, 0, hy, 0));
    parts.push(B3(0.07, 0.07, 0.02, 1381914, -0.1, hy + 0.04, -0.205), B3(0.07, 0.07, 0.02, 1381914, 0.1, hy + 0.04, -0.205));
    if (o.hairStyle !== "bald" && o.hairStyle !== "none") parts.push(B3(0.42, 0.1, 0.42, hc, 0, hy + 0.2, 0), B3(0.42, 0.3, 0.08, hc, 0, hy + 0.05, 0.17));
    const tc2 = o.hatColor || 2236962;
    if (o.hat === "cap" || o.hat === "kepi") parts.push(B3(0.44, 0.14, 0.44, tc2, 0, hy + 0.24, 0), B3(0.36, 0.04, 0.2, tc2, 0, hy + 0.2, -0.3));
    if (o.hat === "helmet") parts.push(B3(0.48, 0.28, 0.48, tc2, 0, hy + 0.14, 0), B3(0.4, 0.1, 0.04, 460810, 0, hy + 0.02, -0.245));
    if (o.bag) parts.push(B3(0.34, 0.4, 0.16, o.bag, 0, HIP + 0.42, 0.25));
    if (o.hat === "kepi") parts.push(B3(0.07, 0.07, 0.02, 15120176, 0, hy + 0.25, -0.225));
    const limb = (l) => merge(THREE2, l.map(([w, h2, d, hex3, x, y, z]) => B3(w, h2, d, hex3, x, y, z)));
    const sh = o.shoes || 15790320, long = o.sleeves === "long";
    const leg = limb([[0.2, 0.46, 0.22, o.pants, 0, -0.23, 0], [0.22, 0.1, 0.3, sh, 0, -0.5, -0.04]]);
    const arm = limb([[0.16, 0.32, 0.18, o.top, 0, -0.16, 0], [0.14, 0.2, 0.16, long ? o.top : skin, 0, -0.42, 0], [0.13, 0.1, 0.14, skin, 0, -0.57, 0]]);
    const wp = o.weapon === "rifle" ? limb([[0.08, 0.12, 0.6, 1184534, 0, 0.02, -0.25]]) : o.weapon === "pistol" ? limb([[0.07, 0.1, 0.24, 1316119, 0, 0.02, -0.12]]) : null;
    return { body: merge(THREE2, parts), leg, arm, wp, hip: HIP, sh: SH, hipX: 0.13, shX: 0.34, armLen: 0.57, h: 1.5 };
  }
  var cache6;
  var init_build2 = __esm({
    "common/people/build.js"() {
      init_geo2();
      cache6 = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/people/person.js
  function material(THREE2, style) {
    let m = mats.get(THREE2);
    if (!m) mats.set(THREE2, m = {});
    return m[style] || (m[style] = new THREE2.MeshLambertMaterial({ vertexColors: true }));
  }
  function createPerson(ctx2, spec = {}) {
    const THREE2 = ctx2.THREE, style = spec.style === "voxel" ? "voxel" : "lowpoly";
    const look = resolveLook(spec), e = personGeos(THREE2, look, style), mat = material(THREE2, style);
    const group = new THREE2.Group(), root2 = new THREE2.Group();
    group.add(root2);
    group.rotation.order = "YXZ";
    const body = new THREE2.Mesh(e.body, mat);
    body.castShadow = true;
    root2.add(body);
    const mk = (geo2, x, y) => {
      const pv = new THREE2.Group();
      pv.position.set(x, y, 0);
      const m = new THREE2.Mesh(geo2, mat);
      m.castShadow = true;
      pv.add(m);
      root2.add(pv);
      return pv;
    };
    const legs = [mk(e.leg, -e.hipX, e.hip), mk(e.leg, e.hipX, e.hip)];
    const arms = [mk(e.arm, -e.shX, e.sh), mk(e.arm, e.shX, e.sh)];
    let wp = null;
    if (e.wp) {
      wp = new THREE2.Group();
      wp.position.set(0, -e.armLen, 0);
      wp.add(new THREE2.Mesh(e.wp, mat));
      wp.visible = false;
      arms[1].add(wp);
    }
    const P3 = {
      group,
      look: spec.look || "civil",
      style,
      height: e.h,
      dead: false,
      anim: "idle",
      speed: 0,
      ground: spec.ground || (() => 0),
      vel: new THREE2.Vector3(),
      airborne: false,
      /** anim : 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'shoot' | 'dead' ; opts : { speed (m/s), cause, impulse:{x,y,z}, fire:boolean } */
      play(anim, opts) {
        if (P3.dead) return;
        if (opts && opts.speed !== void 0) P3.speed = opts.speed;
        else if (anim === "walk" && P3.speed < 0.3) P3.speed = 1.6;
        else if (anim === "run" && P3.speed < 3) P3.speed = 5.2;
        else if (anim === "idle") P3.speed = 0;
        if (anim === "shoot" && opts && opts.fire) kick = 1;
        if (anim === "dead") return die(opts || {});
        P3.anim = anim;
      },
      setSpeed(v) {
        P3.speed = v;
      },
      update(dt) {
        P3.dead ? ragdoll(dt) : pose(dt);
      },
      dispose() {
        group.parent && group.parent.remove(group);
      }
    };
    let ph = Math.random() * 6.28, aim = 0, jump = 0, fall = 0, kick = 0, breath = Math.random() * 6.28;
    function pose(dt) {
      const sp = P3.anim === "idle" || P3.anim === "jump" || P3.anim === "fall" ? P3.anim === "idle" ? 0 : P3.speed : P3.speed;
      const moving = sp > 0.15 && (P3.anim === "walk" || P3.anim === "run" || P3.anim === "shoot");
      if (moving) ph += dt * (4 + sp * 1.8);
      breath += dt * 2;
      const amp = moving ? Math.min(0.95, 0.25 + sp * 0.09) : 0, s = Math.sin(ph) * amp;
      aim += ((P3.anim === "shoot" ? 1 : 0) - aim) * Math.min(1, dt * 12);
      jump += ((P3.anim === "jump" ? 1 : 0) - jump) * Math.min(1, dt * 10);
      fall += ((P3.anim === "fall" ? 1 : 0) - fall) * Math.min(1, dt * 8);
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
      P3.dead = true;
      P3.anim = "dead";
      t = 0;
      lie = 0;
      tx = 0;
      const im = o.impulse;
      if (im) {
        P3.vel.set(im.x || 0, im.y || 0, im.z || 0);
        P3.airborne = P3.vel.lengthSq() > 4;
        spin = -(4 + Math.hypot(P3.vel.x, P3.vel.z) * 0.6);
      } else {
        P3.vel.set(0, 0, 0);
        P3.airborne = false;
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
      if (ctx2.events) ctx2.events.emit("person:dead", { person: P3, cause: o.cause || "unknown" });
    }
    function ragdoll(dt) {
      t += dt;
      const gp = group.position;
      if (P3.airborne) {
        P3.vel.y -= 24 * dt;
        gp.x += P3.vel.x * dt;
        gp.y += P3.vel.y * dt;
        gp.z += P3.vel.z * dt;
        tx += spin * dt;
        root2.rotation.x = tx;
        root2.position.y = 0.8;
        const g = P3.ground(gp.x, gp.z);
        if (gp.y <= g && P3.vel.y < 0) {
          gp.y = g;
          if (P3.vel.y < -6 && !P3.bounced) {
            P3.bounced = true;
            P3.vel.y *= -0.3;
            P3.vel.x *= 0.5;
            P3.vel.z *= 0.5;
            spin *= 0.5;
          } else P3.airborne = false;
        }
      } else {
        lie += (1 - lie) * Math.min(1, dt * 7);
        const g = P3.ground(gp.x, gp.z);
        gp.y += (g - gp.y) * Math.min(1, dt * 14);
        P3.vel.x *= Math.max(0, 1 - dt * 5);
        P3.vel.z *= Math.max(0, 1 - dt * 5);
        gp.x += P3.vel.x * dt;
        gp.z += P3.vel.z * dt;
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
    return P3;
  }
  var mats;
  var init_person = __esm({
    "common/people/person.js"() {
      init_looks();
      init_build2();
      mats = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/people/crowd.js
  function createCrowd(ctx2, opts = {}) {
    const THREE2 = ctx2.THREE, style = opts.style === "voxel" ? "voxel" : "lowpoly";
    const max = opts.max || (ctx2.perf && ctx2.perf.tier ? ctx2.perf.tier.maxPeople : 16);
    const nv = Math.min(opts.variants || CIVIL_VARIANTS, CIVIL_VARIANTS);
    const mat = new THREE2.MeshLambertMaterial({ vertexColors: true });
    const group = new THREE2.Group();
    group.name = "crowd";
    ctx2.scene.add(group);
    const poseGeo = (e, s) => {
      const mk = (geo2, x, y, rx) => {
        const g = geo2.clone();
        g.rotateX(rx);
        g.translate(x, y, 0);
        return g;
      };
      const a = 0.55 * s;
      return merge(THREE2, [e.body, mk(e.leg, -e.hipX, e.hip, a), mk(e.leg, e.hipX, e.hip, -a), mk(e.arm, -e.shX, e.sh, -a * 0.9), mk(e.arm, e.shX, e.sh, a * 0.9)]);
    };
    const sets = [];
    for (let v = 0; v < nv; v++) {
      const e = personGeos(THREE2, civilLook(v), style), row2 = [];
      for (const s of [1, -1]) {
        const mesh = new THREE2.InstancedMesh(poseGeo(e, s), mat, max);
        mesh.count = 0;
        mesh.visible = false;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
        group.add(mesh);
        row2.push(mesh);
      }
      sets.push(row2);
    }
    const people = [], free = [];
    const m4 = new THREE2.Matrix4(), q = new THREE2.Quaternion(), p = new THREE2.Vector3(), sc = new THREE2.Vector3(1, 1, 1), ax = new THREE2.Vector3(0, 1, 0), eul = new THREE2.Euler();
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
  var init_people = __esm({
    "common/people/index.js"() {
      init_person();
      init_crowd();
      init_looks();
    }
  });

  // games/libre/drive/walk.js
  function createWalker(ctx2, world2) {
    const person = createPerson(ctx2, { look: "player", style: "lowpoly" });
    person.group.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    person.group.rotation.order = "YXZ";
    const s = { x: 0, y: 0, z: 0, yaw: 0, vy: 0, grounded: true, speed: 0, anim: "" };
    const play = (a) => {
      if (a !== s.anim) {
        s.anim = a;
        person.play(a);
      }
    };
    return {
      s,
      person,
      group: person.group,
      place(x, z, yaw) {
        s.x = x;
        s.z = z;
        s.yaw = yaw;
        s.y = world2.groundAt(x, z);
        s.vy = 0;
        s.grounded = true;
        person.group.position.set(s.x, s.y, s.z);
        person.group.rotation.y = yaw;
      },
      /** move : avance (-1..1) ; face : cap souhaité (rad) ; run, jump : booléens. */
      update(dt, move, face, run, jump) {
        const swim = world2.heightAt(s.x, s.z) < SEA - 1.1;
        const sp = swim ? 2.2 : run ? 7.6 : 3.4;
        if (Math.abs(move) > 0.05) {
          let d = face - s.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          s.yaw += d * Math.min(1, dt * 12);
          const dir = move > 0 ? s.yaw : s.yaw + Math.PI;
          const vx = -Math.sin(face) * move, vz = -Math.cos(face) * move;
          s.speed += (sp - s.speed) * Math.min(1, dt * 8);
          const nx = s.x + vx * s.speed * dt, nz = s.z + vz * s.speed * dt;
          const o = world2.push(nx, nz, s.y, 0.4);
          s.x = o.x;
          s.z = o.z;
        } else s.speed += (0 - s.speed) * Math.min(1, dt * 10);
        let g = world2.groundAt(s.x, s.z, s.y + 0.1);
        if (g < SEA - 1.1) g = SEA - 1;
        if (s.grounded) {
          if (g > s.y + 0.9) {
          }
          s.y += (g - s.y) * Math.min(1, dt * 22);
          if (Math.abs(g - s.y) < 0.02) s.y = g;
          if (g < s.y - 0.5) {
            s.grounded = false;
            s.vy = 0;
          }
          if (jump) {
            s.vy = swim ? 3 : 7.6;
            s.grounded = false;
          }
        }
        if (!s.grounded) {
          s.vy -= 22 * dt;
          s.y += s.vy * dt;
          if (s.y <= g) {
            s.y = g;
            s.vy = 0;
            s.grounded = true;
          }
        }
        play(!s.grounded ? s.vy > 0 ? "jump" : "fall" : s.speed > 5 ? "run" : s.speed > 0.6 ? "walk" : "idle");
        person.update(dt);
        person.group.position.set(s.x, s.y, s.z);
        person.group.rotation.y = s.yaw;
      },
      show(v) {
        person.group.visible = v;
        if (v && !person.group.parent) ctx2.scene.add(person.group);
      },
      dispose() {
        person.dispose();
      }
    };
  }
  var init_walk = __esm({
    "games/libre/drive/walk.js"() {
      init_people();
      init_world();
    }
  });

  // games/libre/camera/rig.js
  function createCameraRig(ctx2, world2) {
    const THREE2 = ctx2.THREE, cam = ctx2.camera;
    cam.near = 0.4;
    cam.far = 1800;
    cam.rotation.order = "YXZ";
    cam.updateProjectionMatrix();
    let shakeT = 0;
    const s = { mode: "back", yawOff: 0, pitchOff: 0, idle: 0, camYaw: 0, footYaw: 0, footElev: 0.3, fov: 62, cockRot: { x: 0, y: 0, z: 0 } };
    const photo = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, on: false };
    const look = new THREE2.Vector3(), want = new THREE2.Vector3(), eyeQ = new THREE2.Quaternion(), headQ = new THREE2.Quaternion(), headE = new THREE2.Euler(0, 0, 0, "YXZ");
    const setNear = (n) => {
      if (cam.near !== n) {
        cam.near = n;
        cam.updateProjectionMatrix();
      }
    };
    let first = true;
    const setFov = (f) => {
      s.fov += (f - s.fov) * 0.1;
      if (Math.abs(cam.fov - s.fov) > 0.05) {
        cam.fov = s.fov;
        cam.updateProjectionMatrix();
      }
    };
    const clampGround = (extra) => {
      const g = world2.groundAt(cam.position.x, cam.position.z) + extra;
      if (cam.position.y < g) cam.position.y = g;
    };
    function mouse(dx, dy, dt) {
      if (dx || dy) {
        s.yawOff -= dx * 25e-4;
        s.pitchOff = Math.max(-0.7, Math.min(0.9, s.pitchOff - dy * 22e-4));
        s.idle = 0;
      } else s.idle += dt;
    }
    return {
      s,
      photo,
      next() {
        s.mode = MODES[(MODES.indexOf(s.mode) + 1) % MODES.length];
        s.yawOff = 0;
        s.pitchOff = 0;
        first = true;
        return s.mode;
      },
      /** Forward (x, z) de la caméra, pour le chargement des cellules. */
      forward(out) {
        out.x = -Math.sin(cam.rotation.y);
        out.z = -Math.cos(cam.rotation.y);
        return out;
      },
      /** Voiture : t = { x, y, z, yaw, pitch, roll, speed } ; eye(pos, quat) donne les yeux du conducteur (module véhicules). */
      car(dt, t, mdx, mdy, eye) {
        mouse(mdx, mdy, dt);
        setNear(s.mode === "interior" ? 0.05 : 0.4);
        if (s.idle > 1.6 && s.mode !== "interior") {
          s.yawOff *= Math.max(0, 1 - dt * 2.5);
          s.pitchOff *= Math.max(0, 1 - dt * 2.5);
        }
        const sp = Math.abs(t.speed), k = 1 - Math.exp(-dt * 7);
        let dy = t.yaw + s.yawOff - s.camYaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        s.camYaw = first ? t.yaw + s.yawOff : s.camYaw + dy * (1 - Math.exp(-dt * 5));
        if (s.mode === "back") {
          const dist = 8 + Math.min(5, sp * 0.07), hgt = 2.9 + Math.min(1.2, sp * 0.02) + s.pitchOff * 3;
          want.set(t.x + Math.sin(s.camYaw) * dist, t.y + hgt, t.z + Math.cos(s.camYaw) * dist);
          if (first) cam.position.copy(want);
          else cam.position.lerp(want, k);
          clampGround(1);
          look.set(t.x - Math.sin(s.camYaw) * 7, t.y + 1.5 + s.pitchOff * 4, t.z - Math.cos(s.camYaw) * 7);
          cam.lookAt(look);
          setFov(62 + Math.min(20, sp * 0.3) + (t.boost ? 6 : 0));
          shakeT += dt * 38;
          const sh = Math.max(0, sp - 35) * 9e-4 * (t.boost ? 2 : 1);
          cam.position.y += Math.sin(shakeT) * sh;
          cam.position.x += Math.cos(shakeT * 0.83) * sh * 0.6;
          cam.rotateZ((t.roll || 0) * 0.35);
        } else if (s.mode === "front") {
          want.set(t.x - Math.sin(s.camYaw) * 8.5, t.y + 2.6, t.z - Math.cos(s.camYaw) * 8.5);
          if (first) cam.position.copy(want);
          else cam.position.lerp(want, k);
          clampGround(1);
          look.set(t.x, t.y + 1.2, t.z);
          cam.lookAt(look);
          setFov(64 + Math.min(14, sp * 0.2));
        } else {
          eye(cam.position, eyeQ);
          headE.set(s.pitchOff, s.yawOff, 0);
          headQ.setFromEuler(headE);
          cam.quaternion.copy(eyeQ).multiply(headQ);
          setFov(70 + Math.min(8, sp * 0.1));
        }
        first = false;
      },
      /** À pied : t = { x, y, z }. dTurn = rotation clavier (rad), mdx/mdy souris. */
      foot(dt, t, dTurn, mdx, mdy) {
        setNear(0.4);
        s.footYaw += dTurn - mdx * 25e-4;
        s.footElev = Math.max(-0.1, Math.min(1.2, s.footElev - mdy * 22e-4));
        const c = Math.cos(s.footElev), dist = 5.2;
        want.set(t.x + Math.sin(s.footYaw) * c * dist, t.y + 1.6 + Math.sin(s.footElev) * dist, t.z + Math.cos(s.footYaw) * c * dist);
        if (first) cam.position.copy(want);
        else cam.position.lerp(want, 1 - Math.exp(-dt * 14));
        clampGround(0.7);
        look.set(t.x, t.y + 1.5, t.z);
        cam.lookAt(look);
        setFov(64);
        first = false;
        return s.footYaw;
      },
      /** Mode photo : caméra libre. move = { f, r, u } (−1..1), fast : booléen. */
      free(dt, move, fast, mdx, mdy) {
        setNear(0.4);
        photo.yaw -= mdx * 25e-4;
        photo.pitch = Math.max(-1.5, Math.min(1.5, photo.pitch - mdy * 22e-4));
        const v = (fast ? 40 : 12) * dt, cy = Math.cos(photo.yaw), sy = Math.sin(photo.yaw);
        photo.x += (-sy * move.f + cy * move.r) * v;
        photo.z += (-cy * move.f - sy * move.r) * v;
        photo.y += move.u * v;
        const g = world2.groundAt(photo.x, photo.z) + 0.6;
        if (photo.y < g) photo.y = g;
        cam.position.set(photo.x, photo.y, photo.z);
        cam.rotation.set(photo.pitch, photo.yaw, 0);
        setFov(58);
      },
      startPhoto() {
        photo.x = cam.position.x;
        photo.y = cam.position.y;
        photo.z = cam.position.z;
        photo.yaw = cam.rotation.y;
        photo.pitch = cam.rotation.x;
        photo.on = true;
      },
      endPhoto() {
        photo.on = false;
        first = true;
      },
      /** Place la caméra derrière une position, avant la première image (évite le saut de caméra). */
      snap() {
        first = true;
      }
    };
  }
  var MODES;
  var init_rig2 = __esm({
    "games/libre/camera/rig.js"() {
      MODES = ["back", "interior", "front"];
    }
  });

  // games/libre/traffic/index.js
  function createTraffic(ctx2, world2) {
    const vworld = world2.vehicleWorld({ solid: false });
    const cars = [];
    let picker = null, thin2 = 1, spawnT = 1, player = null;
    const api = {
      cars,
      setThin(k) {
        thin2 = k;
      },
      setPlayer(model, color2) {
        picker = createTrafficPicker({ player: { model, color: color2 }, originals: true });
      },
      get count() {
        return cars.length;
      }
    };
    const pointAt = (c, t, out) => {
      roadTangent(c.vertical, c.idx, t, tt);
      const wx = c.vertical ? roadX(c.idx, t) : t, wz = c.vertical ? t : roadZ(c.idx, t), k = -c.dir * LANE_HALF * 0.55;
      out.x = wx + tt.z * k;
      out.z = wz - tt.x * k;
      return out;
    };
    const P3 = { x: 0, z: 0 };
    function spawn(px, pz) {
      if (!picker) return;
      const vertical2 = Math.random() < 0.5, base = Math.round((vertical2 ? px : pz) / S) + (Math.random() < 0.5 ? -1 : 0) + (Math.random() < 0.5 ? 0 : 1);
      if (!isHwy(base)) return;
      const dir = Math.random() < 0.5 ? 1 : -1, along = (vertical2 ? pz : px) + (Math.random() < 0.5 ? -1 : 1) * (130 + Math.random() * 190);
      const c = { vertical: vertical2, idx: base, dir, t: along, v: null, want: 13 + Math.random() * 9 };
      pointAt(c, along, P3);
      if (roadAllowed(P3.x, P3.z) < 0.97 || Math.hypot(P3.x - px, P3.z - pz) < 110) return;
      for (const o of cars) if (Math.hypot(o.v.state.x - P3.x, o.v.state.z - P3.z) < 30) return;
      const pick4 = picker.next();
      const v = createVehicle(ctx2, { model: pick4.model, style: "lowpoly", color: pick4.color, physics: "realistic", detail: "low", world: vworld });
      v.damageScale = 0.4;
      roadTangent(vertical2, base, along, tt);
      v.place(P3.x, P3.z, Math.atan2(-tt.x * dir, -tt.z * dir), world2.groundAt(P3.x, P3.z));
      v.state.speed = c.want * 0.8;
      v.setHeadlights(false);
      ctx2.scene.add(v.group);
      c.v = v;
      cars.push(c);
    }
    const remove = (i) => {
      const c = cars[i];
      ctx2.scene.remove(c.v.group);
      c.v.dispose && c.v.dispose();
      cars.splice(i, 1);
    };
    api.update = (dt, pl, night) => {
      player = pl;
      const tier = ctx2.perf.tier, target = Math.max(0, Math.round(Math.min(tier.maxCars || 6, 10) * thin2)), ps = pl.state;
      const far = Math.min(520, tier.viewDistance * 0.9);
      for (let i = cars.length - 1; i >= 0; i--) {
        const s = cars[i].v.state, d = Math.hypot(s.x - ps.x, s.z - ps.z);
        if (cars[i].wreckT > 25 || d > far || roadAllowed(s.x, s.z) < 0.9 || cars.length > target + 1) remove(i);
      }
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = 0.6;
        if (cars.length < target) spawn(ps.x, ps.z);
      }
      for (const c of cars) {
        const s = c.v.state, d2 = Math.hypot(s.x - ps.x, s.z - ps.z);
        if (c.v.destroyed) {
          c.wreckT = (c.wreckT || 0) + dt;
          c.v.step(dt, { throttle: 0, steer: 0, brake: 1, handbrake: true, nitro: false, jump: false });
          c.v.setHeadlights(false);
        } else {
          c.t = c.vertical ? s.z : s.x;
          pointAt(c, c.t + c.dir * (8 + Math.abs(s.speed) * 0.5), P3);
          const want = Math.atan2(-(P3.x - s.x), -(P3.z - s.z)), err = wrap(want - s.yaw);
          const hx = -Math.sin(s.yaw), hz = -Math.cos(s.yaw);
          let gap = 1e9;
          const look = (ox, oz) => {
            const dx2 = ox - s.x, dz2 = oz - s.z, f = dx2 * hx + dz2 * hz, l = Math.abs(-dx2 * hz + dz2 * hx);
            if (f > 0 && l < 3 && f < gap) gap = f;
          };
          for (const o of cars) if (o !== c) look(o.v.state.x, o.v.state.z);
          look(ps.x, ps.z);
          let tv = c.want * thinSpeed(d2);
          if (gap < 28) tv = Math.min(tv, Math.max(0, (gap - 8) * 0.6));
          const diff = tv - s.speed;
          c.v.step(dt, { throttle: diff > 0 ? Math.min(1, diff * 0.3) : 0, steer: Math.max(-1, Math.min(1, -err * 1.8)), brake: diff < -1.5 ? Math.min(1, -diff * 0.15) : 0, handbrake: false, nitro: false, jump: false });
          c.v.setHeadlights(night > 0.45);
        }
        const dx = ps.x - s.x, dz = ps.z - s.z, dd = Math.hypot(dx, dz);
        if (dd < 3.8 && dd > 0.01) {
          const nx = dx / dd, nz = dz / dd, rel = (ps.vx - s.vx) * -nx + (ps.vz - s.vz) * -nz;
          if (rel > 1) {
            const pt = { x: s.x + nx * 1.9, y: s.y + 0.6, z: s.z + nz * 1.9 };
            pl.ram(c.v, pt, { x: nx, y: 0, z: nz }, rel);
          }
          const push = (3.8 - dd) * 0.5;
          ps.x += nx * push;
          ps.z += nz * push;
          s.x -= nx * push;
          s.z -= nz * push;
        }
      }
    };
    const thinSpeed = () => 1;
    api.dispose = () => {
      while (cars.length) remove(cars.length - 1);
    };
    return api;
  }
  var wrap, tt;
  var init_traffic2 = __esm({
    "games/libre/traffic/index.js"() {
      init_vehicles();
      init_world();
      wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      tt = { x: 0, z: 0 };
    }
  });

  // games/libre/villagers.js
  function createVillagers(ctx2) {
    const maxPeople = Math.max(6, Math.min(36, Math.round((ctx2.perf.tier.maxPeople || 16) * 1.5)));
    const crowd = createCrowd(ctx2, { max: maxPeople, style: "lowpoly" });
    const folk = /* @__PURE__ */ new Map();
    let scanT = 0, picker = null;
    const maxParked = Math.max(2, Math.min(10, Math.round((ctx2.perf.tier.maxCars || 8) * 0.7)));
    let parkedCount = 0;
    const rnd2 = Math.random;
    function spawn(s) {
      const city = s.kind === "city", n = Math.round((city ? 16 : 5) + rnd2() * (city ? 6 : 3)), list = [];
      for (let k = 0; k < n; k++) {
        const vertical2 = rnd2() < 0.5, line = city ? Math.floor(rnd2() * 5 - 2) * CITY_P : 0, side = rnd2() < 0.5 ? -1 : 1;
        const ext = city ? 230 : 55, a = (rnd2() * 2 - 1) * ext, fixed = (vertical2 ? s.x : s.z) + line + side * (HWY_HALF + 2.6 + rnd2() * 1.2);
        const id = crowd.add({ x: 0, y: -999, z: 0, yaw: 0, speed: 0 });
        if (id < 0) break;
        list.push({ id, vertical: vertical2, fixed, t: a, dir: rnd2() < 0.5 ? -1 : 1, ext, speed: 1.1 + rnd2() * 0.6, pause: rnd2() * 4, c: vertical2 ? s.z : s.x });
      }
      let sd = (s.seed | 0) + 12345;
      const prnd = () => {
        sd = sd + 1831565813 | 0;
        let t = Math.imul(sd ^ sd >>> 15, 1 | sd);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
      const parked = [], np = Math.min(city ? 7 : 3, maxParked - parkedCount);
      if (!picker) picker = createTrafficPicker({ originals: true });
      for (let k = 0; k < np; k++) {
        const vertical2 = prnd() < 0.5, side = prnd() < 0.5 ? -1 : 1, line = city ? Math.floor(prnd() * 5 - 2) * CITY_P : 0, a = (prnd() * 2 - 1) * (city ? 200 : 45);
        if (Math.abs(a) < 14 && line === 0) continue;
        const x = vertical2 ? s.x + line + side * (HWY_HALF - 1.1) : s.x + a, z = vertical2 ? s.z + a : s.z + line + side * (HWY_HALF - 1.1);
        try {
          const pk = picker.next(), v = createVehicle(ctx2, { model: pk.model, style: "lowpoly", color: pk.color, physics: "realistic", detail: "low" });
          v.group.position.set(x, heightAt(x, z), z);
          v.group.rotation.y = vertical2 ? prnd() < 0.5 ? 0 : Math.PI : prnd() < 0.5 ? Math.PI / 2 : -Math.PI / 2;
          v.setHeadlights && v.setHeadlights(false);
          ctx2.scene.add(v.group);
          parked.push({ v, x, z });
          parkedCount++;
        } catch (e) {
          break;
        }
      }
      return { s, list, parked };
    }
    function drop(g) {
      for (const p of g.list) crowd.remove(p.id);
      for (const c of g.parked) {
        ctx2.scene.remove(c.v.group);
        c.v.dispose && c.v.dispose();
        parkedCount--;
      }
    }
    return {
      group: crowd.group,
      /** Collision avec les voitures garées (cercle de 2,3 m). */
      blocked(x, z, r) {
        for (const g of folk.values()) for (const c of g.parked) {
          const d = r + 2.3;
          if ((c.x - x) ** 2 + (c.z - z) ** 2 < d * d) return true;
        }
        return false;
      },
      /** px, pz : position du joueur. */
      update(dt, px, pz) {
        scanT -= dt;
        if (scanT <= 0) {
          scanT = 1;
          const i0 = Math.round(px / S), j0 = Math.round(pz / S);
          const seen = /* @__PURE__ */ new Set();
          for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
            const s = settlementAt(i, j);
            if (!s) continue;
            const key3 = i + "," + j, d = Math.hypot(px - s.x, pz - s.z), reach = (s.kind === "city" ? 300 : 120) + 60;
            if (d < reach) {
              seen.add(key3);
              if (!folk.has(key3)) folk.set(key3, spawn(s));
            }
          }
          for (const [key3, g] of folk) if (!seen.has(key3) && Math.hypot(px - g.s.x, pz - g.s.z) > (g.s.kind === "city" ? 420 : 200)) {
            drop(g);
            folk.delete(key3);
          }
        }
        for (const g of folk.values()) for (const p of g.list) {
          if (p.pause > 0) {
            p.pause -= dt;
          } else {
            p.t += p.dir * p.speed * dt;
            if (Math.abs(p.t) > p.ext) {
              p.t = Math.sign(p.t) * p.ext;
              p.dir = -p.dir;
              p.pause = 1 + rnd2() * 3;
            } else if (rnd2() < dt * 0.01) p.pause = 2 + rnd2() * 5;
          }
          const x = p.vertical ? p.fixed : p.c + p.t, z = p.vertical ? p.c + p.t : p.fixed;
          const moving = p.pause <= 0;
          const fx2 = p.vertical ? 0 : p.dir, fz = p.vertical ? p.dir : 0;
          crowd.set(p.id, x, heightAt(x, z) + 0.05, z, Math.atan2(-fx2, -fz), moving ? p.speed : 0);
        }
        crowd.update(dt);
      }
    };
  }
  var CITY_P;
  var init_villagers = __esm({
    "games/libre/villagers.js"() {
      init_people();
      init_vehicles();
      init_world();
      CITY_P = 60;
    }
  });

  // common/creatures/geo.js
  function tint(hex3, k) {
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return f(hex3 >> 16 & 255) << 16 | f(hex3 >> 8 & 255) << 8 | f(hex3 & 255);
  }
  function bakeParts(THREE2, parts, style, unit) {
    const voxel = style === "voxel";
    const u = unit || 0.1;
    const P3 = [], K = [];
    const tc2 = new THREE2.Color(), eu = new THREE2.Euler(), mm = new THREE2.Matrix4(), q = new THREE2.Quaternion();
    const vA = new THREE2.Vector3(), vB = new THREE2.Vector3(), UP = new THREE2.Vector3(0, 1, 0);
    const paint = (hex3, n) => {
      tc2.set(hex3).convertSRGBToLinear();
      for (let i = 0; i < n; i++) K.push(tc2.r, tc2.g, tc2.b);
    };
    const pushGeo = (g, hex3) => {
      const geo3 = g.index ? g.toNonIndexed() : g, a = geo3.attributes.position.array;
      for (let i = 0; i < a.length; i++) P3.push(a[i]);
      paint(hex3, a.length / 3);
      if (geo3 !== g) geo3.dispose();
      g.dispose();
    };
    const snapS = (v) => Math.max(u, Math.round(v / u) * u);
    const snapC = (c, s) => Math.round((c - s / 2) / u) * u + s / 2;
    const seen = /* @__PURE__ */ new Set();
    function vbox(cx, cy, cz, w, h2, d, hex3) {
      const sw = snapS(w), sh = snapS(h2), sd = snapS(d), x = snapC(cx, sw), y = snapC(cy, sh), z = snapC(cz, sd);
      const key3 = x.toFixed(3) + "|" + y.toFixed(3) + "|" + z.toFixed(3) + "|" + sw.toFixed(3) + "|" + sh.toFixed(3) + "|" + sd.toFixed(3) + "|" + hex3;
      if (seen.has(key3)) return;
      seen.add(key3);
      const x0 = x - sw / 2, x1 = x + sw / 2, y0 = y - sh / 2, y1 = y + sh / 2, z0 = z - sd / 2, z1 = z + sd / 2;
      const F = [
        // 6 faces, sens antihoraire vu de l'extérieur
        [x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1],
        [x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0],
        [x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0],
        [x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1],
        [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1],
        [x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0]
      ];
      for (const f of F) for (const i of [0, 1, 2, 0, 2, 3]) P3.push(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]);
      paint(hex3, 36);
    }
    function extent(p) {
      const rx = p.rx || 0, ry = p.ry || 0, rz = p.rz || 0;
      if (Math.abs(rx) < 0.15 && Math.abs(ry) < 0.15 && Math.abs(rz) < 0.15) return [p.w, p.h, p.d];
      const e = mm.makeRotationFromEuler(eu.set(rx, ry, rz)).elements;
      const ax = Math.abs;
      return [ax(e[0]) * p.w + ax(e[4]) * p.h + ax(e[8]) * p.d, ax(e[1]) * p.w + ax(e[5]) * p.h + ax(e[9]) * p.d, ax(e[2]) * p.w + ax(e[6]) * p.h + ax(e[10]) * p.d];
    }
    function vcone(p) {
      const e = mm.makeRotationFromEuler(eu.set(p.rx || 0, p.ry || 0, p.rz || 0)).elements;
      vA.set(e[4], e[5], e[6]);
      const ax = Math.abs(vA.x) > Math.abs(vA.y) && Math.abs(vA.x) > Math.abs(vA.z) ? 0 : Math.abs(vA.z) > Math.abs(vA.y) ? 2 : 1;
      const sg = ax === 0 ? Math.sign(vA.x) : ax === 1 ? Math.sign(vA.y) : Math.sign(vA.z);
      const L3 = p.h, base = Math.max(p.w, p.d);
      for (let i = 0; i < 3; i++) {
        const s = base * (1 - i / 3), along = (-L3 / 2 + (i + 0.5) * L3 / 3) * sg;
        const cx = p.x + (ax === 0 ? along : 0), cy = p.y + (ax === 1 ? along : 0), cz = p.z + (ax === 2 ? along : 0);
        vbox(cx, cy, cz, ax === 0 ? L3 / 3 : s, ax === 1 ? L3 / 3 : s, ax === 2 ? L3 / 3 : s, p.c);
      }
    }
    function polyInfo(pts) {
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
      return cum;
    }
    function vtube(p) {
      const cum = polyInfo(p.pts), total = cum[cum.length - 1];
      if (total < 1e-6) return;
      const steps = Math.max(1, Math.ceil(total / (u * 0.75)));
      let seg = 0;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, d = t * total;
        while (seg < p.pts.length - 2 && cum[seg + 1] < d) seg++;
        const a = p.pts[seg], b = p.pts[seg + 1], f = (d - cum[seg]) / Math.max(1e-6, cum[seg + 1] - cum[seg]);
        const r = p.r0 + (p.r1 - p.r0) * t, s = Math.max(u, r * 2);
        vbox(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, s, s, s, p.c);
      }
    }
    function ltube(p) {
      const cum = polyInfo(p.pts), total = cum[cum.length - 1] || 1;
      for (let i = 0; i < p.pts.length - 1; i++) {
        const a = p.pts[i], b = p.pts[i + 1];
        vA.set(a[0], a[1], a[2]);
        vB.set(b[0], b[1], b[2]);
        const len = vA.distanceTo(vB);
        if (len < 1e-5) continue;
        const ra = p.r0 + (p.r1 - p.r0) * (cum[i] / total), rb = p.r0 + (p.r1 - p.r0) * (cum[i + 1] / total);
        const g = new THREE2.CylinderGeometry(Math.max(4e-3, rb), Math.max(4e-3, ra), len, 5, 1);
        q.setFromUnitVectors(UP, vB.clone().sub(vA).normalize());
        g.applyMatrix4(mm.makeRotationFromQuaternion(q));
        g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        pushGeo(g, p.c);
      }
    }
    function lshape(p) {
      let g;
      if (p.k === "box") g = new THREE2.BoxGeometry(p.w, p.h, p.d);
      else if (p.k === "sph") {
        g = new THREE2.SphereGeometry(0.5, 7, 5);
        g.scale(p.w, p.h, p.d);
      } else if (p.k === "cone") {
        g = new THREE2.ConeGeometry(0.5, 1, 6, 1);
        g.scale(p.w, p.h, p.d);
      } else {
        g = new THREE2.CylinderGeometry(0.5, 0.5, 1, 6, 1);
        g.scale(p.w, p.h, p.d);
      }
      if (p.rx || p.ry || p.rz) g.applyMatrix4(mm.makeRotationFromEuler(eu.set(p.rx || 0, p.ry || 0, p.rz || 0)));
      g.translate(p.x, p.y, p.z);
      pushGeo(g, p.c);
    }
    for (const p of parts) {
      if (voxel && p.lo) continue;
      if (p.k === "tube") {
        voxel ? vtube(p) : ltube(p);
        continue;
      }
      if (!voxel) {
        lshape(p);
        continue;
      }
      if (p.k === "cone") {
        vcone(p);
        continue;
      }
      const e = extent(p), k = p.k === "sph" ? 0.86 : 1;
      vbox(p.x, p.y, p.z, e[0] * k, e[1] * k, e[2] * k, p.c);
    }
    const geo2 = new THREE2.BufferGeometry();
    geo2.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(P3), 3));
    geo2.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(K), 3));
    geo2.computeVertexNormals();
    geo2.computeBoundingSphere();
    geo2.computeBoundingBox();
    geo2.userData.shared = true;
    return geo2;
  }
  function mergeBaked(THREE2, items) {
    const P3 = [], N2 = [], K = [], v = new THREE2.Vector3(), nm = new THREE2.Matrix3();
    for (const it of items) {
      const pos = it.geo.attributes.position.array, nor = it.geo.attributes.normal.array, col = it.geo.attributes.color.array;
      nm.getNormalMatrix(it.m);
      for (let i = 0; i < pos.length; i += 3) {
        v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(it.m);
        P3.push(v.x, v.y, v.z);
        v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(nm).normalize();
        N2.push(v.x, v.y, v.z);
        K.push(col[i], col[i + 1], col[i + 2]);
      }
    }
    const geo2 = new THREE2.BufferGeometry();
    geo2.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(P3), 3));
    geo2.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(N2), 3));
    geo2.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(K), 3));
    geo2.computeBoundingSphere();
    geo2.computeBoundingBox();
    return geo2;
  }
  var TAU3, B2, S2, C, T3;
  var init_geo3 = __esm({
    "common/creatures/geo.js"() {
      TAU3 = Math.PI * 2;
      B2 = (w, h2, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: "box", w, h: h2, d, c, x, y, z, rx, ry, rz });
      S2 = (w, h2, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: "sph", w, h: h2, d, c, x, y, z, rx, ry, rz });
      C = (w, h2, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: "cone", w, h: h2, d, c, x, y, z, rx, ry, rz });
      T3 = (pts, r0, r1, c, lo) => ({ k: "tube", pts, r0, r1: r1 === void 0 ? r0 : r1, c, lo: !!lo });
    }
  });

  // common/creatures/rigs.js
  function quadruped(o) {
    const { len, wid, hgt, legH } = o;
    const col = o.col, dark = o.dark === void 0 ? tint(col, 0.55) : o.dark;
    const hc = o.headCol === void 0 ? col : o.headCol, lc = o.legCol === void 0 ? col : o.legCol;
    const hoof = o.hoof === void 0 ? 2760988 : o.hoof, eye = o.eye === void 0 ? 921102 : o.eye;
    const neck = o.neck === void 0 ? 0.25 : o.neck, nw = o.nw === void 0 ? wid * 0.5 : o.nw;
    const hw = o.hw, hh = o.hh, hl = o.hl, lw = o.lw === void 0 ? 0.1 : o.lw;
    const hipY = legH + hgt * 0.12, by = legH + hgt * 0.5, topY = legH + hgt;
    const legR = o.legR === void 0 ? 1 : o.legR, roll = o.roll || 0;
    const body = [
      S2(wid, hgt, len * 0.78, col, 0, by, 0),
      S2(wid * 0.95, hgt * 1.04, len * 0.46, col, 0, by + hgt * 0.03, -len * 0.2),
      S2(wid * 0.92, hgt * 0.98, len * 0.44, col, 0, by - hgt * 0.01, len * 0.24)
    ];
    if (o.belly !== void 0) body.push(S2(wid * 0.72, hgt * 0.45, len * 0.7, o.belly, 0, by - hgt * 0.3, 0));
    if (o.bodyExtra) body.push(...o.bodyExtra);
    const hpy = topY + neck * 0.9 - hh * 0.1, hpz = -(len * 0.5 + (o.reach === void 0 ? 0.08 : o.reach));
    body.push(T3([[0, by + hgt * 0.15, -len * 0.3], [0, (by + hgt * 0.15 + hpy) / 2 + neck * 0.1, (-len * 0.3 + hpz) / 2], [0, hpy - hh * 0.1, hpz + hl * 0.12]], nw * 0.62, nw * 0.46, col));
    const sn = o.snout || "blunt", sc = o.snoutCol === void 0 ? tint(hc, 0.85) : o.snoutCol;
    const head = [S2(hw, hh, hl * 0.62, hc, 0, 0, -hl * 0.22)];
    if (sn === "pointy") head.push(S2(hw * 0.5, hh * 0.5, hl * 0.62, sc, 0, -hh * 0.1, -hl * 0.58), S2(hw * 0.2, hh * 0.2, hw * 0.2, 1381653, 0, -hh * 0.06, -hl * 0.9));
    else if (sn === "short") head.push(S2(hw * 0.62, hh * 0.52, hl * 0.4, sc, 0, -hh * 0.2, -hl * 0.55), S2(hw * 0.3, hh * 0.16, hw * 0.16, 1774866, 0, -hh * 0.15, -hl * 0.78));
    else head.push(S2(hw * 0.8, hh * 0.55, hl * 0.42, sc, 0, -hh * 0.2, -hl * 0.62), S2(hw * 0.5, hh * 0.18, hw * 0.12, tint(sc, 0.6), 0, -hh * 0.18, -hl * 0.84));
    for (const sx of [-1, 1]) head.push(S2(hw * 0.14, hh * 0.18, hw * 0.12, eye, sx * hw * 0.4, hh * 0.12, -hl * 0.33));
    const ears = o.ears || "round", ed = o.earCol === void 0 ? dark : o.earCol;
    for (const sx of [-1, 1]) {
      if (ears === "round") head.push(S2(hw * 0.3, hh * 0.38, hw * 0.12, ed, sx * hw * 0.52, hh * 0.5, hl * 0.02, 0, 0, sx * 0.5));
      else if (ears === "long") head.push(S2(hw * 0.22, hh * 1.7, hw * 0.12, hc, sx * hw * 0.34, hh * 1, hl * 0.06, 0.2, 0, sx * 0.14), S2(hw * 0.12, hh * 1.4, hw * 0.08, ed, sx * hw * 0.34, hh * 1, hl * 0.03, 0.2, 0, sx * 0.14));
      else if (ears === "pointed") head.push(C(hw * 0.34, hh * 0.65, hw * 0.2, hc, sx * hw * 0.32, hh * 0.62, hl * 0.02, 0, 0, sx * 0.12));
      else if (ears === "floppy") head.push(B2(hw * 0.14, hh * 0.75, hw * 0.4, ed, sx * hw * 0.58, -hh * 0.05, hl * 0.02, 0, 0, sx * 0.2));
    }
    if (o.headExtra) head.push(...o.headExtra);
    const hz = Math.max(hw, hh) * 0.75, bz = Math.max(wid, hgt) * 0.62;
    const def = {
      rig: "quad",
      body,
      upper: null,
      zones: [{ n: "body", x: 0, y: by, z: -len * 0.18, r: bz, m: 1 }, { n: "body", x: 0, y: by, z: len * 0.22, r: bz * 0.97, m: 1 }, { n: "head", x: 0, y: hpy, z: hpz - hl * 0.3, r: hz, m: 2 }],
      head: { pivot: [0, hpy, hpz], parts: head, base: { x: o.headPitch || 0, y: 0, z: o.headRoll || 0 } },
      tail: o.tailParts ? { pivot: [0, by + hgt * 0.18, len * 0.5 - 0.04], parts: o.tailParts } : null,
      limbs: [],
      roll,
      baseY: 0,
      height: o.height === void 0 ? topY + neck + hh * 0.6 : o.height,
      length: len + hl * 0.9,
      radius: Math.max(wid, len) * 0.5 + 0.12,
      gait: { kind: o.gait || "trot", stride: o.stride === void 0 ? len * 1.5 + legH : o.stride, walk: o.walk === void 0 ? 1.4 : o.walk, run: o.run === void 0 ? 5.5 : o.run, bob: o.bob === void 0 ? 0.03 : o.bob }
    };
    const bound = def.gait.kind === "bound";
    let tipMin = 1e9;
    for (const sx of [-1, 1]) for (const front of [true, false]) {
      const L3 = hipY * (sx > 0 ? legR : 1), hoofH = Math.min(0.09, L3 * 0.16), x = sx * wid * 0.3;
      const parts = [
        T3([[0, 0, 0], [0, -L3 * 0.5, front ? -0.01 : 0.03], [0, -(L3 - hoofH), 0]], lw * 0.62, lw * 0.42, lc),
        B2(lw * 1.05, hoofH, lw * 1.25, hoof, 0, -L3 + hoofH / 2, -lw * 0.1)
      ];
      if (front) parts.push(S2(lw * 1.6, L3 * 0.36, lw * 1.8, col, 0, -L3 * 0.13, 0));
      else parts.push(S2(lw * (o.thigh || 1.9), L3 * (o.thigh ? 0.6 : 0.46), lw * (o.thigh || 1.9) * 1.1, col, 0, -L3 * 0.17, 0.02));
      const ph = bound ? front ? 0 : 0.9 : sx < 0 === front ? 0 : PI;
      const wph = (sx < 0 ? front ? 0.25 : 0 : front ? 0.75 : 0.5) * 2 * PI;
      def.limbs.push({ pivot: [x, hipY, front ? -len * 0.3 : len * 0.3], parts, ph, wph, ax: "x", amp: bound ? front ? 0.8 : 1 : 0.7, role: "leg", front });
      tipMin = Math.min(tipMin, x * Math.sin(roll) + (hipY - L3) * Math.cos(roll));
    }
    def.baseY = roll ? -tipMin : 0;
    return def;
  }
  function biped(o) {
    const [tw, th, td] = o.torso, [hw, hh, hd] = o.head;
    const col = o.col, legCol = o.legCol === void 0 ? col : o.legCol, armCol = o.armCol === void 0 ? col : o.armCol, headCol = o.headCol === void 0 ? col : o.headCol;
    const foot = o.foot === void 0 ? tint(legCol, 0.6) : o.foot, neck = o.neck === void 0 ? 0.1 : o.neck;
    const legL = o.legL, legW = o.legW, armL = o.armL, armW = o.armW, hand = o.hand || armW * 1.6;
    const stoop = o.stoop || 0, blocky = !!o.blocky;
    const body = o.torsoParts ? o.torsoParts.slice() : [blocky ? B2(tw, th, td, col, 0, th / 2, 0) : S2(tw, th, td, col, 0, th * 0.5, 0)];
    if (!blocky && !o.torsoParts) body.push(S2(tw * 0.9, th * 0.4, td * 0.95, tint(col, 0.9), 0, th * 0.12, 0));
    if (o.bodyExtra) body.push(...o.bodyExtra);
    const head = [blocky ? B2(hw, hh, hd, headCol, 0, 0, -hd * 0.2) : S2(hw, hh, hd, headCol, 0, 0, -hd * 0.2)];
    if (o.headExtra) head.push(...o.headExtra);
    const def = {
      rig: "biped",
      body,
      upper: { pivot: [0, legL, 0], pitch: -stoop },
      head: { pivot: [0, th + neck, -td * 0.18 - (o.headFwd || 0)], parts: head, base: { x: o.headPitch === void 0 ? stoop * 0.6 : o.headPitch, y: 0, z: 0 } },
      tail: o.tailParts ? { pivot: [0, th * 0.1, td * 0.4], parts: o.tailParts } : null,
      limbs: [],
      roll: 0,
      baseY: 0,
      height: o.height === void 0 ? legL + (th + neck + hh) * Math.cos(stoop) : o.height,
      length: Math.max(td, 0.5) + (o.reach || 0.4),
      radius: Math.max(tw, 0.6) * 0.5 + 0.2,
      gait: { kind: "biped", stride: o.stride === void 0 ? legL * 1.7 : o.stride, walk: o.walk === void 0 ? 1.2 : o.walk, run: o.run === void 0 ? 4.5 : o.run, bob: o.bob === void 0 ? 0.04 : o.bob }
    };
    const cs = Math.cos(stoop), sn = Math.sin(stoop), hdz = -(th + neck) * sn - td * 0.18 - (o.headFwd || 0) - hd * 0.2;
    def.zones = [
      { n: "body", x: 0, y: legL + th * 0.5 * cs, z: -th * 0.5 * sn, r: Math.max(tw, td) * 0.7, m: 1 },
      { n: "legs", x: 0, y: legL * 0.5, z: 0, r: Math.max(legW * 3, o.hipW * 1.4), m: 0.7 },
      { n: "head", x: 0, y: legL + (th + neck) * cs, z: hdz, r: Math.max(hw, hh, hd) * 0.75, m: 2 },
      ...o.zonesExtra || []
    ];
    const legPart = (L3) => blocky ? [B2(legW * 2, L3, legW * 2, legCol, 0, -L3 / 2, 0), B2(legW * 2.3, 0.14, legW * 3.2, foot, 0, -L3 + 0.07, -legW * 0.6)] : [T3([[0, 0, 0], [0, -L3 * 0.5, -0.04], [0, -L3 + 0.08, 0]], legW, legW * 0.7, legCol), B2(legW * 2.2, 0.1, legW * 3.4, foot, 0, -L3 + 0.05, -legW * 0.8)];
    const armPart = (sx) => {
      const p = blocky ? [B2(armW * 2, armL, armW * 2, armCol, 0, -armL / 2, 0), B2(hand, hand, hand, tint(armCol, 0.85), 0, -armL - hand * 0.3, 0)] : [T3([[0, 0, 0], [0, -armL * 0.5, -armL * 0.05], [0, -armL, -armL * 0.03]], armW, armW * 0.8, armCol), S2(hand, hand * 1.2, hand, tint(armCol, 0.85), 0, -armL - hand * 0.2, -armL * 0.03)];
      if (o.armExtra) p.push(...o.armExtra(sx, armL));
      return p;
    };
    for (const sx of [-1, 1]) {
      def.limbs.push({ pivot: [sx * o.hipW, legL, 0], parts: legPart(legL), ph: sx < 0 ? 0 : PI, ax: "x", amp: 0.6, role: "leg" });
      def.limbs.push({ pivot: [sx * (tw / 2 + armW * 0.6), th * 0.9, 0], parts: armPart(sx), ph: sx < 0 ? PI : 0, ax: "x", amp: o.armSwing === void 0 ? 0.5 : o.armSwing, role: "arm", up: true });
    }
    return def;
  }
  var PI;
  var init_rigs = __esm({
    "common/creatures/rigs.js"() {
      init_geo3();
      PI = Math.PI;
    }
  });

  // common/creatures/animals.js
  function deer(v) {
    const stag = (v | 0) % 2 === 0, col = stag ? 10119739 : 11764047, cream = 15853784, bone = 14208436;
    const len = 1.4, by = 0.85 + 0.275;
    const head = [];
    if (stag) for (const sx of [-1, 1]) {
      head.push(
        T3([[sx * 0.06, 0.1, 0.02], [sx * 0.12, 0.35, 0], [sx * 0.2, 0.6, -0.06], [sx * 0.2, 0.86, -0.12]], 0.028, 0.012, bone),
        T3([[sx * 0.12, 0.35, 0], [sx * 0.2, 0.46, -0.13], [sx * 0.22, 0.6, -0.22]], 0.02, 0.01, bone),
        T3([[sx * 0.2, 0.6, -0.06], [sx * 0.32, 0.7, -0.05], [sx * 0.38, 0.84, -0.07]], 0.02, 0.01, bone)
      );
    }
    const body = [S2(0.3, 0.32, 0.1, cream, 0, by + 0.05, len * 0.5 - 0.03)];
    if (!stag) for (let i = 0; i < 6; i++) body.push(S2(0.07, 0.05, 0.07, cream, (i % 2 ? 1 : -1) * 0.14, by + 0.2, -0.45 + i * 0.2));
    return quadruped({ len, wid: 0.5, hgt: 0.55, legH: 0.85, neck: 0.55, nw: 0.2, hw: 0.2, hh: 0.22, hl: 0.4, lw: 0.09, col, dark: 5913378, belly: 14271648, legCol: tint(col, 0.82), snout: "pointy", snoutCol: 7031344, ears: "round", earCol: 7031344, reach: 0.1, headExtra: head, bodyExtra: body, tailParts: [S2(0.1, 0.14, 0.1, cream, 0, -0.04, 0.05)], walk: 1.6, run: 8, stride: 2.2, height: stag ? 2.35 : 1.75 });
  }
  function wolf(v) {
    const col = pick3([7830400, 3422269, 14474456], v), len = 1.3, by = 0.6 + 0.25;
    return quadruped({
      len,
      wid: 0.42,
      hgt: 0.5,
      legH: 0.6,
      neck: 0.12,
      nw: 0.26,
      hw: 0.24,
      hh: 0.26,
      hl: 0.5,
      lw: 0.085,
      col,
      dark: tint(col, 0.5),
      belly: tint(col, 1.3),
      snout: "pointy",
      snoutCol: tint(col, 1.15),
      ears: "pointed",
      earCol: tint(col, 0.6),
      eye: 15123018,
      reach: 0.12,
      bodyExtra: [S2(0.4, 0.34, 0.4, tint(col, 1.12), 0, by + 0.1, -len * 0.28)],
      tailParts: [S2(0.16, 0.16, 0.5, col, 0, -0.14, 0.24), S2(0.13, 0.13, 0.2, tint(col, 0.5), 0, -0.2, 0.5)],
      walk: 1.7,
      run: 7.5,
      stride: 1.9
    });
  }
  function hare(v) {
    const white = (v | 0) % 2 === 1, col = white ? 15856110 : 11901566, by = 0.26 + 0.17;
    return quadruped({
      len: 0.7,
      wid: 0.34,
      hgt: 0.4,
      legH: 0.26,
      neck: 0.05,
      nw: 0.2,
      hw: 0.19,
      hh: 0.21,
      hl: 0.28,
      lw: 0.07,
      col,
      dark: white ? 2763306 : 6641485,
      belly: 15788250,
      snout: "short",
      snoutCol: tint(col, 1.1),
      ears: "long",
      earCol: white ? 2763306 : 14203048,
      reach: 0.04,
      gait: "bound",
      thigh: 3.4,
      bodyExtra: [S2(0.36, 0.4, 0.34, col, 0, by + 0.04, 0.2)],
      tailParts: [S2(0.15, 0.15, 0.15, 16184298, 0, 0, 0.07)],
      walk: 1,
      run: 6.5,
      stride: 1.5,
      bob: 0.07,
      height: 0.75
    });
  }
  function fox(v) {
    const col = (v | 0) % 2 === 0 ? 13789482 : 8093834, white = 16183782;
    return quadruped({
      len: 0.95,
      wid: 0.34,
      hgt: 0.4,
      legH: 0.4,
      neck: 0.1,
      nw: 0.22,
      hw: 0.22,
      hh: 0.22,
      hl: 0.42,
      lw: 0.07,
      col,
      dark: 2825493,
      belly: white,
      legCol: 2825493,
      hoof: 1708557,
      snout: "pointy",
      snoutCol: white,
      ears: "pointed",
      earCol: 2825493,
      reach: 0.1,
      headExtra: [S2(0.26, 0.12, 0.2, white, 0, -0.08, -0.12)],
      tailParts: [S2(0.2, 0.2, 0.5, col, 0, -0.04, 0.27), S2(0.2, 0.2, 0.18, white, 0, -0.04, 0.58)],
      walk: 1.5,
      run: 8,
      stride: 1.6
    });
  }
  function crawler(o) {
    const def = { rig: "crawl", body: o.body, upper: null, head: o.head, tail: o.tail, limbs: [], roll: 0, baseY: 0, height: o.height, length: o.length, radius: o.radius, gait: { kind: "crawl", stride: o.stride, walk: o.walk, run: o.run, bob: 0.01 } };
    return def;
  }
  function lizard(v) {
    const sand = (v | 0) % 2 === 1, col = sand ? 13732410 : 7317578, belly = sand ? 15784352 : 14868640, dark = sand ? 9063711 : 4156206;
    const body = [S2(0.3, 0.14, 0.5, col, 0, 0.15, 0.02), S2(0.24, 0.08, 0.44, belly, 0, 0.11, 0.02), B2(0.06, 0.03, 0.4, dark, 0, 0.225, 0.02)];
    for (let i = 0; i < 4; i++) body.push(C(0.04, 0.07, 0.04, dark, 0, 0.245, -0.12 + i * 0.1));
    const head = [S2(0.2, 0.12, 0.24, col, 0, 0, -0.08), S2(0.14, 0.08, 0.14, tint(col, 1.1), 0, -0.01, -0.2), S2(0.05, 0.06, 0.05, 1118481, -0.08, 0.05, -0.08), S2(0.05, 0.06, 0.05, 1118481, 0.08, 0.05, -0.08)];
    const d = crawler({ body, head: { pivot: [0, 0.16, -0.27], parts: head, base: { x: 0, y: 0, z: 0 } }, tail: { pivot: [0, 0.14, 0.27], parts: [T3([[0, 0, 0], [0, -0.01, 0.3], [0, -0.03, 0.55], [0, -0.04, 0.82]], 0.07, 0.012, col)] }, height: 0.3, length: 1.2, radius: 0.5, stride: 0.45, walk: 0.7, run: 3.2 });
    for (const sx of [-1, 1]) for (const front of [true, false]) {
      d.limbs.push({
        pivot: [sx * 0.14, 0.13, front ? -0.17 : 0.17],
        ph: sx > 0 === front ? 0 : PI2,
        ax: "y",
        amp: 0.5,
        lift: 0.3,
        liftAx: "z",
        sg: sx,
        role: "leg",
        parts: [T3([[0, 0, 0], [sx * 0.1, -0.02, 0], [sx * 0.14, -0.12, 0]], 0.03, 0.02, col), B2(0.08, 0.02, 0.1, dark, sx * 0.15, -0.13, -0.02)]
      });
    }
    return d;
  }
  function scorpion(v) {
    const black = (v | 0) % 2 === 1, col = black ? 2959919 : 14200922, dark = black ? 7154989 : 9068330, light = tint(col, 1.12);
    const body = [S2(0.42, 0.2, 0.5, col, 0, 0.24, 0.02), S2(0.36, 0.18, 0.3, light, 0, 0.27, -0.2), S2(0.05, 0.05, 0.05, 1118481, -0.06, 0.34, -0.3), S2(0.05, 0.05, 0.05, 1118481, 0.06, 0.34, -0.3)];
    for (let i = 0; i < 3; i++) body.push(B2(0.3 - i * 0.03, 0.07, 0.1, dark, 0, 0.35 - i * 0.015, 0.1 + i * 0.1));
    const d = crawler({ body, head: null, tail: { pivot: [0, 0.26, 0.3], parts: [
      T3([[0, 0, 0], [0, 0.1, 0.18], [0, 0.32, 0.3], [0, 0.55, 0.28], [0, 0.7, 0.12], [0, 0.72, -0.05]], 0.07, 0.035, col),
      C(0.07, 0.18, 0.07, 3809312, 0, 0.78, -0.13, -2.09, 0, 0)
    ] }, height: 0.95, length: 1.1, radius: 0.45, stride: 0.3, walk: 0.6, run: 2.6 });
    const dz = [-1, -0.35, 0.35, 1];
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      d.limbs.push({
        pivot: [sx * 0.17, 0.22, [-0.14, -0.02, 0.1, 0.22][i]],
        ph: i % 2 === 0 === sx > 0 ? 0 : PI2,
        ax: "y",
        amp: 0.4,
        lift: 0.35,
        liftAx: "z",
        sg: sx,
        role: "leg",
        parts: [T3([[0, 0, 0], [sx * 0.18, 0.07, dz[i] * 0.04], [sx * 0.3, -0.02, dz[i] * 0.08], [sx * 0.34, -0.22, dz[i] * 0.1]], 0.024, 0.012, dark)]
      });
    }
    for (const sx of [-1, 1]) {
      d.limbs.push({
        pivot: [sx * 0.16, 0.26, -0.34],
        ph: sx > 0 ? 0 : PI2,
        ax: "y",
        amp: 0.22,
        sg: sx,
        role: "claw",
        parts: [T3([[0, 0, 0], [sx * 0.07, 0, -0.09], [sx * 0.12, -0.02, -0.18]], 0.035, 0.028, col), S2(0.13, 0.08, 0.16, col, sx * 0.14, -0.02, -0.24), S2(0.05, 0.05, 0.14, dark, sx * 0.09, -0.02, -0.36), S2(0.05, 0.05, 0.14, dark, sx * 0.19, -0.02, -0.36)]
      });
    }
    return d;
  }
  function cow(v) {
    const brown = (v | 0) % 2 === 1, white = 15921128, dark = brown ? 9067061 : 2763306, by = 0.7 + 0.425, len = 2;
    const body = [S2(0.9, 0.5, 0.5, dark, 0.05, by + 0.18, 0.25), S2(0.88, 0.46, 0.4, dark, -0.03, by - 0.05, -0.45), S2(0.7, 0.5, 0.3, dark, 0, by + 0.2, -0.05), S2(0.3, 0.2, 0.3, 15378848, 0, 0.66, len * 0.28)];
    const head = [S2(0.27, 0.22, 0.3, dark, 0, 0.1, -0.16)];
    for (const sx of [-1, 1]) head.push(C(0.07, 0.22, 0.07, 15260864, sx * 0.21, 0.2, 0, 0, 0, -sx * 0.7));
    return quadruped({
      len,
      wid: 0.85,
      hgt: 0.85,
      legH: 0.7,
      neck: -0.28,
      nw: 0.5,
      hw: 0.4,
      hh: 0.38,
      hl: 0.52,
      lw: 0.14,
      col: white,
      dark,
      snoutCol: 15251632,
      ears: "round",
      earCol: dark,
      legCol: white,
      hoof: 3813418,
      reach: 0.05,
      bodyExtra: body,
      headExtra: head,
      tailParts: [T3([[0, 0, 0], [0, -0.2, 0.05], [0, -0.7, 0.08]], 0.03, 0.02, white), S2(0.1, 0.18, 0.1, dark, 0, -0.78, 0.08)],
      walk: 1.1,
      run: 4.5,
      stride: 1.9,
      bob: 0.02,
      height: 1.75
    });
  }
  function sheep(v) {
    const wool = pick3([15657695, 3815221, 13154458], v), by = 0.45 + 0.3, face = 3879984;
    const puffs = [[0.2, 0.12, -0.2], [-0.2, 0.12, -0.2], [0.2, 0.1, 0.25], [-0.2, 0.1, 0.25], [0, 0.3, 0], [0, 0.15, -0.45], [0, 0.12, 0.48]].map((p) => S2(0.42, 0.4, 0.42, wool, p[0], by + p[1], p[2]));
    return quadruped({
      len: 1,
      wid: 0.6,
      hgt: 0.6,
      legH: 0.45,
      neck: 0.15,
      nw: 0.25,
      hw: 0.2,
      hh: 0.22,
      hl: 0.3,
      lw: 0.07,
      col: wool,
      dark: face,
      headCol: face,
      legCol: face,
      hoof: 1906708,
      snout: "short",
      snoutCol: face,
      ears: "floppy",
      earCol: face,
      eye: 15261888,
      reach: 0.05,
      bodyExtra: puffs,
      headExtra: [S2(0.24, 0.14, 0.2, wool, 0, 0.14, 0)],
      tailParts: [S2(0.16, 0.16, 0.2, wool, 0, -0.05, 0.1)],
      walk: 1,
      run: 4.5,
      stride: 1.4,
      bob: 0.025,
      height: 1.1
    });
  }
  function ibex(v) {
    const male = (v | 0) % 2 === 0, col = 10189398, horn = 13616037, k = male ? 1 : 0.45, head = [];
    for (const sx of [-1, 1]) {
      head.push(T3([[sx * 0.07, 0.1, 0.05], [sx * 0.1, 0.1 + 0.2 * k, 0.1], [sx * 0.12, 0.1 + 0.38 * k, 0.1 + 0.18 * k], [sx * 0.1, 0.1 + 0.45 * k, 0.1 + 0.42 * k]], 0.05, 0.016, horn));
      if (male) for (let i = 1; i < 4; i++) head.push(B2(0.12, 0.025, 0.04, 9405543, sx * 0.1, 0.1 + i * 0.1, 0.07 + i * 0.07 * i * 0.5));
    }
    head.push(C(0.07, 0.16, 0.07, 4863526, 0, -0.2, -0.28, PI2, 0, 0));
    return quadruped({
      len: 1.3,
      wid: 0.45,
      hgt: 0.55,
      legH: 0.65,
      neck: 0.3,
      nw: 0.26,
      hw: 0.22,
      hh: 0.24,
      hl: 0.38,
      lw: 0.1,
      col,
      dark: 4863526,
      belly: 14206884,
      legCol: 7165243,
      snout: "short",
      snoutCol: 12098164,
      ears: "round",
      earCol: 7165243,
      reach: 0.06,
      headExtra: head,
      bodyExtra: [S2(0.2, 0.12, 0.8, 4863526, 0, 0.65 + 0.55 + 0.02, 0)],
      tailParts: [S2(0.1, 0.14, 0.1, 4863526, 0, -0.05, 0.05)],
      walk: 1.4,
      run: 7,
      stride: 1.7,
      height: 1.45
    });
  }
  function dahu() {
    const col = 8018492, by = 0.62 + 0.3, tuft = tint(col, 1.18), head = [];
    for (const sx of [-1, 1]) head.push(T3([[sx * 0.07, 0.12, 0], [sx * 0.08, 0.26, -0.03], [sx * 0.09, 0.35, 0.06]], 0.03, 0.012, 3813159));
    const fur = [];
    for (const sx of [-1, 1]) for (const z of [-0.35, 0, 0.35]) fur.push(S2(0.3, 0.3, 0.34, tuft, sx * 0.24, by + 0.04, z));
    fur.push(S2(0.34, 0.26, 0.5, tuft, 0, by + 0.28, -0.1));
    return quadruped({
      len: 1.2,
      wid: 0.55,
      hgt: 0.6,
      legH: 0.62,
      neck: 0.2,
      nw: 0.3,
      hw: 0.28,
      hh: 0.3,
      hl: 0.36,
      lw: 0.1,
      col,
      dark: 3813159,
      belly: 14140058,
      legCol: 5061159,
      snout: "short",
      snoutCol: 14140058,
      ears: "round",
      earCol: 3813159,
      eye: 1710618,
      reach: 0.06,
      legR: 0.78,
      roll: -0.42,
      headRoll: 0.4,
      headExtra: head,
      bodyExtra: fur,
      tailParts: [S2(0.22, 0.22, 0.3, tuft, 0, 0, 0.14)],
      walk: 1.1,
      run: 5,
      stride: 1.3,
      height: 1.4
    });
  }
  function dog(v) {
    const col = pick3([14262858, 3090984, 15854816], v), tan = 12024637, brown = 9067061, by = 0.4 + 0.17;
    const extra = [B2(0.24, 0.11, 0.1, 12339787, 0, by + 0.05, -0.28)];
    if ((v | 0) % 3 === 1) extra.push(S2(0.2, 0.2, 0.3, tan, 0, by - 0.12, -0.2));
    if ((v | 0) % 3 === 2) extra.push(S2(0.34, 0.2, 0.3, brown, 0.04, by + 0.08, 0.15), S2(0.3, 0.2, 0.2, brown, -0.02, by + 0.04, -0.12));
    return quadruped({
      len: 0.85,
      wid: 0.32,
      hgt: 0.34,
      legH: 0.4,
      neck: 0.14,
      nw: 0.2,
      hw: 0.2,
      hh: 0.22,
      hl: 0.34,
      lw: 0.07,
      col,
      dark: (v | 0) % 3 === 1 ? tan : tint(col, 0.55),
      snout: "short",
      snoutCol: (v | 0) % 3 === 1 ? tan : tint(col, 1.08),
      ears: "floppy",
      earCol: (v | 0) % 3 === 2 ? brown : tint(col, 0.6),
      reach: 0.08,
      legCol: (v | 0) % 3 === 1 ? tan : col,
      bodyExtra: extra,
      tailParts: [T3([[0, 0, 0], [0, 0.12, 0.1], [0, 0.28, 0.12]], 0.035, 0.02, col)],
      walk: 1.5,
      run: 6.5,
      stride: 1.2,
      height: 0.85
    });
  }
  function pigeon(v) {
    const i = (v | 0) % 3, col = [9410726, 15658730, 9268309][i], neck = [5940627, 14474453, 8150688][i], foot = 13724266;
    const body = [
      S2(0.26, 0.24, 0.42, col, 0, 0.28, 0),
      S2(0.2, 0.2, 0.18, neck, 0, 0.34, -0.14),
      B2(0.13, 0.03, 0.2, tint(col, 0.75), 0, 0.27, 0.27),
      S2(0.075, 0.18, 0.34, tint(col, 0.88), -0.125, 0.3, 0.03),
      S2(0.075, 0.18, 0.34, tint(col, 0.88), 0.125, 0.3, 0.03),
      B2(0.08, 0.02, 0.2, 3817290, -0.125, 0.35, 0.05),
      B2(0.08, 0.02, 0.2, 3817290, 0.125, 0.35, 0.05)
    ];
    const head = [
      S2(0.14, 0.14, 0.15, i === 1 ? col : tint(col, 1.05), 0, 0, -0.02),
      C(0.05, 0.1, 0.05, 4011314, 0, -0.01, -0.11, -PI2 / 2, 0, 0),
      S2(0.035, 0.035, 0.03, 15238954, -0.06, 0.02, -0.06),
      S2(0.035, 0.035, 0.03, 15238954, 0.06, 0.02, -0.06)
    ];
    const d = {
      rig: "bird",
      body,
      upper: null,
      head: { pivot: [0, 0.42, -0.17], parts: head, base: { x: 0, y: 0, z: 0 } },
      tail: null,
      limbs: [],
      roll: 0,
      baseY: 0,
      height: 0.5,
      length: 0.5,
      radius: 0.2,
      gait: { kind: "bird", stride: 0.45, walk: 0.8, run: 3, bob: 0.02 }
    };
    for (const sx of [-1, 1]) d.limbs.push({
      pivot: [sx * 0.06, 0.19, 0.02],
      ph: sx < 0 ? 0 : PI2,
      ax: "x",
      amp: 0.8,
      role: "leg",
      parts: [T3([[0, 0, 0], [0, -0.1, 0], [0, -0.18, 0]], 0.018, 0.012, foot), B2(0.07, 0.015, 0.1, foot, 0, -0.185, -0.03)]
    });
    return d;
  }
  var PI2, pick3;
  var init_animals = __esm({
    "common/creatures/animals.js"() {
      init_geo3();
      init_rigs();
      PI2 = Math.PI;
      pick3 = (list, v) => list[(v | 0) % list.length];
    }
  });

  // common/creatures/monsters.js
  function wendigo() {
    const bone = 15261900, fur = 5984842, ant = [];
    for (const sx of [-1, 1]) ant.push(
      T3([[sx * 0.1, 0.2, 0], [sx * 0.2, 0.55, 0], [sx * 0.3, 0.95, -0.05], [sx * 0.28, 1.3, -0.1]], 0.04, 0.015, bone),
      T3([[sx * 0.2, 0.55, 0], [sx * 0.4, 0.7, -0.1], [sx * 0.55, 0.9, -0.12]], 0.03, 0.012, bone),
      T3([[sx * 0.3, 0.95, -0.05], [sx * 0.5, 1.1, 0.05], [sx * 0.62, 1.3, 0.05]], 0.03, 0.012, bone)
    );
    const head = [
      ...ant,
      S2(0.13, 0.13, 0.07, 855309, -0.09, 0.05, -0.25),
      S2(0.13, 0.13, 0.07, 855309, 0.09, 0.05, -0.25),
      S2(0.06, 0.05, 0.04, 16773800, -0.09, 0.05, -0.28),
      S2(0.06, 0.05, 0.04, 16773800, 0.09, 0.05, -0.28),
      B2(0.22, 0.1, 0.22, bone, 0, -0.22, -0.15),
      B2(0.04, 0.06, 0.03, 16315624, -0.07, -0.15, -0.27),
      B2(0.04, 0.06, 0.03, 16315624, 0.07, -0.15, -0.27)
    ];
    const body = [S2(0.5, 0.3, 0.45, 7234650, 0, 1, 0)];
    for (let i = 0; i < 4; i++) body.push(B2(0.46 - i * 0.03, 0.03, 0.05, bone, 0, 0.45 + i * 0.14, -0.19), C(0.07, 0.15, 0.07, bone, 0, 0.35 + i * 0.22, 0.2));
    return biped({
      legL: 1.6,
      legW: 0.1,
      hipW: 0.22,
      torso: [0.6, 1.1, 0.4],
      armL: 1.7,
      armW: 0.08,
      hand: 0.16,
      head: [0.34, 0.46, 0.4],
      neck: 0.18,
      stoop: 0.35,
      col: fur,
      legCol: 4932669,
      headCol: bone,
      foot: 2959396,
      bodyExtra: body,
      headExtra: head,
      height: 3.8,
      walk: 1.4,
      run: 6,
      bob: 0.05,
      armExtra: (sx, L3) => [-0.05, 0, 0.05].map((dx) => C(0.035, 0.22, 0.035, 1315087, dx, -L3 - 0.24, -L3 * 0.03, PI3, 0, 0))
    });
  }
  function cursedBirch() {
    const bark = 15723488, mark = 2762274, leaf = [14727226, 8826954, 13215802];
    const trunk = [B2(0.85, 1.8, 0.75, bark, 0, 0.9, 0), B2(0.9, 0.5, 0.8, tint(bark, 0.92), 0, 0.25, 0)];
    for (let i = 0; i < 6; i++) trunk.push(B2(0.26, 0.05, 0.03, mark, (i % 3 - 1) * 0.22, 0.4 + i * 0.28, -0.39), B2(0.03, 0.05, 0.24, mark, 0.44, 0.5 + i * 0.25, i % 2 ? 0.1 : -0.15), B2(0.03, 0.05, 0.24, mark, -0.44, 0.35 + i * 0.27, i % 2 ? -0.1 : 0.15));
    const head = [
      S2(0.8, 0.7, 0.6, 15130574, 0, 0.1, -0.05),
      S2(0.17, 0.22, 0.08, 1182984, -0.2, 0.12, -0.34),
      S2(0.17, 0.22, 0.08, 1182984, 0.2, 0.12, -0.34),
      S2(0.07, 0.09, 0.05, 16751164, -0.2, 0.12, -0.38),
      S2(0.07, 0.09, 0.05, 16751164, 0.2, 0.12, -0.38),
      S2(0.3, 0.16, 0.08, 1182984, 0, -0.14, -0.34)
    ];
    [[0, 0.55, 0], [-0.3, 0.45, 0.15], [0.3, 0.5, 0.1], [0, 0.45, -0.2], [0.05, 0.8, 0.05]].forEach((p, k) => head.push(S2(0.65, 0.4, 0.65, leaf[k % 3], p[0], p[1], p[2])));
    for (const sx of [-1, 1]) head.push(T3([[sx * 0.4, 0.4, 0.1], [sx * 0.65, 0.1, 0.15], [sx * 0.7, -0.35, 0.2]], 0.03, 0.015, 3812898), S2(0.2, 0.3, 0.2, leaf[1], sx * 0.7, -0.4, 0.2));
    return biped({
      legL: 1.2,
      legW: 0.2,
      hipW: 0.3,
      torso: [0.9, 1.8, 0.8],
      torsoParts: trunk,
      armL: 1.8,
      armW: 0.14,
      hand: 0.25,
      head: [0.8, 0.7, 0.7],
      neck: 0.15,
      stoop: 0.1,
      col: bark,
      legCol: 14472902,
      armCol: 14275264,
      headCol: 15130574,
      foot: 4864554,
      headExtra: head,
      height: 4.4,
      walk: 1.1,
      run: 3.5,
      bob: 0.05,
      armExtra: (sx, L3) => [0.35, 0.55, 0.75].flatMap((t, k) => [T3([[0, -L3 * t, 0], [sx * 0.3, -L3 * t + 0.12, -0.08], [sx * 0.5, -L3 * t + 0.3, -0.14]], 0.035, 0.012, 3812898), S2(0.22, 0.16, 0.22, leaf[k], sx * 0.5, -L3 * t + 0.32, -0.14)])
    });
  }
  function sandColossus() {
    const sand = 13214826, deep = 11569749, crack = 723e4;
    const body = [
      B2(0.5, 0.6, 0.1, 16747068, 0, 0.85, -0.52),
      B2(0.7, 0.2, 0.06, 16761962, 0, 0.85, -0.57),
      B2(0.95, 0.6, 0.95, deep, -1.15, 1.4, 0),
      B2(0.95, 0.6, 0.95, deep, 1.15, 1.4, 0),
      B2(1.4, 0.35, 0.8, deep, 0, 0.1, 0)
    ];
    for (let i = 0; i < 4; i++) body.push(B2(0.05, 0.5, 0.03, crack, -0.55 + i * 0.37, 0.5 + i % 2 * 0.3, -0.51));
    const head = [B2(0.7, 0.14, 0.3, 9399870, 0, 0.22, -0.2), B2(0.5, 0.08, 0.04, 16769658, 0, 0.06, -0.33)];
    for (const sx of [-1, 1]) head.push(C(0.15, 0.32, 0.15, deep, sx * 0.22, 0.43, 0));
    return biped({
      legL: 1.4,
      legW: 0.35,
      hipW: 0.5,
      torso: [1.7, 1.6, 1],
      blocky: true,
      armL: 1.7,
      armW: 0.28,
      hand: 0.65,
      head: [0.7, 0.55, 0.6],
      neck: 0.05,
      stoop: 0.08,
      col: sand,
      legCol: 12096608,
      armCol: sand,
      headCol: sand,
      foot: 9399870,
      bodyExtra: body,
      headExtra: head,
      height: 3.9,
      walk: 1,
      run: 3,
      bob: 0.06,
      zonesExtra: [{ n: "core", x: 0, y: 1.4 + 1.6 * 0.5 + 0.05, z: -0.55, r: 0.45, m: 2.4 }]
    });
  }
  function mutantCow() {
    const col = 10208378, mag = 11553434, bone = 15260864, len = 2.8, by = 1 + 0.65;
    const body = [S2(1.35, 0.7, 0.9, mag, 0.05, by + 0.25, 0.3), S2(1.3, 0.6, 0.7, mag, -0.05, by - 0.1, -0.7), S2(0.5, 0.4, 0.5, 14248586, 0, 0.92, len * 0.28)];
    for (let i = 0; i < 6; i++) body.push(C(0.2, 0.5 - Math.abs(i - 2.5) * 0.04, 0.2, bone, 0, 2.38, -1 + i * 0.42));
    const head = [S2(0.16, 0.16, 0.1, 16722474, 0, 0.22, -0.5), S2(0.13, 0.13, 0.1, 16722474, 0.28, 0.12, -0.5), S2(0.13, 0.13, 0.1, 16722474, -0.28, 0.12, -0.5)];
    for (const sx of [-1, 1]) head.push(T3([[sx * 0.3, 0.3, 0.05], [sx * 0.6, 0.55, 0.05], [sx * 0.85, 0.95, -0.05], [sx * 0.72, 1.3, -0.25]], 0.1, 0.025, bone), C(0.09, 0.26, 0.09, 16315624, sx * 0.2, -0.38, -0.72, PI3, 0, 0));
    return quadruped({
      len,
      wid: 1.3,
      hgt: 1.3,
      legH: 1,
      neck: -0.2,
      nw: 0.7,
      hw: 0.6,
      hh: 0.55,
      hl: 0.7,
      lw: 0.2,
      col,
      dark: mag,
      snoutCol: 14248586,
      ears: "round",
      earCol: mag,
      eye: 16722474,
      legCol: 8233823,
      hoof: 2759216,
      reach: 0.05,
      bodyExtra: body,
      headExtra: head,
      tailParts: [T3([[0, 0, 0], [0, -0.3, 0.1], [0, -1, 0.2]], 0.06, 0.03, col), C(0.2, 0.38, 0.2, bone, 0, -1.2, 0.2, PI3, 0, 0)],
      walk: 1.4,
      run: 6,
      stride: 2.6,
      bob: 0.04,
      height: 3.3
    });
  }
  function rockTroll() {
    const stone = 6975608, moss = 6261315, body = [];
    [[-0.3, 0.95, 0.3], [0.25, 1.05, 0.25], [0, 0.7, 0.45]].forEach((p, i) => body.push(B2(0.5, 0.22, 0.42, stone, p[0], p[1], p[2], 0.3, 0.2 * (i - 1), 0.1 * (i - 1)), S2(0.4, 0.14, 0.38, moss, p[0], p[1] + 0.14, p[2])));
    const head = [B2(0.5, 0.1, 0.2, 5924434, 0, 0.14, -0.15), S2(0.12, 0.14, 0.12, 7174248, 0, -0.02, -0.28), S2(0.06, 0.05, 0.04, 16726586, -0.1, 0.07, -0.24), S2(0.06, 0.05, 0.04, 16726586, 0.1, 0.07, -0.24)];
    for (const sx of [-1, 1]) head.push(C(0.08, 0.24, 0.08, 15260864, sx * 0.14, -0.1, -0.22));
    return biped({
      legL: 0.9,
      legW: 0.28,
      hipW: 0.35,
      torso: [1.3, 1.2, 0.9],
      armL: 1.9,
      armW: 0.24,
      hand: 0.55,
      head: [0.6, 0.52, 0.56],
      neck: 0.08,
      stoop: 0.4,
      col: 8227448,
      legCol: 7174248,
      armCol: 8227448,
      headCol: 9082500,
      foot: 5068106,
      bodyExtra: body,
      headExtra: head,
      height: 3.2,
      walk: 1.2,
      run: 4,
      bob: 0.05,
      headFwd: 0.25,
      armExtra: (sx, L3) => [B2(0.4, 0.35, 0.4, stone, 0, -L3 - 0.12, -L3 * 0.03)]
    });
  }
  function ratKing() {
    const col = 7233108, gold = 14727226, head = [
      B2(0.2, 0.06, 0.2, gold, 0, 0.22, -0.2),
      S2(0.06, 0.06, 0.04, 16722474, -0.13, 0.1, -0.35),
      S2(0.06, 0.06, 0.04, 16722474, 0.13, 0.1, -0.35),
      B2(0.06, 0.14, 0.04, 16183260, -0.05, -0.22, -0.56),
      B2(0.06, 0.14, 0.04, 16183260, 0.05, -0.22, -0.56)
    ];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      head.push(C(0.07, 0.16, 0.07, gold, Math.cos(a) * 0.13, 0.3, -0.2 + Math.sin(a) * 0.13));
    }
    for (const sx of [-1, 1]) for (const k of [0, 1]) head.push(T3([[sx * 0.08, -0.15 + k * 0.05, -0.55], [sx * 0.35, -0.1 + k * 0.1, -0.62], [sx * 0.55, -0.18 + k * 0.15, -0.64]], 0.01, 4e-3, 14209216, true));
    return quadruped({
      len: 1.6,
      wid: 0.6,
      hgt: 0.6,
      legH: 0.45,
      neck: 0.08,
      nw: 0.35,
      hw: 0.4,
      hh: 0.38,
      hl: 0.6,
      lw: 0.1,
      col,
      dark: 3813419,
      belly: 12101780,
      headCol: 8022624,
      snout: "pointy",
      snoutCol: 12099728,
      ears: "round",
      earCol: 15247528,
      eye: 16722474,
      legCol: 9403248,
      hoof: 14192780,
      reach: 0.08,
      bodyExtra: [S2(0.55, 0.5, 0.7, col, 0, 0.45 + 0.42, 0.25), S2(0.3, 0.2, 0.3, 3813419, 0.15, 0.45 + 0.62, 0)],
      headExtra: head,
      tailParts: [T3([[0, 0, 0], [0, -0.1, 0.4], [0, -0.05, 0.9], [0, 0.15, 1.3], [0, 0.4, 1.5]], 0.05, 0.012, 14192780)],
      walk: 1.8,
      run: 8,
      stride: 1.6,
      bob: 0.03,
      height: 1.4
    });
  }
  var PI3;
  var init_monsters = __esm({
    "common/creatures/monsters.js"() {
      init_geo3();
      init_rigs();
      PI3 = Math.PI;
    }
  });

  // common/creatures/ambient-models.js
  function bird(o) {
    const { L: L3, span, col, belly, wing, tip, beak, flap } = o, head = o.head === void 0 ? col : o.head, tailC = o.tail === void 0 ? tint(col, 0.7) : o.tail;
    const body = [
      S2(L3 * 0.45, L3 * 0.4, L3, col, 0, 0, 0),
      S2(L3 * 0.4, L3 * 0.36, L3 * 0.45, belly, 0, -L3 * 0.04, -L3 * 0.18),
      B2(L3 * 0.04, L3 * 0.12, L3 * 0.04, 13672560, -L3 * 0.08, -L3 * 0.25, L3 * 0.1),
      B2(L3 * 0.04, L3 * 0.12, L3 * 0.04, 13672560, L3 * 0.08, -L3 * 0.25, L3 * 0.1)
    ];
    const hd = [
      S2(L3 * 0.3, L3 * 0.3, L3 * 0.32, head, 0, 0, -L3 * 0.05),
      C(L3 * 0.11, L3 * 0.24, L3 * 0.11, beak, 0, -L3 * 0.02, -L3 * 0.28, -PI4 / 2, 0, 0),
      S2(L3 * 0.06, L3 * 0.06, L3 * 0.05, 1118481, -L3 * 0.12, L3 * 0.04, -L3 * 0.1),
      S2(L3 * 0.06, L3 * 0.06, L3 * 0.05, 1118481, L3 * 0.12, L3 * 0.04, -L3 * 0.1)
    ];
    const d = {
      rig: "bird",
      body,
      upper: null,
      head: { pivot: [0, L3 * 0.13, -L3 * 0.48], parts: hd, base: { x: 0, y: 0, z: 0 } },
      tail: { pivot: [0, 0, L3 * 0.48], parts: [B2(L3 * 0.3, L3 * 0.02, L3 * (o.tailLen || 0.5), tailC, 0, 0, L3 * (o.tailLen || 0.5) * 0.5), B2(L3 * 0.18, L3 * 0.02, L3 * 0.2, tint(tailC, 0.85), 0, 0, L3 * (o.tailLen || 0.5) * 0.9)] },
      limbs: [],
      roll: 0,
      baseY: 0,
      height: L3 * 0.7,
      length: L3 * 1.5,
      radius: span * 0.5,
      gait: { kind: "fly", stride: 1, walk: o.cruise, run: o.cruise * 1.6, bob: L3 * 0.05, flap }
    };
    for (const sx of [-1, 1]) d.limbs.push({
      pivot: [sx * L3 * 0.18, L3 * 0.08, -L3 * 0.05],
      ph: 0,
      ax: "z",
      amp: 0.85,
      sg: sx,
      role: "wing",
      parts: [S2(span * 0.5, L3 * 0.07, L3 * 0.5, wing, sx * span * 0.25, 0, L3 * 0.05), S2(span * 0.26, L3 * 0.05, L3 * 0.36, tip, sx * span * 0.56, 0, L3 * 0.12)]
    });
    return d;
  }
  function sparrow(v) {
    const i = (v | 0) % 3;
    return bird({ L: 0.3, span: 0.5, col: [10123861, 6262736, 12729138][i], belly: [14207144, 15786080, 14183002][i], wing: [8018490, 4157360, 10496548][i], tip: [4864554, 2771584, 6298136][i], beak: 14200928, flap: 9, cruise: 7 });
  }
  function crow(v) {
    const g = (v | 0) % 2 === 1;
    return bird({ L: 0.5, span: 0.95, col: g ? 9080212 : 2500140, belly: g ? 10132900 : 3421242, wing: g ? 2763312 : 1842210, tip: 1118484, head: g ? 2763312 : 2500140, beak: 1447450, flap: 4.5, cruise: 9 });
  }
  function gull() {
    return bird({ L: 0.55, span: 1.2, col: 15856110, belly: 16777215, wing: 11844806, tip: 2764083, beak: 15777856, tail: 15856110, flap: 3.2, cruise: 9 });
  }
  function eagle() {
    return bird({ L: 0.9, span: 2.3, col: 7031343, belly: 9071176, wing: 5847327, tip: 2759182, head: 15855590, beak: 15777856, tailLen: 0.55, flap: 1.8, cruise: 12 });
  }
  function parrot(v) {
    const i = (v | 0) % 3;
    return bird({
      L: 0.45,
      span: 0.7,
      col: [4177754, 14172207, 3112920][i],
      belly: [9428826, 15231562, 16109642][i],
      wing: [3120970, 3108824, 2056120][i],
      tip: [2060090, 16109642, 999304][i],
      head: [14172207, 14172207, 3112920][i],
      beak: 2763306,
      tailLen: 0.9,
      tail: [3120970, 3108824, 16109642][i],
      flap: 7,
      cruise: 8
    });
  }
  function fish(o) {
    const { L: L3, col, belly, fin } = o;
    const body = [
      S2(L3 * 0.3, L3 * 0.34, L3 * 0.8, col, 0, 0, -L3 * 0.04),
      S2(L3 * 0.24, L3 * 0.2, L3 * 0.7, belly, 0, -L3 * 0.1, -L3 * 0.04),
      S2(L3 * 0.12, L3 * 0.3, L3 * 0.22, fin, 0, L3 * 0.22, L3 * 0.05),
      S2(L3 * 0.06, L3 * 0.06, L3 * 0.05, 1118481, -L3 * 0.13, L3 * 0.07, -L3 * 0.3),
      S2(L3 * 0.06, L3 * 0.06, L3 * 0.05, 1118481, L3 * 0.13, L3 * 0.07, -L3 * 0.3)
    ];
    if (o.stripe) for (let i = 0; i < 3; i++) body.push(S2(L3 * 0.32, L3 * 0.36, L3 * 0.06, o.stripe, 0, 0, -L3 * 0.2 + i * L3 * 0.16));
    const d = {
      rig: "fish",
      body,
      upper: null,
      head: null,
      tail: { pivot: [0, 0, L3 * 0.34], parts: [S2(L3 * 0.05, L3 * 0.42, L3 * 0.3, fin, 0, 0, L3 * 0.14), S2(L3 * 0.05, L3 * 0.2, L3 * 0.2, tint(fin, 0.85), 0, 0, L3 * 0.02)] },
      limbs: [],
      roll: 0,
      baseY: 0,
      height: L3 * 0.5,
      length: L3 * 1.2,
      radius: L3 * 0.5,
      gait: { kind: "swim", stride: 1, walk: o.cruise, run: o.cruise * 2.5, bob: 0 }
    };
    for (const sx of [-1, 1]) d.limbs.push({ pivot: [sx * L3 * 0.13, -L3 * 0.06, -L3 * 0.14], ph: 0, ax: "z", amp: 0.4, sg: sx, role: "fin", parts: [S2(L3 * 0.26, L3 * 0.03, L3 * 0.18, fin, sx * L3 * 0.12, 0, L3 * 0.04)] });
    return d;
  }
  function fishSmall(v) {
    const i = (v | 0) % 3;
    return fish({ L: 0.4, col: [16747068, 4891608, 16109642][i], belly: [16769200, 13625589, 16773808][i], fin: [15886876, 3112888, 15247402][i], stripe: i === 0 ? 16184298 : 0, cruise: 1.4 });
  }
  function fishBig(v) {
    const s = (v | 0) % 2 === 1;
    return fish({ L: 1, col: s ? 15237226 : 12109004, belly: s ? 16175296 : 15659765, fin: s ? 13130314 : 8359062, cruise: 2.2 });
  }
  function insect(o) {
    const { L: L3, span, col, wing, flap } = o, body = o.body || [];
    const d = {
      rig: "bird",
      body: [S2(L3 * 0.34, L3 * 0.34, L3 * 0.55, col, 0, 0, -L3 * 0.2), S2(L3 * 0.3, L3 * 0.3, L3 * 0.3, o.headCol || col, 0, 0, -L3 * 0.55), ...body],
      upper: null,
      head: null,
      tail: null,
      limbs: [],
      roll: 0,
      baseY: 0,
      height: L3 * 0.5,
      length: Math.max(L3, span * 0.7),
      radius: span * 0.5,
      gait: { kind: "fly", stride: 1, walk: o.cruise, run: o.cruise * 2, bob: L3 * 0.03, flap }
    };
    for (const sx of [-1, 1]) for (const w of o.wings) {
      d.limbs.push({
        pivot: [sx * L3 * 0.12, L3 * 0.14, (w.z || 0) * L3],
        ph: w.ph || 0,
        ax: "z",
        amp: 0.9,
        sg: sx,
        role: "wing",
        parts: [S2(span * w.w, L3 * 0.03, L3 * w.d, w.c || wing, sx * span * w.w * 0.5, 0, L3 * w.off), ...w.spot ? [S2(span * w.w * 0.3, L3 * 0.035, L3 * w.d * 0.3, w.spot, sx * span * w.w * 0.55, 0, L3 * w.off)] : []]
      });
    }
    return d;
  }
  function butterfly(v) {
    const i = (v | 0) % 3, c = [15764010, 4890856, 16113744][i], dk = [2759184, 1714778, 8018458][i];
    return insect({
      L: 0.16,
      span: 0.34,
      col: 2760728,
      wing: c,
      flap: 8,
      cruise: 2,
      wings: [{ w: 0.5, d: 1.3, off: -0.5, c, spot: dk }, { w: 0.34, d: 0.9, off: 0.45, c: dk }],
      body: [S2(L2(0.06), L2(0.06), L2(0.4), 2760728, 0, 0, L2(0.2))]
    });
  }
  function bee() {
    const L3 = 0.1;
    return insect({
      L: L3,
      span: 0.13,
      col: 2763306,
      headCol: 2763306,
      wing: 15266040,
      flap: 30,
      cruise: 3.5,
      wings: [{ w: 0.5, d: 0.9, off: -0.1 }],
      body: [S2(L3 * 0.34, L3 * 0.34, L3 * 0.5, 16107562, 0, 0, L3 * 0.3), B2(L3 * 0.36, L3 * 0.36, L3 * 0.07, 2763306, 0, 0, L3 * 0.28), B2(L3 * 0.34, L3 * 0.34, L3 * 0.07, 2763306, 0, 0, L3 * 0.45)]
    });
  }
  function dragonfly(v) {
    const r = (v | 0) % 2 === 1, c = r ? 14172207 : 3121104, L3 = 0.3;
    return insect({
      L: L3,
      span: 0.36,
      col: c,
      headCol: tint(c, 1.15),
      wing: 14477554,
      flap: 22,
      cruise: 4,
      wings: [{ w: 0.5, d: 0.7, off: -0.25 }, { w: 0.5, d: 0.7, off: 0.2, ph: PI4 / 2 }],
      body: [T3([[0, 0, L3 * 0.1], [0, 0, L3 * 0.55], [0, 0, L3 * 1]], L3 * 0.07, L3 * 0.025, c)]
    });
  }
  function firefly() {
    const L3 = 0.06;
    return insect({ L: L3, span: 0.07, col: 3811866, wing: 10127978, flap: 14, cruise: 0.8, wings: [{ w: 0.5, d: 0.8, off: -0.1 }], body: [S2(L3 * 0.4, L3 * 0.4, L3 * 0.5, 14217280, 0, 0, L3 * 0.4)] });
  }
  var PI4, L2;
  var init_ambient_models = __esm({
    "common/creatures/ambient-models.js"() {
      init_geo3();
      PI4 = Math.PI;
      L2 = (k) => 0.16 * k;
    }
  });

  // common/creatures/spider.js
  function spider(v) {
    const i = (v | 0) % 3, dark = [3811874, 1512730, 8222054][i], mark = [11545130, 9051421, 4868674][i], eyeC = [14830411, 16437836, 1907994][i];
    const leg = tint(dark, 1.15), fang = 15260864;
    const abd = [
      S2(1.9, 1.6, 2.2, dark, 0, 0, 0.9),
      S2(0.9, 0.7, 0.9, tint(dark, 1.1), 0, -0.1, 2),
      S2(0.55, 0.22, 0.75, mark, 0, 0.72, 0.7),
      S2(0.4, 0.2, 0.4, mark, 0, 0.62, 1.35),
      S2(0.2, 0.2, 0.26, tint(dark, 0.7), 0, -0.05, 2.45)
    ];
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) abd.push(S2(0.14, 0.1, 0.3, tint(dark, 1.45), sx * (0.55 + k * 0.1), 0.35 - k * 0.2, 0.4 + k * 0.45));
    const body = [S2(1.25, 0.95, 1.35, tint(dark, 1.05), 0, 1.2, -0.65), S2(0.6, 0.45, 0.5, dark, 0, 1.15, 0.12)];
    const head = [
      S2(0.34, 0.38, 0.32, dark, -0.26, -0.08, 0),
      S2(0.34, 0.38, 0.32, dark, 0.26, -0.08, 0),
      C(0.16, 0.55, 0.16, fang, -0.26, -0.5, -0.06, PI5, 0, 0),
      C(0.16, 0.55, 0.16, fang, 0.26, -0.5, -0.06, PI5, 0, 0),
      S2(0.24, 0.24, 0.2, eyeC, -0.2, 0.3, -0.2),
      S2(0.24, 0.24, 0.2, eyeC, 0.2, 0.3, -0.2),
      S2(0.12, 0.12, 0.1, eyeC, -0.42, 0.22, -0.12),
      S2(0.12, 0.12, 0.1, eyeC, 0.42, 0.22, -0.12),
      S2(0.1, 0.1, 0.09, eyeC, -0.1, 0.5, -0.12),
      S2(0.1, 0.1, 0.09, eyeC, 0.1, 0.5, -0.12),
      T3([[-0.55, -0.05, 0.05], [-0.7, -0.35, -0.2], [-0.62, -0.7, -0.35]], 0.07, 0.04, leg),
      // pédipalpes
      T3([[0.55, -0.05, 0.05], [0.7, -0.35, -0.2], [0.62, -0.7, -0.35]], 0.07, 0.04, leg)
    ];
    const d = {
      rig: "crawl",
      body,
      upper: null,
      head: { pivot: [0, 1.15, -1.3], parts: head, base: { x: 0, y: 0, z: 0 } },
      tail: { pivot: [0, 1.25, 0.2], parts: abd },
      zones: [{ n: "abdomen", x: 0, y: 1.3, z: 1.1, r: 1.05, m: 1.2 }, { n: "body", x: 0, y: 1.2, z: -0.65, r: 0.75, m: 1.3 }, { n: "head", x: 0, y: 1.15, z: -1.3, r: 0.5, m: 2 }],
      limbs: [],
      roll: 0,
      baseY: 0,
      height: 2.3,
      length: 4,
      radius: 2.5,
      gait: { kind: "crawl", stride: 1.9, walk: 2.2, run: 7, bob: 0.03 }
    };
    const fz = [-1, -0.35, 0.35, 1];
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
      const z = fz[k];
      d.limbs.push({
        pivot: [sx * 0.5, 1.2, -1.2 + k * 0.38],
        ph: k % 2 === 0 === sx > 0 ? 0 : PI5,
        ax: "y",
        amp: 0.3,
        lift: 0.3,
        liftAx: "z",
        sg: sx,
        role: "leg",
        parts: [
          T3([[0, 0, 0], [sx * 0.9, 0.7, z * 0.5], [sx * 1.7, 0.2, z * 1.1], [sx * 2.3, -1.2, z * 1.4]], 0.11, 0.04, leg),
          S2(0.26, 0.26, 0.26, tint(dark, 1.3), sx * 0.9, 0.7, z * 0.5),
          S2(0.2, 0.2, 0.2, tint(dark, 1.3), sx * 1.7, 0.2, z * 1.1),
          B2(0.12, 0.05, 0.12, tint(dark, 0.7), sx * 2.3, -1.2, z * 1.4)
        ]
      });
    }
    return d;
  }
  var PI5;
  var init_spider = __esm({
    "common/creatures/spider.js"() {
      init_geo3();
      PI5 = Math.PI;
    }
  });

  // common/creatures/glb.js
  function cloneSkinned(THREE2, root2) {
    const clone2 = root2.clone(true), src = [], dst = [];
    root2.traverse((o) => {
      if (o.isSkinnedMesh) src.push(o);
    });
    clone2.traverse((o) => {
      if (o.isSkinnedMesh) dst.push(o);
    });
    for (let i = 0; i < src.length; i++) {
      const s = src[i], d = dst[i], bones = s.skeleton.bones.map((b) => clone2.getObjectByName(b.name));
      d.skeleton = new THREE2.Skeleton(bones, s.skeleton.boneInverses);
      d.bind(d.skeleton, s.bindMatrix);
    }
    return clone2;
  }
  function staticDef(THREE2, id) {
    const spec = LIBRARY[id], m = store2(THREE2).done.get(id);
    if (!m || !m.static) throw new Error("createCreature(" + id + ") : mod\xE8le pas encore charg\xE9 : appelle loadLibrary(THREE, ['" + id + "']) et attends la promesse");
    const H = m.height, L3 = m.length;
    return { geo: m.geo, lodGeo: m.lodGeo || null, limbGeos: m.limbGeos || [], tris: m.tris, def: {
      rig: "static",
      body: [],
      upper: null,
      head: null,
      tail: null,
      limbs: m.limbDefs || [],
      roll: 0,
      baseY: 0,
      height: H,
      length: L3,
      radius: Math.max(L3, H) * 0.45,
      zones: [{ n: "body", x: 0, y: H * 0.5, z: -L3 * 0.12, r: H * 0.34, m: 1 }, { n: "body", x: 0, y: H * 0.5, z: L3 * 0.22, r: H * 0.33, m: 1 }, { n: "head", x: 0, y: H * 0.78, z: -L3 * 0.4, r: H * 0.17, m: 2 }],
      gait: { kind: spec.gait, stride: spec.stride, walk: spec.walk, run: spec.run, bob: Math.max(0.02, L3 * spec.bob), sway: spec.sway }
    } };
  }
  function createGlbCreature(THREE2, id, opts) {
    const o = opts || {}, spec = LIBRARY[id], m = store2(THREE2).done.get(id);
    if (!spec) throw new Error("createCreature : esp\xE8ce de biblioth\xE8que inconnue \xAB " + id + " \xBB");
    if (spec.static) throw new Error("createGlbCreature : " + id + " n'a pas de squelette (cr\xE9ature ordinaire : createCreature)");
    if (!m) throw new Error("createCreature(" + id + ") : mod\xE8le pas encore charg\xE9 : appelle loadLibrary(THREE, ['" + id + "']) et attends la promesse");
    const scale = o.scale === void 0 ? 1 : o.scale, group = new THREE2.Group();
    group.name = "creature:" + id;
    const holder = new THREE2.Group();
    holder.rotation.y = m.faceFix;
    holder.scale.setScalar(m.scale * scale);
    holder.position.set(m.offset[0] * scale, m.offset[1] * scale, m.offset[2] * scale);
    group.add(holder);
    const model = cloneSkinned(THREE2, m.scene);
    holder.add(model);
    if (m.merged) {
      let carrier = null;
      const drop = [];
      model.traverse((q) => {
        if (q.isSkinnedMesh) {
          if (!carrier) carrier = q;
          else drop.push(q);
        }
      });
      for (const q of drop) q.parent.remove(q);
      carrier.geometry = m.merged.geometry;
      carrier.material = m.merged.material;
    }
    if (o.shadows !== false) model.traverse((q) => {
      if (q.isMesh) q.castShadow = true;
    });
    const mixer = new THREE2.AnimationMixer(model), actions = /* @__PURE__ */ new Map(), pick4 = (role2) => {
      for (const re of CLIPS[role2]) {
        const c = m.animations.find((a) => re.test(a.name));
        if (c) return c;
      }
      return null;
    };
    const act = (role2) => {
      if (!actions.has(role2)) {
        const c = pick4(role2);
        actions.set(role2, c ? mixer.clipAction(c) : null);
      }
      return actions.get(role2);
    };
    const H = m.height * scale, L3 = m.length * scale, hit = 1.4;
    const zones = [{ n: "body", x: 0, y: H * 0.5, z: -L3 * 0.12, r: H * 0.33 * hit, m: 1 }, { n: "body", x: 0, y: H * 0.5, z: L3 * 0.2, r: H * 0.32 * hit, m: 1 }, { n: "head", x: 0, y: H * 0.82, z: -L3 * 0.42, r: H * 0.17 * hit, m: 2 }];
    let cur2 = null, role = "", idleT = 2 + Math.random() * 6, deadT = 0, hurtT = 0;
    const fade = (r, ts, dur) => {
      const a = act(r);
      if (!a) return;
      if (r !== role) {
        a.reset();
        a.enabled = true;
        a.setEffectiveWeight(1);
        a.play();
        if (cur2 && cur2 !== a) cur2.crossFadeTo(a, dur === void 0 ? 0.25 : dur, false);
        cur2 = a;
        role = r;
      }
      a.timeScale = ts === void 0 ? 1 : ts;
    };
    const C2 = {
      group,
      id,
      name: spec.name,
      kind: "animal",
      biomes: spec.biomes.slice(),
      style: "glb",
      variant: 0,
      scale,
      speed: 0,
      anim: "idle",
      bank: 0,
      pitch: 0,
      glide: 0,
      alert: 0,
      look: null,
      parts: [],
      zones,
      hp: spec.hp,
      maxHp: spec.hp,
      dead: false,
      deadT: 0,
      removable: false,
      hurt: 0,
      resist: null,
      mass: spec.mass,
      blood: 10491928,
      hitKind: "animal",
      onDamage: null,
      onDeath: null,
      detail: 0,
      glb: true,
      legacy: spec.legacy,
      info: { height: H, length: L3, radius: Math.max(L3, H) * 0.45, triangles: m.tris, drawCalls: m.merged ? 1 : m.meshes, walkSpeed: spec.walk, runSpeed: spec.run },
      play(a, p) {
        C2.anim = a;
        C2.speed = p && p.speed !== void 0 ? p.speed : a === "run" ? spec.run : a === "walk" ? spec.walk : 0;
      },
      setSpeed(v) {
        C2.speed = v;
        C2.anim = v < 0.05 ? "idle" : v > spec.walk * 1.6 ? "run" : "walk";
      },
      face(dx, dz) {
        group.rotation.y = Math.atan2(-dx, -dz);
      },
      rebase(dx, dz) {
        group.position.x -= dx;
        group.position.z -= dz;
      },
      lookAt(x, z, w) {
        C2.look = { x, z, w: w === void 0 ? 1 : w };
      },
      lookOff() {
        C2.look = null;
      },
      damage(amount, info) {
        if (C2.dead || amount <= 0) return false;
        C2.hp -= amount;
        C2.hurt = 1;
        hurtT = 0.7;
        if (C2.onDamage) C2.onDamage(amount, info || null);
        if (C2.hp <= 0) {
          C2.kill(info);
          return true;
        }
        return false;
      },
      /** Mort : l'animation Death du pack (reste couché), puis disparition après `corpse` secondes. */
      kill(info) {
        if (C2.dead) return;
        C2.dead = true;
        C2.hp = 0;
        C2.speed = 0;
        C2.alert = 0;
        C2.look = null;
        C2.anim = "dead";
        deadT = 0;
        if (C2.detail !== 0) C2.setDetail(0);
        const a = act("death");
        if (a) {
          a.reset();
          a.setLoop(THREE2.LoopOnce, 1);
          a.clampWhenFinished = true;
          a.enabled = true;
          a.setEffectiveWeight(1);
          a.play();
          if (cur2 && cur2 !== a) cur2.crossFadeTo(a, 0.12, false);
          cur2 = a;
          role = "death";
        }
        if (C2.onDeath) C2.onDeath(info || null);
      },
      detach() {
        return null;
      },
      detachables() {
        return [];
      },
      // un modèle à squelette ne perd pas de membre (le gore garde ses gerbes et ses flaques)
      setDetail(level) {
        if (level === C2.detail) return;
        C2.detail = level;
        group.visible = level !== -1;
      },
      detailByDistance(d, near, far) {
        const n = near === void 0 ? 70 : near, f = far === void 0 ? 200 : far;
        C2.setDetail(C2.dead ? 0 : d < (C2.detail === 0 ? n * 1.12 : n) ? 0 : d < f ? 1 : -1);
      },
      update(dt) {
        if (C2.detail !== 0) return;
        if (C2.dead) {
          deadT += dt;
          C2.deadT = deadT;
          mixer.update(dt);
          const corpse = 12;
          if (deadT > corpse - 1.5) {
            const sh = clamp14((corpse - deadT) / 1.5, 0, 1);
            holder.scale.setScalar(m.scale * scale * sh);
          }
          if (deadT > corpse) C2.removable = true;
          return;
        }
        C2.hurt = C2.hurt > 0 ? Math.max(0, C2.hurt - dt * 4) : 0;
        const sp = C2.speed;
        if (hurtT > 0 && sp < 0.3 && act("hit")) {
          hurtT = 0;
          const a = act("hit");
          a.reset();
          a.setLoop(THREE2.LoopOnce, 1);
          a.clampWhenFinished = false;
          a.enabled = true;
          a.setEffectiveWeight(1);
          a.play();
          if (cur2 && cur2 !== a) cur2.crossFadeTo(a, 0.1, false);
          cur2 = a;
          role = "hit";
          idleT = 0.6;
        } else if (role === "hit" && cur2 && cur2.isRunning() && sp < 0.3) {
        } else if (sp > spec.walk * 1.6) fade("run", clamp14(sp / spec.run, 0.6, 1.7));
        else if (sp > 0.1) fade("walk", clamp14(sp / spec.walk, 0.5, 1.8));
        else {
          idleT -= dt;
          if (role === "idle" || role === "idle2" || role === "eat") {
            if (idleT <= 0) {
              idleT = 4 + Math.random() * 8;
              const r = Math.random();
              fade(spec.graze && r < 0.35 && act("eat") ? "eat" : r < 0.6 && act("idle2") ? "idle2" : "idle");
            } else fade(role);
          } else {
            fade("idle");
            idleT = 3 + Math.random() * 6;
          }
        }
        mixer.update(dt);
      },
      dispose() {
        mixer.stopAllAction();
        if (group.parent) group.parent.remove(group);
      }
    };
    fade("idle");
    mixer.update(Math.random() * 3);
    return C2;
  }
  var TAU4, clamp14, LIBRARY, FARM, DINO, S3, CLIPS, stores, store2;
  var init_glb2 = __esm({
    "common/creatures/glb.js"() {
      TAU4 = Math.PI * 2;
      clamp14 = (v, a, b) => v < a ? a : v > b ? b : v;
      LIBRARY = {
        lib_cow: { name: "Vache", file: "assets/bibliotheque/animaux-animes/Cow.glb", len: 2.3, walk: 1.1, run: 6, hp: 110, mass: 600, graze: true, behaves: "cow", biomes: ["plains"], legacy: "cow" },
        lib_bull: { name: "Taureau", file: "assets/bibliotheque/animaux-animes/Bull.glb", len: 2.6, walk: 1.2, run: 7, hp: 170, mass: 900, graze: true, behaves: "cow", biomes: ["plains"], legacy: "bull" },
        lib_deer: { name: "Cerf", file: "assets/bibliotheque/animaux-animes/Deer.glb", len: 1.9, walk: 1.5, run: 9, hp: 45, mass: 90, graze: true, behaves: "deer", biomes: ["taiga", "birch"], legacy: "deer" },
        lib_stag: { name: "Cerf majestueux", file: "assets/bibliotheque/animaux-animes/Stag.glb", len: 2.2, walk: 1.5, run: 9, hp: 70, mass: 160, graze: true, behaves: "deer", biomes: ["taiga", "birch"], legacy: "stag" },
        lib_horse: { name: "Cheval", file: "assets/bibliotheque/animaux-animes/Horse.glb", len: 2.5, walk: 1.6, run: 9, hp: 100, mass: 450, graze: true, behaves: "deer", biomes: ["plains"], legacy: "horse" },
        lib_horse_white: { name: "Cheval blanc", file: "assets/bibliotheque/animaux-animes/Horse_White.glb", len: 2.5, walk: 1.6, run: 9, hp: 100, mass: 450, graze: true, behaves: "deer", biomes: ["plains"], legacy: "horse" },
        lib_donkey: { name: "\xC2ne", file: "assets/bibliotheque/animaux-animes/Donkey.glb", len: 2, walk: 1.3, run: 7, hp: 70, mass: 250, graze: true, behaves: "cow", biomes: ["desert", "plains"], legacy: "donkey" },
        lib_alpaca: { name: "Alpaga", file: "assets/bibliotheque/animaux-animes/Alpaca.glb", len: 1.6, walk: 1.2, run: 6, hp: 55, mass: 70, graze: true, behaves: "sheep", biomes: ["mountain", "desert"], legacy: "alpaca" },
        lib_fox: { name: "Renard", file: "assets/bibliotheque/animaux-animes/Fox.glb", len: 1.1, walk: 1.4, run: 8, hp: 16, mass: 9, graze: false, behaves: "fox", biomes: ["birch", "taiga"], legacy: "fox" },
        lib_wolf: { name: "Loup", file: "assets/bibliotheque/animaux-animes/Wolf.glb", len: 1.5, walk: 1.7, run: 8, hp: 50, mass: 45, graze: false, behaves: "wolf", biomes: ["taiga"], legacy: "wolf" },
        lib_husky: { name: "Husky", file: "assets/bibliotheque/animaux-animes/Husky.glb", len: 1.1, walk: 1.5, run: 7, hp: 45, mass: 25, graze: false, behaves: "dog", biomes: ["city"], legacy: "husky" },
        lib_shiba: { name: "Shiba Inu", file: "assets/bibliotheque/animaux-animes/ShibaInu.glb", len: 0.95, walk: 1.4, run: 7, hp: 30, mass: 12, graze: false, behaves: "dog", biomes: ["city"], legacy: "shiba" }
      };
      FARM = "assets/bibliotheque/animaux-ferme-statiques/";
      DINO = "assets/bibliotheque/dinosaures-statiques/";
      S3 = (name, file, len, walk, run, hp, mass, behaves, biomes, legacy, extra) => Object.assign({ name, file, len, walk, run, hp, mass, graze: false, behaves, biomes, legacy, static: true, gait: "sway", bob: 0.025, sway: 0.09, stride: len * 0.5, flip: Math.PI, kind: "animal" }, extra);
      Object.assign(LIBRARY, {
        lib_sheep: S3("Mouton", FARM + "Sheep.glb", 1.3, 1, 5, 55, 70, "sheep", ["plains"], "sheep", { graze: true, legs: 0.28 }),
        lib_pig: S3("Cochon", FARM + "Pig.glb", 1.4, 1, 5, 70, 110, "sheep", ["plains"], "pig", { graze: true, legs: 0.28 }),
        lib_llama: S3("Lama", FARM + "Llama.glb", 1.8, 1.2, 6, 70, 150, "sheep", ["mountain", "plains"], "llama", { graze: true, legs: 0.28 }),
        lib_zebra: S3("Z\xE8bre", FARM + "Zebra.glb", 2.3, 1.5, 9, 90, 350, "deer", ["plains"], "zebra", { graze: true, legs: 0.28 }),
        lib_pug: S3("Carlin", FARM + "Pug.glb", 0.7, 1.2, 6, 25, 8, "dog", ["city"], "pug", { bob: 0.04, legs: 0.28, legAmp: 0.8 }),
        lib_para: S3("Parasaurolophus", DINO + "Parasaurolophus.glb", 7, 1.6, 6, 300, 2500, "cow", ["birch"], "dino", { graze: true, bob: 0.015, sway: 0.05 }),
        // dinosaures hostiles : les monstres de biome de Goofy (tirés au sort comme les autres, voir BIOMES[x].dinos)
        lib_trex: S3("Tyrannosaure", DINO + "Trex.glb", 10, 1.6, 7, 380, 3500, "cow", ["taiga"], "trex", { kind: "monster", bob: 0.015, sway: 0.05, blood: 8002074, resist: { ram: 0.5 } }),
        lib_raptor: S3("V\xE9lociraptor", DINO + "Velociraptor.glb", 3.2, 2.2, 11, 110, 90, "cow", ["birch"], "raptor", { kind: "monster", gait: "hop", bob: 0.04, blood: 8002074 }),
        lib_triceratops: S3("Tric\xE9ratops", DINO + "Triceratops.glb", 8, 1.4, 7, 420, 4500, "cow", ["plains"], "triceratops", { kind: "monster", bob: 0.015, sway: 0.05, blood: 8002074, resist: { bullet: 0.8, ram: 0.5 } }),
        lib_stegosaurus: S3("St\xE9gosaure", DINO + "Stegosaurus.glb", 8, 1.2, 6, 360, 3200, "cow", ["desert"], "stegosaurus", { kind: "monster", bob: 0.015, sway: 0.05, blood: 8002074, resist: { bullet: 0.7, ram: 0.5 } }),
        lib_apatosaurus: S3("Apatosaure", DINO + "Apatosaurus.glb", 20, 1.3, 5, 800, 15e3, "cow", ["mountain"], "apatosaurus", { kind: "monster", bob: 0.01, sway: 0.03, blood: 8002074, resist: { bullet: 0.5, ram: 0.4 } })
      });
      CLIPS = { idle: [/^Idle$/], idle2: [/^Idle_2$/, /^Idle_Headlow$/, /^Idle_2_HeadLow$/], walk: [/^Walk$/], run: [/^Gallop$/], eat: [/^Eating$/], hit: [/HitReact1/], death: [/^Death$/], attack: [/^Attack/] };
      stores = /* @__PURE__ */ new WeakMap();
      store2 = (THREE2) => {
        let s = stores.get(THREE2);
        if (!s) {
          s = { done: /* @__PURE__ */ new Map(), pending: /* @__PURE__ */ new Map(), loader: null, script: null };
          stores.set(THREE2, s);
        }
        return s;
      };
    }
  });

  // common/creatures/registry.js
  function resolveType(type) {
    return ALIASES[norm2(type)] || null;
  }
  function listCreatures(filter) {
    const f = filter || {};
    return Object.values(META).filter((m) => (!f.kind || m.kind === f.kind) && (!f.biome || m.biomes.includes(f.biome)) && (!f.habitat || m.habitat === f.habitat) && (f.insect === void 0 || m.insect === f.insect)).map((m) => ({ id: m.id, name: m.name, kind: m.kind, biomes: m.biomes.slice(), variants: m.variants, habitat: m.habitat, insect: m.insect, glb: m.glb }));
  }
  var ALL2, TABLE, GRAZERS, RED3, COMBAT, META, ALIASES, norm2;
  var init_registry = __esm({
    "common/creatures/registry.js"() {
      init_animals();
      init_monsters();
      init_ambient_models();
      init_spider();
      init_glb2();
      ALL2 = ["taiga", "birch", "desert", "plains", "mountain", "city"];
      TABLE = {
        // animaux
        deer: ["Cerf", "animal", ["taiga"], 2, 1, deer],
        wolf: ["Loup", "animal", ["taiga"], 3, 1, wolf],
        hare: ["Li\xE8vre", "animal", ["birch"], 2, 1, hare],
        fox: ["Renard", "animal", ["birch"], 2, 1, fox],
        lizard: ["L\xE9zard", "animal", ["desert"], 2, 1.2, lizard],
        scorpion: ["Scorpion", "animal", ["desert"], 2, 1.2, scorpion],
        cow: ["Vache", "animal", ["plains"], 2, 1, cow],
        sheep: ["Mouton", "animal", ["plains"], 3, 1, sheep],
        dahu: ["Dahu", "animal", ["mountain"], 1, 1, dahu],
        ibex: ["Bouquetin", "animal", ["mountain"], 2, 1, ibex],
        dog: ["Chien", "animal", ["city"], 3, 1, dog],
        pigeon: ["Pigeon", "animal", ["city"], 3, 1.5, pigeon],
        // araignée géante (tous les biomes)
        spider: ["Araign\xE9e g\xE9ante", "spider", ALL2, 3, 1, spider],
        // un monstre par biome
        wendigo: ["Wendigo", "monster", ["taiga"], 1, 1, wendigo],
        cursed_birch: ["Bouleau maudit", "monster", ["birch"], 1, 1, cursedBirch],
        sand_colossus: ["Colosse de sable", "monster", ["desert"], 1, 1, sandColossus],
        mutant_cow: ["Vache mutante", "monster", ["plains"], 1, 1, mutantCow],
        rock_troll: ["Troll des roches", "monster", ["mountain"], 1, 1, rockTroll],
        rat_king: ["Roi des rats", "monster", ["city"], 1, 1, ratKing],
        // faune d'ambiance (Libre) : pas rattachée à un biome du module (voir ambient.js) ; habitat 'air' ou 'water'
        sparrow: ["Oiseau chanteur", "ambient", [], 3, 1, sparrow, { habitat: "air" }],
        crow: ["Corbeau", "ambient", [], 2, 1, crow, { habitat: "air" }],
        gull: ["Mouette", "ambient", [], 1, 1, gull, { habitat: "air" }],
        eagle: ["Aigle", "ambient", [], 1, 1, eagle, { habitat: "air" }],
        parrot: ["Perroquet", "ambient", [], 3, 1, parrot, { habitat: "air" }],
        butterfly: ["Papillon", "ambient", [], 3, 1.2, butterfly, { habitat: "air", insect: true }],
        bee: ["Abeille", "ambient", [], 1, 1.6, bee, { habitat: "air", insect: true }],
        dragonfly: ["Libellule", "ambient", [], 2, 1.2, dragonfly, { habitat: "air", insect: true }],
        firefly: ["Luciole", "ambient", [], 1, 4, firefly, { habitat: "air", insect: true, unlit: true }],
        fish_small: ["Poisson", "ambient", [], 3, 1, fishSmall, { habitat: "water" }],
        fish_big: ["Grand poisson", "ambient", [], 2, 1, fishBig, { habitat: "water" }]
      };
      for (const [id, L3] of Object.entries(LIBRARY)) TABLE[id] = [L3.name, L3.kind || "animal", L3.biomes, 1, 1, null, { glb: true, glbStatic: !!L3.static }];
      GRAZERS = ["deer", "cow", "sheep", "ibex", "dahu", "hare"];
      RED3 = 10491928;
      COMBAT = {
        deer: { hp: 45, mass: 90 },
        wolf: { hp: 50, mass: 45 },
        hare: { hp: 8, mass: 4 },
        fox: { hp: 16, mass: 9 },
        lizard: { hp: 5, mass: 1 },
        scorpion: { hp: 6, mass: 1, blood: 13162554 },
        cow: { hp: 110, mass: 600 },
        sheep: { hp: 55, mass: 70 },
        ibex: { hp: 60, mass: 80 },
        dahu: { hp: 55, mass: 70 },
        dog: { hp: 45, mass: 25 },
        pigeon: { hp: 3, mass: 0.4 },
        sparrow: { hp: 2, mass: 0.05 },
        crow: { hp: 4, mass: 0.5 },
        gull: { hp: 4, mass: 0.8 },
        eagle: { hp: 12, mass: 4 },
        parrot: { hp: 3, mass: 0.4 },
        fish_small: { hp: 2, mass: 0.3, blood: 11542560 },
        fish_big: { hp: 8, mass: 6 },
        butterfly: { hp: 1, mass: 0, blood: 14211146 },
        bee: { hp: 1, mass: 0, blood: 14211146 },
        dragonfly: { hp: 1, mass: 0, blood: 14211146 },
        firefly: { hp: 1, mass: 0, blood: 14217280 },
        // boss et monstres : plus résistants, matière propre, zones de touche à taille réelle
        spider: { hp: 320, mass: 300, blood: 12111920, hit: 1, corpse: 12, resist: { bullet: 0.8 } },
        wendigo: { hp: 140, mass: 120, blood: 4853522, hit: 1, corpse: 10, resist: {} },
        cursed_birch: { hp: 220, mass: 350, blood: 14260778, hit: 1, corpse: 10, resist: { bullet: 0.8, rocket: 1.3, blade: 1.2, ram: 0.8 } },
        sand_colossus: { hp: 420, mass: 900, blood: 14725216, hit: 1, corpse: 10, resist: { bullet: 0.35, rocket: 1.1, blade: 0.6, ram: 0.5 } },
        mutant_cow: { hp: 260, mass: 800, blood: 8114490, hit: 1, corpse: 10, resist: { bullet: 0.9 } },
        rock_troll: { hp: 360, mass: 700, blood: 8030840, hit: 1, corpse: 10, resist: { bullet: 0.5, rocket: 1, blade: 0.7, ram: 0.6 } },
        rat_king: { hp: 95, mass: 60, blood: RED3, hit: 1, corpse: 10, resist: {} }
      };
      META = {};
      ALIASES = {};
      norm2 = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      for (const id of Object.keys(TABLE)) {
        const [name, kind, biomes, variants, scale, build, extra] = TABLE[id];
        META[id] = { id, name, kind, biomes, variants, scale, build, graze: GRAZERS.includes(id), habitat: extra && extra.habitat || "ground", insect: !!(extra && extra.insect), unlit: !!(extra && extra.unlit), glb: !!(extra && extra.glb), glbStatic: !!(extra && extra.glbStatic) };
        const cb = COMBAT[id] || {}, monster = kind === "monster" || kind === "spider";
        Object.assign(META[id], LIBRARY[id] ? { behaves: LIBRARY[id].behaves, legacy: LIBRARY[id].legacy, graze: !!LIBRARY[id].graze } : {});
        Object.assign(META[id], { hp: LIBRARY[id] ? LIBRARY[id].hp : cb.hp || 10, mass: LIBRARY[id] ? LIBRARY[id].mass : cb.mass === void 0 ? 10 : cb.mass, blood: LIBRARY[id] && LIBRARY[id].blood || cb.blood || RED3, resist: LIBRARY[id] && LIBRARY[id].resist || cb.resist || null, hit: cb.hit || (kind === "animal" ? 1.4 : kind === "ambient" ? 1.7 : 1), corpse: cb.corpse || (monster ? 10 : 12) });
        ALIASES[id] = id;
        if (!ALIASES[norm2(name)]) ALIASES[norm2(name)] = id;
      }
      Object.assign(ALIASES, {
        cerf: "deer",
        loup: "wolf",
        lievre: "hare",
        renard: "fox",
        lezard: "lizard",
        vache: "cow",
        mouton: "sheep",
        bouquetin: "ibex",
        chien: "dog",
        araignee: "spider",
        giant_spider: "spider",
        oiseau: "sparrow",
        moineau: "sparrow",
        corbeau: "crow",
        mouette: "gull",
        aigle: "eagle",
        perroquet: "parrot",
        poisson: "fish_small",
        papillon: "butterfly",
        abeille: "bee",
        libellule: "dragonfly",
        luciole: "firefly",
        grand_poisson: "fish_big",
        bouleau: "cursed_birch",
        colosse: "sand_colossus",
        troll: "rock_troll",
        roi_des_rats: "rat_king",
        rat: "rat_king"
      });
    }
  });

  // common/creatures/biomes.js
  function resolveBiome(name) {
    if (name === void 0 || name === null) return null;
    return ALIASES2[norm3(name)] || null;
  }
  var ALIASES2, norm3;
  var init_biomes2 = __esm({
    "common/creatures/biomes.js"() {
      ALIASES2 = {
        taiga: "taiga",
        birch: "birch",
        bouleaux: "birch",
        foret_de_bouleaux: "birch",
        birch_forest: "birch",
        desert: "desert",
        plains: "plains",
        plain: "plains",
        plaine: "plains",
        plaines: "plains",
        grassland: "plains",
        mountain: "mountain",
        mountains: "mountain",
        montagne: "mountain",
        montagnes: "mountain",
        city: "city",
        ville: "city",
        town: "city",
        urban: "city",
        // biomes de common/world (shape.js) rattachés aux six biomes du module ; ocean, beach, jungle, swamp : pas de faune
        snow: "mountain",
        badlands: "desert",
        forest: "birch",
        savanna: "plains"
      };
      norm3 = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    }
  });

  // common/creatures/flex.js
  function makeFlex(pos) {
    let y1 = 0, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < pos.length; i += 3) {
      y1 = Math.max(y1, pos[i + 1]);
      z0 = Math.min(z0, pos[i + 2]);
      z1 = Math.max(z1, pos[i + 2]);
    }
    let f0 = 1e9, f1 = -1e9;
    for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] < y1 * 0.08) {
      f0 = Math.min(f0, pos[i + 2]);
      f1 = Math.max(f1, pos[i + 2]);
    }
    if (f0 > f1) {
      f0 = f1 = (z0 + z1) / 2;
    }
    const L3 = z1 - z0, zn = f0 - L3 * 0.01, zh = f1 + L3 * 0.02, n = pos.length / 3, wh = new Float32Array(n), wt = new Float32Array(n);
    let ys = 0, c = 0;
    for (let i = 0; i < n; i++) {
      const y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      wh[i] = z < zn ? smooth4(zn, z0 + (zn - z0) * 0.05, z) : 0;
      wt[i] = z > zh ? smooth4(zh, z1, z) : 0;
      if (Math.abs(z - zn) < L3 * 0.06) {
        ys += y;
        c++;
      }
    }
    return { wh, wt, zn, zh, py: c ? ys / c : y1 * 0.5, headLen: zn - z0, tailLen: z1 - zh };
  }
  function applyFlex(flex, base, baseN, pos, nor, pitch, reach, yaw) {
    const { wh, wt, zn, zh, py } = flex;
    for (let i = 0, j = 0; i < wh.length; i++, j += 3) {
      let x = base[j], y = base[j + 1], z = base[j + 2], nx = baseN[j], ny = baseN[j + 1], nz = baseN[j + 2];
      const h2 = wh[i], t = wt[i];
      if (h2 > 0) {
        const a = pitch * h2, s = Math.sin(a), c = Math.cos(a), dy = y - py, dz = z - zn;
        y = py + dy * c - dz * s;
        z = zn + dz * c + dy * s - reach * h2;
        const oy = ny;
        ny = oy * c - nz * s;
        nz = oy * s + nz * c;
      } else if (t > 0) {
        const a = yaw * t, s = Math.sin(a), c = Math.cos(a), dz = z - zh, ox = x;
        x = ox * c + dz * s;
        z = zh - ox * s + dz * c;
        const nox = nx;
        nx = nox * c + nz * s;
        nz = -nox * s + nz * c;
      }
      pos[j] = x;
      pos[j + 1] = y;
      pos[j + 2] = z;
      nor[j] = nx;
      nor[j + 1] = ny;
      nor[j + 2] = nz;
    }
  }
  function strikePose(t, windup) {
    if (t < windup) return { pitch: 0.28 * smooth4(0, windup, t), reach: 0 };
    if (t < windup + 0.18) {
      const k = smooth4(0, 0.18, t - windup);
      return { pitch: 0.28 - 0.62 * k, reach: k };
    }
    if (t < windup + 0.63) {
      const k = 1 - smooth4(0, 0.45, t - windup - 0.18);
      return { pitch: -0.34 * k, reach: k };
    }
    return null;
  }
  var smooth4;
  var init_flex = __esm({
    "common/creatures/flex.js"() {
      smooth4 = (a, b, v) => {
        const t = Math.max(0, Math.min(1, (v - a) / (b - a || 1e-6)));
        return t * t * (3 - 2 * t);
      };
    }
  });

  // common/creatures/combat.js
  function buildZones(def, hitScale) {
    const k = hitScale || 1;
    const src = def.zones && def.zones.length ? def.zones : [{ n: "body", x: 0, y: def.height * 0.5, z: 0, r: Math.max(def.length, def.height) * 0.35, m: 1 }];
    return src.map((z) => ({ n: z.n, x: z.x, y: z.y, z: z.z, r: z.r * k, m: z.m }));
  }
  var init_combat = __esm({
    "common/creatures/combat.js"() {
    }
  });

  // common/creatures/creature.js
  function env(THREE2) {
    let e = caches.get(THREE2);
    if (!e) {
      e = { mat: new THREE2.MeshLambertMaterial({ vertexColors: true }), unlit: new THREE2.MeshBasicMaterial({ vertexColors: true }), baked: /* @__PURE__ */ new Map() };
      caches.set(THREE2, e);
    }
    return e;
  }
  function sharedMaterial(THREE2, unlit) {
    const e = env(THREE2);
    return unlit ? e.unlit : e.mat;
  }
  function bakeModel(THREE2, id, style, variant) {
    const e = env(THREE2), key3 = id + "|" + style + "|" + variant;
    let m = e.baked.get(key3);
    if (m) return m;
    if (META[id].glbStatic) {
      const st = staticDef(THREE2, id);
      m = { def: st.def, body: st.geo, head: null, tail: null, limbs: st.limbGeos, tris: st.tris, lodGeo: st.lodGeo };
      e.baked.set(key3, m);
      return m;
    }
    const def = META[id].build(variant);
    const unit = Math.max(0.035, def.height / 15);
    const bake = (parts) => bakeParts(THREE2, parts, style, unit);
    m = { def, body: bake(def.body), head: def.head ? bake(def.head.parts) : null, tail: def.tail ? bake(def.tail.parts) : null, limbs: def.limbs.map((l) => bake(l.parts)), tris: 0 };
    for (const g of [m.body, m.head, m.tail, ...m.limbs]) if (g) m.tris += g.attributes.position.count / 3;
    e.baked.set(key3, m);
    return m;
  }
  function createCreature(a, b, c) {
    let type, opts;
    if (typeof a === "string") {
      type = a;
      opts = b || {};
    } else {
      type = b;
      opts = Object.assign({ THREE: a && a.THREE }, c || {});
    }
    const THREE2 = opts.THREE || (typeof globalThis !== "undefined" ? globalThis.THREE : void 0);
    if (!THREE2) throw new Error("createCreature : THREE introuvable (passe { THREE } ou charge three.min.js avant)");
    const id = resolveType(type);
    if (!id) throw new Error("createCreature : type inconnu \xAB " + type + " \xBB (voir listCreatures())");
    const style = opts.style === "voxel" ? "voxel" : "lowpoly", meta = META[id];
    if (meta.glb && !meta.glbStatic) return createGlbCreature(THREE2, id, opts);
    const variant = (opts.variant | 0) % meta.variants, noMesh = !!opts._noMesh;
    const baked = bakeModel(THREE2, id, style, variant), def = baked.def, mat = sharedMaterial(THREE2, meta.unlit);
    const scale = (opts.scale === void 0 ? 1 : opts.scale) * (meta.scale || 1), shadows = opts.shadows !== false;
    const parts = [];
    const group = new THREE2.Group();
    group.name = "creature:" + id;
    const model = new THREE2.Group();
    model.scale.setScalar(scale);
    group.add(model);
    const rig2 = new THREE2.Group();
    rig2.position.y = def.baseY;
    rig2.rotation.z = def.roll;
    model.add(rig2);
    let upper = null;
    if (def.upper) {
      upper = new THREE2.Group();
      upper.position.set(def.upper.pivot[0], def.upper.pivot[1], def.upper.pivot[2]);
      upper.rotation.x = def.upper.pitch;
      rig2.add(upper);
    }
    const host = upper || rig2;
    const meshes = [];
    const mesh = (geo2, parent, pivot) => {
      const p = new THREE2.Group();
      if (pivot) p.position.set(pivot[0], pivot[1], pivot[2]);
      parts.push({ obj: p, geo: geo2 });
      if (!noMesh) {
        const m = new THREE2.Mesh(geo2, mat);
        m.castShadow = shadows;
        p.add(m);
        meshes.push(m);
      }
      parent.add(p);
      return p;
    };
    parts.push({ obj: host, geo: baked.body });
    if (!noMesh) {
      const bm = new THREE2.Mesh(baked.body, mat);
      bm.castShadow = shadows;
      host.add(bm);
      meshes.push(bm);
    }
    const head = baked.head ? mesh(baked.head, host, def.head.pivot) : null;
    const tail = baked.tail ? mesh(baked.tail, host, def.tail.pivot) : null;
    const hb = def.head ? def.head.base : null;
    if (head && hb) head.rotation.set(hb.x, hb.y, hb.z);
    const limbs = def.limbs.map((l, i) => ({ l, o: mesh(baked.limbs[i], l.up ? host : rig2, l.pivot), sg: l.sg === void 0 ? 1 : l.sg }));
    if ((opts._lod || opts.lod) && !baked.lod1) {
      group.updateMatrixWorld(true);
      const inv = new THREE2.Matrix4().copy(model.matrixWorld).invert();
      baked.lod1 = mergeBaked(THREE2, parts.map((p) => ({ geo: p.geo, m: new THREE2.Matrix4().multiplyMatrices(inv, p.obj.matrixWorld) })));
      if (baked.lodGeo) {
        baked.lod1.dispose();
        baked.lod1 = baked.lodGeo;
      }
      baked.lod1Tris = baked.lod1.attributes.position.count / 3;
    }
    model.updateMatrix();
    let lodObj = null;
    if (opts.lod && !noMesh) {
      lodObj = new THREE2.Mesh(baked.lod1, mat);
      lodObj.visible = false;
      model.add(lodObj);
    }
    if (!baked.zones) baked.zones = buildZones(def, meta.hit);
    const detachables = [];
    const headObj = baked.head ? parts[1].obj : null;
    const headY = def.head ? def.head.pivot[1] : 0, headZ = def.head ? def.head.pivot[2] : 0;
    const drop = headY * 0.42;
    const g = def.gait, k = g.kind, seed = Math.random() * TAU3, isQuad = def.rig === "quad";
    let cycle = seed, amp = 0, t = seed * 3, fl = seed, sw = seed;
    let lk = 0, lyaw = 0, al = 0;
    let hGone = false, tGone = false, batch = null;
    let bk = 0, pt = 0, gr = 0, grT = 3 + Math.random() * 6, grD = 0;
    const dRoll = def.deathRoll !== void 0 ? def.deathRoll : k === "crawl" ? Math.PI : k === "fly" || k === "swim" ? 3 : 1.5;
    const dLift = def.deathLift !== void 0 ? def.deathLift : k === "crawl" ? def.height * 0.95 : k === "fly" || k === "swim" ? 0 : def.height * 0.1;
    const corpse = meta.corpse;
    function deadStep(dt) {
      C2.deadT += dt;
      const fp = Math.min(1, C2.deadT / 0.55), e = fp * fp * (3 - 2 * fp);
      rig2.rotation.set(0, 0, def.roll + C2.fallSide * dRoll * e);
      rig2.position.y = def.baseY + dLift * e;
      rig2.scale.y = 1;
      if (upper) upper.rotation.set(def.upper.pitch + 0.45 * e, 0, 0);
      for (let i = 0; i < limbs.length; i++) {
        const L3 = limbs[i], o = L3.o.rotation;
        o.set(0, 0, 0);
        if (L3.gone) {
          L3.o.scale.set(0, 0, 0);
          continue;
        }
        L3.o.scale.set(1, 1, 1);
        if (L3.l.role === "arm") o.z = L3.sg * 0.5 * e;
        else if (L3.l.ax === "y") o.z = L3.sg * 0.95 * e;
        else if (L3.l.role === "wing") o.z = L3.sg * 0.15;
        else o.x = (i % 2 ? 1 : -1) * 0.35 * e;
      }
      if (head) {
        head.rotation.set(hb.x - 0.5 * e, 0, hb.z);
        head.position.y = headY;
        if (hGone) head.scale.set(0, 0, 0);
      }
      if (tail) {
        tail.rotation.set(0.2 * e, 0, 0);
        if (tGone) tail.scale.set(0, 0, 0);
      }
      if (C2.deadT > corpse - 1.5) {
        const sh = clamp15((corpse - C2.deadT) / 1.5, 0, 1);
        model.scale.setScalar(scale * sh);
        model.updateMatrix();
      }
      if (C2.deadT > corpse) C2.removable = true;
    }
    let flexMesh = null, flexData = null, strikeT = -1, strikeW = 0.6, flexed = false;
    const canFlex = !noMesh && meta.glbStatic && !limbs.length;
    function flexStep(dt, sp, moving) {
      if (strikeT >= 0) strikeT += dt;
      let pose = strikeT >= 0 ? strikePose(strikeT, strikeW) : null;
      if (strikeT >= 0 && !pose) strikeT = -1;
      if (!flexMesh) {
        const src = meshes.find((m) => m.geometry === baked.body);
        if (!src) return;
        if (!baked.flex) baked.flex = makeFlex(baked.body.attributes.position.array);
        flexData = baked.flex;
        src.geometry = baked.body.clone();
        src.geometry.userData = {};
        flexMesh = src;
      }
      const tailYaw = (moving ? Math.sin(cycle - 0.9) * 0.16 : 0) + Math.sin(t * 1.3 + seed) * 0.09;
      const head2 = pose ? pose.pitch : Math.sin(t * 0.8 + seed) * 0.04, reach = pose ? pose.reach * flexData.headLen * 0.12 : 0;
      const g2 = flexMesh.geometry, P22 = g2.attributes.position, N2 = g2.attributes.normal;
      applyFlex(flexData, baked.body.attributes.position.array, baked.body.attributes.normal.array, P22.array, N2.array, head2, reach, tailYaw);
      P22.needsUpdate = true;
      N2.needsUpdate = true;
      flexed = true;
    }
    const C2 = {
      group,
      model,
      lod1: baked.lod1 || null,
      lod1Tris: baked.lod1Tris || 0,
      id,
      name: meta.name,
      kind: meta.kind,
      look: null,
      alert: 0,
      zones: baked.zones,
      hp: meta.hp,
      maxHp: meta.hp,
      dead: false,
      deadT: 0,
      removable: false,
      hurt: 0,
      fallSide: 1,
      resist: meta.resist,
      mass: meta.mass,
      blood: meta.blood,
      hitKind: meta.kind,
      onDamage: null,
      onDeath: null,
      detail: 0,
      biomes: meta.biomes.slice(),
      style,
      variant,
      scale,
      speed: 0,
      anim: "idle",
      bank: 0,
      pitch: 0,
      glide: 0,
      parts,
      info: { height: def.height * scale, length: def.length * scale, radius: def.radius * scale, triangles: baked.tris | 0, drawCalls: noMesh ? 1 + (head ? 1 : 0) + (tail ? 1 : 0) + limbs.length : 1, walkSpeed: g.walk, runSpeed: g.run },
      /** 'idle' | 'walk' | 'run' (ou { speed } en m/s). La créature ne se déplace pas : le jeu déplace `group`. */
      play(anim, o) {
        C2.anim = anim;
        C2.speed = o && o.speed !== void 0 ? o.speed : anim === "run" ? g.run : anim === "walk" ? g.walk : 0;
      },
      /** Regarde un point du monde (la tête tourne, ±63°, avec un poids w 0–1) ; lookOff() pour arrêter. Le corps, lui, se tourne via group.rotation.y. */
      lookAt(x, z, w) {
        if (!C2.look) C2.look = { x, z, w: 1 };
        C2.look.x = x;
        C2.look.z = z;
        C2.look.w = w === void 0 ? 1 : w;
      },
      lookOff() {
        C2.look = null;
      },
      /** Dégâts : retire des points de vie, secoue la bête ; retourne true si elle meurt. info : { kind, zone, point, dir, from }. */
      damage(amount, info) {
        if (C2.dead || amount <= 0) return false;
        C2.hp -= amount;
        C2.hurt = 1;
        if (C2.onDamage) C2.onDamage(amount, info || null);
        if (C2.hp <= 0) {
          C2.kill(info);
          return true;
        }
        return false;
      },
      /** Mort : la bête s'effondre (animation), reste `corpse` secondes puis `removable` passe à true (le jeu ou wildlife/threats la retire). */
      kill(info) {
        if (C2.dead) return;
        C2.dead = true;
        C2.hp = 0;
        C2.deadT = 0;
        C2.speed = 0;
        C2.alert = 0;
        C2.look = null;
        C2.anim = "dead";
        C2.fallSide = info && info.dir ? info.dir.x * Math.cos(group.rotation.y) - info.dir.z * Math.sin(group.rotation.y) >= 0 ? -1 : 1 : Math.random() < 0.5 ? -1 : 1;
        if (C2.detail !== 0) C2.setDetail(0);
        if (C2.onDeath) C2.onDeath(info || null);
      },
      /** Arrache une partie (tête, queue ou membre, par index dans detachables()) : renvoie { name, geo, matrix (monde) } pour le gore, ou null. */
      detach(idx) {
        if (!detachables.length) return null;
        let d = idx === void 0 ? null : detachables[idx];
        if (!d) {
          const free = detachables.filter((q) => !q.gone);
          if (!free.length) return null;
          d = free[Math.random() * free.length | 0];
        }
        if (d.gone) return null;
        group.updateMatrixWorld(true);
        const m = new THREE2.Matrix4().copy(d.obj.matrixWorld);
        d.gone = true;
        if (d.name === "head") hGone = true;
        if (d.name === "tail") tGone = true;
        d.obj.scale.set(0, 0, 0);
        return { name: d.name, geo: d.geo, matrix: m };
      },
      detachables() {
        return detachables.map((q) => ({ name: q.name, gone: q.gone }));
      },
      /** Niveau de détail d'une créature individuelle (créée avec `lod: true`) : 0 complet animé, 1 fusionné fixe (1 appel), −1 masqué. */
      setDetail(level) {
        if (noMesh || !lodObj || level === C2.detail) return;
        C2.detail = level;
        if (batch) {
          for (const s of batch.skinned) s.visible = level === 0;
        } else for (let i = 0; i < meshes.length; i++) meshes[i].visible = level === 0;
        lodObj.visible = level === 1;
      },
      /** Choisit le niveau selon la distance (m) : complet sous `near`, fusionné jusqu'à `far`, masqué au-delà ; une morte reste complète. */
      detailByDistance(d, near, far) {
        const Lm = def.length * scale, n = near === void 0 ? Math.max(70, Lm * 6) : near, f = far === void 0 ? Math.max(260, Lm * 22) : far;
        C2.setDetail(C2.dead ? 0 : d < (C2.detail === 0 ? n * 1.12 : n) ? 0 : d < f ? 1 : -1);
      },
      /** Morsure / coup de tête (modèles sans squelette) : la tête s'arme pendant `windup` secondes puis frappe. Sans effet sur les autres créatures. */
      strike(windup) {
        if (canFlex) {
          strikeT = 0;
          strikeW = Math.max(0.1, windup || 0.6);
        }
      },
      setSpeed(v) {
        C2.speed = v;
        C2.anim = v < 0.05 ? "idle" : v > g.walk * 1.6 ? "run" : "walk";
      },
      /** Tourne vers une direction monde (dx, dz) : l'avant du modèle est −Z. */
      face(dx, dz) {
        group.rotation.y = Math.atan2(-dx, -dz);
      },
      /** Origine flottante : à appeler avec le dx, dz de l'événement world:rebase. */
      rebase(dx, dz) {
        group.position.x -= dx;
        group.position.z -= dz;
      },
      update(dt) {
        if (C2.detail !== 0) return;
        if (C2.dead) {
          deadStep(dt);
          return;
        }
        t += dt;
        const sp = C2.speed, moving = sp > 0.05, flying2 = k === "fly", swimming = k === "swim";
        if (moving && !flying2 && !swimming) cycle += dt * (sp / g.stride) * TAU3;
        amp += ((moving ? clamp15(0.5 + 0.5 * sp / g.run, 0.5, 1.15) : 0) - amp) * Math.min(1, dt * 8);
        al += (C2.alert - al) * Math.min(1, dt * 5);
        const A = amp, idle = (1 - Math.min(1, A * 1.5)) * (1 - al * 0.7), ph = cycle, bob = g.bob * A;
        const gal = isQuad && k === "trot" ? clamp15((sp - g.walk * 1.8) / (g.run - g.walk * 1.8 + 1e-3), 0, 1) : 0;
        const wk = isQuad && k === "trot" ? 1 - clamp15((sp - g.walk * 1.05) / (g.walk * 0.8 + 1e-3), 0, 1) : 0;
        const e = Math.min(1, dt * 6);
        bk += (C2.bank - bk) * e;
        pt += (C2.pitch - pt) * e;
        if (canFlex) flexStep(dt, sp, moving);
        if (flying2) fl += dt * g.flap * (1 - 0.8 * C2.glide);
        if (swimming) sw += dt * (2.2 + sp * 2.6);
        for (let i = 0; i < limbs.length; i++) {
          const L3 = limbs[i], l = L3.l, o = L3.o.rotation, role = l.role;
          o.set(0, 0, 0);
          if (L3.gone) {
            L3.o.scale.set(0, 0, 0);
            continue;
          }
          if (role === "wing") {
            o.z = L3.sg * (0.12 + C2.glide * 0.1 + Math.sin(fl) * l.amp * (1 - 0.88 * C2.glide));
            o.x = Math.cos(fl) * 0.14 * (1 - C2.glide);
            continue;
          }
          if (role === "fin") {
            o.z = L3.sg * (0.3 + Math.sin(sw * 0.8 + L3.sg) * 0.3);
            continue;
          }
          let phs = l.ph;
          if (wk > 0 && l.wph !== void 0) phs = l.ph + (l.wph - l.ph) * wk;
          if (gal > 0 && l.front !== void 0) phs += ((l.front ? 0 : 0.9) - phs) * gal;
          const th = ph + phs, s = Math.sin(th);
          if (role === "claw") o.y = L3.sg * (s * l.amp * A + Math.sin(t * 1.7 + l.ph) * 0.07);
          else if (l.ax === "y") {
            o.y = L3.sg * s * l.amp * A;
            o.z = L3.sg * Math.max(0, Math.cos(th)) * (l.lift || 0) * A;
          } else {
            o.x = s * l.amp * A * (1 + 0.35 * gal - 0.2 * wk);
            if (role === "arm") o.z = L3.sg * (0.04 + Math.sin(t * 1.8) * 0.02 * idle);
            else if (role === "leg") L3.o.scale.y = 1 - (k === "biped" ? 0.1 : 0.15) * A * Math.max(0, Math.cos(th));
          }
        }
        let pitch = 0;
        rig2.scale.y = 1 + Math.sin(t * 2.2) * 0.012 * idle - C2.hurt * 0.07;
        C2.hurt = C2.hurt > 0 ? Math.max(0, C2.hurt - dt * 5) : 0;
        if (flying2) {
          rig2.position.y = def.baseY + Math.sin(fl) * g.bob;
          rig2.rotation.z = bk;
          rig2.rotation.x = pt;
          pitch = pt;
        } else if (swimming) {
          const sa = 0.18 + 0.32 * clamp15(sp / g.run, 0, 1);
          rig2.rotation.y = Math.sin(sw - 1.1) * sa * 0.3;
          rig2.rotation.z = bk;
          rig2.rotation.x = pt;
        } else if (k === "sway" || k === "hop") {
          const hopping = k === "hop";
          rig2.position.y = def.baseY + (hopping ? Math.max(0, Math.sin(ph)) * bob * 3 : Math.abs(Math.sin(ph)) * bob);
          rig2.rotation.z = Math.sin(ph) * g.sway * A * (hopping ? 0.3 : 1);
          pitch = rig2.rotation.x = (hopping ? Math.cos(ph) * 0.2 : Math.sin(ph * 2) * 0.04) * A;
        } else if (k === "bound") {
          rig2.position.y = def.baseY + Math.max(0, Math.sin(ph)) * bob * 3.5;
          pitch = rig2.rotation.x = Math.cos(ph) * 0.22 * A;
        } else if (k === "biped") {
          rig2.position.y = def.baseY + Math.abs(Math.cos(ph)) * bob;
          if (upper) {
            upper.rotation.y = Math.sin(ph) * 0.1 * A;
            upper.rotation.z = Math.sin(ph) * 0.04 * A;
            upper.rotation.x = def.upper.pitch + Math.sin(t * 1.4) * 0.02 * idle + Math.sin(ph * 2) * 0.02 * A;
          }
        } else if (k === "crawl") {
          rig2.position.y = def.baseY + Math.abs(Math.sin(ph * 2)) * bob;
          rig2.rotation.y = Math.sin(ph) * 0.06 * A;
        } else {
          rig2.position.y = def.baseY + (Math.abs(Math.cos(ph)) * (1 - gal) + Math.max(0, Math.sin(ph)) * 2.5 * gal) * bob;
          pitch = rig2.rotation.x = Math.sin(ph * 2) * 0.015 * A * (1 - gal) + Math.cos(ph) * 0.1 * gal * A;
          rig2.rotation.z = def.roll + Math.sin(ph) * 0.02 * A * (1 - gal) + bk * 0.35;
        }
        if (head) {
          if (meta.graze && idle > 0.9 && al < 0.2) {
            grT -= dt;
            if (grT <= 0) {
              if (grD <= 0) {
                grD = 2.5 + Math.random() * 2.5;
                grT = grD;
              } else {
                grD = 0;
                grT = 6 + Math.random() * 8;
              }
            }
          } else if (grD > 0) {
            grD = 0;
            grT = 6;
          }
          gr += ((grD > 0 ? 1 : 0) - gr) * Math.min(1, dt * 2.5);
          head.rotation.x = hb.x - pitch * 0.8 - gr * 0.85 + (k === "bound" ? -Math.cos(ph) * 0.12 * A : Math.sin(ph * 2) * 0.05 * A) + Math.sin(t * 0.9) * 0.03 * idle;
          const lw = C2.look ? C2.look.w : 0;
          lk += (lw - lk) * Math.min(1, dt * 4);
          if (C2.look) lyaw += (clamp15(wrapA(Math.atan2(-(C2.look.x - group.position.x), -(C2.look.z - group.position.z)) - group.rotation.y), -1.1, 1.1) - lyaw) * Math.min(1, dt * 6);
          else lyaw -= lyaw * Math.min(1, dt * 4);
          head.rotation.y = hb.y + Math.sin(t * 0.55 + seed) * 0.2 * idle * (1 - gr) * (1 - lk) + lyaw * lk;
          head.rotation.z = hb.z;
          head.rotation.x += al * 0.22 - C2.hurt * 0.35;
          if (hGone) head.scale.set(0, 0, 0);
          head.position.y = headY - gr * drop;
          if (k === "bird") head.position.z = headZ + Math.sin(ph) * 0.045 * A;
          else if (id === "spider") head.rotation.x += Math.sin(t * 6) * 0.04 * idle;
        }
        if (tail) {
          if (swimming) {
            const sa = 0.18 + 0.32 * clamp15(sp / g.run, 0, 1);
            tail.rotation.y = Math.sin(sw) * sa * 1.6;
          } else {
            tail.rotation.y = (k === "crawl" ? -Math.sin(ph) * 0.18 * A : Math.sin(ph * 2 - 0.9) * 0.25 * A) + Math.sin(t * 2.4 + seed) * 0.12 * idle;
            tail.rotation.x = flying2 ? Math.sin(fl + 1) * 0.12 + pt * 0.3 : Math.sin(ph * 2 - 1.2) * 0.1 * A;
            if (id === "scorpion") tail.rotation.x = Math.sin(t * 2) * 0.1 - 0.05;
          }
          if (tGone) tail.scale.set(0, 0, 0);
        }
      },
      dispose() {
        if (flexMesh) {
          flexMesh.geometry.dispose();
          flexMesh = null;
        }
        if (batch) batch.dispose();
        if (group.parent) group.parent.remove(group);
      }
    };
    if (head) detachables.push({ name: "head", obj: head, geo: baked.head, gone: false });
    if (tail) detachables.push({ name: "tail", obj: tail, geo: baked.tail, gone: false });
    limbs.forEach((L3, i) => {
      const q = { name: "limb" + i, obj: L3.o, geo: baked.limbs[i], gone: false };
      Object.defineProperty(L3, "gone", { get: () => q.gone });
      detachables.push(q);
    });
    if (!noMesh && opts.batch !== false && limbs.length) batch = batchRigidMeshes(THREE2, group, { name: "creature-skin", cacheKey: id + "|" + style + "|" + variant + "|" + scale.toFixed(3) });
    C2.update(0);
    return C2;
  }
  var clamp15, wrapA, caches;
  var init_creature = __esm({
    "common/creatures/creature.js"() {
      init_geo3();
      init_flex();
      init_combat();
      init_glb2();
      init_render();
      init_registry();
      clamp15 = (v, a, b) => v < a ? a : v > b ? b : v;
      wrapA = (a) => {
        while (a > Math.PI) a -= TAU3;
        while (a < -Math.PI) a += TAU3;
        return a;
      };
      caches = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/creatures/spawn.js
  var TAU5;
  var init_spawn = __esm({
    "common/creatures/spawn.js"() {
      init_biomes2();
      init_registry();
      init_creature();
      TAU5 = Math.PI * 2;
    }
  });

  // common/creatures/crowd.js
  var init_crowd2 = __esm({
    "common/creatures/crowd.js"() {
      init_creature();
      init_registry();
    }
  });

  // common/creatures/wildlife.js
  var TAU6;
  var init_wildlife = __esm({
    "common/creatures/wildlife.js"() {
      init_crowd2();
      init_creature();
      init_registry();
      init_spawn();
      TAU6 = Math.PI * 2;
    }
  });

  // common/creatures/gore.js
  var TAU7;
  var init_gore = __esm({
    "common/creatures/gore.js"() {
      init_creature();
      TAU7 = Math.PI * 2;
    }
  });

  // common/creatures/path.js
  var init_path = __esm({
    "common/creatures/path.js"() {
    }
  });

  // common/creatures/threats.js
  var TAU8;
  var init_threats = __esm({
    "common/creatures/threats.js"() {
      init_creature();
      init_path();
      init_registry();
      TAU8 = Math.PI * 2;
    }
  });

  // common/creatures/ambient.js
  var TAU9;
  var init_ambient = __esm({
    "common/creatures/ambient.js"() {
      init_crowd2();
      init_biomes2();
      TAU9 = Math.PI * 2;
    }
  });

  // common/creatures/index.js
  function listCreatures2(filter) {
    const f = Object.assign({}, filter);
    if (f.biome !== void 0) f.biome = resolveBiome(f.biome) || "?";
    return listCreatures(f);
  }
  var init_creatures = __esm({
    "common/creatures/index.js"() {
      init_registry();
      init_biomes2();
      init_creature();
      init_spawn();
      init_crowd2();
      init_wildlife();
      init_glb2();
      init_combat();
      init_gore();
      init_threats();
      init_ambient();
      init_biomes2();
      init_registry();
    }
  });

  // games/libre/wildlife/index.js
  function beast(b, o) {
    const { L: L3, H, W, leg, col, neck = 0.5, head = 0.4, legCol = shade(col, 0.8), tail = WHITE8, ears = true } = o;
    box(b, -W / 2, leg, -L3 / 2, W, H, L3, col, 0, shade(col, 1.08));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(b, sx * W * 0.35 - 0.06, 0, sz * L3 * 0.36 - 0.06, 0.13, leg + 0.05, 0.13, legCol);
    box(b, -0.09, leg + H * 0.7, -L3 / 2 - 0.1, 0.2, neck + H * 0.2, 0.22, col);
    const hy = leg + H * 0.7 + neck + H * 0.15;
    box(b, -head * 0.3, hy, -L3 / 2 - head * 1.3, head * 0.6, head * 0.55, head * 1.1, shade(col, 1.04));
    if (ears) {
      box(b, -head * 0.45, hy + head * 0.5, -L3 / 2 - head * 0.5, 0.07, head * 0.4, 0.1, shade(col, 0.8));
      box(b, head * 0.4, hy + head * 0.5, -L3 / 2 - head * 0.5, 0.07, head * 0.4, 0.1, shade(col, 0.8));
    }
    box(b, -0.06, leg + H * 0.8, L3 / 2, 0.12, 0.2, 0.14, tail);
  }
  function templates() {
    if (T4.deer) return T4;
    T4.deer = template((b) => beast(b, { L: 1.5, H: 0.7, W: 0.5, leg: 0.75, col: lin(10905914), neck: 0.45, head: 0.38 }));
    T4.rabbit = template((b) => {
      beast(b, { L: 0.45, H: 0.26, W: 0.2, leg: 0.1, col: lin(12101004), neck: 0.04, head: 0.16, ears: false });
      box(b, -0.1, 0.5, -0.4, 0.05, 0.22, 0.05, lin(12101004));
      box(b, 0.05, 0.5, -0.4, 0.05, 0.22, 0.05, lin(12101004));
    });
    T4.zebra = template((b) => {
      beast(b, { L: 1.8, H: 0.8, W: 0.55, leg: 0.8, col: WHITE8, neck: 0.4, head: 0.4, legCol: DARK4 });
      for (let i = 0; i < 5; i++) box(b, -0.3, 0.8, -0.8 + i * 0.35, 0.6, 0.82, 0.12, DARK4);
    });
    T4.giraffe = template((b) => {
      beast(b, { L: 1.7, H: 0.9, W: 0.55, leg: 1.5, col: lin(14922571), neck: 1.9, head: 0.4, legCol: lin(14198336) });
      for (let i = 0; i < 7; i++) box(b, i % 2 ? 0.2 : -0.28, 1.7 + i * 0.37 % 2.2, -0.9 - i % 3 * 0.02, 0.1, 0.12, 0.1, lin(8014370));
    });
    T4.camel = template((b) => {
      beast(b, { L: 1.9, H: 0.9, W: 0.6, leg: 1, col: lin(13215082), neck: 0.8, head: 0.4, ears: false });
      blob(b, 0, 2.15, -0.2, 0.34, 0.4, 0.34, lin(12556893), 3, 0.08);
      blob(b, 0, 2.15, 0.45, 0.34, 0.4, 0.34, lin(12556893), 4, 0.08);
    });
    const wing = (up) => (b) => {
      blob(b, 0, 0, 0, 0.12, 0.1, 0.3, lin(3815998), 7, 0.05);
      for (const s of [-1, 1]) b.tri(s * 0.1, 0.02, -0.15, s * 0.1, 0.02, 0.2, s * 0.9, up ? 0.4 : -0.3, 0.05, lin(4868688)), b.tri(s * 0.1, 0.02, 0.2, s * 0.1, 0.02, -0.15, s * 0.9, up ? 0.4 : -0.3, 0.05, lin(3487034));
    };
    T4.bird0 = template(wing(true));
    T4.bird1 = template(wing(false));
    return T4;
  }
  function geo(THREE2, t) {
    const g = new THREE2.BufferGeometry();
    const nor = new Int8Array(t.n * 3), col = new Uint16Array(t.n * 3);
    for (let i = 0; i < t.n * 3; i++) {
      nor[i] = Math.round(t.nor[i] * 127);
      col[i] = Math.min(65535, Math.max(0, t.col[i] * 65535));
    }
    g.setAttribute("position", new THREE2.BufferAttribute(t.pos, 3));
    g.setAttribute("normal", new THREE2.BufferAttribute(nor, 3, true));
    g.setAttribute("color", new THREE2.BufferAttribute(col, 3, true));
    g.computeBoundingSphere();
    return g;
  }
  function createWildlife2(ctx2) {
    const THREE2 = ctx2.THREE, tpl2 = templates();
    const mat = new THREE2.MeshLambertMaterial({ vertexColors: true });
    const geos = {};
    for (const k in tpl2) geos[k] = geo(THREE2, tpl2[k]);
    const group = new THREE2.Group();
    ctx2.scene.add(group);
    const list = [];
    let timer = 0, t = 0;
    const rnd2 = Math.random;
    let thin2 = 1;
    const cap = () => {
      const n = (ctx2.perf && ctx2.perf.tier && ctx2.perf.tier.maxPeople || 10) * thin2;
      return { ground: Math.max(3, Math.floor(n * 0.7)), birds: Math.max(2, Math.floor(n * 0.25)) };
    };
    function spawn(px, pz, bird2) {
      const a = rnd2() * 6.2832, d = 70 + rnd2() * 160, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d, h2 = heightAt(x, z);
      if (h2 < SEA + 0.6) return;
      const biome = biomeOf(x, z, h2);
      let kind;
      if (bird2) {
        if (biome === "desert") return;
        kind = "bird";
      }
      let cr = null;
      if (!bird2) {
        const city = settlementNear(x, z), cb = city ? "city" : CBIOME[biome];
        if (!cb) return;
        if (!city && nearestRoad(x, z).d < 12) return;
        const opts = FAUNA[cb] || (FAUNA[cb] = listCreatures2({ biome: cb, kind: "animal" }).filter((f2) => !String(f2.id).startsWith("lib_")));
        if (!opts.length) return;
        const f = opts[Math.floor(rnd2() * opts.length)];
        kind = f.id;
        cr = createCreature(kind, { THREE: THREE2, style: "lowpoly", variant: Math.floor(rnd2() * f.variants) });
      }
      const mesh = cr ? cr.group : new THREE2.Mesh(geos.bird0, mat);
      if (!cr) {
        mesh.castShadow = false;
        mesh.rotation.order = "YXZ";
      }
      group.add(mesh);
      list.push({ cr, mesh, kind, bird: bird2, x, z, y: bird2 ? h2 + 20 + rnd2() * 25 : h2, yaw: rnd2() * 6.2832, speed: 0, wait: rnd2() * 4, flee: 0, ph: rnd2() * 6, sc: kind === "rabbit" ? 1 : 0.9 + rnd2() * 0.25 });
    }
    return {
      group,
      /** px, pz : joueur ; speed : sa vitesse (m/s) ; byCar : vrai en voiture (une bête heurtée à plus de 5 m/s est renversée). */
      update(dt, px, pz, speed, byCar) {
        t += dt;
        timer += dt;
        const c = cap();
        let nb = 0, ng = 0;
        for (const a of list) a.bird ? nb++ : ng++;
        if (timer > 0.5) {
          timer = 0;
          if (ng < c.ground) spawn(px, pz, false);
          if (nb < c.birds) spawn(px, pz, true);
        }
        for (let i = list.length - 1; i >= 0; i--) {
          const a = list[i], dx = a.x - px, dz = a.z - pz, d2 = dx * dx + dz * dz;
          if (d2 > 300 * 300) {
            group.remove(a.mesh);
            a.cr && a.cr.dispose();
            list.splice(i, 1);
            continue;
          }
          if (a.bird) {
            a.yaw += Math.sin(t * 0.3 + a.ph) * dt * 0.5;
            a.x += -Math.sin(a.yaw) * 9 * dt;
            a.z += -Math.cos(a.yaw) * 9 * dt;
            a.mesh.geometry = geos[Math.sin(t * 9 + a.ph) > 0 ? "bird0" : "bird1"];
            a.mesh.position.set(a.x, a.y + Math.sin(t + a.ph) * 1.2, a.z);
            a.mesh.rotation.set(0, a.yaw, Math.sin(t * 0.3 + a.ph) * 0.3);
            continue;
          }
          if (d2 > 220 * 220) continue;
          if (a.cr && a.cr.dead) {
            a.dead = (a.dead || 0) + dt;
            if (a.dead > 20) {
              group.remove(a.mesh);
              a.cr.dispose();
              list.splice(i, 1);
              continue;
            }
            if (d2 < 140 * 140) a.cr.update(dt);
            continue;
          }
          if (a.cr && byCar && speed > 5 && d2 < 2.6 * 2.6) {
            a.cr.damage(9999, { dir: { x: dx, z: dz } });
            a.cr.update(0);
            continue;
          }
          const near = d2 < (speed > 6 ? 30 : 11) ** 2;
          if (near) {
            a.flee = 2.5;
            a.yaw = Math.atan2(-dx, -dz) + Math.sin(a.ph) * 0.4;
          }
          if (a.flee > 0) {
            a.flee -= dt;
            a.speed += (7 - a.speed) * Math.min(1, dt * 4);
          } else {
            a.wait -= dt;
            if (a.wait < 0) {
              a.wait = 2 + rnd2() * 6;
              if (rnd2() < 0.55) {
                a.speed = 1.1;
                a.yaw += (rnd2() - 0.5) * 2.5;
              } else a.speed = 0;
            }
            if (a.speed > 0 && a.wait < 1) a.speed *= 0.97;
          }
          const nx = a.x - Math.sin(a.yaw) * a.speed * dt, nz = a.z - Math.cos(a.yaw) * a.speed * dt, nh = heightAt(nx, nz);
          if (nh < SEA + 0.4 || Math.abs(nh - a.y) > 1.6 * Math.max(dt * 20, 1)) {
            a.yaw += 2.4;
            a.speed = 0;
          } else {
            a.x = nx;
            a.z = nz;
            a.y = nh;
          }
          a.mesh.position.set(a.x, a.y, a.z);
          a.mesh.rotation.set(0, a.yaw, 0);
          if (a.cr) {
            a.cr.play(a.flee > 0 ? "run" : a.speed > 0.3 ? "walk" : "idle");
            if (d2 < 140 * 140) a.cr.update(dt);
          }
        }
      },
      setThin(k) {
        thin2 = k;
      },
      count: () => list.length,
      dispose() {
        ctx2.scene.remove(group);
        mat.dispose();
        for (const k in geos) geos[k].dispose();
      }
    };
  }
  var DARK4, WHITE8, T4, CBIOME, FAUNA;
  var init_wildlife2 = __esm({
    "games/libre/wildlife/index.js"() {
      init_creatures();
      init_world();
      DARK4 = lin(2762274);
      WHITE8 = lin(15921126);
      T4 = {};
      CBIOME = { plains: "plains", forest: "birch", birch: "birch", taiga: "taiga", snow: "taiga", savanna: "desert", desert: "desert", badlands: "desert", jungle: "plains", mountain: "mountain" };
      FAUNA = {};
    }
  });

  // games/libre/drive/upgrades.js
  function loadUpgrades(save) {
    const raw = save.get("upgrades", {}) || {}, o = {};
    for (const k of ORDER2) o[k] = Math.max(0, Math.min(MAX_LEVEL, raw[k] | 0));
    return o;
  }
  var MAX_LEVEL, UPGRADES, ORDER2, nextPrice;
  var init_upgrades = __esm({
    "games/libre/drive/upgrades.js"() {
      MAX_LEVEL = 3;
      UPGRADES = {
        tires: { name: "Pneus neige", desc: "Plus de tenue et de vitesse sur la neige, le sable et l\u2019herbe.", price: [120, 300, 650] },
        susp: { name: "Suspension", desc: "R\xE9ceptions plus douces : moins de d\xE9g\xE2ts, atterrissages parfaits plus faciles.", price: [150, 380, 800] },
        engine: { name: "Moteur", desc: "Acc\xE9l\xE9ration et vitesse maximale en hausse.", price: [200, 500, 1100] },
        boost: { name: "Boost", desc: "Le turbo (Maj) et les plaques de vitesse poussent plus fort et plus longtemps.", price: [100, 260, 560] }
      };
      ORDER2 = ["tires", "susp", "engine", "boost"];
      nextPrice = (k, lvl) => lvl >= MAX_LEVEL ? null : UPGRADES[k].price[lvl];
    }
  });

  // games/libre/hud/index.js
  function createHud2(ctx2, eggs2, hooks) {
    const hud2 = ctx2.ui.hud;
    const grid = new Array(GN * GN).fill(MAP2.plains);
    let ax = 1e9, az = 1e9, fill = GN * GN, me = { x: 0, z: 0, yaw: 0 }, biome = "", biomeT = 0, hint = "", hintT = 0, photoOn2 = false;
    const minimap = (g, w, h2) => {
      g.fillStyle = "#1d2a2a";
      g.fillRect(0, 0, w, h2);
      for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
        const wx = ax + (i - GN / 2) * GS, wz = az + (j - GN / 2) * GS;
        g.fillStyle = grid[j * GN + i];
        g.fillRect(Math.round(w / 2 + (wx - me.x) / GS * PX), Math.round(h2 / 2 + (wz - me.z) / GS * PX), PX + 1, PX + 1);
      }
      g.save();
      g.translate(w / 2, h2 / 2);
      g.rotate(-me.yaw);
      g.fillStyle = "#e8412c";
      g.strokeStyle = "#111";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -6);
      g.lineTo(4.5, 5);
      g.lineTo(0, 2.5);
      g.lineTo(-4.5, 5);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    };
    return {
      mount() {
        hud2.mount("libre");
        const tl = document.querySelector(".l-tl");
        if (tl) tl.style.display = "none";
        hud2.set("cash", null);
      },
      /** Montre l'argent (nombre) dans le compteur. */
      cash(n) {
        hud2.set("cash", n);
      },
      /** info : { x, z, yaw, speedKmh|null, hour, hintText } */
      update(dt, info) {
        me = info;
        hud2.set("speed", info.speedKmh === null ? null : Math.round(info.speedKmh));
        hud2.set("timer", null);
        if (info.hintText !== hint) {
          hint = info.hintText;
          hud2.set("hint", hint || null);
        }
        biomeT += dt;
        if (biomeT > 0.8) {
          biomeT = 0;
          const b = BIOME_FR[biomeOf(info.x, info.z)] || "";
          if (b && b !== biome) {
            if (biome) ctx2.ui.toast(b, { kind: "info", duration: 2200 });
            biome = b;
          }
        }
      },
      photo(on) {
        photoOn2 = on;
        hud2.photo(on);
      },
      get photoOn() {
        return photoOn2;
      },
      openJournal() {
        return ctx2.ui.modal({ title: "Journal des d\xE9couvertes", body: eggs2.journal(), actions: [{ label: "Fermer", kind: "secondary" }] });
      },
      /** Boutique : shop = { money(): $ possédés, levels: { clé: niveau }, buy(clé) → vrai si acheté }. */
      openShop(shop2) {
        const body = document.createElement("div");
        body.style.cssText = "display:flex;flex-direction:column;gap:10px;text-align:left";
        const bal = document.createElement("div");
        bal.style.fontWeight = "700";
        body.append(bal);
        const rows = ORDER2.map((k) => {
          const row2 = document.createElement("div");
          row2.style.cssText = "display:flex;align-items:center;gap:10px;justify-content:space-between";
          const info = document.createElement("div"), btn = document.createElement("button");
          btn.className = "rw-btn rw-btn--small";
          btn.style.minWidth = "110px";
          row2.append(info, btn);
          body.append(row2);
          btn.onclick = () => {
            shop2.buy(k);
            refresh();
          };
          return { k, info, btn };
        });
        const refresh = () => {
          const m = Math.floor(shop2.money());
          bal.textContent = "Argent : " + m + " $";
          for (const r of rows) {
            const lvl = shop2.levels[r.k], p = nextPrice(r.k, lvl), u = UPGRADES[r.k];
            r.info.innerHTML = "";
            const t = document.createElement("div");
            t.style.fontWeight = "700";
            t.textContent = u.name + "  " + "\u25CF".repeat(lvl) + "\u25CB".repeat(MAX_LEVEL - lvl);
            const d = document.createElement("div");
            d.style.cssText = "font-size:0.85em;opacity:0.8";
            d.textContent = u.desc;
            r.info.append(t, d);
            r.btn.textContent = p === null ? "Au maximum" : p + " $";
            r.btn.disabled = p === null || m < p;
          }
        };
        refresh();
        return ctx2.ui.modal({ title: "Boutique", body, actions: [{ label: "Fermer", kind: "primary" }] });
      },
      /** Garage : véhicule et couleur (ce qui est débloqué par les easter eggs). */
      openGarage(cur2) {
        const un = eggs2.unlocked(), body = document.createElement("div");
        body.style.cssText = "display:flex;flex-direction:column;gap:12px;text-align:left";
        const section = (title2) => {
          const t = document.createElement("div");
          t.textContent = title2;
          t.style.fontWeight = "700";
          const r = document.createElement("div");
          r.style.cssText = "display:flex;flex-wrap:wrap;gap:6px";
          body.append(t, r);
          return r;
        };
        const vRow = section("V\xE9hicule"), cRow = section("Couleur");
        const marks = [];
        const refresh = () => marks.forEach((m) => {
          m.el.style.outline = m.on() ? "3px solid #fff" : "none";
        });
        for (const [key3, v] of Object.entries(VEHICLES)) {
          const ok = un.vehicles.includes(key3), b = document.createElement("button");
          b.className = "rw-btn rw-btn--small";
          b.textContent = v.name;
          if (!ok) b.insertAdjacentHTML("afterbegin", icon("lock") + " ");
          b.disabled = !ok;
          b.onclick = () => {
            cur2.vehicle = key3;
            hooks.vehicle(key3);
            refresh();
          };
          vRow.append(b);
          marks.push({ el: b, on: () => cur2.vehicle === key3 });
        }
        for (const [key3, c] of Object.entries(COLORS)) {
          const ok = un.colors.includes(key3), b = document.createElement("button");
          b.title = ok ? c.name : "Verrouill\xE9e";
          b.disabled = !ok;
          b.style.cssText = "width:34px;height:34px;border:3px solid #111;cursor:" + (ok ? "pointer" : "not-allowed") + ";background:" + (ok ? hex2(c.hex) : "#555") + ";opacity:" + (ok ? 1 : 0.45);
          b.onclick = () => {
            cur2.color = key3;
            hooks.color(key3);
            refresh();
          };
          cRow.append(b);
          marks.push({ el: b, on: () => cur2.color === key3 });
        }
        refresh();
        return ctx2.ui.modal({ title: "Garage", body, actions: [{ label: "Fermer", kind: "primary" }] });
      }
    };
  }
  var MAP2, GN, GS, PX, hex2;
  var init_hud3 = __esm({
    "games/libre/hud/index.js"() {
      init_eggs();
      init_upgrades();
      init_ui();
      init_world();
      MAP2 = { ocean: "#2f86b4", beach: "#e6dba6", plains: "#78b552", forest: "#4c9142", birch: "#86b856", taiga: "#48795a", desert: "#e0c47e", savanna: "#b9ab55", jungle: "#2e8c3c", snow: "#f3f7fb", city: "#8d9094" };
      GN = 24;
      GS = 30;
      PX = 4;
      hex2 = (n) => "#" + n.toString(16).padStart(6, "0");
    }
  });

  // games/libre/trains/index.js
  function createTrains(ctx2, world2) {
    const THREE2 = ctx2.THREE;
    const group = new THREE2.Group(), railMat = new THREE2.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const track = new THREE2.Mesh(new THREE2.BufferGeometry(), railMat);
    track.frustumCulled = false;
    track.receiveShadow = true;
    group.add(track);
    ctx2.scene.add(group);
    const state = { idx: null, k: null, trains: /* @__PURE__ */ new Map(), win: { idx: null, k: null } };
    const trackSide = (idx) => {
      if (sideCache.has(idx)) return sideCache.get(idx);
      let best = -1, side = 1;
      for (const sd of [1, -1]) {
        let n = 0;
        for (let z = -6e3; z < 6e3; z += 40) if (flatLand(roadX(idx, z), z) >= 0.95 && flatLand(roadX(idx, z) + OFF * sd, z) > 0.3) n++;
        if (n > best) {
          best = n;
          side = sd;
        }
      }
      sideCache.set(idx, side);
      return side;
    };
    const trackX = (idx, z) => roadX(idx, z) + OFF * trackSide(idx);
    const segOk = (idx, k) => {
      for (let z = k * SEG3 + MARGIN - 40; z <= (k + 1) * SEG3 - MARGIN + 40; z += 30) if (flatLand(roadX(idx, z), z) < 0.95 || settlementNear(trackX(idx, z), z) || settlementNear(roadX(idx, z), z)) return false;
      return true;
    };
    const nearestHwy = (x) => {
      let best = 0, bd = 1e9;
      for (let i = Math.floor(x / 700) - 2; i <= Math.ceil(x / 700) + 2; i++) if (isHwy(i)) {
        const d = Math.abs(roadX(i, 0) - x);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    };
    const WAIT = 25, TL = (len) => (SEG3 - 2 * MARGIN + len) / V2;
    function schedule(idx, k, now, len) {
      const run = TL(len), cyc = run + WAIT, c = (now + hash(idx, k) * cyc) % cyc, zA = k * SEG3 + MARGIN, span = SEG3 - 2 * MARGIN;
      const dir = hash(k, idx + 7) < 0.5 ? 1 : -1, visible2 = c < run, s = -len / 2 + (visible2 ? V2 * c : 0);
      return { z: dir > 0 ? zA + s : zA + span - s, dir, visible: visible2 };
    }
    function rebuild(idx, kc) {
      const pos = [], col = [], nor = [], side = trackSide(idx);
      const g0 = lin(9077624), s0 = lin(4864556), r0 = lin(12172482);
      const quad = (a, b, c, d, cl) => {
        for (const p of [a, c, b, a, d, c]) {
          pos.push(p[0], p[1], p[2]);
          nor.push(0, 1, 0);
          col.push(cl[0], cl[1], cl[2]);
        }
      };
      const quadN = (a, b, c, d, cl, n) => {
        for (const p of [a, b, c, a, c, d]) {
          pos.push(p[0], p[1], p[2]);
          nor.push(n[0], n[1], n[2]);
          col.push(cl[0], cl[1], cl[2]);
        }
      };
      const bx = (x0, x1, y0, y1, z0, z1, cl) => {
        quadN([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], cl, [0, 1, 0]);
        quadN([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cl, [0, 0, 1]);
        quadN([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], cl, [0, 0, -1]);
        quadN([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], cl, [1, 0, 0]);
        quadN([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cl, [-1, 0, 0]);
      };
      for (let k = kc - 1; k <= kc + 1; k++) {
        if (!segOk(idx, k)) continue;
        const z1 = k * SEG3 + MARGIN - 32, z2 = (k + 1) * SEG3 - MARGIN + 32;
        for (let z = z1; z < z2; z += 8) {
          const xa = trackX(idx, z), xb = trackX(idx, z + 8), ya = world2.terrainAt(xa, z) + 0.45, yb = world2.terrainAt(xb, z + 8) + 0.45;
          quad([xa - 2.1, ya, z], [xa + 2.1, ya, z], [xb + 2.1, yb, z + 8], [xb - 2.1, yb, z + 8], g0);
          for (const sd of [-0.72, 0.72]) quad([xa + sd - 0.09, ya + 0.1, z], [xa + sd + 0.09, ya + 0.1, z], [xb + sd + 0.09, yb + 0.1, z + 8], [xb + sd - 0.09, yb + 0.1, z + 8], r0);
          for (let q = 0; q < 8; q += 2) {
            const t = q / 8, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t + 0.06, zz = z + q;
            quad([x - 1.4, y, zz], [x + 1.4, y, zz], [x + 1.4, y, zz + 0.45], [x - 1.4, y, zz + 0.45], s0);
          }
        }
      }
      const geo2 = new THREE2.BufferGeometry();
      geo2.setAttribute("position", new THREE2.Float32BufferAttribute(pos, 3));
      geo2.setAttribute("normal", new THREE2.Float32BufferAttribute(nor, 3));
      geo2.setAttribute("color", new THREE2.Float32BufferAttribute(col, 3));
      track.geometry.dispose();
      track.geometry = geo2;
      state.win.idx = idx;
      state.win.k = kc;
    }
    const DIR = "../../../assets/bibliotheque/train/";
    const PARTS = ["Locomotive_Front", "Locomotive_CoalTender", "Locomotive_PassengerWagon", "Locomotive_Wagon", "CargoTrain_Front", "CargoTrain_Wagon", "CargoTrain_WagonEmpty", "CargoTrain_WagonOpenContainer", "CargoTrain_Container", "CargoTrain_CoalContainer", "HighSpeed_Front", "HighSpeed_Wagon"];
    const manifest3 = {};
    for (const n of PARTS) manifest3["train/" + n] = { type: "gltf", url: new URL(DIR + n + ".glb", window.__RW_BASE + "games/libre/trains/index.js").href };
    ctx2.loader.register(manifest3, window.__RW_BASE + "games/libre/trains/index.js");
    let ready = false;
    setTimeout(() => ctx2.loader.load(PARTS.map((n) => "train/" + n)).then(() => {
      ready = true;
    }, (e) => console.warn("[trains]", e.message || e)), 6e3);
    const sizes = {};
    const part = (n) => {
      const src = ctx2.loader.get("train/" + n).scene, m = src.clone(true), box3 = new THREE2.Box3().setFromObject(m), c = box3.getCenter(new THREE2.Vector3());
      m.position.set(-c.x, -box3.min.y, -c.z);
      const w = new THREE2.Group();
      w.add(m);
      m.rotation.y = 0;
      const holder = new THREE2.Group();
      holder.add(w);
      w.rotation.y = FRONT_ROT;
      m.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      sizes[n] = sizes[n] || box3.max.x - box3.min.x;
      return { g: holder, len: sizes[n] };
    };
    const FRONT_ROT = Math.PI / 2;
    const composition = (idx, k) => {
      const r = hash(idx * 3 + 1, k * 5 + 2);
      if (r < 0.4) return ["Locomotive_Front", "Locomotive_CoalTender", "Locomotive_PassengerWagon", "Locomotive_Wagon", "Locomotive_PassengerWagon", "Locomotive_Wagon"];
      if (r < 0.75) {
        const w = ["CargoTrain_Wagon", "CargoTrain_WagonEmpty", "CargoTrain_WagonOpenContainer", "CargoTrain_Container", "CargoTrain_CoalContainer"];
        const l = ["CargoTrain_Front"];
        for (let i = 0; i < 6; i++) l.push(w[Math.floor(hash(idx + i * 11, k + i * 7) * w.length)]);
        return l;
      }
      return ["HighSpeed_Front", "HighSpeed_Wagon", "HighSpeed_Wagon", "HighSpeed_Wagon", "HighSpeed_Wagon"];
    };
    function makeTrain(idx, k) {
      const g = new THREE2.Group(), wag = [], names = composition(idx, k), GAP2 = 0.5;
      const items = names.map(part);
      const total = items.reduce((a, b) => a + b.len, 0) + GAP2 * (items.length - 1);
      let off = 0;
      items.forEach((it) => {
        it.g.userData = { len: it.len, off: total / 2 - off - it.len / 2 };
        off += it.len + GAP2;
        g.add(it.g);
        wag.push(it.g);
      });
      g.visible = false;
      ctx2.scene.add(g);
      return { g, wag, boxes: [], st: null, total };
    }
    function place(tr, idx, k, now) {
      const st = schedule(idx, k, now, tr.total);
      tr.st = st;
      tr.boxes.length = 0;
      tr.g.visible = st.visible;
      if (!st.visible) return;
      const zA = k * SEG3 + MARGIN, span = SEG3 - 2 * MARGIN;
      for (const w of tr.wag) {
        const z = st.z + st.dir * w.userData.off, x = trackX(idx, z), z2 = z + 2 * st.dir, x2 = trackX(idx, z2);
        const dEnd = Math.min(z - zA, zA + span - z), u = Math.min(1, Math.max(0, dEnd / 30)), sink = 5 * (1 - u * u * (3 - 2 * u));
        const y = world2.terrainAt(x, z) + 0.5 - sink, y2 = world2.terrainAt(x2, z2) + 0.5 - sink;
        w.position.set(x, y, z);
        w.rotation.set(0, 0, 0);
        w.lookAt(x2, y2, z2);
        w.visible = sink < 4.9;
        if (sink < 1.5) tr.boxes.push({ x, z, hl: w.userData.len / 2, y });
      }
    }
    const api = {
      /** Appelé à chaque pas. */
      update(dt, px, pz, now) {
        let idx = nearestHwy(px);
        const kc = Math.floor(pz / SEG3);
        if (state.idx !== null && idx !== state.idx && Math.abs(roadX(state.idx, pz) - px) < Math.abs(roadX(idx, pz) - px) + 60) idx = state.idx;
        if (state.win.idx !== idx || state.win.k !== kc) rebuild(idx, kc);
        for (let k = kc - 1; k <= kc + 1; k++) {
          const key3 = idx + ":" + k;
          if (!segOk(idx, k)) continue;
          let tr = state.trains.get(key3);
          if (!ready) continue;
          if (!tr) {
            tr = makeTrain(idx, k);
            tr.idx = idx;
            tr.k = k;
            state.trains.set(key3, tr);
          }
          place(tr, idx, k, now);
        }
        for (const [key3, tr] of state.trains) if (tr.idx !== idx || Math.abs(tr.k - kc) > 1) {
          ctx2.scene.remove(tr.g);
          state.trains.delete(key3);
        }
        state.idx = idx;
      },
      /** Collision pour les voitures : { nx, nz } (normale vers l'extérieur) ou false. */
      blocked(x, z, r) {
        for (const tr of state.trains.values()) {
          for (const b of tr.boxes) {
            const bx = trackX(tr.idx, b.z), dx = x - bx, dz = z - b.z, ex = HALF_W + r - Math.abs(dx), ez = b.hl + r - Math.abs(dz);
            if (ex > 0 && ez > 0) return ex < ez ? { nx: Math.sign(dx) || 1, nz: 0 } : { nx: 0, nz: Math.sign(dz) || 1 };
          }
        }
        return false;
      },
      dispose() {
        ctx2.scene.remove(group);
        for (const tr of state.trains.values()) ctx2.scene.remove(tr.g);
        state.trains.clear();
      }
    };
    return api;
  }
  var OFF, SEG3, V2, MARGIN, HALF_W, sideCache, hash;
  var init_trains = __esm({
    "games/libre/trains/index.js"() {
      init_world();
      OFF = 18;
      SEG3 = 700;
      V2 = 26;
      MARGIN = 150;
      HALF_W = 1.5;
      sideCache = /* @__PURE__ */ new Map();
      hash = (a, b) => {
        let h2 = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
        h2 = Math.imul(h2 ^ h2 >>> 13, 1274126177);
        return ((h2 ^ h2 >>> 16) >>> 0) / 4294967296;
      };
    }
  });

  // games/libre/cheats/index.js
  function createCheats(ctx2, api) {
    let root2 = null, msg = null, slider2 = null, label = null, god = false;
    const fmtH = (h2) => {
      const hh = Math.floor(h2), mm = Math.round((h2 - hh) * 60);
      return String(hh).padStart(2, "0") + " h " + String(mm === 60 ? 0 : mm).padStart(2, "0");
    };
    const say = (t) => {
      if (msg) msg.textContent = t;
    };
    function btn(text, onClick) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rw-btn rw-btn--small";
      b.textContent = text;
      b.style.margin = "3px";
      b.addEventListener("click", onClick);
      return b;
    }
    function group(title2, buttons) {
      const g = document.createElement("div");
      g.style.margin = "10px 0";
      const h2 = document.createElement("div");
      h2.textContent = title2;
      h2.style.cssText = "font-weight:700;margin-bottom:4px";
      g.append(h2, ...buttons);
      return g;
    }
    function build() {
      root2 = document.createElement("div");
      root2.setAttribute("role", "dialog");
      root2.setAttribute("aria-label", "Menu triche");
      root2.style.cssText = "position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55);font-family:inherit";
      const card = document.createElement("div");
      card.style.cssText = "background:#fff;color:#1d2433;border-radius:12px;padding:14px 18px;max-width:min(560px,94vw);max-height:92vh;overflow:auto;box-shadow:0 8px 30px rgba(0,0,0,.4)";
      const title2 = document.createElement("div");
      title2.textContent = "Triche";
      title2.style.cssText = "font-size:1.25em;font-weight:800";
      const weather = group("M\xE9t\xE9o", [
        ...WEATHER.map(([k, t]) => btn(t, () => {
          api.sky().weather.auto(false);
          api.sky().weather.set(k, { duration: 6 });
          say("M\xE9t\xE9o : " + t + ".");
        })),
        btn("Automatique", () => {
          api.auto();
          say("M\xE9t\xE9o automatique (selon le pays travers\xE9).");
        })
      ]);
      slider2 = document.createElement("input");
      slider2.type = "range";
      slider2.min = "0";
      slider2.max = "24";
      slider2.step = "0.25";
      slider2.style.cssText = "width:100%";
      label = document.createElement("div");
      label.style.cssText = "text-align:center;font-weight:700";
      slider2.addEventListener("input", () => {
        api.sky().setTime(+slider2.value % 24);
        label.textContent = fmtH(+slider2.value % 24);
      });
      const hour = group("Heure", [label, slider2, ...HOURS.map(([h2, t]) => btn(t, () => {
        api.sky().setTime(h2);
        slider2.value = h2;
        label.textContent = fmtH(h2);
        say("Heure : " + fmtH(h2) + ".");
      }))]);
      const places = group("Se balader (la voiture est d\xE9plac\xE9e, le monde se charge d\u2019abord)", PLACES.map(([t, xz]) => btn(t, async () => {
        say("Voyage vers : " + t + "\u2026");
        close();
        try {
          await api.teleport(xz);
        } catch (e) {
          console.warn("[libre] triche :", e);
        }
      })));
      const godB = btn("Voiture invincible : non", () => {
        god = !god;
        godB.textContent = "Voiture invincible : " + (god ? "oui" : "non");
        godB.setAttribute("aria-pressed", String(god));
        say(god ? "Plus aucun d\xE9g\xE2t." : "Les d\xE9g\xE2ts reviennent.");
      });
      godB.setAttribute("aria-pressed", "false");
      places.append(godB);
      msg = document.createElement("div");
      msg.style.cssText = "min-height:1.4em;margin:6px 0;color:#2b6a3a";
      msg.setAttribute("aria-live", "polite");
      const closeB = btn("Fermer", () => close());
      closeB.classList.add("rw-btn--primary");
      card.append(title2, weather, hour, places, msg, closeB);
      root2.append(card);
      root2.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      });
      root2.addEventListener("click", (e) => {
        if (e.target === root2) close();
      });
      document.body.append(root2);
    }
    function open() {
      if (!root2) build();
      const h2 = api.sky().hour % 24;
      slider2.value = h2;
      label.textContent = fmtH(h2);
      say("");
      root2.style.display = "flex";
      ctx2.input && ctx2.input.unlockPointer && ctx2.input.unlockPointer();
    }
    function close() {
      if (root2) root2.style.display = "none";
    }
    return { open, close, get god() {
      return god;
    } };
  }
  var WEATHER, HOURS, PLACES;
  var init_cheats = __esm({
    "games/libre/cheats/index.js"() {
      WEATHER = [["clear", "Grand soleil"], ["partly", "\xC9claircies"], ["cloudy", "Nuageux"], ["overcast", "Couvert"], ["fog", "Brouillard"], ["rain", "Pluie"], ["storm", "Orage"], ["snow", "Neige"]];
      HOURS = [[6, "Aube"], [9, "Matin"], [12, "Midi"], [15, "Apr\xE8s-midi"], [18.5, "Coucher du soleil"], [22, "Nuit"], [0, "Minuit"]];
      PLACES = [["D\xE9part", null], ["D\xE9sert", [-93, 3199]], ["Jungle", [1600, 0]], ["Neige", [2800, 0]], ["For\xEAt de ta\xEFga", [-12, 400]], ["Marais", [3624, 9320]], ["Terres rouges", [-7174, -3540]]];
    }
  });

  // games/libre/game.js
  var game_exports = {};
  __export(game_exports, {
    default: () => game_default
  });
  function findSpawn() {
    for (let n = 0; n < 200; n++) {
      const z = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 40, x = roadX(0, z);
      if ([-400, -250, -120, 0, 120, 250, 400].every((d) => flatLand(roadX(0, z + d), z + d) > 0.98) && !settlementNear(x, z) && !settlementNear(x, z - 60) && !settlementNear(x, z + 60)) return { x: x + 2.6, z, yaw: 0 };
    }
    return { x: 2.6, z: 0, yaw: 0 };
  }
  function repairCost(v) {
    if (!v) return 0;
    const lost = Math.max(0, 1 - v.hp / v.maxHp);
    return lost <= 4e-3 && !v.destroyed && !(v.wheelsLost > 0) ? 0 : Math.round(10 + lost * 140 + (v.wheelsLost || 0) * 25 + (v.destroyed ? 60 : 0));
  }
  function shopContent() {
    const v = car.vehicle, items = [], rc = repairCost(v);
    items.push({ id: "repair", name: "R\xE9parer la voiture", icon: "heart", price: rc, locked: rc === 0, note: rc === 0 ? "Rien \xE0 r\xE9parer." : "D\xE9g\xE2ts : " + fmtDmg(v) + " %" + (v.wheelsLost ? " \xB7 " + v.wheelsLost + " roue(s) en moins" : "") });
    for (const k of ORDER2) for (let n = 1; n <= MAX_LEVEL; n++) {
      const lvl = car.upgrades[k], u = UPGRADES[k];
      items.push({ id: k + ":" + n, name: u.name + " " + n + "/" + MAX_LEVEL, icon: ICONS2[k], price: u.price[n - 1], owned: lvl >= n, locked: lvl < n - 1, note: lvl < n - 1 ? "Ach\xE8te d\u2019abord le niveau " + (n - 1) + "." : u.desc });
    }
    return {
      title: "Boutique",
      cash: Math.floor(money2.total),
      items,
      onBuy(it) {
        if (it.id === "repair") {
          const c = repairCost(car.vehicle);
          if (c === 0 || money2.total < c) return false;
          money2.total -= c;
          car.vehicle.repair();
          payDone();
          ctx.ui.toast("Voiture r\xE9par\xE9e : \u2212" + c + " $", { kind: "info", duration: 1800 });
          return true;
        }
        return shop.buy(it.id.split(":")[0]);
      }
    };
  }
  function payDone() {
    money2.shown = Math.floor(money2.total);
    hud.cash(money2.shown);
    ctx.save.set("money", money2.total);
    ctx.save.flush && ctx.save.flush();
  }
  function onMoney(e) {
    money2.total += e.amount;
    const n = Math.floor(money2.total);
    if (n !== money2.shown) {
      money2.shown = n;
      hud.cash(n);
      ctx.save.set("money", money2.total);
    }
  }
  function respawnCar(x, z, yaw, speed) {
    const v = VEHICLES[cur.vehicle] || VEHICLES.vieille, c = COLORS[cur.color] || COLORS.creme;
    car.spawn({ model: v.model, color: c.hex }, x, z, yaw, speed);
    if (traffic) traffic.setPlayer(v.model, c.hex);
    ctx.save.set("vehicle", cur.vehicle);
    ctx.save.set("color", cur.color);
  }
  var MODE_FR, HELP, NIGHT_CYCLE, NIGHT_PLAN, skyT, mirT, cheats, ctx, sky, world, eggs, fx, car, walker, rig, hud, wild, villagers, lamp, traffic, trains, streetL, carL, thin, thinT, towT, mode, flying, cruise, photoOn, saveT, helpT, modalOpen, modalT, atTitle, title, cur, fwd, money2, shop, ICONS2, fmtDmg, game_default;
  var init_game = __esm({
    "games/libre/game.js"() {
      init_core();
      init_sky();
      init_render();
      init_fx();
      init_ui();
      init_eggs();
      init_car();
      init_walk();
      init_rig2();
      init_traffic2();
      init_villagers();
      init_wildlife2();
      init_hud3();
      init_upgrades();
      init_trains();
      init_cheats();
      init_world();
      MODE_FR = { back: "Vue arri\xE8re", interior: "Vue int\xE9rieure", front: "Vue avant" };
      HELP = "Z/S avancer, reculer \xB7 Q/D tourner \xB7 Espace frein \xE0 main \xB7 Maj turbo \xB7 E voler \xB7 C cam\xE9ra \xB7 F descendre \xB7 P photo \xB7 J journal \xB7 G garage \xB7 B boutique \xB7 \xC9chap menu";
      NIGHT_CYCLE = 600;
      NIGHT_PLAN = [
        { at: 0, hour: 5.6 },
        // aube
        { at: 0.06, hour: 7.3 },
        // le jour est levé
        { at: 0.52, hour: 16.8 },
        // le soleil descend
        { at: 0.6, hour: 18.4 },
        // crépuscule rapide
        { at: 0.66, hour: 21 },
        // nuit noire
        { at: 0.88, hour: 28.2 },
        // la nuit file jusqu'à l'avant-aube
        { at: 1, hour: 29.6 }
        // = 5,6 h le lendemain
      ];
      skyT = 0;
      mirT = 0;
      thin = 1;
      thinT = 3;
      towT = 0;
      mode = "car";
      flying = false;
      cruise = false;
      photoOn = false;
      saveT = 0;
      helpT = 14;
      modalOpen = false;
      modalT = 0;
      atTitle = false;
      title = null;
      cur = { vehicle: "vieille", color: "creme" };
      fwd = { x: 0, z: -1 };
      money2 = { total: 0, shown: -1 };
      shop = {
        money: () => money2.total,
        get levels() {
          return car.upgrades;
        },
        buy(k) {
          const p = nextPrice(k, car.upgrades[k]);
          if (p === null || money2.total < p) return false;
          money2.total -= p;
          car.upgrades[k]++;
          car.applyUpgrades();
          money2.shown = Math.floor(money2.total);
          hud.cash(money2.shown);
          ctx.save.set("money", money2.total);
          ctx.save.set("upgrades", { ...car.upgrades });
          ctx.save.flush && ctx.save.flush();
          return true;
        }
      };
      ICONS2 = { tires: "jump", susp: "shield", engine: "engine", boost: "bolt" };
      fmtDmg = (v) => Math.round((1 - v.hp / v.maxHp) * 100);
      game_default = defineGame({
        id: "libre",
        title: "Libre",
        saveSchema: 1,
        bindings: {
          accelerate: ["z", "ArrowUp"],
          brake: ["s", "ArrowDown"],
          left: ["q", "ArrowLeft"],
          right: ["d", "ArrowRight"],
          // Z Q S D + flèches, voiture et à pied
          handbrake: [" "],
          jump: [" "],
          nitro: ["Shift", "Tab"],
          voler: ["e"],
          croisiere: ["a"],
          camera: ["c"],
          interact: ["f"],
          photo: ["p"],
          journal: ["j"],
          garage: ["g"],
          shop: ["b"],
          up: ["e"],
          down: ["x"],
          pause: ["Escape"]
        },
        async init(c) {
          ctx = c;
          const THREE2 = ctx.THREE;
          ctx.save.update("launches", (n) => n + 1, 0);
          cur.vehicle = ctx.save.get("vehicle", "vieille");
          cur.color = ctx.save.get("color", "creme");
          const qs = new URLSearchParams(location.search);
          sky = createSky(ctx, { style: "realistic", horizon: { heightAt, sea: SEA }, moonLight: 3, moonHeight: 0.5, dayLengthSec: NIGHT_CYCLE, plan: NIGHT_PLAN, startHour: qs.has("hour") ? +qs.get("hour") : ctx.save.get("hour", 9), weather: qs.get("weather") || "partly", weatherAuto: qs.get("weather") ? false : { minSec: 100, maxSec: 280 }, stars: true, clouds: true, shadows: true });
          eggs = createEggs(ctx);
          const qp = new URLSearchParams(location.search).get("q"), tn = ctx.perf.tier.viewDistance;
          world = createWorld(ctx, { quality: ["max", "standard", "light"].includes(qp) ? qp : tn >= 700 ? "max" : tn >= 400 ? "standard" : "light", hooks: { decorate: (env2, h2) => eggs.draw(env2, h2) } });
          streetL = createStreetLights(ctx);
          carL = createCarLights(ctx);
          world.lamps.set = (k, a) => streetL.set(k, a);
          world.lamps.drop = (k) => streetL.drop(k);
          {
            const vwOrig = world.vehicleWorld;
            world.vehicleWorld = (o) => {
              const w = vwOrig(o);
              if (o && o.solid === false) return w;
              const b = w.blocked;
              w.blocked = (x, z, r, a) => b(x, z, r, a) || (trains ? trains.blocked(x, z, r) : false) || (villagers ? villagers.blocked(x, z, r) : false);
              return w;
            };
          }
          const at = (new URLSearchParams(location.search).get("at") || "").split(",").map(Number);
          const sp = at.length >= 2 && at.every(Number.isFinite) ? { x: at[0], z: at[1], yaw: at[2] || 0 } : ctx.save.get("pos", null) || findSpawn();
          const tier = ctx.perf.tier, R5 = Math.min(420, tier.viewDistance * 0.85);
          if (new URLSearchParams(location.search).get("brume") === "courte") sky.setDrawDistance(Math.max(140, Math.min(420, tier.viewDistance * 0.55)) * 1.5);
          await world.load((p) => ctx.ui.loading.progress(0.02 + 0.08 * p), { x: sp.x, z: sp.z, r: R5 });
          fx = createFx(ctx);
          car = createCar(ctx, world, fx);
          walker = createWalker(ctx, world);
          rig = createCameraRig(ctx, world);
          traffic = createTraffic(ctx, world);
          trains = createTrains(ctx, world);
          wild = createWildlife2(ctx);
          villagers = createVillagers(ctx);
          const un = eggs.unlocked();
          if (!un.vehicles.includes(cur.vehicle)) cur.vehicle = "vieille";
          if (!un.colors.includes(cur.color)) cur.color = "creme";
          lamp = new THREE2.SpotLight(16773328, 0, 120, 0.62, 0.75, 1);
          ctx.scene.add(lamp, lamp.target);
          money2.total = ctx.save.get("money", 0);
          Object.assign(car.upgrades, loadUpgrades(ctx.save));
          car.applyUpgrades();
          car.onMoney(onMoney);
          ctx.getShop = shopContent;
          respawnCar(sp.x, sp.z, sp.yaw, 0);
          walker.place(sp.x, sp.z, sp.yaw);
          walker.show(false);
          hud = createHud2(ctx, eggs, {
            vehicle: (k) => {
              cur.vehicle = k;
              const s = car.vehicle.state;
              respawnCar(s.x, s.z, s.yaw, s.speed);
            },
            color: (k) => {
              cur.color = k;
              const s = car.vehicle.state;
              respawnCar(s.x, s.z, s.yaw, s.speed);
            }
          });
          await world.prebuild(sp.x, sp.z, R5, (p) => ctx.ui.loading.progress(0.1 + 0.8 * p));
          const dummies = [new THREE2.Mesh(new THREE2.BoxGeometry(1, 1, 1), world.materials.world), new THREE2.Mesh(new THREE2.BoxGeometry(1, 1, 1), world.materials.windows)];
          for (const d of dummies) d.position.set(sp.x, 0, sp.z);
          walker.show(true);
          walker.group.position.set(sp.x, 0, sp.z);
          await warmCameraModes(ctx, [ctx.camera], [car.vehicle.group, walker.group, world.water.mesh, ...dummies, ...wild.group.children]);
          walker.show(false);
          cheats = createCheats(ctx, {
            sky: () => sky,
            auto: () => sky.weather.auto(true),
            async teleport(xz) {
              const x = xz ? xz[0] : sp.x, z = xz ? xz[1] : sp.z, yaw = xz ? 0 : sp.yaw;
              ctx.ui.toast("Voyage\u2026", { kind: "info", duration: 1500 });
              await world.prebuild(x, z, R5);
              flying = false;
              cruise = false;
              respawnCar(x, z, yaw, 0);
              if (sky.horizon) sky.horizon.reset();
              if (mode === "foot") walker.place(x + 3, z, yaw);
              rig.snap();
            }
          });
          ctx.ui.settings.addHiddenEntry?.({ label: "Triche", onOpen: () => cheats.open() });
          ctx.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
          ctx.canvas.addEventListener("click", () => {
            if (!ctx.paused && !document.querySelector(".rw-modal")) ctx.input.lockPointer();
          });
          ctx.events.on("libre:easteregg", () => {
            ctx.save.flush && ctx.save.flush();
          });
        },
        start() {
          hud.mount();
          hud.cash(Math.floor(money2.total));
          rig.snap();
          world.loadRest().catch((e) => console.warn("[libre] mod\xE8les en arri\xE8re-plan :", e.message || e));
          atTitle = true;
          title = createTitleScreen({
            size: "large",
            logo: "Libre",
            tagline: "Un monde ouvert \xE0 parcourir.",
            buttons: [
              { label: "Jouer", kind: "primary", onPress: () => {
                atTitle = false;
                title.hide();
                ctx.ui.toast("Bonne balade ! Clique sur l\u2019image pour regarder \xE0 la souris.", { kind: "info", duration: 5e3 });
                ctx.ui.toast("Il y a " + eggs.total + " secrets cach\xE9s. J : journal, B : boutique.", { kind: "info", duration: 5e3 });
              } },
              { label: "R\xE9glages", kind: "secondary", onPress: () => ctx.ui.settings.open(() => title.show()) },
              { label: "Commandes", kind: "secondary", onPress: () => ctx.ui.controls.open() }
            ]
          });
          title.show();
          const v0 = car.vehicle.state;
          world.update({ x: v0.x, y: v0.y, z: v0.z }, { x: -Math.sin(v0.yaw), z: -Math.cos(v0.yaw) }, 0, 0, 1);
        },
        update(dt) {
          const i = ctx.input, m = i.mouse;
          modalT -= dt;
          if (modalT <= 0) {
            modalT = 0.25;
            modalOpen = !!document.querySelector(".rw-modal");
          }
          const locked = i.pointerLocked && !modalOpen;
          if (cheats) car.vehicle.invulnerable = cheats.god;
          const look = locked || (m.buttons & 4) !== 0 && !modalOpen && !atTitle;
          const mdx = look ? m.dx : 0, mdy = look ? m.dy : 0;
          const dead = modalOpen || atTitle;
          const v = car.vehicle, vs = v.state;
          if (!dead && i.pressed("photo")) {
            photoOn = !photoOn;
            hud.photo(photoOn);
            car.setStuntsVisible(!photoOn);
            if (photoOn) rig.startPhoto();
            else rig.endPhoto();
          }
          if (!dead) {
            if (i.pressed("journal")) hud.openJournal();
            if (i.pressed("garage")) hud.openGarage(cur);
            if (i.pressed("shop")) hud.openShop(shop);
          }
          if (!dead && !photoOn) {
            if (i.pressed("voler") && mode === "car") {
              flying = !flying;
              if (flying) cruise = false;
              ctx.ui.toast(flying ? "Vol : Z/S vitesse, Espace monter, X descendre. E pour atterrir. (Pas d'argent en vol.)" : "Atterrissage", { kind: "info", duration: 2200 });
            }
            if (i.pressed("croisiere") && mode !== "car") cruise = !cruise;
            else if (i.pressed("croisiere")) {
              cruise = !cruise && !flying;
              ctx.ui.toast(cruise ? "Avance sans arr\xEAt (S ou Espace pour couper)" : "Avance sans arr\xEAt : coup\xE9", { kind: "info", duration: 1400 });
            }
            if (i.pressed("camera") && mode === "car") ctx.ui.toast(MODE_FR[rig.next()], { kind: "info", duration: 1400 });
            if (i.pressed("interact")) {
              if (mode === "car" && (flying || !vs.onGround || Math.abs(vs.speed) > 1.5)) ctx.ui.toast(flying ? "Atterris d'abord (E)" : "Arr\xEAte la voiture pour descendre", { kind: "info", duration: 1400 });
              else if (mode === "car") {
                const lx = -Math.cos(vs.yaw), lz = Math.sin(vs.yaw);
                flying = false;
                cruise = false;
                walker.place(vs.x + lx * 3, vs.z + lz * 3, vs.yaw);
                walker.show(true);
                mode = "foot";
                rig.s.footYaw = vs.yaw;
                rig.snap();
              } else if (mode === "foot" && Math.hypot(walker.s.x - vs.x, walker.s.z - vs.z) < 5) {
                mode = "car";
                walker.show(false);
                rig.snap();
              }
            }
          }
          const sp = vs.speed;
          if (photoOn) {
            car.update(dt, { throttle: 0, steer: 0, brake: 1, handbrake: true, nitro: false }, false);
            rig.free(dt, { f: (i.down("accelerate") ? 1 : 0) - (i.down("brake") ? 1 : 0), r: i.axis("left", "right"), u: (i.down("up") ? 1 : 0) - (i.down("down") ? 1 : 0) }, i.down("nitro"), mdx, mdy);
          } else if (mode === "car") {
            let throttle = 0, brake = 0;
            if (cruise && !dead && (i.down("brake") || i.down("handbrake"))) {
              cruise = false;
              ctx.ui.toast("Avance sans arr\xEAt : coup\xE9", { kind: "info", duration: 1e3 });
            }
            if (!dead) {
              if (i.down("accelerate")) {
                if (sp < -1.5) brake = 1;
                else throttle = 1;
              } else if (i.down("brake")) {
                if (sp > 1.5) brake = 1;
                else throttle = -1;
              } else if (cruise) throttle = 1;
            }
            const lift = flying && !dead ? (i.down("handbrake") || i.down("jump") ? 1 : 0) - (i.down("down") ? 1 : 0) : void 0;
            car.update(dt, { throttle, steer: dead ? 0 : i.axis("left", "right"), brake, handbrake: !dead && !flying && i.down("handbrake"), nitro: !dead && i.down("nitro"), fly: flying, lift }, true);
            car.setView(rig.s.mode === "interior" ? "interior" : "exterior");
            rig.car(dt, { x: vs.x, y: vs.y, z: vs.z, yaw: vs.yaw, pitch: car.st.pitch, roll: car.st.roll, speed: vs.speed, boost: car.st.boost > 0, roll: car.realism.roll }, mdx, mdy, (p, q) => car.eyePose(p, q));
          } else {
            car.setView("exterior");
            car.update(dt, { throttle: 0, steer: 0, brake: 1, handbrake: true, nitro: false }, false);
            if (cruise && !dead && i.down("brake")) cruise = false;
            const w = walker.s, move = dead ? 0 : (i.down("accelerate") || cruise ? 1 : 0) - (i.down("brake") ? 0.6 : 0);
            const yaw = rig.foot(dt, { x: w.x, y: w.y, z: w.z }, dead ? 0 : -i.axis("left", "right") * 2.2 * dt, mdx, mdy);
            walker.update(dt, move, yaw, !dead && i.down("nitro"), !dead && i.pressed("jump"));
            {
              const dx = walker.s.x - vs.x, dz = walker.s.z - vs.z, c = Math.cos(vs.yaw), sn = Math.sin(vs.yaw), lx = dx * c - dz * sn, lz = dx * sn + dz * c, hw = 1.35, hl = 2.7;
              if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
                let nx = lx, nz = lz;
                if (hw - Math.abs(lx) < hl - Math.abs(lz)) nx = Math.sign(lx || 1) * hw;
                else nz = Math.sign(lz || 1) * hl;
                walker.s.x = vs.x + nx * c + nz * sn;
                walker.s.z = vs.z - nx * sn + nz * c;
              }
            }
          }
          const cam = ctx.camera;
          rig.forward(fwd);
          world.update(cam.position, fwd, dt, ctx.time.now, sky.daylight);
          sky.update(dt);
          sky.follow(cam.position);
          streetL.update(1 - sky.daylight, cam.position);
          skyT -= dt;
          if (skyT <= 0) {
            skyT = 0.5;
            sky.setBiome(biomeOf(cam.position.x, cam.position.z));
            const day = sky.daylight, fog = ctx.scene.fog ? ctx.scene.fog.color : new THREE.Color(12375790), cover = Math.max(typeof sky.cloudCover === "number" ? sky.cloudCover : 0.3, sky.weather ? sky.weather.rain : 0);
            const zen = new THREE.Color(397353).lerp(new THREE.Color(4161488), Math.min(1, day * 1.3)).lerp(fog, 0.55 * cover);
            world.water.setSky({ zenith: zen, horizon: fog, sunDir: sky.sunDir, sunColor: 16773836, cover, amount: 0.25 + 0.75 * Math.min(1, day * 1.4) });
          }
          car.night = 1 - sky.daylight;
          car.wet = sky.weather.wetness;
          car.haze = Math.max(sky.weather.rain, sky.weather.snow, 1 - Math.min(1, sky.weather.fog));
          world.setWetness(car.wet);
          traffic.update(dt, car.vehicle, car.night);
          carL.update(1 - sky.daylight, traffic.cars.map((o) => ({ x: o.v.state.x, y: world.groundAt(o.v.state.x, o.v.state.z), z: o.v.state.z, yaw: o.v.state.yaw })));
          if (car.vehicle.destroyed) {
            towT += dt;
            if (towT > 4) {
              towT = 0;
              const fee = Math.min(Math.floor(money2.total), 150), v2 = car.vehicle;
              money2.total -= fee;
              v2.repair();
              v2.state.speed = 0;
              v2.state.vx = 0;
              v2.state.vz = 0;
              payDone();
              ctx.ui.toast(fee ? "Voiture d\xE9truite : remorqu\xE9e et r\xE9par\xE9e (\u2212" + fee + " $)" : "Voiture d\xE9truite : remorqu\xE9e et r\xE9par\xE9e", { kind: "info", duration: 3500 });
            }
          } else towT = 0;
          {
            const wp = mode === "foot" ? walker.s : vs;
            trains.update(dt, wp.x, wp.z, ctx.time.now);
          }
          thinT -= dt;
          if (thinT <= 0) {
            thinT = 3;
            const fps = ctx.perf.stats && ctx.perf.stats.fps;
            if (fps && fps < 30) thin = Math.max(0.25, thin - 0.15);
            else if (fps > 52 && thin < 1) thin = Math.min(1, thin + 0.05);
            world.setThin(thin);
            traffic.setThin(thin);
            wild.setThin && wild.setThin(thin);
          }
          const px = mode === "car" || photoOn ? vs.x : walker.s.x, pz = mode === "car" || photoOn ? vs.z : walker.s.z;
          mirT -= dt;
          if (mirT <= 0) {
            mirT = 0.5;
            const q = world.quality, size = q === "max" ? 512 : q === "standard" ? 320 : 0;
            let near2 = false;
            const fw = ctx.camera.getWorldDirection(new ctx.THREE.Vector3()), fl = Math.hypot(fw.x, fw.z) || 1, hx = fw.x / fl, hz = fw.z / fl;
            if (size) for (let a = -0.9; a <= 0.9 && !near2; a += 0.45) for (let d = 30; d <= 380; d += 70) {
              const c = Math.cos(a), sn = Math.sin(a), x = px + (hx * c - hz * sn) * d, z = pz + (hx * sn + hz * c) * d;
              if (heightAt(x, z) < SEA - 0.3) {
                near2 = true;
                break;
              }
            }
            world.water.setReflection(near2, size);
          }
          villagers.update(dt, px, pz);
          wild.update(dt, px, pz, mode === "car" ? Math.abs(sp) : walker.s.speed, mode === "car");
          fx.update(dt);
          const fx_ = -Math.sin(vs.yaw), fz_ = -Math.cos(vs.yaw);
          lamp.position.set(vs.x + fx_ * 2, vs.y + 1, vs.z + fz_ * 2);
          lamp.target.position.set(vs.x + fx_ * 28, vs.y + 0.2, vs.z + fz_ * 28);
          lamp.intensity = mode === "car" ? Math.max(0, 1 - sky.daylight * 1.4) * (2.4 + 0.8 * car.haze) : 0;
          const e = eggs.check(px, pz);
          if (e) {
            ctx.ui.toast("Easter egg trouv\xE9 : " + e.name, { kind: "good", duration: 4500 });
            const r = e.reward;
            ctx.ui.toast(r.color ? "Nouvelle couleur : " + COLORS[r.color].name : "Nouveau v\xE9hicule : " + VEHICLES[r.vehicle].name, { kind: "good", duration: 4500 });
            ctx.ui.toast(eggs.count + " / " + eggs.total, { kind: "info", duration: 2500 });
          }
          helpT -= dt;
          const near = mode === "foot" && Math.hypot(walker.s.x - vs.x, walker.s.z - vs.z) < 5;
          hud.update(dt, { x: px, z: pz, yaw: mode === "car" ? vs.yaw : rig.s.footYaw, speedKmh: mode === "car" ? Math.abs(sp) * 3.6 : null, hour: sky.hour, hintText: photoOn ? "Photo : ZQSD bouger, E/X monter/descendre, Maj vite, P quitter" : flying ? "En vol : X descendre \xB7 Espace monter \xB7 E atterrir" : helpT > 0 ? HELP : near ? "F : monter dans la voiture" : "" });
          saveT += dt;
          if (saveT > 4) {
            saveT = 0;
            ctx.save.set("pos", { x: vs.x, z: vs.z, yaw: vs.yaw });
            ctx.save.set("hour", sky.hour);
          }
        }
      });
    }
  });

  // games/libre/.portable-entry.js
  init_core();
  boot(() => Promise.resolve().then(() => (init_game(), game_exports)), { gameId: "libre", title: "Libre" });
})();
