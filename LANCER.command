#!/bin/bash
# Double-clic sur Mac : lance Road World en local (http://localhost:8000/)
cd "$(dirname "$0")" && python3 tools/serve.py
