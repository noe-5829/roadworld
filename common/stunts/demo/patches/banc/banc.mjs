// Banc de mesure de la loi de décollage / adhérence : compare la physique actuelle (common/vehicles/physics.js, « A ») à la loi corrigée
// (physics-loi-de-vol.js, « B »). Sans navigateur : node common/stunts/demo/patches/banc/banc.mjs <mode>
//   simple   terrains construits à la main (collines, ruptures de pente, rampes, bosses, descente, creux) × 4 vitesses
//   reel     30 trajets droits sur le terrain réel de common/world : vols/km, longueur, hauteur, chocs
//   gravite  effet de la gravité sur la fréquence des sauts de colline (terrain réel)
//   travel   effet du débattement de suspension (terrain réel)
// Script de développement (jamais chargé par un jeu, hors précache car sous `demo/`) : il lit des fichiers INTERNES de vehicles et de world, ce que
// `tools/check-imports.mjs` interdit aux modules ; les imports sont donc dynamiques et explicites. Exception à valider par le chef.
const rel = (p) => import(new URL(p, import.meta.url).href);
const A = await rel('../../../../vehicles/physics.js');
const B = await rel('./physics-loi-de-vol.mjs');
const { heightAt } = await rel('../../../../world/terrain.js');

const dims = { track: 1.7, wheelBase: 2.6, length: 4.5, width: 1.9, zFront: -2.2, zBack: 2.2, height: 1.5 };
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const routes = Array.from({ length: 30 }, () => ({ x: (rnd() - 0.5) * 5000, z: (rnd() - 0.5) * 5000, yaw: rnd() * Math.PI * 2 }));
const withP = (ph, o) => ({ ...ph, resolvePreset: (n, h, st) => ({ ...ph.resolvePreset(n, h, st), ...o }) });

