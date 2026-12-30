// Interface de Libre : HUD discret (vitesse, heure, mini-carte), mode photo, garage, journal des easter eggs.
import { COLORS, VEHICLES } from '../eggs/index.js';
import { UPGRADES, ORDER, MAX_LEVEL, nextPrice } from '../drive/upgrades.js';
import { icon, buildVehicleSheet } from '../../../common/ui/index.js';
import { vehicleInfo } from '../../../common/vehicles/index.js';
import { BIOME_FR, biomeOf, settlementNear } from '../../../common/world/index.js';

const MAP = { ocean: '#2f86b4', beach: '#e6dba6', plains: '#78b552', forest: '#4c9142', birch: '#86b856', taiga: '#48795a', desert: '#e0c47e', savanna: '#b9ab55', jungle: '#2e8c3c', snow: '#f3f7fb', city: '#8d9094' };
const GN = 24, GS = 30, PX = 4;                                   // grille 24×24, 30 m par case, 4 px par case

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const hhmm = (h) => { const m = Math.floor(((h % 24) + 24) % 24 * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

export function createHud(ctx, eggs, hooks) {
  const hud = ctx.ui.hud;
  const grid = new Array(GN * GN).fill(MAP.plains);
  let ax = 1e9, az = 1e9, fill = GN * GN, me = { x: 0, z: 0, yaw: 0 }, biome = '', biomeT = 0, hint = '', hintT = 0, photoOn = false;

  const minimap = (g, w, h) => {
    g.fillStyle = '#1d2a2a'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const wx = ax + (i - GN / 2) * GS, wz = az + (j - GN / 2) * GS;
      g.fillStyle = grid[j * GN + i];
      g.fillRect(Math.round(w / 2 + (wx - me.x) / GS * PX), Math.round(h / 2 + (wz - me.z) / GS * PX), PX + 1, PX + 1);
    }
    g.save(); g.translate(w / 2, h / 2); g.rotate(-me.yaw);        // flèche du joueur (le nord est en haut)
    g.fillStyle = '#e8412c'; g.strokeStyle = '#111'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -6); g.lineTo(4.5, 5); g.lineTo(0, 2.5); g.lineTo(-4.5, 5); g.closePath(); g.fill(); g.stroke(); g.restore();
  };

  return {
    mount() {
      hud.mount('libre');
      const tl = document.querySelector('.l-tl'); if (tl) tl.style.display = 'none';        // le cadre de la carte (common/ui) est caché : pas de carte dans Libre
      // carte supprimée (décision de Noé, 8 déc.) : plus de mini-carte, plus de calcul de grille
      hud.set('cash', null);
    },
    /** Montre l'argent (nombre) dans le compteur. */
    cash(n) { hud.set('cash', n); },
    /** info : { x, z, yaw, speedKmh|null, hour, hintText } */
    update(dt, info) {
      me = info; // la mini-carte lit me.x, me.z, me.yaw
      hud.set('speed', info.speedKmh === null ? null : Math.round(info.speedKmh));
      hud.set('timer', null);                                             // l'heure du jeu n'apporte rien au joueur : retirée
      if (info.hintText !== hint) { hint = info.hintText; hud.set('hint', hint || null); }
      biomeT += dt;
      if (biomeT > 0.8) {                                                 // nom du biome en entrant dans un nouveau
        biomeT = 0;
        const b = BIOME_FR[biomeOf(info.x, info.z)] || '';
        if (b && b !== biome) { if (biome) ctx.ui.toast(b, { kind: 'info', duration: 2200 }); biome = b; }
      }
    },
    photo(on) { photoOn = on; hud.photo(on); },
    get photoOn() { return photoOn; },

    openJournal() {
      const d = ctx.ui.modal({ title: 'Journal des découvertes', body: eggs.journal(), actions: [{ label: 'Fermer', kind: 'secondary' }] });
      const surJ = (e) => {                                 // J referme aussi le journal (le jeu n'écoute pas ses touches pendant qu'il est ouvert)
        if (!d.el.isConnected) { removeEventListener('keydown', surJ, true); return; }
        if (e.key.toLowerCase() === 'j' && !e.repeat) { e.stopImmediatePropagation(); removeEventListener('keydown', surJ, true); d.close(); }
      };
      addEventListener('keydown', surJ, true);
      return d;
    },

    /** Garage : véhicule et couleur (ce qui est débloqué par les easter eggs). */
    openGarage(cur) {
      const un = eggs.unlocked(), body = document.createElement('div');
      body.style.cssText = 'display:flex;flex-direction:column;gap:12px;text-align:left';
      // listes à gauche, fiche voiture commune (common/ui/vehicle-sheet.js) à droite
      const left = document.createElement('div'), slot = document.createElement('div');
      left.style.cssText = 'display:flex;flex-direction:column;gap:12px;min-width:0';
      body.style.cssText = 'display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px;align-items:start;text-align:left';
      slot.style.cssText = 'position:sticky;top:0';          // la fiche reste visible quand la liste défile
      body.append(left, slot);
      const current = () => (VEHICLES[cur.vehicle] ? cur.vehicle : 'vieille');
      const data = (k) => { const info = vehicleInfo(VEHICLES[k].model), ok = un.vehicles.includes(k); return { id: k, name: VEHICLES[k].name, rarity: info.rarity, stats: info.stats, owned: ok, locked: !ok, why: 'À débloquer : trouve un easter egg' }; };
      let shown = '';
      const look = (key) => {
        if (key === shown) return; shown = key;
        const el = buildVehicleSheet({ vehicle: data(key), current: data(current()), stats: [['engine', 'Moteur'], ['protection', 'Blindage'], ['life', 'Vie']], scale: 20, onSelect: (v) => pick(v.id) });
        el.classList.add('is-compact'); slot.replaceChildren(el);
      };
      const pick = (key) => { cur.vehicle = key; hooks.vehicle(key); refresh(); shown = ''; look(key); };
      const section = (title) => { const t = document.createElement('div'); t.textContent = title; t.className = 'rw-sub'; const r = document.createElement('div'); r.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px'; left.append(t, r); return r; };
      const vRow = section('Véhicule'), cRow = section('Couleur');
      const marks = [];
      const refresh = () => marks.forEach((m) => m.sync());
      vRow.className = 'rw-shop'; vRow.style.cssText = '';
      for (const [key, v] of Object.entries(VEHICLES)) {     // mêmes lignes que la boutique
        const ok = un.vehicles.includes(key), row = document.createElement('div'), name = document.createElement('b'), b = document.createElement('button');
        row.className = 'rw-row rw-shop-row'; name.className = 'rw-shop-name rw-pixel-text'; name.textContent = v.name;
        const ico = document.createElement('span'); ico.className = 'rw-ico-lg'; ico.innerHTML = ok ? '' : icon('lock');
        row.append(ico, name, document.createElement('span'), b); vRow.append(row);
        b.onclick = () => pick(key);
        row.onpointerenter = b.onfocus = () => look(key);     // survol ou focus : la fiche montre ce véhicule (même verrouillé)
        marks.push({ sync: () => { const on = cur.vehicle === key; b.className = 'rw-btn rw-btn--small' + (ok && !on ? '' : ' rw-btn--secondary'); b.textContent = !ok ? 'Verrouillé' : on ? 'Choisi' : 'Choisir'; b.disabled = !ok || on; } });
      }
      for (const [key, c] of Object.entries(COLORS)) {
        const ok = un.colors.includes(key), b = document.createElement('button');
        b.title = ok ? c.name : 'Verrouillée'; b.disabled = !ok;
        b.style.cssText = 'width:34px;height:34px;border:3px solid #111;cursor:' + (ok ? 'pointer' : 'not-allowed') + ';background:' + (ok ? hex(c.hex) : '#555') + ';opacity:' + (ok ? 1 : 0.45);
        b.onclick = () => { cur.color = key; hooks.color(key); refresh(); };
        cRow.append(b); marks.push({ sync: () => { b.style.outline = cur.color === key ? '3px solid var(--rw-ink)' : 'none'; b.style.outlineOffset = '2px'; } });
      }
      refresh();
      look(current());
      return ctx.ui.modal({ title: 'Garage', body, actions: [{ label: 'Fermer', kind: 'primary' }] });
    },
  };
}
