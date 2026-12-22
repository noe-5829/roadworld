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
    const key = "roadworld." + gameId, bak = key + ".bak", legacyMark = key + ".legacy";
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
      let j = null, raw2 = null;
      try {
        raw2 = ls.getItem(key);
      } catch (e) {
      }
      if (raw2) j = parse(raw2);
      if (raw2 && !j) fail("sauvegarde principale illisible, tentative avec la copie de secours");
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
          if (dirty) flush2();
          markLegacy(ls);
        }, 0);
      } else if (had) markLegacy(ls);
    }
    const flush2 = () => {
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
        const prev = l.getItem(key);
        if (prev && prev !== payload && parse(prev)) {
          try {
            l.setItem(bak, prev);
          } catch (e) {
          }
        }
        l.setItem(key, payload);
        return true;
      } catch (e) {
        try {
          l.removeItem(bak);
          l.setItem(key, payload);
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
        if (dirty) flush2();
      }, 2e3);
    };
    addEventListener("pagehide", () => {
      if (dirty) flush2();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && dirty) flush2();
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
      flush: flush2,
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
        flush2();
        data = d;
        flush2();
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
        flush2();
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
            l.removeItem(key);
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
      parse = (raw2) => {
        try {
          const j = JSON.parse(raw2);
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
      const raw2 = localStorage.getItem(KEY);
      if (raw2) {
        const j = JSON.parse(raw2);
        if (j && typeof j === "object") for (const k of Object.keys(j)) s[k] = sanitize(k, j[k]);
      }
    } catch (e) {
    }
    let timer = 0;
    const persist2 = () => {
      timer = 0;
      try {
        localStorage.setItem(KEY, JSON.stringify(s));
      } catch (e) {
      }
    };
    const later = () => {
      if (!timer) timer = setTimeout(persist2, 300);
    };
    const flushNow = () => {
      if (timer) {
        clearTimeout(timer);
        persist2();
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
        persist2();
        events.emit("settings:change", { key: "*", value: s });
      },
      /** Valeurs par défaut (copie), pour l'écran des réglages. */
      defaults: () => clone(DEFAULTS),
      /** Écrit tout de suite (avant de quitter vers le menu par exemple). */
      flush() {
        if (timer) {
          clearTimeout(timer);
        }
        persist2();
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
    const norm5 = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const press = (k) => {
      if (!down.has(k)) edge.add(k);
      down.add(k);
    };
    target.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = norm5(e);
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
      down.delete(norm5(e));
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
        const list2 = navigator.getGamepads ? navigator.getGamepads() : EMPTY;
        for (let i = 0; i < list2.length; i++) {
          const p = list2[i];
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
      rebind(action, keys2, silent = false) {
        binds[action] = keys2.slice();
        if (!silent && opts.onRebind) opts.onRebind(action, binds[action].slice());
      },
      /** Rétablit les touches d'origine du jeu (une action, ou toutes). Les réglages sont avertis avec keys = null. */
      resetBindings(action) {
        const list2 = action ? [action] : Object.keys(defaults);
        for (const a of list2) if (defaults[a]) {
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
  function createLoader(renderer2, deps = {}) {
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
    const maxAniso = renderer2 && renderer2.capabilities ? Math.min(4, renderer2.capabilities.getMaxAnisotropy()) : 1;
    const describe2 = (e) => e && e.message || e && e.type || String(e);
    function ensureGLTFLoader2() {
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
          p = ensureGLTFLoader2().then(() => new Promise((res, rej) => newGLTFLoader(THREE2).load(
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
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) {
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
        const list2 = [...new Set(ids)];
        let n = 0, next = 0;
        const errors = [];
        const worker = async () => {
          while (next < list2.length) {
            const id = list2[next++];
            if (!promises.has(id)) promises.set(id, start(id));
            try {
              await promises.get(id);
            } catch (e) {
              promises.delete(id);
              errors.push(e.message);
            }
            if (onProgress) onProgress(++n / list2.length, id);
          }
        };
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list2.length) }, worker));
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
        const scene2 = o.scene || deps.getScene && deps.getScene();
        const cam = camera2 || deps.getCamera && deps.getCamera();
        if (!renderer2 || !object3D || !scene2 || !cam) return;
        let inScene = false;
        for (let p = object3D; p; p = p.parent) if (p === scene2) {
          inScene = true;
          break;
        }
        const oldParent = inScene ? null : object3D.parent;
        const oldIndex = oldParent ? oldParent.children.indexOf(object3D) : -1;
        if (!inScene) scene2.add(object3D);
        const mine = /* @__PURE__ */ new Set();
        object3D.traverse((m) => mine.add(m));
        const touched = [];
        const culled = [];
        scene2.traverse((m) => {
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
        for (let p = object3D.parent; p && p !== scene2; p = p.parent) if (!p.visible) {
          touched.push(p, false);
          p.visible = true;
        }
        const vp = shared.get("rw:warm-vp") || shared.set("rw:warm-vp", [new THREE2.Vector4(), new THREE2.Vector4()]).get("rw:warm-vp");
        renderer2.getViewport(vp[0]);
        renderer2.getScissor(vp[1]);
        const scissorTest = renderer2.getScissorTest();
        const shadowMap = renderer2.shadowMap;
        const prevShadowUpdate = shadowMap.needsUpdate;
        try {
          object3D.updateMatrixWorld(true);
          renderer2.setScissorTest(true);
          renderer2.setScissor(0, 0, 2, 2);
          renderer2.setViewport(0, 0, 2, 2);
          if (o.shadows !== false && shadowMap.enabled && !shadowMap.autoUpdate) shadowMap.needsUpdate = true;
          renderer2.render(scene2, cam);
        } finally {
          renderer2.setViewport(vp[0].x, vp[0].y, vp[0].z, vp[0].w);
          renderer2.setScissor(vp[1].x, vp[1].y, vp[1].z, vp[1].w);
          renderer2.setScissorTest(scissorTest);
          if (!shadowMap.autoUpdate) shadowMap.needsUpdate = prevShadowUpdate;
          for (let i = touched.length - 2; i >= 0; i -= 2) touched[i].visible = touched[i + 1];
          for (const m of culled) m.frustumCulled = true;
          if (!inScene) {
            scene2.remove(object3D);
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
          const list2 = objects.slice();
          const total = list2.length || 1;
          if (!list2.length) return resolve();
          const step2 = () => {
            const o = list2.shift();
            try {
              api.warm(o, camera2);
            } catch (e) {
              console.warn("[roadworld] pr\xE9chauffage ignor\xE9 :", e);
            }
            if (onProgress) onProgress(1 - list2.length / total);
            if (!list2.length) resolve();
            else if (deps.schedule) deps.schedule(step2, 5);
            else setTimeout(step2, 0);
          };
          if (deps.schedule) deps.schedule(step2, 5);
          else setTimeout(step2, 0);
        });
      },
      /** Objet partagé par clé (textures, matériaux, géométries communes) : créé une fois par factory(), jamais en double. */
      shared(key, factory) {
        if (!shared.has(key)) shared.set(key, factory());
        return shared.get(key);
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
  function createPerf(renderer2, settings, events, opts = {}) {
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
      renderer2.setPixelRatio(Math.max(0.5, Math.min(dpr, t.pixelRatio) * scale));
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
        const i = renderer2.info;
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
    events.on("settings:change", ({ key, value }) => {
      if (ownChange) return;
      if (key === "quality" && !forced && value !== (auto ? "auto" : quality)) applyQuality(value);
      else if (key === "resolutionScale" && typeof value === "number") {
        scale = Math.min(1, Math.max(MIN_SCALE, value));
        ceiling = Math.max(ceiling, scale);
        apply();
      } else if (key === "*") {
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
  function createOrigin(events, step2 = STEP) {
    let ox = 0, oz = 0;
    const api = {
      /** Distance (m) à partir de laquelle on recentre. */
      step: step2,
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
        if (Math.abs(x) < step2 && Math.abs(z) < step2) return false;
        const dx = Math.abs(x) >= step2 ? Math.round(x / step2) * step2 : 0;
        const dz = Math.abs(z) >= step2 ? Math.round(z / step2) * step2 : 0;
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
        const list2 = Array.isArray(objects) ? objects : [objects];
        for (const o of list2) {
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
  function color(hex2) {
    const THREE2 = window.THREE;
    const c = new THREE2.Color(hex2);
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
    let tier2 = "medium";
    if (software) tier2 = "low";
    else if (apple) tier2 = "high";
    else if (intelXe || radeonIntegrated) tier2 = "medium";
    else if (weakIntegrated) tier2 = "low";
    else if (/nvidia|geforce|rtx|gtx|radeon|amd/i.test(r)) tier2 = "high";
    return { software, integrated, tier: tier2 };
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
  function createLoop(h3) {
    const { ctx: ctx3, game, perf, input, overlay } = h3;
    let raf = 0, stopped = true;
    let last = 0, nextTick = 0, acc2 = 0, wasPaused = false;
    let dirty = true, lastPausedDraw = 0;
    const capMs = () => {
      if (ctx3.paused) return PAUSE_CAP_MS;
      const cap = ctx3.settings.get("fpsCap");
      return cap > 0 ? 1e3 / cap : 0;
    };
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (stopped) return;
      if (document.hidden || h3.isSuspended()) {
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
        if (h3.onFrameStart) h3.onFrameStart();
        input.poll();
        if (input.pressed("pause")) {
          input.consume("pause");
          ctx3.paused ? ctx3.resume() : ctx3.pause();
        }
        if (!ctx3.paused) {
          if (wasPaused) {
            wasPaused = false;
            acc2 = 0;
            perf.skipFrames(3);
          }
          perf.frame(dtMs);
          acc2 += dt * ctx3.time.scale;
          let n = 0;
          while (acc2 >= STEP2 && n < MAX_STEPS) {
            acc2 -= STEP2;
            n++;
            ctx3.time.now += STEP2;
            try {
              game.update(STEP2);
            } finally {
              input.endStep();
            }
          }
          if (n === MAX_STEPS) acc2 = 0;
          if (game.render) game.render(acc2 / STEP2);
        } else {
          wasPaused = true;
          input.endStep();
        }
      } catch (e) {
        h3.onError(e);
      }
      try {
        if (perf.runScheduled(3)) dirty = true;
        if (!ctx3.paused || dirty || now - lastPausedDraw >= PAUSE_REDRAW_MS) {
          dirty = false;
          lastPausedDraw = now;
          ctx3.renderer.render(ctx3.scene, ctx3.camera);
          perf.afterRender();
          overlay.update(now);
        }
      } catch (e) {
        h3.onError(e);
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
        acc2 = 0;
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
    const h3 = document.createElement("h1");
    h3.textContent = title;
    h3.style.cssText = "margin:0 0 12px;font:400 26px/1.2 'RW Pixel','Silkscreen',system-ui,sans-serif;color:" + YELLOW + ";text-wrap:balance";
    const p = document.createElement("p");
    p.textContent = detail.replace(/« /g, "\xAB\xA0").replace(/ »/g, "\xA0\xBB");
    p.style.cssText = "margin:0 0 16px;white-space:pre-wrap;text-wrap:pretty;font:400 16px/1.5 'RW Text','Pixelify Sans',system-ui,sans-serif";
    const a = document.createElement("a");
    a.textContent = "Recharger la page";
    a.href = location.href;
    a.style.cssText = "color:" + INK + ";background:" + YELLOW + ";padding:10px 16px;text-decoration:none;font:400 16px/1.2 'RW Pixel','Silkscreen',system-ui,sans-serif;border:3px solid " + PAPER + ";display:inline-block";
    card.append(h3, p, a);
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
  function estimateGpuMB(scene2) {
    const seen = /* @__PURE__ */ new Set();
    let bytes = 0;
    scene2.traverse((o) => {
      const g = o.geometry;
      if (g && !seen.has(g.uuid)) {
        seen.add(g.uuid);
        for (const k in g.attributes) {
          const a = g.attributes[k];
          if (a && a.array) bytes += a.array.byteLength;
        }
        if (g.index && g.index.array) bytes += g.index.array.byteLength;
      }
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) for (const k in m) {
        const t = m[k];
        if (t && t.isTexture && !seen.has(t.uuid)) {
          seen.add(t.uuid);
          const im = t.image;
          const w = im && (im.width || im.videoWidth) || 0, h3 = im && (im.height || im.videoHeight) || 0;
          bytes += w * h3 * 4 * (t.generateMipmaps ? 1.34 : 1);
        }
      }
    });
    return bytes / 1048576;
  }
  function createOverlay(ctx3, { force = false, debug = false } = {}) {
    let el2 = null, last = "", nextText = 0, nextMem = 0, mem = 0;
    const visible = () => force || !!ctx3.settings.get("showFps");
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
      ctx3.settings.set("showFps", !ctx3.settings.get("showFps"));
    });
    return {
      /** Appelé par le noyau à chaque image rendue. */
      update(now) {
        if (!visible()) {
          if (el2 && el2.style.display !== "none") el2.style.display = "none";
          return;
        }
        if (now < nextText) return;
        nextText = now + 250;
        const e = ensure();
        if (e.style.display === "none") e.style.display = "block";
        const p = ctx3.perf, s = p.stats;
        if (now >= nextMem) {
          nextMem = now + 2e3;
          mem = estimateGpuMB(ctx3.scene);
        }
        const cap = ctx3.settings.get("fpsCap");
        const rows2 = [
          s.fps.toFixed(0).padStart(3) + " i/s   " + s.frameMs.toFixed(1) + " ms   (plafond " + (cap ? cap : "aucun") + ")",
          "appels " + s.drawCalls + "   triangles " + (s.triangles >= 1e3 ? (s.triangles / 1e3).toFixed(0) + " k" : s.triangles),
          "g\xE9om\xE9tries " + s.geometries + "   textures " + s.textures + "   GPU \u2248 " + mem.toFixed(0) + " Mo",
          "qualit\xE9 " + p.quality + (p.auto ? " (auto)" : "") + "   r\xE9solution \xD7" + p.resolutionScale.toFixed(2) + "   ratio " + ctx3.renderer.getPixelRatio().toFixed(2)
        ];
        const heap = performance && performance.memory;
        if (heap) rows2.push("m\xE9moire JS " + (heap.usedJSHeapSize / 1048576).toFixed(0) + " Mo");
        if (debug) {
          rows2.push("GPU : " + (ctx3.gpu.renderer || "inconnu") + (ctx3.gpu.software ? " [logiciel]" : ""));
          rows2.push("origine (" + ctx3.origin.x + ", " + ctx3.origin.z + ")   pause " + (ctx3.paused ? "oui" : "non") + "   t\xE2ches " + p.pending);
        }
        const txt = rows2.join("\n");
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
    const el2 = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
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
  function ensureTheme(ctx3, fallback) {
    if (document.body.dataset.theme) return;
    const id = ctx3 && ctx3.game && ctx3.game.id || fallback;
    if (id === "arcade" || id === "libre" || id === "goofy") document.body.dataset.theme = id;
  }
  function arrowNav(container) {
    container.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowDown" || e.key === "s" ? 1 : e.key === "ArrowUp" || e.key === "z" ? -1 : 0;
      if (!d || e.target instanceof HTMLInputElement && !["checkbox", "range"].includes(e.target.type)) return;
      const items2 = [...container.querySelectorAll('button:not([disabled]), input:not([type=file]), [tabindex="0"]')].filter((x) => !x.hidden);
      const i = items2.indexOf(document.activeElement);
      const next = items2[(i + d + items2.length) % items2.length];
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
    const key = name + cls;
    let s = cache.get(key);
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
    cache.set(key, s);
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
    const el2 = document.createElement("span");
    el2.className = "rw-stars";
    el2.setAttribute("aria-label", "Niveau de recherche");
    const list2 = Array.from({ length: max }, makeStar);
    list2.forEach((s) => el2.appendChild(s));
    const api = {
      el: el2,
      max,
      /** level : étoiles acquises (0 à max) ; searching : la police cherche (clignotement). */
      set(level, searching = false) {
        const n = Math.max(0, Math.min(max, Math.round(Number(level) || 0)));
        list2.forEach((s, i) => s.classList.toggle("is-on", i < n));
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
    function build3(digits) {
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
          build3(s);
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
  function createBanknotes(ctx3) {
    let active = 0;
    const reduced2 = () => !!(ctx3.settings && ctx3.settings.get && ctx3.settings.get("reducedMotion"));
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
        if (to.el && to.el.animate && !reduced2()) to.el.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], { duration: 260, easing: "steps(3)" });
      };
      if (reduced2() || !document.body.animate || active > 40) {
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
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" || a.nodeType || b.nodeType) return false;
    const ka = Object.keys(a);
    if (ka.length !== Object.keys(b).length) return false;
    for (const k of ka) if (!same(a[k], b[k])) return false;
    return true;
  }
  function createHud(ctx3) {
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
        const score = mkScore(), cash = mkCash(), map = mkMap(), slots = mkSlots(), lamps = mkLamps(6), timer = mkTimer(), act2 = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint();
        Object.assign(refs, { score, map, slots, lamps, timer, action: act2, health, speed, ammo, nitro, hint });
        return [
          h("div", { class: "a-tl" }, map, h("div", { class: "h-info" }, score, cash), slots),
          h("div", { class: "a-tc" }, lamps),
          h("div", { class: "a-tr" }, timer),
          h("div", { class: "a-br" }, act2),
          mkDock(health, speed, ammo, nitro),
          hint
        ];
      },
      libre() {
        const cash = mkCash(), map = mkMap(), timer = mkTimer(), act2 = mkAction(), health = mkHealth(), speed = mkSpeed(), nitro = mkNitro(), hint = mkHint(), slots = mkSlots();
        Object.assign(refs, { map, timer, action: act2, health, speed, nitro, hint, slots, lamps: mkLamps() });
        act2.classList.add("rw-btn--small");
        return [h("div", { class: "l-tl" }, map), h("div", { class: "l-tr" }, cash, timer), mkDock(health, speed, null, nitro), h("div", { class: "l-br" }, act2), hint];
      },
      goofy() {
        const cash = mkCash(), score = mkScore(), lamps = mkLamps(5), timer = mkTimer(), act2 = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint(), map = mkMap(), slots = mkSlots();
        const sign = h("div", { class: "g-sign rw-pixel-text" }, h("span", { text: "Plaines" }), h("span", { text: "Conduite" }));
        const cnt = (cls, ic) => {
          const v = h("b", { class: "rw-num", text: "0" });
          return { v, el: h("div", { class: "g-c " + cls, html: icon(ic) }, v) };
        };
        const an = cnt("an", "heart"), ca = cnt("ca", "car"), pe = cnt("pe", "jump"), po = cnt("po", "siren");
        const help = h("ul", { class: "g-help" });
        const panel2 = h("aside", { class: "g-panel", attrs: { "aria-label": "Aide" } }, sign, h("div", { class: "g-counters" }, an.el, ca.el, pe.el, po.el), help, h("div", { class: "g-foot" }, "Touche ", h("kbd", { text: "H" }), " : masquer ce panneau"));
        Object.assign(refs, { panel: panel2, sign, counters: { animals: an.v, cars: ca.v, people: pe.v, police: po.v }, help, score, lamps, timer, action: act2, health, speed, ammo, nitro, hint, map, slots });
        score.hidden = true;
        return [
          panel2,
          h("div", { class: "g-tc" }, lamps),
          h("div", { class: "g-top" }, cash, timer),
          mkDock(health, speed, ammo, nitro),
          h("div", { class: "g-br" }, act2),
          hint
        ];
      },
      minimal() {
        const cash = mkCash(), speed = mkSpeed(), hint = mkHint(), timer = mkTimer(), act2 = mkAction();
        Object.assign(refs, { speed, hint, timer, action: act2, lamps: mkLamps(), slots: mkSlots(), health: mkHealth() });
        act2.classList.add("rw-btn--small");
        return [h("div", { class: "m-tr" }, cash, timer), h("div", { class: "m-br" }, speed, act2), hint];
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
      slots(list2) {
        const box2 = refs.slots;
        if (!box2) return;
        list2 = Array.isArray(list2) ? list2 : [];
        while (box2.children.length < list2.length) box2.appendChild(h("div", { class: "h-slot" }, h("span"), h("b"), h("i")));
        while (box2.children.length > list2.length) box2.lastChild.remove();
        list2.forEach((it, i) => {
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
            if (!document.hidden && !ctx3.paused) mini.v(mini.g, 96, 96);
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
      help(list2) {
        const u = refs.help;
        if (!u) return;
        u.textContent = "";
        for (const r of list2 || []) u.appendChild(h("li", null, ...(r.keys || []).map((k) => h("kbd", { text: k })), h("span", { text: r.label || "" })));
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
        ensureTheme(ctx3, LAYOUT_THEME[layout]);
        refs = {};
        el2 = h("div", { class: "rw-hud hud--" + layout }, BUILD[layout]());
        root().appendChild(el2);
        addEventListener("keydown", onKey);
        applyAll();
      },
      /** Pose une valeur : score cash timer wanted health speed ammo slots minimap action (+ nitro hint biome counters help). */
      set(key, value) {
        if (key in values && same(values[key], value)) return;
        values[key] = value;
        if (el2 && APPLY[key]) APPLY[key](value);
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
  function createOverlays(ctx3) {
    let loadEl = null, fill = null, titleEl = null, pct = null;
    const loading2 = {
      show(title) {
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
        titleEl.textContent = title || "Chargement";
        loadEl.hidden = false;
        loading2.progress(0);
      },
      progress(p) {
        if (!loadEl) return;
        const v = Math.max(0, Math.min(1, Number(p) || 0));
        const step2 = Math.round(v * 20) / 20;
        if (fill._s !== step2) {
          fill._s = step2;
          fill.style.transform = "scaleX(" + step2 + ")";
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
    function dialog(cls, title, bodyNode, actions, dismissable, tone) {
      const prevFocus = document.activeElement;
      const card = h("div", { class: "rw-card rw-pop " + cls, attrs: { role: "dialog", "aria-modal": "true" } });
      const overlay = h("div", { class: "rw-screen rw-dim" }, card);
      const close2 = () => {
        overlay.remove();
        removeEventListener("keydown", onKey, true);
        prevFocus && prevFocus.focus && prevFocus.focus();
      };
      const onKey = (e) => {
        if (e.key === "Escape" && dismissable) {
          e.stopPropagation();
          close2();
        }
      };
      addEventListener("keydown", onKey, true);
      if (tone === "bad") card.classList.add("rw-modal--bad");
      if (title) card.appendChild(h("h2", { class: "rw-title" }, tone === "bad" ? h("span", { class: "rw-ico-lg", html: icon("cross") }) : null, title));
      if (bodyNode) card.appendChild(bodyNode);
      const bar = h("div", { class: "rw-actions" });
      (actions && actions.length ? actions : [{ label: "OK", kind: "primary" }]).forEach((a) => {
        bar.appendChild(h("button", { class: "rw-btn " + kindClass(a.kind), attrs: { type: "button" }, text: a.label, on: { click: () => {
          close2();
          a.onPress && a.onPress();
        } } }));
      });
      card.appendChild(bar);
      arrowNav(card);
      root().appendChild(overlay);
      (bar.firstChild || card).focus();
      return { close: close2, el: overlay };
    }
    const kindClass = (k) => k === "danger" ? "rw-btn--danger" : k === "secondary" ? "rw-btn--secondary" : k === "good" ? "rw-btn--good" : "";
    const asNode = (b) => b == null ? null : typeof b === "object" ? b : h("p", { class: "rw-sub", text: String(b) });
    function modal(o = {}) {
      return dialog("rw-modal", o.title, asNode(o.body), o.actions, o.dismissable !== false, o.tone);
    }
    function gameOver(o = {}) {
      const rows2 = h("ul", { class: "rw-list rw-over-rows" }, (o.rows || []).map((r) => h("li", { class: "rw-row" }, h("span", { text: r.label }), h("b", { class: "rw-val", text: String(r.value) }))));
      return dialog("rw-over", o.title || "Termin\xE9", rows2, o.actions, false);
    }
    return { loading: loading2, toast, modal, gameOver };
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
  function slider(min, max, step2, value, onInput, fmt6) {
    const val = h("span", { class: "rw-val", text: fmt6(value) });
    const input = h("input", { class: "rw-range", type: "range", min, max, step: step2, value });
    input.addEventListener("input", () => {
      const v = parseFloat(input.value);
      setText(val, fmt6(v));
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
  function buildSettings(ctx3, onBack, openControls) {
    const S3 = ctx3.settings, tell = (t, k) => ctx3.ui && ctx3.ui.toast && ctx3.ui.toast(t, { kind: k });
    const pct = (v) => Math.round(v * 100) + " %";
    const colA = h(
      "div",
      { class: "rw-col" },
      h("h2", { class: "rw-section", text: "Image" }),
      row("Qualit\xE9", segment(QUALITY, S3.get("quality") || "auto", (v) => {
        S3.set("quality", v);
        ctx3.perf && ctx3.perf.setQuality && ctx3.perf.setQuality(v);
      })),
      row("Images / s max", segment(FPSCAP, S3.get("fpsCap") == null ? 60 : S3.get("fpsCap"), (v) => S3.set("fpsCap", v))),
      row("R\xE9solution", ...slider(0.5, 1, 0.05, S3.get("resolutionScale") || 1, (v) => S3.set("resolutionScale", v), pct)),
      row("Compteur d'images/s", toggle(S3.get("showFps"), (v) => S3.set("showFps", v), "Afficher les images par seconde")),
      row("Plein \xE9cran", h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Plein \xE9cran", on: { click: () => {
        try {
          document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        } catch (e) {
        }
      } } })),
      row("Mouvement r\xE9duit", toggle(S3.get("reducedMotion"), (v) => {
        S3.set("reducedMotion", v);
        applyMotion(S3);
      }, "Mouvement r\xE9duit"))
    );
    const colB = h("div", { class: "rw-col" });
    if (ctx3.save) {
      const file = h("input", { type: "file", accept: "application/json,.json", hidden: true });
      const IMPORT_MAX = 2 * 1024 * 1024;
      const fail = (body) => ctx3.ui && ctx3.ui.modal ? ctx3.ui.modal({ tone: "bad", title: "Sauvegarde impossible", body, actions: [{ label: "Fermer", kind: "primary" }] }) : tell(body, "bad");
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
        confirmModal(ctx3, { title: "Remplacer ta partie ?", body: "La partie en cours sera remplac\xE9e par la sauvegarde import\xE9e.", actions: [
          { label: "Annuler", kind: "secondary" },
          { label: "Importer", kind: "danger", onPress: () => {
            let ok = false;
            try {
              ok = ctx3.save.import(text) !== false;
            } catch (e) {
              ok = false;
            }
            if (!ok) return fail("La sauvegarde n\u2019a pas pu \xEAtre import\xE9e. Ta partie actuelle n\u2019a pas \xE9t\xE9 modifi\xE9e.");
            confirmModal(ctx3, { title: "Sauvegarde import\xE9e", body: "Recharge la page pour reprendre avec cette sauvegarde.", actions: [{ label: "Recharger", onPress: () => location.reload() }] });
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
              ctx3.save.flush && ctx3.save.flush();
              download("roadworld-" + (ctx3.game && ctx3.game.id || "sauvegarde") + ".json", ctx3.save.export());
              tell("Sauvegarde export\xE9e.", "good");
            } catch (e) {
              fail("L\u2019export a \xE9chou\xE9. Ta partie n\u2019a pas \xE9t\xE9 modifi\xE9e.");
            }
          } } }),
          h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Importer", on: { click: () => file.click() } }),
          h("button", { class: "rw-btn rw-btn--danger rw-btn--small", attrs: { type: "button" }, text: "Effacer", on: { click: () => confirmModal(ctx3, { title: "Effacer la partie ?", body: "Tout ton avancement dans ce jeu sera perdu.", actions: [{ label: "Garder", kind: "secondary" }, { label: "Effacer", kind: "danger", onPress: () => {
            try {
              ctx3.save.clear();
            } catch (e) {
              return fail("L\u2019effacement a \xE9chou\xE9 : le stockage du navigateur est indisponible. Ta partie n\u2019a pas \xE9t\xE9 effac\xE9e.");
            }
            location.reload();
          } }] }) } })
        ),
        file
      );
    }
    const resetBtn = h("button", { class: "rw-btn rw-btn--danger rw-btn--small", attrs: { type: "button" }, text: "R\xE9initialiser", on: { click: () => confirmModal(ctx3, { title: "R\xE9initialiser les r\xE9glages ?", body: "Qualit\xE9, affichage et touches reviennent \xE0 leur valeur de d\xE9part.", actions: [{ label: "Annuler", kind: "secondary" }, { label: "R\xE9initialiser", kind: "danger", onPress: () => {
      S3.reset();
      applyMotion(S3);
      if (ctx3.input && ctx3.input.resetBindings) ctx3.input.resetBindings();
      onBack && onBack();
    } }] }) } });
    const keysBtn = openControls && ctx3.input && h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Touches", on: { click: openControls } });
    if (keysBtn) colB.append(h("div", { class: "rw-tabs rw-tabs--gap" }, keysBtn));
    const list2 = h("div", { class: "rw-scroll rw-cols" }, colA, colB);
    return h(
      "div",
      { class: "rw-settings", style: { display: "contents" } },
      h("h1", { class: "rw-title", text: "R\xE9glages" }),
      list2,
      h(
        "div",
        { class: "rw-foot" },
        h("button", { class: "rw-btn rw-btn--secondary", attrs: { type: "button" }, html: icon("back"), on: { click: onBack } }, "Retour"),
        resetBtn,
        ...(ctx3.hiddenSettingsEntries || []).map((e) => h("button", { class: "rw-hidden-entry", attrs: { type: "button", "aria-label": e.label || "Entr\xE9e discr\xE8te" }, on: { click: () => e.onOpen && e.onOpen() } }))
      )
    );
  }
  function describe(ctx3) {
    const inp = ctx3.input;
    if (!inp) return [];
    let d = inp.describe ? inp.describe() : inp.bindings ? inp.bindings() : {};
    if (Array.isArray(d)) return d.map((r) => ({ action: r.action || r.id, label: r.label, keys: r.keys || [] }));
    return Object.entries(d).map(([action, v]) => ({ action, label: v && v.label, keys: Array.isArray(v) ? v : v && v.keys || [] }));
  }
  function buildControls(ctx3, onBack) {
    const list2 = h("div", { class: "rw-scroll" });
    let listening = null;
    const stop = () => {
      if (listening) {
        removeEventListener("keydown", listening.fn, true);
        listening = null;
      }
    };
    function save2(action, keys2) {
      ctx3.input.rebind && ctx3.input.rebind(action, keys2);
    }
    const rawBindings = () => ctx3.input && ctx3.input.bindings ? ctx3.input.bindings() : {};
    function render() {
      stop();
      clear(list2);
      const rows2 = describe(ctx3);
      if (!rows2.length) list2.appendChild(h("p", { class: "rw-note", text: "Aucune commande d\xE9clar\xE9e par ce jeu." }));
      const editable = !!(ctx3.input && ctx3.input.rebind);
      for (const r of rows2) {
        const keys2 = h("div", { class: "rw-keys" });
        r.keys.forEach((k) => keys2.appendChild(h("kbd", { text: k })));
        if (!r.keys.length) keys2.appendChild(h("span", { class: "rw-note", text: "\u2014" }));
        const edit = editable && h("button", { class: "rw-tab", attrs: { type: "button" }, text: "Changer", on: { click: () => listen(r, keys2, edit) } });
        list2.appendChild(h("div", { class: "rw-row" }, h("span", { text: r.label || r.action }), keys2, edit));
      }
      if (editable) list2.appendChild(h("p", { class: "rw-note", text: "Clique sur \xAB Changer \xBB puis appuie sur la nouvelle touche. \xC9chap annule." }));
    }
    function listen(r, keysEl, btn) {
      stop();
      render();
      const idx = describe(ctx3).findIndex((x) => x.action === r.action);
      const rowEl = list2.children[idx], k = rowEl.querySelector(".rw-keys");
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
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const hit = Object.keys(rawBindings()).find((a) => a !== r.action && (rawBindings()[a] || []).includes(key));
        const other = hit && (describe(ctx3).find((x) => x.action === hit) || { action: hit, label: hit });
        save2(r.action, [key]);
        render();
        if (other && ctx3.ui) ctx3.ui.toast("Cette touche sert aussi \xE0 : " + (other.label || other.action), { kind: "bad" });
      };
      listening = { fn };
      addEventListener("keydown", fn, true);
    }
    render();
    const reset = ctx3.input && ctx3.input.resetBindings && h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Touches par d\xE9faut", on: { click: () => {
      ctx3.input.resetBindings();
      render();
    } } });
    return h(
      "div",
      { class: "rw-controls", style: { display: "contents" } },
      h("h1", { class: "rw-title", text: "Commandes" }),
      list2,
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
      confirmModal = (ctx3, o) => ctx3.ui && ctx3.ui.modal ? ctx3.ui.modal(o) : o.actions.find((a) => a.kind === "danger").onPress();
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
    const cashEl = h("p", { class: "rw-shop-cash" });
    const tabBar = h("nav", { class: "rw-gs-tabs", attrs: { role: "tablist" } });
    const list2 = h("div", { class: "rw-gs-list" });
    const panel2 = h("div", { class: "rw-gs-stats" });
    const cur2 = () => (g.vehicles || []).find((v) => v.id === g.vehicleId) || (g.vehicles || [])[0] || null;
    const equipOf = () => g.equipment || [];
    const apply = (ok, local) => {
      preview = null;
      if (!ok) return render();
      if (g.refresh) {
        const r = g.refresh() || {};
        for (const k of ["cash", "vehicleId", "vehicles", "equipment"]) if (r[k] !== void 0) g[k] = r[k];
      } else local();
      render();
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
      clear(panel2);
      const v = cur2();
      const before = totals(v, equipOf());
      const after = preview || before;
      panel2.append(h("h3", { class: "rw-section", text: v ? v.name + (v.maxLevel ? " \xB7 niveau " + (v.level || 1) + "/" + v.maxLevel : "") : "Aucun v\xE9hicule" }));
      for (const [k, label] of STATS) {
        const b = before[k], a = after[k], lo = Math.min(a, b), d = Math.abs(a - b);
        panel2.append(h(
          "div",
          { class: "rw-gs-stat" },
          h("span", { class: "rw-gs-label", text: label }),
          h("div", { class: "rw-gs-bar" }, h("i", { class: "f", style: { width: lo + "%" } }), d ? h("i", { class: "d " + (a > b ? "up" : "down"), style: { left: lo + "%", width: d + "%" } }) : null),
          h("span", { class: "rw-gs-num" + (a > b ? " is-up" : a < b ? " is-down" : ""), text: a === b ? String(b) : b + " \u2192 " + a })
        ));
      }
    }
    function vehicleRows() {
      for (const v of g.vehicles || []) {
        const mine = v.id === g.vehicleId;
        const eq = equipOf();
        const actions = [];
        if (!v.owned) actions.push(button("Acheter " + fmt(v.price), g.cash >= v.price, () => apply(g.onBuyVehicle && g.onBuyVehicle(v), () => {
          v.owned = true;
          g.cash -= v.price;
        }), () => totals(v, eq)));
        else if (!mine) actions.push(button("Choisir", true, () => apply(g.onSelectVehicle && g.onSelectVehicle(v), () => {
          g.vehicleId = v.id;
        }), () => totals(v, eq)));
        else actions.push(h("span", { class: "rw-sub", text: "Choisi" }));
        if (v.owned && mine) {
          const maxed = v.maxLevel && (v.level || 1) >= v.maxLevel;
          actions.push(maxed ? h("span", { class: "rw-sub", text: "Niveau max" }) : button(
            "Am\xE9liorer " + fmt(v.upgradePrice),
            g.cash >= v.upgradePrice,
            () => apply(g.onUpgrade && g.onUpgrade(v), () => {
              v.level = (v.level || 1) + 1;
              if (v.statsNext) v.stats = v.statsNext;
              g.cash -= v.upgradePrice;
            }),
            () => totals({ ...v, stats: v.statsNext || v.stats }, eq)
          ));
        }
        list2.append(h(
          "div",
          { class: "rw-row rw-gs-row" + (mine ? " is-current" : "") + (v.owned ? "" : " is-locked") },
          h("span", { class: "rw-gs-name" }, h("b", { class: "rw-pixel-text", text: v.name }), h("small", { class: "rw-sub", text: v.owned ? "Niveau " + (v.level || 1) + (v.maxLevel ? "/" + v.maxLevel : "") : "\xC0 acheter" })),
          h("span", { class: "rw-gs-actions" }, actions)
        ));
      }
    }
    function equipmentRows() {
      const v = cur2();
      for (const e of equipOf()) {
        const eff = STATS.filter(([k]) => e.effect && e.effect[k]).map(([k, l]) => (e.effect[k] > 0 ? "+" : "") + e.effect[k] + " " + l).join(" \xB7 ");
        const toggled = (on) => totals(v, equipOf().map((x) => x.id === e.id ? { ...x, equipped: on } : x));
        let act2;
        if (!e.owned) act2 = button("Acheter " + fmt(e.price), g.cash >= e.price, () => apply(g.onBuyEquip && g.onBuyEquip(e), () => {
          e.owned = true;
          g.cash -= e.price;
        }), () => toggled(true));
        else if (!e.equipped) act2 = button("\xC9quiper", true, () => apply(g.onEquip && g.onEquip(e, true), () => {
          e.equipped = true;
        }), () => toggled(true));
        else act2 = button("Retirer", true, () => apply(g.onEquip && g.onEquip(e, false), () => {
          e.equipped = false;
        }), () => toggled(false));
        list2.append(h(
          "div",
          { class: "rw-row rw-gs-row" + (e.equipped ? " is-current" : "") },
          h("span", { class: "rw-ico-lg", html: e.icon ? icon(e.icon) : "" }),
          h("span", { class: "rw-gs-name" }, h("b", { class: "rw-pixel-text", text: e.name }), h("small", { class: "rw-sub", text: eff || e.note || "" })),
          h("span", { class: "rw-gs-actions" }, act2)
        ));
      }
    }
    function render() {
      clear(cashEl);
      cashEl.append(h("span", { class: "rw-sub", text: "Argent" }), h("span", { class: "rw-num rw-money", text: fmt(g.cash) }));
      clear(tabBar);
      const T2 = [];
      if (g.vehicles && g.vehicles.length) T2.push(["vehicules", "V\xE9hicules"]);
      if (g.equipment && g.equipment.length) T2.push(["equipements", "\xC9quipements"]);
      if (articles) T2.push(["articles", "Articles"]);
      for (const [id, label] of T2) tabBar.append(h("button", { class: "rw-btn rw-btn--small" + (id === tab ? " is-current" : " rw-btn--secondary"), attrs: { type: "button", role: "tab" }, text: label, on: { click: () => {
        tab = id;
        preview = null;
        render();
      } } }));
      clear(list2);
      if (tab === "vehicules") vehicleRows();
      else if (tab === "equipements") equipmentRows();
      else if (articles) list2.append(articles);
      renderStats();
      panel2.hidden = tab === "articles";
    }
    render();
    return h("div", { class: "rw-gs" }, h("div", { class: "rw-gs-head" }, cashEl, tabBar), h("div", { class: "rw-gs-body" }, list2, panel2));
  }
  var STATS, fmt, clamp2;
  var init_garage_shop = __esm({
    "common/ui/garage-shop.js"() {
      init_dom();
      init_icons();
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
    let items2 = (o.items || []).map((x) => ({ ...x }));
    let cash = Number(o.cash) || 0;
    const head2 = h("p", { class: "rw-shop-cash" });
    const body = h("div", { class: "rw-shop" });
    const render = () => {
      clear(head2);
      head2.append(h("span", { class: "rw-sub", text: "Argent" }), h("span", { class: "rw-num rw-money", text: fmt2(cash) }));
      clear(body);
      for (const it of items2) {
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
              if (r.items) items2 = r.items.map((x) => ({ ...x }));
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
      if (!items2.length) body.appendChild(h("p", { class: "rw-sub", text: "Rien \xE0 acheter pour le moment." }));
    };
    render();
    return h("div", { class: "rw-shop-wrap" }, head2, body);
  }
  function createShop(ctx3) {
    return {
      show(o = {}) {
        ctx3.ui.modal({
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
  function commandsNode(list2) {
    return h("ul", { class: "rw-cmd-list" }, (list2 || []).map((r) => h(
      "li",
      { class: "rw-row" },
      h("span", { class: "rw-cmd-keys" }, (r.keys || []).map((k) => h("kbd", { text: k }))),
      h("span", { text: r.label || "" })
    )));
  }
  function createPause(ctx3, overlays) {
    let el2 = null, card = null, tabBar = null, body = null, current = "reprendre";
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
      if (!id) {
        body.append(h("p", { class: "rw-sub m-pause-hint", text: "Le jeu est en pause. \xC9chap ou \xAB Reprendre \xBB pour continuer." }));
        return;
      }
      if (id === "boutique") {
        const s = ctx3.getShop ? ctx3.getShop() : null;
        body.append(buildShopNode(s || { title: "Boutique", cash: 0, items: [] }));
      } else if (id === "commandes") {
        const list2 = ctx3.getCommands ? ctx3.getCommands() : null;
        body.append(list2 ? commandsNode(list2) : buildControls(ctx3, () => setTab(null)));
      } else if (id === "reglages") {
        body.append(buildSettings(ctx3, () => setTab(null), () => setTab("commandes")));
      }
      const first = body.querySelector("button, input") || tabBar.querySelector(".is-current") || tabBar.querySelector("button");
      if (first) first.focus();
    }
    function build3() {
      tabBar = h(
        "nav",
        { class: "m-pause-tabs", attrs: { role: "tablist", "aria-label": "Menu pause" } },
        TABS.map((t) => h("button", {
          class: "rw-btn rw-btn--small",
          data: { tab: t.id },
          attrs: { type: "button", role: "tab" },
          html: icon(t.ic),
          text: t.label,
          on: { click: () => t.action ? ctx3.resume() : setTab(t.id) }
        }))
      );
      body = h("div", { class: "m-pause-body" });
      const quit = h("button", {
        class: "rw-btn rw-btn--danger rw-btn--small m-pause-quit",
        attrs: { type: "button" },
        html: icon("exit"),
        text: "Quitter",
        on: { click: () => overlays.modal({
          title: "Quitter ?",
          body: "La partie est sauvegard\xE9e automatiquement. Tu retournes au menu principal.",
          actions: [{ label: "Rester", kind: "secondary" }, { label: "Quitter", kind: "danger", onPress: () => ctx3.quitToMenu() }]
        }) }
      });
      card = h(
        "div",
        { class: "rw-card rw-pause", attrs: { role: "dialog", "aria-modal": "true", "aria-label": "Pause" } },
        h("h1", { class: "rw-title", text: "Pause" }),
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
        ensureTheme(ctx3);
        if (!el2) build3();
        el2.hidden = false;
        tabBar.hidden = false;
        setTab(null);
      },
      close() {
        if (el2) el2.hidden = true;
      },
      /** Ouvre les réglages seuls (hors pause) : utilisé par le menu principal. */
      openSettings(onClose) {
        if (!el2) build3();
        el2.hidden = false;
        card.classList.add("rw-panel-wide");
        tabBar.hidden = true;
        clear(body);
        body.append(buildSettings(ctx3, () => {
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

  // common/ui/card.js
  function statBars(stats = {}) {
    const mk = (ic, v) => h("div", { class: "rw-stat" }, h("span", { class: "rw-stat-ico", html: icon(ic) }), h("div", { class: "rw-bar", style: { "--v": norm(v).toFixed(2), "--c": "var(--rw-paper)" } }, h("i")));
    return h("div", { class: "rw-stats" }, mk("engine", stats.engine), mk("shield", stats.armor), mk("heart", stats.health));
  }
  function createCard() {
    let el2 = null, cols = [], opts = null, index = 0, onKey = null;
    function build3() {
      clear(el2);
      cols = [];
      opts.items.forEach((it, i) => {
        const r = RARITY[it.rarity] || RARITY.common;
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
    function select(i, fire2) {
      index = Math.max(0, Math.min(cols.length - 1, i));
      cols.forEach((c, k) => c.classList.toggle("is-selected", k === index));
      if (fire2 && opts.onSelect) opts.onSelect(opts.items[index], index);
    }
    return {
      /** show({ items:[{name, rarity:'common'|'rare'|'epic'|'legendary', stats:{engine,armor,health} (0–1), canvas}], index, onSelect(item,i), onBack }) */
      show(o) {
        this.close();
        opts = o;
        index = o.index || 0;
        el2 = h("div", { class: "rw-screen rw-fiches", attrs: { role: "listbox" } });
        root().appendChild(el2);
        build3();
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
      update(items2) {
        if (opts) {
          opts.items = items2;
          build3();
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
  var RARITY, norm;
  var init_card = __esm({
    "common/ui/card.js"() {
      init_dom();
      init_icons();
      RARITY = {
        common: { label: "Commun", color: "var(--rw-rarity-common)" },
        rare: { label: "Rare", color: "var(--rw-rarity-rare)" },
        epic: { label: "\xC9pique", color: "var(--rw-rarity-epic)" },
        legendary: { label: "L\xE9gendaire", color: "var(--rw-rarity-legendary)" }
      };
      norm = (v) => {
        v = Number(v) || 0;
        return Math.max(0, Math.min(1, v > 1 ? v / 100 : v));
      };
    }
  });

  // common/ui/garage.js
  function createGarage() {
    let el2 = null, opts = null, index = 0, items2 = [], onKey = null, onWheel = null;
    const R2 = {};
    function thumb(it) {
      const t = it.thumb;
      if (t && t.nodeType === 1) return t;
      if (typeof t === "string") return h("img", { src: t, alt: "", class: "rw-pixel" });
      return h("span", { class: "g-ph", html: icon("car"), style: { color: it.locked ? "var(--rw-shade)" : cssColor(it.color) } });
    }
    function buildItems() {
      clear(R2.car);
      items2.forEach((it, i) => R2.car.appendChild(h("button", { class: "g-car", attrs: { type: "button", "aria-label": it.name }, on: { click: () => select(i) } }, h("div", { class: "g-thumb" }, thumb(it)))));
    }
    function counts() {
      const c = { common: 0, rare: 0, epic: 0, legendary: 0 };
      items2.forEach((it) => {
        if (!it.locked && c[it.rarity] != null) c[it.rarity]++;
      });
      return opts.counts ? { ...c, ...opts.counts } : c;
    }
    function refresh() {
      const it = items2[index];
      if (!it) return;
      const r = RARITY[it.rarity] || RARITY.epic;
      el2.style.setProperty("--g-bg", it.rarity ? r.color : "var(--rw-garage-bg)");
      setText(R2.name, it.name);
      setText(R2.rar, r.label);
      R2.stats.replaceWith(R2.stats = statBars(it.stats));
      const cs = counts(), total = items2.length, owned2 = items2.filter((x) => !x.locked).length;
      setText(R2.total, owned2 + "/" + total);
      for (const k in R2.counts) setText(R2.counts[k], cs[k]);
      [...R2.car.children].forEach((b, i) => {
        const o = i - index;
        b.classList.toggle("is-far", Math.abs(o) > 2);
        b.classList.toggle("is-sel", o === 0);
        b.style.setProperty("--o", o);
      });
      const up = it.upgrade || { level: 0, max: 1 };
      setVar(R2.upBar.firstChild, "--v", (up.max ? up.level / up.max : 0).toFixed(2));
      const maxed = up.level >= up.max, poor = opts.cash != null && up.price != null && opts.cash < up.price;
      R2.buy.disabled = it.locked ? false : maxed || poor;
      setText(R2.price, it.locked ? it.price != null ? it.price : "" : maxed ? "Max" : up.price != null ? up.price : "");
      const cur2 = it.color != null ? cssColor(it.color).toLowerCase() : null;
      R2.pal.forEach((b) => b.classList.toggle("is-sel", b.dataset.c === cur2));
    }
    function select(i) {
      const n = Math.max(0, Math.min(items2.length - 1, i));
      if (n === index && R2.ready) return;
      index = n;
      R2.ready = true;
      refresh();
      opts.onSelect && opts.onSelect(items2[index], index);
    }
    function paint3(c) {
      const it = items2[index];
      if (!it || it.locked) return;
      it.color = c;
      refresh();
      opts.onPaint && opts.onPaint(it, c, R2.pal.findIndex((b) => b.dataset.c === c));
    }
    return {
      /** show({ items:[{id,name,rarity,stats,color,thumb,locked,price,upgrade:{level,max,price}}], index, stage:<canvas>, palette, cash,
       *   counts, onSelect(item,i), onPaint(item,hex), onUpgrade(item), onPlay(item), onBack() }) */
      show(o) {
        this.close();
        opts = o;
        items2 = o.items || [];
        index = Math.max(0, Math.min(items2.length - 1, o.index || 0));
        R2.ready = false;
        const pal = o.palette || PALETTE;
        R2.name = h("div", { class: "g-name rw-num" });
        R2.rar = h("div", { class: "g-rar rw-num" });
        R2.stats = h("div");
        R2.total = h("div", { class: "g-total rw-num" });
        R2.car = h("div", { class: "g-carousel", attrs: { role: "listbox" } });
        R2.counts = {};
        const chips = h("div", { class: "g-counts" }, Object.keys(COUNT_COLORS).map((k) => {
          const n = h("b", { class: "rw-num", text: "0" });
          R2.counts[k] = n;
          return h("div", { class: "g-chip", style: { color: COUNT_COLORS[k] }, attrs: { title: RARITY[k].label } }, n, h("span", { html: icon("car") }));
        }));
        R2.upBar = h("div", { class: "rw-bar rw-bar--ticks g-upbar", style: { "--c": "var(--rw-money)" } }, h("i"));
        R2.price = h("b", { class: "rw-num" });
        R2.buy = h("button", { class: "rw-btn g-buy", attrs: { type: "button", "aria-label": "Acheter" }, style: { "--b": "var(--rw-upgrade)", "--b-deep": "var(--rw-violet-deep)", "--b-ink": "var(--rw-white)", borderColor: "var(--rw-white)" }, html: icon("cart"), on: { click: () => {
          const it = items2[index];
          opts.onUpgrade && opts.onUpgrade(it);
        } } });
        R2.buy.append(R2.price);
        R2.pal = pal.map((c) => {
          const k = cssColor(c).toLowerCase();
          return h("button", { class: "g-sw", data: { c: k }, style: { background: k }, attrs: { type: "button", "aria-label": "Couleur " + k }, on: { click: () => paint3(k) } });
        });
        const play = h("button", { class: "rw-btn rw-btn--gray g-play", attrs: { type: "button", "aria-label": "Jouer" }, html: icon("play"), on: { click: () => opts.onPlay && opts.onPlay(items2[index]) } });
        const back = h("button", { class: "rw-btn rw-btn--gray g-back", attrs: { type: "button", "aria-label": "Retour" }, html: icon("back"), on: { click: () => opts.onBack && opts.onBack() } });
        const stage = h("div", { class: "g-stage" }, o.stage || null);
        el2 = h(
          "div",
          { class: "rw-screen rw-garage" + (o.stage ? " has-stage" : "") },
          h("div", { class: "g-head" }, R2.name, R2.rar, R2.stats),
          R2.total,
          stage,
          R2.car,
          h(
            "aside",
            { class: "g-side" },
            h("div", { class: "g-box" }, chips),
            h("div", { class: "g-box g-up" }, h("h2", { class: "rw-num", text: "Am\xE9lioration" }), h("div", { class: "g-uprow" }, h("span", { class: "rw-ico-lg", html: icon("star"), style: { color: "var(--rw-amber)" } }), R2.upBar, h("span", { class: "rw-ico-lg", html: icon("star"), style: { color: "var(--rw-paper-cool)" } })), R2.buy),
            h("div", { class: "g-box g-pal" }, R2.pal)
          ),
          play,
          back
        );
        root().appendChild(el2);
        buildItems();
        refresh();
        opts.onSelect && opts.onSelect(items2[index], index);
        R2.ready = true;
        onKey = (e) => {
          if (e.target && e.target.closest && e.target.closest(".rw-modal")) return;
          const k = e.key;
          if (k === "ArrowDown" || k === "s") select(index + 1);
          else if (k === "ArrowUp" || k === "z") select(index - 1);
          else if (k === "Enter") opts.onPlay && opts.onPlay(items2[index]);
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
        items2 = newItems;
        if (extra) Object.assign(opts, extra);
        index = Math.max(0, Math.min(items2.length - 1, index));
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
        return items2[index];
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
        const L = [0.2, 0.34, 0.46, 0.58, 0.68, 0.78, 0.86];
        for (let r = 0; r < 7; r++) for (let c = 0; c < 13; c++) out.push(hex((c * 27 + 330) % 360, r === 0 ? 0.5 : 0.85, L[r]));
        return out;
      })();
      COUNT_COLORS = { common: "var(--rw-green)", rare: "var(--rw-blue)", epic: "var(--rw-violet-light)", legendary: "var(--rw-rarity-legendary)" };
      cssColor = (c) => typeof c === "number" ? "#" + c.toString(16).padStart(6, "0") : c || "var(--rw-neutral)";
    }
  });

  // common/ui/panels.js
  var init_panels = __esm({
    "common/ui/panels.js"() {
    }
  });

  // common/ui/title.js
  var init_title = __esm({
    "common/ui/title.js"() {
      init_dom();
    }
  });

  // common/ui/index.js
  function createUI(ctx3) {
    root();
    if (ctx3.settings) {
      applyMotion(ctx3.settings);
      ctx3.events && ctx3.events.on && ctx3.events.on("settings:change", (e) => {
        if (!e || e.key === "reducedMotion" || e.key === "*") applyMotion(ctx3.settings);
      });
    }
    const overlays = createOverlays(ctx3);
    const ui = {
      hud: createHud(ctx3),
      pause: createPause(ctx3, overlays),
      loading: overlays.loading,
      toast: overlays.toast,
      modal: overlays.modal,
      gameOver: overlays.gameOver,
      banknote: createBanknotes(ctx3),
      // ---- ajouts rétro-compatibles ----
      card: createCard(),
      shop: createShop(ctx3),
      garage: createGarage(),
      settings: {
        open(onClose) {
          ui.pause.openSettings(onClose);
        },
        /** Entrée discrète de l'écran des réglages (un petit carré presque invisible, en bas à droite). Réservée à Goofy (page de triche). */
        addHiddenEntry(entry) {
          (ctx3.hiddenSettingsEntries = ctx3.hiddenSettingsEntries || []).push(entry);
        }
      },
      controls: { open() {
        ui.pause.openControls();
      } }
    };
    if (!ctx3.ui) ctx3.ui = ui;
    return ui;
  }
  var init_ui = __esm({
    "common/ui/index.js"() {
      init_hud();
      init_overlays();
      init_pause();
      init_money();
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
    let renderer2;
    try {
      renderer2 = new THREE2.WebGLRenderer({
        canvas,
        antialias: wantedQuality !== "low",
        alpha: false,
        stencil: false,
        powerPreference: gpu.integrated ? "default" : "high-performance"
        // « default » évite de réveiller un GPU dédié inutilement
      });
      if (renderer2.getContext().isContextLost()) throw new Error("contexte perdu au d\xE9marrage");
    } catch (e) {
      canvas.remove();
      showFatal(
        "Ton navigateur ne peut pas afficher le jeu",
        "WebGL (l'affichage 3D) est indisponible ou d\xE9sactiv\xE9.\n\nEssaie : mettre \xE0 jour le navigateur, activer \xAB l'acc\xE9l\xE9ration mat\xE9rielle \xBB dans ses r\xE9glages, ou changer de navigateur (Chrome, Firefox, Edge, Safari)."
      );
      console.error("[roadworld] WebGL indisponible :", e);
      return null;
    }
    renderer2.outputEncoding = THREE2.sRGBEncoding;
    renderer2.shadowMap.enabled = true;
    renderer2.shadowMap.type = THREE2.PCFShadowMap;
    renderer2.setSize(innerWidth, innerHeight, false);
    const perf = createPerf(renderer2, settings, events, { forceQuality, startTier: gpu.tier });
    let loader = null;
    const audio = createAudio(settings, events, { getBuffer: (id) => loader && loader.get(id) });
    const origin = createOrigin(events);
    const scene2 = new THREE2.Scene();
    const camera2 = new THREE2.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2e3);
    loader = createLoader(renderer2, { getScene: () => ctx3.scene, getCamera: () => ctx3.camera, schedule: perf.schedule, decodeAudio: audio.decode });
    let started = false, ctxLost = false, loop = null, resizePending = false;
    const invalidate = () => {
      if (loop) loop.invalidate();
    };
    const input = createInput(window, {
      lockElement: canvas,
      onRebind(action, keys2) {
        const id = ctx3.game ? ctx3.game.id : opts.gameId;
        if (!id) return;
        const all = { ...settings.get("keybinds") };
        const mine = { ...all[id] || {} };
        if (keys2) mine[action] = keys2;
        else delete mine[action];
        if (Object.keys(mine).length) all[id] = mine;
        else delete all[id];
        settings.set("keybinds", all);
      },
      onPointerLock(locked) {
        if (!locked && started && !ctx3.paused && !debug) ctx3.pause();
      }
      // Échap libère la souris : ça vaut pause
    });
    const ctx3 = {
      apiVersion: API_VERSION,
      THREE: THREE2,
      renderer: renderer2,
      scene: scene2,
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
        ctx3.camera = c;
        fitCamera();
        invalidate();
      },
      /** À appeler si tu modifies la scène PENDANT la pause (en pause le décor n'est redessiné que si nécessaire). Sans effet en jeu. */
      requestRender() {
        invalidate();
      },
      pause() {
        if (ctx3.paused || !ctx3.ui) return;
        ctx3.paused = true;
        input.releaseAll();
        input.unlockPointer();
        if (ctx3.save) ctx3.save.flush();
        invalidate();
        ctx3.ui.pause.open();
        events.emit("game:pause");
      },
      resume() {
        if (!ctx3.paused) return;
        ctx3.paused = false;
        ctx3.ui.pause.close();
        if (loop) loop.resetTiming();
        events.emit("game:resume");
      },
      quitToMenu() {
        events.emit("game:quit");
        if (ctx3.save) ctx3.save.flush();
        settings.flush();
        location.href = opts.menuUrl || "../../index.html";
      }
    };
    ctx3.ui = createUI(ctx3);
    const overlay = createOverlay(ctx3, { force: showFpsNow || debug, debug });
    function fitCamera() {
      if (ctx3.camera.isPerspectiveCamera) {
        ctx3.camera.aspect = innerWidth / innerHeight;
        ctx3.camera.updateProjectionMatrix();
      }
    }
    function resize() {
      renderer2.setSize(innerWidth, innerHeight, false);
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
    events.on("settings:change", ({ key }) => {
      if (key === "fpsCap" || key === "*") refreshCap();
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
      renderer2.setPixelRatio(renderer2.getPixelRatio());
      if (loop) loop.resetTiming();
      events.emit("core:contextrestored");
    });
    addEventListener("blur", () => {
      if (started && !debug) ctx3.pause();
    });
    document.addEventListener("visibilitychange", () => {
      if (loop) loop.resetTiming();
      if (document.hidden) {
        if (ctx3.save) ctx3.save.flush();
        if (started && !debug) ctx3.pause();
      }
    });
    ctx3.ui.loading.show(opts.title || "");
    try {
      const mod = await loadGame();
      const game = mod && mod.default;
      if (!game || typeof game.init !== "function" || typeof game.update !== "function") throw new Error("game.js doit faire \xAB export default defineGame({ id, title, init, update, \u2026 }) \xBB.");
      ctx3.game = game;
      ctx3.save = createSave(game.id || opts.gameId || "game", game.saveSchema || 1, game.saveMigrations || {}, { onError: (m) => ctx3.log("sauvegarde :", m), legacy: game.legacySave });
      input.bind({ pause: ["Escape", "p"], ...game.bindings || {} });
      const mine = (settings.get("keybinds") || {})[game.id];
      if (mine) {
        for (const [a, k] of Object.entries(mine)) if (a in input.bindings() && Array.isArray(k)) input.rebind(a, k, true);
      }
      if (game.register) await game.register(ctx3);
      if (game.assets && game.assets.length) await loader.load(game.assets, (p) => ctx3.ui.loading.progress(p));
      await game.init(ctx3);
      ctx3.ui.loading.hide();
      loop = createLoop({
        ctx: ctx3,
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
      if (gpu.software) ctx3.ui.toast("Acc\xE9l\xE9ration graphique d\xE9sactiv\xE9e : le jeu sera lent. Active l'acc\xE9l\xE9ration mat\xE9rielle du navigateur.", { kind: "bad", duration: 8e3 });
      if (debug) ctx3.log("GPU :", gpu.renderer, "\xB7 palier de d\xE9part :", perf.quality, "\xB7 API", API_VERSION);
    } catch (e) {
      ctx3.ui.loading.hide();
      showFatal("Impossible de lancer le jeu", banner.text(e));
      console.error("[roadworld]", e);
      return null;
    }
    return ctx3;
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

  // games/goofy/engine/shared.js
  var GS, host;
  var init_shared = __esm({
    "games/goofy/engine/shared.js"() {
      GS = {};
      host = { ctx: null };
    }
  });

  // games/goofy/world/world-1.js
  function h2(ix, iz) {
    let h3 = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
    h3 = Math.imul(h3 ^ h3 >>> 13, 1274126177);
    h3 ^= h3 >>> 16;
    return (h3 >>> 0) / 4294967296;
  }
  function vn(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx2 = x - ix, fz = z - iz;
    const u = fx2 * fx2 * (3 - 2 * fx2), v = fz * fz * (3 - 2 * fz);
    const a = h2(ix, iz), b = h2(ix + 1, iz), c = h2(ix, iz + 1), d = h2(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z) {
    return (0.5 * vn(x, z) + 0.25 * vn(x * 2.03 + 11, z * 2.03 + 7) + 0.125 * vn(x * 4.1 + 3, z * 4.1 + 19) + 0.0625 * vn(x * 8.3 + 23, z * 8.3 + 5)) / 0.9375;
  }
  function mulberry32(a) {
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function wig(z, k) {
    return Math.sin(z * 3e-3 + k * 1.7) * 100 + Math.sin(z * 11e-4 + k * 3.1) * 250;
  }
  function roadOffset(x, z) {
    const k = Math.round(x / ROAD_SP);
    return x - (k * ROAD_SP + wig(z, k));
  }
  function biomeAt(x, z) {
    const T2 = 0.65 * vn(x * 6e-4 + 300, z * 6e-4 + 120) + 0.35 * vn(x * 13e-4 + 50, z * 13e-4 + 70);
    const M2 = 0.65 * vn(x * 6e-4 + 900, z * 6e-4 + 40) + 0.35 * vn(x * 13e-4 + 400, z * 13e-4 + 20);
    const cold = 1 - ss(0.33, 0.43, T2), hot = ss(0.57, 0.67, T2), tmp = 1 - cold - hot;
    const dry = 1 - ss(0.37, 0.47, M2), wet = ss(0.53, 0.63, M2), mid = 1 - dry - wet;
    BW[B_TUNDRA] = cold * dry;
    BW[B_TAIGA] = cold * (1 - dry);
    BW[B_PLAINS] = tmp * (dry + mid * 0.35);
    BW[B_FOREST] = tmp * (mid * 0.65 + wet);
    BW[B_JUNGLE] = hot * wet;
    BW[B_SAVANNA] = hot * mid;
    const wd = hot * dry;
    const bm = ss(0.55, 0.7, vn(x * 9e-4 + 40, z * 9e-4 + 80));
    BW[B_BADLANDS] = wd * bm;
    BW[B_DESERT] = wd * (1 - bm);
    const swN = ss(0.8, 0.83, vn(x * 11e-4 + 500, z * 11e-4 + 300));
    const bN = ss(0.76, 0.79, vn(x * 1e-3 + 700, z * 1e-3 + 900));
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
  }
  function dominantBiome() {
    let b = 0;
    for (let i = 1; i < 10; i++) if (BW[i] > BW[b]) b = i;
    return b;
  }
  function heightAt(x, z) {
    const k = Math.round(x / ROAD_SP);
    const d = Math.abs(x - (k * ROAD_SP + wig(z, k)));
    const n = fbm(x * 35e-4, z * 35e-4);
    const m = vn(x * 7e-4 + 100, z * 7e-4 + 50);
    let t = (n - 0.5) * 80;
    t += Math.pow(Math.max(0, m - 0.5) * 2, 1.5) * 300 * ss(40, 500, d);
    biomeAt(x, z);
    const wd = BW[B_DESERT], wb = BW[B_BADLANDS], wsw = BW[B_SWAMP];
    if (wsw > 1e-3) t += (3 - t) * wsw * 0.75;
    if (wd > 1e-3) t += ((vn(x * 0.012 + 5, z * 0.012 + 9) - 0.5) * 16 + (vn(x * 0.03, z * 0.03) - 0.5) * 3) * wd;
    if (wb > 1e-3) {
      const s = t / 7, f = Math.floor(s), fr = s - f;
      t += ((f + ss(0.3, 0.7, fr)) * 7 - t) * wb * 0.85;
    }
    const hr = Math.sin(z * 4e-3 + k) * 6 + Math.sin(z * 13e-4 + k * 2) * 12 + 8;
    const w = ss(ROAD_HALF + 3, ROAD_HALF + 100, d) * (1 - GS.CITY.mask(x, z));
    return hr + (t - hr) * w;
  }
  function surfaceAt(x, z) {
    const gx = x / SP, gz = z / SP;
    const i = Math.floor(gx), j = Math.floor(gz);
    const u = gx - i, v = gz - j;
    const hA = heightAt(i * SP, j * SP), hB = heightAt((i + 1) * SP, j * SP), hC = heightAt(i * SP, (j + 1) * SP);
    if (u + v <= 1) return hA + (hB - hA) * u + (hC - hA) * v;
    const hD = heightAt((i + 1) * SP, (j + 1) * SP);
    return hD + (hB - hD) * (1 - v) + (hC - hD) * (1 - u);
  }
  function M4(x, y, z, rx, ry, rz, sx, sy, sz) {
    _o.position.set(x, y, z);
    _o.rotation.set(rx || 0, ry || 0, rz || 0);
    _o.scale.set(sx === void 0 ? 1 : sx, sy === void 0 ? 1 : sy, sz === void 0 ? 1 : sz);
    _o.updateMatrix();
    return _o.matrix.clone();
  }
  function perturb(geo, amp, seed) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const f = 1 + amp * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 1.9 + seed * 1.7);
      p.setXYZ(i, x * f, y * f, z * f);
    }
    return geo;
  }
  function buildMerged(parts, minY, H) {
    const pos = [], col = [];
    for (const part2 of parts) {
      const g = part2.geo.index ? part2.geo.toNonIndexed() : part2.geo;
      g.applyMatrix4(part2.m);
      const a = g.attributes.position;
      for (let t = 0; t < a.count; t += 3) {
        const cx = (a.getX(t) + a.getX(t + 1) + a.getX(t + 2)) / 3;
        const cy = (a.getY(t) + a.getY(t + 1) + a.getY(t + 2)) / 3;
        const cz = (a.getZ(t) + a.getZ(t + 1) + a.getZ(t + 2)) / 3;
        const rf = 0.88 + 0.24 * h2(Math.floor(cx * 40), Math.floor(cz * 40) + Math.floor(cy * 40) * 7);
        for (let v = 0; v < 3; v++) {
          const x = a.getX(t + v), y = a.getY(t + v), z = a.getZ(t + v);
          pos.push(x, y, z);
          const k = (0.62 + 0.55 * clamp3((y - minY) / H, 0, 1)) * rf;
          col.push(part2.c[0] * k, part2.c[1] * k, part2.c[2] * k);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function leafTint(b, rng, kind) {
    const s = 0.85 + rng() * 0.35;
    if (kind === "pine") return [s * (0.95 + rng() * 0.1), s, s * (0.95 + rng() * 0.15)];
    if (kind === "snowpine") {
      const q = 0.95 + rng() * 0.1;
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
      const v2 = rng();
      return v2 < 0.1 ? [1.55, 1.35, 0.5] : [s * 1.2, s * 1.4, s * 1];
    }
    if (kind === "grass") {
      if (b === B_SAVANNA || b === B_DESERT || b === B_BADLANDS) return [1.9 * s, 1.5 * s, 0.7];
      if (b <= B_TAIGA) return [1.7, 1.7, 1.6];
      if (b === B_SWAMP) return [0.65 * s, 0.85 * s, 0.55 * s];
      return [s * 0.95, s * (1 + rng() * 0.25), s * 0.8];
    }
    if (b <= B_TAIGA) return [2.6 + rng() * 0.3, 1.9, 2.7];
    if (b === B_SAVANNA || b === B_DESERT || b === B_BADLANDS) return [1.7 * s, 1.25 * s, 0.65];
    if (b === B_JUNGLE) return [0.7 * s, 1.2 * s, 0.7 * s];
    const v = rng();
    if (v < 0.09) return [1.9, 0.85, 0.3];
    if (v < 0.2) return [1.35, 1.1, 0.55];
    if (v < 0.3) return [0.75, 0.95, 0.9];
    return [s, s * (1 + rng() * 0.1), s * 0.95];
  }
  function makeInstances(geo, list2) {
    if (!list2.length) return null;
    const mesh = new THREE.InstancedMesh(geo, leafMat, list2.length);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    list2.forEach((t, n) => {
      dummy.position.set(t.lx, t.h + (t.dy === void 0 ? -0.15 : t.dy), t.lz);
      dummy.rotation.set(0, t.ry, 0);
      dummy.scale.set(t.sx, t.sy, t.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      tintC.setRGB(t.tc[0], t.tc[1], t.tc[2]);
      if (mesh.setColorAt) mesh.setColorAt(n, tintC);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }
  var ROAD_SP, ROAD_HALF, CH, SEG, SP, WATER, DAY_PLAN, DAY, clamp3, ss, mixv, normAngle, B_TUNDRA, B_TAIGA, B_PLAINS, B_FOREST, B_JUNGLE, B_SAVANNA, B_DESERT, B_BADLANDS, B_SWAMP, B_BIRCH, BIOME_NAMES, BW, uOrigin, terrainMat, _o, TR, BROWN, LEAF, LEAF2, GEO, leafMat, dummy, tintC, FLOWER_COLORS;
  var init_world_1 = __esm({
    "games/goofy/world/world-1.js"() {
      init_shared();
      ROAD_SP = 1500;
      ROAD_HALF = 7.5;
      CH = 160;
      SEG = 48;
      SP = CH / SEG;
      GS.R = 4;
      WATER = -13;
      DAY_PLAN = { dawn: 100, day: 300, dusk: 240, night: 360 };
      DAY = DAY_PLAN.dawn + DAY_PLAN.day + DAY_PLAN.dusk + DAY_PLAN.night;
      clamp3 = (v, a, b) => Math.max(a, Math.min(b, v));
      ss = (a, b, x) => {
        const t = clamp3((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      mixv = (a, b, t) => a + (b - a) * t;
      normAngle = (a) => {
        while (a > Math.PI) a -= 2 * Math.PI;
        while (a < -Math.PI) a += 2 * Math.PI;
        return a;
      };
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
      BIOME_NAMES = ["Toundra", "Ta\xEFga", "Plaines", "For\xEAt", "Jungle", "Savane", "D\xE9sert", "Badlands", "Marais", "For\xEAt de bouleaux"];
      BW = new Float32Array(10);
      uOrigin = { value: new THREE.Vector2() };
      terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02 });
      terrainMat.onBeforeCompile = (shader) => {
        shader.uniforms.uOrigin = uOrigin;
        shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform vec2 uOrigin;\nvarying vec2 vWPos;\nvarying vec2 vLoc;").replace("#include <begin_vertex>", `#include <begin_vertex>
vec4 wpos = modelMatrix * vec4(transformed, 1.0);
vLoc = wpos.xz;
vWPos = wpos.xz + uOrigin;`);
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
uniform vec2 uOrigin;
varying vec2 vWPos;
varying vec2 vLoc;
float wig(float z, float k) { return sin(z * 0.003 + k * 1.7) * 100.0 + sin(z * 0.0011 + k * 3.1) * 250.0; }
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vno(vec2 p, float per) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 i0 = mod(i, per); vec2 i1 = mod(i + 1.0, per);
  float a = h21(i0);
  float b = h21(vec2(i1.x, i0.y));
  float c = h21(vec2(i0.x, i1.y));
  float d = h21(i1);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`).replace("#include <color_fragment>", `#include <color_fragment>
{
  vec2 q = vLoc + mod(uOrigin, 1024.0);
  float dist = length(vViewPosition);
  float nA = vno(q * 0.5, 512.0);
  float nB = vno(q * 2.5, 2560.0);
  float nC = vno(q * 9.0, 9216.0);
   float nD = vno(q * 26.0, 26624.0);
   float nE = vno(q * 64.0, 65536.0);
  float fB = 1.0 - smoothstep(40.0, 190.0, dist);
  float fC = 1.0 - smoothstep(12.0, 75.0, dist);
  float detail = 1.0 + 0.28 * (nA - 0.5) + 0.42 * (nB - 0.5) * fB + 0.58 * (nC - 0.5) * fC + 0.22 * (nD - 0.5) * fC + 0.12 * (nE - 0.5) * fC;
  vec3 bc = diffuseColor.rgb;
  diffuseColor.rgb *= detail;
  // D\xE9tail propre \xE0 chaque mati\xE8re (reconnue \xE0 la couleur de base du sommet) : herbe en brins, neige souffl\xE9e, sable rid\xE9, roche fissur\xE9e, terre grumeleuse. Aucun triangle en plus.
  float nearK = 1.0 - smoothstep(30.0, 130.0, dist);
  if (nearK > 0.0) {
    float lum = dot(bc, vec3(0.3, 0.55, 0.15));
    float mxc = max(bc.r, max(bc.g, bc.b)), mnc = min(bc.r, min(bc.g, bc.b));
    float sat = (mxc - mnc) / max(mxc, 0.001);
    float snowW = smoothstep(0.7, 0.86, lum) * (1.0 - smoothstep(0.05, 0.16, sat));
    float grassW = smoothstep(0.015, 0.1, bc.g - max(bc.r * 1.05, bc.b * 1.1)) * (1.0 - snowW);
    float sandW = smoothstep(0.1, 0.3, bc.r - bc.b) * smoothstep(0.5, 0.65, lum) * smoothstep(0.05, 0.0, bc.g - bc.r - 0.02) * (1.0 - snowW);
    float rockW = (1.0 - smoothstep(0.06, 0.16, sat)) * smoothstep(0.2, 0.3, lum) * (1.0 - smoothstep(0.55, 0.7, lum));
    float dirtW = clamp(1.0 - grassW - sandW - rockW - snowW, 0.0, 1.0) * smoothstep(0.08, 0.3, sat);
    float blade = vno(vec2(q.x * 40.0, q.y * 6.0) + nB * 9.0, 40960.0);      // brins d'herbe : bruit \xE9tir\xE9
    float tuft = vno(q * 4.0, 4096.0);
    vec3 g = vec3(1.0) + (blade - 0.5) * vec3(0.30, 0.34, 0.20) * 1.9 + (tuft - 0.5) * vec3(0.18, 0.10, -0.12);
    float rip = 0.5 + 0.5 * sin((q.x * 1.7 + q.y * 0.55) * 3.2 + nA * 9.0 + nB * 2.0);      // sable : rides de dune
    vec3 sd = vec3(1.0) + (rip - 0.5) * 0.26 + (nE - 0.5) * 0.14;
    float wind = 0.5 + 0.5 * sin((q.x * 0.9 - q.y * 0.35) * 2.4 + nA * 7.0);               // neige : dunes souffl\xE9es, creux bleut\xE9s, quelques \xE9clats
    vec3 sn = vec3(1.0) + (wind - 0.5) * 0.12 - (1.0 - smoothstep(0.25, 0.55, nB)) * vec3(0.10, 0.04, -0.05) + step(0.95, nD) * 0.10;
    float crack = 1.0 - smoothstep(0.0, 0.05, abs(vno(q * 3.0, 3072.0) - 0.5));             // roche : fissures et strates
    float strata = 0.5 + 0.5 * sin(q.y * 4.0 + nB * 6.0 + q.x * 1.1);
    vec3 rk = vec3(1.0) - crack * 0.42 + (strata - 0.5) * 0.12 + (nC - 0.5) * 0.12;
    float clod = vno(q * 7.0, 7168.0);                                                       // terre : mottes et cailloux
    vec3 dt = vec3(1.0) + (clod - 0.5) * 0.46 + (nD - 0.5) * 0.2 - step(0.965, nE) * 0.35 + step(0.985, nD) * 0.25;
    vec3 mat = g * grassW + sd * sandW + sn * snowW + rk * rockW + dt * dirtW;
    float used = grassW + sandW + snowW + rockW + dirtW;
    mat = mix(vec3(1.0), mat / max(used, 0.001), clamp(used, 0.0, 1.0));
    diffuseColor.rgb *= mix(vec3(1.0), mat, nearK);
  }

  float rk = floor(vWPos.x / 1500.0 + 0.5);
  float rc = rk * 1500.0 + wig(vWPos.y, rk);
  float rd = abs(vWPos.x - rc);
  if (rd < 10.0) {
    if (rd < 7.5) {
      float rn = vno(q * 3.0, 3072.0);
      float rn2 = vno(q * 14.0, 14336.0) * (1.0 - smoothstep(10.0, 60.0, dist));
      float grain = vno(q * 42.0, 43008.0);
      float grainFine = vno(q * 115.0, 117760.0);
      float wear = vno(q * 0.19, 194.0);
      vec3 asphaltBase = vec3(0.15, 0.16, 0.17);
      vec3 asph = asphaltBase * (0.72 + 0.48 * rn + 0.18 * rn2);
      asph *= 0.82 + 0.28 * grain;
      asph += vec3(0.035) * (grainFine - 0.5);
      asph *= 0.92 + 0.12 * wear;
      // Faded white edge lines, with a slightly worn painted surface.
      if (rd > 6.35 && rd < 6.82) {
        float paintNoise = 0.82 + 0.18 * vno(q * 8.0, 8192.0);
        asph = mix(asph, vec3(0.72, 0.73, 0.69) * paintNoise, 0.92);
      }
      // Broken amber center line with realistic gaps.
      if (rd < 0.19 && mod(vWPos.y + 3.0, 17.0) < 7.2) {
        float paintNoise = 0.82 + 0.18 * grain;
        asph = mix(asph, vec3(0.95, 0.67, 0.12) * paintNoise, 0.96);
      }
      // Fine shoulder rumble strip just outside the painted edge.
      if (rd >= 7.05 && rd < 7.7) {
        float ribs = step(0.5, fract((vWPos.y + 0.7 * sin(vWPos.y * 0.03)) * 0.85));
        asph = mix(asph, vec3(0.22, 0.23, 0.22), 0.22 + ribs * 0.12);
      }
      diffuseColor.rgb = asph;
    } else {
      float sh = smoothstep(7.5, 10.0, rd);
      vec3 gravel = vec3(0.42, 0.37, 0.28) * (0.85 + 0.3 * nC);
      diffuseColor.rgb = mix(gravel, diffuseColor.rgb, sh);
    }
  }
}`);
      };
      _o = new THREE.Object3D();
      TR = (x, y, z) => M4(x, y, z);
      BROWN = [0.3, 0.2, 0.12];
      LEAF = [0.14, 0.4, 0.18];
      LEAF2 = [0.22, 0.5, 0.2];
      GEO = {};
      GEO.pine = buildMerged([
        { geo: new THREE.CylinderGeometry(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN },
        { geo: new THREE.ConeGeometry(3, 4.2, 8), m: TR(0, 3.5, 0), c: LEAF },
        { geo: new THREE.ConeGeometry(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: LEAF },
        { geo: new THREE.ConeGeometry(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: LEAF },
        { geo: new THREE.ConeGeometry(0.85, 2.6, 8), m: TR(0, 9, 0), c: LEAF }
      ], 0, 10.3);
      GEO.snowpine = buildMerged([
        { geo: new THREE.CylinderGeometry(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN },
        { geo: new THREE.ConeGeometry(3, 4.2, 8), m: TR(0, 3.5, 0), c: [0.5, 0.66, 0.58] },
        { geo: new THREE.ConeGeometry(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: [0.78, 0.86, 0.84] },
        { geo: new THREE.ConeGeometry(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: [0.86, 0.92, 0.92] },
        { geo: new THREE.ConeGeometry(0.85, 2.6, 8), m: TR(0, 9, 0), c: [0.95, 0.98, 1] }
      ], 0, 10.3);
      GEO.oak = buildMerged([
        { geo: new THREE.CylinderGeometry(0.35, 0.55, 3.6, 7), m: TR(0, 1.8, 0), c: BROWN },
        { geo: perturb(new THREE.IcosahedronGeometry(2.9, 1), 0.16, 1), m: TR(0, 5.9, 0), c: LEAF2 },
        { geo: perturb(new THREE.IcosahedronGeometry(2.3, 1), 0.16, 2.3), m: TR(1.7, 5, 0.9), c: LEAF2 },
        { geo: perturb(new THREE.IcosahedronGeometry(2.4, 1), 0.16, 3.7), m: TR(-1.6, 5.3, -1), c: LEAF2 },
        { geo: perturb(new THREE.IcosahedronGeometry(2, 1), 0.16, 4.9), m: TR(0.3, 7.6, 0.3), c: LEAF2 }
      ], 0, 9.7);
      GEO.birch = buildMerged([
        { geo: new THREE.CylinderGeometry(0.2, 0.3, 5.2, 6), m: TR(0, 2.6, 0), c: [0.88, 0.87, 0.8] },
        { geo: perturb(new THREE.IcosahedronGeometry(2.1, 1), 0.14, 6.1), m: TR(0, 6.2, 0), c: [0.3, 0.46, 0.14] },
        { geo: perturb(new THREE.IcosahedronGeometry(1.7, 1), 0.14, 7.2), m: TR(1.2, 5.4, 0.6), c: [0.3, 0.46, 0.14] },
        { geo: perturb(new THREE.IcosahedronGeometry(1.7, 1), 0.14, 8.3), m: TR(-1.1, 5.6, -0.7), c: [0.3, 0.46, 0.14] },
        { geo: perturb(new THREE.IcosahedronGeometry(1.5, 1), 0.14, 9.4), m: TR(0.1, 7.5, 0.1), c: [0.3, 0.46, 0.14] }
      ], 0, 8.6);
      GEO.cactus = buildMerged([
        { geo: new THREE.CylinderGeometry(0.45, 0.5, 4.2, 8), m: TR(0, 2.1, 0), c: [0.2, 0.5, 0.25] },
        { geo: new THREE.IcosahedronGeometry(0.46, 1), m: TR(0, 4.2, 0), c: [0.2, 0.5, 0.25] },
        { geo: new THREE.CylinderGeometry(0.28, 0.3, 1.3, 7), m: M4(0.85, 2.4, 0, 0, 0, Math.PI / 2), c: [0.2, 0.5, 0.25] },
        { geo: new THREE.CylinderGeometry(0.26, 0.28, 1.4, 7), m: TR(1.5, 3.1, 0), c: [0.2, 0.5, 0.25] },
        { geo: new THREE.IcosahedronGeometry(0.27, 1), m: TR(1.5, 3.8, 0), c: [0.2, 0.5, 0.25] },
        { geo: new THREE.CylinderGeometry(0.26, 0.28, 1.2, 7), m: M4(-0.75, 1.7, 0, 0, 0, Math.PI / 2), c: [0.2, 0.5, 0.25] },
        { geo: new THREE.CylinderGeometry(0.24, 0.26, 1.2, 7), m: TR(-1.35, 2.3, 0), c: [0.2, 0.5, 0.25] },
        { geo: new THREE.IcosahedronGeometry(0.25, 1), m: TR(-1.35, 2.9, 0), c: [0.2, 0.5, 0.25] }
      ], 0, 4.7);
      {
        const parts = [
          { geo: new THREE.CylinderGeometry(0.28, 0.34, 2.9, 6), m: M4(0, 1.4, 0, 0, 0, 0.05), c: BROWN },
          { geo: new THREE.CylinderGeometry(0.24, 0.28, 2.7, 6), m: M4(0.25, 4.1, 0, 0, 0, 0.1), c: BROWN },
          { geo: new THREE.CylinderGeometry(0.2, 0.24, 2.4, 6), m: M4(0.7, 6.6, 0, 0, 0, 0.18), c: BROWN }
        ];
        for (let i = 0; i < 7; i++) {
          const g = new THREE.ConeGeometry(0.55, 4.4, 4);
          g.translate(0, 2.2, 0);
          parts.push({ geo: g, m: M4(1.1, 7.9, 0, 0, i / 7 * Math.PI * 2, -(Math.PI / 2 + 0.45), 1, 1, 0.3), c: [0.2, 0.55, 0.18] });
        }
        GEO.palm = buildMerged(parts, 0, 9);
      }
      GEO.jungle = buildMerged([
        { geo: new THREE.CylinderGeometry(0.5, 0.85, 11, 7), m: TR(0, 5.5, 0), c: BROWN },
        { geo: perturb(new THREE.IcosahedronGeometry(4.4, 1), 0.12, 2), m: M4(0, 11.6, 0, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] },
        { geo: perturb(new THREE.IcosahedronGeometry(3.4, 1), 0.12, 3), m: M4(3.4, 10.2, 1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] },
        { geo: perturb(new THREE.IcosahedronGeometry(3.2, 1), 0.12, 4), m: M4(-3.1, 10.6, -1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }
      ], 0, 14);
      GEO.acacia = buildMerged([
        { geo: new THREE.CylinderGeometry(0.25, 0.4, 5.5, 6), m: M4(0, 2.7, 0, 0, 0, 0.1), c: BROWN },
        { geo: perturb(new THREE.IcosahedronGeometry(3.8, 1), 0.12, 5), m: M4(0.5, 5.9, 0, 0, 0, 0, 1.4, 0.28, 1.4), c: [0.42, 0.5, 0.18] },
        { geo: perturb(new THREE.IcosahedronGeometry(2.4, 1), 0.12, 6), m: M4(-1.5, 5.3, 0.8, 0, 0, 0, 1, 0.3, 1), c: [0.42, 0.5, 0.18] }
      ], 0, 7);
      GEO.rock = buildMerged([
        { geo: perturb(new THREE.IcosahedronGeometry(1, 0), 0.35, 5.5), m: TR(0, 0.4, 0), c: [0.48, 0.47, 0.46] }
      ], -0.6, 2);
      GEO.flower = buildMerged([
        { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.5, 4), m: TR(0, 0.25, 0), c: [0.25, 0.6, 0.25] },
        { geo: new THREE.IcosahedronGeometry(0.2, 0), m: TR(0, 0.55, 0), c: [1, 1, 1] },
        { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.4, 4), m: TR(0.3, 0.2, 0.15), c: [0.25, 0.6, 0.25] },
        { geo: new THREE.IcosahedronGeometry(0.17, 0), m: TR(0.3, 0.45, 0.15), c: [1, 1, 1] },
        { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.35, 4), m: TR(-0.25, 0.17, -0.2), c: [0.25, 0.6, 0.25] },
        { geo: new THREE.IcosahedronGeometry(0.16, 0), m: TR(-0.25, 0.4, -0.2), c: [1, 1, 1] }
      ], 0, 0.8);
      {
        const parts = [
          { geo: new THREE.CylinderGeometry(0.4, 0.65, 4.2, 7), m: M4(0, 2.1, 0, 0, 0, 0.06), c: [0.28, 0.2, 0.14] },
          { geo: perturb(new THREE.IcosahedronGeometry(3.7, 1), 0.12, 5), m: M4(0.2, 5.4, 0, 0, 0, 0, 1.2, 0.55, 1.2), c: [0.2, 0.36, 0.15] }
        ];
        for (let i = 0; i < 9; i++) {
          const a = i / 9 * Math.PI * 2;
          parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.08, 3, 4), m: TR(Math.cos(a) * 3.3, 3.5, Math.sin(a) * 3.3), c: [0.22, 0.4, 0.16] });
        }
        GEO.willow = buildMerged(parts, 0, 8);
      }
      {
        const parts = [];
        for (let i = 0; i < 6; i++) {
          const g = new THREE.ConeGeometry(0.06, 0.75, 3);
          g.translate(0, 0.37, 0);
          parts.push({ geo: g, m: M4(Math.cos(i * 1.05) * 0.1, 0, Math.sin(i * 1.05) * 0.1, Math.sin(i * 2.3) * 0.35, i, Math.cos(i * 1.7) * 0.35), c: [0.32, 0.62, 0.2] });
        }
        GEO.grass = buildMerged(parts, 0, 0.8);
      }
      GEO.bush = GEO.oak;
      leafMat = new THREE.MeshLambertMaterial({ vertexColors: true });
      dummy = new THREE.Object3D();
      tintC = new THREE.Color();
      FLOWER_COLORS = [[1.5, 0.2, 0.2], [1.6, 1.4, 0.2], [1.3, 1.3, 1.3], [1.6, 0.8, 0.2]];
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
    const n = X.length, h3 = [], d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) {
      h3[i] = X[i + 1] - X[i];
      d[i] = (Y[i + 1] - Y[i]) / h3[i];
    }
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      const w1 = 2 * h3[i] + h3[i - 1], w2 = h3[i] + 2 * h3[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
    return { X, Y, h: h3, m, n };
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
      setHour(h3) {
        u = uForHour(h3);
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
  var WRAP, DEFAULT_PLAN, SESSION_CYCLE, SESSION_PLAN;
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
      SESSION_CYCLE = 600;
      SESSION_PLAN = [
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
    }
  });

  // common/sky/palette.js
  function isSrgbOut(ctx3) {
    return !!(ctx3.renderer && ctx3.THREE && ctx3.renderer.outputEncoding === ctx3.THREE.sRGBEncoding);
  }
  function createPalette(ctx3, flat) {
    const THREE2 = ctx3.THREE;
    const keys2 = (flat ? KEYS_FLAT_HEX : KEYS_HEX).map((k) => ({ s: k[0], c: k.slice(1).map((h3) => new THREE2.Color(h3)) }));
    const out = { top: new THREE2.Color(), hor: new THREE2.Color(), sun: new THREE2.Color(), cloudLit: new THREE2.Color(), cloudShade: new THREE2.Color() };
    const names = ["top", "hor", "sun", "cloudLit", "cloudShade"];
    const api = {
      out,
      srgb: isSrgbOut(ctx3),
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
        while (i < keys2.length - 2 && s >= keys2[i + 1].s) i++;
        const a = keys2[i], b = keys2[i + 1];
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
  function createDome(ctx3, { flat = false, cloudQuality = 2, srgbOut = false } = {}) {
    const THREE2 = ctx3.THREE;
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
    const material = new THREE2.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines: defines(),
      depthWrite: false,
      depthTest: true,
      fog: false
    });
    const geo = new THREE2.BufferGeometry();
    geo.setAttribute("position", new THREE2.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new THREE2.Mesh(geo, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1e3;
    mesh.name = "sky-dome";
    mesh.matrixAutoUpdate = false;
    mesh.onBeforeRender = (renderer2, scene2, camera2) => {
      camera2.matrixWorld.extractBasis(uniforms.uX.value, uniforms.uY.value, uniforms.uZ.value);
      const p = camera2.projectionMatrix.elements;
      if (camera2.isOrthographicCamera) uniforms.uTan.value.set(0.55 * (p[5] / p[0]), 0.55);
      else uniforms.uTan.value.set(1 / p[0], 1 / p[5]);
      uniforms.uPxAng.value = 2 * uniforms.uTan.value.y / Math.max(1, renderer2.domElement.height);
    };
    return {
      mesh,
      uniforms,
      setCloudQuality(q) {
        if (q === cloudQuality) return;
        cloudQuality = q;
        material.defines = defines();
        material.needsUpdate = true;
      },
      /** À rappeler si le noyau change l'encodage de sortie après la création du ciel. */
      setSrgbOut(on) {
        if (on === srgbOut) return;
        srgbOut = on;
        material.defines = defines();
        material.needsUpdate = true;
      },
      dispose() {
        geo.dispose();
        material.dispose();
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
  c = mix(c, uHor * 0.9, smoothstep(0.0, -0.2, y));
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

  // common/sky/stars.js
  function createStars2(ctx3, { count = 1400 } = {}) {
    const THREE2 = ctx3.THREE;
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
    const geo = new THREE2.BufferGeometry();
    geo.setAttribute("position", new THREE2.BufferAttribute(pos, 3));
    geo.setAttribute("aStar", new THREE2.BufferAttribute(attr, 3));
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
    const material = new THREE2.ShaderMaterial({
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
    const points = new THREE2.Points(geo, material);
    points.frustumCulled = false;
    points.renderOrder = 999;
    points.name = "sky-stars";
    points.onBeforeRender = (renderer2, scene2, camera2) => {
      uniforms.uOrtho.value = camera2.isOrthographicCamera ? 1 : 0;
      uniforms.uPx.value = renderer2.getPixelRatio();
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
        material.dispose();
      }
    };
  }
  var init_stars2 = __esm({
    "common/sky/stars.js"() {
      init_dome();
    }
  });

  // common/sky/flatclouds.js
  function createFlatClouds(ctx3, { clouds = 7, radius = 420, height = 150 } = {}) {
    const THREE2 = ctx3.THREE;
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
    let acc2 = 0, wind = 0;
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
        acc2 += dt;
        if (acc2 > 0.1) {
          acc2 = 0;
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
  function createShadowRig(ctx3, sun2, { flat = false, enabled = true, halfRate = false } = {}) {
    const THREE2 = ctx3.THREE;
    const r = ctx3.renderer;
    installShadowShader(THREE2);
    const near = new THREE2.DirectionalLight(16777215, 0);
    near.shadow.camera.near = 1;
    near.castShadow = false;
    const rig = { enabled, halfRate, extent: 0, size: 0, near, cascade: false, nearSize: 0, lights: [near, near.target] };
    const right = new THREE2.Vector3(), up = new THREE2.Vector3(), snapped = new THREE2.Vector3(), dir = new THREE2.Vector3(), snappedN = new THREE2.Vector3();
    const focus = new THREE2.Vector3(), pending2 = new THREE2.Vector3();
    let frame = 0, prevAuto = r.shadowMap.autoUpdate, prevEnabled = r.shadowMap.enabled, prevType = r.shadowMap.type;
    if (enabled) {
      r.shadowMap.enabled = true;
      r.shadowMap.type = flat ? THREE2.PCFShadowMap : THREE2.PCFSoftShadowMap;
      sun2.castShadow = true;
      sun2.shadow.camera.near = 1;
    }
    rig.configure = (tier2) => {
      if (!enabled) return;
      const extent = tier2.shadowDistance || 80;
      const cascade = !flat && extent >= 80;
      const size = Math.min(2048, Math.max(1024, tier2.shadowMapSize || 1024)) / (cascade && extent < 110 ? 2 : 1);
      const cam = sun2.shadow.camera;
      cam.left = -extent;
      cam.right = extent;
      cam.top = extent;
      cam.bottom = -extent;
      cam.far = extent * 4.5;
      cam.updateProjectionMatrix();
      if (size !== rig.size) {
        rig.size = size;
        sun2.shadow.mapSize.set(size, size);
        if (sun2.shadow.map) {
          sun2.shadow.map.dispose();
          sun2.shadow.map = null;
        }
      }
      rig.extent = extent;
      const texel = 2 * extent / size;
      sun2.shadow.bias = -4e-4;
      sun2.shadow.normalBias = texel * 1.6;
      sun2.shadow.radius = flat ? 1 : 1.6;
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
    rig.set = (x, y, z, lightDir2) => {
      pending2.set(x, y, z);
      dir.copy(lightDir2);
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
      sun2.target.position.copy(snapped);
      sun2.position.copy(snapped).addScaledVector(dir, rig.extent * 2.2);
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
      if (sun2.shadow.map) {
        sun2.shadow.map.dispose();
        sun2.shadow.map = null;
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
  function mulberry322(a) {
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
    const rnd = mulberry322(o.seed ?? 20261202);
    const cur2 = { ...PRESETS[o.initial] || PRESETS.partly };
    const from = { ...cur2 };
    let to = { ...cur2 };
    let state = PRESETS[o.initial] ? o.initial : "partly", target = state;
    let t = 1, duration = 1;
    let autoOn = false, autoCfg = { minSec: 70, maxSec: 200, snow: false }, hold = 0;
    let wetness = 0, snowCover = 0;
    let climate = { bias: null, cold: false };
    function pick3(table) {
      const wts = [];
      let sum = 0;
      for (const k in table) {
        let key = k, wt = table[k], bias = climate.bias;
        if (climate.cold && k === "rain") {
          key = "snow";
          wt *= (bias && bias.snow) ?? 1;
        } else if (k === "snow" && !autoCfg.snow && !climate.cold) continue;
        else if (bias && bias[k] !== void 0) wt *= bias[k];
        if (wt > 0) {
          wts.push(key, wt);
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
      setParam(key, value) {
        cur2[key] = value;
        from[key] = value;
        to[key] = value;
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
          let n = pick3(NEXT[target] || NEXT.cloudy);
          if (bad(n) || n === target) n = "partly";
          w.set(n, { duration: 22 + rnd() * 10 });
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
            w.set(pick3(NEXT[target]), { duration: 20 + rnd() * 25 });
            hold = autoCfg.minSec + rnd() * (autoCfg.maxSec - autoCfg.minSec);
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
  function createPrecip(ctx3, { flat = false, emit = () => {
  }, rnd = Math.random } = {}) {
    const THREE2 = ctx3.THREE;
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
    const rg = new THREE2.BufferGeometry(), rs = seeds(MAX_RAIN), rpos = new Float32Array(MAX_RAIN * 6), raw2 = new Float32Array(MAX_RAIN * 2), rend = new Float32Array(MAX_RAIN * 2);
    for (let i = 0; i < MAX_RAIN; i++) {
      const w = Math.random();
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k;
        rpos[j * 3] = rs[i * 3];
        rpos[j * 3 + 1] = rs[i * 3 + 1];
        rpos[j * 3 + 2] = rs[i * 3 + 2];
        raw2[j] = w;
        rend[j] = k;
      }
    }
    rg.setAttribute("position", new THREE2.BufferAttribute(rpos, 3));
    rg.setAttribute("aW", new THREE2.BufferAttribute(raw2, 1));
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
    snow.onBeforeRender = (renderer2, scene2, camera2) => {
      const p = camera2.projectionMatrix.elements;
      snowMat.uniforms.uScale.value = p[5] * 0.5 * renderer2.domElement.height;
      snowMat.uniforms.uOrtho.value = camera2.isOrthographicCamera ? 1 : 0;
    };
    group.add(rain, snow);
    const SEG2 = BOLT_STEPS + 12, bpos = new Float32Array(3 * SEG2 * 2 * 3);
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
      const top = gy + 230 + rnd() * 70, step2 = (top - gy) / BOLT_STEPS;
      for (let i = 0; i <= BOLT_STEPS; i++) {
        path.push([x, top - i * step2, z]);
        x += (rnd() - 0.5) * 22;
        z += (rnd() - 0.5) * 22;
      }
      const segs = [];
      for (let i = 0; i < BOLT_STEPS; i++) segs.push(path[i], path[i + 1]);
      for (let b = 0; b < 2; b++) {
        let [px, py, pz] = path[3 + (rnd() * 8 | 0)];
        const dx = (rnd() - 0.5) * 30, dz = (rnd() - 0.5) * 30;
        for (let i = 0; i < 6; i++) {
          const nx = px + dx * 0.5 + (rnd() - 0.5) * 12, ny = py - step2 * 0.8, nz = pz + dz * 0.5 + (rnd() - 0.5) * 12;
          segs.push([px, py, pz], [nx, ny, nz]);
          px = nx;
          py = ny;
          pz = nz;
        }
      }
      let o = 0;
      for (let c = 0; c < 3; c++) {
        const off = c === 0 ? 0 : c === 1 ? 0.35 : -0.35;
        for (let i = 0; i < SEG2 * 2; i++) {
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
      const d = dist ?? 160 + rnd() * 760;
      const az = rnd() < 0.55 ? camYaw + (rnd() - 0.5) * 1.4 : rnd() * Math.PI * 2;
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
        const r = t.r * (flat ? 1.5 : 1), box2 = rainMat.uniforms.uBox.value;
        box2.set(r * 2, H, r * 2);
        snowMat.uniforms.uBox.value.copy(box2);
      },
      /**
       * @param {number} dt
       * @param {{rain:number,snow:number,wind:number,lightning:number}} W  paramètres actuels de la météo
       * @param {{x:number,y:number,z:number}} focus  joueur (scène)
       * @param {object} camera
       * @param {{color:THREE.Color, light:number}} look  couleur de travail des traits et luminosité ambiante 0..1
       */
      update(dt, W2, focus, camera2, look) {
        time += dt;
        fx2.x = focus.x;
        fx2.y = focus.y;
        fx2.z = focus.z;
        const e = camera2.matrixWorld.elements;
        camYaw = Math.atan2(-e[8], -e[10]);
        const tm = time % 1e3;
        rain.visible = W2.rain > 0.02;
        snow.visible = W2.snow > 0.02;
        const cx = fx2.x, cy = fx2.y + H / 2 - 2, cz = fx2.z;
        const wa = 0.6, wr = W2.wind * 6;
        if (rain.visible) {
          const u = rainMat.uniforms;
          u.uFocus.value.set(cx, cy, cz);
          u.uTime.value = tm;
          u.uInt.value = W2.rain;
          u.uWind.value.set(Math.cos(wa) * wr, Math.sin(wa) * wr);
          u.uColor.value.copy(look.color);
          u.uAlpha.value = (0.16 + 0.3 * W2.rain) * (0.7 + 0.3 * look.light);
        }
        if (snow.visible) {
          const u = snowMat.uniforms;
          u.uFocus.value.set(cx, cy, cz);
          u.uTime.value = tm;
          u.uInt.value = W2.snow;
          u.uWind.value.set(Math.cos(wa) * wr * 0.5, Math.sin(wa) * wr * 0.5);
          u.uColor.value.copy(look.color).lerp(look.white, 0.5);
          u.uAlpha.value = 0.85 * (0.45 + 0.55 * look.light);
        }
        if (W2.lightning > 0.05 && W2.rain > 0.3) {
          nextIn -= dt;
          if (nextIn <= 0) {
            strike();
            nextIn = (4 + rnd() * 14) / W2.lightning;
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
  function createSky(ctx3, opts = {}) {
    const THREE2 = ctx3.THREE;
    const flat = opts.style === "flat";
    const pal = createPalette(ctx3, flat);
    const clock = createClock({ dayLengthSec: opts.dayLengthSec, startHour: opts.startHour, plan: opts.plan });
    const tier2 = () => ctx3.perf && ctx3.perf.tier || FALLBACK_TIER;
    const quality = () => ctx3.perf && ctx3.perf.quality || "medium";
    const emit = (name, data) => {
      if (ctx3.events) ctx3.events.emit(name, data);
    };
    const weather = createWeather({ initial: opts.weather || "partly", seed: opts.weatherSeed, emit });
    if (opts.cloudCover !== void 0) weather.setParam("cover", clamp4(opts.cloudCover, 0, 1));
    if (opts.weatherAuto) weather.auto(opts.weatherAuto);
    const group = new THREE2.Group();
    group.name = "sky";
    const hemi2 = new THREE2.HemisphereLight(16777215, 16777215, 0.5);
    const sun2 = new THREE2.DirectionalLight(16777215, 0.8);
    group.add(hemi2, sun2, sun2.target);
    const cloudsOn = opts.clouds !== false;
    const dome = createDome(ctx3, { flat, cloudQuality: flat || !cloudsOn ? 0 : opts.cloudQuality ?? CLOUDQ[quality()] ?? 2, srgbOut: pal.srgb });
    if (opts.toneMapped === false) dome.mesh.material.toneMapped = false;
    group.add(dome.mesh);
    const stars = opts.stars === false ? null : createStars2(ctx3, { count: 1400 });
    if (stars) {
      group.add(stars.points);
      stars.uniforms.uSharp.value = flat ? 1 : 0;
      stars.setCount(STARS[quality()] || 1e3);
      if (!flat && cloudsOn) stars.link(dome.uniforms);
    }
    const flatClouds = flat && cloudsOn ? createFlatClouds(ctx3) : null;
    if (flatClouds) {
      if (opts.toneMapped === false) flatClouds.material.toneMapped = false;
      group.add(flatClouds.mesh);
    }
    const precip = opts.precipitation === false ? null : createPrecip(ctx3, { flat, emit });
    if (precip) {
      precip.setQuality(quality());
      group.add(precip.group);
    }
    weather.strike = (distance, intensity) => {
      if (precip) precip.strike(distance, intensity);
    };
    const rig = createShadowRig(ctx3, sun2, { flat, enabled: opts.shadows !== false, halfRate: !!opts.shadowsHalfRate });
    group.add(...rig.lights);
    rig.configure(tier2());
    if (!ctx3.scene.background || !ctx3.scene.background.isColor) ctx3.scene.background = new THREE2.Color();
    let ownFog = false, fogScale = 1, camDist = 0, drawDist = 0;
    if (opts.fog !== false && !ctx3.scene.fog) {
      ctx3.scene.fog = new THREE2.Fog(16777215, 100, 500);
      ownFog = true;
    }
    const fogRange = () => {
      const f = ctx3.scene.fog;
      if (!f || !f.isFog || opts.fogRange === false) return;
      const vd = tier2().viewDistance || 500;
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
    ctx3.scene.add(group);
    const sunDir = new THREE2.Vector3(0, 1, 0);
    const moonDir = new THREE2.Vector3(0, -1, 0);
    const lightDir2 = new THREE2.Vector3(0, 1, 0);
    const tmp = new THREE2.Vector3(), tmpB = new THREE2.Vector3(), moonRight = new THREE2.Vector3(), moonUp = new THREE2.Vector3();
    const groundDay = new THREE2.Color(9207646), groundNight = new THREE2.Color(1448484), white = new THREE2.Color(1, 1, 1);
    const tmpCol = new THREE2.Color(), fogCol = new THREE2.Color(), hazeCol = new THREE2.Color();
    const climate = createBiomeClimate(THREE2);
    const look = { color: new THREE2.Color(), light: 1, white };
    const azimuth = opts.sunAzimuth || 0, cosAz = Math.cos(azimuth), sinAz = Math.sin(azimuth);
    const moonPhase = clamp4(opts.moonPhase ?? 0.8, 0, 1);
    const MOON_WARM = new THREE2.Color(1, 0.8, 0.58);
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
    const starAxis = new THREE2.Vector3(0.3, 0.9, 0.3).normalize();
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
      daylight = ss2(-0.15, 0.25, s - 0.08);
      const dusk = clamp4(1 - Math.abs(s) / 0.32, 0, 1);
      const p = pal.sample(s);
      const W2 = weather.params, ov = W2.overcast, dk = W2.dark, fogAmt = clamp4(1 - W2.fog, 0, 1);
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
      U.uSunAmt.value = ss2(-0.05, 0.02, s) * (1 - W2.sunDim);
      U.uSunVis.value = 1 - 0.92 * W2.sunDim;
      U.uDusk.value = flat ? 0 : dusk * (1 - 0.7 * ov);
      U.uCloudLit.value.copy(p.cloudLit);
      U.uCloudShade.value.copy(p.cloudShade);
      U.uCover.value = W2.cover;
      U.uSoft.value = W2.soft;
      U.uFlat.value = W2.flat;
      U.uDark.value = W2.dark;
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
        const v = (1 - ss2(-0.2, 0, s)) * clamp4(1 - ss2(0.35, 0.9, W2.cover) * 0.97 - fogAmt, 0, 1);
        stars.uniforms.uVis.value = v;
        stars.points.visible = v > 0.01;
      }
      if (flatClouds) {
        pal.work(p.cloudLit, flatClouds.material.color);
        flatClouds.setCover(W2.cover);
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
      pal.work(p.hor, ctx3.scene.background);
      if (ctx3.scene.fog) pal.work(fogCol, ctx3.scene.fog.color);
      fogScale = W2.fog * climate.cur.view;
      fogRange();
      const sunDay = opts.sunIntensity ?? (flat ? 1.25 : 0.85);
      const sunI = sunDay * Math.pow(daylight, 0.9) * (1 - W2.sunDim);
      const moonI = (flat ? 0.22 : 0.17) * moonAmt;
      const wMoon = 1 - ss2(0, 0.12, daylight);
      tmp.copy(sunDir);
      tmp.y = Math.max(tmp.y, flat ? 0.12 : 0.1);
      tmp.normalize();
      tmpB.copy(moonDir);
      tmpB.y = Math.max(tmpB.y, 0.3);
      tmpB.normalize();
      lightDir2.copy(tmp).multiplyScalar(1 - wMoon).addScaledVector(tmpB, wMoon).normalize();
      sun2.intensity = sunI * (1 - wMoon) + moonI * wMoon;
      tmpCol.copy(p.sun).lerp(white, (flat ? 0.45 : 0.15) + 0.35 * ov).lerp(pal.moonLight, wMoon);
      pal.work(tmpCol, sun2.color);
      const hemiDay = opts.hemiIntensity ?? (flat ? 0.5 : 0.52), hemiNight = opts.nightLevel ?? (flat ? 0.34 : 0.22);
      const amb = ss2(-0.3, 0.2, s);
      hemiBase = (hemiNight + (hemiDay - hemiNight) * amb) * (1 - 0.28 * dk) + 0.35 * sunDay * Math.pow(daylight, 0.9) * W2.sunDim;
      tmpCol.copy(p.top).lerp(p.hor, 0.45).lerp(white, 0.2 * daylight);
      floorCol(tmpCol, 0.056, 0.082, 0.16, 1 - daylight);
      pal.work(tmpCol, hemi2.color);
      tmpCol.copy(groundNight).lerp(groundDay, daylight);
      pal.work(tmpCol, hemi2.groundColor);
      tmpCol.copy(p.hor).lerp(white, 0.55).multiplyScalar(0.25 + 0.75 * amb);
      floorCol(tmpCol, 0.2, 0.22, 0.29, 1);
      pal.work(tmpCol, look.color);
      look.light = amb;
      hemi2.intensity = hemiBase;
      dirty = false;
    }
    refresh();
    const offs = [];
    if (ctx3.events) {
      offs.push(ctx3.events.on("perf:quality", () => {
        rig.configure(tier2());
        fogRange();
        const srgb = isSrgbOut(ctx3);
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
      sun: sun2,
      hemi: hemi2,
      sunDir,
      moonDir,
      lightDir: lightDir2,
      weather,
      get daylight() {
        return daylight;
      },
      /** Lumière réellement disponible (jour × météo) : à utiliser pour allumer les phares. */
      get brightness() {
        return brightness;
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
      setTime(h3) {
        clock.setHour(h3);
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
        weather.setParam("cover", clamp4(c, 0, 1));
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
          if (stars) stars.uniforms.uRot.value.makeRotationAxis(starAxis, clock.u * Math.PI * 2);
        }
        if (stars) stars.uniforms.uTime.value = elapsed % 1e3;
        const e = ctx3.camera.matrixWorld.elements;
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
          precip.update(dt, weather.params, fp, ctx3.camera, look);
          flash = precip.flash;
        }
        U.uFlash.value = flash;
        hemi2.intensity = hemiBase + flash * 1.4;
        rig.set(fp.x, fp.y, fp.z, lightDir2);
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
        ctx3.scene.remove(group);
        rig.dispose();
        dome.dispose();
        if (stars) stars.dispose();
        if (flatClouds) flatClouds.dispose();
        if (precip) precip.dispose();
        if (ownFog) ctx3.scene.fog = null;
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

  // games/goofy/sky/sky.js
  function createGoofySky(ctx3, GS2) {
    const qs = new URLSearchParams(location.search);
    const sky2 = createSky(ctx3, {
      style: "realistic",
      dayLengthSec: SESSION_CYCLE,
      plan: SESSION_PLAN,
      startHour: qs.has("hour") ? +qs.get("hour") : 9,
      weather: qs.get("weather") || "partly",
      weatherAuto: qs.get("weather") ? false : { minSec: 100, maxSec: 280 },
      stars: true,
      clouds: true,
      shadows: true,
      nightLevel: 0.55
    });
    GS2.daylight = 1;
    GS2.sky = sky2;
    let lastBiome2 = -2, lastDraw = -1;
    return {
      sky: sky2,
      hemi: sky2.hemi,
      sun: sky2.sun,
      skyGroup: sky2.group,
      lightDir: sky2.lightDir,
      /** Un pas de ciel : avance l'heure et la météo, puis prévient le reste du jeu (jour/nuit : phares, fenêtres allumées). */
      tick(dt) {
        const b = GS2.curBiome;
        if (b !== lastBiome2) {
          lastBiome2 = b;
          sky2.setBiome(CLIMATE_OF[b] || "plains");
        }
        const draw = (GS2.R || 0) * CH;
        if (draw !== lastDraw) {
          lastDraw = draw;
          sky2.setDrawDistance(draw);
        }
        sky2.update(dt);
        GS2.daylight = sky2.daylight;
        GS2.head.intensity = (1 - GS2.daylight) * 7;
        GS2.updateWindows(GS2.daylight);
      }
    };
  }
  var CLIMATE_OF;
  var init_sky2 = __esm({
    "games/goofy/sky/sky.js"() {
      init_sky();
      init_world_1();
      CLIMATE_OF = ["tundra", "taiga", "plains", "forest", "jungle", "savanna", "desert", "badlands", "swamp", "birch"];
    }
  });

  // games/goofy/render/render-1.js
  function makeCube(draw) {
    const S3 = 128, faces = [];
    for (let f = 0; f < 6; f++) {
      const c = document.createElement("canvas");
      c.width = c.height = S3;
      draw(c.getContext("2d"), f, S3);
      faces.push(c);
    }
    const t = new THREE.CubeTexture(faces);
    t.encoding = THREE.sRGBEncoding;
    t.needsUpdate = true;
    return t;
  }
  function vgrad(g, S3, stops) {
    const gr = g.createLinearGradient(0, 0, 0, S3);
    stops.forEach((s) => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr;
    g.fillRect(0, 0, S3, S3);
  }
  function useEnv(m, k) {
    m.envMap = envDay;
    m.envMapIntensity = k;
    m.userData.ei = k;
    envMats.push(m);
    return m;
  }
  function setEnv(tex, scale) {
    for (const m of envMats) {
      m.envMap = tex;
      m.envMapIntensity = m.userData.ei * scale;
    }
  }
  function updateSky(dt) {
    gsky.tick(dt);
    const ei = 0.12 + 0.88 * GS.daylight;
    if (Math.abs(ei - GS.envScale) > 0.02) {
      GS.envScale = ei;
      setEnv(envDay, GS.envScale);
    }
  }
  var ctx, QS, renderer, scene, camera, envDay, envStudio, envMats, gsky, sky, hemi, sun, skyGroup, lightDir;
  var init_render_1 = __esm({
    "games/goofy/render/render-1.js"() {
      init_shared();
      init_sky2();
      ctx = host.ctx;
      QS = new URLSearchParams(location.search);
      renderer = ctx.renderer;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setClearColor(855822, 1);
      scene = ctx.scene;
      scene.background = new THREE.Color(11851519);
      scene.fog = new THREE.Fog(12179957, 140, 720);
      camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1300);
      scene.add(camera);
      ctx.setCamera(camera);
      envDay = makeCube((g, f, S3) => {
        if (f === 2) {
          vgrad(g, S3, [[0, "#5d8fe0"], [1, "#8db7ee"]]);
          return;
        }
        if (f === 3) {
          vgrad(g, S3, [[0, "#343a2b"], [1, "#232820"]]);
          return;
        }
        vgrad(g, S3, [[0, "#6c9ee6"], [0.46, "#cfe3f6"], [0.5, "#e8f0f6"], [0.52, "#6d7561"], [1, "#2a2f23"]]);
        if (f === 0 || f === 4) {
          const r = g.createRadialGradient(S3 * 0.72, S3 * 0.22, 2, S3 * 0.72, S3 * 0.22, S3 * 0.3);
          r.addColorStop(0, "rgba(255,250,232,1)");
          r.addColorStop(1, "rgba(255,250,232,0)");
          g.fillStyle = r;
          g.fillRect(0, 0, S3, S3);
        }
      });
      envStudio = makeCube((g, f, S3) => {
        vgrad(g, S3, f === 3 ? [[0, "#14171c"], [1, "#0c0e11"]] : [[0, "#0b0d11"], [0.55, "#12151a"], [1, "#07080a"]]);
        g.fillStyle = "rgba(255,255,255,.92)";
        const rr = (x, y, w, h3) => {
          g.beginPath();
          g.roundRect ? g.roundRect(x, y, w, h3, 6) : g.rect(x, y, w, h3);
          g.fill();
        };
        if (f === 2) rr(S3 * 0.2, S3 * 0.18, S3 * 0.6, S3 * 0.26);
        if (f === 0) rr(S3 * 0.18, S3 * 0.12, S3 * 0.2, S3 * 0.62);
        if (f === 1) rr(S3 * 0.62, S3 * 0.12, S3 * 0.2, S3 * 0.62);
        if (f === 4) {
          g.fillStyle = "rgba(190,215,255,.75)";
          rr(S3 * 0.1, S3 * 0.3, S3 * 0.8, S3 * 0.1);
        }
        if (f === 5) {
          g.fillStyle = "rgba(255,225,190,.65)";
          rr(S3 * 0.1, S3 * 0.3, S3 * 0.8, S3 * 0.1);
        }
      });
      envMats = [];
      ctx.events.on("core:resize", () => {
        if (GS.started) GS.vo.cur = -1;
      });
      gsky = createGoofySky(ctx, GS);
      sky = gsky.sky;
      hemi = gsky.hemi;
      sun = gsky.sun;
      skyGroup = gsky.skyGroup;
      lightDir = gsky.lightDir;
      GS.envScale = 1;
    }
  });

  // games/goofy/world/world-2.js
  function terrainColor(out, o, h3, slope, wx, wz) {
    biomeAt(wx, wz);
    const dn = vn(wx * 0.06, wz * 0.06);
    const big = vn(wx * 0.012 + 77, wz * 0.012 + 13);
    const mid = vn(wx * 0.03 + 5, wz * 0.03 + 3);
    const sh = 0.78 + dn * 0.28 + big * 0.22;
    let r = 0, g = 0, b = 0, w;
    w = BW[B_TUNDRA];
    if (w > 0) {
      const pt2 = ss(0.62, 0.8, big);
      r += w * (0.9 - 0.25 * pt2);
      g += w * (0.93 - 0.22 * pt2);
      b += w * (0.96 - 0.18 * pt2);
    }
    w = BW[B_TAIGA];
    if (w > 0) {
      const ps = ss(0.4, 0.6, mid);
      r += w * mixv(0.14 * sh, 0.88, ps);
      g += w * mixv(0.27 * sh, 0.92, ps);
      b += w * mixv(0.18 * sh, 0.94, ps);
    }
    w = BW[B_PLAINS];
    if (w > 0) {
      const l = ss(0.45, 0.7, big);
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
      const p = ss(0.4, 0.65, mid);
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
      const band = 0.5 + 0.5 * Math.sin(h3 * 1.1 + big * 3);
      const band2 = 0.5 + 0.5 * Math.sin(h3 * 0.37 + 1.3);
      _c[0] = 0.72;
      _c[1] = 0.36;
      _c[2] = 0.2;
      _p[0] = 0.88;
      _p[1] = 0.64;
      _p[2] = 0.38;
      lerp3(_c, _c, _p, band);
      r += w * mixv(_c[0], 0.6, band2 * 0.5);
      g += w * mixv(_c[1], 0.28, band2 * 0.5);
      b += w * mixv(_c[2], 0.22, band2 * 0.5);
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
    const sand = 1 - ss(-12, -7, h3), sk = 0.85 + dn * 0.2;
    r = mixv(r, 0.78 * sk, sand);
    g = mixv(g, 0.7 * sk, sand);
    b = mixv(b, 0.5 * sk, sand);
    const hotW = BW[B_DESERT] + BW[B_BADLANDS] + BW[B_SAVANNA];
    const rock = Math.max(ss(52, 68, h3), ss(0.75, 1.15, slope)), rk = 0.8 + dn * 0.35;
    r = mixv(r, mixv(0.43, 0.6, hotW) * rk, rock);
    g = mixv(g, mixv(0.42, 0.45, hotW) * rk, rock);
    b = mixv(b, mixv(0.43, 0.35, hotW) * rk, rock);
    const cold = BW[B_TUNDRA] + BW[B_TAIGA];
    const snowStart = mixv(96, 26, cold);
    const snow = ss(snowStart, snowStart + 14, h3) * (1 - ss(0.9, 1.4, slope) * 0.6);
    r = mixv(r, 0.93, snow);
    g = mixv(g, 0.95, snow);
    b = mixv(b, 0.98, snow);
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    GS.CITY.tint(out, o, wx, wz);
  }
  function rouletteBiome(u) {
    let acc2 = 0;
    for (let i = 0; i < 10; i++) {
      acc2 += BW[i];
      if (u < acc2) return i;
    }
    return dominantBiome();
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
        return r < 0.85 ? "cactus" : "palm";
      case B_SWAMP:
        return r < 0.65 ? "willow" : "oak";
      case B_BIRCH:
        return r < 0.9 ? "birch" : "oak";
      default:
        return "cactus";
    }
  }
  function buildChunk(cx, cz) {
    const x0 = cx * CH, z0 = cz * CH;
    const M2 = SEG + 3;
    const hs = new Float32Array(M2 * M2);
    let ymin = 1e9, ymax = -1e9;
    for (let j = -1; j <= SEG + 1; j++)
      for (let i = -1; i <= SEG + 1; i++) {
        const hv = heightAt(x0 + i * SP, z0 + j * SP);
        hs[(j + 1) * M2 + (i + 1)] = hv;
        if (hv < ymin) ymin = hv;
        if (hv > ymax) ymax = hv;
      }
    const W1 = SEG + 1, V = W1 * W1;
    const pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), col = new Float32Array(V * 3);
    for (let j = 0; j <= SEG; j++) {
      for (let i = 0; i <= SEG; i++) {
        const o = (j * W1 + i) * 3;
        const h3 = hs[(j + 1) * M2 + i + 1];
        pos[o] = i * SP;
        pos[o + 1] = h3;
        pos[o + 2] = j * SP;
        const dhdx = (hs[(j + 1) * M2 + i + 2] - hs[(j + 1) * M2 + i]) / (2 * SP);
        const dhdz = (hs[(j + 2) * M2 + i + 1] - hs[j * M2 + i + 1]) / (2 * SP);
        const l = Math.sqrt(dhdx * dhdx + 1 + dhdz * dhdz);
        nor[o] = -dhdx / l;
        nor[o + 1] = 1 / l;
        nor[o + 2] = -dhdz / l;
        terrainColor(col, o, h3, Math.hypot(dhdx, dhdz), x0 + i * SP, z0 + j * SP);
      }
    }
    const idx = new Uint16Array(SEG * SEG * 6);
    let p = 0;
    for (let j = 0; j < SEG; j++) {
      for (let i = 0; i < SEG; i++) {
        const a = j * W1 + i, b = a + 1, c = a + W1, d = c + 1;
        idx[p++] = a;
        idx[p++] = c;
        idx[p++] = b;
        idx[p++] = b;
        idx[p++] = c;
        idx[p++] = d;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const H = SEG / 2, idx2 = new Uint16Array(H * H * 6);
    p = 0;
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < H; i++) {
        const a = 2 * j * W1 + 2 * i, b = a + 2, c = a + 2 * W1, d = c + 2;
        idx2[p++] = a;
        idx2[p++] = c;
        idx2[p++] = b;
        idx2[p++] = b;
        idx2[p++] = c;
        idx2[p++] = d;
      }
    }
    geo.userData.lodIdx = [new THREE.BufferAttribute(idx, 1), new THREE.BufferAttribute(idx2, 1)];
    geo.userData.lod = 0;
    geo.setIndex(geo.userData.lodIdx[0]);
    const group = new THREE.Group();
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.receiveShadow = true;
    group.add(terrain);
    const gh = (gi, gj) => hs[(gj + 1) * M2 + gi + 1];
    const hAt = (x, z) => {
      const gx = (x - x0) / SP, gz = (z - z0) / SP;
      const i = clamp3(Math.floor(gx), 0, SEG), j = clamp3(Math.floor(gz), 0, SEG);
      const u = gx - i, v = gz - j;
      const hA = gh(i, j), hB = gh(i + 1, j), hC = gh(i, j + 1);
      if (u + v <= 1) return hA + (hB - hA) * u + (hC - hA) * v;
      const hD = gh(i + 1, j + 1);
      return hD + (hB - hD) * (1 - v) + (hC - hD) * (1 - u);
    };
    const rng = mulberry32(h2(cx, cz) + 12345);
    const BL = GS.chunkBlockers(cx, cz);
    const blocked = (x, z, outer) => {
      for (let i = 0; i < BL.length; i++) {
        const s = BL[i], dx = x - s.x, dz = z - s.z, r = outer ? s.ro : s.ri;
        if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    };
    const lists = { pine: [], snowpine: [], oak: [], birch: [], cactus: [], palm: [], jungle: [], acacia: [], rock: [], flower: [], willow: [], grass: [], bush: [] };
    const solids = [];
    let count = 0;
    for (let t = 0; t < 110 && count < 60; t++) {
      const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick3 = rng(), kr = rng(), s = 0.75 + rng() * 0.85, ry = rng() * 6.283;
      if (Math.abs(roadOffset(x, z)) < 14) continue;
      if (blocked(x, z, 1)) continue;
      const h3 = hAt(x, z);
      if (h3 < -9 || h3 > 66) continue;
      if (Math.abs(hAt(x + 2, z) - h3) / 2 > 0.7) continue;
      biomeAt(x, z);
      const b = rouletteBiome(pick3);
      if (keep > DENS[b] * 1.25) continue;
      let kind;
      if (h3 > 38 && b !== B_DESERT && b !== B_BADLANDS) kind = b <= B_TAIGA ? "snowpine" : "pine";
      else kind = vegKind(b, kr);
      const sc = kind === "jungle" ? s * 1.15 : kind === "cactus" ? 0.7 + rng() * 0.7 : s;
      const syy = sc * (0.9 + rng() * 0.3);
      lists[kind].push({ lx: x - x0, lz: z - z0, h: h3, ry, sx: sc, sy: syy, sz: sc, tc: leafTint(b, rng, kind) });
      const q = TREEQ[kind];
      solids.push({ x, z, r: (kind === "jungle" ? 0.8 : 0.55) * sc + 0.1, h: h3, cb: q[0] * syy, ct: q[1] * syy, cr: q[2] * sc });
      count++;
    }
    for (let t = 0; t < 50 && lists.bush.length < 40; t++) {
      const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick3 = rng(), s = 0.28 + rng() * 0.3, ry = rng() * 6.283;
      const d = Math.abs(roadOffset(x, z));
      if (d < 11) continue;
      if (blocked(x, z, 1)) continue;
      const h3 = hAt(x, z);
      if (h3 < -9 || h3 > 60) continue;
      biomeAt(x, z);
      const b = rouletteBiome(pick3);
      if (keep > BUSHD[b] * (d < 45 ? 2 : 1)) continue;
      lists.bush.push({ lx: x - x0, lz: z - z0, h: h3, ry, sx: s * 1.5, sy: s, sz: s * 1.5, dy: -0.1, tc: leafTint(b, rng, "oak") });
    }
    let nf = 0;
    for (let t = 0; t < 80 && nf < 45; t++) {
      const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick3 = rng(), s = 0.9 + rng() * 0.9, ry = rng() * 6.283, ci = Math.floor(rng() * FLOWER_COLORS.length);
      if (Math.abs(roadOffset(x, z)) < 9) continue;
      if (blocked(x, z, 0)) continue;
      const h3 = hAt(x, z);
      if (h3 < -8 || h3 > 55) continue;
      biomeAt(x, z);
      const b = rouletteBiome(pick3);
      if (keep > FLOWD[b]) continue;
      lists.flower.push({ lx: x - x0, lz: z - z0, h: h3, ry, sx: s, sy: s, sz: s, dy: -0.05, tc: FLOWER_COLORS[ci] });
      nf++;
    }
    let ng = 0;
    for (let t = 0; t < 140 && ng < 90; t++) {
      const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick3 = rng(), s = 0.8 + rng() * 0.9, ry = rng() * 6.283;
      if (Math.abs(roadOffset(x, z)) < 9) continue;
      if (blocked(x, z, 0)) continue;
      const h3 = hAt(x, z);
      if (h3 < -8 || h3 > 50) continue;
      biomeAt(x, z);
      const b = rouletteBiome(pick3);
      if (keep > GRASSD[b]) continue;
      lists.grass.push({ lx: x - x0, lz: z - z0, h: h3, ry, sx: s, sy: s * (0.8 + rng() * 0.6), sz: s, dy: -0.05, tc: leafTint(b, rng, "grass") });
      ng++;
    }
    for (let t = 0; t < 40 && lists.rock.length < 16; t++) {
      const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick3 = rng(), s = 0.7 + rng() * 2.6, ry = rng() * 6.283;
      const sy = 0.55 + rng() * 0.5, sz = 0.8 + rng() * 0.5;
      if (Math.abs(roadOffset(x, z)) < 11) continue;
      if (blocked(x, z, 1)) continue;
      const h3 = hAt(x, z);
      if (h3 < -9) continue;
      biomeAt(x, z);
      const b = rouletteBiome(pick3);
      if (keep > (h3 > 35 ? 0.55 : ROCKD[b])) continue;
      lists.rock.push({ lx: x - x0, lz: z - z0, h: h3, ry, sx: s, sy: s * sy, sz: s * sz, dy: -0.25 * s, tc: leafTint(b, rng, "rock") });
      if (s > 1.4) solids.push({ x, z, r: 0.9 * s, h: h3, cb: 0, ct: Math.max(0.6, 1.5 * sy - 0.25) * s, cr: 1.05 * s });
    }
    GS.CITY.filter(lists, solids, x0, z0);
    const meshes = [];
    for (const kind of Object.keys(lists)) {
      const m = makeInstances(GEO[kind], lists[kind]);
      if (m) {
        m.userData.kind = kind;
        group.add(m);
        meshes.push(m);
      }
    }
    const SS = GS.bakeChunkStructures(cx, cz, x0, z0);
    for (const m of SS.meshes) {
      group.add(m);
      meshes.push(m);
    }
    for (const t of SS.solids) solids.push(t);
    scene.add(group);
    const ch = { cx, cz, group, geo, solids, meshes, cy: (ymin + ymax) / 2, rad: Math.hypot(CH * 0.7072 + SS.ext, (ymax - ymin) / 2 + 18 + (SS.meshes.length ? 14 : 0)), svc: SS.svc, pk: SS.pk, anims: SS.anims };
    return ch;
  }
  function disposeChunk(c) {
    scene.remove(c.group);
    c.geo.dispose();
    c.meshes.forEach((m) => {
      if (m.dispose) m.dispose();
      else if (m.userData.own) m.geometry.dispose();
    });
  }
  function refreshChunks(force) {
    const cx = Math.floor(GS.P.x / CH), cz = Math.floor(GS.P.z / CH);
    if (!force && cx === lastCx && cz === lastCz) return;
    lastCx = cx;
    lastCz = cz;
    for (const [key, c] of chunks) {
      if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > GS.R + 1) {
        disposeChunk(c);
        chunks.delete(key);
      }
    }
    GS.pending = [];
    for (let dz = -GS.R; dz <= GS.R; dz++)
      for (let dx = -GS.R; dx <= GS.R; dx++)
        if (!chunks.has(cx + dx + "," + (cz + dz))) GS.pending.push({ cx: cx + dx, cz: cz + dz, d: dx * dx + dz * dz });
    GS.pending.sort((a, b) => b.d - a.d);
  }
  function processChunks(n) {
    while (n-- > 0 && GS.pending.length) {
      const p = GS.pending.pop();
      const k = p.cx + "," + p.cz;
      if (chunks.has(k)) continue;
      if (Math.max(Math.abs(p.cx - lastCx), Math.abs(p.cz - lastCz)) > GS.R) continue;
      chunks.set(k, buildChunk(p.cx, p.cz));
    }
  }
  function cullChunks(ox, oz) {
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _fr.setFromProjectionMatrix(_pm);
    for (const c of chunks.values()) {
      const dx = Math.abs(c.cx - lastCx), dz = Math.abs(c.cz - lastCz), dd = Math.max(dx, dz);
      const gx = c.cx * CH - ox, gz = c.cz * CH - oz;
      _sph.center.set(gx + CH / 2, c.cy, gz + CH / 2);
      _sph.radius = c.rad;
      const lod = dd <= 1 ? 0 : 1, gu = c.geo.userData;
      if (gu.lod !== lod && gu.lodIdx) {
        c.geo.setIndex(gu.lodIdx[lod]);
        gu.lod = lod;
      }
      const vis = GS.worldOn && (dd <= 1 || _fr.intersectsSphere(_sph));
      c.group.visible = vis;
      if (!vis) continue;
      const near = Math.abs(gx + CH / 2 - (GS.P.x - ox)) < CH / 2 + SHADOW_R && Math.abs(gz + CH / 2 - (GS.P.z - oz)) < CH / 2 + SHADOW_R;
      for (const m of c.meshes) {
        const k = m.userData.kind;
        m.castShadow = near && k !== "grass" && k !== "flower" && k !== "win" && k !== "sign";
        m.visible = k === "grass" || k === "flower" ? dd <= 1 : k === "bush" || k === "rock" ? dd <= 2 : true;
      }
    }
  }
  var chunks, lastCx, lastCz, lerp3, _c, _p, TREEQ, DENS, GRASSD, BUSHD, FLOWD, ROCKD, _fr, _pm, _sph, SHADOW_R, water;
  var init_world_2 = __esm({
    "games/goofy/world/world-2.js"() {
      init_shared();
      init_render_1();
      init_world_1();
      chunks = /* @__PURE__ */ new Map();
      GS.pending = [];
      lastCx = null;
      lastCz = null;
      lerp3 = (out, a, b, t) => {
        out[0] = a[0] + (b[0] - a[0]) * t;
        out[1] = a[1] + (b[1] - a[1]) * t;
        out[2] = a[2] + (b[2] - a[2]) * t;
      };
      _c = [0, 0, 0];
      _p = [0, 0, 0];
      TREEQ = {
        pine: [1.4, 10.3, 2.3],
        snowpine: [1.4, 10.3, 2.3],
        oak: [3.2, 9, 3.3],
        birch: [3.5, 8.4, 2.4],
        cactus: [0, 4.7, 0.65],
        palm: [5.8, 9, 3.8],
        jungle: [9, 14.2, 5],
        acacia: [4.8, 7.2, 4],
        willow: [2, 7.6, 3.6]
      };
      DENS = [0.015, 0.55, 0.05, 0.75, 0.88, 0.07, 0.012, 8e-3, 0.62, 0.85];
      GRASSD = [0.05, 0.2, 0.85, 0.55, 0.7, 0.7, 0.02, 0.04, 0.7, 0.85];
      BUSHD = [0.02, 0.25, 0.1, 0.35, 0.5, 0.1, 0.04, 0.02, 0.35, 0.3];
      FLOWD = [0, 0, 0.5, 0.2, 0.15, 0.1, 0, 0, 0.05, 0.6];
      ROCKD = [0.1, 0.06, 0.04, 0.05, 0.04, 0.08, 0.12, 0.2, 0.05, 0.03];
      _fr = new THREE.Frustum();
      _pm = new THREE.Matrix4();
      _sph = new THREE.Sphere();
      SHADOW_R = 112;
      water = new THREE.Mesh(
        new THREE.PlaneGeometry(3e3, 3e3),
        new THREE.MeshPhongMaterial({ color: 3112878, transparent: true, opacity: 0.8, shininess: 100, specular: 10205392 })
      );
      water.rotation.x = -Math.PI / 2;
      scene.add(water);
    }
  });

  // games/goofy/world/world-3.js
  function updateWindows(dl) {
    const nl = clamp3((0.62 - dl) / 0.45, 0, 1);
    winU.uWinDark.value.setRGB(mixv(0.06, 0.02, nl), mixv(0.1, 0.03, nl), mixv(0.14, 0.05, nl));
    winU.uWinWarm.value.setRGB(mixv(0.06, 1, nl), mixv(0.1, 0.62, nl), mixv(0.14, 0.22, nl));
    winU.uWinCool.value.setRGB(mixv(0.06, 0.5, nl), mixv(0.1, 0.72, nl), mixv(0.14, 1, nl));
    winU.uWinLamp.value.setRGB(mixv(0.8, 1, nl), mixv(0.8, 0.86, nl), mixv(0.77, 0.58, nl));
  }
  function drawSigns() {
    const cw = 512, ch = 256, q = 2;
    const cv = signTex.image;
    cv.width = cw * SIGN_COLS;
    cv.height = ch * SIGN_ROWS;
    const g = cv.getContext("2d");
    const F1 = (s) => s + 'px "RI Num", Impact, "Arial Narrow", sans-serif', F2 = (s) => "600 " + s + 'px "RI Txt", Arial, sans-serif';
    SIGN_CELLS.forEach(([t1, t2, bg, fg, ac], i) => {
      const x = i % SIGN_COLS * cw, y = Math.floor(i / SIGN_COLS) * ch;
      g.fillStyle = bg;
      g.fillRect(x, y, cw, ch);
      g.strokeStyle = ac;
      g.lineWidth = 5 * q;
      g.strokeRect(x + 6 * q, y + 6 * q, cw - 12 * q, ch - 12 * q);
      g.fillStyle = fg;
      g.textAlign = "center";
      g.textBaseline = "middle";
      let fs = 44 * q;
      g.font = F1(fs);
      while (g.measureText(t1).width > cw - 40 * q && fs > 18 * q) {
        fs -= 2;
        g.font = F1(fs);
      }
      g.fillText(t1, x + cw / 2, y + 52 * q);
      g.fillStyle = ac;
      g.fillRect(x + 38 * q, y + 82 * q, cw - 76 * q, 3 * q);
      fs = 21 * q;
      g.font = F2(fs);
      g.fillStyle = fg;
      while (g.measureText(t2).width > cw - 40 * q && fs > 11 * q) {
        fs -= 1;
        g.font = F2(fs);
      }
      g.fillText(t2, x + cw / 2, y + 106 * q);
    });
    signTex.anisotropy = 4;
    signTex.needsUpdate = true;
  }
  function sbBegin() {
    GS.SB = { s: [], w: [], g: [], circ: [], svc: [], top: 0, n: 0, fx: 0, fz: 0 };
  }
  function addColor(g, c, perFace) {
    const n = g.attributes.position.count, a = new Float32Array(n * 3), id = ++GS.SB.n;
    const base = 0.975 + 0.05 * h2(id * 17 + 3, 91);
    for (let i = 0; i < n; i++) {
      const k = perFace ? 0.965 + 0.07 * h2(id * 31 + (i / 6 | 0), 57) : base;
      a[i * 3] = c[0] * k;
      a[i * 3 + 1] = c[1] * k;
      a[i * 3 + 2] = c[2] * k;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  }
  function part(geo, c, x, y, z, ry, sx, sy, sz, rx, rz) {
    const g = GS.plain(geo);
    _e.set(rx || 0, ry || 0, rz || 0, "YXZ");
    _q.setFromEuler(_e);
    _m4.compose(_v3.set(x, y, z), _q, _s3.set(sx === void 0 ? 1 : sx, sy === void 0 ? 1 : sy, sz === void 0 ? 1 : sz));
    g.applyMatrix4(_m4);
    addColor(g, c, geo.type === "BoxGeometry");
    GS.SB.s.push(g);
    return g;
  }
  function pBox(w, h3, d, c, x, y, z, ry, rz) {
    return part(new THREE.BoxGeometry(w, h3, d), c, x, y + h3 / 2, z, ry, 1, 1, 1, 0, rz);
  }
  function pCyl(rb, rt, h3, seg, c, x, y, z, ry, rx, rz) {
    return part(new THREE.CylinderGeometry(rt, rb, h3, seg), c, x, y + h3 / 2, z, ry, 1, 1, 1, rx, rz);
  }
  function pCone(r, h3, seg, c, x, y, z) {
    return part(new THREE.ConeGeometry(r, h3, seg), c, x, y + h3 / 2, z);
  }
  function pSph(r, c, x, y, z, sx, sy, sz, seg) {
    return part(new THREE.SphereGeometry(r, seg || 10, Math.max(5, (seg || 10) >> 1)), c, x, y, z, 0, sx, sy, sz);
  }
  function pSeg(ax, ay, az, bx, by, bz, th, c) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz) || 1e-3;
    const g = GS.plain(new THREE.BoxGeometry(th, th, len));
    _q.setFromUnitVectors(_zA, _dv.set(dx / len, dy / len, dz / len));
    _m4.compose(_v3.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q, _s3.set(1, 1, 1));
    g.applyMatrix4(_m4);
    addColor(g, c, false);
    GS.SB.s.push(g);
  }
  function pCirc(x, z, r, top, cb, cr, air) {
    GS.SB.circ.push([x, z, r, top, cb || 0, cr || r, !!air]);
    GS.SB.top = Math.max(GS.SB.top, top);
  }
  function pFoot(w, d, top, c, x, z) {
    pBox(w, 3 + top, d, c || STONE, x || 0, -3, z || 0);
  }
  function mb() {
    return { p: [], c: [] };
  }
  function mTri(m, a, b, c, col) {
    m.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) m.c.push(col[0], col[1], col[2]);
  }
  function mQuad(m, a, b, c, d, col) {
    mTri(m, a, b, c, col);
    mTri(m, a, c, d, col);
  }
  function mDone(m, x, y, z, ry) {
    const P2 = m.p, n = P2.length / 9;
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < P2.length; i += 3) {
      cx += P2[i];
      cy += P2[i + 1];
      cz += P2[i + 2];
    }
    cx /= P2.length / 3;
    cy /= P2.length / 3;
    cz /= P2.length / 3;
    for (let t = 0; t < n; t++) {
      const o = t * 9, ex = P2[o + 3] - P2[o], ey = P2[o + 4] - P2[o + 1], ez = P2[o + 5] - P2[o + 2], fx2 = P2[o + 6] - P2[o], fy = P2[o + 7] - P2[o + 1], fz = P2[o + 8] - P2[o + 2];
      const nx = ey * fz - ez * fy, ny = ez * fx2 - ex * fz, nz = ex * fy - ey * fx2;
      const mx = (P2[o] + P2[o + 3] + P2[o + 6]) / 3 - cx, my = (P2[o + 1] + P2[o + 4] + P2[o + 7]) / 3 - cy, mz = (P2[o + 2] + P2[o + 5] + P2[o + 8]) / 3 - cz;
      if (nx * mx + ny * my + nz * mz < 0) for (let k2 = 0; k2 < 3; k2++) {
        const tmp = P2[o + 3 + k2];
        P2[o + 3 + k2] = P2[o + 6 + k2];
        P2[o + 6 + k2] = tmp;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P2), 3));
    g.computeVertexNormals();
    const col = new Float32Array(m.c), k = 0.975 + 0.05 * h2(++GS.SB.n * 17 + 3, 91);
    for (let i = 0; i < col.length; i++) col[i] *= k;
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    _e.set(0, ry || 0, 0);
    _q.setFromEuler(_e);
    _m4.compose(_v3.set(x || 0, y || 0, z || 0), _q, _s3.set(1, 1, 1));
    g.applyMatrix4(_m4);
    GS.SB.s.push(g);
  }
  function pRoof(w, h3, d, c, gc, x, y, z, ry, over, thick, strips) {
    over = over === void 0 ? 0.45 : over;
    const W2 = w / 2 + over, D = d / 2 + 0.3, m = mb(), t = thick === void 0 ? 0.03 : thick;
    const y1 = h3 * over / W2;
    const ns = strips === void 0 ? Math.max(3, Math.round(Math.hypot(W2, h3) / 0.5)) : strips;
    for (const s of [-1, 1]) for (let i = 0; i < ns; i++) {
      const t0 = i / ns, t1 = (i + 1) / ns, k = ns > 1 ? (i % 2 ? 0.93 : 1.04) * (0.985 + 0.03 * h2(i * 13 + 7, (s + 2) * 31)) : 1, cc = [c[0] * k, c[1] * k, c[2] * k];
      const a = [s * W2 * (1 - t0), h3 * t0], b = [s * W2 * (1 - t1), h3 * t1];
      mQuad(m, [a[0], a[1], -D], [a[0], a[1], D], [b[0], b[1], D], [b[0], b[1], -D], cc);
    }
    mQuad(m, [-W2, -t, D], [-W2, -t, -D], [W2, -t, -D], [W2, -t, D], gc);
    const Z = d / 2, hw = w / 2;
    for (const s of [1, -1]) {
      const P2 = [[-hw, -t, s * Z], [hw, -t, s * Z], [hw, y1, s * Z], [0, h3, s * Z], [-hw, y1, s * Z]];
      mTri(m, P2[0], P2[1], P2[2], gc);
      mTri(m, P2[0], P2[2], P2[3], gc);
      mTri(m, P2[0], P2[3], P2[4], gc);
    }
    mDone(m, x, y, z, ry);
  }
  function pHip(w, h3, d, c, x, y, z, ry, over) {
    over = over === void 0 ? 0.4 : over;
    const W2 = w / 2 + over, D = d / 2 + over, rl = Math.max(0.01, D - W2), m = mb();
    mTri(m, [-W2, 0, D], [W2, 0, D], [0, h3, rl], c);
    mTri(m, [W2, 0, -D], [-W2, 0, -D], [0, h3, -rl], c);
    mQuad(m, [-W2, 0, -D], [-W2, 0, D], [0, h3, rl], [0, h3, -rl], c);
    mQuad(m, [W2, 0, D], [W2, 0, -D], [0, h3, -rl], [0, h3, rl], c);
    mQuad(m, [-W2, -0.05, D], [-W2, -0.05, -D], [W2, -0.05, -D], [W2, -0.05, D], c);
    mDone(m, x, y, z, ry);
  }
  function pGambrel(len, d, hLow, hTop, c, gc, x, y, z, ry) {
    const D = d / 2 + 0.35, f = 0.66, m = mb(), L = len / 2 + 0.3;
    const pr = [[-D, 0], [-D * f, hLow], [0, hTop], [D * f, hLow], [D, 0]];
    for (let i = 0; i < 4; i++) {
      const a = pr[i], b = pr[i + 1];
      mQuad(m, [-L, a[1], a[0]], [L, a[1], a[0]], [L, b[1], b[0]], [-L, b[1], b[0]], c);
    }
    mQuad(m, [-L, -0.03, -D], [L, -0.03, -D], [L, -0.03, D], [-L, -0.03, D], gc);
    const e = d / 2, E = [[-e, 0], [e, 0], [e * f, hLow], [0, hTop], [-e * f, hLow]];
    for (const s of [1, -1]) for (const k of [[0, 1, 2], [0, 2, 3], [0, 3, 4]]) {
      const X = s * len / 2;
      mTri(m, [X, E[k[0]][1], E[k[0]][0]], [X, E[k[1]][1], E[k[1]][0]], [X, E[k[2]][1], E[k[2]][0]], gc);
    }
    mDone(m, x, y, z, ry);
  }
  function pWin(w, h3, x, y, z, ry, lit, tint2) {
    const g = GS.plain(new THREE.PlaneGeometry(w, h3));
    _e.set(0, ry || 0, 0);
    _q.setFromEuler(_e);
    _m4.compose(_v3.set(x, y + h3 / 2, z), _q, _s3.set(1, 1, 1));
    g.applyMatrix4(_m4);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = lit;
      a[i * 3 + 1] = tint2 === void 0 ? 0.3 : tint2;
      a[i * 3 + 2] = 0;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    GS.SB.w.push(g);
  }
  function pLamp(w, h3, x, y, z, ry, rx, lit) {
    const g = GS.plain(new THREE.PlaneGeometry(w, h3));
    _e.set(rx || 0, ry || 0, 0, "YXZ");
    _q.setFromEuler(_e);
    _m4.compose(_v3.set(x, y, z), _q, _s3.set(1, 1, 1));
    g.applyMatrix4(_m4);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = lit === void 0 ? 1 : lit;
      a[i * 3 + 1] = 3;
      a[i * 3 + 2] = 0;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    GS.SB.w.push(g);
  }
  function pSign(w, h3, cell, x, y, z, ry) {
    const g = GS.plain(new THREE.PlaneGeometry(w, h3)), uv = new Float32Array(12);
    const cx = cell % SIGN_COLS, cy = Math.floor(cell / SIGN_COLS), u0 = cx / SIGN_COLS, u1 = (cx + 1) / SIGN_COLS, v1 = 1 - cy / SIGN_ROWS, v0 = 1 - (cy + 1) / SIGN_ROWS;
    const U = [[u0, v1], [u0, v0], [u1, v1], [u0, v0], [u1, v0], [u1, v1]];
    for (let i = 0; i < 6; i++) {
      uv[i * 2] = U[i][0];
      uv[i * 2 + 1] = U[i][1];
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    _e.set(0, ry || 0, 0);
    _q.setFromEuler(_e);
    _m4.compose(_v3.set(x, y + h3 / 2, z), _q, _s3.set(1, 1, 1));
    g.applyMatrix4(_m4);
    GS.SB.g.push(g);
  }
  function sbEnd() {
    const out = { s: null, w: null, g: null, circ: GS.SB.circ, svc: GS.SB.svc, pk: GS.SB.pk || null, top: GS.SB.top, fx: GS.SB.fx, fz: GS.SB.fz, rad: Math.hypot(GS.SB.fx, GS.SB.fz) / 2, slope: GS.SB.slope || 2.6 };
    if (GS.SB.s.length) {
      const g = GS.mergeGeos(GS.SB.s), p = g.attributes.position.array, c = g.attributes.color.array;
      for (let i = 0; i < p.length; i += 3) {
        const ao = 0.8 + 0.2 * ss(0, 3, p[i + 1]);
        c[i] *= ao;
        c[i + 1] *= ao;
        c[i + 2] *= ao;
      }
      out.s = g;
    }
    if (GS.SB.w.length) out.w = GS.mergeGeos(GS.SB.w);
    if (GS.SB.g.length) {
      let total = 0;
      for (const g of GS.SB.g) total += g.attributes.position.count;
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
      let o = 0;
      for (const g of GS.SB.g) {
        pos.set(g.attributes.position.array, o * 3);
        nor.set(g.attributes.normal.array, o * 3);
        uv.set(g.attributes.uv.array, o * 2);
        o += g.attributes.position.count;
      }
      const G3 = new THREE.BufferGeometry();
      G3.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      G3.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      G3.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      out.g = G3;
    }
    GS.SB = null;
    return out;
  }
  function wallWin(w, d, wall, pos, y, ww, wh, r, litP, shut, frame) {
    const ry = [0, Math.PI / 2, Math.PI, -Math.PI / 2][wall], sn = Math.sin(ry), cs = Math.cos(ry);
    const half = (wall % 2 === 0 ? d : w) / 2, side = wall % 2 === 1;
    const at = (p, o) => [sn * (half + o) + cs * p, cs * (half + o) - sn * p];
    const lit = r() < litP ? 0.78 + 0.22 * r() : 0, tint2 = r();
    if (frame) {
      const [fx2, fz] = at(pos, 0.02);
      pBox(side ? 0.06 : ww + 0.22, wh + 0.22, side ? ww + 0.22 : 0.06, frame, fx2, y - 0.11, fz);
    }
    const [gx, gz] = at(pos, 0.055);
    pWin(ww, wh, gx, y, gz, ry, lit, tint2);
    if (shut) for (const s of [-1, 1]) {
      const [sx, sz] = at(pos + s * (ww / 2 + ww * 0.24), 0.05);
      pBox(side ? 0.08 : ww * 0.46, wh, side ? ww * 0.46 : 0.08, shut, sx, y, sz);
    }
  }
  function tpl(name, seed, fn) {
    const k = name + "#" + seed;
    if (!TPL[k]) {
      sbBegin();
      fn(mulberry32(seed * 7919 + 17));
      TPL[k] = sbEnd();
    }
    return TPL[k];
  }
  function houseT(seed) {
    return tpl("house", seed, (r) => {
      const w = 7.6 + r() * 2.2, d = 6.2 + r() * 1.6, two = r() < 0.42, wh = two ? 5.7 : 3;
      const wall = pick(WALLS, r), roof = pick(ROOFS, r), door = pick(DOORS, r), shut = r() < 0.6 ? pick(DOORS, r) : null;
      pFoot(w + 0.5, d + 0.5, 0.35);
      pBox(w, wh, d, wall, 0, 0.2, 0);
      pBox(w + 0.16, 0.22, d + 0.16, TRIMC, 0, 0.2, 0);
      const rh = (d / 2 + 0.5) * 0.62;
      pRoof(d, rh, w, roof, wall, 0, wh + 0.2, 0, Math.PI / 2, 0.5);
      pBox(0.8, 2.4, 0.8, BRICK, w * 0.28, wh + 0.2, -d * 0.12);
      pBox(1, 0.18, 1, STONE, w * 0.28, wh + 2.45, -d * 0.12);
      const dx = r() < 0.5 ? 0 : r() < 0.5 ? -w * 0.18 : w * 0.18;
      pBox(1.05, 2.15, 0.16, door, dx, 0.2, d / 2 + 0.05);
      pBox(1.7, 0.2, 1.4, TRIMC, dx, 2.65, d / 2 + 0.7);
      pBox(0.14, 2.45, 0.14, TRIMC, dx - 0.75, 0.2, d / 2 + 1.25);
      pBox(0.14, 2.45, 0.14, TRIMC, dx + 0.75, 0.2, d / 2 + 1.25);
      pBox(2, 0.2, 1.1, STONE, dx, 0, d / 2 + 0.7);
      for (let f = 0; f < (two ? 2 : 1); f++) {
        const y = 0.2 + f * 2.75 + 0.95;
        for (const sx of [-1, 1]) {
          const px = sx * w * 0.3;
          if (f === 0 && Math.abs(px - dx) < 1.5) continue;
          wallWin(w, d, 0, px, y, 1.05, 1.3, r, 0.55, shut, TRIMC);
        }
        if (two && f === 1) wallWin(w, d, 0, dx, y, 1.05, 1.3, r, 0.55, shut, TRIMC);
        wallWin(w, d, 1, 0, y, 1, 1.3, r, 0.5, null, TRIMC);
        wallWin(w, d, 3, 0, y, 1, 1.3, r, 0.5, null, TRIMC);
        wallWin(w, d, 2, -w * 0.22, y, 1, 1.3, r, 0.45, null, TRIMC);
        wallWin(w, d, 2, w * 0.22, y, 1, 1.3, r, 0.45, null, TRIMC);
      }
      let ex = 0;
      if (r() < 0.4) {
        pBox(3.4, 2.7, d * 0.85, wall, -w / 2 - 1.7, 0.2, -d * 0.07);
        pBox(3.9, 0.18, d * 0.85 + 0.4, roof, -w / 2 - 1.7, 2.9, -d * 0.07);
        pBox(2.6, 2.1, 0.1, TRIMC, -w / 2 - 1.7, 0.2, d * 0.35 + 0.05);
        for (let i = 0; i < 3; i++) pBox(2.6, 0.05, 0.12, STONE, -w / 2 - 1.7, 0.7 + i * 0.6, d * 0.35 + 0.06);
        pCirc(-w / 2 - 1.7, 0, 2.1, 3);
        ex = 3.4;
      }
      if (r() < 0.5) {
        const n = 12, x0 = -w / 2 - 1, step2 = (w + 2) / n;
        for (let i = 0; i <= n; i++) {
          const px = x0 + i * step2;
          if (Math.abs(px - dx) < 1.3) continue;
          pBox(0.11, 0.95, 0.11, TRIMC, px, 0, d / 2 + 3.2);
        }
        pBox(w + 2, 0.07, 0.07, TRIMC, 0, 0.35, d / 2 + 3.2);
        pBox(w + 2, 0.07, 0.07, TRIMC, 0, 0.7, d / 2 + 3.2);
      }
      const rr = d / 2 + 0.1;
      pCirc(-w / 3, 0, rr, wh + rh);
      pCirc(0, 0, rr, wh + rh);
      pCirc(w / 3, 0, rr, wh + rh);
      GS.SB.fx = w + ex;
      GS.SB.fz = d + 1.2;
    });
  }
  function barnT(seed) {
    return tpl("barn", seed, (r) => {
      const w = 12.5, d = 9.2, wh = 4.6, red = pick([K(10169634), K(9054752), K(11028270)], r), roof = pick([K(4869458), K(6961707)], r);
      pFoot(w + 0.4, d + 0.4, 0.3);
      pBox(w, wh, d, red, 0, 0.2, 0);
      pGambrel(w, d, 2.6, 4.2, roof, red, 0, wh + 0.2, 0, 0);
      pBox(4.2, 3.4, 0.14, TRIMC, 0, 0.2, d / 2 + 0.06);
      pBox(3.8, 3.1, 0.18, K(8003608), 0, 0.2, d / 2 + 0.07);
      pBox(0.12, 3.1, 0.22, TRIMC, 0, 0.2, d / 2 + 0.09);
      for (const s of [-1, 1]) {
        pBox(0.12, 3.6, 0.22, TRIMC, s * 1, 0.1, d / 2 + 0.1, 0, s * 0.74);
        pBox(0.12, 3.6, 0.22, TRIMC, s * 1, 0.1, d / 2 + 0.1, 0, -s * 0.74);
      }
      pBox(1.6, 1.3, 0.14, TRIMC, 0, wh + 0.5, d / 2 + 0.06);
      pBox(1.3, 1, 0.18, DARK, 0, wh + 0.65, d / 2 + 0.07);
      for (const x of [-3.6, 3.6]) pWin(0.9, 0.9, x, 2.2, d / 2 + 0.05, 0, r() < 0.4 ? 1 : 0, r());
      for (const x of [-3.5, 0, 3.5]) pWin(0.9, 0.9, x, 2.2, -d / 2 - 0.05, Math.PI, 0, 0.3);
      const sx = w / 2 + 2.6, sz = -d / 2 + 2.2;
      pCyl(1.95, 1.95, 10.5, 12, K(10463662), sx, 0, sz);
      pCone(2.15, 1.7, 12, K(5068122), sx, 10.5, sz);
      for (let i = 1; i < 7; i++) pCyl(2, 2, 0.12, 12, K(8226700), sx, i * 1.5, sz);
      pBox(0.5, 10.5, 0.08, K(8226700), sx - 0.4, 0.2, sz + 1.92, 0.2);
      pBox(4.4, 2.8, d * 0.7, K(8018492), -w / 2 - 2.2, 0.2, -d * 0.1);
      pBox(5, 0.16, d * 0.7 + 0.5, roof, -w / 2 - 2.2, 3, -d * 0.1);
      for (let i = 0; i < 3; i++) pCyl(0.7, 0.7, 1.2, 10, K(14137434), -w / 2 - 5 + i % 2 * 1.4, 0, d / 2 + 1.5 + (i >> 1) * 1.3, 0, 0, Math.PI / 2);
      pCirc(-w / 3.2, 0, d / 2, 7);
      pCirc(0, 0, d / 2, 7);
      pCirc(w / 3.2, 0, d / 2, 7);
      pCirc(sx, sz, 2, 12);
      pCirc(-w / 2 - 2.2, 0, 2.6, 3.2);
      GS.SB.fx = w + 11.5;
      GS.SB.fz = d + 3.2;
    });
  }
  function cabinT(seed, snowy) {
    return tpl("cabin" + (snowy ? "S" : ""), seed, (r) => {
      const w = 6.6 + r() * 1.4, d = 5.2 + r(), wh = 2.7, logs = [K(7227948), K(8016947), K(6439466), K(8675388)], dk = K(3811614);
      pFoot(w + 0.5, d + 0.5, 0.25);
      const n = 9, lh = wh / n;
      for (let i = 0; i < n; i++) {
        const c = logs[(i * 5 + seed) % 4], y = 0.25 + i * lh;
        pBox(w + 0.5, lh * 0.94, 0.42, c, 0, y, d / 2);
        pBox(w + 0.5, lh * 0.94, 0.42, c, 0, y, -d / 2);
        pBox(0.42, lh * 0.94, d - 0.4, c, w / 2, y, 0);
        pBox(0.42, lh * 0.94, d - 0.4, c, -w / 2, y, 0);
      }
      const rh = 2.5;
      pRoof(d, rh, w, dk, K(7227948), 0, wh + 0.28, 0, Math.PI / 2, 0.7);
      if (snowy) pRoof(d + 0.1, rh + 0.13, w + 0.1, K(15660023), K(15660023), 0, wh + 0.31, 0, Math.PI / 2, 0.74, 0.02, 1);
      pBox(0.9, 3.2, 0.9, K(8223346), w * 0.3, wh + 0, -d * 0.2);
      pBox(1.1, 0.16, 1.1, K(6117972), w * 0.3, wh + 3.2, -d * 0.2);
      pBox(1, 2, 0.18, dk, 0, 0.25, d / 2 + 0.22);
      wallWin(w, d, 0, -w * 0.3, 1, 1.1, 1, r, 0.8, null, dk);
      wallWin(w, d, 0, w * 0.28, 1, 1.1, 1, r, 0.7, null, dk);
      wallWin(w, d, 1, 0, 1, 1, 0.9, r, 0.6, null, dk);
      pBox(w * 0.6, 0.18, 1.6, K(6111526), 0, 0.15, d / 2 + 1);
      pBox(0.2, 2.5, 0.2, K(6111526), -w * 0.28, 0.2, d / 2 + 1.7);
      pBox(0.2, 2.5, 0.2, K(6111526), w * 0.28, 0.2, d / 2 + 1.7);
      pBox(w * 0.66, 0.16, 1.9, dk, 0, 2.7, d / 2 + 1);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) pCyl(0.17, 0.17, 1.6, 7, K(9071172), -w / 2 - 1.1, 0.2 + i * 0.32 + 0, -d * 0.2 + j * 0.34 + i * 0.17, 0, Math.PI / 2, 0);
      const rr = d / 2 + 0.1;
      pCirc(-w / 3, 0, rr, wh + rh);
      pCirc(0, 0, rr, wh + rh);
      pCirc(w / 3, 0, rr, wh + rh);
      GS.SB.fx = w + 2.2;
      GS.SB.fz = d + 2.6;
    });
  }
  function buildingT(seed, floors) {
    return tpl("bld" + floors, seed, (r) => {
      const w = 9 + r() * 4, d = 8 + r() * 3, fh = 3.1, g0 = 4.5, wh = g0 + (floors - 1) * fh, wall = pick(BLD_WALLS, r), band = K(15525590);
      const cellS = [4, 5, 7, 4, 2, 6][Math.floor(r() * 6) % 6];
      pFoot(w + 0.4, d + 0.4, 0.25);
      pBox(w, wh, d, wall, 0, 0.25, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(0.55, wh + 0.1, 0.55, band, sx * w / 2, 0.25, sz * d / 2);
      for (let f = 1; f < floors; f++) pBox(w + 0.28, 0.26, d + 0.28, band, 0, g0 + (f - 1) * fh + 0.12, 0);
      pBox(w + 0.5, 0.5, d + 0.5, band, 0, wh + 0.25, 0);
      pBox(w + 0.2, 0.55, 0.22, wall, 0, wh + 0.75, d / 2);
      pBox(w + 0.2, 0.55, 0.22, wall, 0, wh + 0.75, -d / 2);
      pBox(0.22, 0.55, d, wall, w / 2, wh + 0.75, 0);
      pBox(0.22, 0.55, d, wall, -w / 2, wh + 0.75, 0);
      const awn = pick([K(11876654), K(3039114), K(3111498), K(13146666)], r);
      pBox(w * 0.62, 2.35, 0.14, GLASSK, -w * 0.12, 0.45, d / 2 + 0.02);
      pWin(w * 0.58, 2.1, -w * 0.12, 0.55, d / 2 + 0.1, 0, 0.9, 0.2);
      pBox(1.2, 2.4, 0.14, pick(DOORS, r), w * 0.33, 0.25, d / 2 + 0.06);
      pSign(2.6, 1.3, cellS, -w * 0.12, 3.2, d / 2 + 0.16, 0);
      for (let i = 0; i < 6; i++) pBox(w * 0.74 / 6, 0.17, 1.52, i % 2 ? TRIMC : awn, -w * 0.12 - w * 0.37 + (i + 0.5) * w * 0.74 / 6, 2.95, d / 2 + 0.55);
      for (let f = 1; f < floors; f++) {
        const y = g0 + (f - 1) * fh + 0.7, nW = Math.max(2, Math.round(w / 3.3)), nD = Math.max(2, Math.round(d / 3.3));
        for (let i = 0; i < nW; i++) {
          const px = -w / 2 + (i + 0.5) * w / nW;
          wallWin(w, d, 0, px, y, 1.15, 1.6, r, 0.45, null, band);
          wallWin(w, d, 2, px, y, 1.15, 1.6, r, 0.4, null, band);
        }
        for (let i = 0; i < nD; i++) {
          const pz = -d / 2 + (i + 0.5) * d / nD;
          wallWin(w, d, 1, pz, y, 1.15, 1.6, r, 0.4, null, band);
          wallWin(w, d, 3, pz, y, 1.15, 1.6, r, 0.4, null, band);
        }
      }
      pBox(2.6, 2.4, 2.6, K(9276294), w * 0.2, wh + 0.5, -d * 0.15);
      if (r() < 0.55) {
        const tx = -w * 0.25, tz = d * 0.1;
        for (const [sx, sz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) pBox(0.12, 1.2, 0.12, DARK, tx + sx, wh + 0.5, tz + sz);
        pCyl(1.15, 1.15, 1.7, 10, K(9067066), tx, wh + 1.7, tz);
        pCone(1.3, 0.7, 10, K(4869458), tx, wh + 3.4, tz);
      }
      const rr = Math.min(w, d) / 2 + 0.2, top = wh + 1.2;
      pCirc(-w / 4, 0, rr, top);
      pCirc(w / 4, 0, rr, top);
      GS.SB.fx = w + 0.8;
      GS.SB.fz = d + 1.2;
    });
  }
  function churchT(seed) {
    return tpl("church", seed, (r) => {
      const w = 6.6, d = 13.5, wh = 5.4, wall = K(15130575), roof = K(4935511);
      pFoot(w + 0.6, d + 0.6, 0.3);
      pBox(w, wh, d, wall, 0, 0.2, 0);
      pRoof(w, 3.4, d, roof, wall, 0, wh + 0.2, 0, 0, 0.35);
      const tz = d / 2 + 0.6;
      pBox(4.6, 11.5, 4.6, wall, 0, 0.2, tz);
      pBox(4.9, 0.3, 4.9, STONE, 0, 11.7, tz);
      pBox(4.9, 0.3, 4.9, STONE, 0, 5.4, tz);
      for (const s of [-1, 1]) {
        pBox(0.12, 1.8, 1.1, DARK, s * 2.31, 8.6, tz);
        pBox(1.1, 1.8, 0.12, DARK, 0, 8.6, tz + s * 2.31);
      }
      pBox(1.7, 2.2, 0.14, K(5978660), 0, 0.2, tz + 2.33);
      pBox(2.1, 0.2, 0.9, STONE, 0, 0, tz + 2.7);
      pHip(4.5, 5.6, 4.5, roof, 0, 12, tz, 0, 0.25);
      pBox(0.14, 1.5, 0.14, K(13871418), 0, 17.6, tz);
      pBox(0.7, 0.14, 0.14, K(13871418), 0, 18.4, tz);
      pWin(0.9, 1, 0, 8.4, tz + 2.37, 0, 0.5, 0.2);
      for (const z of [-3.6, -0.2, 3.2]) for (const s of [-1, 1]) wallWin(w, d, s > 0 ? 1 : 3, z, 1.8, 0.95, 2.6, r, 0.85, null, K(13617076));
      pWin(1.1, 2.2, 0, 2.2, -d / 2 - 0.05, Math.PI, 0.9, 0.2);
      pCirc(0, -d / 4, w / 2 + 0.1, 8.6);
      pCirc(0, d / 5, w / 2 + 0.1, 8.6);
      pCirc(0, tz, 2.5, 18);
      GS.SB.fx = w + 1;
      GS.SB.fz = d + 5.5;
    });
  }
  function windmillT(seed) {
    return tpl("mill", seed, (r) => {
      const cream = K(15327692), roofC = K(5913899);
      pCyl(3.3, 3.3, 3.6, 8, STONE, 0, -3, 0);
      pCyl(3, 1.95, 9.2, 8, cream, 0, 0, 0);
      pCone(2.5, 2.5, 8, roofC, 0, 9.2, 0);
      pBox(1.1, 2.1, 0.2, K(4863013), 0, 0.2, 2.85);
      pWin(0.8, 1, 0, 4.4, 2.37, 0, 0.8, 0.3);
      pWin(0.7, 0.9, 1.45, 6.2, 1.9, 0.62, 0.5, 0.3);
      pBox(2.2, 0.16, 1.2, K(7031604), 0, 0, 3.2);
      pCirc(0, 0, 3.2, 11.8);
      GS.SB.fx = 7;
      GS.SB.fz = 8;
      GS.SB.slope = 2.2;
    });
  }
  function windmillBlades() {
    const k = "blades#0";
    if (TPL[k]) return TPL[k];
    sbBegin();
    const spar = K(7031604), sail = K(15260864), hub = K(3090982);
    pBox(0.5, 0.5, 0.7, hub, 0, -0.25, 0);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, cs = Math.cos(a), sn = Math.sin(a);
      part(new THREE.BoxGeometry(0.26, 7.6, 0.14), spar, -sn * 3.8, cs * 3.8, 0, 0, 1, 1, 1, 0, a);
      part(new THREE.BoxGeometry(1.5, 5.4, 0.06), sail, cs * 0.95 - sn * 4.3, sn * 0.95 + cs * 4.3, 0.1, 0, 1, 1, 1, 0, a);
      for (let j = 0; j < 5; j++) {
        const t = 1.9 + j * 1;
        part(new THREE.BoxGeometry(1.5, 0.08, 0.1), spar, cs * 0.95 - sn * t, sn * 0.95 + cs * t, 0.16, 0, 1, 1, 1, 0, a);
      }
    }
    GS.SB.fx = 8;
    GS.SB.fz = 1;
    TPL[k] = sbEnd();
    return TPL[k];
  }
  function stationT(seed) {
    return tpl("station", seed, (r) => {
      const white = K(15986920), red = K(12727851), blue = K(2910874), conc = K(8027775);
      pBox(28, 0.5, 21, conc, 0, -0.35, -1.5);
      pFoot(27.6, 20.6, -0.3, conc, 0, -1.5);
      for (const x of [-7.6, 7.6]) for (const z of [0.8, 7.4]) pBox(0.5, 5.2, 0.5, white, x, 0.15, z);
      pBox(17.4, 0.55, 8.6, white, 0, 5.35, 4.1);
      pBox(17.6, 0.3, 8.8, red, 0, 5.05, 4.1);
      pBox(17.6, 0.3, 8.8, red, 0, 5.9, 4.1);
      pLamp(17, 8.2, 0, 5.03, 4.1, 0, Math.PI / 2, 1);
      for (const x of [-4.6, 4.6]) {
        pBox(1.1, 0.24, 5.6, K(10132636), x, 0, 4.1);
        for (const z of [2.7, 5.5]) {
          pBox(0.6, 1.75, 0.5, z > 4 ? red : blue, x, 0.2, z);
          pBox(0.5, 0.45, 0.04, GLASSK, x, 1.2, z - 0.27);
          pBox(0.64, 0.14, 0.54, DARK, x, 1.95, z);
        }
      }
      pBox(10.4, 3.9, 5.6, white, -3.2, 0.2, -6.4);
      pBox(10.8, 0.5, 6, red, -3.2, 4.1, -6.4);
      pBox(7, 2.4, 0.12, GLASSK, -3.6, 0.4, -3.55);
      pWin(6.6, 2.1, -3.6, 0.5, -3.47, 0, 0.9, 0.2);
      pBox(1.1, 2.2, 0.12, blue, 0.4, 0.25, -3.55);
      pBox(5.2, 4.8, 6.4, K(13225166), 9.4, 0.2, -6.4);
      pBox(5.6, 0.4, 6.8, K(7106675), 9.4, 5, -6.4);
      pBox(3.6, 3.5, 0.16, K(9080722), 9.4, 0.25, -3.12);
      for (let i = 0; i < 6; i++) pBox(3.6, 0.05, 0.18, K(7106675), 9.4, 0.6 + i * 0.55, -3.1);
      pBox(0.5, 9, 0.5, K(14277078), 12.4, 0, 6.8);
      pBox(3, 2.7, 0.4, white, 12.4, 8.6, 6.8);
      pBox(3.2, 0.3, 0.5, red, 12.4, 11.3, 6.8);
      pSign(2.8, 1.35, 1, 12.4, 9.9, 7.02, 0);
      pSign(2.8, 1.35, 2, 12.4, 8.65, 7.02, 0);
      pSign(2.8, 1.35, 1, 12.4, 9.9, 6.58, Math.PI);
      pSign(2.8, 1.35, 2, 12.4, 8.65, 6.58, Math.PI);
      for (let i = 0; i < 4; i++) pCyl(0.5, 0.5, 0.3, 12, DARK, 12.2, i * 0.3 - 0.35 + 0.35, -2.2 + i % 2 * 0.1, 0, Math.PI / 2, 0);
      for (let i = 0; i < 3; i++) pCyl(0.3, 0.3, 0.9, 8, i === 1 ? red : blue, -9 + i * 0.7, 0, -3);
      GS.SB.svc.push({ x: 0, z: 4.1, r: 5.2, type: "repair" });
      for (const x of [-7.6, 7.6]) for (const z of [0.8, 7.4]) pCirc(x, z, 0.55, 5.9);
      for (const x of [-4.6, 4.6]) for (const z of [2.7, 5.5]) pCirc(x, z, 0.9, 2.2);
      pCirc(-6.4, -6.4, 3, 4.6);
      pCirc(-3.2, -6.4, 3, 4.6);
      pCirc(0, -6.4, 3, 4.6);
      pCirc(9.4, -6.4, 3.4, 5.4);
      pCirc(12.4, 6.8, 0.6, 11.5);
      GS.SB.fx = 28;
      GS.SB.fz = 21;
      GS.SB.slope = 2;
    });
  }
  function billboardT(cell) {
    return tpl("bill", cell, (r) => {
      const steel = K(9146257);
      pBox(0.42, 12.4, 0.42, steel, -4.6, -3, 0);
      pBox(0.42, 12.4, 0.42, steel, 4.6, -3, 0);
      pBox(12.8, 5.5, 0.4, K(2961459), 0, 6, 0);
      pBox(13.1, 0.4, 1.1, steel, 0, 5.6, 0.25);
      pSign(12.2, 4.9, cell, 0, 6.3, 0.22, 0);
      for (const x of [-4, 0, 4]) {
        pBox(0.12, 0.7, 0.12, steel, x, 11.5, 0.45, 0, -0.5);
        pBox(0.5, 0.18, 0.4, K(3159094), x, 12.1, 0.6);
      }
      pCirc(-4.6, 0, 0.7, 9.4);
      pCirc(4.6, 0, 0.7, 9.4);
      pCirc(0, 0, 0.5, 11.8, 5.4, 6.4, true);
      GS.SB.fx = 13.4;
      GS.SB.fz = 2;
      GS.SB.slope = 3.2;
    });
  }
  var K, structMat, winU, winMat, signTex, signMat, SIGN_CELLS, SIGN_COLS, SIGN_ROWS, _m4, _q, _e, _v3, _s3, _zA, _dv, WALLS, ROOFS, DOORS, BRICK, STONE, TRIMC, DARK, WOOD, GLASSK, pick, TPL, BLD_WALLS, MILL_HUB;
  var init_world_3 = __esm({
    "games/goofy/world/world-3.js"() {
      init_shared();
      init_world_1();
      K = (h3) => {
        const c = new THREE.Color(h3);
        return [Math.pow(c.r, 2.2), Math.pow(c.g, 2.2), Math.pow(c.b, 2.2)];
      };
      structMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0, shininess: 1 });
      winU = { uWinDark: { value: new THREE.Color() }, uWinWarm: { value: new THREE.Color() }, uWinCool: { value: new THREE.Color() }, uWinLamp: { value: new THREE.Color() } };
      winMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      winMat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, winU);
        sh.fragmentShader = "uniform vec3 uWinDark; uniform vec3 uWinWarm; uniform vec3 uWinCool; uniform vec3 uWinLamp;\n" + sh.fragmentShader.replace(
          "#include <color_fragment>",
          // vColor.r = allumée (0..1), vColor.g = teinte : < 0,78 jaune chaud, < 1,2 blanc bleuté (télé), < 2,5 vert (sorcière), au-delà : plafonnier / lampe, clair même le jour
          "float lt = clamp(vColor.r, 0.0, 1.0);\n    vec3 lc = vColor.g > 1.2 ? vec3(0.25, 1.0, 0.4) * uWinWarm.g : (vColor.g > 0.78 ? uWinCool : uWinWarm);\n    diffuseColor.rgb = vColor.g > 2.5 ? uWinLamp * (0.55 + 0.45 * lt) : mix(uWinDark, lc, lt);"
        );
      };
      signTex = new THREE.CanvasTexture(document.createElement("canvas"));
      signTex.encoding = THREE.sRGBEncoding;
      signMat = new THREE.MeshBasicMaterial({ map: signTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      GS.updateWindows = updateWindows;
      updateWindows(1);
      SIGN_CELLS = [
        ["ROUTE INFINIE", "toujours tout droit", "#2c2f31", "#f2f0e4", "#e9b82e"],
        ["STATION-SERVICE", "24 h / 24", "#b6342b", "#ffffff", "#ffffff"],
        ["GARAGE", "r\xE9parations \xB7 t\xF4lerie", "#245a93", "#ffffff", "#f2c744"],
        ["PROCHAIN VILLAGE", "3 km", "#1f6b4a", "#ffffff", "#ffffff"],
        ["BOULANGERIE", "pain \xB7 croissants \xB7 tartes", "#efe2c4", "#5a3418", "#a86a2e"],
        ["H\xD4TEL DU REPOS", "chambres \xB7 calme absolu", "#16233f", "#f3e3a1", "#f3c04a"],
        ["FERME DU COIN", "lait \xB7 \u0153ufs \xB7 fromage", "#e8e2d0", "#a52b22", "#a52b22"],
        ["RESTAURANT", "ouvert tard", "#3a2a22", "#f4efe6", "#e9a23a"],
        ["P\xCACHE \xB7 APP\xC2TS", "sur la droite", "#2e6c80", "#ffffff", "#ffe08a"],
        ["ATTENTION", "animaux sur la route", "#f2c744", "#1b1b1b", "#1b1b1b"],
        ["LA VACHE QUI RIT JAUNE", "\xE0 100 $ pi\xE8ce", "#d9d6c9", "#1f2a2e", "#c5382d"],
        ["PROCHAINE STATION", "quelque part", "#2c2f31", "#f2f0e4", "#e9b82e"],
        ["SALOON", "bi\xE8re \xB7 whisky \xB7 poker", "#4a2f1d", "#f0dcae", "#c98a3a"],
        ["SHERIFF", "ici on ne court pas", "#5a4a36", "#efe3c3", "#b08a46"],
        ["BANQUE", "ferm\xE9e depuis 1887", "#3b3a36", "#d9cfae", "#b09a52"],
        ["GRAND H\xD4TEL", "chambre avec vue sur rien", "#5d3a2a", "#f1dfb8", "#c9a24a"]
      ];
      SIGN_COLS = 4;
      SIGN_ROWS = 4;
      drawSigns();
      if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('46px "RI Num"'), document.fonts.load('600 20px "RI Txt"')]).then(drawSigns, () => {
      });
      GS.SB = null;
      _m4 = new THREE.Matrix4();
      _q = new THREE.Quaternion();
      _e = new THREE.Euler();
      _v3 = new THREE.Vector3();
      _s3 = new THREE.Vector3();
      _zA = new THREE.Vector3(0, 0, 1);
      _dv = new THREE.Vector3();
      WALLS = [15524815, 14996136, 13226692, 14206644, 12044241, 15325641, 14530954].map(K);
      ROOFS = [9059116, 6113858, 3622223, 8007466, 5135174, 7166546].map(K);
      DOORS = [2969466, 8007466, 3103293, 4863013, 13081146].map(K);
      BRICK = K(9650991);
      STONE = K(9210500);
      TRIMC = K(15986659);
      DARK = K(2763822);
      WOOD = K(7031344);
      GLASSK = K(2832966);
      pick = (a, r) => a[Math.floor(r() * a.length) % a.length];
      TPL = {};
      BLD_WALLS = [10112826, 13213795, 9676170, 7307671, 14735299, 11119011, 12088922].map(K);
      MILL_HUB = [0, 8.3, 2.55];
    }
  });

  // games/goofy/world/world-4.js
  function iglooT(seed) {
    return tpl("igloo", seed, (r) => {
      const R2 = 2.8, rings = 7, A = K(16251644), B2 = K(14805746);
      for (let i = 0; i < rings; i++) {
        const a0 = i / rings * Math.PI / 2, a1 = (i + 1) / rings * Math.PI / 2;
        const r0 = R2 * Math.cos(a0), r1 = Math.max(0.12, R2 * Math.cos(a1)), y0 = R2 * Math.sin(a0), y1 = R2 * Math.sin(a1);
        part(new THREE.CylinderGeometry(r1, r0, y1 - y0, 14, 1, i < rings - 1), i % 2 ? B2 : A, 0, (y0 + y1) / 2, 0, i % 2 * Math.PI / 14);
      }
      pCyl(R2, R2, 3, 14, A, 0, -3, 0);
      pCyl(1, 1, 2.8, 10, A, 0, 0.85 - 1.4, R2 + 0.3, 0, Math.PI / 2, 0);
      pBox(1.3, 1.05, 0.06, DARK, 0, 0, R2 + 1.72);
      pCirc(0, 0, R2 + 0.2, R2);
      pCirc(0, R2 + 0.6, 1.3, 1.9);
      GS.SB.fx = 6.4;
      GS.SB.fz = 8.2;
      GS.SB.slope = 1.6;
    });
  }
  function snowmanT(seed) {
    return tpl("snowman", seed, (r) => {
      const W2 = K(16120316), O = K(15037980), C2 = K(1776413), RED2 = K(11740715), BR = K(6111526);
      pCyl(1, 1, 2, 10, W2, 0, -2, 0);
      pSph(0.95, W2, 0, 0.85, 0, 1, 0.92, 1, 14);
      pSph(0.7, W2, 0, 2.05, 0, 1, 0.95, 1, 12);
      pSph(0.5, W2, 0, 3, 0, 1, 1, 1, 12);
      part(new THREE.ConeGeometry(0.075, 0.5, 6), O, 0, 3, 0.62, 0, 1, 1, 1, Math.PI / 2);
      for (const s of [-1, 1]) pSph(0.065, C2, s * 0.17, 3.1, 0.45, 1, 1, 1, 6);
      for (let i = 0; i < 3; i++) {
        const y = 1.78 + i * 0.28, z = Math.sqrt(0.7 * 0.7 - (y - 2.05) * (y - 2.05)) * 0.97;
        pSph(0.07, C2, 0, y, z, 1, 1, 1, 6);
      }
      pCyl(0.34, 0.34, 0.5, 10, C2, 0, 3.4, 0);
      pCyl(0.56, 0.56, 0.06, 12, C2, 0, 3.38, 0);
      pCyl(0.52, 0.52, 0.17, 12, RED2, 0, 2.5, 0);
      pBox(0.17, 0.55, 0.06, RED2, 0.3, 2, 0.46);
      pBox(0.06, 1.05, 0.06, BR, 1, 1.7, 0, 0, -1);
      pBox(0.06, 1.05, 0.06, BR, -1, 1.7, 0, 0, 1);
      pCirc(0, 0, 1, 3.7);
      GS.SB.fx = 2.4;
      GS.SB.fz = 2.4;
      GS.SB.slope = 1.5;
    });
  }
  function adobeT(seed) {
    return tpl("adobe", seed, (r) => {
      const w = 8 + r() * 2, d = 6.4 + r() * 1.4, h3 = 3.2, sand = pick([K(14268042), K(13609338), K(14730392), K(13213552)], r), lt = sand.map((v) => v * 1.1);
      const turq = K(3116938), wood = K(5978660), chile = K(11740702);
      pFoot(w + 0.4, d + 0.4, 0.2, sand);
      pBox(w, h3, d, sand, 0, 0, 0);
      pBox(w + 0.3, 0.3, d + 0.3, lt, 0, h3, 0);
      pBox(w * 0.5, 2.3, d * 0.62, sand, -w * 0.2, h3 + 0.3, -d * 0.1);
      pBox(w * 0.5 + 0.3, 0.28, d * 0.62 + 0.3, lt, -w * 0.2, h3 + 2.6, -d * 0.1);
      for (let i = -3; i <= 3; i++) pCyl(0.11, 0.11, 0.9, 6, wood, i * w * 0.13, h3 - 0.95, d / 2 + 0.2, 0, Math.PI / 2, 0);
      pBox(1.1, 2.1, 0.14, turq, w * 0.18, 0, d / 2 + 0.05);
      for (let i = 0; i < 5; i++) pBox(0.1, 0.36, 0.08, chile, w * 0.18 - 0.9, 2.1 - i * 0.04, d / 2 + 0.12 + i * 0);
      wallWin(w, d, 0, -w * 0.25, 1, 0.95, 1, r, 0.6, turq, null);
      wallWin(w, d, 0, w * 0.34, 1, 0.8, 0.9, r, 0.5, null, null);
      wallWin(w, d, 1, 0, 1, 0.9, 1, r, 0.5, turq, null);
      wallWin(w, d, 3, 0, 1, 0.9, 1, r, 0.4, null, null);
      pCyl(0.4, 0.3, 0.7, 8, K(11888187), w / 2 - 0.6, 0, d / 2 + 0.9);
      for (const dz of [-1.5, -0.7]) pBox(0.08, 3.5, 0.08, wood, w / 2 + 0.1, 0, dz);
      for (let i = 0; i < 7; i++) pBox(0.07, 0.06, 0.8, wood, w / 2 + 0.1, 0.45 + i * 0.45, -1.1);
      const rr = d / 2 + 0.1;
      pCirc(-w / 3, 0, rr, h3 + 0.3);
      pCirc(0, 0, rr, h3 + 0.3);
      pCirc(w / 3, 0, rr, h3 + 0.3);
      GS.SB.fx = w + 0.8;
      GS.SB.fz = d + 1.8;
    });
  }
  function westernT(seed, cell) {
    return tpl("west" + cell, seed, (r) => {
      const w = 8.4 + r() * 2, d = 9, wh = 4.3, ff = 2.9, wood = pick([K(9136714), K(8150336), K(10123862), K(7295544)], r), dk = K(4863268), plank = K(10520162);
      pFoot(w + 0.3, d + 0.3, 0.2, K(7301728));
      pBox(w, wh, d, wood, 0, 0, 0);
      pBox(w + 0.15, wh + ff, 0.35, wood, 0, 0, d / 2 + 0.1);
      pBox(w + 0.5, 0.25, 0.55, dk, 0, wh + ff, d / 2 + 0.1);
      pBox(w + 0.2, 0.2, d + 0.3, dk, 0, wh, -0.1);
      pBox(w + 0.6, 0.3, 3, plank, 0, 0, d / 2 + 1.7);
      for (const s of [-1, 1]) pBox(0.22, 3.4, 0.22, dk, s * (w / 2 + 0.2), 0.3, d / 2 + 3);
      pBox(w + 0.8, 0.16, 3.2, dk, 0, 3.6, d / 2 + 1.7);
      pSign(w * 0.6, w * 0.3, cell, 0, wh - 0.1, d / 2 + 0.3, 0);
      const lit = cell === 12 ? 1 : cell === 13 ? 0.9 : cell === 15 ? 0.5 : 0;
      for (const s of [-1, 1]) {
        pBox(1.5, 1.7, 0.08, dk, s * w * 0.3, 1, d / 2 + 0.28);
        pWin(1.3, 1.5, s * w * 0.3, 1.1, d / 2 + 0.33, 0, lit, 0.2 + r() * 0.3);
      }
      for (const s of [-1, 1]) pBox(0.55, 1.15, 0.07, wood, s * 0.3, 0.9, d / 2 + 0.3);
      pBox(w * 0.6, 0.1, 0.1, dk, 0, 0.9, d / 2 + 3.9);
      pBox(0.12, 0.9, 0.12, dk, -w * 0.3, 0, d / 2 + 3.9);
      pBox(0.12, 0.9, 0.12, dk, w * 0.3, 0, d / 2 + 3.9);
      pCyl(0.4, 0.4, 0.9, 8, K(7162410), w / 2 + 0.2, 0.3, d / 2 + 2.4);
      for (const s of [-1, 1]) wallWin(w, d, s > 0 ? 1 : 3, 0, 1.4, 1, 1.2, r, lit * 0.4, null, dk);
      const rr = d / 2 + 1.2;
      for (const x of [-w / 3, 0, w / 3]) pCirc(x, 1.2, rr, wh + ff + 0.3);
      GS.SB.fx = w + 1;
      GS.SB.fz = d + 5;
    });
  }
  function waterTowerT(seed) {
    return tpl("wtower", seed, (r) => {
      const wood = K(7032115), iron = K(4013890), roofC = K(5917242);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(0.32, 12, 0.32, wood, sx * 1.6, -3, sz * 1.6);
      for (const [a, b, ry] of [[0, 1.6, 0], [0, -1.6, 0]]) {
        pBox(3.4, 0.18, 0.18, wood, a, 3, b, ry);
        pBox(3.4, 0.18, 0.18, wood, a, 6, b, ry);
      }
      for (const s of [-1, 1]) {
        pBox(0.18, 0.18, 3.4, wood, s * 1.6, 3, 0);
        pBox(0.18, 0.18, 3.4, wood, s * 1.6, 6, 0);
      }
      for (const s of [-1, 1]) {
        pBox(0.12, 4, 0.12, iron, 0, 2.6, s * 1.6, 0, s * 0.52);
        pBox(0.12, 4, 0.12, iron, s * 1.6, 2.6, 0, 0, 0);
      }
      pBox(4.6, 0.3, 4.6, wood, 0, 8.8, 0);
      pCyl(2, 2, 3.6, 14, wood, 0, 9.1, 0);
      for (let i = 0; i < 4; i++) pCyl(2.06, 2.06, 0.14, 14, iron, 0, 9.4 + i * 0.9, 0);
      pCone(2.35, 1.5, 14, roofC, 0, 12.7, 0);
      pBox(0.1, 9, 0.1, iron, 2.15, 0, 0);
      pBox(0.1, 9, 0.1, iron, 2.5, 0, 0);
      for (let i = 0; i < 12; i++) pBox(0.38, 0.06, 0.06, iron, 2.33, 0.5 + i * 0.72, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) pCirc(sx * 1.6, sz * 1.6, 0.5, 9);
      pCirc(0, 0, 0.01, 14.2, 8.7, 2.5, true);
      GS.SB.fx = 5.4;
      GS.SB.fz = 5.4;
      GS.SB.slope = 2.4;
    });
  }
  function pyramidT(seed, mossy) {
    return tpl("pyr" + (mossy ? "M" : "D"), seed, (r) => {
      const tiers = mossy ? 5 : 6, w0 = mossy ? 25 : 34, hT = mossy ? 2.8 : 3, shr = mossy ? 0.17 : 0.145;
      const cols = mossy ? [K(7766127), K(6844767), K(8686714)] : [K(14204036), K(13480057), K(14730640)];
      const lip = mossy ? K(5601854) : K(15324064), dark = mossy ? K(1909276) : K(2760984);
      pBox(w0 + 1.2, 3, w0 + 1.2, cols[0], 0, -3, 0);
      for (let i = 0; i < tiers; i++) {
        const w = w0 * (1 - i * shr), y = i * hT, top = (i + 1) * hT;
        pBox(w, hT, w, cols[i % 3], 0, y, 0);
        pBox(w + 0.14, 0.22, w + 0.14, lip, 0, top - 0.22, 0);
        pBox(5.2, hT, 0.7, cols[(i + 1) % 3], 0, y, w / 2 + 0.25);
        for (let k = 1; k <= 3; k++) pBox(5, 0.1, 0.36, lip, 0, y + k * hT / 3 - 0.1, w / 2 + 0.52);
        if (mossy) for (let m = 0; m < 9; m++) {
          const f = Math.floor(r() * 4), a = (r() - 0.5) * (w - 3), b = y + 0.4 + r() * (hT - 1), sw = 1.2 + r() * 2.2, sh = 0.7 + r() * 1.1;
          const g = r() < 0.5 ? K(5077562) : K(3891504);
          if (f === 0) pBox(sw, sh, 0.08, g, a, b, w / 2 + 0.05);
          else if (f === 1) pBox(sw, sh, 0.08, g, a, b, -w / 2 - 0.05);
          else if (f === 2) pBox(0.08, sh, sw, g, w / 2 + 0.05, b, a);
          else pBox(0.08, sh, sw, g, -w / 2 - 0.05, b, a);
        }
        pCirc(0, 0, w * 0.49, top);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) pCirc(sx * w * 0.3, sz * w * 0.3, w * 0.22, top);
      }
      const topY = tiers * hT;
      pBox(5.2, 3.2, 4.6, cols[0], 0, topY, -1.6);
      pBox(1.6, 2.3, 0.1, dark, 0, topY, 0.73);
      pBox(6, 0.4, 5.4, lip, 0, topY + 3.2, -1.6);
      pBox(1.8, 0.5, 1.4, cols[1], 0, topY, 2.8);
      pCirc(0, -1.6, 3.2, topY + 3.6);
      GS.SB.pk = [{ x: 0, y: topY + 0.5, z: 2.8, kind: "chest" }];
      GS.SB.fx = w0 + 4;
      GS.SB.fz = w0 + 4;
      GS.SB.slope = 3.4;
    });
  }
  function witchT(seed) {
    return tpl("witch", seed, (r) => {
      const wood = K(4864554), wall = K(5988420), roofC = K(3877695), dk = K(2366230);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) pCyl(0.3, 0.24, 6, 7, wood, sx * 2, -3.4, sz * 1.8, 0, sz * 0.05, sx * 0.05);
      pBox(5.4, 0.3, 4.9, wood, 0, 2.5, 0);
      pBox(3.9, 2.5, 3.5, wall, 0, 2.8, 0);
      pRoof(3.5, 2.6, 3.9, roofC, wall, 0, 5.3, 0, Math.PI / 2, 0.6);
      pCone(0.5, 1.7, 7, roofC, 0.9, 7.2, -0.7);
      pBox(1, 1.9, 0.12, dk, -0.7, 2.8, 1.78);
      for (const [px, pz, ry] of [[1.2, 1.78, 0], [1.96, -0.3, Math.PI / 2]]) pWin(0.8, 0.9, px, 3.5, pz + (ry ? 0 : 0), ry, 1, 1.5);
      for (let i = 0; i < 6; i++) pBox(0.95, 0.1, 0.42, wood, 1.2, 0.4 + i * 0.42, 4.55 - i * 0.4);
      for (const dx of [-0.5, 0.5]) pSeg(1.2 + dx, 0.4, 4.9, 1.2 + dx, 2.55, 2.5, 0.08, wood);
      pCyl(0.5, 0.36, 0.55, 9, dk, 2, 2.8, 1.5);
      pCyl(0.4, 0.4, 0.05, 9, K(4171850), 2, 3.35, 1.5);
      for (const [mx, mz] of [[-1.7, 2.1], [-1.4, 2.3], [-2, 2.4]]) {
        pCyl(0.05, 0.05, 0.3, 5, K(15262672), mx, 2.8, mz);
        pSph(0.17, K(11740715), mx, 3.12, mz, 1, 0.6, 1, 7);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) pCirc(sx * 2, sz * 1.8, 0.5, 3);
      pCirc(0, 0, 2.5, 7, 2.4, 2.8, true);
      GS.SB.fx = 5.8;
      GS.SB.fz = 6.2;
      GS.SB.slope = 3.4;
    });
  }
  function hutT(seed) {
    return tpl("hut", seed, (r) => {
      const mud = pick([K(13213812), K(12555624), K(13806720)], r), thatch = pick([K(12163916), K(11045442), K(12887642)], r);
      pCyl(2.3, 2.3, 3.4, 12, mud, 0, -2.6, 0);
      pCyl(2.2, 2.2, 2.3, 12, mud, 0, 0, 0);
      pCone(3.3, 1.6, 12, thatch, 0, 2.3, 0);
      pCone(2.6, 1.7, 12, K(13480548), 0, 3.35, 0);
      pBox(0.95, 1.7, 0.15, K(2892058), 0, 0, 2.17);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + 0.2;
        if (Math.abs(a - Math.PI / 2) < 0.5) continue;
        pBox(0.1, 0.9, 0.1, K(7031604), Math.cos(a) * 5, 0, Math.sin(a) * 5);
      }
      pCirc(0, 0, 2.5, 5);
      GS.SB.fx = 6.2;
      GS.SB.fz = 6.2;
      GS.SB.slope = 1.8;
    });
  }
  function getTpl(kind, s) {
    switch (kind) {
      case "house":
        return houseT(s % 6);
      case "adobe":
        return adobeT(s % 4);
      case "barn":
        return barnT(s % 3);
      case "cabin":
        return cabinT(s % 4, false);
      case "cabinS":
        return cabinT(s % 4, true);
      case "bld":
        return buildingT(s % 4, 2 + (s >> 2) % 3);
      case "church":
        return churchT(0);
      case "mill":
        return windmillT(s % 2);
      case "station":
        return stationT(0);
      case "bill":
        return billboardT(s % 12);
      case "igloo":
        return iglooT(0);
      case "snowman":
        return snowmanT(0);
      case "west":
        return westernT(s % 3, 12 + (s >> 2) % 4);
      case "wtower":
        return waterTowerT(0);
      case "pyr":
        return pyramidT(0, false);
      case "temple":
        return pyramidT(0, true);
      case "witch":
        return witchT(0);
      case "hut":
        return hutT(s % 3);
    }
    return houseT(0);
  }
  function trySite(out, kind, seed, x, z, ry) {
    const T2 = getTpl(kind, seed), rr = T2.rad;
    if (inCityZone(x, z) || inCityZone(x + rr + 6, z) || inCityZone(x - rr - 6, z) || inCityZone(x, z + rr + 6) || inCityZone(x, z - rr - 6)) return false;
    for (const s of out) if (Math.hypot(s.x - x, s.z - z) < s.T.rad + rr + 1) return false;
    const c = Math.cos(ry), sn = Math.sin(ry), hx = T2.fx * 0.4, hz = T2.fz * 0.4;
    let hmax = -1e9, hmin = 1e9;
    for (let q = 0; q < 5; q++) {
      const u = q === 0 ? 0 : q & 1 ? -hx : hx, v = q === 0 ? 0 : q & 2 ? -hz : hz;
      const h3 = surfaceAt(x + u * c + v * sn, z - u * sn + v * c);
      if (h3 > hmax) hmax = h3;
      if (h3 < hmin) hmin = h3;
    }
    if (hmin < -4.5 || hmax - hmin > T2.slope) return false;
    out.push({ kind, seed, x, z, ry, T: T2, y: hmax, ri: rr + 0.5, ro: rr + 4 });
    return true;
  }
  function genSites(cx, cz) {
    const key = cx + "," + cz, hit = SITES.get(key);
    if (hit) return hit;
    const out = [], x0 = cx * CH, z0 = cz * CH, xc = x0 + CH / 2, zc = z0 + CH / 2;
    SITES.set(key, out);
    const rs = mulberry32((h2(cx * 7 + 3, cz * 13 + 5) * 4294967296 ^ 625341585) >>> 0);
    const k = Math.round(xc / ROAD_SP);
    if (Math.abs(roadX(zc, k) - xc) < CH / 2 + 2 * 60) roadside(out, rs, x0, z0, k, cx, cz);
    offroad(out, rs, x0, z0);
    return out;
  }
  function roadside(out, rs, x0, z0, k, cx, cz) {
    const N = 5, step2 = (CH - 32) / N, churchHere = h2(cx * 3 + 77, cz * 5 + 99) < 0.22, stHere = h2(cx * 11 + 5, cz * 7 + 2) < 0.055;
    for (let i = 0; i < N; i++) {
      for (const side of [1, -1]) {
        const a = rs(), b = rs(), c = rs(), e = rs();
        const zs = z0 + 16 + (i + 0.2 + 0.6 * b) * step2;
        const wd = roadWd(zs, k), nn = 1 / Math.sqrt(1 + wd * wd), rx = roadX(zs, k);
        if (rx < x0 || rx >= x0 + CH) continue;
        biomeAt(rx + side * 40 * nn, zs - side * wd * 40 * nn);
        const bi = dominantBiome(), vil = vn(zs * 12e-4 + k * 31.7, 11.1), village = vil > 0.6;
        let kind = null;
        const seed = Math.floor(e * 1e3);
        switch (bi) {
          case B_PLAINS:
          case B_FOREST:
          case B_BIRCH:
            if (village) {
              if (churchHere && i === 2 && side === 1) kind = "church";
              else kind = a < 0.5 ? "house" : a < 0.68 ? "bld" : a < 0.76 ? "barn" : a < 0.8 ? "bill" : null;
            } else kind = a < 0.05 ? "house" : a < 0.075 ? "barn" : a < 0.085 ? "mill" : a < 0.095 ? "bill" : null;
            break;
          case B_TAIGA:
            kind = a < 0.12 ? "cabinS" : a < 0.14 ? "snowman" : village && a < 0.3 ? "house" : null;
            break;
          case B_TUNDRA:
            kind = a < 0.06 ? "igloo" : a < 0.12 ? "cabinS" : a < 0.145 ? "snowman" : null;
            break;
          case B_SAVANNA:
            kind = village ? a < 0.55 ? "hut" : a < 0.7 ? "adobe" : null : a < 0.04 ? "hut" : a < 0.05 ? "bill" : null;
            break;
          case B_JUNGLE:
            kind = village ? a < 0.4 ? "hut" : null : a < 0.025 ? "hut" : null;
            break;
          case B_DESERT:
            kind = village ? a < 0.6 ? "adobe" : a < 0.65 ? "bill" : null : a < 0.03 ? "adobe" : a < 0.05 ? "bill" : null;
            break;
          case B_BADLANDS:
            kind = village ? a < 0.62 ? "west" : a < 0.7 ? "wtower" : null : a < 0.03 ? "west" : a < 0.045 ? "wtower" : null;
            break;
          case B_SWAMP:
            kind = a < 0.04 ? "witch" : a < 0.1 ? "cabin" : null;
            break;
        }
        if (stHere && i === 2 && side === 1 && bi !== B_TUNDRA && bi !== B_SWAMP) kind = "station";
        if (!kind) continue;
        const T2 = getTpl(kind, seed);
        const off = 15.5 + (kind === "station" ? 11 : T2.fz / 2) + c * 6;
        const sx = rx + side * nn * off, sz = zs - side * wd * nn * off;
        let ry = Math.atan2(-side, side * wd) + (c - 0.5) * 0.16;
        if (kind === "bill") ry += side * 0.93;
        trySite(out, kind, seed, sx, sz, ry);
      }
    }
  }
  function offroad(out, rs, x0, z0) {
    const a = rs(), bx = rs(), bz = rs(), c = rs(), e = rs();
    const x = x0 + 30 + bx * (CH - 60), z = z0 + 30 + bz * (CH - 60);
    if (Math.abs(roadOffset(x, z)) < 60) return;
    biomeAt(x, z);
    const bi = dominantBiome(), seed = Math.floor(e * 1e3);
    let kind = null;
    switch (bi) {
      case B_PLAINS:
        kind = a < 0.04 ? "barn" : a < 0.065 ? "mill" : a < 0.085 ? "house" : null;
        break;
      case B_FOREST:
      case B_BIRCH:
        kind = a < 0.045 ? "cabin" : a < 0.06 ? "house" : null;
        break;
      case B_TAIGA:
        kind = a < 0.06 ? "cabinS" : a < 0.075 ? "snowman" : null;
        break;
      case B_TUNDRA:
        kind = a < 0.045 ? "igloo" : a < 0.06 ? "snowman" : null;
        break;
      case B_DESERT:
        kind = a < 0.015 ? "pyr" : a < 0.04 ? "adobe" : null;
        break;
      case B_BADLANDS:
        kind = a < 0.03 ? "west" : a < 0.045 ? "wtower" : null;
        break;
      case B_JUNGLE:
        kind = a < 0.02 ? "temple" : a < 0.045 ? "hut" : null;
        break;
      case B_SWAMP:
        kind = a < 0.05 ? "witch" : null;
        break;
      case B_SAVANNA:
        kind = a < 0.05 ? "hut" : a < 0.065 ? "adobe" : null;
        break;
    }
    if (!kind) return;
    trySite(out, kind, seed, x, z, c * Math.PI * 2);
  }
  function chunkBlockers(cx, cz) {
    const list2 = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const s of genSites(cx + dx, cz + dz)) list2.push(s);
    return list2;
  }
  function bakeGeo(list2, g, lx, y, lz, c, s, jit) {
    if (!g) return;
    const P2 = g.attributes.position.array, N = g.attributes.normal.array, n = P2.length;
    const op = new Float32Array(n), on = new Float32Array(n);
    for (let i = 0; i < n; i += 3) {
      op[i] = lx + P2[i] * c + P2[i + 2] * s;
      op[i + 1] = y + P2[i + 1];
      op[i + 2] = lz - P2[i] * s + P2[i + 2] * c;
      on[i] = N[i] * c + N[i + 2] * s;
      on[i + 1] = N[i + 1];
      on[i + 2] = -N[i] * s + N[i + 2] * c;
    }
    let oc = null;
    if (g.attributes.color) {
      const C2 = g.attributes.color.array;
      if (jit === 1) oc = C2;
      else {
        oc = new Float32Array(C2.length);
        for (let i = 0; i < C2.length; i++) oc[i] = C2[i] * jit;
      }
    }
    list2.push({ p: op, n: on, c: oc, u: g.attributes.uv ? g.attributes.uv.array : null });
  }
  function mergeBaked(list2) {
    let total = 0, hasC = false, hasU = false;
    for (const e of list2) {
      total += e.p.length;
      if (e.c) hasC = true;
      if (e.u) hasU = true;
    }
    const pos = new Float32Array(total), nor = new Float32Array(total), col = hasC ? new Float32Array(total) : null, uv = hasU ? new Float32Array(total / 3 * 2) : null;
    let o = 0, u = 0;
    for (const e of list2) {
      pos.set(e.p, o);
      nor.set(e.n, o);
      if (col && e.c) col.set(e.c, o);
      if (uv && e.u) uv.set(e.u, u);
      o += e.p.length;
      u += e.p.length / 3 * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return g;
  }
  function roadProps(acc2, solids, cx, cz, x0, z0) {
    const k = Math.round((x0 + CH / 2) / ROAD_SP);
    if (Math.abs(roadX(z0 + CH / 2, k) - (x0 + CH / 2)) > CH / 2 + 2 * 60) return;
    const inX = (x) => x >= x0 && x < x0 + CH;
    sbBegin();
    const white = K(15921126), red = K(12728876), black = K(2237478), wood = K(5981744), grey = K(10134440);
    for (let z = Math.ceil(z0 / 24) * 24; z < z0 + CH; z += 24) {
      for (const side of [-1, 1]) {
        const wd = roadWd(z, k), nn = 1 / Math.sqrt(1 + wd * wd), off = (ROAD_HALF + 1.15) * side;
        const x = roadX(z, k) + nn * off, zz = z - wd * nn * off;
        if (!inX(x) || inCityZone(x, zz)) continue;
        const y = surfaceAt(x, zz), ry = Math.atan(wd);
        pBox(0.13, 0.95, 0.13, white, x - x0, y - 0.05, zz - z0, ry);
        pBox(0.14, 0.2, 0.14, black, x - x0, y + 0.5, zz - z0, ry);
        pBox(0.06, 0.1, 0.02, red, x - x0 - Math.sin(ry) * 0, y + 0.72, zz - z0, ry);
      }
    }
    {
      const z = z0 + CH * 0.5 + (h2(cx * 5 + 2, cz * 3 + 8) - 0.5) * 50, wd = roadWd(z, k), nn = 1 / Math.sqrt(1 + wd * wd), off = ROAD_HALF + 2.6;
      const x = roadX(z, k) + nn * off, zz = z - wd * nn * off;
      if (inX(x) && !inCityZone(x, zz)) {
        const y = surfaceAt(x, zz), ry = Math.atan(wd) - Math.PI / 2 + 0.2;
        pBox(0.36, 0.62, 0.22, white, x - x0, y - 0.05, zz - z0, ry);
        pBox(0.38, 0.22, 0.24, red, x - x0, y + 0.57, zz - z0, ry);
      }
    }
    const P2 = 38, i0 = Math.ceil(z0 / P2) - 1, i1 = Math.floor((z0 + CH - 1e-3) / P2);
    const polePos = (i) => {
      const z = i * P2 + (h2(i * 5 + 1, k * 3 + 7) - 0.5) * 4, wd = roadWd(z, k), nn = 1 / Math.sqrt(1 + wd * wd), off = 11.6;
      return [roadX(z, k) + nn * off, z - wd * nn * off];
    };
    const has = (i) => {
      if (vn(i * P2 * 16e-4 + k * 13.1, 7.7) <= 0.36) return false;
      const q = polePos(i);
      return !inCityZone(q[0], q[1]);
    };
    const poleAt = (i) => {
      const z = i * P2 + (h2(i * 5 + 1, k * 3 + 7) - 0.5) * 4, wd = roadWd(z, k), nn = 1 / Math.sqrt(1 + wd * wd), off = 11.6;
      const x = roadX(z, k) + nn * off, zz = z - wd * nn * off;
      return { x, z: zz, y: surfaceAt(x, zz), ry: Math.atan(wd), nx: nn, nz: -wd * nn };
    };
    const wires = [-0.95, 0, 0.95];
    for (let i = i0; i <= i1; i++) {
      if (!has(i)) continue;
      const p = poleAt(i);
      if (p.z >= z0 && p.z < z0 + CH && inX(p.x)) {
        pCyl(0.2, 0.15, 9.6, 7, wood, p.x - x0, p.y - 0.3, p.z - z0);
        pBox(2.4, 0.14, 0.14, wood, p.x - x0, p.y + 8.3, p.z - z0, p.ry);
        pBox(0.14, 0.14, 1.6, wood, p.x - x0, p.y + 7.4, p.z - z0, p.ry + 0);
        for (const o of wires) pBox(0.1, 0.18, 0.1, grey, p.x - x0 + p.nx * o, p.y + 8.44, p.z - z0 + p.nz * o);
        solids.push({ x: p.x, z: p.z, r: 0.32, h: p.y, cb: 0, ct: 9.4, cr: 0.32 });
      }
      if (p.z >= z0 && p.z < z0 + CH && inX(p.x) && has(i + 1)) {
        const q = poleAt(i + 1);
        for (const o of wires) {
          const ax = p.x + p.nx * o, az = p.z + p.nz * o, ay = p.y + 8.6, bx = q.x + q.nx * o, bz = q.z + q.nz * o, by = q.y + 8.6;
          let px = ax, py = ay, pz = az;
          for (let j = 1; j <= 4; j++) {
            const t = j / 4, nx = ax + (bx - ax) * t, nz = az + (bz - az) * t, ny = ay + (by - ay) * t - 2.4 * t * (1 - t);
            pSeg(px - x0, py, pz - z0, nx - x0, ny, nz - z0, 0.045, DARK);
            px = nx;
            py = ny;
            pz = nz;
          }
        }
      }
    }
    const T2 = sbEnd();
    if (T2.s) {
      const p = T2.s.attributes;
      acc2.s.push({ p: p.position.array, n: p.normal.array, c: p.color.array, u: null });
      T2.s = null;
    }
  }
  function updateStructAnims(dt) {
    for (const c of chunks.values()) if (c.anims) for (const a of c.anims) a.m.rotation.z += dt * a.spin;
  }
  function bakeChunkStructures(cx, cz, x0, z0) {
    const sites = genSites(cx, cz), acc2 = { s: [], w: [], g: [] }, solids = [], svc = [], pk = [], anims = [];
    let ext = 0;
    for (const st of sites) {
      const T2 = st.T, c = Math.cos(st.ry), s = Math.sin(st.ry), lx = st.x - x0, lz = st.z - z0;
      const jit = 0.95 + 0.1 * h2(Math.floor(st.x), Math.floor(st.z));
      bakeGeo(acc2.s, T2.s, lx, st.y, lz, c, s, jit);
      bakeGeo(acc2.w, T2.w, lx, st.y, lz, c, s, 1);
      bakeGeo(acc2.g, T2.g, lx, st.y, lz, c, s, 1);
      for (const q of T2.circ) {
        solids.push({ x: st.x + q[0] * c + q[1] * s, z: st.z - q[0] * s + q[1] * c, r: q[2], h: st.y, cb: q[4], ct: q[3], cr: q[5], air: q[6] });
      }
      for (const v of T2.svc) svc.push({ x: st.x + v.x * c + v.z * s, z: st.z - v.x * s + v.z * c, r: v.r, type: v.type, y: st.y });
      for (const p of T2.pk || []) pk.push({ x: st.x + p.x * c + p.z * s, y: st.y + p.y, z: st.z - p.x * s + p.z * c, kind: p.kind, site: st });
      if (st.kind === "mill") {
        const B2 = windmillBlades(), hub = MILL_HUB;
        const m = new THREE.Mesh(B2.s, structMat);
        m.position.set(lx + hub[0] * c + hub[2] * s, st.y + hub[1], lz - hub[0] * s + hub[2] * c);
        m.rotation.order = "YXZ";
        m.rotation.y = st.ry;
        m.rotation.z = h2(Math.floor(st.x), 3) * 6.28;
        m.userData.kind = "struct";
        m.userData.shared = true;
        m.castShadow = true;
        m.receiveShadow = true;
        anims.push({ m, spin: 0.45 + 0.35 * h2(Math.floor(st.z), 5) });
      }
      ext = Math.max(ext, Math.abs(lx - CH / 2) + T2.rad - CH / 2, Math.abs(lz - CH / 2) + T2.rad - CH / 2);
    }
    roadProps(acc2, solids, cx, cz, x0, z0);
    const meshes = [];
    const add = (list2, mat, kind, lit) => {
      if (!list2.length) return;
      const m = new THREE.Mesh(mergeBaked(list2), mat);
      m.userData.kind = kind;
      m.userData.own = true;
      m.receiveShadow = kind === "struct";
      m.castShadow = kind === "struct";
      meshes.push(m);
    };
    add(acc2.s, structMat, "struct");
    add(acc2.w, winMat, "win");
    add(acc2.g, signMat, "sign");
    for (const a of anims) meshes.push(a.m);
    return { meshes, solids, svc, pk, anims, ext: Math.max(0, ext) };
  }
  var SITES, roadX, roadWd, inCityZone;
  var init_world_4 = __esm({
    "games/goofy/world/world-4.js"() {
      init_shared();
      init_world_1();
      init_world_2();
      init_world_3();
      SITES = /* @__PURE__ */ new Map();
      roadX = (z, k) => k * ROAD_SP + wig(z, k);
      roadWd = (z, k) => Math.cos(z * 3e-3 + k * 1.7) * 0.3 + Math.cos(z * 11e-4 + k * 3.1) * 0.275;
      inCityZone = (x, z) => GS.CITY.mask(x, z) > 0.02;
      GS.chunkBlockers = chunkBlockers;
      GS.bakeChunkStructures = bakeChunkStructures;
    }
  });

  // games/goofy/config.js
  var GOOFY;
  var init_config = __esm({
    "games/goofy/config.js"() {
      GOOFY = {
        // Étoiles de police : true = gardées, plus discrètes, avec une police à tuer (décision de Noé) ; false = plus de poursuite.
        POLICE_STARS: true,
        // Argent de départ d'une partie neuve.
        START_MONEY: 100
      };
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
          extras(add, S3) {
            for (let i = 0; i < 12; i++) for (const s of [-1, 1]) add(s * (S3.w / 2 + 0.01), 0.62, -1.15 + i * 0.22, 0.04, 0.1, 0.2, i & 1 ? 1315860 : 16053486, "door_" + (s < 0 ? "l" : "r"), "fixed");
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
          extras(add, S3) {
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
          extras(add, S3) {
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
          extras(add, S3) {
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
          extras(add, S3) {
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
          extras(add, S3) {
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
          parts(add, S3) {
            add(0, 1.7, -4, 2.3, 2.1, 2.2, S3.hex, "", "paint");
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
          parts(add, S3) {
            add(0, 1.75, 0, 2.4, 1.9, 9, S3.hex, "", "paint");
            add(0, 0.7, 0, 2.1, 0.5, 9, TRIM);
            add(0, 2.74, 0, 2.46, 0.14, 9.06, 15527921);
            add(0, 1.12, 0, 2.46, 0.12, 9.06, 15527921);
            for (const sx of [-1, 1]) {
              add(sx * 1.21, 2.1, 0.5, 0.04, 0.8, 7.6, GLASS, "glass");
              for (let i = 0; i < 6; i++) add(sx * 1.215, 2.1, -3.2 + i * 1.45, 0.06, 0.82, 0.12, S3.hex, "", "paint");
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
          extras(add, S3) {
            for (const s of [-1, 1]) add(s * (S3.w / 2 + 0.012), 0.66, 0.25, 0.04, 0.34, 1.7, WHITE, "door_" + (s < 0 ? "l" : "r"));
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
          extras(add, S3) {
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
          extras(add, S3) {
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
  var GLASS2, TRIM2, STEEL, OLIVE, DARK2, WHITE2, YEL, ORIGINALS, ORIGINAL_IDS;
  var init_catalog_voxel = __esm({
    "common/vehicles/catalog-voxel.js"() {
      GLASS2 = 989992;
      TRIM2 = 1382170;
      STEEL = 9278617;
      OLIVE = 5995066;
      DARK2 = 2303531;
      WHITE2 = 15921900;
      YEL = 16437836;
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
          parts(add, S3) {
            add(0, 1.4, -0.1, 1.8, 1.2, 3.2, S3.hex, "", "paint");
            add(0, 1.3, -2, 1.4, 0.9, 0.9, GLASS2, "glass");
            add(0, 1.55, -1.7, 1.6, 0.7, 0.5, GLASS2, "glass");
            add(0, 1.55, 3, 0.5, 0.45, 3.4, S3.hex, "", "paint");
            add(0, 2.35, 4.6, 0.12, 1.3, 0.8, S3.hex, "", "paint");
            add(0, 1.85, 4.3, 1.3, 0.08, 0.6, S3.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 0.9, 0.18, -0.2, 0.12, 0.12, 3.6, TRIM2);
              add(sx * 0.7, 0.62, -1, 0.1, 0.9, 0.1, TRIM2);
              add(sx * 0.7, 0.62, 0.8, 0.1, 0.9, 0.1, TRIM2);
            }
            add(0, 2.12, -0.1, 0.5, 0.28, 0.9, DARK2);
            add(-0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 16722474, "siren_a", "lamp");
            add(0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 2771711, "siren_b", "lamp");
            add(0, 0.85, -1.9, 0.3, 0.25, 0.3, 16774869, "head", "lamp");
            add(-0.5, 1, 1, 0.04, 0.5, 0.9, WHITE2);
            add(0.5, 1, 1, 0.04, 0.5, 0.9, WHITE2);
          },
          pieces: [
            { name: "rotor", pivot: [0, 2.3, -0.1], spin: "y", rate: 38, disc: 3.85, parts(add) {
              add(0, 0, 0, 0.14, 0.22, 0.14, DARK2);
              add(0, 0.12, 0, 0.42, 0.14, 0.42, DARK2);
              add(0, 0.2, 0, 0.2, 0.08, 0.2, 7041144);
              for (const [w, d] of [[3.7, 0.34], [0.34, 3.7]]) for (const sg of [-1, 1]) {
                add(sg * (w > d ? 2.05 : 0), 0.12, sg * (w > d ? 0 : 2.05), w, 0.05, d, 3816770);
                add(sg * (w > d ? 3.7 : 0), 0.12, sg * (w > d ? 0 : 3.7), w > d ? 0.5 : 0.3, 0.05, w > d ? 0.2 : 0.5, 14033691);
              }
            } },
            { name: "rotor_tail", pivot: [0.12, 2.35, 4.7], spin: "x", rate: 45, disc: 0.78, parts(add) {
              add(0.04, 0, 0, 0.1, 0.16, 0.16, DARK2);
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
          parts(add, S3) {
            add(0, 0.95, 0, 2.5, 0.8, 5.2, S3.hex, "", "paint");
            add(0, 1.4, -1.9, 2.3, 0.4, 1.2, S3.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 1.55, 0.55, 0, 0.8, 1.1, 5.8, TRIM2);
              add(sx * 1.55, 1.18, -2.7, 0.8, 0.3, 0.5, DARK2);
              add(sx * 1.55, 1.18, 2.7, 0.8, 0.3, 0.5, DARK2);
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
            add(0, 0.4, -2.3, 0.28, 0.28, 3, DARK2);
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
          parts(add, S3) {
            add(0, 1.2, -3.1, 2.2, 1.4, 1.9, S3.hex, "", "paint");
            add(0, 1.55, -4, 2.2, 0.9, 0.3, S3.hex, "", "paint");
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
          parts(add, S3) {
            add(0, 0.55, -0.1, 1.2, 0.35, 3.4, S3.hex, "", "paint");
            add(0, 0.72, -1.4, 1, 0.15, 1, S3.hex, "hood", "paint");
            add(0, 0.9, 0.35, 0.8, 0.5, 0.2, TRIM2);
            add(0, 0.75, 0.6, 0.8, 0.12, 0.6, 2895928);
            for (const sx of [-1, 1]) {
              add(sx * 0.62, 1.2, -0.25, 0.08, 1.1, 0.08, DARK2);
              add(sx * 0.62, 1.2, 1.15, 0.08, 1.1, 0.08, DARK2);
              add(sx * 0.62, 1.72, 0.45, 0.08, 0.08, 1.5, DARK2);
            }
            add(0, 1, -0.55, 0.9, 0.08, 0.08, TRIM2);
            add(0, 0.9, 1.7, 1.3, 0.3, 0.3, DARK2, "bumper_r");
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
          parts(add, S3) {
            add(0, 0.7, 0.05, 0.26, 0.2, 1.4, DARK2);
            add(0, 0.62, 0, 0.4, 0.42, 0.5, 4869719);
            add(0.2, 0.36, 0.8, 0.1, 0.1, 0.9, STEEL);
            add(0, 1, -0.4, 0.4, 0.3, 0.62, S3.hex, "", "paint");
            add(0, 0.92, 0.5, 0.34, 0.12, 0.8, 2895928);
            add(0, 0.86, 1.02, 0.3, 0.06, 0.5, S3.hex, "", "paint");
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
          parts(add, S3) {
            add(0, 1.3, -1.6, 1.1, 0.9, 2, S3.hex, "hood", "paint");
            add(0, 1.8, 1, 1.7, 0.1, 1.8, S3.hex, "", "paint");
            add(0, 1.15, 0.9, 1.5, 0.6, 2.2, S3.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 0.8, 2.2, 0.3, 0.1, 0.9, 0.1, DARK2);
              add(sx * 0.8, 2.2, 1.7, 0.1, 0.9, 0.1, DARK2);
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
          color: YEL,
          w: 3,
          len: [-3.6, 2.6],
          wheels: [],
          hood: false,
          door: false,
          tracks: 1.35,
          parts(add, S3) {
            add(0, 1.1, -0.3, 1.8, 0.9, 3.2, S3.hex, "", "paint");
            add(0, 1.9, 0.8, 1.6, 1.1, 1.8, S3.hex, "", "paint");
            add(0, 2, 0.55, 1.4, 0.7, 1.3, GLASS2, "glass");
            add(0, 2.55, 0.8, 1.8, 0.1, 2, DARK2);
            for (const sx of [-1, 1]) {
              add(sx * 1.35, 0.55, 0.2, 0.7, 1.1, 4.8, TRIM2);
              add(sx * 1.2, 1, -1.9, 0.18, 0.18, 2, DARK2);
            }
            add(0, 0.95, -3.2, 3.3, 1.3, 0.35, DARK2, "bumper_f");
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
          parts(add, S3) {
            add(0, 1.55, -3.2, 2.3, 1.9, 1.9, S3.hex, "", "paint");
            add(0, 1.95, -3.73, 2, 0.8, 0.96, GLASS2, "glass");
            add(0, 1.5, 0.8, 2.4, 1.5, 6.4, S3.hex, "", "paint");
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
          parts(add, S3) {
            add(0, 1.55, -3.6, 2.2, 1.7, 1.7, S3.hex, "", "paint");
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
          extras(add, S3) {
            add(0, 1.3, -0.4, 0.08, 0.15, 0.6, YEL);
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
          parts(add, S3) {
            add(0, 1.4, 0, 1.8, 0.5, 5.6, TRIM2);
            add(0, 2, 0.2, 2.2, 1, 4.8, S3.hex, "", "paint");
            add(0, 2.3, -2.6, 2, 0.6, 1, S3.hex, "hood", "paint");
            add(0, 2.7, 0.8, 1.9, 0.8, 1.9, GLASS2, "glass");
            add(0, 3.15, 0.8, 2, 0.14, 2, S3.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 1, 1.1, -2, 0.14, 1, 0.14, STEEL);
              add(sx * 1, 1.1, 2, 0.14, 1, 0.14, STEEL);
            }
            add(0, 1.7, -3.1, 2.1, 0.3, 0.2, DARK2, "bumper_f");
            add(0, 1.7, 3, 2.1, 0.3, 0.2, DARK2, "bumper_r");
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
          parts(add, S3) {
            add(0, 0.3, 0.05, 1, 0.12, 2.2, S3.hex, "", "paint");
            add(0, 0.44, -0.85, 0.66, 0.22, 0.8, S3.hex, "hood", "paint");
            add(0, 0.36, -1.22, 0.9, 0.12, 0.3, S3.hex, "", "paint");
            add(0, 0.5, -1.2, 0.36, 0.2, 0.05, WHITE2);
            add(0, 0.5, -1.23, 0.12, 0.12, 0.03, 1381914);
            for (const sx of [-1, 1]) {
              add(sx * 0.55, 0.44, 0.05, 0.22, 0.3, 1.1, S3.hex, "", "paint");
              add(sx * 0.55, 0.44, 0.05, 0.24, 0.08, 1.12, DARK2);
            }
            add(0, 0.32, -1.38, 1.14, 0.14, 0.1, DARK2, "bumper_f");
            add(0, 0.34, 1.22, 1.1, 0.16, 0.12, DARK2, "bumper_r");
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
          parts(add, S3) {
            add(0, 1.4, 0, 2.5, 1.2, 7.4, S3.hex, "", "paint");
            add(0, 1.2, -3.6, 2.3, 0.8, 0.5, S3.hex, "", "paint");
            add(0, 2.2, -1.2, 2.4, 0.5, 3.6, S3.hex, "", "paint");
            add(0, 2, -3.2, 2, 0.4, 0.1, GLASS2, "glass");
            for (const sx of [-1, 1]) add(sx * 1.27, 1.9, -0.6, 0.04, 0.3, 0.5, GLASS2, "glass");
            add(0, 0.85, 0, 2.2, 0.4, 7.6, TRIM2);
            add(0, 2.65, 0.4, 0.9, 0.3, 0.9, DARK2);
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
          parts(add, S3) {
            add(0, 0.45, -0.2, 0.7, 0.35, 3.6, S3.hex, "", "paint");
            add(0, 0.5, -1.6, 0.5, 0.2, 1.4, S3.hex, "hood", "paint");
            add(0, 0.75, 0.2, 0.5, 0.35, 0.8, S3.hex, "", "paint");
            add(0, 0.95, 0.4, 0.4, 0.3, 0.3, 14724201);
            add(0, 1.12, 0.4, 0.46, 0.18, 0.46, 1447963);
            add(0, 0.3, -2.35, 1.9, 0.08, 0.5, DARK2, "bumper_f");
            add(0, 0.95, 2.15, 1.6, 0.08, 0.5, DARK2, "bumper_r");
            for (const sx of [-1, 1]) add(sx * 0.7, 0.75, 2.15, 0.06, 0.45, 0.4, DARK2);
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
          parts(add, S3) {
            add(0, 1.2, -0.2, 2, 1.7, 4, S3.hex, "", "paint");
            add(0, 0.75, -2, 1.9, 0.9, 0.9, S3.hex, "", "paint");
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
  var TRIM3, WHITE3, BLACK, YEL2, RUST, TAPE, EVOLUTION, EVOLUTION_IDS;
  var init_catalog_evo = __esm({
    "common/vehicles/catalog-evo.js"() {
      TRIM3 = 1382170;
      WHITE3 = 15921900;
      BLACK = 1052948;
      YEL2 = 16761856;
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
              extras(add, S3) {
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
              extras(add, S3) {
                add(0, 0.85, -1.22, 0.34, 0.03, 1.1, WHITE3);
                add(0, 0.862, 1.75, 0.34, 0.03, 0.5, WHITE3);
                add(0, 1.05, 1.86, 1.62, 0.05, 0.3, TRIM3, "spoiler");
                for (const sx of [-1, 1]) add(sx * 0.68, 0.9, 1.84, 0.06, 0.26, 0.1, TRIM3);
                for (const sx of [-1, 1]) add(sx * 0.98, 0.58, 0.1, 0.04, 0.1, 1.5, BLACK);
              }
            },
            {
              // ---- 2 : la jaune ----
              tierName: "La Jaune",
              color: YEL2,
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
              extras(add, S3) {
                add(0, 0.82, -1.3, 0.5, 0.03, 1.3, BLACK);
                add(0, 0.875, 1.1, 0.5, 0.03, 0.9, BLACK);
                for (const sx of [-1, 1]) {
                  add(sx * 1.03, 0.4, 0, 0.06, 0.16, 2.3, BLACK);
                  add(sx * 0.7, 0.5, -2.2, 0.5, 0.1, 0.1, BLACK);
                  add(sx * 1.03, 0.62, 0.35, 0.05, 0.12, 0.5, BLACK);
                }
                add(0, 1.18, 2, 1.9, 0.06, 0.4, BLACK, "spoiler");
                for (const sx of [-1, 1]) add(sx * 0.8, 0.95, 1.98, 0.07, 0.5, 0.12, BLACK);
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
              extras(add, S3) {
                const NEON = 2676735;
                add(0, 0.78, -1.35, 0.14, 0.03, 1.6, NEON);
                add(0, 0.9, 1.2, 0.14, 0.03, 1.1, NEON);
                for (const sx of [-1, 1]) {
                  add(sx * 1.09, 0.45, 0, 0.05, 0.05, 2.9, NEON);
                  add(sx * 1.09, 0.38, 0, 0.07, 0.14, 2.6, BLACK);
                  add(sx * 0.9, 0.46, -2.42, 0.4, 0.06, 0.1, NEON);
                }
                add(0, 0.38, -2.45, 2, 0.1, 0.26, BLACK, "bumper_f");
                add(0, 1.26, 2.05, 2.1, 0.06, 0.42, BLACK, "spoiler");
                add(0, 1.4, 2.12, 1.8, 0.05, 0.3, 2764346);
                for (const sx of [-1, 1]) {
                  add(sx * 0.9, 0.98, 2.04, 0.07, 0.6, 0.14, BLACK);
                  add(sx * 0.35, 0.5, 2.46, 0.2, 0.2, 0.14, 10133928);
                  add(sx * 0.62, 0.5, 2.46, 0.2, 0.2, 0.14, 10133928);
                }
                add(0, 1.12, 0.62, 0.1, 0.16, 1.1, BLACK);
              }
            }
          ]
        }
      };
      EVOLUTION_IDS = Object.keys(EVOLUTION);
    }
  });

  // common/vehicles/geo.js
  function fromGeo(g, hex2, tag, layer) {
    if (g.index) g = g.toNonIndexed();
    return { pos: Float32Array.from(g.attributes.position.array), nor: Float32Array.from(g.attributes.normal.array), hex: hex2, tag: tag || "", layer: layer || "fixed" };
  }
  function boxPart(THREE2, c, s, hex2, tag, layer, rot) {
    const g = new THREE2.BoxGeometry(s[0], s[1], s[2]);
    if (rot) {
      if (rot[0]) g.rotateX(rot[0]);
      if (rot[1]) g.rotateY(rot[1]);
      if (rot[2]) g.rotateZ(rot[2]);
    }
    g.translate(c[0], c[1], c[2]);
    return fromGeo(g, hex2, tag, layer);
  }
  function cylPart(THREE2, c, r, len, n, hex2, tag, layer) {
    const g = new THREE2.CylinderGeometry(r, r, len, n);
    g.rotateZ(Math.PI / 2);
    g.translate(c[0], c[1], c[2]);
    return fromGeo(g, hex2, tag, layer);
  }
  function profilePart(THREE2, pts, width, bevel, hex2, tag, layer, smoothDeg) {
    const sh = new THREE2.Shape();
    pts.forEach((p2, i) => i ? sh.lineTo(p2[0], p2[1]) : sh.moveTo(p2[0], p2[1]));
    const dep = Math.max(0.02, width - 2 * bevel);
    const g = new THREE2.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevel > 0 ? 3 : 0, curveSegments: 1 });
    g.translate(0, 0, -dep / 2);
    g.rotateY(-Math.PI / 2);
    const p = fromGeo(g, hex2, tag, layer);
    g.dispose();
    if (smoothDeg) smooth3(p, smoothDeg);
    return p;
  }
  function smooth3(part2, deg) {
    const pos = part2.pos, nor = part2.nor, n = pos.length / 3, cosT = Math.cos(deg * Math.PI / 180), groups = /* @__PURE__ */ new Map();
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
    part2.nor = out;
  }
  function refine(part2, maxLen) {
    const L22 = maxLen * maxLen, outP = [], outN = [], stack = [];
    const P2 = part2.pos, N = part2.nor;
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
      const V = (i) => p.slice(i * 3, i * 3 + 3), Nn = (i) => nn.slice(i * 3, i * 3 + 3);
      stack.push([[...V(a), ...m, ...V(c)], [...Nn(a), ...mn, ...Nn(c)], d + 1]);
      stack.push([[...m, ...V(b), ...V(c)], [...mn, ...Nn(b), ...Nn(c)], d + 1]);
    }
    part2.pos = Float32Array.from(outP);
    part2.nor = Float32Array.from(outN);
    return part2;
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
  var DETAIL, BUDGET;
  var init_geo = __esm({
    "common/vehicles/geo.js"() {
      DETAIL = { high: 0.17, normal: 0.26, low: 0.42 };
      BUDGET = { 0.17: 18e3, 0.26: 9500, 0.42: 4500 };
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
        "vehicles-quaternius/Cop": { type: "gltf", url: "../../assets/models/vehicles-quaternius/Cop.glb" }
      };
    }
  });

  // common/vehicles/glb.js
  function hsl(hex2) {
    const r = (hex2 >> 16 & 255) / 255, g = (hex2 >> 8 & 255) / 255, b = (hex2 & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h3 = 0;
    if (d) h3 = mx === r ? (g - b) / d % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h3 * 60 + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
  }
  function paletteOf(tex) {
    let f = palettes.get(tex);
    if (f) return f;
    const img = tex.image;
    let data, w, h3, ch;
    if (img && img.data) {
      data = img.data;
      w = img.width;
      h3 = img.height;
      ch = data.length / (w * h3);
    } else {
      const c = document.createElement("canvas");
      w = c.width = img.width;
      h3 = c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      data = g.getImageData(0, 0, w, h3).data;
      ch = 4;
    }
    const flip = !!tex.flipY;
    f = (u, v) => {
      u -= Math.floor(u);
      v -= Math.floor(v);
      const x = Math.min(w - 1, u * w | 0), y = Math.min(h3 - 1, (flip ? 1 - v : v) * h3 | 0), k = (y * w + x) * ch;
      return data[k] << 16 | data[k + 1] << 8 | data[k + 2];
    };
    palettes.set(tex, f);
    return f;
  }
  function bakeScene(THREE2, scene2, entry) {
    const quat = entry.pack === "quaternius", s = entry.scale || SCALE[quat ? "quaternius" : "kenney"], repaint = entry.repaint !== false;
    scene2.updateMatrixWorld(true);
    const tris = [], wheelMeshes = [], v3 = new THREE2.Vector3(), nm = new THREE2.Matrix3(), tcol = new THREE2.Color();
    scene2.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const g = o.geometry, P2 = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, idx = g.index, M2 = o.matrixWorld, mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const name = o.name || o.parent && o.parent.name || "", isWheel = /^wheel-(front|back)-(left|right)$/.test(name);
      nm.getNormalMatrix(M2);
      const pal = mat && mat.map ? paletteOf(mat.map) : null;
      let matHex = 13421772;
      if (mat && mat.color) {
        tcol.copy(mat.color).convertLinearToSRGB();
        matHex = tcol.getHex();
      }
      const n = idx ? idx.count : P2.count, get = (i) => idx ? idx.getX(i) : i;
      const list2 = isWheel ? [] : tris;
      for (let t = 0; t < n; t += 3) {
        const a = get(t), b = get(t + 1), c = get(t + 2), pp = [], nn = [];
        for (const i of [a, b, c]) {
          v3.fromBufferAttribute(P2, i).applyMatrix4(M2);
          pp.push(v3.x, v3.y, v3.z);
          v3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
          nn.push(v3.x, v3.y, v3.z);
        }
        let hex2 = matHex;
        if (pal && UV) hex2 = pal((UV.getX(a) + UV.getX(b) + UV.getX(c)) / 3, (UV.getY(a) + UV.getY(b) + UV.getY(c)) / 3);
        list2.push({ P: pp, N: nn, hex: hex2, mat: mat ? mat.name || "" : "" });
      }
      if (isWheel) {
        const c = new THREE2.Vector3().setFromMatrixPosition(M2);
        wheelMeshes.push({ name, c, tris: list2 });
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
    let T2 = tris.map((t) => conv(t));
    let minY = 9;
    for (const t of T2) for (let i = 1; i < 9; i += 3) minY = Math.min(minY, t.P[i]);
    const lift = quat && minY < 0 ? -minY : 0;
    if (lift) for (const t of T2) for (let i = 1; i < 9; i += 3) t.P[i] += lift;
    const quatWheels = [];
    if (quat) {
      const key = (x, y, z) => Math.round(x * 200) + "," + Math.round(y * 200) + "," + Math.round(z * 200), parent = /* @__PURE__ */ new Map();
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
      T2.forEach((t, i) => {
        if (/^black$/i.test(t.mat)) blk.push(i);
      });
      for (const i of blk) for (let k = 0; k < 9; k += 3) {
        const kk2 = key(T2[i].P[k], T2[i].P[k + 1], T2[i].P[k + 2]);
        if (!parent.has(kk2)) parent.set(kk2, kk2);
      }
      for (const i of blk) {
        const t = T2[i], k0 = key(t.P[0], t.P[1], t.P[2]);
        for (const k of [3, 6]) {
          const a = find(k0), b = find(key(t.P[k], t.P[k + 1], t.P[k + 2]));
          if (a !== b) parent.set(b, a);
        }
      }
      const comps = /* @__PURE__ */ new Map();
      for (const i of blk) {
        const r = find(key(T2[i].P[0], T2[i].P[1], T2[i].P[2]));
        let c = comps.get(r);
        if (!c) comps.set(r, c = { ids: [], mn: [9, 9, 9], mx: [-9, -9, -9] });
        c.ids.push(i);
        for (let k = 0; k < 9; k += 3) for (let a = 0; a < 3; a++) {
          c.mn[a] = Math.min(c.mn[a], T2[i].P[k + a]);
          c.mx[a] = Math.max(c.mx[a], T2[i].P[k + a]);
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
          T2.forEach((t, i) => {
            if (/^grey$/i.test(t.mat)) {
              const m = cen(t);
              if (m[0] > c.mn[0] - 0.05 && m[0] < c.mx[0] + 0.05 && m[1] > c.mn[1] - 0.02 && m[1] < c.mx[1] + 0.02 && m[2] > c.mn[2] - 0.02 && m[2] < c.mx[2] + 0.02) ids.push(i);
            }
          });
          const g = /* @__PURE__ */ new Map();
          for (const i of ids) {
            drop.add(i);
            const t = T2[i], P2 = [], N = t.N;
            for (let k = 0; k < 9; k += 3) P2.push(t.P[k] - cx, t.P[k + 1] - cy, t.P[k + 2] - cz);
            let e = g.get(t.hex);
            if (!e) g.set(t.hex, e = { pos: [], nor: [] });
            e.pos.push(...P2);
            e.nor.push(...N);
          }
          quatWheels.push({ x: cx, y: cy, z: cz, front: cz < zc, r: (c.mx[1] - c.mn[1]) / 2, parts: [...g.entries()].map(([hex2, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex: hex2, tag: "", layer: "fixed" })) });
        }
        T2 = T2.filter((_, i) => !drop.has(i));
      }
    }
    const bb = { x: 0, y: 0, zmin: 9, zmax: -9 };
    for (const t of T2) for (let i = 0; i < 9; i += 3) {
      bb.x = Math.max(bb.x, Math.abs(t.P[i]));
      bb.y = Math.max(bb.y, t.P[i + 1]);
      bb.zmin = Math.min(bb.zmin, t.P[i + 2]);
      bb.zmax = Math.max(bb.zmax, t.P[i + 2]);
    }
    const L = bb.zmax - bb.zmin, H = bb.y;
    const area = (t) => {
      const a = t.P, ux = a[3] - a[0], uy = a[4] - a[1], uz = a[5] - a[2], vx = a[6] - a[0], vy = a[7] - a[1], vz = a[8] - a[2];
      return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    };
    const cls = new Array(T2.length).fill("fixed");
    let paintHue = null;
    if (!quat) {
      const bins = new Array(12).fill(0), total = T2.reduce((a, t) => a + area(t), 0), hs = [];
      T2.forEach((t, i) => {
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
          for (const [h3, a] of hs) if (hueDist(h3, best * 30 + 15) <= 45) {
            sx += Math.cos(h3 * Math.PI / 180) * a;
            sy += Math.sin(h3 * Math.PI / 180) * a;
          }
          paintHue = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360;
          T2.forEach((t, i) => {
            const c = hsl(t.hex);
            if (cls[i] === "fixed" && c.s > 0.3 && c.l > 0.25 && c.l < 0.92 && hueDist(c.h, paintHue) <= 24) cls[i] = "paint";
          });
        }
      }
    } else {
      T2.forEach((t, i) => {
        const m = t.mat.toLowerCase(), c = cen(t);
        if (/window/.test(m)) cls[i] = "glass";
        else if (/headlight|whitelight/.test(m)) cls[i] = c[2] < (bb.zmin + bb.zmax) / 2 ? "head" : "rev";
        else if (/taillight|redlight/.test(m)) cls[i] = "tail";
        else if (/bluelight/.test(m)) cls[i] = "siren_b";
        else if (/black|grey|gray|dark(?!orange)|tire|wheel|chrome|metal/.test(m)) cls[i] = "fixed";
        else cls[i] = repaint ? "paint" : "fixed";
      });
    }
    if (!quat) T2.forEach((t, i) => {
      if (cls[i] !== "fixed") return;
      const c = hsl(t.hex), z = cen(t)[2], y = cen(t)[1];
      if (y > 0.8 * H) return;
      if (z < bb.zmin + 0.3 * s && c.h >= 38 && c.h <= 65 && c.s > 0.75 && c.l > 0.5) cls[i] = "head";
      else if (z > bb.zmax - 0.3 * s && (c.h <= 8 || c.h >= 350) && c.s > 0.5 && c.l > 0.35 && c.l < 0.68 && (paintHue === null || hueDist(paintHue, 0) > 16)) cls[i] = "tail";
    });
    const parts = [], groups = /* @__PURE__ */ new Map();
    T2.forEach((t, i) => {
      const c = cls[i], lamp = c === "head" || c === "tail" || c === "rev" || c === "siren_a" || c === "siren_b";
      if (lamp) return;
      const layer = c === "paint" ? "paint" : "fixed", tag = c === "glass" ? "glass" : "", hex2 = c === "paint" ? 16777215 : t.hex, key = layer + "|" + tag + "|" + hex2;
      let g = groups.get(key);
      if (!g) groups.set(key, g = { pos: [], nor: [], hex: hex2, tag, layer });
      g.pos.push(...t.P);
      g.nor.push(...t.N);
    });
    for (const g of groups.values()) parts.push({ pos: Float32Array.from(g.pos), nor: Float32Array.from(g.nor), hex: g.hex, tag: g.tag, layer: g.layer });
    const idxOf = (c) => T2.map((_, i) => i).filter((i) => cls[i] === c);
    const W2 = bb.x, lw = 0.3 * s, lh = 0.1 * s;
    const lampGeom = (tag) => {
      const ids = idxOf(tag), pos = [], nor = [], sides = { l: false, r: false };
      let sx = 0, sy = 0, n = 0;
      for (const i of ids) {
        const t = T2[i], c = cen(t);
        pos.push(...t.P);
        nor.push(...t.N);
        sides[c[0] < 0 ? "l" : "r"] = true;
        sx += Math.abs(c[0]);
        sy += c[1];
        n++;
      }
      if (n) parts.push({ pos: Float32Array.from(pos), nor: Float32Array.from(nor), hex: tag === "tail" ? 12852252 : tag === "head" ? 16773577 : T2[ids[0]].hex, tag, layer: "lamp" });
      return { sides, x: n ? sx / n : 0.3 * W2, y: n ? sy / n : 0.5 * H, n };
    };
    const hd = lampGeom("head"), tl = lampGeom("tail");
    const fillBoxes = (tag, info, zEdge, inward, hex2) => {
      for (const [side, sg] of [["l", -1], ["r", 1]]) if (!info.sides[side]) parts.push(boxPart(THREE2, [sg * (info.n ? info.x : 0.3 * W2), info.n ? info.y : 0.5 * H, zEdge + inward * 0.01], [lw, lh, 0.06], hex2, tag, "lamp"));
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
      const wp = [...g.entries()].map(([hex2, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex: hex2, tag: "", layer: "fixed" }));
      let ymax = -9;
      for (const t of wt) for (let i = 1; i < 9; i += 3) ymax = Math.max(ymax, t.P[i]);
      wheels.push({ x: cx, y: cy, z: cz, front: /front/.test(w.name), r: ymax, parts: wp });
    }
    for (const w of quatWheels) wheels.push(w);
    for (const w of wheels) bb.x = Math.max(bb.x, Math.abs(w.x) + 0.15 * s);
    const fw = wheels.filter((w) => w.front), rw = wheels.filter((w) => !w.front), mean = (a, k) => a.reduce((q, w) => q + w[k], 0) / Math.max(1, a.length);
    const dims2 = { length: L, width: bb.x * 2, height: H, zFront: bb.zmin, zBack: bb.zmax, wheelBase: wheels.length >= 4 ? Math.abs(mean(rw, "z") - mean(fw, "z")) : 0.62 * L, track: wheels.length ? mean(wheels.map((w) => ({ a: Math.abs(w.x) })), "a") : 0.42 * bb.x * 2 };
    const glassIdx = idxOf("glass");
    let gy0 = 9, gy1 = -9, gz0 = 9, gz1 = -9, gx = 0;
    for (const i of glassIdx) for (let k = 0; k < 9; k += 3) {
      const P2 = T2[i].P;
      gy0 = Math.min(gy0, P2[k + 1]);
      gy1 = Math.max(gy1, P2[k + 1]);
      gz0 = Math.min(gz0, P2[k + 2]);
      gz1 = Math.max(gz1, P2[k + 2]);
      gx = Math.max(gx, Math.abs(P2[k]));
    }
    const hasGlass = glassIdx.length > 0;
    let rz0 = 9, rz1 = -9;
    if (hasGlass) for (const i of glassIdx) for (let k = 0; k < 9; k += 3) {
      const P2 = T2[i].P;
      if (P2[k + 1] > gy1 - 0.06 * s) {
        rz0 = Math.min(rz0, P2[k + 2]);
        rz1 = Math.max(rz1, P2[k + 2]);
      }
    }
    const interior = hasGlass ? { hasCabin: true, cabW: gx * 2, zmin: gz0, zmax: gz1, top: gy1, belt: gy0, roofZ0: rz0, roofZ1: rz1, eye: null } : { hasCabin: false, cabW: bb.x * 1.6, eye: [-bb.x * 0.2, H * 0.7, bb.zmin + L * 0.3] };
    if (hasGlass) interior.eye = [-gx * 0.4, Math.min(gy0 + 0.3 * s, gy1 - 0.45 * s + 0.12), Math.min(Math.max(rz0 + 0.55 * s, gz0 + 0.9 * s), gz1 - 0.45 * s)];
    let hy = 0, hz = 0, hn = 0;
    for (const t of T2) {
      const c = cen(t);
      if (c[2] < bb.zmin + 0.38 * L && c[2] < (hasGlass ? gz0 : bb.zmin + 0.3 * L) && Math.abs(c[0]) < 0.4 * bb.x && t.N[1] > 0.5) {
        hy = Math.max(hy, c[1]);
        hz += c[2];
        hn++;
      }
    }
    const hoodZ = hn ? hz / hn : bb.zmin + 0.25 * L, hoodY = hn ? hy : 0.6 * H;
    const midZ = hasGlass ? (gz0 + gz1) / 2 : (bb.zmin + bb.zmax) / 2, beltY = hasGlass ? gy0 : 0.5 * H;
    const anchors = { hood: [0, hoodY + 0.05, hoodZ], door_l: [-bb.x, beltY - 0.15 * s, midZ], door_r: [bb.x, beltY - 0.15 * s, midZ], bumper_f: [0, 0.25 * H, bb.zmin], bumper_r: [0, 0.25 * H, bb.zmax], mirror_l: [-bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ], mirror_r: [bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ] };
    const glassHex = glassIdx.length ? T2[glassIdx[0]].hex : 989992;
    return { id: entry.id, parts, wheels, dims: dims2, interior, lamps: { lx: rv.lx, ly: rv.ly, hz: bb.zmin - 0.02, tz: bb.zmax + 0.02 }, anchors, hoodAnchor: anchors.hood, hoodExtent: [Math.max(0.6, 0.55 * bb.x * 2), Math.max(0.6, hasGlass ? gz0 - bb.zmin - 0.3 : 0.25 * L)], glassHex, paintable: parts.some((p) => p.layer === "paint"), scale: s };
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
  async function preloadVehicles(ctx3, models = "all", onProgress) {
    const THREE2 = ctx3.THREE, ids = (models === "all" ? Object.keys(GLB_ENTRIES) : models).filter((id) => GLB_ENTRIES[id]);
    if (!ctx3.loader || !ctx3.loader.register || !ctx3.loader.load) return { loaded: ids.filter((id) => hasGlb(THREE2, id)), failed: ids.filter((id) => !hasGlb(THREE2, id)).map((id) => ({ id, reason: "pas de chargeur (ctx.loader)" })) };
    if (!registered.has(ctx3.loader)) {
      ctx3.loader.register(manifest, window.__RW_BASE + "common/vehicles/glb.js");
      registered.add(ctx3.loader);
    }
    const keys2 = [...new Set(ids.map((id) => GLB_ENTRIES[id].src))], failed = [];
    let loadErr = null;
    try {
      await ctx3.loader.load(keys2, onProgress);
    } catch (e) {
      loadErr = e.message;
    }
    const loaded = [];
    for (const id of ids) {
      if (hasGlb(THREE2, id)) {
        loaded.push(id);
        continue;
      }
      const v = ctx3.loader.get(GLB_ENTRIES[id].src);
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
  function storeBaked(THREE2, id, scene2) {
    const baked = bakeScene(THREE2, scene2, { ...GLB_ENTRIES[id], id });
    mapOf(bakedStore, THREE2).set(id, baked);
    return baked;
  }
  function requestGlb(ctx3, id) {
    if (!ctx3.loader || !ctx3.loader.register || !GLB_ENTRIES[id]) return;
    let set = pending.get(ctx3.loader);
    if (!set) pending.set(ctx3.loader, set = /* @__PURE__ */ new Set());
    if (set.has(id) || hasGlb(ctx3.THREE, id)) return;
    set.add(id);
    preloadVehicles(ctx3, [id]).then((r) => {
      if (ctx3.events && r.loaded.length) ctx3.events.emit("vehicles:glb", r);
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
        police_patrol: { src: "vehicles-quaternius/Cop", pack: "quaternius", repaint: false }
      };
      SCALE = { kenney: 1.5, quaternius: 1.05 };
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
  function resolveSpec(id, tier2 = 0) {
    let raw2 = ALL[id];
    if (!raw2) throw new Error("V\xE9hicule inconnu : \xAB " + id + " \xBB. Disponibles : " + MODEL_IDS.join(", "));
    let t;
    if (raw2.tiers) {
      t = Math.max(0, Math.min(raw2.tiers.length - 1, tier2 | 0));
      raw2 = { ...raw2, ...raw2.tiers[t], tier: t, tiers: void 0 };
    }
    const chain = [];
    for (let s = raw2; s; s = s.base ? ALL[s.base] : null) chain.unshift(s);
    const spec = Object.assign({}, ...chain);
    spec.id = id;
    spec.tier = t;
    spec.extrasList = chain.map((s) => s.extras).filter(Boolean);
    return spec;
  }
  function getTemplate(THREE2, id, style, detail = "normal", source = "auto", tier2 = 0) {
    let m = cache2.get(THREE2);
    if (!m) cache2.set(THREE2, m = /* @__PURE__ */ new Map());
    const spec = resolveSpec(id, tier2), dl = DETAIL[detail] || DETAIL.normal;
    if (source !== "code" && style === "lowpoly") {
      const key2 = id + "|glb|" + detail;
      let t2 = m.get(key2);
      if (!t2) {
        t2 = glbTemplateFor(THREE2, id, spec, dl, BUDGET[dl] || 9500);
        if (t2) m.set(key2, t2);
      }
      if (t2) return t2;
    }
    const key = id + "|" + style + "|" + detail + "|" + (spec.tier ?? 0);
    let t = m.get(key);
    if (!t) m.set(key, t = buildTemplate(THREE2, spec, style, dl));
    return t;
  }
  function buildTemplate(THREE2, spec, style, detailLen) {
    const vox = style === "voxel", parts = [], S3 = { w: spec.w, hex: 16777215 };
    const add = (x, y, z, w2, h3, d, hex2, tag, layer) => parts.push(boxPart(THREE2, [x, y, z], [w2, h3, d], hex2, tag, layer));
    const w = spec.w, sill = spec.sill ?? 0.32;
    let zf, zb;
    const body = spec.body;
    if (body && spec.cabin && !spec.flatCabin) {
      const ref2 = Math.min(...spec.cabin.map((p) => p[1]));
      spec = { ...spec, cabin: spec.cabin.map(([z, y]) => [z, y > ref2 + 1e-6 ? ref2 + (y - ref2) * (spec.cabinScale ?? 1.25) : y]) };
    }
    if (body) {
      zf = body[0][0];
      zb = body[body.length - 1][0];
      const shape = [[zf, sill], ...body, [zb, sill]];
      if (!vox) {
        parts.push(profilePart(THREE2, shape, w, 0.1, 16777215, "", "paint", 40));
        if (spec.cabin) parts.push(profilePart(THREE2, spec.cabin, spec.cabW, 0.04, GLASS3, "glass", "fixed", 40));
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
    S3.zf = zf;
    S3.zb = zb;
    if (spec.parts) spec.parts(add, S3);
    for (const ex of spec.extrasList) ex(add, S3);
    const sideTop = (z) => body ? topAt(body, z) : sill + 1;
    if (body && spec.hood !== false && spec.cabin) {
      const z0 = zf + 0.4, z1 = Math.min(...spec.cabin.map((p) => p[0])) - 0.05;
      if (z1 > z0 + 0.4) {
        const y0 = sideTop(z0), y1 = sideTop(z1), L3 = Math.hypot(z1 - z0, y1 - y0);
        parts.push(boxPart(THREE2, [0, (y0 + y1) / 2 + 0.1 + 5e-3, (z0 + z1) / 2], [w - 0.28, 0.05, L3], 16777215, "hood", "paint", [-Math.atan2(y1 - y0, z1 - z0), 0, 0]));
        S3.hood = [0, (y0 + y1) / 2 + 0.2, (z0 + z1) / 2];
      }
    }
    if (body && spec.door !== false && spec.cabin) {
      const dz = spec.door || [Math.min(...spec.cabin.map((p) => p[0])) + 0.1, Math.max(...spec.cabin.map((p) => p[0])) - 0.3];
      const zc = (dz[0] + dz[1]) / 2, top = sideTop(zc) + 0.05, h3 = top - sill;
      for (const s of [-1, 1]) parts.push(boxPart(THREE2, [s * (w / 2 + 5e-3), sill + h3 / 2, zc], [0.05, h3, dz[1] - dz[0]], 16777215, "door_" + (s < 0 ? "l" : "r"), "paint"));
    }
    if (spec.bumper !== false) {
      const bh = 0.22, by = sill + bh / 2 - 0.06, bw = (spec.boxed ? w : w) * 0.96;
      parts.push(boxPart(THREE2, [0, by, zf - 0.06], [bw, bh, 0.16], TRIM4, "bumper_f", "fixed"), boxPart(THREE2, [0, by, zb + 0.06], [bw, bh, 0.16], TRIM4, "bumper_r", "fixed"));
    }
    if (spec.mirrors !== false && body && spec.cabin) {
      const zm = Math.min(...spec.cabin.map((p) => p[0])) + 0.2, ym = sideTop(zm) + 0.2;
      for (const s of [-1, 1]) parts.push(boxPart(THREE2, [s * (w / 2 + 0.1), ym, zm], [0.14, 0.11, 0.07], TRIM4, "mirror_" + (s < 0 ? "l" : "r"), "fixed"));
    }
    const L = spec.lights || {}, lx = L.x ?? w * 0.31, lw = L.w ?? 0.36;
    const hz = L.hz ?? (body ? zf - 0.115 : zf - 0.03), tz = L.tz ?? (body ? zb + 0.115 : zb + 0.03), ly = L.y ?? (body ? topAt(body, zf + 0.25) - 0.15 : sill + 0.5);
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
    const dims2 = { length: zb - zf, width: bb.maxX * 2, height: bb.maxY, zFront: zf, zBack: zb, wheelBase: axles.length ? axles[axles.length - 1] - axles[0] : zb - zf, track: spec.bike ? spec.track ?? w / 2 : wideTrack };
    const interior = { eye: spec.eye || null, hasCabin: !!(body && spec.cabin), cabW: spec.cabW || w * 0.85 };
    if (body && spec.cabin) {
      const zs = spec.cabin.map((p) => p[0]), z0 = Math.min(...zs), z1 = Math.max(...zs), top = Math.max(...spec.cabin.map((p) => p[1]));
      const roofZ = spec.cabin.filter((p) => p[1] > top - 0.06).map((p) => p[0]), belt = topAt(body, z0 + 0.15);
      Object.assign(interior, { zmin: z0, zmax: z1, top, belt, roofZ0: Math.min(...roofZ), roofZ1: Math.max(...roofZ) });
      if (!interior.eye) interior.eye = [-spec.cabW * 0.2, belt + 0.1 + 0.25, Math.min(Math.max(Math.min(...roofZ) + 0.35, z0 + 0.52 + 0.1 + 0.55), z1 - 0.45)];
    } else if (!interior.eye) interior.eye = [-w * 0.2, sill + (bb.maxY - sill) * 0.7, zf + (zb - zf) * 0.3];
    const hoodExtent = [Math.max(0.5, w - 0.4), S3.hood ? Math.max(0.6, Math.min(1.4, (S3.hood[2] - zf) * 1.1)) : 0.9];
    if (globalThis.RW_DEBUG_PARTS) globalThis.RW_DEBUG_PARTS[spec.id + "|" + style] = parts.map((p) => ({ tag: p.tag, layer: p.layer, pos: p.raw ? p.raw[0] : p.pos }));
    return { spec, style, layers, wheels, dims: dims2, interior, lamps: { lx: spec.bike ? 0 : lx, ly, hz, tz }, hoodExtent, hoodAnchor: S3.hood || [0, sill + 0.6, zf + 0.9], triangles: Object.values(layers).reduce((a, l) => a + l.count / 3, 0) };
  }
  function wheelGeometry(THREE2, r, width, style) {
    let m = wheelCache.get(THREE2);
    if (!m) wheelCache.set(THREE2, m = /* @__PURE__ */ new Map());
    const key = r.toFixed(2) + "|" + width.toFixed(2) + "|" + style;
    let g = m.get(key);
    if (g) return g;
    const parts = [];
    if (style === "voxel") {
      parts.push(cylPart(THREE2, [0, 0, 0], r, width, 8, 1250326), cylPart(THREE2, [0, 0, 0], r * 0.58, width + 0.05, 6, 10134944), cylPart(THREE2, [0, 0, 0], r * 0.2, width + 0.09, 6, 14014942));
    } else {
      const tire = new THREE2.CylinderGeometry(r, r, width, 14);
      tire.rotateZ(Math.PI / 2);
      const rim = new THREE2.CylinderGeometry(r * 0.62, r * 0.62, width + 0.02, 10);
      rim.rotateZ(Math.PI / 2);
      for (const [geo, hex2] of [[tire, 855311], [rim, 10133928]]) {
        const gg = geo.toNonIndexed();
        parts.push({ pos: Float32Array.from(gg.attributes.position.array), nor: Float32Array.from(gg.attributes.normal.array), hex: hex2, tag: "", layer: "fixed" });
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
    m.set(key, g);
    return g;
  }
  function pieceGeometry(THREE2, piece) {
    const parts = [], add = (x, y, z, w, h3, d, hex2) => parts.push(boxPart(THREE2, [x, y, z], [w, h3, d], hex2, "", "fixed"));
    piece.parts(add);
    const a = assemble(parts, THREE2), g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE2.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE2.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  var GLASS3, TRIM4, HEADC, TAILC, REVC, ALL, MODEL_IDS, cache2, wheelCache;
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
      cache2 = /* @__PURE__ */ new WeakMap();
      wheelCache = /* @__PURE__ */ new WeakMap();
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
  function makeFlameTexture(THREE2, W2 = 48, H = 96) {
    const d = new Uint8Array(W2 * H * 4);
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
      for (let i = 0; i < W2; i++) {
        const x = (i + 0.5) / W2, e = Math.abs(x - c) / Math.max(1e-4, half);
        const a = e >= 1 ? 0 : Math.pow(1 - e * e, 1.15) * Math.min(1, (1 - v) * 3.2) * Math.min(1, v * 14 + 0.25);
        const rgb = col(Math.min(1, v * 0.95 + e * 0.5)), k = (j * W2 + i) * 4;
        d[k] = Math.round(rgb[0] * 255);
        d[k + 1] = Math.round(rgb[1] * 255);
        d[k + 2] = Math.round(rgb[2] * 255);
        d[k + 3] = Math.round(a * 255);
      }
    }
    const t = new THREE2.DataTexture(d, W2, H, THREE2.RGBAFormat);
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
    const N = o.max, bill = !!o.billboard, g = o.gravity ?? 0, bounce = o.bounce ?? 0.3, drag = o.drag ?? 0, lick = !!o.lick, mats = o.mats || null;
    const mesh = new THREE2.InstancedMesh(o.geometry, o.material, N);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE2.Color(1, 1, 1));
    mesh.instanceColor.setUsage(THREE2.DynamicDrawUsage);
    let alphaAttr = null;
    if (bill) {
      alphaAttr = new THREE2.InstancedBufferAttribute(new Float32Array(N), 1);
      alphaAttr.setUsage(THREE2.DynamicDrawUsage);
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
      update(dt, ground3) {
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
          if (g > 0 && ground3) {
            const h3 = ground3(x[i], z[i]) + s0[i] * 0.45;
            if (y[i] < h3) {
              y[i] = h3;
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
          if (own[i] >= 0 && mats) {
            const M2 = own[i] * 16;
            px = mats[M2] * x[i] + mats[M2 + 4] * y[i] + mats[M2 + 8] * z[i] + mats[M2 + 12];
            py = mats[M2 + 1] * x[i] + mats[M2 + 5] * y[i] + mats[M2 + 9] * z[i] + mats[M2 + 13];
            pz = mats[M2 + 2] * x[i] + mats[M2 + 6] * y[i] + mats[M2 + 10] * z[i] + mats[M2 + 14];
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
  function createFx(ctx3) {
    const known = instances.get(ctx3);
    if (known) return known;
    const THREE2 = ctx3.THREE;
    const tc = new THREE2.Color();
    const lin = (hex2, out) => {
      tc.set(hex2).convertSRGBToLinear();
      out[0] = tc.r;
      out[1] = tc.g;
      out[2] = tc.b;
      return out;
    };
    const tmp = [0, 0, 0], tmp2 = [0, 0, 0], rnd = Math.random;
    const tier2 = () => ctx3.perf && ctx3.perf.tier && ctx3.perf.tier.particles || 1;
    const group = new THREE2.Group();
    group.name = "fx";
    ctx3.scene.add(group);
    const halo = makeHaloTexture(THREE2), flameTex = makeFlameTexture(THREE2);
    const mats = new Float32Array(16 * SLOTS);
    const cubes = createParticleSet(THREE2, { geometry: new THREE2.BoxGeometry(1, 1, 1), material: new THREE2.MeshBasicMaterial(), max: 520, gravity: 22, bounce: 0.35, tumble: true });
    const shards = createParticleSet(THREE2, { geometry: new THREE2.TetrahedronGeometry(0.7), material: new THREE2.MeshBasicMaterial(), max: 320, gravity: 20, bounce: 0.3, tumble: true });
    const flames = createParticleSet(THREE2, { geometry: new THREE2.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE2, flameTex, false, false, true), max: 320, billboard: true, lick: true, mats });
    const glows = createParticleSet(THREE2, { geometry: new THREE2.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE2, halo, true, false, false), max: 160, billboard: true, mats });
    const smokeSet = createParticleSet(THREE2, { geometry: new THREE2.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE2, halo, false, true, false), max: 100, billboard: true });
    const sets = [cubes, shards, flames, glows, smokeSet];
    const caps = [520, 320, 320, 160, 100];
    sets.forEach((s, i) => {
      s.mesh.renderOrder = i < 2 ? 2 : 3;
      group.add(s.mesh);
    });
    const flat = (geo, opacity, max) => {
      const mat = new THREE2.MeshBasicMaterial({ color: color(920844), transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const m = new THREE2.InstancedMesh(geo, mat, max);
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
        const st = ctx3.time ? ctx3.time.now : void 0;
        if (st !== void 0 && st === lastAuto) return;
        lastAuto = st;
        if (now - lastExplicit > 0.12) {
          now += dt;
          fx2._step(dt);
        }
      },
      _step(dt) {
        const k = tier2();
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
          e.obj.matrixWorld.toArray(mats, e.slot * 16);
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
          const big = rnd() < 0.35, h3 = e.size * (big ? 0.85 + rnd() * 0.5 : 0.45 + rnd() * 0.4);
          const warm = 0.88 + rnd() * 0.12;
          flames.spawn(e.off.x + (rnd() - 0.5) * e.ext[0], e.off.y, e.off.z + (rnd() - 0.5) * e.ext[1], (rnd() - 0.5) * 0.5, 0.5 + rnd() * 0.6, (rnd() - 0.5) * 0.3, h3, 0.34 + rnd() * 0.3, 1, warm, warm * 0.85, { aspect: 0.46 + rnd() * 0.18, own: e.slot, alpha: big ? 0.95 : 0.85 });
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
        const style = opts && opts.style || "normal", pw = Math.max(0.6, power), k = tier2();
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
            lin(dark ? BLACK2 : CUBE_FIRE[i % 3], tmp);
            const a = rnd() * 6.283, sp = 3 + rnd() * 11 * Math.sqrt(pw);
            cubes.spawn(px + (rnd() - 0.5), py + (rnd() - 0.3), pz + (rnd() - 0.5), Math.cos(a) * sp, 4 + rnd() * 12, Math.sin(a) * sp, 0.25 + rnd() * 0.5, (dark ? 1.6 : 0.9) + rnd() * 0.7, tmp[0], tmp[1], tmp[2]);
          }
        } else {
          const n = Math.ceil(30 * pw * k);
          for (let i = 0; i < n; i++) {
            lin(i % 5 === 4 ? BLACK2 : FIRE[i % 4], tmp);
            const a = rnd() * 6.283, sp = 3 + rnd() * 12 * Math.sqrt(pw);
            shards.spawn(px + (rnd() - 0.5), py + rnd() - 0.3, pz + (rnd() - 0.5), Math.cos(a) * sp, 3 + rnd() * 12, Math.sin(a) * sp, 0.16 + rnd() * 0.4, 0.8 + rnd() * 0.7, tmp[0], tmp[1], tmp[2]);
          }
        }
        fx2.sparks(p, null, Math.ceil(12 * pw));
        fx2.scorch(px, pz, 2.4 * Math.min(pw, 1.8));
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
        n = Math.ceil(n * tier2());
        for (let i = 0; i < n; i++) {
          lin(i & 1 ? 16773800 : 16757575, tmp);
          const sp = 2 + rnd() * 8, a = rnd() * 6.283, nx = normal ? normal.x * sp : 0, nz = normal ? normal.z * sp : 0;
          cubes.spawn(p.x, p.y, p.z, nx + Math.cos(a) * 3, 1 + rnd() * 5, nz + Math.sin(a) * 3, 0.05 + rnd() * 0.06, 0.25 + rnd() * 0.3, tmp[0], tmp[1], tmp[2]);
        }
      },
      /** Débris : palette = couleurs d'écran (hex). opts.style 'cubes' (défaut) ou 'shards' ; opts.speed ; opts.size. */
      debris(p, palette, n = 12, opts) {
        const pal = palette && palette.length ? palette : [10132122], style = opts && opts.style || "cubes", sp0 = opts && opts.speed || 7, sz = opts && opts.size || 1;
        n = Math.ceil(n * tier2());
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
        stamp(scorches, x, (y !== void 0 ? y : fx2.ground(x, z)) + 0.04, z, rnd() * 6.283, size, size);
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
        ctx3.scene.remove(group);
        instances.delete(ctx3);
      }
    };
    const off = ctx3.events && ctx3.events.on ? ctx3.events.on("world:rebase", (p) => {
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
    instances.set(ctx3, fx2);
    return fx2;
  }
  var instances, CUBE_FIRE, FIRE, BLACK2, SLOTS;
  var init_fx = __esm({
    "common/fx/index.js"() {
      init_core();
      init_particles();
      instances = /* @__PURE__ */ new WeakMap();
      CUBE_FIRE = [16437836, 16751140, 14829082];
      FIRE = [16765514, 16747038, 14829082, 16773800];
      BLACK2 = 1710102;
      SLOTS = 8;
    }
  });

  // common/vehicles/materials.js
  function sharedMaterials(THREE2, style) {
    let m = cache3.get(THREE2);
    if (!m) cache3.set(THREE2, m = {});
    if (m[style]) return m[style];
    const paints = /* @__PURE__ */ new Map();
    const shared = {
      fixed: new THREE2.MeshLambertMaterial({ vertexColors: true }),
      lamp: new THREE2.MeshBasicMaterial({ vertexColors: true }),
      wheel: new THREE2.MeshLambertMaterial({ vertexColors: true }),
      /** burn : 0 neuve · 1 roussie · 2 calcinée */
      paint(hex2, burn = 0) {
        const key = hex2 + ":" + burn;
        let p = paints.get(key);
        if (p) return p;
        const col = burn === 0 ? hex2 : burn === 1 ? mix(hex2, 3814706, 0.55) : 1907482;
        p = style === "voxel" ? new THREE2.MeshLambertMaterial({ color: color(col), vertexColors: true }) : new THREE2.MeshPhongMaterial({ color: color(col), vertexColors: true, specular: new THREE2.Color(burn ? 328965 : 2763306), shininess: burn ? 6 : 55 });
        paints.set(key, p);
        return p;
      },
      disc: new THREE2.MeshBasicMaterial({ color: 14014942, transparent: true, opacity: 0.14, depthWrite: false, side: THREE2.DoubleSide }),
      // disque flou des rotors
      halo: /* @__PURE__ */ new Map()
    };
    m[style] = shared;
    return shared;
  }
  var cache3, mix;
  var init_materials = __esm({
    "common/vehicles/materials.js"() {
      init_core();
      cache3 = /* @__PURE__ */ new WeakMap();
      mix = (a, b, k) => {
        const f = (s) => (a >> s & 255) * (1 - k) + (b >> s & 255) * k | 0;
        return f(16) << 16 | f(8) << 8 | f(0);
      };
    }
  });

  // common/vehicles/deform.js
  function createDeformer(meshes, lim) {
    const items2 = meshes.map((m) => {
      const g = m.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array;
      return { g, pos, nor, rest: Float32Array.from(pos), restNor: Float32Array.from(nor), dead: new Uint8Array(pos.length / 3), flag: new Uint8Array(pos.length / 9), hit: [], fn: null, gid: null, groups: null, col: g.attributes.color ? g.attributes.color.array : null, colRest: g.attributes.color ? Float32Array.from(g.attributes.color.array) : null, scuff: false, noScuff: null };
    });
    (lim.scuff || [0]).forEach((i) => {
      if (items2[i] && items2[i].col) items2[i].scuff = true;
    });
    if (lim.glass && items2[1] && items2[1].scuff) {
      const m = new Uint8Array(items2[1].pos.length / 3);
      for (const r of lim.glass) m.fill(1, r.start, r.start + r.count);
      items2[1].noScuff = m;
    }
    const queue = [];
    let total = 0;
    const D = {
      items: items2,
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
        const it = items2[mi];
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
        const it = items2[mi];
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
        for (const it of items2) if (it.scuff) {
          it.col.set(it.colRest);
          it.g.attributes.color.needsUpdate = true;
        }
      },
      /** Remet la tôle en forme : k = 1 → neuve. */
      relax(k) {
        for (const it of items2) {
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
            prepare2(it);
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
    function prepare2(it) {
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
      const phase = hash3(Math.round(cx * 4), Math.round(cy * 4), Math.round(cz * 4)) * 6.283;
      const maxD = lim.maxDepth;
      for (const it of items2) {
        prepare2(it);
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
    const base = PRESETS2[name] || PRESETS2.arcade, h3 = handling || {}, eng = stats ? stats.engine : 3;
    return { ...base, name, kSpeed: (h3.speed ?? 1) * (0.94 + 0.03 * eng), kAccel: (h3.accel ?? 1) * (0.9 + 0.05 * eng), kSteer: h3.steer ?? 1, kGrip: h3.grip ?? 1, mass: h3.mass ?? 1 };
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
    const s = v.state, P2 = v.P, W2 = v.world, d = v.dims, dead = v.destroyed, tank = v.spec.kind === "tank";
    const thrIn = dead ? 0 : clamp5(c.throttle || 0, -1, 1), brk0 = dead ? 0.35 : clamp5(c.brake || 0, 0, 1), st = dead ? 0 : clamp5(c.steer || 0, -1, 1);
    const grounded = s.onGround && !s.flying;
    const hb = !dead && !!c.handbrake && grounded && !tank;
    const brk = s.onGround && !s.flying || dead ? brk0 : 0;
    s.steer += (st - s.steer) * Math.min(1, dt * 7);
    if (!dead && c.fly !== void 0 && P2.fly) s.flying = !!c.fly;
    if (!P2.fly) s.flying = false;
    s.dashing = !dead && P2.dash && !!c.dash;
    if (W2 && W2.surface && s.onGround && !s.flying) {
      const dx = s.x - v._sx, dz = s.z - v._sz;
      if (!(dx * dx + dz * dz < 1.44) || v._sn++ > 12) {
        v._sx = s.x;
        v._sz = s.z;
        v._sn = 0;
        let nm = W2.surface(s.x, s.z);
        nm = ALIAS[nm] || nm;
        s.surface = SURF[nm] ? nm : "road";
      }
    } else if (!W2 || !W2.surface) s.surface = "road";
    const base = SURF[s.surface] || SURF.road, K2 = P2.terrain ?? 1, steep = clamp5(Math.hypot(v.gx || 0, v.gz || 0) * 0.9, 0, 0.55) * K2;
    const surf = [mixTo(base[0], K2) * (1 - steep * 0.6), mixTo(base[1], K2) * (1 - steep), mixTo(base[2], K2), 1 + (base[3] - 1) * K2];
    s.grip = surf[0];
    const road = s.surface === "road", air = !s.onGround || s.flying;
    const fx2 = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    let rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let vf = s.vx * fx2 + s.vz * fz, vl = s.vx * rx + s.vz * rz;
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
    const sf = clamp5(vf / 6, -1, 1), drift = hb && vf > 8;
    s.drifting = drift;
    let target;
    if (tank) target = -s.steer * 1.05 * (1 - 0.35 * Math.min(1, Math.abs(vf) / 12));
    else {
      const fall = P2.inertia ? 1 / (1 + Math.abs(vf) / P2.steerFalloff) : 1 / (1 + Math.abs(vf) / (s.dashing ? 160 : P2.steerFalloff));
      target = -s.steer * P2.steerRate * P2.kSteer * sf * fall * (drift ? P2.driftYaw : 1) * (0.55 + 0.45 * surf[0]) / (P2.inertia ? Math.sqrt(P2.mass) : 1) * (s.flying && P2.flyTurn ? P2.flyTurn : 1);
    }
    target += v.pull * clamp5(vf / 20, -1, 1);
    s.yawVel += (target - s.yawVel) * Math.min(1, dt / P2.yawTau);
    s.yaw += s.yawVel * dt * (air ? 0.25 : 1);
    const fx22 = -Math.sin(s.yaw), fz2 = -Math.cos(s.yaw);
    rx = Math.cos(s.yaw);
    rz = -Math.sin(s.yaw);
    vf = s.vx * fx22 + s.vz * fz2;
    vl = s.vx * rx + s.vz * rz;
    let maxV = (road ? P2.maxRoad : Math.min(P2.maxRoad, Math.max(P2.maxOff, P2.maxRoad * 0.8)) * surf[2]) * P2.kSpeed * perf * (wantNit ? P2.nitroMax : 1);
    let acc2 = (wantNit ? P2.nitroAccel : P2.accel) * P2.kAccel * perf * (0.3 + 0.7 * surf[1]) / (P2.inertia ? Math.sqrt(P2.mass) : 1);
    if (s.flying) {
      const roadV = P2.maxRoad * P2.kSpeed * perf * (wantNit ? P2.nitroMax : 1);
      maxV = Math.max(wantNit ? 260 : 120, roadV * 1.6);
      acc2 = wantNit ? 90 : 50;
      if (s.speed < roadV * 1.6) acc2 = Math.max(acc2, roadV * 0.7);
    }
    if (s.dashing) {
      maxV = 190;
      acc2 = 160;
      thr = 1;
    }
    if (s.surface === "water") maxV = Math.min(maxV, 14);
    const onWheels = !air;
    s.braking = onWheels && thr < 0 && vf > 0.5;
    s.reversing = onWheels && thr < 0 && vf < -0.5;
    if (air && !wantNit && !s.dashing && !s.flying) thr = 0;
    if (thr > 0) vf += acc2 * Math.pow(Math.max(0, 1 - vf / maxV), P2.accelTaper || 1) * dt;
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
    if (P2.speedGripLoss && !hb) grip *= 1 - P2.speedGripLoss * clamp5(Math.abs(vf) / 55, 0, 1);
    vl *= Math.exp(-grip * dt);
    s.vx = fx22 * vf + rx * vl;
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
      if (W2 && W2.blocked) {
        const h3 = collide(v, alt);
        if (h3 && (!hit || h3.sev > hit.sev)) hit = { ...h3 };
      }
    }
    vf = s.vx * fx22 + s.vz * fz2;
    s.speed = vf;
    s.wheelAng -= vf * dt / (v.spec.wheelR || 0.34);
    vertical(v, dt, c, fx22, fz2, rx, rz, vf);
    return hit;
  }
  function collide(v, alt) {
    const s = v.state, W2 = v.world, d = v.dims, r = Math.max(0.45, d.width * 0.46);
    const n = clamp5(Math.ceil(d.length / (1.7 * r)), 2, 5), z0 = d.zFront + r, z1 = d.zBack - r, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    let best = null;
    for (let i = 0; i < n; i++) {
      const zl = z0 + (z1 - z0) * (i / (n - 1));
      let cx = s.x + sn * zl, cz = s.z + cs * zl;
      let b = W2.blocked(cx, cz, r, alt);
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
          if (!W2.blocked(cx + dx * (r + 0.5), cz + dz * (r + 0.5), r * 0.5, alt)) {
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
        if (!W2.blocked(cx, cz, r, alt)) break;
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
  function groundVy(s, G3, dt) {
    const sp = Math.hypot(s.vx, s.vz);
    if (!G3 || sp < 0.5) return 0;
    const d = 0.4 / sp;
    return clamp5((G3(s.x + s.vx * d, s.z + s.vz * d) - G3(s.x - s.vx * d, s.z - s.vz * d)) / (2 * d), -40, 40);
  }
  function vertical(v, dt, c, fx2, fz, rx, rz, vf) {
    const s = v.state, P2 = v.P, W2 = v.world, d = v.dims, G3 = W2 && W2.groundAt ? W2.groundAt : null;
    const hw = d.track * 0.95, hl = d.wheelBase / 2;
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    let hFL = 0, hFR = 0, hRL = 0, hRR = 0;
    if (G3) {
      const gx = (lx, lz) => G3(s.x + rx * lx + sn * lz, s.z + rz * lx + cs * lz);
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
      if (G3) for (let k2 = 25; k2 <= 200; k2 += 25) top = Math.max(top, G3(s.x + fx2 * k2, s.z + fz * k2));
      const want = Math.max(top - gh, 0) + 1.8, na = s.y - gh + (want - (s.y - gh)) * Math.min(1, dt * 6);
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
        s.vy = groundVy(s, G3, dt);
      }
    } else {
      s.vy -= P2.gravity * dt;
      s.y += s.vy * dt;
      if (s.y <= gh) {
        const vg = groundVy(s, G3, dt);
        s.landed = Math.max(0, vg - s.vy);
        s.y = gh;
        s.vy = vg;
        s.onGround = true;
      }
    }
    s.alt = s.y - gh;
    const k = Math.min(1, dt * 12), ground3 = clamp5(1 - s.alt / 3, 0, 1);
    const wbase = Math.max(1, d.wheelBase);
    const tp = Math.atan2(hF - hR, wbase) * ground3 + clamp5(s.vy / Math.max(30, Math.abs(vf)), -0.6, 0.6) * (1 - ground3);
    let tr = Math.atan2(hRt - hL, hw * 2) * ground3 + s.steer * 0.45 * (1 - ground3);
    if (v.spec.bike) tr = -s.steer * 0.5 * clamp5(Math.abs(vf) / 15, 0, 1) + tr * 0.3;
    else if (s.flying) tr = -s.steer * 0.5;
    s.pitch += (tp - s.pitch) * k;
    s.roll += (tr - s.roll) * k;
  }
  function stepHeli(v, dt, c) {
    const s = v.state, P2 = v.P, W2 = v.world, dead = v.destroyed, G3 = W2 && W2.groundAt;
    const thr = dead ? 0 : clamp5(c.throttle || 0, -1, 1), st = dead ? 0 : clamp5(c.steer || 0, -1, 1);
    const lift = dead ? -1 : c.lift !== void 0 ? c.lift : (c.nitro ? 1 : 0) - (c.handbrake ? 1 : 0);
    s.steer += (st - s.steer) * Math.min(1, dt * 5);
    s.yawVel += (-s.steer * 1.6 - s.yawVel) * Math.min(1, dt * 4);
    s.yaw += s.yawVel * dt;
    const fx2 = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let vf = s.vx * fx2 + s.vz * fz, vl = s.vx * rx + s.vz * rz;
    s.braking = thr < 0 && vf > 0.5;
    s.reversing = thr < 0 && vf < -0.5;
    const maxV = 52 * P2.kSpeed * v.perfK;
    vf += (thr > 0 ? 26 * Math.max(0, 1 - vf / maxV) : thr < 0 ? -32 : 0) * dt;
    vf -= vf * (thr === 0 ? 0.55 : 0.12) * dt;
    vl *= Math.exp(-2.2 * dt);
    s.vx = fx2 * vf + rx * vl;
    s.vz = fz * vf + rz * vl;
    s.targetAlt = clamp5(s.targetAlt + lift * 14 * dt, 1.5, 70);
    let hit = null;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    if (W2 && W2.blocked && s.alt < 12) hit = collide(v, s.alt);
    const gh = G3 ? G3(s.x, s.z) : 0, want = gh + (dead ? 0 : s.targetAlt);
    s.vy = clamp5((want - s.y) * 1.6, -12, 12);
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
    s.pitch += (-thr * 0.22 - clamp5(vf / 200, -0.2, 0.2) - s.pitch) * k;
    s.roll += (-s.steer * 0.4 - s.roll) * k;
    s.rotorSpeed = (dead ? 4 : 38) * (1 - (dead && s.onGround ? 0.8 : 0));
    s.rotor += dt * s.rotorSpeed;
    return hit;
  }
  var clamp5, PRESETS2, SURF, ALIAS, mixTo, tmpHit;
  var init_physics = __esm({
    "common/vehicles/physics.js"() {
      clamp5 = (v, a, b) => v < a ? a : v > b ? b : v;
      PRESETS2 = {
        // durability : { hp : multiplicateur de points de vie, dmg : multiplicateur des pertes } ; terrain : force de l'effet du sol (0 = aucun, 1 = plein)
        arcade: { maxRoad: 62, maxOff: 46, accel: 30, nitroAccel: 70, nitroMax: 1.45, revMax: 16, brake: 55, steerRate: 2.5, steerFalloff: 42, yawTau: 0.07, latRoad: 9, latOff: 5, latDrift: 1.1, drag: 0.035, driftYaw: 2.1, restitution: 0.25, jumpV: 9, gravity: 30, nitro: true, slope: 4.4, hpMul: 1.8, dmgMul: 0.6, terrain: 0.6, airSpin: true, airPitch: 4.8, airRoll: 5.6, airYaw: 2.6 },
        realistic: { maxRoad: 76, maxOff: 44, accel: 11, accelTaper: 0.8, nitroAccel: 11, nitroMax: 1, revMax: 11, brake: 17, steerRate: 1.8, steerFalloff: 32, yawTau: 0.18, latRoad: 6.8, latOff: 3.4, latDrift: 0.9, drag: 0.028, driftYaw: 1.5, restitution: 0.12, jumpV: 0, gravity: 14, nitro: false, slope: 6, speedGripLoss: 0.35, inertia: true, hpMul: 2, dmgMul: 0.55, terrain: 1, airSpin: false },
        goofy: { maxRoad: 72, maxOff: 46, accel: 38, nitroAccel: 85, nitroMax: 1.5, revMax: 17, brake: 50, steerRate: 2.1, steerFalloff: 38, yawTau: 0.03, latRoad: 7.5, latOff: 3.5, latDrift: 0.8, drag: 0.04, driftYaw: 2.2, restitution: 0.4, jumpV: 11, gravity: 32, nitro: true, slope: 4.4, crest: 0.3, flyTurn: 2.6, fly: true, dash: true, hpMul: 2.4, dmgMul: 0.5, terrain: 0.35, airSpin: true, airPitch: 5.4, airRoll: 6.6, airYaw: 3 }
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
      ALIAS = { rock: "dirt", gravel: "dirt", mud: "dirt", beach: "sand", desert: "sand", savanna: "dirt", asphalt: "road", concrete: "road", city: "road" };
      mixTo = (v, k) => 1 + (v - 1) * k;
      tmpHit = { sev: 0, nx: 0, nz: 0, px: 0, py: 0, pz: 0 };
    }
  });

  // common/vehicles/weapons.js
  function weaponSystem(ctx3) {
    let sys = systems.get(ctx3);
    if (sys) return sys;
    const THREE2 = ctx3.THREE, N = 256, fx2 = createFx(ctx3), extra = [];
    const mesh = new THREE2.InstancedMesh(new THREE2.BoxGeometry(1, 1, 1), new THREE2.MeshBasicMaterial(), N);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.setColorAt(0, new THREE2.Color(1, 1, 1));
    mesh.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE2.DynamicDrawUsage);
    mesh.renderOrder = 3;
    ctx3.scene.add(mesh);
    const P2 = Array.from({ length: N }, () => ({ on: false })), m4 = new THREE2.Matrix4(), q = new THREE2.Quaternion(), pos = new THREE2.Vector3(), sc = new THREE2.Vector3(), zf = new THREE2.Vector3(0, 0, 1), dv = new THREE2.Vector3(), cc = new THREE2.Color();
    let ptr = 0;
    const circ = [];
    function circlesOf(v) {
      const s = v.state, d = v.dims, rad = Math.max(0.45, d.width * 0.44), n = clamp6(Math.ceil(d.length / (1.6 * rad)), 2, 5), z0 = d.zFront + rad, z1 = d.zBack - rad, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
      circ.length = 0;
      for (let i = 0; i < n; i++) {
        const zl = z0 + (z1 - z0) * (i / (n - 1));
        circ.push(s.x + sn * zl, s.z + cs * zl, rad);
      }
      return circ;
    }
    function hurtAt2(t, hp, info) {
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
      const owner = p.owner, R2 = p.splash;
      if (ctx3.events) ctx3.events.emit("weapon:hit", { vehicle: owner, weapon: p.weapon, kind: p.kind, point: { x, y, z }, splash: R2 });
      fx2.explosion({ x, y: y - 0.4, z }, p.kind === "shell" ? 0.9 : 0.6, { style: owner && owner.style === "voxel" ? "cubes" : "normal" });
      for (const t of targetsNear(x, y, z, R2 + 4, owner, near)) {
        const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) - (t.isVehicle ? t.v.dims.width * 0.5 : t.r || 0.5);
        if (d > R2) continue;
        const k = 1 - clamp6(d, 0, R2) / R2, hp = p.dmg * (0.35 + 0.65 * k), info = { point: { x: t.x, y: t.y + 0.7, z: t.z }, normal: { x: dx / (Math.hypot(dx, dz) || 1), y: 0.2, z: dz / (Math.hypot(dx, dz) || 1) }, source: owner, weapon: p.weapon, kind: p.kind };
        const was = t.isVehicle ? t.v.destroyed : false;
        hurtAt2(t, hp, info);
        if (t.isVehicle) {
          const s = t.v.state, nn = Math.hypot(dx, dz) || 1, imp = 14 * k / Math.sqrt(t.v.mass);
          s.vx += dx / nn * imp;
          s.vz += dz / nn * imp;
          if (s.onGround) s.vy = Math.max(s.vy, imp * 0.25);
        }
        if (ctx3.events && t.isVehicle && !was && t.v.destroyed) ctx3.events.emit("weapon:kill", { vehicle: owner, target: t.v, weapon: p.weapon });
      }
    }
    function impact(p, x, y, z, hit) {
      if (p.splash > 0) explode(p, x, y, z, 0, 0);
      else fx2.sparks({ x, y, z }, hit.normal || null, 4);
      if (!hit.target) return;
      const t = hit.target, info = { point: { x, y, z }, normal: hit.normal || { x: 0, y: 0, z: 0 }, source: p.owner, weapon: p.weapon, kind: p.kind }, was = t.isVehicle ? t.v.destroyed : false;
      if (p.splash <= 0 || true) hurtAt2(t, p.splash > 0 ? p.dmg : p.dmg, info);
      if (ctx3.events) ctx3.events.emit("weapon:hit", { vehicle: p.owner, weapon: p.weapon, kind: p.kind, target: t.isVehicle ? t.v : t.ref || t, point: { x, y, z }, damage: p.dmg });
      if (ctx3.events && t.isVehicle && !was && t.v.destroyed) ctx3.events.emit("weapon:kill", { vehicle: p.owner, target: t.v, weapon: p.weapon });
    }
    function testSegment(p, x1, y1, z1) {
      const owner = p.owner, W2 = owner && owner.world, dx = x1 - p.x, dy = y1 - p.y, dz = z1 - p.z, len = Math.hypot(dx, dy, dz), steps = Math.max(1, Math.ceil(len / 1.2));
      let have = false;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, x = p.x + dx * t, y = p.y + dy * t, z = p.z + dz * t, gh = W2 && W2.groundAt ? W2.groundAt(x, z) : 0;
        if (y < gh + 0.05) return { x, y: gh + 0.05, z, hit: { normal: { x: 0, y: 1, z: 0 } } };
        if (W2 && W2.blocked && !p.noWall) {
          const b = W2.blocked(x, z, 0.15, y - gh);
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
      nearestAhead(x, z, dx, dz, range, cone2, owner) {
        let best = null;
        const cs = Math.cos(cone2);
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
        const st = ctx3.time ? ctx3.time.now : void 0;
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
            fx2.flameBit(pos, 0.45, dv.x * 4, dv.y * 4, dv.z * 4);
          }
          if (p.grav) p.vy -= p.grav * dt;
          const x1 = p.x + p.vx * dt, y1 = p.y + p.vy * dt, z1 = p.z + p.vz * dt, h3 = testSegment(p, x1, y1, z1);
          if (h3) {
            impact(p, h3.x, h3.y, h3.z, h3.hit);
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
        ctx3.scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
        systems.delete(ctx3);
      }
    };
    systems.set(ctx3, sys);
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
  function buildModel(THREE2, type, L, v) {
    const d = v._R.tpl.dims, B2 = (c, s, hex2, tag) => boxPart(THREE2, c, s, hex2, tag || "", "fixed"), root2 = new THREE2.Group(), muzzles = [], spin = [];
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
    let turret2 = null;
    if (type === "mitrailleuse") {
      root2.add(mk([B2([0, 0.07, 0], [0.46, 0.14, 0.46], GUN.dark)]));
      turret2 = new THREE2.Group();
      turret2.position.y = 0.14;
      root2.add(turret2);
      const nb = L < 3 ? 1 : L < 5 ? 2 : 3, bl = 0.95 + 0.06 * L, parts = [B2([0, 0.13, 0.05], [0.3, 0.24, 0.55], GUN.color), B2([0.2, 0.1, 0.12], [0.14, 0.16, 0.3], GUN.olive)];
      if (L >= 2) parts.push(B2([0, 0.17, -0.22], [0.52, 0.28, 0.05], GUN.dark));
      for (let i = 0; i < nb; i++) {
        const x = (i - (nb - 1) / 2) * 0.1;
        parts.push(B2([x, 0.14, -0.3 - bl / 2], [0.05, 0.05, bl], GUN.steel), B2([x, 0.14, -0.3 - bl], [0.08, 0.08, 0.1], GUN.dark));
        muzzles.push(new THREE2.Vector3(x, 0.14, -0.35 - bl));
      }
      turret2.add(mk(parts));
    } else if (type === "roquettes") {
      const t = [1, 2, 3, 4, 4][L - 1], parts = [];
      for (const sx of [-1, 1]) {
        parts.push(B2([sx * 0.5, 0.2, -0.1], [0.34 + (t > 2 ? 0.1 : 0), 0.3 + (t > 1 ? 0.12 : 0), 1], GUN.olive));
        for (let i = 0; i < t; i++) {
          const cx = sx * 0.5 + (t > 2 ? (i % 2 - 0.5) * 0.18 : 0), cy = 0.2 + (t > 1 ? i < 2 || t === 2 ? i % 2 ? 0.1 : -0.1 : -0.04 : 0) + (t > 2 && i >= 2 ? 0.14 : 0);
          parts.push(B2([cx, cy, -0.62], [0.1, 0.1, 0.16], GUN.red));
          muzzles.push(new THREE2.Vector3(cx, cy, -0.72));
        }
      }
      root2.add(mk(parts));
    } else if (type === "canon") {
      root2.add(mk([B2([0, 0.06, 0], [0.8, 0.12, 0.8], GUN.dark)]));
      turret2 = new THREE2.Group();
      turret2.position.y = 0.12;
      root2.add(turret2);
      const bl = 1.5 + 0.22 * L, parts = [B2([0, 0.26, 0.05], [0.56, 0.34, 0.66], GUN.color), B2([0, 0.3, -0.34], [0.64, 0.4, 0.06], GUN.dark)];
      const barrel = new THREE2.Group();
      barrel.position.set(0, 0.3, -0.3);
      barrel.rotation.x = 0.12;
      turret2.add(barrel);
      barrel.add(mk([B2([0, 0, -bl / 2], [0.2, 0.2, bl], GUN.steel), B2([0, 0, -bl], [0.3, 0.3, 0.26], GUN.dark), B2([0, 0, -bl * 0.3], [0.28, 0.28, 0.2], GUN.color)]));
      muzzles.push(new THREE2.Vector3(0, 0, -bl - 0.2));
      turret2.add(mk(parts));
      turret2.userData.barrel = barrel;
    } else if (type === "lames") {
      const r = 0.4 + 0.05 * L;
      for (const sx of [-1, 1]) {
        const arm = mk([B2([sx * (d.width / 2 + 0.04), 0.5, 0], [0.12, 0.1, 0.5], GUN.dark)]);
        root2.add(arm);
        const disc = mk([cylPart(THREE2, [0, 0, 0], r, 0.06, 12, GUN.steel), cylPart(THREE2, [0, 0, 0], r * 0.55, 0.1, 6, GUN.dark), cylPart(THREE2, [0, 0, 0], r * 0.2, 0.14, 6, 14014942), ...[0, 1, 2, 3, 4, 5].map((i) => B2([0, Math.sin(i * 1.047) * r * 1.02, Math.cos(i * 1.047) * r * 1.02], [0.05, 0.12, 0.12], 13028562))]);
        const g = new THREE2.Group();
        g.position.set(sx * (d.width / 2 + 0.22), 0.5, 0);
        g.add(disc);
        root2.add(g);
        spin.push(g);
      }
    } else if (type === "pointes") {
      const n = 5 + L, parts = [B2([0, 0.36, -0.1], [d.width * 0.92, 0.14, 0.18], GUN.dark)], sl = 0.35 + 0.06 * L;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (d.width * 0.84 / (n - 1));
        parts.push(B2([x, 0.36, -0.2 - sl / 2], [0.09, 0.09, sl], 13028562), B2([x, 0.36, -0.2 - sl - 0.04], [0.04, 0.04, 0.1], 15264750));
      }
      root2.add(mk(parts));
    }
    return { root: root2, turret: turret2, muzzles, spin };
  }
  function createWeapon(ctx3, v, type, opts = {}) {
    const THREE2 = ctx3.THREE, sys = weaponSystem(ctx3), fx2 = createFx(ctx3), S3 = WEAPON_STATS[type];
    if (!S3) throw new Error("Arme inconnue : \xAB " + type + " \xBB. Disponibles : " + WEAPON_TYPES.join(", "));
    const w = {
      type,
      slot: opts.slot || DEFAULT_SLOT[type],
      level: clamp6(opts.level | 0 || 1, 1, 5),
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
        for (const k of Object.keys(S3)) o[k] = Array.isArray(S3[k]) && k !== "cost" ? S3[k][w.level - 1] : S3[k];
        return o;
      },
      upgradeCost() {
        return w.level >= 5 ? null : S3.cost[w.level - 1];
      },
      get passive() {
        return type === "lames" || type === "pointes";
      }
    };
    let lastAimRange = 0, model = null;
    const wp = new THREE2.Vector3(), wd = new THREE2.Vector3(), tq = new THREE2.Quaternion(), muz = new THREE2.Vector3();
    function build3() {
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
      if (ctx3.events) ctx3.events.emit("weapon:reload", { vehicle: v, weapon: w });
      return true;
    };
    w.upgrade = function upgrade() {
      if (w.level >= 5) return w.level;
      w.level++;
      build3();
      return w.level;
    };
    w.fire = function fire2() {
      if (w.passive || w.reloading > 0 || w.cd > 0) return false;
      if (w.ammo <= 0) {
        if (ctx3.events) ctx3.events.emit("weapon:empty", { vehicle: v, weapon: w });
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
        const g = 14, vv = st.speed, h3 = Math.hypot(wd.x, wd.z) || 1, lock = lastAimRange > 0 ? { d: lastAimRange } : sys.nearestAhead(muz.x, muz.z, wd.x / h3, wd.z / h3, st.range, 0.25, v);
        if (lock) {
          const th = 0.5 * Math.asin(clamp6(g * lock.d / (vv * vv), 0, 1));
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
      if (ctx3.events) ctx3.events.emit("weapon:fire", { vehicle: v, weapon: w, type, point: { x: muz.x, y: muz.y, z: muz.z } });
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
        w.aim += clamp6(dd, -6 * dt, 6 * dt);
        model.turret.rotation.y = w.aim;
        if (type === "canon") {
          lastAimRange = c.aimRange || 0;
          if (c.aimPitch !== void 0) model.turret.userData.barrel.rotation.x = clamp6(c.aimPitch, 0, 0.7);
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
    build3();
    w.ammo = w.mag;
    return w;
  }
  var clamp6, WEAPON_TYPES, DEFAULT_SLOT, GUN, WEAPON_STATS, systems;
  var init_weapons = __esm({
    "common/vehicles/weapons.js"() {
      init_fx();
      init_geo();
      clamp6 = (v, a, b) => v < a ? a : v > b ? b : v;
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
  function vehicleCollisions(ctx3) {
    let r = regs.get(ctx3);
    if (r) return r;
    const set = /* @__PURE__ */ new Set(), cool = /* @__PURE__ */ new Map();
    const tmp = { x: 0, y: 0, z: 0 }, nrm = { x: 0, y: 0, z: 0 };
    function circles(v, out) {
      const s = v.state, d = v.dims, rad = Math.max(0.45, d.width * 0.44), n = clamp7(Math.ceil(d.length / (1.6 * rad)), 2, 5), z0 = d.zFront + rad, z1 = d.zBack - rad, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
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
      const ma = a.mass, mb2 = b.mass, tot = ma + mb2, ia = 1 / ma, ib = 1 / mb2;
      const pa = best * (mb2 / tot) * 1.02, pb = best * (ma / tot) * 1.02;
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
        const key = a.group.id < b.group.id ? a.group.id + ":" + b.group.id : b.group.id + ":" + a.group.id, t = cool.get(key) || 0;
        if (-vn2 > 1.5 && t <= 0) {
          cool.set(key, 0.2);
          const px = (ca[bi].x + cb[bj].x) / 2, pz = (ca[bi].z + cb[bj].z) / 2;
          tmp.x = px;
          tmp.y = (sa.y + sb.y) / 2 + 0.6;
          tmp.z = pz;
          nrm.x = nx;
          nrm.y = 0;
          nrm.z = nz;
          a.ram(b, tmp, nrm, -vn2);
          if (ctx3.events) ctx3.events.emit("vehicle:collision", { a, b, relSpeed: -vn2, point: { x: px, y: tmp.y, z: pz } });
        }
      }
      a.group.position.set(sa.x, a.group.position.y, sa.z);
      b.group.position.set(sb.x, b.group.position.y, sb.z);
    }
    const wsys = weaponSystem(ctx3);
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
        const list2 = [...set];
        for (let i = 0; i < list2.length; i++) for (let j = i + 1; j < list2.length; j++) pair(list2[i], list2[j], dt);
      },
      /** Explosion en (x, y, z) : blesse et repousse les voisins (chute linéaire jusqu'à `radius`). from = le véhicule qui explose (épargné). */
      splash(x, y, z, radius, maxImpulse, from) {
        for (const v of set) {
          if (v === from) continue;
          const s = v.state, dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) - v.dims.width * 0.5;
          if (d > radius) continue;
          const k = 1 - clamp7(d, 0, radius) / radius, imp = maxImpulse * k, nx = dx / (Math.hypot(dx, dz) || 1), nz = dz / (Math.hypot(dx, dz) || 1);
          s.vx += nx * imp * 0.6 / Math.sqrt(v.mass);
          s.vz += nz * imp * 0.6 / Math.sqrt(v.mass);
          if (s.onGround) s.vy = Math.max(s.vy, imp * 0.18 / Math.sqrt(v.mass));
          v.damage({ point: { x: s.x - nx * v.dims.width * 0.4, y: s.y + 0.7, z: s.z - nz * v.dims.width * 0.4 }, normal: { x: nx, y: 0.2, z: nz }, impulse: imp });
        }
      }
    };
    regs.set(ctx3, r);
    return r;
  }
  var regs, clamp7;
  var init_collisions = __esm({
    "common/vehicles/collisions.js"() {
      init_weapons();
      regs = /* @__PURE__ */ new WeakMap();
      clamp7 = (v, a, b) => v < a ? a : v > b ? b : v;
    }
  });

  // common/vehicles/damage.js
  function installDamage(R2) {
    const { THREE: THREE2, ctx: ctx3, v, tpl: tpl2, fx: fx2 } = R2;
    const tmpP = new THREE2.Vector3(), tmpN = new THREE2.Vector3(), tmpQ = new THREE2.Quaternion(), tmpC = new THREE2.Vector3(), tmpB = new THREE2.Vector3();
    const sizeK = clamp8(Math.sqrt(tpl2.dims.length / 4.2), 0.7, 1.5), W2 = tpl2.dims.width;
    const center = new THREE2.Vector3(0, tpl2.dims.height * 0.45, (tpl2.dims.zFront + tpl2.dims.zBack) / 2);
    const partCenters = {};
    if (tpl2.glb) {
      for (const tag of DETACH) if (tpl2.anchors[tag]) partCenters[tag] = new THREE2.Vector3(...tpl2.anchors[tag]);
    }
    for (const tag of DETACH) {
      if (tpl2.glb) break;
      for (const [li, name] of R2.layerNames.entries()) {
        for (const r of tpl2.layers[name].regions.get(tag) || []) {
          const it = R2.deformer.items[li];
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
      R2.glassState = state;
      const L = tpl2.layers.fixed, it = R2.deformer.items[1], c = new THREE2.Color().set(state === "ok" && tpl2.glassHex !== void 0 ? tpl2.glassHex : GLASS_COL[state]).convertSRGBToLinear();
      for (const r of L.regions.get("glass") || []) {
        const col = R2.meshes.fixed.geometry.attributes.color;
        for (let i = r.start; i < r.start + r.count; i++) {
          const t = i / 3 | 0, h3 = Math.sin(t * 12.9898 + 4.1414) * 43758.5453, f = state === "cracked" ? 0.55 + 0.9 * (h3 - Math.floor(h3)) : 1;
          col.setXYZ(i, Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f));
        }
        col.needsUpdate = true;
      }
    }
    function debrisParts(tag) {
      const d = tpl2.dims, W22 = d.width, paintHex = tpl2.paintable ? v.color : 13620184, B2 = (c, sz, hex2) => boxPart(THREE2, c, sz, hex2, "", "fixed");
      if (tag === "hood") return [B2([0, 0, 0], [W22 * 0.62, 0.05, 0.95], paintHex), B2([0, 0.04, 0], [W22 * 0.3, 0.03, 0.4], 2763825)];
      if (tag.startsWith("door")) return [B2([0, 0, 0], [0.06, 0.62, 1], paintHex), B2([0, 0.26, 0], [0.07, 0.24, 0.8], 989992)];
      if (tag.startsWith("bumper")) return [B2([0, 0, 0], [W22 * 0.8, 0.2, 0.18], 1382170), B2([0, 0.02, 0.05], [W22 * 0.7, 0.08, 0.1], 9278617)];
      return [B2([0, 0, 0], [0.16, 0.12, 0.08], 1382170)];
    }
    function detachGlb(tag, push, power) {
      if (v.parts[tag] === false || !tpl2.anchors[tag]) return false;
      const a2 = assemble(debrisParts(tag), THREE2), geo = new THREE2.BufferGeometry();
      geo.setAttribute("position", new THREE2.BufferAttribute(a2.pos, 3));
      geo.setAttribute("normal", new THREE2.BufferAttribute(a2.nor, 3));
      geo.setAttribute("color", new THREE2.BufferAttribute(a2.col, 3));
      geo.computeBoundingSphere();
      const g = new THREE2.Group(), m = new THREE2.Mesh(geo, R2.mats.fixed);
      m.castShadow = true;
      g.add(m);
      const a = tpl2.anchors[tag];
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(a[0], a[1], a[2])));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      if (tag.endsWith("_l")) g.rotateY(Math.PI);
      ctx3.scene.add(g);
      tmpB.set(a[0], a[1], a[2]).sub(center).normalize().applyQuaternion(v.group.getWorldQuaternion(tmpQ));
      const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
      R2.bits.push({ obj: g, geos: [geo], vel: new THREE2.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE2.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
      trimBits();
      v.parts[tag] = false;
      return true;
    }
    function detach(tag, push, power) {
      if (tpl2.glb) return detachGlb(tag, push, power);
      const parts = [];
      for (const [li, name] of R2.layerNames.entries()) {
        const meshes = R2.meshes[name], it = R2.deformer.items[li];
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
        const geo = new THREE2.BufferGeometry(), P2 = new Float32Array(r.count * 3), N = new Float32Array(r.count * 3);
        for (let i = 0; i < r.count; i++) {
          P2[i * 3] = it.pos[(r.start + i) * 3] - cx;
          P2[i * 3 + 1] = it.pos[(r.start + i) * 3 + 1] - cy;
          P2[i * 3 + 2] = it.pos[(r.start + i) * 3 + 2] - cz;
        }
        N.set(it.nor.subarray(r.start * 3, (r.start + r.count) * 3));
        geo.setAttribute("position", new THREE2.BufferAttribute(P2, 3));
        geo.setAttribute("normal", new THREE2.BufferAttribute(N, 3));
        geo.setAttribute("color", new THREE2.BufferAttribute(R2.meshes[name].geometry.attributes.color.array.slice(r.start * 3, (r.start + r.count) * 3), 3));
        geo.computeBoundingSphere();
        geos.push(geo);
        const m = new THREE2.Mesh(geo, R2.meshes[name].material);
        m.castShadow = name === "paint";
        g.add(m);
      }
      for (const { li, r } of parts) R2.deformer.kill(li, r.start, r.count, cx, cy, cz);
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(cx, cy, cz)));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      ctx3.scene.add(g);
      tmpB.set(cx, cy, cz).sub(center).normalize().applyQuaternion(g.quaternion);
      const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
      R2.bits.push({ obj: g, geos, vel: new THREE2.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE2.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
      trimBits();
      v.parts[tag] = false;
      return true;
    }
    function trimBits() {
      while (R2.bits.length > 12) freeBit(R2.bits.shift());
    }
    function freeBit(b) {
      ctx3.scene.remove(b.obj);
      if (b.geos) for (const g of b.geos) g.dispose();
    }
    function loseWheel(i, push) {
      const w = R2.wheels[i];
      if (!w || w.lost) return false;
      w.lost = true;
      w.pivot.visible = false;
      v.wheelsLost++;
      {
        const sg = R2.sag;
        sg.tr += (w.x < 0 ? 1 : -1) * 0.06;
        sg.tp += w.front ? -0.045 : 0.035;
        sg.ty -= 0.07;
      }
      const g = new THREE2.Group(), m = new THREE2.Mesh(w.mesh.geometry, w.mesh.material);
      g.add(m);
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(w.x, w.r, w.z)));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      ctx3.scene.add(g);
      const s = v.state, side = w.x < 0 ? -1 : 1;
      tmpB.set(side, 0, 0).applyQuaternion(g.quaternion);
      R2.bits.push({ obj: g, geos: null, vel: new THREE2.Vector3(s.vx * 0.9 + tmpB.x * (push || 3), 4 + Math.random() * 4, s.vz * 0.9 + tmpB.z * (push || 3)), spin: new THREE2.Vector3(side * 14, (Math.random() - 0.5) * 4, 0), age: 0, still: false });
      trimBits();
      return true;
    }
    function startFire(size) {
      if (R2.flame) {
        R2.flame.setSize(size);
        return;
      }
      R2.flame = fx2.flame(R2.hoodAnchor, null, size, { extent: R2.hoodExtent });
    }
    function setBurn(level) {
      if (R2.burn === level) return;
      R2.burn = level;
      R2.meshes.paint.material = R2.mats.paint(v.color, level);
      if (tpl2.glb) {
        const col = R2.meshes.fixed.geometry.attributes.color, src = tpl2.layers.fixed.col, k = level === 0 ? 1 : level === 1 ? 0.6 : 0.28, glass = tpl2.layers.fixed.regions.get("glass") || [];
        const isGlass = (i) => glass.some((r) => i >= r.start && i < r.start + r.count);
        for (let i = 0; i < src.length / 3; i++) if (!isGlass(i)) col.setXYZ(i, src[i * 3] * k, src[i * 3 + 1] * k, src[i * 3 + 2] * k);
        col.needsUpdate = true;
      }
    }
    function lampsOff() {
      R2.lampsForced = true;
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
      const depth = clamp8((0.03 + impulse * 7e-3) * sizeK, 0.04, R2.maxDepth), radius = clamp8((0.42 + impulse * 0.016) * sizeK, 0.45, 1.1);
      if (impulse < 4.5 && !info.force) {
      } else if (!v.destroyed || info.force) R2.deformer.push(tmpP.x, tmpP.y, tmpP.z, tmpN.x, tmpN.y, tmpN.z, radius, depth);
      v.dent = R2.deformer.total;
      const wp = v.group.localToWorld(tmpC.copy(tmpP));
      const crash = { vehicle: v, impulse, point: wp.clone() };
      if (impulse >= 2.5 && R2.crashCd <= 0) {
        R2.crashCd = 0.12;
        fx2.sparks(wp, { x: info.normal ? info.normal.x : 0, y: 0, z: info.normal ? info.normal.z : 0 }, Math.min(26, 4 + Math.floor(impulse * 0.8)));
        if (impulse > 10) fx2.debris(wp, [v.color, 1382170, 10134944], Math.min(14, Math.floor(impulse * 0.5)), { style: v.style === "voxel" ? "cubes" : "shards", speed: 4 + impulse * 0.2, size: 0.8 });
        ctx3.events.emit("vehicle:crash", crash);
      }
      if (impulse > 8) for (const tag of DETACH) {
        const pc = partCenters[tag];
        if (!pc || v.parts[tag] === false) continue;
        if (pc.distanceTo(tmpP) < radius * 1.5 + 0.4 && Math.random() < clamp8((impulse - 7) * 0.05, 0, 0.7)) detach(tag, 2 + impulse * 0.15);
      }
      if (impulse > 9 && R2.glassState === "ok" && Math.random() < 0.7) setGlass("cracked");
      if (impulse > 22) for (let i = 0; i < R2.wheels.length; i++) {
        const w = R2.wheels[i];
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
      if (ratio < 0.4) startFire(0.7 + (0.4 - ratio) * 2.6);
      else if (R2.flame) {
        R2.flame.stop();
        R2.flame = null;
      }
    }
    R2.refreshHealth = refreshHealth;
    v.hurt = function hurt(hp, info = {}) {
      if (v.invulnerable || v.destroyed || hp <= 0) return 0;
      const loss = hp * v.damageScale, before = v.hp;
      v.hp = Math.max(0, v.hp - loss);
      if (info.point) v.damage({ point: info.point, normal: info.normal, impulse: clamp8(4.5 + hp * 0.12, 4.5, 14), hp: false });
      refreshHealth();
      if (ctx3.events) ctx3.events.emit("vehicle:hurt", { vehicle: v, amount: before - v.hp, source: info.source, weapon: info.weapon });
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
      fx2.explosion(wp, clamp8(power * (0.8 + tpl2.dims.length / 9), 0.8, 2.2), { style: v.style === "voxel" ? "cubes" : "normal" });
      fx2.debris(wp, [v.color, 1382170, 10134944, 16437836], 18, { style: v.style === "voxel" ? "cubes" : "shards", speed: 9, size: 1.1 });
      for (const tag of ["hood", "door_l", "door_r", "mirror_l", "mirror_r"]) if (Math.random() < 0.85) detach(tag, 6, 1.4);
      if (Math.random() < 0.6) detach("bumper_f", 5);
      if (Math.random() < 0.5) detach("bumper_r", 5);
      const n = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) loseWheel(Math.random() * R2.wheels.length | 0, 5);
      R2.deformer.push(0, tpl2.dims.height * 0.7, tpl2.dims.zFront + 0.6, 0, -0.3, 1, 1.1, R2.maxDepth * 0.8);
      setGlass("burnt");
      setBurn(2);
      lampsOff();
      startFire(1.5);
      R2.wreckT = 0;
      v.state.vy = Math.max(v.state.vy, 4.5);
      v.state.onGround = false;
      v.state.vx *= 0.6;
      v.state.vz *= 0.6;
      v.state.flying = false;
      vehicleCollisions(ctx3).splash(wp.x, wp.y, wp.z, 7 * clamp8(power, 0.8, 2), 24 * clamp8(power, 0.8, 2), v);
      ctx3.events.emit("vehicle:destroyed", { vehicle: v });
    };
    v.repair = function repair(amount = v.maxHp) {
      const before = v.hp;
      v.hp = Math.min(v.maxHp, v.hp + amount);
      if (v.hp >= v.maxHp * 0.999 && (before < v.maxHp || v.dent > 0 || v.destroyed)) fullReset();
      else if (v.hp > before) {
        R2.deformer.relax(clamp8((v.hp - before) / Math.max(1, v.maxHp - before), 0, 1) * 0.9);
        v.dent = R2.deformer.total;
        refreshHealth();
      }
    };
    function fullReset() {
      for (const it of R2.deformer.items) {
        it.dead.fill(0);
      }
      R2.deformer.relax(1);
      for (const b of R2.bits) freeBit(b);
      R2.bits.length = 0;
      for (const w of R2.wheels) {
        w.lost = false;
        w.pivot.visible = true;
      }
      Object.assign(R2.sag, { tp: 0, tr: 0, ty: 0 });
      v.wheelsLost = 0;
      v.pull = 0;
      v.destroyed = false;
      v.perfK = 1;
      v.dent = 0;
      R2.lampsForced = false;
      R2.exploded = false;
      for (const tag of DETACH) v.parts[tag] = true;
      setGlass("ok");
      setBurn(0);
      if (R2.flame) {
        R2.flame.stop();
        R2.flame = null;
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
        for (const w of R2.wheels) if (w.lost) {
          w.lost = false;
          w.pivot.visible = true;
          v.wheelsLost = Math.max(0, v.wheelsLost - 1);
          done.push("roue");
        }
        v.pull = 0;
        Object.assign(R2.sag, { tp: 0, tr: 0, ty: 0 });
        refreshHealth();
      } else if (what === "parts") {
        for (const tag of DETACH) if (v.parts[tag] === false) {
          if (!tpl2.glb) for (const [li, name] of R2.layerNames.entries()) for (const r of tpl2.layers[name].regions.get(tag) || []) R2.deformer.revive(li, r.start, r.count);
          v.parts[tag] = true;
          done.push(tag);
        }
      } else if (what === "glass") {
        if (R2.glassState !== "ok") {
          setGlass("ok");
          done.push("vitres");
        }
      } else if (what === "paint") {
        R2.deformer.cleanPaint();
        done.push("peinture");
      } else if (what === "dents") {
        R2.deformer.relax(1);
        v.dent = 0;
        done.push("t\xF4le");
      } else if (what === "fire") {
        if (R2.flame) {
          R2.flame.stop();
          R2.flame = null;
        }
        R2.burnT = 0;
        setBurn(0);
        done.push("feu");
      }
      return done;
    };
    v.condition = function condition() {
      return { hp: v.hp, maxHp: v.maxHp, hp01: v.hp / v.maxHp, dent: v.dent, wheelsLost: v.wheelsLost, partsLost: DETACH.filter((t) => v.parts[t] === false), glass: R2.glassState, burning: !!R2.flame, burn: R2.burn, destroyed: v.destroyed };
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
    R2.sparkT = 0;
    R2.updateDamage = function(dt) {
      R2.crashCd -= dt;
      if (!v.destroyed && v.hp / v.maxHp < 0.3 && Math.abs(v.state.speed) > 6 && v.state.onGround) {
        R2.sparkT -= dt;
        if (R2.sparkT <= 0) {
          R2.sparkT = 0.25 + Math.random() * 0.35;
          v.group.updateMatrixWorld(true);
          const w = v.group.localToWorld(tmpC.set((Math.random() - 0.5) * W2 * 0.8, 0.15, tpl2.dims.zBack - 0.4));
          fx2.sparks(w, { x: -Math.sin(v.state.yaw) * -0.3, y: 0, z: -Math.cos(v.state.yaw) * -0.3 }, 5);
        }
      }
      const G3 = v.world && v.world.groundAt ? v.world.groundAt : fx2.ground;
      for (let i = R2.bits.length - 1; i >= 0; i--) {
        const b = R2.bits[i];
        b.age += dt;
        if (b.age > 14) {
          freeBit(b);
          R2.bits.splice(i, 1);
          continue;
        }
        if (b.still) continue;
        b.vel.y -= 24 * dt;
        b.obj.position.addScaledVector(b.vel, dt);
        b.obj.rotation.x += b.spin.x * dt;
        b.obj.rotation.y += b.spin.y * dt;
        b.obj.rotation.z += b.spin.z * dt;
        const g = G3(b.obj.position.x, b.obj.position.z) + 0.12;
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
      if (R2.flame) {
        if (v.destroyed) {
          R2.wreckT += dt;
          if (R2.wreckT > 16) {
            R2.flame.stop();
            R2.flame = null;
          } else R2.flame.setSize(1.5 * (1 - R2.wreckT / 18));
        } else if (v.hp / v.maxHp < 0.4) {
          R2.burnT += dt;
          setBurn(R2.burnT > 25 ? 2 : R2.burnT > 8 ? 1 : R2.burn);
        }
      }
    };
    v.dispose = function dispose() {
      if (R2.disposed) return;
      R2.disposed = true;
      for (const t of Object.keys(v.weapons || {})) v.unmountWeapon(t);
      vehicleCollisions(ctx3).remove(v);
      if (R2.flame) R2.flame.stop();
      for (const b of R2.bits) freeBit(b);
      R2.bits.length = 0;
      v.group.parent && v.group.parent.remove(v.group);
      for (const name of R2.layerNames) R2.meshes[name].geometry.dispose();
      for (const p of R2.pieceGeos) p.dispose();
    };
    R2.setGlass = setGlass;
    R2.setBurn = setBurn;
  }
  var clamp8, GLASS_COL, DETACH;
  var init_damage = __esm({
    "common/vehicles/damage.js"() {
      init_geo();
      init_collisions();
      clamp8 = (v, a, b) => v < a ? a : v > b ? b : v;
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
  function buildInterior(THREE2, tpl2, style) {
    const I = tpl2.interior, w = tpl2.spec.w, [ex, ey, ez] = I.eye, B2 = (c, s, hex2, rot) => boxPart(THREE2, c, s, hex2, "", "fixed", rot);
    const GLB = !!tpl2.glb, parts = [], sideX = Math.abs(ex) < 0.05 ? 0.5 : -ex;
    const cabW = I.cabW, dashW = I.hasCabin ? cabW * 0.96 : Math.min(w * 0.8, 1.6);
    const dashZ = I.hasCabin ? I.zmin + 0.3 : ez - 0.95, dashY = I.hasCabin ? I.belt + 0.1 - 0.05 : ey - 0.5;
    if (!GLB) {
      parts.push(B2([0, dashY, dashZ], [dashW, 0.16, 0.45], DASH), B2([0, dashY + 0.09, dashZ + 0.08], [dashW * 0.96, 0.04, 0.26], DASH2), B2([ex, dashY + 0.13, dashZ + 0.05], [0.5, 0.06, 0.26], MIRROR), B2([ex, dashY + 0.05, dashZ + 0.24], [0.46, 0.14, 0.04], DASH2));
      parts.push(B2([0, dashY - 0.12, dashZ + 0.35], [0.28, 0.35, 0.3], DASH2));
      for (const sx of [ex, sideX]) {
        parts.push(B2([sx, ey - 0.64, ez + 0.4], [0.5, 0.16, 0.55], SEAT), B2([sx, ey - 0.3, Math.min(ez + 0.72, I.hasCabin ? I.zmax - 0.14 : 9)], [0.48, 0.66, 0.13], SEAT), B2([sx, ey + 0.1, Math.min(ez + 0.76, I.hasCabin ? I.zmax - 0.2 : 9)], [0.22, 0.17, 0.1], SEAT2));
      }
      if (I.hasCabin && I.zmax - ez > 1.6) {
        const bz = ez + 1.15;
        parts.push(B2([0, ey - 0.64, bz], [cabW * 0.82, 0.16, 0.55], SEAT), B2([0, ey - 0.3, bz + 0.32], [cabW * 0.82, 0.66, 0.13], SEAT));
      }
    }
    let mirrorPos;
    if (I.hasCabin) {
      const x = cabW / 2 - 0.045, dy = I.top - I.belt, dz = I.roofZ0 - I.zmin, L = Math.hypot(dy, dz), ang = -Math.atan2(dy, dz);
      if (!GLB) for (const s of [-1, 1]) parts.push(B2([s * x, (I.belt + I.top) / 2, (I.zmin + I.roofZ0) / 2], [0.07, 0.07, L], PILLAR, [ang, 0, 0]));
      if (!GLB) parts.push(B2([0, I.top - 0.06, I.roofZ0 - 0.03], [cabW - 0.02, 0.17, 0.2], PILLAR));
      parts.push(B2([0, I.top - 0.102, (I.roofZ0 - 0.12 + I.zmax - 0.1) / 2], [cabW - 0.04, 0.024, I.zmax - I.roofZ0 - 0.1 + 0.12], SEAT2));
      mirrorPos = [0, I.top - 0.2, I.roofZ0 + 0.16];
    } else mirrorPos = [0, ey + 0.3, ez - 0.7];
    parts.push(B2([mirrorPos[0], mirrorPos[1] + 0.085, mirrorPos[2] - 0.02], [0.03, 0.12, 0.03], MIRROR), B2(mirrorPos, [0.3, 0.085, 0.04], MIRROR), B2([mirrorPos[0], mirrorPos[1], mirrorPos[2] + 0.022], [0.27, 0.06, 8e-3], MIRRORFACE));
    const geo = toGeo(THREE2, parts);
    const mat = new THREE2.MeshLambertMaterial({ vertexColors: true });
    const group = new THREE2.Group();
    group.name = "interior";
    group.visible = false;
    const mesh = new THREE2.Mesh(geo, mat);
    group.add(mesh);
    const wheelTilt = new THREE2.Group();
    wheelTilt.position.set(ex, ey - 0.4, ez - 0.55);
    wheelTilt.rotation.x = -0.5;
    group.add(wheelTilt);
    const wheelSpin = new THREE2.Group();
    wheelTilt.add(wheelSpin);
    const rim = [];
    if (style === "voxel") for (const [c, s] of [[[0, 0.17, 0], [0.38, 0.045, 0.05]], [[0, -0.17, 0], [0.38, 0.045, 0.05]], [[0.17, 0, 0], [0.045, 0.38, 0.05]], [[-0.17, 0, 0], [0.045, 0.38, 0.05]]]) rim.push(boxPart(THREE2, c, s, WHEEL, "", "fixed"));
    else {
      const t = new THREE2.TorusGeometry(0.17, 0.02, 6, 16).toNonIndexed();
      rim.push({ pos: Float32Array.from(t.attributes.position.array), nor: Float32Array.from(t.attributes.normal.array), hex: WHEEL, tag: "", layer: "fixed" });
    }
    rim.push(boxPart(THREE2, [0, 0, 0], [0.09, 0.09, 0.05], CHROME, "", "fixed"), boxPart(THREE2, [0, 0, 0], [0.34, 0.03, 0.03], WHEEL, "", "fixed"), boxPart(THREE2, [0, -0.08, 0], [0.03, 0.15, 0.03], WHEEL, "", "fixed"));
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
        geo.dispose();
        wheelMesh.geometry.dispose();
        mat.dispose();
      }
    };
    return I2;
  }
  function makeFir(ctx3) {
    const THREE2 = ctx3.THREE, c = new THREE2.Color(), pos = [], col = [];
    const tri = (a, b, d, hex2) => {
      c.set(hex2).convertSRGBToLinear();
      for (const p of [a, b, d]) {
        pos.push(p[0], p[1], p[2]);
        col.push(c.r, c.g, c.b);
      }
    };
    const quad = (x0, y0, x1, y1, hex2) => {
      tri([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], hex2);
      tri([x0, y0, 0], [x1, y1, 0], [x0, y1, 0], hex2);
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
  function createVehicle(ctx3, spec = {}) {
    const THREE2 = ctx3.THREE, model = spec.model || "sedan", tier2 = spec.tier | 0, rs = resolveSpec(model, tier2);
    const style = spec.style || (ORIGINALS[model] ? "voxel" : "lowpoly");
    if (style === "lowpoly" && spec.source !== "code" && GLB_ENTRIES[model] && !hasGlb(THREE2, model)) requestGlb(ctx3, model);
    const tpl2 = getTemplate(THREE2, model, style, spec.detail || "normal", spec.source || "auto", tier2), mats = sharedMaterials(THREE2, style), fx2 = spec.fx || createFx(ctx3);
    const hex2 = spec.color != null ? spec.color : rs.color ?? 13421772;
    const stats = { ...rs.stats || { engine: 3, protection: 3, life: 3 } };
    const R2 = { ctx: ctx3, THREE: THREE2, tpl: tpl2, fx: fx2, mats, style, layerNames: ["paint", "fixed", "lamp"], meshes: {}, wheels: [], pieces: [], pieceGeos: [], bits: [], burn: 0, burnT: 0, crashCd: 0, glassState: "ok", lampCol: {}, lampsForced: false, flame: null, disposed: false, now: 0, turret: 0, interior: null };
    const group = new THREE2.Group();
    group.name = "vehicle:" + model;
    group.rotation.order = "YXZ";
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const name of R2.layerNames) {
      const L = tpl2.layers[name], g = new THREE2.BufferGeometry();
      g.setAttribute("position", new THREE2.BufferAttribute(L.pos.slice(), 3));
      g.setAttribute("normal", new THREE2.BufferAttribute(L.nor.slice(), 3));
      g.setAttribute("color", new THREE2.BufferAttribute(name === "paint" ? new Float32Array(L.count * 3).fill(1) : L.col.slice(), 3));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 0.6;
      const m = new THREE2.Mesh(g, name === "paint" ? mats.paint(hex2, 0) : mats[name]);
      m.castShadow = name === "paint";
      group.add(m);
      R2.meshes[name] = m;
      for (let i = 0; i < L.pos.length; i += 3) for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], L.pos[i + k]);
        hi[k] = Math.max(hi[k], L.pos[i + k]);
      }
    }
    R2.maxDepth = clamp9(tpl2.dims.width * 0.12, 0.1, 0.24);
    R2.deformer = createDeformer(R2.layerNames.map((n) => R2.meshes[n]), { scuff: tpl2.glb && !tpl2.paintable ? [0, 1] : [0], glass: tpl2.layers.fixed.regions.get("glass") || [], maxDepth: R2.maxDepth, lo: lo.map((x) => x - 0.03), hi: hi.map((x) => x + 0.03) });
    const ww = rs.wheelW ?? (style === "voxel" ? 0.34 : 0.3);
    tpl2.wheels.forEach(([x, z, front, r], wi) => {
      const pivot = new THREE2.Group();
      pivot.position.set(x, tpl2.wheelY ? tpl2.wheelY[wi] : r, z);
      const mesh = new THREE2.Mesh(tpl2.wheelGeos ? tpl2.wheelGeos[wi] : wheelGeometry(THREE2, r, ww, style), mats.wheel);
      pivot.add(mesh);
      group.add(pivot);
      R2.wheels.push({ x, z, r, front: !!front, pivot, mesh, lost: false });
    });
    for (const p of rs.pieces || []) {
      const g = pieceGeometry(THREE2, p), pivot = new THREE2.Group();
      pivot.position.set(...p.pivot);
      pivot.add(new THREE2.Mesh(g, mats.fixed));
      group.add(pivot);
      let disc = null;
      if (p.disc) {
        const dg = new THREE2.CircleGeometry(p.disc, 24);
        if (p.spin === "y") dg.rotateX(-Math.PI / 2);
        else dg.rotateY(Math.PI / 2);
        disc = new THREE2.Mesh(dg, mats.disc);
        disc.visible = false;
        disc.renderOrder = 4;
        pivot.add(disc);
        R2.pieceGeos.push(dg);
      }
      R2.pieces.push({ name: p.name, spin: p.spin, pivot, disc });
      R2.pieceGeos.push(g);
    }
    R2.hoodAnchor = new THREE2.Group();
    R2.hoodAnchor.position.set(...tpl2.hoodAnchor);
    group.add(R2.hoodAnchor);
    R2.hoodExtent = tpl2.hoodExtent;
    const lampMesh = R2.meshes.lamp, lampRegions = tpl2.layers.lamp.regions, cc = new THREE2.Color();
    function setLamp(tag, h3) {
      if (R2.lampCol[tag] === h3) return;
      R2.lampCol[tag] = h3;
      const col = lampMesh.geometry.attributes.color;
      cc.set(h3).convertSRGBToLinear();
      for (const r of lampRegions.get(tag) || []) for (let i = r.start; i < r.start + r.count; i++) col.setXYZ(i, cc.r, cc.g, cc.b);
      col.needsUpdate = true;
    }
    const halo = (h3, size, x, y, z) => {
      let m = mats.halo.get(h3);
      if (!m) mats.halo.set(h3, m = new THREE2.SpriteMaterial({ map: fx2.halo, color: color(h3), blending: THREE2.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      const sp = new THREE2.Sprite(m);
      sp.scale.set(size, size, 1);
      sp.position.set(x, y, z);
      sp.visible = false;
      group.add(sp);
      return sp;
    };
    const Lp = tpl2.lamps, wantHalos = !!spec.halos, top = tpl2.dims.height;
    R2.halos = { head: [], tail: [], rev: [], sirenA: null, sirenB: null };
    if (wantHalos) for (const s of rs.bike ? [0] : [-1, 1]) {
      R2.halos.head.push(halo(16773824, 1.5, s * Lp.lx, Lp.ly, Lp.hz - 0.12));
      R2.halos.tail.push(halo(16722458, 0.9, s * Lp.lx, Lp.ly + 0.02, Lp.tz + 0.1));
      R2.halos.rev.push(halo(16777215, 0.7, s * Lp.lx * 0.7, Lp.ly - 0.2, Lp.tz + 0.1));
    }
    if (rs.siren || spec.siren) {
      const zc = tpl2.interior.roofZ0 !== void 0 ? (tpl2.interior.roofZ0 + tpl2.interior.roofZ1) / 2 : (tpl2.dims.zFront + tpl2.dims.zBack) / 2;
      R2.halos.sirenA = halo(16724016, 1.8, -0.3, top + 0.12, zc);
      R2.halos.sirenB = halo(3824383, 1.8, 0.3, top + 0.12, zc);
    }
    const P2 = resolvePreset(spec.physics || "arcade", rs.handling, stats);
    const v = {
      group,
      ctx: ctx3,
      model,
      tier: rs.tier ?? 0,
      name: rs.tierName ? rs.name + " \xB7 " + rs.tierName : rs.name,
      rarity: rs.rarity || "common",
      kind: rs.kind || "car",
      style,
      spec: rs,
      stats,
      color: hex2,
      P: P2,
      dims: tpl2.dims,
      wheelsInfo: R2.wheels,
      state: initState({}),
      world: spec.world || null,
      maxHp: spec.hp ?? Math.round((20 + 40 * stats.life) * (P2.hpMul || 1) * (spec.durability ?? 1)),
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
      mass: P2.mass,
      contactDamage: 1,
      source: tpl2.glb ? "glb" : "code",
      paintable: tpl2.glb ? tpl2.paintable : true
    };
    v.hp = v.maxHp;
    R2.v = v;
    installDamage(R2);
    R2.refreshHealth();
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
      const nv = createVehicle(ctx3, { ...spec, tier: t, color: void 0, world: v.world, parent: spec.parent });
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
    R2.nW = 0;
    v.weapons = {};
    v.contactMul = { front: 1, side: 1, rear: 1 };
    v.mountWeapon = (type, o) => {
      if (v.weapons[type]) v.unmountWeapon(type);
      const w = createWeapon(ctx3, v, type, o);
      v.weapons[type] = w;
      R2.nW = Object.keys(v.weapons).length;
      w.applyContact();
      return w;
    };
    v.unmountWeapon = (type) => {
      const w = v.weapons[type];
      if (!w) return false;
      w.dispose();
      delete v.weapons[type];
      R2.nW = Object.keys(v.weapons).length;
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
    v.setColor = (h3) => {
      v.color = h3;
      R2.meshes.paint.material = mats.paint(h3, R2.burn);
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
      for (const b of R2.bits) {
        b.obj.position.x -= dx;
        b.obj.position.z -= dz;
      }
    };
    Object.defineProperty(v, "interior", { get() {
      if (!R2.interior) {
        R2.interior = buildInterior(THREE2, tpl2, style);
        group.add(R2.interior.group);
      }
      return R2.interior;
    } });
    v.setView = (view) => {
      const inside = view === "interior";
      v.view = inside ? "interior" : "exterior";
      v.interior.group.visible = inside;
      fx2.setInteriorView(inside);
      for (const k of ["head", "tail", "rev"]) for (const sp of R2.halos[k]) if (inside) sp.visible = false;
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
    R2.air = null;
    R2.sag = { p: 0, r: 0, y: 0, tp: 0, tr: 0, ty: 0 };
    function airAttitude(dt, c) {
      const s = v.state, P3 = v.P;
      if (!R2.air) {
        R2.air = { w: { x: 0, y: 0, z: 0 }, ap: 0, ar: 0, ay: 0 };
        aq.setFromEuler(eul.set(s.pitch, s.yaw, s.roll, "YXZ"));
      }
      const stunt2 = s.airTime > 0.22 && !v.destroyed, a = R2.air;
      const pin = stunt2 ? c.pitch !== void 0 ? c.pitch : -(c.throttle || 0) : 0, rin = stunt2 ? c.roll !== void 0 ? c.roll : c.steer || 0 : 0, yin = stunt2 ? c.yaw || 0 : 0;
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
      const s = v.state, a = R2.air;
      R2.air = null;
      eul.setFromQuaternion(aq, "YXZ");
      const pitch = wrap2(eul.x), roll = wrap2(eul.z), upright = Math.cos(pitch) * Math.cos(roll);
      const flips = Math.floor(Math.abs(a.ap) / 6.283 + 0.35), rolls = Math.floor(Math.abs(a.ar) / 6.283 + 0.35), spins = Math.floor(Math.abs(a.ay) / 6.283 + 0.35);
      s.yaw = eul.y;
      const ok = upright > 0.3;
      if (ok) {
        s.pitch = clamp9(pitch, -1.2, 1.2);
        s.roll = clamp9(roll, -1.2, 1.2);
      } else {
        s.pitch = 0;
        s.roll = 0;
        v.damage({ point: { x: s.x, y: s.y + 0.4, z: s.z }, normal: { x: 0, y: 1, z: 0 }, impulse: 14, force: true });
      }
      const info = { vehicle: v, flips, rolls, spins, airTime: s.airTime, success: ok };
      s.stunt = info;
      if ((flips || rolls || spins || !ok) && s.airTime > 0.5 && ctx3.events) ctx3.events.emit("vehicle:stunt", info);
    }
    let pvx = 0, pvz = 0;
    const tp = new THREE2.Vector3();
    let markDist = 0;
    v.step = function step2(dt, controls) {
      if (R2.disposed) return v.state;
      const c = controls || {}, s = v.state;
      R2.now += dt;
      pvx = s.vx;
      pvz = s.vz;
      const hit = v.kind === "heli" ? stepHeli(v, dt, c) : stepGround(v, dt, c);
      const hitCopy = hit ? { ...hit } : null;
      const inAir = !s.onGround && !s.flying && v.kind !== "heli" && P2.airSpin && !v.destroyed && !s.dashing;
      group.position.set(s.x, s.y, s.z);
      if (inAir) airAttitude(dt, c);
      else {
        if (R2.air) landAttitude();
        const sg = R2.sag, k = Math.min(1, dt * 5);
        sg.p += (sg.tp - sg.p) * k;
        sg.r += (sg.tr - sg.r) * k;
        sg.y += (sg.ty - sg.y) * k;
        group.rotation.set(s.pitch + sg.p, s.yaw, s.roll + sg.r);
        group.position.y = s.y + sg.y;
      }
      group.updateMatrixWorld(true);
      if (hitCopy) v.damage({ point: { x: hitCopy.px, y: hitCopy.py, z: hitCopy.pz }, normal: { x: hitCopy.nx, y: 0, z: hitCopy.nz }, impulse: hitCopy.sev });
      if (s.landed > 8 && v.kind !== "heli") v.damage({ point: { x: s.x, y: s.y + 0.2, z: s.z }, normal: { x: 0, y: 1, z: 0 }, impulse: 2 + (s.landed - 8) * 0.8 });
      if (v.kind === "heli" && v.destroyed && s.landed > 4) {
      }
      const cam = ctx3.camera, far = cam ? tp.copy(cam.position).sub(group.position).lengthSq() > 4900 : false;
      for (const w of R2.wheels) {
        if (w.lost) continue;
        w.pivot.visible = !far;
        if (!far) {
          w.mesh.rotation.x = s.wheelAng * ((rs.wheelR || 0.34) / w.r);
          if (w.front && v.kind !== "tank") w.pivot.rotation.y = -s.steer * 0.5;
        }
      }
      R2.meshes.paint.castShadow = cam ? tp.copy(cam.position).sub(group.position).lengthSq() < 15600 : true;
      for (const p of R2.pieces) {
        if (p.disc) p.disc.visible = s.rotorSpeed > 16;
        if (p.spin === "y") p.pivot.rotation.y = s.rotor;
        else if (p.spin === "x") p.pivot.rotation.x = s.rotor * 1.2;
        else if (p.spin === "aim") {
          const want = c.aim !== void 0 ? c.aim - s.yaw : 0;
          let d = want - R2.turret;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          R2.turret += clamp9(d, -2.2 * dt, 2.2 * dt);
          p.pivot.rotation.y = R2.turret;
        }
      }
      if (R2.nW) {
        for (const k in v.weapons) v.weapons[k].update(dt, c);
        weaponSystem(ctx3).update(dt);
      }
      updateLamps();
      if (s.onGround && !s.flying && !v.destroyed && v.kind !== "heli" && (s.slip > 4.5 || s.drifting || s.braking && Math.abs(s.speed) > 9)) {
        markDist += Math.abs(s.speed) * dt;
        if (markDist > 0.55) {
          markDist = 0;
          const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
          for (const w of R2.wheels) if (!w.front && !w.lost) fx2.tireMark(s.x + cs * w.x + sn * w.z, s.y, s.z - sn * w.x + cs * w.z, s.yaw, 0.24, 0.75);
          if (!R2.wheels.length && tpl2.rearMarks) for (const [mx, mz] of tpl2.rearMarks) fx2.tireMark(s.x + cs * mx + sn * mz, s.y, s.z - sn * mx + cs * mz, s.yaw, 0.24, 0.75);
        }
      }
      if (R2.deformer.process(2)) v.dent = R2.deformer.total;
      R2.updateDamage(dt);
      if (R2.interior && R2.interior.group.visible) {
        const axw = (s.vx - pvx) / dt, azw = (s.vz - pvz) / dt, fx_ = -Math.sin(s.yaw), fz_ = -Math.cos(s.yaw);
        R2.interior.update(dt, axw * Math.cos(s.yaw) + azw * -Math.sin(s.yaw), axw * fx_ + azw * fz_, s.steer);
      }
      fx2.autoUpdate(dt);
      return s;
    };
    function updateLamps() {
      if (R2.lampsForced || v.destroyed) {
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
        ph = R2.now * 3 % 1 < 0.5 ? 0 : 1;
        setLamp("siren_a", ph === 0 ? LAMP.sirenA[0] : LAMP.sirenA[1]);
        setLamp("siren_b", ph === 1 ? LAMP.sirenB[0] : LAMP.sirenB[1]);
      } else {
        setLamp("siren_a", LAMP.sirenA[1]);
        setLamp("siren_b", LAMP.sirenB[1]);
      }
      setHalos(night, true, s.reversing, ph);
    }
    function setHalos(head2, tail, rev, ph) {
      const inside = v.view === "interior";
      for (const sp of R2.halos.head) sp.visible = head2 && !inside;
      for (const sp of R2.halos.tail) {
        sp.visible = tail && !inside;
        const k = v.state.braking ? 1.5 : 0.7;
        sp.scale.set(k, k, 1);
      }
      for (const sp of R2.halos.rev) sp.visible = rev && !inside;
      if (R2.halos.sirenA) {
        R2.halos.sirenA.visible = ph === 0;
        R2.halos.sirenB.visible = ph === 1;
      }
    }
    updateLamps();
    v.place(0, 0, 0, 0);
    if (spec.parent !== false && ctx3.scene) ctx3.scene.add(group);
    if (spec.parent !== false && spec.collide !== false) vehicleCollisions(ctx3).add(v);
    v._R = R2;
    return v;
  }
  var clamp9, LAMP;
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
      clamp9 = (v, a, b) => v < a ? a : v > b ? b : v;
      LAMP = { headOn: 16774869, headOff: 12170138, tailOn: 14031386, tailBrake: 16734788, revOff: 3485740, revOn: 16777215, sirenA: [16724016, 5903380], sirenB: [3824383, 1317978], dead: 1579032 };
    }
  });

  // common/vehicles/traffic.js
  var init_traffic = __esm({
    "common/vehicles/traffic.js"() {
      init_build();
      init_glb();
    }
  });

  // common/vehicles/index.js
  function vehicleInfo(id, tier2 = 0) {
    const s = resolveSpec(id, tier2);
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
  var init_config2 = __esm({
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
      const G3 = groundFn();
      return G3 ? s.y - G3(s.x, s.z) < 0.15 : true;
    }
    function heightAbove(s) {
      if (typeof s.alt === "number") return Math.max(0, s.alt);
      const G3 = groundFn();
      return G3 ? Math.max(0, s.y - G3(s.x, s.z)) : 0;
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
      const L = cfg.landing, lean = Math.abs(Math.asin(clamp10(ax.rightY, -1, 1))) * DEG;
      const sp = Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0);
      const ok = lean >= L.twoWheelsMin && lean <= L.twoWheelsMax && ax.upY > 0.1 && sp >= L.twoWheelsMinSpeed;
      if (ok && tw.armed) {
        tw.t += dt;
        if (tw.t >= L.twoWheelsHold) {
          tw.armed = false;
          const points = cfg.tricks.points.twoWheels, money2 = Math.round(trickReward(cfg, points, 1) * scale());
          stats.tricks++;
          stats.trickPoints += points;
          emit("trick", { type: "twoWheels", name: LABELS.twoWheels, label: LABELS.twoWheels, count: 1, degrees: Math.round(lean), dir: ax.rightY > 0 ? "right" : "left", points, total: points, combo: 1, pending: false, landing: clock - lastLand < 1.5, money: money2 });
          pay(money2, "trick", { type: "twoWheels" });
        }
      } else if (!ok) {
        tw.t = 0;
        if (lean < L.twoWheelsRearm) tw.armed = true;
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
      const J = cfg.jump, L = cfg.landing;
      const distance = Math.hypot(s.x - a.x0, s.z - a.z0), impact = Math.max(0, -a.lastVy);
      const tilt = Math.acos(clamp10(ax.upY, -1, 1)) * DEG, bail = tilt > L.bailTilt;
      const counted = distance >= J.minDistance && a.t >= J.minAirTime;
      if (cfg.tricks.enabled && !bail && counted && tilt <= L.perfectTilt && impact <= L.perfectImpact) {
        air = a;
        addTrick("perfectLanding", 1, null, cfg.tricks.points.perfectLanding, false);
        air = null;
      }
      const list2 = Object.keys(a.tricks).map((k) => ({ type: k, name: a.tricks[k].name, label: a.tricks[k].label, count: a.tricks[k].count, degrees: a.tricks[k].degrees, dir: a.tricks[k].dir, points: a.tricks[k].points }));
      const rawPoints = list2.reduce((n, t) => n + t.points, 0);
      const combo = ROTATION_TRICKS.filter((k) => a.tricks[k]).length, comboMult = comboMultiplier(cfg, combo);
      const trickPoints = Math.round(rawPoints * (bail ? L.bailKeep : 1));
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
      lastJump = { x: s.x, z: s.z, from: { x: a.x0, z: a.z0 }, distance, airTime: a.t, height: a.maxAlt, impact, tilt, clean: !bail, bail, perfect: !!a.tricks.perfectLanding, counted, tricks: list2, trickPoints, combo, comboMult, farm, jumpMoney, trickMoney, money: money2, record };
      emit("land", lastJump);
      pay(jumpMoney, "jump", { distance });
      pay(trickMoney, "trick", { tricks: list2.length });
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
      snap.tilt = Math.acos(clamp10(ax.upY, -1, 1)) * DEG;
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
  var TAU, DEG, clamp10, LABELS, ROTATION_TRICKS;
  var init_tracker = __esm({
    "common/stunts/tracker.js"() {
      init_config2();
      init_quat();
      init_money2();
      TAU = Math.PI * 2;
      DEG = 180 / Math.PI;
      clamp10 = (v, a, b) => Math.max(a, Math.min(b, v));
      LABELS = { barrelRoll: "Tonneau", backflip: "Saut en arri\xE8re", frontflip: "Saut en avant", spin: "Vrille", twoWheels: "Deux roues", perfectLanding: "Atterrissage parfait" };
      ROTATION_TRICKS = ["barrelRoll", "backflip", "frontflip", "spin"];
    }
  });

  // common/stunts/air.js
  function createAirControl(vehicle, opts = {}) {
    const cfg = resolveConfig(opts.config), A = cfg.air, L = cfg.landing;
    let enabled = A.enabled, phase = "ground", timer = 0, hold = 0;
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
        if (phase !== "air") {
          phase = "air";
          copy(identity(), tilt);
          w.x = w.y = w.z = 0;
        }
        let pitch, roll, yaw;
        const T2 = controls.trick;
        if (T2) {
          pitch = clamp11(T2.pitch || 0, -1, 1);
          roll = clamp11(T2.roll || 0, -1, 1);
          yaw = clamp11(T2.yaw || 0, -1, 1);
        } else {
          const spin = !!controls.handbrake, thr = controls.throttle || 0, st = Math.abs(controls.steer || 0) < A.steerDeadzone ? 0 : clamp11(controls.steer, -1, 1);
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
        const tiltDeg = Math.acos(clamp11(ax.upY, -1, 1)) * DEG2, lean = Math.abs(Math.asin(clamp11(ax.rightY, -1, 1))) * DEG2;
        hold = tiltDeg > L.bailTilt ? A.bailHold : lean >= L.twoWheelsMin && lean <= L.twoWheelsMax && ax.upY > 0.1 ? A.holdTwoWheels : 0;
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
  var DEG2, clamp11;
  var init_air = __esm({
    "common/stunts/air.js"() {
      init_config2();
      init_quat();
      DEG2 = 180 / Math.PI;
      clamp11 = (v, a, b) => Math.max(a, Math.min(b, v));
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
  function createStuntHud(ctx3, tracker2, opts = {}) {
    ensureCss();
    const H = tracker2.config.hud, unit = H.unit || "m";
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
    const K2 = Object.assign({ back: "S", front: "Espace+Z", roll: "Q/D", spin: "Espace+Q/D" }, opts.keys), hintMode = opts.hints === void 0 ? "learn" : opts.hints;
    const hint = el("div", "rw-stunt__hint", `${K2.back} salto arri\xE8re
${K2.front} salto avant
${K2.roll} tonneau
${K2.spin} vrille`);
    hint.hidden = true;
    const main = el("div", "rw-stunt__main");
    main.append(tags, distBox, est, gain, split, combo, hint);
    const feed = el("ul", "rw-stunt__feed");
    root2.append(main, feed);
    parent.appendChild(root2);
    let state = "idle", until = 0, clock = 0, jumpId = 0, best = 0, visible = true, lastDist = "", tierKey = "", noteKey = "", pops = 0;
    let countT0 = -1, countTarget = 0, comboKey = "", comboFlip = false;
    const items2 = [];
    const byKey = /* @__PURE__ */ new Map();
    function show(s) {
      if (state === s) return;
      state = s;
      root2.dataset.state = s;
      root2.hidden = !visible || s === "idle";
      if (s === "idle") {
        while (items2.length) dropItem(0);
        countT0 = -1;
      }
    }
    function dropItem(i) {
      const it = items2.splice(i, 1)[0];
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
      const key = e.type === "twoWheels" ? "tw" + ++pops : e.type + ":" + jumpId;
      let it = byKey.get(key);
      if (!it) {
        const li = el("li", "rw-stunt__trick"), ic = el("span", "rw-stunt__ic"), b = el("b"), p = el("i");
        ic.innerHTML = icon(ICONS[e.type] || "star");
        li.append(ic, b, p);
        feed.appendChild(li);
        it = { key, li, label: b, pts: p, expire: 0, flip: false };
        byKey.set(key, it);
        items2.push(it);
        while (items2.length > 4) dropItem(0);
      } else {
        it.flip = !it.flip;
        it.li.style.animationName = it.flip ? "rw-stunt-pop2" : "rw-pop";
      }
      setText2(it.label, e.label);
      setText2(it.pts, "+" + e.total);
      it.expire = state === "air" ? Infinity : clock + H.trickTime;
      if (state === "idle") {
        until = clock + H.trickTime;
        show("tricks");
      }
    }
    const offs = [
      tracker2.on("jump", () => {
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
      tracker2.on("trick", pushTrick),
      tracker2.on("land", (e) => {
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
        if (parts.length) setText2(split, parts.join(" \xB7 "));
        setCombo(e.combo, e.comboMult, e.trickPoints, e.bail && e.combo >= 2);
        if (e.bail) {
          setNote("bad", "Rat\xE9");
          for (const it of items2) it.li.classList.add("is-lost");
        } else if (e.record.distance && best > 0) setNote("legendary", "Record");
        else if (e.perfect) setNote("good", "Parfait");
        else setNote(null);
        if (e.counted) best = Math.max(best, e.distance);
        until = clock + H.holdTime;
        for (const it of items2) it.expire = clock + H.trickTime;
        show("land");
        if (opts.banknotes && e.money > 0 && ctx3 && ctx3.ui && ctx3.ui.banknote) {
          const r = main.getBoundingClientRect();
          ctx3.ui.banknote({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, e.money);
        }
      })
    ];
    const unobserve = tracker2.observe((snap) => {
      clock = snap.clock;
      if (state === "air") {
        if (!snap.confirmed) show("idle");
        else {
          setDist(snap.distance);
          setTier(snap.distance);
          setCombo(snap.combo, snap.comboMult, snap.trickPoints, false);
          const showEst = H.estimate && snap.estimate > 0;
          est.hidden = !showEst;
          if (showEst) setText2(est, "\u2248 +$" + money(snap.estimate));
          hint.hidden = !(hintMode === "always" || hintMode === "learn" && tracker2.stats.jumps < 8);
        }
      } else if (countT0 >= 0) {
        const p = Math.min(1, (clock - countT0) / H.countTime);
        setText2(gain, "+$" + money(countTarget * (1 - (1 - p) * (1 - p))));
        if (p >= 1) countT0 = -1;
      }
      for (let i = items2.length - 1; i >= 0; i--) if (clock >= items2[i].expire) dropItem(i);
      if ((state === "land" || state === "tricks") && clock >= until) show("idle");
    });
    return {
      el: root2,
      /** Montre/masque l'affichage (mode photo, cinématique…). */
      setVisible(on) {
        visible = !!on;
        root2.hidden = !visible || state === "idle";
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
      init_config2();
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
      init_config2();
      init_ramps();
      init_guide();
      init_money2();
    }
  });

  // games/goofy/player/player-1.js
  function setR(n) {
    if (GS.R !== n) {
      GS.R = n;
      refreshChunks(true);
    }
  }
  function applyCamMode() {
    const inside = GS.camMode === 0 && !GS.onFoot;
    GS.setView(inside);
  }
  function setMode(m) {
    if (m === 0 && GS.cheat.fly && !GS.onFoot && !GS.gameOver) m = 1;
    if (m !== 0 && (GS.CITY.locksMode() && !GS.cheat.fly || GS.onFoot || GS.gameOver)) return;
    const nf = m === 1, nd = m === 2;
    if (nf === GS.flying && nd === GS.dashing) return;
    GS.flying = nf;
    GS.dashing = nd;
    P.vy = 0;
    if (GS.flying) P.ay = surfaceAt(P.x, P.z) + P.alt + 3;
    setR(GS.viewR());
  }
  function showHint(html, ms) {
    const hud = host.ctx.ui.hud;
    hud.set("hint", plainHint(html));
    clearTimeout(hintT);
    hintT = setTimeout(() => hud.set("hint", null), ms || 2600);
  }
  function pollInput() {
    const inp = host.ctx.input;
    if (host.ctx.paused || GS.modalOpen) return;
    if (!GS.started) {
      if (inp.pressed("confirm")) $("play").click();
      return;
    }
    if (GS.gameOver) {
      if (inp.pressed("confirm")) GS.respawn();
      return;
    }
    for (let i = 0; i < 10; i++) if (inp.pressed("shop" + i)) {
      GS.buyShop((i + 9) % 10);
      return;
    }
    if (GS.cheat.fly && !GS.flying && !GS.onFoot) setMode(1);
    if (inp.pressed("cruise")) GS.cruise = !GS.cruise;
    if (inp.pressed("brake") && !GS.flying && !GS.dashing) GS.cruise = false;
    if (inp.pressed("normal")) setMode(0);
    if (inp.pressed("fly")) setMode(GS.flying ? 0 : 1);
    if (inp.pressed("turbo")) setMode(GS.dashing ? 0 : 2);
    if (inp.pressed("garage")) GS.toggleGarage();
    if (inp.pressed("upgrade")) GS.buyUpgrade();
    if (inp.pressed("view")) {
      GS.camMode = (GS.camMode + 1) % 3;
      applyCamMode();
    }
    if (inp.pressed("dismount")) GS.toggleCar();
    if (inp.pressed("recall")) GS.callCar();
  }
  function vehicleInfoSafe(id) {
    try {
      vehicleInfo(id);
      return id;
    } catch (e) {
      return null;
    }
  }
  function makeVehicle(id) {
    const v = createVehicle(ctx2, { model: realModel(id), style: "lowpoly", physics: "goofy", detail: "high", halos: true, color: modelColor(id), world });
    v.world = world;
    v.invulnerable = true;
    v.interior.hang(makeFir(ctx2));
    v.interior.group.traverse((o) => {
      const c = o.isMesh && o.geometry.attributes.color;
      if (!c) return;
      for (let i = 0; i < c.array.length; i++) c.array[i] = Math.min(1, c.array[i] * 3.2 + 0.05);
      c.needsUpdate = true;
    });
    return v;
  }
  function placeLights() {
    if (!cabinLight) {
      cabinLight = new THREE.PointLight(16773340, 0, 5.5, 1.1);
      head = new THREE.SpotLight(16771263, 0, 190, 0.48, 0.52);
      GS.head = head;
      headTarget = new THREE.Object3D();
      headTarget.position.set(0, 0, -30);
      head.target = headTarget;
    }
    cabinLight.position.set(0, dims.height * 0.5, (dims.zFront + dims.zBack) * 0.5 + 0.1);
    head.position.set(0, 0.9, dims.zFront + 0.6);
    veh.group.add(cabinLight, head, headTarget);
  }
  function placeExtras() {
    boost = [];
    for (const sx of [-1, 1]) {
      const fg = new THREE.ConeGeometry(0.16, 1, 10);
      fg.rotateX(Math.PI / 2);
      fg.translate(0, 0, 0.5);
      const f = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 6333946, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      f.position.set(sx * dims.width * 0.27, dims.height * 0.36, dims.zBack - 0.1);
      f.visible = false;
      veh.group.add(f);
      boost.push(f);
    }
    wingsRig = [];
    const L = 1.75;
    const mainShape = new THREE.Shape();
    mainShape.moveTo(0, -0.42);
    mainShape.lineTo(L, 0.18);
    mainShape.lineTo(L, 0.62);
    mainShape.lineTo(0, 0.5);
    mainShape.closePath();
    const tipShape = new THREE.Shape();
    tipShape.moveTo(0, 0);
    tipShape.lineTo(0.78, 0.3);
    tipShape.lineTo(0.78, 0.5);
    tipShape.lineTo(0, 0.44);
    tipShape.closePath();
    const mk = (shape, depth, sx, mat) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      g.rotateX(Math.PI / 2);
      g.translate(0, depth / 2, 0);
      if (sx < 0) g.scale(-1, 1, 1);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true;
      return m;
    };
    const wingMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide });
    const tipMat = new THREE.MeshStandardMaterial({ color: 1382428, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
    const wy = dims.height * 0.52, wz = (dims.zBack + dims.zFront) * 0.5 + 0.8;
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * dims.width * 0.25, wy, wz);
      pivot.add(mk(mainShape, 0.05, sx, wingMat));
      const tip = new THREE.Group();
      tip.position.set(sx * L, 0, 0.14);
      tip.add(mk(tipShape, 0.04, sx, tipMat));
      pivot.add(tip);
      pivot.visible = false;
      veh.group.add(pivot);
      wingsRig.push({ pivot, tip, sx, wy });
    }
  }
  function bindStunts(v) {
    for (const k of ["hud", "air", "tracker"]) {
      const o = stunt[k];
      if (o && o.dispose) o.dispose();
    }
    stunt.tracker = createStuntTracker(v, { config: "goofy", events: ctx2.events });
    stunt.air = createAirControl(v, { config: "goofy" });
    stunt.hud = createStuntHud(ctx2, stunt.tracker);
    stunt.tracker.on("money", (e) => GS.stuntMoney && GS.stuntMoney(e.amount, e.source));
    stunt.tracker.on("land", (e) => GS.stuntLand && GS.stuntLand(e));
  }
  function adopt(v, id) {
    veh = v;
    dims = v.dims;
    modelId = id;
    P0 = { ...v.P };
    GS.veh = v;
    GS.car = v.group;
    GS.carModel = id;
    GS.carLife = vehicleInfo(realModel(id)).stats.life || 3;
    placeLights();
    placeExtras();
    bindStunts(v);
    for (const f of GS.carAttachments) f(v);
  }
  function refreshOwn() {
    if (modelId === "evo") swapModel("evo", true);
  }
  function swapModel(id, force) {
    if (id === modelId && !force) return;
    const old = veh, s = old.state, inside = old.view === "interior";
    const nv = makeVehicle(id);
    nv.reset({ x: s.x, y: s.y, z: s.z, yaw: s.yaw });
    nv.state.vx = s.vx;
    nv.state.vz = s.vz;
    nv.state.vy = s.vy;
    const hpRatio = clamp3(GS.carHp / GS.maxCarHp(), 0, 1);
    old.group.remove(cabinLight, head, headTarget);
    old.dispose();
    adopt(nv, id);
    GS.carHp = Math.max(1, hpRatio * GS.maxCarHp());
    lastHp = hpRatio;
    setView(inside);
    paintCar();
  }
  function updateWings(dt, open2) {
    const to = open2 ? 1 : 0, step2 = dt * 0.8;
    GS.wingK += clamp3(to - GS.wingK, -step2, step2);
    const vis = GS.wingK > 0.01;
    for (const w of wingsRig) {
      w.pivot.visible = vis;
      if (!vis) continue;
      const e1 = ss(0, 0.62, GS.wingK), e2 = ss(0.5, 1, GS.wingK);
      w.pivot.rotation.y = w.sx * (Math.PI / 2 * (1 - e1) - 0.3 * e1);
      w.tip.rotation.z = w.sx * (Math.PI * (1 - e2) + 0.2 * e2);
      w.pivot.position.y = w.wy + 0.02 * e1;
    }
  }
  function paintCar() {
    veh.setColor(GS.levOn && !GS.carBurnt ? GOLD : modelColor(modelId));
  }
  function setView(inside) {
    veh.setView(inside ? "interior" : "exterior");
    if (inside) {
      veh.interior.eyeAnchor.add(camera);
      camera.position.set(0, 0, 0);
      camera.rotation.set(0, 0, 0);
      camera.near = 0.05;
    } else {
      scene.add(camera);
      camera.near = 0.1;
    }
    camera.updateProjectionMatrix();
    cabinShadows();
  }
  function cabinShadows() {
    cabinLight.intensity = veh.view === "interior" ? 3.2 : 0;
    if (!veh._R) return;
    const on = veh.view !== "interior";
    for (const m of Object.values(veh._R.meshes)) if (m && m.isMesh) m.castShadow = on;
  }
  function mirrorHp() {
    const want = clamp3(GS.carHp / GS.maxCarHp(), 0, 1);
    if (want <= 0) {
      if (!veh.destroyed) veh.explode(1);
      lastHp = 0;
      return;
    }
    if (veh.destroyed) {
      lastHp = 0;
      return;
    }
    if (want > lastHp + 1e-4) {
      veh.repair((want - lastHp) * veh.maxHp);
      if (want >= 0.999) veh.fix("all");
    } else if (Math.abs(want - lastHp) > 1e-4) {
      veh.hp = want * veh.maxHp;
      if (veh._R && veh._R.refreshHealth) veh._R.refreshHealth();
    }
    lastHp = want;
  }
  function driveStep(dt) {
    const P2 = GS.P, s = veh.state, dead = GS.gameOver;
    const ox = Math.round(P2.x / 1e3) * 1e3, oz = Math.round(P2.z / 1e3) * 1e3;
    if (ox !== ORX || oz !== ORZ) {
      const dx = ox - ORX, dz = oz - ORZ;
      ORX = ox;
      ORZ = oz;
      ctx2.events.emit("world:rebase", { dx, dz });
      veh.rebase(dx, dz);
    }
    mirrorHp();
    s.x = P2.x - ORX;
    s.z = P2.z - ORZ;
    s.yaw = P2.yaw;
    s.vx = P2.vx;
    s.vz = P2.vz;
    if (GS.cheat.nitro) {
      s.nitro = 100;
      s.nitroLock = false;
    } else {
      s.nitro = P2.nit;
      s.nitroLock = !!P2.nitLock;
    }
    const L = GS.isLeft(), Rr = GS.isRight();
    let thr = dead ? 0 : GS.isFwd() || GS.cruise || GS.dashing ? 1 : 0;
    if (!dead && GS.isBack() && !GS.flying && !GS.dashing) thr = -1;
    GS.engThr = thr;
    const st = dead ? 0 : (L ? 1 : 0) - (Rr ? 1 : 0);
    GS.steerVis += (st - GS.steerVis) * Math.min(1, dt * 7);
    const ctl = {
      throttle: thr,
      steer: -st,
      brake: 0,
      handbrake: !dead && !!keys.Space && !GS.flying && !GS.dashing,
      nitro: !dead && !!(keys.Tab || keys.ShiftLeft || keys.ShiftRight),
      fly: GS.flying,
      dash: GS.dashing && !dead,
      lift: (keys.Space ? 1 : 0) - (GS.isBack() ? 1 : 0)
    };
    const Pv = veh.P;
    const stp = GS.carStep || 0;
    Pv.kSpeed = P0.kSpeed * (GS.levOn ? 1.2 : 1) * (GS.engineOn ? 1.12 : 1) * (1 + 0.035 * stp);
    Pv.kAccel = P0.kAccel * (GS.engineOn ? 1.25 : 1) * (1 + 0.06 * stp);
    if (GS.cheat.vmax) {
      Pv.maxRoad = Pv.maxOff = GS.cheat.vmax / 3.6 / Pv.kSpeed;
      const k = Math.max(1, GS.cheat.vmax / 3.6 / 60);
      Pv.accel = P0.accel * k;
      Pv.nitroAccel = P0.nitroAccel * k;
    } else {
      Pv.maxRoad = P0.maxRoad;
      Pv.maxOff = P0.maxOff;
      Pv.accel = P0.accel;
      Pv.nitroAccel = P0.nitroAccel;
    }
    const fx_ = -Math.sin(P2.yaw), fz_ = -Math.cos(P2.yaw);
    const need = GS.dashing && !dead ? GS.obstacleClearance(fx_, fz_, surfaceAt(P2.x, P2.z)) : 0;
    P2.px = P2.x;
    P2.pz = P2.z;
    veh.step(dt, stunt.air.filter(ctl));
    stunt.air.update(dt, ctl);
    stunt.tracker.update(dt);
    collisions.update(dt);
    if (veh.view === "interior") cabinShadows();
    if (need > s.alt && s.dashing) {
      s.y += (need - s.alt) * Math.min(1, dt * 6);
      s.alt = need;
    }
    P2.x = s.x + ORX;
    P2.z = s.z + ORZ;
    P2.yaw = s.yaw;
    P2.vx = s.vx;
    P2.vz = s.vz;
    P2.y = s.y;
    P2.vy = s.vy;
    P2.alt = s.alt;
    P2.ay = s.y;
    P2.nit = s.nitro;
    P2.nitLock = s.nitroLock;
    GS.nitOn = s.nitroOn;
    GS.braking = s.braking;
    GS.reversing = s.reversing;
    GS.pitchV = s.pitch;
    GS.rollV = s.roll;
    GS.wheelAng = s.wheelAng;
  }
  function resetVehicle() {
    veh.reset({ x: GS.P.x - ORX, z: GS.P.z - ORZ, y: GS.P.y, yaw: GS.P.yaw });
    stunt.tracker.reset();
    lastHp = 1;
  }
  function updateVehicleLook(dt) {
    GS.nitK += ((GS.nitOn ? 1 : 0) - GS.nitK) * Math.min(1, dt * 5);
    const showFl = GS.nitOn && GS.camMode !== 0;
    for (const f of boost) {
      f.visible = showFl;
      if (showFl) f.scale.set(1, 1, 1.2 + Math.random() * 1.5);
    }
    updateWings(dt, GS.flying);
    veh.setHeadlights(GS.daylight < 0.55);
  }
  var save, P, keys, $, vo, hintT, plainHint, ctx2, OWN, PLAYER_MODEL, realModel, GOLD, ORX, ORZ, world, fx, collisions, veh, dims, P0, head, headTarget, cabinLight, boost, wingsRig, modelId, modelColor, stunt, lastHp;
  var init_player_1 = __esm({
    "games/goofy/player/player-1.js"() {
      init_shared();
      init_config();
      init_render_1();
      init_world_1();
      init_world_2();
      init_vehicles();
      init_fx();
      init_stunts();
      save = { money: GOOFY.START_MONEY, armor: false, cannon: false, lev: false, a: 0, c: 0, p: 0, o: 0 };
      {
        const j = host.ctx.save.get("progress", null);
        if (j && typeof j === "object") Object.assign(save, j);
      }
      P = { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, nit: 100 };
      GS.P = P;
      GS.onFoot = false;
      GS.gameOver = false;
      GS.started = false;
      GS.time = 0;
      GS.traveled = 0;
      GS.steerVis = 0;
      GS.pitchV = 0;
      GS.rollV = 0;
      GS.camYaw = 0;
      GS.camMode = 1;
      GS.braking = false;
      GS.wheelAng = 0;
      GS.cruise = false;
      GS.curBiome = -1;
      GS.biomeTimer = 0;
      GS.flying = false;
      GS.dashing = false;
      GS.nitOn = false;
      GS.nitK = 0;
      GS.prevSpdS = 0;
      GS.worldOn = true;
      P.alt = 0;
      P.vy = 0;
      P.ay = 0;
      P.px = 0;
      P.pz = 0;
      P.nitLock = false;
      GS.viewR = () => host.ctx.perf.tier && host.ctx.perf.tier.viewDistance < 400 ? 3 : 4;
      keys = {
        get Space() {
          return host.ctx.input.down("handbrake");
        },
        get Tab() {
          return host.ctx.input.down("nitro");
        }
      };
      $ = (id) => document.getElementById(id);
      vo = { cur: 0, tgt: 0, on: false };
      GS.vo = vo;
      GS.hudOn = true;
      hintT = null;
      plainHint = (html) => String(html).replace(/<kbd>(.*?)<\/kbd>/g, "[$1]").replace(/<[^>]+>/g, "");
      GS.panelMode = 0;
      GS.isFwd = () => host.ctx.input.down("accelerate");
      GS.isBack = () => host.ctx.input.down("brake");
      GS.isLeft = () => host.ctx.input.down("left");
      GS.isRight = () => host.ctx.input.down("right");
      host.ctx.events.on("perf:quality", () => setR(GS.viewR()));
      ctx2 = host.ctx;
      OWN = [
        { nom: "Verte moche", model: "compact", color: 7311164 },
        { nom: "Rouge", model: "sport", color: 12131356 },
        { nom: "Jaune", model: "sport", color: 15909403 }
      ];
      GS.evo = Math.max(0, Math.min(2, save.evo || 0));
      PLAYER_MODEL = save.car === "evo" ? "evo" : save.car && vehicleInfoSafe(save.car) || "evo";
      realModel = (id) => id === "evo" ? OWN[GS.evo].model : id;
      GOLD = 16757568;
      ORX = 0;
      ORZ = 0;
      world = {
        groundAt: (x, z) => Math.max(surfaceAt(x + ORX, z + ORZ), WATER),
        surface: (x, z) => {
          const X = x + ORX, Z = z + ORZ;
          if (surfaceAt(X, Z) < WATER) return "water";
          return Math.abs(roadOffset(X, Z)) < ROAD_HALF + 1.5 ? "road" : "dirt";
        },
        // arbres, rochers, bâtiments, train : cylindres verticaux (tronc au sol, houppier en l'air) — mêmes règles que la v17
        blocked(x, z, r, alt) {
          const X = x + ORX, Z = z + ORZ, pcx = Math.floor(X / CH), pcz = Math.floor(Z / CH), air = alt > 1.5;
          let best = null, bd = 1e9;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            const c = chunks.get(pcx + dx + "," + (pcz + dz));
            if (!c) continue;
            for (const t of c.solids) {
              if (t.air && !air) continue;
              let rad = t.r;
              if (air) {
                if (alt > t.ct) continue;
                if (alt + 1.3 > t.cb && t.cr > rad) rad = t.cr;
              }
              const ex = X - t.x, ez = Z - t.z, rr = rad + r, d2 = ex * ex + ez * ez;
              if (d2 >= rr * rr) continue;
              const d = Math.sqrt(d2) || 1e-3;
              if (d - rr < bd) {
                bd = d - rr;
                best = { nx: ex / d, nz: ez / d };
              }
            }
          }
          return best || false;
        }
      };
      fx = createFx(ctx2);
      collisions = vehicleCollisions(ctx2);
      fx.ground = world.groundAt;
      veh = null;
      dims = null;
      P0 = null;
      head = null;
      headTarget = null;
      cabinLight = null;
      boost = [];
      wingsRig = [];
      modelId = null;
      modelColor = (id) => id === "evo" ? OWN[GS.evo].color : vehicleInfo(id).color;
      GS.carAttachments = [];
      stunt = { tracker: null, air: null, hud: null };
      adopt(makeVehicle(PLAYER_MODEL), PLAYER_MODEL);
      GS.wingK = 0;
      GS.setView = setView;
      lastHp = 1;
    }
  });

  // games/goofy/save/save.js
  var init_save2 = __esm({
    "games/goofy/save/save.js"() {
      init_shared();
      GS.cheat = { vmax: 0, nitro: false, god: false, nopolice: false, fly: false };
      {
        const c = host.ctx.save.get("cheats", null) || {};
        GS.cheat.vmax = Math.max(0, Math.min(1500, +c.vmax || 0));
        GS.cheat.nitro = !!c.nitro;
        GS.cheat.god = !!c.god;
        GS.cheat.nopolice = !!c.nopolice;
        GS.cheat.fly = !!c.fly;
      }
    }
  });

  // games/goofy/tools/tools.js
  function bgeo(w, h3, d) {
    const k = w + "," + h3 + "," + d;
    let g = geoCache.get(k);
    if (!g) {
      g = new THREE.BoxGeometry(w, h3, d);
      geoCache.set(k, g);
    }
    return g;
  }
  function lamC(hex2) {
    let m = matCache.get("l" + hex2);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color: hex2 });
      matCache.set("l" + hex2, m);
    }
    return m;
  }
  function mbox(parent, w, h3, d, mat, x, y, z) {
    const o = new THREE.Mesh(bgeo(w, h3, d), mat);
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  }
  function plain(g) {
    const n = g.index ? g.toNonIndexed() : g.clone();
    if (!n.attributes.normal) n.computeVertexNormals();
    n.deleteAttribute("uv");
    if (n.attributes.uv2) n.deleteAttribute("uv2");
    return n;
  }
  function paint(g, hex2) {
    const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(hex2);
    for (let i = 0; i < n; i++) {
      a[i * 3] = c.r;
      a[i * 3 + 1] = c.g;
      a[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  }
  function xform(g, x, y, z, rx, ry, rz, sx, sy, sz) {
    _o.position.set(x || 0, y || 0, z || 0);
    _o.rotation.set(rx || 0, ry || 0, rz || 0);
    _o.scale.set(sx === void 0 ? 1 : sx, sy === void 0 ? 1 : sy, sz === void 0 ? 1 : sz);
    _o.updateMatrix();
    g.applyMatrix4(_o.matrix);
    return g;
  }
  function mergeGeos(list2) {
    let total = 0, hasCol = false;
    for (const g of list2) {
      total += g.attributes.position.count;
      if (g.attributes.color) hasCol = true;
    }
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = hasCol ? new Float32Array(total * 3).fill(1) : null;
    let o = 0;
    for (const g of list2) {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    if (col) out.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return out;
  }
  function isKept(o, root2) {
    for (let p = o; p && p !== root2; p = p.parent) if (p.userData && (p.userData.keep || p.userData.s !== void 0)) return true;
    return false;
  }
  function mergeByMaterial(root2, refine2, only) {
    root2.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root2.matrixWorld).invert(), m4 = new THREE.Matrix4();
    const groups = /* @__PURE__ */ new Map(), dead = [];
    root2.traverse((o) => {
      if (!o.isMesh || o === root2 || isKept(o, root2)) return;
      const g = plain(o.geometry);
      g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      const k = o.material.uuid;
      let e = groups.get(k);
      if (!e) {
        e = { mat: o.material, list: [], cast: o.castShadow };
        groups.set(k, e);
      }
      e.list.push(g);
      dead.push(o);
    });
    for (const o of dead) o.parent.remove(o);
    for (const e of groups.values()) {
      let g = mergeGeos(e.list);
      if (refine2 && (!only || only.has(e.mat))) g = refineGeo(g, refine2);
      const m = new THREE.Mesh(g, e.mat);
      m.castShadow = e.cast;
      root2.add(m);
    }
  }
  function refineGeo(g, maxLen) {
    const hasCol = !!g.attributes.color;
    const pa = g.attributes.position.array, na = g.attributes.normal.array, ca = hasCol ? g.attributes.color.array : null;
    const idOf = /* @__PURE__ */ new Map();
    let nid = 0;
    const vid = (x, y, z) => {
      const k = Math.round(x * 1e3) + "," + Math.round(y * 1e3) + "," + Math.round(z * 1e3);
      let v = idOf.get(k);
      if (v === void 0) {
        v = nid++;
        idOf.set(k, v);
      }
      return v;
    };
    let tris = [];
    for (let i = 0; i < pa.length; i += 9) {
      const t = [];
      for (let c = 0; c < 3; c++) {
        const o2 = i + c * 3;
        t.push([pa[o2], pa[o2 + 1], pa[o2 + 2], na[o2], na[o2 + 1], na[o2 + 2], hasCol ? ca[o2] : 0, hasCol ? ca[o2 + 1] : 0, hasCol ? ca[o2 + 2] : 0, vid(pa[o2], pa[o2 + 1], pa[o2 + 2])]);
      }
      tris.push(t);
    }
    const L22 = maxLen * maxLen, ek = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a;
    const mid = (p, q, id) => {
      const nx = p[3] + q[3], ny = p[4] + q[4], nz = p[5] + q[5], l = Math.hypot(nx, ny, nz) || 1;
      return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, nx / l, ny / l, nz / l, (p[6] + q[6]) / 2, (p[7] + q[7]) / 2, (p[8] + q[8]) / 2, id];
    };
    const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
    for (let pass = 0; pass < 9; pass++) {
      const marked = /* @__PURE__ */ new Map();
      let any = false;
      for (const t of tris) for (let e = 0; e < 3; e++) {
        const p = t[e], q = t[(e + 1) % 3];
        if (d2(p, q) > L22) {
          const k = ek(p[9], q[9]);
          if (!marked.has(k)) {
            marked.set(k, nid++);
            any = true;
          }
        }
      }
      if (!any) break;
      const out2 = [];
      for (const t of tris) {
        const f = [0, 1, 2].map((e) => marked.get(ek(t[e][9], t[(e + 1) % 3][9])));
        const n2 = (f[0] !== void 0) + (f[1] !== void 0) + (f[2] !== void 0);
        if (!n2) {
          out2.push(t);
          continue;
        }
        const M2 = (e) => mid(t[e], t[(e + 1) % 3], f[e]);
        if (n2 === 3) {
          const m0 = M2(0), m1 = M2(1), m2 = M2(2);
          out2.push([t[0], m0, m2], [m0, t[1], m1], [m2, m1, t[2]], [m0, m1, m2]);
        } else if (n2 === 1) {
          const k = f[0] !== void 0 ? 0 : f[1] !== void 0 ? 1 : 2;
          const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = M2(k);
          out2.push([a, m, c], [m, b, c]);
        } else {
          const k = f[0] === void 0 ? 0 : f[1] === void 0 ? 1 : 2;
          const a = t[(k + 1) % 3], b = t[(k + 2) % 3], c = t[k], ma = M2((k + 1) % 3), mb2 = M2((k + 2) % 3);
          out2.push([ma, b, mb2]);
          if (d2(a, mb2) < d2(ma, c)) out2.push([a, ma, mb2], [a, mb2, c]);
          else out2.push([ma, mb2, c], [a, ma, c]);
        }
      }
      tris = out2;
    }
    const n = tris.length * 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = hasCol ? new Float32Array(n * 3) : null;
    let o = 0;
    for (const t of tris) for (let c = 0; c < 3; c++) {
      const v = t[c];
      pos[o] = v[0];
      pos[o + 1] = v[1];
      pos[o + 2] = v[2];
      nor[o] = v[3];
      nor[o + 1] = v[4];
      nor[o + 2] = v[5];
      if (col) {
        col[o] = v[6];
        col[o + 1] = v[7];
        col[o + 2] = v[8];
      }
      o += 3;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    if (col) out.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return out;
  }
  function profileGeo(pts, width, bevel) {
    const sh = new THREE.Shape();
    pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
    const dep = width - 2 * bevel;
    const g = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, -dep / 2);
    g.rotateY(-Math.PI / 2);
    return g;
  }
  var geoCache, matCache, DENT_N, dentA, dentB;
  var init_tools = __esm({
    "games/goofy/tools/tools.js"() {
      init_shared();
      init_render_1();
      init_world_1();
      geoCache = /* @__PURE__ */ new Map();
      matCache = /* @__PURE__ */ new Map();
      GS.plain = plain;
      GS.mergeGeos = mergeGeos;
      DENT_N = 8;
      dentA = [];
      dentB = [];
      for (let i = 0; i < DENT_N; i++) {
        dentA.push(new THREE.Vector4(0, 0, 0, 1));
        dentB.push(new THREE.Vector4(0, 0, 0, 0));
      }
    }
  });

  // games/goofy/audio/audio.js
  function wrench() {
  }
  function crunch(_v) {
  }
  function sirenSet(_level, _t) {
  }
  function gunshot(_vol, _deep) {
  }
  var init_audio2 = __esm({
    "games/goofy/audio/audio.js"() {
      init_shared();
      GS.actx = null;
      GS.osc = null;
      GS.engGain = null;
    }
  });

  // games/goofy/player/player-2.js
  function carCrash(hit) {
    const s = veh.state;
    GS.inLegacyCrash = true;
    veh.damage({ point: { x: s.x - hit.nx * 1.1, y: s.y + 0.6, z: s.z - hit.nz * 1.1 }, normal: { x: hit.nx, y: 0, z: hit.nz }, impulse: hit.sev });
    GS.inLegacyCrash = false;
    if (hit.t && hit.t.cb > 0.5 && hit.sev > 4) fx.debris({ x: s.x - hit.nx * 1.1, y: s.y + 1.2, z: s.z - hit.nz * 1.1 }, [3111468, 4889146, 7031338], Math.min(14, 3 + Math.floor(hit.sev * 0.5)), { style: "shards", speed: 5 });
  }
  function resetDamage() {
    resetVehicle();
  }
  function updateDamage() {
  }
  function inRepairZone() {
    const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = chunks.get(pcx + dx + "," + (pcz + dz));
      if (!c || !c.svc) continue;
      for (const s of c.svc) {
        if (s.type !== "repair") continue;
        const ex = GS.P.x - s.x, ez = GS.P.z - s.z;
        if (ex * ex + ez * ez < s.r * s.r && GS.P.y - s.y < 6) return true;
      }
    }
    return false;
  }
  function updateRepair(dt) {
    if (GS.onFoot) {
      repairT = 0;
      repairNote = false;
      stFrac = stPaid = 0;
      stBroke = false;
      return;
    }
    const slow = Math.hypot(GS.P.vx, GS.P.vz) < 9 && !GS.flying && !GS.dashing && GS.P.alt < 1;
    if (!slow || !inRepairZone()) {
      repairT = 0;
      repairNote = false;
      stFrac = stPaid = 0;
      stBroke = false;
      return;
    }
    repairT += dt;
    if (GS.P.nit < 100) GS.P.nit = Math.min(100, GS.P.nit + 40 * dt);
    if (repairT < 0.8) return;
    if (!GS.gameOver && GS.carHp < GS.maxCarHp()) {
      stFrac += dt * 12;
      const pts = Math.floor(stFrac);
      if (pts > 0) {
        stFrac -= pts;
        const can = Math.min(pts, Math.ceil(GS.maxCarHp() - GS.carHp), Math.floor(GS.money / GS.REPAIR_STATION));
        if (can <= 0) {
          if (!stBroke) {
            stBroke = true;
            showHint("Station-service \xB7 il te manque " + GS.fmtMoney(GS.REPAIR_STATION - GS.money) + " $ pour continuer la r\xE9paration", 3400);
          }
        } else {
          GS.carHp = Math.min(GS.maxCarHp(), GS.carHp + can);
          GS.money -= can * GS.REPAIR_STATION;
          stPaid += can * GS.REPAIR_STATION;
          GS.setMoney();
          GS.shopDirty = true;
          GS.saveSoon();
          if (Math.random() < 0.5) wrench();
          if (GS.carHp >= GS.maxCarHp()) {
            showHint("Station-service \xB7 voiture r\xE9par\xE9e \xB7 \u2212" + GS.fmtMoney(stPaid) + " $", 3400);
            stPaid = 0;
          }
        }
      }
    }
    if (GS.carHp < GS.maxCarHp() && !GS.gameOver && !stBroke) {
      if (Math.random() < dt * 9) {
        const a = Math.random() * 6.283, r = 0.9 + Math.random() * 0.8;
        fx.sparks({ x: GS.P.x + Math.cos(a) * r, y: GS.P.y + 0.7 + Math.random() * 0.5, z: GS.P.z + Math.sin(a) * r }, null, 3);
      }
      if (repairT - dt < 0.8 + 1e-6 || Math.random() < dt * 2.5) wrench();
      repairNote = true;
    } else if (repairNote) {
      repairNote = false;
      showHint("Station-service \xB7 carrosserie remise \xE0 neuf, nitro recharg\xE9", 3200);
    }
  }
  var repairT, repairNote, stFrac, stPaid, stBroke;
  var init_player_2 = __esm({
    "games/goofy/player/player-2.js"() {
      init_shared();
      init_audio2();
      init_player_1();
      init_world_1();
      init_world_2();
      repairT = 0;
      repairNote = false;
      stFrac = 0;
      stPaid = 0;
      stBroke = false;
    }
  });

  // common/people/geo.js
  var init_geo2 = __esm({
    "common/people/geo.js"() {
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
  var init_build2 = __esm({
    "common/people/build.js"() {
      init_geo2();
    }
  });

  // common/people/person.js
  var init_person = __esm({
    "common/people/person.js"() {
      init_looks();
      init_build2();
    }
  });

  // common/people/crowd.js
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

  // games/goofy/people/people.js
  function paintLin(g, hex2) {
    const c = new THREE.Color(hex2), n = g.attributes.position.count, a = new Float32Array(n * 3), r = Math.pow(c.r, 2.2), gr = Math.pow(c.g, 2.2), b = Math.pow(c.b, 2.2);
    for (let i = 0; i < n; i++) {
      a[i * 3] = r;
      a[i * 3 + 1] = gr;
      a[i * 3 + 2] = b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  }
  function personGeos2(o) {
    const key = JSON.stringify(o);
    let e = personCache.get(key);
    if (e) return e;
    const parts = [];
    const B2 = (w, h3, d, hex2, x, y, z) => parts.push(xform(paintLin(GS.plain(new THREE.BoxGeometry(w, h3, d)), hex2), x, y, z));
    const skin = o.skin, dark = lighten2(skin, 0.78);
    B2(0.37, 0.2, 0.225, o.pants, 0, HIP_Y + 0.02, 0);
    B2(0.385, 0.045, 0.235, o.belt || 1710618, 0, HIP_Y + 0.14, 0);
    B2(0.4, 0.2, 0.23, o.top, 0, HIP_Y + 0.27, 0);
    B2(0.44, 0.3, 0.245, o.top, 0, HIP_Y + 0.52, 0);
    B2(0.5, 0.1, 0.235, o.top, 0, SHOULDER_Y - 0.04, 0);
    if (o.collar) B2(0.22, 0.04, 0.19, o.collar, 0, SHOULDER_Y + 0.045, 0);
    if (o.vest) {
      B2(0.47, 0.4, 0.27, o.vest, 0, HIP_Y + 0.46, 0);
      B2(0.1, 0.1, 0.05, lighten2(o.vest, 1.25), -0.14, HIP_Y + 0.28, -0.14);
      B2(0.1, 0.1, 0.05, lighten2(o.vest, 1.25), 0.14, HIP_Y + 0.28, -0.14);
      if (o.patch) {
        B2(0.22, 0.07, 0.012, o.patch, 0, HIP_Y + 0.6, -0.141);
        B2(0.3, 0.1, 0.012, o.patch, 0, HIP_Y + 0.56, 0.141);
      }
    }
    B2(0.09, 0.08, 0.09, dark, 0, SHOULDER_Y + 0.085, 0);
    B2(0.205, 0.23, 0.215, skin, 0, SHOULDER_Y + 0.25, 0);
    B2(0.03, 0.065, 0.03, skin, -0.117, SHOULDER_Y + 0.25, 5e-3);
    B2(0.03, 0.065, 0.03, skin, 0.117, SHOULDER_Y + 0.25, 5e-3);
    B2(0.036, 0.034, 0.01, 1381914, -0.052, SHOULDER_Y + 0.275, -0.1125);
    B2(0.036, 0.034, 0.01, 1381914, 0.052, SHOULDER_Y + 0.275, -0.1125);
    B2(0.05, 0.012, 0.01, lighten2(o.hair || 2825486, 1.1), -0.052, SHOULDER_Y + 0.31, -0.1125);
    B2(0.05, 0.012, 0.01, lighten2(o.hair || 2825486, 1.1), 0.052, SHOULDER_Y + 0.31, -0.1125);
    B2(0.032, 0.05, 0.035, dark, 0, SHOULDER_Y + 0.245, -0.121);
    B2(0.07, 0.013, 0.01, 8010542, 0, SHOULDER_Y + 0.19, -0.1125);
    const hs = o.hairStyle || "short", hc = o.hair || 2825486, hy = SHOULDER_Y + 0.25;
    if (hs !== "bald" && hs !== "none") {
      B2(0.22, 0.07, 0.23, hc, 0, hy + 0.135, 5e-3);
      B2(0.22, 0.14, 0.05, hc, 0, hy + 0.05, 0.1);
      B2(0.045, 0.1, 0.2, hc, -0.11, hy + 0.07, 0.01);
      B2(0.045, 0.1, 0.2, hc, 0.11, hy + 0.07, 0.01);
      B2(0.2, 0.04, 0.04, hc, 0, hy + 0.1, -0.107);
      if (hs === "long") B2(0.23, 0.3, 0.05, hc, 0, hy - 0.08, 0.11);
    }
    const hat = o.hat, tc = o.hatColor || 2236962;
    if (hat === "cap") {
      B2(0.23, 0.08, 0.24, tc, 0, hy + 0.15, 5e-3);
      B2(0.19, 0.018, 0.11, tc, 0, hy + 0.115, -0.16);
    } else if (hat === "kepi") {
      B2(0.235, 0.075, 0.245, tc, 0, hy + 0.15, 5e-3);
      B2(0.27, 0.025, 0.27, tc, 0, hy + 0.2, 0);
      B2(0.2, 0.015, 0.085, 921104, 0, hy + 0.12, -0.16);
      B2(0.045, 0.045, 0.012, 15120176, 0, hy + 0.15, -0.126);
    } else if (hat === "helmet") {
      B2(0.255, 0.15, 0.27, tc, 0, hy + 0.12, 5e-3);
      B2(0.23, 0.065, 0.02, 460810, 0, hy + 0.05, -0.133);
      B2(0.04, 0.12, 0.2, tc, -0.135, hy + 0.04, 0.01);
      B2(0.04, 0.12, 0.2, tc, 0.135, hy + 0.04, 0.01);
    }
    if (o.bag) {
      B2(0.3, 0.38, 0.14, o.bag, 0, HIP_Y + 0.52, 0.2);
      B2(0.26, 0.12, 0.04, lighten2(o.bag, 1.3), 0, HIP_Y + 0.4, 0.28);
    }
    if (o.weapon) B2(0.06, 0.14, 0.05, 1381653, 0.225, HIP_Y + 0.02, 0);
    const body = GS.mergeGeos(parts);
    const limb = (list2) => GS.mergeGeos(list2.map(([w, h3, d, hex2, x, y, z]) => xform(paintLin(GS.plain(new THREE.BoxGeometry(w, h3, d)), hex2), x, y, z)));
    const sh = o.shoes || 15790320;
    const leg = limb([[0.165, 0.82, 0.195, o.pants, 0, -0.41, 0], [0.175, 0.095, 0.3, sh, 0, -0.865, -0.05], [0.178, 0.03, 0.305, lighten2(sh, 0.55), 0, -0.9, -0.05]]);
    const long = o.sleeves === "long";
    const arm = limb([[0.115, 0.3, 0.135, o.top, 0, -0.15, 0], [0.098, 0.27, 0.115, long ? o.top : skin, 0, -0.44, 0], [0.09, 0.095, 0.095, skin, 0, -0.63, 0]]);
    const wp = o.weapon === "rifle" ? limb([[0.06, 0.1, 0.55, 1184534, 0, 0.02, -0.2], [0.04, 0.04, 0.3, 657931, 0, 0.03, -0.62], [0.05, 0.16, 0.05, 1184534, 0, -0.08, -0.15], [0.06, 0.12, 0.16, 1184534, 0, -0.01, 0.15]]) : o.weapon === "pistol" ? limb([[0.045, 0.07, 0.2, 1316119, 0, 0.02, -0.1], [0.04, 0.1, 0.045, 1316119, 0, -0.04, -0.02]]) : null;
    const far = GS.mergeGeos([body, xform(leg.clone(), -0.1, HIP_Y, 0), xform(leg.clone(), 0.1, HIP_Y, 0), xform(arm.clone(), -0.285, SHOULDER_Y, 0), xform(arm.clone(), 0.285, SHOULDER_Y, 0)]);
    e = { body, far, leg, arm, wp };
    personCache.set(key, e);
    return e;
  }
  function buildPerson(o) {
    const e = personGeos2(o);
    const g = new THREE.Group(), root2 = new THREE.Group();
    g.add(root2);
    const body = new THREE.Mesh(e.body, personMat);
    body.castShadow = true;
    root2.add(body);
    const mk = (geo, x, y, ph) => {
      const pv = new THREE.Group();
      pv.position.set(x, y, 0);
      pv.add(new THREE.Mesh(geo, personMat));
      root2.add(pv);
      return { pv, ph };
    };
    const legs = [mk(e.leg, -0.1, HIP_Y, 0), mk(e.leg, 0.1, HIP_Y, Math.PI)];
    const arms = [mk(e.arm, -0.285, SHOULDER_Y, Math.PI), mk(e.arm, 0.285, SHOULDER_Y, 0)];
    let wp = null;
    if (e.wp) {
      wp = new THREE.Group();
      wp.position.set(0, -0.63, 0);
      wp.add(new THREE.Mesh(e.wp, personMat));
      wp.visible = false;
      arms[1].pv.add(wp);
    }
    return { g, root: root2, body, legs, arms, wp, e, far: false, ph: 0, aim: 0, fall: 0 };
  }
  function setPersonLOD(p, far) {
    if (p.far === far) return;
    p.far = far;
    p.body.geometry = far ? p.e.far : p.e.body;
    for (const l of p.legs) l.pv.visible = !far;
    for (const l of p.arms) l.pv.visible = !far;
  }
  function animatePerson(p, dt, spd, aim, fall) {
    const moving = spd > 0.15;
    if (moving) p.ph += dt * (4 + spd * 1.8);
    const amp = moving ? Math.min(0.9, 0.25 + spd * 0.09) : 0, s = Math.sin(p.ph) * amp;
    p.aim += ((aim || 0) - p.aim) * Math.min(1, dt * 12);
    p.fall += ((fall || 0) - p.fall) * Math.min(1, dt * 7);
    p.legs[0].pv.rotation.x = s;
    p.legs[1].pv.rotation.x = -s;
    const sway = Math.sin(p.ph * 0.5) * 0.03 * (moving ? 1 : 0);
    const free = 1 - p.aim;
    p.arms[0].pv.rotation.x = -s * 0.9 * free + p.aim * 1.3;
    p.arms[1].pv.rotation.x = s * 0.9 * free + p.aim * 1.5;
    p.arms[0].pv.rotation.z = -0.05 - sway * free + p.aim * 0.2;
    p.arms[1].pv.rotation.z = 0.05 + sway * free;
    if (p.wp) {
      p.wp.visible = p.aim > 0.4;
      p.wp.rotation.x = -p.arms[1].pv.rotation.x;
    }
    p.root.position.y = Math.abs(Math.cos(p.ph)) * amp * 0.08 * (1 - p.fall) + p.fall * 0.12;
    p.root.rotation.x = -(Math.min(0.2, spd * 0.022) * (1 - p.fall) + p.fall * 1.5);
  }
  function pedLook(r) {
    return civilLook(r() * CIVIL_VARIANTS | 0);
  }
  var personMat, personCache, HIP_Y, SHOULDER_Y, lighten2, LOOK_PLAYER, LOOK_COP, LOOK_SWAT;
  var init_people2 = __esm({
    "games/goofy/people/people.js"() {
      init_shared();
      init_tools();
      init_people();
      personMat = new THREE.MeshLambertMaterial({ vertexColors: true });
      personCache = /* @__PURE__ */ new Map();
      HIP_Y = 0.9;
      SHOULDER_Y = 1.47;
      lighten2 = (hex2, k) => {
        const c = new THREE.Color(hex2);
        c.r = Math.min(1, c.r * k);
        c.g = Math.min(1, c.g * k);
        c.b = Math.min(1, c.b * k);
        return c.getHex();
      };
      LOOK_PLAYER = LOOKS.player;
      LOOK_COP = LOOKS.cop;
      LOOK_SWAT = LOOKS.swat;
    }
  });

  // games/goofy/traffic/traffic.js
  function pickCarType(city) {
    const r = Math.random();
    if (city) return r < 0.4 ? "hatch" : r < 0.58 ? "taxi" : r < 0.68 ? "sport" : r < 0.8 ? "pickup" : r < 0.9 ? "van" : r < 0.94 ? "ambulance" : "truck";
    return r < 0.38 ? "hatch" : r < 0.5 ? "taxi" : r < 0.6 ? "sport" : r < 0.72 ? "pickup" : r < 0.84 ? "van" : r < 0.88 ? "ambulance" : r < 0.94 ? "bus" : "truck";
  }
  function carColor(type) {
    if (type === "taxi") return 16098304;
    if (type === "ambulance") return 16054007;
    if (type === "bus") return BUS_COLORS[Math.random() * BUS_COLORS.length | 0];
    return TRAFFIC_COLORS2[Math.random() * TRAFFIC_COLORS2.length | 0];
  }
  function buildTraffic(type, hex2) {
    const key = type + hex2;
    let e = trafficCache.get(key);
    if (e) return e;
    const body = [], lamp = [];
    const P_ = (g, c, x, y, z) => {
      const q = paint(GS.plain(g), c);
      if (x !== void 0) xform(q, x, y, z);
      return q;
    };
    const bx = (w, h3, d, c, x, y, z, list2) => (list2 || body).push(P_(new THREE.BoxGeometry(w, h3, d), c, x, y, z));
    const lights = (hz, tz, y, sx, w) => {
      for (const s of [-1, 1]) {
        bx(w || 0.36, 0.12, 0.05, HEADC2, s * sx, y, hz, lamp);
        bx(w || 0.36, 0.12, 0.05, TAILC2, s * sx, y, tz, lamp);
      }
    };
    let circles;
    if (type === "hatch" || type === "taxi") {
      body.push(P_(profileGeo([[-1.9, 0.32], [-1.96, 0.56], [-1.78, 0.72], [-1, 0.8], [-0.5, 0.84], [1.25, 0.84], [1.9, 0.76], [1.96, 0.5], [1.9, 0.32]], 1.8, 0.08), hex2));
      body.push(P_(profileGeo([[-0.5, 0.86], [0.02, 1.28], [0.95, 1.32], [1.45, 0.86]], 1.56, 0.025), GLASS4));
      body.push(P_(profileGeo([[0, 1.27], [0.06, 1.36], [0.9, 1.38], [0.97, 1.3]], 1.6, 0.03), hex2));
      bx(1.7, 0.2, 0.1, TRIM5, 0, 0.4, -2);
      bx(1.7, 0.2, 0.1, TRIM5, 0, 0.4, 2);
      lights(-2.02, 2.02, 0.66, 0.55);
      circles = [{ z: 0, r: 2.1 }];
      if (type === "taxi") {
        for (let i = 0; i < 12; i++) for (const s of [-1, 1]) bx(0.04, 0.1, 0.2, i & 1 ? 1315860 : 16053486, s * 0.905, 0.6, -1.2 + i * 0.22);
        bx(0.5, 0.05, 0.22, TRIM5, 0, 1.41, 0.45);
        bx(0.56, 0.17, 0.26, 16770186, 0, 1.52, 0.45, lamp);
      }
    } else if (type === "sport") {
      body.push(P_(profileGeo([[-2, 0.3], [-2.08, 0.5], [-1.9, 0.64], [-1.2, 0.7], [-0.7, 0.74], [1.2, 0.78], [1.9, 0.72], [1.98, 0.5], [1.9, 0.3]], 1.92, 0.08), hex2));
      body.push(P_(profileGeo([[-0.7, 0.76], [-0.1, 1.1], [0.7, 1.12], [1.3, 0.78]], 1.58, 0.025), GLASS4));
      body.push(P_(profileGeo([[-0.1, 1.09], [-0.06, 1.16], [0.66, 1.17], [0.72, 1.1]], 1.6, 0.03), hex2));
      bx(0.5, 0.06, 0.9, TRIM5, 0, 0.73, -1.3);
      bx(1.7, 0.05, 0.3, TRIM5, 0, 1.03, 1.84);
      for (const sx of [-1, 1]) bx(0.06, 0.26, 0.1, TRIM5, sx * 0.7, 0.9, 1.82);
      bx(1.8, 0.16, 0.1, TRIM5, 0, 0.38, -2.04);
      bx(1.8, 0.18, 0.1, TRIM5, 0, 0.38, 2);
      lights(-2.08, 2, 0.6, 0.62, 0.42);
      circles = [{ z: 0, r: 2.1 }];
    } else if (type === "pickup") {
      body.push(P_(profileGeo([[-2.3, 0.32], [-2.36, 0.6], [-2.12, 0.78], [-1.2, 0.86], [-0.75, 0.88], [2.3, 0.88], [2.36, 0.62], [2.3, 0.32]], 1.9, 0.08), hex2));
      body.push(P_(profileGeo([[-1.2, 0.9], [-0.72, 1.42], [0.28, 1.46], [0.56, 0.9]], 1.64, 0.025), GLASS4));
      body.push(P_(profileGeo([[-0.72, 1.4], [-0.68, 1.48], [0.22, 1.5], [0.26, 1.42]], 1.68, 0.03), hex2));
      bx(1.8, 0.3, 1.9, 2895668, 0, 1, 1.45);
      bx(1.8, 0.2, 0.1, TRIM5, 0, 0.4, -2.38);
      bx(1.8, 0.2, 0.1, TRIM5, 0, 0.4, 2.4);
      lights(-2.42, 2.42, 0.7, 0.62);
      circles = [{ z: -0.5, r: 2.1 }, { z: 1.2, r: 1.9 }];
    } else if (type === "van" || type === "ambulance") {
      body.push(P_(profileGeo([[-2.2, 0.32], [-2.28, 0.7], [-2.12, 1.3], [-1.72, 1.78], [2.15, 1.8], [2.25, 1.4], [2.25, 0.32]], 1.95, 0.1), hex2));
      body.push(P_(profileGeo([[-2.18, 1.22], [-1.77, 1.76], [-1.42, 1.76], [-1.46, 1.22]], 1.7, 0.02), GLASS4));
      for (const s of [-1, 1]) bx(0.03, 0.42, 1, GLASS4, s * 1, 1.42, -1);
      bx(1.8, 0.2, 0.1, TRIM5, 0, 0.4, -2.25);
      bx(1.8, 0.2, 0.1, TRIM5, 0, 0.4, 2.3);
      lights(-2.3, 2.3, 0.7, 0.65, 0.34);
      circles = [{ z: -0.4, r: 2.2 }, { z: 1.4, r: 2 }];
      if (type === "ambulance") {
        for (const sx of [-1, 1]) {
          bx(0.03, 0.2, 3.9, 14033691, sx * 0.99, 0.98, 0.15);
          bx(0.03, 0.46, 0.13, 14033691, sx * 0.99, 1.4, 1);
          bx(0.03, 0.13, 0.46, 14033691, sx * 0.99, 1.4, 1);
        }
        bx(0.9, 0.08, 0.26, TRIM5, 0, 1.84, -1.1);
        bx(0.28, 0.1, 0.2, 16712704, -0.26, 1.91, -1.1, lamp);
        bx(0.28, 0.1, 0.2, 665855, 0.26, 1.91, -1.1, lamp);
      }
    } else if (type === "bus") {
      bx(2.4, 1.9, 9, hex2, 0, 1.75, 0);
      bx(2.1, 0.5, 9, TRIM5, 0, 0.55, 0);
      bx(2.46, 0.14, 9.06, 15527921, 0, 2.74, 0);
      bx(2.46, 0.12, 9.06, 15527921, 0, 1.12, 0);
      for (const sx of [-1, 1]) {
        bx(0.04, 0.8, 7.6, GLASS4, sx * 1.21, 2.1, 0.5);
        for (let i = 0; i < 6; i++) bx(0.06, 0.82, 0.12, hex2, sx * 1.215, 2.1, -3.2 + i * 1.45);
      }
      bx(0.04, 1.6, 1, 1777959, 1.21, 1.7, -3.55);
      bx(2.1, 1, 0.05, GLASS4, 0, 2.15, -4.52);
      bx(1.5, 0.24, 0.05, 16757575, 0, 2.62, -4.53, lamp);
      bx(1.9, 0.7, 0.05, GLASS4, 0, 2.1, 4.52);
      bx(2.4, 0.3, 0.14, TRIM5, 0, 0.62, -4.55);
      bx(2.4, 0.3, 0.14, TRIM5, 0, 0.62, 4.55);
      lights(-4.58, 4.58, 0.9, 0.9, 0.4);
      circles = [{ z: -3.2, r: 2.4 }, { z: 0, r: 2.4 }, { z: 3.2, r: 2.4 }];
    } else {
      bx(2.3, 2.1, 2.2, hex2, 0, 1.7, -4);
      bx(2.1, 0.7, 0.08, GLASS4, 0, 2.3, -5.11);
      bx(2.5, 2.8, 6.4, 14474460, 0, 2.2, 0.6);
      bx(2.2, 0.4, 9.4, TRIM5, 0, 0.75, -0.2);
      lights(-5.14, 4.53, 0.9, 0.8, 0.4);
      circles = [{ z: -3.8, r: 2.4 }, { z: 0, r: 2.4 }, { z: 3.2, r: 2.4 }];
    }
    e = { body: GS.mergeGeos(body), lamp: GS.mergeGeos(lamp), circles };
    trafficCache.set(key, e);
    return e;
  }
  function wheelGeo(rad) {
    const k = rad.toFixed(2);
    let g = wheelCache2.get(k);
    if (g) return g;
    const parts = [];
    const tire = new THREE.CylinderGeometry(rad, rad, 0.32, 14);
    tire.rotateZ(Math.PI / 2);
    parts.push(paint(GS.plain(tire), 855311));
    const rim = new THREE.CylinderGeometry(rad * 0.62, rad * 0.62, 0.34, 10);
    rim.rotateZ(Math.PI / 2);
    parts.push(paint(GS.plain(rim), 8225675));
    for (let i = 0; i < 3; i++) parts.push(xform(paint(GS.plain(new THREE.BoxGeometry(0.36, rad * 1.3, 0.07)), 12896719), 0, 0, 0, i * Math.PI / 3));
    g = GS.mergeGeos(parts);
    wheelCache2.set(k, g);
    return g;
  }
  function makeTrafficCar(type, hex2) {
    const e = buildTraffic(type, hex2);
    const g = new THREE.Group();
    g.rotation.order = "YXZ";
    const bm = new THREE.Mesh(e.body, trafficMat);
    bm.castShadow = true;
    g.add(bm);
    g.add(new THREE.Mesh(e.lamp, lightsMat));
    const spins = [], wheels = [];
    const rad = { hatch: 0.34, taxi: 0.34, sport: 0.33, pickup: 0.4, van: 0.38, ambulance: 0.38, bus: 0.5, truck: 0.5 }[type];
    const zs = { hatch: [-1.2, 1.2], taxi: [-1.2, 1.2], sport: [-1.25, 1.25], pickup: [-1.5, 1.5], van: [-1.5, 1.5], ambulance: [-1.5, 1.5], bus: [-2.9, 2.5], truck: [-3.6, 0.8, 2.6] }[type];
    const track = type === "hatch" || type === "taxi" ? 0.9 : type === "sport" ? 0.93 : type === "truck" ? 1 : type === "bus" ? 1.12 : 0.95;
    const wg = wheelGeo(rad);
    for (const z of zs) for (const sx of [-1, 1]) {
      const sp = new THREE.Group();
      sp.position.set(sx * track, rad, z);
      sp.add(new THREE.Mesh(wg, trafficMat));
      g.add(sp);
      spins.push(sp);
    }
    scene.add(g);
    return { g, spins, circles: e.circles, body: bm };
  }
  function laneX(k, z, zdir) {
    return k * ROAD_SP + wig(z, k) + 3.3 * (zdir < 0 ? 1 : -1);
  }
  function trySpawnTraffic() {
    if (Math.abs(roadOffset(GS.P.x, GS.P.z)) > 500) return;
    const k = Math.round(GS.P.x / ROAD_SP);
    const zdir = Math.random() < 0.5 ? -1 : 1;
    const z = GS.P.z + (Math.random() < 0.5 ? 1 : -1) * (420 + Math.random() * 180);
    for (const o of traffic) if (o.k === k && o.zdir === zdir && Math.abs(o.z - z) < 60) return;
    const type = pickCarType(false);
    const m = makeTrafficCar(type, carColor(type));
    const v = 18 + Math.random() * 14 + (type === "sport" ? 8 : type === "ambulance" ? 5 : type === "bus" ? -4 : 0);
    traffic.push({ type, g: m.g, body: m.body, spins: m.spins, circles: m.circles, k, z, zdir, v, vt: v, x: laneX(k, z, zdir), y: 0, yaw: 0, fx: 0, fz: zdir, pitch: 0, base: v, wOn: true });
  }
  function updateTraffic(dt) {
    trafficTimer -= dt;
    if (trafficTimer <= 0) {
      trafficTimer = 0.7;
      if (traffic.length < MAXT) trySpawnTraffic();
    }
    for (let i = traffic.length - 1; i >= 0; i--) {
      const T2 = traffic[i];
      if (Math.hypot(T2.x - GS.P.x, T2.z - GS.P.z) > 800) {
        scene.remove(T2.g);
        traffic.splice(i, 1);
        continue;
      }
      let vt = T2.base;
      for (const o of traffic) {
        if (o === T2 || o.k !== T2.k || o.zdir !== T2.zdir) continue;
        const gap = (o.z - T2.z) * T2.zdir - 6;
        if (gap > 0 && gap < 40) vt = Math.min(vt, o.v, Math.max(0, gap * 1.2));
      }
      const gp = (GS.P.z - T2.z) * T2.zdir - 6;
      if (gp > 0 && gp < 40 && Math.abs(GS.P.x - T2.x) < 2.8) vt = Math.min(vt, Math.max(0, gp * 1.2));
      T2.v += clamp3(vt - T2.v, -25 * dt, 6 * dt);
      const dxdz = (wig(T2.z + 1, T2.k) - wig(T2.z - 1, T2.k)) / 2;
      T2.z += T2.zdir * T2.v * dt / Math.sqrt(1 + dxdz * dxdz);
      T2.x = laneX(T2.k, T2.z, T2.zdir);
      const dxv = dxdz * T2.zdir, dzv = T2.zdir, l = Math.hypot(dxv, dzv);
      T2.fx = dxv / l;
      T2.fz = dzv / l;
      T2.yaw = Math.atan2(-T2.fx, -T2.fz);
      const hf = surfaceAt(T2.x + T2.fx * 1.8, T2.z + T2.fz * 1.8), hb = surfaceAt(T2.x - T2.fx * 1.8, T2.z - T2.fz * 1.8);
      T2.y = (hf + hb) / 2;
      T2.pitch = Math.atan2(hf - hb, 3.6);
      const dd = Math.hypot(T2.x - GS.P.x, T2.z - GS.P.z), nearC = dd < 150;
      if (nearC) for (const s of T2.spins) s.rotation.x -= T2.v * dt / 0.4;
      if (nearC !== T2.wOn) {
        T2.wOn = nearC;
        for (const s of T2.spins) s.visible = nearC;
      }
      T2.body.castShadow = dd < 125;
      T2.g.visible = dd < 640;
    }
  }
  function destroyTraffic(T2, i, power, lite) {
    GS.createExplosion(T2.x, T2.y, T2.z, power, lite);
    traffic.splice(i, 1);
    if (lite) scene.remove(T2.g);
    else {
      const fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), sp = 16 + 9 * power + Math.hypot(GS.P.vx, GS.P.vz) * 0.45;
      wrecks.push({
        g: T2.g,
        x: T2.x,
        y: T2.y,
        z: T2.z,
        vx: fx2 * sp + (Math.random() - 0.5) * 6,
        vz: fz * sp + (Math.random() - 0.5) * 6,
        vy: 11 + Math.random() * 6,
        sx: (Math.random() - 0.5) * 7,
        sy: (Math.random() - 0.5) * 5,
        sz: (Math.random() - 0.5) * 8,
        rx: T2.pitch || 0,
        ry: T2.yaw,
        rz: 0,
        age: 0,
        pf: 0
      });
    }
    GS.carsDestroyed++;
    GS.addMoney(GS.CAR_REW[T2.type] || 30, CAR_NAME[T2.type] || "Voiture");
    GS.heatAdd(9, "voiture");
  }
  function collideTraffic() {
    for (let i = traffic.length - 1; i >= 0; i--) {
      const T2 = traffic[i];
      const tbx = Math.sin(T2.yaw), tbz = Math.cos(T2.yaw);
      let hit = false, impact = 0, hnx = 0, hnz = 0;
      for (const c of T2.circles) {
        const cx = T2.x + tbx * c.z, cz = T2.z + tbz * c.z;
        const ex = GS.P.x - cx, ez = GS.P.z - cz, rr = c.r + 1.7;
        const d2 = ex * ex + ez * ez;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 1e-3, nx = ex / d, nz = ez / d;
          const rel = (GS.P.vx - T2.fx * T2.v) * nx + (GS.P.vz - T2.fz * T2.v) * nz;
          impact = Math.max(impact, Math.abs(rel));
          GS.P.x += nx * (rr - d) * 0.45;
          GS.P.z += nz * (rr - d) * 0.45;
          hit = true;
          hnx = nx;
          hnz = nz;
          break;
        }
      }
      if (hit) {
        const pw = clamp3(impact / 22, 0.8, 1.8);
        destroyTraffic(T2, i, pw, false);
        const kick = 12 + 8 * pw, fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw);
        GS.P.vx += fx2 * kick;
        GS.P.vz += fz * kick;
        GS.nitK = Math.min(1, GS.nitK + 0.7);
      }
    }
  }
  var traffic, MAXT, trafficTimer, TRAFFIC_COLORS2, CAR_NAME, BUS_COLORS, trafficMat, lightsMat, GLASS4, TRIM5, HEADC2, TAILC2, trafficCache, wheelCache2, wrecks;
  var init_traffic2 = __esm({
    "games/goofy/traffic/traffic.js"() {
      init_shared();
      init_player_1();
      init_render_1();
      init_tools();
      init_world_1();
      traffic = [];
      MAXT = 12;
      trafficTimer = 1;
      TRAFFIC_COLORS2 = [12597547, 2719929, 15844367, 2600544, 15528177, 2899536, 9323693, 15105570, 9807270];
      CAR_NAME = { hatch: "Citadine", taxi: "Taxi", sport: "Voiture de sport", pickup: "Pick-up", van: "Camionnette", ambulance: "Ambulance", bus: "Bus", truck: "Camion" };
      BUS_COLORS = [3108789, 12597547, 3050327, 14715422];
      trafficMat = useEnv(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.3 }), 0.65);
      lightsMat = new THREE.MeshBasicMaterial({ vertexColors: true });
      GLASS4 = 989992;
      TRIM5 = 1382170;
      HEADC2 = 16773577;
      TAILC2 = 12852252;
      trafficCache = /* @__PURE__ */ new Map();
      wheelCache2 = /* @__PURE__ */ new Map();
      GS.carsDestroyed = save.c | 0;
      wrecks = [];
    }
  });

  // games/goofy/fx/fx.js
  function Pool(geo, mat, N, tinted) {
    const m = new THREE.InstancedMesh(geo, mat, N);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (tinted) {
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    m.count = 0;
    scene.add(m);
    const a = [];
    for (let i = 0; i < N; i++) a.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, s: 1, sc: 0, r: 1, g: 1, b: 1, br: 1, bg: 1, bb: 1, k: 0, gr: 0, gy: 0 });
    return { m, a, N, ptr: 0, tinted };
  }
  function pt(pool, x, y, z, vx, vy, vz, s, life, r, g, b) {
    const p = pool.a[pool.ptr];
    pool.ptr = (pool.ptr + 1) % pool.N;
    p.on = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.s = s;
    p.sc = s;
    p.age = 0;
    p.life = life;
    p.r = p.br = r;
    p.g = p.bg = g;
    p.b = p.bb = b;
    p.k = 0;
    p.gr = 0;
    return p;
  }
  function flush(pool, ox, oz) {
    const arr = pool.m.instanceMatrix.array, ca = pool.tinted ? pool.m.instanceColor.array : null;
    let n = 0;
    for (let i = 0; i < pool.N; i++) {
      const p = pool.a[i];
      if (!p.on) continue;
      const o = n * 16, s = p.sc;
      arr[o] = s;
      arr[o + 1] = 0;
      arr[o + 2] = 0;
      arr[o + 3] = 0;
      arr[o + 4] = 0;
      arr[o + 5] = s;
      arr[o + 6] = 0;
      arr[o + 7] = 0;
      arr[o + 8] = 0;
      arr[o + 9] = 0;
      arr[o + 10] = s;
      arr[o + 11] = 0;
      arr[o + 12] = p.x - ox;
      arr[o + 13] = p.y;
      arr[o + 14] = p.z - oz;
      arr[o + 15] = 1;
      if (ca) {
        ca[n * 3] = p.r;
        ca[n * 3 + 1] = p.g;
        ca[n * 3 + 2] = p.b;
      }
      n++;
    }
    pool.m.count = n;
    if (n) {
      pool.m.instanceMatrix.needsUpdate = true;
      if (ca) pool.m.instanceColor.needsUpdate = true;
    }
  }
  function addSplat(x, z, s, c) {
    const p = splat.a[splat.ptr];
    splat.ptr = (splat.ptr + 1) % splat.N;
    const col = c || confetti();
    p.on = true;
    p.x = x;
    p.z = z;
    p.y = surfaceAt(x, z) + 0.12;
    p.sc = s;
    p.r = col[0];
    p.g = col[1];
    p.b = col[2];
  }
  function puff(x, y, z) {
    const p = pt(smoke, x, y, z, 0, 1.5, 0, 0.5, 1.1, 0.82, 0.82, 0.82);
    p.gr = 4.4;
    p.k = 1;
  }
  function createExplosion(x, y, z, power = 1, lite = false) {
    const rnd = Math.random, pw = Math.max(0.8, power), life = 1.55 / pw;
    y += 1.1;
    pt(glow, x, y, z, 0, 0, 0, lite ? 1 : 1.5, lite ? 0.42 : 0.6, 1, 0.72, 0.38).k = 1;
    const nb = lite ? 3 : 7;
    for (let i = 0; i < nb; i++) pt(glow, x + (rnd() - 0.5) * 1.4, y + (rnd() - 0.3) * 1.2, z + (rnd() - 0.5) * 1.4, (rnd() - 0.5) * 4, 1 + rnd() * 4, (rnd() - 0.5) * 4, 0.7 + rnd() * 1.2, (0.55 + rnd() * 0.5) / pw, 1, 0.38 + rnd() * 0.25, 0.08).k = 2;
    const nc = lite ? 12 : 44;
    for (let i = 0; i < nc; i++) {
      const c = FIRE_COLS[i % 5];
      pt(fire, x + (rnd() - 0.5) * 1.2, y + (rnd() - 0.5), z + (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 19, 4 + rnd() * 17, (rnd() - 0.5) * 19, (lite ? 0.09 : 0.2) + rnd() * (lite ? 0.25 : 0.55), life * (0.7 + rnd() * 0.4), c[0], c[1], c[2]);
    }
    const ns = lite ? 4 : 9;
    for (let i = 0; i < ns; i++) {
      const k = 0.18 + rnd() * 0.12;
      const p = pt(smoke, x + (rnd() - 0.5) * 1.4, y + rnd() * 0.6, z + (rnd() - 0.5) * 1.4, (rnd() - 0.5) * 4, 1 + rnd() * 4, (rnd() - 0.5) * 4, 0.45 + rnd() * 0.55, life * (0.9 + rnd() * 0.5), k, k * 0.97, k * 0.94);
      p.gr = 0.9;
    }
    addSplat(x, z, 2.2 * Math.min(pw, 1.8), SCORCH_COL);
  }
  function bleed(x, y, z, power, vx, vz) {
    const n = Math.floor(70 * power), gy = surfaceAt(x, z);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, sp = 2 + Math.random() * 11 * power;
      const p = pt(blood, x, y, z, Math.cos(a) * sp + vx * 0.35, 3 + Math.random() * 13 * power, Math.sin(a) * sp + vz * 0.35, 0.07 + Math.random() * 0.2, 9, ...confetti());
      p.gy = gy;
    }
    const ns = Math.floor(5 + 8 * power);
    for (let k = 0; k < ns; k++) addSplat(x + (Math.random() - 0.5) * 5 * power, z + (Math.random() - 0.5) * 5 * power, 0.6 + Math.random() * 2.2 * power);
  }
  function updateWrecks(dt) {
    for (let i = wrecks.length - 1; i >= 0; i--) {
      const w = wrecks[i];
      w.age += dt;
      w.vy -= 22 * dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z += w.vz * dt;
      w.rx += w.sx * dt;
      w.ry += w.sy * dt;
      w.rz += w.sz * dt;
      if ((w.pf -= dt) < 0) {
        w.pf = 0.07;
        puff(w.x, w.y + 0.8, w.z);
        pt(fire, w.x, w.y + 0.6, w.z, (Math.random() - 0.5) * 3, 1 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.25 + Math.random() * 0.3, 0.5, 1, 0.55, 0.15);
      }
      if (w.age > 0.5 && w.y <= surfaceAt(w.x, w.z) + 0.4 || w.age > 2.2) {
        createExplosion(w.x, Math.max(w.y, surfaceAt(w.x, w.z)), w.z, 1, true);
        scene.remove(w.g);
        wrecks.splice(i, 1);
      }
    }
  }
  function updateFx(dt) {
    updateWrecks(dt);
    for (const p of fire.a) {
      if (!p.on) continue;
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        p.on = false;
        continue;
      }
      p.vy -= 19 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.sc = p.s * (1 - ss(0.65, 1, u));
    }
    for (const p of glow.a) {
      if (!p.on) continue;
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        p.on = false;
        continue;
      }
      let f;
      if (p.k === 1) {
        p.sc = p.s * (1.2 + (p.s > 1.2 ? 2.6 : 6.5) * u);
        f = (1 - u) * (1 - u);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.sc = p.s * (0.5 + 1.1 * u);
        f = 1 - u;
      }
      p.r = p.br * f;
      p.g = p.bg * f;
      p.b = p.bb * f;
    }
    for (const p of smoke.a) {
      if (!p.on) continue;
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        p.on = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.sc = p.s * (1 + p.age * p.gr) * (u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1);
    }
    for (const p of blood.a) {
      if (!p.on) continue;
      p.vy -= 24 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y <= p.gy) {
        p.on = false;
        if (Math.random() < 0.3) addSplat(p.x, p.z, 0.25 + Math.random() * 0.6);
      }
    }
  }
  function flushParticles(ox, oz) {
    flush(fire, ox, oz);
    flush(glow, ox, oz);
    flush(smoke, ox, oz);
    flush(blood, ox, oz);
    flush(splat, ox, oz);
  }
  function clearParticles() {
    for (const pl of [fire, glow, smoke, blood, splat]) for (const p of pl.a) p.on = false;
  }
  function spawnGoofy(id) {
    const it = GOOFY_STUFF.find((s) => s.id === id);
    if (it && GS.started) it.fn();
  }
  function updateGoofy(dt) {
    if (discoT <= 0) return;
    discoT -= dt;
    host.ctx.canvas.style.filter = discoT > 0 ? "hue-rotate(" + ((8 - discoT) * 220 % 360).toFixed(0) + "deg) saturate(1.6)" : "";
  }
  var chipG, fire, glow, smoke, blood, splatG, splat, FIRE_COLS, CONFETTI, confetti, SCORCH_COL, reduced, discoT, GOOFY_STUFF;
  var init_fx2 = __esm({
    "games/goofy/fx/fx.js"() {
      init_shared();
      init_render_1();
      init_traffic2();
      init_world_1();
      GS.pt = pt;
      chipG = new THREE.SphereGeometry(1, 5, 4);
      fire = Pool(chipG, new THREE.MeshBasicMaterial(), 420, true);
      GS.fire = fire;
      glow = Pool(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 96, true);
      smoke = Pool(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }), 260, true);
      blood = Pool(chipG, new THREE.MeshLambertMaterial({ color: 16777215 }), 450, false);
      splatG = new THREE.CircleGeometry(1, 12);
      splatG.rotateX(-Math.PI / 2);
      splat = Pool(splatG, new THREE.MeshLambertMaterial({ color: 16777215, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 140, true);
      FIRE_COLS = [[1, 0.82, 0.4], [1, 0.48, 0.14], [0.9, 0.28, 0.1], [0.22, 0.22, 0.22], [0.72, 0.72, 0.72]];
      CONFETTI = [[1, 0.35, 0.4], [1, 0.8, 0.2], [0.3, 0.85, 0.5], [0.35, 0.6, 1], [0.85, 0.45, 1], [1, 0.95, 0.9]];
      confetti = () => CONFETTI[Math.floor(Math.random() * CONFETTI.length)];
      SCORCH_COL = [0.06, 0.05, 0.045];
      GS.createExplosion = createExplosion;
      reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
      discoT = 0;
      GOOFY_STUFF = [{ id: "disco", label: "Mode disco", fn: () => {
        if (!reduced()) discoT = 8;
      } }];
      GS.spawnGoofy = spawnGoofy;
    }
  });

  // common/creatures/geo.js
  function tint(hex2, k) {
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return f(hex2 >> 16 & 255) << 16 | f(hex2 >> 8 & 255) << 8 | f(hex2 & 255);
  }
  function bakeParts(THREE2, parts, style, unit) {
    const voxel = style === "voxel";
    const u = unit || 0.1;
    const P2 = [], K2 = [];
    const tc = new THREE2.Color(), eu = new THREE2.Euler(), mm = new THREE2.Matrix4(), q = new THREE2.Quaternion();
    const vA = new THREE2.Vector3(), vB = new THREE2.Vector3(), UP = new THREE2.Vector3(0, 1, 0);
    const paint3 = (hex2, n) => {
      tc.set(hex2).convertSRGBToLinear();
      for (let i = 0; i < n; i++) K2.push(tc.r, tc.g, tc.b);
    };
    const pushGeo = (g, hex2) => {
      const geo2 = g.index ? g.toNonIndexed() : g, a = geo2.attributes.position.array;
      for (let i = 0; i < a.length; i++) P2.push(a[i]);
      paint3(hex2, a.length / 3);
      if (geo2 !== g) geo2.dispose();
      g.dispose();
    };
    const snapS = (v) => Math.max(u, Math.round(v / u) * u);
    const snapC = (c, s) => Math.round((c - s / 2) / u) * u + s / 2;
    const seen = /* @__PURE__ */ new Set();
    function vbox(cx, cy, cz, w, h3, d, hex2) {
      const sw = snapS(w), sh = snapS(h3), sd = snapS(d), x = snapC(cx, sw), y = snapC(cy, sh), z = snapC(cz, sd);
      const key = x.toFixed(3) + "|" + y.toFixed(3) + "|" + z.toFixed(3) + "|" + sw.toFixed(3) + "|" + sh.toFixed(3) + "|" + sd.toFixed(3) + "|" + hex2;
      if (seen.has(key)) return;
      seen.add(key);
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
      for (const f of F) for (const i of [0, 1, 2, 0, 2, 3]) P2.push(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]);
      paint3(hex2, 36);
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
      const L = p.h, base = Math.max(p.w, p.d);
      for (let i = 0; i < 3; i++) {
        const s = base * (1 - i / 3), along = (-L / 2 + (i + 0.5) * L / 3) * sg;
        const cx = p.x + (ax === 0 ? along : 0), cy = p.y + (ax === 1 ? along : 0), cz = p.z + (ax === 2 ? along : 0);
        vbox(cx, cy, cz, ax === 0 ? L / 3 : s, ax === 1 ? L / 3 : s, ax === 2 ? L / 3 : s, p.c);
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
    const geo = new THREE2.BufferGeometry();
    geo.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(P2), 3));
    geo.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(K2), 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    geo.userData.shared = true;
    return geo;
  }
  function mergeBaked2(THREE2, items2) {
    const P2 = [], N = [], K2 = [], v = new THREE2.Vector3(), nm = new THREE2.Matrix3();
    for (const it of items2) {
      const pos = it.geo.attributes.position.array, nor = it.geo.attributes.normal.array, col = it.geo.attributes.color.array;
      nm.getNormalMatrix(it.m);
      for (let i = 0; i < pos.length; i += 3) {
        v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(it.m);
        P2.push(v.x, v.y, v.z);
        v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(nm).normalize();
        N.push(v.x, v.y, v.z);
        K2.push(col[i], col[i + 1], col[i + 2]);
      }
    }
    const geo = new THREE2.BufferGeometry();
    geo.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(P2), 3));
    geo.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(N), 3));
    geo.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(K2), 3));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return geo;
  }
  var TAU3, B, S, C, T;
  var init_geo3 = __esm({
    "common/creatures/geo.js"() {
      TAU3 = Math.PI * 2;
      B = (w, h3, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: "box", w, h: h3, d, c, x, y, z, rx, ry, rz });
      S = (w, h3, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: "sph", w, h: h3, d, c, x, y, z, rx, ry, rz });
      C = (w, h3, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: "cone", w, h: h3, d, c, x, y, z, rx, ry, rz });
      T = (pts, r0, r1, c, lo) => ({ k: "tube", pts, r0, r1: r1 === void 0 ? r0 : r1, c, lo: !!lo });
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
      S(wid, hgt, len * 0.78, col, 0, by, 0),
      S(wid * 0.95, hgt * 1.04, len * 0.46, col, 0, by + hgt * 0.03, -len * 0.2),
      S(wid * 0.92, hgt * 0.98, len * 0.44, col, 0, by - hgt * 0.01, len * 0.24)
    ];
    if (o.belly !== void 0) body.push(S(wid * 0.72, hgt * 0.45, len * 0.7, o.belly, 0, by - hgt * 0.3, 0));
    if (o.bodyExtra) body.push(...o.bodyExtra);
    const hpy = topY + neck * 0.9 - hh * 0.1, hpz = -(len * 0.5 + (o.reach === void 0 ? 0.08 : o.reach));
    body.push(T([[0, by + hgt * 0.15, -len * 0.3], [0, (by + hgt * 0.15 + hpy) / 2 + neck * 0.1, (-len * 0.3 + hpz) / 2], [0, hpy - hh * 0.1, hpz + hl * 0.12]], nw * 0.62, nw * 0.46, col));
    const sn = o.snout || "blunt", sc = o.snoutCol === void 0 ? tint(hc, 0.85) : o.snoutCol;
    const head2 = [S(hw, hh, hl * 0.62, hc, 0, 0, -hl * 0.22)];
    if (sn === "pointy") head2.push(S(hw * 0.5, hh * 0.5, hl * 0.62, sc, 0, -hh * 0.1, -hl * 0.58), S(hw * 0.2, hh * 0.2, hw * 0.2, 1381653, 0, -hh * 0.06, -hl * 0.9));
    else if (sn === "short") head2.push(S(hw * 0.62, hh * 0.52, hl * 0.4, sc, 0, -hh * 0.2, -hl * 0.55), S(hw * 0.3, hh * 0.16, hw * 0.16, 1774866, 0, -hh * 0.15, -hl * 0.78));
    else head2.push(S(hw * 0.8, hh * 0.55, hl * 0.42, sc, 0, -hh * 0.2, -hl * 0.62), S(hw * 0.5, hh * 0.18, hw * 0.12, tint(sc, 0.6), 0, -hh * 0.18, -hl * 0.84));
    for (const sx of [-1, 1]) head2.push(S(hw * 0.14, hh * 0.18, hw * 0.12, eye, sx * hw * 0.4, hh * 0.12, -hl * 0.33));
    const ears = o.ears || "round", ed = o.earCol === void 0 ? dark : o.earCol;
    for (const sx of [-1, 1]) {
      if (ears === "round") head2.push(S(hw * 0.3, hh * 0.38, hw * 0.12, ed, sx * hw * 0.52, hh * 0.5, hl * 0.02, 0, 0, sx * 0.5));
      else if (ears === "long") head2.push(S(hw * 0.22, hh * 1.7, hw * 0.12, hc, sx * hw * 0.34, hh * 1, hl * 0.06, 0.2, 0, sx * 0.14), S(hw * 0.12, hh * 1.4, hw * 0.08, ed, sx * hw * 0.34, hh * 1, hl * 0.03, 0.2, 0, sx * 0.14));
      else if (ears === "pointed") head2.push(C(hw * 0.34, hh * 0.65, hw * 0.2, hc, sx * hw * 0.32, hh * 0.62, hl * 0.02, 0, 0, sx * 0.12));
      else if (ears === "floppy") head2.push(B(hw * 0.14, hh * 0.75, hw * 0.4, ed, sx * hw * 0.58, -hh * 0.05, hl * 0.02, 0, 0, sx * 0.2));
    }
    if (o.headExtra) head2.push(...o.headExtra);
    const hz = Math.max(hw, hh) * 0.75, bz = Math.max(wid, hgt) * 0.62;
    const def = {
      rig: "quad",
      body,
      upper: null,
      zones: [{ n: "body", x: 0, y: by, z: -len * 0.18, r: bz, m: 1 }, { n: "body", x: 0, y: by, z: len * 0.22, r: bz * 0.97, m: 1 }, { n: "head", x: 0, y: hpy, z: hpz - hl * 0.3, r: hz, m: 2 }],
      head: { pivot: [0, hpy, hpz], parts: head2, base: { x: o.headPitch || 0, y: 0, z: o.headRoll || 0 } },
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
      const L = hipY * (sx > 0 ? legR : 1), hoofH = Math.min(0.09, L * 0.16), x = sx * wid * 0.3;
      const parts = [
        T([[0, 0, 0], [0, -L * 0.5, front ? -0.01 : 0.03], [0, -(L - hoofH), 0]], lw * 0.62, lw * 0.42, lc),
        B(lw * 1.05, hoofH, lw * 1.25, hoof, 0, -L + hoofH / 2, -lw * 0.1)
      ];
      if (front) parts.push(S(lw * 1.6, L * 0.36, lw * 1.8, col, 0, -L * 0.13, 0));
      else parts.push(S(lw * (o.thigh || 1.9), L * (o.thigh ? 0.6 : 0.46), lw * (o.thigh || 1.9) * 1.1, col, 0, -L * 0.17, 0.02));
      const ph = bound ? front ? 0 : 0.9 : sx < 0 === front ? 0 : PI;
      const wph = (sx < 0 ? front ? 0.25 : 0 : front ? 0.75 : 0.5) * 2 * PI;
      def.limbs.push({ pivot: [x, hipY, front ? -len * 0.3 : len * 0.3], parts, ph, wph, ax: "x", amp: bound ? front ? 0.8 : 1 : 0.7, role: "leg", front });
      tipMin = Math.min(tipMin, x * Math.sin(roll) + (hipY - L) * Math.cos(roll));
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
    const body = o.torsoParts ? o.torsoParts.slice() : [blocky ? B(tw, th, td, col, 0, th / 2, 0) : S(tw, th, td, col, 0, th * 0.5, 0)];
    if (!blocky && !o.torsoParts) body.push(S(tw * 0.9, th * 0.4, td * 0.95, tint(col, 0.9), 0, th * 0.12, 0));
    if (o.bodyExtra) body.push(...o.bodyExtra);
    const head2 = [blocky ? B(hw, hh, hd, headCol, 0, 0, -hd * 0.2) : S(hw, hh, hd, headCol, 0, 0, -hd * 0.2)];
    if (o.headExtra) head2.push(...o.headExtra);
    const def = {
      rig: "biped",
      body,
      upper: { pivot: [0, legL, 0], pitch: -stoop },
      head: { pivot: [0, th + neck, -td * 0.18 - (o.headFwd || 0)], parts: head2, base: { x: o.headPitch === void 0 ? stoop * 0.6 : o.headPitch, y: 0, z: 0 } },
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
    const legPart = (L) => blocky ? [B(legW * 2, L, legW * 2, legCol, 0, -L / 2, 0), B(legW * 2.3, 0.14, legW * 3.2, foot, 0, -L + 0.07, -legW * 0.6)] : [T([[0, 0, 0], [0, -L * 0.5, -0.04], [0, -L + 0.08, 0]], legW, legW * 0.7, legCol), B(legW * 2.2, 0.1, legW * 3.4, foot, 0, -L + 0.05, -legW * 0.8)];
    const armPart = (sx) => {
      const p = blocky ? [B(armW * 2, armL, armW * 2, armCol, 0, -armL / 2, 0), B(hand, hand, hand, tint(armCol, 0.85), 0, -armL - hand * 0.3, 0)] : [T([[0, 0, 0], [0, -armL * 0.5, -armL * 0.05], [0, -armL, -armL * 0.03]], armW, armW * 0.8, armCol), S(hand, hand * 1.2, hand, tint(armCol, 0.85), 0, -armL - hand * 0.2, -armL * 0.03)];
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
    const head2 = [];
    if (stag) for (const sx of [-1, 1]) {
      head2.push(
        T([[sx * 0.06, 0.1, 0.02], [sx * 0.12, 0.35, 0], [sx * 0.2, 0.6, -0.06], [sx * 0.2, 0.86, -0.12]], 0.028, 0.012, bone),
        T([[sx * 0.12, 0.35, 0], [sx * 0.2, 0.46, -0.13], [sx * 0.22, 0.6, -0.22]], 0.02, 0.01, bone),
        T([[sx * 0.2, 0.6, -0.06], [sx * 0.32, 0.7, -0.05], [sx * 0.38, 0.84, -0.07]], 0.02, 0.01, bone)
      );
    }
    const body = [S(0.3, 0.32, 0.1, cream, 0, by + 0.05, len * 0.5 - 0.03)];
    if (!stag) for (let i = 0; i < 6; i++) body.push(S(0.07, 0.05, 0.07, cream, (i % 2 ? 1 : -1) * 0.14, by + 0.2, -0.45 + i * 0.2));
    return quadruped({ len, wid: 0.5, hgt: 0.55, legH: 0.85, neck: 0.55, nw: 0.2, hw: 0.2, hh: 0.22, hl: 0.4, lw: 0.09, col, dark: 5913378, belly: 14271648, legCol: tint(col, 0.82), snout: "pointy", snoutCol: 7031344, ears: "round", earCol: 7031344, reach: 0.1, headExtra: head2, bodyExtra: body, tailParts: [S(0.1, 0.14, 0.1, cream, 0, -0.04, 0.05)], walk: 1.6, run: 8, stride: 2.2, height: stag ? 2.35 : 1.75 });
  }
  function wolf(v) {
    const col = pick2([7830400, 3422269, 14474456], v), len = 1.3, by = 0.6 + 0.25;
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
      bodyExtra: [S(0.4, 0.34, 0.4, tint(col, 1.12), 0, by + 0.1, -len * 0.28)],
      tailParts: [S(0.16, 0.16, 0.5, col, 0, -0.14, 0.24), S(0.13, 0.13, 0.2, tint(col, 0.5), 0, -0.2, 0.5)],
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
      bodyExtra: [S(0.36, 0.4, 0.34, col, 0, by + 0.04, 0.2)],
      tailParts: [S(0.15, 0.15, 0.15, 16184298, 0, 0, 0.07)],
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
      headExtra: [S(0.26, 0.12, 0.2, white, 0, -0.08, -0.12)],
      tailParts: [S(0.2, 0.2, 0.5, col, 0, -0.04, 0.27), S(0.2, 0.2, 0.18, white, 0, -0.04, 0.58)],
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
    const body = [S(0.3, 0.14, 0.5, col, 0, 0.15, 0.02), S(0.24, 0.08, 0.44, belly, 0, 0.11, 0.02), B(0.06, 0.03, 0.4, dark, 0, 0.225, 0.02)];
    for (let i = 0; i < 4; i++) body.push(C(0.04, 0.07, 0.04, dark, 0, 0.245, -0.12 + i * 0.1));
    const head2 = [S(0.2, 0.12, 0.24, col, 0, 0, -0.08), S(0.14, 0.08, 0.14, tint(col, 1.1), 0, -0.01, -0.2), S(0.05, 0.06, 0.05, 1118481, -0.08, 0.05, -0.08), S(0.05, 0.06, 0.05, 1118481, 0.08, 0.05, -0.08)];
    const d = crawler({ body, head: { pivot: [0, 0.16, -0.27], parts: head2, base: { x: 0, y: 0, z: 0 } }, tail: { pivot: [0, 0.14, 0.27], parts: [T([[0, 0, 0], [0, -0.01, 0.3], [0, -0.03, 0.55], [0, -0.04, 0.82]], 0.07, 0.012, col)] }, height: 0.3, length: 1.2, radius: 0.5, stride: 0.45, walk: 0.7, run: 3.2 });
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
        parts: [T([[0, 0, 0], [sx * 0.1, -0.02, 0], [sx * 0.14, -0.12, 0]], 0.03, 0.02, col), B(0.08, 0.02, 0.1, dark, sx * 0.15, -0.13, -0.02)]
      });
    }
    return d;
  }
  function scorpion(v) {
    const black = (v | 0) % 2 === 1, col = black ? 2959919 : 14200922, dark = black ? 7154989 : 9068330, light = tint(col, 1.12);
    const body = [S(0.42, 0.2, 0.5, col, 0, 0.24, 0.02), S(0.36, 0.18, 0.3, light, 0, 0.27, -0.2), S(0.05, 0.05, 0.05, 1118481, -0.06, 0.34, -0.3), S(0.05, 0.05, 0.05, 1118481, 0.06, 0.34, -0.3)];
    for (let i = 0; i < 3; i++) body.push(B(0.3 - i * 0.03, 0.07, 0.1, dark, 0, 0.35 - i * 0.015, 0.1 + i * 0.1));
    const d = crawler({ body, head: null, tail: { pivot: [0, 0.26, 0.3], parts: [
      T([[0, 0, 0], [0, 0.1, 0.18], [0, 0.32, 0.3], [0, 0.55, 0.28], [0, 0.7, 0.12], [0, 0.72, -0.05]], 0.07, 0.035, col),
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
        parts: [T([[0, 0, 0], [sx * 0.18, 0.07, dz[i] * 0.04], [sx * 0.3, -0.02, dz[i] * 0.08], [sx * 0.34, -0.22, dz[i] * 0.1]], 0.024, 0.012, dark)]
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
        parts: [T([[0, 0, 0], [sx * 0.07, 0, -0.09], [sx * 0.12, -0.02, -0.18]], 0.035, 0.028, col), S(0.13, 0.08, 0.16, col, sx * 0.14, -0.02, -0.24), S(0.05, 0.05, 0.14, dark, sx * 0.09, -0.02, -0.36), S(0.05, 0.05, 0.14, dark, sx * 0.19, -0.02, -0.36)]
      });
    }
    return d;
  }
  function cow(v) {
    const brown = (v | 0) % 2 === 1, white = 15921128, dark = brown ? 9067061 : 2763306, by = 0.7 + 0.425, len = 2;
    const body = [S(0.9, 0.5, 0.5, dark, 0.05, by + 0.18, 0.25), S(0.88, 0.46, 0.4, dark, -0.03, by - 0.05, -0.45), S(0.7, 0.5, 0.3, dark, 0, by + 0.2, -0.05), S(0.3, 0.2, 0.3, 15378848, 0, 0.66, len * 0.28)];
    const head2 = [S(0.27, 0.22, 0.3, dark, 0, 0.1, -0.16)];
    for (const sx of [-1, 1]) head2.push(C(0.07, 0.22, 0.07, 15260864, sx * 0.21, 0.2, 0, 0, 0, -sx * 0.7));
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
      headExtra: head2,
      tailParts: [T([[0, 0, 0], [0, -0.2, 0.05], [0, -0.7, 0.08]], 0.03, 0.02, white), S(0.1, 0.18, 0.1, dark, 0, -0.78, 0.08)],
      walk: 1.1,
      run: 4.5,
      stride: 1.9,
      bob: 0.02,
      height: 1.75
    });
  }
  function sheep(v) {
    const wool = pick2([15657695, 3815221, 13154458], v), by = 0.45 + 0.3, face = 3879984;
    const puffs = [[0.2, 0.12, -0.2], [-0.2, 0.12, -0.2], [0.2, 0.1, 0.25], [-0.2, 0.1, 0.25], [0, 0.3, 0], [0, 0.15, -0.45], [0, 0.12, 0.48]].map((p) => S(0.42, 0.4, 0.42, wool, p[0], by + p[1], p[2]));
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
      headExtra: [S(0.24, 0.14, 0.2, wool, 0, 0.14, 0)],
      tailParts: [S(0.16, 0.16, 0.2, wool, 0, -0.05, 0.1)],
      walk: 1,
      run: 4.5,
      stride: 1.4,
      bob: 0.025,
      height: 1.1
    });
  }
  function ibex(v) {
    const male = (v | 0) % 2 === 0, col = 10189398, horn = 13616037, k = male ? 1 : 0.45, head2 = [];
    for (const sx of [-1, 1]) {
      head2.push(T([[sx * 0.07, 0.1, 0.05], [sx * 0.1, 0.1 + 0.2 * k, 0.1], [sx * 0.12, 0.1 + 0.38 * k, 0.1 + 0.18 * k], [sx * 0.1, 0.1 + 0.45 * k, 0.1 + 0.42 * k]], 0.05, 0.016, horn));
      if (male) for (let i = 1; i < 4; i++) head2.push(B(0.12, 0.025, 0.04, 9405543, sx * 0.1, 0.1 + i * 0.1, 0.07 + i * 0.07 * i * 0.5));
    }
    head2.push(C(0.07, 0.16, 0.07, 4863526, 0, -0.2, -0.28, PI2, 0, 0));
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
      headExtra: head2,
      bodyExtra: [S(0.2, 0.12, 0.8, 4863526, 0, 0.65 + 0.55 + 0.02, 0)],
      tailParts: [S(0.1, 0.14, 0.1, 4863526, 0, -0.05, 0.05)],
      walk: 1.4,
      run: 7,
      stride: 1.7,
      height: 1.45
    });
  }
  function dahu() {
    const col = 8018492, by = 0.62 + 0.3, tuft = tint(col, 1.18), head2 = [];
    for (const sx of [-1, 1]) head2.push(T([[sx * 0.07, 0.12, 0], [sx * 0.08, 0.26, -0.03], [sx * 0.09, 0.35, 0.06]], 0.03, 0.012, 3813159));
    const fur = [];
    for (const sx of [-1, 1]) for (const z of [-0.35, 0, 0.35]) fur.push(S(0.3, 0.3, 0.34, tuft, sx * 0.24, by + 0.04, z));
    fur.push(S(0.34, 0.26, 0.5, tuft, 0, by + 0.28, -0.1));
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
      headExtra: head2,
      bodyExtra: fur,
      tailParts: [S(0.22, 0.22, 0.3, tuft, 0, 0, 0.14)],
      walk: 1.1,
      run: 5,
      stride: 1.3,
      height: 1.4
    });
  }
  function dog(v) {
    const col = pick2([14262858, 3090984, 15854816], v), tan = 12024637, brown = 9067061, by = 0.4 + 0.17;
    const extra = [B(0.24, 0.11, 0.1, 12339787, 0, by + 0.05, -0.28)];
    if ((v | 0) % 3 === 1) extra.push(S(0.2, 0.2, 0.3, tan, 0, by - 0.12, -0.2));
    if ((v | 0) % 3 === 2) extra.push(S(0.34, 0.2, 0.3, brown, 0.04, by + 0.08, 0.15), S(0.3, 0.2, 0.2, brown, -0.02, by + 0.04, -0.12));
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
      tailParts: [T([[0, 0, 0], [0, 0.12, 0.1], [0, 0.28, 0.12]], 0.035, 0.02, col)],
      walk: 1.5,
      run: 6.5,
      stride: 1.2,
      height: 0.85
    });
  }
  function pigeon(v) {
    const i = (v | 0) % 3, col = [9410726, 15658730, 9268309][i], neck = [5940627, 14474453, 8150688][i], foot = 13724266;
    const body = [
      S(0.26, 0.24, 0.42, col, 0, 0.28, 0),
      S(0.2, 0.2, 0.18, neck, 0, 0.34, -0.14),
      B(0.13, 0.03, 0.2, tint(col, 0.75), 0, 0.27, 0.27),
      S(0.075, 0.18, 0.34, tint(col, 0.88), -0.125, 0.3, 0.03),
      S(0.075, 0.18, 0.34, tint(col, 0.88), 0.125, 0.3, 0.03),
      B(0.08, 0.02, 0.2, 3817290, -0.125, 0.35, 0.05),
      B(0.08, 0.02, 0.2, 3817290, 0.125, 0.35, 0.05)
    ];
    const head2 = [
      S(0.14, 0.14, 0.15, i === 1 ? col : tint(col, 1.05), 0, 0, -0.02),
      C(0.05, 0.1, 0.05, 4011314, 0, -0.01, -0.11, -PI2 / 2, 0, 0),
      S(0.035, 0.035, 0.03, 15238954, -0.06, 0.02, -0.06),
      S(0.035, 0.035, 0.03, 15238954, 0.06, 0.02, -0.06)
    ];
    const d = {
      rig: "bird",
      body,
      upper: null,
      head: { pivot: [0, 0.42, -0.17], parts: head2, base: { x: 0, y: 0, z: 0 } },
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
      parts: [T([[0, 0, 0], [0, -0.1, 0], [0, -0.18, 0]], 0.018, 0.012, foot), B(0.07, 0.015, 0.1, foot, 0, -0.185, -0.03)]
    });
    return d;
  }
  var PI2, pick2;
  var init_animals = __esm({
    "common/creatures/animals.js"() {
      init_geo3();
      init_rigs();
      PI2 = Math.PI;
      pick2 = (list2, v) => list2[(v | 0) % list2.length];
    }
  });

  // common/creatures/monsters.js
  function wendigo() {
    const bone = 15261900, fur = 5984842, ant = [];
    for (const sx of [-1, 1]) ant.push(
      T([[sx * 0.1, 0.2, 0], [sx * 0.2, 0.55, 0], [sx * 0.3, 0.95, -0.05], [sx * 0.28, 1.3, -0.1]], 0.04, 0.015, bone),
      T([[sx * 0.2, 0.55, 0], [sx * 0.4, 0.7, -0.1], [sx * 0.55, 0.9, -0.12]], 0.03, 0.012, bone),
      T([[sx * 0.3, 0.95, -0.05], [sx * 0.5, 1.1, 0.05], [sx * 0.62, 1.3, 0.05]], 0.03, 0.012, bone)
    );
    const head2 = [
      ...ant,
      S(0.13, 0.13, 0.07, 855309, -0.09, 0.05, -0.25),
      S(0.13, 0.13, 0.07, 855309, 0.09, 0.05, -0.25),
      S(0.06, 0.05, 0.04, 16773800, -0.09, 0.05, -0.28),
      S(0.06, 0.05, 0.04, 16773800, 0.09, 0.05, -0.28),
      B(0.22, 0.1, 0.22, bone, 0, -0.22, -0.15),
      B(0.04, 0.06, 0.03, 16315624, -0.07, -0.15, -0.27),
      B(0.04, 0.06, 0.03, 16315624, 0.07, -0.15, -0.27)
    ];
    const body = [S(0.5, 0.3, 0.45, 7234650, 0, 1, 0)];
    for (let i = 0; i < 4; i++) body.push(B(0.46 - i * 0.03, 0.03, 0.05, bone, 0, 0.45 + i * 0.14, -0.19), C(0.07, 0.15, 0.07, bone, 0, 0.35 + i * 0.22, 0.2));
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
      headExtra: head2,
      height: 3.8,
      walk: 1.4,
      run: 6,
      bob: 0.05,
      armExtra: (sx, L) => [-0.05, 0, 0.05].map((dx) => C(0.035, 0.22, 0.035, 1315087, dx, -L - 0.24, -L * 0.03, PI3, 0, 0))
    });
  }
  function cursedBirch() {
    const bark = 15723488, mark = 2762274, leaf = [14727226, 8826954, 13215802];
    const trunk2 = [B(0.85, 1.8, 0.75, bark, 0, 0.9, 0), B(0.9, 0.5, 0.8, tint(bark, 0.92), 0, 0.25, 0)];
    for (let i = 0; i < 6; i++) trunk2.push(B(0.26, 0.05, 0.03, mark, (i % 3 - 1) * 0.22, 0.4 + i * 0.28, -0.39), B(0.03, 0.05, 0.24, mark, 0.44, 0.5 + i * 0.25, i % 2 ? 0.1 : -0.15), B(0.03, 0.05, 0.24, mark, -0.44, 0.35 + i * 0.27, i % 2 ? -0.1 : 0.15));
    const head2 = [
      S(0.8, 0.7, 0.6, 15130574, 0, 0.1, -0.05),
      S(0.17, 0.22, 0.08, 1182984, -0.2, 0.12, -0.34),
      S(0.17, 0.22, 0.08, 1182984, 0.2, 0.12, -0.34),
      S(0.07, 0.09, 0.05, 16751164, -0.2, 0.12, -0.38),
      S(0.07, 0.09, 0.05, 16751164, 0.2, 0.12, -0.38),
      S(0.3, 0.16, 0.08, 1182984, 0, -0.14, -0.34)
    ];
    [[0, 0.55, 0], [-0.3, 0.45, 0.15], [0.3, 0.5, 0.1], [0, 0.45, -0.2], [0.05, 0.8, 0.05]].forEach((p, k) => head2.push(S(0.65, 0.4, 0.65, leaf[k % 3], p[0], p[1], p[2])));
    for (const sx of [-1, 1]) head2.push(T([[sx * 0.4, 0.4, 0.1], [sx * 0.65, 0.1, 0.15], [sx * 0.7, -0.35, 0.2]], 0.03, 0.015, 3812898), S(0.2, 0.3, 0.2, leaf[1], sx * 0.7, -0.4, 0.2));
    return biped({
      legL: 1.2,
      legW: 0.2,
      hipW: 0.3,
      torso: [0.9, 1.8, 0.8],
      torsoParts: trunk2,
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
      headExtra: head2,
      height: 4.4,
      walk: 1.1,
      run: 3.5,
      bob: 0.05,
      armExtra: (sx, L) => [0.35, 0.55, 0.75].flatMap((t, k) => [T([[0, -L * t, 0], [sx * 0.3, -L * t + 0.12, -0.08], [sx * 0.5, -L * t + 0.3, -0.14]], 0.035, 0.012, 3812898), S(0.22, 0.16, 0.22, leaf[k], sx * 0.5, -L * t + 0.32, -0.14)])
    });
  }
  function sandColossus() {
    const sand = 13214826, deep = 11569749, crack = 723e4;
    const body = [
      B(0.5, 0.6, 0.1, 16747068, 0, 0.85, -0.52),
      B(0.7, 0.2, 0.06, 16761962, 0, 0.85, -0.57),
      B(0.95, 0.6, 0.95, deep, -1.15, 1.4, 0),
      B(0.95, 0.6, 0.95, deep, 1.15, 1.4, 0),
      B(1.4, 0.35, 0.8, deep, 0, 0.1, 0)
    ];
    for (let i = 0; i < 4; i++) body.push(B(0.05, 0.5, 0.03, crack, -0.55 + i * 0.37, 0.5 + i % 2 * 0.3, -0.51));
    const head2 = [B(0.7, 0.14, 0.3, 9399870, 0, 0.22, -0.2), B(0.5, 0.08, 0.04, 16769658, 0, 0.06, -0.33)];
    for (const sx of [-1, 1]) head2.push(C(0.15, 0.32, 0.15, deep, sx * 0.22, 0.43, 0));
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
      headExtra: head2,
      height: 3.9,
      walk: 1,
      run: 3,
      bob: 0.06,
      zonesExtra: [{ n: "core", x: 0, y: 1.4 + 1.6 * 0.5 + 0.05, z: -0.55, r: 0.45, m: 2.4 }]
    });
  }
  function mutantCow() {
    const col = 10208378, mag = 11553434, bone = 15260864, len = 2.8, by = 1 + 0.65;
    const body = [S(1.35, 0.7, 0.9, mag, 0.05, by + 0.25, 0.3), S(1.3, 0.6, 0.7, mag, -0.05, by - 0.1, -0.7), S(0.5, 0.4, 0.5, 14248586, 0, 0.92, len * 0.28)];
    for (let i = 0; i < 6; i++) body.push(C(0.2, 0.5 - Math.abs(i - 2.5) * 0.04, 0.2, bone, 0, 2.38, -1 + i * 0.42));
    const head2 = [S(0.16, 0.16, 0.1, 16722474, 0, 0.22, -0.5), S(0.13, 0.13, 0.1, 16722474, 0.28, 0.12, -0.5), S(0.13, 0.13, 0.1, 16722474, -0.28, 0.12, -0.5)];
    for (const sx of [-1, 1]) head2.push(T([[sx * 0.3, 0.3, 0.05], [sx * 0.6, 0.55, 0.05], [sx * 0.85, 0.95, -0.05], [sx * 0.72, 1.3, -0.25]], 0.1, 0.025, bone), C(0.09, 0.26, 0.09, 16315624, sx * 0.2, -0.38, -0.72, PI3, 0, 0));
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
      headExtra: head2,
      tailParts: [T([[0, 0, 0], [0, -0.3, 0.1], [0, -1, 0.2]], 0.06, 0.03, col), C(0.2, 0.38, 0.2, bone, 0, -1.2, 0.2, PI3, 0, 0)],
      walk: 1.4,
      run: 6,
      stride: 2.6,
      bob: 0.04,
      height: 3.3
    });
  }
  function rockTroll() {
    const stone = 6975608, moss = 6261315, body = [];
    [[-0.3, 0.95, 0.3], [0.25, 1.05, 0.25], [0, 0.7, 0.45]].forEach((p, i) => body.push(B(0.5, 0.22, 0.42, stone, p[0], p[1], p[2], 0.3, 0.2 * (i - 1), 0.1 * (i - 1)), S(0.4, 0.14, 0.38, moss, p[0], p[1] + 0.14, p[2])));
    const head2 = [B(0.5, 0.1, 0.2, 5924434, 0, 0.14, -0.15), S(0.12, 0.14, 0.12, 7174248, 0, -0.02, -0.28), S(0.06, 0.05, 0.04, 16726586, -0.1, 0.07, -0.24), S(0.06, 0.05, 0.04, 16726586, 0.1, 0.07, -0.24)];
    for (const sx of [-1, 1]) head2.push(C(0.08, 0.24, 0.08, 15260864, sx * 0.14, -0.1, -0.22));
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
      headExtra: head2,
      height: 3.2,
      walk: 1.2,
      run: 4,
      bob: 0.05,
      headFwd: 0.25,
      armExtra: (sx, L) => [B(0.4, 0.35, 0.4, stone, 0, -L - 0.12, -L * 0.03)]
    });
  }
  function ratKing() {
    const col = 7233108, gold = 14727226, head2 = [
      B(0.2, 0.06, 0.2, gold, 0, 0.22, -0.2),
      S(0.06, 0.06, 0.04, 16722474, -0.13, 0.1, -0.35),
      S(0.06, 0.06, 0.04, 16722474, 0.13, 0.1, -0.35),
      B(0.06, 0.14, 0.04, 16183260, -0.05, -0.22, -0.56),
      B(0.06, 0.14, 0.04, 16183260, 0.05, -0.22, -0.56)
    ];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      head2.push(C(0.07, 0.16, 0.07, gold, Math.cos(a) * 0.13, 0.3, -0.2 + Math.sin(a) * 0.13));
    }
    for (const sx of [-1, 1]) for (const k of [0, 1]) head2.push(T([[sx * 0.08, -0.15 + k * 0.05, -0.55], [sx * 0.35, -0.1 + k * 0.1, -0.62], [sx * 0.55, -0.18 + k * 0.15, -0.64]], 0.01, 4e-3, 14209216, true));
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
      bodyExtra: [S(0.55, 0.5, 0.7, col, 0, 0.45 + 0.42, 0.25), S(0.3, 0.2, 0.3, 3813419, 0.15, 0.45 + 0.62, 0)],
      headExtra: head2,
      tailParts: [T([[0, 0, 0], [0, -0.1, 0.4], [0, -0.05, 0.9], [0, 0.15, 1.3], [0, 0.4, 1.5]], 0.05, 0.012, 14192780)],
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
    const { L, span, col, belly, wing, tip, beak, flap } = o, head2 = o.head === void 0 ? col : o.head, tailC = o.tail === void 0 ? tint(col, 0.7) : o.tail;
    const body = [
      S(L * 0.45, L * 0.4, L, col, 0, 0, 0),
      S(L * 0.4, L * 0.36, L * 0.45, belly, 0, -L * 0.04, -L * 0.18),
      B(L * 0.04, L * 0.12, L * 0.04, 13672560, -L * 0.08, -L * 0.25, L * 0.1),
      B(L * 0.04, L * 0.12, L * 0.04, 13672560, L * 0.08, -L * 0.25, L * 0.1)
    ];
    const hd = [
      S(L * 0.3, L * 0.3, L * 0.32, head2, 0, 0, -L * 0.05),
      C(L * 0.11, L * 0.24, L * 0.11, beak, 0, -L * 0.02, -L * 0.28, -PI4 / 2, 0, 0),
      S(L * 0.06, L * 0.06, L * 0.05, 1118481, -L * 0.12, L * 0.04, -L * 0.1),
      S(L * 0.06, L * 0.06, L * 0.05, 1118481, L * 0.12, L * 0.04, -L * 0.1)
    ];
    const d = {
      rig: "bird",
      body,
      upper: null,
      head: { pivot: [0, L * 0.13, -L * 0.48], parts: hd, base: { x: 0, y: 0, z: 0 } },
      tail: { pivot: [0, 0, L * 0.48], parts: [B(L * 0.3, L * 0.02, L * (o.tailLen || 0.5), tailC, 0, 0, L * (o.tailLen || 0.5) * 0.5), B(L * 0.18, L * 0.02, L * 0.2, tint(tailC, 0.85), 0, 0, L * (o.tailLen || 0.5) * 0.9)] },
      limbs: [],
      roll: 0,
      baseY: 0,
      height: L * 0.7,
      length: L * 1.5,
      radius: span * 0.5,
      gait: { kind: "fly", stride: 1, walk: o.cruise, run: o.cruise * 1.6, bob: L * 0.05, flap }
    };
    for (const sx of [-1, 1]) d.limbs.push({
      pivot: [sx * L * 0.18, L * 0.08, -L * 0.05],
      ph: 0,
      ax: "z",
      amp: 0.85,
      sg: sx,
      role: "wing",
      parts: [S(span * 0.5, L * 0.07, L * 0.5, wing, sx * span * 0.25, 0, L * 0.05), S(span * 0.26, L * 0.05, L * 0.36, tip, sx * span * 0.56, 0, L * 0.12)]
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
    const { L, col, belly, fin } = o;
    const body = [
      S(L * 0.3, L * 0.34, L * 0.8, col, 0, 0, -L * 0.04),
      S(L * 0.24, L * 0.2, L * 0.7, belly, 0, -L * 0.1, -L * 0.04),
      S(L * 0.12, L * 0.3, L * 0.22, fin, 0, L * 0.22, L * 0.05),
      S(L * 0.06, L * 0.06, L * 0.05, 1118481, -L * 0.13, L * 0.07, -L * 0.3),
      S(L * 0.06, L * 0.06, L * 0.05, 1118481, L * 0.13, L * 0.07, -L * 0.3)
    ];
    if (o.stripe) for (let i = 0; i < 3; i++) body.push(S(L * 0.32, L * 0.36, L * 0.06, o.stripe, 0, 0, -L * 0.2 + i * L * 0.16));
    const d = {
      rig: "fish",
      body,
      upper: null,
      head: null,
      tail: { pivot: [0, 0, L * 0.34], parts: [S(L * 0.05, L * 0.42, L * 0.3, fin, 0, 0, L * 0.14), S(L * 0.05, L * 0.2, L * 0.2, tint(fin, 0.85), 0, 0, L * 0.02)] },
      limbs: [],
      roll: 0,
      baseY: 0,
      height: L * 0.5,
      length: L * 1.2,
      radius: L * 0.5,
      gait: { kind: "swim", stride: 1, walk: o.cruise, run: o.cruise * 2.5, bob: 0 }
    };
    for (const sx of [-1, 1]) d.limbs.push({ pivot: [sx * L * 0.13, -L * 0.06, -L * 0.14], ph: 0, ax: "z", amp: 0.4, sg: sx, role: "fin", parts: [S(L * 0.26, L * 0.03, L * 0.18, fin, sx * L * 0.12, 0, L * 0.04)] });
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
    const { L, span, col, wing, flap } = o, body = o.body || [];
    const d = {
      rig: "bird",
      body: [S(L * 0.34, L * 0.34, L * 0.55, col, 0, 0, -L * 0.2), S(L * 0.3, L * 0.3, L * 0.3, o.headCol || col, 0, 0, -L * 0.55), ...body],
      upper: null,
      head: null,
      tail: null,
      limbs: [],
      roll: 0,
      baseY: 0,
      height: L * 0.5,
      length: Math.max(L, span * 0.7),
      radius: span * 0.5,
      gait: { kind: "fly", stride: 1, walk: o.cruise, run: o.cruise * 2, bob: L * 0.03, flap }
    };
    for (const sx of [-1, 1]) for (const w of o.wings) {
      d.limbs.push({
        pivot: [sx * L * 0.12, L * 0.14, (w.z || 0) * L],
        ph: w.ph || 0,
        ax: "z",
        amp: 0.9,
        sg: sx,
        role: "wing",
        parts: [S(span * w.w, L * 0.03, L * w.d, w.c || wing, sx * span * w.w * 0.5, 0, L * w.off), ...w.spot ? [S(span * w.w * 0.3, L * 0.035, L * w.d * 0.3, w.spot, sx * span * w.w * 0.55, 0, L * w.off)] : []]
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
      body: [S(L2(0.06), L2(0.06), L2(0.4), 2760728, 0, 0, L2(0.2))]
    });
  }
  function bee() {
    const L = 0.1;
    return insect({
      L,
      span: 0.13,
      col: 2763306,
      headCol: 2763306,
      wing: 15266040,
      flap: 30,
      cruise: 3.5,
      wings: [{ w: 0.5, d: 0.9, off: -0.1 }],
      body: [S(L * 0.34, L * 0.34, L * 0.5, 16107562, 0, 0, L * 0.3), B(L * 0.36, L * 0.36, L * 0.07, 2763306, 0, 0, L * 0.28), B(L * 0.34, L * 0.34, L * 0.07, 2763306, 0, 0, L * 0.45)]
    });
  }
  function dragonfly(v) {
    const r = (v | 0) % 2 === 1, c = r ? 14172207 : 3121104, L = 0.3;
    return insect({
      L,
      span: 0.36,
      col: c,
      headCol: tint(c, 1.15),
      wing: 14477554,
      flap: 22,
      cruise: 4,
      wings: [{ w: 0.5, d: 0.7, off: -0.25 }, { w: 0.5, d: 0.7, off: 0.2, ph: PI4 / 2 }],
      body: [T([[0, 0, L * 0.1], [0, 0, L * 0.55], [0, 0, L * 1]], L * 0.07, L * 0.025, c)]
    });
  }
  function firefly() {
    const L = 0.06;
    return insect({ L, span: 0.07, col: 3811866, wing: 10127978, flap: 14, cruise: 0.8, wings: [{ w: 0.5, d: 0.8, off: -0.1 }], body: [S(L * 0.4, L * 0.4, L * 0.5, 14217280, 0, 0, L * 0.4)] });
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
      S(1.9, 1.6, 2.2, dark, 0, 0, 0.9),
      S(0.9, 0.7, 0.9, tint(dark, 1.1), 0, -0.1, 2),
      S(0.55, 0.22, 0.75, mark, 0, 0.72, 0.7),
      S(0.4, 0.2, 0.4, mark, 0, 0.62, 1.35),
      S(0.2, 0.2, 0.26, tint(dark, 0.7), 0, -0.05, 2.45)
    ];
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) abd.push(S(0.14, 0.1, 0.3, tint(dark, 1.45), sx * (0.55 + k * 0.1), 0.35 - k * 0.2, 0.4 + k * 0.45));
    const body = [S(1.25, 0.95, 1.35, tint(dark, 1.05), 0, 1.2, -0.65), S(0.6, 0.45, 0.5, dark, 0, 1.15, 0.12)];
    const head2 = [
      S(0.34, 0.38, 0.32, dark, -0.26, -0.08, 0),
      S(0.34, 0.38, 0.32, dark, 0.26, -0.08, 0),
      C(0.16, 0.55, 0.16, fang, -0.26, -0.5, -0.06, PI5, 0, 0),
      C(0.16, 0.55, 0.16, fang, 0.26, -0.5, -0.06, PI5, 0, 0),
      S(0.24, 0.24, 0.2, eyeC, -0.2, 0.3, -0.2),
      S(0.24, 0.24, 0.2, eyeC, 0.2, 0.3, -0.2),
      S(0.12, 0.12, 0.1, eyeC, -0.42, 0.22, -0.12),
      S(0.12, 0.12, 0.1, eyeC, 0.42, 0.22, -0.12),
      S(0.1, 0.1, 0.09, eyeC, -0.1, 0.5, -0.12),
      S(0.1, 0.1, 0.09, eyeC, 0.1, 0.5, -0.12),
      T([[-0.55, -0.05, 0.05], [-0.7, -0.35, -0.2], [-0.62, -0.7, -0.35]], 0.07, 0.04, leg),
      // pédipalpes
      T([[0.55, -0.05, 0.05], [0.7, -0.35, -0.2], [0.62, -0.7, -0.35]], 0.07, 0.04, leg)
    ];
    const d = {
      rig: "crawl",
      body,
      upper: null,
      head: { pivot: [0, 1.15, -1.3], parts: head2, base: { x: 0, y: 0, z: 0 } },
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
          T([[0, 0, 0], [sx * 0.9, 0.7, z * 0.5], [sx * 1.7, 0.2, z * 1.1], [sx * 2.3, -1.2, z * 1.4]], 0.11, 0.04, leg),
          S(0.26, 0.26, 0.26, tint(dark, 1.3), sx * 0.9, 0.7, z * 0.5),
          S(0.2, 0.2, 0.2, tint(dark, 1.3), sx * 1.7, 0.2, z * 1.1),
          B(0.12, 0.05, 0.12, tint(dark, 0.7), sx * 2.3, -1.2, z * 1.4)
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
  function ensureGLTFLoader(THREE2, s) {
    if (THREE2.GLTFLoader && window.MeshoptDecoder) return Promise.resolve();
    if (!s.script) {
      s.script = new Promise((res, rej) => {
        const el2 = document.createElement("script");
        el2.src = new URL("../../vendor/three/GLTFLoader.js", window.__RW_BASE + "common/creatures/glb.js").href;
        el2.onload = () => THREE2.GLTFLoader ? loadScript2(new URL("../../vendor/meshopt/meshopt_decoder.js", window.__RW_BASE + "common/creatures/glb.js").href).then(res) : rej(new Error("GLTFLoader absent apr\xE8s chargement"));
        el2.onerror = () => rej(new Error("vendor/three/GLTFLoader.js introuvable"));
        document.head.appendChild(el2);
      });
      s.script.catch(() => {
        s.script = null;
      });
    }
    return s.script;
  }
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
  function mergeSkinned(THREE2, scene2) {
    const meshes = [];
    scene2.traverse((o) => {
      if (o.isSkinnedMesh) meshes.push(o);
    });
    if (meshes.length < 2) return null;
    const master = meshes[0].skeleton.bones, index = new Map(master.map((b, i) => [b.name, i])), maps = [];
    for (const m of meshes) {
      const map = m.skeleton.bones.map((b) => index.get(b.name));
      if (map.some((v) => v === void 0) || !m.matrix.equals(meshes[0].matrix) || !m.bindMatrix.equals(meshes[0].bindMatrix) || !m.geometry.index) return null;
      maps.push(map);
    }
    let nv = 0, ni = 0;
    for (const m of meshes) {
      nv += m.geometry.attributes.position.count;
      ni += m.geometry.index.count;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), sw = new Float32Array(nv * 4), si = new Uint16Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    meshes.forEach((m, k) => {
      const gm = m.geometry, a = gm.attributes, n = a.position.count, c = (Array.isArray(m.material) ? m.material[0] : m.material).color, map = maps[k];
      pos.set(a.position.array, ov * 3);
      nor.set(a.normal.array, ov * 3);
      sw.set(a.skinWeight.array, ov * 4);
      for (let i = 0; i < n; i++) {
        col[(ov + i) * 3] = c.r;
        col[(ov + i) * 3 + 1] = c.g;
        col[(ov + i) * 3 + 2] = c.b;
        for (let j = 0; j < 4; j++) si[(ov + i) * 4 + j] = map[a.skinIndex.array[i * 4 + j]];
      }
      for (let i = 0; i < gm.index.count; i++) idx[oi + i] = gm.index.array[i] + ov;
      ov += n;
      oi += gm.index.count;
    });
    const geo = new THREE2.BufferGeometry();
    geo.setAttribute("position", new THREE2.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE2.BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE2.BufferAttribute(col, 3));
    geo.setAttribute("skinWeight", new THREE2.BufferAttribute(sw, 4));
    geo.setAttribute("skinIndex", new THREE2.BufferAttribute(si, 4));
    geo.setIndex(new THREE2.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mat = new THREE2.MeshLambertMaterial({ vertexColors: true });
    mat.skinning = true;
    return { geometry: geo, material: mat, carrierName: meshes[0].name };
  }
  function prepareStatic(THREE2, id, gltf) {
    const spec = LIBRARY[id], scene2 = gltf.scene;
    scene2.updateMatrixWorld(true);
    const box2 = new THREE2.Box3().setFromObject(scene2), size = box2.getSize(new THREE2.Vector3()), ctr = box2.getCenter(new THREE2.Vector3());
    const s = spec.len / Math.max(0.01, size.z), cf = Math.cos(spec.flip), P2 = [], N = [], K2 = [];
    const v = new THREE2.Vector3(), nm = new THREE2.Matrix3();
    scene2.traverse((o) => {
      if (!o.isMesh) return;
      const gm = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = gm.attributes, c = (Array.isArray(o.material) ? o.material[0] : o.material).color;
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld);
        const x = (v.x - ctr.x) * s, y = (v.y - box2.min.y) * s, z = (v.z - ctr.z) * s;
        P2.push(cf * x, y, cf * z);
        v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize();
        N.push(cf * v.x, v.y, cf * v.z);
        K2.push(c.r, c.g, c.b);
      }
      if (gm !== o.geometry) gm.dispose();
    });
    const geo = new THREE2.BufferGeometry();
    geo.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(P2), 3));
    geo.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(N), 3));
    geo.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(K2), 3));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    geo.userData.shared = true;
    return { static: true, geo, length: spec.len, height: size.y * s, width: size.x * s, tris: P2.length / 9 | 0, meshes: 1 };
  }
  function prepare(THREE2, id, gltf) {
    if (LIBRARY[id].static) return prepareStatic(THREE2, id, gltf);
    const spec = LIBRARY[id], scene2 = gltf.scene;
    scene2.updateMatrixWorld(true);
    const box2 = new THREE2.Box3().setFromObject(scene2), size = box2.getSize(new THREE2.Vector3()), ctr = box2.getCenter(new THREE2.Vector3());
    let head2 = null;
    scene2.traverse((o) => {
      if (!head2 && o.isBone && /head/i.test(o.name)) head2 = o;
    });
    let faceFix = 0;
    if (head2) {
      const hp = new THREE2.Vector3();
      head2.getWorldPosition(hp);
      faceFix = hp.z > ctr.z ? Math.PI : 0;
    }
    const s = spec.len / Math.max(0.01, size.z), c = Math.cos(faceFix);
    let tris = 0, meshes = 0;
    scene2.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      }
    });
    const merged = mergeSkinned(THREE2, scene2);
    return { scene: scene2, merged, animations: gltf.animations, scale: s, faceFix, offset: [-c * ctr.x * s, -box2.min.y * s, -c * ctr.z * s], length: spec.len, height: size.y * s, width: size.x * s, tris: tris | 0, meshes };
  }
  function loadLibrary(THREE2, ids) {
    const s = store2(THREE2);
    return Promise.all(ids.map((id) => {
      if (!LIBRARY[id]) return Promise.reject(new Error("loadLibrary : esp\xE8ce inconnue \xAB " + id + " \xBB"));
      if (s.done.has(id)) return Promise.resolve(id);
      if (!s.pending.has(id)) {
        const p = ensureGLTFLoader(THREE2, s).then(() => new Promise((res, rej) => {
          if (!s.loader) {
            s.loader = new THREE2.GLTFLoader();
            if (window.MeshoptDecoder) s.loader.setMeshoptDecoder(window.MeshoptDecoder);
          }
          s.loader.load(new URL("../../" + LIBRARY[id].file, window.__RW_BASE + "common/creatures/glb.js").href, res, void 0, rej);
        })).then((g) => {
          s.done.set(id, prepare(THREE2, id, g));
          s.pending.delete(id);
          return id;
        });
        p.catch(() => s.pending.delete(id));
        s.pending.set(id, p);
      }
      return s.pending.get(id);
    }));
  }
  function staticDef(THREE2, id) {
    const spec = LIBRARY[id], m = store2(THREE2).done.get(id);
    if (!m || !m.static) throw new Error("createCreature(" + id + ") : mod\xE8le pas encore charg\xE9 : appelle loadLibrary(THREE, ['" + id + "']) et attends la promesse");
    const H = m.height, L = m.length;
    return { geo: m.geo, tris: m.tris, def: {
      rig: "static",
      body: [],
      upper: null,
      head: null,
      tail: null,
      limbs: [],
      roll: 0,
      baseY: 0,
      height: H,
      length: L,
      radius: Math.max(L, H) * 0.45,
      zones: [{ n: "body", x: 0, y: H * 0.5, z: -L * 0.12, r: H * 0.34, m: 1 }, { n: "body", x: 0, y: H * 0.5, z: L * 0.22, r: H * 0.33, m: 1 }, { n: "head", x: 0, y: H * 0.78, z: -L * 0.4, r: H * 0.17, m: 2 }],
      gait: { kind: spec.gait, stride: spec.stride, walk: spec.walk, run: spec.run, bob: Math.max(0.02, L * spec.bob), sway: spec.sway }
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
    const mixer = new THREE2.AnimationMixer(model), actions = /* @__PURE__ */ new Map(), pick3 = (role2) => {
      for (const re of CLIPS[role2]) {
        const c = m.animations.find((a) => re.test(a.name));
        if (c) return c;
      }
      return null;
    };
    const act2 = (role2) => {
      if (!actions.has(role2)) {
        const c = pick3(role2);
        actions.set(role2, c ? mixer.clipAction(c) : null);
      }
      return actions.get(role2);
    };
    const H = m.height * scale, L = m.length * scale, hit = 1.4;
    const zones = [{ n: "body", x: 0, y: H * 0.5, z: -L * 0.12, r: H * 0.33 * hit, m: 1 }, { n: "body", x: 0, y: H * 0.5, z: L * 0.2, r: H * 0.32 * hit, m: 1 }, { n: "head", x: 0, y: H * 0.82, z: -L * 0.42, r: H * 0.17 * hit, m: 2 }];
    let cur2 = null, role = "", idleT = 2 + Math.random() * 6, deadT = 0, hurtT = 0;
    const fade = (r, ts, dur) => {
      const a = act2(r);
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
      info: { height: H, length: L, radius: Math.max(L, H) * 0.45, triangles: m.tris, drawCalls: m.merged ? 1 : m.meshes, walkSpeed: spec.walk, runSpeed: spec.run },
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
        const a = act2("death");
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
            const sh = clamp12((corpse - deadT) / 1.5, 0, 1);
            holder.scale.setScalar(m.scale * scale * sh);
          }
          if (deadT > corpse) C2.removable = true;
          return;
        }
        C2.hurt = C2.hurt > 0 ? Math.max(0, C2.hurt - dt * 4) : 0;
        const sp = C2.speed;
        if (hurtT > 0 && sp < 0.3 && act2("hit")) {
          hurtT = 0;
          const a = act2("hit");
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
        } else if (sp > spec.walk * 1.6) fade("run", clamp12(sp / spec.run, 0.6, 1.7));
        else if (sp > 0.1) fade("walk", clamp12(sp / spec.walk, 0.5, 1.8));
        else {
          idleT -= dt;
          if (role === "idle" || role === "idle2" || role === "eat") {
            if (idleT <= 0) {
              idleT = 4 + Math.random() * 8;
              const r = Math.random();
              fade(spec.graze && r < 0.35 && act2("eat") ? "eat" : r < 0.6 && act2("idle2") ? "idle2" : "idle");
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
  var TAU4, clamp12, LIBRARY, FARM, DINO, S2, CLIPS, stores, store2, loadScript2, isLoaded;
  var init_glb2 = __esm({
    "common/creatures/glb.js"() {
      TAU4 = Math.PI * 2;
      clamp12 = (v, a, b) => v < a ? a : v > b ? b : v;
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
      S2 = (name, file, len, walk, run, hp, mass, behaves, biomes, legacy, extra) => Object.assign({ name, file, len, walk, run, hp, mass, graze: false, behaves, biomes, legacy, static: true, gait: "sway", bob: 0.025, sway: 0.09, stride: len * 0.5, flip: Math.PI, kind: "animal" }, extra);
      Object.assign(LIBRARY, {
        lib_sheep: S2("Mouton", FARM + "Sheep.glb", 1.3, 1, 5, 55, 70, "sheep", ["plains"], "sheep", { graze: true }),
        lib_pig: S2("Cochon", FARM + "Pig.glb", 1.4, 1, 5, 70, 110, "sheep", ["plains"], "pig", { graze: true }),
        lib_llama: S2("Lama", FARM + "Llama.glb", 1.8, 1.2, 6, 70, 150, "sheep", ["mountain", "plains"], "llama", { graze: true }),
        lib_zebra: S2("Z\xE8bre", FARM + "Zebra.glb", 2.3, 1.5, 9, 90, 350, "deer", ["plains"], "zebra", { graze: true }),
        lib_pug: S2("Carlin", FARM + "Pug.glb", 0.7, 1.2, 6, 25, 8, "dog", ["city"], "pug", { bob: 0.04 }),
        lib_para: S2("Parasaurolophus", DINO + "Parasaurolophus.glb", 7, 1.6, 6, 300, 2500, "cow", ["birch"], "dino", { graze: true, bob: 0.015, sway: 0.05 }),
        // dinosaures hostiles : les monstres de biome de Goofy (tirés au sort comme les autres, voir BIOMES[x].dinos)
        lib_trex: S2("Tyrannosaure", DINO + "Trex.glb", 10, 1.6, 7, 380, 3500, "cow", ["taiga"], "trex", { kind: "monster", bob: 0.015, sway: 0.05, blood: 8002074, resist: { ram: 0.5 } }),
        lib_raptor: S2("V\xE9lociraptor", DINO + "Velociraptor.glb", 3.2, 2.2, 11, 110, 90, "cow", ["birch"], "raptor", { kind: "monster", gait: "hop", bob: 0.04, blood: 8002074 }),
        lib_triceratops: S2("Tric\xE9ratops", DINO + "Triceratops.glb", 8, 1.4, 7, 420, 4500, "cow", ["plains"], "triceratops", { kind: "monster", bob: 0.015, sway: 0.05, blood: 8002074, resist: { bullet: 0.8, ram: 0.5 } }),
        lib_stegosaurus: S2("St\xE9gosaure", DINO + "Stegosaurus.glb", 8, 1.2, 6, 360, 3200, "cow", ["desert"], "stegosaurus", { kind: "monster", bob: 0.015, sway: 0.05, blood: 8002074, resist: { bullet: 0.7, ram: 0.5 } }),
        lib_apatosaurus: S2("Apatosaure", DINO + "Apatosaurus.glb", 20, 1.3, 5, 800, 15e3, "cow", ["mountain"], "apatosaurus", { kind: "monster", bob: 0.01, sway: 0.03, blood: 8002074, resist: { bullet: 0.5, ram: 0.4 } })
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
      loadScript2 = (url) => new Promise((res) => {
        if (window.MeshoptDecoder) return res();
        const el2 = document.createElement("script");
        el2.src = url;
        el2.onload = el2.onerror = () => res();
        document.head.appendChild(el2);
      });
      isLoaded = (THREE2, id) => !!THREE2 && store2(THREE2).done.has(id);
    }
  });

  // common/creatures/registry.js
  function resolveType(type) {
    return ALIASES[norm2(type)] || null;
  }
  var ALL2, TABLE, GRAZERS, RED, COMBAT, META, ALIASES, norm2;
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
      for (const [id, L] of Object.entries(LIBRARY)) TABLE[id] = [L.name, L.kind || "animal", L.biomes, 1, 1, null, { glb: true, glbStatic: !!L.static }];
      GRAZERS = ["deer", "cow", "sheep", "ibex", "dahu", "hare"];
      RED = 10491928;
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
        rat_king: { hp: 95, mass: 60, blood: RED, hit: 1, corpse: 10, resist: {} }
      };
      META = {};
      ALIASES = {};
      norm2 = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      for (const id of Object.keys(TABLE)) {
        const [name, kind, biomes, variants, scale, build3, extra] = TABLE[id];
        META[id] = { id, name, kind, biomes, variants, scale, build: build3, graze: GRAZERS.includes(id), habitat: extra && extra.habitat || "ground", insect: !!(extra && extra.insect), unlit: !!(extra && extra.unlit), glb: !!(extra && extra.glb), glbStatic: !!(extra && extra.glbStatic) };
        const cb = COMBAT[id] || {}, monster = kind === "monster" || kind === "spider";
        Object.assign(META[id], LIBRARY[id] ? { behaves: LIBRARY[id].behaves, legacy: LIBRARY[id].legacy, graze: !!LIBRARY[id].graze } : {});
        Object.assign(META[id], { hp: LIBRARY[id] ? LIBRARY[id].hp : cb.hp || 10, mass: LIBRARY[id] ? LIBRARY[id].mass : cb.mass === void 0 ? 10 : cb.mass, blood: LIBRARY[id] && LIBRARY[id].blood || cb.blood || RED, resist: LIBRARY[id] && LIBRARY[id].resist || cb.resist || null, hit: cb.hit || (kind === "animal" ? 1.4 : kind === "ambient" ? 1.7 : 1), corpse: cb.corpse || (monster ? 10 : 12) });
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
  function setBiomeAlias(name, biomeId2) {
    if (!BIOMES[biomeId2]) throw new Error("setBiomeAlias : biome inconnu \xAB " + biomeId2 + " \xBB");
    ALIASES2[norm3(name)] = biomeId2;
  }
  var BIOMES, TUNING, ALIASES2, norm3;
  var init_biomes2 = __esm({
    "common/creatures/biomes.js"() {
      BIOMES = {
        taiga: { label: "Ta\xEFga", animals: [["deer", 3, [1, 4]], ["wolf", 2, [1, 3]]], monster: "wendigo", dino: "lib_trex", base: 0.16, timeBias: 0.7, spiderBase: 0.05 },
        birch: { label: "For\xEAt de bouleaux", animals: [["hare", 3, [1, 3]], ["fox", 2, [1, 2]]], monster: "cursed_birch", dino: "lib_raptor", base: 0.14, timeBias: 0.5, spiderBase: 0.07 },
        desert: { label: "D\xE9sert", animals: [["lizard", 3, [1, 3]], ["scorpion", 2, [1, 3]]], monster: "sand_colossus", dino: "lib_stegosaurus", base: 0.15, timeBias: -0.6, spiderBase: 0.05 },
        plains: { label: "Plaine", animals: [["cow", 3, [2, 4]], ["sheep", 3, [3, 6]]], monster: "mutant_cow", dino: "lib_triceratops", base: 0.12, timeBias: -0.2, spiderBase: 0.03 },
        mountain: { label: "Montagne", animals: [["ibex", 3, [1, 3]], ["dahu", 2, [1, 2]]], monster: "rock_troll", dino: "lib_apatosaurus", base: 0.18, timeBias: 0.3, spiderBase: 0.07 },
        city: { label: "Ville", animals: [["dog", 2, [1, 3]], ["pigeon", 4, [3, 7]]], monster: "rat_king", base: 0.12, timeBias: 0.8, spiderBase: 0.04 }
      };
      TUNING = {
        maxChance: 0.8,
        // plafond absolu
        timeStrength: 0.8,
        // amplitude du facteur « heure » (×(1 ± 0,8 × timeBias))
        speedRef: 30,
        // vitesse (m/s) à partir de laquelle le facteur vitesse est à son niveau « normal »
        speedGain: 0.5,
        // +50 % à speedRef, plafonné à 1,5 × speedRef
        researchGain: 0.12,
        // +12 % par niveau de recherche (0–6) → +72 % au maximum
        difficultyGain: 0.8,
        // +80 % à difficulté 1
        moneyGain: 0.25,
        // +25 % à moneyRef (échelle logarithmique)
        moneyRef: 1e7,
        extraThreats: 2
        // menaces en plus par unité de difficulté, si le jeu autorise maxThreats > 1
      };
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

  // common/creatures/combat.js
  function buildZones(def, hitScale) {
    const k = hitScale || 1;
    const src = def.zones && def.zones.length ? def.zones : [{ n: "body", x: 0, y: def.height * 0.5, z: 0, r: Math.max(def.length, def.height) * 0.35, m: 1 }];
    return src.map((z) => ({ n: z.n, x: z.x, y: z.y, z: z.z, r: z.r * k, m: z.m }));
  }
  function zoneWorld(cr, i, out) {
    const z = cr.zones[i], g = cr.group, s = cr.scale * g.scale.x, c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y);
    out.x = g.position.x + (z.x * c + z.z * sn) * s;
    out.y = g.position.y + z.y * s;
    out.z = g.position.z + (-z.x * sn + z.z * c) * s;
    out.r = z.r * s;
    return out;
  }
  function segPoint(ax, ay, az, bx, by, bz, px, py, pz, res) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz;
    let t = l2 > 1e-9 ? ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    res.t = t;
    const qx = ax + dx * t - px, qy = ay + dy * t - py, qz = az + dz * t - pz;
    return qx * qx + qy * qy + qz * qz;
  }
  function createCombat(opts) {
    const o = opts || {}, gore2 = o.gore || null, scale = o.damageScale === void 0 ? 1 : o.damageScale;
    function hit(target, amount, info) {
      if (!target || target.dead) return null;
      const kind = info.kind || "bullet", zone = info.zone || { n: "body", m: 1 };
      const res = target.resist ? target.resist[kind] === void 0 ? 1 : target.resist[kind] : 1, dmg = amount * zone.m * res * scale;
      const point = info.point || { x: target.group.position.x, y: target.group.position.y + target.info.height * 0.5, z: target.group.position.z };
      const dir = info.dir || { x: 0, y: 0.2, z: 1 };
      const killed = target.damage(dmg, { kind, zone: zone.n, point, dir, from: info.from });
      if (gore2 && dmg > 0) {
        gore2.hit(target, point, dir, dmg);
        if (killed) gore2.kill(target, point, dir, kind);
      }
      return { target, zone: zone.n, point, dir, damage: dmg, killed, kind };
    }
    return {
      hit,
      /** Balle : le premier à être touché sur le segment p0→p1 (rayon `radius` du projectile). pierce : traverse et touche tout. */
      shoot(targets, p0, p1, opt) {
        const op = opt || {}, rad = op.radius === void 0 ? 0.12 : op.radius, dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z, len = Math.hypot(dx, dy, dz) || 1;
        const out = [];
        for (; ; ) {
          let best = null, bt = 2, bz = -1;
          for (const cr2 of targets) {
            if (cr2.dead || best && cr2 === best.target || out.some((h3) => h3.target === cr2)) continue;
            const bx = cr2.group.position.x, by = cr2.group.position.y + cr2.info.height * 0.5, bzz = cr2.group.position.z, rr = cr2.info.radius + cr2.info.height * 0.5 + rad;
            if (segPoint(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, bx, by, bzz, R) > rr * rr * 2.2) continue;
            for (let i = 0; i < cr2.zones.length; i++) {
              zoneWorld(cr2, i, W);
              const d2 = segPoint(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, W.x, W.y, W.z, R), rz = W.r + rad;
              if (d2 <= rz * rz && R.t < bt) {
                bt = R.t;
                best = { target: cr2 };
                bz = i;
              }
            }
          }
          if (!best) break;
          const cr = best.target, z = cr.zones[bz], r = hit(cr, op.damage === void 0 ? 12 : op.damage, {
            kind: op.kind || "bullet",
            zone: z,
            point: { x: p0.x + dx * bt, y: p0.y + dy * bt, z: p0.z + dz * bt },
            dir: { x: dx / len, y: dy / len, z: dz / len },
            from: p0
          });
          if (r) out.push(r);
          if (!op.pierce) break;
        }
        return op.pierce ? out : out[0] || null;
      },
      /** Explosion : toutes les créatures dont une zone est dans le rayon ; dégâts max au centre, nuls au bord. */
      explode(targets, c, radius, opt) {
        const op = opt || {}, out = [];
        for (const cr of targets) {
          if (cr.dead) continue;
          let bd = 1e9, bi = -1;
          for (let i = 0; i < cr.zones.length; i++) {
            zoneWorld(cr, i, W);
            const d = Math.hypot(W.x - c.x, W.y - c.y, W.z - c.z) - W.r;
            if (d < bd) {
              bd = d;
              bi = i;
            }
          }
          if (bd >= radius) continue;
          const f = Math.pow(1 - Math.max(0, bd) / radius, 0.7);
          zoneWorld(cr, bi, W);
          const dx = W.x - c.x, dz = W.z - c.z, l = Math.hypot(dx, dz) || 1;
          const r = hit(cr, (op.damage === void 0 ? 90 : op.damage) * f, { kind: op.kind || "rocket", zone: cr.zones[bi], point: { x: W.x, y: W.y, z: W.z }, dir: { x: dx / l, y: 0.5, z: dz / l }, from: c });
          if (r) {
            r.knock = { x: dx / l, z: dz / l, power: f * (op.knock === void 0 ? 8 : op.knock) };
            out.push(r);
          }
        }
        return out;
      },
      /** Lame, pointe, balayage : capsule a→b de rayon `radius` ; chaque créature touchée une seule fois. */
      slash(targets, a, b, opt) {
        const op = opt || {}, rad = op.radius === void 0 ? 0.7 : op.radius, out = [];
        for (const cr of targets) {
          if (cr.dead) continue;
          let bd = 1e9, bi = -1;
          for (let i = 0; i < cr.zones.length; i++) {
            zoneWorld(cr, i, W);
            const d = Math.sqrt(segPoint(a.x, a.y, a.z, b.x, b.y, b.z, W.x, W.y, W.z, R)) - W.r - rad;
            if (d < bd) {
              bd = d;
              bi = i;
            }
          }
          if (bd > 0) continue;
          zoneWorld(cr, bi, W);
          const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, r = hit(cr, op.damage === void 0 ? 30 : op.damage, { kind: op.kind || "blade", zone: cr.zones[bi], point: { x: W.x, y: W.y, z: W.z }, dir: { x: dx / l, y: 0.1, z: dz / l }, from: a });
          if (r) out.push(r);
        }
        return out;
      },
      /** Choc de voiture : capsule a→b (rayon `radius`), `speed` en m/s. Dégâts ∝ vitesse² ; renvoie aussi selfDamage (la voiture souffre, selon la masse). */
      ram(targets, a, b, radius, speed, opt) {
        const op = opt || {}, out = [], v = Math.abs(speed);
        out.selfDamage = 0;
        if (v < (op.minSpeed === void 0 ? 4 : op.minSpeed)) return out;
        for (const cr of targets) {
          if (cr.dead) continue;
          let hitIt = false, bi = 0;
          for (let i = 0; i < cr.zones.length && !hitIt; i++) {
            zoneWorld(cr, i, W);
            if (Math.sqrt(segPoint(a.x, a.y, a.z, b.x, b.y, b.z, W.x, W.y, W.z, R)) < W.r + radius) {
              hitIt = true;
              bi = i;
            }
          }
          if (!hitIt) continue;
          zoneWorld(cr, bi, W);
          const dx = W.x - (a.x + b.x) / 2, dz = W.z - (a.z + b.z) / 2, l = Math.hypot(dx, dz) || 1;
          const r = hit(cr, v * v * (op.damagePerSpeed2 === void 0 ? 0.28 : op.damagePerSpeed2), { kind: "ram", zone: { n: "body", m: 1 }, point: { x: W.x, y: W.y, z: W.z }, dir: { x: dx / l, y: 0.3, z: dz / l }, from: a });
          if (r) {
            r.knock = { x: dx / l, z: dz / l, power: Math.min(14, v * 0.6) };
            out.push(r);
            out.selfDamage += Math.min(op.maxSelf === void 0 ? 30 : op.maxSelf, cr.mass * v * 0.012);
          }
        }
        return out;
      }
    };
  }
  var W, R;
  var init_combat = __esm({
    "common/creatures/combat.js"() {
      W = { x: 0, y: 0, z: 0, r: 0 };
      R = { t: 0 };
    }
  });

  // common/render/streamer.js
  var init_streamer = __esm({
    "common/render/streamer.js"() {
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
      let m = geoCache2.get(THREE2);
      if (!m) geoCache2.set(THREE2, m = /* @__PURE__ */ new Map());
      return m;
    })();
    for (const [mat, meshes] of byMat) {
      if (meshes.length < minParts) continue;
      const mats = meshes.map((m) => new THREE2.Matrix4().multiplyMatrices(rootInv, m.matrixWorld));
      const key = opts.cacheKey ? opts.cacheKey + "|" + mat.uuid : meshes.map((m, i) => m.geometry.uuid + ":" + mats[i].elements.map((x) => Math.round(x * 1e4)).join(",")).join("|") + "|" + mat.uuid;
      let entry = cacheMap.get(key);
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
          const g = m.geometry, P2 = g.attributes.position, N = g.attributes.normal, C2 = g.attributes.color;
          nm.getNormalMatrix(mats[bi]);
          for (let i = 0; i < P2.count; i++) {
            v.fromBufferAttribute(P2, i).applyMatrix4(mats[bi]);
            pos[(o + i) * 3] = v.x;
            pos[(o + i) * 3 + 1] = v.y;
            pos[(o + i) * 3 + 2] = v.z;
            if (N) {
              v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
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
          } else for (let i = 0; i < P2.count; i++) index.push(o + i);
          o += P2.count;
        });
        const geo = new THREE2.BufferGeometry();
        geo.setAttribute("position", new THREE2.BufferAttribute(pos, 3));
        geo.setAttribute("normal", new THREE2.BufferAttribute(nor, 3));
        if (col) geo.setAttribute("color", new THREE2.BufferAttribute(col, 3));
        geo.setAttribute("skinIndex", new THREE2.BufferAttribute(idx, 4));
        geo.setAttribute("skinWeight", new THREE2.BufferAttribute(wgt, 4));
        geo.setIndex(total > 65535 ? new THREE2.BufferAttribute(new Uint32Array(index), 1) : new THREE2.BufferAttribute(new Uint16Array(index), 1));
        geo.computeBoundingSphere();
        geo.boundingSphere.radius = geo.boundingSphere.radius * (opts.inflate || 1.6) + 0.2;
        geo.userData.shared = true;
        entry = { geometry: geo };
        cacheMap.set(key, entry);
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
  var skinnedMats, geoCache2;
  var init_rig = __esm({
    "common/render/rig.js"() {
      skinnedMats = /* @__PURE__ */ new WeakMap();
      geoCache2 = /* @__PURE__ */ new WeakMap();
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
    const e = env(THREE2), key = id + "|" + style + "|" + variant;
    let m = e.baked.get(key);
    if (m) return m;
    if (META[id].glbStatic) {
      const st = staticDef(THREE2, id);
      m = { def: st.def, body: st.geo, head: null, tail: null, limbs: [], tris: st.tris };
      e.baked.set(key, m);
      return m;
    }
    const def = META[id].build(variant);
    const unit = Math.max(0.035, def.height / 15);
    const bake = (parts) => bakeParts(THREE2, parts, style, unit);
    m = { def, body: bake(def.body), head: def.head ? bake(def.head.parts) : null, tail: def.tail ? bake(def.tail.parts) : null, limbs: def.limbs.map((l) => bake(l.parts)), tris: 0 };
    for (const g of [m.body, m.head, m.tail, ...m.limbs]) if (g) m.tris += g.attributes.position.count / 3;
    e.baked.set(key, m);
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
    const rig = new THREE2.Group();
    rig.position.y = def.baseY;
    rig.rotation.z = def.roll;
    model.add(rig);
    let upper = null;
    if (def.upper) {
      upper = new THREE2.Group();
      upper.position.set(def.upper.pivot[0], def.upper.pivot[1], def.upper.pivot[2]);
      upper.rotation.x = def.upper.pitch;
      rig.add(upper);
    }
    const host2 = upper || rig;
    const meshes = [];
    const mesh = (geo, parent, pivot) => {
      const p = new THREE2.Group();
      if (pivot) p.position.set(pivot[0], pivot[1], pivot[2]);
      parts.push({ obj: p, geo });
      if (!noMesh) {
        const m = new THREE2.Mesh(geo, mat);
        m.castShadow = shadows;
        p.add(m);
        meshes.push(m);
      }
      parent.add(p);
      return p;
    };
    parts.push({ obj: host2, geo: baked.body });
    if (!noMesh) {
      const bm = new THREE2.Mesh(baked.body, mat);
      bm.castShadow = shadows;
      host2.add(bm);
      meshes.push(bm);
    }
    const head2 = baked.head ? mesh(baked.head, host2, def.head.pivot) : null;
    const tail = baked.tail ? mesh(baked.tail, host2, def.tail.pivot) : null;
    const hb = def.head ? def.head.base : null;
    if (head2 && hb) head2.rotation.set(hb.x, hb.y, hb.z);
    const limbs = def.limbs.map((l, i) => ({ l, o: mesh(baked.limbs[i], l.up ? host2 : rig, l.pivot), sg: l.sg === void 0 ? 1 : l.sg }));
    if ((opts._lod || opts.lod) && !baked.lod1) {
      group.updateMatrixWorld(true);
      const inv = new THREE2.Matrix4().copy(model.matrixWorld).invert();
      baked.lod1 = mergeBaked2(THREE2, parts.map((p) => ({ geo: p.geo, m: new THREE2.Matrix4().multiplyMatrices(inv, p.obj.matrixWorld) })));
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
    let bk = 0, pt2 = 0, gr = 0, grT = 3 + Math.random() * 6, grD = 0;
    const dRoll = def.deathRoll !== void 0 ? def.deathRoll : k === "crawl" ? Math.PI : k === "fly" || k === "swim" ? 3 : 1.5;
    const dLift = def.deathLift !== void 0 ? def.deathLift : k === "crawl" ? def.height * 0.95 : k === "fly" || k === "swim" ? 0 : def.height * 0.1;
    const corpse = meta.corpse;
    function deadStep(dt) {
      C2.deadT += dt;
      const fp = Math.min(1, C2.deadT / 0.55), e = fp * fp * (3 - 2 * fp);
      rig.rotation.set(0, 0, def.roll + C2.fallSide * dRoll * e);
      rig.position.y = def.baseY + dLift * e;
      rig.scale.y = 1;
      if (upper) upper.rotation.set(def.upper.pitch + 0.45 * e, 0, 0);
      for (let i = 0; i < limbs.length; i++) {
        const L = limbs[i], o = L.o.rotation;
        o.set(0, 0, 0);
        if (L.gone) {
          L.o.scale.set(0, 0, 0);
          continue;
        }
        L.o.scale.set(1, 1, 1);
        if (L.l.role === "arm") o.z = L.sg * 0.5 * e;
        else if (L.l.ax === "y") o.z = L.sg * 0.95 * e;
        else if (L.l.role === "wing") o.z = L.sg * 0.15;
        else o.x = (i % 2 ? 1 : -1) * 0.35 * e;
      }
      if (head2) {
        head2.rotation.set(hb.x - 0.5 * e, 0, hb.z);
        head2.position.y = headY;
        if (hGone) head2.scale.set(0, 0, 0);
      }
      if (tail) {
        tail.rotation.set(0.2 * e, 0, 0);
        if (tGone) tail.scale.set(0, 0, 0);
      }
      if (C2.deadT > corpse - 1.5) {
        const sh = clamp13((corpse - C2.deadT) / 1.5, 0, 1);
        model.scale.setScalar(scale * sh);
        model.updateMatrix();
      }
      if (C2.deadT > corpse) C2.removable = true;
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
      info: { height: def.height * scale, length: def.length * scale, radius: def.radius * scale, triangles: baked.tris | 0, drawCalls: noMesh ? 1 + (head2 ? 1 : 0) + (tail ? 1 : 0) + limbs.length : 1, walkSpeed: g.walk, runSpeed: g.run },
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
        const n = near === void 0 ? 70 : near, f = far === void 0 ? 260 : far;
        C2.setDetail(C2.dead ? 0 : d < (C2.detail === 0 ? n * 1.12 : n) ? 0 : d < f ? 1 : -1);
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
        const sp = C2.speed, moving = sp > 0.05, flying = k === "fly", swimming = k === "swim";
        if (moving && !flying && !swimming) cycle += dt * (sp / g.stride) * TAU3;
        amp += ((moving ? clamp13(0.5 + 0.5 * sp / g.run, 0.5, 1.15) : 0) - amp) * Math.min(1, dt * 8);
        al += (C2.alert - al) * Math.min(1, dt * 5);
        const A = amp, idle = (1 - Math.min(1, A * 1.5)) * (1 - al * 0.7), ph = cycle, bob = g.bob * A;
        const gal = isQuad && k === "trot" ? clamp13((sp - g.walk * 1.8) / (g.run - g.walk * 1.8 + 1e-3), 0, 1) : 0;
        const wk = isQuad && k === "trot" ? 1 - clamp13((sp - g.walk * 1.05) / (g.walk * 0.8 + 1e-3), 0, 1) : 0;
        const e = Math.min(1, dt * 6);
        bk += (C2.bank - bk) * e;
        pt2 += (C2.pitch - pt2) * e;
        if (flying) fl += dt * g.flap * (1 - 0.8 * C2.glide);
        if (swimming) sw += dt * (2.2 + sp * 2.6);
        for (let i = 0; i < limbs.length; i++) {
          const L = limbs[i], l = L.l, o = L.o.rotation, role = l.role;
          o.set(0, 0, 0);
          if (L.gone) {
            L.o.scale.set(0, 0, 0);
            continue;
          }
          if (role === "wing") {
            o.z = L.sg * (0.12 + C2.glide * 0.1 + Math.sin(fl) * l.amp * (1 - 0.88 * C2.glide));
            o.x = Math.cos(fl) * 0.14 * (1 - C2.glide);
            continue;
          }
          if (role === "fin") {
            o.z = L.sg * (0.3 + Math.sin(sw * 0.8 + L.sg) * 0.3);
            continue;
          }
          let phs = l.ph;
          if (wk > 0 && l.wph !== void 0) phs = l.ph + (l.wph - l.ph) * wk;
          if (gal > 0 && l.front !== void 0) phs += ((l.front ? 0 : 0.9) - phs) * gal;
          const th = ph + phs, s = Math.sin(th);
          if (role === "claw") o.y = L.sg * (s * l.amp * A + Math.sin(t * 1.7 + l.ph) * 0.07);
          else if (l.ax === "y") {
            o.y = L.sg * s * l.amp * A;
            o.z = L.sg * Math.max(0, Math.cos(th)) * (l.lift || 0) * A;
          } else {
            o.x = s * l.amp * A * (1 + 0.35 * gal - 0.2 * wk);
            if (role === "arm") o.z = L.sg * (0.04 + Math.sin(t * 1.8) * 0.02 * idle);
            else if (role === "leg") L.o.scale.y = 1 - (k === "biped" ? 0.1 : 0.15) * A * Math.max(0, Math.cos(th));
          }
        }
        let pitch = 0;
        rig.scale.y = 1 + Math.sin(t * 2.2) * 0.012 * idle - C2.hurt * 0.07;
        C2.hurt = C2.hurt > 0 ? Math.max(0, C2.hurt - dt * 5) : 0;
        if (flying) {
          rig.position.y = def.baseY + Math.sin(fl) * g.bob;
          rig.rotation.z = bk;
          rig.rotation.x = pt2;
          pitch = pt2;
        } else if (swimming) {
          const sa = 0.18 + 0.32 * clamp13(sp / g.run, 0, 1);
          rig.rotation.y = Math.sin(sw - 1.1) * sa * 0.3;
          rig.rotation.z = bk;
          rig.rotation.x = pt2;
        } else if (k === "sway" || k === "hop") {
          const hopping = k === "hop";
          rig.position.y = def.baseY + (hopping ? Math.max(0, Math.sin(ph)) * bob * 3 : Math.abs(Math.sin(ph)) * bob);
          rig.rotation.z = Math.sin(ph) * g.sway * A * (hopping ? 0.3 : 1);
          pitch = rig.rotation.x = (hopping ? Math.cos(ph) * 0.2 : Math.sin(ph * 2) * 0.04) * A;
        } else if (k === "bound") {
          rig.position.y = def.baseY + Math.max(0, Math.sin(ph)) * bob * 3.5;
          pitch = rig.rotation.x = Math.cos(ph) * 0.22 * A;
        } else if (k === "biped") {
          rig.position.y = def.baseY + Math.abs(Math.cos(ph)) * bob;
          if (upper) {
            upper.rotation.y = Math.sin(ph) * 0.1 * A;
            upper.rotation.z = Math.sin(ph) * 0.04 * A;
            upper.rotation.x = def.upper.pitch + Math.sin(t * 1.4) * 0.02 * idle + Math.sin(ph * 2) * 0.02 * A;
          }
        } else if (k === "crawl") {
          rig.position.y = def.baseY + Math.abs(Math.sin(ph * 2)) * bob;
          rig.rotation.y = Math.sin(ph) * 0.06 * A;
        } else {
          rig.position.y = def.baseY + (Math.abs(Math.cos(ph)) * (1 - gal) + Math.max(0, Math.sin(ph)) * 2.5 * gal) * bob;
          pitch = rig.rotation.x = Math.sin(ph * 2) * 0.015 * A * (1 - gal) + Math.cos(ph) * 0.1 * gal * A;
          rig.rotation.z = def.roll + Math.sin(ph) * 0.02 * A * (1 - gal) + bk * 0.35;
        }
        if (head2) {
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
          head2.rotation.x = hb.x - pitch * 0.8 - gr * 0.85 + (k === "bound" ? -Math.cos(ph) * 0.12 * A : Math.sin(ph * 2) * 0.05 * A) + Math.sin(t * 0.9) * 0.03 * idle;
          const lw = C2.look ? C2.look.w : 0;
          lk += (lw - lk) * Math.min(1, dt * 4);
          if (C2.look) lyaw += (clamp13(wrapA(Math.atan2(-(C2.look.x - group.position.x), -(C2.look.z - group.position.z)) - group.rotation.y), -1.1, 1.1) - lyaw) * Math.min(1, dt * 6);
          else lyaw -= lyaw * Math.min(1, dt * 4);
          head2.rotation.y = hb.y + Math.sin(t * 0.55 + seed) * 0.2 * idle * (1 - gr) * (1 - lk) + lyaw * lk;
          head2.rotation.z = hb.z;
          head2.rotation.x += al * 0.22 - C2.hurt * 0.35;
          if (hGone) head2.scale.set(0, 0, 0);
          head2.position.y = headY - gr * drop;
          if (k === "bird") head2.position.z = headZ + Math.sin(ph) * 0.045 * A;
          else if (id === "spider") head2.rotation.x += Math.sin(t * 6) * 0.04 * idle;
        }
        if (tail) {
          if (swimming) {
            const sa = 0.18 + 0.32 * clamp13(sp / g.run, 0, 1);
            tail.rotation.y = Math.sin(sw) * sa * 1.6;
          } else {
            tail.rotation.y = (k === "crawl" ? -Math.sin(ph) * 0.18 * A : Math.sin(ph * 2 - 0.9) * 0.25 * A) + Math.sin(t * 2.4 + seed) * 0.12 * idle;
            tail.rotation.x = flying ? Math.sin(fl + 1) * 0.12 + pt2 * 0.3 : Math.sin(ph * 2 - 1.2) * 0.1 * A;
            if (id === "scorpion") tail.rotation.x = Math.sin(t * 2) * 0.1 - 0.05;
          }
          if (tGone) tail.scale.set(0, 0, 0);
        }
      },
      dispose() {
        if (batch) batch.dispose();
        if (group.parent) group.parent.remove(group);
      }
    };
    if (head2) detachables.push({ name: "head", obj: head2, geo: baked.head, gone: false });
    if (tail) detachables.push({ name: "tail", obj: tail, geo: baked.tail, gone: false });
    limbs.forEach((L, i) => {
      const q = { name: "limb" + i, obj: L.o, geo: baked.limbs[i], gone: false };
      Object.defineProperty(L, "gone", { get: () => q.gone });
      detachables.push(q);
    });
    if (!noMesh && opts.batch !== false && limbs.length) batch = batchRigidMeshes(THREE2, group, { name: "creature-skin", cacheKey: id + "|" + style + "|" + variant + "|" + scale.toFixed(3) });
    C2.update(0);
    return C2;
  }
  var clamp13, wrapA, caches;
  var init_creature = __esm({
    "common/creatures/creature.js"() {
      init_geo3();
      init_combat();
      init_glb2();
      init_render();
      init_registry();
      clamp13 = (v, a, b) => v < a ? a : v > b ? b : v;
      wrapA = (a) => {
        while (a > Math.PI) a -= TAU3;
        while (a < -Math.PI) a += TAU3;
        return a;
      };
      caches = /* @__PURE__ */ new WeakMap();
    }
  });

  // common/creatures/spawn.js
  function nightness(c) {
    if (typeof c.daylight === "number") return clamp14(1 - c.daylight, 0, 1);
    const h3 = num(c.hour, 12);
    return 0.5 + 0.5 * Math.cos(h3 / 24 * TAU5);
  }
  function factorsOf(timeBias, c) {
    const T2 = Object.assign({}, TUNING, c.tuning);
    const time = 1 + T2.timeStrength * timeBias * (2 * nightness(c) - 1);
    const speed = 1 + T2.speedGain * clamp14(Math.abs(num(c.speed, 0)) / T2.speedRef, 0, 1.5);
    const research = 1 + T2.researchGain * clamp14(num(c.research, 0), 0, 6);
    const difficulty = 1 + T2.difficultyGain * Math.max(0, num(c.difficulty, 0));
    const money2 = 1 + T2.moneyGain * clamp14(Math.log10(1 + Math.max(0, num(c.money, 0))) / Math.log10(1 + T2.moneyRef), 0, 1);
    return { factors: { time, speed, research, difficulty, money: money2 }, max: T2.maxChance };
  }
  function chanceOf(base, timeBias, c) {
    const { factors, max } = factorsOf(timeBias, c);
    const raw2 = base * factors.time * factors.speed * factors.research * factors.difficulty * factors.money;
    return { chance: clamp14(raw2, 0, max), base, factors };
  }
  function monsterChance(biome, context2) {
    const id = resolveBiome(biome), B2 = id && BIOMES[id];
    if (!B2) return { biome: null, monster: null, chance: 0, base: 0, factors: null };
    return Object.assign({ biome: id, monster: B2.monster }, chanceOf(B2.base, B2.timeBias, context2 || {}));
  }
  function spiderChance(biome, context2) {
    const id = resolveBiome(biome), B2 = id && BIOMES[id];
    if (!B2) return { biome: null, monster: "spider", chance: 0, base: 0, factors: null };
    return Object.assign({ biome: id, monster: "spider" }, chanceOf(B2.spiderBase, 0.6, context2 || {}));
  }
  function explainChance(biome, context2) {
    const m = monsterChance(biome, context2), s = spiderChance(biome, context2);
    if (!m.biome) return "Pas de monstre : biome \xAB " + biome + " \xBB non g\xE9r\xE9.";
    const f = m.factors, pc = (v) => Math.round(v * 100) + " %";
    return BIOMES[m.biome].label + " : " + META[m.monster].name + " " + pc(m.chance) + " = base " + pc(m.base) + " \xD7 heure " + f.time.toFixed(2) + " \xD7 vitesse " + f.speed.toFixed(2) + " \xD7 recherche " + f.research.toFixed(2) + " \xD7 difficult\xE9 " + f.difficulty.toFixed(2) + " \xD7 argent " + f.money.toFixed(2) + " (plafond " + pc(Object.assign({}, TUNING, (context2 || {}).tuning).maxChance) + "). Sinon araign\xE9e g\xE9ante " + pc(s.chance) + ". Un tirage par travers\xE9e du biome.";
  }
  function weightedPick(list2, rng) {
    let sum = 0;
    for (const e of list2) sum += e[1];
    let r = rng() * sum;
    for (const e of list2) {
      r -= e[1];
      if (r <= 0) return e;
    }
    return list2[list2.length - 1];
  }
  function planSpawn(biome, context2) {
    const c = context2 || {}, id = resolveBiome(biome), B2 = id && BIOMES[id];
    const plan = { biome: id, label: B2 ? B2.label : null, entries: [], animals: [], threat: null, threats: [], chances: { monster: null, spider: null } };
    if (!B2) return plan;
    const rng = c.rng || Math.random, ax = c.anchor ? c.anchor.x : 0, az = c.anchor ? c.anchor.z : 0;
    let fwd = null;
    if (typeof c.heading === "number") fwd = Math.atan2(-Math.cos(c.heading), -Math.sin(c.heading));
    else if (c.forward) fwd = Math.atan2(c.forward.z, c.forward.x);
    const ground3 = (x, z) => c.groundAt ? c.groundAt(x, z) : 0;
    const place = (dmin, dmax, cone2) => {
      for (let i = 0; i < 12; i++) {
        const a = fwd === null ? rng() * TAU5 : fwd + (rng() - 0.5) * cone2, d = lerp(dmin, dmax, rng());
        const x = ax + Math.cos(a) * d, z = az + Math.sin(a) * d;
        if (!c.accept || c.accept(x, z)) return { x, z };
      }
      return null;
    };
    const ar = c.animalRange || [45, 110], tr = c.threatRange || [70, 120];
    const faceYaw = (dx, dz) => Math.atan2(-dx, -dz);
    if (c.animals !== false) {
      const max = c.maxAnimals !== void 0 ? c.maxAnimals : Math.round(2 + 8 * clamp14(num(c.density, 0.5), 0, 1));
      let count = 0, guard = 0, hid = 0;
      while (count < max && guard++ < 12) {
        const sp = weightedPick(B2.animals, rng), type = sp[0], size = Math.min(max - count, sp[2][0] + Math.floor(rng() * (sp[2][1] - sp[2][0] + 1)));
        const at = place(ar[0], ar[1], 2.2);
        if (!at) break;
        const yaw = rng() * TAU5, base = Math.floor(rng() * META[type].variants);
        for (let k = 0; k < size; k++) {
          const x = at.x + (rng() - 0.5) * 5, z = at.z + (rng() - 0.5) * 5;
          plan.animals.push({ role: "animal", herd: hid, type, variant: rng() < 0.7 ? base : Math.floor(rng() * META[type].variants), x, y: ground3(x, z), z, yaw: yaw + (rng() - 0.5) * 0.6, anim: rng() < 0.6 ? "walk" : "idle" });
          count++;
        }
        hid++;
      }
    }
    let mode = c.monsters === false ? "none" : c.threat || "auto";
    if ((mode === "monster" || mode === "spider") && !c.force && !c.decided) mode = "auto";
    if (mode !== "none") {
      const m = monsterChance(id, c), s = spiderChance(id, c);
      plan.chances.monster = m;
      plan.chances.spider = s;
      let kind = null, roll = rng();
      if (mode === "monster" || mode === "spider") kind = mode;
      else if (roll < m.chance) kind = "monster";
      else if (c.spiders !== false && rng() < s.chance) kind = "spider";
      if (kind) {
        const extra = Object.assign({}, TUNING, c.tuning).extraThreats;
        const n = Math.max(1, Math.min(num(c.maxThreats, 1), 1 + Math.floor(Math.max(0, num(c.difficulty, 0)) * extra)));
        for (let k = 0; k < n; k++) {
          const at = place(tr[0], tr[1], 1.4);
          if (!at) break;
          const type = kind === "monster" ? c.dinos && B2.dino ? B2.dino : B2.monster : "spider";
          const t = { role: kind, type, variant: Math.floor(rng() * META[type].variants), x: at.x, y: ground3(at.x, at.z), z: at.z, yaw: faceYaw(ax - at.x, az - at.z), anim: "walk", chance: kind === "monster" ? m.chance : s.chance, roll, reason: c.force ? "forc\xE9" : c.decided ? "tracker" : "tirage", rule: explainChance(id, c) };
          plan.threats.push(t);
          if (!plan.threat) plan.threat = t;
        }
      }
    }
    plan.entries = plan.animals.concat(plan.threats);
    return plan;
  }
  function createBiomeTracker(options) {
    const o = Object.assign({ cooldown: 90, delay: [4, 14] }, options);
    let current = null, pending2 = null, since = Infinity;
    return {
      get biome() {
        return current;
      },
      update(dt, context2) {
        const c = context2 || {}, id = resolveBiome(c.biome), events = [], rng = c.rng || o.rng || Math.random;
        since += dt;
        if (id !== current) {
          current = id;
          pending2 = null;
          if (id) {
            events.push({ type: "enter", biome: id });
            if (since >= o.cooldown) {
              const due = lerp(o.delay[0], o.delay[1], rng());
              if (rng() < monsterChance(id, c).chance) pending2 = { kind: "monster", due };
              else if (c.spiders !== false && rng() < spiderChance(id, c).chance) pending2 = { kind: "spider", due };
            }
          }
        }
        if (pending2) {
          pending2.due -= dt;
          if (pending2.due <= 0) {
            events.push({ type: "threat", biome: id, kind: pending2.kind, plan: planSpawn(id, Object.assign({}, c, { animals: false, threat: pending2.kind, decided: true })) });
            since = 0;
            pending2 = null;
          }
        }
        return events;
      },
      reset() {
        current = null;
        pending2 = null;
        since = Infinity;
      }
    };
  }
  var TAU5, clamp14, lerp, num;
  var init_spawn = __esm({
    "common/creatures/spawn.js"() {
      init_biomes2();
      init_registry();
      init_creature();
      TAU5 = Math.PI * 2;
      clamp14 = (v, a, b) => v < a ? a : v > b ? b : v;
      lerp = (a, b, t) => a + (b - a) * t;
      num = (v, d) => typeof v === "number" && isFinite(v) ? v : d;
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
  function inert() {
    const stats = { drops: 0, decals: 0, chunks: 0, jets: 0, bleeding: 0, pools: 0, drawCalls: 0, enabled: false, capacity: { drops: 0, decals: 0, chunks: 0 } };
    return { enabled: false, root: null, hit() {
    }, kill() {
    }, splat() {
    }, bleed() {
    }, update() {
    }, stats() {
      return stats;
    }, clear() {
    }, dispose() {
    } };
  }
  function createGore(opts) {
    const o = opts || {};
    if (o.game !== "goofy") return inert();
    const THREE2 = o.THREE || (typeof globalThis !== "undefined" ? globalThis.THREE : void 0), q = Math.max(0.15, Math.min(1, o.quality === void 0 ? 1 : o.quality));
    const ground3 = o.groundAt || (() => 0), rnd = o.rng || Math.random, voxel = o.style === "voxel";
    const NP = Math.round(260 * q), ND = Math.round(64 * q) + 10 + Math.round(26 * q) + 6, NC = Math.max(3, Math.round(8 * q)), NB = Math.round(26 * q) + 6, DECAL_LIFE = 50;
    const col = new THREE2.Color(), m4 = new THREE2.Matrix4(), pos = new THREE2.Vector3(), quat = new THREE2.Quaternion(), scl = new THREE2.Vector3(), eul = new THREE2.Euler(), axis = new THREE2.Vector3(), qd = new THREE2.Quaternion();
    const root2 = new THREE2.Group();
    root2.name = "gore";
    if (o.parent) o.parent.add(root2);
    const whiten = (geo) => {
      geo.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      return geo;
    };
    const P2 = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), s: new Float32Array(NP), age: new Float32Array(NP), life: new Float32Array(NP), st: new Uint8Array(NP), hex: new Uint32Array(NP), big: new Uint8Array(NP) };
    const pm = new THREE2.InstancedMesh(whiten(new THREE2.BoxGeometry(1, 1, 1)), new THREE2.MeshLambertMaterial({ vertexColors: true }), NP);
    pm.frustumCulled = false;
    pm.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
    for (let i = 0; i < NP; i++) {
      pm.setMatrixAt(i, m4.makeScale(0, 0, 0));
      pm.setColorAt(i, col.set(16777215));
    }
    pm.count = 0;
    root2.add(pm);
    let pHead = 0, pHi = 0;
    function drop(x, y, z, vx, vy, vz, s, hex2, life, big) {
      const i = pHead;
      pHead = (pHead + 1) % NP;
      P2.x[i] = x;
      P2.y[i] = y;
      P2.z[i] = z;
      P2.vx[i] = vx;
      P2.vy[i] = vy;
      P2.vz[i] = vz;
      P2.s[i] = s;
      P2.age[i] = 0;
      P2.life[i] = life;
      P2.st[i] = 1;
      P2.hex[i] = hex2;
      P2.big[i] = big ? 1 : 0;
      const k = 0.75 + rnd() * 0.4;
      col.set(hex2);
      col.r = Math.min(1, col.r * k);
      col.g = Math.min(1, col.g * k);
      col.b = Math.min(1, col.b * k);
      pm.setColorAt(i, col);
      if (i + 1 > pHi) pHi = i + 1;
    }
    const SZ = voxel ? 16 : 64, data = new Uint8Array(SZ * SZ * 4);
    (function makeSplat() {
      const blobs = [[0.5, 0.5, 0.27]];
      for (let i = 0; i < 6; i++) {
        const a = rnd() * TAU7, d = 0.12 + rnd() * 0.2;
        blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.08 + rnd() * 0.1]);
      }
      for (let i = 0; i < 14; i++) {
        const a = rnd() * TAU7, d = 0.3 + rnd() * 0.17;
        blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.015 + rnd() * 0.03]);
      }
      for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
        let a = 0;
        const u = (x + 0.5) / SZ, v = (y + 0.5) / SZ;
        for (const b of blobs) {
          const d = Math.hypot(u - b[0], v - b[1]) / b[2];
          a = Math.max(a, d < 1 ? voxel ? 1 : Math.min(1, (1 - d) * 4) : 0);
        }
        const i = (y * SZ + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 255;
        data[i + 3] = Math.round(a * 240);
      }
    })();
    const tex = new THREE2.DataTexture(data, SZ, SZ, THREE2.RGBAFormat);
    tex.needsUpdate = true;
    if (voxel) {
      tex.magFilter = THREE2.NearestFilter;
      tex.minFilter = THREE2.NearestFilter;
    }
    const plane = whiten(new THREE2.PlaneGeometry(1, 1));
    plane.rotateX(-Math.PI / 2);
    const dm = new THREE2.InstancedMesh(plane, new THREE2.MeshBasicMaterial({ vertexColors: true, map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), ND);
    dm.frustumCulled = false;
    dm.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
    for (let i = 0; i < ND; i++) {
      dm.setMatrixAt(i, m4.makeScale(0, 0, 0));
      dm.setColorAt(i, col.set(16777215));
    }
    dm.count = 0;
    root2.add(dm);
    const D = { x: new Float32Array(ND), y: new Float32Array(ND), z: new Float32Array(ND), r: new Float32Array(ND), sx: new Float32Array(ND), sz: new Float32Array(ND), age: new Float32Array(ND), on: new Uint8Array(ND), grow: new Float32Array(ND) };
    let dHeadS = NB, dHeadB = 0, dHi = 0, dDirty = false;
    const pools = [];
    function decal(x, z, size, hex2, stretchX, stretchZ, dark, big) {
      let i;
      if (big) {
        i = dHeadB;
        dHeadB = (dHeadB + 1) % NB;
      } else {
        i = dHeadS;
        dHeadS = NB + (dHeadS - NB + 1) % (ND - NB);
      }
      for (let k2 = pools.length - 1; k2 >= 0; k2--) if (pools[k2].i === i) pools.splice(k2, 1);
      D.x[i] = x;
      D.y[i] = ground3(x, z) + 0.03 + i % 5 * 4e-3;
      D.z[i] = z;
      D.r[i] = rnd() * TAU7;
      D.sx[i] = size * (stretchX || 1);
      D.sz[i] = size * (stretchZ || 1);
      D.age[i] = 0;
      D.on[i] = 1;
      D.grow[i] = 0;
      col.set(hex2);
      const k = dark || 0.78;
      col.r *= k;
      col.g *= k;
      col.b *= k;
      dm.setColorAt(i, col);
      if (i + 1 > dHi) dHi = i + 1;
      dDirty = true;
      return i;
    }
    function pool(x, z, rmax, hex2) {
      if (pools.length >= 10) pools.shift();
      const i = decal(x, z, rmax * 0.25, hex2, 1, 1, 0.62, true);
      pools.push({ i, rmax, age: 0 });
    }
    const mat = sharedMaterial(THREE2), C2 = [];
    for (let i = 0; i < NC; i++) {
      const m = new THREE2.Mesh(new THREE2.BufferGeometry(), mat);
      m.visible = false;
      m.matrixAutoUpdate = true;
      root2.add(m);
      C2.push({ m, on: false, vx: 0, vy: 0, vz: 0, w: 0, wx: 0, wy: 0, wz: 0, age: 0, rest: 0, r: 0.2, s0: 1, blood: 10491928, landed: false, trail: 0 });
    }
    let cHead = 0;
    function chunk(piece, vx, vy, vz, hex2) {
      if (!piece) return;
      const c = C2[cHead];
      cHead = (cHead + 1) % NC;
      c.m.geometry = piece.geo;
      piece.matrix.decompose(c.m.position, c.m.quaternion, c.m.scale);
      const sc = c.m.scale.x;
      c.s0 = sc;
      c.r = Math.max(0.12, Math.min(0.7, sc * 0.35));
      c.m.visible = true;
      c.on = true;
      c.age = 0;
      c.rest = 0;
      c.vx = vx;
      c.vy = vy;
      c.vz = vz;
      c.w = 4 + rnd() * 8;
      c.wx = rnd() - 0.5;
      c.wy = rnd() - 0.5;
      c.wz = rnd() - 0.5;
      c.blood = hex2;
      c.landed = false;
      c.trail = 0;
    }
    const J = [], MAXJ = 6, B2 = [], MAXB = 12;
    function jet(p, dir, power, hex2, dur, target) {
      if (J.length >= MAXJ) J.shift();
      const g = target ? target.group.position : null;
      J.push({ x: p.x, y: p.y, z: p.z, ox: g ? p.x - g.x : 0, oy: g ? p.y - g.y : 0, oz: g ? p.z - g.z : 0, t: target || null, dx: dir.x, dy: Math.max(0.2, dir.y), dz: dir.z, power, hex: hex2, dur, age: 0 });
    }
    function bleed2(target) {
      if (B2.length < MAXB && !B2.some((b) => b.t === target)) B2.push({ t: target, acc: 0, dist: 0, lx: target.group.position.x, lz: target.group.position.z });
    }
    function burst(x, y, z, dx, dy, dz, n, power, size, hex2, big) {
      for (let i = 0; i < n; i++) {
        const sp = power * (0.5 + rnd()), sx = (rnd() - 0.5) * 2.4, sy = rnd() * 2.4, sz = (rnd() - 0.5) * 2.4;
        drop(x + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2, z + (rnd() - 0.5) * 0.2, dx * sp + sx, dy * sp + sy + 1.2, dz * sp + sz, size * (0.5 + rnd()), hex2, 0.9 + rnd() * 1, big);
      }
    }
    function gibs(x, y, z, dx, dz, n) {
      for (let i = 0; i < n; i++) {
        const sp = 3 + rnd() * 7, a = rnd() * TAU7;
        drop(x, y, z, dx * sp * 0.6 + Math.cos(a) * 3, 2 + rnd() * 6, dz * sp * 0.6 + Math.sin(a) * 3, 0.1 + rnd() * 0.13, FLESH[rnd() * FLESH.length | 0], 1.6 + rnd() * 1.4, true);
      }
    }
    return {
      enabled: true,
      root: root2,
      /** Impact : gouttes, jet de sang qui gicle par saccades, tache ; un coup très fort arrache un membre même sans tuer. */
      hit(target, p, dir, dmg) {
        const hex2 = target.blood === void 0 ? 10491928 : target.blood, g = target.group.position;
        burst(p.x, p.y, p.z, dir.x, Math.max(0, dir.y), dir.z, Math.max(2, Math.round(Math.min(16, 3 + dmg * 0.22) * q)), 4.5, 0.05 + Math.min(0.09, dmg * 9e-4), hex2);
        if (dmg >= 6) jet(p, dir, Math.min(1.5, 0.4 + dmg * 0.02), hex2, 0.35 + Math.min(1.2, dmg * 0.012), target);
        if (rnd() < 0.35 + dmg * 5e-3) decal(g.x + dir.x * 0.8 + (rnd() - 0.5), g.z + dir.z * 0.8 + (rnd() - 0.5), 0.3 + Math.min(0.8, dmg * 0.012), hex2);
        if (target.hp < target.maxHp * 0.5) bleed2(target);
        if (dmg > target.maxHp * 0.3 && target.detach && rnd() < 0.45) {
          const s = 3 + rnd() * 5;
          chunk(target.detach(), dir.x * s, 3 + rnd() * 4, dir.z * s, hex2);
          gibs(p.x, p.y, p.z, dir.x, dir.z, Math.round(5 * q));
        }
      },
      /** Mort : grande gerbe, viscères et os, éclaboussures en éventail, flaque qui s'agrandit, membres arrachés (plus nombreux : roquette, lame, choc). */
      kill(target, p, dir, kind) {
        const hex2 = target.blood === void 0 ? 10491928 : target.blood, g = target.group.position, r = Math.max(0.4, target.info.radius);
        burst(p.x, p.y, p.z, dir.x, Math.max(0.25, dir.y), dir.z, Math.round(26 * q), 6.5, 0.085, hex2);
        gibs(p.x, p.y, p.z, dir.x, dir.z, Math.round(10 * q) + 3);
        jet(p, dir, 1.3, hex2, 1.2, target);
        pool(g.x, g.z, r * 2.6, hex2);
        for (let i = 0; i < 4; i++) {
          const a = Math.atan2(dir.z, dir.x) + (rnd() - 0.5) * 2.2, d = r * (0.8 + rnd() * 2.2);
          decal(g.x + Math.cos(a) * d, g.z + Math.sin(a) * d, r * (0.45 + rnd() * 0.8), hex2, 1 + rnd() * 0.8, 0.7, 0.8, true);
        }
        const heavy = kind === "rocket" || kind === "blade" || kind === "ram", nc = Math.min(NC, heavy ? 3 + Math.round(3 * q) : 1 + (rnd() < 0.5 ? 1 : 0));
        for (let i = 0; i < nc && target.detach; i++) {
          const s = 4 + rnd() * 7;
          chunk(target.detach(), dir.x * s + (rnd() - 0.5) * 3, 3 + rnd() * 6, dir.z * s + (rnd() - 0.5) * 3, hex2);
          burst(g.x, g.y + r, g.z, dir.x, 0.5, dir.z, Math.round(6 * q), 3.5, 0.07, hex2);
        }
      },
      /** Saigne (une bête blessée laisse une traînée de gouttes et de taches en bougeant). Appelé tout seul par hit(). */
      bleed: bleed2,
      /** Tache et gouttes à un point quelconque (voiture qui écrase une bête, etc.). */
      splat(p, hex2, size) {
        const h3 = hex2 === void 0 ? 10491928 : hex2;
        burst(p.x, p.y, p.z, 0, 1, 0, Math.round(12 * q), 3.5, 0.07, h3);
        gibs(p.x, p.y, p.z, 0, 0, Math.round(4 * q));
        decal(p.x, p.z, size || 1, h3);
      },
      update(dt) {
        for (let i = J.length - 1; i >= 0; i--) {
          const j = J[i];
          j.age += dt;
          if (j.age >= j.dur) {
            J.splice(i, 1);
            continue;
          }
          if (j.t && !(j.t.active === false)) {
            const g = j.t.group.position;
            j.x = g.x + j.ox;
            j.y = g.y + j.oy;
            j.z = g.z + j.oz;
          }
          const k = 1 - j.age / j.dur, pulse = 0.5 + 0.5 * Math.sin(j.age * 15), n = Math.round(60 * dt * j.power * k * (0.3 + pulse) * q + rnd());
          for (let n2 = 0; n2 < n; n2++) {
            const sp = (3 + rnd() * 5) * (0.6 + 0.6 * k) * (0.7 + 0.5 * pulse);
            drop(j.x, j.y, j.z, j.dx * sp + (rnd() - 0.5) * 1.2, j.dy * sp * 0.6 + rnd() * 1.5, j.dz * sp + (rnd() - 0.5) * 1.2, 0.045 + rnd() * 0.05, j.hex, 0.7 + rnd() * 0.7);
          }
        }
        for (let i = B2.length - 1; i >= 0; i--) {
          const b = B2[i], t = b.t;
          if (t.dead || t.active === false) {
            B2.splice(i, 1);
            continue;
          }
          const g = t.group.position;
          b.acc += dt;
          b.dist += Math.hypot(g.x - b.lx, g.z - b.lz);
          b.lx = g.x;
          b.lz = g.z;
          if (b.acc > 0.12) {
            b.acc = 0;
            drop(g.x, g.y + t.info.height * 0.4, g.z, rnd() - 0.5, 0.5, rnd() - 0.5, 0.045 + rnd() * 0.04, t.blood === void 0 ? 10491928 : t.blood, 0.8);
          }
          if (b.dist > 1.3) {
            b.dist = 0;
            decal(g.x + (rnd() - 0.5) * 0.4, g.z + (rnd() - 0.5) * 0.4, 0.22 + rnd() * 0.2, t.blood === void 0 ? 10491928 : t.blood);
          }
        }
        let any = false, hi = 0;
        for (let i = 0; i < pHi; i++) {
          if (!P2.st[i]) continue;
          P2.age[i] += dt;
          const a = P2.age[i], l = P2.life[i];
          if (a >= l) {
            P2.st[i] = 0;
            pm.setMatrixAt(i, m4.makeScale(0, 0, 0));
            any = true;
            continue;
          }
          if (P2.st[i] === 1) {
            P2.vy[i] -= 15 * dt;
            P2.x[i] += P2.vx[i] * dt;
            P2.y[i] += P2.vy[i] * dt;
            P2.z[i] += P2.vz[i] * dt;
            const gy = ground3(P2.x[i], P2.z[i]) + P2.s[i] * 0.5;
            if (P2.y[i] <= gy) {
              P2.y[i] = gy;
              P2.st[i] = 2;
              if (rnd() < (P2.big[i] ? 0.4 : 0.15) && P2.s[i] > 0.06) decal(P2.x[i], P2.z[i], P2.s[i] * (P2.big[i] ? 6 : 5), P2.hex[i], 1, 1);
            }
          }
          const f = a > l * 0.7 ? Math.max(0, 1 - (a - l * 0.7) / (l * 0.3)) : 1, s = P2.s[i] * f * (P2.st[i] === 2 ? 1.4 : 1);
          m4.makeScale(s, s * (P2.st[i] === 2 ? 0.35 : 1), s);
          m4.setPosition(P2.x[i], P2.y[i], P2.z[i]);
          pm.setMatrixAt(i, m4);
          any = true;
          hi = i + 1;
        }
        pHi = hi;
        pm.count = pHi;
        if (any) {
          pm.instanceMatrix.needsUpdate = true;
          pm.instanceColor.needsUpdate = true;
        }
        for (let i = pools.length - 1; i >= 0; i--) {
          const p = pools[i];
          p.age += dt;
          const u = Math.min(1, p.age / 7), s = p.rmax * (0.25 + 0.75 * (1 - (1 - u) * (1 - u)));
          D.sx[p.i] = s;
          D.sz[p.i] = s;
          D.age[p.i] = Math.min(D.age[p.i], 0.31);
          dDirty = true;
          if (u >= 1) pools.splice(i, 1);
        }
        if (dHi) {
          let dh = 0;
          for (let i = 0; i < dHi; i++) {
            if (!D.on[i]) continue;
            D.age[i] += dt;
            const k = D.age[i] > DECAL_LIFE - 6 ? Math.max(0, (DECAL_LIFE - D.age[i]) / 6) : 1;
            if (D.age[i] >= DECAL_LIFE) {
              D.on[i] = 0;
              dm.setMatrixAt(i, m4.makeScale(0, 0, 0));
              dDirty = true;
              continue;
            }
            if (D.age[i] < 0.3 || k < 1 || dDirty) {
              pos.set(D.x[i], D.y[i], D.z[i]);
              eul.set(0, D.r[i], 0);
              quat.setFromEuler(eul);
              const gr = 0.4 + 0.6 * Math.min(1, D.age[i] * 4);
              scl.set(D.sx[i] * gr * k, 1, D.sz[i] * gr * k);
              m4.compose(pos, quat, scl);
              dm.setMatrixAt(i, m4);
            }
            dh = i + 1;
          }
          dm.count = dh;
          dHi = dh;
          if (dDirty || dh) {
            dm.instanceMatrix.needsUpdate = true;
            dm.instanceColor.needsUpdate = true;
          }
          dDirty = false;
        }
        for (let i = 0; i < NC; i++) {
          const c = C2[i];
          if (!c.on) continue;
          c.age += dt;
          const m = c.m;
          if (c.rest < 1) {
            c.vy -= 15 * dt;
            m.position.x += c.vx * dt;
            m.position.y += c.vy * dt;
            m.position.z += c.vz * dt;
            axis.set(c.wx, c.wy, c.wz).normalize();
            qd.setFromAxisAngle(axis, c.w * dt);
            m.quaternion.premultiply(qd);
            c.trail += dt;
            if (c.trail > 0.07) {
              c.trail = 0;
              drop(m.position.x, m.position.y, m.position.z, rnd() - 0.5, 0.3, rnd() - 0.5, 0.05 + rnd() * 0.04, c.blood, 0.7);
            }
            const gy = ground3(m.position.x, m.position.z) + c.r;
            if (m.position.y < gy) {
              m.position.y = gy;
              if (!c.landed) {
                c.landed = true;
                decal(m.position.x, m.position.z, c.r * 4, c.blood, 1.3, 1, 0.8, true);
                burst(m.position.x, gy, m.position.z, 0, 1, 0, Math.round(6 * q), 2.5, 0.06, c.blood);
              }
              c.vy = -c.vy * 0.3;
              c.vx *= 0.6;
              c.vz *= 0.6;
              c.w *= 0.6;
              if (Math.abs(c.vy) < 0.8) {
                c.vy = 0;
                c.rest = 1;
              }
            }
          }
          if (c.age > 9) {
            const s = Math.max(0, 1 - (c.age - 9) / 1.2);
            m.scale.setScalar(c.s0 * s);
            if (c.age > 10.2) {
              c.on = false;
              m.visible = false;
              m.scale.setScalar(c.s0);
            }
          }
        }
      },
      stats() {
        let p = 0, d = 0, c = 0;
        for (let i = 0; i < pHi; i++) if (P2.st[i]) p++;
        for (let i = 0; i < dHi; i++) if (D.on[i]) d++;
        for (const k of C2) if (k.on) c++;
        return { enabled: true, drops: p, decals: d, chunks: c, jets: J.length, bleeding: B2.length, pools: pools.length, drawCalls: (p ? 1 : 0) + (d ? 1 : 0) + c, capacity: { drops: NP, decals: ND, chunks: NC } };
      },
      clear() {
        for (let i = 0; i < NP; i++) {
          P2.st[i] = 0;
          pm.setMatrixAt(i, m4.makeScale(0, 0, 0));
        }
        for (let i = 0; i < ND; i++) {
          D.on[i] = 0;
          dm.setMatrixAt(i, m4.makeScale(0, 0, 0));
        }
        for (const c of C2) {
          c.on = false;
          c.m.visible = false;
        }
        J.length = 0;
        B2.length = 0;
        pools.length = 0;
        pm.count = 0;
        dm.count = 0;
        pHi = 0;
        dHi = 0;
      },
      dispose() {
        if (root2.parent) root2.parent.remove(root2);
        pm.geometry.dispose();
        pm.material.dispose();
        pm.dispose();
        plane.dispose();
        dm.material.dispose();
        dm.dispose();
        tex.dispose();
      }
    };
  }
  var TAU7, FLESH;
  var init_gore = __esm({
    "common/creatures/gore.js"() {
      init_creature();
      TAU7 = Math.PI * 2;
      FLESH = [11546688, 9049124, 6949912, 15260872];
    }
  });

  // common/creatures/threats.js
  function createThreats(opts) {
    const o = opts || {}, ramK = opts && opts.ramDamage !== void 0 ? opts.ramDamage : 0.28, THREE2 = o.THREE || (typeof globalThis !== "undefined" ? globalThis.THREE : void 0), rng = o.rng || Math.random;
    const ground3 = o.groundAt || (() => 0), accept = o.accept || null, maxActive = o.maxActive || 9, activeR = o.activeRadius || 240, dScale = o.damageScale === void 0 ? 1 : o.damageScale;
    const list2 = [], alive = [], byReason = { tirage: 0, tracker: 0, joueur: 0, "forc\xE9": 0 };
    let uid = 0, hitsOnPlayer = 0, kills = 0, lastDiff = 0;
    const rocks = [];
    if (THREE2) {
      const rg = new THREE2.BoxGeometry(0.7, 0.55, 0.65), rm = new THREE2.MeshLambertMaterial({ color: 6975608 });
      for (let i = 0; i < 4; i++) {
        const m = new THREE2.Mesh(rg, rm);
        m.visible = false;
        m.castShadow = true;
        if (o.parent) o.parent.add(m);
        rocks.push({ m, on: false, vx: 0, vy: 0, vz: 0, dmg: 0, from: null });
      }
    }
    function lob(m, ai, tx, ty, tz, vx, vz) {
      const r = rocks.find((q) => !q.on);
      if (!r) return;
      const sx = m.x, sy = ground3(m.x, m.z) + m.cr.info.height * 0.8, sz = m.z, dist = Math.hypot(tx - sx, tz - sz), T2 = clamp15(dist / 20, 0.7, 1.8);
      const ex = tx + vx * T2, ez = tz + vz * T2;
      r.m.position.set(sx, sy, sz);
      r.vx = (ex - sx) / T2;
      r.vz = (ez - sz) / T2;
      r.vy = (ty + 0.8 - sy + 0.5 * G2 * T2 * T2) / T2;
      r.on = true;
      r.m.visible = true;
      r.dmg = ai.rock;
      r.from = m;
    }
    function hurtPlayer2(m, dmg, kind, tg, px, pz, knock) {
      const d = dmg * dScale * (1 + 0.4 * lastDiff) * (m && m.boss ? 1.25 : 1);
      hitsOnPlayer++;
      if (o.onHitPlayer) o.onHitPlayer({ damage: d, kind, monster: m, type: m.type, point: { x: px, y: (tg.y || 0) + 0.8, z: pz }, dir: { x: tg.x - m.x, z: tg.z - m.z }, knock: knock || 0 });
    }
    function add(type, opt) {
      const op = opt || {}, id = resolveType(type);
      if (!id || !AI[id]) return null;
      const why = op.reason;
      if (!(REASONS[why] || why === "forc\xE9" && o.allowForced) || alive.length >= maxActive) return null;
      const cr = createCreature(id, { THREE: THREE2, style: o.style, variant: op.variant || 0, scale: (op.scaleMul || 1) * (0.94 + rng() * 0.14), shadows: o.shadows !== false, lod: true });
      if (op.hpMul) {
        cr.hp *= op.hpMul;
        cr.maxHp *= op.hpMul;
      }
      if (o.parent) o.parent.add(cr.group);
      const ai = AI[id], x = op.x || 0, z = op.z || 0, h3 = op.yaw !== void 0 ? op.yaw : rng() * TAU8;
      const m = {
        id: ++uid,
        type: id,
        cr,
        ai,
        reason: why,
        x,
        z,
        h: h3,
        sp: 0,
        turn: 0,
        st: ai.style === "ambush" ? "dormant" : "idle",
        t: 0,
        cd: 1 + rng(),
        flank: list2.length * 2.39996 % TAU8 + rng() * 0.4,
        speedMul: 0.9 + rng() * 0.22,
        rad: cr.info.radius * 0.55,
        wk: cr.info.walkSpeed,
        run: cr.info.runSpeed,
        lock: 0,
        did: false,
        rt: 0,
        ramCd: 0,
        kx: 0,
        kz: 0,
        airY: 0,
        leap: null,
        sign: rng() < 0.5 ? 1 : -1,
        wob: rng() * 10,
        dead: false,
        removed: false,
        boss: !!op.boss,
        provoked: false,
        fled: false,
        shot: false
      };
      cr.group.position.set(x, ground3(x, z), z);
      cr.group.rotation.y = h3;
      cr.play("idle");
      cr.onDamage = () => {
        m.provoked = true;
      };
      cr.onDeath = () => {
        m.dead = true;
        kills++;
        if (o.onKill) o.onKill(m);
      };
      list2.push(m);
      alive.push(m);
      byReason[why]++;
      return m;
    }
    function addFromPlan(plan, extra) {
      const out = [];
      for (const e of plan.threats && plan.threats.length ? plan.threats : plan.threat ? [plan.threat] : []) {
        const m = add(e.type, Object.assign({ x: e.x, z: e.z, yaw: e.yaw, variant: e.variant, reason: e.reason }, extra));
        if (m) out.push(m);
      }
      return out;
    }
    const CM = { mode: "seek", sp: 0, h: 0, look: true, alert: 0 };
    function think(m, dt, tg, dist) {
      const ai = m.ai, wk = m.wk * m.speedMul, run = m.run * m.speedMul, cr = m.cr, style = ai.style, tr = tg.radius || 1.5, reach = ai.range + tr;
      m.t -= dt;
      m.cd -= dt;
      m.rt -= dt;
      const lowHp = cr.hp < cr.maxHp * 0.25 && style !== "slam" && style !== "ambush";
      CM.mode = "seek";
      CM.sp = 0;
      CM.look = true;
      CM.alert = 0;
      if (lowHp && !m.fled) {
        m.fled = true;
        m.st = "retreat";
        m.t = 3.5;
      }
      if (m.st === "retreat") {
        CM.mode = "away";
        CM.sp = run;
        CM.look = false;
        if (m.t <= 0) m.st = "approach";
        return;
      }
      if (m.st === "idle" && dist < ai.sense) {
        m.st = "approach";
      }
      if (m.st === "idle") {
        CM.mode = "hold";
        CM.look = false;
        return;
      }
      const st = m.st;
      switch (style) {
        case "stalk":
          if (st === "approach") {
            CM.sp = wk * 1.5;
            if (dist < 30) {
              m.st = "stalk";
              m.t = 2.5 + rng() * 2.5;
              m.sign = rng() < 0.5 ? 1 : -1;
            }
          } else if (st === "stalk") {
            CM.mode = "strafe";
            CM.sp = wk * 1.1;
            CM.alert = 0.8;
            if (m.t <= 0) {
              m.st = "charge";
              m.t = 3.5;
            }
          } else if (st === "charge") {
            CM.mode = "seek";
            CM.sp = run;
            if (dist < reach + 0.8) {
              m.st = "attack";
              m.t = ai.windup;
              m.did = false;
            } else if (m.t <= 0) {
              m.st = "stalk";
              m.t = 2.5;
            }
          } else if (st === "attack") {
            CM.mode = "hold";
            CM.alert = 1;
            if (m.t <= 0 && !m.did) {
              m.did = true;
              if (dist < reach + 1.2) hurtPlayer2(m, ai.dmg, ai.kind, tg, m.x, m.z, 3);
              m.st = "recover";
              m.t = 1.2 + rng();
            }
          } else if (st === "recover") {
            CM.mode = "away";
            CM.sp = wk * 1.2;
            if (m.t <= 0) {
              m.st = "stalk";
              m.t = 2 + rng() * 2;
            }
          }
          break;
        case "ambush":
          if (st === "dormant") {
            CM.mode = "hold";
            CM.look = false;
            if (dist < ai.sense || m.provoked) {
              m.st = "lunge";
              m.t = 1.6;
            }
          } else if (st === "lunge") {
            CM.sp = run * 1.3;
            if (dist < reach + 0.6) {
              m.st = "attack";
              m.t = ai.windup;
              m.did = false;
            } else if (m.t <= 0) {
              m.st = "approach";
            }
          } else if (st === "attack") {
            CM.mode = "hold";
            CM.alert = 1;
            if (m.t <= 0 && !m.did) {
              m.did = true;
              if (dist < reach + 1) hurtPlayer2(m, ai.dmg, ai.kind, tg, m.x, m.z, 4);
              m.st = "recover";
              m.t = 2;
            }
          } else if (st === "recover") {
            CM.mode = "hold";
            if (m.t <= 0) m.st = "approach";
          } else {
            CM.sp = wk * 0.9;
            if (dist < 14 && m.cd <= 0) {
              m.st = "lunge";
              m.t = 1.4;
              m.cd = 4;
            }
          }
          break;
        case "slam":
          if (st === "approach") {
            CM.sp = wk * 1.15;
            if (dist < 12 && m.cd <= 0) {
              m.st = "telegraph";
              m.t = ai.windup;
              m.did = false;
            }
          } else if (st === "telegraph") {
            CM.mode = "hold";
            CM.alert = 1;
            if (m.t <= 0) {
              m.st = "recover";
              m.t = ai.cd;
              if (dist < ai.range + tr) hurtPlayer2(m, ai.dmg * (1 - clamp15((dist - tr) / (ai.range + 3), 0, 0.5)), ai.kind, tg, m.x, m.z, 6);
              m.cd = 0.5;
            }
          } else {
            CM.mode = "hold";
            if (m.t <= 0) m.st = "approach";
          }
          break;
        case "charge":
          if (st === "approach") {
            CM.sp = wk * 1.4;
            if (dist < 45 && m.cd <= 0) {
              m.st = "telegraph";
              m.t = ai.windup;
            }
          } else if (st === "telegraph") {
            CM.mode = "hold";
            CM.alert = 1;
            if (m.t <= 0) {
              m.st = "charge";
              m.t = 2.4;
              m.lock = headingTo(tg.x + (tg.vx || 0) * 0.7 - m.x, tg.z + (tg.vz || 0) * 0.7 - m.z);
              m.did = false;
            }
          } else if (st === "charge") {
            CM.mode = "dir";
            CM.h = m.lock;
            CM.sp = run * 1.15;
            if (!m.did && dist < reach) {
              m.did = true;
              hurtPlayer2(m, ai.dmg, ai.kind, tg, m.x, m.z, 8);
            }
            if (m.t <= 0) {
              m.st = "recover";
              m.t = 1.7;
              m.cd = 1.5;
            }
          } else {
            CM.mode = "hold";
            CM.sp = 0;
            if (m.t <= 0) m.st = "approach";
          }
          break;
        case "lob":
          if (dist < 8) {
            if (st !== "attack" && st !== "recover") {
              m.st = "attack";
              m.t = ai.windup;
              m.did = false;
            }
          }
          if (st === "approach") {
            CM.sp = wk * 1.1;
            if (dist < 32 && m.cd <= 0) {
              m.st = "throw";
              m.t = 1.2;
              m.did = false;
            }
          } else if (st === "throw") {
            CM.mode = "hold";
            CM.alert = 1;
            if (m.t <= 0 && !m.did) {
              m.did = true;
              lob(m, ai, tg.x, tg.y || 0, tg.z, tg.vx || 0, tg.vz || 0);
              m.st = "recover";
              m.t = 1;
              m.cd = 2.2;
            }
          } else if (st === "attack") {
            CM.mode = "hold";
            CM.alert = 1;
            if (m.t <= 0 && !m.did) {
              m.did = true;
              if (dist < reach + 1.2) hurtPlayer2(m, ai.dmg, ai.kind, tg, m.x, m.z, 5);
              m.st = "recover";
              m.t = 1.2;
            }
          } else if (st === "recover") {
            CM.mode = dist < 20 ? "away" : "hold";
            CM.sp = wk;
            if (m.t <= 0) m.st = "approach";
          } else {
            m.st = "approach";
          }
          break;
        case "skitter":
          CM.mode = "seek";
          CM.sp = run * 0.95;
          CM.h = Math.sin(m.wob + (m.t + 100) * 7) * 0.7;
          if (dist < reach) {
            CM.mode = "hold";
            if (m.cd <= 0) {
              m.cd = ai.cd;
              hurtPlayer2(m, ai.dmg, ai.kind, tg, m.x, m.z, 0);
            }
          }
          break;
        case "leap": {
          const phase2 = cr.hp < cr.maxHp * 0.5, crouch = phase2 ? 0.45 : ai.windup;
          if (st === "approach") {
            CM.mode = "strafe";
            CM.sp = wk * 1.7 * (phase2 ? 1.25 : 1);
            if (dist > 34) CM.mode = "seek";
            if (dist < 28 && m.cd <= 0) {
              m.st = "crouch";
              m.t = crouch;
            }
          } else if (st === "crouch") {
            CM.mode = "hold";
            CM.alert = 1;
            if (m.t <= 0) {
              const T2 = 0.85, ex = tg.x + (tg.vx || 0) * T2, ez = tg.z + (tg.vz || 0) * T2;
              m.leap = { t: 0, T: T2, sx: m.x, sz: m.z, ex, ez, peak: 3.4 };
              m.st = "leap";
              m.did = false;
              if (o.onEffect) o.onEffect({ kind: "web", monster: m, duration: 2, factor: 0.6 });
            }
          } else if (st === "leap") {
            CM.mode = "airborne";
          } else if (st === "bite") {
            CM.mode = "seek";
            CM.sp = Math.max(wk, (tg.speed || 0) * 0.9);
            if (dist < reach + 0.5) {
              if (m.cd <= 0) {
                m.cd = 0.5;
                hurtPlayer2(m, 3 + ai.dmg * 0.4, "bite", tg, m.x, m.z, 0);
              }
            }
            if (m.t <= 0 || dist > reach + 6) {
              m.st = "recover";
              m.t = 1.3;
              m.cd = phase2 ? 1.5 : 3;
            }
          } else {
            CM.mode = "hold";
            if (m.t <= 0) m.st = "approach";
          }
          break;
        }
        default:
          CM.sp = wk;
      }
    }
    function move(m, dt, tg, dist) {
      const cr = m.cr, ai = m.ai;
      if (CM.mode === "airborne") {
        const L = m.leap;
        L.t += dt;
        const u = Math.min(1, L.t / L.T);
        m.x = L.sx + (L.ex - L.sx) * u;
        m.z = L.sz + (L.ez - L.sz) * u;
        m.airY = 4 * L.peak * u * (1 - u);
        m.h += wrap(headingTo(L.ex - L.sx, L.ez - L.sz) - m.h) * Math.min(1, dt * 10);
        if (u >= 1) {
          m.airY = 0;
          m.leap = null;
          const dd = Math.hypot(tg.x - m.x, tg.z - m.z);
          if (dd < ai.range + (tg.radius || 1.5) + 1.5) hurtPlayer2(m, ai.leap, "leap", tg, m.x, m.z, 7);
          m.st = "bite";
          m.t = 3;
          m.cd = 0.3;
        }
        cr.group.position.set(m.x, ground3(m.x, m.z) + m.airY, m.z);
        cr.group.rotation.y = m.h;
        cr.setSpeed(m.run);
        return;
      }
      const lead = clamp15(dist / Math.max(3, m.run), 0, 1.2);
      let px = tg.x + (tg.vx || 0) * lead, pz = tg.z + (tg.vz || 0) * lead;
      const fl = ai.flank * clamp15((dist - 10) / 40, 0, 1);
      px += Math.cos(m.flank) * fl;
      pz += Math.sin(m.flank) * fl;
      let dx = px - m.x, dz = pz - m.z;
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl;
      dz /= dl;
      if (CM.mode === "away") {
        dx = -dx;
        dz = -dz;
      } else if (CM.mode === "strafe") {
        const rx = -dz * m.sign, rz = dx * m.sign, rad = clamp15((dist - 22) / 12, -1, 1);
        dx = rx * 0.8 + dx * rad;
        dz = rz * 0.8 + dz * rad;
      } else if (CM.mode === "dir") {
        dx = -Math.sin(CM.h);
        dz = -Math.cos(CM.h);
      }
      for (const q of alive) {
        if (q === m || q.dead) continue;
        const ex = m.x - q.x, ez = m.z - q.z, d = Math.hypot(ex, ez), md = (m.rad + q.rad + 1.2) * 2;
        if (d < md && d > 1e-3) {
          const w = 1 - d / md;
          dx += ex / d * w * w * 3.2;
          dz += ez / d * w * w * 3.2;
        }
      }
      let want = CM.mode === "hold" ? m.h : headingTo(dx, dz);
      if (CM.mode === "seek" && CM.h && ai.style === "skitter") want += CM.h;
      if (accept && CM.sp > 0.1 && !accept(m.x - Math.sin(m.h) * 2.5, m.z - Math.cos(m.h) * 2.5)) want = m.h + 1.2 * m.sign;
      const charging = ai.style === "charge" && m.st === "charge", maxTurn = charging ? 0.55 : ai.style === "skitter" ? 5 : m.st === "recover" ? 0.8 : 2.4;
      if (CM.alert > 0 && CM.mode === "hold" && tg) want = headingTo(tg.x - m.x, tg.z - m.z);
      const tr = clamp15(wrap(want - m.h) * 4, -maxTurn, maxTurn);
      m.turn += (tr - m.turn) * Math.min(1, dt * 8);
      m.h += m.turn * dt;
      m.sp += clamp15(CM.sp - m.sp, -8 * dt, 5 * dt);
      m.x += -Math.sin(m.h) * m.sp * dt + m.kx * dt;
      m.z += -Math.cos(m.h) * m.sp * dt + m.kz * dt;
      m.kx *= Math.max(0, 1 - 4 * dt);
      m.kz *= Math.max(0, 1 - 4 * dt);
      cr.group.position.set(m.x, ground3(m.x, m.z), m.z);
      cr.group.rotation.y = m.h;
      cr.setSpeed(m.sp < 0.08 ? 0 : m.sp);
      cr.bank = clamp15(m.turn * 0.25, -0.4, 0.4);
      const a = CM.alert;
      cr.alert += (a - cr.alert) * Math.min(1, dt * 6);
      if (CM.look && m.st !== "dormant") cr.lookAt(tg.x, tg.z, 0.9);
      else cr.lookOff();
    }
    function update(dt, tg, ctx3) {
      lastDiff = ctx3 && ctx3.difficulty !== void 0 ? ctx3.difficulty : 0;
      for (let i = list2.length - 1; i >= 0; i--) {
        const m = list2[i], cr = m.cr, dist = Math.hypot(tg.x - m.x, tg.z - m.z);
        if (m.dead) {
          cr.update(dt);
          cr.detailByDistance(dist);
          if (cr.removable) remove(i);
          continue;
        }
        if (dist > activeR) {
          remove(i);
          continue;
        }
        think(m, dt, tg, dist);
        move(m, dt, tg, dist);
        m.ramCd -= dt;
        if (m.ramCd <= 0 && (tg.speed || 0) > 5 && dist < (tg.radius || 1.5) + m.rad + 0.6) {
          m.ramCd = 0.7;
          const v = tg.speed, dd = Math.max(0.1, dist), dir = { x: (m.x - tg.x) / dd, y: 0.3, z: (m.z - tg.z) / dd }, pt2 = { x: m.x, y: cr.info.height * 0.4, z: m.z };
          const dmg = v * v * ramK * (cr.resist && cr.resist.ram !== void 0 ? cr.resist.ram : 1);
          if (o.combat) o.combat.hit(cr, dmg, { kind: "ram", zone: { n: "body", m: 1 }, point: pt2, dir });
          else cr.damage(dmg, { kind: "ram", point: pt2, dir });
          m.kx += dir.x * Math.min(10, v * 0.5);
          m.kz += dir.z * Math.min(10, v * 0.5);
          hurtPlayer2(m, Math.min(16, cr.mass * v * 3e-3), "collision", tg, m.x, m.z, 0);
        }
        cr.detailByDistance(dist);
        cr.update(dt);
        if (m.dead) {
          const j = alive.indexOf(m);
          if (j >= 0) alive.splice(j, 1);
        }
      }
      for (let a = 0; a < alive.length; a++) for (let b = a + 1; b < alive.length; b++) {
        const A = alive[a], B2 = alive[b];
        if (A.dead || B2.dead || A.leap || B2.leap) continue;
        const dx = B2.x - A.x, dz = B2.z - A.z, d = Math.hypot(dx, dz), min = A.rad + B2.rad + 0.2;
        if (d < min && d > 1e-3) {
          const push = min - d, wa = B2.cr.mass / (A.cr.mass + B2.cr.mass);
          A.x -= dx / d * push * wa;
          A.z -= dz / d * push * wa;
          B2.x += dx / d * push * (1 - wa);
          B2.z += dz / d * push * (1 - wa);
        }
      }
      for (const r of rocks) {
        if (!r.on) continue;
        r.m.position.x += r.vx * dt;
        r.m.position.y += r.vy * dt;
        r.m.position.z += r.vz * dt;
        r.vy -= G2 * dt;
        r.m.rotation.x += 6 * dt;
        r.m.rotation.z += 4 * dt;
        const dx = r.m.position.x - tg.x, dz = r.m.position.z - tg.z, dy = r.m.position.y - ((tg.y || 0) + 0.8);
        if (Math.hypot(dx, dz) < (tg.radius || 1.5) + 0.6 && Math.abs(dy) < 1.6) {
          r.on = false;
          r.m.visible = false;
          hurtPlayer2(r.from, r.dmg, "rock", tg, r.m.position.x, r.m.position.z, 4);
        } else if (r.m.position.y < ground3(r.m.position.x, r.m.position.z) || r.m.position.y < -2) {
          r.on = false;
          r.m.visible = false;
        }
      }
      for (let i = alive.length - 1; i >= 0; i--) if (alive[i].dead) alive.splice(i, 1);
    }
    function remove(i) {
      const m = list2[i];
      m.removed = true;
      m.cr.dispose();
      const j = alive.indexOf(m);
      if (j >= 0) alive.splice(j, 1);
      list2.splice(i, 1);
    }
    return {
      add,
      addFromPlan,
      update,
      /** Boss déclenché par le joueur (reason 'joueur'). */
      addBoss(type, opt) {
        return add(type, Object.assign({}, opt, { reason: "joueur" }));
      },
      list() {
        return list2;
      },
      /** Créatures vivantes, pour combat.shoot/explode/slash/ram. */
      targets() {
        const t = [];
        for (const m of alive) t.push(m.cr);
        return t;
      },
      /** Résultat de combat (r.knock) → pousse la bête. */
      knock(cr, k) {
        const m = list2.find((q) => q.cr === cr);
        if (m && k) {
          m.kx += k.x * k.power;
          m.kz += k.z * k.power;
        }
      },
      stats() {
        const s = { active: alive.length, corpses: list2.length - alive.length, hitsOnPlayer, kills, byReason: Object.assign({}, byReason), states: {} };
        for (const m of alive) s.states[m.st] = (s.states[m.st] || 0) + 1;
        return s;
      },
      clear() {
        for (let i = list2.length - 1; i >= 0; i--) remove(i);
      },
      dispose() {
        this.clear();
        for (const r of rocks) {
          if (r.m.parent) r.m.parent.remove(r.m);
        }
      }
    };
  }
  var TAU8, PI6, G2, clamp15, wrap, headingTo, AI, REASONS;
  var init_threats = __esm({
    "common/creatures/threats.js"() {
      init_creature();
      init_registry();
      TAU8 = Math.PI * 2;
      PI6 = Math.PI;
      G2 = 14;
      clamp15 = (v, a, b) => v < a ? a : v > b ? b : v;
      wrap = (a) => {
        while (a > PI6) a -= TAU8;
        while (a < -PI6) a += TAU8;
        return a;
      };
      headingTo = (dx, dz) => Math.atan2(-dx, -dz);
      AI = {
        wendigo: { style: "stalk", sense: 90, dmg: 14, kind: "claw", range: 3.4, windup: 0.5, cd: 1.3, flank: 12 },
        cursed_birch: { style: "ambush", sense: 26, dmg: 20, kind: "swing", range: 4.4, windup: 0.6, cd: 1.6, flank: 6 },
        sand_colossus: { style: "slam", sense: 80, dmg: 32, kind: "slam", range: 7.5, windup: 1, cd: 2.4, flank: 4 },
        mutant_cow: { style: "charge", sense: 90, dmg: 24, kind: "charge", range: 3.8, windup: 0.9, cd: 1.5, flank: 8 },
        rock_troll: { style: "lob", sense: 100, dmg: 26, kind: "smash", range: 4.8, windup: 0.7, cd: 1.4, flank: 10, rock: 18 },
        rat_king: { style: "skitter", sense: 80, dmg: 9, kind: "bite", range: 2.6, windup: 0.15, cd: 0.6, flank: 14 },
        // dinosaures de la bibliothèque (modèles sans squelette, marche par code) : monstres de biome de Goofy, voir BIOMES[x].dino
        lib_trex: { style: "charge", sense: 110, dmg: 34, kind: "bite", range: 7.5, windup: 0.8, cd: 2, flank: 6 },
        lib_raptor: { style: "stalk", sense: 100, dmg: 12, kind: "claw", range: 3.6, windup: 0.3, cd: 0.8, flank: 18 },
        lib_triceratops: { style: "charge", sense: 90, dmg: 30, kind: "charge", range: 6, windup: 1, cd: 1.8, flank: 8 },
        lib_stegosaurus: { style: "slam", sense: 80, dmg: 28, kind: "swing", range: 7, windup: 0.9, cd: 2.2, flank: 4 },
        lib_apatosaurus: { style: "slam", sense: 90, dmg: 40, kind: "slam", range: 14, windup: 1.4, cd: 3, flank: 2 },
        spider: { style: "leap", sense: 100, dmg: 12, kind: "bite", range: 4.2, windup: 0.7, cd: 1, flank: 16, leap: 16 }
      };
      REASONS = { tirage: 1, tracker: 1, joueur: 1 };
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

  // games/goofy/animals/animals.js
  function ensureLoad(id) {
    if (loading.has(id) || loading.size >= 2 || isLoaded(THREE, id)) return;
    loading.add(id);
    loadLibrary(THREE, [id]).then(() => {
      try {
        const t = makeAnimal(id);
        t.g.position.set(0, -500, 0);
        scene.add(t.g);
        renderer.compile(scene, camera);
        scene.remove(t.g);
        t.glb.dispose();
      } catch (e) {
      }
    }).catch(() => {
    }).then(() => loading.delete(id));
  }
  function makeAnimal(name) {
    const id = LIBRARY[name] ? name : LEGACY_ID[name] || "lib_cow";
    if (!isLoaded(THREE, id)) {
      ensureLoad(id);
      return { g: new THREE.Group(), legs: [], body: { castShadow: false }, glb: null, name: LIBRARY[id].legacy };
    }
    const cr = createCreature(id, { THREE, shadows: false });
    return { g: cr.group, legs: [], body: { castShadow: false }, glb: cr, name: LIBRARY[id].legacy };
  }
  function spawnAnimalHerd() {
    const ang = Math.random() * Math.PI * 2, dist = 55 + Math.random() * 300;
    const x = GS.P.x + Math.cos(ang) * dist, z = GS.P.z + Math.sin(ang) * dist;
    if (Math.abs(roadOffset(x, z)) < 11) return;
    if (GS.CITY.mask(x, z) > 0.05) return;
    const h3 = surfaceAt(x, z);
    if (h3 < -8 || h3 > 60) return;
    if (Math.abs(surfaceAt(x + 3, z) - h3) / 3 > 0.5) return;
    biomeAt(x, z);
    const b = rouletteBiome(Math.random());
    const list2 = SPECIES_BY_BIOME[b];
    const name = list2[Math.floor(Math.random() * list2.length)];
    if (!isLoaded(THREE, name)) {
      ensureLoad(name);
      return;
    }
    const n = Math.min(HERD[name] + (Math.random() < 0.7 ? 1 : 0), MAXA - animals.length);
    for (let i = 0; i < n; i++) {
      const m = makeAnimal(name);
      const roll = Math.random(), tier2 = roll < 0.015 ? 2 : roll < 0.085 ? 1 : 0;
      const sc = (0.9 + Math.random() * 0.2) * (tier2 === 2 ? 1.3 : tier2 === 1 ? 1.12 : 1);
      m.g.scale.setScalar(sc);
      let aura = null;
      if (tier2) {
        const I = m.glb.info, H = I.height;
        aura = new THREE.Mesh(auraGeo, auraMats[tier2]);
        aura.scale.set(I.length * 0.42 + 0.5, H * 0.62, I.length * 0.55 + 0.2);
        aura.position.y = H * 0.5;
        m.g.add(aura);
      }
      scene.add(m.g);
      animals.push({
        tier: tier2,
        aura,
        g: m.g,
        body: m.body,
        name: m.name,
        glb: m.glb,
        legs: m.legs,
        x: x + (Math.random() - 0.5) * 10,
        z: z + (Math.random() - 0.5) * 10,
        y: h3,
        yaw: Math.random() * 6.283,
        tyaw: 0,
        sp: 0,
        state: "idle",
        t: Math.random() * 4,
        phase: Math.random() * 6,
        sc,
        legsOn: true,
        n: 0
      });
    }
  }
  function removeAnimal(i) {
    const a = animals[i];
    a.glb.dispose();
    scene.remove(a.g);
    animals.splice(i, 1);
  }
  function updateAnimals(dt) {
    if (!prefetched) {
      prefetched = true;
      biomeAt(GS.P.x, GS.P.z);
      ensureLoad(SPECIES_BY_BIOME[rouletteBiome(Math.random())][0]);
    }
    animalTimer -= dt;
    if (animalTimer <= 0) {
      animalTimer = 0.42;
      if (animals.length < MAXA) spawnAnimalHerd();
    }
    const pspd = GS.onFoot ? 0 : Math.hypot(GS.P.vx, GS.P.vz);
    for (let i = animals.length - 1; i >= 0; i--) {
      const a = animals[i];
      const dx = a.x - GS.P.x, dz = a.z - GS.P.z, pd = Math.hypot(dx, dz);
      if (pd > 620) {
        removeAnimal(i);
        continue;
      }
      if (a.dead) {
        updateCorpse(a, dt);
        a.glb.update(dt);
        if (a.glb.removable || a.age > 45) removeAnimal(i);
        continue;
      }
      if (pd > 180 && ++a.n & 3) continue;
      {
        const sx = GS.P.x - GS.P.px, sz = GS.P.z - GS.P.pz, l2 = sx * sx + sz * sz;
        const tt = l2 > 1e-6 ? clamp3(((a.x - GS.P.px) * sx + (a.z - GS.P.pz) * sz) / l2, 0, 1) : 0;
        if (GS.P.alt < 3 && pspd > 5 && Math.hypot(GS.P.px + sx * tt - a.x, GS.P.pz + sz * tt - a.z) < 2.4 * Math.max(0.8, a.sc)) {
          killAnimal(a, pspd);
          continue;
        }
      }
      if (pd < 35 && pspd > 4) {
        if (a.state !== "flee") {
          a.state = "flee";
          a.t = 6;
        }
        a.tyaw = Math.atan2(-dx, -dz);
        a.sp = 8 * a.sc;
      } else if (a.state === "flee" && (pd > 90 || a.t <= 0)) {
        a.state = "idle";
        a.sp = 0;
        a.t = 2;
      }
      a.t -= dt;
      if (a.state !== "flee" && a.t <= 0) {
        a.t = 3 + Math.random() * 6;
        if (Math.random() < 0.55) {
          a.state = "walk";
          a.tyaw = Math.random() * 6.283;
          a.sp = 1.1 * a.sc;
        } else {
          a.state = "idle";
          a.sp = 0;
        }
      }
      a.yaw += clamp3(normAngle(a.tyaw - a.yaw), -2.5 * dt, 2.5 * dt);
      if (a.sp > 0) {
        const nx = a.x - Math.sin(a.yaw) * a.sp * dt, nz = a.z - Math.cos(a.yaw) * a.sp * dt;
        const nh = surfaceAt(nx, nz);
        if (nh < -8 || Math.abs(nh - a.y) > 0.6 + a.sp * dt) {
          a.tyaw = Math.random() * 6.283;
          a.t = Math.min(a.t, 1);
          a.sp *= 0.3;
        } else {
          a.x = nx;
          a.z = nz;
        }
      }
      if (pd < 2.8) {
        const nx = dx / (pd || 1), nz = dz / (pd || 1);
        a.x += nx * (2.8 - pd);
        a.z += nz * (2.8 - pd);
      }
      a.y = surfaceAt(a.x, a.z);
      a.glb.setSpeed(a.sp / Math.max(0.5, a.sc));
      a.glb.detailByDistance(pd);
      a.glb.update(dt);
    }
  }
  function killAnimal(a, spd) {
    const m = Math.sqrt(a.glb.info.length * a.glb.info.length * 0.2);
    a.dead = true;
    a.age = 0;
    a.state = "dead";
    a.sp = 0;
    a.bleed = 7;
    a.bt = 0;
    a.kvx = GS.P.vx * 0.8 + (Math.random() - 0.5) * 4;
    a.kvz = GS.P.vz * 0.8 + (Math.random() - 0.5) * 4;
    a.kvy = 6 + Math.random() * 8 + Math.min(spd, 60) * 0.15;
    a.spin = (Math.random() - 0.5) * 12;
    a.spin = 0;
    const dd = Math.hypot(GS.P.vx, GS.P.vz) || 1, wp = { x: a.x, y: a.y + 0.8, z: a.z };
    a.glb.kill({ dir: { x: GS.P.vx / dd, y: 0.3, z: GS.P.vz / dd } });
    if (GS.gore && GS.gore.enabled) GS.gore.kill({ group: { position: { x: a.x, y: a.y, z: a.z } }, info: a.glb.info, blood: a.glb.blood, detach: null }, wp, { x: GS.P.vx / dd, y: 0.3, z: GS.P.vz / dd }, "ram");
    bleed(a.x, a.y + 0.8, a.z, 1.4 * m + 0.6, GS.P.vx, GS.P.vz);
    GS.animalsKilled++;
    if (a.aura) a.aura.visible = false;
    GS.rewardAnimal(a);
    GS.heatAdd(3 + 2 * (a.tier | 0), "b\xEAte");
  }
  function updateCorpse(a, dt) {
    a.age += dt;
    const sh = surfaceAt(a.x, a.z);
    if (a.kvy > 0 || a.y > sh + 0.05) {
      a.kvy -= 25 * dt;
      a.x += a.kvx * dt;
      a.z += a.kvz * dt;
      a.y += a.kvy * dt;
      a.g.rotation.z += a.spin * dt;
      if (a.y <= sh) {
        a.y = sh;
        a.kvy = 0;
        a.g.rotation.z = 0;
        if (a.rain && !a.landed) {
          a.landed = true;
          bleed(a.x, a.y + 0.5, a.z, 1, 0, 0);
        }
      }
    } else {
      a.kvx *= 0.9;
      a.kvz *= 0.9;
      a.x += a.kvx * dt;
      a.z += a.kvz * dt;
      a.y = surfaceAt(a.x, a.z);
      if (a.bleed > 0) {
        a.bleed -= dt;
        a.bt -= dt;
        if (a.bt <= 0) {
          a.bt = 0.15;
          bleed(a.x, a.y + 0.3, a.z, 0.25, 0, 0);
          addSplat(a.x + (Math.random() - 0.5) * 1.6, a.z + (Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 1.6);
        }
      }
    }
  }
  var animals, MAXA, animalTimer, SPECIES_BY_BIOME, HERD, LEGACY_ID, loading, auraGeo, auraMats, prefetched;
  var init_animals2 = __esm({
    "games/goofy/animals/animals.js"() {
      init_shared();
      init_fx2();
      init_player_1();
      init_render_1();
      init_creatures();
      init_world_1();
      init_world_2();
      animals = [];
      MAXA = 14;
      animalTimer = 0.25;
      SPECIES_BY_BIOME = [
        ["lib_wolf", "lib_husky", "lib_fox"],
        ["lib_stag", "lib_deer", "lib_wolf", "lib_fox"],
        ["lib_cow", "lib_bull", "lib_horse", "lib_horse_white", "lib_sheep", "lib_pig", "lib_zebra"],
        ["lib_deer", "lib_stag", "lib_fox", "lib_wolf"],
        ["lib_fox", "lib_wolf"],
        ["lib_horse", "lib_donkey", "lib_alpaca", "lib_zebra", "lib_llama"],
        ["lib_donkey", "lib_alpaca"],
        ["lib_bull", "lib_donkey", "lib_alpaca"],
        ["lib_deer", "lib_fox", "lib_bull"],
        ["lib_deer", "lib_stag", "lib_fox"]
      ];
      HERD = { lib_deer: 3, lib_stag: 2, lib_cow: 3, lib_bull: 2, lib_horse: 3, lib_horse_white: 2, lib_donkey: 2, lib_alpaca: 3, lib_wolf: 2, lib_fox: 2, lib_husky: 2, lib_shiba: 2, lib_sheep: 4, lib_pig: 2, lib_llama: 2, lib_zebra: 3 };
      LEGACY_ID = { cow: "lib_cow", bull: "lib_bull", deer: "lib_deer", stag: "lib_stag", horse: "lib_horse", donkey: "lib_donkey", alpaca: "lib_alpaca", fox: "lib_fox", wolf: "lib_wolf", husky: "lib_husky", shiba: "lib_shiba", sheep: "lib_sheep", pig: "lib_pig", llama: "lib_llama", zebra: "lib_zebra" };
      loading = /* @__PURE__ */ new Set();
      auraGeo = new THREE.SphereGeometry(1, 14, 10);
      auraMats = [
        null,
        new THREE.MeshBasicMaterial({ color: 3718648, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }),
        new THREE.MeshBasicMaterial({ color: 16436245, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending })
      ];
      prefetched = false;
      GS.animalsKilled = save.a | 0;
    }
  });

  // games/goofy/economy/economy-1.js
  function saveSoon() {
    saveDirty = true;
    saveNow();
  }
  function saveNow() {
    if (!saveDirty || GS.wiping) return;
    saveDirty = false;
    Object.assign(save, { money: GS.money, armor: GS.armorOn, engine: GS.engineOn, cannon: GS.cannonOn, lev: GS.levOn, a: GS.animalsKilled, c: GS.carsDestroyed, p: GS.CITY.pedKills(), o: GS.copsKilled });
    host.ctx.save.set("progress", { ...save });
  }
  function setMoney() {
    host.ctx.ui.hud.set("cash", GS.money);
    GS.refreshShop();
  }
  function addMoney(n, label) {
    if (GS.levOn) n *= 2;
    GS.money += n;
    GS.addPoints(n);
    setMoney();
    saveSoon();
    if (n >= 150 && performance.now() / 1e3 - lastNote > 2.5) {
      lastNote = performance.now() / 1e3;
      host.ctx.ui.banknote({ x: innerWidth * 0.9, y: innerHeight * 0.16 }, n);
    }
    if (label) showHint(label + " \xB7 +" + fmtMoney(n) + " $", 1200);
  }
  function rewardAnimal(a) {
    const t = a.tier || 0;
    addMoney((RARITY2[a.name] || 20) * TIER_MUL[t], (NAME_FR[a.name] || "") + TIER_TXT[t]);
  }
  function paintEggs() {
    GS.eggsTxt = eggFound.size + "/" + EGG_N;
  }
  function updateEggs(dt) {
    const ox = Math.round(GS.P.x / 1e3) * 1e3, oz = Math.round(GS.P.z / 1e3) * 1e3;
    for (const e of eggDefs) {
      const m = eggMesh[e.id];
      if (eggFound.has(e.id)) {
        m.visible = false;
        continue;
      }
      const dx = e.x - GS.P.x, dz = e.z - GS.P.z, d2 = dx * dx + dz * dz;
      m.visible = d2 < 220 * 220;
      if (!m.visible) continue;
      m.position.set(e.x - ox, Math.max(surfaceAt(e.x, e.z), WATER) + 1.4 + Math.sin(GS.time * 2 + e.id) * 0.18, e.z - oz);
      m.rotation.y = GS.time * 1.6 + e.id;
      if (d2 < 4.5 * 4.5) {
        eggFound.add(e.id);
        save.eggs = Array.from(eggFound);
        GS.saveSoon();
        paintEggs();
        GS.addMoney(e.reward, "\u0152uf de P\xE2ques " + eggFound.size + "/" + EGG_N);
        m.visible = false;
      }
    }
  }
  var CAR_REW, RARITY2, NAME_FR, TIER_TXT, TIER_MUL, saveDirty, fmtMoney, lastNote, EGG_N, eggGeo, eggMat, eggDefs, eggFound, eggMesh;
  var init_economy_1 = __esm({
    "games/goofy/economy/economy-1.js"() {
      init_shared();
      init_config();
      init_player_1();
      init_render_1();
      init_world_1();
      init_world_4();
      GS.money = Number.isFinite(save.money) ? Math.max(0, Math.floor(save.money)) : 100;
      CAR_REW = { hatch: 30, taxi: 40, sport: 70, pickup: 45, van: 60, ambulance: 90, bus: 130, truck: 100 };
      GS.CAR_REW = CAR_REW;
      RARITY2 = { rabbit: 5, sheep: 10, cow: 10, deer: 15, horse: 20, boar: 20, fox: 25, wolf: 30, zebra: 40, camel: 45, bison: 55, bear: 80, panther: 100 };
      NAME_FR = { rabbit: "Lapin", sheep: "Mouton", cow: "Vache", deer: "Cerf", horse: "Cheval", boar: "Sanglier", fox: "Renard", wolf: "Loup", zebra: "Z\xE8bre", camel: "Chameau", bison: "Bison", bear: "Ours polaire", panther: "Panth\xE8re" };
      TIER_TXT = ["", " \xB7 rare \xD73", " \xB7 l\xE9gendaire \xD710"];
      TIER_MUL = [1, 3, 10];
      saveDirty = false;
      GS.wiping = false;
      GS.saveSoon = saveSoon;
      fmtMoney = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\xA0");
      GS.fmtMoney = fmtMoney;
      GS.setMoney = setMoney;
      lastNote = -9;
      GS.addMoney = addMoney;
      GS.rewardAnimal = rewardAnimal;
      EGG_N = 18;
      eggGeo = new THREE.OctahedronGeometry(0.42, 0);
      eggMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(15246352).convertSRGBToLinear ? new THREE.Color(15246352).convertSRGBToLinear() : 15246352 });
      eggDefs = [];
      for (let i = 0; i < EGG_N; i++) {
        const dir = i % 2 ? 1 : -1, n = (i >> 1) + 1;
        const z = dir * (500 + n * 1250 + i * 137 % 400);
        const side = (i % 4 < 2 ? 1 : -1) * (18 + i * 29 % 46);
        eggDefs.push({ id: i, x: (typeof roadX === "function" ? roadX(z, 0) : 0) + side, z, reward: 200 + i * 150 });
      }
      if (!Array.isArray(save.eggs)) save.eggs = [];
      eggFound = new Set(save.eggs);
      eggMesh = [];
      for (const e of eggDefs) {
        const m = new THREE.Mesh(eggGeo, eggMat);
        m.visible = false;
        scene.add(m);
        eggMesh.push(m);
      }
      paintEggs();
    }
  });

  // games/goofy/bosses/bosses.js
  function labelSprite(text, color2) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const g = c.getContext("2d"), tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    sp.scale.set(8, 1.5, 1);
    sp.renderOrder = 20;
    sp.userData.set = (t) => {
      sp.userData.text = t;
      g.clearRect(0, 0, 512, 96);
      g.font = '40px "RW Pixel", monospace';
      g.textAlign = "center";
      g.lineWidth = 8;
      g.strokeStyle = "rgba(0,0,0,.85)";
      g.strokeText(t, 256, 66);
      g.fillStyle = color2;
      g.fillText(t, 256, 66);
      tex.needsUpdate = true;
    };
    sp.userData.set(text);
    if (document.fonts && document.fonts.load) document.fonts.load('40px "RW Pixel"').then(() => sp.userData.set(sp.userData.text));
    return sp;
  }
  function makeBoss() {
    const g = new THREE.Group(), legs = [], arms = [];
    const red = lamC(8330525), dred = lamC(4524554), bone = lamC(15067115), blk = lamC(328965);
    const glow2 = new THREE.MeshBasicMaterial({ color: 16436245 });
    mbox(g, 3.2, 3.2, 2.2, red, 0, 3.6, 0);
    mbox(g, 3.4, 0.5, 2.4, dred, 0, 2.2, 0);
    mbox(g, 2.1, 1.7, 1.7, red, 0, 6, -0.2);
    mbox(g, 0.5, 0.35, 0.2, glow2, -0.55, 6.3, -1.1);
    mbox(g, 0.5, 0.35, 0.2, glow2, 0.55, 6.3, -1.1);
    mbox(g, 1.3, 0.3, 0.2, blk, 0, 5.55, -1.1);
    for (let k = -2; k <= 2; k++) mbox(g, 0.14, 0.3, 0.22, bone, k * 0.26, 5.55, -1.15);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 8), bone);
      horn.position.set(sx * 0.9, 7.4, -0.2);
      horn.rotation.z = -sx * 0.35;
      g.add(horn);
      const arm = new THREE.Group();
      arm.position.set(sx * 2.1, 4.9, 0);
      arm.userData.s = sx;
      mbox(arm, 0.9, 3, 0.9, red, 0, -1.4, 0);
      mbox(arm, 1.3, 1.3, 1.3, dred, 0, -3.1, 0);
      g.add(arm);
      arms.push(arm);
      const leg = new THREE.Group();
      leg.position.set(sx * 0.9, 2.2, 0);
      leg.userData.s = sx;
      mbox(leg, 1.1, 2.4, 1.2, dred, 0, -1.1, 0);
      g.add(leg);
      legs.push(leg);
    }
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1, 6), blk);
      sp.rotation.x = Math.PI / 2;
      sp.position.set((i % 2 ? 0.6 : -0.6) * (i === 4 ? 0 : 1), 3 + i * 0.6, 1.5);
      g.add(sp);
    }
    mergeByMaterial(g);
    g.scale.setScalar(1.5);
    const label = labelSprite("BOSS", "#f87171");
    label.position.set(0, 9.6, 0);
    g.add(label);
    return { g, legs, arms, label };
  }
  function makeGabriel() {
    const g = new THREE.Group(), legs = [], arms = [];
    const skin = lamC(15843965), shirt = lamC(2282478), jean = lamC(1981066), hair = lamC(3877402), white = lamC(16777215), blk = lamC(328965);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(sx * 0.22, 0.9, 0);
      leg.userData.s = sx;
      mbox(leg, 0.3, 0.9, 0.32, jean, 0, -0.45, 0);
      mbox(leg, 0.34, 0.14, 0.5, white, 0, -0.85, -0.08);
      g.add(leg);
      legs.push(leg);
      const arm = new THREE.Group();
      arm.position.set(sx * 0.6, 1.8, 0);
      arm.rotation.z = sx * 2.5;
      arm.userData.s = 0;
      mbox(arm, 0.22, 0.8, 0.22, skin, 0, -0.4, 0);
      g.add(arm);
      arms.push(arm);
    }
    mbox(g, 0.9, 1, 0.5, shirt, 0, 1.4, 0);
    const headG = new THREE.Group();
    headG.userData.keep = true;
    g.add(headG);
    mbox(headG, 0.7, 0.7, 0.7, skin, 0, 2.25, 0);
    mbox(headG, 0.76, 0.18, 0.76, hair, 0, 2.65, 0.02);
    mbox(headG, 0.62, 0.14, 0.05, blk, 0, 2.3, -0.36);
    mbox(headG, 0.36, 0.08, 0.05, white, 0, 2.1, -0.36);
    mergeByMaterial(headG);
    const face = new THREE.Sprite(new THREE.SpriteMaterial({ map: GS.gabTex, transparent: true, alphaTest: 0.04 }));
    face.userData.keep = true;
    GS.gabFaces.push(face);
    g.add(face);
    face.userData.head = headG;
    GS.fitGabFace(face, headG);
    mergeByMaterial(g);
    g.scale.setScalar(1.6);
    const label = labelSprite("GABRIEL VATAL", "#22d3ee");
    label.position.set(0, 3.6, 0);
    g.add(label);
    return { g, legs, arms, label };
  }
  function spawnPos(dmin, dmax, spread) {
    const fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), rx = Math.cos(GS.P.yaw), rz = -Math.sin(GS.P.yaw);
    const d = dmin + Math.random() * (dmax - dmin), s = (Math.random() - 0.5) * spread;
    return { x: GS.P.x + fx2 * d + rx * s, z: GS.P.z + fz * d + rz * s };
  }
  function pushEnt(kind, m, dmin, dmax, spread, props) {
    const p = spawnPos(dmin, dmax, spread);
    const E = Object.assign({ kind, g: m.g, legs: m.legs, arms: m.arms, label: m.label, x: p.x, z: p.z, y: Math.max(surfaceAt(p.x, p.z), WATER), yaw: 0, tyaw: 0, t: 0, hitCd: 0, ph: Math.random() * 6, hop: 0 }, props);
    E.maxhp = E.hp = Math.ceil(E.hp * (GS.diff || 1));
    E.spd *= GS.speedK || 1;
    E.reward = Math.round(E.reward * (GS.rewardK || 1));
    scene.add(m.g);
    ents.push(E);
    return E;
  }
  function pushCreature(kind, cr, x, z, yaw, props) {
    if (kind === "wildmon") {
      const type = cr.id, name = cr.name, variant = cr.variant;
      cr.dispose();
      const m = threats.add(type, { x, z, yaw, variant, reason: "tracker", hpMul: GS.diff || 1 });
      return m ? adopt2(m, "wildmon", name) : null;
    }
    const E = Object.assign({ kind, g: cr.group, cr, legs: [], arms: [], label: null, x, z, y: Math.max(surfaceAt(x, z), WATER), yaw, tyaw: yaw, t: Math.random() * 2, hitCd: 0, ph: Math.random() * 6, hop: 0 }, props);
    if (kind === "wildmon") {
      E.maxhp = E.hp = Math.ceil(E.hp * (GS.diff || 1));
      E.spd *= GS.speedK || 1;
      E.reward = Math.round(E.reward * (GS.rewardK || 1));
    }
    scene.add(cr.group);
    ents.push(E);
    return E;
  }
  function currentBiome() {
    const P2 = GS.P;
    if (GS.CITY.mask(P2.x, P2.z) > 0.5) return "city";
    if (surfaceAt(P2.x, P2.z) > 85) return "mountain";
    return BIOME_MAP[GS.curBiome] || null;
  }
  function adopt2(m, kind, name) {
    const cr = m.cr, base = LEGACY[kind], hp = Math.ceil(base.hp * (GS.diff || 1));
    const E = {
      kind,
      g: new THREE.Object3D(),
      cr,
      th: m,
      legs: [],
      arms: [],
      label: null,
      x: m.x,
      z: m.z,
      y: cr.group.position.y,
      yaw: m.h,
      tyaw: m.h,
      t: 0,
      hitCd: 0,
      ph: 0,
      hop: 0,
      r: Math.max(2, cr.info.radius * 1.1),
      spd: 0,
      hp,
      maxhp: hp,
      dmgUnit: cr.maxHp / hp,
      reward: Math.round(base.reward * (GS.rewardK || 1)),
      name
    };
    if (kind !== "wildmon") {
      E.label = labelSprite("", kind === "boss" ? "#f87171" : "#c4a3ff");
      E.label.position.set(0, cr.info.height + 1.6, 0);
      cr.group.add(E.label);
      setLabel(E);
    }
    const prev = cr.onDamage;
    cr.onDamage = (a, info) => {
      if (prev) prev(a, info);
      E.hp = Math.max(0, Math.ceil(cr.hp / E.dmgUnit));
      if (E.label) setLabel(E);
    };
    ents.push(E);
    return E;
  }
  function spawnThreat(type, kind, name, dmin, dmax, spread, hpMul, scaleMul) {
    if (crowded()) return null;
    const p = spawnPos(dmin, dmax, spread), m = threats.addBoss(type, { x: p.x, z: p.z, hpMul: (GS.diff || 1) * hpMul, scaleMul, boss: true });
    return m ? adopt2(m, kind, name) : null;
  }
  function spawnBoss() {
    spawnThreat(MONSTER_OF[currentBiome()] || "wendigo", "boss", "Boss", 90, 130, 60, 2.2, 1.35);
  }
  function spawnSpider() {
    spawnThreat("spider", "spider", "Araign\xE9e g\xE9ante", 80, 120, 60, 1, 1);
  }
  function updateCreatures(dt) {
    const ox = Math.round(GS.P.x / 1e3) * 1e3, oz = Math.round(GS.P.z / 1e3) * 1e3;
    croot.position.set(-ox, 0, -oz);
    if (GS.webT > 0) {
      GS.webT -= dt;
      const k = Math.min(1, dt * 3) * (1 - GS.webK);
      GS.P.vx -= GS.P.vx * k;
      GS.P.vz -= GS.P.vz * k;
    }
    const foot = GS.onFoot;
    tgt.x = GS.P.x;
    tgt.y = GS.P.y;
    tgt.z = GS.P.z;
    tgt.vx = foot ? 0 : GS.P.vx;
    tgt.vz = foot ? 0 : GS.P.vz;
    tgt.speed = foot ? 0 : Math.hypot(GS.P.vx, GS.P.vz);
    tgt.radius = foot ? 0.6 : 2.4;
    if (!GS.gameOver) threats.update(dt, tgt, { difficulty: ((GS.level || 1) - 1) / 6 });
    gore.update(dt);
  }
  function spawnGabriel() {
    if (crowded()) return;
    pushEnt("gab", makeGabriel(), 70, 110, 50, { hp: 3, maxhp: 3, r: 1.9, spd: 16, reward: 400, name: "Gabriel Vatal" });
  }
  function killEnt(E, i) {
    GS.createExplosion(E.x, E.y + 1.5, E.z, E.kind === "boss" || E.kind === "spider" ? 1.8 : 1.1, E.kind !== "boss");
    bleed(E.x, E.y + 1.5, E.z, E.kind === "boss" ? 2.5 : 0.8, 0, 0);
    scene.remove(E.g);
    ents.splice(i, 1);
    if (E.cr) E.cr.dispose();
    if (E.kind === "wildani") GS.animalsKilled = (GS.animalsKilled || 0) + 1;
    else save.mk = (save.mk || 0) + 1;
    GS.addMoney(E.reward, E.name);
  }
  function hurtEnt(E, i, dmg) {
    if (E.th) {
      const cr = E.cr, dx = E.x - GS.P.x, dz = E.z - GS.P.z, l = Math.hypot(dx, dz) || 1, z = cr.zones.find((q) => q.n === "body") || cr.zones[0];
      combat.hit(cr, dmg * E.dmgUnit, { kind: "bullet", zone: z, point: { x: E.x, y: E.y + cr.info.height * 0.5, z: E.z }, dir: { x: dx / l, y: 0.2, z: dz / l }, from: { x: GS.P.x, y: GS.P.y, z: GS.P.z } });
      return cr.dead;
    }
    E.hp -= dmg;
    if (E.kind === "boss") E.label.userData.set("BOSS " + Math.max(0, E.hp) + "/" + E.maxhp);
    if (E.kind === "spider") E.label.userData.set("ARAIGN\xC9E " + Math.max(0, E.hp) + "/" + E.maxhp);
    if (E.hp <= 0) {
      killEnt(E, i);
      return true;
    }
    return false;
  }
  function updateEnts(dt) {
    updateCreatures(dt);
    const pspd = GS.onFoot ? 0 : Math.hypot(GS.P.vx, GS.P.vz);
    for (let i = ents.length - 1; i >= 0; i--) {
      const E = ents[i];
      const dx = GS.P.x - E.x, dz = GS.P.z - E.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d > 800 || E.kind === "wildani" && d > 300) {
        scene.remove(E.g);
        if (E.cr) E.cr.dispose();
        ents.splice(i, 1);
        continue;
      }
      E.t -= dt;
      E.hitCd -= dt;
      E.ph += dt;
      if (E.th) {
        if (E.th.removed || E.cr.dead) {
          ents.splice(i, 1);
          continue;
        }
        E.x = E.th.x;
        E.z = E.th.z;
        E.y = E.cr.group.position.y;
        E.yaw = E.th.h;
        const rr2 = E.r + 1.8;
        if (GS.P.alt < 5 && d < rr2) {
          const ux = dx / d, uz = dz / d;
          GS.P.x += ux * (rr2 - d) * 0.5;
          GS.P.z += uz * (rr2 - d) * 0.5;
          E.th.x -= ux * (rr2 - d) * 0.5;
          E.th.z -= uz * (rr2 - d) * 0.5;
          if (pspd > 7 && E.hitCd <= 0) {
            E.hitCd = 0.45;
            const k = E.kind === "boss" || E.kind === "spider" ? 16 : 7;
            GS.P.vx = GS.P.vx * 0.3 + ux * k;
            GS.P.vz = GS.P.vz * 0.3 + uz * k;
          } else if (pspd <= 7) {
            GS.P.vx += ux * 30 * dt;
            GS.P.vz += uz * 30 * dt;
          }
        }
        continue;
      }
      let spd;
      if (E.kind === "wildmon") {
        E.tyaw = Math.atan2(-dx, -dz);
        spd = d > 160 ? E.spd * 0.4 : E.spd * (d > 6 ? 1 : 0.2);
      } else if (E.kind === "wildani") {
        if (d < 26) {
          E.tyaw = Math.atan2(dx, dz);
          spd = E.spd * 0.6;
        } else {
          if (E.t <= 0) {
            E.t = 2 + Math.random() * 4;
            E.tyaw = Math.random() * 6.283;
            E.walk = Math.random() < 0.6;
          }
          spd = E.walk ? E.spd * 0.18 : 0;
        }
      } else if (E.kind === "boss" || E.kind === "gab" || E.kind === "spider") {
        E.tyaw = Math.atan2(-dx, -dz);
        spd = E.spd * (d > 6 ? 1 : 0.2);
      } else {
        if (E.t <= 0) {
          E.t = 0.8 + Math.random() * 1.8;
          E.tyaw = Math.random() < 0.25 ? Math.atan2(-dx, -dz) : Math.random() * 6.283;
          E.spd = 6 + Math.random() * 16;
        }
        spd = E.spd;
      }
      E.yaw += clamp3(normAngle(E.tyaw - E.yaw), -4 * dt, 4 * dt);
      const nx_ = E.x - Math.sin(E.yaw) * spd * dt, nz_ = E.z - Math.cos(E.yaw) * spd * dt;
      if (surfaceAt(nx_, nz_) > WATER + 1) {
        E.x = nx_;
        E.z = nz_;
      } else {
        E.tyaw = Math.random() * 6.283;
        E.t = 0;
      }
      E.y = Math.max(surfaceAt(E.x, E.z), WATER);
      if (E.cr) {
        E.cr.play(spd > E.spd * 0.6 ? "run" : spd > 0.5 ? "walk" : "idle");
        E.cr.update(dt);
      }
      if (E.kind !== "wildani" && !GS.gameOver) {
        E.atk = Math.max(0, (E.atk || 0) - dt);
        if (d < E.r + 2.4 && E.atk <= 0) {
          E.atk = 1.1;
          const dmg = ({ boss: 14, spider: 10, gab: 6, wildmon: 6 }[E.kind] || 5) * (1 + 0.06 * (GS.level - 1));
          if (GS.hurtPlayer(dmg, "monster")) GS.hurtFlash = Math.min(1, (GS.hurtFlash || 0) + 0.4);
        }
      }
      const sw = Math.sin(E.ph * (E.kind === "boss" ? 5 : E.kind === "spider" ? 9 : 12));
      for (const l of E.legs) l.rotation.x = sw * 0.6 * (l.userData.s || 1);
      if (E.kind === "boss") for (const a of E.arms) a.rotation.x = -sw * 0.5 * a.userData.s;
      E.hop = E.cr ? 0 : E.kind === "boss" ? 0 : E.kind === "spider" ? Math.abs(Math.sin(E.ph * 2.2)) * 2.2 : Math.abs(Math.sin(E.ph * 6)) * 0.8;
      const rr = E.r + 1.8;
      if (GS.P.alt < 5 && d < rr) {
        const ux = dx / d, uz = dz / d;
        GS.P.x += ux * (rr - d) * 0.5;
        GS.P.z += uz * (rr - d) * 0.5;
        E.x -= ux * (rr - d) * 0.5;
        E.z -= uz * (rr - d) * 0.5;
        if (pspd > 7 && E.hitCd <= 0) {
          E.hitCd = 0.45;
          GS.createExplosion(E.x + ux * E.r, E.y + 1.5, E.z + uz * E.r, 0.8, true);
          const k = E.kind === "boss" || E.kind === "spider" ? 16 : 7;
          GS.P.vx = GS.P.vx * 0.3 + ux * k;
          GS.P.vz = GS.P.vz * 0.3 + uz * k;
          hurtEnt(E, i, Math.max(1, Math.round(pspd / 22)));
        } else if (pspd <= 7) {
          GS.P.vx += ux * 30 * dt;
          GS.P.vz += uz * 30 * dt;
        }
      }
    }
  }
  function blastAt(x, z, r) {
    GS.CITY.blast(x, z, r);
    GS.copsBlast(x, z, r);
    for (let i = traffic.length - 1; i >= 0; i--) {
      const T2 = traffic[i];
      if (Math.hypot(T2.x - x, T2.z - z) < r) destroyTraffic(T2, i, 1, true);
    }
    for (const a of animals) if (!a.dead && Math.hypot(a.x - x, a.z - z) < r) killAnimal(a, 30);
    for (let i = ents.length - 1; i >= 0; i--) {
      const E = ents[i];
      if (Math.hypot(E.x - x, E.z - z) < r + E.r * 0.6) hurtEnt(E, i, 1);
    }
  }
  function updateBlasts(dt) {
    for (let i = blastQ.length - 1; i >= 0; i--) {
      const b = blastQ[i];
      b.t -= dt;
      if (b.t > 0) continue;
      blastQ.splice(i, 1);
      if (b.kind === "meteor") {
        const m = new THREE.Mesh(meteorGeo, meteorMat);
        scene.add(m);
        meteors.push({ m, x: b.x - 40, z: b.z - 30, y: surfaceAt(b.x, b.z) + 170, vx: 40, vz: 30, vy: -120, tx: b.x, tz: b.z });
      } else {
        GS.createExplosion(b.x, surfaceAt(b.x, b.z), b.z, 1.3, true);
        blastAt(b.x, b.z, 14);
      }
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const q = meteors[i];
      q.x += q.vx * dt;
      q.z += q.vz * dt;
      q.y += q.vy * dt;
      puff(q.x, q.y, q.z);
      const sh = surfaceAt(q.x, q.z);
      if (q.y <= sh + 1) {
        GS.createExplosion(q.x, sh, q.z, 1.5, true);
        blastAt(q.x, q.z, 22);
        scene.remove(q.m);
        meteors.splice(i, 1);
      }
    }
  }
  function spawnBlasts() {
    for (let i = 0; i < 22; i++) {
      let x, z, n = 0;
      do {
        x = GS.P.x + (Math.random() - 0.5) * 200;
        z = GS.P.z + (Math.random() - 0.5) * 200;
        n++;
      } while (Math.hypot(x - GS.P.x, z - GS.P.z) < 16 && n < 8);
      blastQ.push({ t: i * 0.09, x, z });
    }
  }
  function spawnMeteors() {
    for (let i = 0; i < 14; i++) {
      const p = spawnPos(10, 140, 160);
      blastQ.push({ t: i * 0.18, kind: "meteor", x: p.x, z: p.z });
    }
  }
  function spawnChaos() {
    spawnBoss();
    spawnGabriel();
    spawnBlasts();
    spawnMeteors();
  }
  function separateEnts() {
    for (let i = 0; i < ents.length; i++) {
      const A = ents[i];
      if (A.dead || A.cr && A.cr.dead) continue;
      for (let j = i + 1; j < ents.length; j++) {
        const B2 = ents[j];
        if (B2.dead || B2.cr && B2.cr.dead) continue;
        const dx = B2.x - A.x, dz = B2.z - A.z, min = (A.r + B2.r) * 0.9, d2 = dx * dx + dz * dz;
        if (d2 >= min * min || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), push = Math.min(SEP_MAX, (min - d) * 0.5), nx = dx / d, nz = dz / d;
        const wA = B2.r / (A.r + B2.r), wB = A.r / (A.r + B2.r);
        const mv = (E, k) => {
          const mx = nx * push * 2 * k, mz = nz * push * 2 * k;
          E.x += mx;
          E.z += mz;
          if (E.th) {
            E.th.x += mx;
            E.th.z += mz;
          }
        };
        mv(A, -wA);
        mv(B2, wB);
      }
    }
  }
  var ents, meteors, blastQ, maxEnts, monsters, crowded, tierQ, ground, croot, gore, combat, LEGACY, BIOME_MAP, MONSTER_OF, threats, setLabel, tgt, meteorMat, meteorGeo, SEP_MAX;
  var init_bosses = __esm({
    "games/goofy/bosses/bosses.js"() {
      init_shared();
      init_player_1();
      init_animals2();
      init_fx2();
      init_render_1();
      init_tools();
      init_traffic2();
      init_world_1();
      init_creatures();
      ents = [];
      meteors = [];
      blastQ = [];
      maxEnts = () => {
        const v = host.ctx.perf.tier ? host.ctx.perf.tier.maxCars : 14;
        return v <= 6 ? 5 : v <= 14 ? 7 : 9;
      };
      monsters = () => ents.reduce((n, e) => n + (e.kind === "wildani" ? 0 : 1), 0);
      crowded = () => {
        if (monsters() < maxEnts()) return false;
        host.ctx.ui.toast("Assez de monstres comme \xE7a !", { kind: "bad", duration: 1400 });
        return true;
      };
      tierQ = () => {
        const v = host.ctx.perf.tier ? host.ctx.perf.tier.maxCars : 14;
        return v <= 6 ? 0.4 : v <= 14 ? 0.7 : 1;
      };
      ground = (x, z) => Math.max(surfaceAt(x, z), WATER);
      croot = new THREE.Group();
      croot.name = "creatures";
      scene.add(croot);
      gore = createGore({ game: "goofy", THREE, parent: croot, style: "lowpoly", quality: tierQ(), groundAt: ground });
      combat = createCombat({ gore });
      LEGACY = { wildmon: { hp: 3, reward: 120 }, boss: { hp: 14, reward: 800 }, spider: { hp: 22, reward: 1500 } };
      BIOME_MAP = ["taiga", "taiga", "plains", "birch", null, "plains", "desert", "desert", "plains", "birch"];
      MONSTER_OF = { taiga: "wendigo", birch: "cursed_birch", desert: "sand_colossus", plains: "mutant_cow", mountain: "rock_troll", city: "rat_king" };
      GS.webT = 0;
      GS.webK = 1;
      threats = createThreats({
        THREE,
        style: "lowpoly",
        parent: croot,
        groundAt: ground,
        accept: (x, z) => surfaceAt(x, z) > WATER + 0.3,
        combat,
        maxActive: 9,
        ramDamage: 0.1,
        damageScale: 0.7,
        // en chasse ils marchent sur la route ; seule l'eau les arrête
        onHitPlayer(ev) {
          if (GS.gameOver) return;
          GS.hurtPlayer(ev.damage, "monster");
          if (ev.knock && !GS.onFoot) {
            const l = Math.hypot(ev.dir.x, ev.dir.z) || 1;
            GS.P.vx += ev.dir.x / l * ev.knock * 2.2;
            GS.P.vz += ev.dir.z / l * ev.knock * 2.2;
          }
        },
        onEffect(ev) {
          if (ev.kind === "web") {
            GS.webT = ev.duration;
            GS.webK = ev.factor;
            host.ctx.ui.toast("Toile d\u2019araign\xE9e !", { kind: "bad", duration: 1200 });
          }
        },
        onKill(m) {
          const i = ents.findIndex((e) => e.th === m);
          if (i >= 0) {
            const E = ents[i];
            ents.splice(i, 1);
            save.mk = (save.mk || 0) + 1;
            GS.addMoney(E.reward, E.name);
          }
        }
      });
      setLabel = (E) => E.label.userData.set((E.kind === "boss" ? "BOSS " : "ARAIGN\xC9E ") + E.hp + "/" + E.maxhp);
      tgt = { x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0, radius: 2.4 };
      GS.creatureTargets = () => threats.targets();
      GS.combat = combat;
      GS.gore = gore;
      GS.threats = threats;
      GS.spawnSpider = spawnSpider;
      GS.spawnWild = () => {
      };
      meteorMat = new THREE.MeshBasicMaterial({ color: 16486972 });
      meteorGeo = new THREE.SphereGeometry(1.4, 10, 8);
      SEP_MAX = 0.45;
    }
  });

  // games/goofy/economy/economy-2.js
  function shopPrice(c) {
    if (c >= 1e6) return c / 1e6 + " M$";
    if (c >= 1e4) return c / 1e3 + " k$";
    return GS.fmtMoney(c) + " $";
  }
  function refreshShop() {
    GS.shopDirty = false;
    for (let i = 0; i < SHOP.length; i++) {
      const it = SHOP[i], own = it.own ? it.own() : false, c = costOf(it);
      let txt, cls;
      if (own) {
        txt = "\u2713";
        cls = "own";
      } else if (it.gate && it.gate()) {
        txt = "5 h";
        cls = "no";
      } else if (it.pay) {
        txt = c > 0 ? shopPrice(c) : "\u2014";
        cls = c > 0 && GS.money >= GS.REPAIR_SHOP ? "ok" : "no";
      } else {
        txt = shopPrice(c);
        cls = GS.money >= c ? "ok" : "no";
      }
      if (shopCls[i] !== cls) {
        shopCls[i] = cls;
        const r = shopRows[i];
        r.classList.toggle("ok", cls === "ok");
        r.classList.toggle("no", cls === "no");
        r.classList.toggle("own", cls === "own");
      }
      if (shopTxt[i] !== txt) {
        shopTxt[i] = txt;
        shopPEl[i].textContent = txt;
      }
    }
  }
  function shopMsg(t, bad) {
    host.ctx.ui.toast(t, { kind: bad ? "bad" : "good", duration: 1500 });
  }
  function flashRow(i, cls) {
    const r = shopRows[i];
    r.classList.remove("hit", "deny");
    void r.offsetWidth;
    r.classList.add(cls);
  }
  function buyShop(i) {
    const s = SHOP[i];
    if (!s || !GS.started || GS.gameOver) return;
    if (s.pay) {
      flashRow(i, s.pay() ? "hit" : "deny");
      GS.saveSoon();
      return;
    }
    if (s.own && s.own()) {
      shopMsg("D\xE9j\xE0 install\xE9", false);
      flashRow(i, "deny");
      return;
    }
    if (s.gate) {
      const g = s.gate();
      if (g) {
        shopMsg(s.n + " : " + g, true);
        flashRow(i, "deny");
        return;
      }
    }
    const c = costOf(s);
    if (GS.money < c) {
      shopMsg("Il manque " + GS.fmtMoney(c - GS.money) + " $", true);
      flashRow(i, "deny");
      return;
    }
    GS.money -= c;
    GS.setMoney();
    s.fn();
    shopMsg(s.n, false);
    flashRow(i, "hit");
    GS.saveSoon();
  }
  function context() {
    return {
      anchor: { x: GS.P.x, z: GS.P.z },
      heading: GS.P.yaw,
      groundAt: ground2,
      accept: okSpot,
      style: "lowpoly",
      daylight: GS.daylight,
      speed: Math.hypot(GS.P.vx, GS.P.vz),
      money: GS.money,
      difficulty: (GS.level - 1) / 6,
      dinos: true
      // le monstre du biome est un dinosaure de la bibliothèque (même règle de tirage)
    };
  }
  function spawnAnimals(biome) {
    const room = MAX_ANI[tier()] - animalCount();
    if (room <= 0) return;
    const plan = planSpawn(biome, Object.assign(context(), { threat: "none", animals: true, maxAnimals: room, density: [0.3, 0.5, 0.7][tier()] }));
    for (const a of plan.animals) {
      const cr = createCreature(a.type, { style: "lowpoly", variant: a.variant });
      cr.play(a.anim || "idle");
      pushCreature("wildani", cr, a.x, a.z, a.yaw, { hp: 1, maxhp: 1, r: Math.max(1.8, cr.info.radius * 1.5), spd: Math.min(cr.info.runSpeed || 8, 6), reward: 20 + 5 * GS.level, name: cr.name });
    }
  }
  function spawnMonsters(plan) {
    const th = plan.threat;
    if (!th || th.role !== "monster") return;
    if (th.type.indexOf("lib_") === 0 && !isLoaded(THREE, th.type)) {
      loadLibrary(THREE, [th.type]).then(() => spawnMonsters(plan)).catch(() => {
      });
      return;
    }
    const extra = Math.min(3, Math.floor((GS.level - 1) / 2));
    let first = null;
    for (let k = 0; k <= extra; k++) {
      const x = th.x + (Math.random() - 0.5) * 14 * (k ? 1 : 0), z = th.z + (Math.random() - 0.5) * 14 * (k ? 1 : 0);
      const cr = createCreature(th.type, { style: "lowpoly", variant: th.variant });
      cr.play("walk");
      const E = pushCreature("wildmon", cr, x, z, th.yaw, { hp: (DINO_STATS[th.type] || { hp: 3 }).hp, maxhp: (DINO_STATS[th.type] || { hp: 3 }).hp, r: Math.max(2, cr.info.radius * 1.1), spd: (DINO_STATS[th.type] || { spd: 11 }).spd, reward: DINO_STATS[th.type] ? 120 + 30 * DINO_STATS[th.type].hp : 120, name: cr.name });
      if (!first) first = E;
    }
    host.ctx.ui.toast((first ? first.name : "Un monstre") + (extra ? " et " + extra + " de ses amis" : "") + " arrive !", { kind: "bad", duration: 2600 });
  }
  var SHOP, costOf, shopRows, shopPEl, shopCls, shopTxt, MAP, biomeId, tracker, tier, MAX_ANI, animalCount, okSpot, ground2, DINO_STATS;
  var init_economy_2 = __esm({
    "games/goofy/economy/economy-2.js"() {
      init_shared();
      init_bosses();
      init_player_1();
      init_creatures();
      init_world_1();
      SHOP = [
        { n: "R\xE9parer", cost: () => GS.repairCost(), pay: (...a) => GS.buyRepair(...a) },
        { n: "Gabriel Vatal", cost: 300, fn: spawnGabriel },
        { n: "Pluie de m\xE9t\xE9ores", cost: 400, fn: spawnMeteors },
        { n: "Boss", cost: 500, fn: spawnBoss },
        { n: "Chaos total", cost: 600, fn: spawnChaos },
        { n: "Blindage", cost: 3e3, fn: () => GS.buyArmor(), own: () => GS.armorOn },
        { n: "Moteur renforc\xE9", cost: 25e3, fn: () => GS.buyEngine(), own: () => GS.engineOn },
        { n: "Canon automatique", cost: 1e5, fn: () => GS.buyCannon(), own: () => GS.cannonOn },
        { n: "Bolide X", cost: 1e6, gate: () => GS.bolideGate(), fn: () => GS.buyBolide(), own: () => GS.levOn },
        { n: "Araign\xE9e g\xE9ante", cost: 800, fn: () => GS.spawnSpider() }
      ];
      costOf = (it) => typeof it.cost === "function" ? it.cost() : it.cost;
      shopRows = [];
      shopPEl = [];
      shopCls = [];
      shopTxt = [];
      {
        const box2 = $("shop");
        SHOP.forEach((it, i) => {
          const li = document.createElement("li");
          li.innerHTML = "<kbd>" + (i + 1) % 10 + '</kbd><span class="p"></span><span class="n">' + it.n + "</span>";
          box2.appendChild(li);
          shopRows.push(li);
          shopPEl.push(li.children[1]);
        });
      }
      GS.refreshShop = refreshShop;
      GS.buyShop = buyShop;
      setBiomeAlias("forest", "birch");
      setBiomeAlias("savanna", "plains");
      setBiomeAlias("snow", "taiga");
      setBiomeAlias("swamp", "plains");
      setBiomeAlias("badlands", "desert");
      MAP = ["taiga", "taiga", "plains", "birch", null, "plains", "desert", "desert", "plains", "birch"];
      biomeId = () => {
        const P2 = GS.P;
        if (GS.CITY.mask(P2.x, P2.z) > 0.5) return "city";
        if (surfaceAt(P2.x, P2.z) > 85) return "mountain";
        return MAP[GS.curBiome] || null;
      };
      tracker = createBiomeTracker({ cooldown: 45, delay: [3, 10] });
      tier = () => host.ctx.perf.tier && host.ctx.perf.tier.maxCars <= 6 ? 0 : host.ctx.perf.tier && host.ctx.perf.tier.maxCars <= 14 ? 1 : 2;
      MAX_ANI = [3, 6, 8];
      animalCount = () => ents.reduce((n, e) => n + (e.kind === "wildani" ? 1 : 0), 0);
      okSpot = (x, z) => surfaceAt(x, z) > WATER + 1 && Math.abs(roadOffset(x, z)) > ROAD_HALF + 3;
      ground2 = (x, z) => Math.max(surfaceAt(x, z), WATER);
      DINO_STATS = { lib_raptor: { spd: 15, hp: 2 }, lib_trex: { spd: 12, hp: 5 }, lib_triceratops: { spd: 10, hp: 5 }, lib_stegosaurus: { spd: 7, hp: 6 }, lib_apatosaurus: { spd: 4.5, hp: 9 } };
      GS.spawnBiomeMonster = () => {
        const id = biomeId() || "taiga";
        spawnMonsters(planSpawn(id, Object.assign(context(), { threat: "monster", animals: false, rng: () => 0.01 })));
      };
      GS.tickWildlife = (dt) => {
        const id = biomeId();
        for (const ev of tracker.update(dt, Object.assign(context(), { biome: id }))) {
          if (ev.type === "enter") {
            spawnAnimals(ev.biome);
            const d = BIOMES[ev.biome] && BIOMES[ev.biome].dino;
            if (d && !isLoaded(THREE, d)) loadLibrary(THREE, [d]).catch(() => {
            });
          } else if (ev.type === "threat") spawnMonsters(ev.plan);
        }
      };
    }
  });

  // games/goofy/gabriel/gabriel.js
  function fitGabFace(face, headG) {
    headG.visible = !GS.gabTex;
    face.visible = !!GS.gabTex;
    if (!GS.gabTex) return;
    const k = GAB_BOX / Math.max(GS.gabAspect, 1);
    face.material.map = GS.gabTex;
    face.material.needsUpdate = true;
    face.scale.set(GS.gabAspect * k, k, 1);
    face.position.set(0, 2.3, 0);
  }
  function refreshGabFaces() {
    for (let i = gabFaces.length - 1; i >= 0; i--) {
      const f = gabFaces[i];
      if (!f.parent) {
        gabFaces.splice(i, 1);
        continue;
      }
      fitGabFace(f, f.userData.head);
    }
  }
  function gabNote(on, msg) {
    const row2 = $("gabrow");
    if (row2) row2.classList.toggle("set", on);
    if (GS.started && msg) showHint(msg, 2400);
  }
  function setGabrielImage(src, save2, msg) {
    const im = new Image();
    im.onload = () => {
      const t = new THREE.Texture(im);
      t.needsUpdate = true;
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      if (GS.gabTex) GS.gabTex.dispose();
      GS.gabTex = t;
      GS.gabAspect = im.width / im.height;
      refreshGabFaces();
      gabNote(true, msg);
      if (save2) host.ctx.save.set("gabriel", src);
    };
    im.src = src;
  }
  function clearGabrielImage() {
    if (GS.gabTex) GS.gabTex.dispose();
    GS.gabTex = null;
    refreshGabFaces();
    gabNote(false, "Image de Gabriel Vatal retir\xE9e");
    host.ctx.save.set("gabriel", "");
  }
  function gabFromFile(file) {
    if (!file || !/^image\//.test(file.type)) return;
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 512 / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(im.width * k));
      c.height = Math.max(1, Math.round(im.height * k));
      const x = c.getContext("2d");
      x.drawImage(im, 0, 0, c.width, c.height);
      let alpha = false;
      const d = x.getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 250) {
        alpha = true;
        break;
      }
      URL.revokeObjectURL(url);
      setGabrielImage(alpha ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.9), true, "Gabriel Vatal porte maintenant ton image");
    };
    im.onerror = () => URL.revokeObjectURL(url);
    im.src = url;
  }
  var gabFaces, GAB_BOX, gabInput, pickGabriel;
  var init_gabriel = __esm({
    "games/goofy/gabriel/gabriel.js"() {
      init_shared();
      init_player_1();
      GS.gabTex = null;
      GS.gabAspect = 1;
      gabFaces = [];
      GS.gabFaces = gabFaces;
      GAB_BOX = 1.9;
      GS.fitGabFace = fitGabFace;
      GS.clearGabrielImage = clearGabrielImage;
      gabInput = $("gabfile");
      gabInput.addEventListener("change", () => {
        gabFromFile(gabInput.files && gabInput.files[0]);
        gabInput.value = "";
      });
      pickGabriel = () => gabInput.click();
      GS.pickGabriel = pickGabriel;
      {
        const row2 = $("gabrow");
        if (row2) row2.addEventListener("click", pickGabriel);
      }
      addEventListener("dragover", (e) => e.preventDefault());
      addEventListener("drop", (e) => {
        e.preventDefault();
        gabFromFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
      });
      {
        const src = host.ctx.save.get("gabriel", "");
        if (src) setGabrielImage(src, false);
      }
    }
  });

  // games/goofy/player/player-3.js
  function paintCar2() {
    paintCar();
  }
  function hurtPlayer(n, kind) {
    if (GS.gameOver || n <= 0 || godMode()) return false;
    hurtAt = GS.time;
    GS.shopDirty = true;
    GS.hurtFlash = Math.min(1, GS.hurtFlash + Math.min(0.75, n / 36));
    if (GS.onFoot) {
      GS.footHp = Math.max(0, GS.footHp - n);
      if (GS.footHp <= 0) killPlayer(kind);
    } else {
      GS.carHp = Math.max(0, GS.carHp - n);
      if (GS.carHp <= 0) killPlayer(kind);
    }
    return true;
  }
  function crashHurt(sev) {
    if (!GS.flying && !GS.dashing && !GS.onFoot && sev > CRASH_MIN) hurtPlayer((sev - CRASH_MIN) * CRASH_K, "crash");
  }
  function killPlayer(kind) {
    if (GS.gameOver) return;
    GS.gameOver = true;
    GS.deathT = 0;
    deathKind = kind;
    GS.shopDirty = true;
    if (GS.onFoot) {
      bleed(GS.P.x, GS.P.y + 0.9, GS.P.z, 0.45, GS.P.vx, GS.P.vz);
      GS.footFall();
    } else {
      GS.carBurnt = true;
      paintCar2();
      if (GS.camMode === 0) {
        camBeforeDeath = 0;
        GS.camMode = 1;
        applyCamMode();
      }
      GS.createExplosion(GS.P.x, GS.P.y, GS.P.z, 2.6, false);
      GS.createExplosion(GS.P.x - 1.2, GS.P.y + 0.3, GS.P.z + 1, 1.3, true);
      for (let i = 0; i < 9; i++) {
        const p = GS.pt(smoke, GS.P.x + (Math.random() - 0.5) * 2, GS.P.y + 1 + Math.random(), GS.P.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.9 + Math.random() * 0.8, 3 + Math.random() * 2, 0.12, 0.12, 0.12);
        p.gr = 1.6;
      }
      GS.P.vx *= 0.2;
      GS.P.vz *= 0.2;
      GS.nitK = 0;
      GS.nitOn = false;
      crunch(40);
    }
    if (overUi) overUi.close();
    overUi = host.ctx.ui.gameOver({
      title: GS.onFoot ? "Tu es mort" : "Voiture d\xE9truite",
      rows: [{ label: (DEATH_TXT[kind] || ["", ""])[GS.onFoot ? 1 : 0] || "Oups", value: "" }, { label: GS.onFoot ? "Frais d\u2019h\xF4pital" : "Remorquage", value: GS.fmtMoney(deathFee()) + " $" }],
      actions: [{ label: "Repartir (Entr\xE9e)", kind: "primary", onPress: () => GS.respawn() }]
    });
  }
  function respawn() {
    if (!GS.gameOver || GS.deathT < 1) return;
    const fee = deathFee();
    GS.money -= fee;
    GS.setMoney();
    GS.gameOver = false;
    GS.carBurnt = false;
    paintCar2();
    GS.carHp = maxCarHp();
    GS.footHp = FOOT_HP;
    GS.hurtFlash = 0;
    GS.heatClear();
    if (GS.onFoot) GS.boardCar(true);
    resetDamage();
    GS.P.vx = GS.P.vz = 0;
    GS.P.alt = 0;
    GS.P.vy = 0;
    GS.P.nit = 100;
    GS.P.nitLock = false;
    if (surfaceAt(GS.P.x, GS.P.z) < WATER + 1) {
      const k = Math.round(GS.P.x / ROAD_SP);
      GS.P.z = Math.round(GS.P.z);
      GS.P.x = roadX(GS.P.z, k) + 3.3;
      GS.P.yaw = Math.atan(roadWd(GS.P.z, k));
    }
    GS.P.px = GS.P.x;
    GS.P.pz = GS.P.z;
    if (camBeforeDeath === 0) {
      GS.camMode = 0;
      camBeforeDeath = 1;
    }
    GS.onFoot = false;
    applyCamMode();
    if (overUi) {
      overUi.close();
      overUi = null;
    }
    showHint("Remorqu\xE9e \xB7 " + GS.fmtMoney(fee) + " $", 2600);
  }
  function updateCarFire(dt) {
    const B2 = GS.onFoot ? GS.PK : GS.P;
    const f = GS.carHp / maxCarHp();
    GS.hoodFireLevel = GS.carBurnt ? 1 : f > 0.4 ? 0 : Math.min(1, 0.3 + (0.4 - f) / 0.4 * 0.7);
    if (!GS.carBurnt) return;
    fireT -= dt;
    if (fireT > 0) return;
    const fx2 = -Math.sin(B2.yaw), fz = -Math.cos(B2.yaw);
    fireT = 0.06;
    const p = GS.pt(smoke, B2.x + fx2 * 0.4, B2.y + 1.2, B2.z + fz * 0.4, (Math.random() - 0.5) * 1.5, 3 + Math.random() * 2, (Math.random() - 0.5) * 1.5, 0.7, 2.6, 0.1, 0.1, 0.1);
    p.gr = 1.4;
  }
  function repairCost() {
    return Math.max(0, Math.ceil(maxCarHp() - GS.carHp)) * REPAIR_SHOP;
  }
  function buyRepair() {
    const miss = Math.ceil(maxCarHp() - GS.carHp);
    if (miss <= 0) {
      shopMsg("La voiture est en parfait \xE9tat", false);
      return false;
    }
    const pts = Math.min(miss, Math.floor(GS.money / REPAIR_SHOP));
    if (pts <= 0) {
      shopMsg("Il manque " + GS.fmtMoney(REPAIR_SHOP - GS.money) + " $", true);
      return false;
    }
    GS.money -= pts * REPAIR_SHOP;
    GS.setMoney();
    GS.carHp = Math.min(maxCarHp(), GS.carHp + pts);
    GS.shopDirty = true;
    const B2 = GS.onFoot ? GS.PK : GS.P;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.283;
      GS.pt(GS.fire, B2.x + Math.cos(a) * 1.4, B2.y + 0.8, B2.z + Math.sin(a) * 1.4, Math.cos(a) * 1.5, 1.5 + Math.random() * 2, Math.sin(a) * 1.5, 0.05 + Math.random() * 0.05, 0.35, 0.75, 0.9, 1);
    }
    wrench();
    shopMsg(pts >= miss ? "Voiture r\xE9par\xE9e \xB7 \u2212" + GS.fmtMoney(pts * REPAIR_SHOP) + " $" : "R\xE9paration partielle \xB7 +" + pts + " PV", false);
    return true;
  }
  function buyEngine() {
    GS.engineOn = true;
    scoop.visible = true;
    GS.shopDirty = true;
    GS.saveSoon();
    shopMsg("Moteur renforc\xE9 \xB7 plus nerveux", false);
  }
  function buyArmor() {
    GS.armorOn = true;
    GS.carHp = Math.min(maxCarHp(), GS.carHp + HP_ARMOR);
    GS.shopDirty = true;
    GS.saveSoon();
    shopMsg("Blindage mont\xE9 \xB7 " + maxCarHp() + " PV", false);
  }
  function updateSurvival(dt) {
    if (GS.hurtFlash > 0) GS.hurtFlash = Math.max(0, GS.hurtFlash - dt * 1.6);
    if (GS.gameOver) GS.deathT += dt;
    else if (GS.onFoot && GS.footHp < FOOT_HP && GS.time - hurtAt > 7 && GS.heat <= 0) {
      GS.footHp = Math.min(FOOT_HP, GS.footHp + 6 * dt);
      GS.shopDirty = true;
    }
    updateCarFire(dt);
  }
  var HP_ARMOR, FOOT_HP, REPAIR_SHOP, REPAIR_STATION, CRASH_MIN, CRASH_K, deathKind, hurtAt, maxCarHp, godMode, overUi, hurtEl, camBeforeDeath, hpFrac, DEATH_TXT, deathFee, fireT, scoop;
  var init_player_3 = __esm({
    "games/goofy/player/player-3.js"() {
      init_shared();
      init_audio2();
      init_economy_2();
      init_fx2();
      init_player_1();
      init_player_2();
      init_tools();
      init_world_1();
      init_world_4();
      HP_ARMOR = 50;
      FOOT_HP = 100;
      REPAIR_SHOP = 10;
      GS.REPAIR_SHOP = REPAIR_SHOP;
      REPAIR_STATION = 5;
      GS.REPAIR_STATION = REPAIR_STATION;
      CRASH_MIN = 18;
      CRASH_K = 0.7;
      GS.footHp = FOOT_HP;
      GS.armorOn = !!save.armor;
      GS.engineOn = !!save.engine;
      GS.deathT = 0;
      deathKind = "";
      GS.hurtFlash = 0;
      hurtAt = -9;
      GS.shopDirty = true;
      GS.carBurnt = false;
      maxCarHp = () => Math.round(46 + 18 * (GS.carLife || 3) + (GS.armorOn ? HP_ARMOR : 0) + 15 * (GS.carStep || 0));
      GS.maxCarHp = maxCarHp;
      GS.carHp = maxCarHp();
      godMode = () => GS.levOn || GS.cheat.god;
      overUi = null;
      hurtEl = $("hurt");
      camBeforeDeath = 1;
      hpFrac = () => GS.onFoot ? GS.footHp / FOOT_HP : GS.carHp / maxCarHp();
      DEATH_TXT = { monster: ["D\xE9vor\xE9e par un monstre", "D\xE9vor\xE9 par un monstre"], ram: ["Percut\xE9e par la police", "Renvers\xE9 par la police"], shot: ["Cribl\xE9e de balles", "Abattu par la police"], crash: ["\xC9cras\xE9e contre le d\xE9cor", "\xC9cras\xE9"], run: ["\xC9cras\xE9e par un v\xE9hicule", "Renvers\xE9"], fire: ["Br\xFBl\xE9e", "Br\xFBl\xE9"] };
      deathFee = () => Math.min(GS.money, Math.round(GS.money * 0.03 + 0.5 * GS.repairCost() + 30 * (GS.carStep || 0)));
      GS.respawn = respawn;
      fireT = 0;
      GS.repairCost = repairCost;
      GS.buyRepair = buyRepair;
      scoop = new THREE.Mesh(
        GS.mergeGeos([xform(GS.plain(new THREE.BoxGeometry(0.5, 0.11, 0.66)), 0, 0.055, 0), xform(GS.plain(new THREE.BoxGeometry(0.4, 0.06, 0.04)), 0, 0.075, -0.34)]),
        new THREE.MeshStandardMaterial({ color: 2764598, roughness: 0.4, metalness: 0.7 })
      );
      scoop.castShadow = true;
      scoop.visible = GS.engineOn;
      GS.carAttachments.push((v) => {
        v.group.add(scoop);
        scoop.position.set(0, v.dims.height * 0.5, v.dims.zFront * 0.5);
      });
      GS.carAttachments[GS.carAttachments.length - 1](GS.veh);
      GS.buyEngine = buyEngine;
      GS.buyArmor = buyArmor;
      host.ctx.events.on("vehicle:crash", (e) => {
        if (e.vehicle === veh && !GS.inLegacyCrash) crashHurt(e.impulse);
      });
      GS.hurtPlayer = hurtPlayer;
    }
  });

  // games/goofy/world/world-5.js
  var CITY;
  var init_world_5 = __esm({
    "games/goofy/world/world-5.js"() {
      init_shared();
      init_animals2();
      init_economy_1();
      init_fx2();
      init_people2();
      init_player_1();
      init_player_2();
      init_player_3();
      init_render_1();
      init_traffic2();
      init_world_1();
      CITY = (() => {
        const OFF = QS.has("nocity");
        const C_SLOT = 3600, C_HU = 360, C_HV = 372, C_AVE = 3;
        const C_US = [-260, -180, -100, 0, 100, 180, 260];
        const C_VS = [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360];
        const cityCache = /* @__PURE__ */ new Map(), cityLive = /* @__PURE__ */ new Map(), cityPeds = [], cityCars = [];
        let inCity = 0, cityTimer = 0, cityPop = 0, pedsKilled = save.p | 0, pedCombo = 0, pedComboT = 0, cityDenyT = 0, themeCity = false;
        const hrAt = (z, k) => Math.sin(z * 4e-3 + k) * 6 + Math.sin(z * 13e-4 + k * 2) * 12 + 8;
        const xRoad = (z, k) => k * ROAD_SP + wig(z, k);
        const cW = (c, u, v) => [c.x + u * c.cs + v * c.sn, c.z - u * c.sn + v * c.cs];
        const cL = (c, x, z) => {
          const dx = x - c.x, dz = z - c.z;
          return [dx * c.cs - dz * c.sn, dx * c.sn + dz * c.cs];
        };
        function citySite(k, s) {
          if (OFF) return null;
          const key = k * 100003 + s;
          let c = cityCache.get(key);
          if (c !== void 0) return c;
          c = null;
          if (h2(k * 7 + 3, s * 13 + 5) < 0.85) {
            let best = 1e9, bz = 0;
            for (let i = 0; i < 24; i++) {
              const z = (s + 0.14 + 0.72 * (i + 0.5) / 24) * C_SLOT, x0 = xRoad(z, k), sl = (xRoad(z + 1, k) - xRoad(z - 1, k)) / 2;
              let dev = 0;
              for (let v = -368; v <= 368; v += 46) dev = Math.max(dev, Math.abs(xRoad(z + v, k) - x0 - sl * v));
              if (dev < best) {
                best = dev;
                bz = z;
              }
            }
            if (best < 24) {
              const sl = (xRoad(bz + 1, k) - xRoad(bz - 1, k)) / 2, a = Math.atan(sl);
              c = { key, k, s, x: xRoad(bz, k), z: bz, a, cs: Math.cos(a), sn: Math.sin(a), boxes: [], circ: [], group: null };
            }
          }
          cityCache.set(key, c);
          return c;
        }
        let mK = NaN, mS = NaN, mA = null, mB = null, mC = null;
        function cityEdge(c, x, z) {
          const dx = x - c.x, dz = z - c.z;
          if (dx * dx + dz * dz > 640 * 640) return 0;
          const u = dx * c.cs - dz * c.sn, v = dx * c.sn + dz * c.cs;
          const du = Math.abs(u) - C_HU, dv = Math.abs(v) - C_HV;
          if (du <= 0 && dv <= 0) return 1;
          const e2 = (du > 0 ? du * du : 0) + (dv > 0 ? dv * dv : 0);
          return e2 >= 8100 ? 0 : 1 - ss(0, 90, Math.sqrt(e2));
        }
        function cityMask(x, z) {
          const k = Math.round(x / ROAD_SP), s = Math.floor(z / C_SLOT);
          if (k !== mK || s !== mS) {
            mK = k;
            mS = s;
            mA = citySite(k, s - 1);
            mB = citySite(k, s);
            mC = citySite(k, s + 1);
          }
          let m = 0;
          if (mA) m = cityEdge(mA, x, z);
          if (mB) m = Math.max(m, cityEdge(mB, x, z));
          if (mC) m = Math.max(m, cityEdge(mC, x, z));
          return m;
        }
        function cityTint(out, o, wx, wz) {
          const m = cityMask(wx, wz);
          if (m <= 0) return;
          const n = 0.93 + 0.14 * vn(wx * 0.05, wz * 0.05), a = 1 - ss(24, 31, Math.abs(roadOffset(wx, wz)));
          const r = mixv(0.37, 0.16, a) * n, g = mixv(0.37, 0.17, a) * n, b = mixv(0.36, 0.18, a) * n;
          out[o] = mixv(out[o], r, m);
          out[o + 1] = mixv(out[o + 1], g, m);
          out[o + 2] = mixv(out[o + 2], b, m);
        }
        function cityFilter(lists, solids, x0, z0) {
          const q = CH / 2;
          if (!cityMask(x0 + q, z0 + q) && !cityMask(x0, z0) && !cityMask(x0 + CH, z0) && !cityMask(x0, z0 + CH) && !cityMask(x0 + CH, z0 + CH)) return;
          for (const kd in lists) lists[kd] = lists[kd].filter((e) => cityMask(x0 + e.lx, z0 + e.lz) < 0.25);
          for (let i = solids.length - 1; i >= 0; i--) if (cityMask(solids[i].x, solids[i].z) >= 0.25) solids.splice(i, 1);
        }
        function cityLocksMode() {
          if (inCity <= 0.35) return false;
          if (cityDenyT <= 0) {
            cityDenyT = 1.2;
            showHint("En ville : conduite normale uniquement", 1800);
          }
          return true;
        }
        function winCanvas(lit) {
          const cv = document.createElement("canvas");
          cv.width = cv.height = 128;
          const g = cv.getContext("2d");
          g.fillStyle = lit ? "#000" : "#fff";
          g.fillRect(0, 0, 128, 128);
          for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
            const on = h2(x * 3 + 1, y * 5 + 2) < 0.4, warm = h2(x + 9, y + 4) < 0.6;
            if (lit) {
              if (!on) continue;
              g.fillStyle = warm ? "#ffd98a" : "#a9d6ff";
            } else g.fillStyle = on ? "#6d86a2" : "#27323f";
            g.fillRect(x * 32 + 7, y * 32 + 8, 18, 17);
            if (!lit) {
              g.fillStyle = "rgba(255,255,255,.18)";
              g.fillRect(x * 32 + 7, y * 32 + 8, 18, 5);
            }
          }
          if (!lit) {
            g.fillStyle = "#cfcfcf";
            for (let y = 0; y < 4; y++) g.fillRect(0, y * 32 + 28, 128, 4);
          }
          const t = new THREE.CanvasTexture(cv);
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.magFilter = THREE.NearestFilter;
          t.anisotropy = 4;
          t.encoding = THREE.sRGBEncoding;
          return t;
        }
        const cityWallMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: winCanvas(false), emissive: 16777215, emissiveMap: winCanvas(true), emissiveIntensity: 0 });
        const cityPlainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
        const cityGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
        const cityPoolMat = new THREE.MeshBasicMaterial({
          map: (() => {
            const cv = document.createElement("canvas");
            cv.width = cv.height = 128;
            const g = cv.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
            gr.addColorStop(0, "rgba(255,214,140,1)");
            gr.addColorStop(0.3, "rgba(255,196,112,.5)");
            gr.addColorStop(0.7, "rgba(255,176,90,.12)");
            gr.addColorStop(1, "rgba(255,170,80,0)");
            g.fillStyle = gr;
            g.fillRect(0, 0, 128, 128);
            const t = new THREE.CanvasTexture(cv);
            t.encoding = THREE.sRGBEncoding;
            return t;
          })(),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: 0
        });
        function cityGroundMaterial(f) {
          const m = terrainMat.clone();
          m.onBeforeCompile = (shader) => {
            terrainMat.onBeforeCompile(shader);
            shader.fragmentShader = shader.fragmentShader.replace("diffuseColor.rgb *= detail;", "diffuseColor.rgb *= mix(1.0, detail, 0.38);");
          };
          m.polygonOffset = true;
          m.polygonOffsetFactor = f;
          m.polygonOffsetUnits = f;
          return m;
        }
        const cityGroundMat = cityGroundMaterial(-3), cityMarkMat = cityGroundMaterial(-7);
        const cityBuf = () => ({ p: [], n: [], c: [], t: [] });
        function cityGeo(b, uv) {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3));
          g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3));
          g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3));
          if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(b.t, 2));
          return g;
        }
        const QI = [0, 1, 2, 0, 2, 3];
        function cityQuad(b, P2, nx, ny, nz, C2, T2) {
          for (const i of QI) {
            b.p.push(P2[i][0], P2[i][1], P2[i][2]);
            b.n.push(nx, ny, nz);
            b.c.push(C2[i][0], C2[i][1], C2[i][2]);
            if (T2) b.t.push(T2[i][0], T2[i][1]);
          }
        }
        function cityBox(Wb, Rb, x0, y0, z0, x1, y1, z1, col, ou, ov, wall) {
          const H = Math.max(1, y1 - y0), sh = (y) => {
            const k = 0.62 + 0.55 * clamp3((y - y0) / H, 0, 1);
            return [col[0] * k, col[1] * k, col[2] * k];
          };
          const F = [
            [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, z1 - z0],
            [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, z1 - z0],
            [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, x1 - x0],
            [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, x1 - x0]
          ];
          const c0 = sh(y0), c1 = sh(y1);
          for (const f of F) {
            const L = f[7] / 12, V = (y1 - y0) / 14;
            cityQuad(wall || Wb, f, f[4], f[5], f[6], [c0, c0, c1, c1], wall ? null : [[ou, ov], [ou + L, ov], [ou + L, ov + V], [ou, ov + V]]);
          }
          const rc = [col[0] * 0.72, col[1] * 0.72, col[2] * 0.72];
          cityQuad(Rb, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0, 1, 0, [rc, rc, rc, rc]);
        }
        const C_WALL = [[0.8, 0.76, 0.7], [0.66, 0.7, 0.76], [0.74, 0.52, 0.44], [0.6, 0.64, 0.62], [0.86, 0.84, 0.76], [0.55, 0.58, 0.66]];
        const C_GLASS = [[0.34, 0.56, 0.72], [0.3, 0.52, 0.58], [0.42, 0.5, 0.66]];
        const C_NEON = [[1, 0.25, 0.4], [0.2, 0.9, 1], [1, 0.85, 0.2], [0.7, 0.35, 1]];
        const C_ASPH = [0.15, 0.16, 0.17], C_SIDE = [0.45, 0.45, 0.43], C_GRASS = [0.26, 0.5, 0.2], C_WHITE = [0.85, 0.85, 0.82], C_YEL = [0.9, 0.7, 0.15], C_POLE = [0.2, 0.22, 0.25];
        function cityBuild(c) {
          const g = cityBuildGen(c);
          while (!g.next().done) ;
        }
        function* cityBuildGen(c) {
          const rng = mulberry32(c.key * 2654435761 >>> 0), k = c.k;
          const Wb = cityBuf(), Rb = cityBuf(), Gb = cityBuf(), Mb = cityBuf(), Nb = cityBuf(), Pb = cityBuf(), tl = [];
          c.boxes.length = 0;
          c.circ.length = 0;
          const gy = (u, v) => hrAt(c.z - u * c.sn + v * c.cs, k);
          const flat = (b, u0, u1, v0, v1, off, col, jit) => {
            const nu = Math.max(1, Math.ceil((u1 - u0) / 40)), nv = Math.max(1, Math.ceil((v1 - v0) / 40));
            for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
              const a = u0 + (u1 - u0) * i / nu, e = u0 + (u1 - u0) * (i + 1) / nu, d = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
              const q = 1 + (jit || 0) * (rng() - 0.5), cc = [col[0] * q, col[1] * q, col[2] * q];
              cityQuad(b, [[a, gy(a, f) + off, f], [e, gy(e, f) + off, f], [e, gy(e, d) + off, d], [a, gy(a, d) + off, d]], 0, 1, 0, [cc, cc, cc, cc]);
            }
          };
          for (const vs of C_VS) {
            flat(Gb, -340, -28, vs - 8, vs + 8, 0.08, C_ASPH, 0.06);
            flat(Gb, 28, 340, vs - 8, vs + 8, 0.08, C_ASPH, 0.06);
          }
          for (let i = 0; i < 7; i++) if (i !== C_AVE) for (let j = 0; j < 9; j++) flat(Gb, C_US[i] - 8, C_US[i] + 8, C_VS[j] + 8, C_VS[j + 1] - 8, 0.08, C_ASPH, 0.06);
          yield;
          for (let i = 0; i < 7; i++) {
            if (i === C_AVE) continue;
            const uc = C_US[i];
            for (let j = 0; j < 10; j++) {
              const vs = C_VS[j];
              for (let t = -6; t <= 6; t += 2.4) for (const s of [-1, 1]) {
                flat(Mb, uc + (s > 0 ? 8 : -11), uc + (s > 0 ? 11 : -8), vs + t - 0.6, vs + t + 0.6, 0.1, C_WHITE, 0);
                flat(Mb, uc + t - 0.6, uc + t + 0.6, vs + (s > 0 ? 8 : -11), vs + (s > 0 ? 11 : -8), 0.1, C_WHITE, 0);
              }
              if (j < 9) for (let v = vs + 14; v < C_VS[j + 1] - 18; v += 12) flat(Mb, uc - 0.15, uc + 0.15, v, v + 6, 0.1, C_YEL, 0);
            }
          }
          for (const vs of C_VS) for (const [a, b] of [[-330, -40], [40, 330]]) for (let u = a; u < b; u += 12) {
            if (!C_US.some((x) => Math.abs(u + 3 - x) < 14)) flat(Mb, u, u + 6, vs - 0.15, vs + 0.15, 0.1, C_YEL, 0);
          }
          yield;
          const lamp = (u, v) => {
            const y = gy(u, v) + 0.2;
            cityBox(Rb, Rb, u - 0.1, y, v - 0.1, u + 0.1, y + 6, v + 0.1, C_POLE, 0, 0, Rb);
            cityBox(Nb, Nb, u - 0.5, y + 6, v - 0.2, u + 0.5, y + 6.25, v + 0.2, [1, 0.85, 0.5], 0, 0, Nb);
            c.circ.push({ u, v, r: 0.35 });
            const pr = 9.5, pc = [1, 1, 1];
            cityQuad(Pb, [[u - pr, gy(u - pr, v + pr) + 0.3, v + pr], [u + pr, gy(u + pr, v + pr) + 0.3, v + pr], [u + pr, gy(u + pr, v - pr) + 0.3, v - pr], [u - pr, gy(u - pr, v - pr) + 0.3, v - pr]], 0, 1, 0, [pc, pc, pc, pc], [[0, 0], [1, 0], [1, 1], [0, 1]]);
          };
          const lot = (cu, cv, cf, sv) => {
            const [wx, wz] = cW(c, cu, cv);
            if (Math.abs(roadOffset(wx, wz)) < 32) return;
            const g0 = gy(cu, cv), y0 = g0 - 3, rr = rng(), col = C_WALL[rng() * 6 | 0], ou = rng() * 8, ov = rng() * 8;
            if (rr < 0.1) {
              flat(Mb, cu - 14, cu + 14, cv - 14, cv + 14, 0.24, C_GRASS, 0.1);
              for (let i = 0; i < 6; i++) {
                const u = cu + (rng() - 0.5) * 24, v = cv + (rng() - 0.5) * 24, s = 0.8 + rng() * 0.6;
                tl.push({ lx: u, lz: v, h: gy(u, v) + 0.24, ry: rng() * 6.28, sx: s, sy: s, sz: s, tc: leafTint(B_PLAINS, rng, "oak") });
                c.circ.push({ u, v, r: 0.55 * s + 0.1 });
              }
              return;
            }
            c.boxes.push({ u0: cu - 14, u1: cu + 14, v0: cv - 14, v1: cv + 14 });
            let top;
            if (cf > 0.3 && rr < 0.22 + cf * 0.5) {
              const H = 45 + cf * 95 * (0.4 + rng() * 0.6), pod = 9 + rng() * 5, tw = 8 + rng() * 2, gc = C_GLASS[rng() * 3 | 0];
              cityBox(Wb, Rb, cu - 13.5, y0, cv - 13.5, cu + 13.5, g0 + pod, cv + 13.5, col, ou, ov);
              cityBox(Wb, Rb, cu - tw - 2.5, g0 + pod - 1, cv - tw - 2.5, cu + tw + 2.5, g0 + H, cv + tw + 2.5, gc, ov, ou);
              cityBox(Wb, Rb, cu - tw + 1, g0 + H - 1, cv - tw + 1, cu + tw - 1, g0 + H * 1.12, cv + tw - 1, gc, ou, ou);
              cityBox(Rb, Rb, cu - 0.2, g0 + H * 1.12, cv - 0.2, cu + 0.2, g0 + H * 1.12 + 10 + rng() * 14, cv + 0.2, [0.7, 0.7, 0.72], 0, 0, Rb);
              top = g0 + pod;
            } else if (rr < 0.78) {
              const H = 14 + rng() * 26 * (0.5 + cf), w = 11.5 + rng() * 2;
              cityBox(Wb, Rb, cu - w, y0, cv - w, cu + w, g0 + H, cv + w, col, ou, ov);
              top = g0 + H;
            } else {
              const H = 7 + rng() * 5, nc = C_NEON[rng() * 4 | 0];
              cityBox(Wb, Rb, cu - 13.5, y0, cv - 13.5, cu + 13.5, g0 + H, cv + 13.5, col, ou, ov);
              const zf = cv + sv * 13.8;
              cityBox(Nb, Nb, cu - 4, g0 + 4, Math.min(zf, zf + sv * 0.3) - 0.15, cu + 4, g0 + 5.6, Math.max(zf, zf + sv * 0.3) + 0.15, nc, 0, 0, Nb);
              top = g0 + H;
            }
            for (let i = 0; i < 2; i++) {
              const ax = cu + (rng() - 0.5) * 12, az = cv + (rng() - 0.5) * 12;
              cityBox(Rb, Rb, ax - 1.2, top, az - 1.2, ax + 1.2, top + 1.4, az + 1.2, [0.45, 0.46, 0.48], 0, 0, Rb);
            }
          };
          for (const side of [-1, 1]) for (let n = 0; n < 4; n++) {
            for (let r = -4; r <= 4; r++) {
              const bu = side * (60 + 80 * n), bv = 80 * r, cf = 1 - clamp3(Math.hypot(bu * 0.8, bv) / 420, 0, 1);
              flat(Gb, bu - 32, bu + 32, bv - 32, bv + 32, 0.2, C_SIDE, 0.12);
              for (const sU of [-1, 1]) for (const sV of [-1, 1]) lamp(bu + sU * 31, bv + sV * 20);
              for (const lu of [-15, 15]) for (const lv of [-15, 15]) lot(bu + lu, bv + lv, cf, lv < 0 ? -1 : 1);
            }
            yield;
          }
          const grp = new THREE.Group(), add = (geo, mat, cast) => {
            const m = new THREE.Mesh(geo, mat);
            m.castShadow = !!cast;
            m.receiveShadow = true;
            grp.add(m);
          };
          add(cityGeo(Wb, true), cityWallMat, true);
          yield;
          add(cityGeo(Rb), cityPlainMat, true);
          yield;
          add(cityGeo(Gb), cityGroundMat);
          add(cityGeo(Mb), cityMarkMat);
          add(cityGeo(Nb), cityGlowMat);
          yield;
          {
            const pm = new THREE.Mesh(cityGeo(Pb, true), cityPoolMat);
            pm.renderOrder = 3;
            grp.add(pm);
          }
          if (tl.length) {
            const im = makeInstances(GEO.oak, tl);
            im.castShadow = true;
            grp.add(im);
          }
          grp.rotation.y = c.a;
          c.group = grp;
          scene.add(grp);
        }
        function cityDispose(c) {
          c.job = null;
          if (c.group) {
            scene.remove(c.group);
            c.group.traverse((o) => {
              if (o.isInstancedMesh) o.dispose();
              else if (o.geometry) o.geometry.dispose();
            });
          }
          for (let i = cityPeds.length - 1; i >= 0; i--) if (cityPeds[i].c === c) {
            scene.remove(cityPeds[i].g);
            cityPeds.splice(i, 1);
          }
          for (let i = cityCars.length - 1; i >= 0; i--) if (cityCars[i].c === c) {
            scene.remove(cityCars[i].g);
            cityCars.splice(i, 1);
          }
          c.group = null;
        }
        function cityDist(c, x, z) {
          const [u, v] = cL(c, x, z);
          return Math.hypot(Math.max(Math.abs(u) - C_HU, 0), Math.max(Math.abs(v) - C_HV, 0));
        }
        function cityPushOut(c, o, pr) {
          const [u0, v0] = cL(c, o.x, o.z);
          if (Math.abs(u0) > C_HU + 20 || Math.abs(v0) > C_HV + 20) return null;
          let u = u0, v = v0, nx = 0, nz = 0, hit = false;
          const push = (px, pz, r) => {
            const dx = u - px, dz = v - pz, d2 = dx * dx + dz * dz, rr = r + pr;
            if (d2 >= rr * rr) return;
            let ux, uz, d = Math.sqrt(d2);
            if (d > 1e-4) {
              ux = dx / d;
              uz = dz / d;
            } else {
              ux = 1;
              uz = 0;
              d = 0;
            }
            u += ux * (rr - d);
            v += uz * (rr - d);
            nx = ux;
            nz = uz;
            hit = true;
          };
          for (const b of c.boxes) {
            if (u < b.u0 - 4 || u > b.u1 + 4 || v < b.v0 - 4 || v > b.v1 + 4) continue;
            if (u > b.u0 && u < b.u1 && v > b.v0 && v < b.v1) {
              const e = [u - b.u0, b.u1 - u, v - b.v0, b.v1 - v], m = Math.min(...e);
              if (m === e[0]) {
                u = b.u0 - pr;
                nx = -1;
                nz = 0;
              } else if (m === e[1]) {
                u = b.u1 + pr;
                nx = 1;
                nz = 0;
              } else if (m === e[2]) {
                v = b.v0 - pr;
                nx = 0;
                nz = -1;
              } else {
                v = b.v1 + pr;
                nx = 0;
                nz = 1;
              }
              hit = true;
              continue;
            }
            push(clamp3(u, b.u0, b.u1), clamp3(v, b.v0, b.v1), 0);
          }
          for (const q of c.circ) if (Math.abs(u - q.u) < 4 && Math.abs(v - q.v) < 4) push(q.u, q.v, q.r);
          if (!hit) return null;
          o.x += (u - u0) * c.cs + (v - v0) * c.sn;
          o.z += -(u - u0) * c.sn + (v - v0) * c.cs;
          return { x: nx * c.cs + nz * c.sn, z: -nx * c.sn + nz * c.cs };
        }
        function cityCollide(c) {
          if (GS.P.alt > 8) return;
          const n = cityPushOut(c, GS.P, GS.onFoot ? 0.5 : 1.55);
          if (!n) return;
          const wx = n.x, wz = n.z, vn_ = GS.P.vx * wx + GS.P.vz * wz;
          if (vn_ < 0) {
            GS.P.vx -= 1.3 * vn_ * wx;
            GS.P.vz -= 1.3 * vn_ * wz;
            if (vn_ < -12 && !GS.onFoot) {
              puff(GS.P.x, GS.P.y + 0.8, GS.P.z);
              puff(GS.P.x - wx, GS.P.y + 1.2, GS.P.z - wz);
            }
            if (vn_ < -2.5 && !GS.onFoot) {
              carCrash({ sev: -vn_, nx: wx, nz: wz, t: null });
              crashHurt(-vn_);
            }
          }
        }
        function cityPush(o, r) {
          for (const c of cityLive.values()) if (c.group && cityDist(c, o.x, o.z) < 40) {
            const n = cityPushOut(c, o, r);
            if (n) return n;
          }
          return null;
        }
        function makePed(tier2) {
          const per = buildPerson(pedLook(Math.random));
          let aura = null;
          if (tier2) {
            aura = new THREE.Mesh(auraGeo, auraMats[tier2]);
            aura.scale.set(0.6, 1.15, 0.6);
            aura.position.y = 1.05;
            per.g.add(aura);
          }
          return { g: per.g, body: per.body, legs: per.legs, arms: per.arms, per, aura };
        }
        const nodePos = (c, n) => cW(c, C_US[n[0]] + n[2] * (n[0] === C_AVE ? 29.5 : 9.5), C_VS[n[1]] + n[3] * 9.5);
        function pedNext(p) {
          const [i, j, cu, cv] = p.n, opts = [];
          if (i !== C_AVE) opts.push([i, j, -cu, cv]);
          opts.push([i, j, cu, -cv]);
          if (j + cv >= 0 && j + cv < 10) opts.push([i, j + cv, cu, -cv]);
          if (i + cu >= 0 && i + cu < 7) opts.push([i + cu, j, -cu, cv]);
          let ok = opts.filter((o) => !p.prev || o.join() !== p.prev);
          if (!ok.length) ok = opts;
          let pick3 = ok[Math.random() * ok.length | 0];
          if (p.flee) {
            let bd = -1;
            for (const o of ok) {
              const [x, z] = nodePos(p.c, o), d = Math.hypot(x - GS.P.x, z - GS.P.z);
              if (d > bd) {
                bd = d;
                pick3 = o;
              }
            }
          }
          p.prev = p.n.join();
          p.n = pick3;
          [p.tx, p.tz] = nodePos(p.c, pick3);
        }
        function spawnPed(c) {
          const n = [Math.random() * 7 | 0, Math.random() * 10 | 0, Math.random() < 0.5 ? -1 : 1, Math.random() < 0.5 ? -1 : 1];
          const [x, z] = nodePos(c, n), d = Math.hypot(x - GS.P.x, z - GS.P.z);
          if (d < 40 || d > 170) return false;
          const roll = Math.random(), tier2 = roll < 0.015 ? 2 : roll < 0.085 ? 1 : 0, m = makePed(tier2);
          const sc = 0.92 + Math.random() * 0.2;
          m.g.scale.setScalar(sc);
          scene.add(m.g);
          const p = { kind: "ped", c, g: m.g, body: m.body, legs: m.legs, arms: m.arms, per: m.per, aura: m.aura, tier: tier2, name: "ped", n, x, z, y: surfaceAt(x, z) + 0.14, yaw: 0, sp0: 1.1 + Math.random() * 0.6, ph: Math.random() * 6, legsOn: true, flee: false, sc, dead: false, age: 0, prev: null };
          p.tx = x;
          p.tz = z;
          pedNext(p);
          cityPeds.push(p);
          return true;
        }
        function killPed(p) {
          p.dead = true;
          p.age = 0;
          p.bleed = 5;
          p.bt = 0;
          p.kvx = GS.P.vx * 0.8 + (Math.random() - 0.5) * 4;
          p.kvz = GS.P.vz * 0.8 + (Math.random() - 0.5) * 4;
          p.kvy = 5 + Math.random() * 7 + Math.min(Math.hypot(GS.P.vx, GS.P.vz), 60) * 0.15;
          p.spin = (Math.random() - 0.5) * 12;
          setPersonLOD(p.per, false);
          p.per.root.rotation.x = 0;
          p.per.root.position.y = 0;
          for (const l of p.legs) l.pv.rotation.x = (Math.random() - 0.5) * 1.6;
          for (const l of p.arms) {
            l.pv.rotation.x = (Math.random() - 0.5) * 2.6;
            l.pv.rotation.z = (Math.random() - 0.5) * 1.4;
          }
          bleed(p.x, p.y + 0.9, p.z, 0.9, GS.P.vx, GS.P.vz);
          if (p.aura) p.aura.visible = false;
          pedCombo = pedComboT > 0 ? Math.min(pedCombo + 1, 5) : 1;
          pedComboT = 4;
          pedsKilled++;
          GS.addMoney(12 * TIER_MUL[p.tier] * pedCombo, "Passant" + TIER_TXT[p.tier] + (pedCombo > 1 ? " \xB7 combo \xD7" + pedCombo : ""));
          GS.heatAdd(18, "passant");
        }
        function pedStep(p, dt, pd, pspd) {
          const sx = GS.P.x - GS.P.px, sz = GS.P.z - GS.P.pz, l2 = sx * sx + sz * sz;
          const tt = l2 > 1e-6 ? clamp3(((p.x - GS.P.px) * sx + (p.z - GS.P.pz) * sz) / l2, 0, 1) : 0;
          if (GS.P.alt < 3 && pspd > 4 && Math.hypot(GS.P.px + sx * tt - p.x, GS.P.pz + sz * tt - p.z) < 1.7) {
            killPed(p);
            return;
          }
          p.flee = pd < 26 && pspd > 8;
          const spd = p.flee ? 5.5 : p.sp0, ex = p.tx - p.x, ez = p.tz - p.z, d = Math.hypot(ex, ez);
          if (d < 0.5) pedNext(p);
          else {
            p.x += ex / d * spd * dt;
            p.z += ez / d * spd * dt;
            p.yaw += clamp3(normAngle(Math.atan2(-ex, -ez) - p.yaw), -7 * dt, 7 * dt);
          }
          p.y = surfaceAt(p.x, p.z) + 0.14;
          const near = pd < 90;
          setPersonLOD(p.per, !near);
          if (near) animatePerson(p.per, dt, spd, 0, 0);
        }
        const laneOff = (o) => o.ax ? o.dir > 0 ? 3.3 : -3.3 : o.dir > 0 ? -3.3 : 3.3;
        const centre = (o) => o.ax ? C_VS[o.st] : C_US[o.st];
        const carLane = (o) => centre(o) + laneOff(o);
        function carSetup(o) {
          o.l = centre(o) + (o.park ? laneOff(o) * 1.91 : laneOff(o));
        }
        function spawnCityCar(c, park) {
          const ax = Math.random() < 0.5 ? 0 : 1, dir = Math.random() < 0.5 ? 1 : -1;
          let st, s;
          if (ax === 0) {
            st = [0, 1, 2, 4, 5, 6][Math.random() * 6 | 0];
            s = (Math.random() - 0.5) * 680;
          } else {
            st = Math.random() * 10 | 0;
            s = (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 260);
          }
          const o = { c, ax, st, dir, s, l: 0, park, v: 0, lastX: -1 };
          carSetup(o);
          const [x, z] = cW(c, ax ? s : o.l, ax ? o.l : s), d = Math.hypot(x - GS.P.x, z - GS.P.z);
          if (d < 50 || d > 230) return false;
          if (park) {
            const list2 = ax ? C_US : C_VS;
            if (list2.some((q, i) => !(ax && i === C_AVE) && Math.abs(s - q) < 16)) return false;
          }
          for (const q of cityCars) if (Math.hypot(q.x - x, q.z - z) < 12) return false;
          const type = pickCarType(true);
          const m = makeTrafficCar(type, carColor(type));
          Object.assign(o, { type, g: m.g, body: m.body, spins: m.spins, circles: m.circles, x, z, y: surfaceAt(x, z) + 0.08, yaw: 0, pitch: 0, base: 8 + Math.random() * 6, wOn: true });
          o.yaw = carYaw(o);
          cityCars.push(o);
          return true;
        }
        function carYaw(o) {
          const du = o.ax ? o.dir : 0, dv = o.ax ? 0 : o.dir, c = o.c;
          return Math.atan2(-(du * c.cs + dv * c.sn), -(-du * c.sn + dv * c.cs));
        }
        function carStep(o, dt, pd) {
          const c = o.c, tl = carLane(o);
          if (!o.park) {
            const fx2 = o.ax ? o.dir : 0, fz = o.ax ? 0 : o.dir, wfx = fx2 * c.cs + fz * c.sn, wfz = -fx2 * c.sn + fz * c.cs;
            let vt = o.base;
            const chk = (x2, z2, v) => {
              const dx = x2 - o.x, dz = z2 - o.z, ah = dx * wfx + dz * wfz, sd = Math.abs(-dx * wfz + dz * wfx);
              if (ah > 0 && ah < 30 && sd < 2.7) vt = Math.min(vt, v, Math.max(0, (ah - 7) * 1.2));
            };
            for (const q of cityCars) if (q !== o && (!q.park || Math.abs(q.l - carLane(q)) < 2.4)) chk(q.x, q.z, q.v);
            for (const q of traffic) chk(q.x, q.z, q.v);
            chk(GS.P.x, GS.P.z, 0);
            o.v += clamp3(vt - o.v, -25 * dt, 6 * dt);
            const s0 = o.s;
            o.s += o.dir * o.v * dt;
            o.l += (tl - o.l) * Math.min(1, 4 * dt);
            const list2 = o.ax ? C_US : C_VS;
            for (let i = 0; i < list2.length; i++) {
              if (o.ax && i === C_AVE) continue;
              const key = (1 - o.ax) * 100 + i;
              if ((s0 - list2[i]) * (o.s - list2[i]) <= 0 && o.lastX !== key) {
                o.lastX = key;
                if (Math.random() < 0.4) {
                  const old = o.st;
                  o.ax = 1 - o.ax;
                  o.st = i;
                  o.dir = Math.random() < 0.5 ? 1 : -1;
                  const t = o.s;
                  o.s = o.l;
                  o.l = t;
                  o.lastX = o.ax * 100 + old;
                }
                break;
              }
            }
            if (o.ax === 0 && Math.abs(o.s) > 345) o.dir = o.s > 0 ? -1 : 1;
            if (o.ax === 1 && (Math.abs(o.s) > 335 || Math.abs(o.s) < 36)) o.dir = o.s > 0 ? Math.abs(o.s) < 36 ? 1 : -1 : Math.abs(o.s) < 36 ? -1 : 1;
            const [x, z] = cW(c, o.ax ? o.s : o.l, o.ax ? o.l : o.s);
            o.x = x;
            o.z = z;
            o.yaw += normAngle(carYaw(o) - o.yaw) * Math.min(1, 6 * dt);
          }
          const hf = surfaceAt(o.x - Math.sin(o.yaw) * 1.8, o.z - Math.cos(o.yaw) * 1.8), hb = surfaceAt(o.x + Math.sin(o.yaw) * 1.8, o.z + Math.cos(o.yaw) * 1.8);
          o.y = (hf + hb) / 2 + 0.08;
          o.pitch = Math.atan2(hf - hb, 3.6);
          const nearC = pd < 150;
          if (nearC) for (const s of o.spins) s.rotation.x -= o.v * dt / 0.4;
          if (nearC !== o.wOn) {
            o.wOn = nearC;
            for (const s of o.spins) s.visible = nearC;
          }
          o.body.castShadow = pd < 125;
          o.g.visible = pd < 640;
        }
        function destroyCityCar(o, i, power, lite) {
          GS.createExplosion(o.x, o.y, o.z, power, lite);
          cityCars.splice(i, 1);
          if (lite) scene.remove(o.g);
          else {
            const fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), sp = 16 + 9 * power + Math.hypot(GS.P.vx, GS.P.vz) * 0.45;
            wrecks.push({
              g: o.g,
              x: o.x,
              y: o.y,
              z: o.z,
              vx: fx2 * sp + (Math.random() - 0.5) * 6,
              vz: fz * sp + (Math.random() - 0.5) * 6,
              vy: 11 + Math.random() * 6,
              sx: (Math.random() - 0.5) * 7,
              sy: (Math.random() - 0.5) * 5,
              sz: (Math.random() - 0.5) * 8,
              rx: o.pitch || 0,
              ry: o.yaw,
              rz: 0,
              age: 0,
              pf: 0
            });
          }
          GS.carsDestroyed++;
          GS.addMoney(GS.CAR_REW[o.type] || 30, CAR_NAME[o.type] || "Voiture");
          GS.heatAdd(9, "voiture");
        }
        function cityCarHits() {
          for (let i = cityCars.length - 1; i >= 0; i--) {
            const o = cityCars[i], tbx = Math.sin(o.yaw), tbz = Math.cos(o.yaw);
            let hit = false, impact = 0, hnx = 0, hnz = 0;
            for (const q of o.circles) {
              const cx = o.x + tbx * q.z, cz = o.z + tbz * q.z, ex = GS.P.x - cx, ez = GS.P.z - cz, rr = q.r + 1.7, d2 = ex * ex + ez * ez;
              if (d2 < rr * rr) {
                const d = Math.sqrt(d2) || 1e-3, nx = ex / d, nz = ez / d;
                impact = Math.abs((GS.P.vx - tbx * -o.v) * nx + (GS.P.vz - tbz * -o.v) * nz);
                GS.P.x += nx * (rr - d) * 0.45;
                GS.P.z += nz * (rr - d) * 0.45;
                hit = true;
                hnx = nx;
                hnz = nz;
                break;
              }
            }
            if (!hit) continue;
            const pw = clamp3(impact / 22, 0.8, 1.8);
            destroyCityCar(o, i, pw, false);
            const kick = 12 + 8 * pw, fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw);
            GS.P.vx += fx2 * kick;
            GS.P.vz += fz * kick;
            GS.nitK = Math.min(1, GS.nitK + 0.7);
          }
        }
        function cityBlast(x, z, r) {
          for (let i = cityCars.length - 1; i >= 0; i--) {
            const o = cityCars[i];
            if (Math.hypot(o.x - x, o.z - z) < r) destroyCityCar(o, i, 1, true);
          }
          for (const p of cityPeds) if (!p.dead && Math.hypot(p.x - x, p.z - z) < r) killPed(p);
        }
        function cityManage() {
          const k = Math.round(GS.P.x / ROAD_SP), s = Math.floor(GS.P.z / C_SLOT);
          for (let d = -1; d <= 1; d++) {
            const c = citySite(k, s + d);
            if (c && !cityLive.has(c.key) && Math.hypot(GS.P.x - c.x, GS.P.z - c.z) < 1e3) {
              c.job = cityBuildGen(c);
              cityLive.set(c.key, c);
            }
          }
          for (const [key, c] of cityLive) if (Math.hypot(GS.P.x - c.x, GS.P.z - c.z) > 1700) {
            cityDispose(c);
            cityLive.delete(key);
          }
          for (let i = animals.length - 1; i >= 0; i--) if (cityMask(animals[i].x, animals[i].z) > 0.3) {
            scene.remove(animals[i].g);
            animals.splice(i, 1);
          }
          const inside = inCity > 0.5;
          if (inside !== themeCity) {
            themeCity = inside;
            GS.applyTheme(GS.curBiome >= 0 ? GS.curBiome : 2);
          }
        }
        let teleDone = false;
        function cityTeleport() {
          for (let s = -1; s >= -10; s--) {
            const c = citySite(0, s);
            if (c) {
              const z = c.z + 560 * c.cs;
              GS.P.x = xRoad(z, 0);
              GS.P.z = z;
              GS.P.px = GS.P.x;
              GS.P.pz = GS.P.z;
              GS.P.yaw = c.a;
              GS.P.vx = GS.P.vz = 0;
              return;
            }
          }
        }
        function cityStep(dt) {
          if (!teleDone) {
            teleDone = true;
            if (QS.has("city")) cityTeleport();
          }
          inCity = cityMask(GS.P.x, GS.P.z);
          cityTimer -= dt;
          cityDenyT -= dt;
          pedComboT -= dt;
          if (cityTimer <= 0) {
            cityTimer = 0.5;
            cityManage();
          }
          if (inCity > 0.5 && (GS.flying || GS.dashing)) setMode(0);
          const ox = Math.round(GS.P.x / 1e3) * 1e3, oz = Math.round(GS.P.z / 1e3) * 1e3;
          const nl = clamp3(1.1 - GS.daylight * 2.2, 0, 1.1);
          cityWallMat.emissiveIntensity = nl;
          cityPoolMat.opacity = nl * 0.55;
          let near = null, nd = 1e9;
          for (const c of cityLive.values()) {
            if (c.job && c.job.next().done) c.job = null;
            if (!c.group) continue;
            c.group.position.set(c.x - ox, 0, c.z - oz);
            const d = cityDist(c, GS.P.x, GS.P.z);
            if (d < nd) {
              nd = d;
              near = c;
            }
          }
          if (!near) return;
          cityCollide(near);
          const active = nd < 160;
          cityPop -= dt;
          if (active && cityPop <= 0) {
            cityPop = 0.18;
            for (let i = 0, ok = 0; i < 8 && ok < 2 && cityPeds.length < 34; i++) if (spawnPed(near)) ok++;
            for (let i = 0, ok = 0; i < 10 && ok < 2 && cityCars.length < 22; i++) if (spawnCityCar(near, Math.random() < 0.4)) ok++;
          }
          for (let i = cityPeds.length - 1; i >= 0; i--) {
            const p = cityPeds[i], pd = Math.hypot(GS.P.x - p.x, GS.P.z - p.z);
            if (pd > 260 || !p.c.group) {
              scene.remove(p.g);
              cityPeds.splice(i, 1);
              continue;
            }
            if (p.dead) {
              updateCorpse(p, dt);
              if (p.age > 30) {
                scene.remove(p.g);
                cityPeds.splice(i, 1);
                continue;
              }
            } else pedStep(p, dt, pd, GS.onFoot ? 0 : Math.hypot(GS.P.vx, GS.P.vz));
            p.g.position.set(p.x - ox, p.y, p.z - oz);
            p.g.rotation.y = p.yaw;
            p.g.visible = pd < 260;
          }
          for (let i = cityCars.length - 1; i >= 0; i--) {
            const o = cityCars[i], pd = Math.hypot(GS.P.x - o.x, GS.P.z - o.z);
            if (pd > 300 || !o.c.group) {
              scene.remove(o.g);
              cityCars.splice(i, 1);
              continue;
            }
            carStep(o, dt, pd);
            o.g.position.set(o.x - ox, o.y, o.z - oz);
            o.g.rotation.set(o.pitch, o.yaw, 0);
          }
          if (GS.P.alt < 2.5 && !GS.onFoot) cityCarHits();
        }
        function cityBlocked(x, z, r) {
          for (const c of cityLive.values()) {
            if (!c.group) continue;
            const [u, v] = cL(c, x, z);
            if (Math.abs(u) > C_HU + 20 || Math.abs(v) > C_HV + 20) continue;
            for (const b of c.boxes) {
              const dx = u - clamp3(u, b.u0, b.u1), dz = v - clamp3(v, b.v0, b.v1);
              if (dx * dx + dz * dz < r * r) return true;
            }
            for (const q of c.circ) {
              const dx = u - q.u, dz = v - q.v, rr = q.r + r;
              if (dx * dx + dz * dz < rr * rr) return true;
            }
          }
          return false;
        }
        function cityFlush() {
          for (const c of cityLive.values()) while (c.job) {
            if (c.job.next().done) c.job = null;
          }
        }
        return {
          pedKills: () => pedsKilled,
          blocked: cityBlocked,
          push: cityPush,
          flush: cityFlush,
          inside: () => inCity > 0.5,
          mask: cityMask,
          tint: cityTint,
          filter: cityFilter,
          locksMode: cityLocksMode,
          step: cityStep,
          blast: cityBlast,
          // crochets du moteur
          site: citySite,
          build: cityBuild,
          live: cityLive,
          peds: cityPeds,
          cars: cityCars,
          spawnPed,
          spawnCar: spawnCityCar,
          killPed,
          collide: cityCollide,
          nodePos,
          cW,
          cL,
          teleport: cityTeleport
        };
      })();
      GS.CITY = CITY;
    }
  });

  // games/goofy/police/police.js
  function heatStars() {
    let s = 0;
    for (let i = 0; i < STAR_AT.length; i++) if (GS.heat >= STAR_AT[i]) s = i + 1;
    return s;
  }
  function heatAdd(n, why) {
    if (!GOOFY.POLICE_STARS || GS.cheat.nopolice) return;
    n *= GS.heatK || 1;
    if (GS.gameOver || !GS.started || n <= 0) return;
    const before = heatStars();
    GS.heat = Math.min(HEAT_MAX, GS.heat + n);
    GS.lastCrime = GS.time;
    const after = heatStars();
    if (after > before) showHint(before === 0 ? "Recherch\xE9 \xB7 la police arrive" : "Recherche : " + after + " \xE9toile" + (after > 1 ? "s" : ""), 2600);
  }
  function heatClear() {
    GS.heat = 0;
    copsReleased();
  }
  function copsReleased() {
    for (const c of cops) c.leave = true;
  }
  function copBody(type) {
    if (copGeoCache[type]) return copGeoCache[type];
    const T2 = COP_TYPES[type], base = buildTraffic(T2.base, T2.hex).body, extra = [];
    const B2 = (w, h3, d, c, x, y, z) => extra.push(xform(paint(GS.plain(new THREE.BoxGeometry(w, h3, d)), c), x, y, z));
    if (T2.base === "hatch") {
      const band = type === "patrol" ? 2777040 : 15265266;
      for (const s of [-1, 1]) B2(0.03, 0.2, 3.1, band, s * 0.905, 0.6, 0);
      B2(1.5, 0.12, 0.1, 1118740, 0, 0.52, -2.05);
      if (type === "patrol") B2(1, 0.02, 0.9, 2777040, 0, 0.855, -1.15);
    } else {
      for (const s of [-1, 1]) B2(0.03, 0.34, 4.2, 15265266, s * 0.98, 1.12, 0);
      B2(1.9, 0.2, 0.14, 1118740, 0, 0.52, -2.34);
      for (const s of [-1, 1]) B2(0.2, 0.04, 2, 2764083, s * 0.5, 1.82, 0.3);
    }
    return copGeoCache[type] = GS.mergeGeos([base, ...extra]);
  }
  function makeCopCar(type) {
    const T2 = COP_TYPES[type], van = T2.base === "van";
    const m = makeTrafficCar(T2.base, T2.hex);
    m.body.geometry = copBody(type);
    const by = van ? 1.86 : 1.4, bz = van ? -0.9 : 0.5;
    const base = new THREE.Mesh(copBarBase, barBaseMat);
    base.position.set(0, by, bz);
    m.g.add(base);
    const l = new THREE.Mesh(copLamp, barRed);
    l.position.set(-0.3, by + 0.09, bz);
    m.g.add(l);
    const r = new THREE.Mesh(copLamp, barBlue);
    r.position.set(0.3, by + 0.09, bz);
    m.g.add(r);
    const hr = new THREE.Sprite(haloRed), hb = new THREE.Sprite(haloBlue);
    hr.position.set(-0.3, by + 0.2, bz);
    hb.position.set(0.3, by + 0.2, bz);
    hr.visible = hb.visible = false;
    m.g.add(hr, hb);
    m.halo = [hr, hb];
    for (const s of [-1, 1]) {
      const d = new THREE.Mesh(copDecalGeo, copDecalMat);
      d.position.set(s * (van ? 0.99 : 0.918), van ? 1.1 : 0.64, van ? 0.2 : 0.35);
      d.rotation.y = s * Math.PI / 2;
      d.scale.setScalar(van ? 1.25 : 1);
      m.g.add(d);
    }
    return m;
  }
  function solidPush(o, r) {
    let n = null;
    const pcx = Math.floor(o.x / CH), pcz = Math.floor(o.z / CH);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = chunks.get(pcx + dx + "," + (pcz + dz));
      if (!c) continue;
      for (const t of c.solids) {
        if (t.air) continue;
        const ex = o.x - t.x, ez = o.z - t.z, rr = t.r + r, d2 = ex * ex + ez * ez;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 1e-3;
          o.x += ex / d * (rr - d);
          o.z += ez / d * (rr - d);
          n = { x: ex / d, z: ez / d };
        }
      }
    }
    return n;
  }
  function addTracer(x1, y1, z1, x2, y2, z2) {
    const q = tracers[tracerPtr];
    tracerPtr = (tracerPtr + 1) % tracers.length;
    q.t = 0.07;
    q.x1 = x1;
    q.y1 = y1;
    q.z1 = z1;
    q.x2 = x2;
    q.y2 = y2;
    q.z2 = z2;
    q.m.visible = true;
  }
  function copSpot() {
    const nearRoad = Math.abs(roadOffset(GS.P.x, GS.P.z)) < 520;
    for (let tries = 0; tries < 6; tries++) {
      const dir = Math.random() < 0.5 ? -1 : 1, dist = 230 + Math.random() * 150;
      let x, z;
      if (nearRoad) {
        const k = Math.round(GS.P.x / ROAD_SP);
        z = Math.round(GS.P.z + dir * dist);
        x = laneX(k, z, -dir);
      } else {
        const a = Math.random() * 6.283;
        x = GS.P.x + Math.cos(a) * dist;
        z = GS.P.z + Math.sin(a) * dist;
      }
      if (surfaceAt(x, z) > WATER + 1 && !GS.CITY.blocked(x, z, 3) && !GS.solidBlocked(x, z, 2.5)) return { x, z };
    }
    return null;
  }
  function spawnCop(type) {
    const s = copSpot();
    if (!s) return false;
    const T2 = COP_TYPES[type], m = makeCopCar(type);
    const c = {
      kind: "cop",
      type,
      T: T2,
      g: m.g,
      body: m.body,
      spins: m.spins,
      circles: m.circles,
      x: s.x,
      z: s.z,
      y: surfaceAt(s.x, s.z),
      yaw: Math.atan2(-(GS.P.x - s.x), -(GS.P.z - s.z)),
      v: 24,
      hp: T2.hp,
      state: "chase",
      crewAlive: T2.crew,
      out: 0,
      pitch: 0,
      ramCd: 0,
      leave: false,
      dead: false,
      sx: s.x,
      sz: s.z,
      stuckT: 0,
      dist: 999,
      wOn: true,
      halo: m.halo
    };
    cops.push(c);
    return true;
  }
  function hurtCop(c, n) {
    if (c.dead || n <= 0) return;
    c.hp -= n;
    if (c.hp <= 0) destroyCop(c);
  }
  function destroyCop(c) {
    if (c.dead) return;
    c.dead = true;
    c.halo[0].visible = c.halo[1].visible = false;
    GS.createExplosion(c.x, c.y, c.z, 1.5, false);
    const fx2 = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), sp = 10 + c.v * 0.5;
    wrecks.push({
      g: c.g,
      x: c.x,
      y: c.y,
      z: c.z,
      vx: fx2 * sp + (Math.random() - 0.5) * 8,
      vz: fz * sp + (Math.random() - 0.5) * 8,
      vy: 10 + Math.random() * 6,
      sx: (Math.random() - 0.5) * 7,
      sy: (Math.random() - 0.5) * 5,
      sz: (Math.random() - 0.5) * 8,
      rx: c.pitch || 0,
      ry: c.yaw,
      rz: 0,
      age: 0,
      pf: 0
    });
    GS.copsKilled++;
    COP_HUD();
    GS.addMoney(c.T.rew, c.T.name);
    heatAdd(26, "police");
    for (const o of officers) if (o.c === c && o.state === "board") o.state = "run";
    GS.saveSoon();
  }
  function killOfficer(o, how) {
    if (o.state === "dead") return;
    const wasOut = o.state !== "in";
    o.state = "dead";
    o.t = 0;
    bleed(o.x, o.y + 0.9, o.z, 0.45, GS.P.vx, GS.P.vz);
    if (how === "car") crunch(10);
    GS.copsKilled++;
    COP_HUD();
    GS.addMoney(o.rifle ? 220 : 130, o.rifle ? "Agent du GIGN" : "Agent");
    heatAdd(10, "agent");
    if (o.c) {
      o.c.crewAlive--;
      if (wasOut) o.c.out--;
      if (o.c.crewAlive <= 0 && !o.c.dead) o.c.state = "abandon";
    }
    GS.saveSoon();
  }
  function hurtOfficer(o, n, how) {
    if (o.state === "dead") return;
    o.hp -= n;
    if (o.hp <= 0) killOfficer(o, how);
  }
  function copsBlast(x, z, r) {
    for (const c of cops) if (!c.dead && Math.hypot(c.x - x, c.z - z) < r + 2) hurtCop(c, 70);
    for (const o of officers) if (o.state !== "dead" && Math.hypot(o.x - x, o.z - z) < r) hurtOfficer(o, 80, "blast");
  }
  function makeOfficer(c, x, z) {
    const T2 = c.T, per = buildPerson(c.type === "swat" ? LOOK_SWAT : LOOK_COP);
    per.g.traverse((m) => {
      if (m.isMesh) m.castShadow = true;
    });
    scene.add(per.g);
    const o = { kind: "officer", c, per, x, z, y: surfaceAt(x, z), yaw: c.yaw, state: "run", hp: T2.rifle ? 70 : 34, rifle: T2.rifle, tShoot: 0.6 + Math.random() * 0.8, t: 0, spd: 0, aim: 0, bored: 0 };
    officers.push(o);
    return o;
  }
  function dismount(c) {
    c.state = "wait";
    c.out = 0;
    const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), bx = Math.sin(c.yaw), bz = Math.cos(c.yaw);
    for (let i = 0; i < c.crewAlive; i++) {
      const side = i % 2 ? 1 : -1, back = i >> 1 ? 2.4 : 0.2;
      makeOfficer(c, c.x + rx * side * 1.25 + bx * back, c.z + rz * side * 1.25 + bz * back);
      c.out++;
    }
  }
  function officerFire(o, dist) {
    o.tShoot = (o.rifle ? 0.45 : 0.95) * (0.8 + Math.random() * 0.5);
    const mx = o.x - Math.sin(o.yaw) * 0.5, my = o.y + 1.3, mz = o.z - Math.cos(o.yaw) * 0.5;
    const tx = GS.P.x, ty = GS.P.y + (GS.onFoot ? 1 : 0.9), tz = GS.P.z;
    const mv = Math.hypot(GS.P.vx, GS.P.vz) * (GS.onFoot ? 1 : 0.55);
    const ph = clamp3(0.64 - dist * 0.012 - mv * 0.014, 0.1, 0.6), hit = Math.random() < ph, sp = hit ? 0.1 : 1.3 + Math.random() * 1.8;
    addTracer(mx, my, mz, tx + (Math.random() - 0.5) * sp * 2, ty + (Math.random() - 0.5) * sp, tz + (Math.random() - 0.5) * sp * 2);
    GS.pt(glow, mx, my, mz, 0, 0, 0, 0.42, 0.07, 1, 0.85, 0.4).k = 2;
    gunshot(clamp3(1 - dist / 140, 0.08, 1));
    if (hit && !GS.gameOver) {
      if (hurtPlayer((o.rifle ? 7.5 : 5.5) * (GS.onFoot ? 1 : 0.6), "shot")) {
        for (let i = 0; i < 5; i++) GS.pt(GS.fire, tx, ty, tz, (Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.07, 0.25, 1, 0.8, 0.3);
        if (GS.onFoot) bleed(tx, ty, tz, 0.15, 0, 0);
      }
    }
  }
  function officerStep(o, dt) {
    const c = o.c;
    if (o.state === "dead") {
      o.t += dt;
      animatePerson(o.per, dt, 0, 0, 1);
      return o.t > 7;
    }
    const dx = GS.P.x - o.x, dz = GS.P.z - o.z, dist = Math.hypot(dx, dz);
    if (dist > 900) {
      if (c && !c.dead) {
        c.out--;
        c.crewAlive--;
      }
      return true;
    }
    if (!GS.onFoot && !GS.gameOver && GS.P.alt < 2.5 && dist < 2.4 && Math.hypot(GS.P.vx, GS.P.vz) > 4) {
      killOfficer(o, "car");
      return false;
    }
    const carOk = c && !c.dead && c.state !== "abandon";
    const calm = GS.heat <= 0 || GS.gameOver;
    const playerAway = dist > 90 || !GS.onFoot && Math.hypot(GS.P.vx, GS.P.vz) > 13 && dist > 48;
    if (carOk && (calm || c.leave || playerAway)) o.state = "board";
    else if (o.state === "board" && !carOk) o.state = "run";
    let sp = 0, aim = 0, tx = GS.P.x, tz = GS.P.z;
    if (o.state === "board") {
      tx = c.x;
      tz = c.z;
      const bd = Math.hypot(tx - o.x, tz - o.z);
      if (bd < 2.8) {
        c.out--;
        if (c.out <= 0 && c.state === "wait") c.state = "chase";
        return true;
      }
      sp = 7.6;
    } else {
      const range = o.rifle ? 34 : 24;
      if (dist > range - 5) sp = o.rifle ? 6.2 : 6.8;
      o.tShoot -= dt;
      if (dist < range + 8) {
        aim = 1;
        if (o.tShoot <= 0 && !GS.gameOver) officerFire(o, dist);
      }
    }
    const ddx = tx - o.x, ddz = tz - o.z, dd = Math.hypot(ddx, ddz) || 1;
    if (sp > 0) {
      o.x += ddx / dd * sp * dt;
      o.z += ddz / dd * sp * dt;
    }
    solidPush(o, 0.5);
    GS.CITY.push(o, 0.5);
    if (surfaceAt(o.x, o.z) < WATER - 0.3) {
      o.x -= ddx / dd * sp * dt;
      o.z -= ddz / dd * sp * dt;
      sp = 0;
    }
    o.y = Math.max(surfaceAt(o.x, o.z), WATER);
    const want = Math.atan2(-ddx, -ddz);
    o.yaw += angDiff(want, o.yaw) * Math.min(1, dt * 10);
    setPersonLOD(o.per, dist > 95);
    if (dist < 95) animatePerson(o.per, dt, sp, aim, 0);
    return false;
  }
  function copStep(c, dt) {
    const T2 = c.T;
    const dx = GS.P.x - c.x, dz = GS.P.z - c.z, dist = Math.hypot(dx, dz);
    c.dist = dist;
    c.ramCd -= dt;
    const away = c.leave || GS.gameOver;
    if (c.dead) return true;
    if (dist > 950 || away && dist > 460 && c.out <= 0 || away && c.state === "abandon" && dist > 160) {
      scene.remove(c.g);
      return true;
    }
    const fx2 = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    let vt = 0;
    if (c.state === "chase") {
      if (!away && (GS.onFoot && dist < 42 || !GS.onFoot && stoppedT > 2.4 && dist < 30)) {
        c.state = "dismount";
      } else {
        const tx = away ? c.x - dx : GS.P.x + GS.P.vx * 0.35, tz = away ? c.z - dz : GS.P.z + GS.P.vz * 0.35;
        const want = Math.atan2(-(tx - c.x), -(tz - c.z)), err = angDiff(want, c.yaw);
        const tr = 2.4 * clamp3(1.5 - c.v / 55, 0.45, 1);
        c.yaw += clamp3(err, -tr * dt, tr * dt);
        vt = (away ? T2.v * 0.7 : T2.v) * clamp3(1.25 - Math.abs(err) / 2, 0.28, 1);
        if (!away && dist < 14 && Math.abs(err) < 0.5) vt = Math.max(vt, 18);
      }
    }
    if (c.state === "dismount") {
      vt = 0;
      if (c.v < 1.2) dismount(c);
    }
    if (c.state === "wait" || c.state === "abandon") vt = 0;
    c.v += clamp3(vt - c.v, -36 * dt, 17 * dt);
    c.x += fx2 * c.v * dt;
    c.z += fz * c.v * dt;
    const n1 = solidPush(c, 1.7), n2 = GS.CITY.push(c, 1.9);
    if (n1 || n2) c.v *= Math.pow(0.03, dt);
    if (surfaceAt(c.x + fx2 * 3, c.z + fz * 3) < WATER + 0.2) {
      c.v = Math.min(c.v, 7);
      c.yaw += 1.5 * dt;
    }
    const hf = surfaceAt(c.x + fx2 * 1.9, c.z + fz * 1.9), hb = surfaceAt(c.x - fx2 * 1.9, c.z - fz * 1.9);
    c.y = Math.max((hf + hb) / 2, WATER);
    c.pitch = Math.atan2(hf - hb, 3.8);
    if (c.state === "chase" && !away && dist > 45) {
      c.stuckT += dt;
      if (c.stuckT > 2.5) {
        if (Math.hypot(c.x - c.sx, c.z - c.sz) < 4) {
          const s = copSpot();
          if (s) {
            c.x = s.x;
            c.z = s.z;
            c.yaw = Math.atan2(-(GS.P.x - s.x), -(GS.P.z - s.z));
            c.v = 18;
          }
        }
        c.sx = c.x;
        c.sz = c.z;
        c.stuckT = 0;
      }
    } else {
      c.stuckT = 0;
      c.sx = c.x;
      c.sz = c.z;
    }
    if (!GS.onFoot && !GS.gameOver && GS.P.alt < 2.5 && c.ramCd <= 0 && c.state !== "abandon") {
      const tbx = Math.sin(c.yaw), tbz = Math.cos(c.yaw);
      for (const k of c.circles) {
        const cx = c.x + tbx * k.z, cz = c.z + tbz * k.z, ex = GS.P.x - cx, ez = GS.P.z - cz, rr = k.r + 1.7, d2 = ex * ex + ez * ez;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 1e-3, nx = ex / d, nz = ez / d;
        const impact = Math.max(0, -((GS.P.vx - fx2 * c.v) * nx + (GS.P.vz - fz * c.v) * nz));
        GS.P.x += nx * (rr - d) * 0.5;
        GS.P.z += nz * (rr - d) * 0.5;
        c.x -= nx * (rr - d) * 0.5;
        c.z -= nz * (rr - d) * 0.5;
        if (impact > 3) {
          c.ramCd = 0.45;
          GS.P.vx += nx * impact * 0.5;
          GS.P.vz += nz * impact * 0.5;
          c.v = Math.max(0, c.v - impact * 0.6);
          hurtPlayer(clamp3((impact - 5) * 0.5 * T2.pow, 0, 28), "ram");
          for (let i = 0; i < 6; i++) GS.pt(GS.fire, (cx + GS.P.x) / 2, GS.P.y + 0.7, (cz + GS.P.z) / 2, (Math.random() - 0.5) * 8, 1 + Math.random() * 4, (Math.random() - 0.5) * 8, 0.06, 0.3, 1, 0.8, 0.35);
          crunch(impact);
          hurtCop(c, impact * 2.1 * (GS.levOn ? 4 : 1));
          if (c.dead) return true;
        }
        break;
      }
    }
    const nearC = dist < 150;
    if (nearC) for (const s of c.spins) s.rotation.x -= c.v * dt / 0.4;
    if (nearC !== c.wOn) {
      c.wOn = nearC;
      for (const s of c.spins) s.visible = nearC;
    }
    c.body.castShadow = dist < 125;
    c.g.visible = dist < 640;
    if (c.hp < c.T.hp * 0.4 && Math.random() < dt * 9) {
      const p = GS.pt(smoke, c.x + fx2 * 1.2, c.y + 1.1, c.z + fz * 1.2, 0, 2, 0, 0.5, 1.2, 0.16, 0.16, 0.17);
      p.gr = 2.4;
      p.k = 1;
    }
    const hv = dist < 260 && c.state !== "abandon";
    if (c.halo[0].visible !== hv) c.halo[0].visible = c.halo[1].visible = hv;
    if (hv) {
      const s = haloSize;
      c.halo[0].scale.set(s, s, 1);
      c.halo[1].scale.set(s, s, 1);
    }
    return false;
  }
  function updateCops(dt) {
    if (!GS.started) return;
    const sp = Math.hypot(GS.P.vx, GS.P.vz);
    stoppedT = GS.onFoot || sp < 3.5 ? stoppedT + dt : 0;
    if (GS.heat > 0) {
      let near2 = 1e9;
      for (const c of cops) if (!c.dead && c.state !== "abandon") near2 = Math.min(near2, c.dist);
      if (GS.time - GS.lastCrime > 12) GS.heat = Math.max(0, GS.heat - dt * (near2 < 70 ? 0.45 : 1.1));
      if (GS.heat <= 0) {
        copsReleased();
        showHint("Tu n\u2019es plus recherch\xE9", 2200);
      }
    }
    const ph = Math.floor(GS.time * 7) & 1;
    if (ph !== (copFlash & 1)) {
      copFlash++;
      barRed.color.setRGB(ph ? 1 : 0.1, ph ? 0.03 : 4e-3, ph ? 0.02 : 4e-3);
      barBlue.color.setRGB(ph ? 0.01 : 0.03, ph ? 0.03 : 0.16, ph ? 0.12 : 1);
    }
    const nk = 1 - GS.daylight * 0.8;
    haloSize = 1 + nk * 2.4;
    haloRed.opacity = ph ? 0.3 + 0.65 * nk : 0.04 * nk;
    haloBlue.opacity = ph ? 0.04 * nk : 0.3 + 0.65 * nk;
    copTimer -= dt;
    const stars = heatStars();
    if (stars > 0 && !GS.gameOver && copTimer <= 0) {
      copTimer = 1.6;
      const want = WANT[stars].slice();
      for (const c of cops) {
        if (c.leave || c.dead) continue;
        const i = want.indexOf(c.type);
        if (i >= 0) want.splice(i, 1);
      }
      if (want.length && cops.length < 7) spawnCop(want[0]);
    }
    let near = 1e9;
    for (let i = cops.length - 1; i >= 0; i--) {
      const c = cops[i];
      if (copStep(c, dt)) {
        if (!c.dead) scene.remove(c.g);
        cops.splice(i, 1);
        continue;
      }
      if (c.state !== "abandon") near = Math.min(near, c.dist);
    }
    for (let i = 0; i < cops.length; i++) for (let j = i + 1; j < cops.length; j++) {
      const a = cops[i], b = cops[j], ex = b.x - a.x, ez = b.z - a.z, d2 = ex * ex + ez * ez;
      if (d2 < 12 && d2 > 1e-4) {
        const d = Math.sqrt(d2), k = (3.5 - d) * 0.5;
        a.x -= ex / d * k;
        a.z -= ez / d * k;
        b.x += ex / d * k;
        b.z += ez / d * k;
      }
    }
    for (let i = officers.length - 1; i >= 0; i--) if (officerStep(officers[i], dt)) {
      scene.remove(officers[i].per.g);
      officers.splice(i, 1);
    }
    for (const q of tracers) if (q.t > 0 && (q.t -= dt) <= 0) q.m.visible = false;
    sirenSet(near < 520 && !GS.gameOver ? clamp3(1 - near / 520, 0, 1) : 0, GS.time);
  }
  function syncCops(ox, oz) {
    for (const c of cops) {
      c.g.position.set(c.x - ox, c.y, c.z - oz);
      c.g.rotation.set(c.pitch, c.yaw, 0);
    }
    for (const o of officers) {
      o.per.g.position.set(o.x - ox, o.y, o.z - oz);
      o.per.g.rotation.y = o.yaw;
    }
    for (const q of tracers) {
      if (q.t <= 0) continue;
      const dx = q.x2 - q.x1, dy = q.y2 - q.y1, dz = q.z2 - q.z1, len = Math.hypot(dx, dy, dz) || 1;
      q.m.position.set((q.x1 + q.x2) / 2 - ox, (q.y1 + q.y2) / 2, (q.z1 + q.z2) / 2 - oz);
      q.m.scale.set(1, 1, len);
      q.m.lookAt(q.x2 - ox, q.y2, q.z2 - oz);
    }
  }
  var copTimer, stoppedT, copFlash, haloSize, cops, officers, STAR_AT, HEAT_MAX, WANT, COP_TYPES, barRed, barBlue, haloTex, haloMat, haloRed, haloBlue, barBaseMat, copBarBase, copLamp, copDecalGeo, copDecalMat, copGeoCache, angDiff, tracerGeo, tracerMat, tracers, tracerPtr, COP_HUD;
  var init_police = __esm({
    "games/goofy/police/police.js"() {
      init_shared();
      init_config();
      init_audio2();
      init_fx2();
      init_people2();
      init_player_1();
      init_player_3();
      init_render_1();
      init_tools();
      init_traffic2();
      init_world_1();
      init_world_2();
      GS.heat = 0;
      GS.copsKilled = save.o | 0;
      GS.lastCrime = -99;
      copTimer = 1;
      stoppedT = 0;
      copFlash = 0;
      haloSize = 1;
      cops = [];
      officers = [];
      STAR_AT = [18, 50, 100, 170];
      HEAT_MAX = 240;
      WANT = [[], ["patrol"], ["patrol", "patrol"], ["patrol", "interceptor", "patrol"], ["interceptor", "patrol", "swat", "interceptor"]];
      COP_TYPES = {
        patrol: { name: "Voiture de police", base: "hatch", hex: 15659766, v: 37, hp: 70, pow: 1, crew: 2, rew: 500, rifle: false },
        interceptor: { name: "Intercepteur", base: "hatch", hex: 1843238, v: 49, hp: 100, pow: 1.35, crew: 2, rew: 1e3, rifle: false },
        swat: { name: "Fourgon du GIGN", base: "van", hex: 1974566, v: 31, hp: 260, pow: 2, crew: 3, rew: 2800, rifle: true }
      };
      GS.heatAdd = heatAdd;
      GS.heatClear = heatClear;
      barRed = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.03, 0.02) });
      barBlue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.16, 1) });
      haloTex = (() => {
        const cv = document.createElement("canvas");
        cv.width = cv.height = 64;
        const g = cv.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, "rgba(255,255,255,1)");
        gr.addColorStop(0.16, "rgba(255,255,255,0.72)");
        gr.addColorStop(0.45, "rgba(255,255,255,0.18)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(cv);
      })();
      haloMat = (c) => new THREE.SpriteMaterial({ map: haloTex, color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 });
      haloRed = haloMat(new THREE.Color(1, 0.012, 6e-3));
      haloBlue = haloMat(new THREE.Color(0.02, 0.1, 1));
      barBaseMat = new THREE.MeshLambertMaterial({ color: 789775 });
      copBarBase = new THREE.BoxGeometry(1.22, 0.07, 0.36);
      copLamp = new THREE.BoxGeometry(0.52, 0.12, 0.3);
      copDecalGeo = new THREE.PlaneGeometry(1.3, 0.32);
      copDecalMat = (() => {
        const cv = document.createElement("canvas");
        cv.width = 256;
        cv.height = 64;
        const g = cv.getContext("2d");
        g.fillStyle = "#17306e";
        g.fillRect(0, 0, 256, 64);
        g.fillStyle = "#e8edf2";
        g.fillRect(0, 0, 256, 5);
        g.fillRect(0, 59, 256, 5);
        g.fillStyle = "#ffffff";
        g.font = '40px "RW Pixel", monospace';
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("POLICE", 128, 34);
        const tex = new THREE.CanvasTexture(cv);
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = 4;
        if (document.fonts && document.fonts.load) document.fonts.load('40px "RW Pixel"').then(() => {
          g.fillStyle = "#17306e";
          g.fillRect(0, 0, 256, 64);
          g.fillStyle = "#e8edf2";
          g.fillRect(0, 0, 256, 5);
          g.fillRect(0, 59, 256, 5);
          g.fillStyle = "#ffffff";
          g.fillText("POLICE", 128, 34);
          tex.needsUpdate = true;
        });
        return new THREE.MeshBasicMaterial({ map: tex });
      })();
      copGeoCache = {};
      angDiff = (a, b) => {
        let d = (a - b) % 6.283185307;
        if (d > 3.14159265) d -= 6.283185307;
        if (d < -3.14159265) d += 6.283185307;
        return d;
      };
      tracerGeo = new THREE.BoxGeometry(0.05, 0.05, 1);
      tracerMat = new THREE.MeshBasicMaterial({ color: 16769952, transparent: true, opacity: 0.95, depthWrite: false });
      tracers = [];
      for (let i = 0; i < 20; i++) {
        const m = new THREE.Mesh(tracerGeo, tracerMat);
        m.visible = false;
        m.frustumCulled = false;
        scene.add(m);
        tracers.push({ m, t: 0, x1: 0, y1: 0, z1: 0, x2: 0, y2: 0, z2: 0 });
      }
      tracerPtr = 0;
      COP_HUD = () => {
      };
      GS.copsBlast = copsBlast;
    }
  });

  // games/goofy/foot/foot.js
  function solidBlocked(x, z, r) {
    const pcx = Math.floor(x / CH), pcz = Math.floor(z / CH);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = chunks.get(pcx + dx + "," + (pcz + dz));
      if (!c) continue;
      for (const t of c.solids) {
        if (t.air) continue;
        const ex = x - t.x, ez = z - t.z, rr = t.r + r;
        if (ex * ex + ez * ez < rr * rr) return true;
      }
    }
    return false;
  }
  function parkPose() {
    const rx = Math.cos(PK.yaw), rz = -Math.sin(PK.yaw), bx = Math.sin(PK.yaw), bz = Math.cos(PK.yaw);
    const wh = (lx, lz) => Math.max(surfaceAt(PK.x + rx * lx + bx * lz, PK.z + rz * lx + bz * lz), WATER);
    const hFL = wh(-0.95, -1.4), hFR = wh(0.95, -1.4), hRL = wh(-0.95, 1.4), hRR = wh(0.95, 1.4);
    PK.y = (hFL + hFR + hRL + hRR) / 4;
    PK.pitch = Math.atan2((hFL + hFR) / 2 - (hRL + hRR) / 2, 2.8);
    PK.roll = Math.atan2((hFR + hRR) / 2 - (hFL + hRL) / 2, 1.9);
  }
  function placeCar(x, z, yaw) {
    PK.x = x;
    PK.z = z;
    PK.yaw = yaw;
    parkPose();
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * 6.283;
      GS.pt(GS.fire, x + Math.cos(a) * 1.8, PK.y + 0.6 + Math.random() * 0.8, z + Math.sin(a) * 1.8, Math.cos(a) * 1.6, 1.5 + Math.random() * 2, Math.sin(a) * 1.6, 0.05 + Math.random() * 0.05, 0.4, 0.75, 0.9, 1);
    }
    wrench();
  }
  function engineMute(m) {
    if (GS.engGain && GS.actx) {
      try {
        GS.engGain.gain.setTargetAtTime(m ? 0 : 0.035, GS.actx.currentTime, 0.08);
      } catch (e) {
      }
    }
  }
  function exitCar() {
    const rx = Math.cos(GS.P.yaw), rz = -Math.sin(GS.P.yaw);
    PK.x = GS.P.x;
    PK.z = GS.P.z;
    PK.yaw = GS.P.yaw;
    parkPose();
    let sx = PK.x - rx * 2.6, sz = PK.z - rz * 2.6;
    if (!spotFree(sx, sz, FOOT_R)) {
      sx = PK.x + rx * 2.6;
      sz = PK.z + rz * 2.6;
      if (!spotFree(sx, sz, FOOT_R)) {
        sx = PK.x - Math.sin(GS.P.yaw) * 3.6;
        sz = PK.z - Math.cos(GS.P.yaw) * 3.6;
      }
    }
    GS.P.x = sx;
    GS.P.z = sz;
    GS.P.px = sx;
    GS.P.pz = sz;
    GS.P.vx = GS.P.vz = 0;
    GS.P.alt = 0;
    GS.P.vy = 0;
    footKn.x = footKn.z = 0;
    GS.flying = false;
    GS.dashing = false;
    GS.cruise = false;
    GS.nitOn = false;
    GS.nitK = 0;
    GS.braking = false;
    GS.reversing = false;
    GS.engThr = 0;
    GS.steerVis = 0;
    GS.onFoot = true;
    footFalling = false;
    footJumpHeld = false;
    avatar.ph = 0;
    avatar.aim = 0;
    avatar.fall = 0;
    setPersonLOD(avatar, false);
    footGY = GS.P.y = Math.max(surfaceAt(GS.P.x, GS.P.z), WATER);
    setR(GS.viewR());
    engineMute(true);
    applyCamMode();
    showHint("<kbd>F</kbd> remonter \xB7 <kbd>C</kbd> rappeler la voiture", 3400);
  }
  function boardCar(force) {
    GS.P.x = PK.x;
    GS.P.z = PK.z;
    GS.P.yaw = PK.yaw;
    GS.P.px = GS.P.x;
    GS.P.pz = GS.P.z;
    GS.P.vx = GS.P.vz = 0;
    GS.P.alt = 0;
    GS.P.vy = 0;
    GS.P.y = PK.y;
    GS.pitchV = PK.pitch;
    GS.rollV = PK.roll;
    GS.camYaw = GS.P.yaw;
    footKn.x = footKn.z = 0;
    GS.onFoot = false;
    footFalling = false;
    avatar.g.visible = false;
    engineMute(false);
    applyCamMode();
  }
  function footFall() {
    footFalling = true;
  }
  function toggleCar() {
    if (GS.gameOver || !GS.started) return;
    if (GS.onFoot) {
      if (Math.hypot(GS.P.x - PK.x, GS.P.z - PK.z) < 5.2) boardCar(false);
      else showHint("Trop loin de la voiture \xB7 <kbd>C</kbd> la rappelle", 2400);
      return;
    }
    if (GS.flying || GS.dashing || GS.P.alt > 1.2) {
      showHint("Pose-toi pour descendre", 1800);
      return;
    }
    if (Math.hypot(GS.P.vx, GS.P.vz) > 7) {
      showHint("Ralentis pour descendre", 1800);
      return;
    }
    if (surfaceAt(GS.P.x, GS.P.z) < WATER + 0.6) {
      showHint("Impossible de descendre dans l\u2019eau", 2e3);
      return;
    }
    exitCar();
  }
  function towToRoad(x, z, ref2) {
    const k = Math.round(x / ROAD_SP), zz = Math.round(z);
    let yaw = Math.atan(roadWd(zz, k));
    if (Math.cos(ref2 - yaw) < 0) yaw += Math.PI;
    const side = Math.cos(yaw) > 0 ? 3.3 : -3.3;
    return { x: roadX(zz, k) + side, z: zz, yaw };
  }
  function callCar() {
    if (GS.gameOver || !GS.started || GS.time < callCd) return;
    callCd = GS.time + 2.5;
    if (!GS.onFoot) {
      const t = towToRoad(GS.P.x, GS.P.z, GS.P.yaw);
      GS.P.x = t.x;
      GS.P.z = t.z;
      GS.P.yaw = t.yaw;
      GS.P.px = GS.P.x;
      GS.P.pz = GS.P.z;
      GS.P.vx = GS.P.vz = 0;
      GS.P.vy = 0;
      GS.P.alt = 0;
      GS.camYaw = GS.P.yaw;
      GS.P.y = Math.max(surfaceAt(GS.P.x, GS.P.z), WATER);
      for (let i = 0; i < 8; i++) puff(GS.P.x + (Math.random() - 0.5) * 3, GS.P.y + 0.3, GS.P.z + (Math.random() - 0.5) * 3);
      showHint("Voiture remise sur la route", 1800);
      return;
    }
    if (Math.hypot(GS.P.x - PK.x, GS.P.z - PK.z) < 8) {
      showHint("La voiture est juste l\xE0 \xB7 <kbd>F</kbd> pour monter", 2e3);
      return;
    }
    const fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), rx = Math.cos(GS.P.yaw), rz = -Math.sin(GS.P.yaw);
    const tries = [[fx2 * 8, fz * 8], [fx2 * 8 + rx * 5, fz * 8 + rz * 5], [fx2 * 8 - rx * 5, fz * 8 - rz * 5], [rx * 8, rz * 8], [-rx * 8, -rz * 8], [-fx2 * 9, -fz * 9], [fx2 * 14, fz * 14]];
    let spot = null;
    for (const [dx, dz] of tries) if (spotFree(GS.P.x + dx, GS.P.z + dz, 2.2)) {
      spot = [GS.P.x + dx, GS.P.z + dz];
      break;
    }
    if (!spot) spot = [GS.P.x + fx2 * 8, GS.P.z + fz * 8];
    const nearRoad = Math.abs(roadOffset(spot[0], spot[1])) < 26;
    let yaw = GS.P.yaw + Math.PI / 2;
    if (nearRoad) yaw = towToRoad(spot[0], spot[1], GS.P.yaw).yaw;
    placeCar(spot[0], spot[1], yaw);
    showHint("La voiture est arriv\xE9e \xB7 <kbd>F</kbd> pour monter", 2200);
  }
  function circlesPush(ox, oz, yaw, circles, rad) {
    const bx = Math.sin(yaw), bz = Math.cos(yaw);
    for (const c of circles) {
      const cx = ox + bx * c.z, cz = oz + bz * c.z, ex = GS.P.x - cx, ez = GS.P.z - cz, rr = c.r + FOOT_R, d2 = ex * ex + ez * ez;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 1e-3, nx = ex / d, nz = ez / d;
        GS.P.x += nx * (rr - d);
        GS.P.z += nz * (rr - d);
        return { nx, nz };
      }
    }
    return null;
  }
  function vehicleVsFoot(V, yaw, v) {
    const n = circlesPush(V.x, V.z, yaw, V.circles, 0);
    if (!n) return;
    if (Math.abs(v) > 3 && footHitCd <= 0 && !GS.gameOver) {
      footHitCd = 0.9;
      const k = Math.min(1, Math.abs(v) / 18);
      hurtPlayer(Math.min(75, 14 + Math.abs(v) * 3.2), "run");
      const fxv = -Math.sin(yaw) * Math.sign(v), fzv = -Math.cos(yaw) * Math.sign(v);
      footKn.x = fxv * (7 + 12 * k) + n.nx * 3;
      footKn.z = fzv * (7 + 12 * k) + n.nz * 3;
      GS.P.vy = 6 + 5 * k;
      bleed(GS.P.x, GS.P.y + 0.9, GS.P.z, 0.6, fxv * 8, fzv * 8);
      crunch(10 + Math.abs(v));
    }
  }
  function footVehicles(dt) {
    footHitCd -= dt;
    circlesPush(PK.x, PK.z, PK.yaw, PK_CIRCLES, 0);
    for (const T2 of traffic) {
      if (Math.abs(T2.x - GS.P.x) > 14 || Math.abs(T2.z - GS.P.z) > 14) continue;
      vehicleVsFoot(T2, T2.yaw, T2.v);
    }
    for (const o of GS.CITY.cars) {
      if (Math.abs(o.x - GS.P.x) > 14 || Math.abs(o.z - GS.P.z) > 14) continue;
      vehicleVsFoot(o, o.yaw, o.v);
    }
    for (const c of cops) {
      if (!c.dead && Math.abs(c.x - GS.P.x) < 14 && Math.abs(c.z - GS.P.z) < 14) vehicleVsFoot(c, c.yaw, c.v);
    }
  }
  function stepFoot(dt) {
    const dead = GS.gameOver;
    GS.P.px = GS.P.x;
    GS.P.pz = GS.P.z;
    if (!dead) GS.P.yaw += ((GS.isLeft() ? 1 : 0) - (GS.isRight() ? 1 : 0)) * 2.8 * dt;
    const fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw);
    const water2 = surfaceAt(GS.P.x, GS.P.z) < WATER - 0.3;
    let want = 0;
    if (!dead) {
      if (GS.isFwd() || GS.cruise) want = 1;
      else if (GS.isBack()) want = -1;
    }
    const sprint = want > 0 && !!keys.Tab && !GS.P.nitLock && GS.P.nit > 0 && !water2;
    if (GS.levOn) {
      GS.P.nit = 100;
      GS.P.nitLock = false;
    }
    if (sprint) {
      GS.P.nit = Math.max(0, GS.P.nit - 20 * dt);
      if (GS.P.nit <= 0) GS.P.nitLock = true;
    } else GS.P.nit = Math.min(100, GS.P.nit + 16 * dt);
    if (GS.P.nitLock && GS.P.nit >= 25) GS.P.nitLock = false;
    GS.nitOn = false;
    GS.steerVis += (0 - GS.steerVis) * Math.min(1, dt * 7);
    const top = (want > 0 ? sprint ? FOOT_SPRINT : FOOT_RUN : want < 0 ? -FOOT_BACK : 0) * (water2 ? 0.45 : 1);
    let vf = GS.P.vx * fx2 + GS.P.vz * fz;
    vf += clamp3(top - vf, -40 * dt, 32 * dt);
    GS.P.vx = fx2 * vf;
    GS.P.vz = fz * vf;
    const jump = !dead && !!keys.Space;
    if (jump && !footJumpHeld && GS.P.alt < 0.06 && !water2) GS.P.vy = FOOT_JUMP;
    footJumpHeld = jump;
    GS.P.vy -= FOOT_G * dt;
    GS.P.alt += GS.P.vy * dt;
    if (GS.P.alt <= 0) {
      GS.P.alt = 0;
      if (GS.P.vy < 0) GS.P.vy = 0;
    }
    const ox = GS.P.x, oz = GS.P.z;
    let tLeft = dt;
    const kx = footKn.x, kz = footKn.z;
    footKn.x *= Math.exp(-3.2 * dt);
    footKn.z *= Math.exp(-3.2 * dt);
    for (let g = 0; g < 8 && tLeft > 1e-5; g++) {
      const mx = GS.P.vx + kx, mz = GS.P.vz + kz, sp = Math.hypot(mx, mz), sub = sp > 1 ? Math.min(tLeft, 0.35 / sp) : tLeft;
      GS.P.x += mx * sub;
      GS.P.z += mz * sub;
      tLeft -= sub;
      GS.collideSolids();
    }
    footVehicles(dt);
    const gy = water2 ? WATER - 0.8 : Math.max(surfaceAt(GS.P.x, GS.P.z), WATER);
    if (Math.abs(gy - footGY) > 1.2) footGY = gy;
    else footGY += (gy - footGY) * Math.min(1, dt * 22);
    GS.P.y = footGY + GS.P.alt;
    parkPose();
    updateDamage(dt);
    GS.worldTick(dt);
    const spdH = Math.hypot(GS.P.x - ox, GS.P.z - oz) / Math.max(dt, 1e-4);
    GS.traveled += Math.hypot(GS.P.x - ox, GS.P.z - oz);
    animatePerson(avatar, dt, dead ? 0 : Math.min(spdH, 14) * (vf < -0.5 ? 0.8 : 1) * (water2 ? 0.6 : 1), 0, footFalling ? 1 : 0);
    if (water2 && Math.random() < dt * 5 && spdH > 1) puff(GS.P.x, WATER + 0.1, GS.P.z);
  }
  var PK, FOOT_RUN, FOOT_SPRINT, FOOT_BACK, FOOT_JUMP, FOOT_G, FOOT_R, avatar, footFalling, footJumpHeld, footGY, footHitCd, callCd, footKn, PK_CIRCLES, spotFree;
  var init_foot = __esm({
    "games/goofy/foot/foot.js"() {
      init_shared();
      init_audio2();
      init_fx2();
      init_people2();
      init_player_1();
      init_player_2();
      init_player_3();
      init_police();
      init_render_1();
      init_traffic2();
      init_world_1();
      init_world_2();
      init_world_4();
      PK = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
      GS.PK = PK;
      FOOT_RUN = 7.6;
      FOOT_SPRINT = 13.5;
      FOOT_BACK = 3.4;
      FOOT_JUMP = 9;
      FOOT_G = 26;
      FOOT_R = 0.5;
      avatar = buildPerson(LOOK_PLAYER);
      avatar.g.visible = false;
      scene.add(avatar.g);
      avatar.g.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      footFalling = false;
      footJumpHeld = false;
      footGY = 0;
      footHitCd = 0;
      callCd = 0;
      footKn = { x: 0, z: 0 };
      PK_CIRCLES = [{ z: -1.35, r: 1.05 }, { z: 0, r: 1.1 }, { z: 1.35, r: 1.05 }];
      GS.solidBlocked = solidBlocked;
      spotFree = (x, z, r) => surfaceAt(x, z) > WATER + 1.2 && !solidBlocked(x, z, r) && !GS.CITY.blocked(x, z, r);
      GS.boardCar = boardCar;
      GS.footFall = footFall;
      GS.toggleCar = toggleCar;
      GS.callCar = callCar;
    }
  });

  // games/goofy/cannon/cannon.js
  function refreshTurret() {
    for (const m of tParts) m.material = GS.levOn ? tGold : tMetal;
    tBars[2].visible = tBars[3].visible = GS.levOn;
  }
  function losClear(x1, y1, z1, x2, y2, z2) {
    const dx = x2 - x1, dz = z2 - z1, d = Math.hypot(dx, dz), n = Math.min(14, Math.ceil(d / 7));
    for (let i = 1; i < n; i++) {
      const u = i / n, x = x1 + dx * u, z = z1 + dz * u, y = y1 + (y2 - y1) * u;
      if (surfaceAt(x, z) > y + 0.4) return false;
      if (y < 9 && GS.CITY.blocked(x, z, 0.2)) return false;
    }
    return true;
  }
  function cnPick(bx, by, bz, range) {
    let best = null, bs = 1e9;
    const test = (kind, ref2, x, y, z, w) => {
      const d = Math.hypot(x - bx, z - bz);
      if (d > range || d < 3 || d * w >= bs) return;
      if (!losClear(bx, by, bz, x, y, z)) return;
      bs = d * w;
      best = { kind, ref: ref2, x, y, z, d };
    };
    for (const o of officers) if (o.state !== "dead" && o.state !== "in" && !(o.c && o.c.leave)) test("officer", o, o.x, o.y + 1.2, o.z, 0.85);
    for (const c of cops) if (!c.dead && !c.leave && c.state !== "abandon") test("cop", c, c.x, c.y + 0.9, c.z, 1);
    for (const E of ents) test("ent", E, E.x, E.y + Math.min(3, E.r * 0.9), E.z, E.kind === "boss" ? 0.9 : 1);
    return best;
  }
  function cnValid(t) {
    if (!t) return false;
    if (t.kind === "cop") return !t.ref.dead && cops.includes(t.ref);
    if (t.kind === "officer") return t.ref.state !== "dead" && officers.includes(t.ref);
    return ents.includes(t.ref);
  }
  function cnAim(t) {
    const r = t.ref;
    if (t.kind === "cop") {
      t.x = r.x;
      t.y = r.y + 0.9;
      t.z = r.z;
    } else if (t.kind === "officer") {
      t.x = r.x;
      t.y = r.y + 1.2;
      t.z = r.z;
    } else {
      t.x = r.x;
      t.y = r.y + Math.min(3, r.r * 0.9);
      t.z = r.z;
    }
  }
  function cnShoot(B2, bs, t) {
    const L = GS.levOn, slot = CN.bar++ % (L ? 4 : 2);
    const bx = slot & 1 ? 0.12 : -0.12, by = slot & 2 ? 0.12 : 0;
    const wy = B2.yaw + CN.yaw, el2 = CN.pitch, sw = Math.sin(wy), cw = Math.cos(wy);
    const zf = -0.3 - 0.96 * Math.cos(el2), yf = 0.12 + by + 0.96 * Math.sin(el2);
    const mx = bs.x + bx * cw + zf * sw, mz = bs.z - bx * sw + zf * cw, my = bs.y + yf;
    const sp = 0.3;
    addTracer(mx, my, mz, t.x + (Math.random() - 0.5) * sp, t.y + (Math.random() - 0.5) * sp, t.z + (Math.random() - 0.5) * sp);
    GS.pt(glow, mx, my, mz, 0, 0, 0, 0.2, 0.06, 1, 0.72, 0.3).k = 2;
    gunshot(0.9, true);
    CN.rec[slot] = 1;
    CN.shots++;
    const k = L ? 2.4 : 1;
    if (t.kind === "cop") hurtCop(t.ref, 14 * k);
    else if (t.kind === "officer") hurtOfficer(t.ref, 14 * k, "cannon");
    else {
      const i = ents.indexOf(t.ref);
      if (i >= 0) hurtEnt(t.ref, i, L ? 3 : 1);
    }
    for (let i = 0; i < 3; i++) GS.pt(GS.fire, t.x, t.y, t.z, (Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.06, 0.22, 1, 0.82, 0.35);
  }
  function cnLaunch(bs, t) {
    let n = 0;
    for (const q of missiles) {
      if (q.on) continue;
      q.on = true;
      q.age = 0;
      q.sm = 0;
      q.t = t.ref;
      q.kind = t.kind;
      q.tx = t.x;
      q.ty = t.y;
      q.tz = t.z;
      const s = n++ ? 1 : -1, dx = t.x - bs.x, dz = t.z - bs.z, d = Math.hypot(dx, dz) || 1;
      q.x = bs.x + s * 0.3;
      q.y = bs.y + 0.3;
      q.z = bs.z;
      const vx = dx / d * 14 + s * 6, vy = 22, vz = dz / d * 14, l = Math.hypot(vx, vy, vz);
      q.dx = vx / l;
      q.dy = vy / l;
      q.dz = vz / l;
      q.v = 38;
      if (n >= 2) break;
    }
    if (n) gunshot(1, true);
  }
  function cnMissiles(dt) {
    for (const q of missiles) {
      if (!q.on) continue;
      q.age += dt;
      if (q.t && cnValid({ kind: q.kind, ref: q.t })) {
        const r = q.t;
        q.tx = r.x;
        q.ty = (r.y || 0) + (q.kind === "ent" ? 1.5 : 1);
        q.tz = r.z;
      } else q.t = null;
      let wx = q.tx - q.x, wy = q.ty - q.y, wz = q.tz - q.z;
      const d = Math.hypot(wx, wy, wz) || 1;
      wx /= d;
      wy /= d;
      wz /= d;
      const k = Math.min(1, dt * (q.age < 0.25 ? 2 : 5.5));
      q.dx += (wx - q.dx) * k;
      q.dy += (wy - q.dy) * k;
      q.dz += (wz - q.dz) * k;
      const l = Math.hypot(q.dx, q.dy, q.dz) || 1;
      q.dx /= l;
      q.dy /= l;
      q.dz /= l;
      q.v = Math.min(80, q.v + 90 * dt);
      q.x += q.dx * q.v * dt;
      q.y += q.dy * q.v * dt;
      q.z += q.dz * q.v * dt;
      if ((q.sm -= dt) <= 0) {
        q.sm = 0.028;
        const p = GS.pt(smoke, q.x - q.dx * 0.5, q.y - q.dy * 0.5, q.z - q.dz * 0.5, 0, 0.3, 0, 0.17, 0.75, 0.82, 0.82, 0.8);
        p.gr = 1.2;
        GS.pt(GS.fire, q.x - q.dx * 0.35, q.y - q.dy * 0.35, q.z - q.dz * 0.35, 0, 0, 0, 0.1, 0.12, 1, 0.7, 0.25);
      }
      const close2 = Math.hypot(q.tx - q.x, q.ty - q.y, q.tz - q.z) < 2.6, ground3 = q.y < surfaceAt(q.x, q.z) + 0.3;
      if (close2 || ground3 || q.age > 3.6) {
        q.on = false;
        q.m.visible = false;
        const gy = Math.max(surfaceAt(q.x, q.z), q.y - 1.1);
        GS.createExplosion(q.x, gy, q.z, 1, true);
        crunch(16);
        GS.copsBlast(q.x, q.z, 8);
        for (let i = ents.length - 1; i >= 0; i--) {
          const E = ents[i];
          if (Math.hypot(E.x - q.x, E.z - q.z) < 9 + E.r * 0.5) hurtEnt(E, i, 3);
        }
      }
    }
  }
  function updateCannon(dt) {
    const has = GS.cannonOn || GS.levOn;
    turret.visible = has && !GS.carBurnt && !(GS.camMode === 0 && !GS.onFoot);
    if (!has || !GS.started) return;
    cnMissiles(dt);
    for (let i = 0; i < 4; i++) {
      CN.rec[i] = Math.max(0, CN.rec[i] - dt * 7);
      tBars[i].position.z = CN.rec[i] * 0.1;
    }
    if (GS.gameOver || GS.carBurnt) {
      CN.target = null;
      tLed.color.setHex(3806224);
      return;
    }
    const B2 = GS.onFoot ? GS.PK : GS.P, sn = Math.sin(B2.yaw), cs = Math.cos(B2.yaw);
    const bs = { x: B2.x + 0.62 * sn, y: B2.y + 1.58, z: B2.z + 0.62 * cs };
    CN.scan -= dt;
    CN.cd -= dt;
    CN.msl -= dt;
    if (!cnValid(CN.target)) CN.target = null;
    if (CN.scan <= 0 || !CN.target) {
      CN.scan = 0.15;
      CN.target = cnPick(bs.x, bs.y, bs.z, GS.levOn ? 150 : 80);
    }
    const t = CN.target, spd = GS.levOn ? 13 : 8;
    let wantYaw, wantPitch;
    if (t) {
      cnAim(t);
      const dx = t.x - bs.x, dz = t.z - bs.z, d = Math.hypot(dx, dz) || 1;
      wantYaw = normAngle(Math.atan2(-dx, -dz) - B2.yaw);
      wantPitch = clamp3(Math.atan2(t.y - bs.y, d), -0.25, 0.7);
      t.d = d;
    } else {
      CN.idle += dt;
      wantYaw = 0.5 * Math.sin(CN.idle * 0.8);
      wantPitch = 0;
    }
    const turn = t ? spd : 1.6, dyaw = normAngle(wantYaw - CN.yaw);
    CN.yaw = normAngle(CN.yaw + clamp3(dyaw, -turn * dt, turn * dt));
    CN.pitch += clamp3(wantPitch - CN.pitch, -turn * dt, turn * dt);
    tYaw.rotation.y = CN.yaw;
    tPitch.rotation.x = CN.pitch;
    tLed.color.setHex(t ? 16726830 : 3530864);
    if (t && Math.abs(dyaw) < 0.14 && CN.cd <= 0) {
      CN.cd = GS.levOn ? 0.085 : 0.26;
      cnShoot(B2, bs, t);
      if (GS.levOn && CN.msl <= 0 && t.d > 10) {
        CN.msl = 2.2;
        cnLaunch(bs, t);
      }
    }
  }
  function syncCannon(ox, oz) {
    for (const q of missiles) {
      q.m.visible = q.on;
      if (q.on) {
        q.m.position.set(q.x - ox, q.y, q.z - oz);
        q.m.lookAt(q.x + q.dx - ox, q.y + q.dy, q.z + q.dz - oz);
      }
    }
  }
  function buyCannon() {
    GS.cannonOn = true;
    refreshTurret();
    showHint("Canon install\xE9 \xB7 il tire seul sur la police et les ennemis", 3600);
  }
  function buyBolide() {
    GS.levOn = true;
    GS.cannonOn = true;
    paintCar2();
    refreshTurret();
    showHint("Bolide X \xB7 rien ne peut plus te d\xE9truire", 3600);
  }
  var CN, missiles, tMetal, tGold, tDark, tLed, turret, tYaw, tPitch, tParts, tBars, missileGeo, BOLIDE_HOURS;
  var init_cannon = __esm({
    "games/goofy/cannon/cannon.js"() {
      init_shared();
      init_config();
      init_audio2();
      init_bosses();
      init_fx2();
      init_player_1();
      init_player_3();
      init_police();
      init_render_1();
      init_tools();
      init_world_1();
      GS.levOn = !!save.lev;
      GS.cannonOn = !!save.cannon || GS.levOn;
      CN = { shots: 0, target: null, yaw: 0, pitch: 0, cd: 0, scan: 0, bar: 0, msl: 2, rec: [0, 0, 0, 0], idle: 0 };
      missiles = [];
      tMetal = useEnv(new THREE.MeshStandardMaterial({ color: 4870749, roughness: 0.38, metalness: 0.78 }), 1);
      tGold = useEnv(new THREE.MeshStandardMaterial({ color: 16757568, roughness: 0.22, metalness: 1, emissive: 3810304 }), 1.2);
      tDark = new THREE.MeshLambertMaterial({ color: 2369582 });
      tLed = new THREE.MeshBasicMaterial({ color: 3530864 });
      turret = new THREE.Group();
      tYaw = new THREE.Group();
      tPitch = new THREE.Group();
      tParts = [];
      tBars = [];
      {
        const G3 = (geo, x, y, z, rx, ry, rz) => xform(GS.plain(geo), x, y, z, rx, ry, rz);
        const base = new THREE.Mesh(GS.mergeGeos([G3(new THREE.BoxGeometry(0.52, 0.035, 0.52), 0, 0.018, 0), G3(new THREE.CylinderGeometry(0.2, 0.23, 0.09, 20), 0, 0.08, 0)]), tDark);
        base.castShadow = true;
        turret.add(base);
        tYaw.position.y = 0.13;
        turret.add(tYaw);
        const head2 = new THREE.Mesh(GS.mergeGeos([
          G3(new THREE.BoxGeometry(0.46, 0.2, 0.5), 0, 0.1, 0),
          G3(new THREE.BoxGeometry(0.36, 0.05, 0.4), 0, 0.225, 0.04),
          G3(new THREE.BoxGeometry(0.09, 0.15, 0.3), -0.275, 0.09, 0.06),
          G3(new THREE.BoxGeometry(0.09, 0.15, 0.3), 0.275, 0.09, 0.06),
          G3(new THREE.BoxGeometry(0.34, 0.1, 0.1), 0, 0.12, -0.28)
        ]), tMetal);
        head2.castShadow = true;
        tYaw.add(head2);
        tParts.push(head2);
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), tLed);
        led.position.set(0.13, 0.28, 0.14);
        tYaw.add(led);
        tPitch.position.set(0, 0.12, -0.3);
        tYaw.add(tPitch);
        const shroud = new THREE.Mesh(GS.mergeGeos([G3(new THREE.BoxGeometry(0.34, 0.1, 0.26), 0, 0, 0), G3(new THREE.BoxGeometry(0.34, 0.1, 0.26), 0, 0.12, 0)]), tMetal);
        shroud.castShadow = true;
        tPitch.add(shroud);
        tParts.push(shroud);
        for (let i = 0; i < 4; i++) {
          const x = i & 1 ? 0.12 : -0.12, y = i & 2 ? 0.12 : 0;
          const g = new THREE.Group();
          g.position.set(x, y, 0);
          tPitch.add(g);
          const barrel = new THREE.Mesh(GS.mergeGeos([
            G3(new THREE.CylinderGeometry(0.032, 0.036, 0.92, 10), 0, 0, -0.5, Math.PI / 2, 0, 0),
            G3(new THREE.BoxGeometry(0.085, 0.085, 0.1), 0, 0, -0.96)
          ]), tMetal);
          barrel.castShadow = true;
          g.add(barrel);
          tParts.push(barrel);
          tBars.push(g);
        }
        turret.visible = false;
        const mount = (v) => {
          v.group.add(turret);
          turret.position.set(0, v.dims.height + 0.08, v.dims.zFront * 0.15 + 0.4);
        };
        GS.carAttachments.push(mount);
        mount(GS.veh);
      }
      refreshTurret();
      missileGeo = GS.mergeGeos([
        xform(GS.plain(new THREE.CylinderGeometry(0.065, 0.065, 0.55, 8)), 0, 0, 0, Math.PI / 2, 0, 0),
        xform(GS.plain(new THREE.ConeGeometry(0.065, 0.22, 8)), 0, 0, 0.385, Math.PI / 2, 0, 0),
        xform(GS.plain(new THREE.BoxGeometry(0.26, 0.016, 0.15)), 0, 0, -0.2),
        xform(GS.plain(new THREE.BoxGeometry(0.016, 0.26, 0.15)), 0, 0, -0.2)
      ]);
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(missileGeo, tGold);
        m.visible = false;
        m.frustumCulled = false;
        scene.add(m);
        missiles.push({ m, on: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1, v: 0, age: 0, t: null, tx: 0, ty: 0, tz: 0, sm: 0 });
      }
      GS.buyCannon = buyCannon;
      BOLIDE_HOURS = 5;
      GS.bolideGate = () => (save.playT || 0) / 3600 >= BOLIDE_HOURS ? "" : "en vente apr\xE8s " + BOLIDE_HOURS + " h de jeu (" + ((save.playT || 0) / 3600).toFixed(1) + " h)";
      GS.buyBolide = buyBolide;
    }
  });

  // games/goofy/economy/economy-3.js
  function setDifficulty() {
    GS.level = levelOf(GS.points);
    GS.diff = 1 + 0.22 * (GS.level - 1);
    GS.speedK = 1 + 0.05 * (GS.level - 1);
    GS.heatK = 1 + 0.12 * (GS.level - 1);
    GS.rewardK = 1 + 0.12 * (GS.level - 1);
  }
  function rows() {
    list.textContent = "";
    cars.forEach((f, i) => {
      const owned2 = f.id === "evo" || save.cars.includes(f.id), here = save.car === f.id, locked = GS.level < levelNeeded(f);
      const li = document.createElement("li");
      li.className = "rw-row" + (i === cur ? " cur" : "") + (locked && !owned2 ? " lock" : "");
      const n = document.createElement("span");
      n.textContent = f.id === "evo" ? "Ma voiture \xB7 " + OWN[GS.evo].nom : f.name;
      const r = document.createElement("i");
      r.textContent = tierOf(f).nom;
      r.style.color = tierOf(f).color;
      const p = document.createElement("b");
      p.className = "rw-val";
      p.textContent = here ? "Choisie" : owned2 ? "\xC0 toi" : locked ? "Niveau " + levelNeeded(f) : fmt3(priceOf(f)) + " $";
      li.append(n, r, p);
      li.onclick = () => {
        cur = i;
        act();
      };
      list.appendChild(li);
    });
    const sel = list.children[cur];
    if (sel) sel.scrollIntoView({ block: "nearest" });
    $("gar-lead").textContent = cars[cur].name + " \xB7 moteur " + cars[cur].stats.engine + " \xB7 blindage " + cars[cur].stats.protection + " \xB7 vie " + cars[cur].stats.life + "   \u2014   Argent : " + fmt3(GS.money) + " $ \xB7 Niveau " + GS.level;
  }
  function act() {
    const f = cars[cur], owned2 = f.id === "evo" || save.cars.includes(f.id);
    if (!owned2) {
      if (GS.level < levelNeeded(f)) {
        host.ctx.ui.toast("Niveau " + levelNeeded(f) + " requis", { kind: "bad", duration: 1400 });
        rows();
        return;
      }
      const c = priceOf(f);
      if (GS.money < c) {
        host.ctx.ui.toast("Il faut " + fmt3(c) + " $", { kind: "bad", duration: 1400 });
        rows();
        return;
      }
      GS.money -= c;
      GS.setMoney();
      save.cars.push(f.id);
      host.ctx.ui.toast(f.name + " d\xE9bloqu\xE9e !", { kind: "good", duration: 1800 });
    }
    save.car = f.id;
    swapModel(f.id);
    GS.carStep = lvOf(f.id);
    GS.carHp = Math.min(GS.carHp, GS.maxCarHp());
    GS.saveSoon();
    rows();
    paintProgress();
  }
  function openGarage() {
    if (!GS.started || GS.gameOver || GS.onFoot || GS.modalOpen) return;
    gar.hidden = false;
    GS.modalOpen = true;
    rows();
  }
  function closeGarage() {
    gar.hidden = true;
    GS.modalOpen = false;
  }
  function paintProgress() {
    const hrs = Math.min(EVO_HOURS, (save.playT || 0) / 3600), hKey = Math.floor(hrs * 10);
    const f0 = cars.find((x) => x.id === save.car), f = f0 && f0.id === "evo" ? { name: "Ma voiture (" + OWN[GS.evo].nom + ")" } : f0, t = "Niveau " + GS.level + " \xB7 " + fmt3(GS.points) + " pts|" + GS.carStep + "|" + (f ? f.name : "") + "|" + GS.money + "|" + hKey;
    if (t === lastPg) return;
    lastPg = t;
    const next = GS.carStep >= STEP_MAX ? "maximum" : fmt3(stepCost(GS.carStep)) + " $";
    $("pgr").innerHTML = "<div><b>Niveau " + GS.level + "</b> \xB7 " + fmt3(GS.points) + " pts</div><div><kbd>U</kbd> Am\xE9liorer " + GS.carStep + "/" + STEP_MAX + " \xB7 " + next + "</div><div><kbd>K</kbd> Voitures \xB7 " + (f ? f.name : "") + "</div>" + (GS.evo < 2 ? "<div>Voiture jaune : " + GS.carStep + "/" + STEP_MAX + " \xB7 " + hrs.toFixed(1) + " / " + EVO_HOURS + " h</div>" : "");
    GS.levelTxt = "Niveau " + GS.level + " \xB7 " + fmt3(GS.points) + " pts";
  }
  function checkEvolution() {
    const want = lvOf("evo") >= STEP_MAX && (save.playT || 0) >= EVO_HOURS * 3600 ? 2 : lvOf("evo") >= 3 ? 1 : 0;
    if (want <= GS.evo) return;
    GS.evo = want;
    save.evo = want;
    GS.saveSoon();
    host.ctx.ui.toast("Ta voiture \xE9volue : " + OWN[want].nom + " !", { kind: "good", duration: 3200 });
    showHint("\xC9VOLUTION \xB7 " + OWN[want].nom, 3e3);
    refreshOwn();
  }
  function raw(f, lv, eq) {
    const s = specOf(f), h3 = s.handling || {}, eng = s.stats.engine || 3, P2 = { ...PRESETS2.goofy, kSpeed: (h3.speed ?? 1) * (0.94 + 0.03 * eng), kAccel: (h3.accel ?? 1) * (0.9 + 0.05 * eng) };
    const kS = P2.kSpeed * (eq.lev ? 1.2 : 1) * (eq.engine ? 1.12 : 1) * (1 + 0.035 * lv), kA = P2.kAccel * (eq.engine ? 1.25 : 1) * (1 + 0.06 * lv);
    return { speed: P2.maxRoad * kS * 3.6, power: P2.accel * kA * (eq.cannon || eq.lev ? 1.15 : 1), life: 46 + 18 * (s.stats.life || 3) + (eq.armor ? 50 : 0) + 15 * lv, nitro: P2.nitroAccel * kA * P2.nitroMax * kS };
  }
  function buyCar(f) {
    if (owned(f)) return true;
    if (GS.level < levelNeeded(f)) {
      host.ctx.ui.toast("Niveau " + levelNeeded(f) + " requis", { kind: "bad", duration: 1400 });
      return false;
    }
    const c = priceOf(f);
    if (GS.money < c) {
      host.ctx.ui.toast("Il faut " + fmt3(c) + " $", { kind: "bad", duration: 1400 });
      return false;
    }
    GS.money -= c;
    GS.setMoney();
    save.cars.push(f.id);
    host.ctx.ui.toast(f.name + " d\xE9bloqu\xE9e !", { kind: "good", duration: 1800 });
    GS.saveSoon();
    return true;
  }
  function selectCar(f) {
    if (!owned(f)) return false;
    save.car = f.id;
    swapModel(f.id);
    GS.carStep = lvOf(f.id);
    GS.carHp = Math.min(GS.carHp, GS.maxCarHp());
    GS.saveSoon();
    paintProgress();
    return true;
  }
  function garageEffect(e) {
    const f = cars.find((c) => c.id === save.car) || cars[0], lv = lvOf(f.id), eq = curEq(), a = { ...eq, [e.id]: false }, b = { ...eq, [e.id]: true };
    const A = norm4(raw(f, lv, a)), B2 = norm4(raw(f, lv, b)), o = {};
    for (const k in A) if (B2[k] !== A[k]) o[k] = B2[k] - A[k];
    return o;
  }
  var fmt3, LEVEL_AT, levelOf, STEP_MAX, EVO_HOURS, stepCost, lvOf, TIERS3, tierOf, cars, priceOf, levelNeeded, cur, gar, list, lastPg, spawnT, saveT, EQUIP, hasEq, specOf, REF, ref, norm4, curEq, tierIdx, owned, sortedCars;
  var init_economy_3 = __esm({
    "games/goofy/economy/economy-3.js"() {
      init_shared();
      init_config();
      init_vehicles();
      init_economy_2();
      init_player_1();
      fmt3 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      LEVEL_AT = [0, 400, 1200, 3e3, 7e3, 15e3, 32e3, 7e4, 15e4, 32e4];
      levelOf = (p) => {
        let l = 1;
        for (let i = 1; i < LEVEL_AT.length; i++) if (p >= LEVEL_AT[i]) l = i + 1;
        return l;
      };
      GS.levelOf = levelOf;
      GS.points = save.points || 0;
      setDifficulty();
      GS.addPoints = (n) => {
        GS.points += n;
        save.points = GS.points;
        const l = levelOf(GS.points);
        if (l > GS.level) {
          setDifficulty();
          host.ctx.ui.toast("Niveau " + l + " ! Les monstres montent aussi.", { kind: "good", duration: 2600 });
          showHint("NIVEAU " + l, 2600);
          paintProgress();
        }
      };
      STEP_MAX = 8;
      EVO_HOURS = 5;
      stepCost = (n) => Math.round(300 * Math.pow(2, n));
      if (!save.carLv || typeof save.carLv !== "object") save.carLv = {};
      if (save.step && !save.carLv.evo) save.carLv.evo = save.step;
      lvOf = (id) => Math.min(STEP_MAX, save.carLv[id] || 0);
      GS.carStep = lvOf(save.car || "evo");
      GS.carHp = GS.maxCarHp();
      GS.buyUpgrade = () => {
        if (!GS.started || GS.gameOver) return;
        if (GS.carStep >= STEP_MAX) {
          host.ctx.ui.toast("Voiture au maximum !", { kind: "good", duration: 1400 });
          return;
        }
        const c = stepCost(GS.carStep);
        if (GS.money < c) {
          host.ctx.ui.toast("Il faut " + fmt3(c) + " $", { kind: "bad", duration: 1400 });
          return;
        }
        GS.money -= c;
        GS.setMoney();
        GS.carStep++;
        save.carLv[save.car || "evo"] = GS.carStep;
        GS.carHp = Math.min(GS.maxCarHp(), GS.carHp + 15);
        host.ctx.ui.toast("Voiture : \xE9tape " + GS.carStep + " / " + STEP_MAX + " (plus rapide, plus solide)", { kind: "good", duration: 2200 });
        GS.saveSoon();
        paintProgress();
      };
      TIERS3 = [
        { id: "common", nom: "Commune", color: "#c9ced6", base: 600, lvl: 1 },
        { id: "rare", nom: "Rare", color: "#4aa3ff", base: 5e3, lvl: 3 },
        { id: "epic", nom: "\xC9pique", color: "#b060ff", base: 25e3, lvl: 5 },
        { id: "mythic", nom: "Mythique", color: "#ff4d6d", base: 7e4, lvl: 7 },
        { id: "legendary", nom: "L\xE9gendaire", color: "#ffb02e", base: 16e4, lvl: 9 }
      ];
      tierOf = (f) => TIERS3[{ common: 0, rare: 1, epic: 2 }[f.rarity] ?? (f.stats.engine + f.stats.protection + f.stats.life >= 12 ? 4 : 3)];
      cars = [{ id: "evo", name: "Ma voiture", rarity: "common", stats: { engine: 2, protection: 2, life: 3 } }].concat(listVehicles());
      priceOf = (f) => Math.round(tierOf(f).base * (0.6 + (f.stats.engine + f.stats.protection + f.stats.life) / 10) / 50) * 50;
      levelNeeded = (f) => tierOf(f).lvl;
      if (!Array.isArray(save.cars)) save.cars = [];
      if (!save.car || save.car !== "evo" && !save.cars.includes(save.car)) save.car = "evo";
      cur = Math.max(0, cars.findIndex((f) => f.id === save.car));
      gar = $("garage");
      list = $("gar-list");
      GS.toggleGarage = () => gar.hidden ? openGarage() : closeGarage();
      $("gar-close").onclick = closeGarage;
      addEventListener("keydown", (e) => {
        if (gar.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
        const k = (e.key || "").toLowerCase();
        const up = k === "arrowup" || k === "z", down = k === "arrowdown" || k === "s";
        if (k === "k" || k === "escape") {
          e.stopImmediatePropagation();
          e.preventDefault();
          if (!e.repeat) closeGarage();
        } else if (up || down) {
          e.stopImmediatePropagation();
          e.preventDefault();
          cur = (cur + (down ? 1 : -1) + cars.length) % cars.length;
          rows();
        } else if (k === "enter" || k === " ") {
          e.stopImmediatePropagation();
          e.preventDefault();
          if (!e.repeat) act();
        }
      }, true);
      lastPg = "";
      paintProgress();
      spawnT = 0;
      saveT = 0;
      GS.stuntMoney = (amount, source) => GS.addMoney(Math.round(amount), source === "jump" ? "Saut" : source === "trick" ? "Figure" : "Route");
      GS.stuntLand = (e) => {
        const len = Math.round(e.distance || 0);
        if (e.counted && len > (save.bestJump || 0)) {
          save.bestJump = len;
          host.ctx.ui.toast("Record de saut : " + len + " m", { kind: "good", duration: 2e3 });
          GS.saveSoon();
        }
      };
      GS.checkEvolution = checkEvolution;
      GS.tickProgress = (dt) => {
        if (!GS.started || GS.gameOver) return;
        save.playT = (save.playT || 0) + dt;
        saveT += dt;
        if (saveT > 30) {
          saveT = 0;
          GS.saveSoon();
        }
        checkEvolution();
        const b = GS.curBiome;
        if (b >= 0 && b < 10) {
          save.biomes = save.biomes || [];
          if (!save.biomes.includes(b)) {
            save.biomes.push(b);
            GS.saveSoon();
          }
        }
        if (GS.tickWildlife) GS.tickWildlife(dt);
        spawnT += dt;
        const every = Math.max(25, 95 - 8 * GS.level);
        if (GS.level >= 2 && spawnT > every) {
          spawnT = 0;
          GS.spawnWild();
        }
        paintProgress();
      };
      GS.shopDirty = true;
      EQUIP = [
        // équipements de la boutique (SHOP) : les effets sont ceux du jeu (player-1 / player-3 / cannon)
        { id: "armor", shop: "Blindage", icon: "shield", effect: { life: 50 } },
        { id: "engine", shop: "Moteur renforc\xE9", icon: "engine", effect: { speed: 1.12, power: 1.25 } },
        { id: "cannon", shop: "Canon automatique", icon: "fire", effect: { power: 1 } },
        { id: "lev", shop: "Bolide X", icon: "car", effect: { speed: 1.2, life: 400 } }
      ];
      hasEq = (id) => id === "armor" ? GS.armorOn : id === "engine" ? GS.engineOn : id === "cannon" ? GS.cannonOn : GS.levOn;
      specOf = (f) => vehicleInfo(f.id === "evo" ? OWN[GS.evo].model : f.id);
      REF = null;
      ref = () => REF || (REF = (() => {
        const r = { speed: 1, power: 1, life: 1, nitro: 1 };
        for (const f of cars) {
          const x = raw(f, STEP_MAX, { armor: 1, engine: 1, cannon: 1, lev: 1 });
          for (const k in r) r[k] = Math.max(r[k], x[k]);
        }
        return r;
      })());
      norm4 = (x) => {
        const R2 = ref(), o = {};
        for (const k in R2) o[k] = Math.max(0, Math.min(100, Math.round(100 * x[k] / R2[k])));
        return o;
      };
      curEq = () => ({ armor: GS.armorOn, engine: GS.engineOn, cannon: GS.cannonOn, lev: GS.levOn });
      tierIdx = (f) => TIERS3.indexOf(tierOf(f));
      owned = (f) => f.id === "evo" || save.cars.includes(f.id);
      sortedCars = () => cars.slice().sort((a, b) => tierIdx(a) - tierIdx(b) || priceOf(a) - priceOf(b));
      GS.garage = () => {
        const view = () => ({
          cash: GS.money,
          vehicleId: save.car,
          vehicles: sortedCars().map((f) => {
            const lv = lvOf(f.id), eq = curEq(), o = owned(f);
            return {
              id: f.id,
              name: f.id === "evo" ? "Ma voiture \xB7 " + OWN[GS.evo].nom : f.name,
              rarity: tierOf(f).id,
              color: tierOf(f).color,
              price: o ? 0 : priceOf(f),
              owned: o,
              locked: !o && GS.level < levelNeeded(f),
              note: !o && GS.level < levelNeeded(f) ? "Niveau " + levelNeeded(f) : "",
              level: lv,
              maxLevel: STEP_MAX,
              upgradePrice: lv >= STEP_MAX ? 0 : stepCost(lv),
              stats: norm4(raw(f, lv, eq)),
              statsNext: lv >= STEP_MAX ? void 0 : norm4(raw(f, lv + 1, eq))
            };
          }),
          equipment: EQUIP.map((e) => {
            const it = SHOP.find((s) => s.n === e.shop), g = it && it.gate ? it.gate() : "";
            return { id: e.id, name: e.shop, icon: e.icon, price: it ? typeof it.cost === "function" ? it.cost() : it.cost : 0, owned: !!hasEq(e.id), equipped: !!hasEq(e.id), effect: garageEffect(e), note: !hasEq(e.id) && g ? String(g) : "" };
          })
        });
        return {
          ...view(),
          onBuyVehicle: (v) => {
            const f = cars.find((c) => c.id === v.id);
            return !!f && !owned(f) && buyCar(f);
          },
          onSelectVehicle: (v) => {
            const f = cars.find((c) => c.id === v.id);
            return !!f && selectCar(f);
          },
          onUpgrade: (v) => {
            const f = cars.find((c) => c.id === v.id);
            if (!f || !owned(f)) return false;
            if (save.car !== f.id) selectCar(f);
            const n = GS.carStep;
            GS.buyUpgrade();
            return GS.carStep > n;
          },
          onBuyEquip: (e) => {
            const i = SHOP.findIndex((s) => s.n === e.name);
            if (i < 0 || hasEq(e.id)) return false;
            GS.buyShop(i);
            return !!hasEq(e.id);
          },
          onEquip: () => false,
          // les équipements de Goofy sont permanents une fois achetés
          refresh: view
        };
      };
      GS.cheatUnlockAll = () => {
        for (const f of cars) if (f.id !== "evo" && !save.cars.includes(f.id)) save.cars.push(f.id);
        for (const f of cars) save.carLv[f.id] = STEP_MAX;
        GS.carStep = lvOf(save.car);
        if (GS.points < LEVEL_AT[LEVEL_AT.length - 1]) GS.addPoints(LEVEL_AT[LEVEL_AT.length - 1] - GS.points);
        if (!GS.armorOn) GS.buyArmor();
        if (!GS.engineOn) GS.buyEngine();
        if (!GS.cannonOn) GS.buyCannon();
        GS.levOn = true;
        save.lev = true;
        GS.evo = 2;
        save.evo = 2;
        refreshOwn();
        GS.carHp = GS.maxCarHp();
        GS.shopDirty = true;
        paintCar();
        paintProgress();
        GS.saveSoon();
        host.ctx.ui.toast("Tout est d\xE9bloqu\xE9", { kind: "good", duration: 2e3 });
      };
    }
  });

  // games/goofy/ui/ui-1.js
  function persist() {
    host.ctx.save.set("cheats", { vmax: GS.cheat.vmax, god: GS.cheat.god, nitro: GS.cheat.nitro, nopolice: GS.cheat.nopolice, fly: GS.cheat.fly });
  }
  function applyLevel() {
    GS.levOn = !!save.lev;
    GS.cannonOn = !!save.cannon || GS.levOn;
    GS.shopDirty = true;
    paintCar2();
  }
  function say(t) {
    $2("ch-msg").textContent = t;
  }
  function paint2() {
    $2("ch-moneyv").textContent = fmt4($2("ch-money").value) + " $";
    $2("ch-vmaxv").textContent = +$2("ch-vmax").value ? $2("ch-vmax").value + " km/h" : "normale";
  }
  function build() {
    built = true;
    $2("ch-vmax").value = GS.cheat.vmax;
    $2("ch-god").checked = GS.cheat.god;
    $2("ch-nitro").checked = GS.cheat.nitro;
    $2("ch-nopolice").checked = GS.cheat.nopolice;
    $2("ch-money").value = Math.min(1e7, GS.money);
    $2("ch-disco").onclick = () => {
      if (!GS.started) {
        say("Lance la partie d\u2019abord (Jouer).");
        return;
      }
      close();
      GS.spawnGoofy("disco");
    };
    panel.querySelectorAll("[data-m]").forEach((b) => b.onclick = () => {
      $2("ch-money").value = b.dataset.m;
      paint2();
    });
    panel.querySelectorAll("[data-v]").forEach((b) => b.onclick = () => {
      $2("ch-vmax").value = b.dataset.v;
      GS.cheat.vmax = +b.dataset.v;
      persist();
      paint2();
      say("Vitesse enregistr\xE9e.");
    });
    $2("ch-money").addEventListener("input", paint2);
    $2("ch-givemoney").onclick = () => {
      GS.money = Math.min(1e7, +$2("ch-money").value);
      GS.setMoney();
      GS.saveSoon();
      say("Argent : " + fmt4(GS.money) + " $");
    };
    $2("ch-vmax").addEventListener("input", () => {
      GS.cheat.vmax = +$2("ch-vmax").value;
      persist();
      paint2();
    });
    for (const [id, key] of [["ch-god", "god"], ["ch-nitro", "nitro"], ["ch-nopolice", "nopolice"]]) $2(id).addEventListener("input", () => {
      GS.cheat[key] = $2(id).checked;
      persist();
    });
    $2("ch-remlev").onclick = () => {
      save.lev = false;
      save.cannon = false;
      host.ctx.save.set("progress", { ...save });
      persist();
      applyLevel();
      say("Bolide X et canon retir\xE9s.");
    };
    panel.querySelectorAll("[data-evo]").forEach((b) => b.onclick = () => {
      GS.evo = +b.dataset.evo;
      save.evo = GS.evo;
      GS.saveSoon();
      refreshOwn();
      say("Voiture : " + b.textContent + ".");
    });
    $2("ch-biomemon").onclick = () => {
      if (!GS.started) {
        say("Lance la partie d\u2019abord (Jouer).");
        return;
      }
      close();
      GS.spawnBiomeMonster();
    };
    const needGame = () => {
      if (GS.started && GS.sky) return true;
      say("Lance la partie d\u2019abord (Jouer).");
      return false;
    };
    $2("ch-unlock").onclick = () => {
      if (!GS.started) {
        say("Lance la partie d\u2019abord (Jouer).");
        return;
      }
      GS.cheatUnlockAll();
      say("Tout est d\xE9bloqu\xE9.");
    };
    const WX = [["clear", "D\xE9gag\xE9"], ["partly", "\xC9claircies"], ["cloudy", "Nuageux"], ["overcast", "Couvert"], ["fog", "Brouillard"], ["rain", "Pluie"], ["storm", "Orage"], ["snow", "Neige"]];
    for (const [k, lab] of WX) {
      const b = document.createElement("button");
      b.className = "rw-btn rw-btn--small";
      b.textContent = lab;
      b.onclick = () => {
        if (!needGame()) return;
        GS.sky.weather.set(k, { duration: 3 });
        GS.sky.weather.auto(false);
        $2("ch-wauto").checked = false;
        say("M\xE9t\xE9o : " + lab + ".");
      };
      $2("ch-weather").appendChild(b);
    }
    $2("ch-wauto").addEventListener("input", () => {
      if (GS.sky) GS.sky.weather.auto($2("ch-wauto").checked);
    });
    const setHour = (h3) => {
      if (!needGame()) return;
      GS.sky.setTime(h3);
      $2("ch-hour").value = h3;
      $2("ch-hourv").textContent = h3 + " h";
    };
    $2("ch-hour").addEventListener("input", () => setHour(+$2("ch-hour").value));
    panel.querySelectorAll("[data-h]").forEach((b) => b.onclick = () => setHour(+b.dataset.h));
    $2("ch-hfreeze").addEventListener("input", () => {
      if (GS.sky) GS.sky.setTimeScale($2("ch-hfreeze").checked ? 0 : 1);
    });
    $2("ch-fly").checked = GS.cheat.fly;
    $2("ch-fly").addEventListener("input", () => {
      GS.cheat.fly = $2("ch-fly").checked;
      persist();
      say(GS.cheat.fly ? "Vol permanent activ\xE9." : "Vol permanent coup\xE9 (E pour voler).");
    });
    for (const v of listVehicles()) {
      const o = document.createElement("option");
      o.value = v.id;
      o.textContent = v.name || v.id;
      $2("ch-vsel").appendChild(o);
    }
    $2("ch-vspawn").onclick = () => {
      if (!GS.started) {
        say("Lance la partie d\u2019abord (Jouer).");
        return;
      }
      swapModel($2("ch-vsel").value);
      say("V\xE9hicule : " + $2("ch-vsel").selectedOptions[0].textContent + ".");
    };
    $2("ch-close").onclick = close;
    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
    paint2();
  }
  function open() {
    if (!built) build();
    $2("ch-money").value = Math.min(1e7, GS.money);
    paint2();
    say("");
    panel.hidden = false;
    GS.modalOpen = true;
    $2("ch-close").focus({ preventScroll: true });
    panel.scrollTop = 0;
  }
  function close() {
    panel.hidden = true;
    GS.modalOpen = false;
  }
  var $2, fmt4, panel, built;
  var init_ui_1 = __esm({
    "games/goofy/ui/ui-1.js"() {
      init_shared();
      init_player_1();
      init_vehicles();
      init_player_3();
      $2 = (id) => document.getElementById(id);
      fmt4 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      panel = $2("cheats");
      built = false;
      GS.openCheats = open;
    }
  });

  // games/goofy/player/player-4.js
  function collideSolids() {
    let best = null;
    const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
    const air = GS.flying || GS.P.alt > 1.5, yb = GS.P.y;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = chunks.get(pcx + dx + "," + (pcz + dz));
      if (!c) continue;
      for (const t of c.solids) {
        let rad = t.r;
        if (t.air && !air) continue;
        if (air) {
          const rel = yb - t.h;
          if (rel > t.ct) continue;
          if (rel + 1.3 > t.cb && t.cr > rad) rad = t.cr;
        }
        const ex = GS.P.x - t.x, ez = GS.P.z - t.z, rr = rad + (GS.onFoot ? 0.5 : 1.3), d2 = ex * ex + ez * ez;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 1e-3, nx = ex / d, nz = ez / d;
        GS.P.x += nx * (rr - d);
        GS.P.z += nz * (rr - d);
        const vn_ = GS.P.vx * nx + GS.P.vz * nz;
        if (vn_ < 0) {
          GS.P.vx -= 1.25 * vn_ * nx;
          GS.P.vz -= 1.25 * vn_ * nz;
          if (!best || -vn_ > best.sev) best = { sev: -vn_, nx, nz, t };
        }
      }
    }
    return best;
  }
  function obstacleClearance(fx2, fz, shh) {
    const reach = clamp3(Math.hypot(GS.P.vx, GS.P.vz) * 0.6 + 30, 40, 130);
    const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
    let need = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = chunks.get(pcx + dx + "," + (pcz + dz));
      if (!c) continue;
      for (const t of c.solids) {
        const ax = t.x - GS.P.x, az = t.z - GS.P.z, along = ax * fx2 + az * fz;
        if (along < -t.cr - 3 || along > reach + t.cr) continue;
        if (Math.abs(ax * fz - az * fx2) > t.cr + 2.4) continue;
        need = Math.max(need, t.h + t.ct + 1.6 - shh);
      }
    }
    return need;
  }
  function step(dt) {
    GS.time += dt;
    if (GS.onFoot) stepFoot(dt);
    else stepCar(dt);
    GS.biomeTimer -= dt;
    if (GS.biomeTimer <= 0) {
      GS.biomeTimer = 0.5;
      biomeAt(GS.P.x, GS.P.z);
      const b = dominantBiome();
      if (b !== GS.curBiome) {
        GS.curBiome = b;
        GS.applyTheme(b);
      }
    }
    GS.CITY.step(dt);
    if (GS.osc) GS.osc.frequency.setTargetAtTime(GS.onFoot ? 40 : 48 + Math.hypot(GS.P.vx, GS.P.vz) * 2.4 + GS.engThr * 14, GS.actx.currentTime, 0.08);
  }
  function worldTick(dt) {
    fx.update(dt);
    updateTraffic(dt);
    updateStructAnims(dt);
    updateAnimals(dt);
    updateEnts(dt);
    updateBlasts(dt);
    updateFx(dt);
    updateCops(dt);
    updateCannon(dt);
    updateEggs(dt);
    updateSurvival(dt);
  }
  function stepCar(dt) {
    const ox = GS.P.x, oz = GS.P.z;
    driveStep(dt);
    updateRepair(dt);
    worldTick(dt);
    if (GS.P.alt < 2.5 && !GS.gameOver) collideTraffic();
    GS.traveled += Math.hypot(GS.P.x - ox, GS.P.z - oz);
  }
  var init_player_4 = __esm({
    "games/goofy/player/player-4.js"() {
      init_shared();
      init_animals2();
      init_bosses();
      init_cannon();
      init_economy_1();
      init_foot();
      init_fx2();
      init_player_1();
      init_player_2();
      init_player_3();
      init_police();
      init_traffic2();
      init_world_1();
      init_world_2();
      init_world_4();
      GS.collideSolids = collideSolids;
      GS.obstacleClearance = obstacleClearance;
      GS.reversing = false;
      GS.engThr = 0;
      GS.worldTick = worldTick;
    }
  });

  // games/goofy/shop/shop.js
  function items() {
    return SHOP.map((it, i) => {
      const owned2 = it.own ? !!it.own() : false;
      const gate = !owned2 && it.gate ? it.gate() : "";
      const price = costOf2(it);
      const repairNothing = !!it.pay && !(price > 0);
      return {
        id: i,
        name: it.n,
        price,
        owned: owned2,
        icon: ICON[it.n],
        locked: !!gate || repairNothing,
        note: gate ? String(gate) : repairNothing ? "Rien \xE0 r\xE9parer" : it.pay ? "Le prix suit les d\xE9g\xE2ts" : ""
      };
    });
  }
  function getShop() {
    return {
      title: "Boutique",
      cash: GS.money,
      items: items(),
      onBuy(item) {
        const money2 = GS.money, own = SHOP[item.id].own ? !!SHOP[item.id].own() : false;
        GS.buyShop(item.id);
        return GS.money < money2 || !own && !!(SHOP[item.id].own && SHOP[item.id].own());
      },
      refresh() {
        return { cash: GS.money, items: items() };
      }
    };
  }
  function getCommands() {
    return [
      { keys: ["Z", "\u2191"], label: "Avancer" },
      { keys: ["S", "\u2193"], label: "Reculer \xB7 freiner" },
      { keys: ["Q", "D"], label: "Gauche \xB7 droite" },
      { keys: ["Espace"], label: "Drift \xB7 monter" },
      { keys: ["Tab"], label: "Nitro" },
      { keys: ["A"], label: "Avancer sans arr\xEAt" },
      { keys: ["E"], label: "Vol" },
      { keys: ["R"], label: "Turbo" },
      { keys: ["X"], label: "Conduite normale" },
      { keys: ["F"], label: "Descendre \xB7 monter" },
      { keys: ["C"], label: "Rappeler la voiture" },
      { keys: ["V"], label: "Changer de vue" },
      { keys: ["G"], label: "Un truc goofy !" },
      { keys: ["K"], label: "Voitures" },
      { keys: ["U"], label: "Am\xE9liorer la voiture" },
      { keys: ["1", "\u2013", "9"], label: "Acheter (comme la Boutique)" },
      { keys: ["\xC9chap"], label: "Menu pause" }
    ];
  }
  function installShop() {
    if (!host.ctx || host.ctx.getShop) return;
    host.ctx.getShop = getShop;
    host.ctx.getCommands = getCommands;
  }
  var ICON, costOf2;
  var init_shop2 = __esm({
    "games/goofy/shop/shop.js"() {
      init_shared();
      init_economy_2();
      ICON = {
        "R\xE9parer": "heart",
        "Gabriel Vatal": "star",
        "Pluie de m\xE9t\xE9ores": "fire",
        "Boss": "flame",
        "Chaos total": "bolt",
        "Blindage": "shield",
        "Moteur renforc\xE9": "engine",
        "Canon automatique": "fire",
        "Bolide X": "car",
        "Araign\xE9e g\xE9ante": "jump"
      };
      costOf2 = (it) => typeof it.cost === "function" ? it.cost() : it.cost;
    }
  });

  // games/goofy/ui/ui-2.js
  function syncScene(dt) {
    const ox = Math.round(GS.P.x / 1e3) * 1e3, oz = Math.round(GS.P.z / 1e3) * 1e3;
    uOrigin.value.set(ox, oz);
    for (const c of chunks.values()) c.group.position.set(c.cx * CH - ox, 0, c.cz * CH - oz);
    const B2 = GS.onFoot ? GS.PK : GS.P, px_ = GS.P.x - ox, pz_ = GS.P.z - oz;
    if (GS.onFoot || !GS.started) {
      GS.car.position.set(B2.x - ox, B2.y, B2.z - oz);
      GS.car.rotation.set(GS.onFoot ? GS.PK.pitch : GS.pitchV, B2.yaw, GS.onFoot ? GS.PK.roll : GS.rollV);
    }
    skyGroup.position.set(px_, GS.P.y, pz_);
    water.position.set(px_, WATER, pz_);
    if (GS.onFoot) {
      avatar.g.position.set(px_, GS.P.y, pz_);
      avatar.g.rotation.y = GS.P.yaw;
      avatar.g.visible = GS.camMode !== 0;
    } else avatar.g.visible = false;
    for (const T2 of traffic) {
      T2.g.position.set(T2.x - ox, T2.y, T2.z - oz);
      T2.g.rotation.set(T2.pitch, T2.yaw, 0);
    }
    if (GS.gabFaces.length) {
      const lum2 = 0.32 + 0.68 * GS.daylight;
      for (const f of GS.gabFaces) f.material.color.setScalar(lum2);
    }
    for (const w of wrecks) {
      w.g.position.set(w.x - ox, w.y, w.z - oz);
      w.g.rotation.set(w.rx, w.ry, w.rz);
      w.g.visible = true;
    }
    for (const a of animals) {
      a.g.position.set(a.x - ox, a.y, a.z - oz);
      a.g.rotation.y = a.yaw;
      const dx = a.x - GS.P.x, dz = a.z - GS.P.z, d2 = dx * dx + dz * dz, near = d2 < 95 * 95;
      if (near !== a.legsOn) {
        a.legsOn = near;
        for (const l of a.legs) l.pv.visible = near;
      }
      a.body.castShadow = d2 < 105 * 105;
      a.g.visible = d2 < 640 * 640;
    }
    for (const E of ents) {
      E.g.position.set(E.x - ox, E.y + E.hop, E.z - oz);
      E.g.rotation.y = E.yaw;
      E.g.rotation.z = E.kind === "brain" ? Math.sin(E.ph * 9) * 0.15 : 0;
    }
    for (const q of meteors) q.m.position.set(q.x - ox, q.y, q.z - oz);
    syncCops(ox, oz);
    syncCannon(ox, oz);
    flushParticles(ox, oz);
    sun.position.set(px_ + lightDir.x * 250, GS.P.y + lightDir.y * 250, pz_ + lightDir.z * 250);
    sun.target.position.set(px_, GS.P.y, pz_);
    updateVehicleLook(dt);
    const spd = Math.hypot(GS.P.vx, GS.P.vz);
    if (GS.gameOver) GS.camYaw += dt * 0.3;
    else GS.camYaw += normAngle(GS.P.yaw - GS.camYaw) * Math.min(1, dt * 4);
    if (!GS.started) {
    } else if (GS.onFoot) {
      const cfx = -Math.sin(GS.camYaw), cfz = -Math.cos(GS.camYaw), run = Math.min(spd / FOOT_SPRINT, 1);
      if (GS.camMode === 0) {
        camera.position.set(GS.P.x - ox, GS.P.y + 1.66 + Math.sin(avatar.ph) * 0.03 * Math.min(1, spd / 6), GS.P.z - oz);
        camera.rotation.set(0, GS.P.yaw, 0);
      } else {
        let cwx, cwz, cwy, tx, ty, tz;
        if (GS.camMode === 1) {
          cwx = GS.P.x - cfx * 4.6;
          cwz = GS.P.z - cfz * 4.6;
          cwy = Math.max(GS.P.y + 2.1, surfaceAt(cwx, cwz) + 1.1);
          tx = GS.P.x + cfx * 2.6;
          ty = GS.P.y + 1.35;
          tz = GS.P.z + cfz * 2.6;
        } else {
          cwx = GS.P.x + cfx * 4.4;
          cwz = GS.P.z + cfz * 4.4;
          cwy = Math.max(GS.P.y + 1.7, surfaceAt(cwx, cwz) + 1.1);
          tx = GS.P.x;
          ty = GS.P.y + 1.2;
          tz = GS.P.z;
        }
        camera.position.set(cwx - ox, cwy, cwz - oz);
        camera.lookAt(tx - ox, ty, tz - oz);
      }
      const fov = 66 + run * 7;
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    } else if (GS.camMode === 0) {
      const onRoad = Math.abs(roadOffset(GS.P.x, GS.P.z)) < ROAD_HALF + 1.5;
      const shake = (onRoad ? 4e-3 : 0.02) * Math.min(spd, 40) / 40;
      camera.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0);
      camera.rotation.set(-0.09, 0, 0);
      const fov = 74 + Math.min(spd, 80) * 0.2 + (GS.dashing ? 8 : 0) + GS.nitK * 6;
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    } else {
      const cfx = -Math.sin(GS.camYaw), cfz = -Math.cos(GS.camYaw);
      let cwx, cwz, cwy, tx, ty, tz;
      if (GS.camMode === 1) {
        const dist = 8.2 + spd * 0.035 + Math.min(GS.P.alt, 200) * 0.05 + (GS.dashing ? 5 : 0), hgt = 2.9 + spd * 0.01 + Math.min(GS.P.alt, 200) * 0.04;
        cwx = GS.P.x - cfx * dist;
        cwz = GS.P.z - cfz * dist;
        cwy = Math.max(GS.P.y + hgt, surfaceAt(cwx, cwz) + 1.3);
        tx = GS.P.x + cfx * 4;
        ty = GS.P.y + 1.1;
        tz = GS.P.z + cfz * 4;
      } else {
        const dist = 7.5 + spd * 0.02;
        cwx = GS.P.x + cfx * dist;
        cwz = GS.P.z + cfz * dist;
        cwy = Math.max(GS.P.y + 2.2, surfaceAt(cwx, cwz) + 1.3);
        tx = GS.P.x;
        ty = GS.P.y + 0.9;
        tz = GS.P.z;
      }
      camera.position.set(cwx - ox, cwy, cwz - oz);
      camera.lookAt(tx - ox, ty, tz - oz);
      const fov = 64 + Math.min(spd, 80) * 0.2 + (GS.dashing ? 26 : 0) + (GS.flying ? 6 : 0) + GS.nitK * 9;
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }
    GS.car.updateMatrixWorld(true);
    cullChunks(ox, oz);
  }
  function panelPx() {
    const p = document.querySelector(".g-panel");
    return p && p.offsetParent !== null ? p.offsetWidth : 0;
  }
  function fitKeys() {
    const sec = document.querySelector("#panel .keys"), dr = $("drive");
    if (!sec || !dr || !dr.offsetHeight) return;
    const rows2 = [...sec.querySelectorAll(".r")];
    sec.style.display = "";
    for (const r of rows2) r.style.display = "";
    const lim = dr.getBoundingClientRect().top - 8;
    let n = rows2.length;
    while (n > 0 && rows2[n - 1].getBoundingClientRect().bottom > lim) {
      rows2[--n].style.display = "none";
    }
    if (n < 3) sec.style.display = "none";
  }
  function updateViewOffset(dt) {
    if (!GS.started) return;
    if (GS.vo.cur < 0) GS.vo.cur = GS.vo.tgt;
    const d = GS.vo.tgt - GS.vo.cur;
    if (Math.abs(d) < 0.4) {
      if (d !== 0) {
        GS.vo.cur = GS.vo.tgt;
        GS.vo.dirty = true;
      }
    } else {
      GS.vo.cur += d * (1 - Math.exp(-dt * 9));
      GS.vo.dirty = true;
    }
    if (!GS.vo.dirty) return;
    GS.vo.dirty = false;
    if (Math.abs(GS.vo.cur) < 0.4) camera.clearViewOffset();
    else camera.setViewOffset(innerWidth, innerHeight, -GS.vo.cur / 2, 0, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
  }
  function updateHud() {
    installShop();
    {
      const gs = host.ctx.getShop;
      if (gs && !gs.wrapped) {
        const w = () => ({ ...gs(), garage: GS.garage() });
        w.wrapped = true;
        host.ctx.getShop = w;
      }
    }
    const hud = host.ctx.ui.hud;
    const spdH = Math.hypot(GS.P.vx, GS.P.vz);
    hud.set("speed", Math.round(spdH * 3.6));
    hud.set("nitro", GS.P.nit / 100);
    hud.set("cash", GS.money);
    const md = (GS.onFoot ? "\xC0 pied" : GS.flying ? "Vol" : GS.dashing ? "Turbo" : "Conduite") + (GS.cruise ? " \xB7 auto" : "");
    if (md !== lastMode || GS.biomeName !== lastBiome) {
      lastMode = md;
      lastBiome = GS.biomeName;
      hud.set("biome", { name: GS.biomeName || "", mode: md, tint: GS.biomeTint });
    }
    hud.set("counters", { animals: GS.animalsKilled, cars: GS.carsDestroyed, people: GS.CITY.pedKills(), police: GS.copsKilled });
    const eg = (GS.levelTxt || "") + "|" + (GS.eggsTxt || "");
    if (eg !== lastEggs) {
      lastEggs = eg;
      hud.set("help", [{ keys: ["\u2605"], label: GS.levelTxt || "" }].concat(HELP, [{ keys: ["?"], label: "\u0152ufs de P\xE2ques " + (GS.eggsTxt || "") }]));
    }
    const hf = hpFrac();
    hud.set("health", hf);
    hud.set("wanted", heatStars());
    const hop = Math.min(0.9, GS.hurtFlash + (hf < 0.25 && !GS.gameOver ? 0.15 + 0.1 * Math.sin(GS.time * 7) : 0));
    if (Math.abs(hop - lastHurtOp) > 0.02) {
      lastHurtOp = hop;
      hurtEl.style.opacity = hop.toFixed(2);
    }
    if (GS.shopDirty) GS.refreshShop();
  }
  function applyTheme(b) {
    if (GS.CITY.inside()) b = 10;
    const t = THEMES[b] || THEMES[2];
    GS.biomeName = b === 10 ? "Ville" : BIOME_NAMES[b] || "";
    GS.biomeTint = t[1];
  }
  function setWorldVisible(v) {
    GS.worldOn = v;
    skyGroup.visible = v;
    water.visible = v;
  }
  function menuSky() {
    hemi.color.set(8558269);
    hemi.groundColor.set(1776930);
    hemi.intensity = 0.55;
    sun.color.set(16773340);
    sun.intensity = 1.6;
    GS.head.intensity = 0;
  }
  function refreshStartCard() {
    const s = save, card = $("pgcard");
    const fresh = !s.points && !(s.cars && s.cars.length > 0) && !s.mk && !(s.biomes && s.biomes.length > 1) && (s.money === void 0 || s.money <= GOOFY.START_MONEY) && !s.bestJump;
    $("pgfresh").hidden = !fresh;
    $("pgrows").hidden = fresh;
    $("pgwipe").hidden = fresh;
    if (fresh) return;
    const total = listVehicles().length;
    $("pg-money").textContent = fmt5(s.money === void 0 ? GOOFY.START_MONEY : s.money) + " $";
    $("pg-jump").textContent = fmt5(s.bestJump || 0) + " m";
    $("pg-cars").textContent = (s.cars ? s.cars.length : 0) + 1 + " / " + (total + 1);
    $("pg-biomes").textContent = (s.biomes ? s.biomes.length : 0) + " / " + BIOME_NAMES.length;
    $("pg-monsters").textContent = fmt5(s.mk || 0);
    $("pg-level").textContent = "Niveau " + GS.levelOf(s.points || 0) + " \xB7 " + fmt5(s.points || 0) + " pts";
  }
  function askWipe() {
    host.ctx.ui.modal({
      title: "Effacer la partie ?",
      body: "Argent, points, voitures, record et triches : tout repart de z\xE9ro. Impossible d\u2019annuler.",
      actions: [{ label: "Annuler", kind: "secondary" }, { label: "Tout effacer", kind: "danger", onPress: () => {
        GS.wiping = true;
        host.ctx.save.clear();
        host.ctx.save.flush();
        location.reload();
      } }]
    });
  }
  function warmup() {
    const tmp = [];
    const keep = (o) => {
      o.position.set(0, -500, 0);
      scene.add(o);
      tmp.push(o);
      return o;
    };
    for (const t of ["hatch", "taxi", "sport", "pickup", "van", "ambulance", "bus", "truck"]) keep(makeTrafficCar(t, 12597547).g);
    const an = makeAnimal("deer");
    keep(an.g);
    const au = new THREE.Mesh(auraGeo, auraMats[1]);
    an.g.add(au);
    keep(makeGabriel().g);
    keep(makeBoss().g);
    const met = new THREE.Mesh(meteorGeo, meteorMat);
    scene.add(met);
    keep(met);
    GS.createExplosion(0, -500, 0, 1, false);
    bleed(0, -500, 0, 0.3, 0, 0);
    puff(0, -500, 0);
    GS.worldOn = true;
    setWorldVisible(true);
    scene.background = skyBg;
    setEnv(envDay, 1);
    updateSky(0);
    for (const c of chunks.values()) {
      c.group.visible = true;
      for (const o of c.group.children) {
        o.frustumCulled = false;
        o.visible = true;
        if (o.isInstancedMesh) o.castShadow = true;
      }
    }
    flushParticles(0, 0);
    renderer.compile(scene, camera);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, 2, 2);
    renderer.setViewport(0, 0, 2, 2);
    renderer.render(scene, camera);
    setWorldVisible(false);
    menuSky();
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, innerWidth, innerHeight);
    for (const c of chunks.values()) for (const o of c.group.children) if (!o.isInstancedMesh) o.frustumCulled = true;
    for (const o of tmp) {
      scene.remove(o);
    }
    clearParticles();
    flushParticles(0, 0);
    GS.setView(false);
  }
  var lastBiome, lastMode, HELP, lastEggs, lastHurtOp, THEMES, skyBg, fmt5;
  var init_ui_2 = __esm({
    "games/goofy/ui/ui-2.js"() {
      init_shared();
      init_animals2();
      init_bosses();
      init_cannon();
      init_foot();
      init_fx2();
      init_player_1();
      init_player_3();
      init_police();
      init_render_1();
      init_traffic2();
      init_world_1();
      init_world_2();
      init_config();
      init_vehicles();
      init_shop2();
      GS.panelPx = panelPx;
      addEventListener("resize", fitKeys);
      lastBiome = "";
      lastMode = "";
      HELP = [
        { keys: ["Z", "Q", "S", "D"], label: "Conduire" },
        { keys: ["A"], label: "Croisi\xE8re" },
        { keys: ["Tab"], label: "Nitro" },
        { keys: ["Espace"], label: "Drift \xB7 monter" },
        { keys: ["F", "C"], label: "Descendre \xB7 rappeler" },
        { keys: ["E", "R", "X"], label: "Vol \xB7 turbo \xB7 normal" },
        { keys: ["K"], label: "Voitures" },
        { keys: ["U"], label: "Am\xE9liorer" },
        { keys: ["V"], label: "Changer de vue" },
        { keys: ["H"], label: "Panneaux" }
      ];
      lastEggs = "";
      lastHurtOp = -1;
      THEMES = [
        // [accent (blanc nacré / gris route, légèrement teinté par le biome), asphalte, asphalte foncé]
        ["#e4ebf0", "#1b1e21", "#121416"],
        ["#e2e9e6", "#1b1f1e", "#121514"],
        ["#ebe8dd", "#1e1f1d", "#141513"],
        ["#e6e9df", "#1c1f1d", "#131513"],
        ["#e3ebe4", "#1a1f1d", "#111514"],
        ["#f0e6cf", "#211f1a", "#171510"],
        ["#f2e4c4", "#221f1b", "#181510"],
        ["#efdccf", "#221e1b", "#171310"],
        ["#e3e7dc", "#1d1f1b", "#131512"],
        ["#ece9de", "#1e1f1d", "#141513"],
        ["#dde0e2", "#1b1d20", "#121315"]
        // 10 : ville (béton et bitume, un peu plus froid)
      ];
      GS.applyTheme = applyTheme;
      skyBg = scene.background;
      fmt5 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    }
  });

  // games/goofy/render/render-2.js
  function build2(parts, H) {
    const pos = [], col = [];
    for (const q of parts) {
      const g = q.geo.index ? q.geo.toNonIndexed() : q.geo;
      g.applyMatrix4(q.m);
      const a = g.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const y = a.getY(i), k = 0.62 + 0.55 * clamp3(y / H, 0, 1);
        pos.push(a.getX(i), y, a.getZ(i));
        col.push(q.c[0] * k, q.c[1] * k, q.c[2] * k);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function updateTreeLod(dt) {
    acc += dt;
    if (acc < 0.3) return;
    acc = 0;
    const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
    for (const c of chunks.values()) {
      const dd = Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz));
      for (const o of c.group.children) {
        const k = o.userData && o.userData.kind, f = k && FAR[k];
        if (!f) continue;
        const g = dd >= 2 ? f : GEO[k];
        if (g && o.geometry !== g) o.geometry = g;
      }
    }
  }
  var BROWN2, LEAF3, LEAF22, TR2, SC, trunk, cone, blob, FAR, acc;
  var init_render_2 = __esm({
    "games/goofy/render/render-2.js"() {
      init_shared();
      init_world_1();
      init_world_2();
      BROWN2 = [0.3, 0.2, 0.12];
      LEAF3 = [0.14, 0.4, 0.18];
      LEAF22 = [0.22, 0.5, 0.2];
      TR2 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
      SC = (x, y, z, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
      trunk = (r0, r1, h3, c) => ({ geo: new THREE.CylinderGeometry(r0, r1, h3, 5), m: TR2(0, h3 / 2, 0), c });
      cone = (r, h3, y, c) => ({ geo: new THREE.ConeGeometry(r, h3, 6), m: TR2(0, y, 0), c });
      blob = (r, y, c, sy) => ({ geo: new THREE.IcosahedronGeometry(r, 0), m: SC(0, y, 0, 1, sy, 1), c });
      FAR = {
        pine: build2([trunk(0.35, 0.42, 3, BROWN2), cone(3, 5.6, 4.4, LEAF3), cone(1.9, 5, 7.4, LEAF3)], 10.3),
        snowpine: build2([trunk(0.35, 0.42, 3, BROWN2), cone(2.3, 5.2, 4.8, [0.78, 0.86, 0.84]), cone(1.5, 4.8, 7.8, [0.92, 0.96, 0.97])], 10.3),
        oak: build2([trunk(0.4, 0.55, 3.6, BROWN2), blob(3.6, 6.1, LEAF22, 0.95)], 9.7),
        birch: build2([trunk(0.25, 0.3, 5.2, [0.88, 0.87, 0.8]), blob(2.6, 6.3, [0.3, 0.46, 0.14], 1.1)], 8.6),
        jungle: build2([trunk(0.6, 0.85, 11, BROWN2), blob(5.2, 11.6, [0.1, 0.45, 0.12], 0.6)], 14),
        acacia: build2([trunk(0.3, 0.4, 5.5, BROWN2), blob(4.2, 5.9, [0.42, 0.5, 0.18], 0.3)], 7),
        willow: build2([trunk(0.4, 0.65, 4.2, [0.28, 0.2, 0.14]), blob(4, 5.4, [0.2, 0.36, 0.15], 0.6)], 8)
      };
      FAR.bush = FAR.oak;
      acc = 0;
    }
  });

  // games/goofy/boot/boot.js
  function pumpChunks() {
    if (GS.pending.length && sortedFor !== GS.pending) {
      const vx = GS.P.vx, vz = GS.P.vz, sp = Math.hypot(vx, vz) || 1, fx2 = sp > 3 ? vx / sp : -Math.sin(GS.P.yaw), fz = sp > 3 ? vz / sp : -Math.cos(GS.P.yaw);
      const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
      for (const p of GS.pending) p.k = p.d - 4 * ((p.cx - pcx) * fx2 + (p.cz - pcz) * fz);
      GS.pending.sort((a, b) => b.k - a.k);
      sortedFor = GS.pending;
    }
    const t0 = performance.now();
    let n = 0;
    while (GS.pending.length && n < 8 && (n === 0 || performance.now() - t0 < 5)) {
      processChunks(1);
      n++;
    }
  }
  function tick(dt) {
    pollInput();
    if (GS.started) {
      step(dt);
      updateGoofy(dt);
      GS.tickProgress(dt);
      separateEnts();
    } else GS.time += dt * 0.3;
    if (GS.started) {
      pumpChunks();
      updateTreeLod(dt);
    }
    refreshChunks(false);
    if (GS.started) updateSky(dt);
    else menuSky();
    syncScene(dt);
    updateViewOffset(dt);
    if (GS.started) updateHud();
  }
  function beforeRender() {
    scene.visible = GS.started;
  }
  function startGame() {
    if (GS.started) return;
    GS.started = true;
    scene.visible = true;
    setR(GS.viewR());
    if (!GS.carStep && !GS.evo) setTimeout(() => showHint("Ta voiture est moche ? <kbd>U</kbd> ou la boutique pour l\u2019am\xE9liorer", 6e3), 2500);
    resetDamage();
    $("start").style.display = "none";
    document.body.classList.add("playing");
    setWorldVisible(true);
    scene.background = skyBg;
    setEnv(envDay, GS.envScale);
    camera.aspect = innerWidth / innerHeight;
    GS.camMode = 1;
    applyCamMode();
    camera.fov = 64;
    camera.updateProjectionMatrix();
    GS.applyTheme(GS.curBiome >= 0 ? GS.curBiome : 2);
    GS.vo.cur = 0;
    GS.vo.tgt = GS.panelPx();
    GS.vo.dirty = true;
    host.ctx.ui.hud.mount("goofy");
    GS.hudOn = false;
    GS.panelMode = 3;
    $("gshop").hidden = true;
    host.ctx.ui.hud.panel(false);
    GS.vo.cur = 0;
    GS.vo.tgt = 0;
    GS.vo.dirty = true;
    fitKeys();
  }
  function prepareMenu() {
    refreshChunks(true);
    while (GS.pending.length) processChunks(40);
    GS.applyTheme(2);
    warmup();
    scene.visible = false;
    refreshStartCard();
    $("pgwipe").onclick = askWipe;
    $("settingsbtn").onclick = () => host.ctx.ui.settings.open();
    const btn = $("play");
    btn.disabled = false;
    btn.textContent = "Jouer";
    btn.onclick = startGame;
  }
  var sortedFor;
  var init_boot2 = __esm({
    "games/goofy/boot/boot.js"() {
      init_shared();
      init_animals2();
      init_bosses();
      init_cannon();
      init_economy_2();
      init_fx2();
      init_people2();
      init_player_1();
      init_player_2();
      init_player_3();
      init_player_4();
      init_police();
      init_render_1();
      init_traffic2();
      init_ui_2();
      init_render_2();
      init_world_1();
      init_world_2();
      init_world_3();
      init_world_4();
      sortedFor = null;
      GS.setMoney();
      GS.refreshShop();
      if (GS.levOn) paintCar2();
      GS.P.x = 0;
      GS.P.z = 0;
      GS.P.yaw = 0;
      GS.camYaw = 0;
      GS.P.y = Math.max(surfaceAt(0, 0), WATER);
      applyCamMode();
    }
  });

  // games/goofy/engine/modules.js
  var modules_exports = {};
  __export(modules_exports, {
    beforeRender: () => beforeRender,
    prepareMenu: () => prepareMenu,
    startGame: () => startGame,
    tick: () => tick
  });
  var init_modules = __esm({
    "games/goofy/engine/modules.js"() {
      init_world_1();
      init_render_1();
      init_world_2();
      init_world_3();
      init_world_4();
      init_player_1();
      init_save2();
      init_tools();
      init_audio2();
      init_player_2();
      init_people2();
      init_traffic2();
      init_fx2();
      init_animals2();
      init_economy_1();
      init_bosses();
      init_economy_2();
      init_gabriel();
      init_player_3();
      init_world_5();
      init_police();
      init_foot();
      init_cannon();
      init_economy_3();
      init_ui_1();
      init_player_4();
      init_ui_2();
      init_render_2();
      init_boot2();
      init_boot2();
    }
  });

  // games/goofy/game.js
  var game_exports = {};
  __export(game_exports, {
    default: () => game_default
  });
  var M, game_default;
  var init_game = __esm({
    "games/goofy/game.js"() {
      init_core();
      init_shared();
      M = null;
      game_default = defineGame({
        id: "goofy",
        title: "Chaos Road",
        saveSchema: 1,
        // Goofy repart de zéro : pas de reprise de la sauvegarde de la v17 (décision de Noé).
        bindings: {
          accelerate: ["z", "ArrowUp"],
          brake: ["s", "ArrowDown"],
          left: ["q", "ArrowLeft"],
          right: ["d", "ArrowRight"],
          // Z Q S D + flèches, voiture et à pied
          handbrake: [" "],
          nitro: ["Tab", "Shift"],
          cruise: ["a"],
          fly: ["e"],
          turbo: ["r"],
          normal: ["x"],
          dismount: ["f"],
          recall: ["c"],
          view: ["v"],
          garage: ["k"],
          upgrade: ["u"],
          confirm: ["Enter"],
          shop1: ["1"],
          shop2: ["2"],
          shop3: ["3"],
          shop4: ["4"],
          shop5: ["5"],
          shop6: ["6"],
          shop7: ["7"],
          shop8: ["8"],
          shop9: ["9"],
          shop0: ["0"],
          pause: ["Escape", "p"]
        },
        // les touches de conduite sont lues au clavier brut (player/30-state.js) : dette, voir AGENT.md
        async init(ctx3) {
          host.ctx = ctx3;
          {
            const sv = ctx3.save, clear2 = sv.clear.bind(sv), set = sv.set.bind(sv);
            sv.clear = () => {
              GS.wiping = true;
              clear2();
            };
            sv.set = (k, v) => {
              if (!GS.wiping) set(k, v);
            };
          }
          ctx3.ui.settings.addHiddenEntry?.({ label: "Triche", onOpen: () => GS.openCheats() });
          M = await Promise.resolve().then(() => (init_modules(), modules_exports));
          M.prepareMenu();
          if (new URLSearchParams(location.search).has("triche")) GS.openCheats();
        },
        update(dt) {
          M.tick(dt);
        },
        render() {
          M.beforeRender();
        }
      });
    }
  });

  // games/goofy/.portable-entry.js
  init_core();
  boot(() => Promise.resolve().then(() => (init_game(), game_exports)), { gameId: "goofy", title: "Chaos Road" });
})();