function run(ph, preset, G, x, z, yaw, v0, maxDist) {
  const P = ph.resolvePreset(preset, {}, { engine: 3 }), st = ph.initState({});
  st.x = x; st.z = z; st.yaw = yaw; const fx = -Math.sin(yaw), fz = -Math.cos(yaw); st.vx = fx * v0; st.vz = fz * v0; st.speed = v0; st.y = G(x, z);
  st.vy = (G(x + st.vx * 0.01, z + st.vz * 0.01) - st.y) / 0.01;                    // départ « roulant » : même vitesse verticale que le sol
  const v = { state: st, P, world: { groundAt: G, surface: () => 'road' }, dims, spec: { kind: 'car', wheelR: 0.34 }, destroyed: false, perfK: 1, pull: 0 };
  let was = true, flights = 0, air = 0, x0 = 0, z0 = 0, longest = 0, maxAlt = 0, maxLand = 0, dist = 0, px = x, pz = z; const landings = [];
  for (let i = 0; i < 60 * 40 && dist < maxDist; i++) {
    ph.stepGround(v, 1 / 60, { throttle: Math.hypot(st.vx, st.vz) < v0 ? 0.7 : 0, steer: 0 });
    dist += Math.hypot(st.x - px, st.z - pz); px = st.x; pz = st.z;
    if (!st.onGround) { air++; maxAlt = Math.max(maxAlt, st.alt); if (was) { flights++; x0 = st.x; z0 = st.z; } longest = Math.max(longest, Math.hypot(st.x - x0, st.z - z0)); }
    else if (!was) landings.push(st.landed || 0);
    maxLand = Math.max(maxLand, st.landed || 0); was = st.onGround;
  }
  return { flights, air: air / 60, dist, longest, maxAlt, maxLand, landings };
}
const f = (r) => (r.flights ? `${r.flights}× ${r.air.toFixed(2)}s ${r.longest.toFixed(0)}m h${r.maxAlt.toFixed(1)}` : '—');
function realStats(ph, preset, v0) {
  const rs = routes.map((r) => run(ph, preset, heightAt, r.x, r.z, r.yaw, v0, 700)), km = rs.reduce((a, r) => a + r.dist, 0) / 1000;
  return { vk: (rs.reduce((a, r) => a + r.flights, 0) / km).toFixed(1), tr: rs.filter((r) => r.flights).length, vmax: Math.max(...rs.map((r) => r.longest)).toFixed(0), alt: Math.max(...rs.map((r) => r.maxAlt)).toFixed(1), choc: Math.max(...rs.map((r) => r.maxLand)).toFixed(0), rs };
}
const mode = process.argv[2] || 'reel';
if (mode === 'simple') {
  const T = {
    colline: (H, W, s0 = 70) => (s) => (Math.abs(s - s0) < W ? (H / 2) * (1 + Math.cos(Math.PI * (s - s0) / W)) : 0),            // rayon au sommet R = 2W²/(π²H)
    rupture: (a, b, s0 = 60) => (s) => (s < s0 ? -a * s : -a * s0 - b * (s - s0)),
    rampe: (sl, L, s0 = 60) => (s) => (s < s0 ? 0 : s < s0 + L ? sl * (s - s0) : 0),
    bosses: () => (s) => 0.045 * Math.sin(s * 4.8) + 0.04 * Math.sin(s * 2.1 + 1) + 0.02 * Math.sin(s * 9),                       // ondulations de 0,7 à 3 m : bien pire qu'un vrai terrain
    pente: (a) => (s) => -a * s, creux: (R, s0 = 60) => (s) => (s < s0 ? 0 : ((s - s0) ** 2) / (2 * R)),
  };
  const R = (H, W) => (2 * W * W) / (Math.PI ** 2 * H);
  const cases = [[`colline R≈${R(6, 50).toFixed(0)} m`, T.colline(6, 50)], [`colline R≈${R(10, 70).toFixed(0)} m`, T.colline(10, 70)], [`colline R≈${R(15, 100).toFixed(0)} m`, T.colline(15, 100)], ['rupture −5 % → −30 %', T.rupture(0.05, 0.3)], ['rampe 0,2 × 14 m', T.rampe(0.2, 14)], ['rampe 0,05 × 30 m', T.rampe(0.05, 30)], ['bosses (washboard)', T.bosses()], ['descente −15 %', T.pente(0.15)], ['creux R=80', T.creux(80)]];
  for (const preset of ['arcade', 'realistic']) {
    console.log(`\n=== ${preset} · A = loi actuelle · B = loi corrigée · « — » = reste au sol`);
    for (const [n, h] of cases) { let l = n.padEnd(24); for (const v0 of [20, 35, 50, 60]) { const G = (x, z) => h(-z), a = run(A, preset, G, 0, 0, 0, v0, 450), b = run(B, preset, G, 0, 0, 0, v0, 450); l += `${v0} m/s  A ${f(a)}`.padEnd(30) + `B ${f(b)}`.padEnd(26); } console.log(l); }
  }
} else if (mode === 'reel') {
  for (const preset of (process.env.PRESETS || 'arcade,realistic').split(',')) for (const v0 of [25, 40, 55]) {
    console.log(`\n${preset} · ${v0} m/s (${(v0 * 3.6).toFixed(0)} km/h) · 30 trajets de 700 m sur le terrain réel`);
    const out = {}; for (const [n, ph] of [['A actuelle', A], ['B corrigée', B]]) { const s = realStats(ph, preset, v0); out[n] = { 'vols/km': s.vk, 'trajets avec vol': s.tr + '/30', 'vol max (m)': s.vmax, 'hauteur max (m)': s.alt, 'choc max (m/s)': s.choc }; } console.table(out);
  }
} else if (mode === 'gravite') {
  for (const g of (process.argv[3] ? process.argv[3].split(',').map(Number) : [10, 14, 18, 24, 30])) console.log(('g = ' + g).padEnd(7), [20, 30, 40, 55].map((v) => { const s = realStats(withP(B, { gravity: g }), 'realistic', v); return `${(v * 3.6).toFixed(0)} km/h: ${s.vk}/km ${s.tr}/30 ${s.vmax} m`; }).join('  |  '));
} else if (mode === 'travel') {
  for (const t of [0.04, 0.08, 0.12, 0.2]) console.log(('travel ' + t.toFixed(2)).padEnd(12), [30, 40, 55].map((v) => { const s = realStats(withP(B, { travel: t }), 'realistic', v); return `${(v * 3.6).toFixed(0)} km/h: ${s.vk}/km ${s.tr}/30 ${s.vmax} m`; }).join('  |  '));
}
