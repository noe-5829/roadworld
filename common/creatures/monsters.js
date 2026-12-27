// Monstres de biome (un par biome) : Wendigo (taïga), Bouleau maudit (forêt de bouleaux), Colosse de sable
// (désert), Vache mutante (plaine), Troll des roches (montagne), Roi des rats (ville). Silhouettes originales,
// construites par code. Les yeux « qui brillent » sont des aplats clairs (aucune lumière dynamique).
import { B, S, C, T, tint } from './geo.js';
import { quadruped, biped } from './rigs.js';

const PI = Math.PI;

/** Wendigo : grand, décharné, crâne à bois, bras jusqu'aux genoux, griffes. */
export function wendigo() {
  const bone = 0xe8e0cc, fur = 0x5b524a, ant = [];
  for (const sx of [-1, 1]) ant.push(
    T([[sx * 0.1, 0.2, 0], [sx * 0.2, 0.55, 0], [sx * 0.3, 0.95, -0.05], [sx * 0.28, 1.3, -0.1]], 0.04, 0.015, bone),
    T([[sx * 0.2, 0.55, 0], [sx * 0.4, 0.7, -0.1], [sx * 0.55, 0.9, -0.12]], 0.03, 0.012, bone),
    T([[sx * 0.3, 0.95, -0.05], [sx * 0.5, 1.1, 0.05], [sx * 0.62, 1.3, 0.05]], 0.03, 0.012, bone));
  const head = [...ant, S(0.13, 0.13, 0.07, 0x0d0d0d, -0.09, 0.05, -0.25), S(0.13, 0.13, 0.07, 0x0d0d0d, 0.09, 0.05, -0.25),
    S(0.06, 0.05, 0.04, 0xfff2a8, -0.09, 0.05, -0.28), S(0.06, 0.05, 0.04, 0xfff2a8, 0.09, 0.05, -0.28),
    B(0.22, 0.1, 0.22, bone, 0, -0.22, -0.15), B(0.04, 0.06, 0.03, 0xf8f4e8, -0.07, -0.15, -0.27), B(0.04, 0.06, 0.03, 0xf8f4e8, 0.07, -0.15, -0.27)];
  const body = [S(0.5, 0.3, 0.45, 0x6e645a, 0, 1.0, 0)];
  for (let i = 0; i < 4; i++) body.push(B(0.46 - i * 0.03, 0.03, 0.05, bone, 0, 0.45 + i * 0.14, -0.19), C(0.07, 0.15, 0.07, bone, 0, 0.35 + i * 0.22, 0.2));
  return biped({ legL: 1.6, legW: 0.1, hipW: 0.22, torso: [0.6, 1.1, 0.4], armL: 1.7, armW: 0.08, hand: 0.16, head: [0.34, 0.46, 0.4], neck: 0.18, stoop: 0.35, col: fur, legCol: 0x4b443d, headCol: bone, foot: 0x2d2824,
    bodyExtra: body, headExtra: head, height: 3.8, walk: 1.4, run: 6, bob: 0.05,
    armExtra: (sx, L) => [-0.05, 0, 0.05].map((dx) => C(0.035, 0.22, 0.035, 0x14110f, dx, -L - 0.24, -L * 0.03, PI, 0, 0)) });
}

/** Bouleau maudit : un tronc blanc qui marche, visage creux aux yeux de braise, branches-bras, cime jaune et verte. */
export function cursedBirch() {
  const bark = 0xefebe0, mark = 0x2a2622, leaf = [0xe0b83a, 0x86b04a, 0xc9a83a];
  const trunk = [B(0.85, 1.8, 0.75, bark, 0, 0.9, 0), B(0.9, 0.5, 0.8, tint(bark, 0.92), 0, 0.25, 0)];
  for (let i = 0; i < 6; i++) trunk.push(B(0.26, 0.05, 0.03, mark, (i % 3 - 1) * 0.22, 0.4 + i * 0.28, -0.39), B(0.03, 0.05, 0.24, mark, 0.44, 0.5 + i * 0.25, (i % 2 ? 0.1 : -0.15)), B(0.03, 0.05, 0.24, mark, -0.44, 0.35 + i * 0.27, (i % 2 ? -0.1 : 0.15)));
  const head = [S(0.8, 0.7, 0.6, 0xe6dfce, 0, 0.1, -0.05), S(0.17, 0.22, 0.08, 0x120d08, -0.2, 0.12, -0.34), S(0.17, 0.22, 0.08, 0x120d08, 0.2, 0.12, -0.34),
    S(0.07, 0.09, 0.05, 0xff9a3c, -0.2, 0.12, -0.38), S(0.07, 0.09, 0.05, 0xff9a3c, 0.2, 0.12, -0.38), S(0.3, 0.16, 0.08, 0x120d08, 0, -0.14, -0.34)];
  [[0, 0.55, 0], [-0.3, 0.45, 0.15], [0.3, 0.5, 0.1], [0, 0.45, -0.2], [0.05, 0.8, 0.05]].forEach((p, k) => head.push(S(0.65, 0.4, 0.65, leaf[k % 3], p[0], p[1], p[2])));
  for (const sx of [-1, 1]) head.push(T([[sx * 0.4, 0.4, 0.1], [sx * 0.65, 0.1, 0.15], [sx * 0.7, -0.35, 0.2]], 0.03, 0.015, 0x3a2e22), S(0.2, 0.3, 0.2, leaf[1], sx * 0.7, -0.4, 0.2));
  return biped({ legL: 1.2, legW: 0.2, hipW: 0.3, torso: [0.9, 1.8, 0.8], torsoParts: trunk, armL: 1.8, armW: 0.14, hand: 0.25, head: [0.8, 0.7, 0.7], neck: 0.15, stoop: 0.1, col: bark, legCol: 0xdcd6c6, armCol: 0xd9d2c0, headCol: 0xe6dfce, foot: 0x4a3a2a,
    headExtra: head, height: 4.4, walk: 1.1, run: 3.5, bob: 0.05,
    armExtra: (sx, L) => [0.35, 0.55, 0.75].flatMap((t, k) => [T([[0, -L * t, 0], [sx * 0.3, -L * t + 0.12, -0.08], [sx * 0.5, -L * t + 0.3, -0.14]], 0.035, 0.012, 0x3a2e22), S(0.22, 0.16, 0.22, leaf[k], sx * 0.5, -L * t + 0.32, -0.14)]) });
}

