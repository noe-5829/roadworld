// Boutique « garage » (modèle Smashy Road adapté) : plusieurs véhicules, améliorations, équipements à acheter / équiper / retirer.
// Les valeurs (vitesse, puissance, vie, nitro) = véhicule + équipements équipés. Au survol ou au focus d'une action,
// le panneau montre « avant → après » (barre verte si ça monte, rouge si ça baisse). Le jeu fournit les données et décide des achats.
import { h, clear } from './dom.js';
import { icon } from './icons.js';
import { RARITY, rarityKey, sortByRarity } from './card.js';
import { VEHICLE_STATS, formatCash, totals, compareBars, vehicleSheetNodes } from './vehicle-sheet.js';

const STATS = VEHICLE_STATS;
const fmt = formatCash;

export { totals };

/**
 * g = {
 *   cash, vehicleId,
 *   vehicles:  [{ id, name, price, owned, level, maxLevel, upgradePrice, stats:{speed,power,life,nitro}, statsNext?, rarity?, locked?, note? }],
 *              locked = achat impossible pour l'instant ; note = pourquoi (« Niveau 3 »).
 *              rarity = 'common'|'rare'|'epic'|'mythic'|'legendary' (facultatif) : la liste est triée commun → légendaire, avec une étiquette colorée.
 *   equipment: [{ id, name, icon?, price, owned, equipped, effect:{speed?,power?,life?,nitro?}, note? }],
 *   onBuyVehicle(v), onSelectVehicle(v), onUpgrade(v), onBuyEquip(e), onEquip(e, on)  → true si fait
 *   refresh?() → { cash, vehicleId, vehicles, equipment }     (relit l'état du jeu après chaque action)
 * }
 * articles : nœud DOM facultatif (liste d'achats simples, onglet « Articles »).
 */
