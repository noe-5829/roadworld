// Arrestation : si tu t'arrêtes (ou es à pied) entouré par la police avec 2 étoiles ou plus, un policier court jusqu'à toi, monte dans ton
// véhicule et t'emmène : « Arrêté ! » (fin de partie). Bouge vite pour t'échapper. Sans effet en mode spectateur ou pendant la protection de départ.
import { createPed, removePed, movePed } from '../people/ped.js';

export function createArrest(S) {
  let t = 0, cop = null, warned = false;
  const drop = () => { if (cop && !cop.dead) removePed(S, cop); cop = null; };
  return {
    progress: () => Math.min(1, t / 2.4),
    update(dt) {
      const v = S.player.vehicle, p = S.player.person, e = v || p;
      if (S.mode !== 'play' || !e || S.save.spectator || S.protect || S.wanted.level < 2 || (v && v.destroyed)) { if (t > 0) { t = 0; drop(); } return; }
      const speed = v ? Math.abs(v.speed) : Math.hypot(p.vx, p.vz);
      let near = 0, nearest = null, nd = 1e9;
      for (const c of S.vehicles) {
        if (c.team !== 'law' || c.destroyed || c.fly || c.dead) continue;
        const d = Math.hypot(c.x - e.x, c.z - e.z); if (d < 9) near++; if (d < nd) { nd = d; nearest = c; }
      }
      for (const q of S.peds) if (q.team === 'law' && q.state === 'walk' && !q.arrest && Math.hypot(q.x - e.x, q.z - e.z) < 3) near++;
      if (speed < 3.5 && near >= 2) { t += dt; if (!warned && t > 0.4) { warned = true; S.ctx.ui.toast('Encerclé ! Bouge vite ou tu es arrêté !', { kind: 'bad', duration: 2500 }); } }
      else { t = Math.max(0, t - dt * 2.5); if (t === 0) { warned = false; drop(); } }
      if (t > 0.9 && !cop && nearest) {                                   // un policier sort de sa voiture et court vers toi
        cop = createPed(S, { x: nearest.x + 2, z: nearest.z, module: 'cop', kind: 'cop', team: 'law', gun: false, hp: 3, speed: 5.5 }); if (cop) { cop.arrest = true; cop.ai = { arrest: true }; }
      }
      if (cop && !cop.dead) {
        movePed(S, cop, e.x - cop.x, e.z - cop.z, 1.2, dt);
        if (Math.hypot(e.x - cop.x, e.z - cop.z) < (v ? v.m.w * 0.5 + 1.6 : 1.6) && t > 1.4) {
          if (v) { cop.group.visible = false; S.fx.debris(v.x, 1.5, v.z, [0x1d3f8a, 0xf4f2e9], 8, 0.5); }
          drop(); t = 0; S.onPlayerDeath('Arrêté !');
        }
      }
    },
    clear() { t = 0; warned = false; drop(); },
  };
}
