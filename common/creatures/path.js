// Contournement des grandes étendues infranchissables : chemin sur une petite grille (A*), calculé seulement quand la ligne droite vers la cible est coupée.
// `accept(x, z, rayon)` est la seule chose demandée au jeu (la même que pour l'évitement local).

/** La ligne droite (ax, az) → (bx, bz) est-elle praticable ? Sondée tous les `step` mètres, sur `max` mètres au plus. */
export function lineClear(accept, ax, az, bx, bz, r, step = 4, max = 200) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(Math.min(d, max) / step);
  for (let i = 1; i <= n; i++) { const q = Math.min(i * step, d) / (d || 1); if (!accept(ax + (bx - ax) * q, az + (bz - az) * q, r)) return false; }
  return true;
}

const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

/** Chemin de (ax, az) vers (bx, bz) : liste de points [x, z] (sans le départ). Cible inatteignable : vers la case atteignable la plus proche d'elle. */
export function findPath(accept, ax, az, bx, bz, r, maxCells = 56) {
  const dist = Math.hypot(bx - ax, bz - az), half = Math.min(220, dist / 2 + Math.max(70, dist * 0.6)), cs = Math.max(6, (2 * half) / maxCells);
  const W = Math.ceil((2 * half) / cs) + 1, ox = (ax + bx) / 2 - (W - 1) * cs / 2, oz = (az + bz) / 2 - (W - 1) * cs / 2;
  const cell = (x, z) => [Math.max(0, Math.min(W - 1, Math.round((x - ox) / cs))), Math.max(0, Math.min(W - 1, Math.round((z - oz) / cs)))];
  const [si, sj] = cell(ax, az), [ti, tj] = cell(bx, bz), start = sj * W + si, goal = tj * W + ti;
  const ok = new Int8Array(W * W), g = new Float32Array(W * W).fill(Infinity), from = new Int32Array(W * W).fill(-1), done = new Uint8Array(W * W);
  const free = (k) => { if (!ok[k]) ok[k] = accept(ox + (k % W) * cs, oz + Math.floor(k / W) * cs, r) ? 1 : -1; return ok[k] > 0; };
  const h = (k) => Math.hypot((k % W) - ti, Math.floor(k / W) - tj);
  const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top[1]; };
  g[start] = 0; push(start, h(start));
  let best = start, bestH = h(start);
  while (heap.length) {
    const k = pop(); if (done[k]) continue; done[k] = 1;
    const hk = h(k); if (hk < bestH) { bestH = hk; best = k; }
    if (k === goal) { best = goal; break; }
    const i = k % W, j = Math.floor(k / W);
    for (const [di, dj, c] of DIRS) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= W) continue;
      const n = nj * W + ni; if (done[n] || !free(n)) continue;
      if (di && dj && (!free(j * W + ni) || !free(nj * W + i))) continue;     // pas de coupe de coin
      if (g[k] + c < g[n]) { g[n] = g[k] + c; from[n] = k; push(n, g[n] + h(n)); }
    }
  }
  const path = [];
  for (let k = best; k >= 0 && k !== start; k = from[k]) path.push([ox + (k % W) * cs, oz + Math.floor(k / W) * cs]);
  return path.reverse();
}
