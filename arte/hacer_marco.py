"""Marco tallado del tablero y puertas del retablo. blender -b --factory-startup -P arte/hacer_marco.py

Un lado de moldura (se repite cuatro veces) y una puerta (se refleja). Medidas en unidades del tablero:
hueco interior de 11.3 x 11.3 y puertas de 3.6 x 11.3 a cada costado.
"""
import math
import os
import sys
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, 'fichas')]
import bpy
import numpy as np
import escultor as E
import estudio as S
from cajon import ramo, veta
from escultor import V, F, color, fbm, ruido, rejilla, suave

t0 = time.time()
S.limpiar()
HUECO, ANCHO, ALTO = 5.65, .92, .34            # Medio hueco, ancho de moldura y altura
ROJO, AMAR, HUESO, AZUL, VERDE, ORO = '#a81f2c', '#f0ae1f', '#fbeed2', '#23478f', '#1f6b43', '#d9a441'
PI = np.pi


def moldura(m, n, detalle):
    """Rejilla de un lado: `v` cruza la moldura desde el hueco hacia afuera, `u` la recorre."""
    v, u = np.meshgrid(np.linspace(0, 1, m), np.linspace(-1, 1, n), indexing='ij')
    pf = np.array([(0, -.10), (0, .10), (.03, .15), (.07, .16), (.10, .12), (.16, .12), (.20, .20), (.34, .27), (.52, .30), (.68, .27), (.80, .20), (.83, .13), (.89, .13), (.93, .19),
                   (.98, .17), (1, .10), (1, -.12)])
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pf, axis=0).T))])
    d /= d[-1]
    a, z = np.interp(v, d, pf[:, 0]), np.interp(v, d, pf[:, 1])
    fuera = a * ANCHO
    x = u * (HUECO + fuera)
    y = -(HUECO + fuera)
    if detalle:
        z = z + relieve(x, a)
    return np.stack([x, y, z], -1), a, x


def capullo(x, paso):
    return (x / paso + .5) % 1 - .5


def relieve(x, a):
    """Tallas: cuentas en el canto interior, roleo de hojas y flores al centro, cordón afuera."""
    h = np.zeros_like(x)
    c = capullo(x, .105) * .105
    h += .045 * np.sqrt(np.clip(1 - (c / .048) ** 2 - ((a - .13) / .034) ** 2, 0, 1))                         # Cuentas
    h += .030 * np.abs(np.sin((x / .16 + (a - .86) * 9) * PI)) * suave(.05, .025, np.abs(a - .86))             # Cordón
    f = capullo(x, 1.13) * 1.13
    r, an = np.hypot(f, (a - .51) * ANCHO), np.arctan2((a - .51) * ANCHO, f)
    borde = .185 * (.74 + .26 * np.abs(np.cos(an * 4)) ** .7)
    h += .075 * suave(1.02, .80, r / borde) * (.62 + .38 * np.abs(np.cos(an * 4)) ** .5) - .03 * suave(.10, .06, r) + .055 * suave(.062, .030, r)
    g = capullo(x + .565, 1.13) * 1.13
    t = np.clip(np.abs(g) / .36, 0, 1)
    eje = (a - .51) * ANCHO - .10 * np.sin(t * PI) * np.sign(g)
    hoja = np.abs(eje) - .075 * np.sin(np.clip(t * 1.02, 0, 1) * PI) ** .8
    h += .050 * suave(.012, -.030, hoja) * (np.abs(g) < .37) - .022 * suave(.010, .0, np.abs(eje)) * (np.abs(g) < .34)
    return h


