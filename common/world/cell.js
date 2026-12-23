// Construction d'une cellule du monde (128 m) : relief, routes, tremplins, villes, monuments, végétation → UNE géométrie.
import { heightAt, groundColor } from './terrain.js';
import { biomeAt, SEA } from './shape.js';
import { MeshBuilder, wedge, lin, shade } from './builder.js';
import { nearestRoad, roadX, roadZ, roadAllowed, roadFeatures, roadTangent, S, HWY_HALF, LANE_HALF, isHwy, halfWidth, settlementNear, settlementWeight } from './roads.js';
import { hash2, noise2, fbm, ss } from './noise.js';
import { buildSettlements } from './cities/index.js';
import { makeSites } from './sites.js';
import { roadsideSigns } from './signs.js';
import { roadsideHouses } from './houses.js';
import { scatterGoofy } from './vegetation/goofy.js';

export const CELL = 128;
const ASPHALT = lin(0x3c3f44), DIRT = lin(0xa58f68), WHITE = lin(0xeeeeea), YEL = lin(0xe9c445), RAMPY = lin(0xe9b52e), RAMPD = lin(0x2a2a2c), RAMPS = lin(0x77777a), PADO = lin(0xe3811c), PADL = lin(0xffd45e);
const ROAD_Y = 0.15;

