#!/bin/sh
# Uso: sh arte/ver.sh <ficha> [--hornear]
cd "$(dirname "$0")" && sh ../herramientas/blender.sh -b --factory-startup -P hacer_ficha.py -- "$@" 2>&1 | grep -E "^\[|Error|error:|File \"|Traceback|^    " | tail -20
