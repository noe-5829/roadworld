// Passage vers un jeu : dès le clic, un écran plein aux couleurs du jeu (le navigateur le garde affiché jusqu'à la première image du jeu).
// Au retour (bouton « précédent »), la page sort du cache du navigateur : on retire cet écran.

let panel = null, timer = 0;

export function hideLeaving() {
  clearTimeout(timer);
  if (panel) { panel.remove(); panel = null; }
}

function showLeaving(tile) {
  hideLeaving();
  panel = document.createElement('div');
  panel.className = 'm-leave';
  panel.setAttribute('role', 'status');
  panel.style.setProperty('--tile', getComputedStyle(tile).getPropertyValue('--tile'));
  const name = document.createElement('p'), sub = document.createElement('p');
  name.className = 'm-leave-name'; name.textContent = tile.querySelector('.m-name').textContent;
  sub.className = 'm-leave-sub'; sub.textContent = 'Chargement…';
  panel.append(name, sub);
  document.body.appendChild(panel);
  timer = setTimeout(hideLeaving, 20000);   // navigation abandonnée : on ne reste pas bloqué sur cet écran
}

export function watchLeaving(tiles) {
  for (const tile of tiles) {
    tile.querySelector('a.rw-btn').addEventListener('click', (e) => {
      // nouvel onglet ou nouvelle fenêtre : l'accueil reste affiché
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      showLeaving(tile);
    });
  }
  addEventListener('pageshow', (e) => { if (e.persisted) hideLeaving(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hideLeaving(); });
}
