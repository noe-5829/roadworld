// Faisceaux de phares : deux colonnes de lumière douces, visibles la nuit et surtout dans la brume, la pluie ou la neige.
// Pourquoi pas un simple cône translucide : à 14 facettes en mélange additif il montre ses arêtes (des triangles nets) et s'additionne avec
// l'autre cône au milieu (des « couches »). Ici chaque pixel calcule la LONGUEUR DE BROUILLARD ÉCLAIRÉ que le regard traverse dans le faisceau
// (intersection du rayon de vue et du cône, par la formule) : la lumière est forte quand on regarde dans l'axe, s'éteint toute seule vers le bord,
// et il n'y a plus aucune arête ni couche. Deux appels de rendu, aucune lumière dynamique, aucune texture.
// Le faisceau ne remplace PAS l'éclairage de la route (c'est le projecteur du jeu, sur un sol éclairé par pixel : voir AGENT.md).
//
//   const beams = createHeadlightBeams(ctx, vehicle.group);        // le véhicule regarde vers −Z
//   beams.update(night /*0..1*/, haze /*0..1 : brume, pluie, neige*/);
//   beams.dispose();
export function createHeadlightBeams(ctx, group, o = {}) {
  const THREE = ctx.THREE;
  const length = o.length ?? 30, radius = o.radius ?? 5.2, segments = o.segments ?? 24;
  const p0 = group.position.clone(), q0 = group.quaternion.clone(), s0 = group.scale.clone();                       // on mesure le véhicule à l'origine : la boîte est dans SON repère
  group.position.set(0, 0, 0); group.quaternion.identity(); group.scale.set(1, 1, 1); group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group), size = box.getSize(new THREE.Vector3());
  group.position.copy(p0); group.quaternion.copy(q0); group.scale.copy(s0); group.updateMatrixWorld(true);
  const sx = o.spacing ?? Math.max(1.2, size.x) * 0.3, y = o.y ?? box.min.y + size.y * 0.42, z = o.z ?? box.min.z - 0.05;
  const geo = new THREE.ConeGeometry(radius, length, segments, 1, true); geo.translate(0, -length / 2, 0); geo.rotateX(Math.PI / 2);   // pointe au phare, évasé vers −Z
  const vert = `varying vec3 vPos;
    void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const frag = `uniform vec3 uColor; uniform float uOpacity; uniform vec3 uCam; uniform float uLen; uniform float uRad; varying vec3 vPos;
    vec3 O; vec3 D;
    // densité de lumière en un point du regard : forte près de l'axe, nulle au bord, plus forte près du phare
    float dens(float t) {
      vec3 P = O + D * t;
      float u = -P.z / uLen, R = uRad * max(u, 0.0);
      return smoothstep(R, R * 0.3, length(P.xy)) * smoothstep(0.0, 0.10, u) * (1.0 - smoothstep(0.55, 1.0, u));
    }
    // intégrale de la densité sur [ta, tb] : 6 points fixes dans l'intervalle (aucun tirage au hasard, donc aucun grain)
    float integ(float ta, float tb) {
      if (tb <= ta) return 0.0;
      float acc = 0.0;
      for (int i = 0; i < 6; i++) acc += dens(mix(ta, tb, (float(i) + 0.5) / 6.0));
      return acc * (tb - ta) / 6.0;
    }
    void main() {
      O = uCam;
      float tx = length(vPos - uCam);
      D = (vPos - uCam) / tx;
      // Caméra hors du faisceau : on regarde la paroi d'entrée (face avant). Dedans : on regarde la paroi de sortie (face arrière).
      float uc = -O.z / uLen;
      bool inside = uc > 0.0 && uc < 1.0 && length(O.xy) < uRad * uc;
      if (gl_FrontFacing == inside) discard;
      // tranche du faisceau : 0 ≤ −z ≤ L
      float tz0 = -O.z / D.z, tzL = (-uLen - O.z) / D.z;
      float tA = max(min(tz0, tzL), 0.0), tB = max(tz0, tzL);
      if (abs(D.z) < 1e-5) { tA = 0.0; tB = (O.z < 0.0 && O.z > -uLen) ? 400.0 : -1.0; }
      // intersection exacte du regard et du cône x²+y² = k²z²
      float k = uRad / uLen, k2 = k * k;
      float a = dot(D.xy, D.xy) - k2 * D.z * D.z, b = dot(O.xy, D.xy) - k2 * O.z * D.z, c = dot(O.xy, O.xy) - k2 * O.z * O.z;
      float disc = b * b - a * c, I = 0.0;
      if (abs(a) < 1e-6) {                                              // regard parallèle à la paroi : équation du premier degré
        float tr = -c / (2.0 * b);
        I = b > 0.0 ? integ(tA, min(tB, tr)) : integ(max(tA, tr), tB);
      } else if (a > 0.0) {                                             // l'intérieur est entre les deux racines
        if (disc > 0.0) { float sq = sqrt(disc); I = integ(max((-b - sq) / a, tA), min((-b + sq) / a, tB)); }
      } else {                                                          // regard presque dans l'axe : l'intérieur est en dehors des racines
        if (disc > 0.0) { float sq = sqrt(disc), r1 = (-b + sq) / a, r2 = (-b - sq) / a; I = integ(tA, min(tB, min(r1, r2))) + integ(max(tA, max(r1, r2)), tB); }
        else I = integ(tA, tB);
      }
      float thick = 1.0 - exp(-I / 7.0);                                // la lumière diffusée sature (Beer-Lambert) : jamais de boule blanche
      float phase = 0.20 + 0.80 * pow(0.5 + 0.5 * D.z, 2.0);            // diffusion vers l'avant : le faisceau éblouit de face, il est discret vu de derrière
      gl_FragColor = vec4(uColor, uOpacity * thick * phase);
    }`;
  const cones = [-1, 1].map((s) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(o.color ?? 0xfff1cf) }, uOpacity: { value: 0 }, uCam: { value: new THREE.Vector3() }, uLen: { value: length }, uRad: { value: radius } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: vert, fragmentShader: frag,
    });
    const m = new THREE.Mesh(geo, mat); m.position.set(s * sx, y, z); m.rotation.x = 0.04; m.renderOrder = 3; m.frustumCulled = false;
    const tmp = new THREE.Vector3();
    m.onBeforeRender = (renderer, scene, camera) => { m.updateWorldMatrix(true, false); mat.uniforms.uCam.value.copy(m.worldToLocal(tmp.setFromMatrixPosition(camera.matrixWorld))); mat.uniformsNeedUpdate = true; };
    group.add(m); return m;
  });
  return {
    cones,
    /** night : 0 (jour) … 1 (nuit) ; haze : 0..1 (brume, pluie, neige : plus il y en a, plus le faisceau se voit). */
    update(night, haze = 0) {
      const k = night > 0.4 ? Math.min(1, (night - 0.4) * 2) : 0, op = k * (0.45 + 1.30 * haze);
      for (const c of cones) { c.material.uniforms.uOpacity.value = op; c.visible = k > 0.004; }
    },
    dispose() { geo.dispose(); for (const c of cones) { c.material.dispose(); group.remove(c); } },
  };
}
