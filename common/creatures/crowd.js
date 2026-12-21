// Foules instanciées avec niveaux de détail (LOD) : N créatures du même type/style/variante dessinées avec des InstancedMesh.
//   LOD 0 (près)  : modèle complet animé, UN InstancedMesh par pièce (4 à 12 appels pour toute la foule)
//   LOD 1 (moyen) : tout le modèle fusionné en pose de repos, UN seul InstancedMesh (1 appel), plus aucune animation
//   LOD −1 (loin ou derrière la caméra) : ni animé ni dessiné
// Les instances sont compactées à chaque image (count exact) : une instance masquée ne coûte rien au GPU, pas même une matrice nulle.
// Les seuils dépendent de la taille de la bête (un cerf se voit de plus loin qu'un papillon) et ont une hystérésis (pas de clignotement).
// Chaque membre est une vraie créature « sans maillage » (mêmes méthodes : play, setSpeed, lookAt, face, group…) ; son `group`
// n'est PAS dans la scène : le jeu le déplace comme d'habitude, la foule lit sa matrice. Pas d'ombres projetées par défaut.
import { createCreature, sharedMaterial } from './creature.js';
import { resolveType, META } from './registry.js';

/**
 * createCrowd('pigeon', { style, variant, capacity: 48, near, far, shadows: false, parent, THREE })
 * near/far (m) : seuils LOD 0→1 et 1→masqué ; par défaut selon la taille (far = longueur × 80, entre 28 et 220 m ; near = 0,4 × far).
 * @returns {{ group, type, capacity, acquire, release, update, stats, rebase, dispose }}
 */
export function createCrowd(type, opts) {
  const o = opts || {}, THREE = o.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined);
  if (!THREE) throw new Error('createCrowd : THREE introuvable');
  const id = resolveType(type);
  if (!id) throw new Error('createCrowd : type inconnu « ' + type + ' »');
  const cap = o.capacity || 48;
  const group = new THREE.Group(); group.name = 'crowd:' + id;
  const members = [], free = [], ims = [], tmp = new THREE.Matrix4();
  let nAct = 0, frame = 0, proto = null, lodMesh = null, far = o.far, near = o.near, n0 = 0, n1 = 0;

  const make = () => {
    const m = createCreature(id, { THREE, style: o.style, variant: o.variant, scale: o.scale, _noMesh: true, _lod: true });
    m._slot = members.length; m._acc = 0; m._n = (Math.random() * 3) | 0; m._lod = -2; m.active = false;
    m.dispose = () => crowd.release(m);
    if (!proto) {                                                   // pièces et géométries partagées connues dès le 1er membre
      proto = m;
      if (far === undefined) far = Math.min(220, Math.max(28, m.info.length * 80));
      if (near === undefined) near = far * 0.4;
      for (const p of m.parts) {
        const im = new THREE.InstancedMesh(p.geo, sharedMaterial(THREE, META[id].unlit), cap);
        im.frustumCulled = false; im.castShadow = o.shadows === true; im.count = 0; im.visible = false;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        ims.push(im); group.add(im);
      }
      lodMesh = new THREE.InstancedMesh(m.lod1, sharedMaterial(THREE, META[id].unlit), cap);
      lodMesh.frustumCulled = false; lodMesh.castShadow = false; lodMesh.count = 0; lodMesh.visible = false;
      lodMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(lodMesh);
    }
    members.push(m); return m;
  };

  const crowd = {
    group, type: id, capacity: cap, members,
    acquire() {
      let m = free.pop();
      if (!m) { if (members.length >= cap) return null; m = make(); }
      nAct++; m.active = true; m._lod = -2; m._acc = 0; m.speed = 0; m.bank = 0; m.pitch = 0; m.glide = 0; m.anim = 'idle'; m.alert = 0; m.look = null;
      m.group.position.set(0, 0, 0); m.group.rotation.set(0, 0, 0); m.group.scale.set(1, 1, 1);
      return m;
    },
    release(m) {
      if (!m || !m.active) return;
      nAct--; m.active = false; m._lod = -2; free.push(m);
    },
    /**
     * À appeler à chaque pas. focus = { x, y, z } (caméra) ; forward = { x, z } (direction de la caméra, normalisée) pour ne pas
     * traiter ce qui est derrière elle (au-delà de 20 m).
     */
    update(dt, focus, forward) {
      frame++;
      const nr2 = near * near, fr2 = far * far, nrOut = near * 1.12, nrOut2 = nrOut * nrOut, frIn = far * 0.92, frIn2 = frIn * frIn;
      n0 = 0; n1 = 0;                                                // instances COMPACTÉES chaque image : seules les visibles sont soumises au GPU
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        if (!m.active) continue;
        let d2 = 0, lod;
        if (focus) {
          const dx = m.group.position.x - focus.x, dz = m.group.position.z - focus.z; d2 = dx * dx + dz * dz;
          if (forward && d2 > 400 && (dx * forward.x + dz * forward.z) < -0.35 * Math.sqrt(d2)) d2 = fr2 * 4;   // derrière la caméra
        }
        const cur = m._lod;                                          // hystérésis : on ne change de niveau qu'avec une marge
        if (d2 > (cur === -1 ? frIn2 : fr2)) lod = -1;
        else if (d2 < (cur === 0 ? nrOut2 : nr2)) lod = 0;
        else lod = 1;
        if (m.dead && lod === 1) lod = 0;                           // un cadavre garde son modèle complet (chute animée, membres arrachés)
        m._lod = lod;
        m._acc += dt;
        if (lod === 0) {
          if (d2 < nr2 * 0.36 || (frame + m._n) % 2 === 0) { m.update(m._acc); m._acc = 0; }    // à mi-distance : une image sur deux
          m.group.updateMatrixWorld(true);
          const ps = m.parts;
          for (let j = 0; j < ims.length; j++) ims[j].setMatrixAt(n0, ps[j].obj.matrixWorld);
          n0++;
        } else if (lod === 1) {
          m.group.updateMatrix(); tmp.multiplyMatrices(m.group.matrix, m.model.matrix);
          lodMesh.setMatrixAt(n1++, tmp);
        }
      }
      for (let j = 0; j < ims.length; j++) { ims[j].count = n0; ims[j].visible = n0 > 0; ims[j].instanceMatrix.needsUpdate = true; }
      if (lodMesh) { lodMesh.count = n1; lodMesh.visible = n1 > 0; lodMesh.instanceMatrix.needsUpdate = true; }
    },
    /** Nombre de membres en service (sert à libérer les foules inutilisées). */
    activeCount() { return nAct; },
    /** Origine flottante : décale tous les membres. */
    rebase(dx, dz) { for (const m of members) { m.group.position.x -= dx; m.group.position.z -= dz; } },
    stats() {
      let act = 0; for (const m of members) if (m.active) act++;
      return { active: act, capacity: cap, lod0: n0, lod1: n1, drawCalls: (n0 ? ims.length : 0) + (n1 ? 1 : 0), triangles: proto ? ((proto.info.triangles * n0 + proto.lod1Tris * n1) | 0) : 0, near, far };
    },
    dispose() { if (group.parent) group.parent.remove(group); for (const im of ims) im.dispose(); if (lodMesh) lodMesh.dispose(); members.length = 0; free.length = 0; ims.length = 0; },
  };
  if (o.parent) o.parent.add(group);
  return crowd;
}

