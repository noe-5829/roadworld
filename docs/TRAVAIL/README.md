# Travail des agents — un fichier par agent
Noé dit seulement : **« Go, lis `docs/TRAVAIL/agent-N.md` »**. L'agent lit ce fichier, puis `AGENTS.md` et le `AGENT.md` de son dossier, et fait ce qui est écrit. Mis à jour par le chef (8 déc., d'après `docs/NOE/RETOURS-NOE-8DEC.md`).

## Règles pour tous
- Reste dans ton dossier (`OWNERS.md`). Pour toucher au dossier d'un autre : demande dans `docs/requests/`.
- **Livre petit et souvent** : un zip dès qu'une étape marche (toutes les 1 à 2 heures de travail), jamais un gros paquet à la fin.
- Dans ton `LIVRAISON.md`, la **première section** s'appelle `## MESSAGE POUR LE CHEF` : ce que tu as fait en 3 lignes, ce qui te bloque, les assets dont tu as besoin (nom exact du pack, lien, licence).
- Teste avec de vraies captures d'écran ; aucune erreur console ; budget M1 (`docs/PERFORMANCE.md`) ; chargement ≤ 10 s.
- Tout ce qui sert à Libre ET Goofy va dans `common/` (partagé), pas copié dans chaque jeu.
- Pas de son. Pas de textes gênants ou longs dans les menus. Aucun « brain rot » nulle part.
- Besoin d'assets (voitures, armes, maisons…) : demande-les au chef, qui les demande à Noé. Licences acceptées : CC0, CC-BY, MIT (usage gratuit autorisé). Écris la source dans `assets/licenses/SOURCES-ET-LICENCES.md`.
- Tu n'as plus de tâche ? Ne t'arrête pas : prends des captures de ton jeu, cherche ce qui est moche ou bugué, corrige dans ton dossier ou fais une demande.

## Décisions de Noé du 8 déc. (valables pour tous)
- Voiture finale de Goofy : plus de « Léviathan » ; nom de voiture : **Bolide X** (provisoire). Disponible après ~5 h de jeu, à acheter, jamais donnée.
- Goofy : armes sur la voiture, toutes achetables et améliorables : mitrailleuse, lance-roquettes, lames et pointes, canon actuel amélioré.
- Libre : la carte (minimap/carte) est supprimée pour l'instant.
- Échap = menu pause avec un onglet **Boutique** (améliorations, réparation, armes pour Goofy) ; plus d'overlays séparés (les deux overlays sont supprimés).
- Icône d'onglet du navigateur : un **R** jaune sur fond bleu, plein (pas pointillé).
- **Assets : style Quaternius** (CC0), pas Kenney (Noé n'aime pas). Les nouveaux packs arrivent dans `assets-a-trier/` ; le chef trie et range dans `assets/models/`. Besoin d'un asset : écris-le dans `MESSAGE POUR LE CHEF`. Pas d'asset qui ne ressemble pas aux autres : un seul style.
- Le personnage à pied a **une seule arme** (un fusil basique) dont les dégâts s'améliorent.
- Idées de Noé : dinosaures animés (Goofy), fermes et animaux de ferme dans un biome plaine, village médiéval, train et transports en commun de Quaternius.

## Règles ajoutées le 9 déc. (Noé)
- **Gore de Goofy** (agents 7 et 2) : violent, réaliste, « un peu horrible ». Pas de censure douce ; reste dans Goofy uniquement.
- **Légèreté** (agents 6, 9, 7, 1) : on **optimise, on ne retire pas** de graphismes, d'effets ni d'animaux. Pas de chargement de tous les animaux d'un coup : chargement paresseux, instanciation, niveaux de détail (LOD).

## Passation (9 déc.)
Noé veut changer de discussion (mémoire du chef saturée) : un gros zip de passation est préparé (`docs/PASSATION.md` + docs). Les agents inutiles sont remplacés par de nouveaux ; équipe « en perpétuel mouvement ».
Gravité des sauts : décision en attente (24 actuel / 14 plus de sauts).

## Décisions du 9 déc. au soir (chef, Noé a délégué) — détail dans `docs/CONSIGNES-VAGUE-D.md`
- **Zips supprimés automatiquement après 72 h** par Noé Project Manager : zip complet et autonome, rien qui dépende d'un ancien zip.
- **Gravité** : Libre 24 → 16 ; Arcade 30 et Goofy 32 inchangés. Agent 8 applique `loi-de-vol-physics.patch`.
- **Étoiles de police** : gardées, vraies étoiles à 5 branches (pleines / contour vide), composant commun `common/ui` (agent 6).
- Ordre de priorité : bugs bloquants → nettoyage Goofy → contenu Goofy → Libre → Arcade → chargement → plus tard.
