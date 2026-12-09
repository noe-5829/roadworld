// Voiture d'évolution (Goofy) : un seul modèle, trois « looks » choisis par le réglage `tier` :
//   tier 0 : la verte MOCHE (carrosserie bancale, portière rouillée, rustines, matelas sur le toit, pot d'échappement qui pend)
//   tier 1 : la ROUGE (berline sportive, bande blanche, aileron)
//   tier 2 : la JAUNE (supervoiture basse et large, bandes noires, grand aileron, quatre échappements)
//   tier 3 : BOLIDE X (voiture finale, nom provisoire : noire à liserés bleu électrique, verrière, double aileron, ailettes ; à acheter après ~5 h de jeu, c'est le jeu qui décide)
// createVehicle(ctx, { model: 'evolution', tier: 0 | 1 | 2 | 3 }) ; vehicleInfo('evolution').tiers donne nom et peinture de chacun ; v.evolve(tier) remplace le véhicule par le look suivant.
const GLASS = 0x0f1b28, TRIM = 0x15171a, WHITE = 0xf2f2ec, BLACK = 0x101114, YEL = 0xffc400, RUST = 0x9c4a22, TAPE = 0xb8bcc2;

export const EVOLUTION = {
  evolution: {
    name: 'Voiture d’évolution', rarity: 'common', kind: 'car',
    tiers: [
      { // ---- 0 : la verte moche ----
        tierName: 'La Verte', color: 0x6d9a35, w: 1.9, sill: 0.36, wheelR: 0.32, track: 0.93, axles: [-1.15, 1.2], flatCabin: true,
        body: [[-1.95, 0.6], [-1.9, 0.92], [-1.25, 1.0], [-0.6, 1.04], [1.5, 1.04], [1.95, 0.9], [1.98, 0.58]],
        cabin: [[-0.55, 1.06], [-0.33, 1.66], [1.25, 1.68], [1.55, 1.06]], cabW: 1.72,
        stats: { engine: 1, protection: 2, life: 2 }, handling: { speed: 0.8, accel: 0.8, steer: 0.9, grip: 0.85, mass: 1.1 },
        extras(add, S) {
          add(0.97, 0.82, 0.55, 0.05, 0.55, 1.15, RUST, 'door_r');                                  // portière de droite rouillée (d'une autre voiture)
          add(-0.35, 1.16, -1.3, 0.62, 0.03, 0.5, 0x8a8d92); add(0.3, 1.16, -1.55, 0.3, 0.03, 0.34, 0xc9a24a);   // rustines sur le capot
          add(0, 0.5, -2.0, 1.7, 0.05, 0.06, TAPE);                                                // scotch argenté sur le pare-chocs
          add(0, 1.84, 0.3, 1.3, 0.16, 1.7, 0xc9b79c); add(0, 1.78, 0.3, 1.32, 0.04, 1.72, 0x6b4f33); add(0, 1.94, 0.35, 0.05, 0.05, 1.8, 0x3a3d44);   // matelas sanglé sur le toit
          add(-0.62, 0.3, 2.12, 0.13, 0.13, 0.5, 0x4a4d54);                                         // pot d'échappement qui pend
          add(0.8, 1.2, -2.0, 0.28, 0.1, 0.06, 0x2a2a20, 'head');                                  // phare éteint de travers
        },
      },
      { // ---- 1 : la rouge ----
        base: 'sport', tierName: 'La Rouge', color: 0xd32424, stats: { engine: 4, protection: 2, life: 3 }, handling: { speed: 1.12, accel: 1.18, steer: 1.1, grip: 1.12, mass: 0.95 }, cabinScale: 1.6,
        extras(add, S) {
          add(0, 0.85, -1.22, 0.34, 0.03, 1.1, WHITE); add(0, 0.862, 1.75, 0.34, 0.03, 0.5, WHITE);                  // bande blanche
          add(0, 1.05, 1.86, 1.62, 0.05, 0.3, TRIM, 'spoiler'); for (const sx of [-1, 1]) add(sx * 0.68, 0.9, 1.84, 0.06, 0.26, 0.1, TRIM);
          for (const sx of [-1, 1]) add(sx * 0.98, 0.58, 0.1, 0.04, 0.1, 1.5, BLACK);                              // bas de caisse noir
        },
      },
      { // ---- 2 : la jaune ----
        tierName: 'La Jaune', color: YEL, w: 2.04, sill: 0.28, wheelR: 0.36, wheelW: 0.42, track: 1.0, axles: [-1.45, 1.4], cabinScale: 1.5,
        body: [[-2.25, 0.46], [-2.0, 0.58], [-1.2, 0.66], [-0.55, 0.7], [1.3, 0.76], [2.0, 0.7], [2.18, 0.52], [2.2, 0.46]],
        cabin: [[-0.55, 0.72], [0.05, 1.04], [0.8, 1.06], [1.35, 0.76]], cabW: 1.6,
        stats: { engine: 5, protection: 2, life: 3 }, handling: { speed: 1.32, accel: 1.35, steer: 1.18, grip: 1.3, mass: 0.85 },
        extras(add, S) {
          add(0, 0.82, -1.3, 0.5, 0.03, 1.3, BLACK); add(0, 0.875, 1.1, 0.5, 0.03, 0.9, BLACK);                      // bandes noires
          for (const sx of [-1, 1]) { add(sx * 1.03, 0.4, 0, 0.06, 0.16, 2.3, BLACK); add(sx * 0.7, 0.5, -2.2, 0.5, 0.1, 0.1, BLACK); add(sx * 1.03, 0.62, 0.35, 0.05, 0.12, 0.5, BLACK); }   // jupes, lèvre, prises d'air
          add(0, 1.18, 2.0, 1.9, 0.06, 0.4, BLACK, 'spoiler'); for (const sx of [-1, 1]) add(sx * 0.8, 0.95, 1.98, 0.07, 0.5, 0.12, BLACK);   // grand aileron
          for (const sx of [-1, 1]) for (const dz of [-0.16, 0.16]) add(sx * 0.45 + dz * 0.0 + (dz > 0 ? 0.18 : -0.18) * 0, 0.4, 2.3, 0.14, 0.14, 0.12, 0x9aa1a8);   // quatre échappements
        },
      },
      { // ---- 3 : Bolide X (voiture finale) ----
        tierName: 'Bolide X', rarity: 'legendary', color: 0x15171f, w: 2.16, sill: 0.26, wheelR: 0.38, wheelW: 0.46, track: 1.06, axles: [-1.55, 1.5], cabinScale: 1.35,
        body: [[-2.45, 0.42], [-2.2, 0.54], [-1.3, 0.62], [-0.6, 0.66], [1.4, 0.72], [2.2, 0.66], [2.38, 0.5], [2.4, 0.42]],
        cabin: [[-0.45, 0.68], [0.1, 1.0], [0.9, 1.02], [1.45, 0.72]], cabW: 1.5,
        stats: { engine: 5, protection: 3, life: 5 }, handling: { speed: 1.4, accel: 1.45, steer: 1.2, grip: 1.35, mass: 0.9 },
        extras(add, S) {
          const NEON = 0x28d7ff;
          add(0, 0.78, -1.35, 0.14, 0.03, 1.6, NEON); add(0, 0.9, 1.2, 0.14, 0.03, 1.1, NEON);                        // liserés bleu électrique (capot, arrière)
          for (const sx of [-1, 1]) { add(sx * 1.09, 0.45, 0, 0.05, 0.05, 2.9, NEON); add(sx * 1.09, 0.38, 0, 0.07, 0.14, 2.6, BLACK); add(sx * 0.9, 0.46, -2.42, 0.4, 0.06, 0.1, NEON); }   // jupes éclairées, lèvre avant
          add(0, 0.38, -2.45, 2.0, 0.1, 0.26, BLACK, 'bumper_f');                                                      // splitter
          add(0, 1.26, 2.05, 2.1, 0.06, 0.42, BLACK, 'spoiler'); add(0, 1.4, 2.12, 1.8, 0.05, 0.3, 0x2a2e3a);         // double aileron
          for (const sx of [-1, 1]) { add(sx * 0.9, 0.98, 2.04, 0.07, 0.6, 0.14, BLACK); add(sx * 0.35, 0.5, 2.46, 0.2, 0.2, 0.14, 0x9aa1a8); add(sx * 0.62, 0.5, 2.46, 0.2, 0.2, 0.14, 0x9aa1a8); }   // dérives, quatre sorties
          add(0, 1.12, 0.62, 0.1, 0.16, 1.1, BLACK);                                                                  // ailette de toit
        },
      },
    ],
  },
};
export const EVOLUTION_IDS = Object.keys(EVOLUTION);
