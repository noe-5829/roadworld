// Carte plein écran de Libre : M ouvre ou ferme, un clic pose la destination sur la grande route la plus proche.
import { roadX, isHwy } from '../../common/world/index.js';

const RAYON = 2500;   // mètres affichés du centre au bord

export function createCarte(balades) {
  const c = document.createElement('canvas');
  c.style.cssText = 'position:fixed;inset:0;margin:auto;width:min(90vw,90vh);height:min(90vw,90vh);background:#14140f;border:3px solid #6fe08a;z-index:30;display:none;cursor:crosshair';
  c.width = c.height = 800; document.body.appendChild(c);
  const g = c.getContext('2d');
  let pos = null;
  const routes = () => { const r = [], i0 = Math.floor(pos.x / 700); for (let i = i0 - 6; i <= i0 + 6; i++) if (isHwy(i)) r.push(i); return r; };
  // Avant de la voiture vers le haut de la carte = -z (cap nul).
  const px = (x) => 400 + (x - pos.x) * 400 / RAYON, py = (z) => 400 + (z - pos.z) * 400 / RAYON;

  function dessiner() {
    g.clearRect(0, 0, 800, 800); g.strokeStyle = '#d8d2bc'; g.lineWidth = 4;
    for (const i of routes()) {
      g.beginPath();
      for (let z = pos.z - RAYON; z <= pos.z + RAYON; z += 50) g.lineTo(px(roadX(i, z)), py(z));
      g.stroke();
    }
    const b = balades.but;
    if (b) { g.fillStyle = '#2fe060'; g.beginPath(); g.arc(px(b.x), py(b.z), 10, 0, 7); g.fill(); }
    g.fillStyle = '#ff5040'; g.beginPath(); g.arc(400, 400, 9, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '20px sans-serif'; g.fillText('Clic : destination · M : fermer', 16, 30);
  }
  const fermer = () => { c.style.display = 'none'; };
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });   // ne pas couvrir le menu pause
  c.addEventListener('click', (e) => {
    const r = c.getBoundingClientRect();
    const x = pos.x + ((e.clientX - r.left) / r.width - 0.5) * 2 * RAYON, z = pos.z + ((e.clientY - r.top) / r.height - 0.5) * 2 * RAYON;
    let best = null;
    for (const i of routes()) if (best === null || Math.abs(roadX(i, z) - x) < Math.abs(roadX(best, z) - x)) best = i;
    if (best !== null) { balades.aller(roadX(best, z), z); fermer(); }
  });
  return {
    basculer(p) { if (c.style.display === 'none') { pos = { x: p.x, z: p.z }; dessiner(); c.style.display = 'block'; } else fermer(); },
    fermer,
    get ouverte() { return c.style.display !== 'none'; },
  };
}
