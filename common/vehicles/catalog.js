// Catalogue des véhicules « de la route » (disponibles en lowpoly ET en voxel : le voxel est calculé depuis le même profil).
// Un modèle = profil de carrosserie (dessus, de l'avant vers l'arrière, [z, y]), profil de l'habitacle, roues, accessoires.
// Repère : avant = −Z. `add(x, y, z, w, h, d, hex, tag?, layer?)` ajoute une boîte (layer 'fixed' par défaut ; 'paint' = couleur de la carrosserie ; 'lamp' = feux).
// stats {engine, protection, life} : 1 à 5 (fiche de garage) ; handling : facteurs de conduite par rapport au préréglage.
const GLASS = 0x0f1b28, TRIM = 0x15171a, WHITE = 0xf2f2ec;

// barre de gyrophares sur le toit (deux feux : A rouge, B bleu) : boîtes de la couche « lamp »
function lightBar(add, y, z, w = 0.9) {
  add(0, y, z, w + 0.1, 0.07, 0.3, TRIM, '', 'fixed');
  add(-w / 4, y + 0.08, z, w / 2 - 0.02, 0.1, 0.24, 0xff2a2a, 'siren_a', 'lamp');
  add(w / 4, y + 0.08, z, w / 2 - 0.02, 0.1, 0.24, 0x2a4aff, 'siren_b', 'lamp');
}

