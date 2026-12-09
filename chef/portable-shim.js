// Shim « double-clic » (file://) : sert les fichiers embarqués (rw-pack.js) à fetch, XMLHttpRequest et aux images WebGL.
(function () {
  var P = function () { return window.__RW_PACK || {}; };
  function key(u) {
    try { var a = new URL(u, location.href).href.split('#')[0].split('?')[0], b = window.__RW_BASE; if (a.indexOf(b) !== 0) return null; var k = decodeURIComponent(a.slice(b.length)); return P()[k] != null ? k : null; } catch (e) { return null; }
  }
  var MIME = { glb: 'model/gltf-binary', json: 'application/json', png: 'image/png', bin: 'application/octet-stream' };
  function bytes(k) { var s = atob(P()[k]), n = s.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = s.charCodeAt(i); return u; }
  function mime(k) { return MIME[k.split('.').pop()] || 'application/octet-stream'; }
  var of = window.fetch;
  if (of) window.fetch = function (u, o) { var k = key(u && u.url ? u.url : u); if (k) return Promise.resolve(new Response(new Blob([bytes(k)], { type: mime(k) }), { status: 200, headers: { 'content-type': mime(k) } })); return of.call(this, u, o); };
  // XMLHttpRequest : Three.js r128 (GLTFLoader, FileLoader) l'utilise
  var RX = window.XMLHttpRequest;
  function FX() { this._h = {}; this.readyState = 0; this.status = 0; this.response = null; this.responseType = ''; this._real = null; }
  FX.prototype = {
    open: function (m, u) { var k = key(u); if (k) { this._k = k; this.readyState = 1; } else { this._real = new RX(); var r = this._real, s = this; ['load', 'error', 'progress', 'abort', 'readystatechange'].forEach(function (t) { r.addEventListener(t, function (e) { s._fire(t, e); }); }); r.open.apply(r, arguments); } },
    setRequestHeader: function () { if (this._real) this._real.setRequestHeader.apply(this._real, arguments); },
    overrideMimeType: function () {}, getAllResponseHeaders: function () { return ''; }, getResponseHeader: function () { return null; },
    addEventListener: function (t, f) { (this._h[t] = this._h[t] || []).push(f); },
    removeEventListener: function (t, f) { var a = this._h[t]; if (a) { var i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } },
    _fire: function (t, e) { var s = this; if (this._real) { ['status', 'statusText', 'readyState', 'responseText', 'responseURL'].forEach(function (p) { try { s[p] = s._real[p]; } catch (x) {} }); try { s.response = s._real.response; } catch (x) {} } (this._h[t] || []).slice().forEach(function (f) { f.call(s, e || { type: t, target: s }); }); if (typeof this['on' + t] === 'function') this['on' + t](e || { type: t, target: s }); },
    abort: function () { if (this._real) this._real.abort(); },
    send: function (b) {
      var s = this; if (this._real) { this._real.responseType = this.responseType; this._real.withCredentials = !!this.withCredentials; return this._real.send(b); }
      setTimeout(function () {
        var u = bytes(s._k); s.status = 200; s.readyState = 4; s.statusText = 'OK'; s.responseURL = s._k;
        if (s.responseType === 'arraybuffer') s.response = u.buffer; else if (s.responseType === 'blob') s.response = new Blob([u], { type: mime(s._k) });
        else { var t = new TextDecoder().decode(u); s.response = t; s.responseText = t; if (s.responseType === 'json') s.response = JSON.parse(t); }
        s._fire('progress', { type: 'progress', lengthComputable: true, loaded: u.length, total: u.length, target: s }); s._fire('readystatechange'); s._fire('load'); s._fire('loadend');
      }, 0);
    }
  };
  window.XMLHttpRequest = FX;
  // images (TextureLoader) : data: URL, jamais « tainted » sur file://
  var d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (d && d.set) Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { var k = typeof v === 'string' && v.indexOf('data:') !== 0 ? key(v) : null; d.set.call(this, k ? 'data:' + mime(k) + ';base64,' + P()[k] : v); } });
})();
