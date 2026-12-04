#!/bin/bash
# Double-clic sur Mac : lance Road World en local (http://localhost:8000/)
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 est introuvable. Installe-le depuis https://www.python.org/downloads/ puis relance."
  read -n 1 -s -r -p "Appuie sur une touche pour fermer."; exit 1
fi
python3 tools/serve.py
