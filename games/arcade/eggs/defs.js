// Easter eggs : 24 cachettes dans le monde (une structure unique + un cube doré à toucher) et 14 exploits à réaliser.
// place : { build(G, x, z), h : hauteur du cube doré }. Les cachettes sont posées sur des cellules choisies par `spotFor` (mêmes à chaque partie).
// event : { watch(e) } — déclenché par un événement du jeu, voir eggs/index.js.
const GOLD = 0xfad24c, W = 0xf4f2e9, R = 0xe26858, B = 0x57b8f5, GR = 0x61b15b, DK = 0x23242a, SAND = 0xd4a96a, STONE = 0x9aa5a0;

// Chaque cachette = une plate-forme pleine (toit T) + une rampe d'accès qui y mène + un décor propre à l'œuf. Le cube doré flotte à T + 1,4 m :
// il faut donc MONTER sur la plate-forme (rampe) ou y sauter. `gap` > 0 : la rampe est séparée de la plate-forme, il faut franchir le vide.
function shrine(G, x, z, o) {
  const { T, w = 9, d = 9, col = STONE, gap = 0 } = o, len = Math.min(24, Math.max(10, T * 4.2));
  G.solid(x, z, w, d, T, col);
  G.ramp(x, z + d / 2 + gap + len / 2, 0, 7, len, T + (gap ? 0.7 : 0), GOLD);
  if (o.deco) o.deco(G, x, z, T, w, d);
}
const P = (id, name, T, reward, o, deco, extra) => ({ id, name, h: T + 1.4, reward, ...extra, build: (G, x, z) => shrine(G, x, z, { T, ...o, deco }) });
const top = (G, x, z, T, dx, dy, dz, w, h, d, c) => G.vb.box(x + dx, T + dy, z + dz, w, h, d, c);

