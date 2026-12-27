# Demande (agent 11) : pas d'icône d'onglet pour Libre

`games/libre/index.html` ne déclare aucune icône : le navigateur demande `/favicon.ico`, qui n'existe pas (erreur 404 dans la console).

Ligne à ajouter dans `<head>`, comme dans Arcade :

```html
<link rel="icon" href="../../menu/icon/favicon.svg" type="image/svg+xml">
```
