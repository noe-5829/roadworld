// Étoiles : un seul objet « points » à la profondeur maximale (comme le dôme), qui tourne lentement avec la nuit.
// Scintillement dans le shader (aucun travail JS par image). Masquées par caméra orthographique.
// Une étoile s'éteint derrière un nuage (même formule que le dôme, calculée par étoile) et dans la lueur de la lune : `link(uniformsDuDome)` branche ces réglages.
import { CLOUD_GLSL } from './dome.js';

export function createStars(ctx, { count = 1400 } = {}) {
  const THREE = ctx.THREE;
  const pos = new Float32Array(count * 3), attr = new Float32Array(count * 3);   // taille, phase, teinte
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    pos[i * 3] = Math.cos(a) * s; pos[i * 3 + 1] = u; pos[i * 3 + 2] = Math.sin(a) * s;
    const m = Math.random();
    attr[i * 3] = m < 0.03 ? 2.4 : m < 0.2 ? 1.5 : 1;                              // quelques grosses étoiles
    attr[i * 3 + 1] = Math.random() * 6.283; attr[i * 3 + 2] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aStar', new THREE.BufferAttribute(attr, 3));
  const uniforms = { uRot: { value: new THREE.Matrix4() }, uVis: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uOrtho: { value: 0 }, uSharp: { value: 0 },
    uCCover: { value: 0 }, uCSoft: { value: 0.2 }, uCWind: { value: new THREE.Vector2(0.006, 0.002) }, uCT: { value: 0 }, uMoonDirS: { value: new THREE.Vector3(0, -1, 0) }, uMoonAmtS: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: true, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform mat4 uRot; uniform float uTime; uniform float uPx; uniform float uOrtho;
      uniform float uCCover; uniform float uCSoft; uniform vec2 uCWind; uniform float uCT; uniform vec3 uMoonDirS; uniform float uMoonAmtS;
      ${CLOUD_GLSL}
      attribute vec3 aStar; varying float vA; varying float vT;
      void main() {
        vec3 w = (uRot * vec4(position, 1.0)).xyz;
        vec3 v = mat3(viewMatrix) * w;
        vec4 p = projectionMatrix * vec4(v, 1.0);
        gl_Position = uOrtho > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : p.xyww;
        gl_PointSize = (1.4 + aStar.x * 1.2) * uPx;
        float cov = skyCloudCover(w, uCCover, uCSoft, uCWind, uCT);
        float md = dot(w, uMoonDirS);
        float moon = (1.0 - uMoonAmtS * smoothstep(0.988, 0.9985, md)) * (1.0 - 0.55 * uMoonAmtS * smoothstep(0.95, 0.995, md));
        vA = smoothstep(0.0, 0.18, w.y) * (0.72 + 0.28 * sin(uTime * (1.5 + aStar.z * 2.0) + aStar.y)) * (1.0 - 0.97 * cov) * moon;
        vT = aStar.z;
      }`,
    fragmentShader: `uniform float uVis; uniform float uSharp; varying float vA; varying float vT;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = mix(smoothstep(0.5, 0.05, r), step(r, 0.4), uSharp) * vA * uVis;
        if (a < 0.01) discard;
        vec3 col = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.93, 0.8), vT);
        gl_FragColor = vec4(col, a);
        #include <encodings_fragment>
      }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.renderOrder = 999;
  points.name = 'sky-stars';
  points.onBeforeRender = (renderer, scene, camera) => {
    uniforms.uOrtho.value = camera.isOrthographicCamera ? 1 : 0;
    uniforms.uPx.value = renderer.getPixelRatio();
  };
  return {
    points, uniforms,
    /** Branche les réglages de nuages et de lune du dôme (mêmes objets : rien n'est copié). */
    link(U) { uniforms.uCCover = U.uCover; uniforms.uCSoft = U.uSoft; uniforms.uCWind = U.uWind; uniforms.uCT = U.uTime; uniforms.uMoonDirS = U.uMoonDir; uniforms.uMoonAmtS = U.uMoonAmt; },
    setCount(n) { geo.setDrawRange(0, Math.max(0, Math.min(count, n | 0))); },
    dispose() { geo.dispose(); material.dispose(); },
  };
}
