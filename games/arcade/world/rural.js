// Banlieue, campagne, désert, neige : maisons à toit en pente, fermes, dunes-tremplins, cabanes, oasis, piste d'atterrissage.
const ROOFS = [0xac1f1d, 0x7a4a2a, 0x3a4a5a, 0x9b3a2e];
const BARN = 0xe26858;

export function buildRural(G, id) {
  const { ix0, iz0, ix1, iz1, vb, S } = G;
  const mx = (ix0 + ix1) / 2, mz = (iz0 + iz1) / 2;
  if (id === 'suburb') {
    const q = S / 4;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const x = mx + a * q * 1.05, z = mz + b * q * 1.05;
      vb.top(x, z, S / 2 - 2, S / 2 - 2, 0.06, 0x7fcb68);                                    // pelouse
      if (G.chance(0.9)) {
        const w = G.range(8, 11), d = G.range(6.5, 8.5), h = G.range(3, 4);
        G.solid(x, z, w, d, h, G.pick(G.WALL));
        vb.box(x, h, z, w + 0.9, 0.55, d + 0.9, G.pick(ROOFS)); vb.box(x + w * 0.15, h + 0.55, z, w * 0.55, 1.4, d * 0.6, G.pick(G.WALL));     // maison cubique à toit plat et étage décalé
        vb.box(x + w / 4, h, z, 0.9, 2.4, 0.9, 0x9aa5a0);                                    // cheminée
        vb.box(x, 0, z - d / 2 - 0.02, 1.2, 2.1, 0.1, 0x7a4a2a);
        for (const s of [-1, 1]) vb.box(x + s * w / 4, 1.4, z - d / 2 - 0.03, 1.4, 1.1, 0.08, 0x9be8ff);
        if (G.chance(0.4)) { vb.top(x + 7 * -a * 0.3, z + 7 * b * 0.5, 6, 4, 0.1, 0x47d6fd); G.use(x - a * 2, z + b * 4, 6, 4); }
      }
      G.prop('fence', x - 4, z + b * 8.6, 0); G.prop('fence', x + 0, z + b * 8.6, 0); G.prop('fence', x + 4, z + b * 8.6, 0);
      G.prop('tree', x + a * 8, z - b * 8); G.prop('mailbox', x - a * 8, z + b * 9);
    }
    G.scatter('bush', 4, 2); G.scatter('lamp', 2, 3);
    return;
  }
  if (id === 'country') {
    const farm = G.chance(0.4), crops = G.chance(0.6);
    if (crops) for (let i = 0; i < 5; i++) vb.top(mx, iz0 + 4 + i * 8.5, S, 4.2, 0.08, i & 1 ? 0xe0b94a : 0x8ccf5a);
    if (farm) {
      G.solid(mx - 8, mz - 6, 16, 11, 5, BARN); vb.gable(mx - 8, 5, mz - 6, 17, 3, 12, 0xf4f2e9, { hex2: 0xd9cfb8 });
      vb.box(mx - 8, 0, mz - 0.4, 6, 3.6, 0.1, 0xf4f2e9);
      G.solid(mx + 10, mz - 8, 3.4, 3.4, 11, 0xd9d0c4); vb.box(mx + 10, 11, mz - 8, 3.8, 1, 3.8, 0x9aa5a0);
      for (let i = 0; i < 4; i++) G.prop('hay', G.range(mx - 6, mx + 14), G.range(mz + 6, iz1 - 3));
      for (let i = 0; i < 3; i++) G.data.animals.push({ x: G.range(ix0 + 4, ix1 - 4), z: G.range(mz + 4, iz1 - 3), kind: 'cow' });
    } else if (G.chance(0.3)) {                                                              // moulin à vent
      G.solid(mx, mz, 3, 3, 12, 0xf4f2e9); vb.box(mx, 12, mz, 0.8, 0.8, 1.6, 0x23242a);
      vb.box(mx, 12.2, mz - 1.2, 11, 0.6, 0.2, 0xe26858); vb.box(mx, 12.2, mz - 1.2, 0.6, 11, 0.2, 0xe26858);
    }
    G.scatter('tree', 9, 2); G.scatter('bush', 4, 2); G.scatter('rock', 2, 2);
    if (G.chance(0.4)) for (let i = 0; i < 3; i++) G.data.animals.push({ x: G.range(ix0, ix1), z: G.range(iz0, iz1), kind: 'sheep' });
    if (G.chance(0.45)) G.ramp(G.range(ix0 + 8, ix1 - 8), G.range(iz0 + 8, iz1 - 8), (G.rnd() * 4) | 0, 6, 9, 2.0);
    return;
  }
  if (id === 'desert') {
    const r = G.rnd();
    if (r < 0.28) {                                                                          // dunes-tremplins en enfilade
      for (let i = 0; i < 3; i++) G.ramp(ix0 + 8 + i * 15, mz + (i - 1) * 6, 1, 8, 12, 2.6, 0xd4a96a);
    } else if (r < 0.42) {                                                                   // piste d'atterrissage
      vb.top(mx, mz, S, 12, 0.07, 0x4a4f55);
      for (let x = ix0 + 2; x < ix1 - 4; x += 6) vb.top(x + 1.5, mz, 3, 0.4, 0.11, 0xf4f2e9);
      G.use(mx, mz, S, 12);
      G.solid(ix0 + 8, iz0 + 6, 14, 9, 5, 0x9aa5a0); vb.gable(ix0 + 8, 5, iz0 + 6, 15, 2, 9, 0xe26858);
      G.prop('barrel', ix1 - 4, iz0 + 5); G.prop('barrel', ix1 - 5.2, iz0 + 5.4);
    } else if (r < 0.54) {                                                                   // oasis
      vb.top(mx, mz, 16, 12, 0.1, 0x47d6fd); G.use(mx, mz, 16, 12);
      for (let i = 0; i < 6; i++) { const a = i * 1.05; G.prop('palm', mx + Math.cos(a) * 10, mz + Math.sin(a) * 8); }
    } else if (r < 0.66) {                                                                   // derrick
      G.solid(mx, mz, 2, 2, 14, 0x23242a); vb.box(mx, 14, mz, 5, 0.6, 1, 0x23242a); vb.box(mx + 2.4, 8, mz, 0.4, 6, 0.4, 0xe26858);
      for (let i = 0; i < 5; i++) G.prop('barrel', mx + G.range(-8, 8), mz + G.range(6, 14));
    } else if (r < 0.78) {                                                                   // canyon
      for (let i = 0; i < 4; i++) G.solid(G.range(ix0 + 6, ix1 - 6), G.range(iz0 + 6, iz1 - 6), G.range(6, 12), G.range(5, 9), G.range(4, 9), G.pick([0xb98a4e, 0xc29c68, 0xa4783c]));
    }
    G.scatter('cactus', 8, 2); G.scatter('rock', 3, 2); G.scatter('boulder', 1, 4);
    return;
  }
  // neige
  if (G.chance(0.35)) {
    G.solid(mx, mz, 9, 7, 3.2, 0x9c6a3a); vb.box(mx, 3.2, mz, 10, 0.7, 8, 0xf4f2e9);
    vb.box(mx + 2.5, 3.2, mz, 1.0, 2.4, 1.0, 0x6b6b6b); vb.box(mx, 0, mz - 3.55, 1.3, 2.1, 0.1, 0x4a2c15);
    G.prop('snowman', mx + 8, mz + 4);
  }
  if (G.chance(0.18)) { vb.top(mx + 6, mz + 8, 22, 14, 0.09, 0xcfe9f4); G.use(mx + 6, mz + 8, 22, 14); }
  G.scatter('pine', 14, 2); G.scatter('rock', 3, 2); G.scatter('snowman', 1, 3);
  if (G.chance(0.4)) G.ramp(G.range(ix0 + 8, ix1 - 8), G.range(iz0 + 8, iz1 - 8), (G.rnd() * 4) | 0, 7, 10, 2.4, 0xcfe9f4);
}
