// Matériaux partagés des véhicules : UN matériau par couleur de carrosserie (et par état de brûlure), les autres sont communs à tous.
import { color } from '../core/index.js';

const cache = new WeakMap();
const mix = (a, b, k) => {
  const f = (s) => (((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) | 0;
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
export function sharedMaterials(THREE, style) {
  let m = cache.get(THREE); if (!m) cache.set(THREE, (m = {}));
  if (m[style]) return m[style];
  const paints = new Map();
  const shared = {
    fixed: new THREE.MeshLambertMaterial({ vertexColors: true }),
    lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
    wheel: new THREE.MeshLambertMaterial({ vertexColors: true }),
    /** burn : 0 neuve · 1 roussie · 2 calcinée */
    paint(hex, burn = 0) {
      const key = hex + ':' + burn; let p = paints.get(key); if (p) return p;
      const col = burn === 0 ? hex : burn === 1 ? mix(hex, 0x3a3532, 0.55) : 0x1d1b1a;
      p = style === 'voxel' ? new THREE.MeshLambertMaterial({ color: color(col), vertexColors: true })
        : new THREE.MeshPhongMaterial({ color: color(col), vertexColors: true, specular: new THREE.Color(burn ? 0x050505 : 0x2a2a2a), shininess: burn ? 6 : 55 });
      paints.set(key, p); return p;
    },
    shadow: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),     // ombre simplifiée : invisible, mais projette
    disc: new THREE.MeshBasicMaterial({ color: 0xd5d9de, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),   // disque flou des rotors
    halo: new Map(),
  };
  m[style] = shared; return shared;
}
