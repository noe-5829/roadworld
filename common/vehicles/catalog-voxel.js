// Originaux « blocs » pour Arcade : 15 silhouettes dessinées pour Road World (noms et formes originaux, rien repris d'un autre jeu).
// Tout est construit en boîtes à couleurs plates. `parts(add, S)` : add(x, y, z, w, h, d, hex, tag?, layer?) ; S.hex = couleur de la carrosserie.
// `pieces` : éléments mobiles (rotor, tourelle…) = boîtes autour d'un pivot, animées par le moteur du véhicule.
const GLASS = 0x0f1b28, TRIM = 0x15171a, STEEL = 0x8d9499, OLIVE = 0x5b7a3a, DARK = 0x23262b, WHITE = 0xf2f2ec, YEL = 0xfad24c;

export const ORIGINALS = {
  heli_police: {
    eye: [-0.4, 1.8, -1.0],
    name: 'Hélico Faucon', rarity: 'legendary', kind: 'heli', color: 0x1d3a8a, w: 1.9, len: [-2.2, 4.8], wheels: [], hood: false, door: false, bumper: false, flyHeight: 11,
    lights: { hz: -2.2, tz: 4.86, y: 1.6, x: 0.16, w: 0.14 },                           // feux au bout de la queue et au nez (plus de feux qui flottent sous la poutre)
    parts(add, S) {
      add(0, 1.4, -0.1, 1.8, 1.2, 3.2, S.hex, '', 'paint');                    // cabine
      add(0, 1.3, -2.0, 1.4, 0.9, 0.9, GLASS, 'glass'); add(0, 1.55, -1.7, 1.6, 0.7, 0.5, GLASS, 'glass');
      add(0, 1.55, 3.0, 0.5, 0.45, 3.4, S.hex, '', 'paint');                  // poutre de queue
      add(0, 2.35, 4.6, 0.12, 1.3, 0.8, S.hex, '', 'paint'); add(0, 1.85, 4.3, 1.3, 0.08, 0.6, S.hex, '', 'paint');
      for (const sx of [-1, 1]) { add(sx * 0.9, 0.18, -0.2, 0.12, 0.12, 3.6, TRIM); add(sx * 0.7, 0.62, -1.0, 0.1, 0.9, 0.1, TRIM); add(sx * 0.7, 0.62, 0.8, 0.1, 0.9, 0.1, TRIM); }
      add(0, 2.12, -0.1, 0.5, 0.28, 0.9, DARK); add(-0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 0xff2a2a, 'siren_a', 'lamp'); add(0.3, 2.3, 0.8, 0.3, 0.1, 0.2, 0x2a4aff, 'siren_b', 'lamp');
      add(0, 0.85, -1.9, 0.3, 0.25, 0.3, 0xfff6d5, 'head', 'lamp');             // projecteur
      add(-0.5, 1.0, 1.0, 0.04, 0.5, 0.9, WHITE); add(0.5, 1.0, 1.0, 0.04, 0.5, 0.9, WHITE);
    },
    pieces: [
      { name: 'rotor', pivot: [0, 2.3, -0.1], spin: 'y', rate: 38, disc: 3.85, parts(add) {                      // rotor principal : moyeu, mât, 4 pales effilées (deux paires croisées) ; le disque flou apparaît à vitesse de vol
        add(0, 0.0, 0, 0.14, 0.22, 0.14, DARK); add(0, 0.12, 0, 0.42, 0.14, 0.42, DARK); add(0, 0.2, 0, 0.2, 0.08, 0.2, 0x6b7078);
        for (const [w, d] of [[3.7, 0.34], [0.34, 3.7]]) for (const sg of [-1, 1]) { add(sg * (w > d ? 2.05 : 0) , 0.12, sg * (w > d ? 0 : 2.05), w, 0.05, d, 0x3a3d42); add(sg * (w > d ? 3.7 : 0), 0.12, sg * (w > d ? 0 : 3.7), w > d ? 0.5 : 0.3, 0.05, w > d ? 0.2 : 0.5, 0xd6231b); }   // pointes rouges
      } },
      { name: 'rotor_tail', pivot: [0.12, 2.35, 4.7], spin: 'x', rate: 45, disc: 0.78, parts(add) { add(0.04, 0, 0, 0.1, 0.16, 0.16, DARK); add(0.07, 0, 0, 0.04, 1.5, 0.12, 0x3a3d42); add(0.07, 0, 0, 0.04, 0.12, 1.5, 0x3a3d42); } },
    ],
    stats: { engine: 5, protection: 2, life: 3 }, handling: { speed: 1, accel: 1, steer: 1, grip: 1, mass: 2 },
  },
  char: {
    eye: [0, 2.45, 0.2],
    name: 'Char Mastodonte', rarity: 'legendary', kind: 'tank', color: OLIVE, w: 3.0, len: [-2.9, 2.9], wheels: [], hood: false, door: false, tracks: 1.55,
    parts(add, S) {
      add(0, 0.95, 0, 2.5, 0.8, 5.2, S.hex, '', 'paint'); add(0, 1.4, -1.9, 2.3, 0.4, 1.2, S.hex, '', 'paint');
      for (const sx of [-1, 1]) { add(sx * 1.55, 0.55, 0, 0.8, 1.1, 5.8, TRIM); add(sx * 1.55, 1.18, -2.7, 0.8, 0.3, 0.5, DARK); add(sx * 1.55, 1.18, 2.7, 0.8, 0.3, 0.5, DARK); for (let i = 0; i < 5; i++) add(sx * 1.97, 0.55, -2.2 + i * 1.1, 0.06, 0.7, 0.7, STEEL); }
      add(0, 0.4, 3.0, 2.4, 0.3, 0.2, TRIM, 'bumper_r'); add(0, 0.55, -3.0, 2.4, 0.5, 0.2, TRIM, 'bumper_f');
      add(-0.7, 1.0, -2.95, 0.4, 0.2, 0.06, 0xfff6d5, 'head', 'lamp'); add(0.7, 1.0, -2.95, 0.4, 0.2, 0.06, 0xfff6d5, 'head', 'lamp');
      add(-0.7, 1.0, 2.62, 0.4, 0.2, 0.06, 0xc41c1c, 'tail', 'lamp'); add(0.7, 1.0, 2.62, 0.4, 0.2, 0.06, 0xc41c1c, 'tail', 'lamp');
    },
    pieces: [{ name: 'turret', pivot: [0, 1.4, 0.2], spin: 'aim', parts(add) { add(0, 0.35, 0, 1.8, 0.7, 2.1, 0x4a6630); add(0, 0.4, -2.3, 0.28, 0.28, 3.0, DARK); add(0, 0.9, 0.3, 0.6, 0.25, 0.6, 0x3a5226); } }],
    stats: { engine: 1, protection: 5, life: 5 }, handling: { speed: 0.3, accel: 0.5, steer: 1, grip: 1, mass: 8 },
  },
  camion_militaire: {
    eye: [-0.55, 2.35, -3.5],
    name: 'Camion Convoi', rarity: 'epic', kind: 'car', color: OLIVE, w: 2.3, sill: 0.6, wheelR: 0.55, track: 1.05, axles: [-3.0, 0.5, 2.3], len: [-4.1, 3.9], hood: false, door: false,
    parts(add, S) {
      add(0, 1.2, -3.1, 2.2, 1.4, 1.9, S.hex, '', 'paint'); add(0, 1.55, -4.0, 2.2, 0.9, 0.3, S.hex, '', 'paint'); add(0, 1.85, -3.05, 1.9, 0.6, 1.6, GLASS, 'glass');
      add(0, 1.85, 0.8, 2.3, 1.9, 5.8, 0xb7ae8a); add(0, 0.8, 0.5, 2.0, 0.4, 7.2, TRIM);
      add(0, 2.9, 0.8, 2.1, 0.2, 5.5, 0xa39a78);
    },
    lights: { hz: -4.1, tz: 3.9, y: 1.0, x: 0.8, w: 0.3 }, stats: { engine: 2, protection: 4, life: 4 }, handling: { speed: 0.78, accel: 0.6, steer: 0.72, grip: 0.9, mass: 3 },
  },
  buggy: {
    eye: [-0.3, 1.35, 0.25],
    name: 'Buggy des Dunes', rarity: 'rare', kind: 'car', color: 0xe67e22, w: 1.7, sill: 0.35, wheelR: 0.5, track: 0.95, axles: [-1.3, 1.3], len: [-1.9, 2.0], hood: true, door: false,
    parts(add, S) {
      add(0, 0.55, -0.1, 1.2, 0.35, 3.4, S.hex, '', 'paint'); add(0, 0.72, -1.4, 1.0, 0.15, 1.0, S.hex, 'hood', 'paint');
      add(0, 0.9, 0.35, 0.8, 0.5, 0.2, TRIM); add(0, 0.75, 0.6, 0.8, 0.12, 0.6, 0x2c3038);
      for (const sx of [-1, 1]) { add(sx * 0.62, 1.2, -0.25, 0.08, 1.1, 0.08, DARK); add(sx * 0.62, 1.2, 1.15, 0.08, 1.1, 0.08, DARK); add(sx * 0.62, 1.72, 0.45, 0.08, 0.08, 1.5, DARK); }
      add(0, 1.0, -0.55, 0.9, 0.08, 0.08, TRIM); add(0, 0.9, 1.7, 1.3, 0.3, 0.3, DARK, 'bumper_r');
    },
    lights: { hz: -1.95, tz: 1.85, y: 0.62, x: 0.38, w: 0.28 }, stats: { engine: 4, protection: 1, life: 2 }, handling: { speed: 1.05, accel: 1.15, steer: 1.15, grip: 1.1, mass: 0.7 },
  },
  moto: {
    eye: [0, 2.0, 0.05],
    name: 'Moto Furtive', rarity: 'common', kind: 'car', bike: true, color: 0xe26858, w: 0.55, sill: 0.45, wheelR: 0.4, wheelW: 0.2, track: 0, axles: [-0.95, 0.95], len: [-1.5, 1.5], hood: false, door: false, bumper: false,
    parts(add, S) {
      add(0, 0.7, 0.05, 0.26, 0.2, 1.4, DARK); add(0, 0.62, 0.0, 0.4, 0.42, 0.5, 0x4a4e57); add(0.2, 0.36, 0.8, 0.1, 0.1, 0.9, STEEL);        // cadre, moteur, échappement
      add(0, 1.0, -0.4, 0.4, 0.3, 0.62, S.hex, '', 'paint'); add(0, 0.92, 0.5, 0.34, 0.12, 0.8, 0x2c3038); add(0, 0.86, 1.02, 0.3, 0.06, 0.5, S.hex, '', 'paint');   // réservoir, selle, garde-boue
      add(0, 0.75, -0.95, 0.1, 0.9, 0.12, STEEL); add(0, 1.22, -0.85, 0.9, 0.07, 0.07, TRIM); add(0, 1.08, -1.05, 0.3, 0.3, 0.2, 0xd5d9de);        // fourche, guidon, phare
      for (const sx of [-1, 1]) { add(sx * 0.15, 1.0, 0.25, 0.14, 0.5, 0.34, 0x1d3a8a); add(sx * 0.3, 1.36, -0.4, 0.1, 0.12, 0.85, 0xc0392b); }     // jambes et bras du pilote
      add(0, 1.52, 0.1, 0.4, 0.6, 0.3, 0xc0392b); add(0, 2.0, 0.0, 0.36, 0.36, 0.36, 0x23262b); add(0, 1.98, -0.19, 0.3, 0.12, 0.04, GLASS);        // buste, casque, visière
    },
    lights: { hz: -1.0, tz: 1.3, y: 0.9, x: 0.0, w: 0.2 }, stats: { engine: 4, protection: 1, life: 1 }, handling: { speed: 1.12, accel: 1.2, steer: 1.4, grip: 1.0, mass: 0.35 },
  },
  tracteur: {
    eye: [-0.1, 2.3, 0.9],
    name: 'Tracteur Costaud', rarity: 'common', kind: 'car', color: 0x61b15b, w: 2.2, sill: 0.7, wheelR: 0.5, track: 1.15, axles: [-1.6, 1.4], rear: 0.95, len: [-2.6, 2.4], hood: true, door: false,
    parts(add, S) {
      add(0, 1.3, -1.6, 1.1, 0.9, 2.0, S.hex, 'hood', 'paint'); add(0, 1.8, 1.0, 1.7, 0.1, 1.8, S.hex, '', 'paint');
      add(0, 1.15, 0.9, 1.5, 0.6, 2.2, S.hex, '', 'paint'); for (const sx of [-1, 1]) { add(sx * 0.8, 2.2, 0.3, 0.1, 0.9, 0.1, DARK); add(sx * 0.8, 2.2, 1.7, 0.1, 0.9, 0.1, DARK); }
      add(0, 1.6, 1.0, 1.3, 0.5, 1.3, GLASS, 'glass'); add(-0.45, 2.3, -1.9, 0.14, 1.0, 0.14, TRIM);
    },
    lights: { hz: -2.6, tz: 2.1, y: 1.4, x: 0.4, w: 0.3 }, stats: { engine: 1, protection: 3, life: 4 }, handling: { speed: 0.55, accel: 0.55, steer: 0.9, grip: 1, mass: 3 },
  },
  bulldozer: {
    eye: [0, 2.5, 0.6],
    name: 'Bouteur Rasoir', rarity: 'epic', kind: 'tank', color: YEL, w: 3.0, len: [-3.6, 2.6], wheels: [], hood: false, door: false, tracks: 1.35,
    parts(add, S) {
      add(0, 1.1, -0.3, 1.8, 0.9, 3.2, S.hex, '', 'paint'); add(0, 1.9, 0.8, 1.6, 1.1, 1.8, S.hex, '', 'paint'); add(0, 2.0, 0.55, 1.4, 0.7, 1.3, GLASS, 'glass'); add(0, 2.55, 0.8, 1.8, 0.1, 2.0, DARK);
      for (const sx of [-1, 1]) { add(sx * 1.35, 0.55, 0.2, 0.7, 1.1, 4.8, TRIM); add(sx * 1.2, 1.0, -1.9, 0.18, 0.18, 2.0, DARK); }
      add(0, 0.95, -3.2, 3.3, 1.3, 0.35, DARK, 'bumper_f'); add(0, 0.4, -3.35, 3.3, 0.15, 0.2, STEEL);
      add(0.6, 2.4, -0.4, 0.14, 0.9, 0.14, TRIM);
    },
    stats: { engine: 2, protection: 5, life: 5 }, handling: { speed: 0.3, accel: 0.5, steer: 1, grip: 1, mass: 8 },
  },
  camion_pompiers: {
    eye: [-0.55, 2.45, -3.5],
    name: 'Camion Lance-Flammes', rarity: 'epic', kind: 'car', color: 0xd6231b, w: 2.4, sill: 0.55, wheelR: 0.52, track: 1.05, axles: [-2.9, 0.4, 2.2], len: [-4.2, 4.2], hood: false, door: false, siren: true,
    parts(add, S) {
      add(0, 1.55, -3.2, 2.3, 1.9, 1.9, S.hex, '', 'paint'); add(0, 1.95, -3.73, 2.0, 0.8, 0.96, GLASS, 'glass'); add(0, 1.5, 0.8, 2.4, 1.5, 6.4, S.hex, '', 'paint');
      add(0, 0.8, 0.4, 2.2, 0.4, 8.2, TRIM); for (const sx of [-1, 1]) { add(sx * 1.21, 1.5, 0.8, 0.05, 0.3, 6.2, WHITE); add(sx * 1.21, 0.95, -3.2, 0.05, 0.25, 1.8, WHITE); }
      add(0, 2.45, 1.2, 0.5, 0.18, 5.6, STEEL); for (let i = 0; i < 7; i++) add(0, 2.6, -1.4 + i * 0.8, 0.9, 0.06, 0.08, STEEL);
      add(0, 2.55, -3.1, 1.6, 0.08, 0.3, TRIM); add(-0.4, 2.65, -3.1, 0.6, 0.1, 0.24, 0xff2a2a, 'siren_a', 'lamp'); add(0.4, 2.65, -3.1, 0.6, 0.1, 0.24, 0x2a4aff, 'siren_b', 'lamp');
    },
    lights: { hz: -4.2, tz: 4.2, y: 0.9, x: 0.85, w: 0.4 }, stats: { engine: 2, protection: 4, life: 5 }, handling: { speed: 0.8, accel: 0.6, steer: 0.7, grip: 0.85, mass: 4 },
  },
  citerne: {
    eye: [-0.55, 2.35, -3.7],
    name: 'Citerne Bonbonne', rarity: 'rare', kind: 'car', color: 0x57b8f5, w: 2.4, sill: 0.55, wheelR: 0.5, track: 1.05, axles: [-3.4, 0.9, 2.7], len: [-4.6, 4.2], hood: false, door: false,
    parts(add, S) {
      add(0, 1.55, -3.6, 2.2, 1.7, 1.7, S.hex, '', 'paint'); add(0, 1.9, -4.5, 1.9, 0.7, 0.12, GLASS, 'glass');
      add(0, 0.8, 0.4, 2.0, 0.4, 8.4, TRIM);
      add(0, 1.55, 1.0, 1.7, 1.9, 6.2, STEEL); add(0, 2.2, 1.0, 1.3, 1.3, 6.2, 0xb4bcc2); add(0, 1.0, 1.0, 1.9, 0.4, 6.0, 0x6b7378);
      add(0, 2.95, 0.4, 0.5, 0.25, 0.6, TRIM); add(0, 2.2, 4.15, 0.7, 0.7, 0.1, 0xe2461a);
    },
    lights: { hz: -4.6, tz: 4.2, y: 0.9, x: 0.85, w: 0.4 }, stats: { engine: 2, protection: 3, life: 4 }, handling: { speed: 0.78, accel: 0.55, steer: 0.68, grip: 0.8, mass: 5 },
  },
  limousine: {
    name: 'Limousine Gala', rarity: 'epic', kind: 'car', color: 0x15171a, w: 1.9, sill: 0.34, wheelR: 0.36, track: 0.95, axles: [-2.4, 2.4], len: [-3.4, 3.4],
    body: [[-3.3, 0.58], [-3.1, 0.78], [-2.3, 0.86], [3.0, 0.86], [3.3, 0.72], [3.35, 0.5]], cabin: [[-1.3, 0.88], [-0.8, 1.28], [2.5, 1.3], [2.9, 0.88]], cabW: 1.64,
    stats: { engine: 3, protection: 3, life: 3 }, handling: { speed: 0.98, accel: 0.85, steer: 0.8, grip: 0.95, mass: 1.6 },
    extras(add, S) { add(0, 1.3, -0.4, 0.08, 0.15, 0.6, YEL); },
  },
  monster: {
    eye: [-0.45, 3.0, 0.7],
    name: 'Monstre Écrase-Tout', rarity: 'legendary', kind: 'car', color: 0x7657c6, w: 2.3, sill: 1.1, wheelR: 1.0, wheelW: 0.8, track: 1.5, axles: [-2.0, 2.0], len: [-3.0, 3.0], hood: false, door: false,
    parts(add, S) {
      add(0, 1.4, 0, 1.8, 0.5, 5.6, TRIM); add(0, 2.0, 0.2, 2.2, 1.0, 4.8, S.hex, '', 'paint'); add(0, 2.3, -2.6, 2.0, 0.6, 1.0, S.hex, 'hood', 'paint');
      add(0, 2.7, 0.8, 1.9, 0.8, 1.9, GLASS, 'glass'); add(0, 3.15, 0.8, 2.0, 0.14, 2.0, S.hex, '', 'paint');
      for (const sx of [-1, 1]) { add(sx * 1.0, 1.1, -2.0, 0.14, 1.0, 0.14, STEEL); add(sx * 1.0, 1.1, 2.0, 0.14, 1.0, 0.14, STEEL); }
      add(0, 1.7, -3.1, 2.1, 0.3, 0.2, DARK, 'bumper_f'); add(0, 1.7, 3.0, 2.1, 0.3, 0.2, DARK, 'bumper_r');
    },
    lights: { hz: -3.0, tz: 3.0, y: 2.2, x: 0.7, w: 0.4 }, stats: { engine: 4, protection: 4, life: 5 }, handling: { speed: 0.9, accel: 0.9, steer: 1.0, grip: 0.9, mass: 3 },
  },
  kart: {
    eye: [0, 1.1, 0.3],
    name: 'Kart Moustique', rarity: 'common', kind: 'car', color: 0xfad24c, w: 1.1, sill: 0.2, wheelR: 0.26, wheelW: 0.24, track: 0.6, axles: [-0.7, 0.7], len: [-1.35, 1.3], hood: false, door: false,
    parts(add, S) {
      add(0, 0.3, 0.05, 1.0, 0.12, 2.2, S.hex, '', 'paint');                                   // plancher
      add(0, 0.44, -0.85, 0.66, 0.22, 0.8, S.hex, 'hood', 'paint'); add(0, 0.36, -1.22, 0.9, 0.12, 0.3, S.hex, '', 'paint');   // museau et aileron avant
      add(0, 0.5, -1.2, 0.36, 0.2, 0.05, WHITE); add(0, 0.5, -1.23, 0.12, 0.12, 0.03, 0x15161a);        // plaque de numéro
      for (const sx of [-1, 1]) { add(sx * 0.55, 0.44, 0.05, 0.22, 0.3, 1.1, S.hex, '', 'paint'); add(sx * 0.55, 0.44, 0.05, 0.24, 0.08, 1.12, DARK); }   // pontons
      add(0, 0.32, -1.38, 1.14, 0.14, 0.1, DARK, 'bumper_f'); add(0, 0.34, 1.22, 1.1, 0.16, 0.12, DARK, 'bumper_r');
      add(0, 0.6, 0.85, 0.56, 0.4, 0.5, 0x3a3d44); add(0.2, 0.84, 0.95, 0.1, 0.22, 0.1, STEEL);         // moteur + échappement
      add(0, 0.5, 0.3, 0.5, 0.1, 0.5, 0x2c3038); add(0, 0.82, 0.58, 0.5, 0.5, 0.1, 0x2c3038);           // siège
      add(0, 0.7, -0.35, 0.06, 0.36, 0.06, TRIM); add(0, 0.9, -0.42, 0.36, 0.05, 0.05, TRIM); add(0, 0.9, -0.42, 0.05, 0.05, 0.3, TRIM);   // volant
      add(0, 0.98, 0.34, 0.34, 0.4, 0.22, 0xc0392b); add(0, 1.34, 0.34, 0.3, 0.3, 0.3, 0xe0ac69); add(0, 1.56, 0.34, 0.36, 0.2, 0.36, 0x16181b); add(0, 1.4, 0.14, 0.26, 0.1, 0.04, GLASS);   // pilote casqué
    },
    lights: { hz: -1.3, tz: 1.3, y: 0.46, x: 0.28, w: 0.2 }, stats: { engine: 2, protection: 1, life: 1 }, handling: { speed: 0.8, accel: 1.1, steer: 1.3, grip: 1.2, mass: 0.3 },
  },
  blinde: {
    eye: [-0.5, 2.5, -3.0],
    name: 'Blindé Rempart', rarity: 'epic', kind: 'car', color: 0x6b7378, w: 2.6, sill: 0.6, wheelR: 0.6, track: 1.2, axles: [-2.4, 0, 2.4], len: [-3.9, 3.8], hood: false, door: false,
    parts(add, S) {
      add(0, 1.4, 0, 2.5, 1.2, 7.4, S.hex, '', 'paint'); add(0, 1.2, -3.6, 2.3, 0.8, 0.5, S.hex, '', 'paint'); add(0, 2.2, -1.2, 2.4, 0.5, 3.6, S.hex, '', 'paint');
      add(0, 2.0, -3.2, 2.0, 0.4, 0.1, GLASS, 'glass'); for (const sx of [-1, 1]) add(sx * 1.27, 1.9, -0.6, 0.04, 0.3, 0.5, GLASS, 'glass');
      add(0, 0.85, 0, 2.2, 0.4, 7.6, TRIM); add(0, 2.65, 0.4, 0.9, 0.3, 0.9, DARK); add(0, 2.65, -0.2, 0.14, 0.14, 1.4, TRIM);
    },
    lights: { hz: -3.9, tz: 3.8, y: 1.0, x: 0.9, w: 0.4 }, stats: { engine: 2, protection: 5, life: 5 }, handling: { speed: 0.82, accel: 0.65, steer: 0.75, grip: 0.9, mass: 5 },
  },
  bolide: {
    eye: [0, 1.2, 0.4],
    name: 'Bolide Éclair', rarity: 'legendary', kind: 'car', color: 0xe26858, w: 1.5, sill: 0.25, wheelR: 0.38, wheelW: 0.45, track: 0.95, axles: [-1.6, 1.4], len: [-2.5, 2.4], hood: true, door: false,
    parts(add, S) {
      add(0, 0.45, -0.2, 0.7, 0.35, 3.6, S.hex, '', 'paint'); add(0, 0.5, -1.6, 0.5, 0.2, 1.4, S.hex, 'hood', 'paint'); add(0, 0.75, 0.2, 0.5, 0.35, 0.8, S.hex, '', 'paint');
      add(0, 0.95, 0.4, 0.4, 0.3, 0.3, 0xe0ac69); add(0, 1.12, 0.4, 0.46, 0.18, 0.46, 0x16181b);
      add(0, 0.3, -2.35, 1.9, 0.08, 0.5, DARK, 'bumper_f'); add(0, 0.95, 2.15, 1.6, 0.08, 0.5, DARK, 'bumper_r'); for (const sx of [-1, 1]) add(sx * 0.7, 0.75, 2.15, 0.06, 0.45, 0.4, DARK);
      add(0, 0.6, 1.5, 0.5, 0.4, 0.8, 0x2c3038);
    },
    lights: { hz: -2.0, tz: 2.0, y: 0.5, x: 0.2, w: 0.16 }, stats: { engine: 5, protection: 1, life: 1 }, handling: { speed: 1.3, accel: 1.35, steer: 1.2, grip: 1.25, mass: 0.5 },
  },
  glacier: {
    eye: [-0.4, 1.9, -1.2],
    name: 'Camion à Glaces', rarity: 'rare', kind: 'car', color: 0xf4a6c0, w: 2.0, sill: 0.35, wheelR: 0.38, track: 0.98, axles: [-1.5, 1.5], len: [-2.5, 2.5], hood: false, door: false,
    parts(add, S) {
      add(0, 1.2, -0.2, 2.0, 1.7, 4.0, S.hex, '', 'paint'); add(0, 0.75, -2.0, 1.9, 0.9, 0.9, S.hex, '', 'paint'); add(0, 1.6, -1.7, 1.7, 0.7, 0.1, GLASS, 'glass');
      add(0.99, 1.5, 0.3, 0.05, 0.7, 1.6, WHITE); add(1.15, 1.2, 0.3, 0.3, 0.06, 1.7, 0xe2461a);
      for (let i = 0; i < 5; i++) add(0, 2.2 + i * 0.12, 0.2, 2.1, 0.12, 4.1, i % 2 ? WHITE : 0xe26858);
      add(0, 2.95, 0.2, 0.5, 0.5, 0.5, 0xf1c27d); add(0, 3.35, 0.2, 0.4, 0.35, 0.4, 0xc68642); add(0, 3.65, 0.2, 0.2, 0.2, 0.2, 0xc0392b);
    },
    lights: { hz: -2.5, tz: 2.5, y: 0.7, x: 0.7, w: 0.34 }, stats: { engine: 1, protection: 2, life: 3 }, handling: { speed: 0.85, accel: 0.75, steer: 0.9, grip: 0.9, mass: 1.7 },
  },
};
export const ORIGINAL_IDS = Object.keys(ORIGINALS);
