'use strict';
const $ = (s) => document.querySelector(s);
const KEY = 'rw-admin-reponses';
let answers = {};
try { answers = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { answers = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(answers)); } catch (e) {} };

function download(name, obj) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

document.querySelectorAll('nav button').forEach((b) => b.onclick = () => {
  document.querySelectorAll('nav button').forEach((x) => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('section').forEach((s) => s.classList.toggle('on', s.id === b.dataset.t));
});

let QS = null;
async function loadQ() {
  try { QS = await (await fetch('questions.json', { cache: 'no-cache' })).json(); }
  catch (e) { $('#qs').innerHTML = '<div class="card warn">Impossible de charger questions.json (ouvre la page depuis le site, pas depuis un fichier).</div>'; return; }
  renderQ();
}
function renderQ() {
  const box = $('#qs'); box.textContent = '';
  let done = 0;
  for (const q of QS.questions) {
    const a = answers[q.id] || {};
    if (a.choix || a.texte) done++;
    const c = document.createElement('div'); c.className = 'card';
    const h = document.createElement('h3'); h.textContent = (q.groupe ? q.groupe + ' · ' : '') + q.titre;
    const p = document.createElement('p'); p.textContent = q.detail;
    c.append(h, p);
    if (q.choix.length) {
      const r = document.createElement('div'); r.className = 'row';
      for (const ch of q.choix) {
        const b = document.createElement('button'); b.className = 'b sec' + (a.choix === ch ? ' on' : ''); b.textContent = ch;
        b.onclick = () => { answers[q.id] = { ...a, choix: a.choix === ch ? '' : ch }; save(); renderQ(); };
        r.append(b);
      }
      c.append(r);
    }
    const t = document.createElement('textarea'); t.placeholder = 'Ta réponse ou ta précision (facultatif)'; t.value = a.texte || '';
    t.oninput = () => { answers[q.id] = { ...(answers[q.id] || {}), texte: t.value }; save(); };
    t.onchange = () => renderQ();
    c.append(t); box.append(c);
  }
  $('#cnt').textContent = done + ' / ' + QS.questions.length + ' répondues';
}
$('#dlAns').onclick = () => download('reponses-noe-' + stamp() + '.json', { date: new Date().toISOString(), reponses: answers });
$('#dlQ').onclick = () => QS && download('questions-' + stamp() + '.json', QS);
$('#imp').onchange = async (e) => {
  try { const j = JSON.parse(await e.target.files[0].text()); answers = j.reponses || j; save(); renderQ(); } catch (x) { alert('Fichier illisible'); }
};

// Matériel
function hardware() {
  const h = { ecran: screen.width + '×' + screen.height, ratioPixels: devicePixelRatio, coeurs: navigator.hardwareConcurrency || '?', memoireGo: navigator.deviceMemory || '?', navigateur: navigator.userAgent, langue: navigator.language };
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    h.webgl = gl instanceof WebGL2RenderingContext ? 2 : 1;
    h.gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'masqué par le navigateur';
    h.textureMax = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  } catch (x) { h.gpu = 'WebGL indisponible'; }
  return h;
}
const HW = hardware(); let BENCH = null, GAMES = null;
$('#hw').innerHTML = Object.entries(HW).map(([k, v]) => '<tr><th>' + k + '</th><td></td></tr>').join('');
[...$('#hw').rows].forEach((r, i) => r.cells[1].textContent = Object.values(HW)[i]);
function report() { const r = { date: new Date().toISOString(), materiel: HW, mesure: BENCH, jeux: GAMES }; $('#rep').textContent = JSON.stringify(r, null, 2); return r; }
report();
$('#dlRep').onclick = () => download('rapport-machine-' + stamp() + '.json', report());

// Mesure de fluidité : beaucoup de triangles, sans bibliothèque
const runBench = () => new Promise((done) => {
  const cv = $('#cv'), gl = cv.getContext('webgl2') || cv.getContext('webgl');
  if (!gl) { $('#fpsd').textContent = 'WebGL indisponible'; done(); return; }
  const N = 200000, pos = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) { const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, s = 0.01; pos.set([x, y, x + s, y, x, y + s], i * 6); }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;uniform float t;varying float v;void main(){v=p.x;gl_Position=vec4(p.x+sin(t+p.y*9.)*.02,p.y,0,1);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying float v;void main(){gl_FragColor=vec4(.7,.55,1,1)*(.6+.4*v);}'));
  gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const ut = gl.getUniformLocation(pr, 't'); gl.viewport(0, 0, cv.width, cv.height);
  const dts = []; let last = performance.now(); const t0 = last; $('#go').disabled = true;
  (function f(now) {
    dts.push(now - last); last = now;
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(ut, now / 500); gl.drawArrays(gl.TRIANGLES, 0, N * 3);
    $('#fps').textContent = Math.round(1000 / (dts.slice(-30).reduce((a, b) => a + b, 0) / Math.min(30, dts.length)));
    if (now - t0 < 10000) return requestAnimationFrame(f);
    const s = dts.slice(1).sort((a, b) => a - b);
    BENCH = { triangles: N, images: s.length, fpsMoyen: +(1000 / (s.reduce((a, b) => a + b, 0) / s.length)).toFixed(1), msP95: +s[Math.floor(s.length * 0.95)].toFixed(1) };
    $('#fpsd').textContent = 'moyenne ' + BENCH.fpsMoyen + ' im/s, p95 ' + BENCH.msP95 + ' ms'; $('#go').disabled = false; report(); done();
  })(last);
});
$('#go').onclick = runBench;

