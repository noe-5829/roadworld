// Dôme de ciel : UN triangle plein écran dessiné à la profondeur maximale, en dernier parmi les opaques.
//  • il ne dépend d'aucune distance : le ciel ne « coupe » jamais, ne se fait jamais rattraper, et ignore l'origine flottante ;
//  • la profondeur (z = w = 1) + l'ordre de rendu font que seuls les pixels non couverts par le décor sont calculés (early-z) ;
//  • soleil (disque + halo), lune (disque avec phase), lueur d'horizon et nuages sont calculés dans ce seul shader : 1 appel, 1 triangle.
// Réglage des nuages par palier : 0 aucun · 1 simple · 2 relief éclairé · 3 + voile de cirrus.

const VERT = /* glsl */`
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;


/** Bruit et couverture nuageuse, partagés par le dôme et les étoiles (une étoile derrière un nuage s'éteint). Les octaves 2 et 3 dérivent doucement : les nuages changent de forme au fil des minutes. */
export const CLOUD_GLSL = /* glsl */`
float skyHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float skyNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), u.x), mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float skyFbm2(vec2 p, float t) { vec2 m = vec2(t * 0.010, -t * 0.007); return 0.64 * skyNoise(p) + 0.36 * skyNoise(p * 2.13 + 7.1 + m); }
float skyFbm3(vec2 p, float t) { vec2 m = vec2(t * 0.010, -t * 0.007); return 0.56 * skyNoise(p) + 0.28 * skyNoise(p * 2.07 + 7.1 + m) + 0.16 * skyNoise(p * 4.3 + 3.3 - m * 2.0); }
// couverture nuageuse (0..1) dans la direction d : même formule que le dôme
float skyCloudCover(vec3 d, float cover, float soft, vec2 wind, float t) {
  float h = max(d.y, 0.0);
  vec2 cp = d.xz / (h + 0.18) * 1.8 + wind * t;
  float n = skyFbm2(cp, t);
  float thr = 0.80 - 0.60 * cover;
  float sheet = smoothstep(0.7, 1.0, cover) * 0.92;
  return mix(smoothstep(thr, thr + soft, n), 1.0, sheet) * smoothstep(0.0, 0.14, d.y) * step(0.004, cover);
}`;

const FRAG = /* glsl */`
uniform vec3 uX; uniform vec3 uY; uniform vec3 uZ;     // axes de la caméra dans le monde
uniform vec2 uTan;                                      // demi-champ (tangentes)
uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uGlow; uniform vec3 uBelt;
uniform vec3 uSunDir; uniform vec2 uSunAz; uniform vec3 uSunCol; uniform float uSunAmt; uniform float uDusk;
uniform vec3 uCloudLit; uniform vec3 uCloudShade; uniform float uCover; uniform float uTime; uniform vec2 uWind;
uniform float uSoft; uniform float uFlat; uniform float uDark;                  // météo : bords doux, aplat, noirceur des nuages
uniform float uFog; uniform vec3 uFogCol; uniform float uSunVis;                // météo : brouillard, soleil voilé
uniform float uFlash; uniform vec3 uFlashCol;                                    // éclair
uniform float uRainbow;                                                            // arc-en-ciel (0 : aucun)
uniform vec3 uMoonDir; uniform vec3 uMoonRight; uniform vec3 uMoonUp; uniform vec3 uMoonLight; uniform float uMoonAmt; uniform vec3 uMoonCol;
uniform float uMoonR; uniform float uPxAng;            // rayon de la lune (radians) ; taille d'un pixel (radians)
varying vec2 vNdc;

${CLOUD_GLSL}

