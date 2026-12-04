// Manifeste d'assets de common/vehicles : AUCUN fichier à charger (les 28 véhicules sont construits par code, hors connexion).
// Les modèles GLB (packs Kenney « Car Kit » / Quaternius, licences CC0) n'étaient pas dans inputs/ lors de la mission 4 : si Noé les
// ajoute un jour, c'est ici qu'on déclarera leurs chemins (ctx.loader.manifest). Rien n'est chargé tant que cette liste est vide.
export const manifest = { glb: [], textures: [], audio: [] };    // `audio` reste vide : ce module ne joue AUCUN son.
export default manifest;
