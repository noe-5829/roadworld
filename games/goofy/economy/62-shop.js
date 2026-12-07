// Porté de legacy/src/js/62-shop.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { spawnBoss, spawnChaos, spawnGabriel, spawnMeteors } from '../bosses/61-entities.js';
import { $ } from '../player/30-state.js';
// (les fonctions des fichiers chargés plus tard sont appelées à l'achat, pas lues au chargement : d'où les « () => »)
// ================= boutique : triée par prix, touche 1 = réparer, puis les articles du moins cher au plus cher =================
// « Réparer » est un service : son prix suit les dégâts (10 $ par point de vie). Les équipements achetés restent (✓) et sont sauvegardés.
export const SHOP = [
  { n: 'Réparer', cost: () => GS.repairCost(), pay: (...a) => GS.buyRepair(...a) },
  { n: 'Gabriel Vatal', cost: 300, fn: spawnGabriel },
  { n: 'Pluie de météores', cost: 400, fn: spawnMeteors },
  { n: 'Boss', cost: 500, fn: spawnBoss },
  { n: 'Chaos total', cost: 600, fn: spawnChaos },
  { n: 'Blindage', cost: 3000, fn: () => GS.buyArmor(), own: () => GS.armorOn },
  { n: 'Moteur renforcé', cost: 25000, fn: () => GS.buyEngine(), own: () => GS.engineOn },
  { n: 'Canon automatique', cost: 100000, fn: () => GS.buyCannon(), own: () => GS.cannonOn },
  { n: 'Léviathan', cost: 1000000, fn: () => GS.buyLeviathan(), own: () => GS.levOn },
  { n: 'Araignée géante', cost: 800, fn: () => GS.spawnSpider() }
];
const costOf = it => typeof it.cost === 'function' ? it.cost() : it.cost;
function shopPrice(c) {                    // prix courts : la colonne reste étroite (100 k$, 1 M$)
  if (c >= 1e6) return (c / 1e6) + ' M$';
  if (c >= 1e4) return (c / 1e3) + ' k$';
  return GS.fmtMoney(c) + ' $';
}
const shopRows = [];
const shopPEl = [];
const shopCls = [];
const shopTxt = [];
{
  const box = $('shop');
  SHOP.forEach((it, i) => {
    const li = document.createElement('li');
    li.innerHTML = '<kbd>' + ((i + 1) % 10) + '</kbd><span class="p"></span><span class="n">' + it.n + '</span>';
    box.appendChild(li); shopRows.push(li); shopPEl.push(li.children[1]);
  });
}
function refreshShop() {                 // n'écrit dans la page que si l'état d'une ligne change
  GS.shopDirty = false;
  for (let i = 0; i < SHOP.length; i++) {
    const it = SHOP[i], own = it.own ? it.own() : false, c = costOf(it);
    let txt, cls;
    if (own) { txt = '✓'; cls = 'own'; }
    else if (it.pay) { txt = c > 0 ? shopPrice(c) : '—'; cls = c > 0 && GS.money >= GS.REPAIR_SHOP ? 'ok' : 'no'; }
    else { txt = shopPrice(c); cls = GS.money >= c ? 'ok' : 'no'; }
    if (shopCls[i] !== cls) { shopCls[i] = cls; const r = shopRows[i]; r.classList.toggle('ok', cls === 'ok'); r.classList.toggle('no', cls === 'no'); r.classList.toggle('own', cls === 'own'); }
    if (shopTxt[i] !== txt) { shopTxt[i] = txt; shopPEl[i].textContent = txt; }
  }
}
GS.refreshShop = refreshShop;
export function shopMsg(t, bad) {
  host.ctx.ui.toast(t, { kind: bad ? 'bad' : 'good', duration: 1500 });
}
function flashRow(i, cls) { const r = shopRows[i]; r.classList.remove('hit', 'deny'); void r.offsetWidth; r.classList.add(cls); }
function buyShop(i) {
  const s = SHOP[i];
  if (!s || !GS.started || GS.gameOver) return;
  if (s.pay) { flashRow(i, s.pay() ? 'hit' : 'deny'); GS.saveSoon(); return; }     // l'article règle lui-même son paiement
  if (s.own && s.own()) { shopMsg('Déjà installé', false); flashRow(i, 'deny'); return; }
  const c = costOf(s);
  if (GS.money < c) { shopMsg('Il manque ' + GS.fmtMoney(c - GS.money) + ' $', true); flashRow(i, 'deny'); return; }
  GS.money -= c; GS.setMoney();
  s.fn(); shopMsg(s.n, false); flashRow(i, 'hit'); GS.saveSoon();
}
GS.buyShop = buyShop;
