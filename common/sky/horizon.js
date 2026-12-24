// Horizon lointain : le relief au-delà du terrain chargé (montagnes à 3–10 km), en basse définition, noyé dans la brume.
// Un seul maillage (≈ 1 500 sommets, 1 appel de rendu) autour de la caméra. Chaque rangée de sommets suit une distance réelle (420 m … 10,5 km) ;
// les sommets sont ensuite RAMENÉS sur des coquilles proches (une par rangée, juste au-delà de la brume, ≤ 0,92 × far) EN GARDANT LEUR DIRECTION : la silhouette est exacte et le plan lointain
// de la caméra n'est jamais dépassé. Couleurs calculées à la main (la brume de Three ne s'applique pas ici) : hauteur → vert / roche / neige,
// puis fondu vers la couleur de brume avec la distance, et assombri la nuit. Le relief réel vient de la fonction `heightAt(x, z)` que le jeu passe
// (aucune dépendance vers common/world). Coût : 1 rangée recalculée par mise à jour à 20 Hz (129 appels de heightAt ≈ 1,7 ms), rien d'autre.
//
//   const h = createHorizon(ctx, { heightAt, sea: 0 });   h.update(camPos, fogDisplayColor, daylight);   h.mesh.visible = true/false;
const AZ = 128;                                                         // secteurs autour de la caméra
const ROWS = [420, 560, 760, 1000, 1350, 1800, 2400, 3200, 4300, 5800, 7800, 10500];
const NR = ROWS.length, NV = (AZ + 1) * NR;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