export const REGULAR = {
  compact: {
    name: 'Citadine', rarity: 'common', kind: 'car', color: 0xc0392b, w: 1.8, sill: 0.32, wheelR: 0.34, track: 0.9, axles: [-1.2, 1.2],
    body: [[-1.96, 0.56], [-1.78, 0.72], [-1.0, 0.8], [-0.5, 0.84], [1.25, 0.84], [1.9, 0.76], [1.96, 0.5]],
    cabin: [[-0.5, 0.86], [0.02, 1.28], [0.95, 1.32], [1.45, 0.86]], cabW: 1.56,
    stats: { engine: 2, protection: 2, life: 2 }, handling: { speed: 0.95, accel: 1, steer: 1.05, grip: 1, mass: 0.9 },
  },
  sedan: {
    name: 'Berline', rarity: 'common', kind: 'car', color: 0x2980b9, w: 1.84, sill: 0.32, wheelR: 0.35, track: 0.92, axles: [-1.4, 1.4],
    body: [[-2.1, 0.55], [-1.95, 0.72], [-1.3, 0.8], [-0.75, 0.86], [1.1, 0.86], [1.85, 0.8], [2.1, 0.68], [2.12, 0.5]],
    cabin: [[-0.7, 0.88], [-0.1, 1.3], [0.85, 1.33], [1.35, 0.88]], cabW: 1.6,
    stats: { engine: 3, protection: 2, life: 2 }, handling: { speed: 1, accel: 1, steer: 1, grip: 1, mass: 1 },
  },
  taxi: {
    name: 'Taxi', rarity: 'common', kind: 'car', color: 0xf5a400, base: 'sedan',
    stats: { engine: 3, protection: 2, life: 3 },
    extras(add, S) {
      for (let i = 0; i < 12; i++) for (const s of [-1, 1]) add(s * (S.w / 2 + 0.01), 0.62, -1.15 + i * 0.22, 0.04, 0.1, 0.2, i & 1 ? 0x141414 : 0xf4f4ee, 'door_' + (s < 0 ? 'l' : 'r'), 'fixed');
      add(0, 1.4, 0.35, 0.5, 0.05, 0.22, TRIM); add(0, 1.51, 0.35, 0.56, 0.17, 0.26, 0xffe48a, '', 'lamp');
    },
  },
  sport: {
    name: 'Sportive', rarity: 'rare', kind: 'car', color: 0xe26858, w: 1.92, sill: 0.3, wheelR: 0.33, track: 0.93, axles: [-1.3, 1.3],
    body: [[-2.08, 0.5], [-1.9, 0.64], [-1.2, 0.7], [-0.7, 0.74], [1.2, 0.78], [1.9, 0.72], [1.98, 0.5]],
    cabin: [[-0.7, 0.76], [-0.1, 1.1], [0.7, 1.12], [1.3, 0.78]], cabW: 1.58,
    cabinScale: 1.6, stats: { engine: 5, protection: 1, life: 1 }, handling: { speed: 1.18, accel: 1.25, steer: 1.12, grip: 1.15, mass: 0.85 },
    extras(add, S) {
      add(0, 0.76, -1.3, 0.5, 0.06, 0.9, TRIM);
      add(0, 1.04, 1.84, 1.7, 0.05, 0.3, TRIM, 'spoiler'); for (const sx of [-1, 1]) add(sx * 0.7, 0.9, 1.82, 0.06, 0.26, 0.1, TRIM);
    },
  },
  suv: {
    name: 'SUV', rarity: 'rare', kind: 'car', color: 0x2c3e50, w: 1.96, sill: 0.42, wheelR: 0.42, track: 0.99, axles: [-1.5, 1.5],
    body: [[-2.25, 0.72], [-2.12, 0.98], [-1.3, 1.04], [-0.75, 1.08], [2.0, 1.08], [2.2, 0.95], [2.24, 0.62]],
    cabin: [[-0.75, 1.1], [-0.25, 1.62], [1.95, 1.64], [2.08, 1.1]], cabW: 1.7,
    stats: { engine: 3, protection: 4, life: 4 }, handling: { speed: 0.97, accel: 0.95, steer: 0.92, grip: 1, mass: 1.35 },
    extras(add, S) { for (const sx of [-1, 1]) add(sx * 0.8, 1.7, 0.7, 0.05, 0.05, 2.0, TRIM); },
  },
  pickup: {
    name: 'Pick-up', rarity: 'common', kind: 'car', color: 0x27ae60, w: 1.9, sill: 0.34, wheelR: 0.4, track: 0.96, axles: [-1.55, 1.55],
    body: [[-2.36, 0.62], [-2.12, 0.78], [-1.2, 0.86], [-0.75, 0.88], [2.3, 0.88], [2.36, 0.62]],
    cabin: [[-0.95, 0.9], [-0.55, 1.42], [0.28, 1.46], [0.56, 0.9]], cabW: 1.64,
    stats: { engine: 3, protection: 3, life: 3 }, handling: { speed: 0.96, accel: 0.95, steer: 0.95, grip: 0.95, mass: 1.3 },
    extras(add, S) { add(0, 1.0, 1.5, 1.8, 0.3, 1.9, 0x2c2f34); },
  },
  van: {
    name: 'Fourgonnette', rarity: 'common', kind: 'car', color: 0xecf0f1, w: 1.95, sill: 0.32, wheelR: 0.38, track: 0.97, axles: [-1.5, 1.5], hood: false,
    body: [[-2.28, 0.7], [-2.12, 1.3], [-1.72, 1.78], [2.15, 1.8], [2.25, 1.4], [2.25, 0.5]],
    cabin: [[-2.0, 1.22], [-1.72, 1.74], [-1.42, 1.74], [-1.46, 1.22]], cabW: 1.7, door: [-1.7, -0.7],
    stats: { engine: 2, protection: 2, life: 3 }, handling: { speed: 0.88, accel: 0.8, steer: 0.9, grip: 0.9, mass: 1.5 },
    extras(add, S) { for (const s of [-1, 1]) add(s * 1.0, 1.42, -0.2, 0.03, 0.42, 1.0, GLASS); },
  },
  ambulance: {
    name: 'Ambulance', rarity: 'rare', kind: 'car', color: 0xf4f6f7, base: 'van', siren: true,
    stats: { engine: 3, protection: 3, life: 4 },
    extras(add, S) {
      for (const sx of [-1, 1]) { add(sx * 1.0, 0.98, 0.15, 0.03, 0.2, 3.9, 0xd6231b); add(sx * 1.0, 1.4, 1.0, 0.03, 0.46, 0.13, 0xd6231b); add(sx * 1.0, 1.4, 1.0, 0.03, 0.13, 0.46, 0xd6231b); }
      lightBar(add, 1.84, -1.1);
    },
  },
  truck: {
    eye: [-0.55, 2.25, -4.2],
    name: 'Camion', rarity: 'rare', kind: 'car', color: 0xe67e22, w: 2.3, sill: 0.55, wheelR: 0.5, track: 1.0, axles: [-3.6, 0.8, 2.6], hood: false, door: false, boxed: true,
    parts(add, S) {
      add(0, 1.7, -4, 2.3, 2.1, 2.2, S.hex, '', 'paint');
      add(0, 2.3, -5.12, 2.1, 0.7, 0.06, GLASS, 'glass');
      add(0, 2.2, 0.6, 2.5, 2.8, 6.4, 0xdcdcdc, '', 'fixed');
      add(0, 0.8, -0.2, 2.2, 0.4, 9.4, TRIM);
    },
    len: [-5.2, 4.2], lights: { hz: -5.16, tz: 4.24, y: 0.9, x: 0.8, w: 0.4 },
    stats: { engine: 2, protection: 4, life: 5 }, handling: { speed: 0.78, accel: 0.55, steer: 0.7, grip: 0.8, mass: 3 },
  },
  bus: {
    eye: [-0.65, 2.3, -3.9],
    name: 'Bus', rarity: 'epic', kind: 'car', color: 0x2f6fb5, w: 2.4, sill: 0.55, wheelR: 0.5, track: 1.12, axles: [-3.0, 2.8], hood: false, door: false, boxed: true,
    parts(add, S) {
      add(0, 1.75, 0, 2.4, 1.9, 9.0, S.hex, '', 'paint');
      add(0, 0.7, 0, 2.1, 0.5, 9.0, TRIM);
      add(0, 2.74, 0, 2.46, 0.14, 9.06, 0xeceff1); add(0, 1.12, 0, 2.46, 0.12, 9.06, 0xeceff1);
      for (const sx of [-1, 1]) {
        add(sx * 1.21, 2.1, 0.5, 0.04, 0.8, 7.6, GLASS, 'glass');
        for (let i = 0; i < 6; i++) add(sx * 1.215, 2.1, -3.2 + i * 1.45, 0.06, 0.82, 0.12, S.hex, '', 'paint');
      }
      add(1.21, 1.7, -3.55, 0.04, 1.6, 1.0, 0x1b2127);
      add(0, 2.15, -4.52, 2.1, 1.0, 0.05, GLASS, 'glass'); add(0, 2.62, -4.53, 1.5, 0.24, 0.05, 0xffb347, '', 'lamp'); add(0, 2.1, 4.52, 1.9, 0.7, 0.05, GLASS, 'glass');
    },
    len: [-4.6, 4.6], lights: { hz: -4.6, tz: 4.6, y: 0.9, x: 0.9, w: 0.4 },
    stats: { engine: 1, protection: 5, life: 5 }, handling: { speed: 0.72, accel: 0.5, steer: 0.62, grip: 0.8, mass: 4 },
  },
  police_patrol: {
    name: 'Patrouille', rarity: 'common', kind: 'car', color: 0x1d3a8a, base: 'sedan', police: true, siren: true,
    stats: { engine: 3, protection: 3, life: 3 }, handling: { speed: 1.05, accel: 1.05, steer: 1.05, grip: 1.05, mass: 1.1 },
    extras(add, S) {
      for (const s of [-1, 1]) add(s * (S.w / 2 + 0.012), 0.66, 0.25, 0.04, 0.34, 1.7, WHITE, 'door_' + (s < 0 ? 'l' : 'r'));
      add(0, 0.86, -0.9, 1.4, 0.03, 0.9, 0x0b0d12); lightBar(add, 1.37, 0.45);
    },
  },
  police_interceptor: {
    name: 'Intercepteur', rarity: 'epic', kind: 'car', color: 0x15171a, base: 'sport', police: true, siren: true,
    stats: { engine: 5, protection: 3, life: 2 }, handling: { speed: 1.22, accel: 1.25, steer: 1.12, grip: 1.15, mass: 1.0 },
    extras(add, S) {
      add(0, 0.82, -1.2, 0.12, 0.03, 1.8, WHITE); add(0, 0.835, 1.7, 0.12, 0.03, 0.5, WHITE);
      add(0, 0.42, -2.1, 1.7, 0.22, 0.16, TRIM, 'bumper_f'); lightBar(add, 1.14, 0.2, 0.8);
    },
  },
  police_swat: {
    name: 'Fourgon d’intervention', rarity: 'legendary', kind: 'car', color: 0x23262b, base: 'van', police: true, siren: true,
    stats: { engine: 3, protection: 5, life: 5 }, handling: { speed: 0.92, accel: 0.8, steer: 0.88, grip: 0.95, mass: 2 },
    extras(add, S) {
      for (const sx of [-1, 1]) { add(sx * 1.0, 1.2, 0.4, 0.03, 0.28, 2.6, WHITE); add(sx * 1.0, 0.7, 0.1, 0.03, 0.14, 3.9, 0xe6b730); }
      add(0, 0.5, -2.3, 2.0, 0.3, 0.2, TRIM, 'bumper_f'); lightBar(add, 1.84, -1.0, 1.1);
    },
  },
};
export const REGULAR_IDS = Object.keys(REGULAR);
