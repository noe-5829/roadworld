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
  function ensureTheme(ctx, fallback) {
    if (document.body.dataset.theme) return;
    const id = ctx && ctx.game && ctx.game.id || fallback;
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
  function createBanknotes(ctx) {
    let active = 0;
    const reduced = () => !!(ctx.settings && ctx.settings.get && ctx.settings.get("reducedMotion"));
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
        const P = (x, y, ry, s, o) => ({ transform: `translate(${x}px,${y}px) perspective(500px) rotateY(${ry}deg) scale(${s})`, opacity: o });
        const a = b.animate([
          { ...P(0, 0, 0, 0.5, 0), offset: 0, easing: "ease-out" },
          { ...P(side * 0.6, -hop, 270, 1, 1), offset: 0.14, easing: "ease-in" },
          { ...P(side, 0, 540, 1, 1), offset: 0.3, easing: "ease-out" },
          { ...P(side * 1.15, -hop * 0.35, 720, 1, 1), offset: 0.4, easing: "ease-in" },
          { ...P(side * 1.25, 0, 900, 1, 1), offset: 0.48 },
          { ...P(side * 1.25, 0, 900, 1, 1), offset: 0.6, easing: "steps(8, end)" },
          { ...P(tx, ty, 1620, 0.45, 1), offset: 0.98 },
          { ...P(tx, ty, 1620, 0.45, 0), offset: 1 }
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
    const keys = rest.split(" \xB7 ").map((part) => KEY.exec(part));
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
  function createHud(ctx) {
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
        const score = mkScore(), cash = mkCash(), map = mkMap(), slots = mkSlots(), lamps = mkLamps(6), timer2 = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint();
        Object.assign(refs, { score, map, slots, lamps, timer: timer2, action: act, health, speed, ammo, nitro, hint });
        return [
          h("div", { class: "a-tl" }, map, h("div", { class: "h-info" }, score, cash), slots),
          h("div", { class: "a-tc" }, lamps),
          h("div", { class: "a-tr" }, timer2),
          h("div", { class: "a-br" }, act),
          mkDock(health, speed, ammo, nitro),
          hint
        ];
      },
      libre() {
        const cash = mkCash(), map = mkMap(), timer2 = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), nitro = mkNitro(), hint = mkHint(), slots = mkSlots();
        Object.assign(refs, { map, timer: timer2, action: act, health, speed, nitro, hint, slots, lamps: mkLamps() });
        act.classList.add("rw-btn--small");
        return [h("div", { class: "l-tl" }, map), h("div", { class: "l-tr" }, cash, timer2), mkDock(health, speed, null, nitro), h("div", { class: "l-br" }, act), hint];
      },
      goofy() {
        const cash = mkCash(), score = mkScore(), lamps = mkLamps(5), timer2 = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint(), map = mkMap(), slots = mkSlots();
        const sign = h("div", { class: "g-sign rw-pixel-text" }, h("span", { text: "Plaines" }), h("span", { text: "Conduite" }));
        const cnt = (cls, ic) => {
          const v = h("b", { class: "rw-num", text: "0" });
          return { v, el: h("div", { class: "g-c " + cls, html: icon(ic) }, v) };
        };
        const an = cnt("an", "heart"), ca = cnt("ca", "car"), pe = cnt("pe", "jump"), po = cnt("po", "siren");
        const help = h("ul", { class: "g-help" });
        const panel2 = h("aside", { class: "g-panel", attrs: { "aria-label": "Aide" } }, sign, h("div", { class: "g-counters" }, an.el, ca.el, pe.el, po.el), help, h("div", { class: "g-foot" }, "Touche ", h("kbd", { text: "H" }), " : masquer ce panneau"));
        Object.assign(refs, { panel: panel2, sign, counters: { animals: an.v, cars: ca.v, people: pe.v, police: po.v }, help, score, lamps, timer: timer2, action: act, health, speed, ammo, nitro, hint, map, slots });
        score.hidden = true;
        return [
          panel2,
          h("div", { class: "g-tc" }, lamps),
          h("div", { class: "g-top" }, cash, timer2),
          mkDock(health, speed, ammo, nitro),
          h("div", { class: "g-br" }, act),
          hint
        ];
      },
      minimal() {
        const cash = mkCash(), speed = mkSpeed(), hint = mkHint(), timer2 = mkTimer(), act = mkAction();
        Object.assign(refs, { speed, hint, timer: timer2, action: act, lamps: mkLamps(), slots: mkSlots(), health: mkHealth() });
        act.classList.add("rw-btn--small");
        return [h("div", { class: "m-tr" }, cash, timer2), h("div", { class: "m-br" }, speed, act), hint];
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
        const box = refs.slots;
        if (!box) return;
        list = Array.isArray(list) ? list : [];
        while (box.children.length < list.length) box.appendChild(h("div", { class: "h-slot" }, h("span"), h("b"), h("i")));
        while (box.children.length > list.length) box.lastChild.remove();
        list.forEach((it, i) => {
          const s = box.children[i], o = typeof it === "string" ? { icon: it } : it || {};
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
        const box = refs.map;
        if (!box) return;
        box.textContent = "";
        mini = null;
        if (!v) return;
        if (v.nodeType === 1) {
          v.classList.add("rw-pixel");
          box.appendChild(v);
          return;
        }
        if (typeof v === "function") {
          const c = h("canvas", { class: "rw-pixel" });
          c.width = c.height = 96;
          box.appendChild(c);
          const g = c.getContext("2d");
          mini = { v, g };
          minimapTimer = setInterval(() => {
            if (!document.hidden && !ctx.paused) mini.v(mini.g, 96, 96);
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
        ensureTheme(ctx, LAYOUT_THEME[layout]);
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
  var KEY, LAYOUT_THEME, clamp;
  var init_hud = __esm({
    "common/ui/hud.js"() {
      init_dom();
      init_icons();
      init_stars();
      init_money();
      KEY = /^((?:Échap|Espace|Maj|Tab|Entrée|ZQSD|[A-Z0-9])(?:\/(?:Maj|[A-Z0-9]))*) (.+)$/;
      LAYOUT_THEME = { arcade: "arcade", libre: "libre", goofy: "goofy" };
      clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    }
  });

  // common/ui/overlays.js
  function createOverlays(ctx) {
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
  function applyMotion(settings2) {
    document.documentElement.classList.toggle("rw-reduced", !!(settings2 && settings2.get && settings2.get("reducedMotion")));
  }
  function segment(options, current, onPick) {
    const wrap = h("div", { class: "rw-tabs", attrs: { role: "group" } });
    const btns = options.map(([v, label]) => {
      const b = h("button", { class: "rw-tab", attrs: { type: "button", "aria-pressed": String(v === current) }, text: label, on: { click: () => {
        onPick(v);
        btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      } } });
      return b;
    });
    btns.forEach((b) => wrap.appendChild(b));
    return wrap;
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
  function buildSettings(ctx, onBack, openControls) {
    const S = ctx.settings, tell = (t, k) => ctx.ui && ctx.ui.toast && ctx.ui.toast(t, { kind: k });
    const pct = (v) => Math.round(v * 100) + " %";
    const colA = h(
      "div",
      { class: "rw-col" },
      h("h2", { class: "rw-section", text: "Image" }),
      row("Qualit\xE9", segment(QUALITY, S.get("quality") || "auto", (v) => {
        S.set("quality", v);
        ctx.perf && ctx.perf.setQuality && ctx.perf.setQuality(v);
      })),
      row("Images max", segment(FPSCAP, S.get("fpsCap") == null ? 60 : S.get("fpsCap"), (v) => S.set("fpsCap", v))),
      row("R\xE9solution", ...slider(0.5, 1, 0.05, S.get("resolutionScale") || 1, (v) => S.set("resolutionScale", v), pct)),
      row("Compteur FPS", toggle(S.get("showFps"), (v) => S.set("showFps", v), "Afficher les images par seconde")),
      row("Plein \xE9cran", h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Plein \xE9cran", on: { click: () => {
        try {
          document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        } catch (e) {
        }
      } } })),
      row("Mouvement r\xE9duit", toggle(S.get("reducedMotion"), (v) => {
        S.set("reducedMotion", v);
        applyMotion(S);
      }, "Mouvement r\xE9duit"))
    );
    const colB = h("div", { class: "rw-col" });
    if (ctx.save) {
      const file = h("input", { type: "file", accept: "application/json,.json", hidden: true });
      const IMPORT_MAX = 2 * 1024 * 1024;
      const fail = (body) => ctx.ui && ctx.ui.modal ? ctx.ui.modal({ tone: "bad", title: "Sauvegarde impossible", body, actions: [{ label: "Fermer", kind: "primary" }] }) : tell(body, "bad");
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
        confirmModal(ctx, { title: "Remplacer ta partie ?", body: "La partie en cours sera remplac\xE9e par la sauvegarde import\xE9e.", actions: [
          { label: "Annuler", kind: "secondary" },
          { label: "Importer", kind: "danger", onPress: () => {
            let ok = false;
            try {
              ok = ctx.save.import(text) !== false;
            } catch (e) {
              ok = false;
            }
            if (!ok) return fail("La sauvegarde n\u2019a pas pu \xEAtre import\xE9e. Ta partie actuelle n\u2019a pas \xE9t\xE9 modifi\xE9e.");
            confirmModal(ctx, { title: "Sauvegarde import\xE9e", body: "Recharge la page pour reprendre avec cette sauvegarde.", actions: [{ label: "Recharger", onPress: () => location.reload() }] });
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
              ctx.save.flush && ctx.save.flush();
              download("roadworld-" + (ctx.game && ctx.game.id || "sauvegarde") + ".json", ctx.save.export());
              tell("Sauvegarde export\xE9e.", "good");
            } catch (e) {
              fail("L\u2019export a \xE9chou\xE9. Ta partie n\u2019a pas \xE9t\xE9 modifi\xE9e.");
            }
          } } }),
          h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Importer", on: { click: () => file.click() } }),
          h("button", { class: "rw-btn rw-btn--danger rw-btn--small", attrs: { type: "button" }, text: "Effacer", on: { click: () => confirmModal(ctx, { title: "Effacer la partie ?", body: "Tout ton avancement dans ce jeu sera perdu.", actions: [{ label: "Garder", kind: "secondary" }, { label: "Effacer", kind: "danger", onPress: () => {
            try {
              ctx.save.clear();
            } catch (e) {
              return fail("L\u2019effacement a \xE9chou\xE9 : le stockage du navigateur est indisponible. Ta partie n\u2019a pas \xE9t\xE9 effac\xE9e.");
            }
            location.reload();
          } }] }) } })
        ),
        file
      );
    }
    const resetBtn = h("button", { class: "rw-btn rw-btn--danger rw-btn--small", attrs: { type: "button" }, text: "R\xE9initialiser", on: { click: () => confirmModal(ctx, { title: "R\xE9initialiser les r\xE9glages ?", body: "Qualit\xE9, affichage et touches reviennent \xE0 leur valeur de d\xE9part.", actions: [{ label: "Annuler", kind: "secondary" }, { label: "R\xE9initialiser", kind: "danger", onPress: () => {
      S.reset();
      applyMotion(S);
      if (ctx.input && ctx.input.resetBindings) ctx.input.resetBindings();
      onBack && onBack();
    } }] }) } });
    const keysBtn = openControls && ctx.input && h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Touches", on: { click: openControls } });
    if (keysBtn) colB.append(h("div", { class: "rw-tabs rw-tabs--gap" }, keysBtn));
    if (ctx.save) colB.append(h("div", { class: "rw-tabs rw-tabs--gap-reset" }, resetBtn));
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
        ...ctx.save ? [] : [resetBtn],
        ...(ctx.hiddenSettingsEntries || []).map((e) => h("button", { class: "rw-hidden-entry", attrs: { type: "button", "aria-label": e.label || "Entr\xE9e discr\xE8te" }, on: { click: () => e.onOpen && e.onOpen() } }))
      )
    );
  }
  function describe(ctx) {
    const inp = ctx.input;
    if (!inp) return [];
    let d = inp.describe ? inp.describe() : inp.bindings ? inp.bindings() : {};
    if (Array.isArray(d)) return d.map((r) => ({ action: r.action || r.id, label: r.label, keys: r.keys || [] }));
    return Object.entries(d).map(([action, v]) => ({ action, label: v && v.label, keys: Array.isArray(v) ? v : v && v.keys || [] }));
  }
  function buildControls(ctx, onBack) {
    const list = h("div", { class: "rw-scroll" });
    let listening = null;
    const stop = () => {
      if (listening) {
        removeEventListener("keydown", listening.fn, true);
        listening = null;
      }
    };
    function save(action, keys) {
      ctx.input.rebind && ctx.input.rebind(action, keys);
    }
    const rawBindings = () => ctx.input && ctx.input.bindings ? ctx.input.bindings() : {};
    function render() {
      stop();
      clear(list);
      const rows = describe(ctx);
      if (!rows.length) list.appendChild(h("p", { class: "rw-note", text: "Aucune commande d\xE9clar\xE9e par ce jeu." }));
      const editable = !!(ctx.input && ctx.input.rebind);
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
      const idx = describe(ctx).findIndex((x) => x.action === r.action);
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
        const key2 = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const hit = Object.keys(rawBindings()).find((a) => a !== r.action && (rawBindings()[a] || []).includes(key2));
        const other = hit && (describe(ctx).find((x) => x.action === hit) || { action: hit, label: hit });
        save(r.action, [key2]);
        render();
        if (other && ctx.ui) ctx.ui.toast("Cette touche sert aussi \xE0 : " + (other.label || other.action), { kind: "bad" });
      };
      listening = { fn };
      addEventListener("keydown", fn, true);
    }
    render();
    const reset = ctx.input && ctx.input.resetBindings && h("button", { class: "rw-btn rw-btn--secondary rw-btn--small", attrs: { type: "button" }, text: "Touches par d\xE9faut", on: { click: () => {
      ctx.input.resetBindings();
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
  var init_settings = __esm({
    "common/ui/settings.js"() {
      init_dom();
      init_icons();
      QUALITY = [["auto", "Auto"], ["low", "Bas"], ["medium", "Moyen"], ["high", "\xC9lev\xE9"]];
      FPSCAP = [[30, "30"], [60, "60"], [0, "Libre"]];
      confirmModal = (ctx, o) => ctx.ui && ctx.ui.modal ? ctx.ui.modal(o) : o.actions.find((a) => a.kind === "danger").onPress();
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
      if (opts.onBack) el2.appendChild(h("button", { class: "rw-btn rw-btn--small rw-fiches-back", attrs: { type: "button" }, text: "Retour", on: { click: () => opts.onBack() } }));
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
        el2 = h("div", { class: "rw-screen rw-fiches", attrs: { role: "listbox" } });
        el2.addEventListener("wheel", (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            e.currentTarget.scrollLeft += e.deltaY;
          }
        }, { passive: false });
        root().appendChild(el2);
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
    const panel2 = h("div", { class: "rw-gs-stats" });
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
        const f = panel2.querySelector(".rw-gc-act:not([disabled])") || list.querySelector(".rw-gc.is-seen");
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
    const button2 = (label, can, onClick, after) => hover(h("button", {
      class: "rw-btn rw-btn--small " + (can ? "" : "rw-btn--secondary"),
      attrs: { type: "button", ...can ? {} : { disabled: "" } },
      text: label,
      on: { click: () => can && onClick() }
    }), after);
    function renderStats() {
      if (tab === "vehicules") return renderDetail();
      clear(panel2);
      const v = cur();
      const before = totals(v, equipOf());
      panel2.append(h("h3", { class: "rw-section", text: v ? v.name + (v.maxLevel ? " \xB7 niveau " + (v.level || 1) + "/" + v.maxLevel : "") : "Aucun v\xE9hicule" }), ...compareBars(before, preview || before));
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
                const a = panel2.querySelector(".rw-gc-act:not([disabled])");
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
      clear(panel2);
      const v = selected(), c = cur();
      if (!v) {
        panel2.append(h("h3", { class: "rw-section", text: "Aucun v\xE9hicule" }));
        return;
      }
      panel2.append(...vehicleSheetNodes({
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
        if (!e.owned) act = button2("Acheter " + fmt(e.price), g.cash >= e.price, () => apply(g.onBuyEquip && g.onBuyEquip(e), () => {
          e.owned = true;
          g.cash -= e.price;
        }), () => toggled(true));
        else if (!e.equipped) act = button2("\xC9quiper", true, () => apply(g.onEquip && g.onEquip(e, true), () => {
          e.equipped = true;
        }), () => toggled(true));
        else act = button2("Retirer", true, () => apply(g.onEquip && g.onEquip(e, false), () => {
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
      const T = [];
      if (g.vehicles && g.vehicles.length) T.push(["vehicules", "V\xE9hicules"]);
      if (g.equipment && g.equipment.length) T.push(["equipements", "\xC9quipements"]);
      if (articles) T.push(["articles", "Articles"]);
      for (const [id, label] of T) tabBar.append(h("button", { class: "rw-btn rw-btn--small" + (id === tab ? " is-current" : " rw-btn--secondary"), attrs: { type: "button", role: "tab" }, text: label, on: { click: () => {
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
      panel2.hidden = tab === "articles";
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
    return h("div", { class: "rw-gs" }, h("div", { class: "rw-gs-head" }, cashEl, tabBar), h("div", { class: "rw-gs-body" }, list, panel2));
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
  function createShop(ctx) {
    return {
      show(o = {}) {
        ctx.ui.modal({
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
  function createPause(ctx, overlays) {
    let el2 = null, card = null, tabBar = null, body = null, title = null, quit = null, current = "reprendre";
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
        const s = ctx.getShop ? ctx.getShop() : null;
        body.append(buildShopNode(s || { title: "Boutique", cash: 0, items: [] }));
      } else if (id === "commandes") {
        const list = ctx.getCommands ? ctx.getCommands() : null;
        body.append(list ? commandsNode(list) : buildControls(ctx, () => setTab(null)));
      } else if (id === "reglages") {
        body.append(buildSettings(ctx, () => setTab(null), () => setTab("commandes")));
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
          on: { click: () => t.action ? ctx.resume() : setTab(t.id) }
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
          actions: [{ label: "Rester", kind: "secondary" }, { label: "Quitter", kind: "danger", onPress: () => ctx.quitToMenu() }]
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
      el2 = h("div", { class: "rw-screen rw-dim" }, card);
      arrowNav(card);
      root().appendChild(el2);
    }
    return {
      open() {
        ensureTheme(ctx);
        if (!el2) build();
        el2.hidden = false;
        tabBar.hidden = false;
        title.textContent = "Pause";
        title.hidden = false;
        quit.hidden = false;
        for (const b of tabBar.children) if (b.dataset.tab === "boutique") b.hidden = !ctx.getShop;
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
        quit.hidden = true;
        const back = () => {
          if (onClose) {
            el2.hidden = true;
            onClose();
          } else this.open();
        };
        const settings2 = () => {
          title.textContent = "R\xE9glages";
          title.hidden = false;
          clear(body);
          body.append(buildSettings(ctx, back, keys));
        };
        const keys = () => {
          if (!onClose) {
            this.open();
            setTab("commandes");
            return;
          }
          clear(body);
          const list = ctx.getCommands ? ctx.getCommands() : null;
          title.textContent = "Touches";
          title.hidden = false;
          body.append(...list ? [commandsNode(list), h("button", { class: "rw-btn rw-btn--secondary", attrs: { type: "button" }, html: icon("back"), text: "Retour", on: { click: settings2 } })] : [buildControls(ctx, settings2)]);
          const first = body.querySelector("button");
          if (first) first.focus();
        };
        settings2();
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
      init_settings();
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
    const R = {};
    function thumb(it) {
      const t = it.thumb;
      if (t && t.nodeType === 1) return t;
      if (typeof t === "string") return h("img", { src: t, alt: "", class: "rw-pixel" });
      return h("span", { class: "g-ph", html: icon("car"), style: { color: it.locked ? "var(--rw-shade)" : cssColor(it.color) } });
    }
    function buildItems() {
      clear(R.car);
      items.forEach((it, i) => R.car.appendChild(h("button", { class: "g-car", attrs: { type: "button", "aria-label": it.name }, on: { click: () => select(i) } }, h("div", { class: "g-thumb" }, thumb(it)))));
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
      el2.style.setProperty("--g-bg", it.rarity ? r.color : "var(--rw-garage-bg)");
      setText(R.name, it.name);
      const cs = counts(), total = items.length, owned = items.filter((x) => !x.locked).length;
      setText(R.total, owned + "/" + total);
      for (const k in R.counts) setText(R.counts[k], cs[k]);
      [...R.car.children].forEach((b, i) => {
        const o = i - index;
        b.classList.toggle("is-far", Math.abs(o) > (el2.classList.contains("has-stage") ? 1 : 2));
        b.classList.toggle("is-sel", o === 0);
        b.style.setProperty("--o", o);
      });
      const hadFocus = R.sheet.contains(document.activeElement);
      const next = sheetFor(it);
      R.sheet.replaceWith(next);
      R.sheet = next;
      if (hadFocus) {
        const b = next.querySelector(".rw-gc-act:not([disabled])") || R.car.children[index];
        if (b) b.focus({ preventScroll: true });
      }
      const cur = it.color != null ? cssColor(it.color).toLowerCase() : null;
      R.pal.forEach((b) => b.classList.toggle("is-sel", b.dataset.c === cur));
    }
    function select(i) {
      const n = Math.max(0, Math.min(items.length - 1, i));
      if (n === index && R.ready) return;
      const onCar = document.activeElement && document.activeElement.matches(".g-car");
      index = n;
      R.ready = true;
      refresh();
      if (onCar) R.car.children[index].focus({ preventScroll: true });
      opts.onSelect && opts.onSelect(items[index], index);
    }
    function paint(c) {
      const it = items[index];
      if (!it || it.locked) return;
      it.color = c;
      refresh();
      opts.onPaint && opts.onPaint(it, c, R.pal.findIndex((b) => b.dataset.c === c));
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
        R.ready = false;
        const pal = o.palette || PALETTE;
        R.name = h("div", { class: "g-name rw-num" });
        R.sheet = h("div");
        if (opts.currentId == null && items[index]) opts = Object.assign({}, opts, { currentId: items[index].id });
        R.total = h("div", { class: "g-total rw-num" });
        R.car = h("div", { class: "g-carousel", attrs: { role: "listbox" } });
        R.counts = {};
        const chips = h("div", { class: "g-counts" }, Object.keys(COUNT_COLORS).map((k) => {
          const n = h("b", { class: "rw-num", text: "0" });
          R.counts[k] = n;
          return h("div", { class: "g-chip", style: { color: COUNT_COLORS[k] }, attrs: { title: RARITY[k].label } }, n, h("span", { html: icon("car") }));
        }));
        R.pal = pal.map((c) => {
          const k = cssColor(c).toLowerCase();
          return h("button", { class: "g-sw", data: { c: k }, style: { background: k }, attrs: { type: "button", "aria-label": "Couleur " + k }, on: { click: () => paint(k) } });
        });
        const play = h("button", { class: "rw-btn rw-btn--gray g-play", attrs: { type: "button", "aria-label": "Jouer" }, html: icon("play"), on: { click: () => opts.onPlay && opts.onPlay(items[index]) } }, "Jouer");
        const back = h("button", { class: "rw-btn rw-btn--gray g-back", attrs: { type: "button", "aria-label": "Retour" }, html: icon("back"), on: { click: () => opts.onBack && opts.onBack() } }, "Retour");
        const stage = h("div", { class: "g-stage" }, o.stage || null);
        el2 = h(
          "div",
          { class: "rw-screen rw-garage" + (o.stage ? " has-stage" : "") },
          h("div", { class: "g-head" }, R.name),
          R.total,
          stage,
          R.car,
          h(
            "aside",
            { class: "g-side" },
            h("div", { class: "g-box" }, chips),
            R.sheet,
            h("div", { class: "g-box g-pal" }, R.pal)
          ),
          play,
          back
        );
        root().appendChild(el2);
        buildItems();
        refresh();
        opts.onSelect && opts.onSelect(items[index], index);
        R.ready = true;
        const zoneNav = (e) => {
          const a = document.activeElement, k = e.key;
          if (!a || !el2.contains(a) || !k.startsWith("Arrow")) return false;
          const car = () => R.car.children[index], act = () => R.sheet.querySelector(".rw-gc-act:not([disabled])"), sw = R.pal.filter((x) => !x.hidden);
          const go = (t) => {
            if (t) t.focus({ preventScroll: true });
            return true;
          };
          if (a.matches(".g-car")) return k === "ArrowRight" ? go(act() || sw[0]) : k === "ArrowLeft" ? go(el2.querySelector(".g-back")) : false;
          if (a.matches(".rw-gc-act")) return k === "ArrowLeft" || k === "ArrowUp" ? go(car()) : k === "ArrowDown" ? go(sw[0]) : true;
          const i = sw.indexOf(a), cols = 13;
          if (i >= 0) {
            if (k === "ArrowLeft") return go(i % cols ? sw[i - 1] : car());
            if (k === "ArrowRight") return go(i % cols < cols - 1 ? sw[i + 1] : a);
            if (k === "ArrowUp") return go(i >= cols ? sw[i - cols] : act() || car());
            return go(sw[i + cols] || el2.querySelector(".g-play"));
          }
          if (a.matches(".g-play, .g-back")) return k === "ArrowUp" ? go(car()) : k === "ArrowDown" ? true : go(a.matches(".g-back") ? k === "ArrowRight" ? el2.querySelector(".g-play") : a : k === "ArrowLeft" ? el2.querySelector(".g-back") : act() || sw[0]);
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
        opts.onSelect && opts.onSelect(items[index], index);
      },
      // la scène montre de nouveau la voiture choisie (les vignettes viennent d'être redessinées)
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
        const L = [0.2, 0.34, 0.46, 0.58, 0.68, 0.78, 0.86];
        for (let r = 0; r < 7; r++) for (let c = 0; c < 13; c++) out.push(hex((c * 27 + 330) % 360, r === 0 ? 0.5 : 0.85, L[r]));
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
  var init_title = __esm({
    "common/ui/title.js"() {
      init_dom();
    }
  });

  // common/ui/padnav.js
  function topScope(doc = document) {
    const list = (q) => [...doc.querySelectorAll(q)].filter((e) => !e.matches(SKIP) && visible(e));
    const ui2 = list(SCOPES), all = ui2.length ? ui2 : list(PAGE_SCOPES);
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
  function createUI(ctx) {
    root();
    if (ctx.settings) {
      applyMotion(ctx.settings);
      ctx.events && ctx.events.on && ctx.events.on("settings:change", (e) => {
        if (!e || e.key === "reducedMotion" || e.key === "*") applyMotion(ctx.settings);
      });
    }
    const overlays = createOverlays(ctx);
    if (!ctx.padNav) ctx.padNav = createPadNav();
    const ui2 = {
      hud: createHud(ctx),
      pause: createPause(ctx, overlays),
      loading: overlays.loading,
      toast: overlays.toast,
      modal: overlays.modal,
      gameOver: overlays.gameOver,
      banknote: createBanknotes(ctx),
      // ---- ajouts rétro-compatibles ----
      card: createCard(),
      shop: createShop(ctx),
      garage: createGarage(),
      settings: {
        open(onClose) {
          ui2.pause.openSettings(onClose || (ctx.paused ? void 0 : () => {
          }));
        },
        // hors pause (écran-titre), « Retour » referme au lieu d'ouvrir la Pause
        /** Entrée discrète de l'écran des réglages (un petit carré presque invisible, en bas à droite). Réservée à Goofy (page de triche). */
        addHiddenEntry(entry) {
          (ctx.hiddenSettingsEntries = ctx.hiddenSettingsEntries || []).push(entry);
        }
      },
      controls: { open() {
        ui2.pause.openControls();
      } }
    };
    if (!ctx.ui) ctx.ui = ui2;
    return ui2;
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
      init_settings();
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
    let dirty = false, timer2 = 0;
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
        timer2 = setTimeout(() => {
          timer2 = 0;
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
      if (!timer2) timer2 = setTimeout(() => {
        timer2 = 0;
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
        clearTimeout(timer2);
        timer2 = 0;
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
      const raw = localStorage.getItem(KEY2);
      if (raw) {
        const j = JSON.parse(raw);
        if (j && typeof j === "object") for (const k of Object.keys(j)) s[k] = sanitize(k, j[k]);
      }
    } catch (e) {
    }
    let timer2 = 0;
    const persist = () => {
      timer2 = 0;
      try {
        localStorage.setItem(KEY2, JSON.stringify(s));
      } catch (e) {
      }
    };
    const later = () => {
      if (!timer2) timer2 = setTimeout(persist, 300);
    };
    const flushNow = () => {
      if (timer2) {
        clearTimeout(timer2);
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
        if (timer2) {
          clearTimeout(timer2);
        }
        persist();
      }
    };
  }
  var KEY2, QUALITIES, FPS_CAPS, systemReducedMotion, DEFAULTS, clone;
  var init_settings2 = __esm({
    "common/core/settings.js"() {
      KEY2 = "roadworld.settings.v1";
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
    function disposeObject(root2) {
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
      register(manifest, baseUrl = location.href) {
        for (const [id, e] of Object.entries(manifest)) registry.set(id, { ...e, url: new URL(e.url, baseUrl).href });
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
          else if (v.scene) disposeObject(v.scene);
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
      disposeObject,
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
  function createPerf(renderer, settings2, events, opts = {}) {
    const forced = ORDER.includes(opts.forceQuality) ? opts.forceQuality : null;
    const detected = ORDER.includes(opts.startTier) ? opts.startTier : "medium";
    const gpuName = opts.gpuName || "", appris = lireAppris(gpuName);
    let startTier = appris && ORDER.indexOf(appris) < ORDER.indexOf(detected) ? appris : detected, age = 0;
    let setting = settings2.get("quality");
    let auto = !forced && setting === "auto";
    let quality = forced || (auto ? startTier : ORDER.includes(setting) ? setting : startTier);
    let scale = Math.min(1, Math.max(MIN_SCALE, settings2.get("resolutionScale") || 1));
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
          settings2.set("quality", q);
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
    events.on("settings:change", ({ key: key2, value }) => {
      if (ownChange) return;
      if (key2 === "quality" && !forced && value !== (auto ? "auto" : quality)) applyQuality(value);
      else if (key2 === "resolutionScale" && typeof value === "number") {
        scale = Math.min(1, Math.max(MIN_SCALE, value));
        ceiling = Math.max(ceiling, scale);
        apply();
      } else if (key2 === "*") {
        setting = settings2.get("quality");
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
  function color(hex2) {
    const THREE = window.THREE;
    const c = new THREE.Color(hex2);
    return c.convertSRGBToLinear();
  }
  function setColor(target, hex2) {
    return target.set(hex2).convertSRGBToLinear();
  }
  function colorArray(hexes, out) {
    const THREE = window.THREE;
    const tmp = new THREE.Color();
    const arr = out || new Float32Array(hexes.length * 3);
    for (let i = 0; i < hexes.length; i++) {
      tmp.set(hexes[i]).convertSRGBToLinear();
      arr[i * 3] = tmp.r;
      arr[i * 3 + 1] = tmp.g;
      arr[i * 3 + 2] = tmp.b;
    }
    return arr;
  }
  function toScreenHex(threeColor) {
    const enc = (v) => {
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      return Math.round((v <= 31308e-7 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255);
    };
    return enc(threeColor.r) << 16 | enc(threeColor.g) << 8 | enc(threeColor.b);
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
    const { ctx, game, perf, input, overlay } = h2;
    let raf = 0, stopped = true;
    let last = 0, nextTick = 0, acc = 0, wasPaused = false;
    let dirty = true, lastPausedDraw = 0;
    const capMs = () => {
      if (ctx.paused) return PAUSE_CAP_MS;
      const cap = ctx.settings.get("fpsCap");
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
          ctx.paused ? ctx.resume() : ctx.pause();
        }
        if (!ctx.paused) {
          if (wasPaused) {
            wasPaused = false;
            acc = 0;
            perf.skipFrames(3);
          }
          perf.frame(dtMs);
          acc += dt * ctx.time.scale;
          let n = 0;
          while (acc >= STEP2 && n < MAX_STEPS) {
            acc -= STEP2;
            n++;
            ctx.time.now += STEP2;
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
        if (!ctx.paused || dirty || now - lastPausedDraw >= PAUSE_REDRAW_MS) {
          dirty = false;
          lastPausedDraw = now;
          ctx.renderer.render(ctx.scene, ctx.camera);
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
    let box = null;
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
      if (!box) {
        box = document.createElement("pre");
        box.style.cssText = "position:fixed;left:8px;bottom:8px;margin:0;padding:10px 12px;background:" + INK + ";color:" + ALERT + ";font:12px/1.4 monospace;z-index:99;max-width:min(90vw,820px);max-height:40vh;overflow:auto;white-space:pre-wrap;border:2px solid " + ALERT + ";cursor:pointer";
        box.title = "Cliquer pour fermer";
        box.addEventListener("click", () => {
          box.remove();
          box = null;
          lines.length = 0;
          seen.clear();
        });
        document.body.appendChild(box);
      }
      box.textContent = lines.map((l) => (l.n > 1 ? "(\xD7" + l.n + ") " : "") + l.msg).join("\n\n");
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
  function createOverlay(ctx, { force = false, debug = false } = {}) {
    let el2 = null, last = "", nextText = 0, nextMem = 0, mem = 0;
    const visible2 = () => force || !!ctx.settings.get("showFps");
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
      ctx.settings.set("showFps", !ctx.settings.get("showFps"));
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
        const p = ctx.perf, s = p.stats;
        if (now >= nextMem) {
          nextMem = now + 2e3;
          mem = estimateGpuMB(ctx.scene);
        }
        const cap = ctx.settings.get("fpsCap");
        const rows = [
          s.fps.toFixed(0).padStart(3) + " i/s   " + s.frameMs.toFixed(1) + " ms   (plafond " + (cap ? cap : "aucun") + ")",
          "appels " + s.drawCalls + "   triangles " + (s.triangles >= 1e3 ? (s.triangles / 1e3).toFixed(0) + " k" : s.triangles),
          "g\xE9om\xE9tries " + s.geometries + "   textures " + s.textures + "   GPU \u2248 " + mem.toFixed(0) + " Mo",
          "qualit\xE9 " + p.quality + (p.auto ? " (auto)" : "") + "   r\xE9solution \xD7" + p.resolutionScale.toFixed(2) + "   ratio " + ctx.renderer.getPixelRatio().toFixed(2)
        ];
        const heap = performance && performance.memory;
        if (heap) rows.push("m\xE9moire JS " + (heap.usedJSHeapSize / 1048576).toFixed(0) + " Mo");
        if (debug) {
          rows.push("GPU : " + (ctx.gpu.renderer || "inconnu") + (ctx.gpu.software ? " [logiciel]" : ""));
          rows.push("origine (" + ctx.origin.x + ", " + ctx.origin.z + ")   pause " + (ctx.paused ? "oui" : "non") + "   t\xE2ches " + p.pending);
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
    const settings2 = createSettings(events);
    const gpu = detectGpu();
    const saved = settings2.get("quality");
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
    const perf = createPerf(renderer, settings2, events, { forceQuality, startTier: gpu.tier, gpuName: gpu.renderer });
    let loader = null;
    const audio = createAudio(settings2, events, { getBuffer: (id) => loader && loader.get(id) });
    const origin = createOrigin(events);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2e3);
    loader = createLoader(renderer, { getScene: () => ctx.scene, getCamera: () => ctx.camera, schedule: perf.schedule, decodeAudio: audio.decode });
    let started = false, ctxLost = false, loop = null, resizePending = false;
    const invalidate = () => {
      if (loop) loop.invalidate();
    };
    const input = createInput(window, {
      lockElement: canvas,
      onRebind(action, keys) {
        const id = ctx.game ? ctx.game.id : opts.gameId;
        if (!id) return;
        const all = { ...settings2.get("keybinds") };
        const mine = { ...all[id] || {} };
        if (keys) mine[action] = keys;
        else delete mine[action];
        if (Object.keys(mine).length) all[id] = mine;
        else delete all[id];
        settings2.set("keybinds", all);
      },
      onPointerLock(locked) {
        if (!locked && started && !ctx.paused && !debug) ctx.pause();
      }
      // Échap libère la souris : ça vaut pause
    });
    const ctx = {
      apiVersion: API_VERSION,
      THREE,
      renderer,
      scene,
      camera,
      canvas,
      container,
      events,
      settings: settings2,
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
        ctx.camera = c;
        fitCamera();
        invalidate();
      },
      /** À appeler si tu modifies la scène PENDANT la pause (en pause le décor n'est redessiné que si nécessaire). Sans effet en jeu. */
      requestRender() {
        invalidate();
      },
      pause() {
        if (ctx.paused || ctx.noPause || !ctx.ui) return;
        ctx.paused = true;
        input.releaseAll();
        input.unlockPointer();
        if (ctx.save) ctx.save.flush();
        invalidate();
        ctx.ui.pause.open();
        events.emit("game:pause");
      },
      resume() {
        if (!ctx.paused) return;
        ctx.paused = false;
        ctx.ui.pause.close();
        if (loop) loop.resetTiming();
        events.emit("game:resume");
      },
      quitToMenu() {
        events.emit("game:quit");
        if (ctx.save) ctx.save.flush();
        settings2.flush();
        location.href = opts.menuUrl || "../../index.html";
      }
    };
    ctx.ui = createUI(ctx);
    const overlay = createOverlay(ctx, { force: showFpsNow || debug, debug });
    function fitCamera() {
      if (ctx.camera.isPerspectiveCamera) {
        ctx.camera.aspect = innerWidth / innerHeight;
        ctx.camera.updateProjectionMatrix();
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
      const c = settings2.get("fpsCap");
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
      renderer.setPixelRatio(renderer.getPixelRatio());
      if (loop) loop.resetTiming();
      events.emit("core:contextrestored");
    });
    addEventListener("blur", () => {
      if (started && !debug) ctx.pause();
    });
    document.addEventListener("visibilitychange", () => {
      if (loop) loop.resetTiming();
      if (document.hidden) {
        if (ctx.save) ctx.save.flush();
        if (started && !debug) ctx.pause();
      }
    });
    ctx.ui.loading.show(opts.title || "");
    try {
      const mod = await loadGame();
      const game = mod && mod.default;
      if (!game || typeof game.init !== "function" || typeof game.update !== "function") throw new Error("game.js doit faire \xAB export default defineGame({ id, title, init, update, \u2026 }) \xBB.");
      ctx.game = game;
      ctx.save = createSave(game.id || opts.gameId || "game", game.saveSchema || 1, game.saveMigrations || {}, { onError: (m) => ctx.log("sauvegarde :", m), legacy: game.legacySave });
      input.bind({ pause: ["Escape", "p"], ...game.bindings || {} });
      const mine = (settings2.get("keybinds") || {})[game.id];
      if (mine) {
        for (const [a, k] of Object.entries(mine)) if (a in input.bindings() && Array.isArray(k)) input.rebind(a, k, true);
      }
      if (game.register) await game.register(ctx);
      if (game.assets && game.assets.length) await loader.load(game.assets, (p) => ctx.ui.loading.progress(p));
      await game.init(ctx);
      ctx.ui.loading.hide();
      loop = createLoop({
        ctx,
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
      if (gpu.software) ctx.ui.toast("Acc\xE9l\xE9ration graphique d\xE9sactiv\xE9e : le jeu sera lent. Active l'acc\xE9l\xE9ration mat\xE9rielle du navigateur.", { kind: "bad", duration: 8e3 });
      if (debug) ctx.log("GPU :", gpu.renderer, "\xB7 palier de d\xE9part :", perf.quality, "\xB7 API", API_VERSION);
    } catch (e) {
      ctx.ui.loading.hide();
      showFatal("Impossible de lancer le jeu", banner.text(e));
      console.error("[roadworld]", e);
      return null;
    }
    return ctx;
  }
  var TIERS2;
  var init_boot = __esm({
    "common/core/boot.js"() {
      init_events();
      init_save();
      init_settings2();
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
  var core_exports = {};
  __export(core_exports, {
    API_VERSION: () => API_VERSION,
    boot: () => boot,
    color: () => color,
    colorArray: () => colorArray,
    createEventBus: () => createEventBus,
    createSave: () => createSave,
    createSettings: () => createSettings,
    defineGame: () => defineGame,
    setColor: () => setColor,
    toScreenHex: () => toScreenHex
  });
  function defineGame(def) {
    for (const k of ["id", "title", "init", "update"]) if (!def[k]) throw new Error("defineGame : \xAB " + k + " \xBB manquant");
    return def;
  }
  var init_core = __esm({
    "common/core/index.js"() {
      init_boot();
      init_events();
      init_settings2();
      init_save();
      init_api_version();
      init_color();
    }
  });

  // menu/menu.js
  init_ui();

  // menu/transition.js
  var panel = null;
  var timer = 0;
  function hideLeaving() {
    clearTimeout(timer);
    if (panel) {
      panel.remove();
      panel = null;
    }
  }
  function showLeaving(tile) {
    hideLeaving();
    panel = document.createElement("div");
    panel.className = "m-leave";
    panel.setAttribute("role", "status");
    panel.style.setProperty("--tile", getComputedStyle(tile).getPropertyValue("--tile"));
    const name = document.createElement("p"), sub = document.createElement("p");
    name.className = "m-leave-name";
    name.textContent = tile.querySelector(".m-name").textContent;
    sub.className = "m-leave-sub";
    sub.textContent = "Chargement\u2026";
    panel.append(name, sub);
    document.body.appendChild(panel);
    timer = setTimeout(hideLeaving, 2e4);
  }
  function watchLeaving(tiles2) {
    for (const tile of tiles2) {
      tile.querySelector("a.rw-btn").addEventListener("click", (e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        showLeaving(tile);
      });
    }
    addEventListener("pageshow", (e) => {
      if (e.persisted) hideLeaving();
    });
    addEventListener("keydown", (e) => {
      if (e.key === "Escape") hideLeaving();
    });
  }

  // menu/nav.js
  var KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right" };
  var DIGIT = /^(?:Digit|Numpad)([1-3])$/;
  var OVER = "#rw-ui > .rw-screen:not([hidden]), .m-leave, dialog[open]";
  var FIRST_DELAY2 = 380;
  var REPEAT2 = 130;
  function createNav({ links: links2, actions }) {
    const root2 = document.documentElement;
    const covered = () => !!document.querySelector(OVER);
    const usable = (e) => !e.hidden && !e.disabled && e.getClientRects().length > 0;
    const centre = (e) => {
      const r = e.getBoundingClientRect();
      return r.left + r.width / 2;
    };
    let lastGame = links2[0];
    const useKeys = () => root2.classList.add("m-keys");
    addEventListener("pointermove", () => root2.classList.remove("m-keys"), { passive: true });
    function go(el2) {
      useKeys();
      el2.focus();
      if (links2.includes(el2)) lastGame = el2;
    }
    function move(dir) {
      const cur = document.activeElement, top = actions.filter(usable);
      const inTop = top.includes(cur), row2 = inTop ? top : links2, i = row2.indexOf(cur);
      if (dir === "left" || dir === "right") {
        const step = dir === "right" ? 1 : -1;
        go(i < 0 ? row2[step > 0 ? 0 : row2.length - 1] : row2[(i + step + row2.length) % row2.length]);
        return true;
      }
      if (i < 0) {
        go(lastGame);
        return true;
      }
      if (dir === "up" && !inTop && top.length) {
        go(top.reduce((a, b) => Math.abs(centre(b) - centre(cur)) < Math.abs(centre(a) - centre(cur)) ? b : a));
        return true;
      }
      if (dir === "down" && inTop) {
        go(lastGame);
        return true;
      }
      return false;
    }
    function closePanel() {
      const back = document.querySelector("#rw-ui > .rw-screen:not([hidden]) .rw-settings .rw-foot button");
      if (back && !document.querySelector(".rw-modal")) back.click();
    }
    addEventListener("keydown", (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        closePanel();
        return;
      }
      if (e.key === "Tab") {
        useKeys();
        return;
      }
      if (covered()) return;
      const digit = DIGIT.exec(e.code);
      if (digit) {
        if (e.repeat) return;
        const a = links2[Number(digit[1]) - 1];
        go(a);
        a.click();
        return;
      }
      const dir = KEYS[e.code];
      if (dir && move(dir)) e.preventDefault();
    });
    const next = { up: 0, down: 0, left: 0, right: 0, a: 0 };
    let raf = 0;
    const readPad = () => [...navigator.getGamepads ? navigator.getGamepads() : []].find((p) => p && p.connected) || null;
    function tick(now) {
      const pad = readPad();
      if (!pad) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
      const b = (n) => !!(pad.buttons[n] && pad.buttons[n].pressed), x = pad.axes[0] || 0, y = pad.axes[1] || 0;
      const down = { up: b(12) || y < -0.6, down: b(13) || y > 0.6, left: b(14) || x < -0.6, right: b(15) || x > 0.6, a: b(0) };
      const blocked = covered();
      for (const k in next) {
        if (!down[k]) {
          next[k] = 0;
          continue;
        }
        if (blocked) {
          next[k] = Infinity;
          continue;
        }
        if (now < next[k]) continue;
        next[k] = k === "a" ? Infinity : now + (next[k] ? REPEAT2 : FIRST_DELAY2);
        if (k !== "a") {
          move(k);
          continue;
        }
        const cur = document.activeElement;
        if (links2.includes(cur) || actions.includes(cur)) {
          useKeys();
          cur.click();
        } else go(lastGame);
      }
    }
    const start = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("gamepadconnected", start);
    if (readPad()) start();
  }

  // menu/credits.js
  init_ui();

  // menu/credits-data.js
  var CREDITS = [
    {
      "title": "Mod\xE8les 3D",
      "lines": [
        {
          "author": "Quaternius",
          "licence": "CC0 1.0",
          "items": [
            "Realistic Car Pack",
            "50 LowPoly Guns (fusil d'assaut n\xB0 1), repris en GLB de https://github.com/Touhid-HZ/shooter-asset-library",
            "Ultimate Nature Pack",
            "Simple Nature Pack",
            "Textured Stylized Trees",
            "Farm Buildings",
            "Medieval Village Pack",
            "Train Pack",
            "Ultimate Animated Animals",
            "Farm Animals",
            "Dinosaur Animated Pack",
            "Public Transport Pack"
          ]
        },
        {
          "author": "Kenney",
          "licence": "CC0 1.0",
          "items": [
            "City Kit (Roads) 2.2",
            "City Kit (Suburban) 2.0",
            "Nature Kit"
          ]
        }
      ]
    },
    {
      "title": "Polices",
      "lines": [
        {
          "author": "The Silkscreen Project Authors",
          "licence": "SIL OFL 1.1",
          "items": [
            "Silkscreen Regular"
          ]
        },
        {
          "author": "The Pixelify Sans Project Authors",
          "licence": "SIL OFL 1.1",
          "items": [
            "Pixelify Sans Medium"
          ]
        }
      ]
    },
    {
      "title": "Code",
      "lines": [
        {
          "author": "mrdoob et contributeurs",
          "licence": "MIT",
          "items": [
            "Three.js r128",
            "GLTFLoader"
          ]
        },
        {
          "author": "Arseny Kapoulkine",
          "licence": "MIT",
          "items": [
            "meshoptimizer"
          ]
        }
      ]
    }
  ];
  var LICENCES_MIT = [{ "name": "Three.js", "text": 'The MIT License\n\nCopyright \xA9 2010-2021 three.js authors\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in\nall copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN\nTHE SOFTWARE.' }, { "name": "meshoptimizer", "text": 'MIT License\n\nCopyright (c) 2016-2026 Arseny Kapoulkine\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.' }];

  // menu/credits.js
  function el(tag, attrs, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    node.append(...kids.flat());
    return node;
  }
  var button = (cls, onClick, ...kids) => {
    const b = el("button", { class: cls, type: "button" }, ...kids);
    b.addEventListener("click", onClick);
    return b;
  };
  function showCredits(onBack) {
    const card = document.querySelector("#rw-ui .rw-pause"), body = card && card.querySelector(".m-pause-body");
    if (!body) return;
    const section = (title, ...kids) => el("section", { class: "m-credit" }, el("h2", { class: "rw-section" }, title), ...kids);
    const sections = CREDITS.map((s) => section(s.title, s.lines.map((l) => el("p", null, el("b", null, l.author), " \xB7 " + l.licence + " : " + l.items.join(", ")))));
    sections.push(section("Dessins", el("p", null, "Logo, ic\xF4ne, vignettes, pictogrammes et d\xE9cor de l\u2019accueil : faits pour Road World.")));
    const full = el("pre", { class: "m-licence", tabindex: "0" }, LICENCES_MIT.map((l) => l.name + "\n\n" + l.text).join("\n\n\u2014\u2014\u2014\n\n"));
    full.hidden = true;
    const list = el("div", { class: "m-credits" }, sections, full);
    const toggle2 = button("rw-btn rw-btn--secondary rw-btn--small", () => {
      full.hidden = !full.hidden;
      toggle2.setAttribute("aria-expanded", String(!full.hidden));
      if (!full.hidden) full.scrollIntoView({ block: "nearest" });
    }, "Licence MIT");
    toggle2.setAttribute("aria-expanded", "false");
    const back = button("rw-btn rw-btn--secondary", onBack);
    back.innerHTML = icon("back");
    back.append("Retour");
    card.querySelector(".rw-title").textContent = "Cr\xE9dits";
    body.replaceChildren(el("div", { class: "rw-settings", style: "display:contents" }, list, el("div", { class: "rw-foot" }, back, toggle2)));
    back.focus();
  }

  // menu/reglages.js
  var ready = null;
  function memoryStore() {
    const s = { quality: "auto", resolutionScale: 1, showFps: false, reducedMotion: false };
    return { get: (k) => s[k], set(k, v) {
      s[k] = v;
    }, all: () => s, reset() {
    } };
  }
  function applyMotion2(settings2) {
    document.documentElement.classList.toggle("rw-reduced", !!settings2.get("reducedMotion"));
  }
  function loadSettings() {
    if (!ready) ready = (async () => {
      let make = memoryStore;
      try {
        const core = await Promise.resolve().then(() => (init_core(), core_exports));
        if (core.createSettings && core.createEventBus) make = () => core.createSettings(core.createEventBus());
      } catch (e) {
      }
      let store2 = make();
      const settings2 = {
        get: (k) => store2.get(k),
        set: (k, v) => store2.set(k, v),
        all: () => store2.all(),
        reset: () => store2.reset(),
        defaults: () => store2.defaults ? store2.defaults() : {},
        flush: () => store2.flush && store2.flush()
      };
      addEventListener("pageshow", (e) => {
        if (e.persisted) {
          store2 = make();
          applyMotion2(settings2);
        }
      });
      return settings2;
    })();
    return ready;
  }

  // menu/menu.js
  var tiles = [...document.querySelectorAll(".m-tile")];
  var links = tiles.map((t) => t.querySelector("a.rw-btn"));
  if (location.protocol.startsWith("http")) {
    fetch(new URL("jeux.json", window.__RW_BASE + "menu/menu.js")).then((r) => r.json()).then((jeux) => {
      for (const t of tiles) {
        const j = jeux[t.dataset.game];
        if (!j || !j.url) continue;
        t.querySelector("a.rw-btn").setAttribute("href", new URL("../" + j.url, window.__RW_BASE + "menu/menu.js").href);
        if (j.note) t.querySelector(".m-art").insertAdjacentHTML("beforeend", '<span class="rw-tag m-tag-old">' + j.note.replace(/[<>&]/g, "") + "</span>");
      }
    }).catch(() => {
    });
  }
  watchLeaving(tiles);
  for (const t of tiles) {
    const a = t.querySelector("a.rw-btn"), outside = (e) => !e.target.closest("a, button");
    const newTab = () => window.open(a.href, "_blank", "noopener");
    t.addEventListener("click", (e) => {
      if (!outside(e)) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey) newTab();
      else a.click();
    });
    t.addEventListener("mousedown", (e) => {
      if (e.button === 1 && outside(e)) e.preventDefault();
    });
    t.addEventListener("auxclick", (e) => {
      if (e.button === 1 && outside(e)) newTab();
    });
  }
  var MAX_TILT = 4;
  var MAX_SHIFT_X = 8;
  var MAX_SHIFT_Y = 5;
  for (const t of tiles) {
    t.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      t.classList.add("is-tilting");
      t.style.setProperty("--ry", (x * 2 * MAX_TILT).toFixed(2) + "deg");
      t.style.setProperty("--rx", (-y * 2 * MAX_TILT).toFixed(2) + "deg");
      t.style.setProperty("--ix", (x * 2 * MAX_SHIFT_X).toFixed(1) + "px");
      t.style.setProperty("--iy", (y * 2 * MAX_SHIFT_Y).toFixed(1) + "px");
    });
    t.addEventListener("pointerleave", () => {
      t.classList.remove("is-tilting");
      for (const [k, v] of [["--rx", "0deg"], ["--ry", "0deg"], ["--ix", "0px"], ["--iy", "0px"]]) t.style.setProperty(k, v);
    });
  }
  var ui = null;
  var settings = null;
  loadSettings().then((s) => applyMotion2(s));
  async function openSettings() {
    settings = await loadSettings();
    if (!ui) ui = createUI({ settings, paused: false, resume() {
    }, quitToMenu() {
    } });
    showSettings();
  }
  function showSettings() {
    ui.settings.open(() => {
      ui.pause.close();
      applyMotion2(settings);
      openBtn.focus();
    });
    const foot = document.querySelector("#rw-ui .rw-settings .rw-foot");
    if (!foot) return;
    const credits = document.createElement("button");
    credits.type = "button";
    credits.className = "rw-btn rw-btn--secondary rw-btn--small m-credits-btn";
    credits.textContent = "Cr\xE9dits";
    credits.addEventListener("click", () => showCredits(() => {
      showSettings();
      document.querySelector(".m-credits-btn").focus();
    }));
    foot.insertBefore(credits, foot.children[1] || null);
  }
  var openBtn = document.getElementById("open-settings");
  openBtn.addEventListener("click", openSettings);
  createNav({ links, actions: ["offline-btn", "zip-btn", "cancel-btn", "open-settings"].map((id) => document.getElementById(id)) });
})();
