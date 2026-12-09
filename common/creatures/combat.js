// Combat : zones de touche, dégâts, tir à distance. Les ARMES viennent de l'agent 8 (véhicules) et du jeu ; ce module ne tire pas,
// il répond à « ce coup touche-t-il quelqu'un, où, et combien ça fait ? » pour des créatures de toute sorte (monstres, boss, animaux).
//   const combat = createCombat({ gore });
//   combat.shoot(cibles, p0, p1, { damage: 14 })            balle / rayon : segment p0 → p1, première cible touchée
//   combat.explode(cibles, centre, rayon, { damage: 90 })     roquette : tout ce qui est dans le rayon, dégâts qui décroissent
//   combat.slash(cibles, a, b, { damage: 30, radius: 0.8 })   lame / pointe : capsule a → b
//   combat.ram(cibles, a, b, rayon, vitesse)                 voiture : capsule du véhicule ; dégâts selon la vitesse, selfDamage pour la voiture
// `cibles` = tableau de créatures (threats.targets(), wild.targets(), life.targets()…). Les points sont { x, y, z } en mètres du monde.
// Chaque zone (tête ×2, point faible, jambes ×0,7…) multiplie les dégâts ; chaque monstre a ses résistances (colosse : balles ×0,35).
// Les animaux ont des zones agrandies (plus faciles à toucher) et ne se défendent pas : voir wildlife.js (esquive réduite).

/** Zones de touche d'un modèle (coordonnées du modèle, mètres) ; hitScale agrandit les rayons. */
export function buildZones(def, hitScale) {
  const k = hitScale || 1;
  const src = def.zones && def.zones.length ? def.zones : [{ n: 'body', x: 0, y: def.height * 0.5, z: 0, r: Math.max(def.length, def.height) * 0.35, m: 1 }];
  return src.map((z) => ({ n: z.n, x: z.x, y: z.y, z: z.z, r: z.r * k, m: z.m }));
}

/** Position monde et rayon de la zone i d'une créature, écrits dans `out` (aucune allocation). */
export function zoneWorld(cr, i, out) {
  const z = cr.zones[i], g = cr.group, s = cr.scale * g.scale.x, c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y);
  out.x = g.position.x + (z.x * c + z.z * sn) * s; out.y = g.position.y + z.y * s; out.z = g.position.z + (-z.x * sn + z.z * c) * s; out.r = z.r * s;
  return out;
}

const W = { x: 0, y: 0, z: 0, r: 0 };

// distance² entre un point et un segment ; t reçoit le paramètre (0–1) du point le plus proche
function segPoint(ax, ay, az, bx, by, bz, px, py, pz, res) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 1e-9 ? ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t; res.t = t;
  const qx = ax + dx * t - px, qy = ay + dy * t - py, qz = az + dz * t - pz;
  return qx * qx + qy * qy + qz * qz;
}
const R = { t: 0 };

