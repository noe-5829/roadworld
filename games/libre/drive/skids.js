// Traces de pneus de Libre : de fins rubans continus, un par roue qui dérape ou qui freine fort, posés sur le sol (la hauteur est relue
// tous les 0,4 m, donc ils suivent les bosses), au bord fondu, qui s'estompent avec le temps. Teinte selon le sol : gomme noire sur la route,
// sillon sombre dans l'herbe ou la terre, trace claire sur la neige. Un seul maillage, un seul appel de dessin, tampon circulaire (aucun nouvel objet en jeu).
const MAX = 2600;                              // segments gardés (≈ 1 km de trace de 2 roues)
const STEP = 0.4;                              // longueur d'un segment (m)
// couleur (r,g,b), opacité max, largeur (m), durée de vie (s)
const LOOK = {
  road: [0.02, 0.02, 0.025, 0.8, 0.3, 50], dirt: [0.2, 0.15, 0.1, 0.55, 0.36, 25], grass: [0.1, 0.12, 0.04, 0.65, 0.36, 30],
  sand: [0.5, 0.4, 0.27, 0.55, 0.36, 25], snow: [0.45, 0.52, 0.62, 0.7, 0.36, 40], ice: [0.8, 0.88, 0.95, 0.35, 0.2, 30],
};

