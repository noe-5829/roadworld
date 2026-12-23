// Déformation continue des modèles sans squelette (dinosaures) : la queue ondule, la tête s'arme puis mord. Chaque sommet a un poids (tête, queue) qui
// varie progressivement avec sa position : deux sommets au même endroit bougent de la même façon, donc aucune fente. Les pieds (entre les deux zones) ne bougent jamais.
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a || 1e-6))); return t * t * (3 - 2 * t); };

/** Poids calculés une fois par espèce (géométrie au repos, mètres, pieds à y = 0, avant = −Z). */
export function makeFlex(pos) {
  let y1 = 0, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < pos.length; i += 3) { y1 = Math.max(y1, pos[i + 1]); z0 = Math.min(z0, pos[i + 2]); z1 = Math.max(z1, pos[i + 2]); }
  let f0 = 1e9, f1 = -1e9;                                                  // étendue des pieds (bas de 8 % de la hauteur)
  for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] < y1 * 0.08) { f0 = Math.min(f0, pos[i + 2]); f1 = Math.max(f1, pos[i + 2]); }
  if (f0 > f1) { f0 = f1 = (z0 + z1) / 2; }
  const L = z1 - z0, zn = f0 - L * 0.01, zh = f1 + L * 0.02, n = pos.length / 3, wh = new Float32Array(n), wt = new Float32Array(n);
  let ys = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    wh[i] = z < zn ? smooth(zn, z0 + (zn - z0) * 0.05, z) : 0;
    wt[i] = z > zh ? smooth(zh, z1, z) : 0;
    if (Math.abs(z - zn) < L * 0.06) { ys += y; c++; }
  }
  return { wh, wt, zn, zh, py: c ? ys / c : y1 * 0.5, headLen: zn - z0, tailLen: z1 - zh };
}

/** Écrit dans pos/nor la pose : pitch (rad, >0 lève la tête), reach (m, avance la tête), yaw (rad, queue). `base`/`baseN` : pose au repos. */
export function applyFlex(flex, base, baseN, pos, nor, pitch, reach, yaw) {
  const { wh, wt, zn, zh, py } = flex;
  for (let i = 0, j = 0; i < wh.length; i++, j += 3) {
    let x = base[j], y = base[j + 1], z = base[j + 2], nx = baseN[j], ny = baseN[j + 1], nz = baseN[j + 2];
    const h = wh[i], t = wt[i];
    if (h > 0) {
      const a = pitch * h, s = Math.sin(a), c = Math.cos(a), dy = y - py, dz = z - zn;
      y = py + dy * c - dz * s; z = zn + dz * c + dy * s - reach * h;
      const oy = ny; ny = oy * c - nz * s; nz = oy * s + nz * c;
    } else if (t > 0) {
      const a = yaw * t, s = Math.sin(a), c = Math.cos(a), dz = z - zh, ox = x;
      x = ox * c + dz * s; z = zh - ox * s + dz * c;
      const nox = nx; nx = nox * c + nz * s; nz = -nox * s + nz * c;
    }
    pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; nor[j] = nx; nor[j + 1] = ny; nor[j + 2] = nz;
  }
}

/** Attaque : montée (tête levée) pendant `windup`, coup sec vers le bas (0,18 s), retour (0,45 s). Renvoie { pitch, reach01 }. */
export function strikePose(t, windup) {
  if (t < windup) return { pitch: 0.28 * smooth(0, windup, t), reach: 0 };
  if (t < windup + 0.18) { const k = smooth(0, 0.18, t - windup); return { pitch: 0.28 - 0.62 * k, reach: k }; }
  if (t < windup + 0.63) { const k = 1 - smooth(0, 0.45, t - windup - 0.18); return { pitch: -0.34 * k, reach: k }; }
  return null;
}
