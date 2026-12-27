// Repères à l'écran : une icône au-dessus de chaque bonus / easter egg / objectif visible ; hors champ, le plus proche de chaque genre
// est rappelé sur le bord avec sa distance. Caisses, balise et destination ont déjà leur étiquette (on ne les double pas).
import { pois, sprite } from './pois.js';
import { belowHud } from './hudzone.js';

const RANGE = { heart: 80, bolt: 80, cash: 80, egg: 90, target: 1e9, help: 1e9 };

export function createMarkers(S) {
  const v3 = new S.ctx.THREE.Vector3();
  let cv = null, g = null;
  const mount = () => {
    cv = document.createElement('canvas'); cv.className = 'ar-markers'; document.getElementById('rw-ui').prepend(cv); g = cv.getContext('2d');
  };
  const clear = () => { if (cv) { cv.remove(); cv = g = null; } };
  return {
    clear,
    update() {
      if (S.mode !== 'play') { if (g) g.clearRect(0, 0, cv.width, cv.height); return; }
      if (!cv) mount();
      const W = window.innerWidth, H = window.innerHeight;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
      const p = S.player.pos(), size = Math.max(22, Math.round(H / 26)), away = {};
      S.camera.updateMatrixWorld();
      for (const k of pois(S)) {
        const range = RANGE[k.kind]; if (!range) continue;
        const d = Math.hypot(k.x - p.x, k.z - p.z); if (d > range) continue;
        v3.set(k.x, 4.2, k.z).project(S.camera);
        const sx = (v3.x * 0.5 + 0.5) * W, sy = (-v3.y * 0.5 + 0.5) * H;
        if (v3.z <= 1 && sx > 0 && sx < W && sy > 0 && sy < H) g.drawImage(sprite(k.kind), Math.round(sx - size / 2), Math.round(sy - size), size, size);
        else if (k.kind !== 'target' && k.kind !== 'help' && (!away[k.kind] || d < away[k.kind].d)) away[k.kind] = { d, sx: v3.z > 1 ? W - sx : sx, sy: v3.z > 1 ? H - sy : sy };
      }
      const mx = 46, top = 150, bottom = 80, placed = [];
      g.font = `${Math.round(size * 0.46)}px "Silkscreen", monospace`; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3; g.strokeStyle = '#23242a';
      for (const kind in away) {
        const a = away[kind], ang = Math.atan2(a.sy - H / 2, a.sx - W / 2);
        const x = Math.max(mx, Math.min(W - mx, a.sx)); let y = belowHud(x, Math.max(top, Math.min(H - bottom - size, a.sy)), size, size);
        while (placed.some((q) => Math.abs(q.x - x) < size * 1.5 && Math.abs(q.y - y) < size * 1.7)) y += size * 1.7;   // pas d'empilement
        placed.push({ x, y });
        g.drawImage(sprite(kind), Math.round(x - size / 2), Math.round(y - size / 2), size, size);
        g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(size * 0.95, 0); g.lineTo(size * 0.62, -size * 0.22); g.lineTo(size * 0.62, size * 0.22); g.closePath(); g.stroke(); g.fill(); g.restore();
        const t = `${Math.round(a.d)} m`; g.fillStyle = '#fff'; g.strokeText(t, x, y + size * 0.6); g.fillText(t, x, y + size * 0.6);
      }
    },
  };
}
