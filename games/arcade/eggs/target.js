// Défi « Cible » : un véhicule rouge marqué file à toute allure sur les routes ; il faut le détruire avant la fin du chrono.
import { createVehicle, removeVehicle } from '../cars/vehicle.js';

import { belowHud } from '../screens/hudzone.js';

export function createTarget(S) {
  const THREE = S.ctx.THREE, v3 = new THREE.Vector3(), mat = new THREE.MeshBasicMaterial({ color: 0xf08a2b, transparent: true, opacity: 0.55, depthWrite: false });
  let st = null, label = null, mesh = null;
  const end = (ok, msg) => {
    if (st && st.v && !st.v.dead) { st.v.keep = false; st.v.target = false; if (!ok && st.v.ai) st.v.ai.cruise = 12; }
    if (mesh) { S.scene.remove(mesh); mesh.geometry.dispose(); mesh = null; }
    if (label) { label.remove(); label = null; }
    st = null; S.ctx.ui.hud.set('timer', null);
    if (msg) S.ctx.ui.toast(msg, { kind: ok ? 'good' : 'bad', duration: 3000 });
  };
  S.events.on('arcade:destroyed', (e) => {
    if (!st || e.vehicle !== st.v) return;
    if (e.byPlayer) { const gain = 380 + Math.round(st.left * 7); S.events.emit('arcade:target', {}); S.econ.earn(gain, { x: e.vehicle.x, y: 1, z: e.vehicle.z }); end(true, `Cible détruite ! +${gain} $`); }
    else end(false, 'Cible perdue : elle a été détruite par un autre.');
  });
  return {
    active: () => !!st,
    target: () => (st && st.v && !st.v.dead ? { x: st.v.x, z: st.v.z } : null),
    start() {
      const p = S.player.pos(); if (!S.player.vehicle) return false;
      const sp = S.world.roadSpawn(p.x, p.z, 90, 140); if (!sp) return false;
      const v = createVehicle(S, { kind: 'civil', team: 'civil', model: 'sport', paint: 0xe24b4b, detail: 'normal', hpMul: 1.2, x: sp.x, z: sp.z, yaw: sp.yaw });
      v.vx = -Math.sin(v.yaw) * 14; v.vz = -Math.cos(v.yaw) * 14; v.keep = true; v.target = true; v.reward = 0;
      S.traffic.adopt(v, sp, 24);
      st = { v, left: 70 };
      mesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 40, 2.4), mat); S.scene.add(mesh);
      S.ctx.ui.toast('Cible : détruis la voiture rouge marquée avant la fin du chrono !', { kind: 'info', duration: 4500 });
      return true;
    },
    update(dt) {
      if (!st) return;
      if (st.v.dead) return end(false, null);
      st.left -= dt; S.ctx.ui.hud.set('timer', Math.max(0, Math.ceil(st.left)));
      if (st.left <= 0) return end(false, 'Cible échappée : trop tard.');
      mesh.position.set(st.v.x, 20, st.v.z);
      const pp = S.player.pos(), dist = Math.hypot(st.v.x - pp.x, st.v.z - pp.z);
      if (dist > 260) return end(false, 'Cible perdue de vue.');
      S.camera.updateMatrixWorld(); v3.set(st.v.x, 3, st.v.z).project(S.camera);
      if (!label) { label = document.createElement('div'); label.className = 'ar-beacon-label'; label.style.background = '#c9651a'; document.getElementById('rw-ui').append(label); }
      const W = window.innerWidth, H = window.innerHeight, behind = v3.z > 1; let sx = (v3.x * 0.5 + 0.5) * W, sy = (-v3.y * 0.5 + 0.5) * H;
      sx = Math.max(110, Math.min(W - 230, behind ? W - sx : sx)); sy = belowHud(sx, Math.max(130, Math.min(H - 130, sy)), 100, 14);
      label.style.left = sx + 'px'; label.style.top = sy + 'px'; label.textContent = 'CIBLE ' + Math.round(dist) + ' m';
    },
    clear() { if (st && st.v && !st.v.dead) { st.v.keep = false; } end(false, null); },
  };
}
