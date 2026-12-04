// Ensemble de particules instanciées (tableaux plats, aucune allocation par image).
// Deux familles : solides (cubes / éclats, gravité et rebond) et affiches (flammes, halos, fumée) dessinées face à la caméra.
// Un seul InstancedMesh par ensemble → un appel de rendu par ensemble, quel que soit le nombre de particules.
// Les particules « attachées » (flammes de capot) vivent dans le repère d'un objet : elles le suivent exactement, sans traîner derrière.

/** Halo doux (étincelles, lueur, fumée) généré par code. */
export function makeHaloTexture(THREE, size = 32) {
  const d = new Uint8Array(size * size * 4), r = size / 2;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = Math.hypot(i + 0.5 - r, j + 0.5 - r) / r, a = u >= 1 ? 0 : Math.pow(1 - u, 1.6), k = (j * size + i) * 4;
    d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** Langue de feu : base arrondie claire, corps orange, pointe rouge sombre qui s'effile et ondule. Couleur ET forme sont dans la texture. */
export function makeFlameTexture(THREE, W = 48, H = 96) {
  const d = new Uint8Array(W * H * 4);
  const ramp = [[0, 1, 0.97, 0.7], [0.28, 1, 0.74, 0.18], [0.6, 0.98, 0.34, 0.07], [0.88, 0.62, 0.1, 0.03], [1, 0.2, 0.03, 0.02]];
  const col = (t) => { for (let i = 1; i < ramp.length; i++) if (t <= ramp[i][0]) { const a = ramp[i - 1], b = ramp[i], k = (t - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; } return ramp[ramp.length - 1].slice(1); };
  for (let j = 0; j < H; j++) {
    const v = (j + 0.5) / H;                                   // 0 = bas de la flamme, 1 = pointe (texture lue de bas en haut)
    const half = Math.pow(1 - v, 0.85) * (0.12 + 0.88 * Math.sin(Math.min(1, v / 0.22) * Math.PI / 2)) * 0.5, c = 0.5 + 0.09 * Math.sin(v * 5.2) * v;
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / W, e = Math.abs(x - c) / Math.max(1e-4, half);
      const a = e >= 1 ? 0 : Math.pow(1 - e * e, 1.15) * Math.min(1, (1 - v) * 3.2) * Math.min(1, v * 14 + 0.25);
      const rgb = col(Math.min(1, v * 0.95 + e * 0.5)), k = (j * W + i) * 4;
      d[k] = Math.round(rgb[0] * 255); d[k + 1] = Math.round(rgb[1] * 255); d[k + 2] = Math.round(rgb[2] * 255); d[k + 3] = Math.round(a * 255);
    }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const BILL_VERT = `
attribute float aAlpha;
varying vec2 vUv; varying vec3 vCol; varying float vA;
uniform float uFade; uniform float uBottom;
void main() {
  vUv = uv;
  #ifdef USE_INSTANCING_COLOR
    vCol = instanceColor;
  #else
    vCol = vec3(1.0);
  #endif
  vec4 mv = viewMatrix * modelMatrix * (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0));
  vec2 sc = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
  vec2 p = position.xy; if (uBottom > 0.5) p.y += 0.5;           // flammes : posées par le bas
  mv.xy += p * sc;
  vA = aAlpha * (uFade > 0.5 ? smoothstep(3.0, 6.5, -mv.z) : 1.0);  // fumée : invisible à moins de 3 m de la caméra
  gl_Position = projectionMatrix * mv;
}`;
const BILL_FRAG = `
#include <common>
uniform sampler2D map;
varying vec2 vUv; varying vec3 vCol; varying float vA;
void main() {
  vec4 t = texture2D(map, vUv);
  float a = t.a * vA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(t.rgb * vCol, a);
  #include <encodings_fragment>
}`;
export function makeBillboardMaterial(THREE, map, additive, fade, bottom) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uFade: { value: fade ? 1 : 0 }, uBottom: { value: bottom ? 1 : 0 } },
    vertexShader: BILL_VERT, fragmentShader: BILL_FRAG, transparent: true, depthWrite: false, fog: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

/**
 * @param {{geometry, material, max:number, billboard?:boolean, gravity?:number, bounce?:number, drag?:number, tumble?:boolean, lick?:boolean, mats?:Float32Array}} o
 *  lick : taille en « langue de feu » (naît, s'allonge, s'effile) ; mats : matrices des objets porteurs (16 flottants par emplacement).
 */
export function createParticleSet(THREE, o) {
  const N = o.max, bill = !!o.billboard, g = o.gravity ?? 0, bounce = o.bounce ?? 0.3, drag = o.drag ?? 0, lick = !!o.lick, mats = o.mats || null;
  const mesh = new THREE.InstancedMesh(o.geometry, o.material, N);
  mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  let alphaAttr = null;
  if (bill) { alphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); alphaAttr.setUsage(THREE.DynamicDrawUsage); o.geometry.setAttribute('aAlpha', alphaAttr); }
  mesh.count = 0;
  const F = () => new Float32Array(N);
  const x = F(), y = F(), z = F(), vx = F(), vy = F(), vz = F(), age = F(), life = F(), s0 = F(), grow = F(), r = F(), gr = F(), b = F(), a0 = F(), ay = F(), ax = F(), sy = F(), sx = F(), asp = F();
  const on = new Uint8Array(N), still = new Uint8Array(N), own = new Int8Array(N);
  let ptr = 0, cap = N, live = 0;
  const set = {
    mesh, get live() { return live; }, get cap() { return cap; },
    setCap(n) { cap = Math.max(1, Math.min(N, n | 0)); if (ptr >= cap) ptr = 0; },
    /** opt : { alpha, grow, aspect (largeur/hauteur), own (emplacement porteur : x,y,z deviennent locaux) } */
    spawn(px, py, pz, ux, uy, uz, size, lifeS, cr, cg, cb, opt) {
      const i = ptr; ptr = (ptr + 1) % cap;
      if (!on[i]) live++;
      on[i] = 1; still[i] = 0; x[i] = px; y[i] = py; z[i] = pz; vx[i] = ux; vy[i] = uy; vz[i] = uz;
      s0[i] = size; age[i] = 0; life[i] = lifeS; r[i] = cr; gr[i] = cg; b[i] = cb;
      a0[i] = opt && opt.alpha !== undefined ? opt.alpha : 1; grow[i] = opt && opt.grow || 0; asp[i] = opt && opt.aspect || 1;
      own[i] = opt && opt.own !== undefined ? opt.own : -1;
      ay[i] = Math.random() * 6.283; ax[i] = Math.random() * 6.283;
      sy[i] = o.tumble ? (Math.random() - 0.5) * 14 : 0; sx[i] = o.tumble ? (Math.random() - 0.5) * 14 : 0;
      return i;
    },
    update(dt, ground) {
      for (let i = 0; i < N; i++) {
        if (!on[i]) continue;
        age[i] += dt;
        if (age[i] >= life[i]) { on[i] = 0; live--; continue; }
        if (still[i]) continue;
        if (own[i] >= 0) { x[i] += (vx[i] + Math.cos(age[i] * 9 + ay[i]) * 0.35) * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt; continue; }
        vy[i] -= g * dt;
        if (drag) { const k = Math.max(0, 1 - drag * dt); vx[i] *= k; vy[i] *= k; vz[i] *= k; }
        x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt;
        ay[i] += sy[i] * dt; ax[i] += sx[i] * dt;
        if (g > 0 && ground) {
          const h = ground(x[i], z[i]) + s0[i] * 0.45;
          if (y[i] < h) {
            y[i] = h;
            if (vy[i] < -1.2) { vy[i] = -vy[i] * bounce; vx[i] *= 0.6; vz[i] *= 0.6; sy[i] *= 0.5; sx[i] *= 0.5; }
            else { vx[i] = vy[i] = vz[i] = 0; still[i] = 1; sy[i] = sx[i] = 0; }
          }
        }
      }
    },
    flush() {
      const m = mesh.instanceMatrix.array, c = mesh.instanceColor.array;
      let n = 0;
      for (let i = 0; i < N; i++) {
        if (!on[i]) continue;
        const u = age[i] / life[i], o4 = n * 16;
        let px = x[i], py = y[i], pz = z[i];
        if (own[i] >= 0 && mats) {                                // repère de l'objet porteur → monde
          const M = own[i] * 16;
          px = mats[M] * x[i] + mats[M + 4] * y[i] + mats[M + 8] * z[i] + mats[M + 12];
          py = mats[M + 1] * x[i] + mats[M + 5] * y[i] + mats[M + 9] * z[i] + mats[M + 13];
          pz = mats[M + 2] * x[i] + mats[M + 6] * y[i] + mats[M + 10] * z[i] + mats[M + 14];
        }
        if (bill) {
          let s, al = a0[i];
          if (lick) {
            s = s0[i] * Math.max(0.001, Math.sin(Math.PI * Math.pow(u, 0.62)));        // naît, s'allonge, se rétracte : une langue, pas une boule
            al *= (0.78 + 0.22 * Math.sin(age[i] * 41 + ay[i])) * (u > 0.75 ? (1 - u) / 0.25 : 1);
          } else {
            s = Math.max(0.01, s0[i] * (1 + grow[i] * age[i]));
            al *= u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88;
          }
          alphaAttr.array[n] = al;
          m[o4] = s * asp[i]; m[o4 + 1] = 0; m[o4 + 2] = 0; m[o4 + 4] = 0; m[o4 + 5] = s; m[o4 + 6] = 0; m[o4 + 8] = 0; m[o4 + 9] = 0; m[o4 + 10] = s;
        } else {
          const s = s0[i] * (u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1);
          const ca = Math.cos(ay[i]), sa = Math.sin(ay[i]), cb = Math.cos(ax[i]), sb = Math.sin(ax[i]);
          m[o4] = ca * s; m[o4 + 1] = 0; m[o4 + 2] = -sa * s; m[o4 + 4] = sa * sb * s; m[o4 + 5] = cb * s; m[o4 + 6] = ca * sb * s;
          m[o4 + 8] = sa * cb * s; m[o4 + 9] = -sb * s; m[o4 + 10] = ca * cb * s;
        }
        m[o4 + 3] = 0; m[o4 + 7] = 0; m[o4 + 11] = 0; m[o4 + 12] = px; m[o4 + 13] = py; m[o4 + 14] = pz; m[o4 + 15] = 1;
        c[n * 3] = r[i]; c[n * 3 + 1] = gr[i]; c[n * 3 + 2] = b[i];
        n++;
      }
      mesh.count = n;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; if (alphaAttr) alphaAttr.needsUpdate = true; }
    },
    shift(dx, dz) { for (let i = 0; i < N; i++) if (on[i] && own[i] < 0) { x[i] -= dx; z[i] -= dz; } },
    clear() { on.fill(0); live = 0; mesh.count = 0; },
    dispose() { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); },
  };
  return set;
}
