// ================= dégâts de carrosserie =================
// Purement visuels : la carrosserie se froisse, la peinture part, un capot très abîmé fume. Rien ne change dans la conduite :
// la voiture va aussi vite et réagit pareil (la simulation n'a même pas accès à ces valeurs).
const dents = [];                                   // { c: [x,y,z] repère voiture, r, d: [x,y,z] direction d'enfoncement, depth }
let dmgSum = 0, lastCrash = -9, smokeT = 0;
function applyDents() {
  for (let i = 0; i < DENT_N; i++) {
    const e = dents[i];
    if (e) { dentA[i].set(e.c[0], e.c[1], e.c[2], e.r); dentB[i].set(e.d[0], e.d[1], e.d[2], e.depth); }
    else dentB[i].set(0, 0, 0, 0);
  }
  dmgSum = 0; for (const e of dents) dmgSum += e.depth;
}
function resetDamage() { dents.length = 0; applyDents(); }

// hit = { sev : vitesse d'impact (m/s), nx, nz : normale de l'obstacle vers la voiture, t : obstacle }
function carCrash(hit) {
  if (time - lastCrash < 0.12) return;
  lastCrash = time;
  const sev = hit.sev;
  // direction de l'obstacle, dans le repère de la voiture (avant = -z)
  const wx = -hit.nx, wz = -hit.nz;
  const lx = wx * Math.cos(P.yaw) - wz * Math.sin(P.yaw);
  const lf = -wx * Math.sin(P.yaw) - wz * Math.cos(P.yaw);        // composante vers l'avant
  let ldx = lx, ldz = -lf;
  const ll = Math.hypot(ldx, ldz) || 1; ldx /= ll; ldz /= ll;
  const tt = 1 / Math.max(Math.abs(ldx) / 0.97, Math.abs(ldz) / 2.12);   // le rayon sort de la caisse
  const c = [ldx * tt, 0.64 + Math.random() * 0.08, ldz * tt];
  const depth = clamp(0.045 + sev * 0.0115, 0.05, 0.4), rad = clamp(0.5 + sev * 0.013, 0.55, 1.05);
  const d = [-ldx, 0, -ldz];
  let m = null;
  for (const e of dents) if (Math.hypot(e.c[0] - c[0], e.c[1] - c[1], e.c[2] - c[2]) < 0.6) { m = e; break; }
  if (m) {
    m.depth = Math.min(0.5, m.depth + depth * 0.5); m.r = Math.min(1.25, Math.max(m.r, rad) * 1.02);
    for (let i = 0; i < 3; i++) { m.c[i] += (c[i] - m.c[i]) * 0.35; m.d[i] += (d[i] - m.d[i]) * 0.35; }
    const l = Math.hypot(m.d[0], m.d[1], m.d[2]) || 1; m.d[0] /= l; m.d[1] /= l; m.d[2] /= l;
  } else if (dents.length < DENT_N) dents.push({ c, r: rad, d, depth });
  else { let w = 0; for (let i = 1; i < dents.length; i++) if (dents[i].depth < dents[w].depth) w = i; dents[w] = { c, r: rad, d, depth }; }
  applyDents();

  // étincelles, éclats (feuilles ou terre selon l'obstacle), fumée
  const px = P.x + wx * 1.15, py = P.y + 0.75, pz = P.z + wz * 1.15;
  const tree = hit.t && hit.t.cb > 0.5, nS = Math.min(26, 4 + Math.floor(sev * 0.8));
  for (let i = 0; i < nS; i++) {
    const sp = 2 + Math.random() * 7, a = Math.random() * 6.283;
    pt(fire, px, py, pz, hit.nx * sp + Math.cos(a) * 3, 1 + Math.random() * 5, hit.nz * sp + Math.sin(a) * 3, 0.05 + Math.random() * 0.07, 0.3 + Math.random() * 0.35, 1, 0.78 + Math.random() * 0.2, 0.3);
  }
  if (tree) for (let i = 0; i < Math.min(14, 3 + Math.floor(sev * 0.5)); i++) {
    const sp = 1 + Math.random() * 5, a = Math.random() * 6.283, g = Math.random() < 0.7;
    pt(fire, px, py + 1 + Math.random() * 2, pz, hit.nx * sp + Math.cos(a) * 2, 2 + Math.random() * 4, hit.nz * sp + Math.sin(a) * 2, 0.1 + Math.random() * 0.12, 0.9 + Math.random() * 0.6, g ? 0.2 : 0.42, g ? 0.5 : 0.3, g ? 0.12 : 0.18);
  }
  if (sev > 9) for (let i = 0; i < 3; i++) pt(fire, px, py, pz, hit.nx * 2, 1 + Math.random() * 2, hit.nz * 2, 0.12, 0.25, 1, 0.55, 0.15);
  crunch(sev);
}

