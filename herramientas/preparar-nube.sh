#!/bin/sh
# Deja lista una máquina Linux recién creada para trabajar en PERUPOLY. Se puede repetir sin problema.
# Con --arte también descarga Blender (bpy) y lo necesario para fotos y mapa.
set -e
cd "$(dirname "$0")/.."
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || { echo 'Hace falta Node 22 o superior'; exit 1; }
command -v pnpm >/dev/null 2>&1 || npm install -g pnpm@12.31.0
pnpm install --frozen-lockfile
if [ "$1" = --arte ]; then
  command -v uv >/dev/null 2>&1 || pip install uv
  uv run --no-project --python 3.13 --with bpy==5.3.1 --with numpy --with pillow python -c 'import bpy; print("Blender", bpy.app.version_string)'
fi
echo 'Listo: pnpm test, pnpm typecheck, pnpm build, pnpm start'