/** Colosse de sable : golem en blocs, plastron fendu, cristal incandescent, épaulières. */
export function sandColossus() {
  const sand = 0xc9a46a, deep = 0xb08a55, crack = 0x6e5230;
  const body = [B(0.5, 0.6, 0.1, 0xff8a3c, 0, 0.85, -0.52), B(0.7, 0.2, 0.06, 0xffc46a, 0, 0.85, -0.57),
    B(0.95, 0.6, 0.95, deep, -1.15, 1.4, 0), B(0.95, 0.6, 0.95, deep, 1.15, 1.4, 0), B(1.4, 0.35, 0.8, deep, 0, 0.1, 0)];
  for (let i = 0; i < 4; i++) body.push(B(0.05, 0.5, 0.03, crack, -0.55 + i * 0.37, 0.5 + (i % 2) * 0.3, -0.51));
  const head = [B(0.7, 0.14, 0.3, 0x8f6e3e, 0, 0.22, -0.2), B(0.5, 0.08, 0.04, 0xffe27a, 0, 0.06, -0.33)];
  for (const sx of [-1, 1]) head.push(C(0.15, 0.32, 0.15, deep, sx * 0.22, 0.43, 0));
  return biped({ legL: 1.4, legW: 0.35, hipW: 0.5, torso: [1.7, 1.6, 1.0], blocky: true, armL: 1.7, armW: 0.28, hand: 0.65, head: [0.7, 0.55, 0.6], neck: 0.05, stoop: 0.08, col: sand, legCol: 0xb89460, armCol: sand, headCol: sand, foot: 0x8f6e3e,
    bodyExtra: body, headExtra: head, height: 3.9, walk: 1.0, run: 3, bob: 0.06,
    zonesExtra: [{ n: 'core', x: 0, y: 1.4 + 1.6 * 0.5 + 0.05, z: -0.55, r: 0.45, m: 2.4 }] });   // le cristal du plastron : point faible
}

/** Vache mutante : verte, tachetée de magenta, trois yeux rouges, cornes géantes, piques dorsales, crocs. */
export function mutantCow() {
  const col = 0x9bc47a, mag = 0xb04a9a, bone = 0xe8dcc0, len = 2.8, by = 1.0 + 0.65;
  const body = [S(1.35, 0.7, 0.9, mag, 0.05, by + 0.25, 0.3), S(1.3, 0.6, 0.7, mag, -0.05, by - 0.1, -0.7), S(0.5, 0.4, 0.5, 0xd96a8a, 0, 0.92, len * 0.28)];
  for (let i = 0; i < 6; i++) body.push(C(0.2, 0.5 - Math.abs(i - 2.5) * 0.04, 0.2, bone, 0, 2.38, -1.0 + i * 0.42));
  const head = [S(0.16, 0.16, 0.1, 0xff2a2a, 0, 0.22, -0.5), S(0.13, 0.13, 0.1, 0xff2a2a, 0.28, 0.12, -0.5), S(0.13, 0.13, 0.1, 0xff2a2a, -0.28, 0.12, -0.5)];
  for (const sx of [-1, 1]) head.push(T([[sx * 0.3, 0.3, 0.05], [sx * 0.6, 0.55, 0.05], [sx * 0.85, 0.95, -0.05], [sx * 0.72, 1.3, -0.25]], 0.1, 0.025, bone), C(0.09, 0.26, 0.09, 0xf8f4e8, sx * 0.2, -0.38, -0.72, PI, 0, 0));
  return quadruped({ len, wid: 1.3, hgt: 1.3, legH: 1.0, neck: -0.2, nw: 0.7, hw: 0.6, hh: 0.55, hl: 0.7, lw: 0.2, col, dark: mag, snoutCol: 0xd96a8a, ears: 'round', earCol: mag, eye: 0xff2a2a, legCol: 0x7da35f, hoof: 0x2a1a30, reach: 0.05,
    bodyExtra: body, headExtra: head, tailParts: [T([[0, 0, 0], [0, -0.3, 0.1], [0, -1.0, 0.2]], 0.06, 0.03, col), C(0.2, 0.38, 0.2, bone, 0, -1.2, 0.2, PI, 0, 0)], walk: 1.4, run: 6, stride: 2.6, bob: 0.04, height: 3.3 });
}

