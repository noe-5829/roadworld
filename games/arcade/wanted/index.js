// Niveau de recherche (6 étoiles) : la « chaleur » monte avec les dégâts causés, retombe quand on se fait oublier.
export const LEVELS = [0, 16, 55, 110, 190, 300, 450];       // seuils de chaleur
export function createWanted(S) {
  const w = {
    heat: 0, level: 0, max: 0, sinceCrime: 99, seen: false,
    add(n, why) {
      if (S.mode !== 'play' || n <= 0) return;
      w.heat = Math.min(LEVELS[6] + 40, w.heat + n); w.sinceCrime = 0;
      S.events.emit('arcade:crime', { amount: n, why });
      w.refresh();
    },
    refresh() {
      let l = 0; while (l < 6 && w.heat >= LEVELS[l + 1]) l++;
      if (l !== w.level) {
        const up = l > w.level; w.level = l; w.max = Math.max(w.max, l);
        S.events.emit('arcade:wanted', { level: l, up });
        if (up && l > 0) S.ctx.ui.toast ? S.ctx.ui.toast(['', 'Recherché !', 'La police s\'énerve !', 'Barrages et fourgons !', 'Les hélicoptères arrivent !', 'Blindés en approche !', "L'ARMÉE EST LÀ !"][l], { kind: l > 3 ? 'bad' : 'info' }) : 0;
      }
    },
    update(dt) {
      w.sinceCrime += dt;
      // Plancher : après quelques secondes de partie la police est déjà sur toi, et la pression monte avec le temps (1 → 3 étoiles minimum)
      const floorLv = S.run.time > 200 ? 2 : S.run.time > 60 ? 1 : 0;
      if (floorLv && w.heat < LEVELS[floorLv] + 1) { w.heat = LEVELS[floorLv] + 1; w.refresh(); }
      if (w.heat <= 0) return;
      const perk = S.perk.heatDecay || 1;
      const dist = S.police.nearestDist(), far = dist > 60;                 // semer la police : loin d'elle, la recherche retombe vite
      if (w.sinceCrime > (far ? 3 : 6)) {
        const near = dist < 34;
        w.heat = Math.max(floorLv ? LEVELS[floorLv] + 1 : 0, w.heat - dt * (near ? 1.5 : far ? 16 + w.level * 2.5 : 6 + w.level * 1.5) * perk);
        w.refresh();
      }
    },
    clear() { w.heat = 0; w.level = 0; w.sinceCrime = 99; S.events.emit('arcade:wanted', { level: 0, up: false }); },
  };
  return w;
}
