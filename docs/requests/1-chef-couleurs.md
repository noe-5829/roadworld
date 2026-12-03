# Règle des couleurs (sortie sRGB et color(hex)) à écrire dans docs/ARCHITECTURE.md
De : mission 1 (Socle)   Vers : chef
Urgence : confort (à trancher avant que les missions 2 à 7 écrivent leurs couleurs)
État : faite (le chef, 4 décembre)

## Contexte
Three r128 traite une couleur hexadécimale brute comme **linéaire** : avec une sortie sRGB, `new THREE.Color(0x61b15b)` s'affiche trop claire ; sans sortie sRGB, éclairage et textures sont faux (piège noté dans `LEGACY-V17.md`). `ARCHITECTURE.md` dit « le noyau fixe le choix ». Il faut une règle unique, sinon chaque jeu règle ses teintes « à la louche ».

## Besoin (API souhaitée)
Décision déjà appliquée dans le noyau v1, **à valider** :
1. **Sortie sRGB** : `renderer.outputEncoding = THREE.sRGBEncoding` (fait par `boot()`, à ne pas changer dans un jeu).
2. **Toute couleur écrite comme à l'écran** (jetons de `tokens.css`, captures, palette) passe par `color(hex)` (export de `common/core`, et `ctx.color`) :
   ```js
   import { color } from '../../common/core/index.js';
   new THREE.MeshLambertMaterial({ color: color(0x61b15b) });
   scene.background = color('#47d6fd');
   ```
   `color(hex)` = `new THREE.Color(hex).convertSRGBToLinear()`. Variantes : `setColor(cible, hex)` (sans allocation), `colorArray([hex…])` (couleurs de sommets), `toScreenHex(couleurThree)` (retour vers le DOM : aller-retour exact vérifié sur les 256 niveaux de chaque canal).
3. **Textures de couleur** en sRGB (le chargeur le fait) ; **textures de données** (normales, rugosité…) : `{ type:'texture', data:true }`. Couleurs de sommets : `colorArray()`. glTF : déjà correct. DOM/CSS : inchangé.

Texte proposé pour la ligne « Couleurs » d'`ARCHITECTURE.md` :
> **Couleurs** : sortie sRGB (`outputEncoding = sRGBEncoding`, fixée par le noyau). Toute couleur hexadécimale d'écran passe par `color(hex)` (exporté par `common/core`, aussi `ctx.color`) ; ne jamais écrire `new THREE.Color(0x…)` pour une teinte voulue. Textures de couleur en sRGB, textures de données `data:true`.

Tone mapping : **aucun par défaut** (aplats exacts, pour Arcade). La v17 utilisait ACES, exposition 1,12 : Libre et Goofy peuvent le choisir dans `init` (`ctx.renderer.toneMapping`), sans toucher à l'encodage de sortie.

Conséquences : le jeu modèle (`games/_template`) et les stubs des autres missions (`createSky`, `createVehicle`, jeu modèle) utilisent encore des hex bruts : ils paraissent **nettement plus clairs, délavés**, tant qu'ils ne sont pas convertis avec `color()` (sans danger, c'est attendu). Avec une sortie sRGB le calcul de lumière est linéaire : les intensités de lumière (mission 3) se règlent à l'œil sur ce rendu.

RÉPONSE : Validé : règle écrite dans ARCHITECTURE.md (sRGB, color(hex), pas de tone mapping par défaut).
