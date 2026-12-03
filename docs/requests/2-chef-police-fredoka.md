# Police Fredoka pour le texte long
De : mission 2 (Menus et identité)   Vers : le chef (ou toute personne ayant du réseau)
Urgence : confort
État : faite (le chef, 4 décembre)
## Contexte
`docs/DESIGN.md` demande *Fredoka* (OFL) pour le texte long. L'atelier de la mission 2 n'avait pas de réseau : Fredoka n'a pas pu être téléchargée. En attendant, le texte long (réglages, aide, descriptions) utilise **Pixelify Sans Medium** (OFL, déjà dans `assets/fonts/`) : elle reste dans l'esprit pixel des captures et se lit bien. `--rw-font-text` mentionne déjà `'Fredoka'` en deuxième choix.
## Besoin
1. Télécharger Fredoka (variable ou Medium) en WOFF2 depuis Google Fonts (https://fonts.google.com/specimen/Fredoka) avec son fichier de licence : `assets/fonts/Fredoka.woff2` et `assets/fonts/Fredoka-OFL.txt`.
2. Dans `common/ui/fonts.css`, remplacer la source de `'RW Text'` par `url('../../assets/fonts/Fredoka.woff2') format('woff2')` ; ajouter la ligne dans `assets/licenses/SOURCES-ET-LICENCES.md`.
3. Décision de style à prendre avec Noé : Fredoka (arrondie, plus douce) ou Pixelify Sans (tout en pixels, plus proche de la référence). Mon avis : garder Pixelify Sans tant que Noé ne dit pas le contraire.
RÉPONSE : Décision du chef : on garde Pixelify Sans (Noé aime l'interface actuelle). Fredoka écartée.
