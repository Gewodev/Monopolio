"""Escena de revisión, horneado y exportación de las figuras."""
import math
import os
import bpy
import numpy as np
from mathutils import Vector
import escultor as E

RAIZ = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(RAIZ, 'salida')
MODELOS = os.path.join(RAIZ, '..', 'web', 'public', 'modelos')
AVATARES = os.path.join(RAIZ, '..', 'web', 'public', 'avatares')


def tarjeta():
    """Activa la tarjeta NVIDIA si existe. Sin ella (por ejemplo, en la nube) se calcula con el procesador."""
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'OPTIX'
    except TypeError:
        return False
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    return any(d.use for d in p.devices)


def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'GPU' if tarjeta() else 'CPU'
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('Mundo')
    s.world = w
    return s


def material_alta():
    m = bpy.data.materials.get('Alta')
    if m:
        return m
    m = bpy.data.materials.new('Alta')
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'Col'
    k = nt.nodes.new('ShaderNodeAttribute')
    k.attribute_name = 'Met'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(a.outputs['Alpha'], b.inputs['Roughness'])
    nt.links.new(k.outputs['Fac'], b.inputs['Metallic'])
    return m


def material_ojos():
    """Color por vértice muy pulido. El exportador lo lleva como COLOR_0."""
    m = bpy.data.materials.new('Ojos')
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Col'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .12
    return m


def material(nombre, tinte, rugosidad, metalico=0.0, barniz=0.0):
    m = bpy.data.materials.get(nombre) or bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*E.color(tinte), 1)
    b.inputs['Roughness'].default_value = rugosidad
    b.inputs['Metallic'].default_value = metalico
    b.inputs['Coat Weight'].default_value = barniz
    return m


def asignar(ob, m):
    ob.data.materials.clear()
    ob.data.materials.append(m)


def luz(nombre, pos, hacia, tam, fuerza, tinte):
    l = bpy.data.lights.new(nombre, 'AREA')
    l.shape, l.size, l.energy, l.color = 'DISK', tam, fuerza, tinte
    o = bpy.data.objects.new(nombre, l)
    o.location = pos
    o.rotation_euler = (Vector(hacia) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


def montar_luces(centro=(0, 0, .5), fondo='#2a1712', escala=1.0):
    s = bpy.context.scene
    s.world.use_nodes = True
    bg = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (0.10, 0.075, 0.06, 1)
    bg.inputs[1].default_value = 1.0
    e = escala
    luz('clave', (1.6 * e, -2.0 * e, 2.5 * e), centro, 1.1 * e, 85 * e * e, (1, .93, .82))
    luz('relleno', (-2.2 * e, -1.5 * e, 1.2 * e), centro, 1.8 * e, 26 * e * e, (.78, .88, 1))
    luz('contra', (-1.0 * e, 2.0 * e, 2.0 * e), centro, 0.9 * e, 95 * e * e, (1, .80, .58))
    bpy.ops.mesh.primitive_plane_add(size=30)
    piso = bpy.context.object
    piso.name = 'Piso'
    asignar(piso, material('Piso', fondo, 0.7))


def camara(giro, alto=22, dist=3.3, mira=(0, 0, .50), lente=62):
    s = bpy.context.scene
    c = bpy.data.objects.get('Cam')
    if not c:
        c = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
        s.collection.objects.link(c)
        s.camera = c
    c.data.lens = lente
    a, h = math.radians(giro), math.radians(alto)
    pos = Vector(mira) + Vector((math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), math.sin(h))) * dist
    c.location = pos
    c.rotation_euler = (Vector(mira) - pos).to_track_quat('-Z', 'Y').to_euler()


def tomar(ruta, ancho=560, alto=700, muestras=40):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = ancho, alto
    s.cycles.samples = muestras
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPTIX' if s.cycles.device == 'GPU' else 'OPENIMAGEDENOISE'
    s.render.filepath = ruta
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if s.render.film_transparent else 'RGB'
    bpy.ops.render.render(write_still=True)


