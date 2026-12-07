// Affichage des cascades : compteur de longueur de saut (en direct en l'air, figé à l'atterrissage), tricks, gain.
// Briques de common/ui : classes rw-num / rw-tag / rw-pop, jetons --rw-*, pictogrammes icon(), billets ui.banknote (facultatif).
// Les durées sont comptées en temps de jeu (instantané du tracker) : rien ne tourne en pause, aucun minuteur réel.
import { icon } from '../ui/index.js';

let cssDone = false;
function ensureCss() {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const href = new URL('./stunts.css', import.meta.url).href;
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
}
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function setText(node, t) { t = String(t); if (node.textContent !== t) node.textContent = t; }
const ICONS = { barrelRoll: 'bolt', backflip: 'jump', frontflip: 'jump', spin: 'star', twoWheels: 'car', perfectLanding: 'check' };

/**
 * @param {object} ctx  contexte du jeu (ctx.ui.banknote est utilisé si banknotes: true)
 * @param {object} tracker  résultat de createStuntTracker (le HUD s'y abonne : le jeu n'appelle rien d'autre que tracker.update)
 * @param {object} [opts]
 * @param {'top'|'left'|'right'} [opts.position='top']  emplacement (haut-centre par défaut, sous les lampes de recherche)
 * @param {boolean} [opts.banknotes=false]  lancer des billets vers le compteur d'argent à l'atterrissage (si le jeu n'en lance pas déjà)
 * @param {Element} [opts.parent]  où l'insérer (défaut : #rw-ui)
 */
export function createStuntHud(ctx, tracker, opts = {}) {
  ensureCss();
  const H = tracker.config.hud, unit = H.unit || 'm';
  const parent = opts.parent || document.getElementById('rw-ui') || document.body;
  const root = el('div', 'rw-stunt'); root.dataset.state = 'idle'; root.dataset.pos = opts.position || 'top'; root.hidden = true;
  root.setAttribute('aria-live', 'off');
  const tags = el('div', 'rw-stunt__tags'), tagMain = el('span', 'rw-tag rw-stunt__tag'), tagTier = el('span', 'rw-tag'), tagNote = el('span', 'rw-tag');
  tagMain.innerHTML = icon('jump') + '<span>Saut</span>'; tagTier.hidden = tagNote.hidden = true;
  tags.append(tagMain, tagTier, tagNote);
  const distBox = el('div', 'rw-stunt__dist rw-num'), distNum = document.createTextNode('0'), distUnit = el('small', null, unit);
  distBox.append(distNum, distUnit);
  const gain = el('div', 'rw-stunt__gain rw-num'); gain.hidden = true;
  const main = el('div', 'rw-stunt__main'); main.append(tags, distBox, gain);
  const feed = el('ul', 'rw-stunt__feed');
  root.append(main, feed);
  parent.appendChild(root);

  let state = 'idle', until = 0, clock = 0, jumpId = 0, best = 0, visible = true, lastDist = '', tierKey = '', noteKey = '', pops = 0;
  const items = [];            // { key, li, label, pts, expire, flip }
  const byKey = new Map();

  function show(s) {
    if (state === s) return;
    state = s; root.dataset.state = s; root.hidden = !visible || s === 'idle';
    if (s === 'idle') { while (items.length) dropItem(0); }
  }
  function dropItem(i) { const it = items.splice(i, 1)[0]; it.li.remove(); byKey.delete(it.key); }
  function setTier(distance) {
    let t = null; for (const x of H.tiers) if (distance >= x.min) t = x;
    const k = t ? t.label : ''; if (k === tierKey) return; tierKey = k;
    tagTier.hidden = !t; if (t) { tagTier.className = 'rw-tag rw-tag--' + t.rarity; tagTier.textContent = t.label; }
  }
  function setNote(kind, text) {            // 'good' | 'bad' | 'legendary' | null
    const k = kind ? kind + text : ''; if (k === noteKey) return; noteKey = k;
    tagNote.hidden = !kind; if (kind) { tagNote.className = 'rw-tag rw-tag--' + kind; tagNote.textContent = text; }
  }
  function setDist(d) { const t = String(Math.max(0, Math.floor(d))); if (t !== lastDist) { lastDist = t; distNum.nodeValue = t; } }

  // un trick = une pastille ; un trick qui progresse (vrille 180° → 360°) met à jour sa pastille au lieu d'en ajouter
  function pushTrick(e) {
    const key = e.type === 'twoWheels' ? 'tw' + (++pops) : e.type + ':' + jumpId;
    let it = byKey.get(key);
    if (!it) {
      const li = el('li', 'rw-stunt__trick'), ic = el('span', 'rw-stunt__ic'), b = el('b'), p = el('i');
      ic.innerHTML = icon(ICONS[e.type] || 'star'); li.append(ic, b, p); feed.appendChild(li);
      it = { key, li, label: b, pts: p, expire: 0, flip: false }; byKey.set(key, it); items.push(it);
      while (items.length > 4) dropItem(0);
    } else { it.flip = !it.flip; it.li.style.animationName = it.flip ? 'rw-stunt-pop2' : 'rw-pop'; }
    setText(it.label, e.label); setText(it.pts, '+' + e.total);
    it.expire = state === 'air' ? Infinity : clock + H.trickTime;        // en vol, la pastille reste jusqu'à la réception
    if (state === 'idle') { until = clock + H.trickTime; show('tricks'); }
  }

  const offs = [
    tracker.on('jump', () => { jumpId++; setNote(null); gain.hidden = true; tierKey = '\0'; setDist(0); show('air'); }),
    tracker.on('trick', pushTrick),
    tracker.on('land', (e) => {
      const hadTricks = e.tricks.length > 0;
      if (!e.counted && !hadTricks && e.money === 0) { show('idle'); return; }
      setDist(e.distance); setTier(e.counted ? e.distance : 0);
      gain.hidden = e.money <= 0; if (e.money > 0) setText(gain, '+$' + e.money);
      if (e.bail) { setNote('bad', 'Raté'); for (const it of items) it.li.classList.add('is-lost'); }
      else if (e.record.distance && best > 0) setNote('legendary', 'Record');
      else if (e.perfect) setNote('good', 'Parfait');
      else setNote(null);
      if (e.counted) best = Math.max(best, e.distance);
      until = clock + H.holdTime; for (const it of items) it.expire = clock + H.trickTime;
      show('land');
      if (opts.banknotes && e.money > 0 && ctx && ctx.ui && ctx.ui.banknote) { const r = main.getBoundingClientRect(); ctx.ui.banknote({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, e.money); }
    }),
  ];
  const unobserve = tracker.observe((snap) => {
    clock = snap.clock;
    if (state === 'air') { if (!snap.confirmed) { show('idle'); } else { setDist(snap.distance); setTier(snap.distance); } }
    for (let i = items.length - 1; i >= 0; i--) if (clock >= items[i].expire) dropItem(i);
    if ((state === 'land' || state === 'tricks') && clock >= until) show('idle');
  });

  return {
    el: root,
    /** Montre/masque l'affichage (mode photo, cinématique…). */
    setVisible(on) { visible = !!on; root.hidden = !visible || state === 'idle'; },
    destroy() { unobserve(); offs.forEach((o) => o()); root.remove(); },
  };
}
