// ================= boutique : triée par prix, touche 1 = 100 $, touche 2 = 200 $… =================
const SHOP = [
  { n: 'Pluie de vaches', cost: 100, fn: spawnCowRain },
  { n: 'Brainrots ×5', cost: 200, fn: () => { for (let i = 0; i < 5; i++) spawnBrainrot(); } },
  { n: 'Gabriel Vatal', cost: 300, fn: spawnGabriel },
  { n: 'Pluie de météores', cost: 400, fn: spawnMeteors },
  { n: 'Boss', cost: 500, fn: spawnBoss },
  { n: 'Chaos total', cost: 600, fn: spawnChaos }
];
const shopRows = [], shopOk = [];
{
  const box = $('shop');
  SHOP.forEach((it, i) => {
    const li = document.createElement('li');
    li.innerHTML = '<kbd>' + (i + 1) + '</kbd><span class="p">' + it.cost + ' $</span><span class="n">' + it.n + '</span>';
    box.appendChild(li); shopRows.push(li);
  });
}
function refreshShop() {                 // n'écrit dans la page que si l'état d'une ligne change
  for (let i = 0; i < SHOP.length; i++) {
    const ok = money >= SHOP[i].cost;
    if (shopOk[i] !== ok) { shopOk[i] = ok; shopRows[i].classList.toggle('ok', ok); shopRows[i].classList.toggle('no', !ok); }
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
  if (!s || !started) return;
  if (money < s.cost) { shopMsg('Il manque ' + fmtMoney(s.cost - money) + ' $', true); flashRow(i, 'deny'); return; }
  money -= s.cost; setMoney();
  s.fn(); shopMsg(s.n, false); flashRow(i, 'hit');
}
setMoney();