/** Fabrique la fonction build(cx, cz) du streamer (générateur : rend la main entre les tranches de travail). */
export function createCellBuilder(ctx, deps) {
  const THREE = ctx.THREE;
  const T = deps.templates;
  const mat = deps.materials, prof = deps.profile, F = deps.features;
  const N = prof.res, STEP = CELL / N, M = N + 3;                  // grille de hauteurs avec une marge d'un cran
  return function* build(cx, cz) {
    const x0 = cx * CELL, z0 = cz * CELL, gv = deps.gen ? { ...deps.gen() } : null;     // version des modèles au DÉBUT de la construction
    const b = new MeshBuilder(8192), win = new MeshBuilder(256);
    const env = { b, win, x0, z0, cell: CELL, boxes: [], circles: [], lamps: [], wedges: [], T, excl: [], G: deps.gtemplates, M: deps.models, far: !!deps.far, N, STEP };
    // 1) hauteurs (grille avec marge, pour des normales sans couture entre cellules)
    const H = new Float32Array(M * M);
    for (let j = 0; j < M; j++) {
      for (let i = 0; i < M; i++) H[j * M + i] = heightAt(x0 + (i - 1) * STEP, z0 + (j - 1) * STEP);
      if ((j & 3) === 3) yield;
    }
    const h = (i, j) => H[(j + 1) * M + (i + 1)];
    // 2) relief lisse, coloré : normale et couleur calculées UNE fois par sommet (25 × 25), puis partagées par les triangles
    const V = N + 1, VN = new Float32Array(V * V * 3), VC = new Array(V * V), cc = [0, 0, 0];
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < V; i++) {
        const gx = (h(i - 1, j) - h(i + 1, j)) / (2 * STEP), gz = (h(i, j - 1) - h(i, j + 1)) / (2 * STEP), l = Math.hypot(gx, 1, gz), k = j * V + i;
        VN[k * 3] = gx / l; VN[k * 3 + 1] = 1 / l; VN[k * 3 + 2] = gz / l;
        groundColor(x0 + i * STEP, z0 + j * STEP, h(i, j), 1 / l, cc);
        VC[k] = [cc[0], cc[1], cc[2]];
      }
      if ((j & 1) === 1) yield;
    }
    const tv = (i, j) => (j * V + i) * 3;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const ax = i * STEP, az = j * STEP, bx = ax + STEP, dz = az + STEP;
        const A = h(i, j), B = h(i + 1, j), C = h(i + 1, j + 1), D = h(i, j + 1);
        const ia = tv(i, j), ib = tv(i + 1, j), ic = tv(i + 1, j + 1), id = tv(i, j + 1);
        const ca = VC[j * V + i], cb = VC[j * V + i + 1], c_ = VC[(j + 1) * V + i + 1], cd = VC[(j + 1) * V + i];
        const n = VN;
        if (((i + j) & 1) === 0) {
          b.tris(ax, A, az, ax, D, dz, bx, C, dz, n[ia], n[ia + 1], n[ia + 2], n[id], n[id + 1], n[id + 2], n[ic], n[ic + 1], n[ic + 2], ca, cd, c_);
          b.tris(ax, A, az, bx, C, dz, bx, B, az, n[ia], n[ia + 1], n[ia + 2], n[ic], n[ic + 1], n[ic + 2], n[ib], n[ib + 1], n[ib + 2], ca, c_, cb);
        } else {
          b.tris(ax, A, az, ax, D, dz, bx, B, az, n[ia], n[ia + 1], n[ia + 2], n[id], n[id + 1], n[id + 2], n[ib], n[ib + 1], n[ib + 2], ca, cd, cb);
          b.tris(bx, B, az, ax, D, dz, bx, C, dz, n[ib], n[ib + 1], n[ib + 2], n[id], n[id + 1], n[id + 2], n[ic], n[ic + 1], n[ic + 2], cb, cd, c_);
        }
      }
    }
    yield;
    // 3) routes
    roads(b, x0, z0, (lx, lz) => meshAt(H, M, STEP, lx, lz));
    yield;
    // 4) tremplins et plaques de vitesse
    if (F.ramps || F.pads) features(env, cx, cz, F);
    if (F.signs !== false && !deps.far) roadsideSigns(env);
    if (F.houses !== false && !deps.far && F.villages) roadsideHouses(env);
    // 5) villes, villages, sites, décor du jeu (hooks.decorate)
    if (deps.far) env.deco = new MeshBuilder(256);                   // arbres et villages lointains : cachés dès que la cellule détaillée est là
    if (F.villages || (deps.far && F.silhouettes)) buildSettlements(env);
    yield;
    if (F.sites) makeSites(env, h);
    if (deps.decorate) deps.decorate(env, h);
    yield;
    // 6) végétation
    env.far = !!deps.far;
    const np = deps.nearProfile || prof, density = (ctx.perf && ctx.perf.tier ? ctx.perf.tier.density : 1) * np.vegetation * (deps.thin ? deps.thin() : 1);
    if (F.vegetation && !deps.far) { env.vf = new MeshBuilder(8192); env.vl = new MeshBuilder(1024); scatterGoofy(env, h, density, deps.gtemplates); }
    if (F.vegetation && deps.far) {                                  // mêmes hauteurs que la cellule détaillée (grille fine, calculée à la demande)
      const res = np.res, step = CELL / res, memo = new Map();
      const hn = (i, j) => { const k = j * 1000 + i; let v = memo.get(k); if (v === undefined) memo.set(k, v = heightAt(x0 + i * step, z0 + j * step)); return v; };
      // posés au plus bas du relief fin et du relief grossier dessiné au loin : un arbre enfoncé ne se voit pas, un arbre en l'air si
      scatterGoofy({ ...env, b: env.deco, N: res, STEP: step, ground: (lx, lz) => meshAt(H, M, STEP, lx, lz) }, hn, density, deps.gtemplates);
    }
    // 7) objets Three
    const group = new THREE.Group();
    // géométrie : [végétation détaillée | tout le reste | végétation simplifiée] ; de près on dessine les deux premiers blocs, de loin les deux derniers
    let all = b, lod = null, ground = 0;
    if (env.deco && env.deco.n) { ground = b.n; b.append(env.deco); }      // vue lointaine : [terrain | arbres et villages]
    if (env.vf && env.vf.n) {
      lod = { detail: env.vf.n, base: b.n, far: env.vl.n };
      all = env.vf; all.append(b); all.append(env.vl);
    }
    const geo = all.build(THREE);
    if (lod) { geo.userData.lod = lod; geo.setDrawRange(0, lod.detail + lod.base); }
    if (ground) geo.userData.ground = ground;
    const mesh = new THREE.Mesh(geo, mat.world);
    mesh.castShadow = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
    if (win.n) { const w = new THREE.Mesh(win.build(THREE), mat.windows); w.matrixAutoUpdate = false; group.add(w); }
    group.userData.tris = (lod ? lod.detail + lod.base : b.n) / 3 + win.n / 3; if (gv) { group.userData.genSet = gv.set; group.userData.genNat = gv.nat; }
    group.userData.colliders = { circles: env.circles, boxes: env.boxes, wedges: env.wedges };
    deps.colliders.set(cx, cz, group.userData.colliders);
    if (deps.lamps && env.lamps.length) deps.lamps.set(cx + ',' + cz, env.lamps);
    return group;
  };
}

