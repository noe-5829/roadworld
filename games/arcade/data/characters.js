// Personnages à débloquer (noms originaux). Chacun donne un petit avantage (perk).
// look : peau, haut, bas, chapeau ('casquette','toque','cowboy','casque','couronne','bonnet','cagoule','poule','aucun'), couleur du chapeau.
export const CHARACTERS = [
  { id: 'max', name: 'Max Casquette', rarity: 'common', price: 0, look: { skin: 0xf0c49a, top: 0xe26858, bottom: 0x2e4a7a, hat: 'casquette', hatColor: 0xe26858 }, perk: {}, stats: { engine: 0.4, armor: 0.3, health: 0.4 } },
  { id: 'fanny', name: 'Fanny la Factrice', rarity: 'common', price: 500, look: { skin: 0xd9a47a, top: 0xfad24c, bottom: 0x3a3a46, hat: 'casquette', hatColor: 0xfad24c }, perk: { footSpeed: 1.12 }, stats: { engine: 0.5, armor: 0.3, health: 0.4 } },
  { id: 'gaston', name: 'Gaston Marmiton', rarity: 'common', price: 700, look: { skin: 0xf0c49a, top: 0xf4f2e9, bottom: 0x3a3a46, hat: 'toque', hatColor: 0xf4f2e9 }, perk: { cashMul: 1.05 }, stats: { engine: 0.3, armor: 0.3, health: 0.5 } },
  { id: 'bulle', name: 'Docteur Bulle', rarity: 'rare', price: 3000, look: { skin: 0xd9a47a, top: 0x61b15b, bottom: 0x61b15b, hat: 'bonnet', hatColor: 0x61b15b }, perk: { repairMul: 1.6 }, stats: { engine: 0.3, armor: 0.4, health: 0.8 } },
  { id: 'ninja', name: 'Ninja Sans-Bruit', rarity: 'rare', price: 3500, look: { skin: 0x23242a, top: 0x23242a, bottom: 0x23242a, hat: 'cagoule', hatColor: 0x23242a }, perk: { heatDecay: 1.6 }, stats: { engine: 0.6, armor: 0.3, health: 0.4 } },
  { id: 'jo', name: 'Cowgirl Jo', rarity: 'rare', price: 4000, look: { skin: 0xf0c49a, top: 0x57b8f5, bottom: 0x7a4a2a, hat: 'cowboy', hatColor: 0xb07a3a }, perk: { cashMul: 1.12 }, stats: { engine: 0.5, armor: 0.4, health: 0.5 } },
  { id: 'zero', name: 'Astronaute Zéro', rarity: 'epic', price: 13000, look: { skin: 0xf4f2e9, top: 0xf4f2e9, bottom: 0xc9ced4, hat: 'casque', hatColor: 0x47d6fd }, perk: { jump: 1.35 }, stats: { engine: 0.6, armor: 0.6, health: 0.5 } },
  { id: 'rouquin', name: 'Capitaine Rouquin', rarity: 'epic', price: 15000, look: { skin: 0xf0c49a, top: 0xac1f1d, bottom: 0x23242a, hat: 'bicorne', hatColor: 0x23242a }, perk: { cashMul: 1.2 }, stats: { engine: 0.5, armor: 0.5, health: 0.6 } },
  { id: 'r8', name: 'Robot R-8', rarity: 'epic', price: 16000, look: { skin: 0xc9ced4, top: 0x9aa5a0, bottom: 0x6b6b6b, hat: 'antenne', hatColor: 0xe24b4b }, perk: { hpMul: 1.25 }, stats: { engine: 0.5, armor: 0.9, health: 0.7 } },
  { id: 'roi', name: 'Roi Cubique', rarity: 'legendary', price: 42000, look: { skin: 0xf0c49a, top: 0x7657c6, bottom: 0xf4f2e9, hat: 'couronne', hatColor: 0xfad24c }, perk: { cashMul: 1.3 }, stats: { engine: 0.5, armor: 0.7, health: 0.8 } },
  { id: 'fantome', name: 'Fantôme Blanc', rarity: 'legendary', price: 46000, look: { skin: 0xf4f2e9, top: 0xf4f2e9, bottom: 0xf4f2e9, hat: 'drap', hatColor: 0xf4f2e9 }, perk: { heatDecay: 2.2 }, stats: { engine: 0.8, armor: 0.5, health: 0.6 } },
  { id: 'poulet', name: 'Mascotte Poulet', rarity: 'epic', price: null, egg: 'chicken', look: { skin: 0xf4f2e9, top: 0xf4f2e9, bottom: 0xfad24c, hat: 'poule', hatColor: 0xe24b4b }, perk: { footSpeed: 1.25, jump: 1.2 }, stats: { engine: 0.8, armor: 0.3, health: 0.4 } },
  { id: 'zombie', name: 'Zombie Poli', rarity: 'rare', price: null, egg: 'zombie', look: { skin: 0x7fbf6a, top: 0x6b5a7a, bottom: 0x3a3a46, hat: 'aucun', hatColor: 0 }, perk: { hpMul: 1.15 }, stats: { engine: 0.3, armor: 0.5, health: 0.7 } },
];
export const CHAR_BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
