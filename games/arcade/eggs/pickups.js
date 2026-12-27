// Objets ramassables flottants (kit de réparation, liasse, bonbonne de nitro) et défis à balise (rejoindre / livrer à temps).
import { belowHud } from '../screens/hudzone.js';
import { CELL } from '../world/layout.js';

export function createPickups(S) {
  const THREE = S.ctx.THREE, list = [];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const M = { repair: new THREE.MeshBasicMaterial({ color: 0x57b8f5 }), cash: new THREE.MeshBasicMaterial({ color: 0x65d69a }), nitro: new THREE.MeshBasicMaterial({ color: 0xfad24c }), white: new THREE.MeshBasicMaterial({ color: 0xffffff }) };
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfad24c, transparent: true, opacity: 0.55, depthWrite: false });
  let spawnT = 3, beacon = null, challengeT = 20, label = null;
  const P = { beacon: () => beacon, items: () => list };

  function add(kind, x, z) {
    const m = new THREE.Mesh(geo, M[kind]); m.scale.set(1.1, 1.1, 1.1); const c = new THREE.Mesh(geo, M.white); c.scale.set(0.5, 1.15, 0.2); m.add(c); const c2 = c.clone(); c2.scale.set(1.15, 0.5, 0.2); if (kind === 'repair') m.add(c2);
    m.position.set(x, 1.4, z); S.scene.add(m); list.push({ kind, m, x, z, t: Math.random() * 6 });
  }
  function clearBeacon() { if (beacon) { S.scene.remove(beacon.m); if (beacon.m2) S.scene.remove(beacon.m2); beacon = null; } S.ctx.ui.hud.set('timer', null); if (label) label.style.display = 'none'; }

  function startChallenge(force) {                                                      // force : 'reach' | 'delivery' (sert aux essais)
    const p = S.player.pos(); if (!S.player.vehicle) return;
    const r0 = force ? 1 : Math.random();
    if (r0 < 0.2 && S.target.start()) return;                                              // « Cible » : détruire un véhicule marqué (eggs/target.js)
    if (r0 >= 0.2 && r0 < 0.45 && S.rescue.start()) return;                                  // un défi sur trois : sauvetage (eggs/rescue.js)
    const cand = S.vehicles.find((v) => v.team === 'civil' && !v.destroyed && !v.keep && Math.hypot(v.x - p.x, v.z - p.z) < 70);
    const delivery = !!cand && (force ? force === 'delivery' : Math.random() < 0.3);
    const r = S.world.roadSpawn(p.x, p.z, 120, 190); if (!r) return;
    const dist = Math.hypot(r.x - p.x, r.z - p.z), time = Math.round(dist / 15 + 22);
    const m = new THREE.Mesh(new THREE.BoxGeometry(5, 60, 5), beaconMat); m.position.set(r.x, 30, r.z); S.scene.add(m);
    beacon = { m, x: r.x, z: r.z, time, left: time, kind: delivery ? 'delivery' : 'reach' };
    if (delivery) { beacon.target = cand; beacon.picked = false; beacon.left = time + 20; beacon.pick = { x: cand.x, z: cand.z }; }
    S.ctx.ui.toast(delivery ? 'Livraison : vole la voiture marquée puis apporte-la à la balise !' : `Balise : rejoins-la en ${time} s !`, { kind: 'info', duration: 4000 });
  }

  if (!document.querySelector('.ar-beacon-label')) { label = document.createElement('div'); label.className = 'ar-beacon-label'; label.style.display = 'none'; document.getElementById('rw-ui').append(label); } else label = document.querySelector('.ar-beacon-label');
  const v3 = new THREE.Vector3();

  return Object.assign(P, {
    start: (k) => startChallenge(k),
    update(dt, t) {
      const pp = S.player.pos(), e = S.player.vehicle || S.player.person;
      spawnT -= dt;
      if (spawnT <= 0 && list.length < 5) {
        spawnT = 8 + Math.random() * 6; const r = S.world.roadSpawn(pp.x, pp.z, 35, 85);
        if (r) { const k = Math.random(); add(k < 0.4 ? 'repair' : k < 0.75 ? 'cash' : 'nitro', r.x, r.z); }
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const k = list[i]; k.t += dt; k.m.rotation.y = k.t * 2.2; k.m.position.y = 1.4 + Math.sin(k.t * 3) * 0.2;
        const d = Math.hypot(k.x - pp.x, k.z - pp.z);
        if (d > 140) { S.scene.remove(k.m); list.splice(i, 1); continue; }
        if (e && d < 2.6) {
          if (k.kind === 'repair') { S.items.repair = Math.min(3, S.items.repair + 1); S.ctx.ui.toast('Kit de réparation +1', { kind: 'good' }); }
          else if (k.kind === 'cash') S.econ.earn(180 + ((Math.random() * 200) | 0), { x: k.x, y: 1.5, z: k.z });
          else { const v = S.player.vehicle; if (v) v.nitro = 1; S.ctx.ui.toast('Nitro rechargé !', { kind: 'good' }); }
          S.fx.debris(k.x, 1.4, k.z, [0xffffff, 0xfad24c], 8, 0.7); S.scene.remove(k.m); list.splice(i, 1);
        }
      }
      // défi à balise
      if (!beacon) { if (!S.rescue.active() && !S.target.active()) challengeT -= dt; if (challengeT <= 0 && !S.rescue.active() && !S.target.active() && S.mode === 'play' && S.wanted.level < 3) { challengeT = 55 + Math.random() * 30; startChallenge(); } }
      else {
        beacon.left -= dt; beacon.m.rotation.y += dt; S.ctx.ui.hud.set('timer', Math.max(0, Math.ceil(beacon.left)));
        const v = S.player.vehicle, tgtX = beacon.kind === 'delivery' && !beacon.picked ? beacon.target.x : beacon.x, tgtZ = beacon.kind === 'delivery' && !beacon.picked ? beacon.target.z : beacon.z;
        if (beacon.kind === 'delivery' && !beacon.picked && v && v === beacon.target) { beacon.picked = true; S.ctx.ui.toast('Bien joué ! Apporte-la à la balise.', { kind: 'good' }); }
        if (beacon.kind === 'delivery' && !beacon.picked && (!beacon.target || beacon.target.dead || beacon.target.destroyed)) { S.ctx.ui.toast('Défi raté : la voiture est détruite.', { kind: 'bad' }); clearBeacon(); }
        else if (v && (beacon.kind === 'reach' || beacon.picked) && Math.hypot(v.x - beacon.x, v.z - beacon.z) < 7) {
          S.events.emit(beacon.kind === 'delivery' ? 'arcade:delivery' : 'arcade:beacon', {}); const gain = 400 + Math.round(beacon.left * 10);
          S.econ.earn(gain, { x: v.x, y: 1, z: v.z }); S.ctx.ui.toast(`Défi réussi ! +${gain} $`, { kind: 'good' }); S.fx.debris(beacon.x, 2, beacon.z, [0xfad24c, 0xffffff], 24, 1.5); clearBeacon();
        } else if (beacon.left <= 0) { S.ctx.ui.toast('Défi raté : trop tard.', { kind: 'bad' }); clearBeacon(); }
        else if (beacon) {
          S.camera.updateMatrixWorld(); v3.set(tgtX, 2, tgtZ).project(S.camera);
          const W = window.innerWidth, H = window.innerHeight; let sx = (v3.x * 0.5 + 0.5) * W, sy = (-v3.y * 0.5 + 0.5) * H;
          const behind = v3.z > 1, m = 110; sx = Math.max(m, Math.min(W - m, behind ? W - sx : sx)); sy = belowHud(sx, Math.max(m + 40, Math.min(H - m, sy)), 90, 14);
          label.style.display = 'block'; label.style.left = sx + 'px'; label.style.top = sy + 'px'; label.textContent = (beacon.kind === 'delivery' && !beacon.picked ? 'VOITURE ' : 'BALISE ') + Math.round(Math.hypot(tgtX - pp.x, tgtZ - pp.z)) + ' m';
        }
      }
    },
    clear() { for (const k of list) S.scene.remove(k.m); list.length = 0; clearBeacon(); challengeT = 20; spawnT = 3; },
  });
}
