// Niveaux de détail par distance, avec hystérésis (pas de clignotement à la frontière).
// Basé sur THREE.LOD (le rendu appelle lod.update(camera) tout seul) ; la mise à jour est sans allocation.
/**
 * @param {Array<{object:object|null, distance:number}>} levels  du plus détaillé au plus simple ;
 *   `distance` = distance (m) à partir de laquelle ce niveau s'affiche (le premier : 0) ; object:null = rien (coupé au loin).
 * @param {{hysteresis?:number, bias?:number}} opts  hysteresis : marge relative (0,08) ; bias : multiplicateur de distances (palier de qualité).
 */
export function createLod(levels, opts = {}) {
  const THREE = window.THREE;
  const lod = new THREE.LOD();
  const hyst = opts.hysteresis ?? 0.08;
  lod.bias = opts.bias ?? 1;
  const L = levels.map((l) => ({ object: l.object || new THREE.Object3D(), distance: l.distance }));
  L.forEach((l) => { lod.add(l.object); l.object.visible = false; });
  L[0].object.visible = true;
  let current = 0;
  // remplace update() : THREE.LOD le garde à zéro hystérésis ; on lit les matrices sans créer de vecteur
  lod.update = function (camera) {
    const a = this.matrixWorld.elements, b = camera.matrixWorld.elements;
    const dx = a[12] - b[12], dy = a[13] - b[13], dz = a[14] - b[14];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) / (lod.bias * (camera.zoom || 1));
    let i = current;
    while (i < L.length - 1 && d >= L[i + 1].distance * (1 + hyst)) i++;       // plus loin : on attend de dépasser le seuil + marge
    while (i > 0 && d < L[i].distance * (1 - hyst)) i--;                      // plus près : on revient en dessous du seuil − marge
    if (i !== current) { L[current].object.visible = false; L[i].object.visible = true; current = i; }
  };
  Object.defineProperty(lod, 'level', { get: () => current });
  return lod;
}
