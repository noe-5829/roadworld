// Fiche de voiture commune aux trois jeux : image (facultative), nom, rareté, niveau, UN bouton d'action et barres comparées.
// Utilisée par la boutique garage ; les jeux peuvent l'appeler avec buildVehicleSheet() (voir docs/requests/6-fiche-voiture-agents-2-3.md).
import { h } from './dom.js';
import { RARITY, rarityKey } from './card.js';

export const VEHICLE_STATS = [['speed', 'Vitesse'], ['power', 'Puissance'], ['life', 'Vie'], ['nitro', 'Nitro']];
export const formatCash = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' $';

/** Valeurs affichées (0–100) : statistiques du véhicule (× scale) + effets des équipements montés. */
export function totals(vehicle, equipment, stats = VEHICLE_STATS, scale = 1) {
  const t = {};
  for (const [k] of stats) t[k] = ((vehicle && vehicle.stats && vehicle.stats[k]) || 0) * scale;
  for (const e of equipment || []) if (e.equipped) for (const [k] of stats) t[k] += (e.effect && e.effect[k]) || 0;
  for (const [k] of stats) t[k] = Math.max(0, Math.min(100, Math.round(t[k])));
  return t;
}

export function compareBars(before, after, stats = VEHICLE_STATS) {
  return stats.map(([k, label]) => {
    const b = before[k], a = after[k], lo = Math.min(a, b), d = Math.abs(a - b);
    return h('div', { class: 'rw-gs-stat' },
      h('span', { class: 'rw-gs-label', text: label }),
      h('div', { class: 'rw-gs-bar' }, h('i', { class: 'f', style: { width: lo + '%' } }), d ? h('i', { class: 'd ' + (a > b ? 'up' : 'down'), style: { left: lo + '%', width: d + '%' } }) : null),
      h('span', { class: 'rw-gs-num' + (a > b ? ' is-up' : a < b ? ' is-down' : ''), text: a === b ? String(b) : b + ' → ' + a }));
  });
}

/** Les éléments de la fiche, à ajouter dans un panneau existant.
 *  o = { vehicle:{ id, name, rarity?, level?, maxLevel?, price?, upgradePrice?, owned, locked?, note?, stats, statsNext?, canvas? },
 *        current? (la voiture choisie, pour comparer), cash, equipment?, stats? (liste [clé, libellé]), scale? (100 si les valeurs vont de 0 à 1),
 *        onBuy?(v), onSelect?(v), onUpgrade?(v) }  — sans rappel, pas de bouton. */
export function vehicleSheetNodes(o) {
  const v = o.vehicle, c = o.current || v, list = o.stats || VEHICLE_STATS;
  const tot = (x) => totals(x, o.equipment, list, o.scale || 1);
  const lvl = v.level ?? 1;                              // Arcade commence au niveau 0, Chaos Road au niveau 1
  const mine = v.id === c.id, max = !!v.maxLevel && lvl >= v.maxLevel;
  const rar = v.rarity ? RARITY[rarityKey(v.rarity)] : null;
  const next = mine && !max && v.statsNext ? tot({ ...v, stats: v.statsNext }) : null;
  const missing = (price) => (o.cash >= price ? '' : 'Il te manque ' + formatCash(price - o.cash));
  let act = null, why = '';
  if (!v.owned) {
    why = v.locked ? v.why || (v.note || 'Verrouillée') + ' requis' : v.price == null ? '' : missing(v.price);
    if (o.onBuy && v.price != null) act = ['Acheter ' + formatCash(v.price), !why, o.onBuy];
  } else if (!mine && o.onSelect) {                      // sans rappel « Choisir » (garage d'Arcade), on peut améliorer n'importe quelle voiture à toi
    act = ['Choisir', true, o.onSelect];
  } else if (max) {
    why = 'Niveau maximum';
  } else if (o.onUpgrade && v.upgradePrice != null) {
    why = missing(v.upgradePrice);
    act = ['Améliorer ' + formatCash(v.upgradePrice), !why, o.onUpgrade];
  }
  return [
    v.canvas ? h('div', { class: 'rw-vs-art' }, v.canvas) : null,
    h('h3', { class: 'rw-section rw-gc-title', text: v.name }),
    h('div', { class: 'rw-gc-meta', style: rar ? { '--rar': rar.color } : {} },
      rar ? h('span', { class: 'rw-gs-rar', text: rar.label }) : null,
      v.maxLevel ? h('span', { class: 'rw-gc-pips', attrs: { role: 'img', 'aria-label': 'Niveau ' + lvl + ' sur ' + v.maxLevel } },
        Array.from({ length: v.maxLevel }, (_, i) => h('i', { class: v.owned && i < lvl ? 'on' : '' }))) : null),
    act ? h('button', { class: 'rw-btn rw-btn--small rw-gc-act' + (act[1] ? '' : ' rw-btn--secondary'), attrs: { type: 'button', ...(act[1] ? {} : { disabled: '' }) }, text: act[0], on: { click: () => act[1] && act[2](v) } }) : null,
    why ? h('p', { class: 'rw-gc-why', text: why }) : null,
    h('p', { class: 'rw-gc-cap', text: mine ? (next ? 'Au niveau suivant' : 'Ta voiture') : 'Comparée à ta voiture' }),
    ...compareBars(tot(mine ? v : c), next || tot(v), list),
  ].filter(Boolean);                                     // append(null) écrirait « null »
}

/** La même fiche, seule dans son cadre. */
export const buildVehicleSheet = (o) => h('div', { class: 'rw-gs-stats rw-vsheet' }, vehicleSheetNodes(o));
