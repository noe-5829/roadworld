// Manifeste des ressources de common/vehicles (contrat §9) : les modèles GLB Quaternius (CC0) des voitures, ids « dossier/nom », URL relatives à CE fichier.
// Style retenu par Noé (8 déc.) : Quaternius uniquement (pas Kenney). Les roues sont séparées du corps au chargement (voir glb.js) pour qu'elles tournent.
// Tout le reste (camions, bus, utilitaires, motos, blocs d'Arcade, personnages) est construit en code. Aucun son. Hors connexion : fichiers locaux seulement.
export const manifest = {
  'vehicles-quaternius/NormalCar1': { type: 'gltf', url: '../../assets/models/vehicles-quaternius/NormalCar1.glb' },
  'vehicles-quaternius/NormalCar2': { type: 'gltf', url: '../../assets/models/vehicles-quaternius/NormalCar2.glb' },
  'vehicles-quaternius/SportsCar': { type: 'gltf', url: '../../assets/models/vehicles-quaternius/SportsCar.glb' },
  'vehicles-quaternius/SportsCar2': { type: 'gltf', url: '../../assets/models/vehicles-quaternius/SportsCar2.glb' },
  'vehicles-quaternius/SUV': { type: 'gltf', url: '../../assets/models/vehicles-quaternius/SUV.glb' },
  'vehicles-quaternius/Taxi': { type: 'gltf', url: '../../assets/models/vehicles-quaternius/Taxi.glb' },
  'vehicles-quaternius/Cop': { type: 'gltf', url: '../../assets/models/vehicles-quaternius/Cop.glb' },
  'transports/Bus': { type: 'gltf', url: '../../assets/bibliotheque/transports/Bus.glb' },
  'transports/SchoolBus': { type: 'gltf', url: '../../assets/bibliotheque/transports/SchoolBus.glb' },
  'transports/Ambulance': { type: 'gltf', url: '../../assets/bibliotheque/transports/Ambulance.glb' },
};
export default manifest;