def juntar(rutas, salida):
    """Pega varias tomas lado a lado."""
    ims = [bpy.data.images.load(r) for r in rutas]
    px = []
    for i in ims:
        w, h = i.size
        a = np.empty(w * h * 4, np.float32)
        i.pixels.foreach_get(a)
        px.append(a.reshape(h, w, 4))
    t = np.hstack(px)
    im = bpy.data.images.new('hoja', t.shape[1], t.shape[0])
    im.pixels.foreach_set(t.ravel())
    im.filepath_raw, im.file_format = salida, 'PNG'
    im.save()
    for r in rutas:
        os.remove(r)


def vestir_peana(p, tinte):
    asignar(p['madera'], material('Madera', '#3a1d10', 0.32, 0, 0.6))
    asignar(p['laton'], material('Laton', '#d9a441', 0.24, 1.0))
    asignar(p['aro'], material('ColorJugador', tinte, 0.25, 0, 0.8))
    asignar(p['suelo'], material_alta())


def revisar(nombre, giros=(28, 155), mira=(0, 0, .55), dist=2.75, muestras=40, **k):
    montar_luces()
    rutas = []
    for i, g in enumerate(giros):
        camara(g, mira=mira, dist=dist, **k)
        r = os.path.join(SALIDA, f'_{nombre}{i}.png')
        tomar(r, muestras=muestras)
        rutas.append(r)
    juntar(rutas, os.path.join(SALIDA, f'{nombre}.png'))


# ───────────────────────── Horneado

