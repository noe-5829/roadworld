// Eau : un seul grand plan qui suit la caméra (1 appel de rendu). Légère houle de couleur, jamais d'allocation par image.
import { SEA } from './shape.js';

export function createWater(ctx) {
  const THREE = ctx.THREE;
  const geo = new THREE.PlaneGeometry(4000, 4000, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhongMaterial({ color: new THREE.Color(0x2f86b4).convertSRGBToLinear(), specular: 0x99bbdd, shininess: 90, transparent: true, opacity: 0.8, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA - 0.05;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  const base = new THREE.Color(0x2f86b4).convertSRGBToLinear(), alt = new THREE.Color(0x3a97bd).convertSRGBToLinear();
  return {
    mesh,
    update(cam, t) {
      mesh.position.x = Math.round(cam.x / 64) * 64; mesh.position.z = Math.round(cam.z / 64) * 64;
      mesh.position.y = SEA - 0.05 + Math.sin(t * 0.8) * 0.04;
      mat.color.copy(base).lerp(alt, 0.5 + 0.5 * Math.sin(t * 0.5));
    },
  };
}
