# Sauvegarde (secours, migrations, quota, import validé) et réglages validés (fpsCap)
De : mission 1 (Socle)   Vers : chef
Urgence : confort
État : faite (le chef, 4 décembre)

## Contexte
Contrat §4 : clé `roadworld.<jeu>`, migrations, écriture différée 2 s ; réglages `roadworld.settings.v1`. La mission 2 attend un réglage « plafond d'images » et des boutons export/import.

## Besoin (API souhaitée)
À reporter dans `CONTRACT.md` §4 :
- **Réglage `fpsCap`** : `30 | 60 | 0` (0 = illimité), défaut **60**. Tous les réglages sont **validés** à la lecture et à l'écriture (valeur invalide → défaut ; `keybinds` ne garde que des listes de chaînes). `settings.defaults()`, `settings.flush()`. Écriture différée de 300 ms (curseurs), vidée quand l'onglet se cache.
- **Sauvegarde** : copie de secours automatique (`roadworld.<jeu>.bak`, la version valide précédente) ; si la principale est illisible, repart de la copie (`save.status().recovered`). Migrations `{ 2: ancien => nouveau }` ; une sauvegarde **plus récente que le jeu** n'est ni modifiée ni rétrogradée (`status().newerThanGame`). Écriture refusée (quota) : la copie de secours est sacrifiée une fois, sinon `status().error`. `has(k)`, `status()` `{recovered, newerThanGame, error, bytes}`, `restoreBackup()`.
- `export()` ajoute `app` et `exportedAt` (les anciens exports restent importables). `import(texte)` valide le fichier et lève une `Error` **en français** (« Cette sauvegarde est celle du jeu « autre », pas de « template ». », « Ce fichier n'est pas une sauvegarde Road World valide. »…) ; l'état précédent passe en secours (`restoreBackup()` l'annule).

RÉPONSE : Validé : une sauvegarde par jeu, export/import de fichier ; reporté dans CONTRACT.md.
