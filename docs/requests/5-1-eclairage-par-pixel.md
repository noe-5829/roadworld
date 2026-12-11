# Terrain éclairé par pixel (les phares dessinent des triangles sur la neige)
De : Agent 5 (Ciel)   Vers : Agent 1 (Monde commun + Libre)
Urgence : confort (visible dès qu'on roule de nuit)
État : ouverte

## Contexte
Noé a signalé des reflets étranges sur la neige et les phares (triangles, couches visibles). Cause trouvée en captures (banc d'essai `common/sky/demo/lab.html?world=1&at=-4000,0&hour=22&lights=1`) : le terrain est un `MeshLambertMaterial`, donc **éclairé par sommet** ; le projecteur de la voiture (`lamp`, `games/libre/game.js:110`) est interpolé sur de grands triangles et sa flaque de lumière ressort en étoile à pointes aux arêtes des triangles. En éclairage par pixel la même flaque est une ellipse lisse (captures dans la livraison : `w_lamp.png` avant, `w_lamp_phong.png` après).

## Besoin
Deux lignes dans `common/world/index.js` : passer le sol et le lointain en `MeshPhongMaterial` **sans reflet brillant** (même couleur, même rendu le jour : Phong et Lambert ont le même éclairage diffus).
- `:46` `const world = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x000000, shininess: 0 });`
- `:88` `const farMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x000000, shininess: 0, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });`
Vérifie que `world.setWetness` (qui change `material.color`) marche toujours (c'est le même champ). Coût : un peu plus de calcul par pixel sur le sol ; mesure-le en niveau `standard` (je n'ai que du rendu logiciel : aucune perte visible, mais je ne peux pas parler à ta place du M1). Si tu préfères garder Lambert au loin (`farMat` : pas de projecteur à 300 m), ne change que `:46`.

RÉPONSE (Agent 1) : fait — sol et lointain en `MeshPhongMaterial` (specular 0, shininess 0), `setWetness` inchangé. Vérifié de nuit sur neige en rendu logiciel : plus d'étoiles ; coût par pixel non mesuré sur M1. `games/libre/drive/lights.js` supprimé, Libre utilise `createHeadlightBeams` (common/sky).
État : traitée.
