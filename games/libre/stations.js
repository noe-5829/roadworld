// Stations-service de Libre : un atelier tous les 1400 m au bord des grandes routes. S'arrêter devant puis K répare (payant).
// Fichiers utilisés (pour le tri hors connexion) : assets/bibliotheque/ferme-batiments/OpenBarn.glb
import { roadX, isHwy, LANE_HALF } from '../../common/world/index.js';

const PAS = 1400, DECALAGE = 350, LARGEUR = 11;

export function createStations(ctx, world) {
  const THREE = ctx.THREE, sites = [new THREE.Group(), new THREE.Group()];
  for (const s of sites) { s.visible = false; ctx.scene.add(s); }
  ctx.loader.register({ 'station/atelier': { type: 'gltf', url: new URL('../../assets/bibliotheque/ferme-batiments/OpenBarn.glb', import.meta.url).href } }, import.meta.url);
  setTimeout(() => ctx.loader.load(['station/atelier']).then(() => {
    for (const s of sites) {
      const m = ctx.loader.get('station/atelier').scene.clone(true), box = new THREE.Box3().setFromObject(m), t = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      const k = LARGEUR / Math.max(t.x, t.z), g = new THREE.Group();
      m.position.set(-c.x, -box.min.y, -c.z); g.add(m); g.scale.setScalar(k); s.add(g);
    }
  }, (e) => console.warn('[stations]', e.message || e)), 4000);

  /** Les deux stations les plus proches sur la grande route voisine. */
  function proches(p) {
    let i = null; const i0 = Math.round(p.x / 700);
    for (let n = i0 - 3; n <= i0 + 3; n++) if (isHwy(n) && (i === null || Math.abs(roadX(n, p.z) - p.x) < Math.abs(roadX(i, p.z) - p.x))) i = n;
    if (i === null) return [];
    const k = Math.floor((p.z - DECALAGE) / PAS);
    return [k, k + 1].map((n) => { const z = n * PAS + DECALAGE, x = roadX(i, z); return { x, z, bx: x + LANE_HALF + 14 }; });
  }

  let liste = [], cle = '';
  return {
    update(p) {
      liste = proches(p);
      const c = liste.map((s) => Math.round(s.x) + ':' + s.z).join();
      if (c === cle) return;
      cle = c;
      sites.forEach((g, n) => { const s = liste[n]; g.visible = !!s; if (s) g.position.set(s.bx, world.terrainAt(s.bx, s.z), s.z); });
    },
    /** Vrai si la voiture est arrêtée devant un atelier. */
    devant(p, vitesse) { return Math.abs(vitesse) < 3 && liste.some((s) => Math.abs(p.z - s.z) < 14 && p.x > s.x - LANE_HALF && p.x < s.bx + 4); },
    get liste() { return liste; },
  };
}
