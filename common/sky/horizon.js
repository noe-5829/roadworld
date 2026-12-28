// Horizon lointain : le relief au-delà du terrain chargé (montagnes à 3–10 km), en basse définition, noyé dans la brume.
// Un seul maillage (≈ 1 500 sommets, 1 appel de rendu) autour de la caméra. Chaque rangée de sommets suit une distance réelle (420 m … 10,5 km) ;
// les sommets sont ensuite RAMENÉS sur des coquilles proches (une par rangée, juste au-delà de la brume, ≤ 0,92 × far) EN GARDANT LEUR DIRECTION : la silhouette est exacte et le plan lointain
// de la caméra n'est jamais dépassé. Couleurs calculées à la main (la brume de Three ne s'applique pas ici) : hauteur → vert / roche / neige,
// puis fondu vers la couleur de brume avec la distance, et assombri la nuit. Le relief réel vient de la fonction `heightAt(x, z)` que le jeu passe
// (aucune dépendance vers common/world). Coût : 1 rangée recalculée par mise à jour à 20 Hz (129 appels de heightAt ≈ 1,7 ms), rien d'autre.
//
//   const h = createHorizon(ctx, { heightAt, sea: 0 });   h.update(camPos, fogDisplayColor, daylight);   h.mesh.visible = true/false;
const AZ = 160;                                                         // secteurs autour de la caméra
const ROWS = [300, 330, 363, 399, 439, 483, 531, 585, 643, 707, 778, 856, 942, 1036, 1139, 1253, 1379, 1517, 1668, 1835, 2019, 2221, 2443, 2687, 2956, 3700, 4600, 5800, 7300, 9000, 10500];   // +10 % jusqu'à 3 km : facettes peu étirées vues d'en haut
const STEP = 0.0027;                                                    // écart de coquille entre deux rangées (la plus proche : 1 − 30 × STEP ≈ 0,92)
const NR = ROWS.length, NT = (AZ + 1) * NR;                            // sommets du terrain
const RN = 7, RS = 81, RSTEP = 70;                                      // routes : 7 par sens autour de la caméra, 81 points tous les 70 m (± 2,8 km)
const NV = NT + 2 * RN * RS * 2;                                        // terrain + routes : un seul maillage (< 65 536)
/** Couleurs d'affichage par biome (identifiants de common/world). */
const BIOME_COL = { ocean: [0.20, 0.38, 0.50], beach: [0.80, 0.74, 0.54], plains: [0.36, 0.50, 0.25], forest: [0.14, 0.30, 0.16], birch: [0.24, 0.40, 0.22], taiga: [0.14, 0.27, 0.23], jungle: [0.09, 0.30, 0.13], savanna: [0.60, 0.55, 0.28], desert: [0.80, 0.69, 0.44], badlands: [0.66, 0.37, 0.24], swamp: [0.24, 0.32, 0.21], snow: [0.90, 0.93, 0.97] };
const WOODS = { forest: 0.07, birch: 0.06, taiga: 0.07, jungle: 0.06, swamp: 0.04 };   // moucheture des cimes
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let LUT = null;                                                          // conversion sRGB → linéaire par table (pow est trop cher pour 5 000 sommets)
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

