// Suivi des exploits du joueur : sauts (distance, hauteur, atterrissage sur un toit) et dérapages (distance d'affilée).
export function track(S, v, dt) {
  const s = v.state, t = v.trk || (v.trk = { air: false, peak: 0, start: null, t: 0, drift: 0 });
  if (!s.onGround && v.kind !== 'heli') {
    if (!t.air) { t.air = true; t.start = { x: s.x, z: s.z }; t.peak = s.y; t.t = 0; t.ramp = S.world.nearRamp(s.x, s.z); }
    t.t += dt; if (s.y > t.peak) t.peak = s.y;
  } else if (t.air) {
    t.air = false;
    if (t.t > 0.25) S.events.emit('arcade:jump', { vehicle: v, dist: Math.hypot(s.x - t.start.x, s.z - t.start.z), height: t.peak - s.y, time: t.t, onRoof: s.y > 1.5, ramp: t.ramp });
  }
  if (s.drifting && s.onGround) t.drift += Math.hypot(s.vx, s.vz) * dt;
  else if (t.drift > 0) { S.events.emit('arcade:drift', { vehicle: v, dist: t.drift }); t.drift = 0; }
}