def pintar_moldura(P, a, x):
    p = P.reshape(-1, 3)
    a, x = a.ravel(), x.ravel()
    col = veta(p * V(.16, .5, .5), '#5a2a15', '#2a1109', (1.6, 9, 9))
    pon = lambda m, t, k=1.0: col.__setitem__(m, color(t) * k)
    pon((a > .185) & (a < .825), ROJO, .92)
    c = capullo(x, .105) * .105
    oro = ((c / .050) ** 2 + ((a - .13) / .036) ** 2 < 1) | (np.abs(a - .86) < .036) | (np.abs(a - .045) < .022) | (np.abs(a - .955) < .022)
    pon((np.abs(a - .215) < .014) | (np.abs(a - .795) < .014), HUESO)
    z = (a - .51) * ANCHO
    q = col.copy()
    flores, hojas = [], []
    for k in range(-6, 7):
        cx = k * 1.13
        flores.append((cx, 0, .185, (AMAR, HUESO, '#e8872a')[k % 3]))
        for s in (-1, 1):
            hojas += [(cx + s * .205, 0, .36, .078, 0.30 * s if s > 0 else PI - .30), (cx + s * .16, 0, .27, .050, -.62 if s > 0 else PI + .62)]
        flores += [(cx + .565, .155, .060, '#e0559a'), (cx + .565, -.155, .060, '#e0559a'), (cx + .565, 0, .072, '#5f8fe0')]
    ramo(q, x, z, flores, hojas)
    dentro = (a > .235) & (a < .775)
    col[dentro] = q[dentro]
    gasto = suave(.30, .62, fbm(p, 1.6, 4)) * .35
    col = col * (1 - gasto[:, None]) + color('#3a1a0e') * gasto[:, None]
    col = col * (.86 + .20 * ruido(p, 5))[:, None]
    rug = np.full(len(p), .42, F)
    col[oro] = color(ORO) * (.80 + .3 * fbm(p[oro], 3, 3))[:, None]
    rug[oro] = .30
    return col, rug, oro.astype(F)


P, a, x = moldura(190, 3000, True)
alta = rejilla('LadoAlto', P, ROJO, .5, False)
col, rug, met = pintar_moldura(P, a, x)
E.tenir(alta, col, rug)
E.metal(alta).data.attributes['Met'].data.foreach_set('value', met)
E.orientar(alta, lambda p: V(0, 0, 1))

# Malla ligera con UV propio: el lado se parte en 4 tramos apilados, con densidad parecida a lo largo y a lo ancho.
TRAMOS = 4
Pb, ab, _ = moldura(15, 8 * TRAMOS + 1, False)
baja = rejilla('Lado', Pb, ROJO, .5, False)
E.orientar(baja, lambda p: V(0, 0, 1))


def uv_tramos(ob, m, n, tramos):
    uv = ob.data.uv_layers.new(name='UVMap')
    por = (n - 1) // tramos
    dat = np.empty(len(ob.data.loops) * 2, F)
    vi = np.empty(len(ob.data.loops), np.int32)
    ob.data.loops.foreach_get('vertex_index', vi)
    caras = np.repeat(np.arange(len(ob.data.polygons)), 4)
    fi, co = vi // n, vi % n
    col_cara = caras % (n - 1)
    k = col_cara // por
    dat[0::2] = .004 + .992 * (co - k * por) / por
    dat[1::2] = (k + .03 + .94 * fi / (m - 1)) / tramos
    uv.data.foreach_set('uv', dat)


uv_tramos(baja, 15, 8 * TRAMOS + 1, TRAMOS)


