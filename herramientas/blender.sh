#!/bin/sh
# Blender en cualquier máquina: usa el instalado o, si no hay, el paquete bpy (misma versión, unos 430 MB la primera vez).
# Uso: sh herramientas/blender.sh -b --factory-startup -P arte/hacer_pieza.py -- casa
if command -v blender >/dev/null 2>&1; then exec blender "$@"; fi
guion=
while [ $# -gt 0 ]; do
  case "$1" in
    -P|--python) guion=$2; shift 2 ;;
    --) shift; break ;;
    *) shift ;;
  esac
done
[ -n "$guion" ] || { echo 'Sin Blender instalado hace falta -P <script>'; exit 1; }
exec uv run --no-project --python 3.13 --with bpy==5.3.1 --with numpy python -c '
import runpy, sys, bpy
bpy.utils.expose_bundled_modules()
sys.argv = [sys.argv[1], "--", *sys.argv[2:]]
runpy.run_path(sys.argv[0], run_name="__main__")' "$guion" "$@"