void main() {
  vec3 d = normalize(vNdc.x * uTan.x * uX + vNdc.y * uTan.y * uY - uZ);
  float y = d.y;
  float sd = dot(d, uSunDir);
  vec2 hz = d.xz / max(length(d.xz), 0.0001);
  float aw = max(dot(hz, uSunAz), 0.0);               // 1 = côté du soleil, 0 = côté opposé
  vec3 c;
  float covAll = 0.0;                                   // couverture nuageuse locale (sert au flash d'éclair)

#ifdef FLAT
  // ----- style plat : trois aplats, disque de soleil franc, lune pleine -----
  c = uHor;
  c = mix(c, mix(uHor, uTop, 0.5), step(0.10, y));
  c = mix(c, uTop, step(0.34, y));
  c = mix(c, uHor * 0.9, step(y, 0.0));
  float sunMask = step(0.0, y + 0.02);
  c = mix(c, mix(c, uSunCol, 0.28), step(0.9925, sd) * sunMask);
  c = mix(c, uSunCol, step(0.9972, sd) * sunMask * uSunAmt);
  c = mix(c, uMoonCol, step(0.9984, dot(d, uMoonDir)) * uMoonAmt * step(0.0, y));
#else
  // ----- dégradé atmosphérique : plus pâle vers l'horizon (épaisseur d'air), sol = couleur du brouillard -----
  float e = 1.0 - clamp(y, 0.0, 1.0);
  c = mix(uTop, uHor, pow(e, 3.4));
  c = mix(c, uHor, smoothstep(0.0, -0.2, y));                // sous l'horizon : exactement la couleur de la brume (le grand plan d'eau lointain, fondu dans la brume, ne laisse plus de bord)
  // halos du soleil : voile large + couronne + disque
  float sPos = max(sd, 0.0);
  float ground = smoothstep(-0.12, 0.02, y);
  c += uSunCol * (pow(sPos, 5.0) * 0.10 + pow(sPos, 22.0) * 0.30 + pow(sPos, 420.0) * 1.1) * ground * uSunVis;
  float disc = smoothstep(0.99925, 0.99975, sd) * smoothstep(-0.012, 0.012, y) * uSunAmt;
  vec3 dc = mix(uSunCol * 1.6, vec3(1.6, 1.55, 1.4), smoothstep(0.9996, 0.99995, sd));   // cœur plus blanc
  c = mix(c, max(dc, c), disc);
  // lueur d'horizon côté soleil (orangé) et bande rose poudré du côté opposé : seulement à l'aube et au crépuscule
  float band = exp(-abs(y) * 5.0) * smoothstep(-0.25, 0.0, y);
  c += uGlow * band * (pow(aw, 3.0) * 0.85 + 0.12) * uDusk;
  c += uBelt * exp(-max(y, 0.0) * 6.5) * smoothstep(-0.2, 0.0, y) * pow(1.0 - aw, 2.0) * uDusk * 0.32;
  // lune : disque éclairé selon la phase (le côté clair regarde le vrai soleil), bord adouci, côté sombre quasi transparent (jamais un trou noir), lueur douce
  float md = dot(d, uMoonDir);
  if (uMoonAmt > 0.002 && md > 0.90) {
    float lf = 0.5 + 0.5 * uMoonLight.z;                                                     // part éclairée : 0 nouvelle · 1 pleine
    float mg = (pow(max(md, 0.0), 160.0) * 0.20 + pow(max(md, 0.0), 24.0) * 0.050) * (0.30 + 0.70 * lf);   // couronne serrée + voile large (plus faibles pour un croissant)
    c += uMoonCol * mg * uMoonAmt;
    if (md > 0.99) {
      float px = dot(d, uMoonRight) / uMoonR, py = dot(d, uMoonUp) / uMoonR;
      float r = sqrt(px * px + py * py);
      if (r < 1.3) {
        float nz = sqrt(max(1.0 - r * r, 0.0));
        vec3 n = vec3(px, py, nz);
        float term = smoothstep(-0.10, 0.50, dot(n, uMoonLight));                           // passage jour/nuit lunaire doux
        float tex = 0.82 + 0.18 * (0.5 + 0.5 * sin(px * 2.9 + 1.3) * sin(py * 2.4 + 0.7)) + 0.06 * sin(px * 6.0 + py * 4.0) * sin(py * 5.0 - px * 3.0);   // mers lunaires douces
        vec3 surf = uMoonCol * tex * (0.78 + 0.22 * nz) * term + vec3(0.020, 0.028, 0.045) * (1.0 - term);   // lumière cendrée côté ombre
        float feather = max(0.14, 1.8 * uPxAng / uMoonR);                                    // bord flou, jamais plus fin que ~2 pixels
        float edge = smoothstep(1.0 + feather * 0.5, 1.0 - feather, r);
        c = mix(c, surf, edge * mix(0.14, 1.0, term) * uMoonAmt);
      }
    }
  }
#endif

#if CLOUDQ > 0
  if (y > 0.0) {
  #ifdef FLAT
    // flat : pas de nuages dans le dôme (voir flatclouds.js)
  #else
    float h = y;
    vec2 cp = d.xz / (h + 0.18) * 1.8 + uWind * uTime;
    #if CLOUDQ >= 2
      float n = skyFbm3(cp, uTime);
    #else
      float n = skyFbm2(cp, uTime);
    #endif
    float thr = 0.80 - 0.60 * uCover;                          // 0,45 → 0,53 (éclaircies) ; 1 → 0,20
    float sheet = smoothstep(0.7, 1.0, uCover) * 0.92;         // ciel couvert : une couche continue, le relief reste visible dedans
    float cov = mix(smoothstep(thr, thr + uSoft, n), 1.0, sheet) * smoothstep(0.0, 0.14, h);
    covAll = cov;
    if (cov > 0.002) {
      #if CLOUDQ >= 2
        float n2 = skyFbm3(cp + uSunAz * 0.06, uTime);
        float lit = clamp((n - n2) * 4.6 + 0.58, 0.0, 1.0);
      #else
        float lit = clamp(n * 1.5 - 0.15, 0.0, 1.0);
      #endif
      lit = mix(lit, 0.5, uFlat);                                 // temps couvert : peu de relief
      float thick = smoothstep(thr, thr + 0.38, n);
      vec3 litC = mix(uCloudLit, uGlow * 1.15, uDusk * aw * 0.75);
      vec3 cc = mix(uCloudShade, litC, lit * (1.0 - (0.38 + 0.55 * uDark) * thick));   // orage : base des nuages très sombre
      cc += uSunCol * pow(max(sd, 0.0), 9.0) * (1.0 - thick) * 0.55 * uSunAmt;   // liseré argenté face au soleil
      cc += uMoonCol * pow(max(md, 0.0), 12.0) * (1.0 - 0.5 * thick) * uMoonAmt * 0.30;   // nuages éclairés par la lune
      c = mix(c, cc, cov * 0.97);
    }
    #if CLOUDQ >= 3
      float ci = skyNoise(vec2(cp.x * 0.35, cp.y * 2.4) + uTime * 0.004);
      c = mix(c, uCloudLit, smoothstep(0.55, 0.95, ci) * smoothstep(0.1, 0.5, h) * 0.22 * (1.0 - cov) * (1.0 - uFlat));
    #endif
  #endif
  }
#endif

  // brouillard : tout le bas du ciel prend la couleur du brouillard (même couleur que celle du décor lointain → aucun raccord visible)
  float dense = smoothstep(0.55, 1.0, uFog);            // brouillard épais : il monte jusqu'au zénith ; léger : il reste collé à l'horizon
  if (uRainbow > 0.001 && y > 0.0) {                                                // arc à 42° du point opposé au soleil : rouge dehors, violet dedans
    float t = (acos(clamp(dot(d, -uSunDir), -1.0, 1.0)) - 0.699) / 0.042;
    if (t > 0.0 && t < 1.0) {
      vec3 bow = clamp(vec3(1.5 - abs(4.0 * t - 3.0), 1.5 - abs(4.0 * t - 2.0), 1.5 - abs(4.0 * t - 1.0)), 0.0, 1.0);
      bow.r += 0.35 * (1.0 - smoothstep(0.0, 0.3, t));
      c = mix(c, bow, uRainbow * 0.42 * smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(0.75, 1.0, t)) * smoothstep(0.0, 0.07, y));
    }
  }
  c = mix(c, uFogCol, uFog * mix(1.0 - smoothstep(0.0, 0.55, max(y, 0.0)), 1.0, dense * 0.85));
  c += uFlashCol * uFlash * (0.30 + 0.70 * covAll);     // éclair : le ciel s'éclaire, surtout les nuages
  c += (skyHash(gl_FragCoord.xy) - 0.5) / 255.0;          // tramage : supprime les bandes du dégradé
