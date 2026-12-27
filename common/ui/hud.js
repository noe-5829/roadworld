// HUD : mises en page 'arcade' | 'libre' | 'goofy' | 'minimal'. ui.hud.set(clé, valeur) n'écrit dans le DOM que si la valeur change.
import { h, root, setText, setVar, setClass, ensureTheme } from './dom.js';
import { icon } from './icons.js';
import { createStars } from './stars.js';
import { createOdometer } from './money.js';

// Aide « touches » : « Z/S avancer · Espace frein · … » (3 au moins) devient des pastilles touche + action. Tout autre texte reste tel quel.
const KEY = /^((?:Échap|Espace|Maj|Tab|Entrée|ZQSD|[A-Z0-9])(?:\/(?:Maj|[A-Z0-9]))*) (.+)$/;
function parseKeys(text) {
  let rest = String(text), title = '';
  const m = /^([^:·]{2,20}) : (.+)$/.exec(rest);
  if (m) { title = m[1]; rest = m[2]; }
  const keys = rest.split(' · ').map((part) => KEY.exec(part));
  return keys.length >= 3 && keys.every(Boolean) ? { title, keys: keys.map((k) => [k[1], k[2]]) } : null;
}

const LAYOUT_THEME = { arcade: 'arcade', libre: 'libre', goofy: 'goofy' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Égalité structurelle : objets et tableaux champ par champ ; nœuds DOM et fonctions par identité. */
function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || a.nodeType || b.nodeType) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (!same(a[k], b[k])) return false;
  return true;
}

