// Araignée géante (intermédiaire de Goofy) : huit pattes à trois segments, marche en tétrapodes alternés,
// abdomen qui oscille, crochets et huit yeux. Taille : corps ≈ 3,6 m, envergure ≈ 5 m (réglable par `scale`).
import { B, S, C, T, tint } from './geo.js';

const PI = Math.PI;

/** Araignée géante (0 brune à sablier rouge, 1 noire aux yeux jaunes, 2 pâle des cavernes). */
export function spider(v) {
  const i = (v | 0) % 3, dark = [0x3a2a22, 0x17151a, 0x7d7566][i], mark = [0xb02a2a, 0x8a1d1d, 0x4a4a42][i], eyeC = [0xe24b4b, 0xfad24c, 0x1d1d1a][i];
  const leg = tint(dark, 1.15), fang = 0xe8dcc0;

  // abdomen = « queue » (il oscille quand l'araignée marche)
  const abd = [S(1.9, 1.6, 2.2, dark, 0, 0, 0.9), S(0.9, 0.7, 0.9, tint(dark, 1.1), 0, -0.1, 2.0),
    S(0.55, 0.22, 0.75, mark, 0, 0.72, 0.7), S(0.4, 0.2, 0.4, mark, 0, 0.62, 1.35),
    S(0.2, 0.2, 0.26, tint(dark, 0.7), 0, -0.05, 2.45)];                            // filières
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) abd.push(S(0.14, 0.1, 0.3, tint(dark, 1.45), sx * (0.55 + k * 0.1), 0.35 - k * 0.2, 0.4 + k * 0.45));

  const body = [S(1.25, 0.95, 1.35, tint(dark, 1.05), 0, 1.2, -0.65), S(0.6, 0.45, 0.5, dark, 0, 1.15, 0.12)];
  const head = [S(0.34, 0.38, 0.32, dark, -0.26, -0.08, 0), S(0.34, 0.38, 0.32, dark, 0.26, -0.08, 0),
    C(0.16, 0.55, 0.16, fang, -0.26, -0.5, -0.06, PI, 0, 0), C(0.16, 0.55, 0.16, fang, 0.26, -0.5, -0.06, PI, 0, 0),
    S(0.24, 0.24, 0.2, eyeC, -0.2, 0.3, -0.2), S(0.24, 0.24, 0.2, eyeC, 0.2, 0.3, -0.2),
    S(0.12, 0.12, 0.1, eyeC, -0.42, 0.22, -0.12), S(0.12, 0.12, 0.1, eyeC, 0.42, 0.22, -0.12),
    S(0.1, 0.1, 0.09, eyeC, -0.1, 0.5, -0.12), S(0.1, 0.1, 0.09, eyeC, 0.1, 0.5, -0.12),
    T([[-0.55, -0.05, 0.05], [-0.7, -0.35, -0.2], [-0.62, -0.7, -0.35]], 0.07, 0.04, leg),   // pédipalpes
    T([[0.55, -0.05, 0.05], [0.7, -0.35, -0.2], [0.62, -0.7, -0.35]], 0.07, 0.04, leg)];

  const d = {
    rig: 'crawl', body, upper: null,
    head: { pivot: [0, 1.15, -1.3], parts: head, base: { x: 0, y: 0, z: 0 } },
    tail: { pivot: [0, 1.25, 0.2], parts: abd },
    zones: [{ n: 'abdomen', x: 0, y: 1.3, z: 1.1, r: 1.05, m: 1.2 }, { n: 'body', x: 0, y: 1.2, z: -0.65, r: 0.75, m: 1.3 }, { n: 'head', x: 0, y: 1.15, z: -1.3, r: 0.5, m: 2 }],
    limbs: [], roll: 0, baseY: 0, height: 2.3, length: 4.0, radius: 2.5,
    gait: { kind: 'crawl', stride: 1.9, walk: 2.2, run: 7, bob: 0.03 },
  };
  const fz = [-1, -0.35, 0.35, 1];
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z = fz[k];
    d.limbs.push({
      pivot: [sx * 0.5, 1.2, -1.2 + k * 0.38], ph: ((k % 2 === 0) === (sx > 0)) ? 0 : PI, ax: 'y', amp: 0.3, lift: 0.3, liftAx: 'z', sg: sx, role: 'leg',
      parts: [T([[0, 0, 0], [sx * 0.9, 0.7, z * 0.5], [sx * 1.7, 0.2, z * 1.1], [sx * 2.3, -1.2, z * 1.4]], 0.11, 0.04, leg), S(0.26, 0.26, 0.26, tint(dark, 1.3), sx * 0.9, 0.7, z * 0.5), S(0.2, 0.2, 0.2, tint(dark, 1.3), sx * 1.7, 0.2, z * 1.1),
        B(0.12, 0.05, 0.12, tint(dark, 0.7), sx * 2.3, -1.2, z * 1.4)],
    });
  }
  return d;
}
