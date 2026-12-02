@echo off
rem Double-clic sur PC : lance Road World en local (http://localhost:8000/)
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 ( py -3 tools\serve.py & goto fin )
where python >nul 2>nul
if %errorlevel%==0 ( python tools\serve.py & goto fin )
echo Python 3 est introuvable. Installe-le depuis https://www.python.org/downloads/ (coche "Add Python to PATH").
:fin
pause
