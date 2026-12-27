// Interface de Libre : HUD discret (vitesse, heure, mini-carte), mode photo, garage, journal des easter eggs.
import { COLORS, VEHICLES } from '../eggs/index.js';
import { UPGRADES, ORDER, MAX_LEVEL, nextPrice } from '../drive/upgrades.js';
import { icon } from '../../../common/ui/index.js';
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

    /** Boutique : shop = { money(): $ possédés, levels: { clé: niveau }, buy(clé) → vrai si acheté }. */
    openShop(shop) {
      const body = document.createElement('div');
      body.style.cssText = 'display:flex;flex-direction:column;gap:10px;text-align:left';
      const bal = document.createElement('div'); bal.style.fontWeight = '700'; body.append(bal);
      const rows = ORDER.map((k) => {
        const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:10px;justify-content:space-between';
        const info = document.createElement('div'), btn = document.createElement('button'); btn.className = 'rw-btn rw-btn--small'; btn.style.minWidth = '110px';
        row.append(info, btn); body.append(row);
        btn.onclick = () => { shop.buy(k); refresh(); };
        return { k, info, btn };
      });
      const refresh = () => {
        const m = Math.floor(shop.money()); bal.textContent = 'Argent : ' + m + ' $';
        for (const r of rows) {
          const lvl = shop.levels[r.k], p = nextPrice(r.k, lvl), u = UPGRADES[r.k];
          r.info.innerHTML = '';
          const t = document.createElement('div'); t.style.fontWeight = '700'; t.textContent = u.name + '  ' + '●'.repeat(lvl) + '○'.repeat(MAX_LEVEL - lvl);
          const d = document.createElement('div'); d.style.cssText = 'font-size:0.85em;opacity:0.8'; d.textContent = u.desc;
          r.info.append(t, d);
          r.btn.textContent = p === null ? 'Au maximum' : p + ' $'; r.btn.disabled = p === null || m < p;
        }
      };
      refresh();
      return ctx.ui.modal({ title: 'Boutique', body, actions: [{ label: 'Fermer', kind: 'primary' }] });
    },

    /** Garage : véhicule et couleur (ce qui est débloqué par les easter eggs). */
    openGarage(cur) {
      const un = eggs.unlocked(), body = document.createElement('div');
      body.style.cssText = 'display:flex;flex-direction:column;gap:12px;text-align:left';
      const section = (title) => { const t = document.createElement('div'); t.textContent = title; t.style.fontWeight = '700'; const r = document.createElement('div'); r.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px'; body.append(t, r); return r; };
      const vRow = section('Véhicule'), cRow = section('Couleur');
      const marks = [];
      const refresh = () => marks.forEach((m) => { m.el.style.outline = m.on() ? '3px solid #fff' : 'none'; });
      for (const [key, v] of Object.entries(VEHICLES)) {
        const ok = un.vehicles.includes(key), b = document.createElement('button');
        b.className = 'rw-btn rw-btn--small'; b.textContent = v.name; if (!ok) b.insertAdjacentHTML('afterbegin', icon('lock') + ' '); b.disabled = !ok;
        b.onclick = () => { cur.vehicle = key; hooks.vehicle(key); refresh(); };
        vRow.append(b); marks.push({ el: b, on: () => cur.vehicle === key });
      }
      for (const [key, c] of Object.entries(COLORS)) {
        const ok = un.colors.includes(key), b = document.createElement('button');
        b.title = ok ? c.name : 'Verrouillée'; b.disabled = !ok;
        b.style.cssText = 'width:34px;height:34px;border:3px solid #111;cursor:' + (ok ? 'pointer' : 'not-allowed') + ';background:' + (ok ? hex(c.hex) : '#555') + ';opacity:' + (ok ? 1 : 0.45);
        b.onclick = () => { cur.color = key; hooks.color(key); refresh(); };
        cRow.append(b); marks.push({ el: b, on: () => cur.color === key });
      }
      refresh();
      return ctx.ui.modal({ title: 'Garage', body, actions: [{ label: 'Fermer', kind: 'primary' }] });
    },
  };
}
