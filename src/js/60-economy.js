// ================= argent : gains, billets, récompenses =================
let money = 100;
const CAR_REW = { hatch: 30, pickup: 45, van: 60, truck: 100 };
// plus l'animal est rare, plus il rapporte (×3 s'il est « rare », ×10 s'il est « légendaire »)
const RARITY = { rabbit: 5, sheep: 10, cow: 10, deer: 15, horse: 20, boar: 20, fox: 25, wolf: 30, zebra: 40, camel: 45, bison: 55, bear: 80, panther: 100 };
const NAME_FR = { rabbit: 'Lapin', sheep: 'Mouton', cow: 'Vache', deer: 'Cerf', horse: 'Cheval', boar: 'Sanglier', fox: 'Renard', wolf: 'Loup', zebra: 'Zèbre', camel: 'Chameau', bison: 'Bison', bear: 'Ours polaire', panther: 'Panthère' };
const TIER_TXT = ['', ' · rare ×3', ' · légendaire ×10'];
const TIER_MUL = [1, 3, 10];

const moneyEl = $('money');
let shownMoney = -1;
const fmtMoney = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
function setMoney() {
  if (money !== shownMoney) { shownMoney = money; moneyEl.textContent = fmtMoney(money); }
  refreshShop();
}

// Billet de banque au milieu de l'écran : trois emplacements, un nouveau gain prend le premier libre (jamais de superposition).
const popFree = [0, 0, 0];
function addMoney(n, label) {
  money += n; setMoney();
  const now = performance.now();
  let slot = popFree.findIndex(t => t <= now);
  if (slot < 0) slot = popFree.indexOf(Math.min(...popFree));
  popFree[slot] = now + 700;
  const d = document.createElement('div');
  d.className = 'note';
  d.style.top = (slot * 62) + 'px';
  d.innerHTML = '<span class="m">$</span><b>+' + fmtMoney(n) + '</b>' + (label ? '<i>' + label + '</i>' : '');
  $('pops').appendChild(d);
  setTimeout(() => d.remove(), 1700);
}
function rewardAnimal(a) {
  const t = a.tier || 0;
  addMoney((RARITY[a.name] || 20) * TIER_MUL[t], (NAME_FR[a.name] || '') + TIER_TXT[t]);
}
