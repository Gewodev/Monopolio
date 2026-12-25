"""blender -b --factory-startup -P arte/hacer_pieza.py -- <casa|hotel|plaza|comisaria|mirador|control> [--hornear]"""
import os
import sys
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, 'fichas'), os.path.join(AQUI, 'piezas')]
import bpy
import escultor as E
import estudio as S
import construcciones
import esquinas

args = sys.argv[sys.argv.index('--') + 1:]
nombre = args[0]
os.makedirs(S.SALIDA, exist_ok=True)
t0 = time.time()
S.limpiar()
piezas, escala = getattr(construcciones if nombre in ('casa', 'hotel') else esquinas, nombre)()
for o, *_ in piezas:
    S.asignar(o, S.material_alta())
ligeras = {i: x[3] for i, x in enumerate(piezas) if len(x) > 3}
print(f'[{nombre}] {sum(S.triangulos(o) for o, *_ in piezas)} triángulos en {time.time() - t0:.0f}s')
vista = dict(mira=(0, 0, .46), dist=4.2, giros=(30, 160)) if nombre == 'hotel' else dict(mira=(0, 0, .30), dist=3.2, giros=(28, 150))
if '--hornear' in args:
    baja = S.hornear(nombre, [x[0] for x in piezas], [x[1] for x in piezas], tam=1024, extrusion=.016 if ligeras else .012, materiales=[x[2] for x in piezas], propias=ligeras)
    baja.name = nombre.capitalize()
    g = bpy.data.materials.get('Grupo')
    if g:   # Color de muestra: el juego lo cambia
        b = next(n for n in g.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        print(f'[{nombre}] material Grupo listo para teñir', b.inputs['Base Color'].is_linked)
    baja.scale = (escala,) * 3
    baja.select_set(True)
    bpy.context.view_layer.objects.active = baja
    archivo = nombre if nombre in ('casa', 'hotel') else f'esquina-{nombre}'
    ruta = os.path.join(AQUI, '..', 'web', 'public', 'piezas', f'{archivo}.glb')
    tam = S.exportar(ruta, [baja])
    d = [round(v, 3) for v in baja.dimensions]
    print(f'[{nombre}] {S.triangulos(baja)} triángulos, {tam // 1024} KB, medidas {d}')
    baja.scale = (1, 1, 1)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'piezas', f'{nombre}.blend'), compress=True)
else:
    for o in ligeras.values():
        bpy.data.objects.remove(o)
S.revisar(nombre, **vista)
print(f'[{nombre}] listo en {time.time() - t0:.0f}s')