// Tout mesurer : banc graphique, puis la page de mesure des jeux (agent 9) pilotée dans un cadre de la même origine
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(test, maxMs) { const t0 = Date.now(); while (Date.now() - t0 < maxMs) { if (test()) return true; await wait(500); } return false; }
$('#all').onclick = async () => {
  const btn = $('#all'), st = $('#allst'), fr = $('#allframe');
  btn.disabled = true; GAMES = null;
  try {
    st.textContent = '1/2 · carte graphique (10 s)'; await runBench();
    st.textContent = '2/2 · les trois jeux';
    fr.hidden = false; fr.src = '../common/render/demo/mesure-m1.html';
    const doc = () => fr.contentDocument;
    if (!await until(() => doc() && doc().getElementById('go') && doc().getElementById('go').onclick, 20000)) throw new Error('la page de mesure ne répond pas');
    fr.scrollIntoView({ block: 'start' });
    doc().getElementById('game').value = 'all'; doc().getElementById('dur').value = '30'; doc().getElementById('go').click();
    if (!await until(() => doc().getElementById('out').value, 12 * 60000)) throw new Error('mesure trop longue');
    GAMES = JSON.parse(doc().getElementById('out').value);
    st.textContent = 'Terminé : le fichier est dans tes téléchargements.';
  } catch (e) {
    GAMES = { erreur: String(e.message || e) }; st.textContent = 'Échec : ' + GAMES.erreur + '. Le fichier contient quand même la machine.';
  }
  download('rapport-roadworld-' + stamp() + '.json', { ...report(), reponses: answers });
  fr.src = 'about:blank'; fr.hidden = true; btn.disabled = false;
};

// Agents : un bouton pour copier le message de chacun
const startMsg = (a) => `Tu es l'agent ${a.n} du projet Road World (trois jeux de conduite 3D dans le navigateur, sans étape de compilation). Rôle : ${a.role}.

1. Clone le dépôt : git clone https://github.com/noe-5829/roadworld (branche main).
2. Lis AGENTS.md, puis docs/CONSIGNES/LIRE-EN-PREMIER.md, puis docs/CONSIGNES/agent-${a.n}.md.
3. Commence la première tâche non faite, sans attendre de confirmation. Teste vraiment (captures d'écran, 0 erreur).
4. Livre un zip léger (seulement les fichiers modifiés ou nouveaux) avec LIVRAISON.md pour le chef. Nom : agent-${a.n}_(ce-que-tu-as-fait)_AAAA-MM-JJ_HHhMM.zip
5. Termine par un seul bloc court pour Noé : fait / pas fait / questions.
6. Puis relis ton fichier sur le dépôt et enchaîne avec la tâche suivante.

Tu travailles longtemps et seul : n'attends jamais de réponse et ne t'arrête pas (voir « Longue autonomie » dans LIRE-EN-PREMIER.md).`;
const goMsg = (a) => `${a.note ? a.note + ' ' : ''}git pull, puis lis docs/CONSIGNES/agent-${a.n}.md et enchaîne avec la première tâche non faite, sans t'arrêter. Livre un zip nommé agent-${a.n}_(description)_AAAA-MM-JJ_HHhMM.zip.`;

async function copy(btn, text) {
  const label = btn.textContent;
  try { await navigator.clipboard.writeText(text); }
  catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  btn.textContent = 'Copié'; setTimeout(() => { btn.textContent = label; }, 1200);
}
async function loadAgents() {
  const box = $('#ags');
  let data;
  try { data = await (await fetch('agents.json', { cache: 'no-cache' })).json(); }
  catch (e) { box.innerHTML = '<div class="card warn">Impossible de charger agents.json (ouvre la page depuis le site).</div>'; return; }
  for (const a of data.agents) {
    const c = document.createElement('div'); c.className = 'card';
    const h = document.createElement('h3'); h.textContent = 'Agent ' + a.n + ' · ' + a.role;
    const p = document.createElement('p'); p.className = 'fichier'; p.textContent = a.livraison ? 'Dernier zip : ' + a.livraison + ' (' + a.etat + ')' : 'Aucun zip reçu';
    const r = document.createElement('div'); r.className = 'row';
    for (const [label, cls, text] of [['Continuer', 'b', goMsg(a)], ['Nouveau chat', 'b sec', startMsg(a)]]) {
      const b = document.createElement('button'); b.className = cls; b.textContent = label; b.onclick = () => copy(b, text); r.append(b);
    }
    c.append(h, p, r); box.append(c);
  }
}
loadQ();
loadAgents();
