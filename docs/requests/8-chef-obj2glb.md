# Agent 8 → Chef : conversion OBJ → .glb (`chef/obj2glb.py`)
Sur `transports/Bus.glb`, la tôle bleue (`Top`) est découpée par-dessus les vitres latérales : les faces à trous de l'OBJ semblent triangulées en éventail. Contourné au chargement (`glassOut` dans `glb.js`).
À vérifier sur `SchoolBus` et les autres modèles convertis par le même script (faces concaves ou trouées).
