// Détection simple du GPU (avant de créer le vrai rendu) pour choisir le palier de départ.
// On crée un canvas jetable, on lit le nom du GPU, puis on libère le contexte tout de suite.

/**
 * Classe un nom de GPU (chaîne « UNMASKED_RENDERER » du navigateur, ex. « ANGLE (Apple, ANGLE Metal Renderer: Apple M1, … ») .
 * Fonction pure (pas de DOM) : facile à relire et à essayer.
 * @param {string} name
 * @returns {{software:boolean, integrated:boolean, tier:'low'|'medium'|'high'}}
 */
export function classifyGpu(name) {
  const r = String(name || '');
  const software = /swiftshader|llvmpipe|software|basic render|softpipe/i.test(r);
  const apple = /apple/i.test(r);
  const intelXe = /iris.*xe|\barc\b/i.test(r);
  // « AMD Radeon(TM) Graphics » sans numéro de modèle = processeur graphique intégré des Ryzen (correct, pas dédié)
  const radeonIntegrated = /radeon(\(tm\))?\s+graphics/i.test(r) && !/\b(rx|pro|vii|xt)\b/i.test(r);
  const weakIntegrated = /intel|uhd|hd graphics|vega|mali|adreno|powervr|videocore/i.test(r) && !intelXe;
  // Ryzen récents : « Radeon 780M Graphics » est intégré, pas dédié
  const radeonM = /radeon\s+(6[16]0|680|740|760|780|880|890)m\b/i.test(r);
  // petites cartes dédiées des PC de bureau : le mot « NVIDIA » ou « Radeon » ne suffit pas à en faire un palier haut
  const tinyDiscrete = /geforce\s+(gt\s?[2-7]\d{2}|210)\b|\bnvs\b|radeon\s+(hd\s?\d{4}|r5\s?\d{3})\b/i.test(r);
  const modestDiscrete = /geforce\s+(gt\s?10[13]0|mx\s?\d{3})\b|quadro\s+(k\d{3,4}|p[46]\d{2})\b/i.test(r);
  const integrated = apple || intelXe || weakIntegrated || radeonIntegrated || radeonM;

  let tier = 'medium';                                   // inconnu : prudence moyenne, la résolution adaptative fait le reste
  if (software) tier = 'low';
  else if (apple) tier = 'high';                         // M1 et suivants : large marge (pixelRatio plafonné à 1,5)
  else if (tinyDiscrete) tier = 'low';
  else if (intelXe || radeonIntegrated || radeonM || modestDiscrete) tier = 'medium';
  else if (weakIntegrated) tier = 'low';
  else if (/nvidia|geforce|rtx|gtx|radeon|amd/i.test(r)) tier = 'high';
  return { software, integrated, tier };
}

/** @returns {{renderer:string, vendor:string, integrated:boolean, software:boolean, tier:'low'|'medium'|'high', webgl:boolean}} */
export function detectGpu() {
  const info = { renderer: '', vendor: '', integrated: false, software: false, tier: 'medium', webgl: false };
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return info;
    info.webgl = true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    info.renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
    info.vendor = String(ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR) || '');
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
  } catch (e) { return info; }
  return { ...info, ...classifyGpu(info.renderer) };
}
