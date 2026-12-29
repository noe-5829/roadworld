// Armes « clés en main » pour un jeu à un seul joueur (Libre) : choix de l'arme, tir, petit affichage, cibles. S'appuie sur weapons.js.
//   const arsenal = createArsenal(ctx, { targets: () => [véhicules à toucher], level: 1 });
//   arsenal.update(dt, véhiculeDuJoueur, { enabled, fire: touche maintenue, next: appui « arme suivante » });
import { weaponSystem } from './weapons.js';

const CYCLE = [null, 'mitrailleuse', 'roquettes', 'canon'];
const NAMES = { mitrailleuse: 'Mitrailleuse', roquettes: 'Lance-roquettes', canon: 'Canon' };

export function createArsenal(ctx, { targets, level = 1, keys = { fire: 'R', next: 'T' } } = {}) {
  const sys = weaponSystem(ctx);
  const off = targets ? sys.addTargets(() => targets().filter((v) => v && !(sys.vehicles && sys.vehicles.has(v)))   // déjà inscrits aux collisions : sinon touchés deux fois
   .map((v) => ({ isVehicle: true, v, x: v.state.x, y: v.state.y, z: v.state.z, h: v.dims.height }))) : null;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:16px;top:16px;padding:8px 12px;background:var(--rw-night,#171d26);color:var(--rw-paper,#f4f2e9);border:3px solid var(--rw-ink,#12120e);font-family:var(--rw-font-text,inherit);font-size:15px;pointer-events:none;z-index:5;display:none';
  document.body.appendChild(el);
  let idx = 0, veh = null, mounted = null, text = '';
  return {
    get weapon() { return CYCLE[idx]; },
    update(dt, v, { enabled = true, fire = false, next = false } = {}) {
      if (enabled && next) idx = (idx + 1) % CYCLE.length;
      const type = CYCLE[idx];
      if (v !== veh || type !== mounted) {                                   // nouvelle voiture (garage) ou nouvelle arme
        if (veh && veh === v && mounted) veh.unmountWeapon(mounted);
        if (type) v.mountWeapon(type, { level });
        veh = v; mounted = type;
      }
      const w = type ? v.weapon(type) : null;
      if (w && enabled && fire && !v.broken && !v.destroyed) w.fire();
      sys.update(dt);                                                        // les tirs en vol avancent même après avoir rangé l'arme
      const t = w && enabled ? `${NAMES[type]} ${w.reloading > 0 ? '· rechargement' : w.ammo + '/' + w.mag} · ${keys.fire} tirer · ${keys.next} changer` : '';
      if (t !== text) { text = t; el.textContent = t; el.style.display = t ? 'block' : 'none'; }
    },
    dispose() { if (off) off(); if (veh && mounted) veh.unmountWeapon(mounted); el.remove(); },
  };
}
