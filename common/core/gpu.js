// Détection simple du GPU (avant de créer le vrai rendu) pour choisir le palier de départ.
// On crée un canvas jetable, on lit le nom du GPU, puis on libère le contexte tout de suite.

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

  const r = info.renderer;
  info.software = /swiftshader|llvmpipe|software|basic render|softpipe/i.test(r);
  const apple = /apple/i.test(r);
  const intelXe = /iris.*xe|\barc\b/i.test(r);
  const weakIntegrated = /intel|uhd|hd graphics|vega|mali|adreno|powervr|videocore/i.test(r) && !intelXe;
  info.integrated = apple || intelXe || weakIntegrated;

  if (info.software) info.tier = 'low';
  else if (apple) info.tier = 'high';               // M1 et suivants : large marge (pixelRatio plafonné)
  else if (intelXe) info.tier = 'medium';
  else if (weakIntegrated) info.tier = 'low';
  else if (/nvidia|geforce|rtx|gtx|radeon|amd/i.test(r)) info.tier = 'high';
  else info.tier = 'medium';                        // inconnu : prudence moyenne, la résolution adaptative fait le reste
  return info;
}