// ----- routes -------------------------------------------------------------------------------------------------------
const KERB_TOP = lin(0xa9a8a3), KERB_SIDE = lin(0x6d6c69);
// Hauteur du relief DESSINÉ (mêmes triangles que la grille de la cellule) en coordonnées locales ; la grille H a une marge d'un cran.
function meshAt(H, M, STEP, lx, lz) {
  const N = M - 3, lim = N + 1 - 1e-6, gx = Math.max(-1, Math.min(lim, lx / STEP)), gz = Math.max(-1, Math.min(lim, lz / STEP)), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  const k = (j + 1) * M + (i + 1), A = H[k], B = H[k + 1], D = H[k + M], C = H[k + M + 1];
  if (((i + j) & 1) === 0) return fx >= fz ? A + (B - A) * fx + (C - B) * fz : A + (D - A) * fz + (C - D) * fx;
  return fx + fz <= 1 ? A + (B - A) * fx + (D - A) * fz : C + (D - C) * (1 - fx) + (B - C) * (1 - fz);
}
function roads(b, x0, z0, mh) {
  const Q = [0, 0, 0], tt = { x: 0, z: 0 };
  const run = (vertical, idx) => {
    const hw = halfWidth(idx), hwy = isHwy(idx), base = vertical ? z0 : x0, seg = CELL / 32;
    const road = hwy ? ASPHALT : DIRT;
    const pt = (t, k) => {                                          // point du bord k (m, latéral) à l'abscisse t ; coordonnées locales à la cellule
      const wx = vertical ? roadX(idx, t) : t, wz = vertical ? t : roadZ(idx, t);
      roadTangent(vertical, idx, t, tt);
      return [wx + tt.z * k - x0, 0, wz - tt.x * k - z0];
    };
    // carrefour : distance (m) de l'abscisse t à l'axe de la route qui croise, moins sa demi-largeur (négatif = dans le carrefour)
    const cross = (t) => {
      const k = Math.round(t / S), wx = vertical ? roadX(idx, t) : t, wz = vertical ? t : roadZ(idx, t);
      return Math.abs(vertical ? wz - roadZ(k, wx) : wx - roadX(k, wz)) - halfWidth(k);
    };
    for (let n = 0; n < 32; n++) {
      const t0 = base + n * seg, t1 = t0 + seg;
      const cx0 = vertical ? roadX(idx, t0) : t0, cz0 = vertical ? t0 : roadZ(idx, t0);
      const cx1 = vertical ? roadX(idx, t1) : t1, cz1 = vertical ? t1 : roadZ(idx, t1);
      if (roadAllowed(cx0, cz0) < 0.95 || roadAllowed(cx1, cz1) < 0.95) continue;
      const lat = vertical ? (cx0 + cx1) / 2 - x0 : (cz0 + cz1) / 2 - z0;               // chaque tronçon n'est dessiné que par la cellule qui contient son axe (pas de doublon sur les cellules voisines)
      if (lat < 0 || lat >= CELL) continue;
      let y0 = ROAD_Y, y1 = ROAD_Y;                                                  // hauteur AU-DESSUS du relief dessiné (la route le suit : jamais enterrée)
      const junc = Math.min(cross(t0), cross(t1), cross((t0 + t1) / 2)) < 1.4;      // segment dans un carrefour ou touchant son bord
      if (junc && !hwy) { y0 -= 0.06; y1 -= 0.06; }                                  // un chemin qui rejoint une route passe dessous : pas de scintillement
      const strip = (k0, k1, ya, yb, c) => {
        const a = pt(t0, k0), d = pt(t0, k1), e = pt(t1, k1), f = pt(t1, k0);
        a[1] = mh(a[0], a[2]) + ya; d[1] = mh(d[0], d[2]) + ya; e[1] = mh(e[0], e[2]) + yb; f[1] = mh(f[0], f[2]) + yb;
        const under = [a[0], a[1] - 5, a[2]];                          // le dessus regarde à l'opposé d'un point situé sous la route
        b.triOut(a, d, e, c, under); b.triOut(a, e, f, c, under);
      };
      strip(-hw, hw, y0, y1, road);
      if (hwy && isHwy(Math.round((t0 + t1) / 2 / S)) && !junc) {                 // ligne d'arrêt (2 × 0,5 m) à 12 m d'un carrefour entre deux autoroutes, de chaque côté
        const c0 = cross(t0) - 12, c1 = cross(t1) - 12;
        if (c0 * c1 <= 0 && c0 !== c1) {
          const tb = t0 + seg * c0 / (c0 - c1), bar = (k0, k1) => {
            const a = pt(tb - 0.25, k0), d = pt(tb - 0.25, k1), e = pt(tb + 0.25, k1), f = pt(tb + 0.25, k0);
            for (const q of [a, d, e, f]) q[1] = mh(q[0], q[2]) + y0 + 0.03;
            const under = [a[0], a[1] - 5, a[2]]; b.triOut(a, d, e, WHITE, under); b.triOut(a, e, f, WHITE, under);
          };
          bar(-hw + 0.7, -0.25); bar(0.25, hw - 0.7);
        }
        const z0c = cross(t0) - 8, z1c = cross(t1) - 8;                    // passage piéton à 8 m du carrefour, seulement dans une agglomération
        if (z0c * z1c <= 0 && z0c !== z1c) {
          const tz = t0 + seg * z0c / (z0c - z1c), mid = pt(tz, 0), sn = settlementNear(mid[0] + x0, mid[2] + z0);
          if (sn) for (let k = -hw + 0.9; k < hw - 1.2; k += 1.0) {          // bandes de 0,5 m sur 3 m, tous les mètres
            const a = pt(tz - 1.5, k), d = pt(tz - 1.5, k + 0.5), e = pt(tz + 1.5, k + 0.5), f = pt(tz + 1.5, k);
            for (const q of [a, d, e, f]) q[1] = mh(q[0], q[2]) + y0 + 0.03;
            const under = [a[0], a[1] - 5, a[2]]; b.triOut(a, d, e, WHITE, under); b.triOut(a, e, f, WHITE, under);
          }
        }
      }
      if (hwy && !junc) {                                         // ni bordures ni lignes en travers d'un carrefour
        // vrai relief : bordures de 8 cm (face intérieure, dessus clair, talus extérieur) de chaque côté de la chaussée
        const at = (k, h, y) => { const p = pt(y === 0 ? t0 : t1, k); p[1] = mh(p[0], p[2]) + (y === 0 ? y0 : y1) + h; return p; };
        const wall = (k, h0, h1, kIn, col) => { const A = at(k, h0, 0), B = at(k, h0, 1), C = at(k, h1, 1), D = at(k, h1, 0), I = pt(t0, kIn); I[1] = mh(I[0], I[2]) + y0 + (h0 + h1) / 2; b.triOut(A, B, C, col, I); b.triOut(A, C, D, col, I); };
        const slab = (k0, k1, h0, h1, col) => { const A = at(k0, h0, 0), B = at(k1, h1, 0), C = at(k1, h1, 1), D = at(k0, h0, 1), I = pt(t0, (k0 + k1) / 2); I[1] = mh(I[0], I[2]) + y0 - 5; b.triOut(A, B, C, col, I); b.triOut(A, C, D, col, I); };
        for (const sg of [-1, 1]) {
          const e = sg * hw, o = sg * (hw + 0.4), q = sg * (hw + 0.7);
          wall(e, 0, 0.1, sg * (hw + 1), KERB_SIDE);
          slab(e, o, 0.1, 0.1, KERB_TOP);
          slab(o, q, 0.1, -0.1, KERB_SIDE);
        }
        strip(-hw + 0.35, -hw + 0.6, y0 + 0.03, y1 + 0.03, WHITE); strip(hw - 0.6, hw - 0.35, y0 + 0.03, y1 + 0.03, WHITE);
        const m = ((t0 % S) + S) % S;
        if (n % 4 < 2 && m > 20 && m < S - 20) strip(-0.14, 0.14, y0 + 0.03, y1 + 0.03, YEL);
      }
    }
  };
  for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + CELL + 60) / S); i++) run(true, i);
  for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + CELL + 60) / S); j++) run(false, j);
  fillets(b, x0, z0, mh);
}
// Arrondis de carrefour : chaque coin reçoit un raccord (rayon R) entre le bord de la route verticale et celui de l'horizontale.
function fillets(b, x0, z0, mh) {
  const t1 = { x: 0, z: 0 }, t2 = { x: 0, z: 0 };
  for (let i = Math.floor((x0 - 80) / S); i <= Math.ceil((x0 + CELL + 80) / S); i++) {
    for (let j = Math.floor((z0 - 80) / S); j <= Math.ceil((z0 + CELL + 80) / S); j++) {
      const hV = isHwy(i), hH = isHwy(j);
      if (!hV && !hH) continue;                                   // deux chemins de terre : on laisse les angles
      let px = roadX(i, j * S), pz = roadZ(j, px);
      px = roadX(i, pz); pz = roadZ(j, px);
      if (px < x0 || px >= x0 + CELL || pz < z0 || pz >= z0 + CELL) continue;
      roadTangent(true, i, pz, t1); roadTangent(false, j, px, t2);
      const wV = halfWidth(i), wH = halfWidth(j), R = hV && hH ? 9 : 5.5, road = hV && hH ? ASPHALT : DIRT, dy = hV && hH ? 0 : -0.06;
      const lx = -t1.z, lz = t1.x, mx = -t2.z, mz = t2.x;           // axes latéraux de chaque route
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const Kx = px + lx * su * wV + mx * sv * wH, Kz = pz + lz * su * wV + mz * sv * wH;
        // direction sortante le long du bord vertical : du côté sv de la route horizontale ; le long du bord horizontal : du côté su
        const eVx = t1.x * (mx * t1.x + mz * t1.z >= 0 ? sv : -sv), eVz = t1.z * (mx * t1.x + mz * t1.z >= 0 ? sv : -sv);
        const eHx = t2.x * (lx * t2.x + lz * t2.z >= 0 ? su : -su), eHz = t2.z * (lx * t2.x + lz * t2.z >= 0 ? su : -su);
        const Ox = Kx + (eVx + eHx) * R, Oz = Kz + (eVz + eHz) * R;  // centre du cercle de raccord
        const P = (x, z, yy = 0) => [x - x0, mh(x - x0, z - z0) + ROAD_Y + dy + yy, z - z0];
        const K = P(Kx, Kz), under = [K[0], K[1] - 5, K[2]], N = 6;
        let prev = P(Kx + eVx * R, Kz + eVz * R);
        for (let q = 1; q <= N; q++) {
          const a0 = Math.atan2(-eHz, -eHx), a1 = Math.atan2(-eVz, -eVx);   // du bord vertical au bord horizontal, autour de O
          let d = a1 - a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
          const ang = a0 + d * (q / N), cur = P(Ox + Math.cos(ang) * R, Oz + Math.sin(ang) * R);
          b.triOut(K, prev, cur, road, under);
          prev = cur;
        }
      }
    }
  }
}

