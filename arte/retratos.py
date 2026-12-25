"""Repite los retratos desde los .blend ya horneados. blender -b --factory-startup -P arte/retratos.py -- [fichas]"""
import importlib
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, 'fichas')]
import bpy
import estudio as S

for nombre in sys.argv[sys.argv.index('--') + 1:]:
    S.limpiar()
    ajustes = getattr(importlib.import_module(nombre), 'RETRATO', {})
    bpy.ops.wm.open_mainfile(filepath=os.path.join(AQUI, 'fichas', f'{nombre}.blend'))
    s = bpy.context.scene
    gpu = S.tarjeta()
    s.cycles.device = 'GPU' if gpu else 'CPU'
    s.cycles.use_denoising, s.cycles.denoiser = True, 'OPTIX' if gpu else 'OPENIMAGEDENOISE'
    if not bpy.data.objects.get('Piso'):
        S.montar_luces()
    S.retratar(nombre, ajustes)
    print(f'[{nombre}] retratos listos')