export const PLACES = [
  P('pyramide', 'Pyramide dorée', 6, 1500, { w: 11, d: 11, col: SAND }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 0, 7, 0.8, 7, GOLD); top(G, x, z, T, 0, 0.8, 0, 4, 0.8, 4, SAND); }),
  P('vache', 'La vache perchée', 5, 1200, { w: 8, d: 8, col: W }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 1.8, 2.8, 1.2, 1.4, W); top(G, x, z, T, -1.4, 0.4, 1.8, 0.8, 0.8, 0.8, DK); top(G, x, z, T, 0, 0.4, 0.7, 1.4, 1.2, 1.2, W); }),
  P('ufo', 'Soucoupe en panne', 4, 2500, { w: 10, d: 10, col: 0x8fe4c2 }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 3.4, 5, 0.7, 2.4, 0xc9ced4); top(G, x, z, T, 0, 0.7, 3.4, 2.4, 1.0, 1.4, 0x9be8ff); }, { unlockVeh: 'monster' }),
  P('duck', 'Le gros canard', 5, 2000, { w: 8, d: 10, col: GOLD }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 3.4, 3.4, 2.4, 1.6, GOLD); top(G, x, z, T, 0, 1.2, 4.6, 1.6, 0.6, 1.1, 0xf08a2b); }, { unlockVeh: 'glacier' }),
  P('cart', 'Caddie égaré', 3, 1000, { w: 8, d: 8, col: 0xc9ced4, gap: 5 }, (G, x, z, T) => { G.quad(x, z, 24, 18, 0.09, 0x47d6fd); top(G, x, z, T, 0, 0, 3.2, 2, 0.6, 1.2, CHROME()); }, { unlockVeh: 'kart' }),
  P('chicken', 'Poulailler secret', 4, 1500, { w: 10, d: 8, col: 0xc9ced4 }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 0, 4, 1.4, 3, R); top(G, x, z, T, 0, 1.4, 0, 4.4, 0.5, 3.4, 0xb98a4e); }, { unlockChar: 'poulet' }),
  P('zombie', 'Cimetière', 3, 1500, { w: 8, d: 8, col: 0x7f8884 }, (G, x, z, T) => { for (let i = 0; i < 5; i++) { G.vb.box(x - 14 + (i % 3) * 5, 0, z - 8 - ((i / 3) | 0) * 4, 1.2, 1.6, 0.6, STONE); G.vb.box(x + 9 + (i % 3) * 4, 0, z - 7 - ((i / 3) | 0) * 4, 1.2, 1.4, 0.6, STONE); } }, { unlockChar: 'zombie' }),
  P('tour', 'La tour solitaire', 7, 1800, { w: 6, d: 6, col: 0xd8c3a5 }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 0, 7, 0.5, 7, DK); top(G, x, z, T, 2.8, 0.5, 2.8, 0.6, 1.4, 0.6, R); }),
  P('caisses', 'Le mur de caisses', 3, 1200, { w: 10, d: 8, col: 0xc29c68 }, (G, x, z) => { for (let i = -3; i <= 3; i++) G.prop('crate', x + i * 1.6, z + 9.5); }),
  P('menhirs', 'Cercle de menhirs', 3, 1000, { w: 7, d: 7, col: STONE }, (G, x, z) => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; G.solid(x + Math.cos(a) * 14, z - 4 + Math.sin(a) * 9, 1.8, 1.8, 4 + (i % 3), STONE); } }),
  P('phare', 'Phare rayé', 7, 1400, { w: 6, d: 6, col: R }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 0, 4, 1.2, 4, W); top(G, x, z, T, 0, 1.2, 0, 2.4, 1.0, 2.4, GOLD); }),
  P('roi', 'Statue du Roi Cubique', 4, 2000, { w: 7, d: 7, col: STONE }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 0, 2.6, 2.6, 1.8, GOLD); top(G, x, z, T, 0, 2.6, 0, 1.6, 1.6, 1.6, 0xf0c49a); top(G, x, z, T, 0, 4.2, 0, 2.0, 0.5, 2.0, GOLD); }),
  P('cible', 'La cible géante', 5, 1600, { w: 8, d: 8, col: R }, (G, x, z) => { for (let i = 0; i < 4; i++) G.quad(x, z - 6, 30 - i * 7, 20 - i * 4, 0.1 + i * 0.02, i % 2 ? W : R); }),
  P('montagnes', 'Montagnes russes', 6, 1500, { w: 8, d: 8, col: 0xe8d9b5, gap: 6 }, (G, x, z) => { G.ramp(x - 18, z - 14, 1, 7, 12, 3.4); G.ramp(x + 18, z - 14, 3, 7, 12, 3.4); }),
  P('bunker', 'Le bunker', 3, 1300, { w: 12, d: 9, col: 0x7f8884 }, (G, x, z) => { for (let i = 0; i < 6; i++) G.prop('barrel', x - 8 + (i % 3) * 1.6, z - 8 - ((i / 3) | 0) * 1.6); }),
  P('moulin', 'Moulin d’or', 6, 1500, { w: 5, d: 5, col: GOLD }, (G, x, z, T) => { top(G, x, z, T, 0, 0.4, -2.8, 9, 0.5, 0.3, GOLD); top(G, x, z, T, 0, -3.8, -2.8, 0.5, 9, 0.3, GOLD); }),
  P('arbre', 'L’arbre doré', 4, 1200, { w: 6, d: 6, col: 0x7a4a2a }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 0, 4.4, 1.4, 4.4, GOLD); top(G, x, z, T, 0, 1.4, 0, 2.6, 1.2, 2.6, 0xe0b94a); }),
  P('logo', 'Panneau RW', 4, 1100, { w: 8, d: 8, col: STONE }, (G, x, z) => letters(G, x - 6.5, z - 9, 0)),
  P('piscine', 'Piscine olympique', 3, 1300, { w: 7, d: 7, col: W, gap: 4 }, (G, x, z) => { G.quad(x + 18, z, 22, 14, 0.11, 0x47d6fd); G.use(x + 18, z, 22, 14); }),
  P('escalier', 'Escalier de rampes', 7, 1700, { w: 9, d: 9, col: 0xd8c3a5 }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 0, 6, 0.4, 6, GOLD); }),
  P('dino', 'Dinosaure de blocs', 4, 1400, { w: 6, d: 12, col: GR }, (G, x, z, T) => { top(G, x, z, T, 0, 0, -3.6, 2.6, 2.2, 2.6, GR); top(G, x, z, T, 0, 1.4, -5.6, 2, 1.2, 2.4, GR); for (let i = 0; i < 4; i++) top(G, x, z, T, 0, 0, i * 1.6 - 1.4, 0.5, 1.1, 0.8, 0x3f8a4a); }),
  P('sphinx', 'Le sphinx', 4, 1600, { w: 8, d: 14, col: SAND }, (G, x, z, T) => { top(G, x, z, T, 0, 0, -5, 3.4, 3.6, 3.4, 0xf0c49a); top(G, x, z, T, 0, 3.6, -5, 4.6, 0.4, 4.6, B); }),
  P('fusee', 'La fusée', 7, 2200, { w: 6, d: 6, col: W }, (G, x, z, T) => { top(G, x, z, T, 0, 0, 0, 2.4, 3.2, 2.4, R); top(G, x, z, T, 0, 3.2, 0, 1.4, 1.6, 1.4, R); }),
  P('trone', 'Le trône', 3, 1200, { w: 7, d: 6, col: 0x7657c6 }, (G, x, z, T) => { top(G, x, z, T, 0, 0, -2.2, 6, 4.4, 1.2, 0x7657c6); top(G, x, z, T, -2.8, 0, 0, 0.8, 2.4, 3.6, 0x7657c6); top(G, x, z, T, 2.8, 0, 0, 0.8, 2.4, 3.6, 0x7657c6); }),
];
function CHROME() { return 0xc9ced4; }
const letters = (G, x, z, y) => { const v = G.vb; for (const [dx, dy, w, h] of [[0, 0, 1, 6], [1, 5, 2, 1], [3, 3.5, 1, 2.5], [1, 3, 2, 1], [2, 0.5, 1, 2.5]]) v.box(x + dx * 1.2, y + dy, z, w * 1.2, h, 0.8, GOLD); for (const [dx, dy, w, h] of [[7, 0, 1, 6], [8, 0, 1, 2], [9, 2, 1, 3], [10, 0, 1, 2], [11, 0, 1, 6]]) v.box(x + dx * 1.2, y + dy, z, w * 1.2, h, 0.8, R); };

