// Défi « Sauvetage » : une personne attend au bord de la route (colonne verte) ; on la prend à bord en s'arrêtant près d'elle,
// puis on la conduit à l'hôpital (colonne rouge) avant la fin du chrono. Récompense selon le temps restant.
import { createPed, removePed } from '../people/ped.js';
import { CELL, roadHalf } from '../world/layout.js';

import { belowHud } from '../screens/hudzone.js';

export function createRescue(S) {
  const THREE = S.ctx.THREE, v3 = new THREE.Vector3();
  const mats = { person: new THREE.MeshBasicMaterial({ color: 0x65d69a, transparent: true, opacity: 0.5, depthWrite: false }), hospital: new THREE.MeshBasicMaterial({ color: 0xe24b4b, transparent: true, opacity: 0.5, depthWrite: false }) };
  let st = null, label = null;
  const column = (x, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(4, 70, 4), mat); m.position.set(x, 35, z); S.scene.add(m); return m; };
  const dropLabel = () => { if (label) { label.remove(); label = null; } };
  function end(ok, msg) {
    if (st) { if (st.mesh) S.scene.remove(st.mesh); if (st.ped && !st.ped.dead) removePed(S, st.ped); }
    st = null; dropLabel(); S.ctx.ui.hud.set('timer', null);
    if (msg) S.ctx.ui.toast(msg, { kind: ok ? 'good' : 'bad', duration: 3000 });
  }
  function spot(near) {
    const r = S.world.roadSpawn(near.x, near.z, 110, 170); if (!r) return null;
    const off = (roadHalf(r.line) + 1.2) * (Math.random() < 0.5 ? 1 : -1);          // sur le trottoir
    return { x: r.axis === 'v' ? r.line * CELL + off : r.x, z: r.axis === 'v' ? r.z : r.line * CELL + off };
  }
  return {
    active: () => !!st,
    target: () => (st ? { x: st.x, z: st.z, kind: st.stage } : null),
    start() {
      const p = S.player.pos(); if (!S.player.vehicle) return false;
      const a = spot(p); if (!a) return false;
      const ped = createPed(S, { x: a.x, z: a.z, module: 'civil', kind: 'civil', team: 'civil', hp: 1 }); if (!ped) return false;
      ped.rescue = true; ped.ai = null;
      st = { stage: 'fetch', x: a.x, z: a.z, ped, mesh: column(a.x, a.z, mats.person), left: Math.round(30 + Math.hypot(a.x - p.x, a.z - p.z) / 9) };
      S.ctx.ui.toast('Sauvetage : une personne a besoin d\'aide ! Arrête-toi près d\'elle (colonne verte).', { kind: 'info', duration: 4500 });
      return true;
    },
    update(dt) {
      if (!st) return;
      const v = S.player.vehicle, pp = S.player.pos();
      st.left -= dt; S.ctx.ui.hud.set('timer', Math.max(0, Math.ceil(st.left)));
      if (st.left <= 0) return end(false, 'Sauvetage raté : trop tard.');
      if (st.stage === 'fetch' && st.ped.dead) return end(false, 'Sauvetage raté.');
      if (v && !v.destroyed) {
        const d = Math.hypot(v.x - st.x, v.z - st.z);
        if (st.stage === 'fetch' && d < 6 && Math.abs(v.speed) < 9) {
          removePed(S, st.ped); st.ped = null; S.scene.remove(st.mesh);
          const h = spot(pp) || { x: pp.x + 140, z: pp.z };
          st.stage = 'carry'; st.x = h.x; st.z = h.z; st.mesh = column(h.x, h.z, mats.hospital); st.left = Math.round(22 + Math.hypot(h.x - pp.x, h.z - pp.z) / 10);
          S.ctx.ui.toast('À bord ! Emmène-la à l\'hôpital (colonne rouge).', { kind: 'good', duration: 3500 });
        } else if (st.stage === 'carry' && d < 9) {
          const gain = 450 + Math.round(st.left * 8); S.events.emit('arcade:rescue', {});
          S.econ.earn(gain, { x: v.x, y: 1, z: v.z }); S.fx.debris(st.x, 2, st.z, [0xe24b4b, 0xffffff], 20, 1.2); end(true, `Sauvetage réussi ! +${gain} $`); return;
        }
      }
      S.camera.updateMatrixWorld(); v3.set(st.x, 3, st.z).project(S.camera);
      if (!label) { label = document.createElement('div'); label.className = 'ar-beacon-label'; document.getElementById('rw-ui').append(label); }
      const W = window.innerWidth, H = window.innerHeight, behind = v3.z > 1; let sx = (v3.x * 0.5 + 0.5) * W, sy = (-v3.y * 0.5 + 0.5) * H;
      sx = Math.max(110, Math.min(W - 230, behind ? W - sx : sx)); sy = belowHud(sx, Math.max(130, Math.min(H - 130, sy)), 100, 14);
      label.style.left = sx + 'px'; label.style.top = sy + 'px'; label.style.background = st.stage === 'fetch' ? '#2e9e5a' : '#c0392b';
      label.textContent = (st.stage === 'fetch' ? 'PERSONNE ' : 'HÔPITAL ') + Math.round(Math.hypot(st.x - pp.x, st.z - pp.z)) + ' m';
    },
    clear() { end(false, null); },
  };
}