/** Troll des roches : voûté, bras qui traînent, plaques de pierre et mousse sur le dos, défenses. */
export function rockTroll() {
  const stone = 0x6a7078, moss = 0x5f8a43, body = [];
  [[-0.3, 0.95, 0.3], [0.25, 1.05, 0.25], [0, 0.7, 0.45]].forEach((p, i) => body.push(B(0.5, 0.22, 0.42, stone, p[0], p[1], p[2], 0.3, 0.2 * (i - 1), 0.1 * (i - 1)), S(0.4, 0.14, 0.38, moss, p[0], p[1] + 0.14, p[2])));
  const head = [B(0.5, 0.1, 0.2, 0x5a6652, 0, 0.14, -0.15), S(0.12, 0.14, 0.12, 0x6d7868, 0, -0.02, -0.28), S(0.06, 0.05, 0.04, 0xff3a3a, -0.1, 0.07, -0.24), S(0.06, 0.05, 0.04, 0xff3a3a, 0.1, 0.07, -0.24)];
  for (const sx of [-1, 1]) head.push(C(0.08, 0.24, 0.08, 0xe8dcc0, sx * 0.14, -0.1, -0.22));
  head.push(B(0.34, 0.34, 0.6, 0x7d8a78, 0, -0.16, 0.42));              // cou : la tête ne flotte plus devant le torse voûté
  return biped({ legL: 0.9, legW: 0.28, hipW: 0.35, torso: [1.3, 1.2, 0.9], armL: 1.9, armW: 0.24, hand: 0.55, head: [0.6, 0.52, 0.56], neck: 0.08, stoop: 0.4, col: 0x7d8a78, legCol: 0x6d7868, armCol: 0x7d8a78, headCol: 0x8a9684, foot: 0x4d554a,
    bodyExtra: body, headExtra: head, height: 3.2, walk: 1.2, run: 4, bob: 0.05, headFwd: 0.25,
    armExtra: (sx, L) => [B(0.4, 0.35, 0.4, stone, 0, -L - 0.12, -L * 0.03)] });
}

/** Roi des rats : rat géant aux yeux rouges, incisives, longue queue rose et petite couronne dorée. */
export function ratKing() {
  const col = 0x6e5e54, gold = 0xe0b83a, head = [B(0.2, 0.06, 0.2, gold, 0, 0.22, -0.2), S(0.06, 0.06, 0.04, 0xff2a2a, -0.13, 0.1, -0.35), S(0.06, 0.06, 0.04, 0xff2a2a, 0.13, 0.1, -0.35),
    B(0.06, 0.14, 0.04, 0xf6efdc, -0.05, -0.22, -0.56), B(0.06, 0.14, 0.04, 0xf6efdc, 0.05, -0.22, -0.56)];
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; head.push(C(0.07, 0.16, 0.07, gold, Math.cos(a) * 0.13, 0.3, -0.2 + Math.sin(a) * 0.13)); }
  for (const sx of [-1, 1]) for (const k of [0, 1]) head.push(T([[sx * 0.08, -0.15 + k * 0.05, -0.55], [sx * 0.35, -0.1 + k * 0.1, -0.62], [sx * 0.55, -0.18 + k * 0.15, -0.64]], 0.01, 0.004, 0xd8d0c0, true));
  return quadruped({ len: 1.6, wid: 0.6, hgt: 0.6, legH: 0.45, neck: 0.08, nw: 0.35, hw: 0.4, hh: 0.38, hl: 0.6, lw: 0.1, col, dark: 0x3a302b, belly: 0xb8a894, headCol: 0x7a6a60, snout: 'pointy', snoutCol: 0xb8a090, ears: 'round', earCol: 0xe8a8a8, eye: 0xff2a2a, legCol: 0x8f7b70, hoof: 0xd8908c, reach: 0.08,
    bodyExtra: [S(0.55, 0.5, 0.7, col, 0, 0.45 + 0.42, 0.25), S(0.3, 0.2, 0.3, 0x3a302b, 0.15, 0.45 + 0.62, 0.0)], headExtra: head,
    tailParts: [T([[0, 0, 0], [0, -0.1, 0.4], [0, -0.05, 0.9], [0, 0.15, 1.3], [0, 0.4, 1.5]], 0.05, 0.012, 0xd8908c)], walk: 1.8, run: 8, stride: 1.6, bob: 0.03, height: 1.4 });
}
