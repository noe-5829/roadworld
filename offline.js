/* Bouton « jouer hors connexion » du menu. Propriétaire : le chef. Script classique, sans import.
   Ne s'active qu'en https (GitHub Pages), ou en local avec `?sw` dans l'adresse (pour tester) : en local (zip portable) le jeu est déjà sur le disque. */
(function () {
  var btn = document.getElementById('offline-btn');
  var zipBtn = document.getElementById('zip-btn'), cancelBtn = document.getElementById('cancel-btn');
  if (!btn) return;
  // chaque bouton a un titre et une ligne d'explication : on écrit dans ces deux éléments, l'icône reste
  var write = function (b, t, sub) { b.querySelector('.m-dl-title').textContent = t; if (sub !== undefined) b.querySelector('.m-dl-sub').textContent = sub; };
  var label = function (t, sub, title) { write(btn, t, sub); if (title) btn.title = title; };
  if (!('serviceWorker' in navigator) || (location.protocol !== 'https:' && !(location.hostname === 'localhost' && /[?&]sw\b/.test(location.search)))) {
    btn.hidden = true; if (zipBtn) zipBtn.hidden = true; return;
  }
  var mine = null, latest = null, partial = null, working = false;
  var mo = function (n) { return Math.round(n / 1e6); };
  function show() {
    if (working) return;
    if (partial) label('Reprendre la copie', mo(partial.bytes) + ' Mo sur ' + mo(partial.total) + ' déjà là', 'La copie reprend où elle s’était arrêtée.');
    else if (mine && (!latest || latest === mine)) label('Prêt hors connexion', 'Copié dans ce navigateur', 'Tout le jeu est sur cet appareil.');
    else if (mine) label('Mettre à jour le jeu', 'Une nouvelle version existe', 'Recopie le jeu dans ce navigateur.');
    else label('Jouer hors connexion', 'Copié dans ce navigateur', 'Copie tout le jeu dans ce navigateur (environ 55 Mo).');
  }
  function send(msg) { navigator.serviceWorker.ready.then(function (r) { (r.active || navigator.serviceWorker.controller).postMessage(msg); }); }
  navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type === 'status') { mine = d.mine; latest = d.latest; partial = d.partial; show(); }
    if (d.type === 'progress') { working = true; if (cancelBtn) cancelBtn.hidden = false; label(d.totalBytes ? 'Copie ' + mo(Math.min(d.bytes, d.totalBytes)) + ' / ' + mo(d.totalBytes) + ' Mo' : 'Copie ' + Math.round(d.done / d.total * 100) + ' %', 'Laisse la page ouverte'); }
    if (d.type === 'cancelled') { working = false; if (cancelBtn) cancelBtn.hidden = true; send({ type: 'status' }); }
    if (d.type === 'ready') { working = false; if (cancelBtn) cancelBtn.hidden = true; mine = d.version; latest = d.version; partial = null; show(); }
    if (d.type === 'error') { working = false; if (cancelBtn) cancelBtn.hidden = true; if (d.code === 'quota') label('Plus assez de place', 'Libère de la place, puis clique', d.message);
      else label('Reprendre la copie', 'La copie s’est arrêtée', d.message); }
  });
  btn.addEventListener('click', function () {
    if (working) return;
    if (mine && (!latest || latest === mine)) return;
    working = true; if (cancelBtn) cancelBtn.hidden = false; label('Préparation…', 'Laisse la page ouverte');
    send({ type: 'download' });
  });

  /* --- Télécharger le jeu en .zip (dans Téléchargements) : fichiers « stockés » sans compression, écrits ici, sans bibliothèque. --- */
  var zipping = false, zipStop = false;
  var zipReset = function () { write(zipBtn, 'Télécharger le zip', 'Fichiers pour un ordinateur'); };
  var crcTable = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = crcTable[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function buildZip(entries) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    entries.forEach(function (en) {
      var name = enc.encode('roadworld/' + en.name), crc = crc32(en.data), size = en.data.length;
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true); lh.setUint16(26, name.length, true);
      parts.push(lh.buffer, name, en.data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, (3 << 8) | 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true); ch.setUint16(28, name.length, true);
      ch.setUint32(38, ((en.exec ? 0o100755 : 0o100644) << 16) >>> 0, true); ch.setUint32(42, offset, true);
      central.push(ch.buffer, name);
      offset += 30 + name.length + size;
    });
    var csize = central.reduce(function (a, b) { return a + (b.byteLength !== undefined ? b.byteLength : b.length); }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
  }
  function zipDone(text, sub) { zipping = false; zipStop = false; if (cancelBtn) cancelBtn.hidden = !working; zipBtn.disabled = false; if (text) write(zipBtn, text, sub); else zipReset(); }
  if (zipBtn) zipBtn.addEventListener('click', function () {
    if (zipping) return;
    zipping = true; zipStop = false; zipBtn.disabled = true; if (cancelBtn) cancelBtn.hidden = false; write(zipBtn, 'Zip 0 %', 'Préparation');
    fetch('portable/files.json', { cache: 'reload' }).then(function (r) { return r.json(); }).then(function (files) {
      // version « double-clic » (dossier portable/) : marche sur n'importe quel PC en ouvrant index.html, sans serveur ni internet
      var all = files.map(function (f) { return { name: f, url: 'portable/' + f }; });
      var done = 0, entries = [], i = 0;
      function next() {
        if (zipStop) throw new Error('annulé');
        var batch = all.slice(i, i + 6); i += 6;
        if (!batch.length) return Promise.resolve();
        return Promise.all(batch.map(function (en) {
          return fetch(en.url).then(function (r) { if (!r.ok) throw new Error(en.name + ' : ' + r.status); return r.arrayBuffer(); })
            .then(function (b) { en.data = new Uint8Array(b); entries.push(en); done++; write(zipBtn, 'Zip ' + Math.round(done / all.length * 100) + ' %'); });
        })).then(next);
      }
      return next().then(function () {
        entries.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
        var url = URL.createObjectURL(buildZip(entries)), a = document.createElement('a');
        a.href = url; a.download = 'roadworld.zip'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        zipDone('Zip téléchargé', 'Dézippe, puis ouvre index.html');
        setTimeout(function () { if (!zipping) zipReset(); }, 12000);
      });
    }).catch(function (e) { if (String(e && e.message) === 'annulé') zipDone(); else zipDone('Échec : réessayer', 'Le zip n’a pas été créé'); });
  });
  if (cancelBtn) cancelBtn.addEventListener('click', function () {
    if (zipping) zipStop = true;
    if (working) send({ type: 'cancel' });
    cancelBtn.hidden = true;
  });
  navigator.serviceWorker.register('sw.js').then(function () { send({ type: 'status' }); }).catch(function () { btn.hidden = true; });
})();
