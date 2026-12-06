// Les 28 easter eggs cachés de Libre. Chacun : un lieu de recherche (site), un monument (kind, dessiné dans props.js),
// un indice discret et une récompense purement cosmétique (couleur ou véhicule). Aucune récompense en argent.
// Pour en ajouter un : une ligne ici + une fonction du même nom dans props.js.
export const COLORS = {
  or: { name: 'Or', hex: 0xe0b020 }, turquoise: { name: 'Turquoise', hex: 0x1fb5ad }, orange: { name: 'Orange', hex: 0xe8741c },
  nacre: { name: 'Blanc nacré', hex: 0xf0eee6 }, noir: { name: 'Noir mat', hex: 0x24262a }, foret: { name: 'Vert forêt', hex: 0x2c6b43 },
  creme: { name: 'Crème', hex: 0xe6d9ae }, cerise: { name: 'Rouge cerise', hex: 0xb3202d }, nuit: { name: 'Bleu nuit', hex: 0x1d2e5e }, sable: { name: 'Sable', hex: 0xd2b77c },
  citron: { name: 'Citron', hex: 0xe4d83a }, violet: { name: 'Violet', hex: 0x6a3fa0 }, ciel: { name: 'Bleu ciel', hex: 0x5aa9e6 }, argent: { name: 'Argent', hex: 0xb9bec6 },
};
export const START_COLORS = ['creme', 'cerise', 'ciel', 'nacre'];
export const VEHICLES = {
  vieille: { name: 'Vieille citadine', model: 'compact' }, berline: { name: 'Berline', model: 'sedan' }, sport: { name: 'Sportive', model: 'sport' }, suv: { name: '4×4', model: 'suv' },
  pickup: { name: 'Pick-up', model: 'pickup' }, van: { name: 'Fourgonnette', model: 'van' }, taxi: { name: 'Taxi', model: 'taxi' },
  truck: { name: 'Camion', model: 'truck' }, bus: { name: 'Bus', model: 'bus' },
};
export const START_VEHICLES = ['vieille', 'berline'];

