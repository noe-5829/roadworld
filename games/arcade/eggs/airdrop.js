// Largages : un hélicoptère de ravitaillement survole la zone et lâche une caisse à parachute. Chaque caisse a une RARETÉ (commune, rare,
// épique, légendaire — comme les véhicules) qui décide du boost : soin, nitro, vitesse, bouclier. Étiquette « CAISSE <rareté> n m » à l'écran.
import { createVehicle, removeVehicle } from '../cars/vehicle.js';
import { VB } from '../gfx/voxel.js';
import { materials } from '../gfx/voxel.js';

const RARITY = [
  { id: 'common', name: 'COMMUNE', w: 55, col: 0xc9ced4, css: '#7d8a94' },
  { id: 'rare', name: 'RARE', w: 30, col: 0x57b8f5, css: '#2b7fc4' },
  { id: 'epic', name: 'ÉPIQUE', w: 11, col: 0x7657c6, css: '#5a3fa8' },
  { id: 'legendary', name: 'LÉGENDAIRE', w: 4, col: 0xfad24c, css: '#c9971a' },
];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createAirdrop(S) {
  const THREE = S.ctx.THREE, v3 = new THREE.Vector3();
  let timer = 28, heli = null, crate = null, label = null, badge = null;
  S.boost = { shield: 0, speed: 0, speedK: 1 };
  const crateGeo = (col) => { const b = new VB(); b.box(0, 0, 0, 1.6, 1.4, 1.6, col); b.box(0, 1.4, 0, 1.7, 0.2, 1.7, 0xf4f2e9); b.box(0, 0.5, 0, 1.7, 0.3, 1.7, 0x23242a); return b.geometry(); };
  const chuteGeo = (() => { const b = new VB(); b.box(0, 5.2, 0, 4.2, 0.35, 4.2, 0xf4f2e9); b.box(0, 5.55, 0, 2.6, 0.3, 2.6, 0xe26858); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) b.box(x * 0.5, 1.5, z * 0.5, 0.06, 3.7, 0.06, 0x23242a); return b.geometry(); })();
  const roll = () => { let r = Math.random() * 100; for (const x of RARITY) { r -= x.w; if (r <= 0) return x; } return RARITY[0]; };
  const dropLabel = () => { if (label) { label.remove(); label = null; } };

  function applyBoost(r, v) {
    const b = S.boost;
    if (r.id === 'common') { S.items.repair = Math.min(3, S.items.repair + 1); if (v) v.nitro = Math.min(1, v.nitro + 0.5); }
    else if (r.id === 'rare') { if (v) v.nitro = 1; b.speed = 15; b.speedK = 1.12; }
    else if (r.id === 'epic') { b.shield = 12; if (v) { v.nitro = 1; v.repair(v.maxHp * 0.5); } }
    else { b.shield = 20; b.speed = 20; b.speedK = 1.2; if (v) { v.nitro = 1; v.repair(v.maxHp); } S.econ.earn(600, v ? { x: v.x, y: 2, z: v.z } : null, { noMul: true }); }
    S.events.emit('arcade:boost', { rarity: r.id });
  }
  function endCrate() { if (crate) { S.scene.remove(crate.m); crate = null; } dropLabel(); }
  function newHeli() {
    const p = S.player.pos(), a = Math.random() * 6.283;
    const v = createVehicle(S, { kind: 'supply', team: 'neutral', model: 'heli_police', paint: 0x65d69a, hpMul: 2, x: p.x + Math.cos(a) * 170, z: p.z + Math.sin(a) * 170, yaw: a + Math.PI });
    v.place(v.x, v.z, a + Math.PI, 14); v.state.targetAlt = 14; v.keep = true; v.invulnerable = true; v.siren = false; v.reward = 0;
    const sp = S.player.vehicle, lead = sp ? 3.5 : 0;
    v.supply = { tx: p.x + (sp ? sp.vx : 0) * lead + (Math.random() - 0.5) * 30, tz: p.z + (sp ? sp.vz : 0) * lead + (Math.random() - 0.5) * 30, dropped: false, t: 0 };
    heli = v; S.ctx.ui.toast('Hélicoptère de ravitaillement en approche : une caisse va tomber !', { kind: 'info', duration: 3500 });
  }
  function drop() {
    const r = roll(), g = new THREE.Group(), box = new THREE.Mesh(crateGeo(r.col), materials().solid), chute = new THREE.Mesh(chuteGeo, materials().solid);
    box.castShadow = chute.castShadow = true; g.add(box, chute); g.position.set(heli.x, heli.y - 1.5, heli.z); S.scene.add(g);
    crate = { m: g, chute, r, y: heli.y - 1.5, x: heli.x, z: heli.z, t: 0, landed: false };
    S.ctx.ui.toast(`Largage ! Caisse ${r.name}`, { kind: r.id === 'common' ? 'info' : 'good', duration: 3500 });
  }
  const tag = (txt, css, x, z) => {
    S.camera.updateMatrixWorld(); v3.set(x, 3, z).project(S.camera);
    if (!label) { label = document.createElement('div'); label.className = 'ar-beacon-label'; document.getElementById('rw-ui').append(label); }
    const W = window.innerWidth, H = window.innerHeight, behind = v3.z > 1; let sx = (v3.x * 0.5 + 0.5) * W, sy = (-v3.y * 0.5 + 0.5) * H;
    label.textContent = txt; const hw = (label.offsetWidth || 240) / 2 + 8; sx = Math.max(hw, Math.min(W - hw, behind ? W - sx : sx)); sy = Math.max(130, Math.min(H - 130, sy));
    label.style.left = sx + 'px'; label.style.top = sy + 'px'; label.style.background = css; label.textContent = txt;
  };
  function showBadge() {                                                  // boosts actifs, sous la mini-carte
    const b = S.boost, parts = [];
    if (b.shield > 0) parts.push(`BOUCLIER ${Math.ceil(b.shield)} s`); if (b.speed > 0) parts.push(`VITESSE ${Math.ceil(b.speed)} s`);
    if (!parts.length) { if (badge) { badge.remove(); badge = null; } return; }
    if (!badge) { badge = document.createElement('div'); badge.className = 'ar-boost'; document.getElementById('rw-ui').append(badge); }
    badge.textContent = parts.join('  ·  ');
  }
  return {
    target: () => (crate ? { x: crate.x, z: crate.z, rarity: crate.r.id } : null),
    update(dt) {
      const b = S.boost; b.shield = Math.max(0, b.shield - dt); b.speed = Math.max(0, b.speed - dt); showBadge();
      if (S.mode !== 'play') return;
      const pl = S.player.pos(), e = S.player.vehicle || S.player.person;
      timer -= dt;
      if (timer <= 0 && !heli && !crate && S.player.vehicle) { newHeli(); timer = 55 + Math.random() * 40; }
      if (heli) {                                                        // vol : cap sur le point de largage, puis on s'éloigne
        const v = heli, s = v.state, su = v.supply; su.t += dt;
        const tx = su.dropped ? pl.x + Math.cos(su.t) * 400 : su.tx, tz = su.dropped ? pl.z + Math.sin(su.t) * 400 : su.tz, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
        v.ctrl.steer = Math.max(-1, Math.min(1, -wrap(Math.atan2(-dx, -dz) - s.yaw) * 1.8)); v.ctrl.throttle = su.dropped ? 1 : d > 25 ? 1 : 0.3; v.ctrl.lift = Math.max(-1, Math.min(1, (14 - s.alt) * 0.5));
        if (!su.dropped && d < 14) { su.dropped = true; su.t = 0; drop(); }
        if (Math.hypot(v.x - pl.x, v.z - pl.z) > 260 || su.t > 40) { removeVehicle(S, v); heli = null; }
      }
      if (crate) {
        const c = crate; c.t += dt;
        if (!c.landed) { c.y -= 5.5 * dt; if (c.y <= 0.9) { c.y = 0.9; c.landed = true; c.chute.visible = false; S.fx.sparks(c.x, 0.5, c.z, 8); } }
        c.m.position.set(c.x, c.landed ? 0.9 + Math.sin(c.t * 3) * 0.12 : c.y, c.z); c.m.rotation.y += dt * (c.landed ? 1.2 : 0.3);
        const d = e ? Math.hypot(e.x - c.x, e.z - c.z) : 999;
        if (c.landed && e && d < 3.6 && Math.abs(e.y - 0) < 3) {
          applyBoost(c.r, S.player.vehicle); S.fx.debris(c.x, 1.2, c.z, [c.r.col, 0xffffff], 22, 1.2);
          S.ctx.ui.toast(c.r.id === 'common' ? 'Caisse commune : +1 kit de soin, nitro +50 %' : c.r.id === 'rare' ? 'Caisse RARE : nitro plein, vitesse +12 % (15 s)' : c.r.id === 'epic' ? 'Caisse ÉPIQUE : bouclier 12 s, réparation 50 %, nitro plein' : 'Caisse LÉGENDAIRE : bouclier 20 s, vitesse +20 %, réparation totale, +600 $', { kind: 'good', duration: 4500 });
          endCrate();
        } else if (c.t > 75) { endCrate(); }
        else tag(`CAISSE ${c.r.name} ${Math.round(Math.hypot(c.x - pl.x, c.z - pl.z))} m`, c.r.css, c.x, c.z);
      }
    },
    clear() { endCrate(); if (heli && !heli.dead) removeVehicle(S, heli); heli = null; S.boost.shield = S.boost.speed = 0; timer = 28; showBadge(); },
  };
}