#ifdef SRGB_OUT
  // tout ce qui précède est composé en espace d'affichage ; le rendu va encoder en sRGB → on décode pour retrouver exactement ce qu'on a composé
  c = max(c, vec3(0.0));
  c = mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045))));
#endif
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

export function createDome(ctx, { flat = false, cloudQuality = 2, srgbOut = false } = {}) {
  const THREE = ctx.THREE;
  const V3 = () => new THREE.Vector3(), C = () => new THREE.Color();
  const uniforms = {
    uX: { value: V3() }, uY: { value: V3() }, uZ: { value: V3() }, uTan: { value: new THREE.Vector2(0.58, 0.58) },
    uTop: { value: C() }, uHor: { value: C() }, uGlow: { value: C() }, uBelt: { value: C() },
    uSunDir: { value: V3() }, uSunAz: { value: new THREE.Vector2(1, 0) }, uSunCol: { value: C() }, uSunAmt: { value: 1 }, uDusk: { value: 0 },
    uCloudLit: { value: C() }, uCloudShade: { value: C() }, uCover: { value: 0.45 }, uTime: { value: 0 }, uWind: { value: new THREE.Vector2(0.006, 0.002) },
    uMoonR: { value: 0.03 }, uPxAng: { value: 0.0017 }, uMoonDir: { value: V3() }, uMoonRight: { value: V3() }, uMoonUp: { value: V3() }, uMoonLight: { value: V3() }, uMoonAmt: { value: 0 }, uMoonCol: { value: C() },
    uSoft: { value: 0.2 }, uFlat: { value: 0 }, uDark: { value: 0 }, uFog: { value: 0 }, uFogCol: { value: C() }, uSunVis: { value: 1 },
    uFlash: { value: 0 }, uRainbow: { value: 0 }, uFlashCol: { value: new THREE.Color(0.75, 0.82, 1.0) },
  };
  const defines = () => ({ CLOUDQ: cloudQuality | 0, ...(flat ? { FLAT: 1 } : {}), ...(srgbOut ? { SRGB_OUT: 1 } : {}) });
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, defines: defines(),
    depthWrite: false, depthTest: true, fog: false,
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;                  // en dernier parmi les opaques : le décor a déjà rempli la profondeur
  mesh.name = 'sky-dome';
  mesh.matrixAutoUpdate = false;

  // Chaque rendu : l'orientation et le champ de la caméra qui regarde (fonctionne avec toute caméra, même isométrique).
  mesh.onBeforeRender = (renderer, scene, camera) => {
    camera.matrixWorld.extractBasis(uniforms.uX.value, uniforms.uY.value, uniforms.uZ.value);
    const p = camera.projectionMatrix.elements;
    if (camera.isOrthographicCamera) uniforms.uTan.value.set(0.55 * (p[5] / p[0]), 0.55);   // caméra orthographique : champ fictif
    else uniforms.uTan.value.set(1 / p[0], 1 / p[5]);
    uniforms.uPxAng.value = 2 * uniforms.uTan.value.y / Math.max(1, renderer.domElement.height);   // angle d'un pixel (adoucit le bord de la lune)
  };

  return {
    mesh, uniforms,
    setCloudQuality(q) {
      if (q === cloudQuality) return;
      cloudQuality = q; material.defines = defines(); material.needsUpdate = true;
    },
    /** À rappeler si le noyau change l'encodage de sortie après la création du ciel. */
    setSrgbOut(on) {
      if (on === srgbOut) return;
      srgbOut = on; material.defines = defines(); material.needsUpdate = true;
    },
    dispose() { geo.dispose(); material.dispose(); },
  };
}