def triangulos(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def aligerar(ob, meta):
    """Copia de `ob` con unos `meta` triángulos."""
    c = ob.copy()
    c.data = ob.data.copy()
    bpy.context.scene.collection.objects.link(c)
    n = triangulos(c)
    if n > meta:
        m = c.modifiers.new('d', 'DECIMATE')
        m.ratio = meta / n
        m.use_collapse_triangulate = True
        E.aplicar(c)
    return c


def aligerar_en_sitio(ob, meta):
    n = triangulos(ob)
    if n > meta:
        m = ob.modifiers.new('d', 'DECIMATE')
        m.ratio = meta / n
        m.use_collapse_triangulate = True
        E.aplicar(ob)


def hornear(nombre, piezas, metas, tam=1024, extrusion=0.012, margen=6, materiales=None, propias=None):
    """Pasa color, relieve, rugosidad y sombra de contacto de las piezas densas a una sola malla ligera."""
    s = bpy.context.scene
    # Meta 0: la pieza solo deja su huella en las texturas. `propias` da mallas ligeras hechas a mano.
    propias = propias or {}
    ligeras = [propias.get(i) or (aligerar(o, m) if m else None) for i, (o, m) in enumerate(zip(piezas, metas))]
    # Cada pieza puede llevar otro nombre de material (por ejemplo «Grupo», que el juego tiñe).
    nombres = [k for k, l in zip(materiales or ['Figura'] * len(piezas), ligeras) if l]
    ligeras = [l for l in ligeras if l]
    mats = {k: bpy.data.materials.new(k) for k in dict.fromkeys(nombres)}
    for l, k in zip(ligeras, nombres):
        E.liso(l)
        asignar(l, mats[k])
    baja = E.unir('Figura', ligeras)
    for a in list(baja.data.color_attributes):
        baja.data.color_attributes.remove(a)
    a = baja.data.attributes.get('Met')
    if a:
        baja.data.attributes.remove(a)
    alta = E.unir('Alta', piezas)
    asignar(alta, material_alta())
    bpy.ops.object.select_all(action='DESELECT')
    baja.select_set(True)
    bpy.context.view_layer.objects.active = baja
    if not baja.data.uv_layers:
        baja.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004, area_weight=0.6, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')

    nodos = {}
    for k, m in mats.items():
        m.use_nodes = True
        nodos[k] = m.node_tree.nodes.new('ShaderNodeTexImage')
        m.node_tree.nodes.active = nodos[k]
    s.render.bake.use_selected_to_active = True
    s.render.bake.cage_extrusion = extrusion
    s.render.bake.max_ray_distance = extrusion * 2.2
    s.render.bake.margin = margen
    alta.select_set(True)
    bpy.context.view_layer.objects.active = baja

    # El color y las máscaras se hornean como emisión para no mezclarlos con la luz.
    am = material_alta().node_tree
    bsdf = next(n for n in am.nodes if n.type == 'BSDF_PRINCIPLED')
    sal = next(n for n in am.nodes if n.type == 'OUTPUT_MATERIAL')
    att = next(n for n in am.nodes if n.type == 'ATTRIBUTE' and n.attribute_name == 'Col')
    met = next(n for n in am.nodes if n.type == 'ATTRIBUTE' and n.attribute_name == 'Met')
    emi = am.nodes.new('ShaderNodeEmission')

    def hacer(clave, tipo, muestras, no_color):
        im = bpy.data.images.new(f'{nombre}_{clave}', tam, tam, alpha=False, float_buffer=False)
        if no_color:
            im.colorspace_settings.name = 'Non-Color'
        for nodo in nodos.values():
            nodo.image = im
        s.cycles.samples = muestras
        bpy.ops.object.bake(type=tipo)
        return im
    s.world.light_settings.distance = 0.25
    normal = hacer('normal', 'NORMAL', 8, True)
    ao = hacer('ao', 'AO', 48, True)
    am.links.new(emi.outputs[0], sal.inputs[0])
    am.links.new(att.outputs['Color'], emi.inputs[0])
    col = hacer('color', 'EMIT', 4, False)
    am.links.new(att.outputs['Alpha'], emi.inputs[0])
    rug = hacer('rug', 'EMIT', 4, True)
    am.links.new(met.outputs['Fac'], emi.inputs[0])
    mtl = hacer('met', 'EMIT', 4, True)
    am.links.new(bsdf.outputs[0], sal.inputs[0])

    def leer(im):
        a = np.empty(tam * tam * 4, np.float32)
        im.pixels.foreach_get(a)
        return a.reshape(-1, 4)
    A, R, M = leer(ao)[:, 0], leer(rug)[:, 0], leer(mtl)[:, 0]
    # Un poco de sombra de contacto también en el color: se lee mejor a tamaño pequeño.
    C = leer(col)
    C[:, :3] *= (0.55 + 0.45 * np.clip(A * 1.15, 0, 1))[:, None]
    col.pixels.foreach_set(C.ravel())
    orm = bpy.data.images.new(f'{nombre}_orm', tam, tam, alpha=False)
    orm.colorspace_settings.name = 'Non-Color'
    O = np.ones((tam * tam, 4), np.float32)
    O[:, 0], O[:, 1], O[:, 2] = A, np.clip(R, .04, 1), M
    orm.pixels.foreach_set(O.ravel())
    for i in (normal, col, orm):
        i.pack()

    # El exportador lee la oclusión de este grupo.
    g = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    if not g.interface.items_tree:
        g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    for k, m in mats.items():
        nt, nodo = m.node_tree, nodos[k]
        b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        nodo.image = col
        nt.links.new(nodo.outputs['Color'], b.inputs['Base Color'])
        no = nt.nodes.new('ShaderNodeTexImage')
        no.image = orm
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(no.outputs['Color'], sep.inputs[0])
        nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], b.inputs['Metallic'])
        nn = nt.nodes.new('ShaderNodeTexImage')
        nn.image = normal
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(nn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
        gn = nt.nodes.new('ShaderNodeGroup')
        gn.node_tree = g
        nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])
    bpy.data.objects.remove(alta)
    return baja


