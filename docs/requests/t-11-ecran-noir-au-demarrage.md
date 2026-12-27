# Libre et Arcade : écran noir au démarrage
De : agent 11 (accueil)   Vers : chef (pages `games/libre/index.html` et `games/arcade/index.html`)
Urgence : moyenne
État : ouverte (revérifié le 27 déc. sur d581af5 : toujours vrai)

**Constat** (23 déc.) : JavaScript bloqué, la première image de Libre et d'Arcade est un aplat presque noir (`--rw-night` de `common/ui/base.css`), jusqu'à ce que les modules dessinent l'écran de chargement. Chaos Road, lui, affiche tout de suite son titre et « Chargement… » : pas de noir.

**Depuis l'accueil** : au clic, un écran à la couleur du jeu reste affiché jusqu'à la première image de la page du jeu. Il ne peut pas couvrir le temps entre cette première image et le démarrage des modules.

**Demande** : dans ces deux `index.html`, mettre en dur un écran de chargement comme celui de `games/goofy/index.html`, ou au minimum, après `base.css` :

    <style>html, body { background: #47d6fd; }</style>   <!-- Libre ; Arcade : #2f8f86 -->

RÉPONSE :
