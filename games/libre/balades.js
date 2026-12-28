// Balades de Libre : petite livraison sans chronomètre. L pour accepter ou annuler, on s'arrête dans le halo pour être payé.
import { roadX, isHwy, LANE_HALF } from '../../common/world/index.js';

export function createBalades(ctx, world) {
  const THREE = ctx.THREE;
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 500, 10),
    new THREE.MeshBasicMaterial({ color: 0x2fe060, fog: false }));
  halo.visible = false; ctx.scene.add(halo);
  let but = null, vue = null;

  /** Destination sur la grande route la plus proche, 600 à 1100 m devant. */
  function choisir(p) {
    let x = null;
    const d = (600 + Math.random() * 500) * (Math.cos(p.yaw) >= 0 ? -1 : 1), z = p.z + d;
    for (let i = Math.floor(p.x / 700) - 2; i <= Math.ceil(p.x / 700) + 2; i++)
      if (isHwy(i) && (x === null || Math.abs(roadX(i, p.z) - p.x) < Math.abs(roadX(x, p.z) - p.x))) x = i;
    const idx = x === null ? 0 : x, bx = roadX(idx, z) + LANE_HALF / 2;
    return { x: bx, z, gain: Math.round(40 + Math.abs(d) / 10) };
  }

  /** Point de vue : le point le plus haut de la route, entre 300 et 1500 m devant. */
  function sommet(p) {
    const sens = Math.cos(p.yaw) >= 0 ? -1 : 1;
    let x = Math.floor(p.x / 700), best = null;
    for (let i = x - 2; i <= x + 2; i++) if (isHwy(i) && (best === null || Math.abs(roadX(i, p.z) - p.x) < Math.abs(roadX(best, p.z) - p.x))) best = i;
    let top = null;
    for (let d = 300; d <= 1500; d += 40) {
      const z = p.z + d * sens, bx = roadX(best === null ? 0 : best, z) + LANE_HALF / 2, y = world.terrainAt(bx, z);
      if (!top || y > top.y) top = { x: bx, z, y };
    }
    return top;
  }

  return {
    pointDeVue(p) {
      if (but) { ctx.ui.toast('Termine ou annule la livraison (L) d’abord', { kind: 'info', duration: 2500 }); return; }
      if (vue) { vue = null; halo.visible = false; return; }
      vue = sommet(p); halo.position.set(vue.x, 100, vue.z); halo.visible = true;
      ctx.ui.toast('Point de vue : suis la route, puis P pour la photo', { kind: 'info', duration: 4000 });
    },
    /** À l'ouverture du mode photo : gain si on est au point de vue, sinon 0. */
    photo(p) {
      if (!vue || Math.hypot(p.x - vue.x, p.z - vue.z) > 25) return 0;
      vue = null; halo.visible = false; return 60;
    },
    basculer(p) {
      if (but) { but = null; halo.visible = false; ctx.ui.toast('Livraison annulée', { kind: 'info', duration: 2000 }); return; }
      vue = null; but = choisir(p); halo.position.set(but.x, 100, but.z); halo.visible = true;
      ctx.ui.toast('Livraison : suis la route (' + but.gain + ' $)', { kind: 'info', duration: 4000 });
    },
    /** Destination choisie sur la carte : simple guidage, sans gain. */
    aller(x, z) { vue = null; but = { x, z, gain: 0 }; halo.position.set(x, 100, z); halo.visible = true; },
    /** Renvoie le gain à l'arrivée (voiture presque arrêtée dans le halo), sinon 0. */
    arrivee(p, vitesse, enVoiture) {
      if (!but || !enVoiture) return 0;
      const d = Math.hypot(p.x - but.x, p.z - but.z);
      if (!but.gain) {                 // destination de la carte : passer à côté suffit
        if (d < 15) { but = null; halo.visible = false; ctx.ui.toast('Tu es arrivé à destination', { kind: 'info', duration: 3000 }); }
        return 0;
      }
      if (Math.abs(vitesse) > 3 || d > 8) return 0;
      const g = but.gain; but = null; halo.visible = false; return g;
    },
    texte(p) { if (vue) return 'Point de vue : ' + Math.round(Math.hypot(p.x - vue.x, p.z - vue.z)) + ' m · P photo · V annuler'; return but ? (but.gain ? 'Livraison : ' : 'Destination : ') + Math.round(Math.hypot(p.x - but.x, p.z - but.z)) + ' m · arrête-toi à l’arrivée · L annuler' : ''; },
    get but() { return but; },
    get vue() { return vue; }, get halo() { return halo; },
  };
}