def exportar(ruta, obs, calidad=86):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_image_format='WEBP', export_image_quality=calidad, export_tangents=False,
                              export_animations=False, export_cameras=False, export_lights=False, export_vertex_color='MATERIAL')
    return os.path.getsize(ruta)


METALES = {'oro': ('#ffc04a', '#5a2f08', .24), 'plata': ('#e4e8ee', '#343a44', .21)}


def cielo_de_estudio():
    """Entorno con franjas de luz: sin él, el oro y la plata se ven negros."""
    w = bpy.context.scene.world
    nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    mapa = nt.nodes.new('ShaderNodeMapRange')
    mapa.inputs['From Min'].default_value = -1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mapa.inputs['Value'])
    nt.links.new(mapa.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (.05, .03, .02, 1)
    e[1].position, e[1].color = 1.0, (.30, .32, .38, 1)
    for pos, c in ((.46, (.12, .07, .045, 1)), (.53, (1.0, .74, .48, 1)), (.60, (.22, .17, .15, 1)), (.78, (.95, .92, .88, 1)), (.86, (.30, .29, .32, 1))):
        x = e.new(pos)
        x.color = c
    nt.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = .85


def fundir(m, acabado):
    """Versión en metal de un material horneado: conserva el relieve y oscurece los huecos."""
    tinte, hueco, rug = METALES[acabado]
    c = m.copy()
    nt = c.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    for k in ('Base Color', 'Metallic', 'Roughness'):
        for l in list(b.inputs[k].links):
            nt.links.remove(l)
    b.inputs['Metallic'].default_value = 1
    b.inputs['Roughness'].default_value = rug
    sep = next((n for n in nt.nodes if n.type == 'SEPARATE_COLOR'), None)
    if sep:
        r = nt.nodes.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].position, r.color_ramp.elements[0].color = .25, (*E.color(hueco), 1)
        r.color_ramp.elements[1].position, r.color_ramp.elements[1].color = .85, (*E.color(tinte), 1)
        nt.links.new(sep.outputs['Red'], r.inputs[0])
        nt.links.new(r.outputs[0], b.inputs['Base Color'])
    else:
        b.inputs['Base Color'].default_value = (*E.color(tinte), 1)
    return c


def retratar(nombre, ajustes, lado=512):
    """Retratos con fondo transparente en los tres acabados, para la billetera y el tablero."""
    os.makedirs(AVATARES, exist_ok=True)
    s = bpy.context.scene
    s.render.film_transparent = True
    bpy.data.objects['Piso'].hide_render = True
    cielo_de_estudio()
    c = dict(giro=26, alto=13, dist=2.9, mira=(0, 0, .56)) | ajustes
    camara(**(c | dict(dist=c['dist'] * .84)))
    aro = bpy.data.materials.get('ColorJugador')
    next(n for n in aro.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (*E.color('#f3e2c0'), 1)
    obs = [o for o in map(bpy.data.objects.get, ('Figura', 'Peana', 'Ojos')) if o]
    original = [[x.material for x in o.material_slots] for o in obs]
    for acabado in ('pintado', 'oro', 'plata'):
        if acabado != 'pintado':
            for o, ms in zip(obs, original):
                for x, m in zip(o.material_slots, ms):
                    x.material = fundir(m, acabado) if m.name in ('Figura', 'Laton', 'Ojos') else m
        ruta = os.path.join(AVATARES, f'{nombre}-{acabado}.webp')
        s.render.resolution_x = s.render.resolution_y = lado
        s.cycles.samples = 72
        s.render.filepath = ruta
        s.render.image_settings.file_format = 'WEBP'
        s.render.image_settings.color_mode = 'RGBA'
        s.render.image_settings.quality = 88
        bpy.ops.render.render(write_still=True)
    for o, ms in zip(obs, original):
        for x, m in zip(o.material_slots, ms):
            x.material = m
    # Hoja de revisión con los dos metales
    s.render.image_settings.file_format = 'PNG'
