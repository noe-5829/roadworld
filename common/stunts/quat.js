// Petites fonctions de quaternions {x, y, z, w}, sans THREE : le module de cascades reste utilisable sous Node et sans dépendance.
// Repère du véhicule (contrat) : X = droite, Y = haut, avant = −Z.
//   rotation autour de +X > 0 : le nez monte (saut en arrière) · autour de +Y > 0 : tourne à gauche · autour de +Z > 0 : roule à gauche.

export const identity = () => ({ x: 0, y: 0, z: 0, w: 1 });

export function copy(a, out) { out.x = a.x; out.y = a.y; out.z = a.z; out.w = a.w; return out; }

/** Angles d'Euler dans l'ordre 'XYZ' (celui de `group.rotation` dans three r128) → quaternion. */
export function fromEulerXYZ(ex, ey, ez, out) {
  const c1 = Math.cos(ex / 2), c2 = Math.cos(ey / 2), c3 = Math.cos(ez / 2);
  const s1 = Math.sin(ex / 2), s2 = Math.sin(ey / 2), s3 = Math.sin(ez / 2);
  out.x = s1 * c2 * c3 + c1 * s2 * s3;
  out.y = c1 * s2 * c3 - s1 * c2 * s3;
  out.z = c1 * c2 * s3 + s1 * s2 * c3;
  out.w = c1 * c2 * c3 - s1 * s2 * s3;
  return out;
}

/** Vecteur de rotation (axe × angle, en radians, repère local) → quaternion. */
export function fromRotVec(vx, vy, vz, out) {
  const a = Math.hypot(vx, vy, vz);
  if (a < 1e-12) { out.x = out.y = out.z = 0; out.w = 1; return out; }
  const k = Math.sin(a / 2) / a;
  out.x = vx * k; out.y = vy * k; out.z = vz * k; out.w = Math.cos(a / 2);
  return out;
}

/** a × b (b appliqué d'abord dans le repère de a : rotation « locale » ajoutée à a). `out` peut être a ou b. */
export function mul(a, b, out) {
  const x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y;
  const y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x;
  const z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w;
  const w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z;
  out.x = x; out.y = y; out.z = z; out.w = w;
  return out;
}

/** conj(a) × b : la rotation, dans le repère du véhicule, qui mène de l'orientation a à l'orientation b. */
export function delta(a, b, out) {
  const x = a.w * b.x - a.x * b.w - a.y * b.z + a.z * b.y;
  const y = a.w * b.y + a.x * b.z - a.y * b.w - a.z * b.x;
  const z = a.w * b.z - a.x * b.y + a.y * b.x - a.z * b.w;
  const w = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
  out.x = x; out.y = y; out.z = z; out.w = w;
  return out;
}

/** Quaternion → vecteur de rotation (plus court chemin, radians) écrit dans out {x, y, z}. */
export function toRotVec(q, out) {
  const s = q.w < 0 ? -1 : 1;
  const x = q.x * s, y = q.y * s, z = q.z * s, w = q.w * s;
  const n = Math.hypot(x, y, z);
  if (n < 1e-12) { out.x = out.y = out.z = 0; return out; }
  const k = 2 * Math.atan2(n, w) / n;
  out.x = x * k; out.y = y * k; out.z = z * k;
  return out;
}

/** Composantes verticales des axes du véhicule dans le monde : upY (1 = bien droit, −1 = sur le toit), rightY, fwdY (nez vers le haut > 0). */
export function axes(q, out) {
  out.upY = 1 - 2 * (q.x * q.x + q.z * q.z);
  out.rightY = 2 * (q.x * q.y + q.w * q.z);
  out.fwdY = 2 * (q.w * q.x - q.y * q.z);
  return out;
}

export function normalize(q) {
  const n = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  q.x /= n; q.y /= n; q.z /= n; q.w /= n;
  return q;
}

/** Ramène q vers l'identité d'une fraction t (0..1), par le plus court chemin (visuel seulement). */
export function easeToIdentity(q, t) {
  if (q.w < 0) { q.x = -q.x; q.y = -q.y; q.z = -q.z; q.w = -q.w; }
  q.x *= 1 - t; q.y *= 1 - t; q.z *= 1 - t; q.w = q.w * (1 - t) + t;
  return normalize(q);
}
