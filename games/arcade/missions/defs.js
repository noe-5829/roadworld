// 29 types de missions × 3 paliers. Chaque type : un compteur persistant (sum), un record (max) ou une valeur « de la partie en cours » (run).
// `on` : événement du jeu → valeur (sum : quantité à ajouter ; max : valeur à comparer). `tick` : appelée chaque seconde avec l'état S (type run/max).
// goals : 3 objectifs ; rewards : 3 récompenses en argent.
const T = (id, title, desc, kind, goals, rewards, extra) => ({ id, title, desc, kind, goals, rewards, ...extra });
const byP = (e) => e.byPlayer;
const prop = (types) => (e) => (types.includes(e.type) ? 1 : 0);

export const MISSIONS = [
  T('demo', 'Démolisseur', (g) => `Détruis ${g} véhicules`, 'sum', [8, 40, 150], [400, 1500, 5000], { on: { 'arcade:destroyed': (e) => (byP(e) ? 1 : 0) } }),
  T('antipolice', 'Anti-flics', (g) => `Détruis ${g} véhicules de police`, 'sum', [4, 20, 80], [600, 2500, 8000], { on: { 'arcade:destroyed': (e) => (byP(e) && (e.kind === 'cop') ? 1 : 0) } }),
  T('casse', 'Casse-tout', (g) => `Brise ${g} éléments de décor`, 'sum', [30, 150, 600], [300, 1200, 4000], { on: { 'arcade:prop': () => 1 } }),
  T('arbres', 'Bûcheron', (g) => `Abats ${g} arbres`, 'sum', [12, 60, 250], [300, 1200, 4000], { on: { 'arcade:prop': prop(['tree', 'pine', 'palm', 'cactus']) } }),
  T('pompiste', 'Pompiste distrait', (g) => `Fais exploser ${g} pompes ou bidons`, 'sum', [4, 20, 70], [500, 2000, 6000], { on: { 'arcade:prop': (e) => (e.explosive ? 1 : 0) } }),
  T('caisses', 'Chasseur de caisses', (g) => `Ouvre ${g} caisses d'argent`, 'sum', [6, 30, 120], [400, 1500, 5000], { on: { 'arcade:prop': prop(['crate']) } }),
  T('cascadeur', 'Cascadeur', (g) => `Saute sur ${g} m d'un seul bond`, 'max', [30, 60, 100], [500, 2000, 6000], { on: { 'arcade:jump': (e) => Math.round(e.dist) } }),
  T('altitude', 'Tête dans les nuages', (g) => `Monte à ${g} m de haut en sautant`, 'max', [4, 8, 14], [500, 2000, 6000], { on: { 'arcade:jump': (e) => Math.round(e.height * 10) / 10 } }),
  T('toits', 'Roi des toits', (g) => `Atterris ${g} fois sur un toit`, 'sum', [3, 15, 50], [600, 2500, 7000], { on: { 'arcade:jump': (e) => (e.onRoof ? 1 : 0) } }),
  T('drift', 'Dérapeur fou', (g) => `Dérape sur ${g} m d'affilée`, 'max', [40, 120, 300], [400, 1800, 6000], { on: { 'arcade:drift': (e) => Math.round(e.dist) } }),
  T('vitesse', 'Pied au plancher', (g) => `Atteins ${g} km/h`, 'max', [100, 160, 220], [400, 1600, 6000], { tick: (S) => (S.player.vehicle ? Math.round(Math.abs(S.player.vehicle.speed) * 3.6) : 0) }),
  T('fugitif', 'Ennemi public', (g) => `Atteins le niveau de recherche ${g}`, 'max', [3, 5, 6], [800, 3500, 12000], { on: { 'arcade:wanted': (e) => e.level } }),
  T('insaisissable', 'Insaisissable', (g) => `Tiens ${g} s avec 3 étoiles ou plus`, 'run', [30, 90, 240], [900, 3000, 9000], { tick: (S, M) => (S.wanted.level >= 3 ? (M.runVal.insaisissable || 0) + 1 : (M.runVal.insaisissable || 0)) }),
  T('fortune', 'Fortune express', (g) => `Gagne ${g} $ en une partie`, 'run', [3000, 12000, 40000], [800, 3000, 9000], { tick: (S) => S.run.cash }),
  T('routard', 'Routard', (g) => `Parcours ${g} km au total`, 'sum', [3, 15, 60], [400, 1800, 6000], { tick: (S, M) => (S.player.vehicle ? Math.hypot(S.player.vehicle.vx, S.player.vehicle.vz) / 1000 : 0), fractional: true }),
  T('nitro', 'Accro au nitro', (g) => `Utilise le nitro pendant ${g} s au total`, 'sum', [20, 90, 300], [300, 1200, 4000], { tick: (S) => (S.player.vehicle && S.player.vehicle.boosting ? 1 : 0) }),
  T('chaine', 'Réaction en chaîne', (g) => `Détruis ${g} véhicules d'une seule explosion`, 'max', [2, 4, 6], [700, 3000, 9000], { on: { 'arcade:chain': (e) => e.count } }),
  T('helico', 'Chasseur d\'hélicos', (g) => `Abats ${g} hélicoptères`, 'sum', [1, 5, 20], [900, 3500, 11000], { on: { 'arcade:destroyed': (e) => (byP(e) && e.model === 'heli_police' ? 1 : 0) } }),
  T('char', 'Briseur de chars', (g) => `Détruis ${g} chars de l'armée`, 'sum', [1, 4, 15], [1200, 4500, 14000], { on: { 'arcade:destroyed': (e) => (byP(e) && e.model === 'char' && e.kind === 'cop' ? 1 : 0) } }),
  T('voleur', 'Voleur de voitures', (g) => `Vole ${g} véhicules`, 'sum', [3, 15, 50], [400, 1600, 5000], { on: { 'arcade:steal': () => 1 } }),
  T('passants', 'Piéton pressé', (g) => `Bouscule ${g} passants`, 'sum', [10, 50, 200], [300, 1200, 4000], { on: { 'arcade:ped': (e) => (e.kind === 'civil' ? 1 : 0) } }),
  T('betail', 'Meuh !', (g) => `Percute ${g} vaches ou moutons`, 'sum', [3, 15, 50], [300, 1200, 4000], { on: { 'arcade:ped': (e) => (e.kind === 'animal' ? 1 : 0) } }),
  T('voyage', 'Tour du monde', (g) => `Visite ${g} biomes différents en une partie`, 'run', [3, 5, 6], [600, 2500, 8000], { tick: (S) => S.run.biomes.size }),
  T('endurance', 'Survivant', (g) => `Survis ${g} s en une partie`, 'run', [120, 400, 1000], [500, 2000, 7000], { tick: (S) => Math.floor(S.run.time) }),
  T('explorateur', 'Chasseur d\'œufs', (g) => `Trouve ${g} easter eggs`, 'sum', [2, 8, 20], [800, 3500, 12000], { on: { 'arcade:egg': () => 1 } }),
  T('collection', 'Collectionneur', (g) => `Possède ${g} véhicules`, 'max', [4, 8, 14], [1000, 4000, 12000], { tick: (S) => Object.keys(S.save.owned).length }),
  T('balises', 'Coursier', (g) => `Atteins ${g} balises à temps`, 'sum', [2, 8, 25], [500, 2000, 7000], { on: { 'arcade:beacon': () => 1 } }),
  T('livraisons', 'Livreur express', (g) => `Livre ${g} véhicules à bon port`, 'sum', [1, 5, 15], [700, 2800, 9000], { on: { 'arcade:delivery': () => 1 } }),
  T('sauveteur', 'Ange gardien', (g) => `Sauve ${g} personnes (emmène-les à l'hôpital)`, 'sum', [1, 5, 15], [700, 2800, 9000], { on: { 'arcade:rescue': () => 1 } }),
  T('cibles', 'Chasseur de primes', (g) => `Détruis ${g} voitures cibles marquées`, 'sum', [1, 5, 15], [800, 3000, 9500], { on: { 'arcade:target': () => 1 } }),
  T('agents', 'Maintien de l\'ordre inversé', (g) => `Mets ${g} agents hors d'état de nuire`, 'sum', [5, 25, 90], [500, 2000, 7000], { on: { 'arcade:ped': (e) => (e.kind === 'law' ? 1 : 0) } }),
];
export const MISSION_TYPES = MISSIONS.length;