export function createHorizon(ctx, opts = {}) {
  const THREE = ctx.THREE, heightAt = opts.heightAt, sea = opts.sea ?? 0, toOut = opts.srgb === false ? (c) => c : toLin;   // srgb : la sortie du rendu est encodée en sRGB → couleurs de sommets en linéaire
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(NV * 3), col = new Float32Array(NV * 3);
  const idx = new Uint16Array(AZ * (NR - 1) * 6);
  { let k = 0; for (let r = 0; r < NR - 1; r++) for (let i = 0; i < AZ; i++) { const a = r * (AZ + 1) + i, b = a + 1, c = a + AZ + 1, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; } }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.name = 'sky-horizon';
  const usable = typeof heightAt === 'function'; let want = usable, built = 0;
  mesh.visible = false;                                                    // invisible tant que les 12 rangées ne sont pas calculées (sinon triangles parasites)

  const hs = new Float32Array(NV);                                       // hauteur réelle de chaque sommet
  const anchor = ROWS.map(() => ({ x: 1e9, y: 0, z: 1e9 }));            // où chaque rangée a été calculée
  const cosA = new Float32Array(AZ + 1), sinA = new Float32Array(AZ + 1);
  for (let i = 0; i <= AZ; i++) { const t = (i % AZ) * Math.PI * 2 / AZ; cosA[i] = Math.cos(t); sinA[i] = Math.sin(t); }
  let started = false;

  function row(r, cx, cy, cz) {
    const D = ROWS[r], base = r * (AZ + 1);
    const shell = 1 - (NR - 1 - r) * 0.006;                             // rayon UNITAIRE : la mise à l'échelle du maillage le porte à R                        // chaque rangée sur sa coquille : la plus proche masque la plus lointaine (sinon même profondeur → hachures)
    for (let i = 0; i <= AZ; i++) {
      const h = i === AZ ? hs[base] : Math.max(heightAt(cx + D * cosA[i], cz + D * sinA[i]), sea - 1.5);
      hs[base + i] = h;
      const vx = D * cosA[i], vy = h - cy, vz = D * sinA[i], s = shell / Math.hypot(vx, vy, vz), o = (base + i) * 3;
      pos[o] = vx * s; pos[o + 1] = vy * s; pos[o + 2] = vz * s;
    }
    if (anchor[r].x === 1e9) built++;
    anchor[r].x = cx; anchor[r].y = cy; anchor[r].z = cz;
  }

  /** Couleur d'affichage d'un sommet (avant brume) : vert, roche, neige selon la hauteur. */
  function land(h, out) {
    const t = clamp((h - sea) / 240, 0, 1), rock = ss(0.10, 0.45, t), snow = ss(0.58, 0.80, t);
    if (h < sea + 0.5) { out[0] = 0.20; out[1] = 0.38; out[2] = 0.50; return out; }
    out[0] = 0.30 + 0.15 * rock; out[1] = 0.46 - 0.06 * rock; out[2] = 0.26 + 0.07 * rock;
    out[0] += (0.92 - out[0]) * snow; out[1] += (0.94 - out[1]) * snow; out[2] += (0.98 - out[2]) * snow;
    return out;
  }
  const tmp = [0, 0, 0];

  return {
    mesh,
    /** À appeler ~20 fois par seconde. cam : position de la caméra ; fog : couleur de brume en espace d'AFFICHAGE ({r,g,b} 0..1) ; daylight : 0 nuit … 1 jour ; visibility : 1 temps clair … 0 bouché (les montagnes disparaissent dans la brume). */
    update(cam, fog, daylight, visibility = 1) {
      if (!want) return;
      // coquille juste au-delà de la fin de la brume : ce qui est plus loin est déjà couleur de brume, l'anneau peut donc passer devant le grand plan d'eau
      // (sinon celui-ci montrait une fausse mer à la place de la terre) ; le terrain chargé, plus proche, reste devant.
      const far = ctx.camera.far || 1500, fg = ctx.scene.fog;
      mesh.scale.setScalar(clamp((fg ? fg.far : far) * 1.12, 300, far * 0.92));
      mesh.position.set(cam.x, cam.y, cam.z);
      // relief : au plus 1 rangée recalculée par appel (4 au démarrage ; ≈ 1,7 ms, à 20 appels par seconde : suffisant même à 60 m/s), celles dont la caméra s'est trop éloignée (5 % de leur distance)
      let todo = started ? 1 : 4;
      for (let r = 0; r < NR && todo > 0; r++) {
        const a = anchor[r], moved = Math.hypot(cam.x - a.x, cam.y - a.y, cam.z - a.z);
        if (moved > ROWS[r] * 0.05) { row(r, cam.x, cam.y, cam.z); todo--; }
      }
      started = true; mesh.visible = built >= NR;
      geo.attributes.position.needsUpdate = true;
      const lk = 0.28 + 0.72 * clamp(daylight, 0, 1), alt = ss(90, 420, cam.y);
      for (let r = 0; r < NR; r++) {
        const D = ROWS[r], low = 0.36 - 0.35 * Math.exp(-(D - 420) / 1900);
        // vu d'en haut, le terrain chargé est loin : plus besoin de s'y raccorder, le relief garde ses couleurs
        const high = 0.82 - 0.4 * (D / ROWS[NR - 1]), f = 1 - (low + (high - low) * alt) * visibility;   // part de brume : 0,99 au bord du terrain chargé (raccord invisible) → 0,64 très loin (silhouettes douces)
        for (let i = 0; i <= AZ; i++) {
          const v = r * (AZ + 1) + i, c = land(hs[v], tmp), o = v * 3;
          col[o] = toOut(c[0] * lk + (fog.r - c[0] * lk) * f);
          col[o + 1] = toOut(c[1] * lk + (fog.g - c[1] * lk) * f);
          col[o + 2] = toOut(c[2] * lk + (fog.b - c[2] * lk) * f);
        }
      }
      geo.attributes.color.needsUpdate = true;
    },
    /** Force un recalcul complet (téléportation, nouveau monde). */
    reset() { for (const a of anchor) { a.x = 1e9; a.z = 1e9; } started = false; built = 0; mesh.visible = false; },
    setVisible(v) { want = !!v && usable; if (!want) mesh.visible = false; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
