// Chargeur de Goofy (phase A du portage, voir AGENT.md).
// Les systèmes de la v17 sont rangés par dossier, mais partagent encore UNE portée (comme dans l'ancien build) :
// on lit les fichiers dans l'ordre du manifeste, on les assemble et on les exécute d'un bloc. Aucun CDN, aucun outil de fabrication.
import { SCRIPTS } from './manifest.js';

const base = new URL('./', import.meta.url);
const fail = (e) => {
  console.error('[goofy]', e);
  const b = document.getElementById('play'), h = document.getElementById('playhint');
  if (b) { b.textContent = 'Erreur'; b.disabled = true; }
  if (h) h.textContent = String(e && e.message || e);
};

try {
  const parts = await Promise.all(SCRIPTS.map((f) => fetch(new URL(f, base)).then((r) => {
    if (!r.ok) throw new Error(f + ' : ' + r.status);
    return r.text();
  })));
  // image de Gabriel : l'ancien build pouvait l'intégrer ; ici on la prend seulement par la touche G (ou glisser-déposer)
  const code = '"use strict";\nconst __GABRIEL__ = null;\n' + parts.map((t, i) => `// ---------- ${SCRIPTS[i]} ----------\n${t}`).join('\n') + '\n//# sourceURL=goofy-bundle.js';
  new Function('THREE', code)(window.THREE);
} catch (e) { fail(e); }
