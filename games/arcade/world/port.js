// Port : conteneurs empilés, grues, entrepôt, quai.
const CONT = [0xe26858, 0x57b8f5, 0xfad24c, 0x61b15b, 0xf08a2b, 0x7657c6, 0xf4f2e9];
export function buildPort(G) {
  const { ix0, iz0, ix1, iz1, vb } = G;
  const mx = (ix0 + ix1) / 2, mz = (iz0 + iz1) / 2;
  const kind = G.rnd();
  if (kind < 0.55) {                                                          // champ de conteneurs
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
      if (G.chance(0.18)) continue;
      const x = ix0 + 5 + col * 15, z = iz0 + 6 + row * 14, lvl = 1 + ((G.rnd() * 3) | 0);
      for (let l = 0; l < lvl; l++) vb.box(x, l * 2.7, z, 12, 2.7, 3.2, G.pick(CONT));
      G.data.boxes.push({ x0: x - 6, z0: z - 1.6, x1: x + 6, z1: z + 1.6, top: lvl * 2.7 }); G.use(x, z, 12, 3.2);
    }
  } else if (kind < 0.8) {                                                    // entrepôt + grue
    G.solid(mx - 6, mz - 8, 28, 16, 8, 0x9aa5a0); vb.box(mx - 6, 8, mz - 8, 29, 0.4, 17, 0xf4f2e9);
    vb.box(mx - 6, 5, mz, 8, 3, 0.2, 0xe26858);
    for (const a of [-1, 1]) for (const b of [-1, 1]) G.solid(mx + 12 + a * 5, mz + 12 + b * 6, 1.2, 1.2, 22, 0xf08a2b, { free: true });
    vb.box(mx + 12, 22, mz + 12, 14, 1.6, 2.4, 0xf08a2b); vb.box(mx + 12, 22, mz + 12 + 14, 2, 1.2, 28, 0xfad24c);
  } else {                                                                    // quai dégagé avec rampes
    G.ramp(mx, mz, 1, 8, 12, 2.4); G.ramp(mx - 14, mz + 10, 3, 8, 12, 2.4);
    for (let i = 0; i < 6; i++) G.prop('barrel', G.range(ix0 + 3, ix1 - 3), G.range(iz0 + 3, iz1 - 3));
  }
  G.scatter('crate', 3, 2); G.scatter('cone', 3, 2); G.scatter('lamp', 3, 3);
}
