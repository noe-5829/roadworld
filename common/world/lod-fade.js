// Fondu entre les arbres détaillés et simplifiés d'un quart de cellule (~0,5 s) : les deux versions sont dessinées ensemble, chacune sur une
// partie complémentaire des points de l'écran (trame). Matériaux : copies du matériau du monde, qui ne gardent que la part de trame demandée.
export const FADE_STEPS = 4, FADE_MS = 120;          // 4 paliers de 120 ms
export const APPEAR_MS = 150;                          // cellule qui arrive : mêmes paliers, de 150 ms

/** [matériau du monde, 4 « apparaît » (20 à 80 %), 4 « disparaît » (le complément)] : l'indice = materialIndex des groupes (cell.js, lodGroups). */
export function createFadeMaterials(world, name = '') {      // name : un programme à part par matériau d'origine
  // le shader d'ORIGINE, gardé maintenant : la pluie et la neige (common/sky/surface.js) greffent ensuite chaque matériau, copies comprises.
  // Appeler world.onBeforeCompile à la compilation greffait la copie deux fois (« vRwPos : redefinition »).
  const out = [world], base = world.onBeforeCompile;
  for (const hide of [false, true]) {
    for (let k = 1; k <= FADE_STEPS; k++) {
      const p = k / (FADE_STEPS + 1), m = world.clone(), range = { value: { x: hide ? p : 0, y: hide ? 1.01 : p } };
      m.onBeforeCompile = (sh, renderer) => {
        base.call(m, sh, renderer);
        sh.uniforms.uFade = range;
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uFade;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float fadeAt = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (fadeAt < uFade.x || fadeAt >= uFade.y) discard;`);
      };
      m.customProgramCacheKey = () => 'rw-world-fade' + name;
      out.push(m);
    }
  }
  return out;
}