/**
 * Ensemble de foules, une par (type, variante), créées À LA DEMANDE (chargement paresseux) et libérées quand elles se vident : le point d'entrée simple.
 *   const crowds = createCrowdSet({ THREE, style, parent: scene });
 *   const pigeon = crowds.acquire('pigeon', 1);  pigeon.group.position.set(…);  pigeon.play('walk');
 *   crowds.update(dt, camera.position, cameraForward);          // UNE fois par image, même si plusieurs systèmes partagent l'ensemble
 */
export function createCrowdSet(opts) {
  const o = opts || {}, map = new Map();
  return {
    crowds: map,
    acquire(type, variant) {
      const id = resolveType(type); if (!id || (META[id].glb && !META[id].glbStatic)) return null;     // un animal à squelette ne s'instancie pas (Three r128) : l'appelant le crée seul
      const v = ((variant | 0) % META[id].variants + META[id].variants) % META[id].variants, key = id + '|' + v;
      let c = map.get(key);
      if (!c) { c = createCrowd(id, Object.assign({}, o, { variant: v })); map.set(key, c); }
      return c.acquire();
    },
    /** Chaque image. Une foule sans aucun membre depuis `pruneAfter` s (30 s par défaut) est libérée : rien ne reste en mémoire pour un animal qui n'est plus là. */
    update(dt, focus, forward) {
      for (const [key, c] of map) {
        c.update(dt, focus, forward);
        if (c.activeCount() === 0) { c._idle = (c._idle || 0) + dt; if (c._idle > (o.pruneAfter === undefined ? 30 : o.pruneAfter)) { c.dispose(); map.delete(key); } } else c._idle = 0;
      }
    },
    rebase(dx, dz) { for (const c of map.values()) c.rebase(dx, dz); },
    stats() {
      const s = { crowds: map.size, active: 0, lod0: 0, lod1: 0, drawCalls: 0, triangles: 0 };
      for (const c of map.values()) { const k = c.stats(); s.active += k.active; s.lod0 += k.lod0; s.lod1 += k.lod1; s.drawCalls += k.drawCalls; s.triangles += k.triangles; }
      return s;
    },
    dispose() { for (const c of map.values()) c.dispose(); map.clear(); },
  };
}
