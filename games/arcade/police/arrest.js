// Arrestation : arrêté (ou à pied) au contact de la police avec 2 étoiles ou plus → les voitures proches freinent, deux agents en
// sortent, courent à ta portière, t'extraient et t'emmènent à leur voiture : « Arrêté ! ». Tant qu'ils n'ont pas ouvert la
// portière, redémarrer suffit pour leur échapper (ils redeviennent des agents ordinaires et tirent). Sans effet en spectateur ou protégé.
import { createPed, removePed, movePed } from '../people/ped.js';
import { CHARACTERS } from '../data/characters.js';

const FILL = 1.3, PULL = 0.9, ESCAPE = 4.5, WALK_MAX = 7, ESCORT_MAX = 4;
/** Point à gauche (côté conducteur) d'un véhicule, à `d` mètres de son axe ; `side = -1` pour la portière droite. */
const door = (v, side = 1, d = v.m.w * 0.5 + 0.7) => ({ x: v.x - Math.cos(v.yaw) * d * side, z: v.z + Math.sin(v.yaw) * d * side });

export function createArrest(S) {
  let phase = '', t = 0, clock = 0, cops = [], driver = null, ride = null, gauge = null, warned = false, anchor = null;

  function showGauge(k, text) {
    if (k == null) { if (gauge) { gauge.remove(); gauge = null; } return; }
    if (!gauge) { gauge = document.createElement('div'); gauge.className = 'ar-arrest'; gauge.append(document.createElement('b'), document.createElement('i')); document.getElementById('rw-ui').append(gauge); }
    gauge.firstChild.textContent = text; gauge.lastChild.style.setProperty('--v', k.toFixed(2));
  }
  /** Abandon : les agents restent dans le monde et reprennent le comportement normal de la police. */
  function release() {
    for (const c of cops) if (!c.dead) { c.arrest = false; c.rescue = false; c.ai = { range: 14, shoot: 1.2, soldier: false }; }
    cops = []; phase = ''; t = 0; clock = 0; warned = false; showGauge(null);
  }
  function clear() {
    for (const c of cops) if (!c.dead) removePed(S, c);
    if (driver && !driver.dead) removePed(S, driver);
    cops = []; driver = null; ride = null; anchor = null; phase = ''; t = 0; clock = 0; warned = false; showGauge(null);
  }
  const cruisers = (e, max) => S.vehicles.filter((c) => c.team === 'law' && !c.destroyed && !c.fly && !c.dead && Math.hypot(c.x - e.x, c.z - e.z) < max)
    .sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z));
  /** Les voitures de police toutes proches serrent le frein : elles ne percutent plus la cible ni leurs propres agents. */
  function hold(e) { for (const c of cruisers(e, 16)) { c.ctrl.throttle = 0; c.ctrl.steer = 0; c.ctrl.nitro = false; c.ctrl.handbrake = true; c.vx *= 0.85; c.vz *= 0.85; } }
  /** Prend en main un agent : il obéit à l'arrestation et ne peut pas être renversé (rescue) tant qu'elle dure. */
  const enlist = (c, car) => { c.arrest = true; c.rescue = true; c.ai = { arrest: true }; c.car = car; cops.push(c); };
  function sendCops(e) {
    const cars = cruisers(e, 40);
    if (!cars.length) {                                               // pas de voiture à portée : les agents déjà à pied s'en chargent
      for (const q of S.peds.filter((q) => q.team === 'law' && !q.arrest && q.state === 'walk' && Math.hypot(q.x - e.x, q.z - e.z) < 8).slice(0, 2)) enlist(q, null);
      return cops.length > 0;
    }
    for (let k = 0; k < 2; k++) {
      const car = cars[k] || cars[0], at = door(car, k === 1 && !cars[1] ? -1 : 1);
      const c = createPed(S, { x: at.x, z: at.z, module: 'cop', kind: 'cop', team: 'law', gun: false, hp: 3, speed: 5.5 });
      if (!c) continue;
      enlist(c, car);
      S.fx.debris(at.x, 1.1, at.z, [0x1d3f8a, 0xf4f2e9], 5, 0.3);
    }
    return cops.length > 0;
  }
  /** Fait marcher `p` vers (x, z) ; renvoie vrai une fois arrivé. */
  function goTo(p, x, z, k, dt, near = 0.6) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < near) { movePed(S, p, 0, 0, 1, dt, true); return true; }
    movePed(S, p, x - p.x, z - p.z, k, dt); return false;
  }
  const face = (p, x, z) => { p.yaw = Math.atan2(p.x - x, p.z - z); };
  /** Coupe les commandes, cloue le joueur à pied sur place et fait taire les tirs (on n'abat pas un suspect menotté). */
  function lockPlayer(v, p) {
    if (v) { v.ctrl.throttle = 0; v.ctrl.steer = 0; v.ctrl.nitro = false; v.ctrl.handbrake = true; v.vx *= 0.7; v.vz *= 0.7; }
    else if (p) {
      if (!anchor) anchor = { x: p.x, z: p.z };
      p.x = anchor.x; p.z = anchor.z; p.vx = p.vz = 0;
      if (phase === 'escort' && p.group) p.group.visible = false;      // sorti avec E pendant l'escorte : pas de double
    }
    S.police.proj.clear();
  }

  return {
    phase: () => phase,
    progress: () => (phase ? 1 : Math.min(1, t / FILL)),
    update(dt) {
      if (phase === 'done') return;
      const v = S.player.vehicle, p = S.player.person, e = v || p;
      if (!e || S.save.spectator || S.protect || (v && v.destroyed) || (phase !== 'escort' && S.wanted.level < 2)) { if (phase || t > 0) release(); return; }
      const speed = v ? Math.abs(v.speed) : Math.hypot(p.vx, p.vz);
      if (!phase) {                                                       // la jauge monte tant qu'on reste arrêté au contact
        const near = cruisers(e, 9).length + S.peds.filter((q) => q.team === 'law' && !q.arrest && Math.hypot(q.x - e.x, q.z - e.z) < 3).length;
        if (speed < ESCAPE && near) t += dt * (near > 1 ? 1 : 0.6); else t = Math.max(0, t - dt * 2.5);
        if (t <= 0) { warned = false; showGauge(null); return; }
        hold(e); showGauge(Math.min(1, t / FILL), 'ARRESTATION');
        if (!warned && t > 0.3) { warned = true; S.ctx.ui.toast('Encerclé ! Redémarre ou tu es arrêté !', { kind: 'bad', duration: 2500 }); }
        if (t >= FILL && sendCops(e)) { phase = 'walk'; clock = 0; }
        return;
      }
      clock += dt; hold(e);
      cops = cops.filter((c) => !c.dead);
      if (!cops.length && phase !== 'escort') { release(); return; }     // agents soufflés par une explosion : tout s'arrête
      if (phase === 'walk') {                                             // les agents courent aux portières : on peut encore fuir
        if (speed > ESCAPE) { S.ctx.ui.toast('Tu leur échappes !', { kind: 'good', duration: 2000 }); release(); return; }
        let first = false;
        cops.forEach((c, k) => {
          const at = v ? door(v, k ? -1 : 1) : { x: e.x + (k ? -1 : 1), z: e.z };
          if (goTo(c, at.x, at.z, 1.2, dt)) { face(c, e.x, e.z); if (!k) first = true; }
        });
        showGauge(1, 'ARRESTATION');
        if (first || (clock > WALK_MAX && Math.hypot(cops[0].x - e.x, cops[0].z - e.z) < 8)) { phase = 'pull'; clock = 0; S.ctx.ui.toast('« Sors de là ! »', { kind: 'bad', duration: 1800 }); }
        else if (clock > WALK_MAX) release();
        return;
      }
      if (phase === 'pull') {                                             // portière ouverte : commandes coupées
        lockPlayer(v, p); for (const c of cops) { movePed(S, c, 0, 0, 1, dt, true); face(c, e.x, e.z); }
        if (clock < PULL) return;
        const at = v ? door(v) : { x: p.x, z: p.z };
        const look = (CHARACTERS.find((c) => c.id === S.save.selChar) || CHARACTERS[0]).look;
        driver = createPed(S, { x: at.x, z: at.z, look, kind: 'arrested', team: 'arrest', speed: 2.6 });
        if (driver) driver.rescue = true;
        if (v) S.fx.debris(v.x, 1.4, v.z, [0x9fd7ef, 0xf4f2e9], 8, 0.4); else if (p.group) p.group.visible = false;
        ride = cops[0].car && !cops[0].car.dead ? cops[0].car : cruisers(e, 60)[0] || null; anchor = null;
        phase = 'escort'; clock = 0; return;
      }
      // escorte : le conducteur, encadré des deux agents, marche jusqu'à la voiture de police
      lockPlayer(v, p);
      let there = !driver || !ride;
      if (!there) { const to = door(ride); there = goTo(driver, to.x, to.z, 1, dt, 0.9); }
      if (driver) cops.forEach((c, k) => goTo(c, driver.x + (k ? -0.9 : 0.9), driver.z + 0.6, 1.3, dt, 0.4));
      if (there || clock > ESCORT_MAX) {
        if (driver && !driver.dead) removePed(S, driver);
        driver = null; phase = 'done'; showGauge(null); S.onPlayerDeath('Arrêté !');
      }
    },
    clear,
  };
}
