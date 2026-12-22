// Boutique « garage » (modèle Smashy Road adapté) : plusieurs véhicules, améliorations, équipements à acheter / équiper / retirer.
// Les valeurs (vitesse, puissance, vie, nitro) = véhicule + équipements équipés. Au survol ou au focus d'une action,
// le panneau montre « avant → après » (barre verte si ça monte, rouge si ça baisse). Le jeu fournit les données et décide des achats.
import { h, clear } from './dom.js';
import { icon } from './icons.js';
import { RARITY, rarityKey, sortByRarity } from './card.js';

const STATS = [['speed', 'Vitesse'], ['power', 'Puissance'], ['life', 'Vie'], ['nitro', 'Nitro']];
const fmt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' $';
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

/** Valeurs totales d'un véhicule avec ses équipements équipés. */
export function totals(vehicle, equipment) {
  const t = {};
  for (const [k] of STATS) t[k] = (vehicle && vehicle.stats && vehicle.stats[k]) || 0;
  for (const e of equipment || []) if (e.equipped) for (const [k] of STATS) t[k] += (e.effect && e.effect[k]) || 0;
  for (const [k] of STATS) t[k] = clamp(t[k]);
  return t;
}

/**
 * g = {
 *   cash, vehicleId,
 *   vehicles:  [{ id, name, price, owned, level, maxLevel, upgradePrice, stats:{speed,power,life,nitro}, statsNext?, rarity? }],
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
  const cashEl = h('p', { class: 'rw-shop-cash' });
  const tabBar = h('nav', { class: 'rw-gs-tabs', attrs: { role: 'tablist' } });
  const list = h('div', { class: 'rw-gs-list' });
  const panel = h('div', { class: 'rw-gs-stats' });
  const cur = () => (g.vehicles || []).find((v) => v.id === g.vehicleId) || (g.vehicles || [])[0] || null;
  const equipOf = () => g.equipment || [];

  const apply = (ok, local) => {
    preview = null;
    if (!ok) return render();
    if (g.refresh) { const r = g.refresh() || {}; for (const k of ['cash', 'vehicleId', 'vehicles', 'equipment']) if (r[k] !== undefined) g[k] = r[k]; }
    else local();
    render();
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
    clear(panel);
    const v = cur();
    const before = totals(v, equipOf());
    const after = preview || before;
    panel.append(h('h3', { class: 'rw-section', text: v ? v.name + (v.maxLevel ? ' · niveau ' + (v.level || 1) + '/' + v.maxLevel : '') : 'Aucun véhicule' }));
    for (const [k, label] of STATS) {
      const b = before[k], a = after[k], lo = Math.min(a, b), d = Math.abs(a - b);
      panel.append(h('div', { class: 'rw-gs-stat' },
        h('span', { class: 'rw-gs-label', text: label }),
        h('div', { class: 'rw-gs-bar' }, h('i', { class: 'f', style: { width: lo + '%' } }), d ? h('i', { class: 'd ' + (a > b ? 'up' : 'down'), style: { left: lo + '%', width: d + '%' } }) : null),
        h('span', { class: 'rw-gs-num' + (a > b ? ' is-up' : a < b ? ' is-down' : ''), text: a === b ? String(b) : b + ' → ' + a })));
    }
  }

  function vehicleRows() {
    for (const v of sortByRarity(g.vehicles || [])) {     // les rappels reçoivent l'objet véhicule, pas un index : le tri est sans risque
      const mine = v.id === g.vehicleId;
      const eq = equipOf();
      const actions = [];
      if (!v.owned) actions.push(button('Acheter ' + fmt(v.price), g.cash >= v.price, () => apply(g.onBuyVehicle && g.onBuyVehicle(v), () => { v.owned = true; g.cash -= v.price; }), () => totals(v, eq)));
      else if (!mine) actions.push(button('Choisir', true, () => apply(g.onSelectVehicle && g.onSelectVehicle(v), () => { g.vehicleId = v.id; }), () => totals(v, eq)));
      else actions.push(h('span', { class: 'rw-sub', text: 'Choisi' }));
      if (v.owned && mine) {
        const maxed = v.maxLevel && (v.level || 1) >= v.maxLevel;
        actions.push(maxed ? h('span', { class: 'rw-sub', text: 'Niveau max' })
          : button('Améliorer ' + fmt(v.upgradePrice), g.cash >= v.upgradePrice, () => apply(g.onUpgrade && g.onUpgrade(v), () => { v.level = (v.level || 1) + 1; if (v.statsNext) v.stats = v.statsNext; g.cash -= v.upgradePrice; }),
            () => totals({ ...v, stats: v.statsNext || v.stats }, eq)));
      }
      const rar = v.rarity ? RARITY[rarityKey(v.rarity)] : null;
      list.append(h('div', { class: 'rw-row rw-gs-row' + (mine ? ' is-current' : '') + (v.owned ? '' : ' is-locked') + (rar ? ' has-rar' : ''), style: rar ? { '--rar': rar.color } : {} },
        h('span', { class: 'rw-gs-name' }, h('b', { class: 'rw-pixel-text', text: v.name }), rar ? h('span', { class: 'rw-gs-rar', text: rar.label }) : null, h('small', { class: 'rw-sub', text: v.owned ? 'Niveau ' + (v.level || 1) + (v.maxLevel ? '/' + v.maxLevel : '') : 'À acheter' })),
        h('span', { class: 'rw-gs-actions' }, actions)));
    }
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
    clear(list);
    if (tab === 'vehicules') vehicleRows(); else if (tab === 'equipements') equipmentRows(); else if (articles) list.append(articles);
    renderStats();
    panel.hidden = tab === 'articles';
  }
  render();
  return h('div', { class: 'rw-gs' }, h('div', { class: 'rw-gs-head' }, cashEl, tabBar), h('div', { class: 'rw-gs-body' }, list, panel));
}
