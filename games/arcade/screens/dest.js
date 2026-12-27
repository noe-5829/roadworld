// Destination posée sur la carte : colonne bleue dans le monde, étiquette « DESTINATION 240 m » collée au bord de l'écran, effacée à l'arrivée.
import { createMarkers } from './markers.js';

import { belowHud } from './hudzone.js';

export function createDest(S) {
  const markers = createMarkers(S);                                    // repères des bonus et objectifs, mis à jour avec la destination
  const THREE = S.ctx.THREE, mat = new THREE.MeshBasicMaterial({ color: 0x57b8f5, transparent: true, opacity: 0.5, depthWrite: false });
  let mesh = null, label = null; const v3 = new THREE.Vector3();
  const mk = () => { mesh = new THREE.Mesh(new THREE.BoxGeometry(3, 90, 3), mat); S.scene.add(mesh); label = document.createElement('div'); label.className = 'ar-beacon-label ar-dest-label'; document.getElementById('rw-ui').append(label); };
  const rm = () => { if (mesh) { S.scene.remove(mesh); mesh.geometry.dispose(); mesh = null; } if (label) { label.remove(); label = null; } };
  return {
    update() {
      markers.update();
      const d = S.dest;
      if (!d || S.mode !== 'play') { if (!d) rm(); else if (label) label.style.display = 'none'; return; }
      if (!mesh) mk();
      mesh.position.set(d.x, 45, d.z);
      const p = S.player.pos(), dist = Math.hypot(d.x - p.x, d.z - p.z);
      if (dist < 12) { S.ctx.ui.toast('Destination atteinte !', { kind: 'good', duration: 2000 }); S.dest = null; S.ctx.save.set('p', S.save); rm(); return; }
      S.camera.updateMatrixWorld(); v3.set(d.x, 3, d.z).project(S.camera);
      const W = window.innerWidth, H = window.innerHeight, behind = v3.z > 1; let sx = (v3.x * 0.5 + 0.5) * W, sy = (-v3.y * 0.5 + 0.5) * H;
      sx = Math.max(110, Math.min(W - 230, behind ? W - sx : sx)); sy = belowHud(sx, Math.max(130, Math.min(H - 130, sy)), 100, 14);
      label.style.display = 'block'; label.style.left = sx + 'px'; label.style.top = sy + 'px'; label.style.background = '#3a78d0'; label.textContent = 'DESTINATION ' + Math.round(dist) + ' m';
    },
    clear() { S.dest = null; rm(); markers.clear(); },
  };
}
