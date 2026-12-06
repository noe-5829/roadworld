import { blob, box, cyl, gable, lin, mix, shade } from '../../../common/world/index.js';
// Monuments des easter eggs (low-poly, couleurs de sommets). Chaque fonction reçoit p :
//   p.b (constructeur) · p.lx, p.lz (position locale à la cellule) · p.y (sol) · p.yaw · p.T (modèles d'arbres) · p.R (aléatoire)
//   p.circle(dx, dz, r, haut) · p.rect(dx, dz, demi-largeur, demi-profondeur, haut) : obstacles solides (coordonnées relatives au centre)
//   p.ramp(len, wid, hauteur) : rampe d'accès vers (0, 0) depuis le sud.

const GOLD = lin(0xe8b923), STONE = lin(0x9b9a95), SAND = lin(0xd9c9a0), WHITE = lin(0xf1efe8), RED = lin(0xd2392b), BLUE = lin(0x3a86c8), WOOD = lin(0x7a5a3a), DARK = lin(0x2a2a2e);
const ring = (b, cx, cy, cz, R, t, col, n = 8, yaw = 0, from = 0, to = 6.2832) => {          // anneau vertical (plan x–y local), n boîtes
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * (i + 0.5)) / n, len = t;
    const px = Math.cos(a) * R, py = Math.sin(a) * R;                                  // perles carrées le long du cercle (low-poly)
    box(b, cx + px * Math.cos(yaw) - t / 2, cy + py - t / 2, cz - px * Math.sin(yaw) - t / 2, t * 1.3, t, t * 1.3, col, 0);
  }
};

