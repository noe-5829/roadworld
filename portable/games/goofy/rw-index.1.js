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
    const key2 = "roadworld." + gameId, bak = key2 + ".bak", legacyMark = key2 + ".legacy";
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
        raw = ls.getItem(key2);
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
        const prev = l.getItem(key2);
        if (prev && prev !== payload && parse(prev)) {
          try {
            l.setItem(bak, prev);
          } catch (e) {
          }
        }
        l.setItem(key2, payload);
        return true;
      } catch (e) {
        try {
          l.removeItem(bak);
          l.setItem(key2, payload);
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
            l.removeItem(key2);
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
    function ensureGLTFLoader() {
      if (THREE2.GLTFLoader) return Promise.resolve();
      if (!gltfLoaderPromise) {
        gltfLoaderPromise = new Promise((res, rej) => {
          const s = document.createElement("script");
          s.src = GLTF_URL;
          s.onload = () => THREE2.GLTFLoader ? res() : rej(new Error("GLTFLoader charg\xE9 mais THREE.GLTFLoader absent (mauvaise version ? il faut celui de three r128)"));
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
          p = ensureGLTFLoader().then(() => new Promise((res, rej) => new THREE2.GLTFLoader().load(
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
      register(manifest3, baseUrl = location.href) {
        for (const [id, e] of Object.entries(manifest3)) registry.set(id, { ...e, url: new URL(e.url, baseUrl).href });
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
      shared(key2, factory) {
        if (!shared.has(key2)) shared.set(key2, factory());
        return shared.get(key2);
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
  var GLTF_URL, CONCURRENCY;
  var init_loader = __esm({
    "common/core/loader.js"() {
      GLTF_URL = new URL("../../vendor/three/GLTFLoader.js", window.__RW_BASE + "common/core/loader.js").href;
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
    events.on("settings:change", ({ key: key2, value }) => {
      if (ownChange) return;
      if (key2 === "quality" && !forced && value !== (auto ? "auto" : quality)) applyQuality(value);
      else if (key2 === "resolutionScale" && typeof value === "number") {
        scale = Math.min(1, Math.max(MIN_SCALE, value));
        ceiling = Math.max(ceiling, scale);
        apply();
      } else if (key2 === "*") {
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
  function createLoop(h2) {
    const { ctx: ctx3, game, perf, input, overlay } = h2;
    let raf = 0, stopped = true;
    let last = 0, nextTick = 0, acc = 0, wasPaused = false;
    let dirty = true, lastPausedDraw = 0;
    const capMs = () => {
      if (ctx3.paused) return PAUSE_CAP_MS;
      const cap = ctx3.settings.get("fpsCap");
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
          ctx3.paused ? ctx3.resume() : ctx3.pause();
        }
        if (!ctx3.paused) {
          if (wasPaused) {
            wasPaused = false;
            acc = 0;
            perf.skipFrames(3);
          }
          perf.frame(dtMs);
          acc += dt * ctx3.time.scale;
          let n = 0;
          while (acc >= STEP2 && n < MAX_STEPS) {
            acc -= STEP2;
            n++;
            ctx3.time.now += STEP2;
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
        if (!ctx3.paused || dirty || now - lastPausedDraw >= PAUSE_REDRAW_MS) {
          dirty = false;
          lastPausedDraw = now;
          ctx3.renderer.render(ctx3.scene, ctx3.camera);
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
          const w = im && (im.width || im.videoWidth) || 0, h2 = im && (im.height || im.videoHeight) || 0;
          bytes += w * h2 * 4 * (t.generateMipmaps ? 1.34 : 1);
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
    const key2 = name + cls;
    let s = cache.get(key2);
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
    cache.set(key2, s);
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

  // common/ui/money.js
  function createOdometer(suffix = "") {
    const el2 = h("span", { class: "rw-od rw-num", attrs: { "aria-live": "off" } });
    let cols = [], current = null, label = null;
    const strip2 = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";
    function build2(digits) {
      el2.textContent = "";
      cols = [];
      for (let i = 0; i < digits.length; i++) {
        const i1 = h("i", { text: strip2 });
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
          build2(s);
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
        const P4 = (x, y, ry, s, o) => ({ transform: `translate(${x}px,${y}px) perspective(500px) rotateY(${ry}deg) scale(${s})`, opacity: o });
        const a = b.animate([
          { ...P4(0, 0, 0, 0.5, 0), offset: 0, easing: "ease-out" },
          { ...P4(side * 0.6, -hop, 270, 1, 1), offset: 0.14, easing: "ease-in" },
          { ...P4(side, 0, 540, 1, 1), offset: 0.3, easing: "ease-out" },
          { ...P4(side * 1.15, -hop * 0.35, 720, 1, 1), offset: 0.4, easing: "ease-in" },
          { ...P4(side * 1.25, 0, 900, 1, 1), offset: 0.48 },
          { ...P4(side * 1.25, 0, 900, 1, 1), offset: 0.6, easing: "steps(8, end)" },
          { ...P4(tx, ty, 1620, 0.45, 1), offset: 0.98 },
          { ...P4(tx, ty, 1620, 0.45, 0), offset: 1 }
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
    const mkLamps = () => h("div", { class: "h-lamps is-off", attrs: { "aria-label": "Niveau de recherche" } }, Array.from({ length: 6 }, () => h("i", { class: "h-lamp", html: icon("star") })));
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
    const BUILD = {
      arcade() {
        const score = mkScore(), cash = mkCash(), map = mkMap(), slots = mkSlots(), lamps = mkLamps(), timer = mkTimer(), act2 = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), hint = mkHint();
        Object.assign(refs, { score, map, slots, lamps, timer, action: act2, health, speed, ammo, hint });
        return [
          h("div", { class: "a-tl" }, map, h("div", { class: "h-info" }, score, cash), slots),
          h("div", { class: "a-tc" }, lamps),
          h("div", { class: "a-tr" }, timer),
          h("div", { class: "a-br" }, act2),
          h("div", { class: "a-bl h-vital" }, health, speed, ammo),
          hint
        ];
      },
      libre() {
        const cash = mkCash(), map = mkMap(), timer = mkTimer(), act2 = mkAction(), health = mkHealth(), speed = mkSpeed(), hint = mkHint(), slots = mkSlots();
        Object.assign(refs, { map, timer, action: act2, health, speed, hint, slots, lamps: mkLamps() });
        act2.classList.add("rw-btn--small");
        return [h("div", { class: "l-tl" }, map), h("div", { class: "l-tr" }, cash, timer), h("div", { class: "l-bl h-vital" }, health), h("div", { class: "l-br" }, speed, act2), hint];
      },
      goofy() {
        const cash = mkCash(), score = mkScore(), lamps = mkLamps(), timer = mkTimer(), act2 = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint(), map = mkMap(), slots = mkSlots();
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
          h("div", { class: "g-bc" }, health, h("div", { class: "g-mid" }, speed, ammo), nitro),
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
      wanted(v) {
        if (!refs.lamps) return;
        const n = clamp(Math.round(Number(v) || 0), 0, 6);
        setClass(refs.lamps, "is-off", n === 0);
        const l = refs.lamps.children;
        for (let i = 0; i < l.length; i++) setClass(l[i], "is-on", i < n);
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
      set(key2, value) {
        if (key2 in values && same(values[key2], value)) return;
        values[key2] = value;
        if (el2 && APPLY[key2]) APPLY[key2](value);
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
      init_money();
      LAYOUT_THEME = { arcade: "arcade", libre: "libre", goofy: "goofy" };
      clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    }
  });

  // common/ui/overlays.js
  function createOverlays(ctx3) {
    let loadEl = null, fill = null, titleEl = null, pct = null;
    const loading = {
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
        loading.progress(0);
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
  function slider(min, max, step2, value, onInput, fmt5) {
    const val = h("span", { class: "rw-val", text: fmt5(value) });
    const input = h("input", { class: "rw-range", type: "range", min, max, step: step2, value });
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
        const key2 = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const hit = Object.keys(rawBindings()).find((a) => a !== r.action && (rawBindings()[a] || []).includes(key2));
        const other = hit && (describe(ctx3).find((x) => x.action === hit) || { action: hit, label: hit });
        save2(r.action, [key2]);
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

  // common/ui/shop.js
  function buildShopNode(o = {}) {
    const items = (o.items || []).map((x) => ({ ...x }));
    let cash = Number(o.cash) || 0;
    const head2 = h("p", { class: "rw-shop-cash" });
    const body = h("div", { class: "rw-shop" });
    const render = () => {
      clear(head2);
      head2.append(h("span", { class: "rw-sub", text: "Argent" }), h("span", { class: "rw-num rw-money", text: fmt(cash) }));
      clear(body);
      for (const it of items) {
        const can = !it.owned && !it.locked && cash >= (it.price || 0);
        const status = it.owned ? "Poss\xE9d\xE9" : it.locked ? "Verrouill\xE9" : it.price ? fmt(it.price) : "Gratuit";
        const priceCls = it.owned || it.locked ? "rw-sub" : can || !it.price ? "rw-num rw-money" : "rw-num rw-bad";
        const btn = h("button", {
          class: "rw-btn rw-btn--small " + (can ? "" : "rw-btn--secondary"),
          attrs: { type: "button", ...can ? {} : { disabled: "" } },
          text: it.owned ? "OK" : it.locked ? "\u2014" : "Acheter",
          on: { click: () => {
            if (!can) return;
            const ok = o.onBuy ? o.onBuy(it) : false;
            if (ok) {
              it.owned = true;
              cash -= it.price || 0;
              render();
            }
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
  var fmt;
  var init_shop = __esm({
    "common/ui/shop.js"() {
      init_dom();
      init_icons();
      fmt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " $";
    }
  });

  // common/ui/pause.js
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
      card.classList.toggle("rw-panel-wide", id === "boutique" || id === "reglages");
      clear(body);
      if (!id) {
        body.append(h("p", { class: "rw-sub m-pause-hint", text: "Le jeu est en pause. \xC9chap ou \xAB Reprendre \xBB pour continuer." }));
        return;
      }
      if (id === "boutique") {
        const s = ctx3.getShop ? ctx3.getShop() : null;
        body.append(buildShopNode(s || { title: "Boutique", cash: 0, items: [] }));
      } else if (id === "reglages") {
        body.append(buildSettings(ctx3, () => setTab("reprendre"), () => {
          clear(body);
          body.append(buildControls(ctx3, () => setTab("reglages")));
        }));
      }
      const first = body.querySelector("button, input") || tabBar.querySelector(".is-current") || tabBar.querySelector("button");
      if (first) first.focus();
    }
    function build2() {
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
        if (!el2) build2();
        el2.hidden = false;
        setTab(null);
      },
      close() {
        if (el2) el2.hidden = true;
      },
      /** Ouvre les réglages seuls (hors pause) : utilisé par le menu principal. */
      openSettings(onClose) {
        if (!el2) build2();
        el2.hidden = false;
        card.classList.add("rw-panel-wide");
        clear(body);
        body.append(buildSettings(ctx3, () => {
          if (onClose) {
            el2.hidden = true;
            onClose();
          } else setTab("reprendre");
        }, () => {
          clear(body);
          body.append(buildControls(ctx3, () => setTab("reglages")));
        }));
        clear(tabBar);
      },
      openControls() {
        this.open();
        setTab("reglages");
        clear(body);
        body.append(buildControls(ctx3, () => setTab("reglages")));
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
    function build2() {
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
        build2();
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
          opts.items = items;
          build2();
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
    let el2 = null, opts = null, index = 0, items = [], onKey = null, onWheel = null;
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
      const c = { common: 0, rare: 0, epic: 0, legendary: 0 };
      items.forEach((it) => {
        if (!it.locked && c[it.rarity] != null) c[it.rarity]++;
      });
      return opts.counts ? { ...c, ...opts.counts } : c;
    }
    function refresh() {
      const it = items[index];
      if (!it) return;
      const r = RARITY[it.rarity] || RARITY.epic;
      el2.style.setProperty("--g-bg", it.rarity ? r.color : "var(--rw-garage-bg)");
      setText(R3.name, it.name);
      setText(R3.rar, r.label);
      R3.stats.replaceWith(R3.stats = statBars(it.stats));
      const cs = counts(), total = items.length, owned = items.filter((x) => !x.locked).length;
      setText(R3.total, owned + "/" + total);
      for (const k in R3.counts) setText(R3.counts[k], cs[k]);
      [...R3.car.children].forEach((b, i) => {
        const o = i - index;
        b.classList.toggle("is-far", Math.abs(o) > 2);
        b.classList.toggle("is-sel", o === 0);
        b.style.setProperty("--o", o);
      });
      const up = it.upgrade || { level: 0, max: 1 };
      setVar(R3.upBar.firstChild, "--v", (up.max ? up.level / up.max : 0).toFixed(2));
      const maxed = up.level >= up.max, poor = opts.cash != null && up.price != null && opts.cash < up.price;
      R3.buy.disabled = it.locked ? false : maxed || poor;
      setText(R3.price, it.locked ? it.price != null ? it.price : "" : maxed ? "Max" : up.price != null ? up.price : "");
      const cur2 = it.color != null ? cssColor(it.color).toLowerCase() : null;
      R3.pal.forEach((b) => b.classList.toggle("is-sel", b.dataset.c === cur2));
    }
    function select(i) {
      const n = Math.max(0, Math.min(items.length - 1, i));
      if (n === index && R3.ready) return;
      index = n;
      R3.ready = true;
      refresh();
      opts.onSelect && opts.onSelect(items[index], index);
    }
    function paint3(c) {
      const it = items[index];
      if (!it || it.locked) return;
      it.color = c;
      refresh();
      opts.onPaint && opts.onPaint(it, c, R3.pal.findIndex((b) => b.dataset.c === c));
    }
    return {
      /** show({ items:[{id,name,rarity,stats,color,thumb,locked,price,upgrade:{level,max,price}}], index, stage:<canvas>, palette, cash,
       *   counts, onSelect(item,i), onPaint(item,hex), onUpgrade(item), onPlay(item), onBack() }) */
      show(o) {
        this.close();
        opts = o;
        items = o.items || [];
        index = Math.max(0, Math.min(items.length - 1, o.index || 0));
        R3.ready = false;
        const pal = o.palette || PALETTE;
        R3.name = h("div", { class: "g-name rw-num" });
        R3.rar = h("div", { class: "g-rar rw-num" });
        R3.stats = h("div");
        R3.total = h("div", { class: "g-total rw-num" });
        R3.car = h("div", { class: "g-carousel", attrs: { role: "listbox" } });
        R3.counts = {};
        const chips = h("div", { class: "g-counts" }, Object.keys(COUNT_COLORS).map((k) => {
          const n = h("b", { class: "rw-num", text: "0" });
          R3.counts[k] = n;
          return h("div", { class: "g-chip", style: { color: COUNT_COLORS[k] }, attrs: { title: RARITY[k].label } }, n, h("span", { html: icon("car") }));
        }));
        R3.upBar = h("div", { class: "rw-bar rw-bar--ticks g-upbar", style: { "--c": "var(--rw-money)" } }, h("i"));
        R3.price = h("b", { class: "rw-num" });
        R3.buy = h("button", { class: "rw-btn g-buy", attrs: { type: "button", "aria-label": "Acheter" }, style: { "--b": "var(--rw-upgrade)", "--b-deep": "var(--rw-violet-deep)", "--b-ink": "var(--rw-white)", borderColor: "var(--rw-white)" }, html: icon("cart"), on: { click: () => {
          const it = items[index];
          opts.onUpgrade && opts.onUpgrade(it);
        } } });
        R3.buy.append(R3.price);
        R3.pal = pal.map((c) => {
          const k = cssColor(c).toLowerCase();
          return h("button", { class: "g-sw", data: { c: k }, style: { background: k }, attrs: { type: "button", "aria-label": "Couleur " + k }, on: { click: () => paint3(k) } });
        });
        const play = h("button", { class: "rw-btn rw-btn--gray g-play", attrs: { type: "button", "aria-label": "Jouer" }, html: icon("play"), on: { click: () => opts.onPlay && opts.onPlay(items[index]) } });
        const back = h("button", { class: "rw-btn rw-btn--gray g-back", attrs: { type: "button", "aria-label": "Retour" }, html: icon("back"), on: { click: () => opts.onBack && opts.onBack() } });
        const stage = h("div", { class: "g-stage" }, o.stage || null);
        el2 = h(
          "div",
          { class: "rw-screen rw-garage" + (o.stage ? " has-stage" : "") },
          h("div", { class: "g-head" }, R3.name, R3.rar, R3.stats),
          R3.total,
          stage,
          R3.car,
          h(
            "aside",
            { class: "g-side" },
            h("div", { class: "g-box" }, chips),
            h("div", { class: "g-box g-up" }, h("h2", { class: "rw-num", text: "Am\xE9lioration" }), h("div", { class: "g-uprow" }, h("span", { class: "rw-ico-lg", html: icon("star"), style: { color: "var(--rw-amber)" } }), R3.upBar, h("span", { class: "rw-ico-lg", html: icon("star"), style: { color: "var(--rw-paper-cool)" } })), R3.buy),
            h("div", { class: "g-box g-pal" }, R3.pal)
          ),
          play,
          back
        );
        root().appendChild(el2);
        buildItems();
        refresh();
        opts.onSelect && opts.onSelect(items[index], index);
        R3.ready = true;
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
        items = newItems;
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
    events.on("settings:change", ({ key: key2 }) => {
      if (key2 === "fpsCap" || key2 === "*") refreshCap();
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
      host = { ctx: null, world: null };
    }
  });

  // common/render/streamer.js
  function createStreamer(ctx3, opts) {
    const cell = opts.cell, inv = 1 / cell;
    const parent = opts.parent || ctx3.scene;
    const backFactor = opts.backFactor ?? 0.4, maxQueue = opts.maxQueue ?? 8, place = opts.place !== false;
    const cells = /* @__PURE__ */ new Map();
    const stats = { loaded: 0, visible: 0, asleep: 0, pending: 0, built: 0, freed: 0 };
    let ox = 0, oz = 0;
    const cand = [];
    let lastX = NaN, lastZ = NaN, lastFx = 9, lastFz = 9, force = true, queued = 0;
    const tierVD = () => ctx3.perf && ctx3.perf.tier && ctx3.perf.tier.viewDistance || 600;
    const loadR = () => Math.min(opts.loadRadius ?? tierVD() * 0.9, tierVD());
    const unloadR = () => opts.unloadRadius ?? loadR() * 1.6;
    function readOrigin() {
      if (ctx3.origin && ctx3.origin.toWorld) {
        const w = ctx3.origin.toWorld(0, 0);
        ox = w.x;
        oz = w.z;
      } else {
        ox = 0;
        oz = 0;
      }
    }
    readOrigin();
    const offs = [];
    if (ctx3.events) {
      offs.push(ctx3.events.on("world:rebase", () => {
        readOrigin();
        for (const c of cells.values()) if (c.obj && place) c.obj.position.set(c.cx * cell - ox, c.obj.position.y, c.cz * cell - oz);
        force = true;
      }));
      offs.push(ctx3.events.on("perf:quality", () => {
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
          cells.delete(key(c.cx, c.cz));
          console.error("[streamer] build", e);
          return;
        }
        if (res && typeof res.next === "function") {
          c.gen = res;
          const end = performance.now() + 1;
          let step2;
          do {
            step2 = res.next();
          } while (!step2.done && performance.now() < end && c.state !== "dead");
          if (!step2.done) {
            schedule(run, priority);
            return;
          }
          c.gen = null;
          queued--;
          finish(c, step2.value);
        } else if (res && typeof res.then === "function") {
          queued--;
          res.then((o) => finish(c, o), (e) => {
            c.building = false;
            stats.pending--;
            c.state = "dead";
            cells.delete(key(c.cx, c.cz));
            console.error("[streamer] build", e);
          });
        } else {
          queued--;
          finish(c, res);
        }
      };
      schedule(run, priority);
    }
    const schedule = (fn, p) => ctx3.perf && ctx3.perf.schedule ? ctx3.perf.schedule(fn, p) : setTimeout(fn, 0);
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
      cells.delete(key(c.cx, c.cz));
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
        const R3 = loadR(), U = unloadR(), back = R3 * backFactor;
        const n = Math.ceil(R3 * inv) + 1, ccx = Math.floor(x * inv), ccz = Math.floor(z * inv);
        for (let cx = ccx - n; cx <= ccx + n; cx++) for (let cz = ccz - n; cz <= ccz + n; cz++) {
          const mx = (cx + 0.5) * cell - x, mz = (cz + 0.5) * cell - z;
          const d = Math.sqrt(mx * mx + mz * mz);
          const w = d > 1e-3 ? 0.5 + 0.5 * (mx * fx2 + mz * fz) / d : 1;
          const lim = back + (R3 - back) * ss(0.15, 0.95, w);
          const k = key(cx, cz);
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
            cells.set(key(q.cx, q.cz), c);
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
            if (c.state === "pending") c.state = "dead", cells.delete(key(c.cx, c.cz));
            else free(c);
          }
        }
      },
      /** Retire et libère toutes les cellules (changement de monde, retour au menu). */
      clear() {
        for (const c of [...cells.values()]) {
          if (c.state === "pending") {
            c.state = "dead";
            cells.delete(key(c.cx, c.cz));
          } else free(c);
        }
        force = true;
      },
      /** Objet de la cellule qui contient le point monde (x, z), ou null si pas (encore) construite. */
      cellAt(x, z) {
        const c = cells.get(key(Math.floor(x * inv), Math.floor(z * inv)));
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
  var KEEP, key, ss;
  var init_streamer = __esm({
    "common/render/streamer.js"() {
      KEEP = 1.18;
      key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
      ss = (a, b, x) => {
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
      const mats = meshes.map((m) => new THREE2.Matrix4().multiplyMatrices(rootInv, m.matrixWorld));
      const key2 = opts.cacheKey ? opts.cacheKey + "|" + mat.uuid : meshes.map((m, i) => m.geometry.uuid + ":" + mats[i].elements.map((x) => Math.round(x * 1e4)).join(",")).join("|") + "|" + mat.uuid;
      let entry = cacheMap.get(key2);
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
          const g = m.geometry, P4 = g.attributes.position, N2 = g.attributes.normal, C2 = g.attributes.color;
          nm.getNormalMatrix(mats[bi]);
          for (let i = 0; i < P4.count; i++) {
            v.fromBufferAttribute(P4, i).applyMatrix4(mats[bi]);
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
          } else for (let i = 0; i < P4.count; i++) index.push(o + i);
          o += P4.count;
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
        cacheMap.set(key2, entry);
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

  // common/world/colliders.js
  function createColliders(cell) {
    const map = /* @__PURE__ */ new Map();
    const key2 = (cx, cz) => cx * 73856 + cz * 19349 + 1e7;
    const inv = 1 / cell;
    const out = { x: 0, z: 0, nx: 0, nz: 0, hit: false };
    const EMPTY2 = [];
    const get2 = (cx, cz) => map.get(key2(cx, cz));
    return {
      /** Enregistre la cellule (cx, cz) : { circles:[x,z,r,top,…], boxes:[x,z,hw,hd,top,…], wedges:[x,z,fx,fz,len,wid,h0,h1,…] }. */
      set(cx, cz, data) {
        map.set(key2(cx, cz), data);
      },
      remove(cx, cz) {
        map.delete(key2(cx, cz));
      },
      has: (cx, cz) => map.has(key2(cx, cz)),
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
          const d = get2(a, b);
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
          const d = get2(a, b);
          if (!d) continue;
          const B3 = d.boxes || EMPTY2;
          for (let i = 0; i < B3.length; i += 5) {
            const top = B3[i + 4];
            if (top > best && y >= top - 0.6 && Math.abs(x - B3[i]) < B3[i + 2] && Math.abs(z - B3[i + 1]) < B3[i + 3]) best = top;
          }
          const W2 = d.wedges || EMPTY2;
          for (let i = 0; i < W2.length; i += 8) {
            const dx = x - W2[i], dz = z - W2[i + 1], u = dx * W2[i + 2] + dz * W2[i + 3], v = -dx * W2[i + 3] + dz * W2[i + 2];
            if (u < 0 || u > W2[i + 4] || Math.abs(v) > W2[i + 5] * 0.5) continue;
            const h2 = base + W2[i + 6] + (W2[i + 7] - W2[i + 6]) * (u / W2[i + 4]);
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
  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t = t + 1831565813 >>> 0;
      let r = Math.imul(t ^ t >>> 15, 1 | t);
      r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r;
      return ((r ^ r >>> 14) >>> 0) / 4294967296;
    };
  }
  var clamp2, lerp, ss2, SEED;
  var init_noise = __esm({
    "common/world/noise.js"() {
      clamp2 = (v, a, b) => v < a ? a : v > b ? b : v;
      lerp = (a, b, t) => a + (b - a) * t;
      ss2 = (a, b, x) => {
        const t = clamp2((x - a) / (b - a), 0, 1);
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
  function mulberry32(a) {
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function biomeWeights(x, z) {
    const T4 = 0.65 * vn(x * 6e-4 + 300, z * 6e-4 + 120) + 0.35 * vn(x * 13e-4 + 50, z * 13e-4 + 70);
    const M2 = 0.65 * vn(x * 6e-4 + 900, z * 6e-4 + 40) + 0.35 * vn(x * 13e-4 + 400, z * 13e-4 + 20);
    const cold = 1 - ss3(0.29, 0.45, T4), hot = ss3(0.55, 0.71, T4), tmp = 1 - cold - hot;
    const dry = 1 - ss3(0.33, 0.49, M2), wet = ss3(0.51, 0.67, M2), mid = 1 - dry - wet;
    BW[B_TUNDRA] = cold * dry;
    BW[B_TAIGA] = cold * (1 - dry);
    BW[B_PLAINS] = tmp * (dry + mid * 0.35);
    BW[B_FOREST] = tmp * (mid * 0.65 + wet);
    BW[B_JUNGLE] = hot * wet;
    BW[B_SAVANNA] = hot * mid;
    const wd = hot * dry, bm = ss3(0.5, 0.75, vn(x * 9e-4 + 40, z * 9e-4 + 80));
    BW[B_BADLANDS] = wd * bm;
    BW[B_DESERT] = wd * (1 - bm);
    const swN = ss3(0.77, 0.85, vn(x * 11e-4 + 500, z * 11e-4 + 300)), bN = ss3(0.72, 0.8, vn(x * 1e-3 + 700, z * 1e-3 + 900));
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
    t += Math.pow(Math.max(0, m - 0.5) * 2, 1.5) * 300;
    biomeWeights(x, z);
    const wd = BW[B_DESERT], wb = BW[B_BADLANDS], wsw = BW[B_SWAMP];
    if (wsw > 1e-3) t += (3 - t) * wsw * 0.75;
    if (wd > 1e-3) t += ((vn(x * 0.012 + 5, z * 0.012 + 9) - 0.5) * 16 + (vn(x * 0.03, z * 0.03) - 0.5) * 3) * wd;
    if (wb > 1e-3) {
      const s = t / 7, f = Math.floor(s), fr = s - f;
      t += ((f + ss3(0.3, 0.7, fr)) * 7 - t) * wb * 0.85;
    }
    return t + LIFT;
  }
  function baseHeight(x, z) {
    return (gfbm(x * 35e-4, z * 35e-4) - 0.5) * 80 + LIFT;
  }
  function mountainMass(x, z) {
    return ss3(0.47, 0.56, vn(x * 7e-4 + 100, z * 7e-4 + 50));
  }
  var LIFT, clamp3, ss3, mixv, B_TUNDRA, B_TAIGA, B_PLAINS, B_FOREST, B_JUNGLE, B_SAVANNA, B_DESERT, B_BADLANDS, B_SWAMP, B_BIRCH, BW;
  var init_relief = __esm({
    "common/world/relief.js"() {
      init_noise();
      LIFT = 13;
      clamp3 = (v, a, b) => Math.max(a, Math.min(b, v));
      ss3 = (a, b, x) => {
        const t = clamp3((x - a) / (b - a), 0, 1);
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
    return Math.max(1.4, baseHeight(x, z) * 0.85 + 1.5);
  }
  function roadAllowed(x, z) {
    return (1 - mountainMass(x, z)) * ss3(3, 8, baseHeight(x, z));
  }
  function biomeAt(x, z, h2) {
    if (h2 < SEA - 0.2) return "ocean";
    if (h2 < SEA + 2.5) return "beach";
    biomeWeights(x, z);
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
  function envelope(t) {
    const f = t / S, d = Math.abs(f - Math.round(f)) * S;
    return ss2(70, 260, d);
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
    if (roadAllowed(x, z) > 0.98 && smoothHeight(x, z) < 60) {
      const both = isHwy(i) && isHwy(j);
      if (both && h0 < 0.35 && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => roadAllowed(x + a * 330, z + b * 330) > 0.6)) s = { kind: "city", x, z, r0: 470, r1: 560, size: 2, seed: Math.floor(h0 * 1e6) };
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
    return 1 - ss2(s.r0, s.r1, Math.hypot(x - s.x, z - s.z));
  }
  function roadFeatures(cx, cz, cell) {
    const key2 = cx * 70001 + cz + cell * 13;
    let f = featCache.get(key2);
    if (f) return f;
    f = { ramps: [], pads: [] };
    featCache.set(key2, f);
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
  function addRamp(f, x, z, vertical2, idx, tc, x0, x1, z0, z1, t, hr) {
    if (x < x0 || x >= x1 || z < z0 || z >= z1) return;
    if (roadAllowed(x, z) < 0.97) return;
    if (settlementNear(x, z) || settlementNear(x + (vertical2 ? 0 : 70), z + (vertical2 ? 70 : 0)) || settlementNear(x - (vertical2 ? 0 : 70), z - (vertical2 ? 70 : 0))) return;
    roadTangent(vertical2, idx, tc, t);
    const yaw = Math.atan2(-t.x, -t.z);
    f.ramps.push({ x, z, yaw, len: 14, gap: 15, wid: 7.4, rise: 2.1 + hr * 0.9 });
    for (const s of [-1, 1]) {
      const o = s * (14 + 15 / 2 + 14 + 14);
      f.pads.push({ x: x + t.x * o, z: z + t.z * o, yaw, dir: -s });
    }
  }
  var S, WARP, HWY_HALF, LANE_HALF, FREQ, isHwy, halfWidth, _r, cache2, SEG, featCache;
  var init_roads = __esm({
    "common/world/roads.js"() {
      init_noise();
      init_shape();
      S = 700;
      WARP = 46;
      HWY_HALF = 5.2;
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
  function lin(hex2) {
    const f = (v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return [f(hex2 >> 16 & 255), f(hex2 >> 8 & 255), f(hex2 & 255)];
  }
  function template(fn) {
    const b = new MeshBuilder(256);
    fn(b);
    return { n: b.n, pos: b.pos.slice(0, b.n * 3), nor: b.nor.slice(0, b.n * 3), col: b.col.slice(0, b.n * 3) };
  }
  function box(b, x, y, z, w, h2, d, c, yaw = 0, top = null) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), hw = w / 2, hd = d / 2;
    const R3 = (lx, lz, ly) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const a = R3(-hw, hd, 0), bb = R3(hw, hd, 0), cc = R3(hw, -hd, 0), dd = R3(-hw, -hd, 0);
    const e = R3(-hw, hd, h2), f = R3(hw, hd, h2), g = R3(hw, -hd, h2), hh = R3(-hw, -hd, h2);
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
    const V2 = IV.map((v, i) => {
      const j = 1 + ((Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453 % 1 + 1) % 1 - 0.5) * 2 * jitter;
      return [x + v[0] * rx * j, y + v[1] * ry * j, z + v[2] * rz * j];
    });
    IF.forEach((f, k) => {
      const up = (V2[f[0]][1] + V2[f[1]][1] + V2[f[2]][1]) / 3 - y;
      const col = shade(c, 0.82 + 0.3 * Math.max(0, Math.min(1, up / (ry || 1) + 0.5)) + k % 3 * 0.02);
      b.tri(V2[f[0]][0], V2[f[0]][1], V2[f[0]][2], V2[f[1]][0], V2[f[1]][1], V2[f[1]][2], V2[f[2]][0], V2[f[2]][1], V2[f[2]][2], col);
    });
  }
  function gable(b, x, y, z, w, d, h2, c, yaw = 0, overhang = 0.4) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), hw = w / 2 + overhang, hd = d / 2 + overhang;
    const R3 = (lx, lz, ly) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const a = R3(-hw, hd, 0), bb = R3(hw, hd, 0), cc = R3(hw, -hd, 0), dd = R3(-hw, -hd, 0), r1 = R3(-hw, 0, h2), r2 = R3(hw, 0, h2);
    b.quad(a, bb, r2, r1, shade(c, 1.05));
    b.quad(cc, dd, r1, r2, shade(c, 0.8));
    b.tri(...bb, ...cc, ...r2, shade(c, 0.7));
    b.tri(...dd, ...a, ...r1, shade(c, 0.7));
  }
  function wedge(b, ox, oz, fx2, fz, u0, len, wid, y0, h0, h1) {
    const rx = -fz, rz = fx2, hw = wid / 2;
    const P4 = (u, v, h2) => [ox + fx2 * u + rx * v, y0 + h2, oz + fz * u + rz * v];
    const in_ = P4(u0 + len / 2, 0, (h0 + h1) / 4 - 0.05);
    const seg = 4;
    for (let s = 0; s < seg; s++) {
      const ua = u0 + len * s / seg, ub = u0 + len * (s + 1) / seg, ha = h0 + (h1 - h0) * s / seg, hb = h0 + (h1 - h0) * (s + 1) / seg;
      b.quadOut(P4(ua, -hw, ha + 0.02), P4(ua, hw, ha + 0.02), P4(ub, hw, hb + 0.02), P4(ub, -hw, hb + 0.02), s & 1 ? WEDGE_D : WEDGE_Y, in_);
    }
    b.quadOut(P4(u0, -hw, 0), P4(u0 + len, -hw, 0), P4(u0 + len, -hw, h1), P4(u0, -hw, h0), WEDGE_S, in_);
    b.quadOut(P4(u0, hw, 0), P4(u0 + len, hw, 0), P4(u0 + len, hw, h1), P4(u0, hw, h0), WEDGE_S, in_);
    if (h1 > h0) b.quadOut(P4(u0 + len, -hw, 0), P4(u0 + len, hw, 0), P4(u0 + len, hw, h1), P4(u0 + len, -hw, h1), shade(WEDGE_S, 0.8), in_);
    else b.quadOut(P4(u0, -hw, 0), P4(u0, hw, 0), P4(u0, hw, h0), P4(u0, -hw, h0), shade(WEDGE_S, 0.8), in_);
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
          const P4 = this.pos, N2 = this.nor, C2 = this.col, tp = t.pos, tn = t.nor, tc = t.col;
          const tr = tint2 ? tint2[0] : 1, tg = tint2 ? tint2[1] : 1, tb = tint2 ? tint2[2] : 1;
          let o = this.n * 3;
          for (let i = 0, e = t.n * 3; i < e; i += 3, o += 3) {
            const px = tp[i] * sx, py = tp[i + 1] * sy, pz = tp[i + 2] * sx;
            P4[o] = px * cs + pz * sn + x;
            P4[o + 1] = py + y;
            P4[o + 2] = -px * sn + pz * cs + z;
            N2[o] = tn[i] * cs + tn[i + 2] * sn;
            N2[o + 1] = tn[i + 1];
            N2[o + 2] = -tn[i] * sn + tn[i + 2] * cs;
            C2[o] = tc[i] * tr;
            C2[o + 1] = tc[i + 1] * tg;
            C2[o + 2] = tc[i + 2] * tb;
          }
          this.n += t.n;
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
    if (dV < hwV + 30) {
      const ra = roadAllowed(cxV, z);
      kV = (1 - ss2(hwV + 2, hwV + 28, dV)) * ss2(0.5, 0.95, ra);
      if (kV > 0) hV = roadHeight(cxV, z);
    }
    if (dH < hwH + 30) {
      const ra = roadAllowed(x, czH);
      kH = (1 - ss2(hwH + 2, hwH + 28, dH)) * ss2(0.5, 0.95, ra);
      if (kH > 0) hH = roadHeight(x, czH);
    }
    if (kV > 0 || kH > 0) {
      const jx = iV * S, jz = jH * S;
      const pV = 1 - ss2(9, 40, Math.abs(z - jz)), pH = 1 - ss2(9, 40, Math.abs(x - jx));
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
      const pt2 = ss3(0.62, 0.8, big);
      r += w * (0.9 - 0.25 * pt2);
      g += w * (0.93 - 0.22 * pt2);
      b += w * (0.96 - 0.18 * pt2);
    }
    w = BW[B_TAIGA];
    if (w > 0) {
      const ps = ss3(0.4, 0.6, mid);
      r += w * mixv(0.14 * sh, 0.88, ps);
      g += w * mixv(0.27 * sh, 0.92, ps);
      b += w * mixv(0.18 * sh, 0.94, ps);
    }
    w = BW[B_PLAINS];
    if (w > 0) {
      const l = ss3(0.45, 0.7, big);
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
      const p = ss3(0.4, 0.65, mid);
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
    const sand = 1 - ss3(-12, -7, hg), sk = 0.85 + dn * 0.2;
    r = mixv(r, 0.78 * sk, sand);
    g = mixv(g, 0.7 * sk, sand);
    b = mixv(b, 0.5 * sk, sand);
    const hotW = BW[B_DESERT] + BW[B_BADLANDS] + BW[B_SAVANNA];
    const rock = Math.max(ss3(48, 80, hg), ss3(0.6, 1.6, slope)), rk = 0.8 + dn * 0.35;
    r = mixv(r, mixv(0.43, 0.6, hotW) * rk, rock);
    g = mixv(g, mixv(0.42, 0.45, hotW) * rk, rock);
    b = mixv(b, mixv(0.43, 0.35, hotW) * rk, rock);
    const ss0 = snowLine() - LIFT, snow = ss3(ss0, ss0 + 14, hg) * (1 - ss3(0.8, 1.8, slope) * 0.6);
    r = mixv(r, 0.93, snow);
    g = mixv(g, 0.95, snow);
    b = mixv(b, 0.98, snow);
    out[0] = Math.pow(r, 2.2);
    out[1] = Math.pow(g, 2.2);
    out[2] = Math.pow(b, 2.2);
    const rr = nearestRoad(x, z);
    if (rr.d < rr.half + 3.5) {
      const k = 1 - ss2(rr.half, rr.half + 3.5, rr.d);
      const a = mix(out, P.verge, k * 0.8 * roadAllowed(x, z));
      out[0] = a[0];
      out[1] = a[1];
      out[2] = a[2];
    }
    const s = settlementNear(x, z);
    if (s) {
      const w2 = s.kind === "city" ? 1 - ss2(0, 30, Math.max(Math.abs(x - s.x) - 345, Math.abs(z - s.z) - 357)) : ss2(s.r0, s.r0 - 30, Math.hypot(x - s.x, z - s.z)) * 0.5;
      const a = mix(out, P.concrete, w2);
      out[0] = a[0];
      out[1] = a[1];
      out[2] = a[2];
    }
    return out;
  }
  var P;
  var init_terrain = __esm({
    "common/world/terrain.js"() {
      init_noise();
      init_shape();
      init_roads();
      init_builder();
      init_relief();
      init_shape();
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
        log: N("log", 5),
        stump: N("stump_old", 5),
        mushroom: N("mushroom_redGroup", 4)
      };
      HOUSES = "abcdefghijklmnopqrstu".split("").map((c) => "house_" + c);
    }
  });

  // common/world/cities/buildings.js
  function windows(win2, cx, cz, w, d, y0, h2, r, step2 = 3.4, density = 0.4) {
    const rows0 = Math.max(1, Math.floor((h2 - 3) / step2));
    let k = 1;
    const cols0 = Math.floor(Math.max(w, d) / step2);
    while (rows0 * cols0 * 4 / (k * k) > 380) k++;
    const sx = step2 * k, sy = step2 * k;
    const face = (ox, oz, ax, az, nx, nz, len) => {
      const n = Math.max(1, Math.floor(len / sx));
      for (let c = 0; c < n; c++) {
        const u = (c + 0.5 - n / 2) * sx;
        for (let y = y0 + 2.4; y + 2.1 < y0 + h2; y += sy) {
          const lit = r() < density, col = lit ? WIN_LIT : WIN_OFF, hw = 0.85 * (1 + (k - 1) * 0.3);
          const px = ox + ax * u + nx * 0.07, pz = oz + az * u + nz * 0.07;
          const a = [px - ax * hw, y, pz - az * hw], b = [px + ax * hw, y, pz + az * hw], c2 = [px + ax * hw, y + 1.9, pz + az * hw], e = [px - ax * hw, y + 1.9, pz - az * hw];
          win2.quad(a, b, c2, e, col);
        }
      }
    };
    face(cx, cz + d / 2, 1, 0, 0, 1, w);
    face(cx, cz - d / 2, -1, 0, 0, -1, w);
    face(cx + w / 2, cz, 0, -1, 1, 0, d);
    face(cx - w / 2, cz, 0, 1, -1, 0, d);
  }
  function tower(b, win2, x, y, z, w, d, h2, r) {
    const glass = r() < 0.6, wall = glass ? GLASS[Math.floor(r() * GLASS.length)] : WALLS[Math.floor(r() * 5)];
    box(b, x, y, z, w + 5, 5, d + 5, shade(wall, 1.15));
    box(b, x, y + 5, z, w, h2 - 5, d, wall, 0, shade(wall, 0.7));
    box(b, x, y + h2, z, w * 0.55, 3.5, d * 0.55, shade(wall, 0.8));
    if (h2 > 60) cyl(b, x, y + h2 + 3.5, z, 0.25, 0.1, 12, 4, lin(11580600));
    windows(win2, x, z, w, d, y + 5, h2 - 5, r, 3.6, 0.28);
    return h2;
  }
  function block(b, win2, x, y, z, w, d, h2, r) {
    const wall = WALLS[Math.floor(r() * WALLS.length)];
    box(b, x, y, z, w, h2, d, wall, 0, shade(wall, 0.72));
    box(b, x, y + h2, z, w + 0.5, 0.6, d + 0.5, shade(wall, 0.85));
    if (r() < 0.6) box(b, x + (r() - 0.5) * w * 0.4, y + h2 + 0.6, z + (r() - 0.5) * d * 0.4, 3.5, 2.2, 3, lin(9343640));
    windows(win2, x, z, w, d, y, h2, r, 3.3, 0.35);
    return h2;
  }
  function house(b, win2, x, y, z, w, d, h2, yaw, r) {
    const wall = WALLS[Math.floor(r() * 5)], roof = ROOFS[Math.floor(r() * ROOFS.length)];
    box(b, x, y, z, w, h2, d, wall, yaw);
    gable(b, x, y + h2, z, w, d, Math.min(w, d) * 0.45 + 0.4, roof, yaw);
    box(b, x + Math.cos(yaw) * w * 0.28, y + h2 + 0.8, z - Math.sin(yaw) * w * 0.28, 0.9, 2.2, 0.9, lin(9071448));
    const turned = Math.abs(Math.sin(yaw)) > 0.5;
    windows(win2, x, z, turned ? d : w, turned ? w : d, y + 0.2, h2 - 0.2, r, 3.4, 0.45);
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
        if (s.kind === "city") city(env2, s);
        else village(env2, s);
      }
    }
  }
  function strip(b, env2, ax, az, bx, bz, half, y, col) {
    const x1 = Math.max(Math.min(ax, bx), env2.x0), x2 = Math.min(Math.max(ax, bx), env2.x0 + env2.cell);
    const z1 = Math.max(Math.min(az, bz), env2.z0), z2 = Math.min(Math.max(az, bz), env2.z0 + env2.cell);
    if (x2 <= x1 || z2 <= z1) return;
    b.quad([x1 - env2.x0, y, z2 - env2.z0], [x2 - env2.x0, y, z2 - env2.z0], [x2 - env2.x0, y, z1 - env2.z0], [x1 - env2.x0, y, z1 - env2.z0], col);
  }
  function city(env2, s) {
    const { b, win: win2, boxes, circles, T: T4 } = env2;
    const R3 = P_CODE * 3, y = s.h;
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const o = k * P_CODE;
      strip(b, env2, s.x - R3, s.z + o - 4.5, s.x + R3, s.z + o + 4.5, 4.5, y + 0.14, ASPHALT);
      strip(b, env2, s.x + o - 4.5, s.z - R3, s.x + o + 4.5, s.z + R3, 4.5, y + 0.14, ASPHALT);
      for (let t = -R3 + 4; t < R3 - 6; t += 9) {
        if (Math.abs((t + R3) % P_CODE - P_CODE / 2) > 1e9) continue;
        const m = (t % P_CODE + P_CODE) % P_CODE;
        if (m < 8 || m > P_CODE - 8) continue;
        strip(b, env2, s.x + t, s.z + o - 0.12, s.x + t + 4, s.z + o + 0.12, 0.12, y + 0.17, LINE);
        strip(b, env2, s.x + o - 0.12, s.z + t, s.x + o + 0.12, s.z + t + 4, 0.12, y + 0.17, LINE);
      }
    }
    for (let kx = -3; kx < 3; kx++) for (let kz = -3; kz < 3; kz++) {
      const cx = s.x + (kx + 0.5) * P_CODE, cz = s.z + (kz + 0.5) * P_CODE;
      if (!inCell(env2, cx, cz)) continue;
      const r = rng(s.seed * 31 + (kx + 5) * 97 + (kz + 5) * 13);
      const q = Math.hypot(kx + 0.5, kz + 0.5) / 3.2;
      const [lx, lz] = L(env2, cx, cz);
      const w = P_CODE - 10;
      const park = r() < 0.11 && q > 0.25;
      const suburb = !park && (q > 0.62 || q > 0.45 && r() < 0.3);
      box(b, lx, y, lz, w, 0.28, w, park ? PARK : suburb ? LAWN : SIDEWALK);
      if (park) {
        for (let n = 0; n < 7; n++) {
          const tx = lx + (r() - 0.5) * (w - 8), tz = lz + (r() - 0.5) * (w - 8), t = T4[r() < 0.7 ? "oak" : "birch"][n % 3];
          b.add(t, tx, y + 0.28, tz, r() * 6, 0.9 + r() * 0.5);
          circles.push(tx + env2.x0, tz + env2.z0, 0.6, y + 8);
        }
        cyl(b, lx, y + 0.28, lz, 3.2, 3, 0.9, 10, STONE);
        cyl(b, lx, y + 1.18, lz, 2.5, 2.5, 0.05, 10, lin(5941193));
        circles.push(cx, cz, 3.2, y + 1.2);
      } else if (suburb) {
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
          const hx = lx + (a - 0.5) * 21 + (r() - 0.5) * 2, hz = lz + (c - 0.5) * 21 + (r() - 0.5) * 2;
          const hw = 11 + r() * 4, hd = 8 + r() * 3, h2 = 3.6 + r() * 1.2, yaw = r() < 0.5 ? 0 : Math.PI / 2;
          house(b, win2, hx, y + 0.28, hz, hw, hd, h2, yaw, r);
          const turned = yaw > 1;
          boxes.push(hx + env2.x0, hz + env2.z0, (turned ? hd : hw) / 2, (turned ? hw : hd) / 2, y + h2 + 4.5);
          if (r() < 0.7) {
            const t = T4.oak[Math.floor(r() * 3)], tx = hx + (r() < 0.5 ? -1 : 1) * 8.5, tz = hz + (r() - 0.5) * 6;
            b.add(t, tx, y + 0.28, tz, r() * 6, 0.7 + r() * 0.4);
            circles.push(tx + env2.x0, tz + env2.z0, 0.5, y + 6);
          }
        }
      } else {
        const core = q < 0.28 ? 1 : q < 0.5 ? 0.5 : 0;
        const bw = 24 + r() * 10, bd = 24 + r() * 10;
        let h2;
        if (core === 1 || core === 0.5 && r() < 0.25) h2 = tower(b, win2, lx, y + 0.28, lz, bw * 0.85, bd * 0.85, 42 + r() * (core === 1 ? 62 : 30), r);
        else h2 = block(b, win2, lx, y + 0.28, lz, bw, bd, 11 + r() * (core ? 22 : 12), r);
        boxes.push(cx, cz, (core === 1 ? bw * 0.85 + 5 : bw) / 2, (core === 1 ? bd * 0.85 + 5 : bd) / 2, y + 0.28 + (core === 1 ? 5 : h2));
      }
    }
    for (let kx = -3; kx <= 3; kx++) for (let kz = -3; kz <= 3; kz++) {
      const px = s.x + kx * P_CODE + 6.5, pz = s.z + kz * P_CODE + 6.5;
      if (!inCell(env2, px, pz)) continue;
      const [lx, lz] = L(env2, px, pz);
      cyl(b, lx, y, lz, 0.14, 0.1, 6.2, 4, lin(4869973));
      box(b, lx - 0.5, y + 6.1, lz, 1.4, 0.18, 0.35, lin(4869973));
      circles.push(px, pz, 0.25, y + 6);
    }
    env2.excl.push(s.x, s.z, s.r0 + 30);
  }
  function village(env2, s) {
    const { b, win: win2, boxes, circles, T: T4 } = env2;
    const r = rng(s.seed * 7 + 5), y = s.h;
    const n = 6 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const a = r() * 6.2832, rr = 24 + r() * 32;
      let hx = s.x + Math.cos(a) * rr, hz = s.z + Math.sin(a) * rr;
      if (Math.abs(hx - s.x) < 13 || Math.abs(hz - s.z) < 13) continue;
      if (!inCell(env2, hx, hz)) continue;
      const w = 7 + r() * 4, d = 6 + r() * 3, h2 = 3 + r() * 0.8, yaw = r() < 0.5 ? 0 : Math.PI / 2;
      const [lx, lz] = L(env2, hx, hz);
      house(b, win2, lx, y, lz, w, d, h2, yaw, r);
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
  var P_CODE, ASPHALT, LINE, SIDEWALK, LAWN, PARK, STONE, inCell, L;
  var init_code = __esm({
    "common/world/cities/code.js"() {
      init_roads();
      init_noise();
      init_builder();
      init_buildings();
      P_CODE = 52;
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

  // common/world/cities/goofy.js
  function goofyCity(env2, s) {
    const { b, win: win2, x0, z0, cell } = env2, y = s.h;
    const rng2 = mulberry32(s.seed * 2654435761 >>> 0);
    const inC = (x, z) => x >= x0 && x < x0 + cell && z >= z0 && z < z0 + cell;
    const near = (x, z, m) => x > x0 - m && x < x0 + cell + m && z > z0 - m && z < z0 + cell + m;
    const L3 = (x, z) => [x - x0, z - z0];
    const flat = (cx, cz, w, d, off, col) => {
      if (!near(cx, cz, w / 2 + d / 2 + 2)) return;
      const [lx, lz] = L3(cx, cz), yy = y + off;
      b.quadOut([lx - w / 2, yy, lz + d / 2], [lx + w / 2, yy, lz + d / 2], [lx + w / 2, yy, lz - d / 2], [lx - w / 2, yy, lz - d / 2], col, [lx, yy - 5, lz]);
    };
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
    const doLamp = (u, v) => {
      const wx = s.x + u, wz = s.z + v;
      if (!inC(wx, wz)) return;
      const [lx, lz] = L3(wx, wz);
      box(b, lx, y + 0.2, lz, 0.2, 6, 0.2, POLE);
      box(b, lx, y + 6.2, lz, 1, 0.25, 0.4, G2([1, 0.85, 0.5]));
      env2.circles.push(wx, wz, 0.35, y + 6);
    };
    const windows2 = (cx, cz, hw, hd, ya, yb, lit) => {
      const fl = Math.max(1, Math.floor((yb - ya) / 3.6)), col = lit ? WIN_LIT2 : WIN_DARK;
      for (let f = 0; f < fl; f++) {
        const y0 = ya + 1.2 + f * 3.6, y1 = y0 + 1.6, ins = [cx, y0, cz];
        if (y1 > yb - 0.4) break;
        const c = lit && (f * 7 + Math.floor(cx) & 3) === 0 ? WIN_DARK : col;
        win2.quadOut([cx - hw + 1, y0, cz + hd + 0.06], [cx + hw - 1, y0, cz + hd + 0.06], [cx + hw - 1, y1, cz + hd + 0.06], [cx - hw + 1, y1, cz + hd + 0.06], c, ins);
        win2.quadOut([cx + hw - 1, y0, cz - hd - 0.06], [cx - hw + 1, y0, cz - hd - 0.06], [cx - hw + 1, y1, cz - hd - 0.06], [cx + hw - 1, y1, cz - hd - 0.06], c, ins);
        win2.quadOut([cx + hw + 0.06, y0, cz + hd - 1], [cx + hw + 0.06, y0, cz - hd + 1], [cx + hw + 0.06, y1, cz - hd + 1], [cx + hw + 0.06, y1, cz + hd - 1], c, ins);
        win2.quadOut([cx - hw - 0.06, y0, cz - hd + 1], [cx - hw - 0.06, y0, cz + hd - 1], [cx - hw - 0.06, y1, cz + hd - 1], [cx - hw - 0.06, y1, cz - hd + 1], c, ins);
      }
    };
    const lot = (cu, cv, cf, sv) => {
      const wx = s.x + cu, wz = s.z + cv, rr = rng2(), col = WALL[rng2() * 6 | 0], tw0 = rng2(), tw1 = rng2(), tw2 = rng2(), tw3 = rng2(), ac = rng2(), neon = NEON[rng2() * 4 | 0], gl = GLASS2[rng2() * 3 | 0];
      if (nearestRoad(wx, wz).d < 32 || nearestRoad(wx + 14, wz + 14).d < 18 || nearestRoad(wx - 14, wz - 14).d < 18) return;
      if (!inC(wx, wz)) return;
      const [lx, lz] = L3(wx, wz);
      if (rr < 0.1) {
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
        box(b, lx, y, lz, 27, pod, 27, col);
        windows2(lx, lz, 13.5, 13.5, y, y + pod, tw3 < 0.5);
        box(b, lx, y + pod - 1, lz, (tw + 2.5) * 2, H - pod + 1, (tw + 2.5) * 2, gl);
        windows2(lx, lz, tw + 2.5, tw + 2.5, y + pod, y + H, tw3 < 0.5);
        box(b, lx, y + H - 1, lz, (tw - 1) * 2, H * 0.12 + 1, (tw - 1) * 2, gl);
        box(b, lx, y + H * 1.12, lz, 0.4, 10 + ac * 14, 0.4, [0.45, 0.45, 0.48]);
        env2.boxes.push(wx, wz, 13.5, 13.5, y + pod);
        env2.boxes.push(wx, wz, tw + 2.5, tw + 2.5, y + H);
        top = y + pod;
      } else if (rr < 0.78) {
        const H = 14 + tw0 * 26 * (0.5 + cf), w = 11.5 + tw1 * 2;
        box(b, lx, y, lz, w * 2, H, w * 2, col);
        windows2(lx, lz, w, w, y, y + H, tw3 < 0.5);
        env2.boxes.push(wx, wz, w, w, y + H);
        top = y + H;
      } else {
        const H = 7 + tw0 * 5;
        box(b, lx, y, lz, 27, H, 27, col);
        windows2(lx, lz, 13.5, 13.5, y, y + H, true);
        const zf = lz + sv * 13.8;
        win2.quadOut([lx - 4, y + 4, zf], [lx + 4, y + 4, zf], [lx + 4, y + 5.6, zf], [lx - 4, y + 5.6, zf], neon, [lx, y + 4, zf - sv * 6]);
        win2.quadOut([lx + 4, y + 4, zf], [lx - 4, y + 4, zf], [lx - 4, y + 5.6, zf], [lx + 4, y + 5.6, zf], neon, [lx, y + 4, zf + sv * 6]);
        env2.boxes.push(wx, wz, 13.5, 13.5, y + H);
        top = y + H;
      }
      for (let i = 0; i < 2; i++) box(b, lx + (tw1 * (i + 1) % 1 - 0.5) * 12, top, lz + (tw2 * (i + 2) % 1 - 0.5) * 12, 2.4, 1.4, 2.4, [0.2, 0.21, 0.22]);
    };
    for (const side of [-1, 1]) for (let n = 0; n < 4; n++) for (let r = -4; r <= 4; r++) {
      const bu = side * (60 + 80 * n), bv = 80 * r, cf = 1 - clamp3(Math.hypot(bu * 0.8, bv) / 420, 0, 1);
      const bx = s.x + bu, bz = s.z + bv;
      const lamps = [];
      for (const sU of [-1, 1]) for (const sV of [-1, 1]) lamps.push([bu + sU * 31, bv + sV * 20]);
      if (near(bx, bz, 50)) {
        if (nearestRoad(bx, bz).d > 40) flat(bx, bz, 64, 64, 0.24, SIDE);
        for (const [u, v] of lamps) doLamp(u, v);
      }
      for (const lu of [-15, 15]) for (const lv of [-15, 15]) lot(bu + lu, bv + lv, cf, lv < 0 ? -1 : 1);
    }
    env2.excl.push(s.x, s.z, CITY_HU + 10);
  }
  function picketFence(env2, cx, cz, y, len, axis = 0) {
    if (cx < env2.x0 - len || cx > env2.x0 + env2.cell + len || cz < env2.z0 - len || cz > env2.z0 + env2.cell + len) return;
    const W2 = lin(15921126), n = Math.max(2, Math.round(len / 1.2));
    const lx = cx - env2.x0, lz = cz - env2.z0;
    for (let i = 0; i <= n; i++) {
      const t = -len / 2 + len * i / n;
      box(env2.b, lx + (axis ? 0 : t), y, lz + (axis ? t : 0), 0.11, 0.95, 0.11, W2);
    }
    box(env2.b, lx, y + 0.35, lz, axis ? 0.07 : len, 0.07, axis ? len : 0.07, W2);
    box(env2.b, lx, y + 0.7, lz, axis ? 0.07 : len, 0.07, axis ? len : 0.07, W2);
  }
  var G2, WALL, GLASS2, NEON, ASPH, SIDE, GRASS, WHITE, YEL, POLE, WIN_LIT2, WIN_DARK, US, VS, CITY_HU;
  var init_goofy = __esm({
    "common/world/cities/goofy.js"() {
      init_relief();
      init_roads();
      init_builder();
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

  // common/world/cities/index.js
  function buildSettlements(env2) {
    const M2 = env2.M;
    if (env2.far) return;
    if (!M2 || !M2.ready || !M2.has("straight") || !M2.has("crossroad") || !M2.has("house_a")) return buildCodeSettlements(env2);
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
        } else village2(env2, s);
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
    const r = rng(s.seed * 7 + 5), y = s.h, n = 7 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const a = r() * 6.2832, rr = 26 + r() * 34, hx = s.x + Math.cos(a) * rr, hz = s.z + Math.sin(a) * rr;
      if (Math.abs(hx - s.x) < 14 || Math.abs(hz - s.z) < 14 || !inCell2(env2, hx, hz)) continue;
      const nm = pick(r, HOUSES), yaw = Math.round(Math.atan2(s.x - hx, s.z - hz) / (Math.PI / 2)) * (Math.PI / 2), sc = 0.85 + r() * 0.3;
      if (put(env2, nm, hx, y, hz, yaw, sc)) {
        solid(env2, nm, hx, hz, yaw, sc, y);
        if (hash2(Math.round(hx), Math.round(hz), 41) < 0.6) smoke(env2, hx + 1.2, y + 6.6 * sc, hz - 0.8, 0.8 * sc);
        if (r() < 0.7) tree(env2, pick(r, ["gardenTree", "oak", "tree"]), hx + (r() < 0.5 ? -9 : 9), y, hz + (r() - 0.5) * 8, r, 0.9);
        if (r() < 0.55) picketFence(env2, hx, hz + 8.5, y, 12, 0);
      }
    }
    if (put(env2, "stoneL", s.x + 17, y, s.z + 17, 0.6, 0.5)) env2.circles.push(s.x + 17, s.z + 17, 1.6, y + 1.5);
    if (inCell2(env2, s.x - 24, s.z + 26)) {
      put(env2, "house_u", s.x - 24, y, s.z + 26, Math.PI, 1.5);
      solid(env2, "house_u", s.x - 24, s.z + 26, Math.PI, 1.5, y);
    }
    for (const [dx, dz] of [[-12, -12], [12, 12], [-12, 12], [12, -12]]) put(env2, "lamp", s.x + dx, y + Y0, s.z + dz, 0, 1);
    env2.excl.push(s.x, s.z, s.r0 + 10);
  }
  var P2, SLAB, LAWN2, PARK2, SOIL, Y0, inCell2, pick, SMOKE;
  var init_cities = __esm({
    "common/world/cities/index.js"() {
      init_roads();
      init_noise();
      init_builder();
      init_noise();
      init_catalog();
      init_code();
      init_goofy();
      P2 = 60;
      SLAB = lin(12171182);
      LAWN2 = lin(7909458);
      PARK2 = lin(6989899);
      SOIL = lin(10193507);
      Y0 = 0.14;
      inCell2 = (env2, x, z) => x >= env2.x0 && x < env2.x0 + env2.cell && z >= env2.z0 && z < env2.z0 + env2.cell;
      pick = (r, list2) => list2[Math.floor(r() * list2.length) % list2.length];
      SMOKE = null;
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
    const R3 = rng(cx * 7919 + cz * 104729), lx = px - x0, lz = pz - z0, y0 = y - 0.1;
    const kind = Math.floor(hash2(cx, cz, 4004) * 4);
    env2.excl.push(px, pz, 14);
    if (kind === 0) {
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.2832, rr = 6 + R3() * 1.5, hh = 1.5 + R3() * 4;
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
    const P4 = pts.map(([x, y]) => [flip ? -x : x, y]);
    for (let i = 1; i < P4.length - 1; i++) {
      const a = P4[0], c = flip ? P4[i + 1] : P4[i], d = flip ? P4[i] : P4[i + 1];
      b.tri(a[0], a[1], flip ? -z : z, c[0], c[1], flip ? -z : z, d[0], d[1], flip ? -z : z, col);
    }
  }
  function digit(b, d, x, y, w, h2, t, col, z, flip) {
    const s = SEG2[d] || "", x1 = x + w, ym = y + h2 / 2, y1 = y + h2;
    const R3 = { a: [x, y1 - t, x1, y1], b: [x1 - t, ym, x1, y1], c: [x1 - t, y, x1, ym], d: [x, y, x1, y + t], e: [x, y, x + t, ym], f: [x, ym, x + t, y1], g: [x, ym - t / 2, x1, ym + t / 2] };
    for (const k of s) poly(b, rect(...R3[k]), col, z, flip);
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
        digit(b, a, -0.27, cy - 0.17, 0.2, 0.34, 0.06, BLACK, 0.065, f);
        digit(b, c, 0.04, cy - 0.17, 0.2, 0.34, 0.06, BLACK, 0.065, f);
      });
    });
  }
  function roadsideSigns(env2) {
    const { b, x0, z0, cell } = env2, M2 = tpl();
    const put2 = (name, x, z, yaw) => {
      if (x < x0 || x >= x0 + cell || z < z0 || z >= z0 + cell) return;
      const y = heightAt(x, z);
      if (y < SEA + 0.6 || settlementNear(x, z)) return;
      b.add(M2[name], x - x0, y - 0.05, z - z0, yaw);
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
  var WHITE2, RED, BLUE, BLACK, YEL2, GREY, BACK, ngon, rect, SEG2, post, curveSign, stopSign, villageSign, arrowSign, T2, tpl, SPACING;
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
      BLACK = lin(1579035);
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
          poly(b, [[-0.04, cy - 0.28], [0.06, cy - 0.28], [0.06, cy + 0.02], [0.2, cy + 0.12], [0.14, cy + 0.2], [-0.04, cy + 0.08]], BLACK, 0.065, f);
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
          poly(b, rect(-0.95, 1.65, 0.95, 2.45), BLACK, 0.03, f);
          poly(b, rect(-0.9, 1.7, 0.9, 2.4), WHITE2, 0.045, f);
          poly(b, rect(-0.55, 1.82, 0.55, 2), BLACK, 0.06, f);
          poly(b, rect(-0.3, 2.08, 0.3, 2.22), BLACK, 0.06, f);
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
  function house2(s) {
    const h2 = (k) => hash2(s, k, 901);
    const w = 8 + h2(1) * 2, d = 6.4 + h2(2) * 1.2, two = h2(3) < 0.45, wh = two ? 5.6 : 3, wall = pick2(WALLS2, h2(4)), roof = pick2(ROOFS2, h2(5)), door = pick2(DOOR, h2(6));
    const t = template((b) => {
      box(b, 0, -0.7, 0, w + 0.4, 0.95, d + 0.4, shade(STONE3, 0.85));
      box(b, 0, 0.25, 0, w, wh, d, wall);
      box(b, 0, 0.25, 0, w + 0.18, 0.22, d + 0.18, TRIM);
      if (two) box(b, 0, 2.95, 0, w + 0.14, 0.2, d + 0.14, TRIM);
      gable(b, 0, wh + 0.25, 0, w, d, (d / 2 + 0.5) * 0.65, roof, 0, 0.5);
      box(b, w * 0.28, wh + 0.2, -d * 0.12, 0.8, 2.4, 0.8, K(9062970));
      box(b, w * 0.28, wh + 2.6, -d * 0.12, 1, 0.18, 1, STONE3);
      const dx = h2(7) < 0.5 ? 0 : h2(8) < 0.5 ? -w * 0.18 : w * 0.18;
      box(b, dx, 0.25, d / 2 + 0.05, 1.05, 2.15, 0.16, door);
      box(b, dx, 2.4, d / 2 + 0.7, 1.7, 0.2, 1.5, TRIM);
      box(b, dx - 0.75, 0.25, d / 2 + 1.35, 0.14, 2.2, 0.14, TRIM);
      box(b, dx + 0.75, 0.25, d / 2 + 1.35, 0.14, 2.2, 0.14, TRIM);
      box(b, dx, 0.1, d / 2 + 0.75, 2.1, 0.2, 1.3, STONE3);
      for (let f = 0; f < (two ? 2 : 1); f++) {
        const y = 1.2 + f * 2.75;
        for (const sx of [-1, 1]) {
          const px = sx * w * 0.3;
          if (f === 0 && Math.abs(px - dx) < 1.5) continue;
          win(b, px, y, d / 2, 1.05, 1.3, 1);
        }
        if (two && f === 1) win(b, dx, y, d / 2, 1.05, 1.3, 1);
        win(b, -w * 0.25, y, -d / 2, 1, 1.3, -1);
        win(b, w * 0.25, y, -d / 2, 1, 1.3, -1);
      }
    });
    return { t, hx: w / 2 + 0.3, hz: d / 2 + 0.3, top: wh + 2.4 };
  }
  function cabin(s, snowy) {
    const h2 = (k) => hash2(s, k, 902);
    const w = 6.6 + h2(1) * 1.4, d = 5.2 + h2(2), wh = 2.7, logs = [K(7227948), K(8016947), K(6439466), K(8675388)];
    const t = template((b) => {
      box(b, 0, -0.6, 0, w + 0.5, 0.85, d + 0.5, shade(STONE3, 0.8));
      const n = 9, lh = wh / n;
      for (let i = 0; i < n; i++) {
        const c = logs[(i * 5 + s) % 4], y = 0.25 + i * lh;
        box(b, 0, y, 0, w + 0.45, lh * 0.94, d + 0.45, c);
      }
      box(b, 0, 0.25, 0, w + 0.62, 0.3, d + 0.62, shade(logs[0], 0.7));
      gable(b, 0, wh + 0.25, 0, w, d, 2.3, DARKW, 0, 0.7);
      if (snowy) gable(b, 0, wh + 0.4, 0, w + 0.2, d + 0.2, 2.3, K(15660023), 0, 0.72);
      box(b, w * 0.3, wh, -d * 0.2, 0.9, 3, 0.9, K(8223346));
      box(b, w * 0.3, wh + 3, -d * 0.2, 1.1, 0.16, 1.1, K(6117972));
      box(b, 0, 0.25, d / 2 + 0.3, 1, 2, 0.14, DARKW);
      win(b, -w * 0.3, 1.1, d / 2 + 0.25, 1.1, 1, 1, K(15779952));
      win(b, w * 0.28, 1.1, d / 2 + 0.25, 1.1, 1, 1);
      box(b, 0, 0.1, d / 2 + 1.2, w * 0.6, 0.18, 1.7, K(6111526));
      box(b, -w * 0.28, 0.25, d / 2 + 1.9, 0.2, 2.45, 0.2, K(6111526));
      box(b, w * 0.28, 0.25, d / 2 + 1.9, 0.2, 2.45, 0.2, K(6111526));
      box(b, 0, 2.7, d / 2 + 1.2, w * 0.66, 0.16, 2, DARKW);
      for (let i = 0; i < 3; i++) box(b, -w / 2 - 0.9, 0.05 + i * 0.3, -d * 0.2 - 0.5, 0.9, 0.28, 1.5 - i * 0.25, K(9071172));
    });
    return { t, hx: w / 2 + 0.6, hz: d / 2 + 0.6, top: wh + 2.6 };
  }
  function adobe(s) {
    const h2 = (k) => hash2(s, k, 903);
    const w = 7 + h2(1) * 2, d = 6 + h2(2) * 1.5, sand = pick2([K(14267779), K(13608047), K(14729622), K(13079906)], h2(3)), wood = K(7031343);
    const t = template((b) => {
      box(b, 0, -0.6, 0, w + 0.3, 0.85, d + 0.3, shade(sand, 0.8));
      box(b, 0, 0.25, 0, w, 3.2, d, sand);
      box(b, 0, 3.45, 0, w + 0.3, 0.25, d + 0.3, shade(sand, 1.06));
      box(b, -w * 0.12, 3.7, -d * 0.1, w * 0.5, 2.3, d * 0.55, shade(sand, 1.04));
      box(b, -w * 0.12, 6, -d * 0.1, w * 0.5 + 0.3, 0.22, d * 0.55 + 0.3, shade(sand, 1.1));
      for (let i = 0; i < 5; i++) {
        box(b, -w / 2 - 0.45, 3, -d / 2 + 0.8 + i * (d - 1.6) / 4, 0.9, 0.22, 0.22, wood);
        box(b, w / 2 - 0.45, 3, -d / 2 + 0.8 + i * (d - 1.6) / 4, 0.9, 0.22, 0.22, wood);
      }
      box(b, 0.8, 0.25, d / 2 + 0.05, 1.1, 2.1, 0.16, K(3108748));
      box(b, 0.8, 2.35, d / 2 + 0.1, 1.5, 0.18, 0.3, wood);
      win(b, -w * 0.28, 1.5, d / 2, 0.9, 1, 1, K(3162186));
      win(b, w * 0.32, 1.5, -d / 2, 0.9, 1, -1, K(3162186));
      for (let i = 0; i < 6; i++) box(b, -0.9 + i * 0.28, 2.1 - i % 2 * 0.18, d / 2 + 0.2, 0.14, 0.5, 0.1, K(12071466));
      cyl(b, w / 2 + 1.1, 0, -d / 2 + 0.6, 0.55, 0.5, 0.9, 8, K(10115642));
      cyl(b, w / 2 + 1.1, 0.9, -d / 2 + 0.6, 0.55, 0.3, 0.3, 8, K(9062954));
    });
    return { t, hx: w / 2 + 0.8, hz: d / 2 + 0.3, top: 6.2 };
  }
  function hut(s, stilts) {
    const h2 = (k) => hash2(s, k, 904);
    const r = 2.5 + h2(1) * 0.5, lift = stilts ? 1.5 : 0, wallc = pick2([K(11569754), K(12755050), K(10516560)], h2(2)), thatch = pick2([K(13214805), K(12096330), K(13807712)], h2(3));
    const t = template((b) => {
      if (stilts) {
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * 6.2832;
          cyl(b, Math.cos(a) * (r - 0.2), -0.5, Math.sin(a) * (r - 0.2), 0.2, 0.2, lift + 0.6, 6, K(6111526));
        }
        cyl(b, 0, lift - 0.12, 0, r + 0.5, r + 0.5, 0.18, 10, K(7031343));
      } else cyl(b, 0, -0.4, 0, r + 0.15, r + 0.15, 0.6, 10, shade(wallc, 0.7));
      cyl(b, 0, lift, 0, r, r, 2.1, 10, wallc);
      cyl(b, 0, lift + 2, 0, r + 1, 0, 2.9, 10, thatch);
      cyl(b, 0, lift + 2, 0, r + 1.04, r + 0.9, 0.35, 10, shade(thatch, 0.8));
      box(b, 0, lift, r - 0.05, 1, 1.7, 0.12, DARKW);
      if (stilts) {
        for (let i = 0; i < 5; i++) box(b, 0, 0.1 + i * (lift / 5), r + 0.7 + (5 - i) * 0.22 * 0, 0.9, 0.1, 0.2, K(7031343));
      }
    });
    return { t, r: r + 0.7, top: lift + 4.8 };
  }
  function igloo(s) {
    const r = 3 + hash2(s, 1, 905) * 0.6;
    const t = template((b) => {
      const rings = 5;
      for (let i = 0; i < rings; i++) {
        const a0 = i / rings * 1.35, a1 = (i + 1) / rings * 1.35;
        const r0 = Math.cos(a0) * r, r1 = i === rings - 1 ? 0 : Math.cos(a1) * r, y0 = Math.sin(a0) * r * 0.9, y1 = Math.sin(a1) * r * 0.9;
        cyl(b, 0, y0, 0, r0, r1, y1 - y0, 12, i & 1 ? K(15857401) : K(14543086), i * 0.26);
      }
      box(b, 0, 0, r - 0.2, 1.7, 1.5, 2.4, K(15134450));
      box(b, 0, 0, r + 1, 1, 1.2, 0.1, K(2898502));
    });
    return { t, r: r + 0.8, top: r * 0.9 };
  }
  function west(s) {
    const h2 = (k) => hash2(s, k, 906);
    const w = 8.4 + h2(1) * 2, d = 7, wh = 3.6, wood = pick2([K(10121288), K(9069632), K(11043418)], h2(2)), dk = shade(wood, 0.7);
    const t = template((b) => {
      box(b, 0, -0.6, 0, w + 0.3, 0.85, d + 0.3, shade(wood, 0.6));
      box(b, 0, 0.25, 0, w, wh, d, wood);
      for (let i = 0; i < 12; i++) box(b, -w / 2 + 0.35 + i * (w - 0.7) / 11, 0.3, d / 2 + 0.02, 0.06, wh - 0.1, 0.06, dk);
      box(b, 0, wh + 0.25, d / 2 - 0.3, w, 1.7, 0.3, wood);
      box(b, 0, wh + 1.95, d / 2 - 0.3, w + 0.3, 0.18, 0.4, dk);
      box(b, 0, wh + 0.65, d / 2 - 0.1, w * 0.6, 0.6, 0.1, K(15129013));
      box(b, 0, wh + 0.85, d / 2 - 0.02, w * 0.46, 0.16, 0.06, DARKW);
      box(b, 0, wh, -0.5, w + 0.2, 0.25, d - 0.7, dk);
      box(b, 0, 0.1, d / 2 + 1.5, w + 0.6, 0.2, 2.6, shade(wood, 0.85));
      for (const sx of [-1, 1]) box(b, sx * (w / 2 - 0.2), 0.25, d / 2 + 2.6, 0.22, wh - 0.2, 0.22, dk);
      box(b, 0, wh - 0.3, d / 2 + 1.6, w + 0.6, 0.18, 2.8, dk);
      box(b, 0, 0.3, d / 2 + 0.06, 1.3, 2.2, 0.14, DARKW);
      win(b, -w * 0.3, 1.4, d / 2, 1.2, 1.3, 1, K(4016722));
      win(b, w * 0.3, 1.4, d / 2, 1.2, 1.3, 1, K(4016722));
      for (let i = 0; i < 2; i++) cyl(b, w / 2 + 1, 0, d / 2 + 1.2 + i * 1, 0.45, 0.45, 0.9, 8, K(7031343));
    });
    return { t, hx: w / 2 + 0.4, hz: d / 2 + 0.4 + 1.5, top: wh + 2.1 };
  }
  function barn(s) {
    const w = 12.5, d = 9.2, wh = 4.6, red = pick2([K(10169634), K(9054752), K(11028270)], hash2(s, 1, 907));
    const t = template((b) => {
      box(b, 0, -0.7, 0, w + 0.4, 0.95, d + 0.4, shade(STONE3, 0.7));
      box(b, 0, 0.25, 0, w, wh, d, red);
      gable(b, 0, wh + 0.25, 0, w, d, 3.6, K(4869458), 0, 0.5);
      box(b, 0, 0.25, d / 2 + 0.05, 4.2, 3.4, 0.14, TRIM);
      box(b, 0, 0.3, d / 2 + 0.1, 3.8, 3.1, 0.16, K(8003608));
      for (const sg of [-1, 1]) box(b, sg * 1, 0.3, d / 2 + 0.2, 0.12, 3.6, 0.1, TRIM, sg * 0.74);
      box(b, 0, wh + 0.4, d / 2 + 0.06, 1.6, 1.3, 0.14, TRIM);
      box(b, 0, wh + 0.55, d / 2 + 0.1, 1.2, 1, 0.14, DARKW);
      const sx = w / 2 + 2.6, sz = -d / 2 + 2.2;
      cyl(b, sx, 0, sz, 1.95, 1.95, 10.5, 12, K(10463662));
      cyl(b, sx, 10.5, sz, 2.15, 0, 1.7, 12, K(5068122));
      for (let i = 1; i < 7; i++) cyl(b, sx, i * 1.5, sz, 2, 2, 0.12, 12, K(8226700));
      for (let i = 0; i < 3; i++) box(b, -w / 2 - 3 + i % 2 * 1.5, 0, d / 2 + 1.5 + (i >> 1) * 1.3, 1.2, 1.2, 1.2, K(14137434));
    });
    return { t, hx: w / 2 + 4.6, hz: d / 2 + 0.3, top: wh + 3.6 };
  }
  function stilt(s) {
    const h2 = (k) => hash2(s, k, 908);
    const w = 5 + h2(1) * 1.2, d = 4.4 + h2(2), lift = 1.6, wood = K(6244917);
    const t = template((b) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(b, sx * (w / 2 - 0.3), -1.2, sz * (d / 2 - 0.3), 0.22, 0.2, lift + 1.4, 6, K(4864554));
      box(b, 0, lift, 0, w + 1.4, 0.2, d + 1.4, K(7033400));
      box(b, 0, lift + 0.2, 0, w, 2.4, d, wood);
      gable(b, 0, lift + 2.6, 0, w, d, 1.8, K(4016690), 0, 0.6);
      box(b, 0.8, lift + 0.2, d / 2 + 0.05, 0.95, 1.9, 0.12, DARKW);
      win(b, -w * 0.25, lift + 1.2, d / 2, 0.9, 0.9, 1, K(14205040));
      for (let i = 0; i < 6; i++) box(b, w / 2 + 0.7 + 0, 0.1 + i * (lift / 6), -d * 0.2, 0.7, 0.1, 0.18, K(6111526), 0);
    });
    return { t, hx: w / 2 + 0.8, hz: d / 2 + 0.8, top: lift + 4.4 };
  }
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
      if (y < SEA + 1.6 || roadAllowed(px, pz) < 0.5) return;
      const biome = biomeAt(px, pz, y), kind = kindFor(biome, hash2(idx, k, 815), village3);
      if (!kind) return;
      if (settlementNear(px, pz) || settlementNear(px + 40, pz) || settlementNear(px - 40, pz) || settlementNear(px, pz + 40) || settlementNear(px, pz - 40)) return;
      const n = nearestRoad(px, pz);
      if (n.d < off * 0.7 || n.d > off + 6) return;
      for (const [ex, ez] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) if (Math.abs(heightAt(px + ex, pz + ez) - y) > 2.2) return;
      const tpl2 = get(kind, Math.floor(hash2(idx, k, 816) * 4));
      const qx = -tz * side, qz = tx * side;
      const yaw = Math.round(Math.atan2(-qx, -qz) / (Math.PI / 2)) * (Math.PI / 2);
      const ca = Math.round(Math.sin(yaw)), sa = Math.round(Math.cos(yaw));
      const ground3 = y + 0.05;
      b.add(tpl2.t, px - x0, ground3, pz - z0, yaw);
      env2.excl.push(px, pz, (tpl2.r || Math.max(tpl2.hx, tpl2.hz)) + 5);
      if (tpl2.r) env2.circles.push(px, pz, tpl2.r, ground3 + tpl2.top);
      else {
        const swap = Math.abs(ca) === 1;
        env2.boxes.push(px, pz, swap ? tpl2.hz : tpl2.hx, swap ? tpl2.hx : tpl2.hz, ground3 + tpl2.top);
      }
    };
    const run = (vertical2, idx) => {
      const lo = vertical2 ? z0 : x0;
      for (let k = Math.floor((lo - 40) / SPACING2); k <= Math.ceil((lo + cell + 40) / SPACING2); k++) put2(idx, k, vertical2);
    };
    for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + cell + 60) / S); i++) run(true, i);
    for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + cell + 60) / S); j++) run(false, j);
  }
  var K, pick2, TRIM, STONE3, DARKW, GLASS3, DOOR, WALLS2, ROOFS2, win, cache3, get, SPACING2;
  var init_houses = __esm({
    "common/world/houses.js"() {
      init_builder();
      init_terrain();
      init_shape();
      init_noise();
      init_roads();
      K = lin;
      pick2 = (a, h2) => a[Math.floor(h2 * a.length) % a.length];
      TRIM = K(15657178);
      STONE3 = K(9078656);
      DARKW = K(3811614);
      GLASS3 = K(7312296);
      DOOR = [K(8010538), K(3104124), K(3498047), K(5913122)];
      WALLS2 = [K(15260864), K(14271626), K(13226966), K(15789282), K(13208940), K(10467232)];
      ROOFS2 = [K(9386540), K(4935768), K(6965812), K(3099235)];
      win = (b, x, y, z, w, h2, side, col = GLASS3) => {
        box(b, x, y, z + side * 0.04, w + 0.24, h2 + 0.24, 0.08, TRIM);
        box(b, x, y, z + side * 0.07, w, h2, 0.08, col);
      };
      cache3 = /* @__PURE__ */ new Map();
      get = (kind, s) => {
        const k = kind + s;
        let v = cache3.get(k);
        if (!v) {
          v = kind === "house" ? house2(s) : kind === "cabin" ? cabin(s, false) : kind === "cabinS" ? cabin(s, true) : kind === "adobe" ? adobe(s) : kind === "hut" ? hut(s, false) : kind === "hutJ" ? hut(s, true) : kind === "igloo" ? igloo(s) : kind === "west" ? west(s) : kind === "barn" ? barn(s) : stilt(s);
          cache3.set(k, v);
        }
        return v;
      };
      SPACING2 = 120;
    }
  });

  // common/world/vegetation/goofy.js
  function perturb(geo, amp, seed) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + amp * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 1.9 + seed * 1.7);
      p.setXYZ(i, x * f, y * f, z * f);
    }
    return geo;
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
            const k = (0.62 + 0.55 * clamp3((y - minY) / H, 0, 1)) * rf;
            col.push(lg(part.c[0] * k), lg(part.c[1] * k), lg(part.c[2] * k));
          }
        }
      }
      const geo = new THREE2.BufferGeometry();
      geo.setAttribute("position", new THREE2.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      return { n: pos.length / 3, pos: new Float32Array(pos), nor: new Float32Array(geo.attributes.normal.array), col: new Float32Array(col), r: solidR, h: H };
    }
    const BROWN = [0.3, 0.2, 0.12], LEAF = [0.14, 0.4, 0.18], LEAF2 = [0.22, 0.5, 0.2];
    const Cyl = (a, b, h2, s) => new THREE2.CylinderGeometry(a, b, h2, s), Cone = (r, h2, s) => new THREE2.ConeGeometry(r, h2, s), Ico = (r, d) => new THREE2.IcosahedronGeometry(r, d);
    const T4 = {};
    T4.pine = merged([{ geo: Cyl(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN }, { geo: Cone(3, 4.2, 8), m: TR(0, 3.5, 0), c: LEAF }, { geo: Cone(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: LEAF }, { geo: Cone(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: LEAF }, { geo: Cone(0.85, 2.6, 8), m: TR(0, 9, 0), c: LEAF }], 0, 10.3, 0.5);
    T4.snowpine = merged([{ geo: Cyl(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN }, { geo: Cone(3, 4.2, 8), m: TR(0, 3.5, 0), c: [0.5, 0.66, 0.58] }, { geo: Cone(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: [0.78, 0.86, 0.84] }, { geo: Cone(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: [0.86, 0.92, 0.92] }, { geo: Cone(0.85, 2.6, 8), m: TR(0, 9, 0), c: [0.95, 0.98, 1] }], 0, 10.3, 0.5);
    T4.oak = merged([{ geo: Cyl(0.35, 0.55, 3.6, 7), m: TR(0, 1.8, 0), c: BROWN }, { geo: perturb(Ico(2.9, 1), 0.16, 1), m: TR(0, 5.9, 0), c: LEAF2 }, { geo: perturb(Ico(2.3, 1), 0.16, 2.3), m: TR(1.7, 5, 0.9), c: LEAF2 }, { geo: perturb(Ico(2.4, 1), 0.16, 3.7), m: TR(-1.6, 5.3, -1), c: LEAF2 }, { geo: perturb(Ico(2, 1), 0.16, 4.9), m: TR(0.3, 7.6, 0.3), c: LEAF2 }], 0, 9.7, 0.6);
    const BL = [0.3, 0.46, 0.14];
    T4.birch = merged([{ geo: Cyl(0.2, 0.3, 5.2, 6), m: TR(0, 2.6, 0), c: [0.88, 0.87, 0.8] }, { geo: perturb(Ico(2.1, 1), 0.14, 6.1), m: TR(0, 6.2, 0), c: BL }, { geo: perturb(Ico(1.7, 1), 0.14, 7.2), m: TR(1.2, 5.4, 0.6), c: BL }, { geo: perturb(Ico(1.7, 1), 0.14, 8.3), m: TR(-1.1, 5.6, -0.7), c: BL }, { geo: perturb(Ico(1.5, 1), 0.14, 9.4), m: TR(0.1, 7.5, 0.1), c: BL }], 0, 8.6, 0.4);
    const CA = [0.2, 0.5, 0.25];
    T4.cactus = merged([{ geo: Cyl(0.45, 0.5, 4.2, 8), m: TR(0, 2.1, 0), c: CA }, { geo: Ico(0.46, 1), m: TR(0, 4.2, 0), c: CA }, { geo: Cyl(0.28, 0.3, 1.3, 7), m: M4(0.85, 2.4, 0, 0, 0, Math.PI / 2), c: CA }, { geo: Cyl(0.26, 0.28, 1.4, 7), m: TR(1.5, 3.1, 0), c: CA }, { geo: Ico(0.27, 1), m: TR(1.5, 3.8, 0), c: CA }, { geo: Cyl(0.26, 0.28, 1.2, 7), m: M4(-0.75, 1.7, 0, 0, 0, Math.PI / 2), c: CA }, { geo: Cyl(0.24, 0.26, 1.2, 7), m: TR(-1.35, 2.3, 0), c: CA }, { geo: Ico(0.25, 1), m: TR(-1.35, 2.9, 0), c: CA }], 0, 4.7, 0.65);
    {
      const parts = [{ geo: Cyl(0.28, 0.34, 2.9, 6), m: M4(0, 1.4, 0, 0, 0, 0.05), c: BROWN }, { geo: Cyl(0.24, 0.28, 2.7, 6), m: M4(0.25, 4.1, 0, 0, 0, 0.1), c: BROWN }, { geo: Cyl(0.2, 0.24, 2.4, 6), m: M4(0.7, 6.6, 0, 0, 0, 0.18), c: BROWN }];
      for (let i = 0; i < 7; i++) {
        const g = Cone(0.55, 4.4, 4);
        g.translate(0, 2.2, 0);
        parts.push({ geo: g, m: M4(1.1, 7.9, 0, 0, i / 7 * Math.PI * 2, -(Math.PI / 2 + 0.45), 1, 1, 0.3), c: [0.2, 0.55, 0.18] });
      }
      T4.palm = merged(parts, 0, 9, 0.4);
    }
    T4.jungle = merged([{ geo: Cyl(0.5, 0.85, 11, 7), m: TR(0, 5.5, 0), c: BROWN }, { geo: perturb(Ico(4.4, 1), 0.12, 2), m: M4(0, 11.6, 0, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }, { geo: perturb(Ico(3.4, 1), 0.12, 3), m: M4(3.4, 10.2, 1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }, { geo: perturb(Ico(3.2, 1), 0.12, 4), m: M4(-3.1, 10.6, -1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }], 0, 14, 0.8);
    T4.acacia = merged([{ geo: Cyl(0.25, 0.4, 5.5, 6), m: M4(0, 2.7, 0, 0, 0, 0.1), c: BROWN }, { geo: perturb(Ico(3.8, 1), 0.12, 5), m: M4(0.5, 5.9, 0, 0, 0, 0, 1.4, 0.28, 1.4), c: [0.42, 0.5, 0.18] }, { geo: perturb(Ico(2.4, 1), 0.12, 6), m: M4(-1.5, 5.3, 0.8, 0, 0, 0, 1, 0.3, 1), c: [0.42, 0.5, 0.18] }], 0, 7, 0.5);
    T4.rock = merged([{ geo: perturb(Ico(1, 0), 0.35, 5.5), m: TR(0, 0.4, 0), c: [0.48, 0.47, 0.46] }], -0.6, 2, 0);
    T4.flower = merged([{ geo: Cyl(0.03, 0.04, 0.5, 4), m: TR(0, 0.25, 0), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.2, 0), m: TR(0, 0.55, 0), c: [1, 1, 1] }, { geo: Cyl(0.03, 0.04, 0.4, 4), m: TR(0.3, 0.2, 0.15), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.17, 0), m: TR(0.3, 0.45, 0.15), c: [1, 1, 1] }, { geo: Cyl(0.03, 0.04, 0.35, 4), m: TR(-0.25, 0.17, -0.2), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.16, 0), m: TR(-0.25, 0.4, -0.2), c: [1, 1, 1] }], 0, 0.8, 0);
    {
      const parts = [{ geo: Cyl(0.4, 0.65, 4.2, 7), m: M4(0, 2.1, 0, 0, 0, 0.06), c: [0.28, 0.2, 0.14] }, { geo: perturb(Ico(3.7, 1), 0.12, 5), m: M4(0.2, 5.4, 0, 0, 0, 0, 1.2, 0.55, 1.2), c: [0.2, 0.36, 0.15] }];
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2;
        parts.push({ geo: Cyl(0.05, 0.08, 3, 4), m: TR(Math.cos(a) * 3.3, 3.5, Math.sin(a) * 3.3), c: [0.22, 0.4, 0.16] });
      }
      T4.willow = merged(parts, 0, 8, 0.6);
    }
    {
      const parts = [];
      for (let i = 0; i < 6; i++) {
        const g = Cone(0.06, 0.75, 3);
        g.translate(0, 0.37, 0);
        parts.push({ geo: g, m: M4(Math.cos(i * 1.05) * 0.1, 0, Math.sin(i * 1.05) * 0.1, Math.sin(i * 2.3) * 0.35, i, Math.cos(i * 1.7) * 0.35), c: [0.32, 0.62, 0.2] });
      }
      T4.grass = merged(parts, 0, 0.8, 0);
    }
    T4.bush = T4.oak;
    return T4;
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
      return v2 < 0.1 ? [1.55, 1.35, 0.5] : [s * 1.2, s * 1.4, s * 1];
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
    const { b, x0, z0, N: N2, STEP: STEP3 } = env2, CELL2 = env2.cell;
    const rng2 = mulberry32((gh2(Math.floor(x0 / CELL2), Math.floor(z0 / CELL2)) * 4294967296 | 0) + 12345);
    const ex = env2.excl, ok = (x, z) => {
      for (let e = 0; e < ex.length; e += 3) {
        const dx = x - ex[e], dz = z - ex[e + 1];
        if (dx * dx + dz * dz < ex[e + 2] * ex[e + 2]) return false;
      }
      return true;
    };
    const hAt = (x, z) => {
      const fi = (x - x0) / STEP3, fj = (z - z0) / STEP3, i = clamp3(Math.floor(fi), 0, N2 - 1), j = clamp3(Math.floor(fj), 0, N2 - 1), u = fi - i, v = fj - j;
      const A = h2(i, j), B3 = h2(i + 1, j), C2 = h2(i, j + 1);
      return u + v <= 1 ? A + (B3 - A) * u + (C2 - A) * v : h2(i + 1, j + 1) + (B3 - h2(i + 1, j + 1)) * (1 - v) + (C2 - h2(i + 1, j + 1)) * (1 - u);
    };
    const near = (x, z, margin) => {
      const r = nearestRoad(x, z);
      if (r.d < r.half + margin && roadAllowed(x, z) > 0.2) return true;
      const s = settlementNear(x, z);
      return !!(s && settlementWeight(x, z, s) > 0.02);
    };
    const put2 = (kind, x, z, y, sx, sy, sz, dy, tint2, yaw) => b.add(G_T[kind], x - x0, y + dy, z - z0, yaw, sx, sy, tint2 ? gt(tint2) : null, sz);
    let count = 0;
    for (let t = 0; t < 70 && count < 38; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick5 = rng2(), kr = rng2(), s = 0.75 + rng2() * 0.85, ry = rng2() * 6.283;
      if (near(x, z, 6.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -9 || hg > 66) continue;
      if (Math.abs(hAt(x + 2, z) - y) / 2 > 0.7) continue;
      biomeWeights(x, z);
      const bi = roulette(pick5);
      if (keep > DENS[bi] * 1.25 * density) continue;
      const kind = hg > 38 && bi !== B_DESERT && bi !== B_BADLANDS ? bi <= B_TAIGA ? "snowpine" : "pine" : vegKind(bi, kr);
      const sc = kind === "jungle" ? s * 1.15 : kind === "cactus" ? 0.7 + rng2() * 0.7 : s, syy = sc * (0.9 + rng2() * 0.3);
      put2(kind, x, z, y, sc, syy, sc, -0.15, leafTint(bi, rng2, kind), ry);
      env2.circles.push(x, z, (kind === "jungle" ? 0.8 : 0.55) * sc + 0.1, y + G_T[kind].h * syy);
      count++;
    }
    if (env2.far) return;
    let nb = 0;
    for (let t = 0; t < 32 && nb < 26; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick5 = rng2(), s = 0.28 + rng2() * 0.3, ry = rng2() * 6.283;
      if (near(x, z, 3.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -9 || hg > 60) continue;
      biomeWeights(x, z);
      const bi = roulette(pick5);
      if (keep > BUSHD[bi] * density) continue;
      put2("bush", x, z, y, s * 1.5, s, s * 1.5, -0.1, leafTint(bi, rng2, "oak"), ry);
      nb++;
    }
    let nf = 0;
    for (let t = 0; t < 51 && nf < 29; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick5 = rng2(), s = 0.9 + rng2() * 0.9, ry = rng2() * 6.283, ci = Math.floor(rng2() * FLOWER_COLORS.length);
      if (near(x, z, 1.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -8 || hg > 55) continue;
      biomeWeights(x, z);
      const bi = roulette(pick5);
      if (keep > FLOWD[bi] * density) continue;
      put2("flower", x, z, y, s, s, s, -0.05, FLOWER_COLORS[ci], ry);
      nf++;
    }
    let ng = 0;
    for (let t = 0; t < 90 && ng < 58; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick5 = rng2(), s = 0.8 + rng2() * 0.9, ry = rng2() * 6.283;
      if (near(x, z, 1.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -8 || hg > 50) continue;
      biomeWeights(x, z);
      const bi = roulette(pick5);
      if (keep > GRASSD[bi] * density) continue;
      put2("grass", x, z, y, s, s * (0.8 + rng2() * 0.6), s, -0.05, leafTint(bi, rng2, "grass"), ry);
      ng++;
    }
    let nr = 0;
    for (let t = 0; t < 26 && nr < 10; t++) {
      const x = x0 + rng2() * CELL2, z = z0 + rng2() * CELL2, keep = rng2(), pick5 = rng2(), s = 0.7 + rng2() * 2.6, ry = rng2() * 6.283, sy = 0.55 + rng2() * 0.5, sz = 0.8 + rng2() * 0.5;
      if (near(x, z, 3.5) || !ok(x, z)) continue;
      const y = hAt(x, z), hg = y - LIFT;
      if (hg < -9) continue;
      biomeWeights(x, z);
      const bi = roulette(pick5);
      if (keep > (hg > 35 ? 0.55 : ROCKD[bi]) * Math.max(density, 0.5)) continue;
      put2("rock", x, z, y, s, s * sy, s * sz, -0.25 * s, leafTint(bi, rng2, "rock"), ry);
      nr++;
      if (s > 1.4) env2.circles.push(x, z, 0.9 * s, y + Math.max(0.6, 1.5 * sy - 0.25) * s);
    }
  }
  var G3, lg, DENS, GRASSD, BUSHD, FLOWD, ROCKD, FLOWER_COLORS, gt;
  var init_goofy2 = __esm({
    "common/world/vegetation/goofy.js"() {
      init_relief();
      init_roads();
      init_shape();
      G3 = 2.2;
      lg = (v) => Math.pow(v, G3);
      DENS = [0.015, 0.55, 0.05, 0.75, 0.88, 0.07, 0.012, 8e-3, 0.62, 0.85];
      GRASSD = [0.05, 0.2, 0.85, 0.55, 0.7, 0.7, 0.02, 0.04, 0.7, 0.85];
      BUSHD = [0.02, 0.25, 0.1, 0.35, 0.5, 0.1, 0.04, 0.02, 0.35, 0.3];
      FLOWD = [0, 0, 0.5, 0.2, 0.15, 0.1, 0, 0, 0.05, 0.6];
      ROCKD = [0.1, 0.06, 0.04, 0.05, 0.04, 0.08, 0.12, 0.2, 0.05, 0.03];
      FLOWER_COLORS = [[1.5, 0.2, 0.2], [1.6, 1.4, 0.2], [1.3, 1.3, 1.3], [1.6, 0.8, 0.2]];
      gt = (t) => [lg(t[0]), lg(t[1]), lg(t[2])];
    }
  });

  // common/world/cell.js
  function createCellBuilder(ctx3, deps) {
    const THREE2 = ctx3.THREE;
    const T4 = deps.templates;
    const mat = deps.materials, prof = deps.profile, F = deps.features;
    const N2 = prof.res, STEP3 = CELL / N2, M2 = N2 + 3;
    return function* build2(cx, cz) {
      const x0 = cx * CELL, z0 = cz * CELL, gv = deps.gen ? { ...deps.gen() } : null;
      const b = new MeshBuilder(8192), win2 = new MeshBuilder(256);
      const env2 = { b, win: win2, x0, z0, cell: CELL, boxes: [], circles: [], wedges: [], T: T4, excl: [], G: deps.gtemplates, M: deps.models, N: N2, STEP: STEP3 };
      const H = new Float32Array(M2 * M2);
      for (let j = 0; j < M2; j++) {
        for (let i = 0; i < M2; i++) H[j * M2 + i] = heightAt(x0 + (i - 1) * STEP3, z0 + (j - 1) * STEP3);
        if ((j & 3) === 3) yield;
      }
      const h2 = (i, j) => H[(j + 1) * M2 + (i + 1)];
      const V2 = N2 + 1, VN = new Float32Array(V2 * V2 * 3), VC = new Array(V2 * V2), cc = [0, 0, 0];
      for (let j = 0; j < V2; j++) {
        for (let i = 0; i < V2; i++) {
          const gx = (h2(i - 1, j) - h2(i + 1, j)) / (2 * STEP3), gz = (h2(i, j - 1) - h2(i, j + 1)) / (2 * STEP3), l = Math.hypot(gx, 1, gz), k = j * V2 + i;
          VN[k * 3] = gx / l;
          VN[k * 3 + 1] = 1 / l;
          VN[k * 3 + 2] = gz / l;
          groundColor(x0 + i * STEP3, z0 + j * STEP3, h2(i, j), 1 / l, cc);
          VC[k] = [cc[0], cc[1], cc[2]];
        }
        if ((j & 1) === 1) yield;
      }
      const tv = (i, j) => (j * V2 + i) * 3;
      for (let j = 0; j < N2; j++) {
        for (let i = 0; i < N2; i++) {
          const ax = i * STEP3, az = j * STEP3, bx = ax + STEP3, dz = az + STEP3;
          const A = h2(i, j), B3 = h2(i + 1, j), C2 = h2(i + 1, j + 1), D = h2(i, j + 1);
          const ia = tv(i, j), ib = tv(i + 1, j), ic = tv(i + 1, j + 1), id = tv(i, j + 1);
          const ca = VC[j * V2 + i], cb = VC[j * V2 + i + 1], c_ = VC[(j + 1) * V2 + i + 1], cd = VC[(j + 1) * V2 + i];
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
      roads(b, x0, z0, (lx, lz) => meshAt(H, M2, STEP3, lx, lz));
      yield;
      if (F.ramps || F.pads) features(env2, cx, cz, F);
      if (F.signs !== false && !deps.far) roadsideSigns(env2);
      if (F.houses !== false && !deps.far && F.villages) roadsideHouses(env2);
      if (F.villages) buildSettlements(env2);
      yield;
      if (F.sites) makeSites(env2, h2);
      if (deps.decorate) deps.decorate(env2, h2);
      yield;
      env2.far = !!deps.far;
      if (F.vegetation) scatterGoofy(env2, h2, (ctx3.perf && ctx3.perf.tier ? ctx3.perf.tier.density : 1) * prof.vegetation * (deps.thin ? deps.thin() : 1), deps.gtemplates);
      const group = new THREE2.Group();
      const mesh = new THREE2.Mesh(b.build(THREE2), mat.world);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      if (win2.n) {
        const w = new THREE2.Mesh(win2.build(THREE2), mat.windows);
        w.matrixAutoUpdate = false;
        group.add(w);
      }
      group.userData.tris = b.n / 3 + win2.n / 3;
      if (gv) {
        group.userData.genSet = gv.set;
        group.userData.genNat = gv.nat;
      }
      group.userData.colliders = { circles: env2.circles, boxes: env2.boxes, wedges: env2.wedges };
      deps.colliders.set(cx, cz, group.userData.colliders);
      return group;
    };
  }
  function meshAt(H, M2, STEP3, lx, lz) {
    const N2 = M2 - 3, lim = N2 + 1 - 1e-6, gx = Math.max(-1, Math.min(lim, lx / STEP3)), gz = Math.max(-1, Math.min(lim, lz / STEP3)), i = Math.floor(gx), j = Math.floor(gz), fx2 = gx - i, fz = gz - j;
    const k = (j + 1) * M2 + (i + 1), A = H[k], B3 = H[k + 1], D = H[k + M2], C2 = H[k + M2 + 1];
    if ((i + j & 1) === 0) return fx2 >= fz ? A + (B3 - A) * fx2 + (C2 - B3) * fz : A + (D - A) * fz + (C2 - D) * fx2;
    return fx2 + fz <= 1 ? A + (B3 - A) * fx2 + (D - A) * fz : C2 + (D - C2) * (1 - fx2) + (B3 - C2) * (1 - fz);
  }
  function roads(b, x0, z0, mh) {
    const Q = [0, 0, 0], tt = { x: 0, z: 0 };
    const run = (vertical2, idx) => {
      const hw = halfWidth(idx), hwy = isHwy(idx), base = vertical2 ? z0 : x0, seg = CELL / 32;
      const road = hwy ? ASPHALT2 : DIRT;
      const pt2 = (t, k) => {
        const wx = vertical2 ? roadX(idx, t) : t, wz = vertical2 ? t : roadZ(idx, t);
        roadTangent(vertical2, idx, t, tt);
        return [wx + tt.z * k - x0, 0, wz - tt.x * k - z0];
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
        const strip2 = (k0, k1, ya, yb, c) => {
          const a = pt2(t0, k0), d = pt2(t0, k1), e = pt2(t1, k1), f = pt2(t1, k0);
          a[1] = mh(a[0], a[2]) + ya;
          d[1] = mh(d[0], d[2]) + ya;
          e[1] = mh(e[0], e[2]) + yb;
          f[1] = mh(f[0], f[2]) + yb;
          const under = [a[0], a[1] - 5, a[2]];
          b.triOut(a, d, e, c, under);
          b.triOut(a, e, f, c, under);
        };
        strip2(-hw, hw, y0, y1, road);
        if (hwy && !junc) {
          const at = (k, h2, y) => {
            const p = pt2(y === 0 ? t0 : t1, k);
            p[1] = mh(p[0], p[2]) + (y === 0 ? y0 : y1) + h2;
            return p;
          };
          const wall = (k, h0, h1, kIn, col) => {
            const A = at(k, h0, 0), B3 = at(k, h0, 1), C2 = at(k, h1, 1), D = at(k, h1, 0), I = pt2(t0, kIn);
            I[1] = mh(I[0], I[2]) + y0 + (h0 + h1) / 2;
            b.triOut(A, B3, C2, col, I);
            b.triOut(A, C2, D, col, I);
          };
          const slab = (k0, k1, h0, h1, col) => {
            const A = at(k0, h0, 0), B3 = at(k1, h1, 0), C2 = at(k1, h1, 1), D = at(k0, h0, 1), I = pt2(t0, (k0 + k1) / 2);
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
          strip2(-hw + 0.35, -hw + 0.6, y0 + 0.03, y1 + 0.03, WHITE3);
          strip2(hw - 0.6, hw - 0.35, y0 + 0.03, y1 + 0.03, WHITE3);
          const m = (t0 % S + S) % S;
          if (n % 4 < 2 && m > 20 && m < S - 20) strip2(-0.14, 0.14, y0 + 0.03, y1 + 0.03, YEL3);
        }
      }
    };
    for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + CELL + 60) / S); i++) run(true, i);
    for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + CELL + 60) / S); j++) run(false, j);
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
      const P4 = (u, v) => [p.x - x0 + fx2 * u + rx * v, y, p.z - z0 + fz * u + rz * v];
      b.quadOut(P4(-4, -3), P4(4, -3), P4(4, 3), P4(-4, 3), PADO, [p.x - x0, y - 5, p.z - z0]);
      for (const u of [-2.6, -0.2, 2.2]) b.triOut(P4(u - 1.1, -2.2), P4(u - 1.1, 2.2), P4(u + 1, 0), PADL, [p.x - x0, y - 5, p.z - z0]);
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
    const T4 = {};
    const make = (name, r, h2, fn) => {
      T4[name] = [];
      for (let i = 0; i < V; i++) {
        const t = template((b) => fn(b, i));
        t.r = r;
        t.h = h2;
        T4[name].push(t);
      }
    };
    make("oak", 0.55, 7, (b, i) => {
      const bark = pick3(BARK, i, 1), g = pick3(OAK, i, 2), h2 = 2.6 + rnd(i, 3) * 1.2;
      cyl(b, 0, 0, 0, 0.42, 0.28, h2, 5, bark);
      blob(b, 0, h2 + 1.6, 0, 3.2, 2.5, 3.2, g, i * 2 + 1);
      blob(b, 1.4, h2 + 0.7, 0.6, 2.1, 1.7, 2.1, shade(g, 0.94), i * 2 + 2);
    });
    make("birch", 0.4, 9, (b, i) => {
      const h2 = 5 + rnd(i, 4) * 1.5, g = pick3(BIRCH, i, 5);
      cyl(b, 0, 0, 0, 0.26, 0.2, h2, 5, BIRCH_BARK);
      for (let k = 0; k < 3; k++) box(b, 0, 0.8 + k * 1.5, 0, 0.5, 0.12, 0.5, lin(3815990));
      blob(b, 0, h2 + 1.2, 0, 1.9, 2.8, 1.9, g, i + 7, 0.14);
    });
    make("pine", 0.45, 10, (b, i) => {
      const g = pick3(PINE, i, 6), s = 0.9 + rnd(i, 7) * 0.4;
      cyl(b, 0, 0, 0, 0.35, 0.25, 2.2, 4, pick3(BARK, i, 8));
      cyl(b, 0, 1.6, 0, 2.7 * s, 0, 3.6, 6, g);
      cyl(b, 0, 3.6, 0, 2.1 * s, 0, 3.2, 6, shade(g, 1.06));
      cyl(b, 0, 5.5, 0, 1.4 * s, 0, 3, 6, shade(g, 1.12));
    });
    make("snowpine", 0.45, 10, (b, i) => {
      const g = pick3(PINE, i, 9), s = 0.9 + rnd(i, 10) * 0.4;
      cyl(b, 0, 0, 0, 0.35, 0.25, 2.2, 4, pick3(BARK, i, 8));
      cyl(b, 0, 1.6, 0, 2.7 * s, 0, 3.6, 6, mix(g, SNOWCAP, 0.45));
      cyl(b, 0, 3.6, 0, 2.1 * s, 0, 3.2, 6, mix(g, SNOWCAP, 0.6));
      cyl(b, 0, 5.5, 0, 1.4 * s, 0, 3, 6, SNOWCAP);
    });
    make("acacia", 0.4, 6, (b, i) => {
      const h2 = 3.6 + rnd(i, 11) * 1.4, g = pick3(ACACIA, i, 12);
      cyl(b, 0, 0, 0, 0.3, 0.2, h2, 5, lin(8018490));
      blob(b, 0, h2 + 0.5, 0, 4.4, 1, 4.4, g, i + 3, 0.12);
    });
    make("jungle", 0.7, 14, (b, i) => {
      const h2 = 6 + rnd(i, 13) * 3, g = pick3(JUNGLE, i, 14);
      cyl(b, 0, 0, 0, 0.6, 0.38, h2, 6, lin(6243888));
      blob(b, 0, h2 + 2.2, 0, 4.2, 3.1, 4.2, g, i + 5);
      blob(b, 2.6, h2 + 0.6, 1, 2.6, 2.1, 2.6, shade(g, 1.08), i + 6);
      blob(b, -2.2, h2 + 1, -1.4, 2.4, 2, 2.4, shade(g, 0.92), i + 8);
    });
    make("palm", 0.3, 9, (b, i) => {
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
    make("cactus", 0.5, 4, (b, i) => {
      const h2 = 2.2 + rnd(i, 17) * 1.8;
      cyl(b, 0, 0, 0, 0.36, 0.3, h2, 6, CACTUS);
      cyl(b, 0.9, h2 * 0.45, 0, 0.2, 0.18, 1.2, 5, CACTUS);
      cyl(b, 0.55, h2 * 0.45, 0, 0.2, 0.2, 0.6, 5, CACTUS);
      if (i !== 1) {
        cyl(b, -0.85, h2 * 0.6, 0, 0.18, 0.16, 1, 5, CACTUS);
        cyl(b, -0.5, h2 * 0.6, 0, 0.18, 0.18, 0.5, 5, CACTUS);
      }
    });
    make("bush", 0, 1.4, (b, i) => blob(b, 0, 0.55, 0, 1.2 + rnd(i, 18) * 0.5, 0.85, 1.2, pick3(BUSH, i, 19), i + 20, 0.2));
    make("drybush", 0, 1, (b, i) => blob(b, 0, 0.4, 0, 1 + rnd(i, 21) * 0.4, 0.6, 1, shade(DRY, 0.9 + rnd(i, 22) * 0.2), i + 30, 0.25));
    make("rock", 1.2, 2, (b, i) => {
      const g = pick3(ROCK, i, 23), s = 1 + rnd(i, 24) * 1.2;
      blob(b, 0, 0.5 * s, 0, 1.6 * s, 1 * s, 1.3 * s, g, i + 40, 0.3);
      if (i !== 0) blob(b, 1.3 * s, 0.3 * s, 0.5, 0.9 * s, 0.6 * s, 0.8 * s, shade(g, 1.08), i + 50, 0.3);
    });
    T4.rock.forEach((t, i) => {
      t.r = 1.4 + i * 0.4;
    });
    return T4;
  }
  var V, rnd, pick3, BARK, OAK, BIRCH_BARK, BIRCH, PINE, SNOWCAP, ACACIA, JUNGLE, FROND, CACTUS, ROCK, BUSH, DRY;
  var init_templates = __esm({
    "common/world/vegetation/templates.js"() {
      init_builder();
      V = 3;
      rnd = (i, k) => {
        const s = Math.sin((i + 1) * 91.7 + k * 17.3) * 43758.5453;
        return s - Math.floor(s);
      };
      pick3 = (arr, i, k) => arr[Math.floor(rnd(i, k) * arr.length) % arr.length];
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

  // common/world/manifest.js
  var manifest;
  var init_manifest = __esm({
    "common/world/manifest.js"() {
      manifest = {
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
  function createModels(ctx3) {
    const THREE2 = ctx3.THREE, loader = ctx3.loader;
    const templates = /* @__PURE__ */ new Map(), pixels = /* @__PURE__ */ new Map();
    const api = { ready: false, loaded: 0, errors: [], get: (n) => templates.get(n) || null, has: (n) => templates.has(n) };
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
    function bake(name, scene2, scale) {
      scene2.updateMatrixWorld(true);
      const P4 = [], Nn = [], C2 = [];
      const v = new THREE2.Vector3(), nv = new THREE2.Vector3(), nm = new THREE2.Matrix3();
      scene2.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        const g = m.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, idx = g.index;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        nm.getNormalMatrix(m.matrixWorld);
        const groups = g.groups && g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
        for (const gr of groups) {
          const mat = mats[gr.materialIndex] || mats[0], pal = palette(mat.map), col = mat.color || { r: 1, g: 1, b: 1 };
          for (let k = gr.start; k < gr.start + gr.count; k++) {
            const i = idx ? idx.getX(k) : k;
            v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).multiplyScalar(scale);
            P4.push(v.x, v.y, v.z);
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
      const n = P4.length / 3;
      if (!n) return null;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < P4.length; i += 3) {
        x0 = Math.min(x0, P4[i]);
        x1 = Math.max(x1, P4[i]);
        y0 = Math.min(y0, P4[i + 1]);
        y1 = Math.max(y1, P4[i + 1]);
        z0 = Math.min(z0, P4[i + 2]);
        z1 = Math.max(z1, P4[i + 2]);
      }
      const lift = -y0;
      for (let i = 1; i < P4.length; i += 3) P4[i] += lift;
      return { name, n, pos: new Float32Array(P4), nor: new Float32Array(Nn), col: new Float32Array(C2), w: x1 - x0, h: y1 - y0, d: z1 - z0, r: Math.max(x1 - x0, z1 - z0) / 2, tris: n / 3 };
    }
    const names = Object.keys(MODELS), fam = (f) => names.filter((n) => MODELS[n][0] === f);
    const START = ["straight", "crossroad", "house_a"];
    api.groups = {
      start: START,
      roads: fam("roads").filter((n) => !START.includes(n)),
      houses: fam("buildings").filter((n) => !START.includes(n)),
      nature: fam("nature")
    };
    const pending2 = /* @__PURE__ */ new Set();
    api.load = async (onProgress, only) => {
      const list2 = (only || names).filter((n2) => MODELS[n2] && !templates.has(n2) && !pending2.has(n2));
      list2.forEach((n2) => pending2.add(n2));
      const ids = list2.map((n2) => MODELS[n2][0] + "/" + MODELS[n2][1]);
      try {
        if (ids.length) await loader.load(ids, onProgress);
      } catch (e) {
        api.errors.push(String(e.message || e));
      }
      let n = 0;
      for (const name of list2) {
        const [pack, file, scale] = MODELS[name];
        const v = loader.get(pack + "/" + file);
        pending2.delete(name);
        if (!v || !v.scene) continue;
        try {
          const t = bake(name, v.scene, scale);
          if (t) {
            templates.set(name, t);
            n++;
          }
        } catch (e) {
          api.errors.push(name + " : " + (e.message || e));
        }
        if ((n & 3) === 3) await new Promise((r) => setTimeout(r, 0));
      }
      api.loaded = templates.size;
      api.ready = templates.size > 0;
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
  function applyNature(T4, models) {
    for (const [sp, names] of Object.entries(MAP)) {
      const list2 = names.map((n) => models.get(n));
      if (list2.some((t) => !t)) continue;
      T4[sp] = list2.map((t) => ({ ...t, r: sp === "rock" ? Math.min(t.w, t.d) * 0.35 : TRUNK[sp], h: t.h }));
    }
  }
  var MAP, TRUNK;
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
    }
  });

  // common/world/water.js
  function createWater(ctx3) {
    const THREE2 = ctx3.THREE;
    const geo = new THREE2.PlaneGeometry(4e3, 4e3, 1, 1);
    geo.rotateX(-Math.PI / 2);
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
    const mesh = new THREE2.Mesh(geo, mat);
    mesh.position.y = SEA - 0.05;
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    const mir = { on: false, size: 384, rt: null, cam: new THREE2.PerspectiveCamera(), frame: 0, busy: false, tm: new THREE2.Matrix4(), plane: new THREE2.Plane(new THREE2.Vector3(0, 1, 0), -SEA + 0.02) };
    const v1 = new THREE2.Vector3(), v2 = new THREE2.Vector3(), v3 = new THREE2.Vector3(), nrm = new THREE2.Vector3(0, 1, 0), rot = new THREE2.Matrix4();
    mesh.onBeforeRender = (renderer2, scene2, camera2) => {
      if (!mir.on || mir.busy || camera2 === mir.cam) return;
      if (!mir.rt || mir.rt.width !== mir.size) {
        if (mir.rt) mir.rt.dispose();
        mir.rt = new THREE2.WebGLRenderTarget(mir.size, Math.round(mir.size / 2), { minFilter: THREE2.LinearFilter, magFilter: THREE2.LinearFilter, depthBuffer: true });
        U.uRefl.value = mir.rt.texture;
      }
      const c = mir.cam, wp2 = v1.setFromMatrixPosition(mesh.matrixWorld), cp = v2.setFromMatrixPosition(camera2.matrixWorld);
      U.uReflOn.value = 1;
      if (cp.y < SEA + 0.1) {
        U.uReflOn.value = 0;
        return;
      }
      mir.frame++;
      if (mir.frame % 2 === 0 && mir.have) {
        return;
      }
      const view = v3.copy(wp2).sub(cp);
      view.reflect(nrm).negate().add(wp2);
      rot.extractRotation(camera2.matrixWorld);
      const look = new THREE2.Vector3(0, 0, -1).applyMatrix4(rot).add(cp), tgt2 = new THREE2.Vector3().copy(wp2).sub(look).reflect(nrm).negate().add(wp2);
      c.position.copy(view);
      c.up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm);
      c.lookAt(tgt2);
      c.far = Math.min(camera2.far, 1400);
      c.near = camera2.near;
      c.fov = camera2.fov;
      c.aspect = camera2.aspect;
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
      c.matrixWorldInverse.copy(c.matrixWorld).invert();
      U.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(mesh.matrixWorld);
      const prevRT = renderer2.getRenderTarget(), shAuto = renderer2.shadowMap.autoUpdate, prevClip = renderer2.clippingPlanes, xr = renderer2.xr.enabled;
      mir.busy = true;
      mesh.visible = false;
      renderer2.shadowMap.autoUpdate = false;
      renderer2.xr.enabled = false;
      renderer2.clippingPlanes = [mir.plane];
      renderer2.setRenderTarget(mir.rt);
      renderer2.clear();
      renderer2.render(scene2, c);
      renderer2.setRenderTarget(prevRT);
      renderer2.clippingPlanes = prevClip;
      renderer2.shadowMap.autoUpdate = shAuto;
      renderer2.xr.enabled = xr;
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
  function createWorld(ctx3, opts = {}) {
    const THREE2 = ctx3.THREE;
    const quality = QUALITY2[opts.quality] ? opts.quality : "max", profile = QUALITY2[quality];
    const features2 = { ...FEATURES, ...opts.features || {} };
    if (opts.seed) setWorldSeed(opts.seed);
    const hooks = opts.hooks || {};
    const world2 = new THREE2.MeshLambertMaterial({ vertexColors: true });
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
    const templates = makeTemplates();
    const gtemplates = makeGoofyTemplates(THREE2);
    const models = createModels(ctx3);
    const gen = { set: 0, nat: 0 };
    const state = { thin: 1 };
    const build2 = createCellBuilder(ctx3, {
      models,
      gen: () => gen,
      thin: () => state.thin,
      templates,
      gtemplates,
      profile,
      features: features2,
      materials: { world: world2, windows: windows2 },
      colliders,
      decorate: hooks.decorate
    });
    const vdist = () => ctx3.perf && ctx3.perf.tier && ctx3.perf.tier.viewDistance || 600;
    const nearR = () => Math.max(140, Math.min(420, vdist() * 0.55 * profile.view));
    const farR = () => vdist() * 0.95;
    const streamer = createStreamer(ctx3, {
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
        return build2(cx, cz);
      },
      onUnload(obj, cx, cz) {
        colliders.remove(cx, cz);
      },
      maxQueue: 6
    });
    const farMat = new THREE2.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
    const farBuild = createCellBuilder(ctx3, {
      models,
      thin: () => 1,
      templates,
      gtemplates,
      far: true,
      profile: { res: 8, vegetation: 0, view: 1 },
      features: { ramps: false, pads: false, villages: false, sites: false, vegetation: false, water: true },
      materials: { world: farMat, windows: windows2 },
      colliders: { set() {
      }, remove() {
      } },
      decorate: null
    });
    const farStreamer = createStreamer(ctx3, {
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
      maxQueue: 4
    });
    const water = createWater(ctx3);
    water.mesh.visible = features2.water;
    ctx3.scene.add(water.mesh);
    function finishModels(g) {
      if (models.ready) applyNature(templates, models);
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
        streamer.forEachLoaded((obj, cx, cz) => {
          const u = obj.userData, vs = u.genSet || 0, vn2 = u.genNat || 0;
          if (vs >= g0 && vn2 >= g1) return;
          if (vs < g0 && vn2 >= g1 && !hasSettlement(cx, cz)) {
            u.genSet = g0;
            return;
          }
          const d = Math.hypot((cx + 0.5) * CELL - cam.x, (cz + 0.5) * CELL - cam.z);
          if (d < bd) {
            bd = d;
            best = { obj, cx, cz };
          }
        });
        if (!best) return;
        job = { ...best, it: build2(best.cx, best.cz) };
      }
      const t0 = performance.now();
      let r;
      do {
        r = job.it.next();
      } while (!r.done && performance.now() - t0 < 3);
      if (!r.done) return;
      const fresh = r.value, old = job.obj;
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
    }
    async function loadDetail() {
      try {
        await ctx3.loader.load(["textures/world-detail"]);
        const t = ctx3.loader.get("textures/world-detail");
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
      const S3 = CELL / profile.res, gx = x / S3, gz = z / S3, i = Math.floor(gx), j = Math.floor(gz), fx2 = gx - i, fz = gz - j;
      const H = (a, b) => {
        const k = a * 100003 + b;
        let v = nodeH.get(k);
        if (v === void 0) {
          if (nodeH.size > 8e4) nodeH.clear();
          v = heightAt(a * S3, b * S3);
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
    }
    let farT = 0;
    let surf = null, wetK = 1;
    const api = {
      quality,
      config: { seed: opts.seed || 0, quality, features: features2, profile },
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
        const ring = (R3, near2) => {
          const n = Math.ceil(R3 / CELL), list2 = [];
          for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (Math.hypot((ccx + a + 0.5) * CELL - x, (ccz + b + 0.5) * CELL - z) <= R3) list2.push([ccx + a, ccz + b, a * a + b * b]);
          return list2.sort((p, q) => p[2] - q[2]);
        };
        const near = ring(Math.min(radius, nearR() * 0.85)), far = ring(farR());
        const total = near.length + far.length;
        let done = 0;
        const run = async (list2, fn, share) => {
          for (const [cx, cz] of list2) {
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
        await run(near, (cx, cz) => prebuilt.set(cx + "," + cz, drain(build2(cx, cz))), 0.65);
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
        streamer.update(camPos, forward);
        if (gen.set || gen.nat) restream(camPos);
        if ((farT -= dt) <= 0) {
          farT = 0.35;
          farStreamer.forEachLoaded((obj, cx, cz) => farFix(obj, cx, cz));
        }
        farStreamer.update(camPos, forward);
        water.update(camPos, time);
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

  // games/goofy/world/world.js
  function biomeAt2(x, z) {
    const k = biomeOf(x, z);
    lastBiome = ID[k] === void 0 ? 2 : ID[k];
    BW2.fill(0);
    BW2[lastBiome] = 1;
    return lastBiome;
  }
  function rouletteBiome(r) {
    for (let i = 0; i < ROULETTE.length; i++) if (r < ROULETTE[i]) return i;
    return 2;
  }
  function roadOffset(x, z) {
    return nearestRoad(x, z).d;
  }
  function spawnPoint() {
    for (let z = -140; z > -3500; z -= 70) {
      const x = roadX(0, z);
      if (heightAt(x, z) > SEA + 4 && !settlementNear(x, z)) return { x: x + 2.4, z, yaw: 0 };
    }
    return { x: 2.4, z: -140, yaw: 0 };
  }
  function solidPushObj(o, r) {
    const p = wp(o.x, o.z, o.y === void 0 ? 0.6 : o.y, r);
    if (!p.hit) return null;
    o.x = p.x;
    o.z = p.z;
    return { x: p.nx, z: p.nz };
  }
  var clamp4, ss4, normAngle, DAY_PLAN, DAY, SKY_START, WATER, ROAD_SP, ROAD_HALF, BW2, BIOME_NAMES, ID, lastBiome, dominantBiome, ROULETTE, surfaceAt, roadX2, wig, roadWd, hwyK, wp, solidBlockedAt, inTown, mask;
  var init_world2 = __esm({
    "games/goofy/world/world.js"() {
      init_shared();
      init_world();
      clamp4 = (v, a, b) => Math.max(a, Math.min(b, v));
      ss4 = (a, b, x) => {
        const t = clamp4((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      normAngle = (a) => {
        a %= 6.283185307179586;
        if (a > Math.PI) a -= 6.283185307179586;
        if (a < -Math.PI) a += 6.283185307179586;
        return a;
      };
      DAY_PLAN = { dawn: 100, day: 300, dusk: 240, night: 360 };
      DAY = DAY_PLAN.dawn + DAY_PLAN.day + DAY_PLAN.dusk + DAY_PLAN.night;
      SKY_START = 150;
      WATER = SEA;
      ROAD_SP = S;
      ROAD_HALF = HWY_HALF;
      BW2 = new Float32Array(10);
      BIOME_NAMES = ["Toundra", "Ta\xEFga", "Plaines", "For\xEAt", "Jungle", "Savane", "D\xE9sert", "Badlands", "Marais", "For\xEAt de bouleaux"];
      ID = { snow: 0, taiga: 1, plains: 2, forest: 3, jungle: 4, savanna: 5, desert: 6, badlands: 7, swamp: 8, birch: 9, ocean: 2, beach: 2 };
      lastBiome = 2;
      dominantBiome = () => lastBiome;
      ROULETTE = [0.08, 0.22, 0.42, 0.58, 0.64, 0.72, 0.82, 0.88, 0.92, 1];
      surfaceAt = (x, z) => host.world && host.world.terrainAt ? host.world.terrainAt(x, z) : heightAt(x, z);
      roadX2 = (z, k) => roadX(k, z);
      wig = (z, k) => roadX(k, z) - k * S;
      roadWd = (z, k) => (roadX(k, z + 1) - roadX(k, z - 1)) / 2;
      hwyK = (x) => 2 * Math.round(x / (2 * S));
      wp = (x, z, y, r) => host.world.push(x, z, y === void 0 ? 0 : y, r);
      solidBlockedAt = (x, z, r) => wp(x, z, 0.6, r).hit;
      inTown = (x, z) => {
        const s = settlementNear(x, z);
        return !!s && settlementWeight(x, z, s) > 0.35;
      };
      mask = (x, z) => {
        const s = settlementNear(x, z);
        return s ? settlementWeight(x, z, s) : 0;
      };
      GS.CITY = {
        mask,
        inside: () => mask(GS.P.x, GS.P.z) > 0.5,
        locksMode: () => false,
        blocked: (x, z, r) => solidBlockedAt(x, z, r),
        push: (o, r) => solidPushObj(o, r) ? 1 : 0,
        blast: () => {
        },
        cars: [],
        step: () => {
        },
        pedKills: () => GS.pedKills || 0
      };
      GS.updateWindows = () => {
      };
      GS.solidBlocked = solidBlockedAt;
      GS.world = null;
    }
  });

  // games/goofy/render/render.js
  function makeCube(draw) {
    const S3 = 128, faces2 = [];
    for (let f = 0; f < 6; f++) {
      const c = document.createElement("canvas");
      c.width = c.height = S3;
      draw(c.getContext("2d"), f, S3);
      faces2.push(c);
    }
    const t = new THREE.CubeTexture(faces2);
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
  function sunAngle(tc) {
    const u = (tc % DAY + DAY) % DAY, K2 = SUN_KNOTS;
    let i = 4;
    while (i < 7 && u >= K2.X[i + 1]) i++;
    const s = (u - K2.X[i]) / K2.h[i], s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * K2.Y[i] + (s3 - 2 * s2 + s) * K2.h[i] * K2.m[i] + (-2 * s3 + 3 * s2) * K2.Y[i + 1] + (s3 - s2) * K2.h[i] * K2.m[i + 1];
  }
  function updateSky(t) {
    const a = sunAngle(t + SKY_START);
    const k = -0.08 + Math.sin(a);
    sunDir.set(Math.cos(a) * 0.8, k, 0.55).normalize();
    GS.daylight = ss4(-0.15, 0.25, k);
    const dusk = clamp4(1 - Math.abs(k) / 0.35, 0, 1);
    tmpTop.copy(topNight).lerp(topDay, GS.daylight).lerp(topDusk, dusk * 0.6);
    tmpHor.copy(horNight).lerp(horDay, GS.daylight).lerp(horDusk, dusk * 0.85);
    const u = skyMat.uniforms;
    u.top.value.copy(tmpTop);
    u.hor.value.copy(tmpHor);
    u.sunDir.value.copy(sunDir);
    u.sunCol.value.copy(sunWhite).lerp(sunOrange, dusk);
    u.sunAmt.value = ss4(-0.1, 0.1, k);
    u.time.value = t;
    tmpCloud.copy(cloudNight).lerp(cloudDay, GS.daylight).lerp(cloudDusk, dusk * 0.55);
    u.cloudCol.value.copy(tmpCloud);
    scene.background.copy(tmpHor);
    scene.fog.color.copy(tmpHor);
    hemi.color.copy(tmpTop).lerp(sunWhite, 0.35);
    hemi.intensity = 0.2 + 0.5 * GS.daylight;
    lightDir.copy(sunDir);
    lightDir.y = Math.max(lightDir.y, 0.25);
    lightDir.normalize();
    sun.intensity = 1.2 * GS.daylight;
    sun.color.copy(sunWhite).lerp(sunOrange, dusk);
    GS.head.intensity = (1 - GS.daylight) * 3.2;
    moonMesh.position.copy(sunDir).multiplyScalar(-700);
    sunHalo.position.copy(sunDir).multiplyScalar(690);
    sunHalo.material.opacity = 0.18 + GS.daylight * 0.34;
    moonMesh.visible = k < 0.15;
    starMat.opacity = clamp4(1 - GS.daylight * 1.3, 0, 1);
    GS.updateWindows(GS.daylight);
    const ei = 0.12 + 0.88 * GS.daylight;
    if (Math.abs(ei - GS.envScale) > 0.02) {
      GS.envScale = ei;
      setEnv(envDay, GS.envScale);
    }
  }
  var ctx, QS, renderer, scene, camera, envDay, envStudio, envMats, hemi, sun, skyGroup, skyMat, dome, moonMesh, starMat, haloCanvas, haloCtx, haloGrad, sunHalo, sunDir, lightDir, COL, topDay, horDay, topDusk, horDusk, topNight, horNight, sunWhite, sunOrange, cloudNight, cloudDay, cloudDusk, tmpTop, tmpHor, tmpCloud, SUN_KNOTS;
  var init_render2 = __esm({
    "games/goofy/render/render.js"() {
      init_shared();
      init_world2();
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
        const rr = (x, y, w, h2) => {
          g.beginPath();
          g.roundRect ? g.roundRect(x, y, w, h2, 6) : g.rect(x, y, w, h2);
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
      hemi = new THREE.HemisphereLight(12572927, 4872764, 0.7);
      sun = new THREE.DirectionalLight(16773852, 1.45);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -105, right: 105, top: 105, bottom: -105, near: 1, far: 620 });
      sun.shadow.bias = -6e-4;
      sun.shadow.normalBias = 0.035;
      scene.add(hemi, sun, sun.target);
      skyGroup = new THREE.Group();
      scene.add(skyGroup);
      skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color() },
          hor: { value: new THREE.Color() },
          sunDir: { value: new THREE.Vector3(0, 1, 0) },
          sunCol: { value: new THREE.Color() },
          sunAmt: { value: 1 },
          cloudCol: { value: new THREE.Color(1, 1, 1) },
          time: { value: 0 }
        },
        vertexShader: `varying vec3 vDir;
    void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt;
    uniform vec3 cloudCol; uniform float time;
    varying vec3 vDir;
    float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float nn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), u.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), u.x), u.y); }
    float fb(vec2 p){ return 0.56 * nn(p) + 0.28 * nn(p * 2.07 + 7.1) + 0.16 * nn(p * 4.3 + 3.3); }
    void main(){
      vec3 d = normalize(vDir);
      float t = pow(clamp(d.y, 0.0, 1.0), 0.45);
      vec3 c = mix(hor, top, t);
      float s = max(dot(d, normalize(sunDir)), 0.0);
      c += sunCol * (pow(s, 6.0) * 0.18 + pow(s, 48.0) * 0.5) * sunAmt;
      c += vec3(1.0, 0.96, 0.85) * smoothstep(0.9994, 0.9998, s) * sunAmt;
      if (d.y > 0.01) {
        vec2 cp = d.xz / (d.y + 0.16) * 1.5 + vec2(time * 0.006, time * 0.002);
        float n = fb(cp);
        float cov = smoothstep(0.52, 0.76, n);
        vec2 sl = normalize(sunDir.xz + 0.0001) * 0.07;
        float lit = clamp((n - fb(cp + sl)) * 5.0 + 0.62, 0.0, 1.0);
        vec3 cc = mix(cloudCol * vec3(0.66, 0.72, 0.86), cloudCol * 1.04, lit);
        c = mix(c, cc, cov * smoothstep(0.01, 0.2, d.y) * 0.96);
      }
      gl_FragColor = vec4(c, 1.0);
    }`
      });
      dome = new THREE.Mesh(new THREE.SphereGeometry(1e3, 32, 16), skyMat);
      dome.renderOrder = -10;
      skyGroup.add(dome);
      moonMesh = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 16), new THREE.MeshBasicMaterial({ color: 15133946, fog: false }));
      skyGroup.add(moonMesh);
      {
        const n = 800, arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const u = Math.random(), a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
          arr[i * 3] = Math.cos(a) * s * 950;
          arr[i * 3 + 1] = u * 950;
          arr[i * 3 + 2] = Math.sin(a) * s * 950;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
        starMat = new THREE.PointsMaterial({ color: 16777215, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
        skyGroup.add(new THREE.Points(g, starMat));
      }
      haloCanvas = document.createElement("canvas");
      haloCanvas.width = haloCanvas.height = 256;
      haloCtx = haloCanvas.getContext("2d");
      haloGrad = haloCtx.createRadialGradient(128, 128, 4, 128, 128, 126);
      haloGrad.addColorStop(0, "rgba(255,244,218,0.9)");
      haloGrad.addColorStop(0.12, "rgba(255,220,170,0.34)");
      haloGrad.addColorStop(0.42, "rgba(255,190,135,0.10)");
      haloGrad.addColorStop(1, "rgba(255,190,135,0)");
      haloCtx.fillStyle = haloGrad;
      haloCtx.fillRect(0, 0, 256, 256);
      sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(haloCanvas),
        color: 16777215,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.42
      }));
      sunHalo.scale.set(190, 190, 1);
      skyGroup.add(sunHalo);
      sunDir = new THREE.Vector3();
      lightDir = new THREE.Vector3();
      COL = (r, g, b) => new THREE.Color(r, g, b);
      topDay = COL(0.2, 0.45, 0.92);
      horDay = COL(0.72, 0.85, 1);
      topDusk = COL(0.13, 0.27, 0.52);
      horDusk = COL(1, 0.58, 0.32);
      topNight = COL(0.01, 0.015, 0.05);
      horNight = COL(0.03, 0.05, 0.12);
      sunWhite = COL(1, 1, 1);
      sunOrange = COL(1, 0.62, 0.35);
      cloudNight = COL(0.1, 0.11, 0.18);
      cloudDay = COL(1, 1, 1);
      cloudDusk = COL(1, 0.66, 0.5);
      tmpTop = new THREE.Color();
      tmpHor = new THREE.Color();
      tmpCloud = new THREE.Color();
      GS.daylight = 1;
      SUN_KNOTS = (() => {
        const a0 = Math.asin(-0.07), a1 = Math.asin(0.33), TAU9 = 2 * Math.PI;
        const t = [0, DAY_PLAN.dawn, DAY_PLAN.dawn + DAY_PLAN.day, DAY_PLAN.dawn + DAY_PLAN.day + DAY_PLAN.dusk];
        const a = [a0, a1, Math.PI - a1, Math.PI - a0];
        const X = [], Y = [];
        for (let c = -1; c <= 2; c++) for (let i = 0; i < 4; i++) {
          X.push(c * DAY + t[i]);
          Y.push(c * TAU9 + a[i]);
        }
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
        return { X, Y, h: h2, m };
      })();
      GS.envScale = 1;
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
    add(0, y, z, w + 0.1, 0.07, 0.3, TRIM2, "", "fixed");
    add(-w / 4, y + 0.08, z, w / 2 - 0.02, 0.1, 0.24, 16722474, "siren_a", "lamp");
    add(w / 4, y + 0.08, z, w / 2 - 0.02, 0.1, 0.24, 2771711, "siren_b", "lamp");
  }
  var GLASS4, TRIM2, WHITE4, REGULAR, REGULAR_IDS;
  var init_catalog2 = __esm({
    "common/vehicles/catalog.js"() {
      GLASS4 = 989992;
      TRIM2 = 1382170;
      WHITE4 = 15921900;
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
            add(0, 1.4, 0.35, 0.5, 0.05, 0.22, TRIM2);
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
            add(0, 0.76, -1.3, 0.5, 0.06, 0.9, TRIM2);
            add(0, 1.04, 1.84, 1.7, 0.05, 0.3, TRIM2, "spoiler");
            for (const sx of [-1, 1]) add(sx * 0.7, 0.9, 1.82, 0.06, 0.26, 0.1, TRIM2);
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
            for (const sx of [-1, 1]) add(sx * 0.8, 1.7, 0.7, 0.05, 0.05, 2, TRIM2);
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
            for (const s of [-1, 1]) add(s * 1, 1.42, -0.2, 0.03, 0.42, 1, GLASS4);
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
            add(0, 2.3, -5.12, 2.1, 0.7, 0.06, GLASS4, "glass");
            add(0, 2.2, 0.6, 2.5, 2.8, 6.4, 14474460, "", "fixed");
            add(0, 0.8, -0.2, 2.2, 0.4, 9.4, TRIM2);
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
            add(0, 0.7, 0, 2.1, 0.5, 9, TRIM2);
            add(0, 2.74, 0, 2.46, 0.14, 9.06, 15527921);
            add(0, 1.12, 0, 2.46, 0.12, 9.06, 15527921);
            for (const sx of [-1, 1]) {
              add(sx * 1.21, 2.1, 0.5, 0.04, 0.8, 7.6, GLASS4, "glass");
              for (let i = 0; i < 6; i++) add(sx * 1.215, 2.1, -3.2 + i * 1.45, 0.06, 0.82, 0.12, S3.hex, "", "paint");
            }
            add(1.21, 1.7, -3.55, 0.04, 1.6, 1, 1777959);
            add(0, 2.15, -4.52, 2.1, 1, 0.05, GLASS4, "glass");
            add(0, 2.62, -4.53, 1.5, 0.24, 0.05, 16757575, "", "lamp");
            add(0, 2.1, 4.52, 1.9, 0.7, 0.05, GLASS4, "glass");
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
            for (const s of [-1, 1]) add(s * (S3.w / 2 + 0.012), 0.66, 0.25, 0.04, 0.34, 1.7, WHITE4, "door_" + (s < 0 ? "l" : "r"));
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
            add(0, 0.82, -1.2, 0.12, 0.03, 1.8, WHITE4);
            add(0, 0.835, 1.7, 0.12, 0.03, 0.5, WHITE4);
            add(0, 0.42, -2.1, 1.7, 0.22, 0.16, TRIM2, "bumper_f");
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
              add(sx * 1, 1.2, 0.4, 0.03, 0.28, 2.6, WHITE4);
              add(sx * 1, 0.7, 0.1, 0.03, 0.14, 3.9, 15120176);
            }
            add(0, 0.5, -2.3, 2, 0.3, 0.2, TRIM2, "bumper_f");
            lightBar(add, 1.84, -1, 1.1);
          }
        }
      };
      REGULAR_IDS = Object.keys(REGULAR);
    }
  });

  // common/vehicles/catalog-voxel.js
  var GLASS5, TRIM3, STEEL, OLIVE, DARK2, WHITE5, YEL4, ORIGINALS, ORIGINAL_IDS;
  var init_catalog_voxel = __esm({
    "common/vehicles/catalog-voxel.js"() {
      GLASS5 = 989992;
      TRIM3 = 1382170;
      STEEL = 9278617;
      OLIVE = 5995066;
      DARK2 = 2303531;
      WHITE5 = 15921900;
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
          parts(add, S3) {
            add(0, 1.4, -0.1, 1.8, 1.2, 3.2, S3.hex, "", "paint");
            add(0, 1.3, -2, 1.4, 0.9, 0.9, GLASS5, "glass");
            add(0, 1.55, -1.7, 1.6, 0.7, 0.5, GLASS5, "glass");
            add(0, 1.55, 3, 0.5, 0.45, 3.4, S3.hex, "", "paint");
            add(0, 2.35, 4.6, 0.12, 1.3, 0.8, S3.hex, "", "paint");
            add(0, 1.85, 4.3, 1.3, 0.08, 0.6, S3.hex, "", "paint");
            for (const sx of [-1, 1]) {
              add(sx * 0.9, 0.18, -0.2, 0.12, 0.12, 3.6, TRIM3);
              add(sx * 0.7, 0.62, -1, 0.1, 0.9, 0.1, TRIM3);
              add(sx * 0.7, 0.62, 0.8, 0.1, 0.9, 0.1, TRIM3);
            }
            add(0, 2.12, -0.1, 0.5, 0.28, 0.9, DARK2);
            add(-0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 16722474, "siren_a", "lamp");
            add(0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 2771711, "siren_b", "lamp");
            add(0, 0.85, -1.9, 0.3, 0.25, 0.3, 16774869, "head", "lamp");
            add(-0.5, 1, 1, 0.04, 0.5, 0.9, WHITE5);
            add(0.5, 1, 1, 0.04, 0.5, 0.9, WHITE5);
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
              add(sx * 1.55, 0.55, 0, 0.8, 1.1, 5.8, TRIM3);
              add(sx * 1.55, 1.18, -2.7, 0.8, 0.3, 0.5, DARK2);
              add(sx * 1.55, 1.18, 2.7, 0.8, 0.3, 0.5, DARK2);
              for (let i = 0; i < 5; i++) add(sx * 1.97, 0.55, -2.2 + i * 1.1, 0.06, 0.7, 0.7, STEEL);
            }
            add(0, 0.4, 3, 2.4, 0.3, 0.2, TRIM3, "bumper_r");
            add(0, 0.55, -3, 2.4, 0.5, 0.2, TRIM3, "bumper_f");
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
            add(0, 1.85, -3.05, 1.9, 0.6, 1.6, GLASS5, "glass");
            add(0, 1.85, 0.8, 2.3, 1.9, 5.8, 12037770);
            add(0, 0.8, 0.5, 2, 0.4, 7.2, TRIM3);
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
            add(0, 0.9, 0.35, 0.8, 0.5, 0.2, TRIM3);
            add(0, 0.75, 0.6, 0.8, 0.12, 0.6, 2895928);
            for (const sx of [-1, 1]) {
              add(sx * 0.62, 1.2, -0.25, 0.08, 1.1, 0.08, DARK2);
              add(sx * 0.62, 1.2, 1.15, 0.08, 1.1, 0.08, DARK2);
              add(sx * 0.62, 1.72, 0.45, 0.08, 0.08, 1.5, DARK2);
            }
            add(0, 1, -0.55, 0.9, 0.08, 0.08, TRIM3);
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
            add(0, 1.22, -0.85, 0.9, 0.07, 0.07, TRIM3);
            add(0, 1.08, -1.05, 0.3, 0.3, 0.2, 14014942);
            for (const sx of [-1, 1]) {
              add(sx * 0.15, 1, 0.25, 0.14, 0.5, 0.34, 1915530);
              add(sx * 0.3, 1.36, -0.4, 0.1, 0.12, 0.85, 12597547);
            }
            add(0, 1.52, 0.1, 0.4, 0.6, 0.3, 12597547);
            add(0, 2, 0, 0.36, 0.36, 0.36, 2303531);
            add(0, 1.98, -0.19, 0.3, 0.12, 0.04, GLASS5);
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
            add(0, 1.6, 1, 1.3, 0.5, 1.3, GLASS5, "glass");
            add(-0.45, 2.3, -1.9, 0.14, 1, 0.14, TRIM3);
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
          parts(add, S3) {
            add(0, 1.1, -0.3, 1.8, 0.9, 3.2, S3.hex, "", "paint");
            add(0, 1.9, 0.8, 1.6, 1.1, 1.8, S3.hex, "", "paint");
            add(0, 2, 0.55, 1.4, 0.7, 1.3, GLASS5, "glass");
            add(0, 2.55, 0.8, 1.8, 0.1, 2, DARK2);
            for (const sx of [-1, 1]) {
              add(sx * 1.35, 0.55, 0.2, 0.7, 1.1, 4.8, TRIM3);
              add(sx * 1.2, 1, -1.9, 0.18, 0.18, 2, DARK2);
            }
            add(0, 0.95, -3.2, 3.3, 1.3, 0.35, DARK2, "bumper_f");
            add(0, 0.4, -3.35, 3.3, 0.15, 0.2, STEEL);
            add(0.6, 2.4, -0.4, 0.14, 0.9, 0.14, TRIM3);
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
            add(0, 1.95, -3.73, 2, 0.8, 0.96, GLASS5, "glass");
            add(0, 1.5, 0.8, 2.4, 1.5, 6.4, S3.hex, "", "paint");
            add(0, 0.8, 0.4, 2.2, 0.4, 8.2, TRIM3);
            for (const sx of [-1, 1]) {
              add(sx * 1.21, 1.5, 0.8, 0.05, 0.3, 6.2, WHITE5);
              add(sx * 1.21, 0.95, -3.2, 0.05, 0.25, 1.8, WHITE5);
            }
            add(0, 2.45, 1.2, 0.5, 0.18, 5.6, STEEL);
            for (let i = 0; i < 7; i++) add(0, 2.6, -1.4 + i * 0.8, 0.9, 0.06, 0.08, STEEL);
            add(0, 2.55, -3.1, 1.6, 0.08, 0.3, TRIM3);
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
            add(0, 1.9, -4.5, 1.9, 0.7, 0.12, GLASS5, "glass");
            add(0, 0.8, 0.4, 2, 0.4, 8.4, TRIM3);
            add(0, 1.55, 1, 1.7, 1.9, 6.2, STEEL);
            add(0, 2.2, 1, 1.3, 1.3, 6.2, 11844802);
            add(0, 1, 1, 1.9, 0.4, 6, 7041912);
            add(0, 2.95, 0.4, 0.5, 0.25, 0.6, TRIM3);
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
          parts(add, S3) {
            add(0, 1.4, 0, 1.8, 0.5, 5.6, TRIM3);
            add(0, 2, 0.2, 2.2, 1, 4.8, S3.hex, "", "paint");
            add(0, 2.3, -2.6, 2, 0.6, 1, S3.hex, "hood", "paint");
            add(0, 2.7, 0.8, 1.9, 0.8, 1.9, GLASS5, "glass");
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
            add(0, 0.5, -1.2, 0.36, 0.2, 0.05, WHITE5);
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
            add(0, 0.7, -0.35, 0.06, 0.36, 0.06, TRIM3);
            add(0, 0.9, -0.42, 0.36, 0.05, 0.05, TRIM3);
            add(0, 0.9, -0.42, 0.05, 0.05, 0.3, TRIM3);
            add(0, 0.98, 0.34, 0.34, 0.4, 0.22, 12597547);
            add(0, 1.34, 0.34, 0.3, 0.3, 0.3, 14724201);
            add(0, 1.56, 0.34, 0.36, 0.2, 0.36, 1447963);
            add(0, 1.4, 0.14, 0.26, 0.1, 0.04, GLASS5);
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
            add(0, 2, -3.2, 2, 0.4, 0.1, GLASS5, "glass");
            for (const sx of [-1, 1]) add(sx * 1.27, 1.9, -0.6, 0.04, 0.3, 0.5, GLASS5, "glass");
            add(0, 0.85, 0, 2.2, 0.4, 7.6, TRIM3);
            add(0, 2.65, 0.4, 0.9, 0.3, 0.9, DARK2);
            add(0, 2.65, -0.2, 0.14, 0.14, 1.4, TRIM3);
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
            add(0, 1.6, -1.7, 1.7, 0.7, 0.1, GLASS5, "glass");
            add(0.99, 1.5, 0.3, 0.05, 0.7, 1.6, WHITE5);
            add(1.15, 1.2, 0.3, 0.3, 0.06, 1.7, 14829082);
            for (let i = 0; i < 5; i++) add(0, 2.2 + i * 0.12, 0.2, 2.1, 0.12, 4.1, i % 2 ? WHITE5 : 14837848);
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
  var TRIM4, WHITE6, BLACK2, YEL5, RUST, TAPE, EVOLUTION, EVOLUTION_IDS;
  var init_catalog_evo = __esm({
    "common/vehicles/catalog-evo.js"() {
      TRIM4 = 1382170;
      WHITE6 = 15921900;
      BLACK2 = 1052948;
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
                add(0, 0.85, -1.22, 0.34, 0.03, 1.1, WHITE6);
                add(0, 0.862, 1.75, 0.34, 0.03, 0.5, WHITE6);
                add(0, 1.05, 1.86, 1.62, 0.05, 0.3, TRIM4, "spoiler");
                for (const sx of [-1, 1]) add(sx * 0.68, 0.9, 1.84, 0.06, 0.26, 0.1, TRIM4);
                for (const sx of [-1, 1]) add(sx * 0.98, 0.58, 0.1, 0.04, 0.1, 1.5, BLACK2);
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
              extras(add, S3) {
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
              extras(add, S3) {
                const NEON2 = 2676735;
                add(0, 0.78, -1.35, 0.14, 0.03, 1.6, NEON2);
                add(0, 0.9, 1.2, 0.14, 0.03, 1.1, NEON2);
                for (const sx of [-1, 1]) {
                  add(sx * 1.09, 0.45, 0, 0.05, 0.05, 2.9, NEON2);
                  add(sx * 1.09, 0.38, 0, 0.07, 0.14, 2.6, BLACK2);
                  add(sx * 0.9, 0.46, -2.42, 0.4, 0.06, 0.1, NEON2);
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
    if (smoothDeg) smooth(p, smoothDeg);
    return p;
  }
  function smooth(part, deg) {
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
    const P4 = part.pos, N2 = part.nor;
    for (let t = P4.length / 9 - 1; t >= 0; t--) stack.push([Array.from(P4.subarray(t * 9, t * 9 + 9)), Array.from(N2.subarray(t * 9, t * 9 + 9)), 0]);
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
      const V2 = (i) => p.slice(i * 3, i * 3 + 3), Nn = (i) => nn.slice(i * 3, i * 3 + 3);
      stack.push([[...V2(a), ...m, ...V2(c)], [...Nn(a), ...mn, ...Nn(c)], d + 1]);
      stack.push([[...m, ...V2(b), ...V2(c)], [...mn, ...Nn(b), ...Nn(c)], d + 1]);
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
  function hsl(hex2) {
    const r = (hex2 >> 16 & 255) / 255, g = (hex2 >> 8 & 255) / 255, b = (hex2 & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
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
  function bakeScene(THREE2, scene2, entry) {
    const quat = entry.pack === "quaternius", s = entry.scale || SCALE[quat ? "quaternius" : "kenney"], repaint = entry.repaint !== false;
    scene2.updateMatrixWorld(true);
    const tris = [], wheelMeshes = [], v3 = new THREE2.Vector3(), nm = new THREE2.Matrix3(), tcol = new THREE2.Color();
    scene2.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const g = o.geometry, P4 = g.attributes.position, N2 = g.attributes.normal, UV = g.attributes.uv, idx = g.index, M2 = o.matrixWorld, mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const name = o.name || o.parent && o.parent.name || "", isWheel = /^wheel-(front|back)-(left|right)$/.test(name);
      nm.getNormalMatrix(M2);
      const pal = mat && mat.map ? paletteOf(mat.map) : null;
      let matHex = 13421772;
      if (mat && mat.color) {
        tcol.copy(mat.color).convertLinearToSRGB();
        matHex = tcol.getHex();
      }
      const n = idx ? idx.count : P4.count, get2 = (i) => idx ? idx.getX(i) : i;
      const list2 = isWheel ? [] : tris;
      for (let t = 0; t < n; t += 3) {
        const a = get2(t), b = get2(t + 1), c = get2(t + 2), pp = [], nn = [];
        for (const i of [a, b, c]) {
          v3.fromBufferAttribute(P4, i).applyMatrix4(M2);
          pp.push(v3.x, v3.y, v3.z);
          v3.fromBufferAttribute(N2, i).applyMatrix3(nm).normalize();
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
      const P4 = [], N2 = [];
      for (let i = 0; i < 9; i += 3) {
        P4.push(X(t.P[i]) - cx, t.P[i + 1] * s - cy, Z(t.P[i + 2]) - cz);
        N2.push(flip ? -t.N[i] : t.N[i], t.N[i + 1], flip ? -t.N[i + 2] : t.N[i + 2]);
      }
      return { P: P4, N: N2, hex: t.hex, mat: t.mat };
    };
    const cen = (t) => [(t.P[0] + t.P[3] + t.P[6]) / 3, (t.P[1] + t.P[4] + t.P[7]) / 3, (t.P[2] + t.P[5] + t.P[8]) / 3];
    let T4 = tris.map((t) => conv(t));
    let minY = 9;
    for (const t of T4) for (let i = 1; i < 9; i += 3) minY = Math.min(minY, t.P[i]);
    const lift = quat && minY < 0 ? -minY : 0;
    if (lift) for (const t of T4) for (let i = 1; i < 9; i += 3) t.P[i] += lift;
    const quatWheels = [];
    if (quat) {
      const key2 = (x, y, z) => Math.round(x * 200) + "," + Math.round(y * 200) + "," + Math.round(z * 200), parent = /* @__PURE__ */ new Map();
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
      T4.forEach((t, i) => {
        if (/^black$/i.test(t.mat)) blk.push(i);
      });
      for (const i of blk) for (let k = 0; k < 9; k += 3) {
        const kk2 = key2(T4[i].P[k], T4[i].P[k + 1], T4[i].P[k + 2]);
        if (!parent.has(kk2)) parent.set(kk2, kk2);
      }
      for (const i of blk) {
        const t = T4[i], k0 = key2(t.P[0], t.P[1], t.P[2]);
        for (const k of [3, 6]) {
          const a = find(k0), b = find(key2(t.P[k], t.P[k + 1], t.P[k + 2]));
          if (a !== b) parent.set(b, a);
        }
      }
      const comps = /* @__PURE__ */ new Map();
      for (const i of blk) {
        const r = find(key2(T4[i].P[0], T4[i].P[1], T4[i].P[2]));
        let c = comps.get(r);
        if (!c) comps.set(r, c = { ids: [], mn: [9, 9, 9], mx: [-9, -9, -9] });
        c.ids.push(i);
        for (let k = 0; k < 9; k += 3) for (let a = 0; a < 3; a++) {
          c.mn[a] = Math.min(c.mn[a], T4[i].P[k + a]);
          c.mx[a] = Math.max(c.mx[a], T4[i].P[k + a]);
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
          T4.forEach((t, i) => {
            if (/^grey$/i.test(t.mat)) {
              const m = cen(t);
              if (m[0] > c.mn[0] - 0.05 && m[0] < c.mx[0] + 0.05 && m[1] > c.mn[1] - 0.02 && m[1] < c.mx[1] + 0.02 && m[2] > c.mn[2] - 0.02 && m[2] < c.mx[2] + 0.02) ids.push(i);
            }
          });
          const g = /* @__PURE__ */ new Map();
          for (const i of ids) {
            drop.add(i);
            const t = T4[i], P4 = [], N2 = t.N;
            for (let k = 0; k < 9; k += 3) P4.push(t.P[k] - cx, t.P[k + 1] - cy, t.P[k + 2] - cz);
            let e = g.get(t.hex);
            if (!e) g.set(t.hex, e = { pos: [], nor: [] });
            e.pos.push(...P4);
            e.nor.push(...N2);
          }
          quatWheels.push({ x: cx, y: cy, z: cz, front: cz < zc, r: (c.mx[1] - c.mn[1]) / 2, parts: [...g.entries()].map(([hex2, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex: hex2, tag: "", layer: "fixed" })) });
        }
        T4 = T4.filter((_, i) => !drop.has(i));
      }
    }
    const bb = { x: 0, y: 0, zmin: 9, zmax: -9 };
    for (const t of T4) for (let i = 0; i < 9; i += 3) {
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
    const cls = new Array(T4.length).fill("fixed");
    let paintHue = null;
    if (!quat) {
      const bins = new Array(12).fill(0), total = T4.reduce((a, t) => a + area(t), 0), hs = [];
      T4.forEach((t, i) => {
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
          T4.forEach((t, i) => {
            const c = hsl(t.hex);
            if (cls[i] === "fixed" && c.s > 0.3 && c.l > 0.25 && c.l < 0.92 && hueDist(c.h, paintHue) <= 24) cls[i] = "paint";
          });
        }
      }
    } else {
      T4.forEach((t, i) => {
        const m = t.mat.toLowerCase(), c = cen(t);
        if (/window/.test(m)) cls[i] = "glass";
        else if (/headlight|whitelight/.test(m)) cls[i] = c[2] < (bb.zmin + bb.zmax) / 2 ? "head" : "rev";
        else if (/taillight|redlight/.test(m)) cls[i] = "tail";
        else if (/bluelight/.test(m)) cls[i] = "siren_b";
        else if (/black|grey|gray|dark(?!orange)|tire|wheel|chrome|metal/.test(m)) cls[i] = "fixed";
        else cls[i] = repaint ? "paint" : "fixed";
      });
    }
    if (!quat) T4.forEach((t, i) => {
      if (cls[i] !== "fixed") return;
      const c = hsl(t.hex), z = cen(t)[2], y = cen(t)[1];
      if (y > 0.8 * H) return;
      if (z < bb.zmin + 0.3 * s && c.h >= 38 && c.h <= 65 && c.s > 0.75 && c.l > 0.5) cls[i] = "head";
      else if (z > bb.zmax - 0.3 * s && (c.h <= 8 || c.h >= 350) && c.s > 0.5 && c.l > 0.35 && c.l < 0.68 && (paintHue === null || hueDist(paintHue, 0) > 16)) cls[i] = "tail";
    });
    const parts = [], groups = /* @__PURE__ */ new Map();
    T4.forEach((t, i) => {
      const c = cls[i], lamp = c === "head" || c === "tail" || c === "rev" || c === "siren_a" || c === "siren_b";
      if (lamp) return;
      const layer = c === "paint" ? "paint" : "fixed", tag = c === "glass" ? "glass" : "", hex2 = c === "paint" ? 16777215 : t.hex, key2 = layer + "|" + tag + "|" + hex2;
      let g = groups.get(key2);
      if (!g) groups.set(key2, g = { pos: [], nor: [], hex: hex2, tag, layer });
      g.pos.push(...t.P);
      g.nor.push(...t.N);
    });
    for (const g of groups.values()) parts.push({ pos: Float32Array.from(g.pos), nor: Float32Array.from(g.nor), hex: g.hex, tag: g.tag, layer: g.layer });
    const idxOf = (c) => T4.map((_, i) => i).filter((i) => cls[i] === c);
    const W2 = bb.x, lw = 0.3 * s, lh = 0.1 * s;
    const lampGeom = (tag) => {
      const ids = idxOf(tag), pos = [], nor = [], sides = { l: false, r: false };
      let sx = 0, sy = 0, n = 0;
      for (const i of ids) {
        const t = T4[i], c = cen(t);
        pos.push(...t.P);
        nor.push(...t.N);
        sides[c[0] < 0 ? "l" : "r"] = true;
        sx += Math.abs(c[0]);
        sy += c[1];
        n++;
      }
      if (n) parts.push({ pos: Float32Array.from(pos), nor: Float32Array.from(nor), hex: tag === "tail" ? 12852252 : tag === "head" ? 16773577 : T4[ids[0]].hex, tag, layer: "lamp" });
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
      const wp2 = [...g.entries()].map(([hex2, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex: hex2, tag: "", layer: "fixed" }));
      let ymax = -9;
      for (const t of wt) for (let i = 1; i < 9; i += 3) ymax = Math.max(ymax, t.P[i]);
      wheels.push({ x: cx, y: cy, z: cz, front: /front/.test(w.name), r: ymax, parts: wp2 });
    }
    for (const w of quatWheels) wheels.push(w);
    for (const w of wheels) bb.x = Math.max(bb.x, Math.abs(w.x) + 0.15 * s);
    const fw = wheels.filter((w) => w.front), rw = wheels.filter((w) => !w.front), mean = (a, k) => a.reduce((q, w) => q + w[k], 0) / Math.max(1, a.length);
    const dims2 = { length: L3, width: bb.x * 2, height: H, zFront: bb.zmin, zBack: bb.zmax, wheelBase: wheels.length >= 4 ? Math.abs(mean(rw, "z") - mean(fw, "z")) : 0.62 * L3, track: wheels.length ? mean(wheels.map((w) => ({ a: Math.abs(w.x) })), "a") : 0.42 * bb.x * 2 };
    const glassIdx = idxOf("glass");
    let gy0 = 9, gy1 = -9, gz0 = 9, gz1 = -9, gx = 0;
    for (const i of glassIdx) for (let k = 0; k < 9; k += 3) {
      const P4 = T4[i].P;
      gy0 = Math.min(gy0, P4[k + 1]);
      gy1 = Math.max(gy1, P4[k + 1]);
      gz0 = Math.min(gz0, P4[k + 2]);
      gz1 = Math.max(gz1, P4[k + 2]);
      gx = Math.max(gx, Math.abs(P4[k]));
    }
    const hasGlass = glassIdx.length > 0;
    let rz0 = 9, rz1 = -9;
    if (hasGlass) for (const i of glassIdx) for (let k = 0; k < 9; k += 3) {
      const P4 = T4[i].P;
      if (P4[k + 1] > gy1 - 0.06 * s) {
        rz0 = Math.min(rz0, P4[k + 2]);
        rz1 = Math.max(rz1, P4[k + 2]);
      }
    }
    const interior = hasGlass ? { hasCabin: true, cabW: gx * 2, zmin: gz0, zmax: gz1, top: gy1, belt: gy0, roofZ0: rz0, roofZ1: rz1, eye: null } : { hasCabin: false, cabW: bb.x * 1.6, eye: [-bb.x * 0.2, H * 0.7, bb.zmin + L3 * 0.3] };
    if (hasGlass) interior.eye = [-gx * 0.4, Math.min(gy0 + 0.3 * s, gy1 - 0.45 * s + 0.12), Math.min(Math.max(rz0 + 0.55 * s, gz0 + 0.9 * s), gz1 - 0.45 * s)];
    let hy = 0, hz = 0, hn = 0;
    for (const t of T4) {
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
    const glassHex = glassIdx.length ? T4[glassIdx[0]].hex : 989992;
    return { id: entry.id, parts, wheels, dims: dims2, interior, lamps: { lx: rv.lx, ly: rv.ly, hz: bb.zmin - 0.02, tz: bb.zmax + 0.02 }, anchors, hoodAnchor: anchors.hood, hoodExtent: [Math.max(0.6, 0.55 * bb.x * 2), Math.max(0.6, hasGlass ? gz0 - bb.zmin - 0.3 : 0.25 * L3)], glassHex, paintable: parts.some((p) => p.layer === "paint"), scale: s };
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
      ctx3.loader.register(manifest2, window.__RW_BASE + "common/vehicles/glb.js");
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
      SCALE = { kenney: 1.5, quaternius: 1.05 };
      bakedStore = /* @__PURE__ */ new WeakMap();
      registered = /* @__PURE__ */ new WeakSet();
      mapOf = (store2, THREE2) => {
        let m = store2.get(THREE2);
        if (!m) store2.set(THREE2, m = /* @__PURE__ */ new Map());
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
    let raw = ALL[id];
    if (!raw) throw new Error("V\xE9hicule inconnu : \xAB " + id + " \xBB. Disponibles : " + MODEL_IDS.join(", "));
    let t;
    if (raw.tiers) {
      t = Math.max(0, Math.min(raw.tiers.length - 1, tier2 | 0));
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
  function getTemplate(THREE2, id, style, detail = "normal", source = "auto", tier2 = 0) {
    let m = cache4.get(THREE2);
    if (!m) cache4.set(THREE2, m = /* @__PURE__ */ new Map());
    const spec = resolveSpec(id, tier2), dl = DETAIL[detail] || DETAIL.normal;
    if (source !== "code" && style === "lowpoly") {
      const key3 = id + "|glb|" + detail;
      let t2 = m.get(key3);
      if (!t2) {
        t2 = glbTemplateFor(THREE2, id, spec, dl, BUDGET[dl] || 9500);
        if (t2) m.set(key3, t2);
      }
      if (t2) return t2;
    }
    const key2 = id + "|" + style + "|" + detail + "|" + (spec.tier ?? 0);
    let t = m.get(key2);
    if (!t) m.set(key2, t = buildTemplate(THREE2, spec, style, dl));
    return t;
  }
  function buildTemplate(THREE2, spec, style, detailLen) {
    const vox = style === "voxel", parts = [], S3 = { w: spec.w, hex: 16777215 };
    const add = (x, y, z, w2, h2, d, hex2, tag, layer) => parts.push(boxPart(THREE2, [x, y, z], [w2, h2, d], hex2, tag, layer));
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
        if (spec.cabin) parts.push(profilePart(THREE2, spec.cabin, spec.cabW, 0.04, GLASS6, "glass", "fixed", 40));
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
            add(0, (r[0] + r[1]) / 2, zc, spec.cabW, r[1] - r[0], d + 1e-3, GLASS6, "glass", "fixed");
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
        const y0 = sideTop(z0), y1 = sideTop(z1), L4 = Math.hypot(z1 - z0, y1 - y0);
        parts.push(boxPart(THREE2, [0, (y0 + y1) / 2 + 0.1 + 5e-3, (z0 + z1) / 2], [w - 0.28, 0.05, L4], 16777215, "hood", "paint", [-Math.atan2(y1 - y0, z1 - z0), 0, 0]));
        S3.hood = [0, (y0 + y1) / 2 + 0.2, (z0 + z1) / 2];
      }
    }
    if (body && spec.door !== false && spec.cabin) {
      const dz = spec.door || [Math.min(...spec.cabin.map((p) => p[0])) + 0.1, Math.max(...spec.cabin.map((p) => p[0])) - 0.3];
      const zc = (dz[0] + dz[1]) / 2, top = sideTop(zc) + 0.05, h2 = top - sill;
      for (const s of [-1, 1]) parts.push(boxPart(THREE2, [s * (w / 2 + 5e-3), sill + h2 / 2, zc], [0.05, h2, dz[1] - dz[0]], 16777215, "door_" + (s < 0 ? "l" : "r"), "paint"));
    }
    if (spec.bumper !== false) {
      const bh = 0.22, by = sill + bh / 2 - 0.06, bw = (spec.boxed ? w : w) * 0.96;
      parts.push(boxPart(THREE2, [0, by, zf - 0.06], [bw, bh, 0.16], TRIM5, "bumper_f", "fixed"), boxPart(THREE2, [0, by, zb + 0.06], [bw, bh, 0.16], TRIM5, "bumper_r", "fixed"));
    }
    if (spec.mirrors !== false && body && spec.cabin) {
      const zm = Math.min(...spec.cabin.map((p) => p[0])) + 0.2, ym = sideTop(zm) + 0.2;
      for (const s of [-1, 1]) parts.push(boxPart(THREE2, [s * (w / 2 + 0.1), ym, zm], [0.14, 0.11, 0.07], TRIM5, "mirror_" + (s < 0 ? "l" : "r"), "fixed"));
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
    const key2 = r.toFixed(2) + "|" + width.toFixed(2) + "|" + style;
    let g = m.get(key2);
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
    m.set(key2, g);
    return g;
  }
  function pieceGeometry(THREE2, piece) {
    const parts = [], add = (x, y, z, w, h2, d, hex2) => parts.push(boxPart(THREE2, [x, y, z], [w, h2, d], hex2, "", "fixed"));
    piece.parts(add);
    const a = assemble(parts, THREE2), g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE2.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE2.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  var GLASS6, TRIM5, HEADC, TAILC, REVC, ALL, MODEL_IDS, cache4, wheelCache;
  var init_build = __esm({
    "common/vehicles/build.js"() {
      init_catalog2();
      init_catalog_voxel();
      init_catalog_glb();
      init_catalog_evo();
      init_geo();
      init_glb();
      GLASS6 = 989992;
      TRIM5 = 1382170;
      HEADC = 16773577;
      TAILC = 12852252;
      REVC = 3485740;
      ALL = { ...REGULAR, ...ORIGINALS, ...GLB_ONLY, ...EVOLUTION };
      MODEL_IDS = Object.keys(ALL);
      cache4 = /* @__PURE__ */ new WeakMap();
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
    const N2 = o.max, bill = !!o.billboard, g = o.gravity ?? 0, bounce = o.bounce ?? 0.3, drag = o.drag ?? 0, lick = !!o.lick, mats = o.mats || null;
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
      update(dt, ground3) {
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
          if (g > 0 && ground3) {
            const h2 = ground3(x[i], z[i]) + s0[i] * 0.45;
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
  function createFx(ctx3) {
    const known = instances.get(ctx3);
    if (known) return known;
    const THREE2 = ctx3.THREE;
    const tc = new THREE2.Color();
    const lin2 = (hex2, out) => {
      tc.set(hex2).convertSRGBToLinear();
      out[0] = tc.r;
      out[1] = tc.g;
      out[2] = tc.b;
      return out;
    };
    const tmp = [0, 0, 0], tmp2 = [0, 0, 0], rnd2 = Math.random;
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
        const style = opts && opts.style || "normal", pw = Math.max(0.6, power), k = tier2();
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
            lin2(dark ? BLACK3 : CUBE_FIRE[i % 3], tmp);
            const a = rnd2() * 6.283, sp = 3 + rnd2() * 11 * Math.sqrt(pw);
            cubes.spawn(px + (rnd2() - 0.5), py + (rnd2() - 0.3), pz + (rnd2() - 0.5), Math.cos(a) * sp, 4 + rnd2() * 12, Math.sin(a) * sp, 0.25 + rnd2() * 0.5, (dark ? 1.6 : 0.9) + rnd2() * 0.7, tmp[0], tmp[1], tmp[2]);
          }
        } else {
          const n = Math.ceil(30 * pw * k);
          for (let i = 0; i < n; i++) {
            lin2(i % 5 === 4 ? BLACK3 : FIRE[i % 4], tmp);
            const a = rnd2() * 6.283, sp = 3 + rnd2() * 12 * Math.sqrt(pw);
            shards.spawn(px + (rnd2() - 0.5), py + rnd2() - 0.3, pz + (rnd2() - 0.5), Math.cos(a) * sp, 3 + rnd2() * 12, Math.sin(a) * sp, 0.16 + rnd2() * 0.4, 0.8 + rnd2() * 0.7, tmp[0], tmp[1], tmp[2]);
          }
        }
        fx2.sparks(p, null, Math.ceil(12 * pw));
        fx2.scorch(px, pz, 2.4 * Math.min(pw, 1.8));
      },
      /** Étincelles vives ; normal = direction d'éjection privilégiée (optionnelle). */
      sparks(p, normal, n = 8) {
        n = Math.ceil(n * tier2());
        for (let i = 0; i < n; i++) {
          lin2(i & 1 ? 16773800 : 16757575, tmp);
          const sp = 2 + rnd2() * 8, a = rnd2() * 6.283, nx = normal ? normal.x * sp : 0, nz = normal ? normal.z * sp : 0;
          cubes.spawn(p.x, p.y, p.z, nx + Math.cos(a) * 3, 1 + rnd2() * 5, nz + Math.sin(a) * 3, 0.05 + rnd2() * 0.06, 0.25 + rnd2() * 0.3, tmp[0], tmp[1], tmp[2]);
        }
      },
      /** Débris : palette = couleurs d'écran (hex). opts.style 'cubes' (défaut) ou 'shards' ; opts.speed ; opts.size. */
      debris(p, palette, n = 12, opts) {
        const pal = palette && palette.length ? palette : [10132122], style = opts && opts.style || "cubes", sp0 = opts && opts.speed || 7, sz = opts && opts.size || 1;
        n = Math.ceil(n * tier2());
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
  var instances, CUBE_FIRE, FIRE, BLACK3, SLOTS;
  var init_fx = __esm({
    "common/fx/index.js"() {
      init_core();
      init_particles();
      instances = /* @__PURE__ */ new WeakMap();
      CUBE_FIRE = [16437836, 16751140, 14829082];
      FIRE = [16765514, 16747038, 14829082, 16773800];
      BLACK3 = 1710102;
      SLOTS = 8;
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
      paint(hex2, burn = 0) {
        const key2 = hex2 + ":" + burn;
        let p = paints.get(key2);
        if (p) return p;
        const col = burn === 0 ? hex2 : burn === 1 ? mix2(hex2, 3814706, 0.55) : 1907482;
        p = style === "voxel" ? new THREE2.MeshLambertMaterial({ color: color(col), vertexColors: true }) : new THREE2.MeshPhongMaterial({ color: color(col), vertexColors: true, specular: new THREE2.Color(burn ? 328965 : 2763306), shininess: burn ? 6 : 55 });
        paints.set(key2, p);
        return p;
      },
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
    const base = PRESETS[name] || PRESETS.arcade, h2 = handling || {}, eng = stats ? stats.engine : 3;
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
    const s = v.state, P4 = v.P, W2 = v.world, d = v.dims, dead = v.destroyed, tank = v.spec.kind === "tank";
    const thrIn = dead ? 0 : clamp5(c.throttle || 0, -1, 1), brk0 = dead ? 0.35 : clamp5(c.brake || 0, 0, 1), st = dead ? 0 : clamp5(c.steer || 0, -1, 1);
    const grounded = s.onGround && !s.flying;
    const hb = !dead && !!c.handbrake && grounded && !tank;
    const brk = s.onGround && !s.flying || dead ? brk0 : 0;
    s.steer += (st - s.steer) * Math.min(1, dt * 7);
    if (!dead && c.fly !== void 0 && P4.fly) s.flying = !!c.fly;
    if (!P4.fly) s.flying = false;
    s.dashing = !dead && P4.dash && !!c.dash;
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
    const base = SURF[s.surface] || SURF.road, K2 = P4.terrain ?? 1, steep = clamp5(Math.hypot(v.gx || 0, v.gz || 0) * 0.9, 0, 0.55) * K2;
    const surf = [mixTo(base[0], K2) * (1 - steep * 0.6), mixTo(base[1], K2) * (1 - steep), mixTo(base[2], K2), 1 + (base[3] - 1) * K2];
    s.grip = surf[0];
    const road = s.surface === "road", air = !s.onGround || s.flying;
    const fx2 = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    let rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let vf = s.vx * fx2 + s.vz * fz, vl = s.vx * rx + s.vz * rz;
    const perf = v.perfK;
    if (s.nitroLock && s.nitro >= 25) s.nitroLock = false;
    const wantNit = !dead && !!c.nitro && P4.nitro && !s.nitroLock && s.nitro > 0 && s.surface !== "water" && thrIn >= 0;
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
      const fall = P4.inertia ? 1 / (1 + Math.abs(vf) / P4.steerFalloff) : 1 / (1 + Math.abs(vf) / (s.dashing ? 160 : P4.steerFalloff));
      target = -s.steer * P4.steerRate * P4.kSteer * sf * fall * (drift ? P4.driftYaw : 1) * (0.55 + 0.45 * surf[0]) / (P4.inertia ? Math.sqrt(P4.mass) : 1);
    }
    target += v.pull * clamp5(vf / 20, -1, 1);
    s.yawVel += (target - s.yawVel) * Math.min(1, dt / P4.yawTau);
    s.yaw += s.yawVel * dt * (air ? 0.25 : 1);
    const fx22 = -Math.sin(s.yaw), fz2 = -Math.cos(s.yaw);
    rx = Math.cos(s.yaw);
    rz = -Math.sin(s.yaw);
    vf = s.vx * fx22 + s.vz * fz2;
    vl = s.vx * rx + s.vz * rz;
    let maxV = (road ? P4.maxRoad : Math.min(P4.maxRoad, Math.max(P4.maxOff, P4.maxRoad * 0.8)) * surf[2]) * P4.kSpeed * perf * (wantNit ? P4.nitroMax : 1);
    let acc = (wantNit ? P4.nitroAccel : P4.accel) * P4.kAccel * perf * (0.3 + 0.7 * surf[1]) / (P4.inertia ? Math.sqrt(P4.mass) : 1);
    if (s.flying) {
      maxV = wantNit ? 260 : 120;
      acc = wantNit ? 90 : 50;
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
    if (thr > 0) vf += acc * Math.pow(Math.max(0, 1 - vf / maxV), P4.accelTaper || 1) * dt;
    else if (thr < 0) {
      if (vf > 0.5) vf -= P4.brake * (0.35 + 0.65 * surf[1]) * dt;
      else vf = Math.max(-P4.revMax, vf - 24 * Math.max(0.15, 1 + vf / P4.revMax) * dt * perf);
    }
    if (brk > 0) {
      vf -= Math.sign(vf) * Math.min(Math.abs(vf), P4.brake * (0.35 + 0.65 * surf[1]) * brk * dt);
      s.braking = s.braking || brk > 0.2 && vf > 0.5;
    }
    vf -= vf * (air ? 0.03 : P4.drag * surf[3]) * dt;
    if (thr === 0 && !brk) {
      const roll = (air ? 0.3 : 1.2 * surf[3]) * dt;
      vf = Math.abs(vf) < roll ? 0 : vf - Math.sign(vf) * roll;
    }
    if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (drift ? 5 : 18) * dt);
    let grip = hb ? P4.latDrift * (0.5 + 0.5 * surf[0]) : air ? 1.5 : (road ? P4.latRoad : Math.min(P4.latRoad, P4.latOff + (P4.latRoad - P4.latOff) * 0.35)) * surf[0];
    grip *= P4.kGrip * (tank ? 1.8 : 1);
    if (P4.speedGripLoss && !hb) grip *= 1 - P4.speedGripLoss * clamp5(Math.abs(vf) / 55, 0, 1);
    vl *= Math.exp(-grip * dt);
    s.vx = fx22 * vf + rx * vl;
    s.vz = fz2 * vf + rz * vl;
    if (s.onGround && !s.flying) {
      s.vx -= (v.gx || 0) * P4.slope * dt;
      s.vz -= (v.gz || 0) * P4.slope * dt;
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
  function vertical(v, dt, c, fx2, fz, rx, rz, vf) {
    const s = v.state, P4 = v.P, W2 = v.world, d = v.dims, G5 = W2 && W2.groundAt ? W2.groundAt : null;
    const hw = d.track * 0.95, hl = d.wheelBase / 2;
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    let hFL = 0, hFR = 0, hRL = 0, hRR = 0;
    if (G5) {
      const gx = (lx, lz) => G5(s.x + rx * lx + sn * lz, s.z + rz * lx + cs * lz);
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
      if (G5) for (let k2 = 25; k2 <= 200; k2 += 25) top = Math.max(top, G5(s.x + fx2 * k2, s.z + fz * k2));
      const want = Math.max(top - gh, 0) + 1.8, na = s.y - gh + (want - (s.y - gh)) * Math.min(1, dt * 6);
      s.vy = (gh + na - s.y) / dt;
      s.y = gh + na;
      s.onGround = false;
    } else if (s.onGround) {
      const vyG = clamp5((gh - s.y) / dt, -40, 40);
      const yBall = s.y + s.vy * dt - 0.5 * P4.gravity * dt * dt;
      if (c.jump && P4.jumpV > 0 && !v.destroyed) {
        s.vy = P4.jumpV;
        s.onGround = false;
        s.y += s.vy * dt;
      } else if (s.vy > 2 && yBall > gh + 0.08) {
        s.onGround = false;
        s.y = yBall;
        s.vy -= P4.gravity * dt;
      } else {
        s.y = gh;
        s.vy = s.vy * 0.3 + vyG * 0.7;
      }
    } else {
      s.vy -= P4.gravity * dt;
      s.y += s.vy * dt;
      if (s.y <= gh) {
        s.landed = Math.max(0, -s.vy);
        s.y = gh;
        s.vy = 0;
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
    const s = v.state, P4 = v.P, W2 = v.world, dead = v.destroyed, G5 = W2 && W2.groundAt;
    const thr = dead ? 0 : clamp5(c.throttle || 0, -1, 1), st = dead ? 0 : clamp5(c.steer || 0, -1, 1);
    const lift = dead ? -1 : c.lift !== void 0 ? c.lift : (c.nitro ? 1 : 0) - (c.handbrake ? 1 : 0);
    s.steer += (st - s.steer) * Math.min(1, dt * 5);
    s.yawVel += (-s.steer * 1.6 - s.yawVel) * Math.min(1, dt * 4);
    s.yaw += s.yawVel * dt;
    const fx2 = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let vf = s.vx * fx2 + s.vz * fz, vl = s.vx * rx + s.vz * rz;
    s.braking = thr < 0 && vf > 0.5;
    s.reversing = thr < 0 && vf < -0.5;
    const maxV = 52 * P4.kSpeed * v.perfK;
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
    const gh = G5 ? G5(s.x, s.z) : 0, want = gh + (dead ? 0 : s.targetAlt);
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
  var clamp5, PRESETS, SURF, ALIAS, mixTo, tmpHit;
  var init_physics = __esm({
    "common/vehicles/physics.js"() {
      clamp5 = (v, a, b) => v < a ? a : v > b ? b : v;
      PRESETS = {
        // durability : { hp : multiplicateur de points de vie, dmg : multiplicateur des pertes } ; terrain : force de l'effet du sol (0 = aucun, 1 = plein)
        arcade: { maxRoad: 62, maxOff: 46, accel: 30, nitroAccel: 70, nitroMax: 1.45, revMax: 16, brake: 55, steerRate: 2.5, steerFalloff: 42, yawTau: 0.07, latRoad: 9, latOff: 5, latDrift: 1.1, drag: 0.035, driftYaw: 2.1, restitution: 0.25, jumpV: 9, gravity: 30, nitro: true, slope: 4.4, hpMul: 1.8, dmgMul: 0.6, terrain: 0.6, airSpin: true, airPitch: 4.8, airRoll: 5.6, airYaw: 2.6 },
        realistic: { maxRoad: 76, maxOff: 44, accel: 11, accelTaper: 0.8, nitroAccel: 11, nitroMax: 1, revMax: 11, brake: 17, steerRate: 1.8, steerFalloff: 32, yawTau: 0.18, latRoad: 6.8, latOff: 3.4, latDrift: 0.9, drag: 0.028, driftYaw: 1.5, restitution: 0.12, jumpV: 0, gravity: 24, nitro: false, slope: 6, speedGripLoss: 0.35, inertia: true, hpMul: 2, dmgMul: 0.55, terrain: 1, airSpin: false },
        goofy: { maxRoad: 72, maxOff: 46, accel: 38, nitroAccel: 85, nitroMax: 1.5, revMax: 17, brake: 50, steerRate: 2.1, steerFalloff: 38, yawTau: 0.03, latRoad: 7.5, latOff: 3.5, latDrift: 0.8, drag: 0.04, driftYaw: 2.2, restitution: 0.4, jumpV: 11, gravity: 32, nitro: true, slope: 4.4, fly: true, dash: true, hpMul: 2.4, dmgMul: 0.5, terrain: 0.35, airSpin: true, airPitch: 5.4, airRoll: 6.6, airYaw: 3 }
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

  // common/vehicles/collisions.js
  function vehicleCollisions(ctx3) {
    let r = regs.get(ctx3);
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
      const vn2 = (sa.vx - sb.vx) * nx + (sa.vz - sb.vz) * nz;
      if (vn2 < 0) {
        const e = (a.P.restitution + b.P.restitution) / 2, j = -(1 + e) * vn2 / (ia + ib);
        sa.vx += j * ia * nx;
        sa.vz += j * ia * nz;
        sb.vx -= j * ib * nx;
        sb.vz -= j * ib * nz;
        const key2 = a.group.id < b.group.id ? a.group.id + ":" + b.group.id : b.group.id + ":" + a.group.id, t = cool.get(key2) || 0;
        if (-vn2 > 1.5 && t <= 0) {
          cool.set(key2, 0.2);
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
          const k = 1 - clamp6(d, 0, radius) / radius, imp = maxImpulse * k, nx = dx / (Math.hypot(dx, dz) || 1), nz = dz / (Math.hypot(dx, dz) || 1);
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
  var regs, clamp6;
  var init_collisions = __esm({
    "common/vehicles/collisions.js"() {
      regs = /* @__PURE__ */ new WeakMap();
      clamp6 = (v, a, b) => v < a ? a : v > b ? b : v;
    }
  });

  // common/vehicles/damage.js
  function installDamage(R3) {
    const { THREE: THREE2, ctx: ctx3, v, tpl: tpl2, fx: fx2 } = R3;
    const tmpP = new THREE2.Vector3(), tmpN = new THREE2.Vector3(), tmpQ = new THREE2.Quaternion(), tmpC = new THREE2.Vector3(), tmpB = new THREE2.Vector3();
    const sizeK = clamp7(Math.sqrt(tpl2.dims.length / 4.2), 0.7, 1.5), W2 = tpl2.dims.width;
    const center = new THREE2.Vector3(0, tpl2.dims.height * 0.45, (tpl2.dims.zFront + tpl2.dims.zBack) / 2);
    const partCenters = {};
    if (tpl2.glb) {
      for (const tag of DETACH) if (tpl2.anchors[tag]) partCenters[tag] = new THREE2.Vector3(...tpl2.anchors[tag]);
    }
    for (const tag of DETACH) {
      if (tpl2.glb) break;
      for (const [li, name] of R3.layerNames.entries()) {
        for (const r of tpl2.layers[name].regions.get(tag) || []) {
          const it = R3.deformer.items[li];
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
      R3.glassState = state;
      const L3 = tpl2.layers.fixed, it = R3.deformer.items[1], c = new THREE2.Color().set(state === "ok" && tpl2.glassHex !== void 0 ? tpl2.glassHex : GLASS_COL[state]).convertSRGBToLinear();
      for (const r of L3.regions.get("glass") || []) {
        const col = R3.meshes.fixed.geometry.attributes.color;
        for (let i = r.start; i < r.start + r.count; i++) {
          const t = i / 3 | 0, h2 = Math.sin(t * 12.9898 + 4.1414) * 43758.5453, f = state === "cracked" ? 0.55 + 0.9 * (h2 - Math.floor(h2)) : 1;
          col.setXYZ(i, Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f));
        }
        col.needsUpdate = true;
      }
    }
    function debrisParts(tag) {
      const d = tpl2.dims, W22 = d.width, paintHex = tpl2.paintable ? v.color : 13620184, B3 = (c, sz, hex2) => boxPart(THREE2, c, sz, hex2, "", "fixed");
      if (tag === "hood") return [B3([0, 0, 0], [W22 * 0.62, 0.05, 0.95], paintHex), B3([0, 0.04, 0], [W22 * 0.3, 0.03, 0.4], 2763825)];
      if (tag.startsWith("door")) return [B3([0, 0, 0], [0.06, 0.62, 1], paintHex), B3([0, 0.26, 0], [0.07, 0.24, 0.8], 989992)];
      if (tag.startsWith("bumper")) return [B3([0, 0, 0], [W22 * 0.8, 0.2, 0.18], 1382170), B3([0, 0.02, 0.05], [W22 * 0.7, 0.08, 0.1], 9278617)];
      return [B3([0, 0, 0], [0.16, 0.12, 0.08], 1382170)];
    }
    function detachGlb(tag, push, power) {
      if (v.parts[tag] === false || !tpl2.anchors[tag]) return false;
      const a2 = assemble(debrisParts(tag), THREE2), geo = new THREE2.BufferGeometry();
      geo.setAttribute("position", new THREE2.BufferAttribute(a2.pos, 3));
      geo.setAttribute("normal", new THREE2.BufferAttribute(a2.nor, 3));
      geo.setAttribute("color", new THREE2.BufferAttribute(a2.col, 3));
      geo.computeBoundingSphere();
      const g = new THREE2.Group(), m = new THREE2.Mesh(geo, R3.mats.fixed);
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
      R3.bits.push({ obj: g, geos: [geo], vel: new THREE2.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE2.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
      trimBits();
      v.parts[tag] = false;
      return true;
    }
    function detach(tag, push, power) {
      if (tpl2.glb) return detachGlb(tag, push, power);
      const parts = [];
      for (const [li, name] of R3.layerNames.entries()) {
        const meshes = R3.meshes[name], it = R3.deformer.items[li];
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
        const geo = new THREE2.BufferGeometry(), P4 = new Float32Array(r.count * 3), N2 = new Float32Array(r.count * 3);
        for (let i = 0; i < r.count; i++) {
          P4[i * 3] = it.pos[(r.start + i) * 3] - cx;
          P4[i * 3 + 1] = it.pos[(r.start + i) * 3 + 1] - cy;
          P4[i * 3 + 2] = it.pos[(r.start + i) * 3 + 2] - cz;
        }
        N2.set(it.nor.subarray(r.start * 3, (r.start + r.count) * 3));
        geo.setAttribute("position", new THREE2.BufferAttribute(P4, 3));
        geo.setAttribute("normal", new THREE2.BufferAttribute(N2, 3));
        geo.setAttribute("color", new THREE2.BufferAttribute(R3.meshes[name].geometry.attributes.color.array.slice(r.start * 3, (r.start + r.count) * 3), 3));
        geo.computeBoundingSphere();
        geos.push(geo);
        const m = new THREE2.Mesh(geo, R3.meshes[name].material);
        m.castShadow = name === "paint";
        g.add(m);
      }
      for (const { li, r } of parts) R3.deformer.kill(li, r.start, r.count, cx, cy, cz);
      v.group.updateMatrixWorld(true);
      g.position.copy(v.group.localToWorld(tmpC.set(cx, cy, cz)));
      g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
      ctx3.scene.add(g);
      tmpB.set(cx, cy, cz).sub(center).normalize().applyQuaternion(g.quaternion);
      const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
      R3.bits.push({ obj: g, geos, vel: new THREE2.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE2.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
      trimBits();
      v.parts[tag] = false;
      return true;
    }
    function trimBits() {
      while (R3.bits.length > 12) freeBit(R3.bits.shift());
    }
    function freeBit(b) {
      ctx3.scene.remove(b.obj);
      if (b.geos) for (const g of b.geos) g.dispose();
    }
    function loseWheel(i, push) {
      const w = R3.wheels[i];
      if (!w || w.lost) return false;
      w.lost = true;
      w.pivot.visible = false;
      v.wheelsLost++;
      {
        const sg = R3.sag;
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
      R3.bits.push({ obj: g, geos: null, vel: new THREE2.Vector3(s.vx * 0.9 + tmpB.x * (push || 3), 4 + Math.random() * 4, s.vz * 0.9 + tmpB.z * (push || 3)), spin: new THREE2.Vector3(side * 14, (Math.random() - 0.5) * 4, 0), age: 0, still: false });
      trimBits();
      return true;
    }
    function startFire(size) {
      if (R3.flame) {
        R3.flame.setSize(size);
        return;
      }
      R3.flame = fx2.flame(R3.hoodAnchor, null, size, { extent: R3.hoodExtent });
    }
    function setBurn(level) {
      if (R3.burn === level) return;
      R3.burn = level;
      R3.meshes.paint.material = R3.mats.paint(v.color, level);
      if (tpl2.glb) {
        const col = R3.meshes.fixed.geometry.attributes.color, src = tpl2.layers.fixed.col, k = level === 0 ? 1 : level === 1 ? 0.6 : 0.28, glass = tpl2.layers.fixed.regions.get("glass") || [];
        const isGlass = (i) => glass.some((r) => i >= r.start && i < r.start + r.count);
        for (let i = 0; i < src.length / 3; i++) if (!isGlass(i)) col.setXYZ(i, src[i * 3] * k, src[i * 3 + 1] * k, src[i * 3 + 2] * k);
        col.needsUpdate = true;
      }
    }
    function lampsOff() {
      R3.lampsForced = true;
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
      const depth = clamp7((0.03 + impulse * 7e-3) * sizeK, 0.04, R3.maxDepth), radius = clamp7((0.42 + impulse * 0.016) * sizeK, 0.45, 1.1);
      if (impulse < 4.5 && !info.force) {
      } else if (!v.destroyed || info.force) R3.deformer.push(tmpP.x, tmpP.y, tmpP.z, tmpN.x, tmpN.y, tmpN.z, radius, depth);
      v.dent = R3.deformer.total;
      const wp2 = v.group.localToWorld(tmpC.copy(tmpP));
      const crash = { vehicle: v, impulse, point: wp2.clone() };
      if (impulse >= 2.5 && R3.crashCd <= 0) {
        R3.crashCd = 0.12;
        fx2.sparks(wp2, { x: info.normal ? info.normal.x : 0, y: 0, z: info.normal ? info.normal.z : 0 }, Math.min(26, 4 + Math.floor(impulse * 0.8)));
        if (impulse > 10) fx2.debris(wp2, [v.color, 1382170, 10134944], Math.min(14, Math.floor(impulse * 0.5)), { style: v.style === "voxel" ? "cubes" : "shards", speed: 4 + impulse * 0.2, size: 0.8 });
        ctx3.events.emit("vehicle:crash", crash);
      }
      if (impulse > 8) for (const tag of DETACH) {
        const pc = partCenters[tag];
        if (!pc || v.parts[tag] === false) continue;
        if (pc.distanceTo(tmpP) < radius * 1.5 + 0.4 && Math.random() < clamp7((impulse - 7) * 0.05, 0, 0.7)) detach(tag, 2 + impulse * 0.15);
      }
      if (impulse > 9 && R3.glassState === "ok" && Math.random() < 0.7) setGlass("cracked");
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
          if (v.hp <= 0) v.explode(info.power);
        }
      }
    };
    function refreshHealth() {
      const ratio = v.hp / v.maxHp;
      v.perfK = (ratio >= 0.35 ? 1 : 0.72 + ratio / 0.35 * 0.28) * Math.pow(0.88, v.wheelsLost);
      if (v.destroyed) return;
      if (ratio < 0.4) startFire(0.7 + (0.4 - ratio) * 2.6);
      else if (R3.flame) {
        R3.flame.stop();
        R3.flame = null;
      }
    }
    R3.refreshHealth = refreshHealth;
    v.explode = function explode(power = 1) {
      if (v.destroyed) return;
      v.destroyed = true;
      v.hp = 0;
      v.perfK = 0.4;
      v.group.updateMatrixWorld(true);
      const wp2 = v.group.localToWorld(tmpC.copy(center)).clone();
      fx2.explosion(wp2, clamp7(power * (0.8 + tpl2.dims.length / 9), 0.8, 2.2), { style: v.style === "voxel" ? "cubes" : "normal" });
      fx2.debris(wp2, [v.color, 1382170, 10134944, 16437836], 18, { style: v.style === "voxel" ? "cubes" : "shards", speed: 9, size: 1.1 });
      for (const tag of ["hood", "door_l", "door_r", "mirror_l", "mirror_r"]) if (Math.random() < 0.85) detach(tag, 6, 1.4);
      if (Math.random() < 0.6) detach("bumper_f", 5);
      if (Math.random() < 0.5) detach("bumper_r", 5);
      const n = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) loseWheel(Math.random() * R3.wheels.length | 0, 5);
      R3.deformer.push(0, tpl2.dims.height * 0.7, tpl2.dims.zFront + 0.6, 0, -0.3, 1, 1.1, R3.maxDepth * 0.8);
      setGlass("burnt");
      setBurn(2);
      lampsOff();
      startFire(1.5);
      R3.wreckT = 0;
      v.state.vy = Math.max(v.state.vy, 4.5);
      v.state.onGround = false;
      v.state.vx *= 0.6;
      v.state.vz *= 0.6;
      v.state.flying = false;
      vehicleCollisions(ctx3).splash(wp2.x, wp2.y, wp2.z, 7 * clamp7(power, 0.8, 2), 24 * clamp7(power, 0.8, 2), v);
      ctx3.events.emit("vehicle:destroyed", { vehicle: v });
    };
    v.repair = function repair(amount = v.maxHp) {
      const before = v.hp;
      v.hp = Math.min(v.maxHp, v.hp + amount);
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
      for (const w of R3.wheels) {
        w.lost = false;
        w.pivot.visible = true;
      }
      Object.assign(R3.sag, { tp: 0, tr: 0, ty: 0 });
      v.wheelsLost = 0;
      v.pull = 0;
      v.destroyed = false;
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
          if (!tpl2.glb) for (const [li, name] of R3.layerNames.entries()) for (const r of tpl2.layers[name].regions.get(tag) || []) R3.deformer.revive(li, r.start, r.count);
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
      return { hp: v.hp, maxHp: v.maxHp, hp01: v.hp / v.maxHp, dent: v.dent, wheelsLost: v.wheelsLost, partsLost: DETACH.filter((t) => v.parts[t] === false), glass: R3.glassState, burning: !!R3.flame, burn: R3.burn, destroyed: v.destroyed };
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
    R3.sparkT = 0;
    R3.updateDamage = function(dt) {
      R3.crashCd -= dt;
      if (!v.destroyed && v.hp / v.maxHp < 0.3 && Math.abs(v.state.speed) > 6 && v.state.onGround) {
        R3.sparkT -= dt;
        if (R3.sparkT <= 0) {
          R3.sparkT = 0.25 + Math.random() * 0.35;
          v.group.updateMatrixWorld(true);
          const w = v.group.localToWorld(tmpC.set((Math.random() - 0.5) * W2 * 0.8, 0.15, tpl2.dims.zBack - 0.4));
          fx2.sparks(w, { x: -Math.sin(v.state.yaw) * -0.3, y: 0, z: -Math.cos(v.state.yaw) * -0.3 }, 5);
        }
      }
      const G5 = v.world && v.world.groundAt ? v.world.groundAt : fx2.ground;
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
        const g = G5(b.obj.position.x, b.obj.position.z) + 0.12;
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
          } else R3.flame.setSize(1.5 * (1 - R3.wreckT / 18));
        } else if (v.hp / v.maxHp < 0.4) {
          R3.burnT += dt;
          setBurn(R3.burnT > 25 ? 2 : R3.burnT > 8 ? 1 : R3.burn);
        }
      }
    };
    v.dispose = function dispose() {
      if (R3.disposed) return;
      R3.disposed = true;
      vehicleCollisions(ctx3).remove(v);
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
  function toGeo(THREE2, parts) {
    const a = assemble(parts, THREE2), g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.BufferAttribute(a.pos, 3));
    g.setAttribute("normal", new THREE2.BufferAttribute(a.nor, 3));
    g.setAttribute("color", new THREE2.BufferAttribute(a.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  function buildInterior(THREE2, tpl2, style) {
    const I = tpl2.interior, w = tpl2.spec.w, [ex, ey, ez] = I.eye, B3 = (c, s, hex2, rot) => boxPart(THREE2, c, s, hex2, "", "fixed", rot);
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
    let mirrorPos;
    if (I.hasCabin) {
      const x = cabW / 2 - 0.045, dy = I.top - I.belt, dz = I.roofZ0 - I.zmin, L3 = Math.hypot(dy, dz), ang = -Math.atan2(dy, dz);
      if (!GLB) for (const s of [-1, 1]) parts.push(B3([s * x, (I.belt + I.top) / 2, (I.zmin + I.roofZ0) / 2], [0.07, 0.07, L3], PILLAR, [ang, 0, 0]));
      if (!GLB) parts.push(B3([0, I.top - 0.06, I.roofZ0 - 0.03], [cabW - 0.02, 0.17, 0.2], PILLAR));
      parts.push(B3([0, I.top - 0.102, (I.roofZ0 - 0.12 + I.zmax - 0.1) / 2], [cabW - 0.04, 0.024, I.zmax - I.roofZ0 - 0.1 + 0.12], SEAT2));
      mirrorPos = [0, I.top - 0.2, I.roofZ0 + 0.16];
    } else mirrorPos = [0, ey + 0.3, ez - 0.7];
    parts.push(B3([mirrorPos[0], mirrorPos[1] + 0.085, mirrorPos[2] - 0.02], [0.03, 0.12, 0.03], MIRROR), B3(mirrorPos, [0.3, 0.085, 0.04], MIRROR), B3([mirrorPos[0], mirrorPos[1], mirrorPos[2] + 0.022], [0.27, 0.06, 8e-3], MIRRORFACE));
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
    const R3 = { ctx: ctx3, THREE: THREE2, tpl: tpl2, fx: fx2, mats, style, layerNames: ["paint", "fixed", "lamp"], meshes: {}, wheels: [], pieces: [], pieceGeos: [], bits: [], burn: 0, burnT: 0, crashCd: 0, glassState: "ok", lampCol: {}, lampsForced: false, flame: null, disposed: false, now: 0, turret: 0, interior: null };
    const group = new THREE2.Group();
    group.name = "vehicle:" + model;
    group.rotation.order = "YXZ";
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const name of R3.layerNames) {
      const L3 = tpl2.layers[name], g = new THREE2.BufferGeometry();
      g.setAttribute("position", new THREE2.BufferAttribute(L3.pos.slice(), 3));
      g.setAttribute("normal", new THREE2.BufferAttribute(L3.nor.slice(), 3));
      g.setAttribute("color", new THREE2.BufferAttribute(name === "paint" ? new Float32Array(L3.count * 3).fill(1) : L3.col.slice(), 3));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 0.6;
      const m = new THREE2.Mesh(g, name === "paint" ? mats.paint(hex2, 0) : mats[name]);
      m.castShadow = name === "paint";
      group.add(m);
      R3.meshes[name] = m;
      for (let i = 0; i < L3.pos.length; i += 3) for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], L3.pos[i + k]);
        hi[k] = Math.max(hi[k], L3.pos[i + k]);
      }
    }
    R3.maxDepth = clamp8(tpl2.dims.width * 0.12, 0.1, 0.24);
    R3.deformer = createDeformer(R3.layerNames.map((n) => R3.meshes[n]), { scuff: tpl2.glb && !tpl2.paintable ? [0, 1] : [0], glass: tpl2.layers.fixed.regions.get("glass") || [], maxDepth: R3.maxDepth, lo: lo.map((x) => x - 0.03), hi: hi.map((x) => x + 0.03) });
    const ww = rs.wheelW ?? (style === "voxel" ? 0.34 : 0.3);
    tpl2.wheels.forEach(([x, z, front, r], wi) => {
      const pivot = new THREE2.Group();
      pivot.position.set(x, tpl2.wheelY ? tpl2.wheelY[wi] : r, z);
      const mesh = new THREE2.Mesh(tpl2.wheelGeos ? tpl2.wheelGeos[wi] : wheelGeometry(THREE2, r, ww, style), mats.wheel);
      pivot.add(mesh);
      group.add(pivot);
      R3.wheels.push({ x, z, r, front: !!front, pivot, mesh, lost: false });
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
        R3.pieceGeos.push(dg);
      }
      R3.pieces.push({ name: p.name, spin: p.spin, pivot, disc });
      R3.pieceGeos.push(g);
    }
    R3.hoodAnchor = new THREE2.Group();
    R3.hoodAnchor.position.set(...tpl2.hoodAnchor);
    group.add(R3.hoodAnchor);
    R3.hoodExtent = tpl2.hoodExtent;
    const lampMesh = R3.meshes.lamp, lampRegions = tpl2.layers.lamp.regions, cc = new THREE2.Color();
    function setLamp(tag, h2) {
      if (R3.lampCol[tag] === h2) return;
      R3.lampCol[tag] = h2;
      const col = lampMesh.geometry.attributes.color;
      cc.set(h2).convertSRGBToLinear();
      for (const r of lampRegions.get(tag) || []) for (let i = r.start; i < r.start + r.count; i++) col.setXYZ(i, cc.r, cc.g, cc.b);
      col.needsUpdate = true;
    }
    const halo = (h2, size, x, y, z) => {
      let m = mats.halo.get(h2);
      if (!m) mats.halo.set(h2, m = new THREE2.SpriteMaterial({ map: fx2.halo, color: color(h2), blending: THREE2.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      const sp = new THREE2.Sprite(m);
      sp.scale.set(size, size, 1);
      sp.position.set(x, y, z);
      sp.visible = false;
      group.add(sp);
      return sp;
    };
    const Lp = tpl2.lamps, wantHalos = !!spec.halos, top = tpl2.dims.height;
    R3.halos = { head: [], tail: [], rev: [], sirenA: null, sirenB: null };
    if (wantHalos) for (const s of rs.bike ? [0] : [-1, 1]) {
      R3.halos.head.push(halo(16773824, 1.5, s * Lp.lx, Lp.ly, Lp.hz - 0.12));
      R3.halos.tail.push(halo(16722458, 0.9, s * Lp.lx, Lp.ly + 0.02, Lp.tz + 0.1));
      R3.halos.rev.push(halo(16777215, 0.7, s * Lp.lx * 0.7, Lp.ly - 0.2, Lp.tz + 0.1));
    }
    if (rs.siren || spec.siren) {
      const zc = tpl2.interior.roofZ0 !== void 0 ? (tpl2.interior.roofZ0 + tpl2.interior.roofZ1) / 2 : (tpl2.dims.zFront + tpl2.dims.zBack) / 2;
      R3.halos.sirenA = halo(16724016, 1.8, -0.3, top + 0.12, zc);
      R3.halos.sirenB = halo(3824383, 1.8, 0.3, top + 0.12, zc);
    }
    const P4 = resolvePreset(spec.physics || "arcade", rs.handling, stats);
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
      P: P4,
      dims: tpl2.dims,
      wheelsInfo: R3.wheels,
      state: initState({}),
      world: spec.world || null,
      maxHp: spec.hp ?? Math.round((20 + 40 * stats.life) * (P4.hpMul || 1) * (spec.durability ?? 1)),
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
      mass: P4.mass,
      contactDamage: 1,
      source: tpl2.glb ? "glb" : "code",
      paintable: tpl2.glb ? tpl2.paintable : true
    };
    v.hp = v.maxHp;
    R3.v = v;
    installDamage(R3);
    R3.refreshHealth();
    v.ram = (other, point, normal, relSpeed) => {
      const tot = v.mass + other.mass, a = relSpeed * 2 * other.mass / tot * (other.contactDamage || 1), b = relSpeed * 2 * v.mass / tot * (v.contactDamage || 1);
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
    v.setColor = (h2) => {
      v.color = h2;
      R3.meshes.paint.material = mats.paint(h2, R3.burn);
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
        R3.interior = buildInterior(THREE2, tpl2, style);
        group.add(R3.interior.group);
      }
      return R3.interior;
    } });
    v.setView = (view) => {
      const inside = view === "interior";
      v.view = inside ? "interior" : "exterior";
      v.interior.group.visible = inside;
      fx2.setInteriorView(inside);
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
    const aq = new THREE2.Quaternion(), dq = new THREE2.Quaternion(), eul = new THREE2.Euler(0, 0, 0, "YXZ"), de = new THREE2.Euler(0, 0, 0, "XYZ");
    const wrap2 = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    R3.air = null;
    R3.sag = { p: 0, r: 0, y: 0, tp: 0, tr: 0, ty: 0 };
    function airAttitude(dt, c) {
      const s = v.state, P5 = v.P;
      if (!R3.air) {
        R3.air = { w: { x: 0, y: 0, z: 0 }, ap: 0, ar: 0, ay: 0 };
        aq.setFromEuler(eul.set(s.pitch, s.yaw, s.roll, "YXZ"));
      }
      const stunt2 = s.airTime > 0.22 && !v.destroyed, a = R3.air;
      const pin = stunt2 ? c.pitch !== void 0 ? c.pitch : -(c.throttle || 0) : 0, rin = stunt2 ? c.roll !== void 0 ? c.roll : c.steer || 0 : 0, yin = stunt2 ? c.yaw || 0 : 0;
      const k = Math.min(1, dt * (pin || rin || yin ? 6 : 2.2));
      a.w.x += (pin * P5.airPitch - a.w.x) * k;
      a.w.z += (-rin * P5.airRoll - a.w.z) * k;
      a.w.y += (-yin * P5.airYaw - a.w.y) * k;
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
      const pitch = wrap2(eul.x), roll = wrap2(eul.z), upright = Math.cos(pitch) * Math.cos(roll);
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
      if ((flips || rolls || spins || !ok) && s.airTime > 0.5 && ctx3.events) ctx3.events.emit("vehicle:stunt", info);
    }
    let pvx = 0, pvz = 0;
    const tp = new THREE2.Vector3();
    let markDist = 0;
    v.step = function step2(dt, controls) {
      if (R3.disposed) return v.state;
      const c = controls || {}, s = v.state;
      R3.now += dt;
      pvx = s.vx;
      pvz = s.vz;
      const hit = v.kind === "heli" ? stepHeli(v, dt, c) : stepGround(v, dt, c);
      const hitCopy = hit ? { ...hit } : null;
      const inAir = !s.onGround && !s.flying && v.kind !== "heli" && P4.airSpin && !v.destroyed && !s.dashing;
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
      if (s.landed > 8 && v.kind !== "heli") v.damage({ point: { x: s.x, y: s.y + 0.2, z: s.z }, normal: { x: 0, y: 1, z: 0 }, impulse: 2 + (s.landed - 8) * 0.8 });
      if (v.kind === "heli" && v.destroyed && s.landed > 4) {
      }
      const cam = ctx3.camera, far = cam ? tp.copy(cam.position).sub(group.position).lengthSq() > 4900 : false;
      for (const w of R3.wheels) {
        if (w.lost) continue;
        w.pivot.visible = !far;
        if (!far) {
          w.mesh.rotation.x = s.wheelAng * ((rs.wheelR || 0.34) / w.r);
          if (w.front && v.kind !== "tank") w.pivot.rotation.y = -s.steer * 0.5;
        }
      }
      R3.meshes.paint.castShadow = cam ? tp.copy(cam.position).sub(group.position).lengthSq() < 15600 : true;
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
      updateLamps();
      if (s.onGround && !s.flying && !v.destroyed && v.kind !== "heli" && (s.slip > 4.5 || s.drifting || s.braking && Math.abs(s.speed) > 9)) {
        markDist += Math.abs(s.speed) * dt;
        if (markDist > 0.55) {
          markDist = 0;
          const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
          for (const w of R3.wheels) if (!w.front && !w.lost) fx2.tireMark(s.x + cs * w.x + sn * w.z, s.y, s.z - sn * w.x + cs * w.z, s.yaw, 0.24, 0.75);
          if (!R3.wheels.length && tpl2.rearMarks) for (const [mx, mz] of tpl2.rearMarks) fx2.tireMark(s.x + cs * mx + sn * mz, s.y, s.z - sn * mx + cs * mz, s.yaw, 0.24, 0.75);
        }
      }
      if (R3.deformer.process(2)) v.dent = R3.deformer.total;
      R3.updateDamage(dt);
      if (R3.interior && R3.interior.group.visible) {
        const axw = (s.vx - pvx) / dt, azw = (s.vz - pvz) / dt, fx_ = -Math.sin(s.yaw), fz_ = -Math.cos(s.yaw);
        R3.interior.update(dt, axw * Math.cos(s.yaw) + azw * -Math.sin(s.yaw), axw * fx_ + azw * fz_, s.steer);
      }
      fx2.autoUpdate(dt);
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
    function setHalos(head2, tail, rev, ph) {
      const inside = v.view === "interior";
      for (const sp of R3.halos.head) sp.visible = head2 && !inside;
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
    if (spec.parent !== false && ctx3.scene) ctx3.scene.add(group);
    if (spec.parent !== false && spec.collide !== false) vehicleCollisions(ctx3).add(v);
    v._R = R3;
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
      init_glb();
      clamp8 = (v, a, b) => v < a ? a : v > b ? b : v;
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
      init_catalog2();
      init_catalog_voxel();
      init_build();
      init_glb();
      init_catalog_evo();
      init_vehicle();
      init_traffic();
      init_interior();
      init_collisions();
      init_glb();
      init_physics();
      init_manifest2();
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
      const G5 = groundFn();
      return G5 ? s.y - G5(s.x, s.z) < 0.15 : true;
    }
    function heightAbove(s) {
      if (typeof s.alt === "number") return Math.max(0, s.alt);
      const G5 = groundFn();
      return G5 ? Math.max(0, s.y - G5(s.x, s.z)) : 0;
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
      const L3 = cfg.landing, lean = Math.abs(Math.asin(clamp9(ax.rightY, -1, 1))) * DEG;
      const sp = Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0);
      const ok = lean >= L3.twoWheelsMin && lean <= L3.twoWheelsMax && ax.upY > 0.1 && sp >= L3.twoWheelsMinSpeed;
      if (ok && tw.armed) {
        tw.t += dt;
        if (tw.t >= L3.twoWheelsHold) {
          tw.armed = false;
          const points = cfg.tricks.points.twoWheels, money2 = Math.round(trickReward(cfg, points, 1) * scale());
          stats.tricks++;
          stats.trickPoints += points;
          emit("trick", { type: "twoWheels", name: LABELS.twoWheels, label: LABELS.twoWheels, count: 1, degrees: Math.round(lean), dir: ax.rightY > 0 ? "right" : "left", points, total: points, combo: 1, pending: false, landing: clock - lastLand < 1.5, money: money2 });
          pay(money2, "trick", { type: "twoWheels" });
        }
      } else if (!ok) {
        tw.t = 0;
        if (lean < L3.twoWheelsRearm) tw.armed = true;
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
      const J = cfg.jump, L3 = cfg.landing;
      const distance = Math.hypot(s.x - a.x0, s.z - a.z0), impact = Math.max(0, -a.lastVy);
      const tilt = Math.acos(clamp9(ax.upY, -1, 1)) * DEG, bail = tilt > L3.bailTilt;
      const counted = distance >= J.minDistance && a.t >= J.minAirTime;
      if (cfg.tricks.enabled && !bail && counted && tilt <= L3.perfectTilt && impact <= L3.perfectImpact) {
        air = a;
        addTrick("perfectLanding", 1, null, cfg.tricks.points.perfectLanding, false);
        air = null;
      }
      const list2 = Object.keys(a.tricks).map((k) => ({ type: k, name: a.tricks[k].name, label: a.tricks[k].label, count: a.tricks[k].count, degrees: a.tricks[k].degrees, dir: a.tricks[k].dir, points: a.tricks[k].points }));
      const rawPoints = list2.reduce((n, t) => n + t.points, 0);
      const combo = ROTATION_TRICKS.filter((k) => a.tricks[k]).length, comboMult = comboMultiplier(cfg, combo);
      const trickPoints = Math.round(rawPoints * (bail ? L3.bailKeep : 1));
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
      init_config2();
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
    const cfg = resolveConfig(opts.config), A = cfg.air, L3 = cfg.landing;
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
        const T4 = controls.trick;
        if (T4) {
          pitch = clamp10(T4.pitch || 0, -1, 1);
          roll = clamp10(T4.roll || 0, -1, 1);
          yaw = clamp10(T4.yaw || 0, -1, 1);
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
        hold = tiltDeg > L3.bailTilt ? A.bailHold : lean >= L3.twoWheelsMin && lean <= L3.twoWheelsMax && ax.upY > 0.1 ? A.holdTwoWheels : 0;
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
      init_config2();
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
    const main = el("div", "rw-stunt__main");
    main.append(tags, distBox, est, gain, split, combo);
    const feed = el("ul", "rw-stunt__feed");
    root2.append(main, feed);
    parent.appendChild(root2);
    let state = "idle", until = 0, clock = 0, jumpId = 0, best = 0, visible = true, lastDist = "", tierKey = "", noteKey = "", pops = 0;
    let countT0 = -1, countTarget = 0, comboKey = "", comboFlip = false;
    const items = [];
    const byKey = /* @__PURE__ */ new Map();
    function show(s) {
      if (state === s) return;
      state = s;
      root2.dataset.state = s;
      root2.hidden = !visible || s === "idle";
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
      const key2 = e.type === "twoWheels" ? "tw" + ++pops : e.type + ":" + jumpId;
      let it = byKey.get(key2);
      if (!it) {
        const li = el("li", "rw-stunt__trick"), ic = el("span", "rw-stunt__ic"), b = el("b"), p = el("i");
        ic.innerHTML = icon(ICONS[e.type] || "star");
        li.append(ic, b, p);
        feed.appendChild(li);
        it = { key: key2, li, label: b, pts: p, expire: 0, flip: false };
        byKey.set(key2, it);
        items.push(it);
        while (items.length > 4) dropItem(0);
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
          for (const it of items) it.li.classList.add("is-lost");
        } else if (e.record.distance && best > 0) setNote("legendary", "Record");
        else if (e.perfect) setNote("good", "Parfait");
        else setNote(null);
        if (e.counted) best = Math.max(best, e.distance);
        until = clock + H.holdTime;
        for (const it of items) it.expire = clock + H.trickTime;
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
        }
      } else if (countT0 >= 0) {
        const p = Math.min(1, (clock - countT0) / H.countTime);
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
      if (host.world) host.world.setThin(n <= 3 ? 0.6 : 1);
    }
  }
  function applyCamMode() {
    const inside = GS.camMode === 0 && !GS.onFoot;
    GS.setView(inside);
  }
  function setMode(m) {
    if (m !== 0 && (GS.CITY.locksMode() || GS.onFoot || GS.gameOver)) return;
    const nf = m === 1, nd = m === 2;
    if (nf === GS.flying && nd === GS.dashing) return;
    GS.flying = nf;
    GS.dashing = nd;
    P3.vy = 0;
    if (GS.flying) P3.ay = surfaceAt(P3.x, P3.z) + P3.alt + 3;
    setR(GS.viewR());
  }
  function showHint(html, ms) {
    const hud = host.ctx.ui.hud;
    hud.set("hint", plainHint(html));
    clearTimeout(hintT);
    hintT = setTimeout(() => hud.set("hint", null), ms || 2600);
  }
  function setPanels(mode) {
    GS.panelMode = mode;
    const left = mode === 0 || mode === 1, shop = mode === 0 || mode === 2;
    GS.hudOn = left;
    host.ctx.ui.hud.panel(left);
    $("gshop").hidden = !shop;
    vo.tgt = left ? GS.panelPx() : 0;
    host.ctx.ui.hud.set("hint", mode === 3 ? "H : r\xE9afficher les panneaux" : null);
    if (mode === 3) {
      clearTimeout(hintT);
      hintT = setTimeout(() => host.ctx.ui.hud.set("hint", null), 2400);
    }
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
    const L3 = 1.75;
    const mainShape = new THREE.Shape();
    mainShape.moveTo(0, -0.42);
    mainShape.lineTo(L3, 0.18);
    mainShape.lineTo(L3, 0.62);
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
      tip.position.set(sx * L3, 0, 0.14);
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
    const hpRatio = clamp4(GS.carHp / GS.maxCarHp(), 0, 1);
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
    GS.wingK += clamp4(to - GS.wingK, -step2, step2);
    const vis = GS.wingK > 0.01;
    for (const w of wingsRig) {
      w.pivot.visible = vis;
      if (!vis) continue;
      const e1 = ss4(0, 0.62, GS.wingK), e2 = ss4(0.5, 1, GS.wingK);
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
    const want = clamp4(GS.carHp / GS.maxCarHp(), 0, 1);
    if (want <= 0) {
      if (!veh.destroyed) veh.explode(1);
      lastHp = 0;
      return;
    }
    if (veh.destroyed) {
      lastHp = 0;
      return;
    }
    if (want > lastHp + 1e-4) veh.repair((want - lastHp) * veh.maxHp);
    else if (Math.abs(want - lastHp) > 1e-4) {
      veh.hp = want * veh.maxHp;
      if (veh._R && veh._R.refreshHealth) veh._R.refreshHealth();
    }
    lastHp = want;
  }
  function driveStep(dt) {
    const P4 = GS.P, s = veh.state, dead = GS.gameOver;
    mirrorHp();
    s.x = P4.x - ORX;
    s.z = P4.z - ORZ;
    s.yaw = P4.yaw;
    s.vx = P4.vx;
    s.vz = P4.vz;
    if (GS.cheat.nitro) {
      s.nitro = 100;
      s.nitroLock = false;
    } else {
      s.nitro = P4.nit;
      s.nitroLock = !!P4.nitLock;
    }
    const L3 = GS.isLeft(), Rr = GS.isRight();
    let thr = dead ? 0 : GS.isFwd() || GS.cruise || GS.dashing ? 1 : 0;
    if (!dead && GS.isBack() && !GS.flying && !GS.dashing) thr = -1;
    GS.engThr = thr;
    const st = dead ? 0 : (L3 ? 1 : 0) - (Rr ? 1 : 0);
    GS.steerVis += (st - GS.steerVis) * Math.min(1, dt * 7);
    const ctl = {
      throttle: thr,
      steer: -st,
      brake: 0,
      handbrake: !dead && !!keys.Space && !GS.flying && !GS.dashing,
      nitro: !dead && !!keys.Tab,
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
    const fx_ = -Math.sin(P4.yaw), fz_ = -Math.cos(P4.yaw);
    const need = GS.dashing && !dead ? GS.obstacleClearance(fx_, fz_, surfaceAt(P4.x, P4.z)) : 0;
    P4.px = P4.x;
    P4.pz = P4.z;
    veh.step(dt, stunt.air.filter(ctl));
    stunt.air.update(dt, ctl);
    stunt.tracker.update(dt);
    if (veh.view === "interior") cabinShadows();
    if (need > s.alt && s.dashing) {
      s.y += (need - s.alt) * Math.min(1, dt * 6);
      s.alt = need;
    }
    P4.x = s.x + ORX;
    P4.z = s.z + ORZ;
    P4.yaw = s.yaw;
    P4.vx = s.vx;
    P4.vz = s.vz;
    P4.y = s.y;
    P4.vy = s.vy;
    P4.alt = s.alt;
    P4.ay = s.y;
    P4.nit = s.nitro;
    P4.nitLock = s.nitroLock;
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
  var save, P3, keys, $, vo, kk, hintT, plainHint, ctx2, OWN, PLAYER_MODEL, realModel, GOLD, ORX, ORZ, world, fx, veh, dims, P0, head, headTarget, cabinLight, boost, wingsRig, modelId, modelColor, stunt, lastHp;
  var init_player_1 = __esm({
    "games/goofy/player/player-1.js"() {
      init_shared();
      init_config();
      init_render2();
      init_world2();
      init_vehicles();
      init_fx();
      init_stunts();
      save = { money: GOOFY.START_MONEY, armor: false, cannon: false, lev: false, a: 0, c: 0, p: 0, o: 0 };
      {
        const j = host.ctx.save.get("progress", null);
        if (j && typeof j === "object") Object.assign(save, j);
      }
      P3 = { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, nit: 100 };
      GS.P = P3;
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
      P3.alt = 0;
      P3.vy = 0;
      P3.ay = 0;
      P3.px = 0;
      P3.pz = 0;
      P3.nitLock = false;
      GS.viewR = () => host.ctx.perf.tier && host.ctx.perf.tier.viewDistance < 400 ? 3 : 4;
      keys = {};
      $ = (id) => document.getElementById(id);
      vo = { cur: 0, tgt: 0, on: false };
      GS.vo = vo;
      kk = {};
      GS.hudOn = true;
      hintT = null;
      plainHint = (html) => String(html).replace(/<kbd>(.*?)<\/kbd>/g, "[$1]").replace(/<[^>]+>/g, "");
      GS.panelMode = 0;
      GS.isFwd = () => !!(kk.z || keys.ArrowUp);
      GS.isBack = () => !!(kk.s || keys.ArrowDown);
      GS.isLeft = () => !!(kk.q || keys.ArrowLeft);
      GS.isRight = () => !!(kk.d || keys.ArrowRight);
      addEventListener("keydown", (e) => {
        if ((e.key || "").toLowerCase() !== "h" || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        e.stopImmediatePropagation();
        if (!e.repeat && GS.started && !host.ctx.paused) setPanels((GS.panelMode + 1) % 4);
      }, true);
      addEventListener("keydown", (e) => {
        const key2 = (e.key || "").toLowerCase();
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (host.ctx.paused || GS.modalOpen) return;
        keys[e.code] = true;
        kk[key2] = true;
        if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
        if (e.repeat) return;
        if (key2 === "g") {
          if (e.shiftKey) GS.clearGabrielImage();
          return;
        }
        if (!GS.started) {
          if (e.code === "Enter" || e.code === "NumpadEnter") $("play").click();
          return;
        }
        if (GS.gameOver) {
          if (e.code === "Enter" || e.code === "NumpadEnter") GS.respawn();
          return;
        }
        const dm = /^(Digit|Numpad)([0-9])$/.exec(e.code);
        if (dm) {
          GS.buyShop((+dm[2] + 9) % 10);
          return;
        }
        if (key2 === "a") GS.cruise = !GS.cruise;
        if ((key2 === "s" || e.code === "ArrowDown") && !GS.flying && !GS.dashing) GS.cruise = false;
        if (key2 === "x") setMode(0);
        if (key2 === "e") setMode(GS.flying ? 0 : 1);
        if (key2 === "r") setMode(GS.dashing ? 0 : 2);
        if (key2 === "k") GS.toggleGarage();
        if (key2 === "u") GS.buyUpgrade();
        if (key2 === "v") {
          GS.camMode = (GS.camMode + 1) % 3;
          applyCamMode();
        }
        if (key2 === "f") GS.toggleCar();
        if (key2 === "c") GS.callCar();
      });
      addEventListener("keyup", (e) => {
        keys[e.code] = false;
        kk[(e.key || "").toLowerCase()] = false;
      });
      addEventListener("blur", () => {
        for (const k in keys) keys[k] = false;
        for (const k in kk) kk[k] = false;
      });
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
      world = host.world.vehicleWorld({ solid: true });
      fx = createFx(ctx2);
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
      GS.cheat = { vmax: 0, nitro: false, god: false, nopolice: false };
      {
        const c = host.ctx.save.get("cheats", null) || {};
        GS.cheat.vmax = Math.max(0, Math.min(1500, +c.vmax || 0));
        GS.cheat.nitro = !!c.nitro;
        GS.cheat.god = !!c.god;
        GS.cheat.nopolice = !!c.nopolice;
      }
    }
  });

  // games/goofy/tools/tools.js
  function bgeo(w, h2, d) {
    const k = w + "," + h2 + "," + d;
    let g = geoCache2.get(k);
    if (!g) {
      g = new THREE.BoxGeometry(w, h2, d);
      geoCache2.set(k, g);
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
  function mbox(parent, w, h2, d, mat, x, y, z) {
    const o = new THREE.Mesh(bgeo(w, h2, d), mat);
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
          const a = t[(k + 1) % 3], b = t[(k + 2) % 3], c = t[k], ma = M2((k + 1) % 3), mb = M2((k + 2) % 3);
          out2.push([ma, b, mb]);
          if (d2(a, mb) < d2(ma, c)) out2.push([a, ma, mb], [a, mb, c]);
          else out2.push([ma, mb, c], [a, ma, c]);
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
  var _o, geoCache2, matCache, DENT_N, dentA, dentB;
  var init_tools = __esm({
    "games/goofy/tools/tools.js"() {
      init_shared();
      init_render2();
      _o = new THREE.Object3D();
      geoCache2 = /* @__PURE__ */ new Map();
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
  function resetDamage() {
    resetVehicle();
  }
  function updateDamage() {
  }
  function inRepairZone() {
    return inTown(GS.P.x, GS.P.z) && GS.P.y - surfaceAt(GS.P.x, GS.P.z) < 6;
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
      init_world2();
      repairT = 0;
      repairNote = false;
      stFrac = 0;
      stPaid = 0;
      stBroke = false;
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
  function personGeos(o) {
    const key2 = JSON.stringify(o);
    let e = personCache.get(key2);
    if (e) return e;
    const parts = [];
    const B3 = (w, h2, d, hex2, x, y, z) => parts.push(xform(paintLin(GS.plain(new THREE.BoxGeometry(w, h2, d)), hex2), x, y, z));
    const skin = o.skin, dark = lighten(skin, 0.78);
    B3(0.37, 0.2, 0.225, o.pants, 0, HIP_Y + 0.02, 0);
    B3(0.385, 0.045, 0.235, o.belt || 1710618, 0, HIP_Y + 0.14, 0);
    B3(0.4, 0.2, 0.23, o.top, 0, HIP_Y + 0.27, 0);
    B3(0.44, 0.3, 0.245, o.top, 0, HIP_Y + 0.52, 0);
    B3(0.5, 0.1, 0.235, o.top, 0, SHOULDER_Y - 0.04, 0);
    if (o.collar) B3(0.22, 0.04, 0.19, o.collar, 0, SHOULDER_Y + 0.045, 0);
    if (o.vest) {
      B3(0.47, 0.4, 0.27, o.vest, 0, HIP_Y + 0.46, 0);
      B3(0.1, 0.1, 0.05, lighten(o.vest, 1.25), -0.14, HIP_Y + 0.28, -0.14);
      B3(0.1, 0.1, 0.05, lighten(o.vest, 1.25), 0.14, HIP_Y + 0.28, -0.14);
      if (o.patch) {
        B3(0.22, 0.07, 0.012, o.patch, 0, HIP_Y + 0.6, -0.141);
        B3(0.3, 0.1, 0.012, o.patch, 0, HIP_Y + 0.56, 0.141);
      }
    }
    B3(0.09, 0.08, 0.09, dark, 0, SHOULDER_Y + 0.085, 0);
    B3(0.205, 0.23, 0.215, skin, 0, SHOULDER_Y + 0.25, 0);
    B3(0.03, 0.065, 0.03, skin, -0.117, SHOULDER_Y + 0.25, 5e-3);
    B3(0.03, 0.065, 0.03, skin, 0.117, SHOULDER_Y + 0.25, 5e-3);
    B3(0.036, 0.034, 0.01, 1381914, -0.052, SHOULDER_Y + 0.275, -0.1125);
    B3(0.036, 0.034, 0.01, 1381914, 0.052, SHOULDER_Y + 0.275, -0.1125);
    B3(0.05, 0.012, 0.01, lighten(o.hair || 2825486, 1.1), -0.052, SHOULDER_Y + 0.31, -0.1125);
    B3(0.05, 0.012, 0.01, lighten(o.hair || 2825486, 1.1), 0.052, SHOULDER_Y + 0.31, -0.1125);
    B3(0.032, 0.05, 0.035, dark, 0, SHOULDER_Y + 0.245, -0.121);
    B3(0.07, 0.013, 0.01, 8010542, 0, SHOULDER_Y + 0.19, -0.1125);
    const hs = o.hairStyle || "short", hc = o.hair || 2825486, hy = SHOULDER_Y + 0.25;
    if (hs !== "bald" && hs !== "none") {
      B3(0.22, 0.07, 0.23, hc, 0, hy + 0.135, 5e-3);
      B3(0.22, 0.14, 0.05, hc, 0, hy + 0.05, 0.1);
      B3(0.045, 0.1, 0.2, hc, -0.11, hy + 0.07, 0.01);
      B3(0.045, 0.1, 0.2, hc, 0.11, hy + 0.07, 0.01);
      B3(0.2, 0.04, 0.04, hc, 0, hy + 0.1, -0.107);
      if (hs === "long") B3(0.23, 0.3, 0.05, hc, 0, hy - 0.08, 0.11);
    }
    const hat = o.hat, tc = o.hatColor || 2236962;
    if (hat === "cap") {
      B3(0.23, 0.08, 0.24, tc, 0, hy + 0.15, 5e-3);
      B3(0.19, 0.018, 0.11, tc, 0, hy + 0.115, -0.16);
    } else if (hat === "kepi") {
      B3(0.235, 0.075, 0.245, tc, 0, hy + 0.15, 5e-3);
      B3(0.27, 0.025, 0.27, tc, 0, hy + 0.2, 0);
      B3(0.2, 0.015, 0.085, 921104, 0, hy + 0.12, -0.16);
      B3(0.045, 0.045, 0.012, 15120176, 0, hy + 0.15, -0.126);
    } else if (hat === "helmet") {
      B3(0.255, 0.15, 0.27, tc, 0, hy + 0.12, 5e-3);
      B3(0.23, 0.065, 0.02, 460810, 0, hy + 0.05, -0.133);
      B3(0.04, 0.12, 0.2, tc, -0.135, hy + 0.04, 0.01);
      B3(0.04, 0.12, 0.2, tc, 0.135, hy + 0.04, 0.01);
    }
    if (o.bag) {
      B3(0.3, 0.38, 0.14, o.bag, 0, HIP_Y + 0.52, 0.2);
      B3(0.26, 0.12, 0.04, lighten(o.bag, 1.3), 0, HIP_Y + 0.4, 0.28);
    }
    if (o.weapon) B3(0.06, 0.14, 0.05, 1381653, 0.225, HIP_Y + 0.02, 0);
    const body = GS.mergeGeos(parts);
    const limb = (list2) => GS.mergeGeos(list2.map(([w, h2, d, hex2, x, y, z]) => xform(paintLin(GS.plain(new THREE.BoxGeometry(w, h2, d)), hex2), x, y, z)));
    const sh = o.shoes || 15790320;
    const leg = limb([[0.165, 0.82, 0.195, o.pants, 0, -0.41, 0], [0.175, 0.095, 0.3, sh, 0, -0.865, -0.05], [0.178, 0.03, 0.305, lighten(sh, 0.55), 0, -0.9, -0.05]]);
    const long = o.sleeves === "long";
    const arm = limb([[0.115, 0.3, 0.135, o.top, 0, -0.15, 0], [0.098, 0.27, 0.115, long ? o.top : skin, 0, -0.44, 0], [0.09, 0.095, 0.095, skin, 0, -0.63, 0]]);
    const wp2 = o.weapon === "rifle" ? limb([[0.06, 0.1, 0.55, 1184534, 0, 0.02, -0.2], [0.04, 0.04, 0.3, 657931, 0, 0.03, -0.62], [0.05, 0.16, 0.05, 1184534, 0, -0.08, -0.15], [0.06, 0.12, 0.16, 1184534, 0, -0.01, 0.15]]) : o.weapon === "pistol" ? limb([[0.045, 0.07, 0.2, 1316119, 0, 0.02, -0.1], [0.04, 0.1, 0.045, 1316119, 0, -0.04, -0.02]]) : null;
    const far = GS.mergeGeos([body, xform(leg.clone(), -0.1, HIP_Y, 0), xform(leg.clone(), 0.1, HIP_Y, 0), xform(arm.clone(), -0.285, SHOULDER_Y, 0), xform(arm.clone(), 0.285, SHOULDER_Y, 0)]);
    e = { body, far, leg, arm, wp: wp2 };
    personCache.set(key2, e);
    return e;
  }
  function buildPerson(o) {
    const e = personGeos(o);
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
    let wp2 = null;
    if (e.wp) {
      wp2 = new THREE.Group();
      wp2.position.set(0, -0.63, 0);
      wp2.add(new THREE.Mesh(e.wp, personMat));
      wp2.visible = false;
      arms[1].pv.add(wp2);
    }
    return { g, root: root2, body, legs, arms, wp: wp2, e, far: false, ph: 0, aim: 0, fall: 0 };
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
  var personMat, personCache, HIP_Y, SHOULDER_Y, lighten, LOOK_PLAYER, LOOK_COP, LOOK_SWAT;
  var init_people = __esm({
    "games/goofy/people/people.js"() {
      init_shared();
      init_tools();
      personMat = new THREE.MeshLambertMaterial({ vertexColors: true });
      personCache = /* @__PURE__ */ new Map();
      HIP_Y = 0.9;
      SHOULDER_Y = 1.47;
      lighten = (hex2, k) => {
        const c = new THREE.Color(hex2);
        c.r = Math.min(1, c.r * k);
        c.g = Math.min(1, c.g * k);
        c.b = Math.min(1, c.b * k);
        return c.getHex();
      };
      LOOK_PLAYER = { skin: 14724201, hair: 2825486, hairStyle: "short", top: 12131356, sleeves: "long", pants: 2832981, shoes: 15790320, hat: "cap", hatColor: 1447963, collar: 1447963 };
      LOOK_COP = { skin: 15251594, hair: 2825486, hairStyle: "short", top: 1911626, sleeves: "long", pants: 1384499, shoes: 921362, hat: "kepi", hatColor: 1450298, vest: 987672, patch: 14672872, belt: 855309, collar: 1450298, weapon: "pistol" };
      LOOK_SWAT = { skin: 14263668, hair: 2825486, hairStyle: "none", top: 1382170, sleeves: "long", pants: 1382170, shoes: 657931, hat: "helmet", hatColor: 2303531, vest: 2764083, patch: 14672872, belt: 855309, weapon: "rifle" };
    }
  });

  // games/goofy/traffic/traffic.js
  function pickCarType(city2) {
    const r = Math.random();
    if (city2) return r < 0.4 ? "hatch" : r < 0.58 ? "taxi" : r < 0.68 ? "sport" : r < 0.8 ? "pickup" : r < 0.9 ? "van" : r < 0.94 ? "ambulance" : "truck";
    return r < 0.38 ? "hatch" : r < 0.5 ? "taxi" : r < 0.6 ? "sport" : r < 0.72 ? "pickup" : r < 0.84 ? "van" : r < 0.88 ? "ambulance" : r < 0.94 ? "bus" : "truck";
  }
  function carColor(type) {
    if (type === "taxi") return 16098304;
    if (type === "ambulance") return 16054007;
    if (type === "bus") return BUS_COLORS[Math.random() * BUS_COLORS.length | 0];
    return TRAFFIC_COLORS2[Math.random() * TRAFFIC_COLORS2.length | 0];
  }
  function buildTraffic(type, hex2) {
    const key2 = type + hex2;
    let e = trafficCache.get(key2);
    if (e) return e;
    const body = [], lamp = [];
    const P_ = (g, c, x, y, z) => {
      const q = paint(GS.plain(g), c);
      if (x !== void 0) xform(q, x, y, z);
      return q;
    };
    const bx = (w, h2, d, c, x, y, z, list2) => (list2 || body).push(P_(new THREE.BoxGeometry(w, h2, d), c, x, y, z));
    const lights = (hz, tz, y, sx, w) => {
      for (const s of [-1, 1]) {
        bx(w || 0.36, 0.12, 0.05, HEADC2, s * sx, y, hz, lamp);
        bx(w || 0.36, 0.12, 0.05, TAILC2, s * sx, y, tz, lamp);
      }
    };
    let circles;
    if (type === "hatch" || type === "taxi") {
      body.push(P_(profileGeo([[-1.9, 0.32], [-1.96, 0.56], [-1.78, 0.72], [-1, 0.8], [-0.5, 0.84], [1.25, 0.84], [1.9, 0.76], [1.96, 0.5], [1.9, 0.32]], 1.8, 0.08), hex2));
      body.push(P_(profileGeo([[-0.5, 0.86], [0.02, 1.28], [0.95, 1.32], [1.45, 0.86]], 1.56, 0.025), GLASS7));
      body.push(P_(profileGeo([[0, 1.27], [0.06, 1.36], [0.9, 1.38], [0.97, 1.3]], 1.6, 0.03), hex2));
      bx(1.7, 0.2, 0.1, TRIM6, 0, 0.4, -2);
      bx(1.7, 0.2, 0.1, TRIM6, 0, 0.4, 2);
      lights(-2.02, 2.02, 0.66, 0.55);
      circles = [{ z: 0, r: 2.1 }];
      if (type === "taxi") {
        for (let i = 0; i < 12; i++) for (const s of [-1, 1]) bx(0.04, 0.1, 0.2, i & 1 ? 1315860 : 16053486, s * 0.905, 0.6, -1.2 + i * 0.22);
        bx(0.5, 0.05, 0.22, TRIM6, 0, 1.41, 0.45);
        bx(0.56, 0.17, 0.26, 16770186, 0, 1.52, 0.45, lamp);
      }
    } else if (type === "sport") {
      body.push(P_(profileGeo([[-2, 0.3], [-2.08, 0.5], [-1.9, 0.64], [-1.2, 0.7], [-0.7, 0.74], [1.2, 0.78], [1.9, 0.72], [1.98, 0.5], [1.9, 0.3]], 1.92, 0.08), hex2));
      body.push(P_(profileGeo([[-0.7, 0.76], [-0.1, 1.1], [0.7, 1.12], [1.3, 0.78]], 1.58, 0.025), GLASS7));
      body.push(P_(profileGeo([[-0.1, 1.09], [-0.06, 1.16], [0.66, 1.17], [0.72, 1.1]], 1.6, 0.03), hex2));
      bx(0.5, 0.06, 0.9, TRIM6, 0, 0.73, -1.3);
      bx(1.7, 0.05, 0.3, TRIM6, 0, 1.03, 1.84);
      for (const sx of [-1, 1]) bx(0.06, 0.26, 0.1, TRIM6, sx * 0.7, 0.9, 1.82);
      bx(1.8, 0.16, 0.1, TRIM6, 0, 0.38, -2.04);
      bx(1.8, 0.18, 0.1, TRIM6, 0, 0.38, 2);
      lights(-2.08, 2, 0.6, 0.62, 0.42);
      circles = [{ z: 0, r: 2.1 }];
    } else if (type === "pickup") {
      body.push(P_(profileGeo([[-2.3, 0.32], [-2.36, 0.6], [-2.12, 0.78], [-1.2, 0.86], [-0.75, 0.88], [2.3, 0.88], [2.36, 0.62], [2.3, 0.32]], 1.9, 0.08), hex2));
      body.push(P_(profileGeo([[-1.2, 0.9], [-0.72, 1.42], [0.28, 1.46], [0.56, 0.9]], 1.64, 0.025), GLASS7));
      body.push(P_(profileGeo([[-0.72, 1.4], [-0.68, 1.48], [0.22, 1.5], [0.26, 1.42]], 1.68, 0.03), hex2));
      bx(1.8, 0.3, 1.9, 2895668, 0, 1, 1.45);
      bx(1.8, 0.2, 0.1, TRIM6, 0, 0.4, -2.38);
      bx(1.8, 0.2, 0.1, TRIM6, 0, 0.4, 2.4);
      lights(-2.42, 2.42, 0.7, 0.62);
      circles = [{ z: -0.5, r: 2.1 }, { z: 1.2, r: 1.9 }];
    } else if (type === "van" || type === "ambulance") {
      body.push(P_(profileGeo([[-2.2, 0.32], [-2.28, 0.7], [-2.12, 1.3], [-1.72, 1.78], [2.15, 1.8], [2.25, 1.4], [2.25, 0.32]], 1.95, 0.1), hex2));
      body.push(P_(profileGeo([[-2.18, 1.22], [-1.77, 1.76], [-1.42, 1.76], [-1.46, 1.22]], 1.7, 0.02), GLASS7));
      for (const s of [-1, 1]) bx(0.03, 0.42, 1, GLASS7, s * 1, 1.42, -1);
      bx(1.8, 0.2, 0.1, TRIM6, 0, 0.4, -2.25);
      bx(1.8, 0.2, 0.1, TRIM6, 0, 0.4, 2.3);
      lights(-2.3, 2.3, 0.7, 0.65, 0.34);
      circles = [{ z: -0.4, r: 2.2 }, { z: 1.4, r: 2 }];
      if (type === "ambulance") {
        for (const sx of [-1, 1]) {
          bx(0.03, 0.2, 3.9, 14033691, sx * 0.99, 0.98, 0.15);
          bx(0.03, 0.46, 0.13, 14033691, sx * 0.99, 1.4, 1);
          bx(0.03, 0.13, 0.46, 14033691, sx * 0.99, 1.4, 1);
        }
        bx(0.9, 0.08, 0.26, TRIM6, 0, 1.84, -1.1);
        bx(0.28, 0.1, 0.2, 16712704, -0.26, 1.91, -1.1, lamp);
        bx(0.28, 0.1, 0.2, 665855, 0.26, 1.91, -1.1, lamp);
      }
    } else if (type === "bus") {
      bx(2.4, 1.9, 9, hex2, 0, 1.75, 0);
      bx(2.1, 0.5, 9, TRIM6, 0, 0.55, 0);
      bx(2.46, 0.14, 9.06, 15527921, 0, 2.74, 0);
      bx(2.46, 0.12, 9.06, 15527921, 0, 1.12, 0);
      for (const sx of [-1, 1]) {
        bx(0.04, 0.8, 7.6, GLASS7, sx * 1.21, 2.1, 0.5);
        for (let i = 0; i < 6; i++) bx(0.06, 0.82, 0.12, hex2, sx * 1.215, 2.1, -3.2 + i * 1.45);
      }
      bx(0.04, 1.6, 1, 1777959, 1.21, 1.7, -3.55);
      bx(2.1, 1, 0.05, GLASS7, 0, 2.15, -4.52);
      bx(1.5, 0.24, 0.05, 16757575, 0, 2.62, -4.53, lamp);
      bx(1.9, 0.7, 0.05, GLASS7, 0, 2.1, 4.52);
      bx(2.4, 0.3, 0.14, TRIM6, 0, 0.62, -4.55);
      bx(2.4, 0.3, 0.14, TRIM6, 0, 0.62, 4.55);
      lights(-4.58, 4.58, 0.9, 0.9, 0.4);
      circles = [{ z: -3.2, r: 2.4 }, { z: 0, r: 2.4 }, { z: 3.2, r: 2.4 }];
    } else {
      bx(2.3, 2.1, 2.2, hex2, 0, 1.7, -4);
      bx(2.1, 0.7, 0.08, GLASS7, 0, 2.3, -5.11);
      bx(2.5, 2.8, 6.4, 14474460, 0, 2.2, 0.6);
      bx(2.2, 0.4, 9.4, TRIM6, 0, 0.75, -0.2);
      lights(-5.14, 4.53, 0.9, 0.8, 0.4);
      circles = [{ z: -3.8, r: 2.4 }, { z: 0, r: 2.4 }, { z: 3.2, r: 2.4 }];
    }
    e = { body: GS.mergeGeos(body), lamp: GS.mergeGeos(lamp), circles };
    trafficCache.set(key2, e);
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
    const k = hwyK(GS.P.x);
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
      const T4 = traffic[i];
      if (Math.hypot(T4.x - GS.P.x, T4.z - GS.P.z) > 800) {
        scene.remove(T4.g);
        traffic.splice(i, 1);
        continue;
      }
      let vt = T4.base;
      for (const o of traffic) {
        if (o === T4 || o.k !== T4.k || o.zdir !== T4.zdir) continue;
        const gap = (o.z - T4.z) * T4.zdir - 6;
        if (gap > 0 && gap < 40) vt = Math.min(vt, o.v, Math.max(0, gap * 1.2));
      }
      const gp = (GS.P.z - T4.z) * T4.zdir - 6;
      if (gp > 0 && gp < 40 && Math.abs(GS.P.x - T4.x) < 2.8) vt = Math.min(vt, Math.max(0, gp * 1.2));
      T4.v += clamp4(vt - T4.v, -25 * dt, 6 * dt);
      const dxdz = (wig(T4.z + 1, T4.k) - wig(T4.z - 1, T4.k)) / 2;
      T4.z += T4.zdir * T4.v * dt / Math.sqrt(1 + dxdz * dxdz);
      T4.x = laneX(T4.k, T4.z, T4.zdir);
      const dxv = dxdz * T4.zdir, dzv = T4.zdir, l = Math.hypot(dxv, dzv);
      T4.fx = dxv / l;
      T4.fz = dzv / l;
      T4.yaw = Math.atan2(-T4.fx, -T4.fz);
      const hf = surfaceAt(T4.x + T4.fx * 1.8, T4.z + T4.fz * 1.8), hb = surfaceAt(T4.x - T4.fx * 1.8, T4.z - T4.fz * 1.8);
      T4.y = (hf + hb) / 2;
      T4.pitch = Math.atan2(hf - hb, 3.6);
      const dd = Math.hypot(T4.x - GS.P.x, T4.z - GS.P.z), nearC = dd < 150;
      if (nearC) for (const s of T4.spins) s.rotation.x -= T4.v * dt / 0.4;
      if (nearC !== T4.wOn) {
        T4.wOn = nearC;
        for (const s of T4.spins) s.visible = nearC;
      }
      T4.body.castShadow = dd < 125;
      T4.g.visible = dd < 640;
    }
  }
  function destroyTraffic(T4, i, power, lite) {
    GS.createExplosion(T4.x, T4.y, T4.z, power, lite);
    traffic.splice(i, 1);
    if (lite) scene.remove(T4.g);
    else {
      const fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), sp = 16 + 9 * power + Math.hypot(GS.P.vx, GS.P.vz) * 0.45;
      wrecks.push({
        g: T4.g,
        x: T4.x,
        y: T4.y,
        z: T4.z,
        vx: fx2 * sp + (Math.random() - 0.5) * 6,
        vz: fz * sp + (Math.random() - 0.5) * 6,
        vy: 11 + Math.random() * 6,
        sx: (Math.random() - 0.5) * 7,
        sy: (Math.random() - 0.5) * 5,
        sz: (Math.random() - 0.5) * 8,
        rx: T4.pitch || 0,
        ry: T4.yaw,
        rz: 0,
        age: 0,
        pf: 0
      });
    }
    GS.carsDestroyed++;
    GS.addMoney(GS.CAR_REW[T4.type] || 30, CAR_NAME[T4.type] || "Voiture");
    GS.heatAdd(9, "voiture");
  }
  function collideTraffic() {
    for (let i = traffic.length - 1; i >= 0; i--) {
      const T4 = traffic[i];
      const tbx = Math.sin(T4.yaw), tbz = Math.cos(T4.yaw);
      let hit = false, impact = 0, hnx = 0, hnz = 0;
      for (const c of T4.circles) {
        const cx = T4.x + tbx * c.z, cz = T4.z + tbz * c.z;
        const ex = GS.P.x - cx, ez = GS.P.z - cz, rr = c.r + 1.7;
        const d2 = ex * ex + ez * ez;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 1e-3, nx = ex / d, nz = ez / d;
          const rel = (GS.P.vx - T4.fx * T4.v) * nx + (GS.P.vz - T4.fz * T4.v) * nz;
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
        const pw = clamp4(impact / 22, 0.8, 1.8);
        destroyTraffic(T4, i, pw, false);
        const kick = 12 + 8 * pw, fx2 = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw);
        GS.P.vx += fx2 * kick;
        GS.P.vz += fz * kick;
        GS.nitK = Math.min(1, GS.nitK + 0.7);
      }
    }
  }
  var traffic, MAXT, trafficTimer, TRAFFIC_COLORS2, CAR_NAME, BUS_COLORS, trafficMat, lightsMat, GLASS7, TRIM6, HEADC2, TAILC2, trafficCache, wheelCache2, wrecks;
  var init_traffic2 = __esm({
    "games/goofy/traffic/traffic.js"() {
      init_shared();
      init_player_1();
      init_render2();
      init_tools();
      init_world2();
      traffic = [];
      MAXT = 12;
      trafficTimer = 1;
      TRAFFIC_COLORS2 = [12597547, 2719929, 15844367, 2600544, 15528177, 2899536, 9323693, 15105570, 9807270];
      CAR_NAME = { hatch: "Citadine", taxi: "Taxi", sport: "Voiture de sport", pickup: "Pick-up", van: "Camionnette", ambulance: "Ambulance", bus: "Bus", truck: "Camion" };
      BUS_COLORS = [3108789, 12597547, 3050327, 14715422];
      trafficMat = useEnv(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.3 }), 0.65);
      lightsMat = new THREE.MeshBasicMaterial({ vertexColors: true });
      GLASS7 = 989992;
      TRIM6 = 1382170;
      HEADC2 = 16773577;
      TAILC2 = 12852252;
      trafficCache = /* @__PURE__ */ new Map();
      wheelCache2 = /* @__PURE__ */ new Map();
      GS.carsDestroyed = save.c | 0;
      wrecks = [];
    }
  });

  // games/goofy/fx/fx.js
  function Pool(geo, mat, N2, tinted) {
    const m = new THREE.InstancedMesh(geo, mat, N2);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (tinted) {
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    m.count = 0;
    scene.add(m);
    const a = [];
    for (let i = 0; i < N2; i++) a.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, s: 1, sc: 0, r: 1, g: 1, b: 1, br: 1, bg: 1, bb: 1, k: 0, gr: 0, gy: 0 });
    return { m, a, N: N2, ptr: 0, tinted };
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
    const p = pt(smoke2, x, y, z, 0, 1.5, 0, 0.5, 1.1, 0.82, 0.82, 0.82);
    p.gr = 4.4;
    p.k = 1;
  }
  function createExplosion(x, y, z, power = 1, lite = false) {
    const rnd2 = Math.random, pw = Math.max(0.8, power), life = 1.55 / pw;
    y += 1.1;
    pt(glow, x, y, z, 0, 0, 0, lite ? 1 : 1.5, lite ? 0.42 : 0.6, 1, 0.72, 0.38).k = 1;
    const nb = lite ? 3 : 7;
    for (let i = 0; i < nb; i++) pt(glow, x + (rnd2() - 0.5) * 1.4, y + (rnd2() - 0.3) * 1.2, z + (rnd2() - 0.5) * 1.4, (rnd2() - 0.5) * 4, 1 + rnd2() * 4, (rnd2() - 0.5) * 4, 0.7 + rnd2() * 1.2, (0.55 + rnd2() * 0.5) / pw, 1, 0.38 + rnd2() * 0.25, 0.08).k = 2;
    const nc = lite ? 12 : 44;
    for (let i = 0; i < nc; i++) {
      const c = FIRE_COLS[i % 5];
      pt(fire, x + (rnd2() - 0.5) * 1.2, y + (rnd2() - 0.5), z + (rnd2() - 0.5) * 1.2, (rnd2() - 0.5) * 19, 4 + rnd2() * 17, (rnd2() - 0.5) * 19, (lite ? 0.09 : 0.2) + rnd2() * (lite ? 0.25 : 0.55), life * (0.7 + rnd2() * 0.4), c[0], c[1], c[2]);
    }
    const ns = lite ? 4 : 9;
    for (let i = 0; i < ns; i++) {
      const k = 0.18 + rnd2() * 0.12;
      const p = pt(smoke2, x + (rnd2() - 0.5) * 1.4, y + rnd2() * 0.6, z + (rnd2() - 0.5) * 1.4, (rnd2() - 0.5) * 4, 1 + rnd2() * 4, (rnd2() - 0.5) * 4, 0.45 + rnd2() * 0.55, life * (0.9 + rnd2() * 0.5), k, k * 0.97, k * 0.94);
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
      p.sc = p.s * (1 - ss4(0.65, 1, u));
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
    for (const p of smoke2.a) {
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
    flush(smoke2, ox, oz);
    flush(blood, ox, oz);
    flush(splat, ox, oz);
  }
  function clearParticles() {
    for (const pl of [fire, glow, smoke2, blood, splat]) for (const p of pl.a) p.on = false;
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
  var chipG, fire, glow, smoke2, blood, splatG, splat, FIRE_COLS, CONFETTI, confetti, SCORCH_COL, reduced, discoT, GOOFY_STUFF;
  var init_fx2 = __esm({
    "games/goofy/fx/fx.js"() {
      init_shared();
      init_render2();
      init_traffic2();
      init_world2();
      GS.pt = pt;
      chipG = new THREE.SphereGeometry(1, 5, 4);
      fire = Pool(chipG, new THREE.MeshBasicMaterial(), 420, true);
      GS.fire = fire;
      glow = Pool(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 96, true);
      smoke2 = Pool(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }), 260, true);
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

  // games/goofy/animals/animals.js
  function sph(seg) {
    let g = sphGeos.get(seg);
    if (!g) {
      g = new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.65)));
      sphGeos.set(seg, g);
    }
    return g;
  }
  function buildAnimal(name) {
    let e = animalGeos.get(name);
    if (e) return e;
    const o = SPECIES[name], parts = [];
    const add = (geo, hex2, x, y, z, rx, ry, rz, sx, sy, sz) => {
      const g = paint(GS.plain(geo), hex2);
      xform(g, x, y, z, rx, ry, rz, sx, sy, sz);
      parts.push(g);
    };
    const S3 = (sx, sy, sz, hex2, x, y, z, seg, rx, ry, rz) => add(sph(seg || 10), hex2, x, y, z, rx, ry, rz, sx, sy, sz);
    const B3 = (w, h2, d, hex2, x, y, z) => add(bgeo(w, h2, d), hex2, x, y, z);
    const body = o.col, dark = o.dark || o.col, hc = o.headCol || o.col;
    const by = o.legH + o.hgt / 2, topY = o.legH + o.hgt;
    S3(o.wid * 0.57, o.hgt * 0.62, o.len * 0.56, body, 0, by, 0, 12);
    S3(o.nw * 0.62, o.neck * 0.72, o.nw * 0.62, body, 0, topY + o.neck * 0.42, -o.len / 2 + 0.18, 9);
    const hy = topY + o.neck * 0.82 + o.hh * 0.28, hz = -o.len / 2 - o.hl * 0.28;
    S3(o.hw * 0.68, o.hh * 0.7, o.hl * 0.58, hc, 0, hy, hz, 10);
    S3(o.hw * 0.42, o.hh * 0.28, o.hl * 0.28, dark, 0, hy - o.hh * 0.16, hz - o.hl * 0.42, 8);
    for (const sx of [-1, 1]) {
      S3(0.035, 0.035, 0.025, 526602, sx * o.hw * 0.42, hy + o.hh * 0.08, hz - o.hl * 0.22, 5);
      const earY = hy + o.hh * 0.52;
      if (o.longEars) S3(0.065, 0.23, 0.075, dark, sx * o.hw * 0.45, earY + 0.12, hz + 0.015, 6, 0, 0, sx * -0.18);
      else S3(0.095, 0.12, 0.09, dark, sx * o.hw * 0.58, earY, hz + 0.02, 6);
    }
    S3(o.wid * 0.22, o.hgt * 0.28, o.len * 0.22, dark, 0, by + o.hgt * 0.03, o.len * 0.48, 7);
    if (o.bushyTail) S3(0.16, 0.17, 0.42, dark, 0, by + 0.05, o.len * 0.68, 8);
    if (o.feline) S3(0.07, 0.07, 0.65, dark, 0, by, o.len * 0.72, 6);
    if (o.pointed) S3(o.hw * 0.38, o.hh * 0.25, o.hl * 0.42, hc, 0, hy - 0.03, hz - o.hl * 0.52, 7, -0.12);
    if (o.tusks) for (const sx of [-1, 1]) add(new THREE.ConeGeometry(0.055, 0.22, 6), 15261641, sx * o.hw * 0.5, hy - 0.06, hz - 0.04, 0, 0, sx * 0.3);
    if (o.antlers) for (const sx of [-1, 1]) {
      B3(0.04, 0.45, 0.04, dark, sx * 0.1, topY + o.neck + o.hh + 0.05, -o.len / 2 - 0.05);
      B3(0.04, 0.04, 0.3, dark, sx * 0.1, topY + o.neck + o.hh + 0.25, -o.len / 2 - 0.15);
    }
    if (o.hump) S3(0.48, 0.42, 0.52, body, 0, topY + 0.12, -0.12, 9);
    if (o.spots) {
      B3(o.wid + 0.02, 0.35, 0.55, dark, 0, by + 0.1, 0.25);
      B3(o.wid + 0.02, 0.3, 0.4, dark, 0, by - 0.05, -0.55);
    }
    if (o.stripes) for (let i = -3; i <= 2; i++) B3(o.wid + 0.02, o.hgt + 0.02, 0.08, dark, 0, by, i * 0.3);
    const leg = paint(GS.plain(new THREE.BoxGeometry(o.lw, o.legH, o.lw)), dark);
    leg.translate(0, -o.legH / 2, 0);
    const legPos = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) legPos.push([sx * o.wid * 0.38, o.legH, sz * o.len * 0.36, sx * sz > 0 ? 0 : Math.PI]);
    e = { geo: GS.mergeGeos(parts), leg, legPos };
    animalGeos.set(name, e);
    return e;
  }
  function makeAnimal(name) {
    const e = buildAnimal(name);
    const g = new THREE.Group();
    const body = new THREE.Mesh(e.geo, animalMat);
    body.castShadow = true;
    g.add(body);
    const legs = [];
    for (const lp of e.legPos) {
      const pv = new THREE.Group();
      pv.position.set(lp[0], lp[1], lp[2]);
      pv.add(new THREE.Mesh(e.leg, animalMat));
      g.add(pv);
      legs.push({ pv, ph: lp[3] });
    }
    return { g, legs, body };
  }
  function spawnAnimalHerd() {
    const ang = Math.random() * Math.PI * 2, dist = 55 + Math.random() * 420;
    const x = GS.P.x + Math.cos(ang) * dist, z = GS.P.z + Math.sin(ang) * dist;
    if (Math.abs(roadOffset(x, z)) < 11) return;
    if (GS.CITY.mask(x, z) > 0.05) return;
    const h2 = surfaceAt(x, z);
    if (h2 < -8 || h2 > 60) return;
    if (Math.abs(surfaceAt(x + 3, z) - h2) / 3 > 0.5) return;
    biomeAt2(x, z);
    const b = rouletteBiome(Math.random());
    const list2 = SPECIES_BY_BIOME[b];
    const name = list2[Math.floor(Math.random() * list2.length)];
    const n = Math.min(HERD[name] + (Math.random() < 0.7 ? 1 : 0), MAXA - animals.length);
    for (let i = 0; i < n; i++) {
      const m = makeAnimal(name);
      const roll = Math.random(), tier2 = roll < 0.015 ? 2 : roll < 0.085 ? 1 : 0;
      const sc = (0.9 + Math.random() * 0.2) * (tier2 === 2 ? 1.3 : tier2 === 1 ? 1.12 : 1);
      m.g.scale.setScalar(sc);
      let aura = null;
      if (tier2) {
        const S3 = SPECIES[name], H = S3.legH + S3.hgt + S3.neck * 0.6;
        aura = new THREE.Mesh(auraGeo, auraMats[tier2]);
        aura.scale.set(S3.wid * 0.9 + 0.5, H * 0.62, S3.len * 0.85 + 0.2);
        aura.position.y = H * 0.5;
        m.g.add(aura);
      }
      scene.add(m.g);
      animals.push({
        tier: tier2,
        aura,
        g: m.g,
        body: m.body,
        name,
        legs: m.legs,
        x: x + (Math.random() - 0.5) * 10,
        z: z + (Math.random() - 0.5) * 10,
        y: h2,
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
  function updateAnimals(dt) {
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
        scene.remove(a.g);
        animals.splice(i, 1);
        continue;
      }
      if (a.dead) {
        updateCorpse(a, dt);
        if (a.age > 45) {
          scene.remove(a.g);
          animals.splice(i, 1);
        }
        continue;
      }
      if (pd > 180 && ++a.n & 3) continue;
      {
        const sx = GS.P.x - GS.P.px, sz = GS.P.z - GS.P.pz, l2 = sx * sx + sz * sz;
        const tt = l2 > 1e-6 ? clamp4(((a.x - GS.P.px) * sx + (a.z - GS.P.pz) * sz) / l2, 0, 1) : 0;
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
      a.yaw += clamp4(normAngle(a.tyaw - a.yaw), -2.5 * dt, 2.5 * dt);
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
      a.phase += a.sp * dt * 2.2;
      const amp = a.sp > 0.05 ? Math.min(0.7, 0.3 + a.sp * 0.05) : 0;
      for (const l of a.legs) l.pv.rotation.x = Math.sin(a.phase + l.ph) * amp;
    }
  }
  function killAnimal(a, spd) {
    const S3 = SPECIES[a.name], m = Math.sqrt(S3.len * S3.wid);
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
    for (const l of a.legs) l.pv.rotation.x = (Math.random() - 0.5) * 1.6;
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
        a.g.rotation.z = Math.PI / 2;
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
  var animals, MAXA, animalTimer, SPECIES, SPECIES_BY_BIOME, HERD, animalMat, sphGeos, animalGeos, auraGeo, auraMats;
  var init_animals = __esm({
    "games/goofy/animals/animals.js"() {
      init_shared();
      init_fx2();
      init_player_1();
      init_render2();
      init_tools();
      init_world2();
      animals = [];
      MAXA = 44;
      animalTimer = 0.25;
      SPECIES = {
        deer: { col: 9132587, dark: 4861984, len: 1.5, wid: 0.5, hgt: 0.6, legH: 0.85, lw: 0.09, neck: 0.55, nw: 0.18, hw: 0.2, hh: 0.22, hl: 0.38, antlers: true },
        cow: { col: 16053488, dark: 2763306, headCol: 2763306, len: 2, wid: 0.85, hgt: 0.8, legH: 0.65, lw: 0.14, neck: 0.3, nw: 0.4, hw: 0.38, hh: 0.38, hl: 0.5, spots: true },
        sheep: { col: 15657695, dark: 3814192, headCol: 3814192, len: 1.1, wid: 0.7, hgt: 0.65, legH: 0.45, lw: 0.08, neck: 0.15, nw: 0.25, hw: 0.2, hh: 0.24, hl: 0.3 },
        camel: { col: 13081176, dark: 9071162, len: 2.3, wid: 0.8, hgt: 0.9, legH: 1.25, lw: 0.13, neck: 1.1, nw: 0.22, hw: 0.22, hh: 0.3, hl: 0.5, hump: true },
        zebra: { col: 15790320, dark: 2236962, len: 2, wid: 0.6, hgt: 0.8, legH: 1, lw: 0.1, neck: 0.55, nw: 0.22, hw: 0.22, hh: 0.3, hl: 0.5, stripes: true },
        bear: { col: 16119802, dark: 14673386, len: 2.4, wid: 1.1, hgt: 1.1, legH: 0.7, lw: 0.3, neck: 0.3, nw: 0.6, hw: 0.55, hh: 0.5, hl: 0.7 },
        panther: { col: 1908e3, dark: 1118483, len: 1.7, wid: 0.5, hgt: 0.5, legH: 0.55, lw: 0.12, neck: 0.25, nw: 0.3, hw: 0.3, hh: 0.3, hl: 0.4, feline: true },
        wolf: { col: 7830400, dark: 3422269, len: 1.8, wid: 0.62, hgt: 0.65, legH: 0.78, lw: 0.12, neck: 0.42, nw: 0.25, hw: 0.25, hh: 0.28, hl: 0.5, pointed: true },
        fox: { col: 13003303, dark: 3482907, len: 1.15, wid: 0.42, hgt: 0.45, legH: 0.48, lw: 0.085, neck: 0.25, nw: 0.22, hw: 0.2, hh: 0.22, hl: 0.38, pointed: true, bushyTail: true },
        boar: { col: 5718062, dark: 2892058, len: 1.55, wid: 0.78, hgt: 0.78, legH: 0.48, lw: 0.15, neck: 0.22, nw: 0.38, hw: 0.32, hh: 0.28, hl: 0.4, tusks: true },
        rabbit: { col: 12036506, dark: 6641485, len: 0.55, wid: 0.38, hgt: 0.38, legH: 0.22, lw: 0.07, neck: 0.12, nw: 0.17, hw: 0.18, hh: 0.2, hl: 0.23, longEars: true },
        horse: { col: 8409134, dark: 2168851, len: 1.9, wid: 0.62, hgt: 0.8, legH: 1, lw: 0.105, neck: 0.75, nw: 0.28, hw: 0.24, hh: 0.28, hl: 0.42 },
        bison: { col: 4797222, dark: 2365973, len: 2, wid: 1, hgt: 1.2, legH: 0.62, lw: 0.2, neck: 0.48, nw: 0.48, hw: 0.42, hh: 0.42, hl: 0.55, hump: true }
      };
      SPECIES_BY_BIOME = [
        ["bear", "wolf", "rabbit"],
        ["deer", "wolf", "fox"],
        ["cow", "sheep", "horse", "rabbit"],
        ["deer", "boar", "fox"],
        ["panther", "boar"],
        ["zebra", "horse", "boar"],
        ["camel", "rabbit"],
        ["camel", "bison"],
        ["boar", "deer", "fox"],
        ["deer", "rabbit", "sheep", "fox"]
      ];
      HERD = { deer: 3, cow: 4, sheep: 4, camel: 2, zebra: 3, bear: 1, panther: 1, wolf: 2, fox: 2, boar: 2, rabbit: 3, horse: 3, bison: 2 };
      animalMat = new THREE.MeshLambertMaterial({ vertexColors: true });
      sphGeos = /* @__PURE__ */ new Map();
      animalGeos = /* @__PURE__ */ new Map();
      auraGeo = new THREE.SphereGeometry(1, 14, 10);
      auraMats = [
        null,
        new THREE.MeshBasicMaterial({ color: 3718648, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }),
        new THREE.MeshBasicMaterial({ color: 16436245, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending })
      ];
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
      init_render2();
      init_world2();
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
        eggDefs.push({ id: i, x: (typeof roadX2 === "function" ? roadX2(z, 0) : 0) + side, z, reward: 200 + i * 150 });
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

  // common/creatures/geo.js
  function tint(hex2, k) {
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return f(hex2 >> 16 & 255) << 16 | f(hex2 >> 8 & 255) << 8 | f(hex2 & 255);
  }
  function bakeParts(THREE2, parts, style, unit) {
    const voxel = style === "voxel";
    const u = unit || 0.1;
    const P4 = [], K2 = [];
    const tc = new THREE2.Color(), eu = new THREE2.Euler(), mm = new THREE2.Matrix4(), q = new THREE2.Quaternion();
    const vA = new THREE2.Vector3(), vB = new THREE2.Vector3(), UP = new THREE2.Vector3(0, 1, 0);
    const paint3 = (hex2, n) => {
      tc.set(hex2).convertSRGBToLinear();
      for (let i = 0; i < n; i++) K2.push(tc.r, tc.g, tc.b);
    };
    const pushGeo = (g, hex2) => {
      const geo2 = g.index ? g.toNonIndexed() : g, a = geo2.attributes.position.array;
      for (let i = 0; i < a.length; i++) P4.push(a[i]);
      paint3(hex2, a.length / 3);
      if (geo2 !== g) geo2.dispose();
      g.dispose();
    };
    const snapS = (v) => Math.max(u, Math.round(v / u) * u);
    const snapC = (c, s) => Math.round((c - s / 2) / u) * u + s / 2;
    const seen = /* @__PURE__ */ new Set();
    function vbox(cx, cy, cz, w, h2, d, hex2) {
      const sw = snapS(w), sh = snapS(h2), sd = snapS(d), x = snapC(cx, sw), y = snapC(cy, sh), z = snapC(cz, sd);
      const key2 = x.toFixed(3) + "|" + y.toFixed(3) + "|" + z.toFixed(3) + "|" + sw.toFixed(3) + "|" + sh.toFixed(3) + "|" + sd.toFixed(3) + "|" + hex2;
      if (seen.has(key2)) return;
      seen.add(key2);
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
      for (const f of F) for (const i of [0, 1, 2, 0, 2, 3]) P4.push(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]);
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
    const geo = new THREE2.BufferGeometry();
    geo.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(P4), 3));
    geo.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(K2), 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    geo.userData.shared = true;
    return geo;
  }
  function mergeBaked(THREE2, items) {
    const P4 = [], N2 = [], K2 = [], v = new THREE2.Vector3(), nm = new THREE2.Matrix3();
    for (const it of items) {
      const pos = it.geo.attributes.position.array, nor = it.geo.attributes.normal.array, col = it.geo.attributes.color.array;
      nm.getNormalMatrix(it.m);
      for (let i = 0; i < pos.length; i += 3) {
        v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(it.m);
        P4.push(v.x, v.y, v.z);
        v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(nm).normalize();
        N2.push(v.x, v.y, v.z);
        K2.push(col[i], col[i + 1], col[i + 2]);
      }
    }
    const geo = new THREE2.BufferGeometry();
    geo.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(P4), 3));
    geo.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(N2), 3));
    geo.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(K2), 3));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return geo;
  }
  var TAU3, B2, S2, C, T3;
  var init_geo2 = __esm({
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
    const head2 = [S2(hw, hh, hl * 0.62, hc, 0, 0, -hl * 0.22)];
    if (sn === "pointy") head2.push(S2(hw * 0.5, hh * 0.5, hl * 0.62, sc, 0, -hh * 0.1, -hl * 0.58), S2(hw * 0.2, hh * 0.2, hw * 0.2, 1381653, 0, -hh * 0.06, -hl * 0.9));
    else if (sn === "short") head2.push(S2(hw * 0.62, hh * 0.52, hl * 0.4, sc, 0, -hh * 0.2, -hl * 0.55), S2(hw * 0.3, hh * 0.16, hw * 0.16, 1774866, 0, -hh * 0.15, -hl * 0.78));
    else head2.push(S2(hw * 0.8, hh * 0.55, hl * 0.42, sc, 0, -hh * 0.2, -hl * 0.62), S2(hw * 0.5, hh * 0.18, hw * 0.12, tint(sc, 0.6), 0, -hh * 0.18, -hl * 0.84));
    for (const sx of [-1, 1]) head2.push(S2(hw * 0.14, hh * 0.18, hw * 0.12, eye, sx * hw * 0.4, hh * 0.12, -hl * 0.33));
    const ears = o.ears || "round", ed = o.earCol === void 0 ? dark : o.earCol;
    for (const sx of [-1, 1]) {
      if (ears === "round") head2.push(S2(hw * 0.3, hh * 0.38, hw * 0.12, ed, sx * hw * 0.52, hh * 0.5, hl * 0.02, 0, 0, sx * 0.5));
      else if (ears === "long") head2.push(S2(hw * 0.22, hh * 1.7, hw * 0.12, hc, sx * hw * 0.34, hh * 1, hl * 0.06, 0.2, 0, sx * 0.14), S2(hw * 0.12, hh * 1.4, hw * 0.08, ed, sx * hw * 0.34, hh * 1, hl * 0.03, 0.2, 0, sx * 0.14));
      else if (ears === "pointed") head2.push(C(hw * 0.34, hh * 0.65, hw * 0.2, hc, sx * hw * 0.32, hh * 0.62, hl * 0.02, 0, 0, sx * 0.12));
      else if (ears === "floppy") head2.push(B2(hw * 0.14, hh * 0.75, hw * 0.4, ed, sx * hw * 0.58, -hh * 0.05, hl * 0.02, 0, 0, sx * 0.2));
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
    const head2 = [blocky ? B2(hw, hh, hd, headCol, 0, 0, -hd * 0.2) : S2(hw, hh, hd, headCol, 0, 0, -hd * 0.2)];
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
      init_geo2();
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
        T3([[sx * 0.06, 0.1, 0.02], [sx * 0.12, 0.35, 0], [sx * 0.2, 0.6, -0.06], [sx * 0.2, 0.86, -0.12]], 0.028, 0.012, bone),
        T3([[sx * 0.12, 0.35, 0], [sx * 0.2, 0.46, -0.13], [sx * 0.22, 0.6, -0.22]], 0.02, 0.01, bone),
        T3([[sx * 0.2, 0.6, -0.06], [sx * 0.32, 0.7, -0.05], [sx * 0.38, 0.84, -0.07]], 0.02, 0.01, bone)
      );
    }
    const body = [S2(0.3, 0.32, 0.1, cream, 0, by + 0.05, len * 0.5 - 0.03)];
    if (!stag) for (let i = 0; i < 6; i++) body.push(S2(0.07, 0.05, 0.07, cream, (i % 2 ? 1 : -1) * 0.14, by + 0.2, -0.45 + i * 0.2));
    return quadruped({ len, wid: 0.5, hgt: 0.55, legH: 0.85, neck: 0.55, nw: 0.2, hw: 0.2, hh: 0.22, hl: 0.4, lw: 0.09, col, dark: 5913378, belly: 14271648, legCol: tint(col, 0.82), snout: "pointy", snoutCol: 7031344, ears: "round", earCol: 7031344, reach: 0.1, headExtra: head2, bodyExtra: body, tailParts: [S2(0.1, 0.14, 0.1, cream, 0, -0.04, 0.05)], walk: 1.6, run: 8, stride: 2.2, height: stag ? 2.35 : 1.75 });
  }
  function wolf(v) {
    const col = pick4([7830400, 3422269, 14474456], v), len = 1.3, by = 0.6 + 0.25;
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
    const head2 = [S2(0.2, 0.12, 0.24, col, 0, 0, -0.08), S2(0.14, 0.08, 0.14, tint(col, 1.1), 0, -0.01, -0.2), S2(0.05, 0.06, 0.05, 1118481, -0.08, 0.05, -0.08), S2(0.05, 0.06, 0.05, 1118481, 0.08, 0.05, -0.08)];
    const d = crawler({ body, head: { pivot: [0, 0.16, -0.27], parts: head2, base: { x: 0, y: 0, z: 0 } }, tail: { pivot: [0, 0.14, 0.27], parts: [T3([[0, 0, 0], [0, -0.01, 0.3], [0, -0.03, 0.55], [0, -0.04, 0.82]], 0.07, 0.012, col)] }, height: 0.3, length: 1.2, radius: 0.5, stride: 0.45, walk: 0.7, run: 3.2 });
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
    const head2 = [S2(0.27, 0.22, 0.3, dark, 0, 0.1, -0.16)];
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
      tailParts: [T3([[0, 0, 0], [0, -0.2, 0.05], [0, -0.7, 0.08]], 0.03, 0.02, white), S2(0.1, 0.18, 0.1, dark, 0, -0.78, 0.08)],
      walk: 1.1,
      run: 4.5,
      stride: 1.9,
      bob: 0.02,
      height: 1.75
    });
  }
  function sheep(v) {
    const wool = pick4([15657695, 3815221, 13154458], v), by = 0.45 + 0.3, face = 3879984;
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
    const male = (v | 0) % 2 === 0, col = 10189398, horn = 13616037, k = male ? 1 : 0.45, head2 = [];
    for (const sx of [-1, 1]) {
      head2.push(T3([[sx * 0.07, 0.1, 0.05], [sx * 0.1, 0.1 + 0.2 * k, 0.1], [sx * 0.12, 0.1 + 0.38 * k, 0.1 + 0.18 * k], [sx * 0.1, 0.1 + 0.45 * k, 0.1 + 0.42 * k]], 0.05, 0.016, horn));
      if (male) for (let i = 1; i < 4; i++) head2.push(B2(0.12, 0.025, 0.04, 9405543, sx * 0.1, 0.1 + i * 0.1, 0.07 + i * 0.07 * i * 0.5));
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
      bodyExtra: [S2(0.2, 0.12, 0.8, 4863526, 0, 0.65 + 0.55 + 0.02, 0)],
      tailParts: [S2(0.1, 0.14, 0.1, 4863526, 0, -0.05, 0.05)],
      walk: 1.4,
      run: 7,
      stride: 1.7,
      height: 1.45
    });
  }
  function dahu() {
    const col = 8018492, by = 0.62 + 0.3, tuft = tint(col, 1.18), head2 = [];
    for (const sx of [-1, 1]) head2.push(T3([[sx * 0.07, 0.12, 0], [sx * 0.08, 0.26, -0.03], [sx * 0.09, 0.35, 0.06]], 0.03, 0.012, 3813159));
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
      headExtra: head2,
      bodyExtra: fur,
      tailParts: [S2(0.22, 0.22, 0.3, tuft, 0, 0, 0.14)],
      walk: 1.1,
      run: 5,
      stride: 1.3,
      height: 1.4
    });
  }
  function dog(v) {
    const col = pick4([14262858, 3090984, 15854816], v), tan = 12024637, brown = 9067061, by = 0.4 + 0.17;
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
    const head2 = [
      S2(0.14, 0.14, 0.15, i === 1 ? col : tint(col, 1.05), 0, 0, -0.02),
      C(0.05, 0.1, 0.05, 4011314, 0, -0.01, -0.11, -PI2 / 2, 0, 0),
      S2(0.035, 0.035, 0.03, 15238954, -0.06, 0.02, -0.06),
      S2(0.035, 0.035, 0.03, 15238954, 0.06, 0.02, -0.06)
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
      parts: [T3([[0, 0, 0], [0, -0.1, 0], [0, -0.18, 0]], 0.018, 0.012, foot), B2(0.07, 0.015, 0.1, foot, 0, -0.185, -0.03)]
    });
    return d;
  }
  var PI2, pick4;
  var init_animals2 = __esm({
    "common/creatures/animals.js"() {
      init_geo2();
      init_rigs();
      PI2 = Math.PI;
      pick4 = (list2, v) => list2[(v | 0) % list2.length];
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
    const head2 = [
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
      headExtra: head2,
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
    const head2 = [
      S2(0.8, 0.7, 0.6, 15130574, 0, 0.1, -0.05),
      S2(0.17, 0.22, 0.08, 1182984, -0.2, 0.12, -0.34),
      S2(0.17, 0.22, 0.08, 1182984, 0.2, 0.12, -0.34),
      S2(0.07, 0.09, 0.05, 16751164, -0.2, 0.12, -0.38),
      S2(0.07, 0.09, 0.05, 16751164, 0.2, 0.12, -0.38),
      S2(0.3, 0.16, 0.08, 1182984, 0, -0.14, -0.34)
    ];
    [[0, 0.55, 0], [-0.3, 0.45, 0.15], [0.3, 0.5, 0.1], [0, 0.45, -0.2], [0.05, 0.8, 0.05]].forEach((p, k) => head2.push(S2(0.65, 0.4, 0.65, leaf[k % 3], p[0], p[1], p[2])));
    for (const sx of [-1, 1]) head2.push(T3([[sx * 0.4, 0.4, 0.1], [sx * 0.65, 0.1, 0.15], [sx * 0.7, -0.35, 0.2]], 0.03, 0.015, 3812898), S2(0.2, 0.3, 0.2, leaf[1], sx * 0.7, -0.4, 0.2));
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
      headExtra: head2,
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
    const head2 = [B2(0.7, 0.14, 0.3, 9399870, 0, 0.22, -0.2), B2(0.5, 0.08, 0.04, 16769658, 0, 0.06, -0.33)];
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
    const body = [S2(1.35, 0.7, 0.9, mag, 0.05, by + 0.25, 0.3), S2(1.3, 0.6, 0.7, mag, -0.05, by - 0.1, -0.7), S2(0.5, 0.4, 0.5, 14248586, 0, 0.92, len * 0.28)];
    for (let i = 0; i < 6; i++) body.push(C(0.2, 0.5 - Math.abs(i - 2.5) * 0.04, 0.2, bone, 0, 2.38, -1 + i * 0.42));
    const head2 = [S2(0.16, 0.16, 0.1, 16722474, 0, 0.22, -0.5), S2(0.13, 0.13, 0.1, 16722474, 0.28, 0.12, -0.5), S2(0.13, 0.13, 0.1, 16722474, -0.28, 0.12, -0.5)];
    for (const sx of [-1, 1]) head2.push(T3([[sx * 0.3, 0.3, 0.05], [sx * 0.6, 0.55, 0.05], [sx * 0.85, 0.95, -0.05], [sx * 0.72, 1.3, -0.25]], 0.1, 0.025, bone), C(0.09, 0.26, 0.09, 16315624, sx * 0.2, -0.38, -0.72, PI3, 0, 0));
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
    const head2 = [B2(0.5, 0.1, 0.2, 5924434, 0, 0.14, -0.15), S2(0.12, 0.14, 0.12, 7174248, 0, -0.02, -0.28), S2(0.06, 0.05, 0.04, 16726586, -0.1, 0.07, -0.24), S2(0.06, 0.05, 0.04, 16726586, 0.1, 0.07, -0.24)];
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
      armExtra: (sx, L3) => [B2(0.4, 0.35, 0.4, stone, 0, -L3 - 0.12, -L3 * 0.03)]
    });
  }
  function ratKing() {
    const col = 7233108, gold = 14727226, head2 = [
      B2(0.2, 0.06, 0.2, gold, 0, 0.22, -0.2),
      S2(0.06, 0.06, 0.04, 16722474, -0.13, 0.1, -0.35),
      S2(0.06, 0.06, 0.04, 16722474, 0.13, 0.1, -0.35),
      B2(0.06, 0.14, 0.04, 16183260, -0.05, -0.22, -0.56),
      B2(0.06, 0.14, 0.04, 16183260, 0.05, -0.22, -0.56)
    ];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      head2.push(C(0.07, 0.16, 0.07, gold, Math.cos(a) * 0.13, 0.3, -0.2 + Math.sin(a) * 0.13));
    }
    for (const sx of [-1, 1]) for (const k of [0, 1]) head2.push(T3([[sx * 0.08, -0.15 + k * 0.05, -0.55], [sx * 0.35, -0.1 + k * 0.1, -0.62], [sx * 0.55, -0.18 + k * 0.15, -0.64]], 0.01, 4e-3, 14209216, true));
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
      headExtra: head2,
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
      init_geo2();
      init_rigs();
      PI3 = Math.PI;
    }
  });

  // common/creatures/ambient-models.js
  function bird(o) {
    const { L: L3, span, col, belly, wing, tip, beak, flap } = o, head2 = o.head === void 0 ? col : o.head, tailC = o.tail === void 0 ? tint(col, 0.7) : o.tail;
    const body = [
      S2(L3 * 0.45, L3 * 0.4, L3, col, 0, 0, 0),
      S2(L3 * 0.4, L3 * 0.36, L3 * 0.45, belly, 0, -L3 * 0.04, -L3 * 0.18),
      B2(L3 * 0.04, L3 * 0.12, L3 * 0.04, 13672560, -L3 * 0.08, -L3 * 0.25, L3 * 0.1),
      B2(L3 * 0.04, L3 * 0.12, L3 * 0.04, 13672560, L3 * 0.08, -L3 * 0.25, L3 * 0.1)
    ];
    const hd = [
      S2(L3 * 0.3, L3 * 0.3, L3 * 0.32, head2, 0, 0, -L3 * 0.05),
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
      init_geo2();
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
    const head2 = [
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
      init_geo2();
      PI5 = Math.PI;
    }
  });

  // common/creatures/registry.js
  function resolveType(type) {
    return ALIASES[norm2(type)] || null;
  }
  var ALL2, TABLE, GRAZERS, RED2, COMBAT, META, ALIASES, norm2;
  var init_registry = __esm({
    "common/creatures/registry.js"() {
      init_animals2();
      init_monsters();
      init_ambient_models();
      init_spider();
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
      GRAZERS = ["deer", "cow", "sheep", "ibex", "dahu", "hare"];
      RED2 = 10491928;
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
        rat_king: { hp: 95, mass: 60, blood: RED2, hit: 1, corpse: 10, resist: {} }
      };
      META = {};
      ALIASES = {};
      norm2 = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      for (const id of Object.keys(TABLE)) {
        const [name, kind, biomes, variants, scale, build2, extra] = TABLE[id];
        META[id] = { id, name, kind, biomes, variants, scale, build: build2, graze: GRAZERS.includes(id), habitat: extra && extra.habitat || "ground", insect: !!(extra && extra.insect), unlit: !!(extra && extra.unlit) };
        const cb = COMBAT[id] || {}, monster = kind === "monster" || kind === "spider";
        Object.assign(META[id], { hp: cb.hp || 10, mass: cb.mass === void 0 ? 10 : cb.mass, blood: cb.blood || RED2, resist: cb.resist || null, hit: cb.hit || (kind === "animal" ? 1.4 : kind === "ambient" ? 1.7 : 1), corpse: cb.corpse || (monster ? 10 : 12) });
        ALIASES[id] = id;
        ALIASES[norm2(name)] = id;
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
  var init_biomes = __esm({
    "common/creatures/biomes.js"() {
      BIOMES = {
        taiga: { label: "Ta\xEFga", animals: [["deer", 3, [1, 4]], ["wolf", 2, [1, 3]]], monster: "wendigo", base: 0.16, timeBias: 0.7, spiderBase: 0.05 },
        birch: { label: "For\xEAt de bouleaux", animals: [["hare", 3, [1, 3]], ["fox", 2, [1, 2]]], monster: "cursed_birch", base: 0.14, timeBias: 0.5, spiderBase: 0.07 },
        desert: { label: "D\xE9sert", animals: [["lizard", 3, [1, 3]], ["scorpion", 2, [1, 3]]], monster: "sand_colossus", base: 0.15, timeBias: -0.6, spiderBase: 0.05 },
        plains: { label: "Plaine", animals: [["cow", 3, [2, 4]], ["sheep", 3, [3, 6]]], monster: "mutant_cow", base: 0.12, timeBias: -0.2, spiderBase: 0.03 },
        mountain: { label: "Montagne", animals: [["ibex", 3, [1, 3]], ["dahu", 2, [1, 2]]], monster: "rock_troll", base: 0.18, timeBias: 0.3, spiderBase: 0.07 },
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
            if (cr2.dead || best && cr2 === best.target || out.some((h2) => h2.target === cr2)) continue;
            const bx = cr2.group.position.x, by = cr2.group.position.y + cr2.info.height * 0.5, bzz = cr2.group.position.z, rr = cr2.info.radius + cr2.info.height * 0.5 + rad;
            if (segPoint(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, bx, by, bzz, R2) > rr * rr * 2.2) continue;
            for (let i = 0; i < cr2.zones.length; i++) {
              zoneWorld(cr2, i, W);
              const d2 = segPoint(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, W.x, W.y, W.z, R2), rz = W.r + rad;
              if (d2 <= rz * rz && R2.t < bt) {
                bt = R2.t;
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
            const d = Math.sqrt(segPoint(a.x, a.y, a.z, b.x, b.y, b.z, W.x, W.y, W.z, R2)) - W.r - rad;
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
            if (Math.sqrt(segPoint(a.x, a.y, a.z, b.x, b.y, b.z, W.x, W.y, W.z, R2)) < W.r + radius) {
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
  var W, R2;
  var init_combat = __esm({
    "common/creatures/combat.js"() {
      W = { x: 0, y: 0, z: 0, r: 0 };
      R2 = { t: 0 };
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
    const e = env(THREE2), key2 = id + "|" + style + "|" + variant;
    let m = e.baked.get(key2);
    if (m) return m;
    const def = META[id].build(variant);
    const unit = Math.max(0.035, def.height / 15);
    const bake = (parts) => bakeParts(THREE2, parts, style, unit);
    m = { def, body: bake(def.body), head: def.head ? bake(def.head.parts) : null, tail: def.tail ? bake(def.tail.parts) : null, limbs: def.limbs.map((l) => bake(l.parts)), tris: 0 };
    for (const g of [m.body, m.head, m.tail, ...m.limbs]) if (g) m.tris += g.attributes.position.count / 3;
    e.baked.set(key2, m);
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
      baked.lod1 = mergeBaked(THREE2, parts.map((p) => ({ geo: p.geo, m: new THREE2.Matrix4().multiplyMatrices(inv, p.obj.matrixWorld) })));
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
        const sh = clamp11((corpse - C2.deadT) / 1.5, 0, 1);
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
        amp += ((moving ? clamp11(0.5 + 0.5 * sp / g.run, 0.5, 1.15) : 0) - amp) * Math.min(1, dt * 8);
        al += (C2.alert - al) * Math.min(1, dt * 5);
        const A = amp, idle = (1 - Math.min(1, A * 1.5)) * (1 - al * 0.7), ph = cycle, bob = g.bob * A;
        const gal = isQuad && k === "trot" ? clamp11((sp - g.walk * 1.8) / (g.run - g.walk * 1.8 + 1e-3), 0, 1) : 0;
        const wk = isQuad && k === "trot" ? 1 - clamp11((sp - g.walk * 1.05) / (g.walk * 0.8 + 1e-3), 0, 1) : 0;
        const e = Math.min(1, dt * 6);
        bk += (C2.bank - bk) * e;
        pt2 += (C2.pitch - pt2) * e;
        if (flying) fl += dt * g.flap * (1 - 0.8 * C2.glide);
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
        rig.scale.y = 1 + Math.sin(t * 2.2) * 0.012 * idle - C2.hurt * 0.07;
        C2.hurt = C2.hurt > 0 ? Math.max(0, C2.hurt - dt * 5) : 0;
        if (flying) {
          rig.position.y = def.baseY + Math.sin(fl) * g.bob;
          rig.rotation.z = bk;
          rig.rotation.x = pt2;
          pitch = pt2;
        } else if (swimming) {
          const sa = 0.18 + 0.32 * clamp11(sp / g.run, 0, 1);
          rig.rotation.y = Math.sin(sw - 1.1) * sa * 0.3;
          rig.rotation.z = bk;
          rig.rotation.x = pt2;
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
          if (C2.look) lyaw += (clamp11(wrapA(Math.atan2(-(C2.look.x - group.position.x), -(C2.look.z - group.position.z)) - group.rotation.y), -1.1, 1.1) - lyaw) * Math.min(1, dt * 6);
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
            const sa = 0.18 + 0.32 * clamp11(sp / g.run, 0, 1);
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
    limbs.forEach((L3, i) => {
      const q = { name: "limb" + i, obj: L3.o, geo: baked.limbs[i], gone: false };
      Object.defineProperty(L3, "gone", { get: () => q.gone });
      detachables.push(q);
    });
    if (!noMesh && opts.batch !== false) batch = batchRigidMeshes(THREE2, group, { name: "creature-skin", cacheKey: id + "|" + style + "|" + variant + "|" + scale.toFixed(3) });
    C2.update(0);
    return C2;
  }
  var clamp11, wrapA, caches;
  var init_creature = __esm({
    "common/creatures/creature.js"() {
      init_geo2();
      init_combat();
      init_render();
      init_registry();
      clamp11 = (v, a, b) => v < a ? a : v > b ? b : v;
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
    if (typeof c.daylight === "number") return clamp12(1 - c.daylight, 0, 1);
    const h2 = num(c.hour, 12);
    return 0.5 + 0.5 * Math.cos(h2 / 24 * TAU4);
  }
  function factorsOf(timeBias, c) {
    const T4 = Object.assign({}, TUNING, c.tuning);
    const time = 1 + T4.timeStrength * timeBias * (2 * nightness(c) - 1);
    const speed = 1 + T4.speedGain * clamp12(Math.abs(num(c.speed, 0)) / T4.speedRef, 0, 1.5);
    const research = 1 + T4.researchGain * clamp12(num(c.research, 0), 0, 6);
    const difficulty = 1 + T4.difficultyGain * Math.max(0, num(c.difficulty, 0));
    const money2 = 1 + T4.moneyGain * clamp12(Math.log10(1 + Math.max(0, num(c.money, 0))) / Math.log10(1 + T4.moneyRef), 0, 1);
    return { factors: { time, speed, research, difficulty, money: money2 }, max: T4.maxChance };
  }
  function chanceOf(base, timeBias, c) {
    const { factors, max } = factorsOf(timeBias, c);
    const raw = base * factors.time * factors.speed * factors.research * factors.difficulty * factors.money;
    return { chance: clamp12(raw, 0, max), base, factors };
  }
  function monsterChance(biome, context2) {
    const id = resolveBiome(biome), B3 = id && BIOMES[id];
    if (!B3) return { biome: null, monster: null, chance: 0, base: 0, factors: null };
    return Object.assign({ biome: id, monster: B3.monster }, chanceOf(B3.base, B3.timeBias, context2 || {}));
  }
  function spiderChance(biome, context2) {
    const id = resolveBiome(biome), B3 = id && BIOMES[id];
    if (!B3) return { biome: null, monster: "spider", chance: 0, base: 0, factors: null };
    return Object.assign({ biome: id, monster: "spider" }, chanceOf(B3.spiderBase, 0.6, context2 || {}));
  }
  function explainChance(biome, context2) {
    const m = monsterChance(biome, context2), s = spiderChance(biome, context2);
    if (!m.biome) return "Pas de monstre : biome \xAB " + biome + " \xBB non g\xE9r\xE9.";
    const f = m.factors, pc = (v) => Math.round(v * 100) + " %";
    return BIOMES[m.biome].label + " : " + META[m.monster].name + " " + pc(m.chance) + " = base " + pc(m.base) + " \xD7 heure " + f.time.toFixed(2) + " \xD7 vitesse " + f.speed.toFixed(2) + " \xD7 recherche " + f.research.toFixed(2) + " \xD7 difficult\xE9 " + f.difficulty.toFixed(2) + " \xD7 argent " + f.money.toFixed(2) + " (plafond " + pc(Object.assign({}, TUNING, (context2 || {}).tuning).maxChance) + "). Sinon araign\xE9e g\xE9ante " + pc(s.chance) + ". Un tirage par travers\xE9e du biome.";
  }
  function weightedPick(list2, rng2) {
    let sum = 0;
    for (const e of list2) sum += e[1];
    let r = rng2() * sum;
    for (const e of list2) {
      r -= e[1];
      if (r <= 0) return e;
    }
    return list2[list2.length - 1];
  }
  function planSpawn(biome, context2) {
    const c = context2 || {}, id = resolveBiome(biome), B3 = id && BIOMES[id];
    const plan = { biome: id, label: B3 ? B3.label : null, entries: [], animals: [], threat: null, threats: [], chances: { monster: null, spider: null } };
    if (!B3) return plan;
    const rng2 = c.rng || Math.random, ax = c.anchor ? c.anchor.x : 0, az = c.anchor ? c.anchor.z : 0;
    let fwd2 = null;
    if (typeof c.heading === "number") fwd2 = Math.atan2(-Math.cos(c.heading), -Math.sin(c.heading));
    else if (c.forward) fwd2 = Math.atan2(c.forward.z, c.forward.x);
    const ground3 = (x, z) => c.groundAt ? c.groundAt(x, z) : 0;
    const place = (dmin, dmax, cone) => {
      for (let i = 0; i < 12; i++) {
        const a = fwd2 === null ? rng2() * TAU4 : fwd2 + (rng2() - 0.5) * cone, d = lerp2(dmin, dmax, rng2());
        const x = ax + Math.cos(a) * d, z = az + Math.sin(a) * d;
        if (!c.accept || c.accept(x, z)) return { x, z };
      }
      return null;
    };
    const ar = c.animalRange || [45, 110], tr = c.threatRange || [70, 120];
    const faceYaw = (dx, dz) => Math.atan2(-dx, -dz);
    if (c.animals !== false) {
      const max = c.maxAnimals !== void 0 ? c.maxAnimals : Math.round(2 + 8 * clamp12(num(c.density, 0.5), 0, 1));
      let count = 0, guard = 0, hid = 0;
      while (count < max && guard++ < 12) {
        const sp = weightedPick(B3.animals, rng2), type = sp[0], size = Math.min(max - count, sp[2][0] + Math.floor(rng2() * (sp[2][1] - sp[2][0] + 1)));
        const at = place(ar[0], ar[1], 2.2);
        if (!at) break;
        const yaw = rng2() * TAU4, base = Math.floor(rng2() * META[type].variants);
        for (let k = 0; k < size; k++) {
          const x = at.x + (rng2() - 0.5) * 5, z = at.z + (rng2() - 0.5) * 5;
          plan.animals.push({ role: "animal", herd: hid, type, variant: rng2() < 0.7 ? base : Math.floor(rng2() * META[type].variants), x, y: ground3(x, z), z, yaw: yaw + (rng2() - 0.5) * 0.6, anim: rng2() < 0.6 ? "walk" : "idle" });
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
      let kind = null, roll = rng2();
      if (mode === "monster" || mode === "spider") kind = mode;
      else if (roll < m.chance) kind = "monster";
      else if (c.spiders !== false && rng2() < s.chance) kind = "spider";
      if (kind) {
        const extra = Object.assign({}, TUNING, c.tuning).extraThreats;
        const n = Math.max(1, Math.min(num(c.maxThreats, 1), 1 + Math.floor(Math.max(0, num(c.difficulty, 0)) * extra)));
        for (let k = 0; k < n; k++) {
          const at = place(tr[0], tr[1], 1.4);
          if (!at) break;
          const type = kind === "monster" ? B3.monster : "spider";
          const t = { role: kind, type, variant: Math.floor(rng2() * META[type].variants), x: at.x, y: ground3(at.x, at.z), z: at.z, yaw: faceYaw(ax - at.x, az - at.z), anim: "walk", chance: kind === "monster" ? m.chance : s.chance, roll, reason: c.force ? "forc\xE9" : c.decided ? "tracker" : "tirage", rule: explainChance(id, c) };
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
        const c = context2 || {}, id = resolveBiome(c.biome), events = [], rng2 = c.rng || o.rng || Math.random;
        since += dt;
        if (id !== current) {
          current = id;
          pending2 = null;
          if (id) {
            events.push({ type: "enter", biome: id });
            if (since >= o.cooldown) {
              const due = lerp2(o.delay[0], o.delay[1], rng2());
              if (rng2() < monsterChance(id, c).chance) pending2 = { kind: "monster", due };
              else if (c.spiders !== false && rng2() < spiderChance(id, c).chance) pending2 = { kind: "spider", due };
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
  var TAU4, clamp12, lerp2, num;
  var init_spawn = __esm({
    "common/creatures/spawn.js"() {
      init_biomes();
      init_registry();
      init_creature();
      TAU4 = Math.PI * 2;
      clamp12 = (v, a, b) => v < a ? a : v > b ? b : v;
      lerp2 = (a, b, t) => a + (b - a) * t;
      num = (v, d) => typeof v === "number" && isFinite(v) ? v : d;
    }
  });

  // common/creatures/crowd.js
  var init_crowd = __esm({
    "common/creatures/crowd.js"() {
      init_creature();
      init_registry();
    }
  });

  // common/creatures/wildlife.js
  var TAU5;
  var init_wildlife = __esm({
    "common/creatures/wildlife.js"() {
      init_crowd();
      init_creature();
      init_spawn();
      TAU5 = Math.PI * 2;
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
    const ground3 = o.groundAt || (() => 0), rnd2 = o.rng || Math.random, voxel = o.style === "voxel";
    const NP = Math.round(260 * q), ND = Math.round(64 * q) + 10 + Math.round(26 * q) + 6, NC = Math.max(3, Math.round(8 * q)), NB = Math.round(26 * q) + 6, DECAL_LIFE = 50;
    const col = new THREE2.Color(), m4 = new THREE2.Matrix4(), pos = new THREE2.Vector3(), quat = new THREE2.Quaternion(), scl = new THREE2.Vector3(), eul = new THREE2.Euler(), axis = new THREE2.Vector3(), qd = new THREE2.Quaternion();
    const root2 = new THREE2.Group();
    root2.name = "gore";
    if (o.parent) o.parent.add(root2);
    const whiten = (geo) => {
      geo.setAttribute("color", new THREE2.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      return geo;
    };
    const P4 = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), s: new Float32Array(NP), age: new Float32Array(NP), life: new Float32Array(NP), st: new Uint8Array(NP), hex: new Uint32Array(NP), big: new Uint8Array(NP) };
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
      P4.x[i] = x;
      P4.y[i] = y;
      P4.z[i] = z;
      P4.vx[i] = vx;
      P4.vy[i] = vy;
      P4.vz[i] = vz;
      P4.s[i] = s;
      P4.age[i] = 0;
      P4.life[i] = life;
      P4.st[i] = 1;
      P4.hex[i] = hex2;
      P4.big[i] = big ? 1 : 0;
      const k = 0.75 + rnd2() * 0.4;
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
        const a = rnd2() * TAU6, d = 0.12 + rnd2() * 0.2;
        blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.08 + rnd2() * 0.1]);
      }
      for (let i = 0; i < 14; i++) {
        const a = rnd2() * TAU6, d = 0.3 + rnd2() * 0.17;
        blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.015 + rnd2() * 0.03]);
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
      D.r[i] = rnd2() * TAU6;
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
      c.w = 4 + rnd2() * 8;
      c.wx = rnd2() - 0.5;
      c.wy = rnd2() - 0.5;
      c.wz = rnd2() - 0.5;
      c.blood = hex2;
      c.landed = false;
      c.trail = 0;
    }
    const J = [], MAXJ = 6, B3 = [], MAXB = 12;
    function jet(p, dir, power, hex2, dur, target) {
      if (J.length >= MAXJ) J.shift();
      const g = target ? target.group.position : null;
      J.push({ x: p.x, y: p.y, z: p.z, ox: g ? p.x - g.x : 0, oy: g ? p.y - g.y : 0, oz: g ? p.z - g.z : 0, t: target || null, dx: dir.x, dy: Math.max(0.2, dir.y), dz: dir.z, power, hex: hex2, dur, age: 0 });
    }
    function bleed2(target) {
      if (B3.length < MAXB && !B3.some((b) => b.t === target)) B3.push({ t: target, acc: 0, dist: 0, lx: target.group.position.x, lz: target.group.position.z });
    }
    function burst(x, y, z, dx, dy, dz, n, power, size, hex2, big) {
      for (let i = 0; i < n; i++) {
        const sp = power * (0.5 + rnd2()), sx = (rnd2() - 0.5) * 2.4, sy = rnd2() * 2.4, sz = (rnd2() - 0.5) * 2.4;
        drop(x + (rnd2() - 0.5) * 0.2, y + (rnd2() - 0.5) * 0.2, z + (rnd2() - 0.5) * 0.2, dx * sp + sx, dy * sp + sy + 1.2, dz * sp + sz, size * (0.5 + rnd2()), hex2, 0.9 + rnd2() * 1, big);
      }
    }
    function gibs(x, y, z, dx, dz, n) {
      for (let i = 0; i < n; i++) {
        const sp = 3 + rnd2() * 7, a = rnd2() * TAU6;
        drop(x, y, z, dx * sp * 0.6 + Math.cos(a) * 3, 2 + rnd2() * 6, dz * sp * 0.6 + Math.sin(a) * 3, 0.1 + rnd2() * 0.13, FLESH[rnd2() * FLESH.length | 0], 1.6 + rnd2() * 1.4, true);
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
        if (rnd2() < 0.35 + dmg * 5e-3) decal(g.x + dir.x * 0.8 + (rnd2() - 0.5), g.z + dir.z * 0.8 + (rnd2() - 0.5), 0.3 + Math.min(0.8, dmg * 0.012), hex2);
        if (target.hp < target.maxHp * 0.5) bleed2(target);
        if (dmg > target.maxHp * 0.3 && target.detach && rnd2() < 0.45) {
          const s = 3 + rnd2() * 5;
          chunk(target.detach(), dir.x * s, 3 + rnd2() * 4, dir.z * s, hex2);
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
          const a = Math.atan2(dir.z, dir.x) + (rnd2() - 0.5) * 2.2, d = r * (0.8 + rnd2() * 2.2);
          decal(g.x + Math.cos(a) * d, g.z + Math.sin(a) * d, r * (0.45 + rnd2() * 0.8), hex2, 1 + rnd2() * 0.8, 0.7, 0.8, true);
        }
        const heavy = kind === "rocket" || kind === "blade" || kind === "ram", nc = Math.min(NC, heavy ? 3 + Math.round(3 * q) : 1 + (rnd2() < 0.5 ? 1 : 0));
        for (let i = 0; i < nc && target.detach; i++) {
          const s = 4 + rnd2() * 7;
          chunk(target.detach(), dir.x * s + (rnd2() - 0.5) * 3, 3 + rnd2() * 6, dir.z * s + (rnd2() - 0.5) * 3, hex2);
          burst(g.x, g.y + r, g.z, dir.x, 0.5, dir.z, Math.round(6 * q), 3.5, 0.07, hex2);
        }
      },
      /** Saigne (une bête blessée laisse une traînée de gouttes et de taches en bougeant). Appelé tout seul par hit(). */
      bleed: bleed2,
      /** Tache et gouttes à un point quelconque (voiture qui écrase une bête, etc.). */
      splat(p, hex2, size) {
        const h2 = hex2 === void 0 ? 10491928 : hex2;
        burst(p.x, p.y, p.z, 0, 1, 0, Math.round(12 * q), 3.5, 0.07, h2);
        gibs(p.x, p.y, p.z, 0, 0, Math.round(4 * q));
        decal(p.x, p.z, size || 1, h2);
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
          const k = 1 - j.age / j.dur, pulse = 0.5 + 0.5 * Math.sin(j.age * 15), n = Math.round(60 * dt * j.power * k * (0.3 + pulse) * q + rnd2());
          for (let n2 = 0; n2 < n; n2++) {
            const sp = (3 + rnd2() * 5) * (0.6 + 0.6 * k) * (0.7 + 0.5 * pulse);
            drop(j.x, j.y, j.z, j.dx * sp + (rnd2() - 0.5) * 1.2, j.dy * sp * 0.6 + rnd2() * 1.5, j.dz * sp + (rnd2() - 0.5) * 1.2, 0.045 + rnd2() * 0.05, j.hex, 0.7 + rnd2() * 0.7);
          }
        }
        for (let i = B3.length - 1; i >= 0; i--) {
          const b = B3[i], t = b.t;
          if (t.dead || t.active === false) {
            B3.splice(i, 1);
            continue;
          }
          const g = t.group.position;
          b.acc += dt;
          b.dist += Math.hypot(g.x - b.lx, g.z - b.lz);
          b.lx = g.x;
          b.lz = g.z;
          if (b.acc > 0.12) {
            b.acc = 0;
            drop(g.x, g.y + t.info.height * 0.4, g.z, rnd2() - 0.5, 0.5, rnd2() - 0.5, 0.045 + rnd2() * 0.04, t.blood === void 0 ? 10491928 : t.blood, 0.8);
          }
          if (b.dist > 1.3) {
            b.dist = 0;
            decal(g.x + (rnd2() - 0.5) * 0.4, g.z + (rnd2() - 0.5) * 0.4, 0.22 + rnd2() * 0.2, t.blood === void 0 ? 10491928 : t.blood);
          }
        }
        let any = false, hi = 0;
        for (let i = 0; i < pHi; i++) {
          if (!P4.st[i]) continue;
          P4.age[i] += dt;
          const a = P4.age[i], l = P4.life[i];
          if (a >= l) {
            P4.st[i] = 0;
            pm.setMatrixAt(i, m4.makeScale(0, 0, 0));
            any = true;
            continue;
          }
          if (P4.st[i] === 1) {
            P4.vy[i] -= 15 * dt;
            P4.x[i] += P4.vx[i] * dt;
            P4.y[i] += P4.vy[i] * dt;
            P4.z[i] += P4.vz[i] * dt;
            const gy = ground3(P4.x[i], P4.z[i]) + P4.s[i] * 0.5;
            if (P4.y[i] <= gy) {
              P4.y[i] = gy;
              P4.st[i] = 2;
              if (rnd2() < (P4.big[i] ? 0.4 : 0.15) && P4.s[i] > 0.06) decal(P4.x[i], P4.z[i], P4.s[i] * (P4.big[i] ? 6 : 5), P4.hex[i], 1, 1);
            }
          }
          const f = a > l * 0.7 ? Math.max(0, 1 - (a - l * 0.7) / (l * 0.3)) : 1, s = P4.s[i] * f * (P4.st[i] === 2 ? 1.4 : 1);
          m4.makeScale(s, s * (P4.st[i] === 2 ? 0.35 : 1), s);
          m4.setPosition(P4.x[i], P4.y[i], P4.z[i]);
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
              drop(m.position.x, m.position.y, m.position.z, rnd2() - 0.5, 0.3, rnd2() - 0.5, 0.05 + rnd2() * 0.04, c.blood, 0.7);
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
        for (let i = 0; i < pHi; i++) if (P4.st[i]) p++;
        for (let i = 0; i < dHi; i++) if (D.on[i]) d++;
        for (const k of C2) if (k.on) c++;
        return { enabled: true, drops: p, decals: d, chunks: c, jets: J.length, bleeding: B3.length, pools: pools.length, drawCalls: (p ? 1 : 0) + (d ? 1 : 0) + c, capacity: { drops: NP, decals: ND, chunks: NC } };
      },
      clear() {
        for (let i = 0; i < NP; i++) {
          P4.st[i] = 0;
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
        B3.length = 0;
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
  var TAU6, FLESH;
  var init_gore = __esm({
    "common/creatures/gore.js"() {
      init_creature();
      TAU6 = Math.PI * 2;
      FLESH = [11546688, 9049124, 6949912, 15260872];
    }
  });

  // common/creatures/threats.js
  function createThreats(opts) {
    const o = opts || {}, ramK = opts && opts.ramDamage !== void 0 ? opts.ramDamage : 0.28, THREE2 = o.THREE || (typeof globalThis !== "undefined" ? globalThis.THREE : void 0), rng2 = o.rng || Math.random;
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
      const sx = m.x, sy = ground3(m.x, m.z) + m.cr.info.height * 0.8, sz = m.z, dist = Math.hypot(tx - sx, tz - sz), T4 = clamp13(dist / 20, 0.7, 1.8);
      const ex = tx + vx * T4, ez = tz + vz * T4;
      r.m.position.set(sx, sy, sz);
      r.vx = (ex - sx) / T4;
      r.vz = (ez - sz) / T4;
      r.vy = (ty + 0.8 - sy + 0.5 * G4 * T4 * T4) / T4;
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
      const cr = createCreature(id, { THREE: THREE2, style: o.style, variant: op.variant || 0, scale: (op.scaleMul || 1) * (0.94 + rng2() * 0.14), shadows: o.shadows !== false, lod: true });
      if (op.hpMul) {
        cr.hp *= op.hpMul;
        cr.maxHp *= op.hpMul;
      }
      if (o.parent) o.parent.add(cr.group);
      const ai = AI[id], x = op.x || 0, z = op.z || 0, h2 = op.yaw !== void 0 ? op.yaw : rng2() * TAU7;
      const m = {
        id: ++uid,
        type: id,
        cr,
        ai,
        reason: why,
        x,
        z,
        h: h2,
        sp: 0,
        turn: 0,
        st: ai.style === "ambush" ? "dormant" : "idle",
        t: 0,
        cd: 1 + rng2(),
        flank: list2.length * 2.39996 % TAU7 + rng2() * 0.4,
        speedMul: 0.9 + rng2() * 0.22,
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
        sign: rng2() < 0.5 ? 1 : -1,
        wob: rng2() * 10,
        dead: false,
        removed: false,
        boss: !!op.boss,
        provoked: false,
        fled: false,
        shot: false
      };
      cr.group.position.set(x, ground3(x, z), z);
      cr.group.rotation.y = h2;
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
              m.t = 2.5 + rng2() * 2.5;
              m.sign = rng2() < 0.5 ? 1 : -1;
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
              m.t = 1.2 + rng2();
            }
          } else if (st === "recover") {
            CM.mode = "away";
            CM.sp = wk * 1.2;
            if (m.t <= 0) {
              m.st = "stalk";
              m.t = 2 + rng2() * 2;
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
              if (dist < ai.range + tr) hurtPlayer2(m, ai.dmg * (1 - clamp13((dist - tr) / (ai.range + 3), 0, 0.5)), ai.kind, tg, m.x, m.z, 6);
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
              const T4 = 0.85, ex = tg.x + (tg.vx || 0) * T4, ez = tg.z + (tg.vz || 0) * T4;
              m.leap = { t: 0, T: T4, sx: m.x, sz: m.z, ex, ez, peak: 3.4 };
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
        const L3 = m.leap;
        L3.t += dt;
        const u = Math.min(1, L3.t / L3.T);
        m.x = L3.sx + (L3.ex - L3.sx) * u;
        m.z = L3.sz + (L3.ez - L3.sz) * u;
        m.airY = 4 * L3.peak * u * (1 - u);
        m.h += wrap(headingTo(L3.ex - L3.sx, L3.ez - L3.sz) - m.h) * Math.min(1, dt * 10);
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
      const lead = clamp13(dist / Math.max(3, m.run), 0, 1.2);
      let px = tg.x + (tg.vx || 0) * lead, pz = tg.z + (tg.vz || 0) * lead;
      const fl = ai.flank * clamp13((dist - 10) / 40, 0, 1);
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
        const rx = -dz * m.sign, rz = dx * m.sign, rad = clamp13((dist - 22) / 12, -1, 1);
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
      const tr = clamp13(wrap(want - m.h) * 4, -maxTurn, maxTurn);
      m.turn += (tr - m.turn) * Math.min(1, dt * 8);
      m.h += m.turn * dt;
      m.sp += clamp13(CM.sp - m.sp, -8 * dt, 5 * dt);
      m.x += -Math.sin(m.h) * m.sp * dt + m.kx * dt;
      m.z += -Math.cos(m.h) * m.sp * dt + m.kz * dt;
      m.kx *= Math.max(0, 1 - 4 * dt);
      m.kz *= Math.max(0, 1 - 4 * dt);
      cr.group.position.set(m.x, ground3(m.x, m.z), m.z);
      cr.group.rotation.y = m.h;
      cr.setSpeed(m.sp < 0.08 ? 0 : m.sp);
      cr.bank = clamp13(m.turn * 0.25, -0.4, 0.4);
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
        const A = alive[a], B3 = alive[b];
        if (A.dead || B3.dead || A.leap || B3.leap) continue;
        const dx = B3.x - A.x, dz = B3.z - A.z, d = Math.hypot(dx, dz), min = A.rad + B3.rad + 0.2;
        if (d < min && d > 1e-3) {
          const push = min - d, wa = B3.cr.mass / (A.cr.mass + B3.cr.mass);
          A.x -= dx / d * push * wa;
          A.z -= dz / d * push * wa;
          B3.x += dx / d * push * (1 - wa);
          B3.z += dz / d * push * (1 - wa);
        }
      }
      for (const r of rocks) {
        if (!r.on) continue;
        r.m.position.x += r.vx * dt;
        r.m.position.y += r.vy * dt;
        r.m.position.z += r.vz * dt;
        r.vy -= G4 * dt;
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
  var TAU7, PI6, G4, clamp13, wrap, headingTo, AI, REASONS;
  var init_threats = __esm({
    "common/creatures/threats.js"() {
      init_creature();
      init_registry();
      TAU7 = Math.PI * 2;
      PI6 = Math.PI;
      G4 = 14;
      clamp13 = (v, a, b) => v < a ? a : v > b ? b : v;
      wrap = (a) => {
        while (a > PI6) a -= TAU7;
        while (a < -PI6) a += TAU7;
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
        spider: { style: "leap", sense: 100, dmg: 12, kind: "bite", range: 4.2, windup: 0.7, cd: 1, flank: 16, leap: 16 }
      };
      REASONS = { tirage: 1, tracker: 1, joueur: 1 };
    }
  });

  // common/creatures/ambient.js
  var TAU8;
  var init_ambient = __esm({
    "common/creatures/ambient.js"() {
      init_crowd();
      init_biomes();
      TAU8 = Math.PI * 2;
    }
  });

  // common/creatures/index.js
  var init_creatures = __esm({
    "common/creatures/index.js"() {
      init_registry();
      init_biomes();
      init_creature();
      init_spawn();
      init_crowd();
      init_wildlife();
      init_combat();
      init_gore();
      init_threats();
      init_ambient();
      init_biomes();
      init_registry();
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
    const P4 = GS.P;
    if (GS.CITY.mask(P4.x, P4.z) > 0.5) return "city";
    if (surfaceAt(P4.x, P4.z) > 85) return "mountain";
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
      E.yaw += clamp4(normAngle(E.tyaw - E.yaw), -4 * dt, 4 * dt);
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
      const T4 = traffic[i];
      if (Math.hypot(T4.x - x, T4.z - z) < r) destroyTraffic(T4, i, 1, true);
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
      for (let j = i + 1; j < ents.length; j++) {
        const B3 = ents[j];
        if (A.th || B3.th) continue;
        const dx = B3.x - A.x, dz = B3.z - A.z, min = (A.r + B3.r) * 0.9, d2 = dx * dx + dz * dz;
        if (d2 >= min * min || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), push = (min - d) * 0.5, nx = dx / d, nz = dz / d;
        A.x -= nx * push;
        A.z -= nz * push;
        B3.x += nx * push;
        B3.z += nz * push;
      }
    }
  }
  var ents, meteors, blastQ, maxEnts, monsters, crowded, tierQ, ground, croot, gore, combat, LEGACY, BIOME_MAP, MONSTER_OF, threats, setLabel, tgt, meteorMat, meteorGeo;
  var init_bosses = __esm({
    "games/goofy/bosses/bosses.js"() {
      init_shared();
      init_player_1();
      init_animals();
      init_fx2();
      init_render2();
      init_tools();
      init_traffic2();
      init_world2();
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
      difficulty: (GS.level - 1) / 6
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
    const extra = Math.min(3, Math.floor((GS.level - 1) / 2));
    let first = null;
    for (let k = 0; k <= extra; k++) {
      const x = th.x + (Math.random() - 0.5) * 14 * (k ? 1 : 0), z = th.z + (Math.random() - 0.5) * 14 * (k ? 1 : 0);
      const cr = createCreature(th.type, { style: "lowpoly", variant: th.variant });
      cr.play("walk");
      const E = pushCreature("wildmon", cr, x, z, th.yaw, { hp: 3, maxhp: 3, r: Math.max(2, cr.info.radius * 1.1), spd: 11, reward: 120, name: cr.name });
      if (!first) first = E;
    }
    host.ctx.ui.toast((first ? first.name : "Un monstre") + (extra ? " et " + extra + " de ses amis" : "") + " arrive !", { kind: "bad", duration: 2600 });
  }
  var SHOP, costOf, shopRows, shopPEl, shopCls, shopTxt, MAP2, biomeId, tracker, tier, MAX_ANI, animalCount, okSpot, ground2;
  var init_economy_2 = __esm({
    "games/goofy/economy/economy-2.js"() {
      init_shared();
      init_bosses();
      init_player_1();
      init_creatures();
      init_world2();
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
      MAP2 = ["taiga", "taiga", "plains", "birch", null, "plains", "desert", "desert", "plains", "birch"];
      biomeId = () => {
        const P4 = GS.P;
        if (GS.CITY.mask(P4.x, P4.z) > 0.5) return "city";
        if (surfaceAt(P4.x, P4.z) > 85) return "mountain";
        return MAP2[GS.curBiome] || null;
      };
      tracker = createBiomeTracker({ cooldown: 45, delay: [3, 10] });
      tier = () => host.ctx.perf.tier && host.ctx.perf.tier.maxCars <= 6 ? 0 : host.ctx.perf.tier && host.ctx.perf.tier.maxCars <= 14 ? 1 : 2;
      MAX_ANI = [3, 6, 8];
      animalCount = () => ents.reduce((n, e) => n + (e.kind === "wildani" ? 1 : 0), 0);
      okSpot = (x, z) => surfaceAt(x, z) > WATER + 1 && Math.abs(roadOffset(x, z)) > ROAD_HALF + 3;
      ground2 = (x, z) => Math.max(surfaceAt(x, z), WATER);
      GS.spawnBiomeMonster = () => {
        const id = biomeId() || "taiga";
        spawnMonsters(planSpawn(id, Object.assign(context(), { threat: "monster", animals: false, rng: () => 0.01 })));
      };
      GS.tickWildlife = (dt) => {
        const id = biomeId();
        for (const ev of tracker.update(dt, Object.assign(context(), { biome: id }))) {
          if (ev.type === "enter") spawnAnimals(ev.biome);
          else if (ev.type === "threat") spawnMonsters(ev.plan);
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
        const p = GS.pt(smoke2, GS.P.x + (Math.random() - 0.5) * 2, GS.P.y + 1 + Math.random(), GS.P.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.9 + Math.random() * 0.8, 3 + Math.random() * 2, 0.12, 0.12, 0.12);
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
      const k = hwyK(GS.P.x);
      GS.P.z = Math.round(GS.P.z);
      GS.P.x = roadX2(GS.P.z, k) + 3.3;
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
    const B3 = GS.onFoot ? GS.PK : GS.P;
    const f = GS.carHp / maxCarHp();
    GS.hoodFireLevel = GS.carBurnt ? 1 : f > 0.4 ? 0 : Math.min(1, 0.3 + (0.4 - f) / 0.4 * 0.7);
    if (!GS.carBurnt) return;
    fireT -= dt;
    if (fireT > 0) return;
    const fx2 = -Math.sin(B3.yaw), fz = -Math.cos(B3.yaw);
    fireT = 0.06;
    const p = GS.pt(smoke2, B3.x + fx2 * 0.4, B3.y + 1.2, B3.z + fz * 0.4, (Math.random() - 0.5) * 1.5, 3 + Math.random() * 2, (Math.random() - 0.5) * 1.5, 0.7, 2.6, 0.1, 0.1, 0.1);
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
    const B3 = GS.onFoot ? GS.PK : GS.P;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.283;
      GS.pt(GS.fire, B3.x + Math.cos(a) * 1.4, B3.y + 0.8, B3.z + Math.sin(a) * 1.4, Math.cos(a) * 1.5, 1.5 + Math.random() * 2, Math.sin(a) * 1.5, 0.05 + Math.random() * 0.05, 0.35, 0.75, 0.9, 1);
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
      init_world2();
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
    const T4 = COP_TYPES[type], base = buildTraffic(T4.base, T4.hex).body, extra = [];
    const B3 = (w, h2, d, c, x, y, z) => extra.push(xform(paint(GS.plain(new THREE.BoxGeometry(w, h2, d)), c), x, y, z));
    if (T4.base === "hatch") {
      const band = type === "patrol" ? 2777040 : 15265266;
      for (const s of [-1, 1]) B3(0.03, 0.2, 3.1, band, s * 0.905, 0.6, 0);
      B3(1.5, 0.12, 0.1, 1118740, 0, 0.52, -2.05);
      if (type === "patrol") B3(1, 0.02, 0.9, 2777040, 0, 0.855, -1.15);
    } else {
      for (const s of [-1, 1]) B3(0.03, 0.34, 4.2, 15265266, s * 0.98, 1.12, 0);
      B3(1.9, 0.2, 0.14, 1118740, 0, 0.52, -2.34);
      for (const s of [-1, 1]) B3(0.2, 0.04, 2, 2764083, s * 0.5, 1.82, 0.3);
    }
    return copGeoCache[type] = GS.mergeGeos([base, ...extra]);
  }
  function makeCopCar(type) {
    const T4 = COP_TYPES[type], van = T4.base === "van";
    const m = makeTrafficCar(T4.base, T4.hex);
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
        const k = hwyK(GS.P.x);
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
    const T4 = COP_TYPES[type], m = makeCopCar(type);
    const c = {
      kind: "cop",
      type,
      T: T4,
      g: m.g,
      body: m.body,
      spins: m.spins,
      circles: m.circles,
      x: s.x,
      z: s.z,
      y: surfaceAt(s.x, s.z),
      yaw: Math.atan2(-(GS.P.x - s.x), -(GS.P.z - s.z)),
      v: 24,
      hp: T4.hp,
      state: "chase",
      crewAlive: T4.crew,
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
    const T4 = c.T, per = buildPerson(c.type === "swat" ? LOOK_SWAT : LOOK_COP);
    per.g.traverse((m) => {
      if (m.isMesh) m.castShadow = true;
    });
    scene.add(per.g);
    const o = { kind: "officer", c, per, x, z, y: surfaceAt(x, z), yaw: c.yaw, state: "run", hp: T4.rifle ? 70 : 34, rifle: T4.rifle, tShoot: 0.6 + Math.random() * 0.8, t: 0, spd: 0, aim: 0, bored: 0 };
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
    const ph = clamp4(0.64 - dist * 0.012 - mv * 0.014, 0.1, 0.6), hit = Math.random() < ph, sp = hit ? 0.1 : 1.3 + Math.random() * 1.8;
    addTracer(mx, my, mz, tx + (Math.random() - 0.5) * sp * 2, ty + (Math.random() - 0.5) * sp, tz + (Math.random() - 0.5) * sp * 2);
    GS.pt(glow, mx, my, mz, 0, 0, 0, 0.42, 0.07, 1, 0.85, 0.4).k = 2;
    gunshot(clamp4(1 - dist / 140, 0.08, 1));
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
    const T4 = c.T;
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
        const tr = 2.4 * clamp4(1.5 - c.v / 55, 0.45, 1);
        c.yaw += clamp4(err, -tr * dt, tr * dt);
        vt = (away ? T4.v * 0.7 : T4.v) * clamp4(1.25 - Math.abs(err) / 2, 0.28, 1);
        if (!away && dist < 14 && Math.abs(err) < 0.5) vt = Math.max(vt, 18);
      }
    }
    if (c.state === "dismount") {
      vt = 0;
      if (c.v < 1.2) dismount(c);
    }
    if (c.state === "wait" || c.state === "abandon") vt = 0;
    c.v += clamp4(vt - c.v, -36 * dt, 17 * dt);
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
          hurtPlayer(clamp4((impact - 5) * 0.5 * T4.pow, 0, 28), "ram");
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
      const p = GS.pt(smoke2, c.x + fx2 * 1.2, c.y + 1.1, c.z + fz * 1.2, 0, 2, 0, 0.5, 1.2, 0.16, 0.16, 0.17);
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
    sirenSet(near < 520 && !GS.gameOver ? clamp4(1 - near / 520, 0, 1) : 0, GS.time);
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
  var copTimer, stoppedT, copFlash, haloSize, cops, officers, STAR_AT, HEAT_MAX, WANT, COP_TYPES, barRed, barBlue, haloTex, haloMat, haloRed, haloBlue, barBaseMat, copBarBase, copLamp, copDecalGeo, copDecalMat, copGeoCache, solidPush, angDiff, tracerGeo, tracerMat, tracers, tracerPtr, COP_HUD;
  var init_police = __esm({
    "games/goofy/police/police.js"() {
      init_shared();
      init_config();
      init_audio2();
      init_fx2();
      init_people();
      init_player_1();
      init_player_3();
      init_render2();
      init_tools();
      init_traffic2();
      init_world2();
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
      solidPush = solidPushObj;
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
  function towToRoad(x, z, ref) {
    const k = hwyK(x), zz = Math.round(z);
    let yaw = Math.atan(roadWd(zz, k));
    if (Math.cos(ref - yaw) < 0) yaw += Math.PI;
    const side = Math.cos(yaw) > 0 ? 3.3 : -3.3;
    return { x: roadX2(zz, k) + side, z: zz, yaw };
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
  function vehicleVsFoot(V2, yaw, v) {
    const n = circlesPush(V2.x, V2.z, yaw, V2.circles, 0);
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
    for (const T4 of traffic) {
      if (Math.abs(T4.x - GS.P.x) > 14 || Math.abs(T4.z - GS.P.z) > 14) continue;
      vehicleVsFoot(T4, T4.yaw, T4.v);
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
    const water = surfaceAt(GS.P.x, GS.P.z) < WATER - 0.3;
    let want = 0;
    if (!dead) {
      if (GS.isFwd() || GS.cruise) want = 1;
      else if (GS.isBack()) want = -1;
    }
    const sprint = want > 0 && !!keys.Tab && !GS.P.nitLock && GS.P.nit > 0 && !water;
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
    const top = (want > 0 ? sprint ? FOOT_SPRINT : FOOT_RUN : want < 0 ? -FOOT_BACK : 0) * (water ? 0.45 : 1);
    let vf = GS.P.vx * fx2 + GS.P.vz * fz;
    vf += clamp4(top - vf, -40 * dt, 32 * dt);
    GS.P.vx = fx2 * vf;
    GS.P.vz = fz * vf;
    const jump = !dead && !!keys.Space;
    if (jump && !footJumpHeld && GS.P.alt < 0.06 && !water) GS.P.vy = FOOT_JUMP;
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
    const gy = water ? WATER - 0.8 : Math.max(surfaceAt(GS.P.x, GS.P.z), WATER);
    if (Math.abs(gy - footGY) > 1.2) footGY = gy;
    else footGY += (gy - footGY) * Math.min(1, dt * 22);
    GS.P.y = footGY + GS.P.alt;
    parkPose();
    updateDamage(dt);
    GS.worldTick(dt);
    const spdH = Math.hypot(GS.P.x - ox, GS.P.z - oz) / Math.max(dt, 1e-4);
    GS.traveled += Math.hypot(GS.P.x - ox, GS.P.z - oz);
    animatePerson(avatar, dt, dead ? 0 : Math.min(spdH, 14) * (vf < -0.5 ? 0.8 : 1) * (water ? 0.6 : 1), 0, footFalling ? 1 : 0);
    if (water && Math.random() < dt * 5 && spdH > 1) puff(GS.P.x, WATER + 0.1, GS.P.z);
  }
  var PK, FOOT_RUN, FOOT_SPRINT, FOOT_BACK, FOOT_JUMP, FOOT_G, FOOT_R, avatar, footFalling, footJumpHeld, footGY, footHitCd, callCd, footKn, PK_CIRCLES, solidBlocked, spotFree;
  var init_foot = __esm({
    "games/goofy/foot/foot.js"() {
      init_shared();
      init_audio2();
      init_fx2();
      init_people();
      init_player_1();
      init_player_2();
      init_player_3();
      init_police();
      init_render2();
      init_traffic2();
      init_world2();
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
      solidBlocked = solidBlockedAt;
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
    const test = (kind, ref, x, y, z, w) => {
      const d = Math.hypot(x - bx, z - bz);
      if (d > range || d < 3 || d * w >= bs) return;
      if (!losClear(bx, by, bz, x, y, z)) return;
      bs = d * w;
      best = { kind, ref, x, y, z, d };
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
  function cnShoot(B3, bs, t) {
    const L3 = GS.levOn, slot = CN.bar++ % (L3 ? 4 : 2);
    const bx = slot & 1 ? 0.12 : -0.12, by = slot & 2 ? 0.12 : 0;
    const wy = B3.yaw + CN.yaw, el2 = CN.pitch, sw = Math.sin(wy), cw = Math.cos(wy);
    const zf = -0.3 - 0.96 * Math.cos(el2), yf = 0.12 + by + 0.96 * Math.sin(el2);
    const mx = bs.x + bx * cw + zf * sw, mz = bs.z - bx * sw + zf * cw, my = bs.y + yf;
    const sp = 0.3;
    addTracer(mx, my, mz, t.x + (Math.random() - 0.5) * sp, t.y + (Math.random() - 0.5) * sp, t.z + (Math.random() - 0.5) * sp);
    GS.pt(glow, mx, my, mz, 0, 0, 0, 0.2, 0.06, 1, 0.72, 0.3).k = 2;
    gunshot(0.9, true);
    CN.rec[slot] = 1;
    CN.shots++;
    const k = L3 ? 2.4 : 1;
    if (t.kind === "cop") hurtCop(t.ref, 14 * k);
    else if (t.kind === "officer") hurtOfficer(t.ref, 14 * k, "cannon");
    else {
      const i = ents.indexOf(t.ref);
      if (i >= 0) hurtEnt(t.ref, i, L3 ? 3 : 1);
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
        const p = GS.pt(smoke2, q.x - q.dx * 0.5, q.y - q.dy * 0.5, q.z - q.dz * 0.5, 0, 0.3, 0, 0.17, 0.75, 0.82, 0.82, 0.8);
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
    const B3 = GS.onFoot ? GS.PK : GS.P, sn = Math.sin(B3.yaw), cs = Math.cos(B3.yaw);
    const bs = { x: B3.x + 0.62 * sn, y: B3.y + 1.58, z: B3.z + 0.62 * cs };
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
      wantYaw = normAngle(Math.atan2(-dx, -dz) - B3.yaw);
      wantPitch = clamp4(Math.atan2(t.y - bs.y, d), -0.25, 0.7);
      t.d = d;
    } else {
      CN.idle += dt;
      wantYaw = 0.5 * Math.sin(CN.idle * 0.8);
      wantPitch = 0;
    }
    const turn = t ? spd : 1.6, dyaw = normAngle(wantYaw - CN.yaw);
    CN.yaw = normAngle(CN.yaw + clamp4(dyaw, -turn * dt, turn * dt));
    CN.pitch += clamp4(wantPitch - CN.pitch, -turn * dt, turn * dt);
    tYaw.rotation.y = CN.yaw;
    tPitch.rotation.x = CN.pitch;
    tLed.color.setHex(t ? 16726830 : 3530864);
    if (t && Math.abs(dyaw) < 0.14 && CN.cd <= 0) {
      CN.cd = GS.levOn ? 0.085 : 0.26;
      cnShoot(B3, bs, t);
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
      init_render2();
      init_tools();
      init_world2();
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
        const G5 = (geo, x, y, z, rx, ry, rz) => xform(GS.plain(geo), x, y, z, rx, ry, rz);
        const base = new THREE.Mesh(GS.mergeGeos([G5(new THREE.BoxGeometry(0.52, 0.035, 0.52), 0, 0.018, 0), G5(new THREE.CylinderGeometry(0.2, 0.23, 0.09, 20), 0, 0.08, 0)]), tDark);
        base.castShadow = true;
        turret.add(base);
        tYaw.position.y = 0.13;
        turret.add(tYaw);
        const head2 = new THREE.Mesh(GS.mergeGeos([
          G5(new THREE.BoxGeometry(0.46, 0.2, 0.5), 0, 0.1, 0),
          G5(new THREE.BoxGeometry(0.36, 0.05, 0.4), 0, 0.225, 0.04),
          G5(new THREE.BoxGeometry(0.09, 0.15, 0.3), -0.275, 0.09, 0.06),
          G5(new THREE.BoxGeometry(0.09, 0.15, 0.3), 0.275, 0.09, 0.06),
          G5(new THREE.BoxGeometry(0.34, 0.1, 0.1), 0, 0.12, -0.28)
        ]), tMetal);
        head2.castShadow = true;
        tYaw.add(head2);
        tParts.push(head2);
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), tLed);
        led.position.set(0.13, 0.28, 0.14);
        tYaw.add(led);
        tPitch.position.set(0, 0.12, -0.3);
        tYaw.add(tPitch);
        const shroud = new THREE.Mesh(GS.mergeGeos([G5(new THREE.BoxGeometry(0.34, 0.1, 0.26), 0, 0, 0), G5(new THREE.BoxGeometry(0.34, 0.1, 0.26), 0, 0.12, 0)]), tMetal);
        shroud.castShadow = true;
        tPitch.add(shroud);
        tParts.push(shroud);
        for (let i = 0; i < 4; i++) {
          const x = i & 1 ? 0.12 : -0.12, y = i & 2 ? 0.12 : 0;
          const g = new THREE.Group();
          g.position.set(x, y, 0);
          tPitch.add(g);
          const barrel = new THREE.Mesh(GS.mergeGeos([
            G5(new THREE.CylinderGeometry(0.032, 0.036, 0.92, 10), 0, 0, -0.5, Math.PI / 2, 0, 0),
            G5(new THREE.BoxGeometry(0.085, 0.085, 0.1), 0, 0, -0.96)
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
      const owned = f.id === "evo" || save.cars.includes(f.id), here = save.car === f.id, locked = GS.level < levelNeeded(f);
      const li = document.createElement("li");
      li.className = "rw-row" + (i === cur ? " cur" : "") + (locked && !owned ? " lock" : "");
      const n = document.createElement("span");
      n.textContent = f.id === "evo" ? "Ma voiture \xB7 " + OWN[GS.evo].nom : f.name;
      const r = document.createElement("i");
      r.textContent = RAR[f.rarity].nom;
      const p = document.createElement("b");
      p.className = "rw-val";
      p.textContent = here ? "Choisie" : owned ? "\xC0 toi" : locked ? "Niveau " + levelNeeded(f) : fmt2(priceOf(f)) + " $";
      li.append(n, r, p);
      li.onclick = () => {
        cur = i;
        act();
      };
      list.appendChild(li);
    });
    const sel = list.children[cur];
    if (sel) sel.scrollIntoView({ block: "nearest" });
    $("gar-lead").textContent = cars[cur].name + " \xB7 moteur " + cars[cur].stats.engine + " \xB7 blindage " + cars[cur].stats.protection + " \xB7 vie " + cars[cur].stats.life + "   \u2014   Argent : " + fmt2(GS.money) + " $ \xB7 Niveau " + GS.level;
  }
  function act() {
    const f = cars[cur], owned = f.id === "evo" || save.cars.includes(f.id);
    if (!owned) {
      if (GS.level < levelNeeded(f)) {
        host.ctx.ui.toast("Niveau " + levelNeeded(f) + " requis", { kind: "bad", duration: 1400 });
        rows();
        return;
      }
      const c = priceOf(f);
      if (GS.money < c) {
        host.ctx.ui.toast("Il faut " + fmt2(c) + " $", { kind: "bad", duration: 1400 });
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
    const f0 = cars.find((x) => x.id === save.car), f = f0 && f0.id === "evo" ? { name: "Ma voiture (" + OWN[GS.evo].nom + ")" } : f0, t = "Niveau " + GS.level + " \xB7 " + fmt2(GS.points) + " pts|" + GS.carStep + "|" + (f ? f.name : "") + "|" + GS.money + "|" + hKey;
    if (t === lastPg) return;
    lastPg = t;
    const next = GS.carStep >= STEP_MAX ? "maximum" : fmt2(stepCost(GS.carStep)) + " $";
    $("pgr").innerHTML = "<div><b>Niveau " + GS.level + "</b> \xB7 " + fmt2(GS.points) + " pts</div><div><kbd>U</kbd> Am\xE9liorer " + GS.carStep + "/" + STEP_MAX + " \xB7 " + next + "</div><div><kbd>K</kbd> Voitures \xB7 " + (f ? f.name : "") + "</div>" + (GS.evo < 2 ? "<div>Voiture jaune : " + GS.carStep + "/" + STEP_MAX + " \xB7 " + hrs.toFixed(1) + " / " + EVO_HOURS + " h</div>" : "");
    GS.levelTxt = "Niveau " + GS.level + " \xB7 " + fmt2(GS.points) + " pts";
  }
  function checkEvolution() {
    const want = GS.carStep >= STEP_MAX && (save.playT || 0) >= EVO_HOURS * 3600 ? 2 : GS.carStep >= 3 ? 1 : 0;
    if (want <= GS.evo) return;
    GS.evo = want;
    save.evo = want;
    GS.saveSoon();
    host.ctx.ui.toast("Ta voiture \xE9volue : " + OWN[want].nom + " !", { kind: "good", duration: 3200 });
    showHint("\xC9VOLUTION \xB7 " + OWN[want].nom, 3e3);
    refreshOwn();
  }
  var fmt2, LEVEL_AT, levelOf, STEP_MAX, EVO_HOURS, stepCost, RAR, cars, priceOf, levelNeeded, cur, gar, list, lastPg, spawnT, saveT;
  var init_economy_3 = __esm({
    "games/goofy/economy/economy-3.js"() {
      init_shared();
      init_config();
      init_vehicles();
      init_player_1();
      fmt2 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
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
      GS.carStep = Math.min(STEP_MAX, save.step || 0);
      GS.carHp = GS.maxCarHp();
      GS.buyUpgrade = () => {
        if (!GS.started || GS.gameOver) return;
        if (GS.carStep >= STEP_MAX) {
          host.ctx.ui.toast("Voiture au maximum !", { kind: "good", duration: 1400 });
          return;
        }
        const c = stepCost(GS.carStep);
        if (GS.money < c) {
          host.ctx.ui.toast("Il faut " + fmt2(c) + " $", { kind: "bad", duration: 1400 });
          return;
        }
        GS.money -= c;
        GS.setMoney();
        GS.carStep++;
        save.step = GS.carStep;
        GS.carHp = Math.min(GS.maxCarHp(), GS.carHp + 15);
        host.ctx.ui.toast("Voiture : \xE9tape " + GS.carStep + " / " + STEP_MAX + " (plus rapide, plus solide)", { kind: "good", duration: 2200 });
        GS.saveSoon();
        paintProgress();
      };
      RAR = { common: { base: 600, lvl: 1, nom: "Commune" }, rare: { base: 5e3, lvl: 3, nom: "Rare" }, epic: { base: 25e3, lvl: 5, nom: "\xC9pique" }, legendary: { base: 1e5, lvl: 7, nom: "L\xE9gendaire" } };
      cars = [{ id: "evo", name: "Ma voiture", rarity: "common", stats: { engine: 2, protection: 2, life: 3 } }].concat(listVehicles());
      priceOf = (f) => Math.round(RAR[f.rarity].base * (0.6 + (f.stats.engine + f.stats.protection + f.stats.life) / 10) / 50) * 50;
      levelNeeded = (f) => RAR[f.rarity].lvl;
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
    }
  });

  // games/goofy/ui/ui-1.js
  function persist() {
    host.ctx.save.set("cheats", { vmax: GS.cheat.vmax, god: GS.cheat.god, nitro: GS.cheat.nitro, nopolice: GS.cheat.nopolice });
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
    $2("ch-moneyv").textContent = fmt3($2("ch-money").value) + " $";
    $2("ch-vmaxv").textContent = +$2("ch-vmax").value ? $2("ch-vmax").value + " km/h" : "normale";
  }
  function build() {
    built = true;
    $2("ch-vmax").value = GS.cheat.vmax;
    $2("ch-god").checked = GS.cheat.god;
    $2("ch-nitro").checked = GS.cheat.nitro;
    $2("ch-nopolice").checked = GS.cheat.nopolice;
    $2("ch-money").value = Math.min(1e6, GS.money);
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
      GS.money = Math.min(1e6, +$2("ch-money").value);
      GS.setMoney();
      GS.saveSoon();
      say("Argent : " + fmt3(GS.money) + " $");
    };
    $2("ch-vmax").addEventListener("input", () => {
      GS.cheat.vmax = +$2("ch-vmax").value;
      persist();
      paint2();
    });
    for (const [id, key2] of [["ch-god", "god"], ["ch-nitro", "nitro"], ["ch-nopolice", "nopolice"]]) $2(id).addEventListener("input", () => {
      GS.cheat[key2] = $2(id).checked;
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
    $2("ch-close").onclick = close;
    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
    paint2();
  }
  function open() {
    if (!built) build();
    $2("ch-money").value = Math.min(1e6, GS.money);
    paint2();
    say("");
    panel.hidden = false;
    GS.modalOpen = true;
    $2("ch-close").focus();
  }
  function close() {
    panel.hidden = true;
    GS.modalOpen = false;
  }
  var $2, fmt3, panel, built;
  var init_ui_1 = __esm({
    "games/goofy/ui/ui-1.js"() {
      init_shared();
      init_player_1();
      init_player_3();
      $2 = (id) => document.getElementById(id);
      fmt3 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      panel = $2("cheats");
      built = false;
      GS.openCheats = open;
    }
  });

  // games/goofy/player/player-4.js
  function collideSolids() {
    const p = host.world.push(GS.P.x, GS.P.z, GS.P.y, 1.3);
    return p.hit ? { nx: p.nx, nz: p.nz, sev: 0 } : null;
  }
  function obstacleClearance(fx2, fz, shh) {
    const reach = clamp4(Math.hypot(GS.P.vx, GS.P.vz) * 0.6 + 30, 40, 130);
    let need = 0;
    for (let d = 8; d <= reach; d += 10) {
      const x = GS.P.x + fx2 * d, z = GS.P.z + fz * d;
      if (host.world.push(x, z, shh + 1, 2.6).hit) need = Math.max(need, 20);
      need = Math.max(need, host.world.groundAt(x, z, shh + 400) - shh + 3);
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
      biomeAt2(GS.P.x, GS.P.z);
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
      init_animals();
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
      init_world2();
      GS.collideSolids = collideSolids;
      GS.obstacleClearance = obstacleClearance;
      GS.reversing = false;
      GS.engThr = 0;
      GS.worldTick = worldTick;
    }
  });

  // games/goofy/ui/ui-2.js
  function syncScene(dt) {
    const ox = 0, oz = 0;
    const B3 = GS.onFoot ? GS.PK : GS.P, px_ = GS.P.x - ox, pz_ = GS.P.z - oz;
    if (GS.onFoot || !GS.started) {
      GS.car.position.set(B3.x - ox, B3.y, B3.z - oz);
      GS.car.rotation.set(GS.onFoot ? GS.PK.pitch : GS.pitchV, B3.yaw, GS.onFoot ? GS.PK.roll : GS.rollV);
    }
    skyGroup.position.set(px_, GS.P.y, pz_);
    if (GS.onFoot) {
      avatar.g.position.set(px_, GS.P.y, pz_);
      avatar.g.rotation.y = GS.P.yaw;
      avatar.g.visible = GS.camMode !== 0;
    } else avatar.g.visible = false;
    for (const T4 of traffic) {
      T4.g.position.set(T4.x - ox, T4.y, T4.z - oz);
      T4.g.rotation.set(T4.pitch, T4.yaw, 0);
    }
    if (GS.gabFaces.length) {
      const lum = 0.32 + 0.68 * GS.daylight;
      for (const f of GS.gabFaces) f.material.color.setScalar(lum);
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
    const hud = host.ctx.ui.hud;
    const spdH = Math.hypot(GS.P.vx, GS.P.vz);
    hud.set("speed", Math.round(spdH * 3.6));
    hud.set("nitro", GS.P.nit / 100);
    hud.set("cash", GS.money);
    const md = (GS.onFoot ? "\xC0 pied" : GS.flying ? "Vol" : GS.dashing ? "Turbo" : "Conduite") + (GS.cruise ? " \xB7 auto" : "");
    if (md !== lastMode || GS.biomeName !== lastBiome2) {
      lastMode = md;
      lastBiome2 = GS.biomeName;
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
    $("pg-money").textContent = fmt4(s.money === void 0 ? GOOFY.START_MONEY : s.money) + " $";
    $("pg-jump").textContent = fmt4(s.bestJump || 0) + " m";
    $("pg-cars").textContent = (s.cars ? s.cars.length : 0) + 1 + " / " + (total + 1);
    $("pg-biomes").textContent = (s.biomes ? s.biomes.length : 0) + " / " + BIOME_NAMES.length;
    $("pg-monsters").textContent = fmt4(s.mk || 0);
    $("pg-level").textContent = "Niveau " + GS.levelOf(s.points || 0) + " \xB7 " + fmt4(s.points || 0) + " pts";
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
    for (const o of tmp) {
      scene.remove(o);
    }
    clearParticles();
    flushParticles(0, 0);
    GS.setView(false);
  }
  var lastBiome2, lastMode, HELP, lastEggs, lastHurtOp, THEMES, skyBg, fmt4;
  var init_ui_2 = __esm({
    "games/goofy/ui/ui-2.js"() {
      init_shared();
      init_animals();
      init_bosses();
      init_cannon();
      init_foot();
      init_fx2();
      init_player_1();
      init_player_3();
      init_police();
      init_render2();
      init_traffic2();
      init_world2();
      init_config();
      init_vehicles();
      GS.panelPx = panelPx;
      addEventListener("resize", fitKeys);
      lastBiome2 = "";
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
      fmt4 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    }
  });

  // games/goofy/boot/boot.js
  function tick(dt) {
    if (GS.started) {
      step(dt);
      updateGoofy(dt);
      GS.tickProgress(dt);
      separateEnts();
    } else GS.time += dt * 0.3;
    if (GS.started) {
      fwd.x = -Math.sin(GS.P.yaw);
      fwd.z = -Math.cos(GS.P.yaw);
      host.world.update(camera.position, fwd, dt, GS.time, GS.daylight);
    }
    host.world.setWetness && 0;
    if (GS.started) updateSky(GS.time);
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
    GS.hudOn = true;
    GS.panelMode = 0;
    $("gshop").hidden = false;
    fitKeys();
  }
  function prepareMenu() {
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
  var fwd;
  var init_boot2 = __esm({
    "games/goofy/boot/boot.js"() {
      init_shared();
      init_animals();
      init_bosses();
      init_cannon();
      init_economy_2();
      init_fx2();
      init_people();
      init_player_1();
      init_player_2();
      init_player_3();
      init_player_4();
      init_police();
      init_render2();
      init_traffic2();
      init_ui_2();
      init_world2();
      fwd = { x: 0, z: -1 };
      GS.setMoney();
      GS.refreshShop();
      if (GS.levOn) paintCar2();
      {
        const sp = spawnPoint();
        GS.P.x = sp.x;
        GS.P.z = sp.z;
        GS.P.yaw = sp.yaw;
        GS.camYaw = 0;
        GS.P.y = Math.max(surfaceAt(sp.x, sp.z), WATER);
      }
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
      init_world2();
      init_render2();
      init_player_1();
      init_save2();
      init_tools();
      init_audio2();
      init_player_2();
      init_people();
      init_traffic2();
      init_fx2();
      init_animals();
      init_economy_1();
      init_bosses();
      init_economy_2();
      init_gabriel();
      init_player_3();
      init_police();
      init_foot();
      init_cannon();
      init_economy_3();
      init_ui_1();
      init_player_4();
      init_ui_2();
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
      init_world();
      M = null;
      game_default = defineGame({
        id: "goofy",
        title: "Goofy",
        saveSchema: 1,
        // Goofy repart de zéro : pas de reprise de la sauvegarde de la v17 (décision de Noé).
        bindings: { pause: ["Escape", "p"] },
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
          const qp = new URLSearchParams(location.search).get("q"), tn = ctx3.perf.tier.viewDistance;
          host.world = createWorld(ctx3, { quality: ["max", "standard", "light"].includes(qp) ? qp : tn >= 700 ? "max" : tn >= 400 ? "standard" : "light" });
          await host.world.load(null, { x: 0, z: -400, r: Math.min(420, tn * 0.85) });
          M = await Promise.resolve().then(() => (init_modules(), modules_exports));
          await host.world.prebuild(GS.P.x, GS.P.z, Math.min(420, tn * 0.85), null);
          host.world.loadRest();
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
  boot(() => Promise.resolve().then(() => (init_game(), game_exports)), { gameId: "goofy", title: "Goofy" });
})();