export function createHud(ctx) {
  let el = null, layout = null, refs = {}, mini = null, minimapTimer = 0;
  const values = {};          // dernière valeur donnée pour chaque clé (réappliquée si on remonte une autre mise en page)
  const handlers = { action: null };

  // ---- fabrique des morceaux ----
  // Étoiles de police : composant commun (stars.js). Goofy 5, Arcade 6 ; Libre n'en affiche pas (CSS).
  const starApi = new WeakMap();                         // élément → API de createStars
  const mkLamps = (max = 6) => { const st = createStars({ max }); st.el.classList.add('h-lamps'); starApi.set(st.el, st); return st.el; };
  const mkMap = () => h('div', { class: 'h-map' });
  const mkSlots = () => h('div', { class: 'h-slots' });
  const mkAction = () => {
    const b = h('button', { class: 'rw-btn rw-btn--square h-action', attrs: { type: 'button', 'aria-label': 'Action' }, hidden: true });
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('is-down'); handlers.action && handlers.action(); });
    const up = () => b.classList.remove('is-down');
    b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
    return b;
  };
  const mkScore = () => h('div', { class: 'h-score rw-num', text: '0' });
  const mkCash = () => { const od = createOdometer(); refs.odometer = od; return h('div', { class: 'h-cash', data: { hudCash: '1' } }, od.el); };
  const mkTimer = () => h('div', { class: 'h-timer rw-num', hidden: true });
  const mkHealth = () => h('div', { class: 'h-health is-full', hidden: true }, h('span', { class: 'h-tt', text: 'VIE' }), h('div', { class: 'rw-bar rw-bar--ticks' }, h('i')));
  const mkSpeed = () => h('div', { class: 'h-speed rw-num', hidden: true });
  const mkAmmo = () => h('div', { class: 'h-ammo rw-num', hidden: true });
  const mkNitro = () => h('div', { class: 'g-bar', hidden: true }, h('span', { class: 'h-tt', text: 'NITRO' }), h('div', { class: 'rw-bar', style: { '--c': 'var(--rw-sky)' } }, h('i')));
  const mkHint = () => h('div', { class: 'h-hint', hidden: true });
  // Rangée basse commune aux trois jeux : VIE à gauche · vitesse (et munitions) au centre · NITRO à droite, mêmes dimensions.
  // Une jauge non utilisée garde sa place (invisible) : la rangée reste symétrique.
  const mkDock = (health, speed, ammo, nitro) => h('div', { class: 'h-dock' }, health, h('div', { class: 'h-mid' }, speed, ammo), nitro);

  const BUILD = {
    arcade() {
      const score = mkScore(), cash = mkCash(), map = mkMap(), slots = mkSlots(), lamps = mkLamps(6), timer = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint();
      Object.assign(refs, { score, map, slots, lamps, timer, action: act, health, speed, ammo, nitro, hint });
      return [
        h('div', { class: 'a-tl' }, map, h('div', { class: 'h-info' }, score, cash), slots),
        h('div', { class: 'a-tc' }, lamps),
        h('div', { class: 'a-tr' }, timer),
        h('div', { class: 'a-br' }, act),
        mkDock(health, speed, ammo, nitro), hint,
      ];
    },
    libre() {
      const cash = mkCash(), map = mkMap(), timer = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), nitro = mkNitro(), hint = mkHint(), slots = mkSlots();
      Object.assign(refs, { map, timer, action: act, health, speed, nitro, hint, slots, lamps: mkLamps() });
      act.classList.add('rw-btn--small');
      return [h('div', { class: 'l-tl' }, map), h('div', { class: 'l-tr' }, cash, timer), mkDock(health, speed, null, nitro), h('div', { class: 'l-br' }, act), hint];
    },
    goofy() {
      const cash = mkCash(), score = mkScore(), lamps = mkLamps(5), timer = mkTimer(), act = mkAction(), health = mkHealth(), speed = mkSpeed(), ammo = mkAmmo(), nitro = mkNitro(), hint = mkHint(), map = mkMap(), slots = mkSlots();
      const sign = h('div', { class: 'g-sign rw-pixel-text' }, h('span', { text: 'Plaines' }), h('span', { text: 'Conduite' }));
      const cnt = (cls, ic) => { const v = h('b', { class: 'rw-num', text: '0' }); return { v, el: h('div', { class: 'g-c ' + cls, html: icon(ic) }, v) }; };
      const an = cnt('an', 'heart'), ca = cnt('ca', 'car'), pe = cnt('pe', 'jump'), po = cnt('po', 'siren');
      const help = h('ul', { class: 'g-help' });
      const panel = h('aside', { class: 'g-panel', attrs: { 'aria-label': 'Aide' } }, sign, h('div', { class: 'g-counters' }, an.el, ca.el, pe.el, po.el), help, h('div', { class: 'g-foot' }, 'Touche ', h('kbd', { text: 'H' }), ' : masquer ce panneau'));
      Object.assign(refs, { panel, sign, counters: { animals: an.v, cars: ca.v, people: pe.v, police: po.v }, help, score, lamps, timer, action: act, health, speed, ammo, nitro, hint, map, slots });
      score.hidden = true;
      return [
        panel,
        h('div', { class: 'g-tc' }, lamps),
        h('div', { class: 'g-top' }, cash, timer),
        mkDock(health, speed, ammo, nitro),
        h('div', { class: 'g-br' }, act), hint,
      ];
    },
    minimal() {
      const cash = mkCash(), speed = mkSpeed(), hint = mkHint(), timer = mkTimer(), act = mkAction();
      Object.assign(refs, { speed, hint, timer, action: act, lamps: mkLamps(), slots: mkSlots(), health: mkHealth() });
      act.classList.add('rw-btn--small');
      return [h('div', { class: 'm-tr' }, cash, timer), h('div', { class: 'm-br' }, speed, act), hint];
    },
  };

  // ---- application des valeurs ----
  const APPLY = {
    score: (v) => refs.score && setText(refs.score, Math.floor(Number(v) || 0)),
    cash: (v) => refs.odometer && refs.odometer.set(v),
    timer(v) {
      const t = refs.timer; if (!t) return;
      t.hidden = v == null;
      if (v == null) return;
      const txt = typeof v === 'number' ? String(Math.max(0, Math.floor(v))) : String(v);
      if (t.dataset.v === txt) return;
      t.dataset.v = txt; t.textContent = '';
      t.append(txt, h('small', { text: typeof v === 'number' ? 's' : '' }));
    },
    /** Niveau de recherche : un nombre (0 à max) ou { level, searching } ; searching fait clignoter les étoiles. */
    wanted(v) {
      const st = refs.lamps && starApi.get(refs.lamps); if (!st) return;
      const level = v && typeof v === 'object' ? v.level : v;
      st.set(level, !!(v && typeof v === 'object' && v.searching));
    },
    health(v) {
      const hb = refs.health; if (!hb) return;
      const p = clamp(Number(v), 0, 1);
      hb.hidden = !(v != null);
      setClass(hb, 'is-full', p >= 1);
      const bar = hb.querySelector('.rw-bar');             // la barre suit le titre VIE
      setVar(bar.firstChild, '--v', p.toFixed(3));
      setClass(bar, 'is-low', p < 0.3);
    },
    speed(v) {
      const s = refs.speed; if (!s) return;
      s.hidden = v == null;
      if (v == null) return;
      const n = String(Math.round(Number(v) || 0));
      if (s.dataset.v === n) return;
      s.dataset.v = n; s.textContent = ''; s.append(n);
    },
    ammo(v) { const a = refs.ammo; if (!a) return; a.hidden = v == null; if (v != null) setText(a, typeof v === 'object' ? `${v.mag} / ${v.total}` : v); },
    nitro(v) { const n = refs.nitro; if (!n) return; n.hidden = v == null; if (v != null) setVar(n.lastChild.firstChild, '--v', clamp(Number(v), 0, 1).toFixed(3)); },
    hint(v) {
      const e = refs.hint; if (!e) return; e.hidden = !v;
      if (!v || e._raw === v) return;
      e._raw = v;
      const p = parseKeys(v);
      e.classList.toggle('is-keys', !!p);
      if (!p) { e.textContent = v; return; }
      e.textContent = '';
      if (p.title) e.append(h('b', { class: 'h-key-title', text: p.title }));
      for (const [k, label] of p.keys) e.append(h('span', { class: 'h-key' }, h('kbd', { text: k }), h('span', { text: label })));
    },
    slots(list) {
      const box = refs.slots; if (!box) return;
      list = Array.isArray(list) ? list : [];
      while (box.children.length < list.length) box.appendChild(h('div', { class: 'h-slot' }, h('span'), h('b'), h('i')));
      while (box.children.length > list.length) box.lastChild.remove();
      list.forEach((it, i) => {
        const s = box.children[i], o = typeof it === 'string' ? { icon: it } : it || {};
        const ic = s.firstChild;
        if (ic.dataset.k !== (o.icon || o.label || '')) { ic.dataset.k = o.icon || o.label || ''; ic.innerHTML = o.icon ? icon(o.icon) : ''; if (!o.icon && o.label) ic.textContent = o.label; }
        setText(s.children[1], o.count != null ? o.count : '');
        setVar(s.lastChild, '--cd', clamp(Number(o.cooldown) || 0, 0, 1).toFixed(2));
      });
    },
    minimap(v) {
      if (minimapTimer) { clearInterval(minimapTimer); minimapTimer = 0; }
      const box = refs.map; if (!box) return;
      box.textContent = ''; mini = null;
      if (!v) return;
      if (v.nodeType === 1) { v.classList.add('rw-pixel'); box.appendChild(v); return; }
      if (typeof v === 'function') {                                    // fn(ctx2d, largeur, hauteur), appelée ~8 fois par seconde
        const c = h('canvas', { class: 'rw-pixel' }); c.width = c.height = 96; box.appendChild(c);
        const g = c.getContext('2d'); mini = { v, g };
        minimapTimer = setInterval(() => { if (!document.hidden && !ctx.paused) mini.v(mini.g, 96, 96); }, 125);
        v(g, 96, 96);
      }
    },
    action(v) {
      const b = refs.action; if (!b) return;
      handlers.action = v && v.onPress || null;
      b.hidden = !v;
      if (v && b.dataset.k !== (v.icon || '')) { b.dataset.k = v.icon || ''; b.innerHTML = icon(v.icon || 'fire'); }
      if (v && v.label) b.setAttribute('aria-label', v.label);
    },
    // ---- ajouts rétro-compatibles (Goofy) ----
    biome(v) { if (!refs.sign || !v) return; setText(refs.sign.firstChild, v.name || ''); setText(refs.sign.lastChild, v.mode || refs.sign.lastChild.textContent); if (v.tint) refs.panel.style.setProperty('--tint', v.tint); },
    counters(v) { if (!refs.counters || !v) return; for (const k in refs.counters) if (v[k] != null) setText(refs.counters[k], v[k]); },
    help(list) {
      const u = refs.help; if (!u) return;
      u.textContent = '';
      for (const r of list || []) u.appendChild(h('li', null, ...(r.keys || []).map((k) => h('kbd', { text: k })), h('span', { text: r.label || '' })));
    },
  };

  function applyAll() { for (const k in values) APPLY[k] && APPLY[k](values[k]); }
  const onKey = (e) => { if ((e.key === 'h' || e.key === 'H') && layout === 'goofy' && !/INPUT|TEXTAREA/.test(e.target.tagName) && !e.metaKey && !e.ctrlKey) api.panel(); };

  const api = {
    /** Monte la mise en page (remplace la précédente). Les valeurs déjà données sont réappliquées. */
    mount(layoutId = 'minimal') {
      api.unmount();
      layout = BUILD[layoutId] ? layoutId : 'minimal';
      ensureTheme(ctx, LAYOUT_THEME[layout]);
      refs = {};
      el = h('div', { class: 'rw-hud hud--' + layout }, BUILD[layout]());
      root().appendChild(el);
      addEventListener('keydown', onKey);
      applyAll();
    },
    /** Pose une valeur : score cash timer wanted health speed ammo slots minimap action (+ nitro hint biome counters help). */
    set(key, value) {
      if (key in values && same(values[key], value)) return;
      values[key] = value;
      if (el && APPLY[key]) APPLY[key](value);
    },
    unmount() {
      if (minimapTimer) { clearInterval(minimapTimer); minimapTimer = 0; }
      removeEventListener('keydown', onKey);
      if (el) el.remove();
      el = null; refs = {}; layout = null;
    },
    /** Mode photo : masque tout le HUD (true/false, sans argument = bascule). */
    photo(on) { if (el) setClass(el, 'is-photo', on == null ? !el.classList.contains('is-photo') : on); },
    /** Panneau d'aide de Goofy (true/false, sans argument = bascule). */
    panel(on) { if (el) setClass(el, 'is-panel-off', on == null ? !el.classList.contains('is-panel-off') : !on); },
    get layout() { return layout; },
  };
  return api;
}
