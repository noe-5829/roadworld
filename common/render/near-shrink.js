// Un arbre qui passe contre la caméra s'amincit au lieu de boucher l'écran (agent 9).
// Pour des InstancedMesh seulement. Le calcul est fait par sommet : pas de `discard`, donc aucun coût par pixel (important sur un PC faible).
// shrinkNearCamera(material) renvoie une COPIE du matériau (mémorisée) : les autres objets qui utilisent l'original ne changent pas.
const copies = new WeakMap();

export function shrinkNearCamera(material, { pres = 1, loin = 6, reste = 0.15, couloir = null } = {}) {
  let out = copies.get(material);
  if (out) return out;
  out = material.clone();
  const avant = material.onBeforeCompile;
  out.onBeforeCompile = function (shader, renderer) {
    if (avant) avant.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vec3 rwPied = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
    float rwK = clamp((distance(rwPied.xz, cameraPosition.xz) - ${pres.toFixed(2)}) / ${(loin - pres).toFixed(2)}, ${reste.toFixed(2)}, 1.0);${couloir ? `
    vec3 rwVue = (viewMatrix * vec4(rwPied, 1.0)).xyz;
    rwK = min(rwK, mix(${reste.toFixed(2)}, 1.0, max(smoothstep(${couloir.demi.toFixed(2)}, ${(couloir.demi * 3).toFixed(2)}, abs(rwVue.x)), smoothstep(${couloir.fond.toFixed(2)}, ${(couloir.fond + 5).toFixed(2)}, -rwVue.z))));` : ''}
    transformed.xz *= rwK;
  #endif`);
  };
  out.customProgramCacheKey = () => 'rw-near-shrink:' + pres + ':' + loin + ':' + reste + ':' + JSON.stringify(couloir) + ':' + (avant ? avant.toString() : '');
  copies.set(material, out);
  return out;
}
