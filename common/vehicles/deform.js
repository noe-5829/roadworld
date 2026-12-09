// Déformation de la carrosserie en temps réel (CPU, par lots) — creux PLATS ET NETS, sans bruit.
// Principe : un impact enfonce la tôle d'une profondeur constante dans un disque (le fond du creux est plan), avec une lèvre courte et
// franche ; quelques plis rectilignes très légers partent du bord vers l'extérieur. Rien d'aléatoire par sommet : deux impacts
// identiques donnent deux creux identiques. Mieux vaut peu de déformation que laide : profondeur plafonnée, impacts voisins fusionnés.
// Garde-fous : déplacement borné par rapport au repos, jamais hors de la caisse, éléments détachés ignorés.
// Les normales sont recalculées (face par face) pour les seuls triangles touchés ; coût = un balayage des sommets PAR IMPACT, jamais par image.
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

/**
 * @param {Array<{geometry:object}>} meshes  maillages non indexés (position + normal)
 * @param {{maxDepth:number, lo:number[], hi:number[]}} lim
 */
export function createDeformer(meshes, lim) {
  const items = meshes.map((m) => {
    const g = m.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array;
    return { g, pos, nor, rest: Float32Array.from(pos), restNor: Float32Array.from(nor), dead: new Uint8Array(pos.length / 3), flag: new Uint8Array(pos.length / 9), hit: [], fn: null, gid: null, groups: null, col: g.attributes.color ? g.attributes.color.array : null, colRest: g.attributes.color ? Float32Array.from(g.attributes.color.array) : null, scuff: false, noScuff: null };
  });
  (lim.scuff || [0]).forEach((i) => { if (items[i] && items[i].col) items[i].scuff = true; });
  if (lim.glass && items[1] && items[1].scuff) { const m = new Uint8Array(items[1].pos.length / 3); for (const r of lim.glass) m.fill(1, r.start, r.start + r.count); items[1].noScuff = m; }
  const queue = [];
  let total = 0;
  const D = {
    items, get total() { return total; }, get pending() { return queue.length; },
    /** c = point (repère véhicule), d = direction d'enfoncement unitaire (vers l'intérieur). */
    push(cx, cy, cz, dx, dy, dz, radius, depth) {
      for (const q of queue) if (Math.hypot(q[0] - cx, q[1] - cy, q[2] - cz) < 0.4) { q[6] = Math.max(q[6], radius); q[7] = Math.min(lim.maxDepth, Math.max(q[7], depth) + 0.2 * Math.min(q[7], depth)); return; }   // impacts voisins : un seul creux, plus profond
      if (queue.length < 8) queue.push([cx, cy, cz, dx, dy, dz, radius, depth]);
    },
    process(n = 2) { let done = 0; while (queue.length && done < n) { const q = queue.shift(); apply(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]); done++; } return done; },
    kill(mi, start, count, px, py, pz) {
      const it = items[mi];
      for (let i = start; i < start + count; i++) { it.dead[i] = 1; it.pos[i * 3] = px; it.pos[i * 3 + 1] = py; it.pos[i * 3 + 2] = pz; }
      it.g.attributes.position.needsUpdate = true;
    },
    /** Remet en place une plage de sommets détachée (réparation d'une pièce). */
    revive(mi, start, count) {
      const it = items[mi];
      for (let i = start; i < start + count; i++) { it.dead[i] = 0; for (let k = 0; k < 3; k++) { it.pos[i * 3 + k] = it.rest[i * 3 + k]; it.nor[i * 3 + k] = it.restNor[i * 3 + k]; } }
      it.fn = null; it.g.attributes.position.needsUpdate = true; it.g.attributes.normal.needsUpdate = true;
    },
    /** Efface les éraflures de la peinture (sans toucher aux creux). */
    cleanPaint() { for (const it of items) if (it.scuff) { it.col.set(it.colRest); it.g.attributes.color.needsUpdate = true; } },
    /** Remet la tôle en forme : k = 1 → neuve. */
    relax(k) {
      for (const it of items) {
        if (k >= 0.999) { for (let i = 0; i < it.pos.length; i++) if (!it.dead[(i / 3) | 0]) { it.pos[i] = it.rest[i]; it.nor[i] = it.restNor[i]; } it.fn = null; if (it.scuff) { it.col.set(it.colRest); it.g.attributes.color.needsUpdate = true; } }
        else { if (it.scuff) { for (let i = 0; i < it.col.length; i++) it.col[i] += (it.colRest[i] - it.col[i]) * k; it.g.attributes.color.needsUpdate = true; } for (let i = 0; i < it.pos.length; i++) if (!it.dead[(i / 3) | 0]) it.pos[i] += (it.rest[i] - it.pos[i]) * k; prepare(it); for (let t = 0; t < it.pos.length / 9; t++) faceNormal(it, t, true); smoothGroups(it, it.groups.keys()); }
        it.g.attributes.position.needsUpdate = true; it.g.attributes.normal.needsUpdate = true;
      }
      total *= 1 - Math.min(1, k);
    },
  };
  // Normale de face de chaque triangle (stockée dans fn). Les sommets soudés (même position au repos) sont regroupés : on lisse leurs normales
  // tant que l'angle entre faces reste très doux (< 22°) → bords de creux propres, sans facettes en éclats ; les vrais plis restent vifs.
  const COS_T = Math.cos(22 * Math.PI / 180);
  function faceNormal(it, t) {
    const p = it.pos, o = t * 9, f = it.fn;
    const ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { f[t * 3] = f[t * 3 + 1] = f[t * 3 + 2] = 0; return; }
    f[t * 3] = nx / l; f[t * 3 + 1] = ny / l; f[t * 3 + 2] = nz / l;
  }
  function prepare(it) {                                           // construit (une seule fois, au premier impact) soudures et normales de face
    if (!it.groups) {
      const m = new Map(), r = it.rest, n = r.length / 3; it.gid = new Int32Array(n); it.groups = [];
      for (let i = 0; i < n; i++) {
        const k = Math.round(r[i * 3] * 300) + ',' + Math.round(r[i * 3 + 1] * 300) + ',' + Math.round(r[i * 3 + 2] * 300);
        let g = m.get(k); if (g === undefined) { g = it.groups.length; m.set(k, g); it.groups.push([]); }
        it.groups[g].push(i); it.gid[i] = g;
      }
    }
    if (!it.fn) { it.fn = new Float32Array(it.pos.length / 3); for (let t = 0; t < it.pos.length / 9; t++) faceNormal(it, t); }
  }
  function smoothGroups(it, gids) {
    const f = it.fn, nor = it.nor;
    for (const g of gids) {
      const grp = it.groups[g];
      for (const j of grp) {
        const tj = (j / 3) | 0, fx = f[tj * 3], fy = f[tj * 3 + 1], fz = f[tj * 3 + 2];
        if (fx === 0 && fy === 0 && fz === 0) continue;
        let x = 0, y = 0, z = 0;
        for (const m of grp) { const tm = (m / 3) | 0, mx = f[tm * 3], my = f[tm * 3 + 1], mz = f[tm * 3 + 2]; if (fx * mx + fy * my + fz * mz > COS_T) { x += mx; y += my; z += mz; } }
        const l = Math.hypot(x, y, z) || 1; nor[j * 3] = x / l; nor[j * 3 + 1] = y / l; nor[j * 3 + 2] = z / l;
      }
    }
  }
  function apply(cx, cy, cz, dx, dy, dz, r, depth) {
    // base (u, v) du plan perpendiculaire à la direction d'enfoncement : sert à mesurer la distance LATÉRALE au centre du creux
    let ux = -dz, uy = 0, uz = dx; if (Math.abs(ux) + Math.abs(uz) < 1e-3) { ux = 1; uz = 0; }
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    const phase = hash3(Math.round(cx * 4), Math.round(cy * 4), Math.round(cz * 4)) * 6.283;     // plis : même impact → mêmes plis
    const maxD = lim.maxDepth;
    for (const it of items) {
      prepare(it);
      const p = it.pos, rs = it.rest, dead = it.dead;
      for (let i = 0, n = p.length / 3; i < n; i++) {
        if (dead[i]) continue;
        const ex = p[i * 3] - cx, ey = p[i * 3 + 1] - cy, ez = p[i * 3 + 2] - cz;
        const al = ex * dx + ey * dy + ez * dz;                                  // distance le long de la direction d'enfoncement
        const pu = ex * ux + ez * uz, pv = ex * vx + ey * vy + ez * vz, lat = Math.hypot(pu, pv), t = lat / r;
        if (t >= 1.25) continue;
        const aw = 1 - sstep(0.45, 1.0, Math.abs(al) / r);                         // ne traverse pas la caisse : seules les tôles proches du choc
        if (aw <= 0) continue;
        if (it.scuff && t < 1.25 && !(it.noScuff && it.noScuff[i])) {                // éraflures : la peinture s'assombrit et rougit autour du creux (visible, plus large que le creux)
          const sc = (1 - sstep(0.75, 1.25, t)) * aw * Math.min(1, 0.45 + depth / 0.1), f = 1 - 0.5 * sc, o = i * 3, c = it.col;
          c[o] = Math.max(it.colRest[o] * 0.3, c[o] * f); c[o + 1] = Math.max(it.colRest[o + 1] * 0.3, c[o + 1] * f * 0.96); c[o + 2] = Math.max(it.colRest[o + 2] * 0.3, c[o + 2] * f * 0.92); it.colDirty = true;
        }
        // fond plat (t < 0,55), bord franc jusqu'à 0,95, puis plus rien
        let amt = depth * (1 - sstep(0.55, 0.95, t)) * aw;
        // trois plis rectilignes très légers qui partent du bord (jamais un relief aléatoire)
        const th = Math.atan2(pv, pu), fold = Math.pow(Math.max(0, Math.cos(3 * th + phase)), 6);
        amt += depth * 0.16 * fold * sstep(0.5, 0.75, t) * (1 - sstep(0.85, 1.2, t)) * aw;
        if (amt < 1e-4) continue;
        let nx = p[i * 3] + dx * amt, ny = p[i * 3 + 1] + dy * amt, nz = p[i * 3 + 2] + dz * amt;
        const mx = nx - rs[i * 3], my = ny - rs[i * 3 + 1], mz = nz - rs[i * 3 + 2], ml = Math.hypot(mx, my, mz);
        if (ml > maxD) { const k = maxD / ml; nx = rs[i * 3] + mx * k; ny = rs[i * 3 + 1] + my * k; nz = rs[i * 3 + 2] + mz * k; }
        p[i * 3] = Math.min(lim.hi[0], Math.max(lim.lo[0], nx)); p[i * 3 + 1] = Math.min(lim.hi[1], Math.max(lim.lo[1], ny)); p[i * 3 + 2] = Math.min(lim.hi[2], Math.max(lim.lo[2], nz));
        const tri = (i / 3) | 0; if (!it.flag[tri]) { it.flag[tri] = 1; it.hit.push(tri); }
      }
      if (it.colDirty) { it.g.attributes.color.needsUpdate = true; it.colDirty = false; }
      if (it.hit.length) {
        const touched = new Set();
        for (const tri of it.hit) { faceNormal(it, tri); it.flag[tri] = 0; touched.add(it.gid[tri * 3]); touched.add(it.gid[tri * 3 + 1]); touched.add(it.gid[tri * 3 + 2]); }
        smoothGroups(it, touched);
        it.hit.length = 0; it.g.attributes.position.needsUpdate = true; it.g.attributes.normal.needsUpdate = true;
      }
    }
    total += depth;
  }
  return D;
}
