// Moteur de missions : progression persistante, paliers, récompenses, tableau d'affichage.
import { MISSIONS } from './defs.js';

export function createMissions(S) {
  const M = { defs: MISSIONS, runVal: {}, acc: 0, fracAcc: {} };
  // Les missions réussies s'affichent une par une (2,4 s chacune) au lieu de s'empiler.
  const q = []; let qT = 0;
  const queueToast = (t) => { q.push(t); };
  const pump = (dt) => { qT -= dt; if (qT <= 0 && q.length) { S.ctx.ui.toast(q.shift(), { kind: 'good', duration: 2400 }); qT = 2.5; } };
  const rec = (id) => (S.save.missions[id] = S.save.missions[id] || { tier: 0, prog: 0 });
  const goalOf = (d, r) => d.goals[Math.min(r.tier, 2)];
  const REWARD_K = 0.4;                                        // récompenses de missions réduites de moitié : l'argent ne doit pas être trop facile
  const rewardOf = (d, t) => Math.round(d.rewards[Math.min(t, 2)] * REWARD_K);
  const done = (d, r) => r.tier >= 3;

  function progress(d, value) {
    const r = rec(d.id); if (r.tier >= 3 || !value) return;
    if (d.kind === 'sum') r.prog += value;
    else if (d.kind === 'max') r.prog = Math.max(r.prog, value);
    else if (d.kind === 'run') { r.prog = Math.max(r.prog, value); }
    check(d, r);
    S.ctx.save.set('p', S.save);                                  // chaque avancée de mission est écrite (le noyau groupe les écritures sur 2 s)
  }
  function check(d, r) {
    while (r.tier < 3 && r.prog >= goalOf(d, r)) {
      const reward = rewardOf(d, r.tier);
      r.tier++;
      if (d.kind === 'sum') r.prog = 0;
      S.econ.earn(reward, null, { silent: false, noMul: true });
      queueToast(`Mission réussie : ${d.title} — +${reward} $`);
      S.events.emit('arcade:mission', { id: d.id, tier: r.tier });
    }
  }
  for (const d of MISSIONS) if (d.on) for (const ev in d.on) S.events.on(ev, (e) => { if (S.mode === 'play' || ev === 'arcade:egg') progress(d, d.on[ev](e, S)); });

  M.tick = (dt) => {                                           // une fois par seconde
    pump(dt);
    M.acc += dt; if (M.acc < 1) return; M.acc -= 1;
    for (const d of MISSIONS) {
      if (!d.tick || rec(d.id).tier >= 3) continue;
      if (d.id === 'insaisissable') { const v = d.tick(S, M); M.runVal.insaisissable = v; progress(d, v); continue; }
      if (d.fractional) { M.fracAcc[d.id] = (M.fracAcc[d.id] || 0) + d.tick(S, M); const k = Math.floor(M.fracAcc[d.id]); if (k >= 1) { M.fracAcc[d.id] -= k; progress(d, k * 1); } continue; }
      progress(d, d.tick(S, M));
    }
  };
  M.resetRun = () => { M.runVal = {}; M.fracAcc = {}; for (const d of MISSIONS) if (d.kind === 'run') rec(d.id).prog = 0; };
  M.view = () => MISSIONS.map((d) => { const r = rec(d.id), g = goalOf(d, r); return { id: d.id, title: d.title, text: done(d, r) ? 'Terminé !' : d.desc(g), tier: r.tier, prog: Math.min(r.prog, g), goal: g, reward: d.rewards[Math.min(r.tier, 2)], done: done(d, r) }; });
  M.completed = () => MISSIONS.reduce((n, d) => n + rec(d.id).tier, 0);
  M.total = MISSIONS.length * 3;
  return M;
}
