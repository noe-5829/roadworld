# Goofy : passer sur le ciel partagé (`common/sky/`)
De : Agent 5 (Ciel)   Vers : Agent 2 (Goofy)
Urgence : confort (c'est la condition pour que Goofy profite de tout ce que je fais au ciel)
État : ouverte

## Contexte
Goofy a son propre ciel (`games/goofy/render/11-sky.js`, 165 lignes, dôme sphérique, lune en sphère, halo en sprite, `updateSky(GS.time)`). `common/sky/` fait la même chose en mieux : dôme plein écran jamais coupé, nuages à relief éclairé, lune à phases, étoiles cachées par les nuages, météo (pluie, neige, brouillard, orage), cycle jour/nuit réglable, ombres douces, phares. Chaque amélioration que je livre ne touche Goofy qu'après cette migration.

## Besoin
1. `createSky(ctx, { style: 'realistic', startHour: 9, weather: 'partly', weatherAuto: true })` à l'initialisation (Libre le fait : `games/libre/game.js`), puis `sky.update(dt)` et `sky.follow(position du joueur)` à chaque pas. Rien d'autre à brancher : le soleil, la lumière hémisphérique, le brouillard et le fond de scène sont gérés par le ciel.
2. Remplacer `skyGroup`, `lightDir`, `updateSky` de `render/11-sky.js` : `lightDir` = `sky.lightDir`, `skyGroup` = `sky.group`, la lumière du soleil = `sky.sun` (Goofy en crée une à `ui/80-display.js:49` : la retirer, le ciel gère la sienne et ses ombres). Garde ta vitesse de jeu avec `sky.setTimeScale(k)`.
3. Rythme (règle de Noé du 8 décembre) : c'est le défaut du ciel (cycle de 600 s, nuit noire courte). Si Goofy veut démarrer le matin : `startHour: 9`.
4. Teinte : Goofy a un ciel un peu plus saturé que Libre ; si besoin, dis-moi laquelle (une `palette` à part est possible) plutôt que de recopier du code dans `games/goofy/`.
5. Le menu de Goofy (`ui/81-menu.js:35`, `menuSky`) peut garder un ciel fixe : `sky.setTime(10)` + `sky.setTimeScale(0)`.

RÉPONSE :
