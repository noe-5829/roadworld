# Outils du chef de projet

Dossier du chef (Claude) : personne d'autre n'y écrit. Mode d'emploi complet : `docs/GUIDE-CHEF.md`.

| Outil | Rôle |
|---|---|
| `verifier.py` | Fabrique les fichiers générés et lance tous les contrôles (`--controle`, `--navigateur`). |
| `fusionner_zip.py` | Fusionne à trois voies le zip d'un agent, sans rien en exécuter. |
| `publier.sh` | Vérifie, crée la branche et la pull request, fusionne dans `main`. |
| `build_root.py` | Fabrique `index.html` (menu à la racine) et `precache.json` (hors connexion). |
| `build_portable.mjs`, `portable-shim.js` | Fabriquent `portable/`, la version qui s'ouvre par double-clic. |
| `compress_glb.mjs` | Compression sans perte des `.glb` (meshopt). N'écrit que dans `/tmp/glb-meshopt` sauf avec `--apply` ; voir `docs/PERFORMANCE.md`. |
| `fbx2glb.mjs`, `gltf2glb.py`, `obj2glb.py` | Conversion des modèles reçus en `.glb`. |
| `assemble_missions.py` | Ancien assemblage de missions (historique). |
| `project.json` | Fiche du projet pour le gestionnaire de projets de Noé. |
