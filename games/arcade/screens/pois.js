// Points d'intérêt (bonus, caisses, défis, easter eggs, police) et leurs icônes en pixels : source unique pour la carte et les repères à l'écran.
const G = {
  heart: ['.XX..XX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...'],
  bolt: ['....XX..', '...XX...', '..XX....', '.XXXXX..', '....XX..', '...XX...', '..XX....'],
  cash: ['...XX...', '.XXXXXX.', 'XX.XX...', '.XXXXXX.', '...XX.XX', '.XXXXXX.', '...XX...'],
  egg: ['..XXXX..', '.XX..XX.', '.....XX.', '...XXX..', '...XX...', '........', '...XX...'],
  crate: ['..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'X..XX..X', '.X.XX.X.', '..XXXX..', '..XXXX..'],
  flag: ['.XXXXX..', '.XXXXXXX', '.XXXXX..', '.X......', '.X......', '.X......', 'XXX.....'],
  target: ['..XXXX..', '.X....X.', 'X..XX..X', 'X.XXXX.X', 'X..XX..X', '.X....X.', '..XXXX..'],
  help: ['...XX...', '...XX...', '...XX...', '...XX...', '...XX...', '........', '...XX...'],
  police: ['...XX...', '..XXXX..', '..XXXX..', '.XXXXXX.', '.XXXXXX.', 'XXXXXXXX', 'XXXXXXXX'],
  done: ['........', '......XX', '.....XX.', 'XX..XX..', '.XXXX...', '..XX....', '........'],
};
export const KINDS = {
  heart: { name: 'Kit de soin', color: '#ff6b5e' }, bolt: { name: 'Nitro', color: '#5fd8ff' }, cash: { name: 'Argent', color: '#65d69a' },
  crate: { name: 'Caisse', color: '#f4f2e9' }, flag: { name: 'Balise', color: '#fad24c' }, target: { name: 'Cible', color: '#f08a2b' },
  help: { name: 'Sauvetage', color: '#65d69a' }, egg: { name: 'Easter egg', color: '#fad24c' }, police: { name: 'Police', color: '#6c8cff' },
  dest: { name: 'Destination', color: '#57b8f5', glyph: 'flag' }, done: { name: 'Trouvé', color: '#65d69a' },
};
const RARITY = { common: '#c9ced4', rare: '#57b8f5', epic: '#b79cff', legendary: '#fad24c' };
const cache = new Map();

/** Pastille sombre à liseré coloré + pictogramme ; dessinée une fois par couple (genre, couleur). Taille native 24 px. */
export function sprite(kind, color = KINDS[kind].color) {
  const key = kind + color; let c = cache.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d');
  g.fillStyle = '#23242a'; g.fillRect(1, 1, 22, 22); g.fillStyle = color; g.fillRect(2, 2, 20, 20); g.fillStyle = '#23242a'; g.fillRect(4, 4, 16, 16);
  g.fillStyle = color; G[KINDS[kind].glyph || kind].forEach((row, y) => { for (let x = 0; x < 8; x++) if (row[x] === 'X') g.fillRect(4 + x * 2, 5 + y * 2, 2, 2); });
  cache.set(key, c); return c;
}

/** Liste des points d'intérêt connus en ce moment (positions monde). */
export function pois(S) {
  const out = [], add = (kind, p, extra) => { if (p) out.push({ kind, x: p.x, z: p.z, ...extra }); };
  if (S.pick) for (const k of S.pick.items()) add(k.kind === 'repair' ? 'heart' : k.kind === 'nitro' ? 'bolt' : 'cash', k);
  if (S.eggs) for (const k of S.eggs.markers()) add('egg', k);
  const crate = S.airdrop && S.airdrop.target(); if (crate) add('crate', crate, { color: RARITY[crate.rarity] });
  add('flag', S.pick && S.pick.beacon());
  add('target', S.target && S.target.target());
  add('help', S.rescue && S.rescue.target());
  add('dest', S.dest);
  for (const v of S.vehicles) if (v.team === 'law' && !v.destroyed && !v.fly) add('police', v);
  return out;
}
