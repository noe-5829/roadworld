// Foule instanciée de passants : un maillage figé par variante et par pose de marche (2 poses), instancié.
// Coût : ≤ 2 × variantes appels de rendu (invisibles quand vides), mise à jour des matrices seulement.
import { civilLook, CIVIL_VARIANTS } from './looks.js';
import { personGeos } from './build.js';
import { createPerson } from './person.js';
import { merge } from './geo.js';

/**
 * @param {object} ctx
 * @param {{max?:number, style?:'lowpoly'|'voxel', variants?:number}} opts
 */
export function createCrowd(ctx, opts = {}) {
  const THREE = ctx.THREE, style = opts.style === 'voxel' ? 'voxel' : 'lowpoly';
  const max = opts.max || (ctx.perf && ctx.perf.tier ? ctx.perf.tier.maxPeople : 16);
  const nv = Math.min(opts.variants || CIVIL_VARIANTS, CIVIL_VARIANTS);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group(); group.name = 'crowd'; ctx.scene.add(group);
  const poseGeo = (e, s) => {                                    // pose figée : s = +1 jambe gauche devant, −1 jambe droite devant
    const mk = (geo, x, y, rx) => { const g = geo.clone(); g.rotateX(rx); g.translate(x, y, 0); return g; };
    const a = 0.55 * s;
    return merge(THREE, [e.body, mk(e.leg, -e.hipX, e.hip, a), mk(e.leg, e.hipX, e.hip, -a), mk(e.arm, -e.shX, e.sh, -a * 0.9), mk(e.arm, e.shX, e.sh, a * 0.9)]);
  };
  const sets = [];                                               // [variante][pose] → { mesh, ids[] }
  for (let v = 0; v < nv; v++) {
    const e = personGeos(THREE, civilLook(v), style), row = [];
    for (const s of [1, -1]) {
      const mesh = new THREE.InstancedMesh(poseGeo(e, s), mat, max); mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); row.push(mesh);
    }
    sets.push(row);
  }
  const people = [], free = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), ax = new THREE.Vector3(0, 1, 0), eul = new THREE.Euler();
  const crowd = {
    group, get count() { return people.length - free.length; },
    /** Ajoute un passant ; renvoie son identifiant (ou -1 si la foule est pleine). { x, y, z, yaw, speed, variant } */
    add(o = {}) {
      if (crowd.count >= max) return -1;
      const rec = { on: true, x: o.x || 0, y: o.y || 0, z: o.z || 0, yaw: o.yaw || 0, speed: o.speed ?? 1.4, v: (o.variant !== undefined ? o.variant : (Math.random() * nv) | 0) % nv, ph: Math.random() * 6.28 };
      const id = free.length ? free.pop() : people.length;
      people[id] = rec; return id;
    },
    set(id, x, y, z, yaw, speed) { const r = people[id]; if (!r || !r.on) return; r.x = x; r.y = y; r.z = z; r.yaw = yaw; if (speed !== undefined) r.speed = speed; },
    remove(id) { const r = people[id]; if (r && r.on) { r.on = false; free.push(id); } },
    /** Remplace un passant par un vrai personnage articulé (pour le faire tomber, le faire voler…). */
    promote(id) {
      const r = people[id]; if (!r || !r.on) return null;
      const per = createPerson(ctx, { look: 'civil', variant: r.v, style });
      per.group.position.set(r.x, r.y, r.z); per.group.rotation.y = r.yaw; crowd.remove(id);
      return per;
    },
    update(dt) {
      const counts = sets.map((row) => [0, 0]);
      for (let i = 0; i < people.length; i++) {
        const r = people[i]; if (!r || !r.on) continue;
        r.ph += dt * (4 + r.speed * 1.8) * (r.speed > 0.15 ? 1 : 0);
        const pose = Math.sin(r.ph) >= 0 ? 0 : 1, mesh = sets[r.v][pose], n = counts[r.v][pose]++;
        if (n >= max) continue;
        q.setFromAxisAngle(ax, r.yaw);
        p.set(r.x, r.y + (r.speed > 0.15 ? Math.abs(Math.cos(r.ph)) * 0.03 : 0), r.z);
        m4.compose(p, q, sc); mesh.setMatrixAt(n, m4);
      }
      for (let v = 0; v < sets.length; v++) for (let s = 0; s < 2; s++) {
        const mesh = sets[v][s]; mesh.count = counts[v][s]; mesh.visible = mesh.count > 0;
        if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
      }
    },
    /** Origine flottante. */
    rebase(dx, dz) { for (const r of people) if (r && r.on) { r.x -= dx; r.z -= dz; } },
    dispose() { for (const row of sets) for (const m of row) { m.geometry.dispose(); m.dispose(); } mat.dispose(); ctx.scene.remove(group); },
  };
  return crowd;
}
