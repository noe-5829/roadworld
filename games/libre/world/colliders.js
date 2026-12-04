// Tout ce qui est construit est solide : arbres, rochers, bâtiments, monuments. Registre par cellule + requêtes rapides.
// Formes : cercle (x, z, rayon, haut), boîte alignée aux axes (x, z, demi-largeur, demi-profondeur, haut), rampe (voir plus bas).
// « haut » = altitude absolue du sommet : on passe dessus (toit, rampe) si on arrive assez haut, sinon c'est un mur.
export function createColliders(cell) {
  const map = new Map();
  const key = (cx, cz) => cx * 73856 + cz * 19349 + 1e7;
  const inv = 1 / cell;
  const out = { x: 0, z: 0, nx: 0, nz: 0, hit: false };
  const EMPTY = [];
  const get = (cx, cz) => map.get(key(cx, cz));

  return {
    /** Enregistre la cellule (cx, cz) : { circles:[x,z,r,top,…], boxes:[x,z,hw,hd,top,…], wedges:[x,z,fx,fz,len,wid,h0,h1,…] }. */
    set(cx, cz, data) { map.set(key(cx, cz), data); },
    remove(cx, cz) { map.delete(key(cx, cz)); },
    has: (cx, cz) => map.has(key(cx, cz)),
    clear() { map.clear(); },

    /**
     * Repousse un disque (x, z, r) hors des obstacles qui dépassent l'altitude y. Renvoie out {x, z, nx, nz, hit} :
     * position corrigée et normale du dernier contact. L'objet est réutilisé.
     */
    push(x, z, y, r) {
      out.hit = false; out.nx = 0; out.nz = 0;
      const ccx = Math.floor(x * inv), ccz = Math.floor(z * inv);
      for (let a = ccx - 1; a <= ccx + 1; a++) for (let b = ccz - 1; b <= ccz + 1; b++) {
        const d = get(a, b); if (!d) continue;
        const C = d.circles || EMPTY;
        for (let i = 0; i < C.length; i += 4) {
          if (y >= C[i + 3] - 0.4) continue;
          const dx = x - C[i], dz = z - C[i + 1], rr = r + C[i + 2], d2 = dx * dx + dz * dz;
          if (d2 < rr * rr) { const l = Math.sqrt(d2) || 1e-4; x = C[i] + dx / l * rr; z = C[i + 1] + dz / l * rr; out.nx = dx / l; out.nz = dz / l; out.hit = true; }
        }
        const B = d.boxes || EMPTY;
        for (let i = 0; i < B.length; i += 5) {
          if (y >= B[i + 4] - 0.5) continue;
          const hw = B[i + 2] + r, hd = B[i + 3] + r, dx = x - B[i], dz = z - B[i + 1];
          if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
            const px = hw - Math.abs(dx), pz = hd - Math.abs(dz);
            if (px < pz) { x = B[i] + Math.sign(dx || 1) * hw; out.nx = Math.sign(dx || 1); out.nz = 0; } else { z = B[i + 1] + Math.sign(dz || 1) * hd; out.nx = 0; out.nz = Math.sign(dz || 1); }
            out.hit = true;
          }
        }
      }
      out.x = x; out.z = z;
      return out;
    },

    /** Altitude de la surface « praticable » la plus haute sous (x, z) atteignable depuis l'altitude y (toits, rampes), sinon -Infinity. */
    surface(x, z, y, base) {
      let best = -Infinity;
      const ccx = Math.floor(x * inv), ccz = Math.floor(z * inv);
      for (let a = ccx - 1; a <= ccx + 1; a++) for (let b = ccz - 1; b <= ccz + 1; b++) {
        const d = get(a, b); if (!d) continue;
        const B = d.boxes || EMPTY;
        for (let i = 0; i < B.length; i += 5) {
          const top = B[i + 4];
          if (top > best && y >= top - 0.6 && Math.abs(x - B[i]) < B[i + 2] && Math.abs(z - B[i + 1]) < B[i + 3]) best = top;
        }
        const W = d.wedges || EMPTY;
        for (let i = 0; i < W.length; i += 8) {
          const dx = x - W[i], dz = z - W[i + 1], u = dx * W[i + 2] + dz * W[i + 3], v = -dx * W[i + 3] + dz * W[i + 2];
          if (u < 0 || u > W[i + 4] || Math.abs(v) > W[i + 5] * 0.5) continue;
          const h = base + W[i + 6] + (W[i + 7] - W[i + 6]) * (u / W[i + 4]);
          if (h > best && y >= h - 0.9) best = h;
        }
      }
      return best;
    },
  };
}
