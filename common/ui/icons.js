// Pictogrammes en pixels (dessinés pour Road World, originaux) : chaque icône est une grille de « X ».
// icon('heart') → chaîne SVG (fill = currentColor, bords nets). Pas d'image, pas de police d'icônes.
const G = {
  heart: ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'],
  engine: ['..XXXX....', '..XXXX....', 'XXXXXXXXX.', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XXXXXXXXX.', '..XXXXX...'],
  shield: ['XXXXXXXX', 'XXXXXXXX', 'XXX..XXX', 'XXX..XXX', 'XXXXXXXX', '.XXXXXX.', '.XXXXXX.', '..XXXX..', '...XX...'],
  play: ['XX.....', 'XXXX...', 'XXXXXX.', 'XXXXXXXX', 'XXXXXXXXX', 'XXXXXXXX', 'XXXXXX.', 'XXXX...', 'XX.....'],
  back: ['.....XX', '...XXXX', '.XXXXXX', 'XXXXXXXX', 'XXXXXXXXX', 'XXXXXXXX', '.XXXXXX', '...XXXX', '.....XX'],
  lock: ['..XXXXXX..', '.XX....XX.', '.XX....XX.', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXXXXXXXX', 'XXXXXXXXXX'],
  car: ['....XXXXX....', '...XXXXXXX...', '..XXXXXXXXX..', 'XXXXXXXXXXXXX', 'XXXXXXXXXXXXX', 'XXXXXXXXXXXXX', '.XXX.....XXX.', '..X.......X..'],
  cart: ['XX.........', '.X.........', '.XXXXXXXXXX', '..XXXXXXXX.', '..XXXXXXXX.', '...XXXXXX..', '...XXXXXX..', '...........', '...XX..XX..'],
  bolt: ['....XXX', '...XXX.', '..XXX..', '.XXXXXX', 'XXXXXX.', '..XXX..', '.XX....', 'XX.....'],
  flame: ['....X...', '...XX...', '..XXX.X.', '.XXXXXXX', '.XXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..'],
  jump: ['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', '...XXX...', '...XXX...', '...XXX...', '.XXXXXXX.'],
  exit: ['XXXXX....', 'X...X.X..', 'X...X.XX.', 'X...XXXXX', 'X...XXXXX', 'X...X.XX.', 'X...X.X..', 'XXXXX....'],
  siren: ['...XXX...', '..XXXXX..', '.XXXXXXX.', '.XXXXXXX.', 'XXXXXXXXX', 'XXXXXXXXX'],
  note: ['XXXXXXXXXX', 'X.XXXXXX.X', 'X.XX..XX.X', 'X.XXXXXX.X', 'X.XXXXXX.X', 'XXXXXXXXXX'],
  gear: ['...XX...', 'X.XXXX.X', '.XXXXXX.', 'XXX..XXX', 'XXX..XXX', '.XXXXXX.', 'X.XXXX.X', '...XX...'],
  key: ['.XXX......', 'X...X.....', 'X...XXXXXX', 'X...X.X.X.', '.XXX......'],
  star: ['....X....', '....X....', '...XXX...', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '.XXX.XXX.', '.XX...XX.'],
  fire: ['..XXX..', '.XXXXX.', '.XXXXX.', '.XXXXX.', 'XXXXXXX', 'XXXXXXX', 'XXXXXXX'],
  camera: ['..XXX...', 'XXXXXXXX', 'X.XXX..X', 'X.X.X..X', 'X.XXX..X', 'XXXXXXXX'],
  check: ['.......X', '......XX', 'X....XX.', 'XX..XX..', '.XXXX...', '..XX....'],
  cross: ['XX....XX', 'XXX..XXX', '.XXXXXX.', '..XXXX..', '.XXXXXX.', 'XXX..XXX', 'XX....XX'],
  pin: ['..XXXX..', '.XXXXXX.', '.XX..XX.', '.XXXXXX.', '..XXXX..', '..XXXX..', '...XX...', '...XX...'],
};
export const iconNames = Object.keys(G);
const cache = new Map();
/** Renvoie la chaîne SVG de l'icône (mise en cache). */
export function icon(name, cls = 'rw-ico') {
  const key = name + cls;
  let s = cache.get(key);
  if (s) return s;
  const g = G[name] || G.star, w = Math.max(...g.map((r) => r.length)), hh = g.length;
  let d = '';
  g.forEach((row, y) => { for (let x = 0; x < row.length;) { if (row[x] !== 'X') { x++; continue; } let e = x; while (row[e] === 'X') e++; d += `M${x} ${y}h${e - x}v1h-${e - x}z`; x = e; } });
  s = `<svg class="${cls}" viewBox="0 0 ${w} ${hh}" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
  cache.set(key, s);
  return s;
}
