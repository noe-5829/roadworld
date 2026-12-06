// Effets d'Arcade : adaptateur très fin sur common/fx (explosions en cubes, étincelles, débris, flammes, marques de pneus).
// Garde l'API simple utilisée partout dans le jeu (x, y, z à plat) et s'appuie sur l'instance unique du module.
import { createFx as createModuleFx } from '../../../common/fx/index.js';

export function createFx(ctx) {
  const m = createModuleFx(ctx), p = { x: 0, y: 0, z: 0 };
  const at = (x, y, z) => { p.x = x; p.y = y; p.z = z; return p; };
  return {
    module: m,
    debris(x, y, z, palette, count = 10, power = 1) { m.debris({ x, y, z }, palette, count, { style: 'cubes', speed: 5 * power, size: 0.9 }); },
    sparks(x, y, z, count = 6) { m.sparks({ x, y, z }, null, count); },
    explosion(x, y, z, power = 1) { m.explosion({ x, y, z }, power, { style: 'cubes' }); },
    smoke(x, y, z, size = 1) { m.smoke({ x, y, z }, size, true); },
    bullet(x, y, z, vx, vz, c = 0xfad24c) { m.debris({ x, y, z }, [c], 1, { style: 'cubes', speed: 0.2, size: 0.28 }); },
    update(dt) { m.update(dt); },
    clear() { m.clear(); },
    dispose() { m.dispose(); },
  };
}
