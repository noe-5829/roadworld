// Effets en cubes (Arcade) : débris, explosions orange/jaune puis cubes noirs, étincelles, flammes, fumée qui MONTE,
// marques de pneus plates. Un seul InstancedMesh pour toutes les particules (budget selon ctx.perf.tier.particles).
// Règle de Noé : aucune fumée vers la caméra → la fumée ne fait que monter, vite, petite.
import { color } from '../../../common/core/index.js';

export function createFx(ctx) {
  const THREE = ctx.THREE;
  const MAX = Math.round(900 * Math.max(0.4, ctx.perf.tier.particles));
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX);
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.array.fill(1); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  ctx.scene.add(mesh);
  // particules : tableaux à plat (aucune allocation par image)
  const P = { x: new Float32Array(MAX), y: new Float32Array(MAX), z: new Float32Array(MAX), vx: new Float32Array(MAX), vy: new Float32Array(MAX), vz: new Float32Array(MAX),
    life: new Float32Array(MAX), max: new Float32Array(MAX), s: new Float32Array(MAX), g: new Float32Array(MAX), rx: new Float32Array(MAX), ry: new Float32Array(MAX),
    c0: new Uint32Array(MAX), c1: new Uint32Array(MAX), shrink: new Uint8Array(MAX) };
  let n = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color(), col2 = new THREE.Color();
  const cc = new Map();
  const lin = (hex) => { let c = cc.get(hex); if (!c) { c = color(hex); cc.set(hex, c); } return c; };
  const rnd = Math.random;

  function spawn(x, y, z, vx, vy, vz, life, size, c0, c1 = c0, gravity = 18, shrink = 1) {
    let i;
    if (n < MAX) i = n++; else i = (rnd() * MAX) | 0;                      // plein : on recycle une particule au hasard
    P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.life[i] = P.max[i] = life; P.s[i] = size;
    P.c0[i] = c0; P.c1[i] = c1; P.g[i] = gravity; P.rx[i] = rnd() * 6; P.ry[i] = rnd() * 6; P.shrink[i] = shrink;
  }
  const budget = (k) => Math.max(1, Math.round(k * ctx.perf.tier.particles));

  // ---- marques de pneus : anneau de petits quads plats ----
  const SK = 160, skGeo = new THREE.PlaneGeometry(0.34, 1.0); skGeo.rotateX(-Math.PI / 2);
  const skMesh = new THREE.InstancedMesh(skGeo, new THREE.MeshBasicMaterial({ color: color(0x2a2622), transparent: true, opacity: 0.55, depthWrite: false }), SK);
  skMesh.frustumCulled = false; skMesh.count = 0; ctx.scene.add(skMesh);
  let skI = 0, skN = 0;
  function skid(x, z, yaw, len = 0.9) {
    e.set(0, yaw, 0); q.setFromEuler(e);
    m4.compose(p3.set(x, 0.07, z), q, s3.set(1, 1, len)); skMesh.setMatrixAt(skI, m4);
    skI = (skI + 1) % SK; if (skN < SK) skN++; skMesh.count = skN; skMesh.instanceMatrix.needsUpdate = true;
  }

  const fx = {
    mesh,
    skid,
    /** Débris : n cubes de la palette (tableau d'hex), expulsés depuis pos. */
    debris(x, y, z, palette, count = 10, power = 1) {
      count = budget(count);
      for (let i = 0; i < count; i++) {
        const a = rnd() * 6.283, sp = (3 + rnd() * 7) * power, c = palette[(rnd() * palette.length) | 0];
        spawn(x, y + 0.4, z, Math.cos(a) * sp, 4 + rnd() * 7 * power, Math.sin(a) * sp, 1.2 + rnd() * 0.9, 0.22 + rnd() * 0.3, c, c, 22, 0);
      }
    },
    sparks(x, y, z, count = 6) {
      count = budget(count);
      for (let i = 0; i < count; i++) { const a = rnd() * 6.283, sp = 2 + rnd() * 5; spawn(x, y, z, Math.cos(a) * sp, 2 + rnd() * 4, Math.sin(a) * sp, 0.3 + rnd() * 0.3, 0.1 + rnd() * 0.08, 0xfad24c, 0xf08a2b, 16); }
    },
    /** Explosion en cubes : boule orange/jaune qui retombe en cubes noirs. power ≈ taille (1 = voiture). */
    explosion(x, y, z, power = 1) {
      const k = budget(34 * power);
      for (let i = 0; i < k; i++) {
        const a = rnd() * 6.283, up = rnd() * 2 - 0.3, sp = (2 + rnd() * 9) * power;
        spawn(x, y + 0.8, z, Math.cos(a) * sp, up * sp * 0.8 + 2, Math.sin(a) * sp, 0.55 + rnd() * 0.5, (0.5 + rnd() * 0.8) * power, i % 3 ? 0xf08a2b : 0xfad24c, 0xe26858, 2, 1);
      }
      for (let i = 0; i < budget(14 * power); i++) {
        const a = rnd() * 6.283, sp = (2 + rnd() * 6) * power;
        spawn(x, y + 1, z, Math.cos(a) * sp, 3 + rnd() * 6, Math.sin(a) * sp, 1.0 + rnd() * 0.8, (0.3 + rnd() * 0.5) * power, 0x23242a, 0x12120e, 16, 0);
      }
      for (let i = 0; i < budget(10); i++) { const a = i / 10 * 6.283; spawn(x, y + 0.3, z, Math.cos(a) * 12 * power, 0.5, Math.sin(a) * 12 * power, 0.25, 0.5 * power, 0xf4f2e9, 0xf4f2e9, 0, 1); }   // onde de choc
    },
    /** Flamme sur le capot : à appeler souvent (probabilité interne) — jaune/orange, monte. */
    flame(x, y, z, size = 1) {
      if (rnd() > 0.7 * ctx.perf.tier.particles + 0.25) return;
      spawn(x + (rnd() - 0.5) * 0.6 * size, y, z + (rnd() - 0.5) * 0.6 * size, (rnd() - 0.5) * 0.8, 2.2 + rnd() * 1.6, (rnd() - 0.5) * 0.8, 0.4 + rnd() * 0.3, (0.28 + rnd() * 0.28) * size, rnd() < 0.5 ? 0xfad24c : 0xf08a2b, 0xe24b4b, -2, 1);
    },
    /** Fumée : monte tout droit, courte et petite (jamais vers l'écran). */
    smoke(x, y, z, size = 1) {
      if (rnd() > 0.45 * ctx.perf.tier.particles + 0.1) return;
      spawn(x, y, z, (rnd() - 0.5) * 0.4, 3 + rnd() * 1.5, (rnd() - 0.5) * 0.4, 0.55 + rnd() * 0.25, (0.3 + rnd() * 0.3) * size, 0x3a3a40, 0x23242a, -3, 1);
    },
    bullet(x, y, z, vx, vz, c = 0xfad24c) { spawn(x, y, z, vx, 0, vz, 0.12, 0.2, c, c, 0, 0); },
    update(dt) {
      let i = 0;
      while (i < n) {
        const l = P.life[i] - dt;
        if (l <= 0) { n--; if (i !== n) for (const k in P) P[k][i] = P[k][n]; continue; }
        P.life[i] = l;
        P.vy[i] -= P.g[i] * dt;
        P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
        if (P.y[i] < 0.12 && P.vy[i] < 0) { P.y[i] = 0.12; P.vy[i] *= -0.35; P.vx[i] *= 0.7; P.vz[i] *= 0.7; }
        i++;
      }
      for (i = 0; i < n; i++) {
        const t = P.life[i] / P.max[i], sz = P.s[i] * (P.shrink[i] ? (P.shrink[i] === 1 ? Math.max(0.15, t) : 1) : 1);
        e.set(P.rx[i] + (1 - t) * 3, P.ry[i] + (1 - t) * 2, 0); q.setFromEuler(e);
        m4.compose(p3.set(P.x[i], P.y[i], P.z[i]), q, s3.set(sz, sz, sz)); mesh.setMatrixAt(i, m4);
        col.copy(lin(P.c0[i])); col.lerp(col2.copy(lin(P.c1[i])), 1 - t); mesh.setColorAt(i, col);
      }
      mesh.count = n;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    },
    /** Décalage d'origine (inutilisé : pas de rebase dans Arcade). */
    clear() { n = 0; mesh.count = 0; skN = 0; skI = 0; skMesh.count = 0; },
    dispose() { ctx.scene.remove(mesh); ctx.scene.remove(skMesh); geo.dispose(); },
  };
  return fx;
}
