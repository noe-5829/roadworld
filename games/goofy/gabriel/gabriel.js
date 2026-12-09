// Groupe de modules (63-gabriel.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { $, showHint } from '../player/player-1.js';

// ======== gabriel/63-gabriel.js ========
// ================= image sur la tête de Gabriel Vatal =================
// Trois façons de la fournir : le dossier gabriel/ (intégrée à la fabrication), la touche G (sélecteur de fichier) ou un glisser-déposer sur la fenêtre.
// Le choix fait dans le navigateur est mémorisé ; Maj+G le supprime.
GS.gabTex = null;
GS.gabAspect = 1;
const gabFaces = [];
GS.gabFaces = gabFaces;                                  // un sprite par Gabriel (créé dans makeGabriel)
const GAB_BOX = 1.9;                                  // l'image tient dans une boîte de 1,9 × 1,9 (avant mise à l'échelle de Gabriel), quel que soit son format

function fitGabFace(face, headG) {
  headG.visible = !GS.gabTex; face.visible = !!GS.gabTex;
  if (!GS.gabTex) return;
  const k = GAB_BOX / Math.max(GS.gabAspect, 1);
  face.material.map = GS.gabTex; face.material.needsUpdate = true;
  face.scale.set(GS.gabAspect * k, k, 1); face.position.set(0, 2.3, 0);
}
GS.fitGabFace = fitGabFace;
function refreshGabFaces() {
  for (let i = gabFaces.length - 1; i >= 0; i--) {
    const f = gabFaces[i]; if (!f.parent) { gabFaces.splice(i, 1); continue; }
    fitGabFace(f, f.userData.head);
  }
}
function gabNote(on, msg) {
  const row = $('gabrow'); if (row) row.classList.toggle('set', on);
  if (GS.started && msg) showHint(msg, 2400);
}
function setGabrielImage(src, save, msg) {
  const im = new Image();
  im.onload = () => {
    const t = new THREE.Texture(im); t.needsUpdate = true; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (GS.gabTex) GS.gabTex.dispose();
    GS.gabTex = t; GS.gabAspect = im.width / im.height;
    refreshGabFaces(); gabNote(true, msg);
    if (save) host.ctx.save.set('gabriel', src);
  };
  im.src = src;
}
function clearGabrielImage() {
  if (GS.gabTex) GS.gabTex.dispose();
  GS.gabTex = null; refreshGabFaces(); gabNote(false, 'Image de Gabriel Vatal retirée');
  host.ctx.save.set('gabriel', '');
}
GS.clearGabrielImage = clearGabrielImage;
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
GS.pickGabriel = pickGabriel;
{ const row = $('gabrow'); if (row) row.addEventListener('click', pickGabriel); }
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); gabFromFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]); });

// image de départ : le dernier choix fait (sauvegarde du noyau)
{
  const src = host.ctx.save.get('gabriel', '');
  if (src) setGabrielImage(src, false);
}
