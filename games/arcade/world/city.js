// Quartiers de ville : immeubles empilés, parc, station-service, rangées de commerces avec rampe vers les toits.
const SHOP = [0xe26858, 0xfad24c, 0x57b8f5, 0x65d69a, 0xf08a2b];

export function buildCity(G) {
  const { ix0, iz0, ix1, iz1, S, vb } = G;
  const mx = (ix0 + ix1) / 2, mz = (iz0 + iz1) / 2;
  const r = G.rnd();
  const kind = r < 0.30 ? 0 : r < 0.42 ? 1 : r < 0.60 ? 2 : r < 0.70 ? 3 : r < 0.82 ? 4 : 5;
  const tall = Math.min(1, Math.hypot(G.cx, G.cz) / 6 + 0.4);               // plus haut vers le centre ? non : plus bas près du départ
  if (kind === 0) {                                                          // 2 × 2 immeubles moyens
    const q = S / 4;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const w = G.range(15, 20), d = G.range(15, 20);
      G.tower(mx + a * q * 1.02, mz + b * q * 1.02, w, d, G.range(6, 15) * (0.8 + tall * 0.2), G.pick(G.WALL));
    }
  } else if (kind === 1) {                                                   // grande tour sur socle
    vb.box(mx, 0, mz, S - 4, 0.5, S - 4, 0xcfc8b6);
    G.tower(mx, mz, 24, 24, G.range(22, 34), G.pick(G.WALL));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) G.prop('lamp', mx + a * 20, mz + b * 20);
  } else if (kind === 2) {                                                   // trois bandes
    const sw = S / 3 - 1.6, vertical = G.chance(0.5);
    for (let i = -1; i <= 1; i++) {
      const h = G.range(6, 14), x = vertical ? mx + i * (sw + 1.8) : mx, z = vertical ? mz : mz + i * (sw + 1.8);
      G.tower(x, z, vertical ? sw : S - 4, vertical ? S - 4 : sw, h, G.pick(G.WALL));
    }
  } else if (kind === 3) {                                                   // parc
    G.quad(mx, mz, S, S, 0.06, 0x72b95c);
    G.quad(mx + 8, mz - 6, 14, 10, 0.1, 0x47d6fd);
    G.use(mx + 8, mz - 6, 14, 10);
    G.scatter('tree', 12, 2); G.scatter('bush', 5, 2); G.scatter('bench', 4, 2); G.scatter('bin', 3, 2);
    for (let i = -2; i <= 2; i++) vb.top(mx - 8 + i * 0.01, mz + i * 4 - 4, 1.6, 3.6, 0.08, 0xe6dcc2);
    G.solid(mx - 10, mz + 8, 3, 3, 1.4, 0xc9ced4);                          // socle de statue
    vb.box(mx - 10, 1.4, mz + 8, 1.2, 2.6, 1.2, 0xfad24c);
  } else if (kind === 4) {                                                   // station-service
    vb.top(mx, mz, S, S, 0.06, 0x5b5f66);
    const cw = 16, cd = 9, cz = mz + 4;
    for (const a of [-1, 1]) for (const b of [-1, 1]) G.solid(mx + a * (cw / 2 - 0.5), cz + b * (cd / 2 - 0.5), 0.5, 0.5, 4.6, 0xe8e4d8, { free: true });
    vb.box(mx, 4.6, cz, cw + 1, 0.5, cd + 1, 0xe26858); vb.box(mx, 5.1, cz, cw + 1.2, 0.2, cd + 1.2, 0xf4f2e9);
    G.use(mx, cz, cw, cd);
    for (const a of [-1, 1]) { G.prop('pump', mx + a * 3.5, cz - 1.2, 0); G.prop('pump', mx + a * 3.5, cz + 1.2, Math.PI); }
    G.solid(mx, iz0 + 5, 18, 7, 3.6, 0xf4f2e9); vb.box(mx, 3.6, iz0 + 5, 19, 0.4, 8, 0xe26858);
    vb.box(mx, 1.4, iz0 + 8.6, 12, 1.2, 0.1, 0x9be8ff);
    G.prop('barrel', ix1 - 3, iz1 - 3); G.prop('barrel', ix1 - 4.2, iz1 - 3.2); G.scatter('cone', 4, 2); G.prop('sign', ix0 + 2, iz1 - 2);
  } else {                                                                   // commerces bas + rampe vers le toit
    const h = 3.0;
    for (const s of [-1, 1]) {
      let x = ix0 + 3;
      while (x < ix1 - 7) { const w = Math.min(G.range(6, 10), ix1 - x - 0.5), col = G.pick(SHOP); G.solid(x + w / 2, mz + s * 15.5, w - 0.3, 9, h, col); vb.box(x + w / 2, 2.1, mz + s * (15.5 - 4.55 * 1), w - 0.2, 0.28, 0.5, 0xffffff); vb.box(x + w / 2, h, mz + s * 15.5, w - 0.3 + 0.4, 0.3, 9.4, 0xf4f2e9); x += w; }
    }
    G.ramp(mx - 12, mz - 4, 0, 7, 10, 3.1);                                // vers le nord, vers les toits
    G.ramp(mx + 12, mz + 4, 2, 7, 10, 3.1);
    G.scatter('cone', 5, 2); G.scatter('lamp', 2, 3);
  }
  // mobilier urbain sur les trottoirs (lampadaires, bornes)
  const n = Math.round(4 * (kind === 3 ? 0.5 : 1));
  for (let i = 0; i < n; i++) {
    const t = G.range(ix0 + 4, ix1 - 4), side = i & 3;
    const x = side === 0 ? t : side === 1 ? t : side === 2 ? ix0 - 1.7 : ix1 + 1.7, z = side === 0 ? iz0 - 1.7 : side === 1 ? iz1 + 1.7 : t;
    G.prop(i % 3 ? 'lamp' : 'hydrant', x, z, side * 1.57);
  }
}
