// Garage (véhicules : acheter, peindre, améliorer) et choix du personnage (fiches). Utilise ui.garage et ui.card.
import { VEHICLES, VEHICLE_BY_ID, statsOf, UPGRADE_MAX, upgradePrice, RARITY_NAME } from '../data/vehicles.js';
import { CHARACTERS } from '../data/characters.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
export function createGarage(S, stage) {
  const ui = S.ctx.ui;
  let open = null, cashEl = null;
  // Pas de boucle d'animation à part : la boucle du jeu appelle tick() (voir game.js) ; le GPU supplémentaire n'existe que pendant l'écran.
  const begin = () => { open = true; stage.ensure(); showCash(); };
  const stop = () => { open = null; stage.release(); if (cashEl) { cashEl.remove(); cashEl = null; } };
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  function showCash() {                                           // argent toujours visible dans le garage et les fiches
    if (!cashEl) { cashEl = document.createElement('div'); cashEl.className = 'ar-cash'; document.getElementById('rw-ui').append(cashEl); }
    cashEl.textContent = '$ ' + fmt(S.save.cash);
  }

  const thumbCache = new Map();
  const thumb = (v, paint, locked) => { const k = v.model + paint; let t = thumbCache.get(k); if (!t) { t = stage.thumb(v.model, paint); thumbCache.set(k, t); } t.style.filter = locked ? 'brightness(.3) saturate(.25)' : ''; return t; };
  function items() {
    return VEHICLES.map((v) => {
      const o = S.save.owned[v.id], lvl = o ? o.lvl : 0, paint = o && o.paint != null ? o.paint : v.paint;
      return { id: v.id, name: v.name, rarity: v.rarity, stats: statsOf(v, lvl), color: hex(paint), thumb: thumb(v, paint, !o), locked: !o, price: v.price == null ? undefined : v.price,
        upgrade: o ? { level: lvl, max: UPGRADE_MAX, price: lvl >= UPGRADE_MAX ? null : upgradePrice(v, lvl) } : undefined, secret: v.price == null };
    });
  }
  const show = (it) => { const v = VEHICLE_BY_ID[it.id]; const o = S.save.owned[v.id]; stage.showVehicle(v.model, o && o.paint != null ? o.paint : v.paint); };

  return {
    openVehicles({ onPlay, onBack }) {
      begin(); let list = items(); const idx = Math.max(0, VEHICLES.findIndex((v) => v.id === S.save.selVeh));
      show(list[idx]);
      const refresh = (g) => { list = items(); g.update(list, { cash: S.save.cash }); showCash(); };
      const g = ui.garage.show({
        items: list, index: idx, stage: stage.canvas, cash: S.save.cash,
        onSelect: (it) => { show(it); },
        onPaint: (it, col) => { const o = S.save.owned[it.id]; const n = parseInt(String(col).replace('#', ''), 16); const v = VEHICLE_BY_ID[it.id]; if (o) { o.paint = n; S.ctx.save.set('p', S.save); thumbCache.clear(); } stage.showVehicle(v.model, n); refresh(g); },
        onUpgrade: (it) => {
          const v = VEHICLE_BY_ID[it.id], o = S.save.owned[v.id];
          if (!o) {
            if (v.price == null) { ui.toast('Ce véhicule secret se débloque en trouvant un easter egg.', { kind: 'info', duration: 3000 }); return; }
            if (!S.econ.spend(v.price)) { ui.toast('Pas assez d\'argent.', { kind: 'bad' }); return; }
            S.save.owned[v.id] = { lvl: 0, paint: null }; ui.toast(`${v.name} acheté !`, { kind: 'good' });
          } else if (o.lvl < UPGRADE_MAX) {
            const p = upgradePrice(v, o.lvl); if (!S.econ.spend(p)) { ui.toast('Pas assez d\'argent.', { kind: 'bad' }); return; }
            o.lvl++; ui.toast(`${v.name} : niveau ${o.lvl}`, { kind: 'good' });
          }
          thumbCache.clear(); S.ctx.save.set('p', S.save); refresh(g);
        },
        onPlay: (it) => { if (!S.save.owned[it.id]) { ui.toast('Débloque d\'abord ce véhicule.', { kind: 'bad' }); return; } S.save.selVeh = it.id; S.ctx.save.set('p', S.save); g.close && g.close(); stop(); onPlay && onPlay(it); },
        onBack: () => { stop(); g.close && g.close(); onBack && onBack(); },
      });
    },
    openCharacters({ onBack }) {
      begin();
      const mk = () => CHARACTERS.map((c) => { const own = !!S.save.chars[c.id]; return { id: c.id, name: own ? c.name : (c.price == null ? c.name + ' (secret)' : `${c.name} · ${c.price} $`), rarity: c.rarity, stats: c.stats, canvas: stage.canvas, _c: c }; });
      let list = mk(); const idx = Math.max(0, CHARACTERS.findIndex((c) => c.id === S.save.selChar));
      const sh = (c) => stage.showPerson(c.look);
      sh(CHARACTERS[idx]);
      const card = ui.card.show({
        items: list, index: idx,
        onSelect: (it, i) => {
          const c = CHARACTERS[i]; sh(c);
          if (S.save.chars[c.id]) { S.save.selChar = c.id; S.ctx.save.set('p', S.save); S.applyPerk(); ui.toast(`${c.name} choisi`, { kind: 'good' }); return; }
          if (c.price == null) { ui.toast('Ce personnage secret se débloque avec un easter egg.', { kind: 'info', duration: 3000 }); return; }
          if (!S.econ.spend(c.price)) { ui.toast('Pas assez d\'argent.', { kind: 'bad' }); return; }
          S.save.chars[c.id] = 1; S.save.selChar = c.id; S.ctx.save.set('p', S.save); S.applyPerk(); ui.toast(`${c.name} débloqué !`, { kind: 'good' }); card.update(mk()); showCash();
        },
        onBack: () => { stop(); card.close && card.close(); onBack && onBack(); },
      });
    },
    tick(dt) { if (open) stage.render(dt); },
    stop, rarityName: RARITY_NAME,
  };
}