// site : où chercher (voir index.js) · r : rayon de découverte (m) · reward : { color } ou { vehicle }
export const EGGS = [
  { id: 'canard', kind: 'duck', site: 'hill', r: 9, name: 'Le canard doré', hint: 'Un géant jaune surveille la campagne depuis une colline.', reward: { color: 'or' } },
  { id: 'soucoupe', kind: 'ufo', site: 'plains', r: 10, name: 'Atterrissage discret', hint: 'Quelqu’un s’est garé dans un champ, mais pas en voiture.', reward: { vehicle: 'sport' } },
  { id: 'cercle', kind: 'henge', site: 'flat', r: 11, name: 'Le cercle des anciens', hint: 'Des pierres dressées gardent un secret que personne ne comprend.', reward: { color: 'argent' } },
  { id: 'aiguille', kind: 'obelisk', site: 'desert', r: 8, name: 'L’aiguille', hint: 'Dans le sable, une pointe d’or attrape le soleil.', reward: { color: 'sable' } },
  { id: 'pyramide', kind: 'pyramid', site: 'desert', r: 16, name: 'Pyramide oubliée', hint: 'Plus loin dans le désert, un escalier de pierre vers le ciel.', reward: { vehicle: 'pickup' } },
  { id: 'arbredor', kind: 'lonetree', site: 'plains', r: 9, name: 'L’arbre d’or', hint: 'Un seul arbre, dans la plaine, a changé de couleur.', reward: { color: 'citron' } },
  { id: 'canape', kind: 'sofa', site: 'forest', r: 7, name: 'Le canapé', hint: 'Quelqu’un a fait le salon au milieu des arbres.', reward: { color: 'cerise' } },
  { id: 'champignon', kind: 'mushroom', site: 'forest', r: 8, name: 'Champignon géant', hint: 'Sous la forêt, un parasol pousse plus haut que les arbres.', reward: { color: 'orange' } },
  { id: 'bonhomme', kind: 'snowman', site: 'snow', r: 7, name: 'Bonhomme de neige', hint: 'Là où il fait froid, quelqu’un vous attend avec une carotte.', reward: { color: 'nacre' } },
  { id: 'arche', kind: 'arch', site: 'hill', r: 9, name: 'L’arche de pierre', hint: 'Une porte naturelle cache un coffre dans les hauteurs.', reward: { vehicle: 'suv' } },
  { id: 'ilot', kind: 'islet', site: 'lake', r: 11, name: 'L’îlot', hint: 'Au milieu d’un lac profond, un petit bout de terre avec un palmier.', reward: { color: 'turquoise' } },
  { id: 'cascade', kind: 'waterfall', site: 'hill', r: 11, name: 'Cascade bleue', hint: 'On l’entend presque : un filet d’eau claire tombe d’une falaise.', reward: { color: 'ciel' } },
  { id: 'toit1', kind: 'rooftop', site: 'flat', r: 8, name: 'Sur le toit', hint: 'Un immeuble seul, et une longue rampe qui monte tout en haut.', reward: { color: 'noir' } },
  { id: 'toit2', kind: 'rooftop2', site: 'flat', r: 8, name: 'Encore plus haut', hint: 'Pour celui-là, il faut prendre de l’élan.', reward: { vehicle: 'van' } },
  { id: 'panneau', kind: 'billboard', site: 'road', r: 14, name: 'Route Infinie', hint: 'Au bord d’une grande route, un vieux souvenir en forme de huit couché.', reward: { color: 'nuit' } },
  { id: 'leviathan', kind: 'leviathan', site: 'lake', r: 14, name: 'Le Léviathan endormi', hint: 'Dans l’eau, quelque chose de très long dort. Ne le réveillez pas.', reward: { vehicle: 'truck' } },
  { id: 'moteur', kind: 'engine', site: 'road', r: 9, name: 'Le moteur d’or', hint: 'Au bord du bitume, un monument à la mécanique.', reward: { color: 'or' } },
  { id: 'statue', kind: 'statue', site: 'flat', r: 8, name: 'Le conducteur inconnu', hint: 'Une statue tient un volant, sans voiture.', reward: { vehicle: 'taxi' } },
  { id: 'theiere', kind: 'teapot', site: 'savanna', r: 9, name: 'Théière géante', hint: 'Sous le soleil, l’heure du thé ne finit jamais.', reward: { color: 'foret' } },
  { id: 'fontaine', kind: 'fountain', site: 'forest', r: 8, name: 'Fontaine secrète', hint: 'Cachée dans un bois, une pièce brille au fond du bassin.', reward: { color: 'violet' } },
  { id: 'phare', kind: 'lighthouse', site: 'beach', r: 12, name: 'Le phare', hint: 'Au bord de l’eau, une tour rayée guide les navires.', reward: { color: 'cerise' } },
  { id: 'moulin', kind: 'windmill', site: 'plains', r: 10, name: 'Le moulin', hint: 'Ses ailes tournent… dans votre imagination.', reward: { color: 'sable' } },
  { id: 'observatoire', kind: 'observatory', site: 'hill', r: 11, name: 'L’observatoire', hint: 'Là-haut, on regarde les étoiles. Ou peut-être vous.', reward: { vehicle: 'bus' } },
  { id: 'cabane', kind: 'treehouse', site: 'jungle', r: 10, name: 'La cabane perchée', hint: 'Dans la jungle, un très grand arbre a un étage de plus.', reward: { color: 'foret' } },
  { id: 'dino', kind: 'dino', site: 'desert', r: 12, name: 'Squelette de géant', hint: 'Des os blanchis, plus grands qu’une voiture, dans le sable.', reward: { color: 'nacre' } },
  { id: 'totem', kind: 'totem', site: 'jungle', r: 7, name: 'Le totem', hint: 'Cinq visages empilés surveillent la jungle.', reward: { color: 'turquoise' } },
  { id: 'pile', kind: 'carstack', site: 'flat', r: 9, name: 'La pile de voitures', hint: 'Quelqu’un a rangé ses voitures… en hauteur.', reward: { color: 'orange' } },
  { id: 'arc', kind: 'gate', site: 'road', r: 9, name: 'L’arc du voyageur', hint: 'Une grande arche enjambe la route : passez dessous.', reward: { color: 'ciel' } },
];
