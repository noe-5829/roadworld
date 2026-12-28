// Carte plein écran de Libre : M ouvre ou ferme, un clic pose la destination sur la route la plus proche.
// Fond : relief et climats du monde ; par-dessus : routes, villes, villages, destination et position (flèche).
import { roadX, roadZ, isHwy, S, heightAt, biomeAt, settlementAt, SEA, BIOME_FR } from '../../common/world/index.js';

const RAYON = 2500;          // mètres affichés du centre au bord
const T = 800, MI = T / 2;   // taille du dessin en pixels
const PAS = 8;               // côté d'une case de relief (pixels)
const SOL = { ocean: '#5aaede', beach: '#e9d9a0', plains: '#8cc265', forest: '#4f9350', birch: '#84b060', taiga: '#5d8c74', desert: '#e3c577', savanna: '#c2b45c', jungle: '#2f8448', snow: '#eef2f5', badlands: '#c07a52', swamp: '#6f8a62' };

export function createCarte(balades) {
  const boite = document.createElement('div');
  boite.style.cssText = 'position:fixed;inset:0;margin:auto;width:min(86vh,90vw);height:max-content;z-index:30;display:none;background:var(--rw-paper);color:var(--rw-ink);border:var(--rw-outline) solid var(--rw-ink);box-shadow:var(--rw-shadow);padding:10px;font:400 15px/1.3 var(--rw-font-text)';
  const c = document.createElement('canvas');
  c.width = c.height = T;
  c.style.cssText = 'display:block;width:100%;aspect-ratio:1;border:2px solid var(--rw-ink);box-sizing:border-box;cursor:crosshair';
  const pied = document.createElement('div');
  pied.style.cssText = 'display:flex;justify-content:space-between;gap:16px;padding-top:8px';
  const lieu = document.createElement('span'), aide = document.createElement('span');
  aide.textContent = 'Clique pour choisir une destination · M ou Échap ferme';
  pied.append(lieu, aide); boite.append(c, pied); document.body.appendChild(boite);
  const g = c.getContext('2d');
  const fond = document.createElement('canvas'); fond.width = fond.height = T;
  let pos = null, cible = null, minuterie = 0;

  const px = (x) => MI + (x - pos.x) * MI / RAYON, py = (z) => MI + (z - pos.z) * MI / RAYON;   // nord (-z) en haut
  const monde = (u, centre) => centre + (u - MI) * RAYON / MI;
  const autour = (centre) => { const r = [], i0 = Math.round(centre / S), n = Math.ceil(RAYON / S) + 1; for (let i = i0 - n; i <= i0 + n; i++) r.push(i); return r; };

  function route(f, idx, vertical) {
    f.beginPath();
    const a = vertical ? pos.z : pos.x;
    for (let t = a - RAYON; t <= a + RAYON; t += 40) f.lineTo(px(vertical ? roadX(idx, t) : t), py(vertical ? t : roadZ(idx, t)));
    f.lineWidth = isHwy(idx) ? 7 : 3; f.strokeStyle = '#12120e'; f.stroke();
    f.lineWidth = isHwy(idx) ? 3 : 1; f.strokeStyle = '#f4f1e8'; f.stroke();
  }

  // Le fond ne change pas tant que la carte reste ouverte : dessiné une seule fois à l'ouverture.
  function peindreFond() {
    const f = fond.getContext('2d');
    for (let v = 0; v < T; v += PAS) for (let u = 0; u < T; u += PAS) {
      const x = monde(u + PAS / 2, pos.x), z = monde(v + PAS / 2, pos.z), h = heightAt(x, z);
      f.fillStyle = h < SEA - 0.2 ? SOL.ocean : SOL[biomeAt(x, z, h)] || SOL.plains;
      f.fillRect(u, v, PAS, PAS);
    }
    for (const i of autour(pos.x)) route(f, i, true);
    for (const j of autour(pos.z)) route(f, j, false);
    for (const i of autour(pos.x)) for (const j of autour(pos.z)) {
      const s = settlementAt(i, j);
      if (!s) continue;
      const d = s.kind === 'city' ? 30 : 12;
      f.fillStyle = s.kind === 'city' ? '#f4f1e8' : '#ffd84d'; f.strokeStyle = '#12120e'; f.lineWidth = 3;
      f.fillRect(px(s.x) - d / 2, py(s.z) - d / 2, d, d); f.strokeRect(px(s.x) - d / 2, py(s.z) - d / 2, d, d);
    }
  }

  /** Route la plus proche d'un point : verticale (x = roadX) ou horizontale (z = roadZ). */
  function plusProche(x, z) {
    let m = null;
    for (const vertical of [true, false]) {
      const i0 = Math.round((vertical ? x : z) / S);
      for (let i = i0 - 2; i <= i0 + 2; i++) {
        const e = Math.abs(vertical ? roadX(i, z) - x : roadZ(i, x) - z);
        if (!m || e < m.e) m = { vertical, i, e };
      }
    }
    return m;
  }

  const carrefour = (i, j) => { let x = i * S, z = j * S; for (let k = 0; k < 5; k++) { x = roadX(i, z); z = roadZ(j, x); } return { x, z }; };

  /** Trajet qui suit le quadrillage des routes, de la voiture à la destination. */
  function trajet(a, b) {
    const ra = plusProche(a.x, a.z), rb = plusProche(b.x, b.z), etapes = [{ x: a.x, z: a.z }];
    if (ra.vertical !== rb.vertical) etapes.push({ ...carrefour(ra.vertical ? ra.i : rb.i, ra.vertical ? rb.i : ra.i), v: ra.vertical, i: ra.i });
    else if (ra.i !== rb.i) {                // deux routes parallèles : on passe par une route transversale
      const k = Math.round((ra.vertical ? a.z : a.x) / S);
      const c1 = ra.vertical ? carrefour(ra.i, k) : carrefour(k, ra.i), c2 = ra.vertical ? carrefour(rb.i, k) : carrefour(k, rb.i);
      etapes.push({ ...c1, v: ra.vertical, i: ra.i }, { ...c2, v: !ra.vertical, i: k });
    }
    etapes.push({ x: b.x, z: b.z, v: rb.vertical, i: rb.i });
    const pts = [etapes[0]];
    for (let n = 1; n < etapes.length; n++) {
      const p = etapes[n - 1], q = etapes[n], de = q.v ? p.z : p.x, vers = q.v ? q.z : q.x, pas = Math.max(1, Math.ceil(Math.abs(vers - de) / 40));
      for (let k = 0; k <= pas; k++) { const t = de + (vers - de) * k / pas; pts.push(q.v ? { x: roadX(q.i, t), z: t } : { x: t, z: roadZ(q.i, t) }); }
    }
    return pts;
  }

  function dessiner() {
    g.drawImage(fond, 0, 0);
    const b = balades.but;
    if (b) {
      g.beginPath(); for (const q of trajet(cible, b)) g.lineTo(px(q.x), py(q.z));
      g.lineWidth = 8; g.strokeStyle = '#12120e'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#2fe060'; g.stroke();
      const u = Math.max(14, Math.min(T - 14, px(b.x))), v = Math.max(14, Math.min(T - 14, py(b.z)));   // hors carte : collée au bord
      g.lineWidth = 4; g.strokeStyle = '#12120e'; g.fillStyle = '#2fe060';
      g.beginPath(); g.arc(u, v, 11, 0, 7); g.fill(); g.stroke();
    }
    g.save(); g.translate(px(cible.x), py(cible.z)); g.rotate(-(cible.yaw || 0));
    g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath();
    g.lineWidth = 6; g.strokeStyle = '#12120e'; g.stroke(); g.fillStyle = '#ff5040'; g.fill(); g.restore();
    const h = heightAt(cible.x, cible.z);
    lieu.textContent = (BIOME_FR[biomeAt(cible.x, cible.z, h)] || '') + (b ? ' · destination à ' + Math.round(Math.hypot(cible.x - b.x, cible.z - b.z)) + ' m' : '');
  }

  // Échap ferme la carte sans ouvrir le menu pause par-dessus.
  const touche = (e) => { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); fermer(); };
  const fermer = () => { boite.style.display = 'none'; clearInterval(minuterie); window.removeEventListener('keydown', touche, true); };
  c.addEventListener('click', (e) => {
    const r = c.getBoundingClientRect();
    const x = monde((e.clientX - r.left) / r.width * T, pos.x), z = monde((e.clientY - r.top) / r.height * T, pos.z);
    const d = plusProche(x, z);            // toutes les routes, grandes et petites
    balades.aller(d.vertical ? roadX(d.i, z) : x, d.vertical ? z : roadZ(d.i, x)); fermer();
  });
  return {
    basculer(p) {
      if (boite.style.display !== 'none') { fermer(); return; }
      cible = p; pos = { x: p.x, z: p.z }; peindreFond(); dessiner(); boite.style.display = 'block';
      minuterie = setInterval(dessiner, 250);
      window.addEventListener('keydown', touche, true);
    },
    fermer,
    get ouverte() { return boite.style.display !== 'none'; },
  };
}
