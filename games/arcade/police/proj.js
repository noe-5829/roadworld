// Projectiles : balles (agents, hélicos) et obus (chars, véhicule armé du joueur).
export function createProjectiles(S) {
  const list = [];
  const wrapHit = (x, y, z, r) => { for (const v of S.vehicles) if (!v.destroyed && !v.fly && Math.hypot(v.x - x, v.z - z) < v.r + r + v.m.l * 0.3 && y < v.y + v.m.h + 0.5) return v; return null; };
  return {
    list,
    fire(o) { list.push({ x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy || 0, vz: o.vz, life: o.life || 1.6, dmg: o.dmg, kind: o.kind || 'bullet', color: o.color, owner: o.owner, team: o.team, r: o.kind === 'shell' ? 0.5 : 0.2 }); },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]; p.life -= dt;
        if (p.kind === 'shell') p.vy -= 16 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.kind === 'bullet') S.fx.bullet(p.x, p.y, p.z, p.vx * 0.02, p.vz * 0.02, p.color || (p.team === 'law' ? 0xfad24c : 0xf4f2e9)); else S.fx.sparks(p.x, p.y, p.z, 1);
        let hit = false, blocked = false;
        S.world.queryStatic(p.x, p.z, 0.1, p.y - 0.5, (k) => { if (k === 'box') blocked = true; });
        if (p.team === 'law') {
          const pv = S.player.vehicle;
          if (pv && !pv.destroyed && Math.hypot(pv.x - p.x, pv.z - p.z) < pv.r + 1.2 && p.y < pv.y + pv.m.h + 0.4) { hit = pv; }
          else if (!pv && S.player.person && S.player.person.state === 'walk' && Math.hypot(S.player.person.x - p.x, S.player.person.z - p.z) < 0.8) hit = S.player.person;
        } else { const v = wrapHit(p.x, p.y, p.z, p.r); if (v && v !== p.owner) hit = v; }
        const ground = p.kind === 'shell' && p.y <= 0.2;
        if (hit || blocked || ground || p.life <= 0) {
          list.splice(i, 1);
          if (p.kind === 'shell') { S.fx.explosion(p.x, 0.2, p.z, 1.1); S.shakeAt(p.x, p.z, 0.5); S.blast(p.x, p.z, 6, p.owner, S.nextChain(), p.dmg, true); }
          else if (hit) { S.fx.sparks(p.x, p.y, p.z, 5); if (hit.hp !== undefined && hit.group && hit.m) S.hurt(hit, p.dmg, p.owner); else S.hurtPerson(hit, p.dmg, p.owner); }
          else if (blocked) S.fx.sparks(p.x, p.y, p.z, 3);
        }
      }
    },
    clear() { list.length = 0; },
  };
}
