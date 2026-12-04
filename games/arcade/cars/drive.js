// Conduite arcade : vitesse dans le repère monde, adhérence latérale réglable (dérapage facile), nitro, sauts sur rampes.
// Un seul pas pour tous les véhicules ; l'IA ne fait que remplir `v.ctrl`.
const G = 28;                                    // gravité (m/s²) : un peu plus forte que la réalité, pour des sauts nerveux

export function stepDrive(S, v, dt) {
  const c = v.ctrl, sp = v.spec, w = S.world;
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = -fz, rz = fx;
  let vf = v.vx * fx + v.vz * fz, vr = v.vx * rx + v.vz * rz;
  const air = v.air;
  const nitro = c.nitro && v.nitro > 0.02 && !air && c.throttle > 0;
  const boost = nitro ? 1.55 * (sp.nitro || 1) : 1;
  if (v.slip > 0) v.slip -= dt;
  const vmax = sp.vmax * v.lvlK * boost * (v.slip > 0 ? 0.72 : 1);
  // moteur
  if (!air) {
    if (v.water) { vf *= 1 - 2.2 * dt; vr *= 1 - 2.2 * dt; }
    if (c.throttle > 0) vf += sp.acc * v.lvlK * boost * c.throttle * dt * Math.max(0, 1 - Math.pow(Math.max(0, vf) / vmax, 2));
    else if (c.throttle < 0) {
      if (vf > 1.2) vf = Math.max(0, vf - sp.acc * 1.9 * dt);              // frein
      else vf = Math.max(-vmax * 0.38, vf + sp.acc * 0.7 * c.throttle * dt); // marche arrière avec S
    } else vf -= vf * 0.55 * dt;                                           // frottements
    if (c.hand) vf -= vf * 1.1 * dt;
    // adhérence : le glissement latéral s'éteint plus ou moins vite
    const grip = sp.grip * (c.hand ? 0.16 : 1) * (v.slip > 0 ? 0.5 : 1);
    vr *= Math.exp(-grip * dt);
    // direction : vive à basse vitesse, plus calme à haute vitesse
    const k = Math.min(1, Math.abs(vf) / 4.5) * (vf >= 0 ? 1 : -1);
    const hi = 1 / (1 + (Math.abs(vf) / vmax) * 0.9);
    v.yawRate += ((-c.steer * sp.turn * k * hi * (c.hand ? 1.45 : 1)) - v.yawRate) * Math.min(1, 14 * dt);
  } else v.yawRate += (-c.steer * 0.9 - v.yawRate) * Math.min(1, 3 * dt);   // en l'air : on peut à peine tourner
  v.yaw += v.yawRate * dt;
  const nfx = -Math.sin(v.yaw), nfz = -Math.cos(v.yaw);
  v.vx = nfx * vf + (-nfz) * vr; v.vz = nfz * vf + nfx * vr;                // recompose avec le NOUVEAU cap : le glissement naît ici
  v.speed = vf;
  // nitro : jauge
  if (nitro) v.nitro = Math.max(0, v.nitro - dt * 0.28); else v.nitro = Math.min(1, v.nitro + dt * (air ? 0 : 0.06));
  v.boosting = nitro;
  // dérapage : marques et distance dérapée
  const slide = Math.abs(vr);
  v.drifting = !air && slide > 4.5 && Math.abs(vf) > 7;
  if (v.drifting) { v.driftDist += Math.hypot(v.vx, v.vz) * dt; v.skidT -= dt; if (v.skidT <= 0 && S.fx) { v.skidT = 0.05; S.fx.skid(v.x - nfx * 1.1 + nfz * 0.8, v.z - nfz * 1.1 - nfx * 0.8, v.yaw, 1.0); S.fx.skid(v.x - nfx * 1.1 - nfz * 0.8, v.z - nfz * 1.1 + nfx * 0.8, v.yaw, 1.0); } }
  else if (v.driftDist > 0) { v.lastDrift = v.driftDist; v.driftDist = 0; S.events.emit('arcade:drift', { vehicle: v, dist: v.lastDrift }); }
  // position
  const ox = v.x, oz = v.z;
  v.x += v.vx * dt; v.z += v.vz * dt;
  // hauteur, sauts
  const gh = w.groundAt(v.x, v.z, v.y);
  if (air) {
    v.vy -= G * dt; v.y += v.vy * dt; v.airT += dt;
    if (v.y > v.peak) v.peak = v.y;
    if (v.y <= gh) { land(S, v, gh); }
  } else {
    const rise = (gh - v.y) / dt;
    if (gh < v.y - 0.12 && v.rise > 1.5) { v.air = true; v.vy = v.rise * (sp.jump || 1) * (v.jumpK || 1); v.airT = 0; v.peak = v.y; v.airStart = { x: v.x, z: v.z }; v.launchY = v.y; }
    else if (gh < v.y - 0.25) { v.air = true; v.vy = 0; v.airT = 0; v.peak = v.y; v.airStart = { x: v.x, z: v.z }; v.launchY = v.y; }
    else { v.rise += (Math.max(-6, Math.min(16, rise)) - v.rise) * Math.min(1, 12 * dt); v.y = gh; }
  }
  // inclinaison visuelle
  const targetPitch = v.air ? Math.max(-0.5, Math.min(0.5, v.vy / Math.max(8, Math.abs(vf)))) : Math.atan2(Math.max(-3, Math.min(9, v.rise)), Math.max(6, Math.abs(vf)));
  v.pitch += (targetPitch - v.pitch) * Math.min(1, 9 * dt);
  v.roll += ((-c.steer * Math.min(1, Math.abs(vf) / vmax) * 0.09) - v.roll) * Math.min(1, 8 * dt);
}

function land(S, v, gh) {
  const impact = -v.vy, dist = v.airStart ? Math.hypot(v.x - v.airStart.x, v.z - v.airStart.z) : 0;
  v.y = gh; v.air = false; v.rise = 0;
  const info = { vehicle: v, dist, height: v.peak - gh, time: v.airT, impact, onRoof: gh > 1.5 };
  v.vy = 0;
  if (v.airT > 0.25) S.events.emit('arcade:jump', info);
  if (impact > 9) S.hurt(v, (impact - 9) * 1.5 * (v.sturdy || 1), null);
  if (impact > 5 && S.fx) { S.fx.sparks(v.x, gh + 0.2, v.z, 8); S.fx.debris(v.x, gh, v.z, [0x9aa5a0, 0xd9cfb8], 4, 0.4); }
  if (v.isPlayer && impact > 6) S.shake(Math.min(0.9, impact / 18));
}
