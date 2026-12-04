// Reprise de la progression de la v17 (clé « route-infinie-v17 » du navigateur) vers la sauvegarde du noyau (« roadworld.goofy »).
// EXCEPTION ASSUMÉE à la règle « pas de localStorage dans un jeu » : c'est le seul endroit, et il ne fait que LIRE, une seule fois, pour ne pas
// perdre l'argent, les achats, les compteurs et les œufs de Pâques de Noé. Demande au chef : docs/requests/6-chef-import-sauvegarde-v17.md
// (si le noyau offre un jour `createSave(…, { legacyKeys })`, ce fichier disparaît).
export function importV17(ctx) {
  if (ctx.save.has('progress')) return false;                // déjà migré (ou partie neuve déjà commencée)
  let moved = false;
  try {
    const raw = localStorage.getItem('route-infinie-v17');
    if (raw) { const j = JSON.parse(raw); if (j && typeof j === 'object') { ctx.save.set('progress', j); moved = true; } }
    const gab = localStorage.getItem('gabriel-img');          // image choisie pour la tête de Gabriel
    if (gab && !ctx.save.has('gabriel')) { ctx.save.set('gabriel', gab); moved = true; }
  } catch (e) { /* stockage bloqué : on repart d'une partie neuve */ }
  if (moved) ctx.save.flush();
  return moved;
}
