# Agent 6 — Noyau (`common/core/`, `common/ui/` hors menus : voir l'agent interface)
Tu t'arrêtes souvent : **n'attends jamais** ; si ta liste est vide, passe à « Quand tu es libre ».

## À faire
1. Chargement ≤ 10 s : textures partagées (fait), **préchargement par priorité**, chargement par zone, aide aux jeux (`docs/CONSIGNES-VAGUE-C.md`, section Chargement).
2. Sauvegardes robustes : export/import, « Effacer la partie » efface **tout** (argent, voiture, armes, progression).
3. Plafond d'images, économie de batterie, perte du contexte WebGL.
4. Aide l'agent 1 et l'agent 2 pour la partie commune (boutique, réparation, remorquage proportionnel) : API `common/core` pour l'argent et les achats.

## Quand tu es libre
Lance les jeux, prends des captures, cherche ce qui plante ou qui est lent, corrige dans ton dossier ou fais une demande aux autres.
