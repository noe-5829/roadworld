// Éléments de bâtiments : façades à fenêtres (géométrie à part, allumée la nuit), toits, maisons.
import { box, gable, cyl, lin, shade, mix } from '../world/builder.js';

export const WALLS = [0xc9c3b6, 0xe3d8b9, 0xefece4, 0xa8573e, 0xb7a58a, 0x9aa5ad, 0xd8cdb0, 0x8f6b52].map(lin);
export const GLASS = [0x6e8ea8, 0x5f8296, 0x7d9bb0, 0x6b8f8a].map(lin);
export const ROOFS = [0xb5523b, 0x7a4b34, 0x55606b, 0x8c3f33, 0x6a5a48].map(lin);
const WIN_LIT = [1, 0.84, 0.52], WIN_OFF = [0.16, 0.2, 0.3];

/** Fenêtres sur les quatre faces d'une boîte alignée aux axes (centre cx,cz ; dimensions w×d ; de y0 à y0+h). */
export function windows(win, cx, cz, w, d, y0, h, r, step = 3.4, density = 0.4) {
  const rows0 = Math.max(1, Math.floor((h - 3) / step));
  let k = 1; const cols0 = Math.floor(Math.max(w, d) / step);
  while (rows0 * cols0 * 4 / (k * k) > 380) k++;                  // plafond de fenêtres par bâtiment
  const sx = step * k, sy = step * k;
  const face = (ox, oz, ax, az, nx, nz, len) => {                  // ax,az = direction le long de la face ; n = normale sortante
    const n = Math.max(1, Math.floor(len / sx));
    for (let c = 0; c < n; c++) {
      const u = (c + 0.5 - n / 2) * sx;
      for (let y = y0 + 2.4; y + 2.1 < y0 + h; y += sy) {
        const lit = r() < density, col = lit ? WIN_LIT : WIN_OFF, hw = 0.85 * (1 + (k - 1) * 0.3);
        const px = ox + ax * u + nx * 0.07, pz = oz + az * u + nz * 0.07;
        const a = [px - ax * hw, y, pz - az * hw], b = [px + ax * hw, y, pz + az * hw], c = [px + ax * hw, y + 1.9, pz + az * hw], e = [px - ax * hw, y + 1.9, pz - az * hw];
        win.quad(a, b, c, e, col);                                   // le sens a→b→c→e donne la normale sortante pour les 4 faces
      }
    }
  };
  face(cx, cz + d / 2, 1, 0, 0, 1, w); face(cx, cz - d / 2, -1, 0, 0, -1, w);
  face(cx + w / 2, cz, 0, -1, 1, 0, d); face(cx - w / 2, cz, 0, 1, -1, 0, d);
}

/** Tour : socle, fût vitré ou en pierre, couronnement, antenne. Renvoie la hauteur totale. */
export function tower(b, win, x, y, z, w, d, h, r) {
  const glass = r() < 0.6, wall = glass ? GLASS[Math.floor(r() * GLASS.length)] : WALLS[Math.floor(r() * 5)];
  box(b, x, y, z, w + 5, 5, d + 5, shade(wall, 1.15));
  box(b, x, y + 5, z, w, h - 5, d, wall, 0, shade(wall, 0.7));
  box(b, x, y + h, z, w * 0.55, 3.5, d * 0.55, shade(wall, 0.8));
  if (h > 60) cyl(b, x, y + h + 3.5, z, 0.25, 0.1, 12, 4, lin(0xb0b4b8));
  windows(win, x, z, w, d, y + 5, h - 5, r, 3.6, 0.28);
  return h;
}

/** Immeuble de hauteur moyenne (flat roof + parapet). */
export function block(b, win, x, y, z, w, d, h, r) {
  const wall = WALLS[Math.floor(r() * WALLS.length)];
  box(b, x, y, z, w, h, d, wall, 0, shade(wall, 0.72));
  box(b, x, y + h, z, w + 0.5, 0.6, d + 0.5, shade(wall, 0.85));
  if (r() < 0.6) box(b, x + (r() - 0.5) * w * 0.4, y + h + 0.6, z + (r() - 0.5) * d * 0.4, 3.5, 2.2, 3, lin(0x8e9298));
  windows(win, x, z, w, d, y, h, r, 3.3, 0.35);
  return h;
}

/** Maison à toit à deux pentes (le faîtage suit l'axe x local ; yaw = 0 ou π/2). Renvoie la hauteur du toit. */
export function house(b, win, x, y, z, w, d, h, yaw, r) {
  const wall = WALLS[Math.floor(r() * 5)], roof = ROOFS[Math.floor(r() * ROOFS.length)];
  box(b, x, y, z, w, h, d, wall, yaw);
  gable(b, x, y + h, z, w, d, Math.min(w, d) * 0.45 + 0.4, roof, yaw);
  box(b, x + Math.cos(yaw) * w * 0.28, y + h + 0.8, z - Math.sin(yaw) * w * 0.28, 0.9, 2.2, 0.9, lin(0x8a6b58));   // cheminée
  const turned = Math.abs(Math.sin(yaw)) > 0.5;                  // yaw = π/2 : la largeur locale w court selon z
  windows(win, x, z, turned ? d : w, turned ? w : d, y + 0.2, h - 0.2, r, 3.4, 0.45);
  return h + Math.min(w, d) * 0.45 + 0.4;
}
