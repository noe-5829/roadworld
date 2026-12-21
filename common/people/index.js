// API publique de common/people (contrat §8). Les autres dossiers n'importent QUE ce fichier.
//   createPerson(ctx, { look:'civil'|'cop'|'swat'|'player', style:'lowpoly'|'voxel', color, variant }) → { group, play, update, dispose, … }
//   createCrowd(ctx, { max, style }) → foule instanciée de passants (ajout de la mission 4 ; voir AGENT.md)
export { createPerson, ANIMS } from './person.js';
export { createCrowd } from './crowd.js';
export { CIVIL_VARIANTS, civilLook, LOOKS } from './looks.js';   // tenues : Goofy les reprend pour que les passants soient les mêmes dans Libre et Chaos Road
