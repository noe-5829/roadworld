@echo off
rem Double-clic sur PC : lance Road World en local (http://localhost:8000/)
cd /d "%~dp0"
python tools\serve.py
pause