export function createCombat(opts) {
  const o = opts || {}, gore = o.gore || null, scale = o.damageScale === undefined ? 1 : o.damageScale;

  /** Applique des dégâts à une créature (zone déjà choisie) : points de vie, sang, mort. Retourne le résultat ou null si déjà mortes. */
  function hit(target, amount, info) {
    if (!target || target.dead) return null;
    const kind = info.kind || 'bullet', zone = info.zone || { n: 'body', m: 1 };
    const res = target.resist ? (target.resist[kind] === undefined ? 1 : target.resist[kind]) : 1, dmg = amount * zone.m * res * scale;
    const point = info.point || { x: target.group.position.x, y: target.group.position.y + target.info.height * 0.5, z: target.group.position.z };
    const dir = info.dir || { x: 0, y: 0.2, z: 1 };
    const killed = target.damage(dmg, { kind, zone: zone.n, point, dir, from: info.from });
    if (gore && dmg > 0) { gore.hit(target, point, dir, dmg); if (killed) gore.kill(target, point, dir, kind); }
    return { target, zone: zone.n, point, dir, damage: dmg, killed, kind };
  }

  return {
    hit,
    /** Balle : le premier à être touché sur le segment p0→p1 (rayon `radius` du projectile). pierce : traverse et touche tout. */
    shoot(targets, p0, p1, opt) {
      const op = opt || {}, rad = op.radius === undefined ? 0.12 : op.radius, dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z, len = Math.hypot(dx, dy, dz) || 1;
      const out = [];
      for (;;) {
        let best = null, bt = 2, bz = -1;
        for (const cr of targets) {
          if (cr.dead || (best && cr === best.target) || out.some((h) => h.target === cr)) continue;
          // élimination rapide : sphère englobante de la bête
          const bx = cr.group.position.x, by = cr.group.position.y + cr.info.height * 0.5, bzz = cr.group.position.z, rr = cr.info.radius + cr.info.height * 0.5 + rad;
          if (segPoint(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, bx, by, bzz, R) > rr * rr * 2.2) continue;
          for (let i = 0; i < cr.zones.length; i++) {
            zoneWorld(cr, i, W);
            const d2 = segPoint(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, W.x, W.y, W.z, R), rz = W.r + rad;
            if (d2 <= rz * rz && R.t < bt) { bt = R.t; best = { target: cr }; bz = i; }
          }
        }
        if (!best) break;
        const cr = best.target, z = cr.zones[bz], r = hit(cr, op.damage === undefined ? 12 : op.damage, { kind: op.kind || 'bullet', zone: z,
          point: { x: p0.x + dx * bt, y: p0.y + dy * bt, z: p0.z + dz * bt }, dir: { x: dx / len, y: dy / len, z: dz / len }, from: p0 });
        if (r) out.push(r);
        if (!op.pierce) break;
      }
      return op.pierce ? out : (out[0] || null);
    },
    /** Explosion : toutes les créatures dont une zone est dans le rayon ; dégâts max au centre, nuls au bord. */
    explode(targets, c, radius, opt) {
      const op = opt || {}, out = [];
      for (const cr of targets) {
        if (cr.dead) continue;
        let bd = 1e9, bi = -1;
        for (let i = 0; i < cr.zones.length; i++) { zoneWorld(cr, i, W); const d = Math.hypot(W.x - c.x, W.y - c.y, W.z - c.z) - W.r; if (d < bd) { bd = d; bi = i; } }
        if (bd >= radius) continue;
        const f = Math.pow(1 - Math.max(0, bd) / radius, 0.7); zoneWorld(cr, bi, W);
        const dx = W.x - c.x, dz = W.z - c.z, l = Math.hypot(dx, dz) || 1;
        const r = hit(cr, (op.damage === undefined ? 90 : op.damage) * f, { kind: op.kind || 'rocket', zone: cr.zones[bi], point: { x: W.x, y: W.y, z: W.z }, dir: { x: dx / l, y: 0.5, z: dz / l }, from: c });
        if (r) { r.knock = { x: dx / l, z: dz / l, power: f * (op.knock === undefined ? 8 : op.knock) }; out.push(r); }
      }
      return out;
    },
    /** Lame, pointe, balayage : capsule a→b de rayon `radius` ; chaque créature touchée une seule fois. */
    slash(targets, a, b, opt) {
      const op = opt || {}, rad = op.radius === undefined ? 0.7 : op.radius, out = [];
      for (const cr of targets) {
        if (cr.dead) continue;
        let bd = 1e9, bi = -1;
        for (let i = 0; i < cr.zones.length; i++) { zoneWorld(cr, i, W); const d = Math.sqrt(segPoint(a.x, a.y, a.z, b.x, b.y, b.z, W.x, W.y, W.z, R)) - W.r - rad; if (d < bd) { bd = d; bi = i; } }
        if (bd > 0) continue;
        zoneWorld(cr, bi, W);
        const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, r = hit(cr, op.damage === undefined ? 30 : op.damage, { kind: op.kind || 'blade', zone: cr.zones[bi], point: { x: W.x, y: W.y, z: W.z }, dir: { x: dx / l, y: 0.1, z: dz / l }, from: a });
        if (r) out.push(r);
      }
      return out;
    },
    /** Choc de voiture : capsule a→b (rayon `radius`), `speed` en m/s. Dégâts ∝ vitesse² ; renvoie aussi selfDamage (la voiture souffre, selon la masse). */
    ram(targets, a, b, radius, speed, opt) {
      const op = opt || {}, out = [], v = Math.abs(speed);
      out.selfDamage = 0;
      if (v < (op.minSpeed === undefined ? 4 : op.minSpeed)) return out;
      for (const cr of targets) {
        if (cr.dead) continue;
        let hitIt = false, bi = 0;
        for (let i = 0; i < cr.zones.length && !hitIt; i++) { zoneWorld(cr, i, W); if (Math.sqrt(segPoint(a.x, a.y, a.z, b.x, b.y, b.z, W.x, W.y, W.z, R)) < W.r + radius) { hitIt = true; bi = i; } }
        if (!hitIt) continue;
        zoneWorld(cr, bi, W);
        const dx = W.x - (a.x + b.x) / 2, dz = W.z - (a.z + b.z) / 2, l = Math.hypot(dx, dz) || 1;
        const r = hit(cr, v * v * (op.damagePerSpeed2 === undefined ? 0.28 : op.damagePerSpeed2), { kind: 'ram', zone: { n: 'body', m: 1 }, point: { x: W.x, y: W.y, z: W.z }, dir: { x: dx / l, y: 0.3, z: dz / l }, from: a });
        if (r) { r.knock = { x: dx / l, z: dz / l, power: Math.min(14, v * 0.6) }; out.push(r); out.selfDamage += Math.min(op.maxSelf === undefined ? 30 : op.maxSelf, cr.mass * v * 0.012); }
      }
      return out;
    },
  };
}
