// Faune et monstres de biome de Goofy.
// Le code ACTIF de la faune est groupé dans economy/economy-2.js (« Groupe de modules : 62-shop.js, wildlife.js ») : moins de requêtes au chargement.
// Ce fichier n'est plus chargé seul. Il garde la trace de qui fait quoi depuis la vague D :
//   - monstres de biome : tirés au sort par le tracker de common/creatures (une chance par traversée de biome, plus forte avec le niveau),
//     puis construits par pushCreature() de bosses/bosses.js, qui les confie au module (IA propre à chaque monstre, dégâts sur la voiture,
//     séparation, gore). Voir bosses/bosses.js, section « créatures du module common/creatures ».
//   - animaux : encore ceux de animals/animals.js et les 'wildani' d'economy-2.js (à remplacer par les modèles de la bibliothèque).
export {};
