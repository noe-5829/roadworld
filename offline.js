/* Bouton « jouer hors connexion » du menu. Propriétaire : le chef. Script classique, sans import.
   Ne s'active qu'en https (GitHub Pages), ou en local avec `?sw` dans l'adresse (pour tester) : en local (lancer.bat / LANCER.command) le jeu est déjà sur le disque. */
(function () {
  var btn = document.getElementById('offline-btn');
  if (!btn) return;
  var label = function (t, title) { btn.textContent = t; if (title) btn.title = title; };
  if (!('serviceWorker' in navigator) || (location.protocol !== 'https:' && !(location.hostname === 'localhost' && /[?&]sw\b/.test(location.search)))) {
    btn.hidden = true; return;
  }
  var mine = null, latest = null, working = false;
  function show() {
    if (working) return;
    if (mine && (!latest || latest === mine)) label('Prêt hors connexion', 'Tout le jeu est sur cet appareil.');
    else if (mine) label('Mettre à jour le jeu', 'Une nouvelle version est disponible.');
    else label('Télécharger pour jouer hors connexion', 'Copie tout le jeu sur cet appareil (quelques Mo).');
  }
  function send(msg) { navigator.serviceWorker.ready.then(function (r) { (r.active || navigator.serviceWorker.controller).postMessage(msg); }); }
  navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type === 'status') { mine = d.mine; latest = d.latest; show(); }
    if (d.type === 'progress') { working = true; label('Téléchargement ' + Math.round(d.done / d.total * 100) + ' %'); }
    if (d.type === 'ready') { working = false; mine = d.version; latest = d.version; show(); }
    if (d.type === 'error') { working = false; label('Échec : réessayer', d.message); }
  });
  btn.addEventListener('click', function () {
    if (working) return;
    if (mine && (!latest || latest === mine)) return;
    working = true; label('Téléchargement 0 %');
    send({ type: 'download' });
  });
  navigator.serviceWorker.register('sw.js').then(function () { send({ type: 'status' }); }).catch(function () { btn.hidden = true; });
})();