// ---- atelier : sous l'auvent d'une station-service, la tôle se redresse (voiture presque à l'arrêt) et le nitro se recharge ----
let repairT = 0, repairNote = false;
function inRepairZone() {
  const pcx = Math.floor(P.x / CH), pcz = Math.floor(P.z / CH);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
    if (!c || !c.svc) continue;
    for (const s of c.svc) {
      if (s.type !== 'repair') continue;
      const ex = P.x - s.x, ez = P.z - s.z;
      if (ex * ex + ez * ez < s.r * s.r && P.y - s.y < 6) return true;
    }
  }
  return false;
}
let stFrac = 0, stPaid = 0, stBroke = false;                       // réparation payante sous l'auvent : points de vie en cours, dollars versés, plus d'argent
function updateRepair(dt) {
  if (onFoot) { repairT = 0; repairNote = false; stFrac = stPaid = 0; stBroke = false; return; }
  const slow = Math.hypot(P.vx, P.vz) < 9 && !flying && !dashing && P.alt < 1;
  if (!slow || !inRepairZone()) { repairT = 0; repairNote = false; stFrac = stPaid = 0; stBroke = false; return; }
  repairT += dt;
  if (P.nit < 100) P.nit = Math.min(100, P.nit + 40 * dt);
  if (repairT < 0.8) return;
  // tôle : les points de vie reviennent à 12 PV/s, facturés REPAIR_STATION $ chacun (deux fois moins cher que la boutique, mais il faut aller à la station)
  if (!gameOver && carHp < maxCarHp()) {
    stFrac += dt * 12;
    const pts = Math.floor(stFrac);
    if (pts > 0) {
      stFrac -= pts;
      const can = Math.min(pts, Math.ceil(maxCarHp() - carHp), Math.floor(money / REPAIR_STATION));
      if (can <= 0) { if (!stBroke) { stBroke = true; showHint('Station-service · il te manque ' + fmtMoney(REPAIR_STATION - money) + ' $ pour continuer la réparation', 3400); } }
      else {
        carHp = Math.min(maxCarHp(), carHp + can); money -= can * REPAIR_STATION; stPaid += can * REPAIR_STATION; setMoney(); shopDirty = true; saveSoon();
        if (Math.random() < 0.5) wrench();
        if (carHp >= maxCarHp()) { showHint('Station-service · voiture réparée · −' + fmtMoney(stPaid) + ' $', 3400); stPaid = 0; }
      }
    }
  }
  if (dents.length) {
    const k = Math.exp(-dt * 2.4);
    let mx = 0; for (const e of dents) { e.depth *= k; if (e.depth > mx) mx = e.depth; }
    if (mx < 0.012) resetDamage(); else applyDents();
    if (Math.random() < dt * 9) {                       // étincelles de soudure, pas de ton rouge : ça répare
      const a = Math.random() * 6.283, r = 0.9 + Math.random() * 0.8;
      pt(fire, P.x + Math.cos(a) * r, P.y + 0.7 + Math.random() * 0.5, P.z + Math.sin(a) * r, Math.cos(a) * 1.5, 1.5 + Math.random() * 2, Math.sin(a) * 1.5, 0.05 + Math.random() * 0.05, 0.3 + Math.random() * 0.3, 0.75, 0.9, 1);
    }
    if (repairT - dt < 0.8 + 1e-6 || Math.random() < dt * 2.5) wrench();
    repairNote = true;
  } else if (repairNote) { repairNote = false; showHint('Station-service · carrosserie remise à neuf, nitro rechargé', 3200); }
}

// flamme sur le capot : elle roule avec la voiture (vitesse identique) et vit très peu, donc ne passe jamais devant la caméra
function hoodFlame(B, fx, fz, size) {
  const sp = onFoot ? 0 : 1, j = () => (Math.random() - 0.5) * 0.7;
  pt(fire, B.x + fx * 1.25 + j() * 0.6, B.y + 0.95, B.z + fz * 1.25 + j() * 0.6, P.vx * sp, 1.2 + Math.random() * 1.6, P.vz * sp, 0.1 + Math.random() * 0.1 * size, 0.22 + Math.random() * 0.12, 1, 0.45 + Math.random() * 0.25, 0.1);
}
// capot très abîmé : flammes
function updateDamage(dt) {
  if (dmgSum < 0.5) return;
  smokeT -= dt;
  if (smokeT > 0) return;
  smokeT = Math.max(0.07, 0.22 - (dmgSum - 0.5) * 0.12);
  const B = onFoot ? PK : P, sp = onFoot ? 0 : 0.5, fx = -Math.sin(B.yaw), fz = -Math.cos(B.yaw);
  hoodFlame(B, fx, fz, 0.6 + (dmgSum - 0.5) * 0.5);       // plus de fumée : flammes sur le capot
}
