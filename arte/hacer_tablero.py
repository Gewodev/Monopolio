"""Modela el tablero, las construcciones, los dados y la utilería de TUNANTE.
blender -b --factory-startup -P arte/hacer_tablero.py -- [tablero] [piezas] [mesa]
Unidades del juego: el centro mide 8 x 8, cada casilla 1 x 1.6 y la superficie queda a .125. Aquí Z es la altura."""
import json
import math
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
import estudio as S

que = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
quiere = lambda q: not que or q in que
PUB = os.path.join(AQUI, '..', 'web', 'public', 'piezas')
datos = json.load(open(os.path.join(AQUI, '..', 'datos', 'tablero.json'), encoding='utf-8'))
SUP = .125


def lineal(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]


def material(nombre, tinte='#ffffff', rug=.5, metal=0.0, vertice=False, barniz=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*lineal(tinte), 1)
    b.inputs['Roughness'].default_value = rug
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = barniz
    if nombre == 'Vano':
        b.inputs['Emission Color'].default_value = (*lineal(tinte), 1)
        b.inputs['Emission Strength'].default_value = .45
    if vertice:
        a = m.node_tree.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'Col'
        m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m


def objeto(nombre, bm, mat, suave=38):
    me = bpy.data.meshes.new(nombre)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    if 'Col' in me.color_attributes:
        me.color_attributes.active_color = me.color_attributes['Col']
        me.color_attributes.render_color_index = me.color_attributes.active_color_index
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(suave))
    return ob


def contorno(w, h, r, n=6):
    """Rectángulo redondeado, en sentido antihorario."""
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def losa(bm, w, h, r, z0, z1, bisel=.012, c=(0, 0), giro=0.0, n=6, pasos=3, fondo=False):
    """Placa con canto redondeado: devuelve los vértices y la cara de arriba."""
    co, si = math.cos(giro), math.sin(giro)
    anillos = [(0, z0)] + [(bisel * (1 - math.cos(t)), z1 - bisel * (1 - math.sin(t))) for t in np.linspace(0, math.pi / 2, pasos + 1)]
    filas = []
    for mete, z in anillos:
        fila = []
        for x, y in contorno(w - 2 * mete, h - 2 * mete, max(r - mete, .002), n):
            fila.append(bm.verts.new((c[0] + x * co - y * si, c[1] + x * si + y * co, z)))
        filas.append(fila)
    m = len(filas[0])
    for a, b in zip(filas, filas[1:]):
        for k in range(m):
            bm.faces.new((a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]))
    tapa = bm.faces.new(filas[-1])
    if fondo:
        bm.faces.new(filas[0][::-1])
    return [v for f in filas for v in f], tapa


