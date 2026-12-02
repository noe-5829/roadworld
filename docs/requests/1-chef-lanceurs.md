# Lanceurs LANCER.command et lancer.bat (racine, propriété du chef)
De : mission 1 (Socle)   Vers : chef
Urgence : confort
État : faite (le chef, 2 décembre)

## Contexte
`ARCHITECTURE.md` place les lanceurs sous « serveur local, outils (mission 1) », mais `OWNERS.md` donne la racine au chef : je ne les ai pas touchés. J'ai amélioré `tools/serve.py` (port suivant si le port est pris, plusieurs requêtes à la fois, types MIME explicites, arrêt propre, `--no-browser`). Deux faiblesses restent dans les lanceurs : sur PC, `python` seul ouvre parfois le Microsoft Store ; sur Mac comme sur PC, si Python manque la fenêtre se ferme sans rien dire.

## Besoin (API souhaitée)
Propositions (non testées sous Windows : je n'ai pas de Windows ici) :
```bash
#!/bin/bash
# Double-clic sur Mac : lance Road World en local (http://localhost:8000/)
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 est introuvable. Installe-le depuis https://www.python.org/downloads/ puis relance."
  read -n 1 -s -r -p "Appuie sur une touche pour fermer."; exit 1
fi
python3 tools/serve.py
```
```bat
@echo off
rem Double-clic sur PC : lance Road World en local (http://localhost:8000/)
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 ( py -3 tools\serve.py & goto fin )
where python >nul 2>nul
if %errorlevel%==0 ( python tools\serve.py & goto fin )
echo Python 3 est introuvable. Installe-le depuis https://www.python.org/downloads/ (coche « Add Python to PATH »).
:fin
pause
```

RÉPONSE :
