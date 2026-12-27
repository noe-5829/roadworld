// Largages : un hélicoptère de ravitaillement survole la zone et lâche une caisse à parachute. Chaque caisse a une RARETÉ (commune, rare,
// épique, légendaire — comme les véhicules) qui décide du boost : soin, nitro, vitesse, bouclier. Étiquette « CAISSE <rareté> n m » à l'écran.
import { createVehicle, removeVehicle } from '../cars/vehicle.js';
import { VB } from '../gfx/voxel.js';
import { materials } from '../gfx/voxel.js';
import { createDropZone } from './dropzone.js';
import { belowHud } from '../screens/hudzone.js';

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
  const zone = createDropZone(S);
  const crateGeo = (col) => { const b = new VB(); b.box(0, 0, 0, 1.6, 1.4, 1.6, col); b.box(0, 1.4, 0, 1.7, 0.2, 1.7, 0xf4f2e9); b.box(0, 0.5, 0, 1.7, 0.3, 1.7, 0x23242a); return b.geometry(); };
  const chuteGeo = (col) => { const b = new VB(); b.box(0, 5.2, 0, 5, 0.4, 5, col); b.box(0, 5.6, 0, 3.4, 0.35, 3.4, 0xf4f2e9); b.box(0, 5.95, 0, 1.8, 0.3, 1.8, col); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) b.box(x * 0.6, 1.5, z * 0.6, 0.08, 3.7, 0.08, 0x23242a); return b.geometry(); };
  // repères : colonne de lumière + cercle au sol sur le point visé, visibles dès que la caisse quitte l'hélico
  const beamGeo = new THREE.CylinderGeometry(0.9, 0.9, 46, 10, 1, true).translate(0, 23, 0);
  const ringGeo = new THREE.RingGeometry(2.3, 3.1, 28).rotateX(-Math.PI / 2).translate(0, 0.14, 0);
  function marker(col, x, z) {
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    const g = new THREE.Group(), ring = new THREE.Mesh(ringGeo, mat);
    g.add(new THREE.Mesh(beamGeo, mat), ring); g.position.set(x, 0, z); S.scene.add(g);
    return { g, ring, mat };
  }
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
  function endCrate() { if (crate) { S.scene.remove(crate.m, crate.mark.g); crate.mark.mat.dispose(); crate = null; } dropLabel(); }
  function newHeli() {
    const p = S.player.pos(), a = Math.random() * 6.283;
    const v = createVehicle(S, { kind: 'supply', team: 'neutral', model: 'heli_police', paint: 0x65d69a, hpMul: 2, x: p.x + Math.cos(a) * 170, z: p.z + Math.sin(a) * 170, yaw: a + Math.PI });
    v.place(v.x, v.z, a + Math.PI, 14); v.state.targetAlt = 14; v.keep = true; v.invulnerable = true; v.siren = false; v.reward = 0;
    const sp = S.player.vehicle, lead = sp ? 3.5 : 0;
    v.supply = { tx: p.x + (sp ? sp.vx : 0) * lead + (Math.random() - 0.5) * 30, tz: p.z + (sp ? sp.vz : 0) * lead + (Math.random() - 0.5) * 30, dropped: false, t: 0 };
    heli = v; S.ctx.ui.toast('Hélicoptère de ravitaillement en approche : une caisse va tomber !', { kind: 'info', duration: 3500 });
  }
  /** Choisit (ou rechoisit) le point au sol : près de la cible prévue, à défaut près du joueur. */
  function aim(su) {
    const p = S.player.pos(), spot = zone.find(su.tx, su.tz) || zone.find(p.x, p.z);
    if (spot) { su.tx = spot.x; su.tz = spot.z; }
    su.aimed = !!spot;
  }
  const geos = new Map();                                                 // une géométrie par rareté, réutilisée : rien ne s'accumule
  const cached = (kind, make, col) => { const k = kind + col; if (!geos.has(k)) geos.set(k, make(col)); return geos.get(k); };
  function drop(spot) {
    const r = roll(), g = new THREE.Group(), box = new THREE.Mesh(cached('caisse', crateGeo, r.col), materials().solid), chute = new THREE.Mesh(cached('voile', chuteGeo, r.col), materials().solid);
    box.castShadow = chute.castShadow = true; g.add(box, chute); g.position.set(heli.x, heli.y - 1.5, heli.z); S.scene.add(g);
    crate = { m: g, chute, mark: marker(r.col, spot.x, spot.z), r, y: heli.y - 1.5, x: spot.x, z: spot.z, fromX: heli.x, fromZ: heli.z, t: 0, landed: false };
    S.ctx.ui.toast(`Largage ! Caisse ${r.name}`, { kind: r.id === 'common' ? 'info' : 'good', duration: 3500 });
  }
  const tag = (txt, css, x, z) => {
    S.camera.updateMatrixWorld(); v3.set(x, 5.5, z).project(S.camera);
    if (!label) { label = document.createElement('div'); label.className = 'ar-beacon-label'; document.getElementById('rw-ui').append(label); }
    const W = window.innerWidth, H = window.innerHeight, behind = v3.z > 1; let sx = (v3.x * 0.5 + 0.5) * W, sy = (-v3.y * 0.5 + 0.5) * H;
    if (behind) { sx = W - sx; sy = H - sy; }
    const off = behind || sx < 0 || sx > W || sy < 0 || sy > H, angle = Math.atan2(sy - H / 2, sx - W / 2);
    label.textContent = txt;
    if (off) { const a = document.createElement('i'); a.className = 'ar-arrow'; a.style.transform = `rotate(${angle}rad)`; label.prepend(a); }   // hors champ : flèche vers la caisse
    const hw = (label.offsetWidth || 240) / 2 + 8; sx = Math.max(hw, Math.min(W - hw, sx)); sy = belowHud(sx, Math.max(130, Math.min(H - 130, sy)), hw, 14);
    label.style.left = sx + 'px'; label.style.top = sy + 'px'; label.style.background = css;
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
        // le point exact se choisit en approche : les cellules autour sont alors chargées
        if (!su.dropped && !su.aimed && su.t >= (su.retry || 0) && Math.hypot(su.tx - v.x, su.tz - v.z) < 70) { aim(su); su.retry = su.t + 0.5; }
        const tx = su.dropped ? pl.x + Math.cos(su.t) * 400 : su.tx, tz = su.dropped ? pl.z + Math.sin(su.t) * 400 : su.tz, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
        v.ctrl.steer = Math.max(-1, Math.min(1, -wrap(Math.atan2(-dx, -dz) - s.yaw) * 1.8)); v.ctrl.throttle = su.dropped ? 1 : d > 25 ? 1 : 0.3; v.ctrl.lift = Math.max(-1, Math.min(1, (14 - s.alt) * 0.5));
        if (!su.dropped && su.aimed && d < 14) {
          if (zone.ok(su.tx, su.tz)) { su.dropped = true; su.t = 0; drop({ x: su.tx, z: su.tz }); }
          else aim(su);                                                   // la zone s'est déchargée entre-temps
        }
        if (Math.hypot(v.x - pl.x, v.z - pl.z) > 260 || su.t > 40) { removeVehicle(S, v); heli = null; }
      }
      if (crate) {
        const c = crate; c.t += dt;
        if (!c.landed) { c.y -= 3.6 * dt; if (c.y <= 0.9) { c.y = 0.9; c.landed = true; c.chute.visible = false; S.fx.sparks(c.x, 0.5, c.z, 8); } }
        const k = Math.min(1, c.t / 1.2);                                  // la caisse glisse de l'hélico vers le point visé, puis tombe droit
        c.m.position.set(c.fromX + (c.x - c.fromX) * k, c.landed ? 0.9 + Math.sin(c.t * 3) * 0.12 : c.y, c.fromZ + (c.z - c.fromZ) * k); c.m.rotation.y += dt * (c.landed ? 1.2 : 0.3);
        const pulse = 1 + Math.sin(c.t * 5) * 0.14; c.mark.ring.scale.set(pulse, 1, pulse); c.mark.mat.opacity = c.landed ? 0.38 : 0.55;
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
