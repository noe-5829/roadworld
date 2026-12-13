// Affichage des cascades : compteur de longueur de saut (en direct en l'air, figé à l'atterrissage), gain estimé puis réel, combo, tricks.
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
const money = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');       // 12 345
const dec = (x) => (Math.round(x * 100) / 100).toString().replace('.', ',');             // 1,75
const ICONS = { barrelRoll: 'bolt', backflip: 'jump', frontflip: 'jump', spin: 'star', twoWheels: 'car', perfectLanding: 'check' };

/**
 * @param {object} ctx  contexte du jeu (ctx.ui.banknote est utilisé si banknotes: true)
 * @param {object} tracker  résultat de createStuntTracker (le HUD s'y abonne : le jeu n'appelle rien d'autre que tracker.update)
 * @param {object} [opts]
 * @param {'corner'|'top'|'left'|'right'} [opts.position='corner']  emplacement : 'corner' = petit bloc en haut à droite sous le compteur d'argent (défaut, jamais plein écran) ; 'top' = grand, au centre
 * @param {boolean} [opts.banknotes=false]  lancer des billets vers le compteur d'argent à l'atterrissage (si le jeu n'en lance pas déjà)
 * @param {Element} [opts.parent]  où l'insérer (défaut : #rw-ui)
 * @param {'learn'|'always'|false} [opts.hints='learn']  rappel des touches de tricks pendant le vol : 'learn' = pour les 8 premiers sauts de la session, 'always' = toujours, false = jamais
 * @param {object} [opts.keys]  libellés des touches si le jeu a d'autres commandes : { back, front, roll, spin } (défaut : S, Espace+Z, Q/D, Espace+Q/D)
 */
export function createStuntHud(ctx, tracker, opts = {}) {
  ensureCss();
  const H = tracker.config.hud, unit = H.unit || 'm';
  const parent = opts.parent || document.getElementById('rw-ui') || document.body;
  const root = el('div', 'rw-stunt'); root.dataset.state = 'idle'; root.dataset.pos = opts.position || 'corner'; root.hidden = true;
  root.setAttribute('aria-live', 'off');
  const tags = el('div', 'rw-stunt__tags'), tagMain = el('span', 'rw-tag rw-stunt__tag'), tagTier = el('span', 'rw-tag'), tagNote = el('span', 'rw-tag');
  tagMain.innerHTML = icon('jump') + '<span>Saut</span>'; tagTier.hidden = tagNote.hidden = true;
  tags.append(tagMain, tagTier, tagNote);
  const distBox = el('div', 'rw-stunt__dist rw-num'), distNum = document.createTextNode('0'), distUnit = el('small', null, unit);
  distBox.append(distNum, distUnit);
  const est = el('div', 'rw-stunt__est rw-num'), gain = el('div', 'rw-stunt__gain rw-num'), split = el('div', 'rw-stunt__split');
  est.hidden = gain.hidden = split.hidden = true;
  const combo = el('div', 'rw-stunt__combo rw-tag rw-tag--epic'); combo.hidden = true;
  const K = Object.assign({ back: 'S', front: 'Espace+Z', roll: 'Q/D', spin: 'Espace+Q/D' }, opts.keys), hintMode = opts.hints === undefined ? 'learn' : opts.hints;
  const hint = el('div', 'rw-stunt__hint', `${K.back} salto arrière\n${K.front} salto avant\n${K.roll} tonneau\n${K.spin} vrille`); hint.hidden = true;
  const main = el('div', 'rw-stunt__main'); main.append(tags, distBox, est, gain, split, combo, hint);
  const feed = el('ul', 'rw-stunt__feed');
  root.append(main, feed);
  parent.appendChild(root);

  let state = 'idle', until = 0, clock = 0, jumpId = 0, best = 0, visible = true, lastDist = '', tierKey = '', noteKey = '', pops = 0;
  let countT0 = -1, countTarget = 0, comboKey = '', comboFlip = false;
  const items = [];            // { key, li, label, pts, expire, flip }
  const byKey = new Map();

  function show(s) {
    if (state === s) return;
    state = s; root.dataset.state = s; root.hidden = !visible || s === 'idle';
    if (s === 'idle') { while (items.length) dropItem(0); countT0 = -1; }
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
  // combo : visible dès deux types de tricks différents dans le même saut ; la pastille « rebondit » à chaque palier
  function setCombo(n, mult, pts, lost) {
    if (n < 2) { if (!combo.hidden) { combo.hidden = true; comboKey = ''; } return; }
    const k = `${n}|${mult}|${pts}|${lost}`; if (k === comboKey) return;
    const up = comboKey && !lost && mult !== +comboKey.split('|')[1]; comboKey = k;
    combo.hidden = false; combo.classList.toggle('is-lost', !!lost);
    combo.textContent = lost ? 'Combo perdu' : `Combo ×${dec(mult)} · +${money(pts)} pts`;
    if (up) { comboFlip = !comboFlip; combo.style.animationName = comboFlip ? 'rw-stunt-pop2' : 'rw-pop'; }
  }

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
    tracker.on('jump', () => { jumpId++; setNote(null); gain.hidden = split.hidden = true; est.hidden = true; hint.hidden = true; setCombo(0); tierKey = '\0'; countT0 = -1; setDist(0); show('air'); }),
    tracker.on('trick', pushTrick),
    tracker.on('land', (e) => {
      const hadTricks = e.tricks.length > 0;
      est.hidden = true; hint.hidden = true;
      if (!e.counted && !hadTricks && e.money === 0) { show('idle'); return; }
      setDist(e.distance); setTier(e.counted ? e.distance : 0);
      gain.hidden = e.money <= 0;
      if (e.money > 0) { countTarget = e.money; countT0 = clock; setText(gain, '+$0'); }       // le gain monte jusqu'à sa valeur (voir l'observateur)
      const parts = [];
      if (e.jumpMoney > 0 && e.trickMoney > 0) parts.push(`saut $${money(e.jumpMoney)}`, `tricks $${money(e.trickMoney)}`);
      if (e.farm < 1 && e.counted) parts.push(`enchaîné ×${dec(e.farm)}`);          // dit pourquoi le saut rapporte moins
      split.hidden = !parts.length; if (parts.length) setText(split, parts.join(' · '));
      setCombo(e.combo, e.comboMult, e.trickPoints, e.bail && e.combo >= 2);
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
    if (state === 'air') {
      if (!snap.confirmed) show('idle');
      else {
        setDist(snap.distance); setTier(snap.distance); setCombo(snap.combo, snap.comboMult, snap.trickPoints, false);
        const showEst = H.estimate && snap.estimate > 0; est.hidden = !showEst; if (showEst) setText(est, '≈ +$' + money(snap.estimate));
        hint.hidden = !(hintMode === 'always' || (hintMode === 'learn' && tracker.stats.jumps < 8));
      }
    } else if (countT0 >= 0) {                                              // décompte du gain (par paliers, courbe de ralentissement)
      const p = Math.min(1, (clock - countT0) / H.countTime);
      setText(gain, '+$' + money(countTarget * (1 - (1 - p) * (1 - p))));
      if (p >= 1) countT0 = -1;
    }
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
