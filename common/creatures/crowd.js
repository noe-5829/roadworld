// Foules instanciées : N créatures du même type/style/variante dessinées avec UN InstancedMesh par pièce du modèle
// (4 à 12 appels de rendu pour TOUTE la foule, au lieu de 4 à 12 par créature). C'est ce qui tient le budget du MacBook Air M1.
// Chaque membre est une vraie créature « sans maillage » (même animation, mêmes méthodes : play, setSpeed, face, group…) ;
// son `group` n'est PAS dans la scène : le jeu le déplace comme d'habitude, la foule lit sa matrice et la dessine.
// Économies de calcul : au-delà de `near` mètres du `focus` (la caméra) l'animation ne se recalcule qu'une image sur 3,
// au-delà de `far` le membre n'est plus ni animé ni dessiné. Pas d'ombres projetées par défaut (coûteuses sur 100 instances).
import { createCreature, sharedMaterial } from './creature.js';
import { resolveType, META } from './registry.js';

/**
 * createCrowd('pigeon', { style, variant, capacity: 48, near: 45, far: 140, shadows: false, parent, THREE })
 * @returns {{ group, type, capacity, acquire, release, update, stats, rebase, dispose }}
 *   acquire() → membre (créature sans maillage) ou null si la foule est pleine ; release(membre) ou membre.dispose() le rend.
 */
export function createCrowd(type, opts) {
  const o = opts || {}, THREE = o.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined);
  if (!THREE) throw new Error('createCrowd : THREE introuvable');
  const id = resolveType(type);
  if (!id) throw new Error('createCrowd : type inconnu « ' + type + ' »');
  const cap = o.capacity || 48, near = o.near === undefined ? 45 : o.near, far = o.far === undefined ? 140 : o.far;
  const group = new THREE.Group(); group.name = 'crowd:' + id;
  const members = [], free = [], ims = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);
  let hi = 0, frame = 0, proto = null;                             // hi = nombre d'emplacements à dessiner

  const make = () => {
    const m = createCreature(id, { THREE, style: o.style, variant: o.variant, scale: o.scale, _noMesh: true });
    m._slot = members.length; m._acc = 0; m._n = (Math.random() * 3) | 0; m._hidden = false; m.active = false;
    m.dispose = () => crowd.release(m);
    if (!proto) {                                                   // les pièces (géométries partagées) sont connues dès le 1er membre
      proto = m;
      for (const p of m.parts) {
        const im = new THREE.InstancedMesh(p.geo, sharedMaterial(THREE), cap);
        im.frustumCulled = false; im.castShadow = o.shadows === true; im.count = 0;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        for (let i = 0; i < cap; i++) im.setMatrixAt(i, zero);
        ims.push(im); group.add(im);
      }
    }
    members.push(m); return m;
  };
  const writeZero = (slot) => { for (const im of ims) im.setMatrixAt(slot, zero); };
  const recount = () => { hi = 0; for (const m of members) if (m.active && m._slot + 1 > hi) hi = m._slot + 1; for (const im of ims) { im.count = hi; im.instanceMatrix.needsUpdate = true; } };

  const crowd = {
    group, type: id, capacity: cap, members,
    acquire() {
      let m = free.pop();
      if (!m) { if (members.length >= cap) return null; m = make(); }
      m.active = true; m._hidden = false; m._acc = 0; m.speed = 0; m.bank = 0; m.pitch = 0; m.glide = 0; m.anim = 'idle';
      m.group.position.set(0, 0, 0); m.group.rotation.set(0, 0, 0);
      if (m._slot + 1 > hi) recount();
      return m;
    },
    release(m) {
      if (!m || !m.active) return;
      m.active = false; writeZero(m._slot); free.push(m); recount();
    },
    /** À appeler à chaque pas ; focus = { x, y, z } (position de la caméra) pour l'économie de calcul. */
    update(dt, focus) {
      frame++;
      const n2 = near * near, f2 = far * far;
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        if (!m.active) continue;
        let d2 = 0;
        if (focus) { const dx = m.group.position.x - focus.x, dz = m.group.position.z - focus.z; d2 = dx * dx + dz * dz; }
        if (d2 > f2) { if (!m._hidden) { writeZero(m._slot); m._hidden = true; } m._acc += dt; continue; }
        m._hidden = false; m._acc += dt;
        if (d2 < n2 || (frame + m._n) % 3 === 0) { m.update(m._acc); m._acc = 0; }    // loin : une image sur trois
        m.group.updateMatrixWorld(true);
        const ps = m.parts;
        for (let j = 0; j < ims.length; j++) ims[j].setMatrixAt(m._slot, ps[j].obj.matrixWorld);
      }
      for (let j = 0; j < ims.length; j++) ims[j].instanceMatrix.needsUpdate = true;
    },
    /** Origine flottante : décale tous les membres. */
    rebase(dx, dz) { for (const m of members) { m.group.position.x -= dx; m.group.position.z -= dz; } },
    stats() {
      let act = 0; for (const m of members) if (m.active) act++;
      return { active: act, capacity: cap, drawCalls: act ? ims.length : 0, triangles: proto ? (proto.info.triangles * act) | 0 : 0 };
    },
    dispose() { if (group.parent) group.parent.remove(group); for (const im of ims) im.dispose(); members.length = 0; free.length = 0; ims.length = 0; },
  };
  if (o.parent) o.parent.add(group);
  return crowd;
}

/**
 * Ensemble de foules, une par (type, variante), créées à la demande : le point d'entrée simple.
 *   const crowds = createCrowdSet({ THREE, style, parent: scene });
 *   const pigeon = crowds.acquire('pigeon', 1);  pigeon.group.position.set(…);  pigeon.play('walk');
 *   crowds.update(dt, camera.position);
 */
export function createCrowdSet(opts) {
  const o = opts || {}, map = new Map();
  return {
    crowds: map,
    acquire(type, variant) {
      const id = resolveType(type); if (!id) return null;
      const v = ((variant | 0) % META[id].variants + META[id].variants) % META[id].variants, key = id + '|' + v;
      let c = map.get(key);
      if (!c) { c = createCrowd(id, Object.assign({}, o, { variant: v })); map.set(key, c); }
      return c.acquire();
    },
    update(dt, focus) { for (const c of map.values()) c.update(dt, focus); },
    rebase(dx, dz) { for (const c of map.values()) c.rebase(dx, dz); },
    stats() { const s = { crowds: map.size, active: 0, drawCalls: 0, triangles: 0 }; for (const c of map.values()) { const k = c.stats(); s.active += k.active; s.drawCalls += k.drawCalls; s.triangles += k.triangles; } return s; },
    dispose() { for (const c of map.values()) c.dispose(); map.clear(); },
  };
}
