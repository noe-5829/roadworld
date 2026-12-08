// Repère 3D pour poser une rampe : trajectoire prévue, case d'atterrissage, contour de la rampe. Ne dessine que des lignes (aucune texture).
// Utilisation : const guide = createRampGuide(ctx); guide.set(planRamp({ … }), { x, y, z, yaw, width }) ; guide.setVisible(false) ; guide.dispose().
import { trajectoryPoints } from './ramps.js';

export function createRampGuide(ctx, opts = {}) {
  const THREE = ctx.THREE, color = opts.color != null ? opts.color : 0xffd23f;
  const group = new THREE.Group(); group.visible = opts.visible !== false; group.name = 'stunts-ramp-guide';
  const mat = new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true });
  const matDim = new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.55 });
  let objs = [];
  const clear = () => { for (const o of objs) { group.remove(o); o.geometry.dispose(); } objs = []; };
  const add = (Cls, pts, m) => { const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))); const o = new Cls(g, m); o.renderOrder = 10; group.add(o); objs.push(o); };

  /** plan : résultat de planRamp ; at : { x, y, z } = bout de la rampe (la lèvre), yaw = cap (0 = vers −Z), width = largeur de la rampe (m). */
  function set(plan, at) {
    clear();
    const w = at.width || 10, hw = w / 2, d = plan.distance, drop = plan.height - plan.landingRise;
    group.position.set(at.x, at.y, at.z); group.rotation.y = at.yaw || 0;       // repère local : avant = −Z, y = 0 à la lèvre
    add(THREE.Line, trajectoryPoints(plan, 2).map((p) => [0, p.y, -p.x]), mat);                                     // trajectoire
    const ly = -drop;
    add(THREE.LineLoop, [[-hw, ly, -d - 3], [hw, ly, -d - 3], [hw, ly, -d + 3], [-hw, ly, -d + 3]], mat);            // case d'atterrissage (6 m de profondeur)
    add(THREE.LineSegments, [[-hw, ly, -d], [hw, ly, -d], [0, ly, -d - 3], [0, ly, -d + 3]], matDim);                // croix
    const L = plan.length, H = plan.height;                                                                           // contour de la rampe
    for (const x of [-hw, hw]) add(THREE.LineLoop, [[x, 0, 0], [x, -H, L], [x, -H, 0]], matDim);
    add(THREE.LineSegments, [[-hw, 0, 0], [hw, 0, 0], [-hw, -H, L], [hw, -H, L]], matDim);
  }
  return { group, set, setVisible(on) { group.visible = !!on; }, get visible() { return group.visible; }, clear, dispose() { clear(); mat.dispose(); matDim.dispose(); if (group.parent) group.parent.remove(group); } };
}
