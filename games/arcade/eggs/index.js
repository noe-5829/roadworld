// Easter eggs : cubes dorés cachés dans 24 structures du monde + 14 exploits. Tout est enregistré dans la sauvegarde.
import { PLACES, EVENTS, EGG_TOTAL, spotFor } from './defs.js';
import { createSmash } from './smash.js';
import { biomeOf, CELL } from '../world/layout.js';

export function createEggs(S) {
  const THREE = S.ctx.THREE;
  const spots = new Map();                                    // clé de cellule → définition
  PLACES.forEach((d, i) => { let [cx, cz] = spotFor(i, biomeOf); while (spots.has(cx * 100003 + cz)) cz++; spots.set(cx * 100003 + cz, d); });
  const markers = [];
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xfad24c }), whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const geo = new THREE.BoxGeometry(1.7, 1.7, 1.7), geo2 = new THREE.BoxGeometry(0.8, 0.8, 0.8);
  const st = { rev: 0, idle: 0, spin: 0, lastYaw: 0, lastDestroy: 0, fast: 0, walk: 0, roof: 0, pumps: [], boost: 0, boostFull: false };
  const found = (id) => !!S.save.eggs[id];
  const def = (id) => PLACES.find((d) => d.id === id) || EVENTS.find((d) => d.id === id);

  function grant(id) {
    if (found(id)) return;
    const d = def(id); S.save.eggs[id] = 1;
    S.events.emit('arcade:egg', { id });
    S.econ.earn(d.reward || 500, null, { silent: true, noMul: true });
    let extra = '';
    if (d.unlockVeh) { S.save.owned[d.unlockVeh] = S.save.owned[d.unlockVeh] || { lvl: 0, paint: null }; extra = ' — véhicule secret débloqué !'; }
    if (d.unlockChar) { S.save.chars[d.unlockChar] = 1; extra = ' — personnage secret débloqué !'; }
    S.ctx.ui.toast(`Easter egg ${Object.keys(S.save.eggs).length}/${EGG_TOTAL} : ${d.name}${extra}`, { kind: 'good', duration: 4500 });
    S.ctx.save.set('p', S.save);
  }
  const E = {
    total: EGG_TOTAL, grant,
    markers: () => markers,                                   // cubes dorés actuellement dans le monde (repères et carte)
    eggAt: (cx, cz) => { const d = spots.get(cx * 100003 + cz); return d && !found(d.id) ? d : (d ? { ...d, build: d.build, found: true } : null); },
    onCell(cx, cz, cell) {
      if (!cell.eggSpot || found(cell.eggSpot.def.id)) return;
      const d = cell.eggSpot.def, m = new THREE.Mesh(geo, goldMat), m2 = new THREE.Mesh(geo2, whiteMat);
      m.position.set(cell.eggSpot.x, d.h, cell.eggSpot.z); m.add(m2); S.scene.add(m);
      markers.push({ m, d, cell, x: cell.eggSpot.x, z: cell.eggSpot.z, t: Math.random() * 6 });
    },
    onCellFree(cx, cz, cell) { for (let i = markers.length - 1; i >= 0; i--) if (markers[i].cell === cell) { S.scene.remove(markers[i].m); markers.splice(i, 1); } },
    update(dt, t) {
      smash.update(dt);
      const e = S.player.vehicle || S.player.person;
      for (let i = markers.length - 1; i >= 0; i--) {
        const k = markers[i]; k.t += dt;
        k.m.rotation.y = k.t * 2; k.m.rotation.x = 0.6; k.m.position.y = k.d.h + Math.sin(k.t * 2.4) * 0.25;
        if (e) {
          const dx = e.x - k.x, dz = e.z - k.z, d2 = dx * dx + dz * dz;
          if (d2 < 3600 && Math.random() < 0.06) S.fx.sparks(k.x + (Math.random() - 0.5) * 2, k.d.h + Math.random() * 1.5, k.z + (Math.random() - 0.5) * 2, 1);
          if (d2 < 11 && Math.abs((e.y + (S.player.vehicle ? 1.1 : 0.9)) - k.d.h) < 2.8) {
            S.fx.explosion(k.x, k.d.h - 0.5, k.z, 0.5); S.fx.debris(k.x, k.d.h, k.z, [0xfad24c, 0xffffff], 18, 1.2);
            S.scene.remove(k.m); markers.splice(i, 1); grant(k.d.id);
          }
        }
      }
    },
    /** Exploits : appelé à chaque pas de jeu en partie. */
    tick(dt) {
      const v = S.player.vehicle, p = S.player.person, run = S.run;
      if (v && !v.destroyed) {
        st.rev = v.speed < -3 ? st.rev + -v.speed * dt : 0; if (st.rev >= 300) grant('recul');
        st.idle = Math.abs(v.speed) < 0.5 && S.wanted.level === 0 && !v.air ? st.idle + dt : 0; if (st.idle >= 45) grant('pause');
        if (v.air) { let dy = v.yaw - st.lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); st.spin += Math.abs(dy); if (st.spin >= 4 * Math.PI) grant('vrille'); } else st.spin = 0;
        st.lastYaw = v.yaw;
        st.fast = Math.abs(v.speed) * 3.6 > 100 ? st.fast + dt : st.fast; if (st.fast >= 60) grant('sansfrein');
        if (v.boosting) { if (v.nitro > 0.9) st.boostFull = true; if (st.boostFull && v.nitro < 0.04) { grant('nitro20'); st.boostFull = false; } } else st.boostFull = false;
      }
      if (p) { st.walk += Math.hypot(p.vx, p.vz) * dt; if (st.walk >= 400) grant('pied'); }
      if (run.time - st.lastDestroy >= 150) grant('pacifiste');
      if (run.biomes.size >= 6) grant('monde');
    },
    reset() { smash.clear(); Object.assign(st, { rev: 0, idle: 0, spin: 0, lastDestroy: 0, fast: 0, walk: 0, roof: 0, pumps: [], boostFull: false }); },
    view() { return [...PLACES.map((d) => ({ id: d.id, name: d.name, found: found(d.id), hint: 'Une cachette quelque part dans le monde…' })), ...EVENTS.map((d) => ({ id: d.id, name: d.name, found: found(d.id), hint: d.hint }))]; },
  };
  const smash = createSmash(S, grant);
  E.smash = smash;
  S.events.on('arcade:drift', (e) => { if (e.dist >= 200) grant('drift200'); });
  S.events.on('arcade:jump', (e) => { if (e.dist >= 60) grant('saut60'); if (e.onRoof && ++st.roof >= 3) grant('trio'); });
  S.events.on('arcade:chain', (e) => { if (e.count >= 5) grant('carambolage'); });
  S.events.on('arcade:wanted', (e) => { if (e.level >= 6) grant('max'); });
  S.events.on('arcade:destroyed', (e) => { if (e.byPlayer) st.lastDestroy = S.run.time; });
  S.events.on('arcade:prop', (e) => {
    st.lastDestroy = S.run.time;
    if (e.type === 'pump') { const t = S.run.time; st.pumps = st.pumps.filter((x) => t - x < 6); st.pumps.push(t); if (st.pumps.length >= 3) grant('pompiers'); }
  });
  return E;
}