export function buildGarageShopNode(g, articles) {
  let tab = g.vehicles && g.vehicles.length ? 'vehicules' : g.equipment && g.equipment.length ? 'equipements' : 'articles';
  let preview = null;                                   // valeurs « après » de l'action survolée
  let sel = null;                                       // véhicule regardé (null : la voiture choisie)
  const cashEl = h('p', { class: 'rw-shop-cash' });
  const tabBar = h('nav', { class: 'rw-gs-tabs', attrs: { role: 'tablist' } });
  const list = h('div', { class: 'rw-gs-list' });
  const panel = h('div', { class: 'rw-gs-stats' });
  const cur = () => (g.vehicles || []).find((v) => v.id === g.vehicleId) || (g.vehicles || [])[0] || null;
  const equipOf = () => g.equipment || [];

  const apply = (ok, local) => {
    preview = null;
    if (ok && g.refresh) { const r = g.refresh() || {}; for (const k of ['cash', 'vehicleId', 'vehicles', 'equipment']) if (r[k] !== undefined) g[k] = r[k]; }
    else if (ok) local();
    render();
    if (tab === 'vehicules') { const f = panel.querySelector('.rw-gc-act:not([disabled])') || list.querySelector('.rw-gc.is-seen'); if (f) f.focus({ preventScroll: true }); }   // clavier et manette gardent la main
  };
  const hover = (btn, after) => {
    const on = () => { preview = after(); renderStats(); }, off = () => { preview = null; renderStats(); };
    btn.addEventListener('mouseenter', on); btn.addEventListener('focus', on);
    btn.addEventListener('mouseleave', off); btn.addEventListener('blur', off);
    return btn;
  };
  const button = (label, can, onClick, after) => hover(h('button', {
    class: 'rw-btn rw-btn--small ' + (can ? '' : 'rw-btn--secondary'), attrs: { type: 'button', ...(can ? {} : { disabled: '' }) },
    text: label, on: { click: () => can && onClick() },
  }), after);

  function renderStats() {
    if (tab === 'vehicules') return renderDetail();
    clear(panel);
    const v = cur();
    const before = totals(v, equipOf());
    panel.append(h('h3', { class: 'rw-section', text: v ? v.name + (v.maxLevel ? ' · niveau ' + (v.level || 1) + '/' + v.maxLevel : '') : 'Aucun véhicule' }), ...compareBars(before, preview || before));
  }

  // ---------- onglet Véhicules : grille de cartes à gauche, fiche de la voiture regardée à droite ----------
  const selected = () => (g.vehicles || []).find((v) => v.id === sel) || cur();
  const rarOf = (v) => (v.rarity ? RARITY[rarityKey(v.rarity)] : null);
  const stateOf = (v) => (v.id === g.vehicleId ? 'Choisie' : v.owned ? 'À toi' : v.locked ? v.note || 'Verrouillée' : fmt(v.price));
  const look = (v) => {
    sel = v.id;
    for (const t of list.querySelectorAll('.rw-gc')) t.classList.toggle('is-seen', t.dataset.id === String(v.id));
    renderDetail();
  };

  function vehicleGrid() {
    const seen = selected();
    for (const v of sortByRarity(g.vehicles || [])) {     // les rappels reçoivent l'objet véhicule, pas un index : le tri est sans risque
      const mine = v.id === g.vehicleId, rar = rarOf(v);
      list.append(h('button', {
        class: 'rw-gc' + (mine ? ' is-current' : '') + (seen && v.id === seen.id ? ' is-seen' : '') + (v.owned ? ' is-owned' : '') + (!v.owned && v.locked ? ' is-locked' : ''),
        style: rar ? { '--rar': rar.color } : {},
        attrs: { type: 'button', 'data-id': String(v.id), 'aria-label': v.name + (rar ? ', ' + rar.label : '') + ', ' + stateOf(v) },
        on: { focus: () => look(v), click: (e) => {
          look(v);
          if (e.detail === 0) { const a = panel.querySelector('.rw-gc-act:not([disabled])'); if (a) a.focus({ preventScroll: true }); }   // Entrée / bouton A : on passe au bouton (2e appui = valider)
        } },
      }, h('b', { class: 'rw-gc-name', text: v.name }),
        h('span', { class: 'rw-gc-state' }, h('span', { text: stateOf(v) }), v.owned && v.maxLevel ? h('span', { text: (v.level || 1) + '/' + v.maxLevel }) : null)));
    }
  }

  function renderDetail() {
    clear(panel);
    const v = selected(), c = cur();
    if (!v) { panel.append(h('h3', { class: 'rw-section', text: 'Aucun véhicule' })); return; }
    panel.append(...vehicleSheetNodes({                  // même fiche que dans les autres jeux (vehicle-sheet.js)
      vehicle: v, current: c, cash: g.cash, equipment: equipOf(),
      onBuy: () => apply(g.onBuyVehicle && g.onBuyVehicle(v), () => { v.owned = true; g.cash -= v.price; }),
      onSelect: () => apply(g.onSelectVehicle && g.onSelectVehicle(v), () => { g.vehicleId = v.id; }),
      onUpgrade: () => apply(g.onUpgrade && g.onUpgrade(v), () => { v.level = (v.level || 1) + 1; if (v.statsNext) v.stats = v.statsNext; g.cash -= v.upgradePrice; }),
    }));
  }

  function equipmentRows() {
    const v = cur();
    for (const e of equipOf()) {
      const eff = STATS.filter(([k]) => e.effect && e.effect[k]).map(([k, l]) => (e.effect[k] > 0 ? '+' : '') + e.effect[k] + ' ' + l).join(' · ');
      const toggled = (on) => totals(v, equipOf().map((x) => (x.id === e.id ? { ...x, equipped: on } : x)));
      let act;
      if (!e.owned) act = button('Acheter ' + fmt(e.price), g.cash >= e.price, () => apply(g.onBuyEquip && g.onBuyEquip(e), () => { e.owned = true; g.cash -= e.price; }), () => toggled(true));
      else if (!e.equipped) act = button('Équiper', true, () => apply(g.onEquip && g.onEquip(e, true), () => { e.equipped = true; }), () => toggled(true));
      else act = button('Retirer', true, () => apply(g.onEquip && g.onEquip(e, false), () => { e.equipped = false; }), () => toggled(false));
      list.append(h('div', { class: 'rw-row rw-gs-row' + (e.equipped ? ' is-current' : '') },
        h('span', { class: 'rw-ico-lg', html: e.icon ? icon(e.icon) : '' }),
        h('span', { class: 'rw-gs-name' }, h('b', { class: 'rw-pixel-text', text: e.name }), h('small', { class: 'rw-sub', text: eff || e.note || '' })),
        h('span', { class: 'rw-gs-actions' }, act)));
    }
  }

  function render() {
    clear(cashEl); cashEl.append(h('span', { class: 'rw-sub', text: 'Argent' }), h('span', { class: 'rw-num rw-money', text: fmt(g.cash) }));
    clear(tabBar);
    const T = [];
    if (g.vehicles && g.vehicles.length) T.push(['vehicules', 'Véhicules']);
    if (g.equipment && g.equipment.length) T.push(['equipements', 'Équipements']);
    if (articles) T.push(['articles', 'Articles']);
    for (const [id, label] of T) tabBar.append(h('button', { class: 'rw-btn rw-btn--small' + (id === tab ? ' is-current' : ' rw-btn--secondary'), attrs: { type: 'button', role: 'tab' }, text: label, on: { click: () => { tab = id; preview = null; render(); } } }));
    const keep = list.scrollTop;
    clear(list);
    list.classList.toggle('is-grid', tab === 'vehicules');
    if (tab === 'vehicules') vehicleGrid(); else if (tab === 'equipements') equipmentRows(); else if (articles) list.append(articles);
    renderStats();
    panel.hidden = tab === 'articles';
    list.scrollTop = keep;
  }
  // flèches / croix de la manette dans la grille : gauche-droite = carte voisine, haut-bas = même colonne
  list.addEventListener('keydown', (e) => {
    const t = [...list.querySelectorAll('.rw-gc')], i = t.indexOf(document.activeElement);
    if (i < 0) return;
    const cols = t.filter((x) => x.offsetTop === t[0].offsetTop).length || 1;
    const n = t[i + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key] || 0)];
    if (!n || n === t[i]) return;                         // au bord : la navigation habituelle prend le relais
    e.preventDefault(); e.stopPropagation(); n.focus(); n.scrollIntoView({ block: 'nearest' });
  });
  render();
  requestAnimationFrame(() => {                          // à l'ouverture, la grille montre la voiture choisie
    const t = list.querySelector('.rw-gc.is-current');
    if (t) list.scrollTop = Math.max(0, t.offsetTop - (list.clientHeight - t.offsetHeight) / 2);
  });
  return h('div', { class: 'rw-gs' }, h('div', { class: 'rw-gs-head' }, cashEl, tabBar), h('div', { class: 'rw-gs-body' }, list, panel));
}
