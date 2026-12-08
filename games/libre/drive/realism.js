// Conduite réaliste de Libre, par-dessus la physique du module véhicules (réglage propre à Libre, aucun fichier commun touché).
//  • Transfert de masse : freiner enfonce le nez, accélérer le relève, prendre un virage penche la caisse ; ces mouvements passent par un ressort amorti.
//  • Cercle d'adhérence : freiner ou accélérer en plein virage use l'adhérence latérale (la voiture glisse plus).
//  • Sol : asphalte (sec / mouillé), herbe et terre (boue quand il pleut), neige et sable (déjà finement réglés par la physique commune).
//  • Suspension : la caisse suit les bosses et s'écrase aux réceptions ; la suspension achetée amortit mieux.
export function createRealism() {
  const r = { ax: 0, pitch: 0, pv: 0, roll: 0, rv: 0, heave: 0, hv: 0, lastSpeed: 0, lastYaw: 0, lastY: 0, lastVy: 0, yawRate: 0, p0: null, ready: false, surface: 'road', grip: 1, mud: 0 };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /** À appeler après chaque changement de réglage (création, achat) : mémorise les valeurs de base. */
  r.base = (P) => { r.p0 = { latRoad: P.latRoad, latOff: P.latOff, maxOff: P.maxOff, brake: P.brake }; };

  /** Avant veh.step : adhérence selon le sol, la pluie et l'effort demandé aux pneus. */
  r.prepare = (veh, world, wet) => {
    if (!r.p0) return;
    const s = veh.state, P = veh.P;
    const surf = s.onGround ? world.surface(s.x, s.z) : 'road';
    r.surface = surf;
    const road = surf === 'road';
    // route mouillée : on perd jusqu'à un tiers d'adhérence ; hors route, la pluie fait de la boue sur l'herbe et la terre
    const mud = !road && (surf === 'grass' || surf === 'dirt') ? wet : 0;
    r.mud = mud;
    const wetGrip = road ? 1 - 0.34 * wet : 1 - 0.30 * mud;
    // cercle d'adhérence : plus on demande (freinage/accélération + virage), moins il reste de grip latéral
    const comb = Math.min(1, Math.hypot(r.ax / 9, (r.yawRate * s.speed) / 15));
    const circle = 1 - 0.2 * comb;
    r.grip = wetGrip * circle;
    P.latRoad = r.p0.latRoad * r.grip;
    P.latOff = r.p0.latOff * (1 - 0.3 * mud) * circle;
    P.maxOff = r.p0.maxOff * (1 - 0.14 * mud);
    P.brake = r.p0.brake * (road ? 1 - 0.28 * wet : 1);              // freinage allongé sur sol mouillé
  };

  /** Après veh.step : mouvements de caisse (visuels seulement). susp : niveau de la suspension (0..3). */
  r.visual = (dt, veh, susp = 0) => {
    const s = veh.state, g = veh.group;
    dt = clamp(dt, 1 / 240, 1 / 20);
    if (!r.ready) { r.lastSpeed = s.speed; r.lastYaw = s.yaw; r.lastY = s.y; r.ready = true; }
    const ax = (s.speed - r.lastSpeed) / dt;
    let dyaw = s.yaw - r.lastYaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const yr = dyaw / dt, vy = (s.y - r.lastY) / dt, az = (vy - r.lastVy) / dt;
    r.lastSpeed = s.speed; r.lastYaw = s.yaw; r.lastY = s.y; r.lastVy = vy;
    const f = 1 - Math.exp(-dt * 6);
    r.ax += (clamp(ax, -30, 30) - r.ax) * f; r.yawRate += (clamp(yr, -4, 4) - r.yawRate) * f;
    const k = 95, c = 12 + 3 * susp;
    const ground = s.onGround;
    const ay = r.yawRate * s.speed;
    const tp = ground ? clamp(r.ax * 0.0028, -0.055, 0.045) : 0, tr = ground ? clamp(-ay * 0.0032, -0.075, 0.075) : 0;
    r.pv += ((tp - r.pitch) * k - r.pv * c) * dt; r.pitch += r.pv * dt;
    r.rv += ((tr - r.roll) * k - r.rv * c) * dt; r.roll += r.rv * dt;
    const forced = ground ? clamp(-az * 0.012, -0.5, 0.5) : 0;
    r.hv += ((forced - r.heave) * 160 - r.hv * (14 + 4 * susp)) * dt; r.heave += r.hv * dt;
    if (s.landed > 1.5) r.hv -= Math.min(2.4, s.landed * 0.18) / (1 + 0.4 * susp);
    r.heave = clamp(r.heave, -0.16, 0.08);
    g.rotation.x += r.pitch; g.rotation.z += r.roll; g.position.y += r.heave;
  };
  return r;
}