// ----- tremplins (montée, vide, descente) et plaques de vitesse -----------------------------------------------------
function features(env, cx, cz, F) {
  const f = roadFeatures(cx, cz, CELL), { b, x0, z0 } = env;
  for (const r of F.ramps ? f.ramps : []) {
    const fx = -Math.sin(r.yaw), fz = -Math.cos(r.yaw), y0 = heightAt(r.x, r.z) + ROAD_Y;
    const up = { u0: -(r.gap / 2 + r.len), h0: 0, h1: r.rise }, down = { u0: r.gap / 2, h0: r.rise, h1: 0 };
    for (const w of [up, down]) {
      wedge(b, r.x - x0, r.z - z0, fx, fz, w.u0, r.len, r.wid, y0, w.h0, w.h1);
      env.wedges.push(r.x + fx * w.u0, r.z + fz * w.u0, fx, fz, r.len, r.wid, w.h0, w.h1);
    }
  }
  for (const p of F.pads ? f.pads : []) {
    const fx = -Math.sin(p.yaw) * p.dir, fz = -Math.cos(p.yaw) * p.dir, rx = -fz, rz = fx, y = heightAt(p.x, p.z) + ROAD_Y + 0.04;
    const P = (u, v) => [p.x - x0 + fx * u + rx * v, y, p.z - z0 + fz * u + rz * v];
    b.quadOut(P(-4, -3), P(4, -3), P(4, 3), P(-4, 3), PADO, [p.x - x0, y - 5, p.z - z0]);
    for (const u of [-2.6, -0.2, 2.2]) b.triOut(P(u - 1.1, -2.2), P(u - 1.1, 2.2), P(u + 1.0, 0), PADL, [p.x - x0, y - 5, p.z - z0]);
  }
}
// ----- végétation ----------------------------------------------------------------------------------------------------
const GRID = 8;
function scatter(env, h, density) {
  const { b, x0, z0, T, N, STEP } = env;
  const n = CELL / GRID, ex = env.excl;
  for (let gz = 0; gz < n; gz++) for (let gx = 0; gx < n; gx++) {
    const k = hash2(Math.floor(x0 / GRID) + gx, Math.floor(z0 / GRID) + gz, 901);
    const px = x0 + (gx + hash2(gx, gz, 11 + (x0 | 0)) ) * GRID, pz = z0 + (gz + hash2(gz, gx, 12 + (z0 | 0))) * GRID;
    let skip = false;
    for (let e = 0; e < ex.length; e += 3) { const dx = px - ex[e], dz = pz - ex[e + 1]; if (dx * dx + dz * dz < ex[e + 2] * ex[e + 2]) { skip = true; break; } }
    if (skip) continue;
    const lx = px - x0, lz = pz - z0, fi = lx / STEP, fj = lz / STEP, i = Math.min(N - 1, Math.floor(fi)), j = Math.min(N - 1, Math.floor(fj));
    const u = fi - i, v = fj - j;
    const y = h(i, j) * (1 - u) * (1 - v) + h(i + 1, j) * u * (1 - v) + h(i, j + 1) * (1 - u) * v + h(i + 1, j + 1) * u * v;
    if (y < SEA + 0.25) continue;
    const slope = Math.abs(h(i + 1, j) - h(i, j)) + Math.abs(h(i, j + 1) - h(i, j));
    if (slope > STEP * 0.95) continue;
    const r = nearestRoad(px, pz);
    if (r.d < r.half + 4.5 && roadAllowed(px, pz) > 0.2) continue;
    const s = settlementNear(px, pz);
    if (s && settlementWeight(px, pz, s) > 0.02) continue;
    const biome = biomeAt(px, pz, y);
    const clump = 0.35 + 1.5 * fbm(px * 0.02, pz * 0.02, 33, 2);
    const pick = species(biome, k, clump * density, y);
    if (!pick) continue;
    const tpl = T[pick][Math.floor(hash2(gx, gz, 5) * 3) % 3];
    const sc = 0.8 + hash2(gz, gx, 6) * 0.55, t = 0.9 + hash2(gx, gz, 7) * 0.2;
    b.add(tpl, lx, y - 0.05, lz, hash2(gx, gz, 8) * 6.28, sc, sc, [t, t, t]);
    if (tpl.r > 0.2) env.circles.push(px, pz, tpl.r * sc, y + tpl.h * sc);
  }
}
/** Espèce selon le biome : k ∈ [0,1) tirage, d = densité locale. Renvoie le nom du modèle ou null. */
function species(biome, k, d, y) {
  switch (biome) {
    case 'forest': return k < 0.62 * d ? (k < 0.12 * d ? 'pine' : k < 0.3 * d ? 'birch' : 'oak') : k < 0.62 * d + 0.12 ? 'bush' : k > 0.985 ? 'rock' : null;
    case 'birch': return k < 0.55 * d ? (k < 0.14 * d ? 'oak' : 'birch') : k < 0.55 * d + 0.1 ? 'bush' : k > 0.99 ? 'rock' : null;
    case 'taiga': return k < 0.6 * d ? 'pine' : k > 0.985 ? 'rock' : null;
    case 'snow': return y < 88 && k < 0.2 * d ? 'snowpine' : k > 0.95 ? 'rock' : null;
    case 'plains': return k < 0.05 * d ? 'oak' : k < 0.05 * d + 0.1 ? 'bush' : k > 0.985 ? 'rock' : null;
    case 'savanna': return k < 0.05 * d ? 'acacia' : k < 0.05 * d + 0.07 ? 'drybush' : k > 0.985 ? 'rock' : null;
    case 'desert': return k < 0.04 * d ? 'cactus' : k < 0.04 * d + 0.06 ? 'drybush' : k > 0.96 ? 'rock' : null;
    case 'jungle': return k < 0.85 * d ? 'jungle' : k < 0.85 * d + 0.2 ? 'bush' : null;
    case 'beach': return k < 0.04 * d ? 'palm' : null;
    default: return null;
  }
}