def hornear_plano(nombre, alta, baja, ancho, alto, extrusion):
    """Horneado con UV ya puesto: color, normal y ORM."""
    s = bpy.context.scene
    S.asignar(alta, S.material_alta())
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    S.asignar(baja, m)
    nt = m.node_tree
    nodo = nt.nodes.new('ShaderNodeTexImage')
    nt.nodes.active = nodo
    b = s.render.bake
    b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance, b.margin = True, extrusion, extrusion * 2.4, 8
    bpy.ops.object.select_all(action='DESELECT')
    alta.select_set(True)
    baja.select_set(True)
    bpy.context.view_layer.objects.active = baja
    am = S.material_alta().node_tree
    bsdf = next(n for n in am.nodes if n.type == 'BSDF_PRINCIPLED')
    sal = next(n for n in am.nodes if n.type == 'OUTPUT_MATERIAL')
    at = {n.attribute_name: n for n in am.nodes if n.type == 'ATTRIBUTE'}
    emi = next((n for n in am.nodes if n.type == 'EMISSION'), None) or am.nodes.new('ShaderNodeEmission')

    def hacer(clave, tipo, muestras, dato):
        im = bpy.data.images.new(f'{nombre}_{clave}', ancho, alto, alpha=False)
        if dato:
            im.colorspace_settings.name = 'Non-Color'
        nodo.image = im
        s.cycles.samples = muestras
        bpy.ops.object.bake(type=tipo)
        a = np.empty(ancho * alto * 4, F)
        im.pixels.foreach_get(a)
        return im, a.reshape(-1, 4)
    s.world.light_settings.distance = .5
    normal, _ = hacer('normal', 'NORMAL', 4, True)
    _, A = hacer('ao', 'AO', 32, True)
    am.links.new(emi.outputs[0], sal.inputs[0])
    am.links.new(at['Col'].outputs['Color'], emi.inputs[0])
    c, C = hacer('color', 'EMIT', 2, False)
    am.links.new(at['Col'].outputs['Alpha'], emi.inputs[0])
    _, R = hacer('rug', 'EMIT', 2, True)
    am.links.new(at['Met'].outputs['Fac'], emi.inputs[0])
    _, M = hacer('met', 'EMIT', 2, True)
    am.links.new(bsdf.outputs[0], sal.inputs[0])
    C[:, :3] *= (.5 + .5 * np.clip(A[:, :1] * 1.1, 0, 1))
    c.pixels.foreach_set(C.ravel())
    orm = bpy.data.images.new(f'{nombre}_orm', ancho, alto, alpha=False)
    orm.colorspace_settings.name = 'Non-Color'
    O = np.ones_like(A)
    O[:, 0], O[:, 1], O[:, 2] = A[:, 0], R[:, 0], M[:, 0]
    orm.pixels.foreach_set(O.ravel())
    for i in (normal, c, orm):
        i.pack()
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    nodo.image = c
    nt.links.new(nodo.outputs['Color'], p.inputs['Base Color'])
    no, sep = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeSeparateColor')
    no.image = orm
    nt.links.new(no.outputs['Color'], sep.inputs[0])
    nt.links.new(sep.outputs['Green'], p.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], p.inputs['Metallic'])
    nn, nm = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeNormalMap')
    nn.image = normal
    nt.links.new(nn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    bpy.data.objects.remove(alta)


hornear_plano('Moldura', alta, baja, 2048, 2048, .11)
lados = [baja]
for i in (1, 2, 3):
    c = baja.copy()                      # Comparten malla: pesan una sola vez en el archivo
    c.rotation_euler = (0, 0, i * PI / 2)
    c.name = f'Lado{i + 1}'
    bpy.context.scene.collection.objects.link(c)
    lados.append(c)

# ── Puerta: tablero azul noche con arco, jarrón de flores y sol, enmarcado en dorado
PW, PH = 3.6, 11.3
gx, gy = np.meshgrid(np.linspace(0, PW, 520), np.linspace(-PH / 2, PH / 2, 1560))
u, w = gx.ravel() - PW / 2, gy.ravel()
m = np.maximum(np.abs(u) / (PW / 2), (np.abs(w) - (PH / 2 - PW / 2)) / (PW / 2))
p0 = np.stack([gx.ravel(), w, 0 * w], 1).astype(F)
col = veta(p0, '#4a2112', '#230e07', (5, .5, 1))
campo = m < .80
arco_r = np.hypot(u, np.maximum(w - 3.55, 0))
nicho = (arco_r < 1.28) & (w > -4.55)
col[campo] = color('#a81f2c')
col[(m < .84) & (m > .80)] = color(HUESO)
fondo = color('#16305f') * (1 - .35 * suave(-4.5, 4.8, w))[:, None] + color('#2f6fae') * (.5 * suave(-4.5, 4.8, w))[:, None]
col[nicho] = fondo[nicho]
q = col.copy()
flores = [(0, -1.55, .62, '#c8283a'), (-.62, -.72, .44, AMAR), (.62, -.72, .44, '#e0559a'), (0, .18, .52, '#ea6a25'), (-.60, 1.02, .38, '#e0559a'), (.60, 1.02, .38, AMAR), (0, 1.72, .42, '#c8283a'),
          (-.80, -1.75, .30, HUESO), (.80, -1.75, .30, HUESO), (-.36, 2.42, .24, HUESO), (.36, 2.42, .24, '#5f8fe0'), (0, 2.95, .22, AMAR)]
hojas = [(0, -2.6, 1.2, .16, PI / 2)]
for i, y in enumerate(np.linspace(-2.35, 2.3, 9)):
    for s in (-1, 1):
        ang = PI / 2 - s * (1.0 + .12 * (i % 2))
        hojas.append((s * .04, y, 1.02 - .055 * i, .17, ang))
ramo(q, u, w, flores, hojas)
col[nicho] = q[nicho]
jarron = nicho & (w < -2.5) & (w > -4.0) & (np.abs(u) < .20 + .42 * np.sin(np.clip((w + 4.05) / 1.55, 0, 1) * PI) ** .8 + .14 * suave(-2.75, -2.5, w))
col[jarron] = color('#b5562c')
col[jarron & (np.abs(((w * 3.2) % 1) - .5) < .12)] = color(HUESO)
col[jarron & (np.abs(w + 3.25) < .18) & (np.abs(((u * 4) % 1) - .5) < .30)] = color('#23478f')
rs, ans = np.hypot(u, w - 3.92), np.arctan2(w - 3.92, u)
sol = nicho & (rs < .36 + .16 * np.abs(np.cos(ans * 8)))
col[sol] = color('#ea8a25')
col[nicho & (rs < .32)] = color(AMAR)
col[nicho & (np.abs(rs - .22) < .02)] = color('#b06a10')
esq = campo & ~nicho
q = col.copy()
ramo(q, u, w, [(s * 1.22, y, .16, t) for s in (-1, 1) for y, t in zip(np.linspace(-4.9, 5.1, 11), [AMAR, HUESO, '#5f8fe0'] * 4)] + [(x_, -5.0, .20, t) for x_, t in ((-.62, HUESO), (0, AMAR), (.62, HUESO))] + [(0, 5.12, .22, AMAR)],
     [(s * 1.22, y, .42, .075, PI / 2) for s in (-1, 1) for y in np.linspace(-4.7, 4.6, 10)])
col[esq] = q[esq]
filete = nicho & (np.maximum(arco_r / 1.28, 0) > .955)
col[filete] = color(HUESO)
gasto = suave(.30, .65, fbm(p0, 1.4, 4)) * .30
col = col * (1 - gasto[:, None]) + color('#2a1109') * gasto[:, None]
oro = ((m > .86) & (m < .90)) | (np.abs(arco_r - 1.33) < .035) & (w > -4.62) | ((np.abs(w + 4.60) < .035) & (np.abs(u) < 1.36))
col[oro] = color(ORO)
z = .05 * suave(.80, .86, m) + .07 * suave(.99, .93, m) * suave(.86, .92, m) + .045 * oro - .05 * nicho + .012 * fbm(p0, 2.2, 3)
lum = col @ V(.3, .6, .1)
z = z + .030 * suave(.02, .20, lum) * (nicho | esq)
alta = rejilla('PuertaAlta', np.stack([gx, gy, z.reshape(gx.shape)], -1), ROJO, .5, False)
E.tenir(alta, col, np.where(oro, .28, .46))
E.metal(alta).data.attributes['Met'].data.foreach_set('value', oro.astype(F))
E.orientar(alta, lambda p: V(0, 0, 1))
bx, by = np.meshgrid(np.linspace(0, PW, 3), np.linspace(-PH / 2, PH / 2, 5))
puerta = rejilla('PuertaDer', np.stack([bx, by, np.full_like(bx, .05)], -1), ROJO, .5, False)
E.orientar(puerta, lambda p: V(0, 0, 1))
uv = puerta.data.uv_layers.new(name='UVMap')
vi = np.empty(len(puerta.data.loops), np.int32)
puerta.data.loops.foreach_get('vertex_index', vi)
xy, _ = E.leer(puerta)
uv.data.foreach_set('uv', np.stack([xy[vi, 0] / PW, xy[vi, 1] / PH + .5], 1).astype(F).ravel())
hornear_plano('Puerta', alta, puerta, 768, 2048, .16)
bm_canto = E.pieza('Canto', (PW / 2, PH / 2, .05), (PW / 2, 0, -.012), '#2a1109', .6, .015)
S.asignar(bm_canto, S.material('MaderaPuerta', '#2a1109', .6))
puerta = E.unir('PuertaDer', [puerta, bm_canto])
puerta.location = (HUECO + ANCHO + .06, 0, 0)
izq = puerta.copy()
izq.name = 'PuertaIzq'
izq.scale = (-1, 1, 1)
izq.location = (-(HUECO + ANCHO + .06), 0, 0)
bpy.context.scene.collection.objects.link(izq)
bpy.context.view_layer.update()

obs = lados + [puerta, izq]
ruta = os.path.join(AQUI, '..', 'web', 'public', 'piezas', 'marco.glb')
bpy.ops.object.select_all(action='DESELECT')
for o in obs:
    o.select_set(True)
os.makedirs(os.path.dirname(ruta), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_image_format='WEBP', export_image_quality=84,
                          export_animations=False, export_cameras=False, export_lights=False, export_vertex_color='NONE')
print(f'[marco] {sum(S.triangulos(o) for o in obs)} triángulos, {os.path.getsize(ruta) // 1024} KB, {time.time() - t0:.0f}s')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'piezas', 'marco.blend'), compress=True)
S.montar_luces((0, 0, 0), '#120805', 9)
bpy.data.objects['Piso'].location.z = -.4
bpy.data.objects['Piso'].scale = (4, 4, 4)
S.camara(0, 62, 34, (0, -.3, 0), 50)
S.tomar(os.path.join(S.SALIDA, 'marco.png'), 1200, 760, 40)
print(f'[marco] listo en {time.time() - t0:.0f}s')
