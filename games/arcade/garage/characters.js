// Choix du personnage : grille de vignettes à gauche, grand aperçu 3D et avantage à droite. Clavier : flèches, Entrée, Échap.
// (Remplace les fiches en colonnes : 13 personnages y étaient illisibles et l'unique canvas 3D finissait dans la dernière colonne.)
import { CHARACTERS } from '../data/characters.js';

const RAR = { common: ['Commun', '#9aa5a0'], rare: ['Rare', '#57b8f5'], epic: ['Épique', '#8a6bd8'], legendary: ['Légendaire', '#e3b63a'] };
const PERKS = {
  footSpeed: (v) => `Court ${pct(v)} plus vite`, cashMul: (v) => `Argent gagné +${pct(v)}`, repairMul: (v) => `Kits de soin +${pct(v)}`,
  heatDecay: () => 'La police t’oublie plus vite', jump: () => 'Saute plus haut', hpMul: (v) => `Voiture : vie +${pct(v)}`,
};
const pct = (v) => `${Math.round((v - 1) * 100)} %`;
export const perkText = (c) => Object.entries(c.perk).map(([k, v]) => (PERKS[k] ? PERKS[k](v) : '')).filter(Boolean).join(' · ') || 'Aucun avantage particulier';
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

export function showCharacters(S, stage, onClose) {
  const ui = S.ctx.ui, root = el('div', 'rw-screen ar-chars'), grid = el('div', 'ar-chars-grid'), side = el('div', 'ar-chars-side');
  const name = el('div', 'ar-chars-name'), rar = el('div', 'ar-chars-rar'), perk = el('div', 'ar-chars-perk'), act = el('button', 'rw-btn rw-btn--good'), back = el('button', 'rw-btn rw-btn--secondary', 'Retour'), cash = el('div', 'ar-chars-cash');
  act.type = back.type = 'button';
  let index = Math.max(0, CHARACTERS.findIndex((c) => c.id === S.save.selChar));
  const tiles = CHARACTERS.map((c, i) => {
    const t = el('button', 'ar-char'); t.type = 'button'; t.style.setProperty('--rar', RAR[c.rarity][1]);
    t.append(stage.personThumb(c.look), el('b', '', c.name), el('span'));
    t.addEventListener('click', () => select(i)); t.addEventListener('dblclick', () => { select(i); use(); });
    grid.append(t); return t;
  });
  function refresh() {
    cash.textContent = '$ ' + fmt(S.save.cash);
    CHARACTERS.forEach((c, i) => {
      const t = tiles[i], own = !!S.save.chars[c.id], used = S.save.selChar === c.id;
      t.classList.toggle('is-selected', i === index); t.classList.toggle('is-locked', !own); t.classList.toggle('is-used', used);
      t.lastChild.textContent = used ? '✔ Choisi' : own ? 'Débloqué' : c.price == null ? 'Secret' : `${fmt(c.price)} $`;
    });
    const c = CHARACTERS[index], own = !!S.save.chars[c.id];
    name.textContent = c.name; rar.textContent = RAR[c.rarity][0]; rar.style.background = RAR[c.rarity][1]; perk.textContent = perkText(c);
    act.textContent = S.save.selChar === c.id ? 'Choisi' : own ? 'Choisir' : c.price == null ? 'Secret : trouve son easter egg' : `Acheter · ${fmt(c.price)} $`;
    act.disabled = S.save.selChar === c.id || (!own && (c.price == null || S.save.cash < c.price));
  }
  function select(i) {
    index = Math.max(0, Math.min(CHARACTERS.length - 1, i)); stage.showPerson(CHARACTERS[index].look); refresh();
    tiles[index].focus({ preventScroll: true }); tiles[index].scrollIntoView({ block: 'nearest' });
  }
  function use() {
    const c = CHARACTERS[index];
    if (!S.save.chars[c.id]) {
      if (c.price == null) { ui.toast('Ce personnage secret se débloque avec un easter egg.', { kind: 'info', duration: 3000 }); return; }
      if (!S.econ.spend(c.price)) { ui.toast('Pas assez d’argent.', { kind: 'bad' }); return; }
      S.save.chars[c.id] = 1; ui.toast(`${c.name} débloqué !`, { kind: 'good' });
    }
    S.save.selChar = c.id; S.ctx.save.set('p', S.save); S.applyPerk(); refresh();
  }
  const cols = () => getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const onKey = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols(), ArrowDown: cols() }[e.key];
    if (step) select(index + step);
    else if (e.key === 'Escape') leave();
    else if (e.key === 'Enter' && document.activeElement !== back) use();
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  function close() { removeEventListener('keydown', onKey, true); root.remove(); }
  function leave() { close(); onClose && onClose(); }
  act.addEventListener('click', use); back.addEventListener('click', leave);
  const view = el('div', 'ar-chars-view'); if (stage.canvas) view.append(stage.canvas);
  side.append(view, name, rar, perk, act, back);
  const main = el('div', 'ar-chars-main'), head = el('div', 'ar-chars-head'); head.append(el('h2', 'rw-title', 'Personnage'), cash); main.append(head, grid);
  root.append(main, side); document.getElementById('rw-ui').append(root);
  addEventListener('keydown', onKey, true);
  select(index);
  return { close };
}
