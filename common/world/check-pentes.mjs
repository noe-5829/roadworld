// Contrôle sans navigateur du terrain au bord des routes : ni falaise, ni trou, ni mur.
//   node common/world/check-pentes.mjs [rayon en m, défaut 3500]      → code 1 s'il reste un défaut
// Parcourt chaque route tous les 4 m et relève heightAt en travers, de l'axe jusqu'à 30 m de chaque côté.
// Seuils : au bord même (14 m), pas plus de 42° ; plus loin (flancs de montagne, falaises de la côte), pas plus de 54° ; dénivelé à 12 m ; chaussée
// plate en travers ; en long, pas plus raide que le relief de montagne lui-même (0,72) : au-delà, c'est une marche.
import { heightAt } from './terrain.js';
import { roadX, roadZ, halfWidth, settlementNear, settlementWeight, S } from './roads.js';

const R = Number(process.argv[2]) || 3500, STEP = 4, OUT = 30, DS = 1.5;
export const LIMITS = { pente: 0.9, pres: 14, penteLoin: 1.4, bord: 12, chaussee: 0.12, long: 0.75 };

export function checkRoads(R = 3500) {
  const found = [], n = Math.ceil(R / S);
  let points = 0;
  for (const vertical of [true, false]) {
    for (let idx = -n; idx <= n; idx++) {
      const half = halfWidth(idx);
      let prev = null;
      for (let t = -R; t <= R; t += STEP) {
        const c = vertical ? roadX(idx, t) : roadZ(idx, t);
        const at = (o) => (vertical ? heightAt(c + o, t) : heightAt(t, c + o));
        const h0 = at(0); points++;
        const x = vertical ? c : t, z = vertical ? t : c;
        const add = (kind, value, off) => found.push({ kind, value: +value.toFixed(2), x: Math.round(vertical ? c + off : t), z: Math.round(vertical ? t : c + off), road: (vertical ? 'V' : 'H') + idx });
        if (prev !== null && Math.abs(h0 - prev) / STEP > LIMITS.long) add('en long', Math.abs(h0 - prev) / STEP, 0);
        prev = h0;
        // près d'un carrefour, l'autre route passe dans le travers : elle a son propre profil, déjà contrôlé
        const cross = Math.abs(t - Math.round(t / S) * S) < 45;
        for (const side of [-1, 1]) {
          let a = h0, worst = 0, wo = 0, far = 0, fo = 0;
          for (let o = DS; o <= half + OUT; o += DS) {
            const h = at(side * o), p = Math.abs(h - a) / DS;
            if (o <= half) { if (!cross && Math.abs(h - h0) > LIMITS.chaussee) { add('dévers', h - h0, side * o); break; } }
            else if (o <= half + LIMITS.pres) { if (p > worst) { worst = p; wo = o; } }
            else if (p > far) { far = p; fo = o; }
            a = h;
          }
          if (worst > LIMITS.pente) add('falaise', worst, side * wo);
          else if (far > LIMITS.penteLoin) add('falaise', far, side * fo);
          const d = at(side * (half + LIMITS.bord)) - h0;
          if (!cross && d < -7) add('trou', d, side * (half + LIMITS.bord));
          if (!cross && d > 9) add('mur', d, side * (half + LIMITS.bord));
        }
      }
    }
  }
  return { points, found };
}

if (process.argv[1] && process.argv[1].endsWith('check-pentes.mjs')) {
  const t0 = Date.now(), { points, found } = checkRoads(R);
  console.log(`${points} points de route contrôlés (rayon ${R} m) en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const by = {};
  for (const f of found) (by[f.kind] = by[f.kind] || []).push(f);
  for (const [kind, list] of Object.entries(by)) {
    list.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    const vill = list.filter((f) => { const s = settlementNear(f.x, f.z); return s && settlementWeight(f.x, f.z, s) > 0; }).length;
    console.log(`${kind} : ${list.length} (dont ${vill} près d'un village ou d'une ville)`);
    for (const f of list.slice(0, 6)) console.log(`   ${f.value}  en (${f.x}, ${f.z})  route ${f.road}`);
  }
  console.log(found.length ? 'DÉFAUTS : ' + found.length : 'check-pentes : OK');
  process.exitCode = found.length ? 1 : 0;
}