// Exploits : détectés par eggs/index.js à partir des événements du jeu.
export const EVENTS = [
  { id: 'recul', name: 'Marche arrière enragée', hint: 'Recule sur 300 m sans t\'arrêter.', reward: 800 },
  { id: 'pause', name: 'Pause café', hint: 'Reste immobile 45 s au volant, sans être recherché.', reward: 600 },
  { id: 'drift200', name: 'Roi du dérapage', hint: 'Dérape sur 200 m d\'affilée.', reward: 900 },
  { id: 'saut60', name: 'Saut de l\'ange', hint: 'Franchis 60 m en un seul saut.', reward: 1000 },
  { id: 'vrille', name: 'Toupie', hint: 'Fais 2 tours complets en l\'air.', reward: 900 },
  { id: 'pacifiste', name: 'Pacifiste', hint: 'Tiens 150 s sans rien détruire.', reward: 700 },
  { id: 'carambolage', name: 'Carambolage', hint: 'Détruis 5 véhicules d\'une seule explosion.', reward: 1500 },
  { id: 'pied', name: 'Marcheur', hint: 'Marche 400 m à pied.', reward: 700 },
  { id: 'pompiers', name: 'Feu d\'artifice', hint: 'Fais sauter 3 pompes en 6 s.', reward: 1200 },
  { id: 'trio', name: 'Toits en série', hint: 'Atterris 3 fois sur un toit dans la même partie.', reward: 1200 },
  { id: 'monde', name: 'Tour du monde', hint: 'Visite les 6 biomes en une partie.', reward: 2000 },
  { id: 'max', name: 'Public numéro un', hint: 'Atteins 6 étoiles.', reward: 2500 },
  { id: 'nitro20', name: 'Bouffée d’air', hint: 'Vide toute ta jauge de nitro d\'un seul coup.', reward: 800 },
  { id: 'sansfrein', name: 'Sans freins', hint: 'Roule à plus de 100 km/h pendant 60 s.', reward: 1000 },
  { id: 'strike', name: 'Strike !', hint: 'Renverse les 10 quilles géantes d\'un seul passage.', reward: 900 },
  { id: 'cartons', name: 'Carton plein', hint: 'Fais s\'écrouler 8 piles dans la même partie.', reward: 800 },
  { id: 'tirelire', name: 'Cochon doré', hint: 'Casse la tirelire géante. Elle est rare.', reward: 1500 },
];
export const EGG_TOTAL = PLACES.length + EVENTS.length;

/** Cellule de chaque cachette : spirale dorée autour du départ, en évitant la mer et le centre. Pur et fixe. */
export function spotFor(i, biomeOf) {
  const ang = i * 2.399963, rad = 7 + i * 1.7;
  let cx = Math.round(Math.cos(ang) * rad), cz = Math.round(Math.sin(ang) * rad);
  for (let k = 0; k < 30 && biomeOf(cx, cz).id === 'sea'; k++) { cx += 1; }
  return [cx, cz];
}
