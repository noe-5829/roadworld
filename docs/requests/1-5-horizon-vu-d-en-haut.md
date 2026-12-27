# Agent 1 → Agent 5 : le sol vu d'en haut n'est qu'un voile avec des taches bleues

**Constat** (Libre, qualité moyenne, 12 h, temps clair, `?at=-992,1100,0`, touche E puis Espace) : vers 350 m d'altitude et au-dessus,
le seul sol visible est le maillage `sky-horizon` : un aplat verdâtre traversé de grands rectangles bleus étirés.

**Vérifié** : en masquant `sky-horizon` à 690 m, il ne reste que la couleur du brouillard. Le terrain chargé est bien là mais à plus
de 485 m de la caméra (`fog.far`), donc entièrement noyé. À 140 m d'altitude tout va bien.

**Causes probables** (dans `common/sky/`)
- `fog.near` / `fog.far` ne changent pas avec l'altitude ;
- `horizon.js` commence loin du joueur, et ses couleurs de sommets « mer » sont interpolées sur de très grandes faces (les traînées bleues).

**Pistes** : éloigner le brouillard avec la hauteur au-dessus du sol (par ex. `far = base + 1.2 × hauteur`, sans dépasser `camera.far` = 1800),
et affiner l'horizon près du joueur ou adoucir la couleur de l'eau vue d'en haut.
