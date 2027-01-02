// Missions de Chaos Road : un contrat à la fois, avec une récompense. Pur JavaScript (tools/test-missions.mjs) ; le branchement au jeu est dans missions-game.js.
// Contexte par image : s = { x, z, moved (m parcourus au sol), kmh, driving (en voiture, roues au sol, ni vol ni turbo ni hélico) }
const fmt = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');   // espace fine invisible avec la police du jeu
const mmss = t => Math.floor(Math.max(0, t) / 60) + ':' + String(Math.ceil(Math.max(0, t)) % 60).padStart(2, '0');
export const RATE = 800;                                   // $ par minute d'effort estimée (le reste des gains vient du jeu : voir prices.js)
const pay = (minutes, k) => Math.round(RATE * minutes * k / 100) * 100;

export const TYPES = {
  livraison: { title: 'Livraison', make: (rnd, c) => { const d = 600 + Math.floor(rnd() * 5) * 150, dir = c.dir, z = c.z + dir * d; return { x: c.road(z), z, time: Math.round(d / 22 + 15), reward: pay(d / 1600, c.k) * 1.5 }; },
    step: (m, s, dt) => { m.time -= dt; m.left = Math.hypot(m.x - s.x, m.z - s.z); if (s.driving && m.left < 22) return 'done'; return m.time <= 0 ? 'failed' : null; },
    text: m => 'apporte le colis au repère · ' + fmt(m.left ?? 0) + '\u00a0m · ' + mmss(m.time) },
  trajet: { title: 'Grand trajet', make: (rnd, c) => { const goal = 1200 + Math.floor(rnd() * 4) * 400; return { goal, have: 0, reward: pay(goal / 1600, c.k) }; },
    step: (m, s) => { if (s.driving) m.have += s.moved; return m.have >= m.goal ? 'done' : null; },
    text: m => 'roule ' + fmt(m.goal) + '\u00a0m · ' + fmt(m.have) + '\u00a0m' },
  vitesse: { title: 'Pied au plancher', make: (rnd, c) => { const kmh = 110 + Math.floor(rnd() * 3) * 10; return { kmh, goal: 8 + Math.floor(rnd() * 3) * 2, have: 0, reward: pay(1, c.k) }; },
    step: (m, s, dt) => { m.have = s.driving && s.kmh >= m.kmh ? m.have + dt : Math.max(0, m.have - dt * 2); return m.have >= m.goal ? 'done' : null; },
    text: m => 'reste au-dessus de ' + m.kmh + '\u00a0km/h · ' + Math.floor(m.have) + ' / ' + m.goal + ' s' },
  cascadeur: { title: 'Cascadeur', make: (rnd, c) => { const goal = 2 + Math.floor(rnd() * 3); return { goal, have: 0, reward: pay(goal * 0.6, c.k) }; },
    land: (m, e) => { if (e.counted && !e.bail) m.have++; }, step: m => m.have >= m.goal ? 'done' : null,
    text: m => 'réussis ' + m.goal + ' sauts · ' + m.have + '\u00a0/\u00a0' + m.goal },
  envol: { title: 'Grand saut', make: (rnd, c) => ({ goal: 25 + Math.floor(rnd() * 4) * 5, have: 0, reward: pay(1.5, c.k) }),
    land: (m, e) => { if (e.counted && !e.bail) m.have = Math.max(m.have, Math.round(e.distance || 0)); }, step: m => m.have >= m.goal ? 'done' : null,
    text: m => 'fais un saut de ' + m.goal + '\u00a0m · record du contrat ' + m.have + '\u00a0m' },
};

// c = { z, dir (±1 le long de la route), road(z) → x de la route, k : multiplicateur de récompense du niveau }
export function createMission(type, rnd, c) { return { type, ...TYPES[type].make(rnd, c) }; }
export function pickType(rnd, last) { const l = Object.keys(TYPES).filter(t => t !== last); return l[Math.floor(rnd() * l.length) % l.length]; }
export const stepMission = (m, s, dt) => TYPES[m.type].step(m, s, dt);
export const landMission = (m, e) => { const f = TYPES[m.type].land; if (f) f(m, e); };
export const describe = m => TYPES[m.type].title + ' : ' + TYPES[m.type].text(m) + '  ·  ' + fmt(m.reward) + '\u00a0$';
