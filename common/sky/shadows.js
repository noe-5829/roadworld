// Ombres : UNE seule lumière qui ombre (le soleil, puis la lune la nuit : la même lumière, pour ne jamais recompiler les matériaux).
// La caméra d'ombre suit le joueur par PAS d'un texel dans le repère de la lumière → l'ombre ne scintille pas quand on avance.
// Option « 1 image sur 2 » : la carte d'ombre n'est redessinée qu'une image sur deux (et la caméra d'ombre ne bouge qu'à ce moment-là).
export function createShadowRig(ctx, sun, { flat = false, enabled = true, halfRate = false } = {}) {
  const THREE = ctx.THREE;
  const r = ctx.renderer;
  const rig = { enabled, halfRate, extent: 0, size: 0 };
  const right = new THREE.Vector3(), up = new THREE.Vector3(), snapped = new THREE.Vector3(), dir = new THREE.Vector3();
  const focus = new THREE.Vector3(), pending = new THREE.Vector3();
  let frame = 0, prevAuto = r.shadowMap.autoUpdate, prevEnabled = r.shadowMap.enabled, prevType = r.shadowMap.type;

  if (enabled) {
    r.shadowMap.enabled = true;
    r.shadowMap.type = flat ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;       // aplats nets pour Arcade, bords doux sinon
    sun.castShadow = true;
    sun.shadow.camera.near = 1;
  }

  /** Redimensionne selon le palier (appelé à la création et à chaque perf:quality). */
  rig.configure = (tier) => {
    if (!enabled) return;
    const size = Math.min(2048, Math.max(1024, tier.shadowMapSize || 1024));
    const extent = tier.shadowDistance || 80;
    const cam = sun.shadow.camera;
    cam.left = -extent; cam.right = extent; cam.top = extent; cam.bottom = -extent;
    cam.far = extent * 4.5;
    cam.updateProjectionMatrix();
    if (size !== rig.size) {
      rig.size = size;
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }   // recréée au prochain rendu
    }
    rig.extent = extent;
    const texel = (2 * extent) / size;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = texel * 1.6;                                           // évite l'acné sans décoller les ombres
    sun.shadow.radius = flat ? 1 : 1.6;
  };

  /** À appeler à chaque pas : fixe la position à suivre (en coordonnées de la scène) et la direction de la lumière. */
  rig.set = (x, y, z, lightDir) => { pending.set(x, y, z); dir.copy(lightDir); };

  /** Applique réellement le suivi (une image sur deux si halfRate) ; renvoie true si la carte d'ombre doit être redessinée. */
  rig.apply = () => {
    if (!enabled) return false;
    frame++;
    const refresh = !rig.halfRate || (frame & 1) === 0;
    r.shadowMap.autoUpdate = !rig.halfRate;
    if (rig.halfRate) r.shadowMap.needsUpdate = refresh;
    if (!refresh) return false;
    focus.copy(pending);
    // repère de la lumière : right/up perpendiculaires à la direction
    if (Math.abs(dir.y) > 0.98) right.set(1, 0, 0); else right.set(0, 1, 0).cross(dir).normalize();
    up.copy(dir).cross(right);                                     // dir × right (déjà unitaire)
    const texel = (2 * rig.extent) / rig.size;
    const x = Math.round(focus.dot(right) / texel) * texel;
    const y = Math.round(focus.dot(up) / texel) * texel;
    const d = focus.dot(dir);
    snapped.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(dir, d);
    sun.target.position.copy(snapped);
    sun.position.copy(snapped).addScaledVector(dir, rig.extent * 2.2);
    return true;
  };

  rig.dispose = () => {
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    r.shadowMap.autoUpdate = prevAuto; r.shadowMap.enabled = prevEnabled; r.shadowMap.type = prevType;
  };
  return rig;
}
