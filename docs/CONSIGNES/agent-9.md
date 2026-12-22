# Consignes agent 9

**Rôle :** rendu et performance (`common/render/`, `docs/PERFORMANCE.md`).

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Historique : `docs/TRAVAIL/agent-9.md`. Liste du 22 déc. au soir (lot 81) : **elle remplace les précédentes**.

Fusionné (lot 81) : ombres de Libre (≈ 190 k → 130 k triangles, très bon) et ton allègement v1 de Chaos Road. Le décodeur meshopt était déjà dans `main`. **Le reste de l'allègement de Chaos Road est à l'agent 14** : ne continue pas. Noé lancera la mesure depuis la page `admin/`.

## Tes tâches, dans l'ordre (la première non faite)
1. **Profil automatique** des trois jeux branché sur le smoke, pour voir les régressions de triangles (ta proposition 1).
2. **Compression des `.glb`** : l'essai du chef a fait disparaître le sol de Libre (`KHR_texture_transform` non géré par le GLTFLoader r128). Compresse sans toucher aux UV et prouve-le par captures (Libre et gros véhicules) avant `--apply`.
3. **Chargement ≤ 10 s** et préchargement des modèles autour du joueur contre le pop-in.

Liste finie : écris-le dans ton message et propose trois grosses tâches. Zip : `agent-9_(description)_AAAA-MM-JJ_HHhMM.zip`.
