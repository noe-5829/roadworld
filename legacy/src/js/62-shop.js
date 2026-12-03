// ================= boutique : triée par prix, touche 1 = réparer, puis les articles du moins cher au plus cher =================
// « Réparer » est un service : son prix suit les dégâts (10 $ par point de vie). Les équipements achetés restent (✓) et sont sauvegardés.
const SHOP = [
  { n: 'Réparer', cost: repairCost, pay: buyRepair },
  { n: 'Gabriel Vatal', cost: 300, fn: spawnGabriel },
  { n: 'Pluie de météores', cost: 400, fn: spawnMeteors },
  { n: 'Boss', cost: 500, fn: spawnBoss },
  { n: 'Chaos total', cost: 600, fn: spawnChaos },
  { n: 'Blindage', cost: 3000, fn: buyArmor, own: () => armorOn },
  { n: 'Moteur renforcé', cost: 25000, fn: buyEngine, own: () => engineOn },
  { n: 'Canon automatique', cost: 100000, fn: buyCannon, own: () => cannonOn },
  { n: 'Léviathan', cost: 1000000, fn: buyLeviathan, own: () => levOn }
];
const costOf = it => typeof it.cost === 'function' ? it.cost() : it.cost;
function shopPrice(c) {                    // prix courts : la colonne reste étroite (100 k$, 1 M$)
  if (c >= 1e6) return (c / 1e6) + ' M$';
  if (c >= 1e4) return (c / 1e3) + ' k$';
  return fmtMoney(c) + ' $';
}
const shopRows = [], shopPEl = [], shopCls = [], shopTxt = [];
{
  const box = $('shop');
  SHOP.forEach((it, i) => {
    const li = document.createElement('li');
    li.innerHTML = '<kbd>' + (i + 1) + '</kbd><span class="p"></span><span class="n">' + it.n + '</span>';
    box.appendChild(li); shopRows.push(li); shopPEl.push(li.children[1]);
  });
}
function refreshShop() {                 // n'écrit dans la page que si l'état d'une ligne change
  shopDirty = false;
  for (let i = 0; i < SHOP.length; i++) {
    const it = SHOP[i], own = it.own ? it.own() : false, c = costOf(it);
    let txt, cls;
    if (own) { txt = '✓'; cls = 'own'; }
    else if (it.pay) { txt = c > 0 ? shopPrice(c) : '—'; cls = c > 0 && money >= REPAIR_SHOP ? 'ok' : 'no'; }
    else { txt = shopPrice(c); cls = money >= c ? 'ok' : 'no'; }
    if (shopCls[i] !== cls) { shopCls[i] = cls; const r = shopRows[i]; r.classList.toggle('ok', cls === 'ok'); r.classList.toggle('no', cls === 'no'); r.classList.toggle('own', cls === 'own'); }
    if (shopTxt[i] !== txt) { shopTxt[i] = txt; shopPEl[i].textContent = txt; }
  }
}
let msgT = null;
function shopMsg(t, bad) {
  const e = $('msg'); e.textContent = t; e.className = bad ? 'bad' : ''; e.style.opacity = 1;
  clearTimeout(msgT); msgT = setTimeout(() => { e.style.opacity = 0; }, 1500);
}
function flashRow(i, cls) { const r = shopRows[i]; r.classList.remove('hit', 'deny'); void r.offsetWidth; r.classList.add(cls); }
function buyShop(i) {
  const s = SHOP[i];
  if (!s || !started || gameOver) return;
  if (s.pay) { flashRow(i, s.pay() ? 'hit' : 'deny'); saveSoon(); return; }     // l'article règle lui-même son paiement
  if (s.own && s.own()) { shopMsg('Déjà installé', false); flashRow(i, 'deny'); return; }
  const c = costOf(s);
  if (money < c) { shopMsg('Il manque ' + fmtMoney(c - money) + ' $', true); flashRow(i, 'deny'); return; }
  money -= c; setMoney();
  s.fn(); shopMsg(s.n, false); flashRow(i, 'hit'); saveSoon();
}