export const props = {
  duck(p) {
    const { b, lx, lz, y } = p;
    cyl(b, lx, y, lz, 4.4, 4, 0.9, 10, STONE);
    blob(b, lx, y + 3.6, lz, 3.4, 2.7, 4.0, GOLD, 1, 0.08); blob(b, lx, y + 3.3, lz - 3.4, 1.6, 1.5, 1.6, shade(GOLD, 0.95), 2, 0.08);
    blob(b, lx, y + 6.4, lz + 2.4, 1.9, 1.9, 1.9, GOLD, 3, 0.06);
    box(b, lx - 0.7, y + 5.7, lz + 3.6, 1.4, 0.45, 1.5, lin(0xe8741c));
    box(b, lx - 1.15, y + 6.8, lz + 3.9, 0.3, 0.3, 0.3, DARK); box(b, lx + 0.85, y + 6.8, lz + 3.9, 0.3, 0.3, 0.3, DARK);
    p.circle(0, 0, 3.6, y + 7.5);
  },
  ufo(p) {
    const { b, lx, lz, y } = p;
    for (let i = 0; i < 3; i++) { const a = i * 2.094; cyl(b, lx + Math.cos(a) * 3, y, lz + Math.sin(a) * 3, 0.25, 0.2, 1.4, 4, lin(0x6b7078)); }
    cyl(b, lx, y + 1.2, lz, 6.4, 3.4, 1.0, 12, lin(0xb4b9c2)); cyl(b, lx, y + 2.2, lz, 3.4, 2.0, 0.7, 12, lin(0x8d939c));
    blob(b, lx, y + 2.7, lz, 2.2, 1.7, 2.2, lin(0x9fe0f0), 4, 0.04);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832; box(b, lx + Math.cos(a) * 6, y + 1.5, lz + Math.sin(a) * 6, 0.45, 0.45, 0.45, [lin(0xf2d34a), lin(0xe0463c), lin(0x4a9de0)][i % 3]); }
    p.circle(0, 0, 6.4, y + 3.2);
  },
  henge(p) {
    const { b, lx, lz, y, R } = p;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.2832, x = Math.cos(a) * 8, z = Math.sin(a) * 8, h = 4 + R() * 1.2;
      box(b, lx + x, y - 0.3, lz + z, 1.5, h, 1.1, shade(STONE, 0.9 + R() * 0.2), -a);
      p.circle(x, z, 0.95, y + h);
    }
    for (const i of [0, 3, 6]) {
      const a0 = (i / 9) * 6.2832, a1 = ((i + 1) / 9) * 6.2832, am = (a0 + a1) / 2;
      box(b, lx + Math.cos(am) * 7.9, y + 4, lz + Math.sin(am) * 7.9, 5.6, 0.8, 1.3, shade(STONE, 1.05), -am - 1.5708);
    }
  },
  obelisk(p) {
    const { b, lx, lz, y } = p;
    box(b, lx, y - 0.3, lz, 4, 1.2, 4, shade(SAND, 0.9)); cyl(b, lx, y + 0.9, lz, 1.5, 0.9, 12, 4, SAND, Math.PI / 4); cyl(b, lx, y + 12.9, lz, 0.9, 0, 2, 4, GOLD, Math.PI / 4);
    p.circle(0, 0, 1.9, y + 14);
  },
  pyramid(p) {
    const { b, lx, lz, y } = p;
    for (let i = 0; i < 3; i++) { const w = 24 - i * 7.5; box(b, lx, y - 0.4 + i * 6, lz, w, 6.2, w, shade(SAND, 1 - i * 0.05), 0, shade(SAND, 0.8)); p.rect(0, 0, w / 2, w / 2, y + (i + 1) * 6 - 0.2); }
    cyl(b, lx, y + 17.8, lz, 3.2, 0, 3.4, 4, GOLD, Math.PI / 4);
  },
  lonetree(p) {
    const { b, lx, lz, y } = p;
    cyl(b, lx, y - 0.2, lz, 1.0, 0.6, 7.5, 6, lin(0x6b4a2f));
    blob(b, lx, y + 10, lz, 6, 4.6, 6, lin(0xf0c33a), 5); blob(b, lx + 3, y + 8, lz + 1, 3.6, 3, 3.6, lin(0xe5b52c), 6);
    p.circle(0, 0, 1.1, y + 12);
  },
  sofa(p) {
    const { b, lx, lz, y } = p, red = lin(0xb3392e);
    box(b, lx, y, lz, 8, 0.08, 6, lin(0x3f8f8a));
    box(b, lx, y + 0.1, lz, 3.8, 0.9, 1.5, red); box(b, lx, y + 0.5, lz - 0.75, 3.8, 1.3, 0.4, shade(red, 0.9));
    box(b, lx - 1.95, y + 0.1, lz, 0.3, 1.2, 1.5, shade(red, 0.85)); box(b, lx + 1.95, y + 0.1, lz, 0.3, 1.2, 1.5, shade(red, 0.85));
    cyl(b, lx + 3.2, y + 0.1, lz - 1.5, 0.08, 0.08, 2.4, 4, DARK); cyl(b, lx + 3.2, y + 2.4, lz - 1.5, 0.5, 0.35, 0.6, 6, lin(0xf3e6b0));
    box(b, lx, y + 0.1, lz + 2.2, 1.6, 0.45, 0.9, WOOD);
    p.rect(0, 0, 2.2, 1, y + 1.8);
  },
  mushroom(p) {
    const { b, lx, lz, y, R } = p;
    cyl(b, lx, y - 0.2, lz, 1.4, 1.0, 5.4, 7, lin(0xf0e8d0));
    blob(b, lx, y + 5.6, lz, 5, 2.8, 5, RED, 7, 0.07);
    for (let i = 0; i < 7; i++) { const a = R() * 6.2832, d = 1 + R() * 2.8; blob(b, lx + Math.cos(a) * d, y + 7.4 - d * 0.28, lz + Math.sin(a) * d, 0.7, 0.35, 0.7, WHITE, i, 0.05); }
    p.circle(0, 0, 1.5, y + 6);
  },
  snowman(p) {
    const { b, lx, lz, y } = p, W = lin(0xf4f7fa);
    blob(b, lx, y + 1.5, lz, 1.8, 1.6, 1.8, W, 8, 0.05); blob(b, lx, y + 3.7, lz, 1.35, 1.25, 1.35, W, 9, 0.05); blob(b, lx, y + 5.5, lz, 1.0, 1.0, 1.0, W, 10, 0.05);
    box(b, lx - 0.15, y + 5.45, lz + 0.9, 0.3, 0.3, 1.2, lin(0xe8741c)); box(b, lx - 0.6, y + 5.9, lz + 0.8, 0.2, 0.2, 0.2, DARK); box(b, lx + 0.4, y + 5.9, lz + 0.8, 0.2, 0.2, 0.2, DARK);
    cyl(b, lx, y + 6.3, lz, 0.9, 0.9, 0.12, 8, DARK); cyl(b, lx, y + 6.4, lz, 0.55, 0.55, 0.8, 8, DARK);
    box(b, lx - 2.6, y + 3.9, lz, 1.8, 0.12, 0.12, WOOD, 0.4); box(b, lx + 1.0, y + 3.9, lz, 1.8, 0.12, 0.12, WOOD, -0.4);
    p.circle(0, 0, 1.9, y + 7);
  },
  arch(p) {
    const { b, lx, lz, y } = p, g = lin(0x86827b);
    blob(b, lx - 4, y + 3.5, lz, 2.6, 4.6, 2.8, g, 11, 0.12); blob(b, lx + 4, y + 3.5, lz, 2.6, 4.6, 2.8, shade(g, 1.06), 12, 0.12);
    blob(b, lx, y + 8, lz, 6.4, 1.9, 2.6, shade(g, 0.95), 13, 0.1);
    box(b, lx - 0.5, y, lz, 1, 0.7, 0.8, GOLD); box(b, lx - 0.5, y + 0.7, lz, 1, 0.12, 0.8, shade(GOLD, 1.1));
    p.circle(-4, 0, 2.8, y + 8); p.circle(4, 0, 2.8, y + 8);
  },
  islet(p) {
    const { b, lx, lz, y } = p, bed = p.ground;
    const top = y + 0.7;
    cyl(b, lx, bed - 0.5, lz, 8, 4.8, top - bed + 0.5, 9, lin(0xe5d9a4));
    b.add(p.T.palm[0], lx - 0.5, top - 0.1, lz, 0.6, 1.2);
    box(b, lx + 1.8, top, lz + 1.2, 1, 0.7, 0.7, WOOD); box(b, lx + 1.8, top + 0.7, lz + 1.2, 1.02, 0.15, 0.72, GOLD);
    p.circle(0, 0, 5, top + 1);
  },
  waterfall(p) {
    const { b, lx, lz, y } = p, g = lin(0x80797a);
    box(b, lx, y - 0.5, lz, 9, 13, 4.5, g, 0, shade(g, 1.1)); blob(b, lx, y + 12.8, lz, 5.2, 1.6, 2.8, shade(g, 1.05), 14, 0.1);
    box(b, lx - 1.2, y + 0.4, lz + 2.3, 2.4, 12.4, 0.25, lin(0x8fd3f0));
    cyl(b, lx, y - 0.05, lz + 5.2, 5, 5, 0.12, 10, lin(0x5db6e0));
    p.rect(0, 0, 4.6, 2.3, y + 13);
  },
  rooftop(p) { roof(p, 9); },
  rooftop2(p) { roof(p, 14); },
  billboard(p) {
    const { b, lx, lz, y } = p, yaw = p.yaw;
    const L = (u, v, h) => [lx + u * Math.cos(yaw) + v * Math.sin(yaw), y + h, lz - u * Math.sin(yaw) + v * Math.cos(yaw)];
    for (const s of [-1, 1]) { const q = L(s * 6, 0, 0); box(b, q[0] - 0.3, y - 0.2, q[2] - 0.3, 0.6, 8, 0.6, lin(0x55575c)); p.circle(s * 6 * Math.cos(yaw), -s * 6 * Math.sin(yaw), 0.5, y + 8); }
    const c = L(0, 0, 4.2); box(b, c[0], c[1], c[2], 15, 6.4, 0.5, lin(0x1d3557), yaw, lin(0x14243b));
    for (const s of [-1, 1]) ring(b, ...L(s * 2.4, 0.33, 7.2).slice(0, 1), L(0, 0, 7.2)[1], L(s * 2.4, 0.33, 7.2)[2], 1.9, 0.5, WHITE, 8, yaw);
    box(b, ...[L(0, 0.2, 5.2)[0], L(0, 0.2, 5.2)[1], L(0, 0.2, 5.2)[2]], 11, 0.35, 0.2, lin(0xe8741c), yaw);
  },
  leviathan(p) {
    const { b, lx, lz, y } = p, g = lin(0x3f8f6a);
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 4.2, h = Math.abs(Math.sin(i * 0.9 + 0.4)) * 3.2, r = 2.3 - i * 0.12;
      blob(b, lx + x, y + h - 0.6, lz + Math.sin(i * 0.7) * 2, r * 1.2, r, r, i === 0 ? shade(g, 1.1) : shade(g, 0.9 + (i % 2) * 0.15), 20 + i, 0.1);
      if (i > 0 && i < 7) box(b, lx + x - 0.15, y + h + r - 0.4, lz + Math.sin(i * 0.7) * 2, 0.3, 1.1, 1.4, lin(0xc9d96a));
      if (h + r > 1) p.circle(x, Math.sin(i * 0.7) * 2, r * 0.9, y + h + r);
    }
    box(b, lx - 14.3, y + 2.2, lz - 0.8, 0.4, 0.4, 0.4, lin(0xf2d34a)); box(b, lx - 14.3, y + 2.2, lz + 0.8, 0.4, 0.4, 0.4, lin(0xf2d34a));
  },
  engine(p) {
    const { b, lx, lz, y } = p, ST = shade(STONE, 0.8);
    box(b, lx, y - 0.2, lz, 6, 1.2, 4, ST); box(b, lx, y + 1, lz, 4.4, 1.8, 2.6, GOLD, 0, shade(GOLD, 1.1));
    for (let i = 0; i < 4; i++) cyl(b, lx - 1.65 + i * 1.1, y + 2.8, lz, 0.38, 0.32, 1.1, 6, shade(GOLD, 1.12));
    cyl(b, lx + 2.6, y + 1.6, lz, 0.9, 0.9, 0.35, 8, lin(0x55575c));
    p.rect(0, 0, 3, 2, y + 4);
  },
  statue(p) {
    const { b, lx, lz, y } = p;
    box(b, lx, y - 0.2, lz, 3.4, 1.4, 3.4, shade(STONE, 0.85)); box(b, lx - 0.7, y + 1.2, lz - 0.4, 1.4, 2.6, 0.9, STONE);
    blob(b, lx, y + 4.4, lz - 0.4, 0.8, 0.85, 0.8, shade(STONE, 1.1), 30, 0.05);
    box(b, lx - 1.3, y + 3.0, lz + 0.2, 0.4, 0.4, 1.2, STONE); box(b, lx + 0.9, y + 3.0, lz + 0.2, 0.4, 0.4, 1.2, STONE);
    ring(b, lx, y + 3.2, lz + 1.2, 0.8, 0.18, lin(0x5b5f66), 8, 0);
    p.circle(0, 0, 1.9, y + 5);
  },
  teapot(p) {
    const { b, lx, lz, y } = p, c = lin(0x4a82c4);
    blob(b, lx, y + 2.6, lz, 3.6, 2.8, 3.6, c, 31, 0.05); blob(b, lx, y + 5.3, lz, 1.5, 0.8, 1.5, shade(c, 1.15), 32, 0.04);
    cyl(b, lx + 3.2, y + 2.4, lz, 0.9, 0.35, 2.4, 6, c); box(b, lx - 4.5, y + 2, lz - 0.2, 0.5, 2.6, 0.5, shade(c, 0.9));
    box(b, lx - 4.1, y + 4.2, lz - 0.2, 1, 0.5, 0.5, shade(c, 0.9)); box(b, lx - 4.1, y + 1.6, lz - 0.2, 1, 0.5, 0.5, shade(c, 0.9));
    for (let i = 0; i < 6; i++) box(b, lx + Math.cos(i) * 3.5, y + 2.2 + Math.sin(i * 2) * 1, lz + Math.sin(i) * 3.5, 0.5, 0.5, 0.5, WHITE);
    p.circle(0, 0, 3.8, y + 5.5);
  },
  fountain(p) {
    const { b, lx, lz, y } = p;
    cyl(b, lx, y - 0.2, lz, 4.4, 4.2, 1.0, 12, STONE); cyl(b, lx, y + 0.78, lz, 3.8, 3.8, 0.1, 12, lin(0x5db6e0));
    cyl(b, lx, y + 0.8, lz, 0.6, 0.45, 2.4, 7, shade(STONE, 1.05)); cyl(b, lx, y + 3.0, lz, 1.7, 0.7, 0.5, 8, shade(STONE, 1.05));
    box(b, lx + 1.6, y + 0.9, lz + 1.2, 0.5, 0.06, 0.5, GOLD);
    p.circle(0, 0, 4.4, y + 1);
  },
  lighthouse(p) {
    const { b, lx, lz, y } = p;
    for (let i = 0; i < 5; i++) cyl(b, lx, y - 0.2 + i * 3, lz, 3.4 - i * 0.3, 3.1 - i * 0.3, 3.05, 10, i & 1 ? WHITE : RED);
    box(b, lx - 2.2, y + 14.8, lz - 2.2, 4.4, 0.4, 4.4, DARK); blob(b, lx, y + 16.2, lz, 1.5, 1.4, 1.5, lin(0xfff0a0), 33, 0.03);
    cyl(b, lx, y + 17.6, lz, 2.2, 0, 2.4, 10, RED);
    p.circle(0, 0, 3.6, y + 20);
  },
  windmill(p) {
    const { b, lx, lz, y } = p;
    cyl(b, lx, y - 0.2, lz, 3.4, 2.2, 10, 8, lin(0xe9dfc4)); cyl(b, lx, y + 9.8, lz, 2.9, 0, 3.4, 8, lin(0x7a4b34));
    box(b, lx - 0.1, y + 8.4, lz + 2.4, 0.2, 7, 0.2, WOOD, 0.0); box(b, lx - 3.5, y + 8.3, lz + 2.4, 7, 0.2, 0.2, WOOD);
    for (const [dx, dy] of [[0, 3.2], [0, -3.2], [3.2, 0], [-3.2, 0]]) box(b, lx + dx - (dy ? 0.55 : 0), y + 8.4 + dy - (dy ? 0 : 0.2), lz + 2.5, dy ? 1.1 : 2, dy ? 2.4 : 0.4, 0.1, lin(0xf5f2e8));
    p.circle(0, 0, 3.5, y + 13);
  },
  observatory(p) {
    const { b, lx, lz, y } = p;
    cyl(b, lx, y - 0.3, lz, 5.2, 5, 4.4, 12, WHITE); blob(b, lx, y + 4.2, lz, 5.2, 4.2, 5.2, shade(WHITE, 0.95), 34, 0.02);
    box(b, lx - 0.7, y + 5, lz + 4.2, 1.4, 5, 1, lin(0x30343b));
    cyl(b, lx + 5, y + 5.6, lz, 0.3, 0.3, 2.4, 5, lin(0x44484f));
    p.circle(0, 0, 5.2, y + 8);
  },
  treehouse(p) {
    const { b, lx, lz, y } = p;
    cyl(b, lx, y - 0.3, lz, 1.7, 1.1, 10, 7, lin(0x5f4630)); blob(b, lx, y + 13, lz, 7, 4.6, 7, lin(0x1f7a34), 35); blob(b, lx + 4, y + 10.5, lz + 1, 3.6, 2.8, 3.6, lin(0x2a8e3c), 36);
    box(b, lx - 3, y + 6, lz - 3, 6, 0.4, 6, WOOD, 0, shade(WOOD, 1.1)); box(b, lx - 2, y + 6.4, lz - 2, 4, 2.4, 4, lin(0xa27a4e)); gable(b, lx, y + 8.8, lz - 0.2, 4, 4, 1.4, lin(0x6b4a2f), 0, 0.4);
    for (let i = 0; i < 8; i++) box(b, lx + 2.2, y + i * 0.8 + 0.3, lz + 0.9, 0.12, 0.1, 1.2, WOOD);
    p.circle(0, 0, 1.8, y + 12);
  },
  dino(p) {
    const { b, lx, lz, y } = p, W = lin(0xede6d3);
    for (let i = 0; i < 12; i++) { const x = (i - 6) * 1.6, h = 1.6 + Math.sin(i * 0.5) * 0.8; blob(b, lx + x, y + 1.2 + h * 0.3, lz, 0.55, 0.45, 0.55, W, 40 + i, 0.15); }
    for (let i = 1; i < 10; i += 1) for (const s of [-1, 1]) {
      ring(b, lx + (i - 6) * 1.6, y + 1.4, lz + s * 0.15, 2.4, 0.2, W, 6, 1.5708, s > 0 ? 0.1 : Math.PI - 3.04 + 0.1, s > 0 ? 1.5708 : Math.PI);
    }
    blob(b, lx + 11, y + 1.5, lz, 2.2, 1.1, 1.2, W, 60, 0.12); box(b, lx + 12.5, y + 0.4, lz - 0.5, 1.8, 0.4, 1, shade(W, 0.9));
    p.circle(0, 0, 3, y + 3); p.circle(11, 0, 1.8, y + 2.5);
  },
  totem(p) {
    const { b, lx, lz, y } = p, cols = [lin(0xc9392c), lin(0xe8b923), lin(0x2e9aa0), lin(0x2e5fa0), WHITE];
    for (let i = 0; i < 5; i++) { box(b, lx, y - 0.2 + i * 1.9, lz, 2.2, 1.9, 2.2, cols[i], i * 0.25); box(b, lx - 0.7, y + 0.9 + i * 1.9, lz + 1.12, 0.4, 0.4, 0.15, DARK, i * 0.25); box(b, lx + 0.3, y + 0.9 + i * 1.9, lz + 1.12, 0.4, 0.4, 0.15, DARK, i * 0.25); }
    box(b, lx - 3, y + 8.6, lz, 6, 0.5, 0.5, cols[1]);
    p.circle(0, 0, 1.6, y + 9.5);
  },
  carstack(p) {
    const { b, lx, lz, y } = p, cols = [lin(0xc9392c), lin(0x3a86c8), lin(0xe8b923), lin(0x2c8f5a)];
    for (let i = 0; i < 4; i++) { const yaw = i * 0.45 + 0.2; box(b, lx + (i % 2) * 0.3, y - 0.1 + i * 1.5, lz, 4.4, 1.0, 2.0, cols[i], yaw); box(b, lx + (i % 2) * 0.3, y + 1.0 + i * 1.5, lz, 2.4, 0.5, 1.8, shade(cols[i], 0.8), yaw); }
    p.circle(0, 0, 2.6, y + 6.5);
  },
  gate(p) {
    const { b, lx, lz, y, yaw } = p, ax = Math.cos(yaw), az = -Math.sin(yaw);
    const px = lx, pz = lz;
    ring(b, px, y + 0.0, pz, 7.2, 0.9, GOLD, 12, yaw, 0, Math.PI);
    for (const s of [-1, 1]) p.circle(ax * s * 7.2, az * s * 7.2, 0.9, y + 3);
  },
};

function roof(p, h) {
  const { b, lx, lz, y } = p, wall = lin(0xe3d8b9), w = 16;
  box(b, lx, y - 0.3, lz, w, h + 0.3, w, wall, 0, shade(wall, 0.8));
  box(b, lx, y + h, lz, w + 0.6, 0.7, w + 0.6, shade(wall, 0.85));
  for (let i = 0; i < 3; i++) for (let k = 0; k < Math.floor(h / 3.4); k++) box(b, lx - 4.5 + i * 4.5, y + 2 + k * 3.4, lz - w / 2 - 0.05, 1.8, 1.9, 0.1, lin(0x5f7f95));
  box(b, lx - 0.6, y + h + 0.7, lz - 0.6, 1.2, 0.2, 1.2, shade(GOLD, 0.9)); blob(b, lx, y + h + 2.1, lz, 0.9, 0.9, 0.9, GOLD, 70, 0.05);
  p.rect(0, 0, w / 2, w / 2, y + h);
  p.ramp(h / 0.27, 6, h, w / 2);
}
