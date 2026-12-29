// Petits sites isolés : ruines, cabane, campement, tour de guet. Au plus un par cellule, rarement.
import { heightAt } from './terrain.js';
import { footing, groundAt } from './houses.js';
import { SEA, biomeAt } from './shape.js';
import { MeshBuilder, box, cyl, gable, lin, shade } from './builder.js';
import { nearestRoad, settlementNear, roadAllowed } from './roads.js';
import { hash2, rng } from './noise.js';
import { landmarkAt } from './landmarks.js';
import { viewpointNear } from './viewpoints.js';

const STONE = lin(0xb4ae9f), WOOD = lin(0x8b6a45), DARK = lin(0x5b4636);

export function makeSites(env) {
  const { b, x0, z0, cell } = env;
  const cx = Math.round(x0 / cell), cz = Math.round(z0 / cell);
  const k = hash2(cx, cz, 4001);
  if (k > 0.11) return;
  const px = x0 + 28 + hash2(cx, cz, 4002) * (cell - 56), pz = z0 + 28 + hash2(cx, cz, 4003) * (cell - 56);
  const y = heightAt(px, pz);
  if (y < SEA + 1.5 || biomeAt(px, pz, y) === 'snow') return;
  if (Math.abs(heightAt(px + 7, pz) - y) > 1.3 || Math.abs(heightAt(px, pz + 7) - y) > 1.3 || Math.abs(heightAt(px - 7, pz) - y) > 1.3) return;
  const r = nearestRoad(px, pz);
  if ((r.d < r.half + 14 && roadAllowed(px, pz) > 0.2) || settlementNear(px, pz) || settlementNear(px + 30, pz) || settlementNear(px - 30, pz)) return;
  if (landmarkAt(px, pz, 12) || viewpointNear(px, pz, 35)) return;
  const R = rng(cx * 7919 + cz * 104729), lx = px - x0, lz = pz - z0, y0 = y - 0.1;
  const kind = Math.floor(hash2(cx, cz, 4004) * 4);
  env.excl.push(px, pz, 14);
  const low = (x, z) => groundAt(env, x, z) - 0.1;                   // chaque élément posé sur son propre bout de sol : rien ne flotte dans les pentes
  if (kind === 0) {                                                  // ruines : colonnes + pans de mur
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.2832, rr = 6 + R() * 1.5, hh = 1.5 + R() * 4;
      cyl(b, lx + Math.cos(a) * rr, low(px + Math.cos(a) * rr, pz + Math.sin(a) * rr), lz + Math.sin(a) * rr, 0.65, 0.55, hh, 8, STONE);
      env.circles.push(px + Math.cos(a) * rr, pz + Math.sin(a) * rr, 0.7, y + hh);
    }
    box(b, lx - 3, Math.min(low(px - 6, pz - 7.5), low(px, pz - 7.5)), lz - 7.5, 6, 2.2, 0.8, shade(STONE, 0.9)); env.boxes.push(px - 3, pz - 7.5, 3, 0.4, y + 2.2);
    box(b, lx + 2, Math.min(low(px, pz + 7.4), low(px + 4, pz + 7.4)), lz + 7.4, 4, 1.2, 0.8, shade(STONE, 0.85)); env.boxes.push(px + 2, pz + 7.4, 2, 0.4, y + 1.2);
  } else if (kind === 1) {                                           // cabane, sur un soubassement si le sol penche
    const y0 = footing(env, px, pz, 3.3, 2.8);
    box(b, lx, y0, lz, 6, 2.8, 5, WOOD); gable(b, lx, y0 + 2.8, lz, 6, 5, 1.8, DARK, 0, 0.5);
    box(b, lx + 1, y0, lz + 2.52, 1, 2, 0.1, lin(0x3b2b1f)); box(b, lx - 1.6, y0, lz + 2.52, 1.2, 1.1, 0.1, lin(0x9cc4d6));
    box(b, lx + 2.2, y0 + 2.5, lz - 1.2, 0.7, 2.2, 0.7, lin(0x7d6a5c));
    for (let i = 0; i < 3; i++) box(b, lx - 4.2, y0 + i * 0.4, lz + 0.6, 0.5, 0.4, 2.2, lin(0x6b4a2f));
    env.boxes.push(px, pz, 3, 2.5, y + 4.6);
  } else if (kind === 2) {                                           // campement
    for (const s of [-1, 1]) {
      const tx = lx + s * 4, tz = lz + (s > 0 ? 1.5 : -1), col = s > 0 ? lin(0xc9692f) : lin(0x4e7fb5);
      gable(b, tx, low(px + s * 4, pz + (s > 0 ? 1.5 : -1)), tz, 3.4, 2.6, 2.1, col, s > 0 ? 0 : Math.PI / 2, 0); env.circles.push(px + s * 4, pz + (s > 0 ? 1.5 : -1), 1.7, y + 2.1);
    }
    const y0 = low(px, pz);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; cyl(b, lx + Math.cos(a) * 0.9, y0, lz + Math.sin(a) * 0.9, 0.22, 0.2, 0.3, 5, lin(0x8a8a88)); }
    cyl(b, lx, y0, lz, 0.5, 0.1, 0.9, 5, lin(0xf0883a)); cyl(b, lx, y0, lz, 0.4, 0.4, 0.15, 5, lin(0x2a2220));
    for (const a of [0.8, 3.6]) cyl(b, lx + Math.cos(a) * 2.4, y0 + 0.3, lz + Math.sin(a) * 2.4, 0.25, 0.25, 1.2, 6, lin(0x6b4a2f), a);
    env.circles.push(px, pz, 1.1, y + 0.9);
  } else {                                                           // tour de guet en bois
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = low(px + sx * 1.7, pz + sz * 1.7); box(b, lx + sx * 1.7, g, lz + sz * 1.7, 0.4, y0 + 9 - g, 0.4, WOOD); env.circles.push(px + sx * 1.7, pz + sz * 1.7, 0.45, y + 9); }
    box(b, lx, y0 + 9, lz, 4.4, 0.4, 4.4, shade(WOOD, 0.9)); gable(b, lx, y0 + 12, lz, 4.8, 4.8, 1.6, DARK, 0, 0.3);
    for (const sx of [-1, 1]) box(b, lx + sx * 1.9, y0 + 12 - 3, lz, 0.2, 3, 0.2, WOOD);
    for (let i = 0; i < 9; i++) box(b, lx, y0 + i + 0.2, lz + 2.1, 1, 0.12, 0.1, DARK);
  }
}