export function createSkids(ctx, groundAt, roadAt) {      // groundAt : relief dessiné ; roadAt : dessus de la chaussée (la route est posée 0,15 m au-dessus du relief)
  const T = ctx.THREE;
  const pos = new Float32Array(MAX * 6 * 3), col = new Float32Array(MAX * 6 * 4), base = new Float32Array(MAX * 6), idx = new Uint32Array(MAX * 12);
  const birth = new Float32Array(MAX).fill(-1e9), life = new Float32Array(MAX).fill(1);
  for (let i = 0; i < MAX; i++) { const v = i * 6, k = i * 12; idx.set([v, v + 3, v + 1, v + 1, v + 3, v + 4, v + 1, v + 4, v + 2, v + 2, v + 4, v + 5], k); }
  const g = new T.BufferGeometry();
  const aPos = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage), aCol = new T.BufferAttribute(col, 4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', aPos); g.setAttribute('color', aCol); g.setIndex(new T.BufferAttribute(idx, 1));
  const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  g.setDrawRange(0, 0);                       // on ne dessine que les segments déjà posés (sinon 10 400 triangles invisibles à chaque image)
  const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'skids';
  ctx.scene.add(mesh);
  mesh.onAfterRender = () => { lo = 1e9; hi = -1; };      // la plage à envoyer au GPU est remise à zéro seulement une fois dessinée (aucune trace perdue si une image saute)
  let head = 0, t = 0, fadeT = 0, lo = 1e9, hi = -1, full = false;
  const wheels = [];          // un état par roue : { on, x, z, y, a, len }

  function seg(w, x, z, y, a, look) {                     // ajoute le segment (précédent → x,z)
    const dx = x - w.x, dz = z - w.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, hw = look[4] * 0.5;
    const i = head; head = (head + 1) % MAX; if (head === 0) full = true;
    const p = i * 18, c = i * 24;
    const row = (o, px, pz, py, aa) => {
      for (let k = 0; k < 3; k++) {
        const s = k - 1, q = p + o * 9 + k * 3;
        pos[q] = px + nx * hw * s; pos[q + 1] = py; pos[q + 2] = pz + nz * hw * s;
        const ci = c + o * 12 + k * 4, al = k === 1 ? aa : aa * 0.3;
        col[ci] = look[0]; col[ci + 1] = look[1]; col[ci + 2] = look[2]; col[ci + 3] = al; base[i * 6 + o * 3 + k] = al;
      }
    };
    row(0, w.x, w.z, w.y, w.a); row(1, x, z, y, a);
    birth[i] = t; life[i] = look[5];
    lo = Math.min(lo, i); hi = Math.max(hi, i);
  }

  return {
    mesh,
    /** À appeler à chaque image après la physique. veh : la voiture (state, wheelsInfo) ; wet : sol mouillé 0..1 ; night : 0..1. */
    update(dt, veh, wet = 0, night = 0) {
      t += dt;
      const s = veh.state, ws = veh.wheelsInfo || [];
      if (!ws.length) return;
      const fast = Math.abs(s.speed) > 2.5 && s.onGround && !s.flying && !veh.destroyed && s.surface !== 'water';
      const hard = s.braking && Math.abs(s.speed) > 9, slide = s.slip > 3.5 || s.drifting;
      let I = 0;
      if (fast) I = Math.max(slide ? Math.min(1, 0.35 + (s.slip - 3.5) / 7) : 0, s.drifting ? 0.95 : 0, hard ? 0.5 + Math.min(0.4, Math.abs(s.speed) / 80) : 0);
      const onRoad = !LOOK[s.surface] || s.surface === 'road', lift = (x, z) => (onRoad ? roadAt(x, z) + 0.15 + 0.07 : groundAt(x, z) + 0.035);
      const look = LOOK[s.surface] || LOOK.road, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
      while (wheels.length < ws.length) wheels.push({ on: false, x: 0, z: 0, y: 0, a: 0, len: 0 });
      ws.forEach((wi, k) => {
        const w = wheels[k], rear = !wi.front;
        // en dérapage seules les roues arrière marquent ; au freinage fort, toutes
        const mine = I > 0 && !wi.lost && (rear || (hard && !slide));
        if (!mine) { if (w.on) { w.on = false; } return; }
        const x = s.x + cs * wi.x + sn * wi.z, z = s.z - sn * wi.x + cs * wi.z;
        const a = look[3] * I * (1 + 0.25 * wet) * Math.min(1, (w.len + STEP) / 1.6);       // début de trace progressif
        if (!w.on) { w.on = true; w.x = x; w.z = z; w.y = lift(x, z); w.a = 0; w.len = 0; return; }
        const d = Math.hypot(x - w.x, z - w.z);
        if (d < STEP) return;
        if (d > 6) { w.x = x; w.z = z; w.y = lift(x, z); w.a = 0; w.len = 0; return; }   // saut (téléportation) : on recommence
        const y = lift(x, z);
        seg(w, x, z, y, a, look);
        w.x = x; w.z = z; w.y = y; w.a = a; w.len += d;
      });
      mat.color.setScalar(1 - 0.55 * night);
      g.setDrawRange(0, (full ? MAX : head) * 12);
      if (hi >= 0) {
        aPos.updateRange.offset = full ? 0 : lo * 18; aPos.updateRange.count = full ? pos.length : (hi - lo + 1) * 18; aPos.needsUpdate = true;
        aCol.updateRange.offset = full ? 0 : lo * 24; aCol.updateRange.count = full ? col.length : (hi - lo + 1) * 24; aCol.needsUpdate = true;
      }
      if ((fadeT -= dt) <= 0) {                           // estompe les vieilles traces : 2 fois par seconde
        fadeT = 0.5; let any = false;
        const n = full ? MAX : head;
        for (let i = 0; i < n; i++) {
          const age = (t - birth[i]) / life[i], f = age < 0.55 ? 1 : Math.max(0, 1 - (age - 0.55) / 0.45);
          for (let o = 0; o < 2; o++) for (let k = 0; k < 3; k++) col[i * 24 + o * 12 + k * 4 + 3] = base[i * 6 + o * 3 + k] * f;
          any = any || f > 0;
        }
        if (any || n) { aCol.updateRange.offset = 0; aCol.updateRange.count = col.length; aCol.needsUpdate = true; }
      }
    },
    clear() { col.fill(0); base.fill(0); head = 0; full = false; g.setDrawRange(0, 0); aCol.needsUpdate = true; wheels.length = 0; },
    dispose() { ctx.scene.remove(mesh); g.dispose(); mat.dispose(); },
  };
}