export function createHorizon(ctx, opts = {}) {
  const THREE = ctx.THREE, heightAt = opts.heightAt, sea = opts.sea ?? 0, toOut = opts.srgb === false ? (c) => c : (c) => LUT[(c > 1 ? 1 : c > 0 ? c : 0) * 1023 | 0];
  if (!LUT) { LUT = new Float32Array(1024); for (let i = 0; i < 1024; i++) LUT[i] = toLin((i + 0.5) / 1024); }   // srgb : la sortie du rendu est encodée en sRGB → couleurs de sommets en linéaire
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(NV * 3), col = new Float32Array(NV * 3), base = new Float32Array(NV * 3);
  const origin = opts.origin;                                             // monde recalé (Chaos Road) : () => {x, y} à ajouter à la position affichée (y = axe Z)
  const biomeAt = opts.biomeAt, roads = opts.roads;                     // facultatifs : couleurs par biome, routes visibles au loin
  const idx = new Uint16Array(AZ * (NR - 1) * 6 + 2 * RN * (RS - 1) * 6);
  { let k = 0; for (let r = 0; r < NR - 1; r++) for (let i = 0; i < AZ; i++) { const a = r * (AZ + 1) + i, b = a + 1, c = a + AZ + 1, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
    for (let s = 0; s < 2 * RN; s++) for (let i = 0; i < RS - 1; i++) { const a = NT + s * RS * 2 + i * 2, b = a + 1, c = a + 2, d = a + 3; idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = c; idx[k++] = b; idx[k++] = d; } }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.name = 'sky-horizon';
  const usable = typeof heightAt === 'function'; let want = usable, built = 0;
  mesh.visible = false;                                                    // invisible tant que les 12 rangées ne sont pas calculées (sinon triangles parasites)

  const hs = new Float32Array(NT);                                       // hauteur réelle de chaque sommet
  const anchor = ROWS.map(() => ({ x: 1e9, y: 0, z: 1e9 }));            // où chaque rangée a été calculée
  const cosA = new Float32Array(AZ + 1), sinA = new Float32Array(AZ + 1);
  for (let i = 0; i <= AZ; i++) { const t = (i % AZ) * Math.PI * 2 / AZ; cosA[i] = Math.cos(t); sinA[i] = Math.sin(t); }
  let started = false, dirty = true, sig = '', lite = false, altitude = 0;

  const tmp = [0, 0, 0];
  /** Couleur d'affichage du sol (avant brume) : biome (ou vert), puis roche et neige selon la hauteur, cimes mouchetées en forêt. */
  function land(x, z, h, out, id) {
    const t = clamp((h - sea) / 240, 0, 1), rock = ss(0.10, 0.45, t), snow = ss(0.58, 0.80, t);
    if (h < sea - 0.2) { out[0] = 0.30; out[1] = 0.45; out[2] = 0.47; return out; }
    const c = (id && BIOME_COL[id]) || [0.30, 0.46, 0.26];
    const w = WOODS[id] || 0, n = w ? (Math.abs(Math.sin(Math.floor(x / 45) * 12.9898 + Math.floor(z / 45) * 78.233) * 43758.5453) % 1 - 0.5) * 2 * w : 0;
    out[0] = c[0] + n; out[1] = c[1] + n * 1.4; out[2] = c[2] + n;
    out[0] += (0.45 - out[0]) * rock * 0.8; out[1] += (0.40 - out[1]) * rock * 0.8; out[2] += (0.33 - out[2]) * rock * 0.8;
    out[0] += (0.92 - out[0]) * snow; out[1] += (0.94 - out[1]) * snow; out[2] += (0.98 - out[2]) * snow;
    return out;
  }
  /** Rayon unitaire à la distance D : les points proches sur une coquille plus petite (ils masquent les lointains). */
  function shellAt(D) {
    let r = 0; while (r < NR - 2 && D > ROWS[r + 1]) r++;
    const rf = r + clamp((D - ROWS[r]) / (ROWS[r + 1] - ROWS[r]), -1, 1);
    return 1 - (NR - 1 - rf) * STEP;
  }
  function put(v, vx, vy, vz, shell) { const s = shell / (Math.hypot(vx, vz) || 1), o = v * 3; pos[o] = vx * s; pos[o + 1] = vy * s; pos[o + 2] = vz * s; }

  function row(r, cx, cy, cz) {
    const D = ROWS[r], first = r * (AZ + 1), shell = shellAt(D);
    let id = null;                                                        // biome : un relevé par secteur, un sur quatre au réglage bas
    for (let i = 0; i <= AZ; i++) {
      const x = cx + D * cosA[i], z = cz + D * sinA[i];
      const h = i === AZ ? hs[first] : Math.max(heightAt(x, z), sea - 1.5);
      hs[first + i] = h;
      put(first + i, D * cosA[i], h - cy, D * sinA[i], shell);
      if (biomeAt && (!lite || (i & 3) === 0)) id = biomeAt(x, z, h);
      const c = land(x, z, h, tmp, id), o = (first + i) * 3; base[o] = c[0]; base[o + 1] = c[1]; base[o + 2] = c[2];
    }
    if (anchor[r].x === 1e9) built++;
    dirty = true;
    anchor[r].x = cx; anchor[r].y = cy; anchor[r].z = cz;
  }

  // ---- routes : rubans posés sur le relief, élargis avec la distance pour rester visibles
  const slots = []; for (let s = 0; s < 2 * RN; s++) slots.push({ i: null, x: 1e9, y: 0, z: 1e9 });
  function road(s, cx, cy, cz) {
    const vertical = s < RN, k = (s % RN) - (RN >> 1), i = Math.round((vertical ? cx : cz) / roads.S) + k;
    const half = roads.halfWidth ? roads.halfWidth(i) : 5, along = vertical ? cz : cx, t0 = Math.round(along / RSTEP) * RSTEP - ((RS - 1) / 2) * RSTEP;
    for (let n = 0; n < RS; n++) {
      const t = t0 + n * RSTEP, x = vertical ? roads.roadX(i, t) : t, z = vertical ? t : roads.roadZ(i, t);
      const h = heightAt(x, z), D = Math.hypot(x - cx, z - cz), v = NT + s * RS * 2 + n * 2;
      const w = h < sea + 0.3 || D > 2800 ? 0 : Math.max(half, D * 0.0022) * (1 - ss(2200, 2800, D));   // demi-largeur (0 sur l'eau et très loin)
      const shell = shellAt(Math.max(D, 120)) - 0.0015, hy = Math.max(h, sea) + 1.5 - cy;
      put(v, x - cx + (vertical ? -w : 0), hy, z - cz + (vertical ? 0 : -w), shell);
      put(v + 1, x - cx + (vertical ? w : 0), hy, z - cz + (vertical ? 0 : w), shell);
      for (let j = 0; j < 2; j++) { const o = (v + j) * 3; base[o] = 0.20; base[o + 1] = 0.21; base[o + 2] = 0.24; }
    }
    const a = slots[s]; a.i = i; a.x = cx; a.y = cy; a.z = cz; dirty = true;
  }
  /** Recalcule au plus une route : la première dont l'indice a changé ou dont la caméra s'est éloignée de 120 m. */
  function roadStep(cam) {
    for (let s = 0; s < 2 * RN; s++) {
      if (s >= RN && !roads.roadZ) return;                              // routes dans un seul sens
      const a = slots[s], vertical = s < RN, i = Math.round((vertical ? cam.x : cam.z) / roads.S) + (s % RN) - (RN >> 1);
      if (a.i !== i || Math.hypot(cam.x - a.x, cam.y - a.y, cam.z - a.z) > 120) { road(s, cam.x, cam.y, cam.z); return; }
    }
  }

  return {
    mesh,
    /** Hauteur de la caméra au-dessus du sol (m), mise à jour par `update` : le ciel éloigne la brume avec elle. */
    get altitude() { return altitude; },
    /** À appeler ~20 fois par seconde. cam : position de la caméra ; fog : couleur de brume en espace d'AFFICHAGE ({r,g,b} 0..1) ; daylight : 0 nuit … 1 jour ; visibility : 1 temps clair … 0 bouché (les montagnes disparaissent dans la brume). */
    update(cam, fog, daylight, visibility = 1, snowCover = 0) {
      if (!want) return;
      // coquille juste au-delà de la fin de la brume : ce qui est plus loin est déjà couleur de brume, l'anneau peut donc passer devant le grand plan d'eau
      // (sinon celui-ci montrait une fausse mer à la place de la terre) ; le terrain chargé, plus proche, reste devant.
      const far = ctx.camera.far || 1500, fg = ctx.scene.fog;
      mesh.position.set(cam.x, cam.y, cam.z);
      if (origin) { const o = origin(); cam = { x: cam.x + o.x, y: cam.y, z: cam.z + o.y }; }   // à partir d'ici : coordonnées du MONDE (le relief et les routes y sont définis)
      // hauteur au-dessus du sol : en volant, la coquille vient juste derrière le terrain chargé ; au sol, juste derrière la brume (comme avant).
      // C'est un CYLINDRE (rayon horizontal) : sur une sphère, le grand plan d'eau passerait devant et ferait une couronne de fausse mer autour du terrain.
      altitude = Math.max(0, cam.y - Math.max(sea, heightAt(cam.x, cam.z)));
      const loaded = ((ctx.perf && ctx.perf.tier && ctx.perf.tier.viewDistance) || 500) * 0.95, up = ss(60, 200, altitude);
      mesh.scale.setScalar(clamp((fg ? fg.far : far) * 1.12 * (1 - up) + (loaded * 1.03 / 0.92) * up, 250, far * 0.92));
      // part de brume du vrai terrain à son bord : l'anneau la reprend là, pour que le raccord ne se voie pas
      const edge = fg ? clamp((Math.hypot(altitude, loaded) - fg.near) / Math.max(1, fg.far - fg.near), 0, 1) : 1;
      // réglage graphique bas (petit PC) : pas de routes au loin, relief recalculé deux fois moins souvent, biomes plus grossiers
      const low = !!(ctx.perf && ctx.perf.tier && ctx.perf.tier.viewDistance <= 300);
      if (low !== lite) { lite = low; if (lite) { pos.fill(0, NT * 3); for (const a of slots) a.i = null; geo.attributes.position.needsUpdate = true; dirty = true; } }
      // relief : au plus 1 rangée recalculée par appel (3 tant que l'anneau n'est pas complet), celles dont la caméra s'est trop éloignée (5 % de leur distance)
      let todo = built < NR ? 3 : 1;
      for (let r = 0; r < NR && todo > 0; r++) {
        const a = anchor[r], moved = Math.hypot(cam.x - a.x, cam.y - a.y, cam.z - a.z);
        if (moved > Math.max(lite ? 90 : 30, ROWS[r] * (lite ? 0.2 : 0.05))) { row(r, cam.x, cam.y, cam.z); todo--; }
      }
      if (roads && !lite) roadStep(cam);
      started = true; mesh.visible = built >= NR;
      const lk = 0.28 + 0.72 * clamp(daylight, 0, 1), alt = ss(90, 420, cam.y);
      const haze = (D) => {                                              // part de brume à la distance D
        const low = Math.max(0, 0.36 - 0.35 * Math.exp(-(D - 420) / 1900)), high = 0.82 - 0.4 * (D / ROWS[NR - 1]);
        const ground = 1 - (low + (high - low) * alt), air = edge + ((1 - high) - edge) * ss(loaded, loaded * 4, D);   // en vol : du bord du terrain (comme lui) vers le lointain
        return 1 - (1 - (ground + (air - ground) * up)) * visibility;
      };
      // rien n'a bougé ni changé de lumière : on ne recolore pas et on ne renvoie rien à la carte graphique
      const now = `${fog.r * 255 | 0},${fog.g * 255 | 0},${fog.b * 255 | 0},${lk * 100 | 0},${alt * 50 | 0},${visibility * 50 | 0},${snowCover * 40 | 0},${up * 40 | 0},${edge * 40 | 0}`;
      if (!dirty && now === sig) return;
      if (dirty) geo.attributes.position.needsUpdate = true;
      dirty = false; sig = now;
      for (let r = 0; r < NR; r++) {
        const f = haze(ROWS[r]);
        for (let i = 0; i <= AZ; i++) tint((r * (AZ + 1) + i) * 3, f);
      }
      if (roads) for (let v = NT; v < NV; v++) {                          // routes : même fondu, selon leur distance (rayon horizontal avant mise à l'échelle)
        const o = v * 3, s = Math.hypot(pos[o], pos[o + 2]); if (!s) continue;
        const rf = NR - 1 - (1 - s - 0.0015) / STEP, k = clamp(Math.floor(rf), 0, NR - 2), D = ROWS[k] + (ROWS[k + 1] - ROWS[k]) * clamp(rf - k, -1, 1);
        tint(o, haze(D));
      }
      function tint(o, f) {
        let r = base[o], g = base[o + 1], b = base[o + 2];
        if (snowCover > 0 && b < g * 1.2) { const k = snowCover * (g < 0.22 ? 0.25 : 0.75); r += (0.85 - r) * k; g += (0.88 - g) * k; b += (0.94 - b) * k; }   // neige au sol (pas l'eau ; routes en traces)
        r *= lk; g *= lk; b *= lk;
        col[o] = toOut(r + (fog.r - r) * f); col[o + 1] = toOut(g + (fog.g - g) * f); col[o + 2] = toOut(b + (fog.b - b) * f);
      }
      geo.attributes.color.needsUpdate = true;
    },
    /** Force un recalcul complet (téléportation, nouveau monde). */
    reset() { for (const a of anchor) { a.x = 1e9; a.z = 1e9; } for (const a of slots) a.i = null; pos.fill(0, NT * 3); started = false; built = 0; dirty = true; mesh.visible = false; },
    setVisible(v) { want = !!v && usable; if (!want) mesh.visible = false; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
