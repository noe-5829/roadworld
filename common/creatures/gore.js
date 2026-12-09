// Sang et gore, léger : éclaboussures (particules), taches au sol, morceaux arrachés qui volent et rebondissent.
// Coût borné : UN InstancedMesh pour toutes les gouttes, UN pour toutes les taches, au plus 8 morceaux (maillages partagés) ;
// des pools fixes, aucune allocation par image. `quality` (0,3–1) réduit les nombres selon le palier (ctx.perf.tier).
// Chaque créature a sa matière (meta.blood) : sang rouge, sève ambrée du bouleau, poussière du colosse, bave verte de la vache mutante…
//   const gore = createGore({ THREE, parent: scene, style, quality: 1, groundAt });
//   combat = createCombat({ gore })  → les coups appellent gore.hit / gore.kill tout seuls ; gore.update(dt) à chaque image.
import { sharedMaterial } from './creature.js';

const TAU = Math.PI * 2;

export function createGore(opts) {
  const o = opts || {}, THREE = o.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined), q = Math.max(0.15, Math.min(1, o.quality === undefined ? 1 : o.quality));
  const ground = o.groundAt || (() => 0), rnd = o.rng || Math.random, voxel = o.style === 'voxel';
  const NP = Math.round(180 * q), ND = Math.round(44 * q) + 8, NC = Math.max(3, Math.round(8 * q));
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler(), axis = new THREE.Vector3(), qd = new THREE.Quaternion();
  const root = new THREE.Group(); root.name = 'gore'; if (o.parent) o.parent.add(root);

  // ---------- gouttes ----------
  const P = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), s: new Float32Array(NP), age: new Float32Array(NP), life: new Float32Array(NP), st: new Uint8Array(NP) };
  // Three r128 : la couleur par instance (setColorAt) n'agit que si le matériau a vertexColors ET que la géométrie porte un attribut `color` (blanc ici)
  const whiten = (geo) => { geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); return geo; };
  const pm = new THREE.InstancedMesh(whiten(new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshLambertMaterial({ vertexColors: true }), NP);
  pm.frustumCulled = false; pm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NP; i++) { pm.setMatrixAt(i, m4.makeScale(0, 0, 0)); pm.setColorAt(i, col.set(0xffffff)); }
  pm.count = 0;                                                    // après setColorAt : il alloue le tableau de couleurs avec `count`
  root.add(pm);
  let pHead = 0, pHi = 0;
  function drop(x, y, z, vx, vy, vz, s, hex, life) {
    const i = pHead; pHead = (pHead + 1) % NP;
    P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.s[i] = s; P.age[i] = 0; P.life[i] = life; P.st[i] = 1;
    const k = 0.8 + rnd() * 0.35; col.set(hex); col.r = Math.min(1, col.r * k); col.g = Math.min(1, col.g * k); col.b = Math.min(1, col.b * k); pm.setColorAt(i, col);
    if (i + 1 > pHi) pHi = i + 1;
  }

  // ---------- taches au sol ----------
  const SZ = voxel ? 16 : 64, data = new Uint8Array(SZ * SZ * 4);
  (function makeSplat() {                                         // masque procédural : une flaque centrale irrégulière + des gouttelettes autour
    const blobs = [[0.5, 0.5, 0.26]]; for (let i = 0; i < 5; i++) { const a = rnd() * TAU, d = 0.12 + rnd() * 0.18; blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.08 + rnd() * 0.1]); }
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = 0.3 + rnd() * 0.17; blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.02 + rnd() * 0.03]); }
    for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
      let a = 0; const u = (x + 0.5) / SZ, v = (y + 0.5) / SZ;
      for (const b of blobs) { const d = Math.hypot(u - b[0], v - b[1]) / b[2]; a = Math.max(a, d < 1 ? (voxel ? 1 : Math.min(1, (1 - d) * 4)) : 0); }
      const i = (y * SZ + x) * 4; data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = Math.round(a * 235);
    }
  })();
  const tex = new THREE.DataTexture(data, SZ, SZ, THREE.RGBAFormat); tex.needsUpdate = true; if (voxel) { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; }
  const plane = whiten(new THREE.PlaneGeometry(1, 1)); plane.rotateX(-Math.PI / 2);
  const dm = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ vertexColors: true, map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), ND);
  dm.frustumCulled = false; dm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < ND; i++) { dm.setMatrixAt(i, m4.makeScale(0, 0, 0)); dm.setColorAt(i, col.set(0xffffff)); }
  dm.count = 0;
  root.add(dm);
  const D = { x: new Float32Array(ND), y: new Float32Array(ND), z: new Float32Array(ND), r: new Float32Array(ND), sx: new Float32Array(ND), sz: new Float32Array(ND), age: new Float32Array(ND), on: new Uint8Array(ND) };
  let dHead = 0, dHi = 0, dDirty = false;
  const DECAL_LIFE = 28;
  function decal(x, z, size, hex, stretchX, stretchZ) {
    const i = dHead; dHead = (dHead + 1) % ND;
    D.x[i] = x; D.y[i] = ground(x, z) + 0.03 + (i % 5) * 0.004; D.z[i] = z; D.r[i] = rnd() * TAU; D.sx[i] = size * (stretchX || 1); D.sz[i] = size * (stretchZ || 1); D.age[i] = 0; D.on[i] = 1;
    dm.setColorAt(i, col.set(hex)); if (i + 1 > dHi) dHi = i + 1; dDirty = true;
  }

  // ---------- morceaux arrachés ----------
  const mat = sharedMaterial(THREE), C = [];
  for (let i = 0; i < NC; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.visible = false; m.matrixAutoUpdate = true; root.add(m); C.push({ m, on: false, vx: 0, vy: 0, vz: 0, w: 0, wx: 0, wy: 0, wz: 0, age: 0, rest: 0, r: 0.2, s0: 1, blood: 0xa01818, landed: false }); }
  let cHead = 0;
  function chunk(piece, vx, vy, vz, hex) {
    if (!piece) return;
    const c = C[cHead]; cHead = (cHead + 1) % NC;
    c.m.geometry = piece.geo; piece.matrix.decompose(c.m.position, c.m.quaternion, c.m.scale);
    const sc = c.m.scale.x; c.s0 = sc; c.r = Math.max(0.12, Math.min(0.7, sc * 0.35)); c.m.visible = true;
    c.on = true; c.age = 0; c.rest = 0; c.vx = vx; c.vy = vy; c.vz = vz; c.w = 4 + rnd() * 8; c.wx = rnd() - 0.5; c.wy = rnd() - 0.5; c.wz = rnd() - 0.5; c.blood = hex; c.landed = false;
  }

  function burst(x, y, z, dx, dy, dz, n, power, size, hex) {
    for (let i = 0; i < n; i++) {
      const sp = power * (0.5 + rnd()), sx = (rnd() - 0.5) * 2.2, sy = rnd() * 2.2, sz = (rnd() - 0.5) * 2.2;
      drop(x + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2, z + (rnd() - 0.5) * 0.2, dx * sp + sx, dy * sp + sy + 1.2, dz * sp + sz, size * (0.5 + rnd()), hex, 0.9 + rnd() * 0.9);
    }
  }

  return {
    root,
    /** Éclaboussure à l'impact : quelques gouttes dans la direction du coup, parfois une tache dessous. */
    hit(target, p, dir, dmg) {
      const n = Math.max(1, Math.round(Math.min(12, 2 + dmg * 0.18) * q)), hex = target.blood === undefined ? 0xa01818 : target.blood;
      burst(p.x, p.y, p.z, dir.x, Math.max(0, dir.y), dir.z, n, 4, 0.045 + Math.min(0.08, dmg * 0.0008), hex);
      if (rnd() < 0.3 + dmg * 0.004) { const g = target.group.position; decal(g.x + dir.x * 0.8 + (rnd() - 0.5), g.z + dir.z * 0.8 + (rnd() - 0.5), 0.25 + Math.min(0.6, dmg * 0.01), hex); }
    },
    /** Mort : grande gerbe, flaque sous le corps et en éventail, morceaux qui partent (plus nombreux pour une roquette, une lame, un choc). */
    kill(target, p, dir, kind) {
      const hex = target.blood === undefined ? 0xa01818 : target.blood, g = target.group.position, r = Math.max(0.4, target.info.radius);
      burst(p.x, p.y, p.z, dir.x, Math.max(0.2, dir.y), dir.z, Math.round(16 * q), 5.5, 0.08, hex);
      decal(g.x, g.z, r * 2.2, hex); decal(g.x + dir.x * r, g.z + dir.z * r, r * 1.6, hex, 1.4, 0.8); decal(g.x - dir.x * r * 0.6, g.z - dir.z * r * 0.6, r, hex);
      const heavy = kind === 'rocket' || kind === 'blade' || kind === 'ram', nc = Math.min(NC, heavy ? 2 + Math.round(2 * q) : (rnd() < 0.3 ? 1 : 0));
      for (let i = 0; i < nc && target.detach; i++) {
        const s = 4 + rnd() * 6; chunk(target.detach(), dir.x * s + (rnd() - 0.5) * 3, 3 + rnd() * 5, dir.z * s + (rnd() - 0.5) * 3, hex);
        burst(g.x, g.y + r, g.z, dir.x, 0.5, dir.z, Math.round(4 * q), 3, 0.06, hex);
      }
    },
    /** Tache et gouttes à un point quelconque (jeu : voiture écrasant un animal, etc.). */
    splat(p, hex, size) { burst(p.x, p.y, p.z, 0, 1, 0, Math.round(8 * q), 3, 0.06, hex === undefined ? 0xa01818 : hex); decal(p.x, p.z, size || 0.8, hex === undefined ? 0xa01818 : hex); },
    update(dt) {
      // gouttes
      let any = false, hi = 0;
      for (let i = 0; i < pHi; i++) {
        if (!P.st[i]) continue;
        P.age[i] += dt; const a = P.age[i], l = P.life[i];
        if (a >= l) { P.st[i] = 0; pm.setMatrixAt(i, m4.makeScale(0, 0, 0)); any = true; continue; }
        if (P.st[i] === 1) {
          P.vy[i] -= 15 * dt; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
          const gy = ground(P.x[i], P.z[i]) + P.s[i] * 0.5;
          if (P.y[i] <= gy) { P.y[i] = gy; P.st[i] = 2; if (rnd() < 0.18 && P.s[i] > 0.07) { col.set(0xffffff); decal(P.x[i], P.z[i], P.s[i] * 5, 0xa01818, 1, 1); } }
        }
        const f = a > l * 0.7 ? Math.max(0, 1 - (a - l * 0.7) / (l * 0.3)) : 1, s = P.s[i] * f * (P.st[i] === 2 ? 1.4 : 1);
        m4.makeScale(s, s * (P.st[i] === 2 ? 0.35 : 1), s); m4.setPosition(P.x[i], P.y[i], P.z[i]); pm.setMatrixAt(i, m4); any = true; hi = i + 1;
      }
      pHi = Math.max(hi, 0); pm.count = pHi; if (any) { pm.instanceMatrix.needsUpdate = true; pm.instanceColor.needsUpdate = true; }
      // taches
      if (dHi) {
        let dh = 0;
        for (let i = 0; i < dHi; i++) {
          if (!D.on[i]) continue;
          D.age[i] += dt; const k = D.age[i] > DECAL_LIFE - 5 ? Math.max(0, (DECAL_LIFE - D.age[i]) / 5) : 1;
          if (D.age[i] >= DECAL_LIFE) { D.on[i] = 0; dm.setMatrixAt(i, m4.makeScale(0, 0, 0)); dDirty = true; continue; }
          if (D.age[i] < 0.3 || k < 1 || dDirty) { pos.set(D.x[i], D.y[i], D.z[i]); eul.set(0, D.r[i], 0); quat.setFromEuler(eul); scl.set(D.sx[i] * (0.4 + 0.6 * Math.min(1, D.age[i] * 4)) * k, 1, D.sz[i] * (0.4 + 0.6 * Math.min(1, D.age[i] * 4)) * k); m4.compose(pos, quat, scl); dm.setMatrixAt(i, m4); }
          dh = i + 1;
        }
        dm.count = dh; dHi = dh; if (dDirty || dh) { dm.instanceMatrix.needsUpdate = true; dm.instanceColor.needsUpdate = true; } dDirty = false;
      }
      // morceaux
      for (let i = 0; i < NC; i++) {
        const c = C[i]; if (!c.on) continue;
        c.age += dt; const m = c.m;
        if (c.rest < 1) {
          c.vy -= 15 * dt; m.position.x += c.vx * dt; m.position.y += c.vy * dt; m.position.z += c.vz * dt;
          axis.set(c.wx, c.wy, c.wz).normalize(); qd.setFromAxisAngle(axis, c.w * dt); m.quaternion.premultiply(qd);
          const gy = ground(m.position.x, m.position.z) + c.r;
          if (m.position.y < gy) { m.position.y = gy; if (!c.landed) { c.landed = true; decal(m.position.x, m.position.z, c.r * 3.5, c.blood); } c.vy = -c.vy * 0.3; c.vx *= 0.6; c.vz *= 0.6; c.w *= 0.6; if (Math.abs(c.vy) < 0.8) { c.vy = 0; c.rest = 1; } }
        }
        if (c.age > 6) { const s = Math.max(0, 1 - (c.age - 6) / 1.2); m.scale.setScalar(c.s0 * s); if (c.age > 7.2) { c.on = false; m.visible = false; m.scale.setScalar(c.s0); } }
      }
    },
    stats() {
      let p = 0, d = 0, c = 0; for (let i = 0; i < pHi; i++) if (P.st[i]) p++; for (let i = 0; i < dHi; i++) if (D.on[i]) d++; for (const k of C) if (k.on) c++;
      return { drops: p, decals: d, chunks: c, drawCalls: (p ? 1 : 0) + (d ? 1 : 0) + c, capacity: { drops: NP, decals: ND, chunks: NC } };
    },
    clear() { for (let i = 0; i < NP; i++) { P.st[i] = 0; pm.setMatrixAt(i, m4.makeScale(0, 0, 0)); } for (let i = 0; i < ND; i++) { D.on[i] = 0; dm.setMatrixAt(i, m4.makeScale(0, 0, 0)); } for (const c of C) { c.on = false; c.m.visible = false; } pm.count = 0; dm.count = 0; pHi = 0; dHi = 0; },
    dispose() { if (root.parent) root.parent.remove(root); pm.geometry.dispose(); pm.material.dispose(); pm.dispose(); plane.dispose(); dm.material.dispose(); dm.dispose(); tex.dispose(); },
  };
}
