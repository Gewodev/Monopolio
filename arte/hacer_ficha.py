"""blender -b --factory-startup -P arte/hacer_ficha.py -- <nombre> [--hornear]"""
import importlib
import os
import sys
import time

sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fichas')]
import bpy
import escultor as E
import estudio as S

args = sys.argv[sys.argv.index('--') + 1:]
nombre = args[0]
os.makedirs(S.SALIDA, exist_ok=True)
t0 = time.time()
S.limpiar()
mod = importlib.import_module(nombre)
piezas = mod.hacer()                      # [(objeto, triángulos de destino)]
# Los ojos no se hornean: conservan su malla y su color por vértice, y así quedan nítidos de cerca.
ojos = next((x[0] for x in piezas if x[0].name.startswith('Ojos')), None)
if ojos:
    piezas = [x for x in piezas if x[0] is not ojos]
    S.asignar(ojos, S.material_ojos())
base = E.peana(**getattr(mod, 'SUELO', {}))
S.vestir_peana(base, getattr(mod, 'AVATAR', '#c2303f'))
for o, *_ in piezas:
    if not o.data.materials:
        S.asignar(o, S.material_alta())
print(f'[{nombre}] esculpida en {time.time() - t0:.0f}s, {sum(S.triangulos(o) for o, *_ in piezas)} triángulos')

if '--hornear' not in args:
    for x in piezas:
        if len(x) > 2:
            bpy.data.objects.remove(x[2])
    if '--cara' in args:
        S.revisar(nombre + '-cara', muestras=48, **mod.ROSTRO)
    else:
        S.revisar(nombre, **getattr(mod, 'CAMARA', {}))
else:
    suelo = base.pop('suelo')
    baja = S.hornear(nombre, [x[0] for x in piezas] + [suelo], [x[1] for x in piezas] + [900], tam=getattr(mod, 'TEXTURA', 1024), extrusion=getattr(mod, 'EXTRUSION', .012),
                     propias={i: x[2] for i, x in enumerate(piezas) if len(x) > 2})
    ligera = E.unir('Peana', [S.aligerar(o, m) for o, m in ((base['madera'], 1300), (base['laton'], 1700), (base['aro'], 900))])
    for o in base.values():
        bpy.data.objects.remove(o)
    ruta = os.path.join(S.MODELOS, f'{nombre}.glb')
    todo = [o for o in (baja, ligera, ojos) if o]
    tam = S.exportar(ruta, todo)
    print(f'[{nombre}] {sum(map(S.triangulos, todo))} triángulos, {tam // 1024} KB')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(S.RAIZ, 'fichas', f'{nombre}.blend'), compress=True)
    S.revisar(nombre, **getattr(mod, 'CAMARA', {}))
    S.retratar(nombre, getattr(mod, 'RETRATO', {}))
    # Versión para el tablero: ahí mide unos 100 píxeles y puede haber ocho a la vez.
    S.aligerar_en_sitio(baja, getattr(mod, 'MESA', 7000))
    S.aligerar_en_sitio(ligera, 1100)
    if ojos:
        S.aligerar_en_sitio(ojos, 700)
    for im in bpy.data.images:
        if im.name.startswith(nombre + '_'):
            im.scale(512, 512)
            im.pack()
    tam = S.exportar(os.path.join(S.MODELOS, f'{nombre}-mesa.glb'), todo, 80)
    print(f'[{nombre}] mesa: {sum(map(S.triangulos, todo))} triángulos, {tam // 1024} KB')
print(f'[{nombre}] listo en {time.time() - t0:.0f}s')
