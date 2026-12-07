// Argent et sauvegarde d'Arcade.
export const DEFAULT_SAVE = () => ({ cash: 0, best: 0, selVeh: 'compact', spectator: false, selChar: 'max', owned: { compact: { lvl: 0, paint: null } }, chars: { max: 1 }, eggs: {}, missions: {}, stats: { runs: 0, destroyed: 0, time: 0 }, repairKits: 1 });

export function createEconomy(S) {
  let pend = 0, pendPos = null, cd = 0;
  return {
    /** Gagne de l'argent (× bonus de personnage/véhicule sauf noMul) ; billets animés depuis (x, z) du monde si fourni. */
    earn(n, at, o = {}) {
      if (n <= 0) return 0;
      if (!o.noMul) n = Math.round(n * (S.perk.cashMul || 1) * ((S.player.vehicle && S.player.vehicle.def.cashMul) || 1));
      S.save.cash += n; S.run.cash += n; S.run.score += n; S.ctx.ui.hud.set('cash', S.save.cash); S.ctx.save.set('p', S.save);
      if (at && !o.silent) { pend += n; pendPos = at; }
      return n;
    },
    spend(n) { if (S.save.cash < n) return false; S.save.cash -= n; S.ctx.ui.hud.set('cash', S.save.cash); S.ctx.save.set('p', S.save); return true; },
    update(dt) {
      cd -= dt;
      if (pend > 0 && cd <= 0 && pendPos) {
        const px = S.project(pendPos.x, pendPos.y ?? 1, pendPos.z);
        if (px) S.ctx.ui.banknote(px, pend);
        pend = 0; cd = 0.22;
      }
    },
  };
}
