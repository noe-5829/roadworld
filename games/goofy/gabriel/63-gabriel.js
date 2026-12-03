// ================= image sur la tête de Gabriel Vatal =================
// Trois façons de la fournir : le dossier gabriel/ (intégrée à la fabrication), la touche G (sélecteur de fichier) ou un glisser-déposer sur la fenêtre.
// Le choix fait dans le navigateur est mémorisé ; Maj+G le supprime.
let gabTex = null, gabAspect = 1;
const gabFaces = [];                                  // un sprite par Gabriel (créé dans makeGabriel)
const GAB_BOX = 1.9;                                  // l'image tient dans une boîte de 1,9 × 1,9 (avant mise à l'échelle de Gabriel), quel que soit son format

function fitGabFace(face, headG) {
  headG.visible = !gabTex; face.visible = !!gabTex;
  if (!gabTex) return;
  const k = GAB_BOX / Math.max(gabAspect, 1);
  face.material.map = gabTex; face.material.needsUpdate = true;
  face.scale.set(gabAspect * k, k, 1); face.position.set(0, 2.3, 0);
}
function refreshGabFaces() {
  for (let i = gabFaces.length - 1; i >= 0; i--) {
    const f = gabFaces[i]; if (!f.parent) { gabFaces.splice(i, 1); continue; }
    fitGabFace(f, f.userData.head);
  }
}
function gabNote(on, msg) {
  const row = $('gabrow'); if (row) row.classList.toggle('set', on);
  if (started && msg) showHint(msg, 2400);
}
function setGabrielImage(src, save, msg) {
  const im = new Image();
  im.onload = () => {
    const t = new THREE.Texture(im); t.needsUpdate = true; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (gabTex) gabTex.dispose();
    gabTex = t; gabAspect = im.width / im.height;
    refreshGabFaces(); gabNote(true, msg);
    if (save) { try { localStorage.setItem('gabriel-img', src); } catch (e) {} }
  };
  im.src = src;
}
function clearGabrielImage() {
  if (gabTex) gabTex.dispose();
  gabTex = null; refreshGabFaces(); gabNote(false, 'Image de Gabriel Vatal retirée');
  try { localStorage.removeItem('gabriel-img'); } catch (e) {}
}
// réduit l'image à 512 px ; garde la transparence (PNG) seulement si elle en a, sinon JPEG (beaucoup plus léger)
function gabFromFile(file) {
  if (!file || !/^image\//.test(file.type)) return;
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => {
    const k = Math.min(1, 512 / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
    let alpha = false; const d = x.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { alpha = true; break; }
    URL.revokeObjectURL(url);
    setGabrielImage(alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9), true, 'Gabriel Vatal porte maintenant ton image');
  };
  im.onerror = () => URL.revokeObjectURL(url);
  im.src = url;
}
const gabInput = $('gabfile');
gabInput.addEventListener('change', () => { gabFromFile(gabInput.files && gabInput.files[0]); gabInput.value = ''; });
const pickGabriel = () => gabInput.click();
{ const row = $('gabrow'); if (row) row.addEventListener('click', pickGabriel); }
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); gabFromFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]); });

// image de départ : celle du dossier gabriel/ si elle est nouvelle, sinon le dernier choix fait dans le navigateur
(() => {
  const baked = (typeof __GABRIEL__ !== 'undefined' && __GABRIEL__) || null;
  const sig = baked ? baked.length + ':' + baked.slice(-40) : '';
  let saved = null, seen = null;
  try { saved = localStorage.getItem('gabriel-img'); seen = localStorage.getItem('gabriel-baked'); } catch (e) {}
  if (baked && sig !== seen) { saved = null; try { localStorage.removeItem('gabriel-img'); localStorage.setItem('gabriel-baked', sig); } catch (e) {} }   // nouvelle image dans le dossier : elle prend la place
  const src = saved || baked;
  if (src) setGabrielImage(src, false);
})();
