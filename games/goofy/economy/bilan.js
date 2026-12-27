// Écran « Progression » (touche B) : prochain objectif, collection, records. Ici les calculs seuls, sans DOM (tools/test-bilan.mjs).
// st = { money, level, step, stepCost, stepMax, tiers: [{ id, nom, color }], cars: [{ name, tier, price, level, owned }],
//        weapons: [{ name, price, level, owned }], save, perMin }
const fmt = n => Math.round(n || 0).toLocaleString('fr-FR');

// prochain objectif : l'achat accessible à son niveau qui coûte le moins ; sinon le premier palier de niveau à atteindre
export function nextGoal(st) {
  const buys = [];
  if (st.step < st.stepMax) buys.push({ name: 'Améliorer ta voiture (U)', price: st.stepCost, level: 1 });
  for (const c of st.cars) if (!c.owned) buys.push({ name: c.name + ' (K)', price: c.price, level: c.level });
  for (const w of st.weapons) if (!w.owned) buys.push({ name: w.name + ' (Boutique)', price: w.price, level: w.level });
  if (!buys.length) return null;
  const open = buys.filter(b => b.level <= st.level);
  const b = (open.length ? open : buys).sort((a, c) => a.price - c.price)[0];
  const missing = Math.max(0, b.price - st.money);
  return { name: b.name, price: b.price, level: b.level, missing, ratio: Math.max(0, Math.min(1, st.money / b.price)),
    minutes: missing && st.perMin > 0 ? Math.ceil(missing / st.perMin) : 0 };
}
export const collection = st => st.tiers.map(t => { const l = st.cars.filter(c => c.tier === t.id); return { nom: t.nom, color: t.color, owned: l.filter(c => c.owned).length, total: l.length }; }).filter(t => t.total);
export function records(st) {
  const s = st.save || {}, k = s.stunts || {}, min = Math.floor((s.playT || 0) / 60);
  return [
    ['Temps de jeu', min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0')],
    ['Gains par minute', st.perMin > 0 ? fmt(st.perMin) + ' $' : 'pas encore mesuré'],
    ['Plus long saut', fmt(s.bestJump) + ' m'], ['Plus haut', fmt(k.bestHeight) + ' m'],
    ['Meilleure figure', fmt(k.bestTrick) + ' points'], ['Meilleure série', fmt(k.bestStreak)],
    ['Sauts réussis', fmt(Math.max(0, (k.jumps || 0) - (k.bails || 0))) + ' sur ' + fmt(k.jumps)],
    ['Missions réussies', fmt(s.missions && s.missions.done)], ['Monstres vaincus', fmt(s.mk)],
  ];
}
