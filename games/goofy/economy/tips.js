// Conseils au nouveau joueur : chacun s'affiche une seule fois, au moment où il sert (save.tips). Pur JavaScript : tools/test-tips.mjs.
const fmt = n => Math.round(n).toLocaleString('fr-FR');
// s = { t: secondes jouées cette partie, money, level, step, upgradeCost, owned: voitures achetées, carPrice, weapons, weaponPrice, weaponLevel }
export const TIPS = [
  { id: 'commands', when: s => s.t > 1.5, text: () => 'Z Q S D pour conduire · Échap : toutes les commandes' },
  { id: 'upgrade', when: s => s.step === 0 && s.money >= s.upgradeCost, text: s => 'Assez pour améliorer ta voiture : touche U (' + fmt(s.upgradeCost) + ' $)' },
  { id: 'car', when: s => s.owned === 0 && s.money >= s.carPrice, text: () => 'Assez pour une nouvelle voiture : touche K' },
  { id: 'money', when: s => s.t > 30 && s.step === 0 && s.owned === 0, text: () => 'Ton argent sert à améliorer et changer de voiture · touche B : ton prochain objectif' },
  { id: 'weapon', when: s => s.weapons === 0 && s.level >= s.weaponLevel && s.money >= s.weaponPrice, text: () => 'Une arme est à ta portée : Échap, Boutique, Équipements' },
];
export const nextTip = (state, seen) => TIPS.find(t => !seen[t.id] && t.when(state)) || null;

// Rappel « coincé » : dans l'eau depuis 4 s, ou on accélère sans bouger depuis 3 s → rappelle la touche C (au plus toutes les 45 s).
// s = { water, pushing, speed, free : en voiture, ni en vol ni en hélico }
export function createStuckHint() {
  let wet = 0, blocked = 0, cool = 0;
  return (s, dt) => {
    cool = Math.max(0, cool - dt);
    wet = s.free && s.water ? wet + dt : 0;
    blocked = s.free && s.pushing && s.speed < 1.5 ? blocked + dt : 0;
    if (cool > 0 || (wet < 4 && blocked < 3)) return null;
    cool = 45;
    return wet >= 4 ? 'Dans l’eau ? Touche C : la voiture revient sur la route' : 'Coincé ? S pour reculer, C pour revenir sur la route';
  };
}