def tenir(bm, desde, tinte):
    """Color por vértice (por esquina de cara) a las caras nuevas desde el índice dado."""
    capa = bm.loops.layers.color.get('Col') or bm.loops.layers.color.new('Col')
    bm.faces.ensure_lookup_table()
    c = [int(tinte[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    for f in bm.faces[desde:]:
        for l in f.loops:
            l[capa] = (*c, 1)


def exportar(nombre, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(PUB, nombre), export_format='GLB', use_selection=True, export_apply=True, export_vertex_color='ACTIVE',
                              export_all_vertex_colors=False, export_animations=False)
    print(f'[pieza] {nombre} {sum(S.triangulos(o) for o in obs)} triángulos', flush=True)


# ───────────────────────── Tablero

LADO = 12.9       # con los solares por fuera
if quiere('tablero'):
    S.limpiar()
    base = material('Base', '#14213a', .42, barniz=.3)
    filete = material('Filete', '#ffc42e', .35)
    blanco = material('Blanco', '#fdfcf8', .55)
    tintas = material('Solares', '#ffffff', .55, vertice=True)
    obs = []
    bm = bmesh.new()
    losa(bm, LADO, LADO, .42, -.17, .095, .055, n=14, pasos=6, fondo=True)
    obs.append(objeto('Base', bm, base))
    # Filete de color hundido cerca del borde
    bm = bmesh.new()
    for a, b in ((LADO - .20, .33), (LADO - .27, .295)):
        pass
    fuera, dentro = contorno(LADO - .20, LADO - .20, .33, 14), contorno(LADO - .27, LADO - .27, .295, 14)
    vf, vd = [bm.verts.new((*p, .0985)) for p in fuera], [bm.verts.new((*p, .0985)) for p in dentro]
    for k in range(len(vf)):
        j = (k + 1) % len(vf)
        bm.faces.new((vf[k], vf[j], vd[j], vd[k]))
    obs.append(objeto('Filete', bm, filete))
    # Marco blanco del mapa
    bm = bmesh.new()
    perfil = [(8.00, SUP - .03), (8.00, SUP + .010), (7.985, SUP + .022), (7.945, SUP + .022), (7.93, SUP + .012), (7.93, SUP - .03)]
    filas = [[bm.verts.new((*p, z)) for p in contorno(w, w, .06, 4)] for w, z in perfil]
    for a, b in zip(filas, filas[1:]):
        for k in range(len(a)):
            bm.faces.new((a[k], a[(k + 1) % len(a)], b[(k + 1) % len(a)], b[k]))
    obs.append(objeto('Marco', bm, blanco))
    # Solares: la bandeja lleva el color del grupo y cuatro lotes con césped
    bm = bmesh.new()
    bl = bmesh.new()
    uvl = bl.loops.layers.uv.new('UV')
    for c in datos['casillas']:
        i, s = c['id'], c['id'] // 9
        j = i % 9
        if j == 0:
            continue
        giro = -s * math.pi / 2                       # en Blender Z es arriba y el lado 0 mira a -Y
        rot = Matrix.Rotation(giro, 3, 'Z')
        cen = rot @ Vector((4.5 - j, -5.955, 0))
        n0 = len(bm.faces)
        if c['tipo'] == 'predio':
            col = datos['grupos'][c['grupo']]['color']
            losa(bm, .965, .60, .07, .09, SUP - .004, .010, cen[:2], giro, 4, 2)
            tenir(bm, n0, col)
            for q in range(4):
                p = rot @ Vector((4.5 - j + (q - 1.5) * .228, -5.955, 0))
                n1 = len(bl.faces)
                losa(bl, .209, .520, .032, SUP - .008, SUP + .006, .005, p[:2], giro, 4, 2)
                # Cada lote lleva su césped impreso; el de al lado va volteado para que no se note la repetición
                bl.faces.ensure_lookup_table()
                inv = rot.transposed()
                for f in bl.faces[n1:]:
                    for l in f.loops:
                        d = inv @ (l.vert.co - Vector((p[0], p[1], 0)))
                        u, v = d.x / .209 + .5, d.y / .520 + .5
                        l[uvl].uv = (1 - u if q % 2 else u, v)
        else:
            losa(bm, .965, .60, .07, .09, SUP - .012, .010, cen[:2], giro, 4, 2)
            tenir(bm, n0, '#223658')
    obs.append(objeto('Solares', bm, tintas))
    obs.append(objeto('Lotes', bl, material('Lotes', '#ffffff', .8)))
    # Rombos del traje del Chuto en las cuatro esquinas
    bm = bmesh.new()
    def rombo(x, y, r, z, col):
        n = len(bm.faces)
        bm.faces.new([bm.verts.new((x + dx * r, y + dy * r, z)) for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1))])
        tenir(bm, n, col)
    colores = ['#ee3a86', '#ffc42e', '#18b5b0']
    for sx in (-1, 1):
        for sy in (-1, 1):
            rombo(sx * 5.99, sy * 5.99, .25, .0975, '#ffc42e'); rombo(sx * 5.99, sy * 5.99, .165, .0983, '#14213a'); rombo(sx * 5.99, sy * 5.99, .095, .0991, '#ee3a86')
            for k in range(3):
                for x, y in ((5.52 - k * .40, 5.99), (5.99, 5.52 - k * .40)):
                    rombo(sx * x, sy * y, .150, .0975, colores[k]); rombo(sx * x, sy * y, .068, .0983, '#fdfcf8')
    obs.append(objeto('Rombos', bm, tintas))
    # Placas sueltas: la escena las repite y les pone su impresión
    impreso = material('Impreso', '#ffffff', .5)
    for nombre, w in (('Placa', .97), ('PlacaEsquina', 1.56)):
        bm = bmesh.new()
        losa(bm, w, 1.56, .045, SUP - .035, SUP, .010, n=4, pasos=2)
        uv = bm.loops.layers.uv.new('UV')
        for f in bm.faces:
            for l in f.loops:
                l[uv].uv = (l.vert.co.x / w + .5, l.vert.co.y / 1.56 + .5)
        obs.append(objeto(nombre, bm, impreso))
    # Mapa en relieve
    im = bpy.data.images.load(os.path.join(AQUI, 'impresion', 'salida', 'altura.png'))
    H = np.array(im.pixels[:], np.float32).reshape(im.size[1], im.size[0], -1)[..., 0]
    N, L = 150, 7.94
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UV')
    # El mapa ocupa el centro impreso menos su filete (22 de 2048 px)
    def altura(u, v):
        m = 22 / 2048
        a, b = (u - m) / (1 - 2 * m), (v - m) / (1 - 2 * m)
        if not (0 <= a < 1 and 0 <= b < 1):
            return 0
        return float(H[min(int(b * H.shape[0]), H.shape[0] - 1), min(int(a * H.shape[1]), H.shape[1] - 1)])
    vs = [[bm.verts.new(((k / N - .5) * L, (r / N - .5) * L, SUP - .006 + .115 * altura(.5 + (k / N - .5) * L / 8, .5 + (r / N - .5) * L / 8))) for k in range(N + 1)] for r in range(N + 1)]
    for r in range(N):
        for k in range(N):
            f = bm.faces.new((vs[r][k], vs[r][k + 1], vs[r + 1][k + 1], vs[r + 1][k]))
            for l in f.loops:
                l[uv].uv = (.5 + l.vert.co.x / 8, .5 + l.vert.co.y / 8)
    obs.append(objeto('Mapa', bm, material('Mapa', '#ffffff', .62), 180))
    exportar('tablero.glb', obs)


# ───────────────────────── Casa, hotel, dado, cartas, moneda, martillo

def prisma(bm, pts, y0, y1):
    """Perfil en XZ extruido a lo largo de Y."""
    a, b = [bm.verts.new((x, y0, z)) for x, z in pts], [bm.verts.new((x, y1, z)) for x, z in pts]
    n = len(pts)
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    for k in range(n):
        bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    return a + b


def bloque(bm, c, m):
    r = bmesh.ops.create_cube(bm, size=1)
    for v in r['verts']:
        v.co = Vector((c[0] + v.co.x * m[0], c[1] + v.co.y * m[1], c[2] + v.co.z * m[2]))


def biselar(ob, ancho, seg=3, angulo=35):
    m = ob.modifiers.new('b', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = ancho, seg, 'ANGLE', math.radians(angulo)
    m.harden_normals = False
    return ob


if quiere('piezas'):
    S.limpiar()
    verde, verde2, claro = material('Muro', '#2fb24c', .30, barniz=.6), material('Techo', '#12923a', .32, barniz=.6), material('Vano', '#e6fbe0', .35)
    bm = bmesh.new()
    prisma(bm, [(-.082, 0), (.082, 0), (.082, .098), (0, .170), (-.082, .098)], -.085, .085)
    bloque(bm, (.045, .035, .165), (.030, .030, .070))
    cuerpo = biselar(objeto('CasaMuro', bm, verde), .006)
    bm = bmesh.new()
    prisma(bm, [(-.112, .078), (-.100, .070), (0, .158), (.100, .070), (.112, .078), (0, .184)], -.105, .105)
    techo = biselar(objeto('CasaTecho', bm, verde2), .005)
    bm = bmesh.new()
    bloque(bm, (0, -.0865, .036), (.040, .006, .072))
    for s in (-1, 1):
        bloque(bm, (s * .0835, -.030, .058), (.006, .040, .036))
        bloque(bm, (s * .0835, .038, .058), (.006, .040, .036))
    bloque(bm, (0, -.0865, .112), (.026, .006, .026))
    vanos = biselar(objeto('CasaVanos', bm, claro), .002, 2)
    exportar('casa.glb', [cuerpo, techo, vanos])

    S.limpiar()
    rojo, rojo2, luz_ = material('Muro', '#ea3341', .28, barniz=.6), material('Techo', '#b81d2b', .30, barniz=.6), material('Vano', '#ffe9c9', .35)
    bm = bmesh.new()
    bloque(bm, (0, 0, .150), (.440, .300, .300))
    bloque(bm, (0, 0, .345), (.250, .240, .110))
    cuerpo = biselar(objeto('HotelMuro', bm, rojo), .009)
    bm = bmesh.new()
    bloque(bm, (0, 0, .306), (.480, .340, .022))
    bloque(bm, (0, 0, .408), (.285, .275, .020))
    bloque(bm, (0, -.175, .098), (.170, .070, .016))
    for k in range(4):
        bloque(bm, (-.156 + k * .104, -.158, .172), (.070, .030, .010))
        bloque(bm, (-.156 + k * .104, -.158, .246), (.070, .030, .010))
    techo = biselar(objeto('HotelTecho', bm, rojo2), .005, 2)
    bm = bmesh.new()
    for k in range(4):
        x = -.156 + k * .104
        for z in (.200, .274):
            for y in (-.1515, .1515):
                bloque(bm, (x, y, z), (.048, .006, .042))
        bloque(bm, (x, .1515, .080), (.048, .006, .060))
    for y in (-.075, .075):
        for z in (.090, .200, .274):
            for s in (-1, 1):
                bloque(bm, (s * .2215, y, z), (.006, .060, .042))
    bloque(bm, (0, -.1515, .046), (.090, .006, .092))
    for s in (-1, 1):
        bloque(bm, (s * .130, -.1515, .052), (.075, .006, .056))
    for x in (-.075, 0, .075):
        bloque(bm, (x, -.1215, .355), (.044, .006, .044))
    vanos = biselar(objeto('HotelVanos', bm, luz_), .002, 2)
    exportar('hotel.glb', [cuerpo, techo, vanos])

    # Dado: cubo de canto redondo con los puntos hundidos. Caras: +X 3, -X 4, +Z(arriba) 1, -Z 6, -Y(frente) 2, +Y 5
    S.limpiar()
    hueso, punto, rojo = material('Hueso', '#fffdf6', .22, barniz=.8), material('Punto', '#1c1a2b', .35), material('Uno', '#e5323f', .3)
    L = .44
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=L)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=15, use_grid_fill=True)
    R = .085
    for v in bm.verts:
        q = Vector([max(-L / 2 + R, min(L / 2 - R, x)) for x in v.co])
        d = v.co - q
        if d.length > 1e-6:
            v.co = q + d.normalized() * R
    dado = objeto('Dado', bm, hueso, 180)
    d = .108
    P = {1: [(0, 0)], 2: [(-d, -d), (d, d)], 3: [(-d, -d), (0, 0), (d, d)], 4: [(-d, -d), (d, -d), (-d, d), (d, d)], 5: [(-d, -d), (d, -d), (0, 0), (-d, d), (d, d)],
         6: [(-d, -d), (d, -d), (-d, 0), (d, 0), (-d, d), (d, d)]}
    ejes = {3: ((1, 0, 0), (0, 1, 0), (0, 0, 1)), 4: ((-1, 0, 0), (0, -1, 0), (0, 0, 1)), 1: ((0, 0, 1), (1, 0, 0), (0, 1, 0)), 6: ((0, 0, -1), (1, 0, 0), (0, -1, 0)),
            2: ((0, -1, 0), (1, 0, 0), (0, 0, 1)), 5: ((0, 1, 0), (-1, 0, 0), (0, 0, 1))}
    for uno in (True, False):
        bm = bmesh.new()
        for v, pts in P.items():
            if (v == 1) != uno:
                continue
            n, a, b = (Vector(e) for e in ejes[v])
            r = .062 if uno else .036
            for x, y in pts:
                cen = n * (L / 2 + .0012) + a * x + b * y
                aro = [bm.verts.new(cen + (a * math.cos(t) + b * math.sin(t)) * r) for t in np.linspace(0, 2 * math.pi, 22, endpoint=False)]
                bm.faces.new(aro)
        ob = objeto('Uno' if uno else 'Puntos', bm, rojo if uno else punto)
        # Las normales deben mirar hacia afuera del dado
        if sum(p.normal.dot(p.center) for p in ob.data.polygons) < 0:
            ob.data.flip_normals()
    malos = [p for o in bpy.data.objects if o.name in ('Uno', 'Puntos') for p in o.data.polygons if p.normal.dot(p.center) < 0]
    for o in bpy.data.objects:
        if o.name in ('Uno', 'Puntos'):
            b2 = bmesh.new()
            b2.from_mesh(o.data)
            for f in b2.faces:
                if f.normal.dot(f.calc_center_median()) < 0:
                    f.normal_flip()
            b2.to_mesh(o.data)
            b2.free()
    exportar('dado.glb', [dado, bpy.data.objects['Uno'], bpy.data.objects['Puntos']])

    # Carta horizontal con esquinas redondas, canto y una curva leve de cartulina
    S.limpiar()
    cara, dorso, canto = material('Cara', '#ffffff', .45), material('Dorso', '#ffffff', .45), material('Canto', '#f4efe2', .8)
    W, H_ = 1.5, 1.0
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UV')
    n, m = 24, 16
    r = .065
    def redondo(x, y):
        ax, ay = abs(x) - (W / 2 - r), abs(y) - (H_ / 2 - r)
        if ax > 0 and ay > 0:
            k = max(ax, ay) / math.hypot(ax, ay)
            return math.copysign(W / 2 - r + ax * k, x), math.copysign(H_ / 2 - r + ay * k, y)
        return x, y
    xs = sorted(set([-W / 2 + r * k / 6 for k in range(7)] + [W / 2 - r * k / 6 for k in range(7)] + list(np.linspace(-W / 2 + r, W / 2 - r, n))))
    ys = sorted(set([-H_ / 2 + r * k / 6 for k in range(7)] + [H_ / 2 - r * k / 6 for k in range(7)] + list(np.linspace(-H_ / 2 + r, H_ / 2 - r, m))))
    def malla(z, voltea, mat):
        g = [[bm.verts.new((*redondo(x, y), z)) for x in xs] for y in ys]
        for i in range(len(ys) - 1):
            for j in range(len(xs) - 1):
                q = (g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j])
                f = bm.faces.new(q[::-1] if voltea else q)
                f.material_index = mat
                for l in f.loops:
                    u = l.vert.co.x / W + .5
                    l[uv].uv = (1 - u if voltea else u, l.vert.co.y / H_ + .5)
        return g
    e = .006
    a, b = malla(e, False, 0), malla(-e, True, 1)
    borde = lambda g: g[0][:-1] + [f[-1] for f in g[:-1]] + g[-1][:0:-1] + [f[0] for f in g[:0:-1]]
    A, B = borde(a), borde(b)
    for k in range(len(A)):
        f = bm.faces.new((B[k], B[(k + 1) % len(A)], A[(k + 1) % len(A)], A[k]))
        f.material_index = 2
    me = bpy.data.meshes.new('Carta')
    bm.to_mesh(me)
    bm.free()
    carta = bpy.data.objects.new('Carta', me)
    bpy.context.scene.collection.objects.link(carta)
    for x in (cara, dorso, canto):
        me.materials.append(x)
    exportar('carta.glb', [carta])

    # Martillo del remate
    S.limpiar()
    madera, madera2, oro = material('Madera', '#a5622e', .35, barniz=.5), material('Madera2', '#7a4119', .35, barniz=.5), material('Oro', '#ffc84a', .22, 1.0)
    def torno(nombre, pf, mat, giro=None):
        bm = bmesh.new()
        n = 40
        filas = [[bm.verts.new((r * math.cos(t), r * math.sin(t), z)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)] for r, z in pf]
        for a, b in zip(filas, filas[1:]):
            for k in range(n):
                bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        bm.faces.new(filas[0][::-1])
        bm.faces.new(filas[-1])
        ob = objeto(nombre, bm, mat)
        if giro:
            ob.data.transform(giro)
        return ob
    acostar = Matrix.Translation((0, 0, .98)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    obs = [torno('Mango', [(.030, 0), (.048, .02), (.052, .07), (.036, .14), (.032, .5), (.040, .84), (.040, .95)], madera2),
           torno('Cabeza', [(.13, -.30), (.165, -.285), (.172, -.24), (.150, -.215), (.140, -.19), (.140, .19), (.150, .215), (.172, .24), (.165, .285), (.13, .30)], madera, acostar),
           torno('Aro1', [(.143, -.165), (.155, -.160), (.155, -.115), (.143, -.110)], oro, acostar), torno('Aro2', [(.143, .110), (.155, .115), (.155, .160), (.143, .165)], oro, acostar)]
    exportar('martillo.glb', obs)
    obs = None
    # Moneda con canto estriado
    S.limpiar()
    oro = material('Oro', '#ffffff', .25, 1.0)
    bm = bmesh.new()
    n = 60
    pf = [(.070, -.010), (.082, -.010), (.085, -.007), (.085, .007), (.082, .010), (.070, .010), (.067, .006)]
    filas = [[bm.verts.new((r * (1 - (.012 if .0845 < r and k % 2 else 0)) * math.cos(t), r * (1 - (.012 if .0845 < r and k % 2 else 0)) * math.sin(t), z)) for k, t in enumerate(np.linspace(0, 2 * math.pi, n, endpoint=False))] for r, z in pf]
    filas.insert(0, [bm.verts.new((.067 * math.cos(t), .067 * math.sin(t), -.006)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)])
    for a, b in zip(filas, filas[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bm.faces.new(filas[0][::-1])
    bm.faces.new(filas[-1])
    exportar('moneda.glb', [objeto('Moneda', bm, oro, 30)])


# ───────────────────────── Mesa de madera, fotografiada desde arriba

if quiere('mesa'):
    sc = S.limpiar()
    m = bpy.data.materials.new('Mesa')
    m.use_nodes = True
    nt = m.node_tree
    N_ = nt.nodes
    b = next(n for n in N_ if n.type == 'BSDF_PRINCIPLED')
    def nodo(tipo, **k):
        x = N_.new(tipo)
        for a, v in k.items():
            setattr(x, a, v)
        return x
    co = nodo('ShaderNodeTexCoord')
    ladr = nodo('ShaderNodeTexBrick', offset=.37, offset_frequency=2)
    for k, v in (('Scale', 1.0), ('Mortar Size', .010), ('Mortar Smooth', .3), ('Brick Width', 11.0), ('Row Height', 2.05), ('Bias', 0)):
        ladr.inputs[k].default_value = v
    ladr.inputs['Color1'].default_value, ladr.inputs['Color2'].default_value, ladr.inputs['Mortar'].default_value = (0, 0, 0, 1), (1, 1, 1, 1), (.5, .5, .5, 1)
    nt.links.new(co.outputs['Object'], ladr.inputs['Vector'])
    mezcla = nodo('ShaderNodeVectorMath', operation='MULTIPLY_ADD')
    mezcla.inputs[1].default_value = (.16, 1.5, 1)
    nt.links.new(co.outputs['Object'], mezcla.inputs[0])
    esc = nodo('ShaderNodeVectorMath', operation='SCALE')
    esc.inputs['Scale'].default_value = 37
    nt.links.new(ladr.outputs['Color'], esc.inputs[0])
    nt.links.new(esc.outputs[0], mezcla.inputs[2])
    veta = nodo('ShaderNodeTexNoise')
    for k, v in (('Scale', 1.5), ('Detail', 9), ('Roughness', .62), ('Distortion', 1.1)):
        veta.inputs[k].default_value = v
    nt.links.new(mezcla.outputs[0], veta.inputs['Vector'])
    poro = nodo('ShaderNodeTexNoise')
    estira = nodo('ShaderNodeVectorMath', operation='MULTIPLY')
    estira.inputs[1].default_value = (.7, 26, 1)
    nt.links.new(co.outputs['Object'], estira.inputs[0])
    nt.links.new(estira.outputs[0], poro.inputs['Vector'])
    poro.inputs['Scale'].default_value, poro.inputs['Detail'].default_value = 2.2, 6
    r = nodo('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .28, .74
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*lineal('#5b3318'), 1), (*lineal('#b57a45'), 1)
    e = r.color_ramp.elements.new(.5)
    e.color = (*lineal('#8a5428'), 1)
    nt.links.new(veta.outputs['Fac'] if 'Fac' in veta.outputs else veta.outputs[0], r.inputs[0])
    hsv = nodo('ShaderNodeHueSaturation')
    val = nodo('ShaderNodeMapRange')
    val.inputs['To Min'].default_value, val.inputs['To Max'].default_value = .78, 1.12
    nt.links.new(ladr.outputs['Color'], val.inputs[0])
    nt.links.new(val.outputs[0], hsv.inputs['Value'])
    nt.links.new(r.outputs[0], hsv.inputs['Color'])
    osc = nodo('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    osc.inputs['Factor'].default_value = .55
    pr = nodo('ShaderNodeValToRGB')
    pr.color_ramp.elements[0].position, pr.color_ramp.elements[1].position = .36, .56
    pr.color_ramp.elements[0].color = (.25, .2, .16, 1)
    nt.links.new(poro.outputs[0], pr.inputs[0])
    nt.links.new(hsv.outputs[0], osc.inputs[6])
    nt.links.new(pr.outputs[0], osc.inputs[7])
    junta = nodo('ShaderNodeMix', data_type='RGBA')
    junta.inputs[7].default_value = (*lineal('#2a1509'), 1)
    nt.links.new(ladr.outputs['Fac'], junta.inputs[0])
    nt.links.new(osc.outputs[2], junta.inputs[6])
    nt.links.new(junta.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .45
    bp = nodo('ShaderNodeBump')
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = .35, .02
    nt.links.new(pr.outputs[0], bp.inputs['Height'])
    nt.links.new(bp.outputs[0], b.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.data.materials.append(m)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    sc.collection.objects.link(cam)
    cam.location, cam.data.type, cam.data.ortho_scale = (0, 0, 10), 'ORTHO', 26
    sc.camera = cam
    sol = bpy.data.objects.new('Sol', bpy.data.lights.new('Sol', 'SUN'))
    sol.data.energy, sol.rotation_euler = 3.0, (.6, .3, 0)
    sc.collection.objects.link(sol)
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    ruta = os.path.join(S.SALIDA, 'mesa.png')
    S.tomar(ruta, 2048, 2048, 48)
    print('[mesa] lista', flush=True)
