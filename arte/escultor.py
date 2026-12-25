"""Escultura por campos de distancia para las fichas de Soles y Solares.

Cada figura se arma sumando y restando volúmenes que se funden entre sí, se convierte en una malla de
alta densidad con color por vértice, y su detalle se hornea sobre una malla ligera para la tablet.
"""
import math
import bpy
import bmesh
import numpy as np
import openvdb
from mathutils import Vector

F = np.float32


def V(*p):
    return np.array(p, dtype=F)


def color(hexa):
    """Hexadecimal sRGB a lineal."""
    h = hexa.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F)


# ───────────────────────── Ruido

_rng = np.random.default_rng(11)
_perm = np.concatenate([_rng.permutation(256)] * 3)
_grad = _rng.normal(size=(256, 3)).astype(F)
_grad /= np.linalg.norm(_grad, axis=1, keepdims=True)
_punto = _rng.random((256, 3)).astype(F)


def _hash(i):
    i = i & 255
    return _perm[_perm[_perm[i[..., 0]] + i[..., 1]] + i[..., 2]]


def ruido(p, escala=1.0):
    """Ruido de gradiente, aproximadamente en [-1, 1]."""
    q = np.asarray(p, F) * escala
    i = np.floor(q).astype(np.int64)
    f = (q - i).astype(F)
    u = f * f * f * (f * (f * 6 - 15) + 10)
    r = np.zeros(len(q), F)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                o = np.array([dx, dy, dz])
                g = _grad[_hash(i + o)]
                w = np.prod(np.where(o == 1, u, 1 - u), axis=1)
                r += w * np.einsum('ij,ij->i', g, f - o.astype(F))
    return r * 1.6


def fbm(p, escala=1.0, octavas=4, gan=0.5):
    r, a, t = 0, 1.0, 0
    for o in range(octavas):
        r = r + a * ruido(np.asarray(p) + o * 7.31, escala * 2 ** o)
        t += a
        a *= gan
    return r / t


def celulas(p, escala=1.0):
    """Distancia al punto más cercano (F1) y diferencia con el segundo (F2-F1)."""
    q = np.asarray(p, F) * escala
    i = np.floor(q).astype(np.int64)
    f = (q - i).astype(F)
    d1 = np.full(len(q), 9, F)
    d2 = np.full(len(q), 9, F)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                o = np.array([dx, dy, dz])
                d = np.linalg.norm(o + _punto[_hash(i + o)] - f, axis=1)
                d2 = np.where(d < d1, d1, np.minimum(d2, d))
                d1 = np.minimum(d1, d)
    return d1, d2 - d1


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ───────────────────────── Volúmenes

class Prim:
    """fn(P) da la distancia con signo. lo/hi acotan dónde vale la pena evaluarla."""

    def __init__(self, fn, lo, hi):
        self.fn, self.lo, self.hi = fn, np.asarray(lo, F), np.asarray(hi, F)

    def espejo(self):
        fn = self.fn
        return Prim(lambda p: fn(p * V(-1, 1, 1)), V(-self.hi[0], self.lo[1], self.lo[2]), V(-self.lo[0], self.hi[1], self.hi[2]))


def rot(x=0, y=0, z=0):
    """Matriz de giro en grados, aplicada en orden X, Y, Z."""
    x, y, z = (math.radians(a) for a in (x, y, z))
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (rz @ ry @ rx).astype(F)


def elip(c, r, giro=None):
    c, r = V(*c), V(*r)
    m = rot(*giro) if giro else np.eye(3, dtype=F)

    def fn(p):
        q = (p - c) @ m
        k0 = np.linalg.norm(q / r, axis=1)
        k1 = np.linalg.norm(q / (r * r), axis=1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    e = np.abs(m) @ r
    return Prim(fn, c - e, c + e)


def caja(c, medio, r=0.01, giro=None):
    c, h = V(*c), V(*medio) - r
    m = rot(*giro) if giro else np.eye(3, dtype=F)

    def fn(p):
        q = np.abs((p - c) @ m) - h
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r
    e = np.abs(m) @ (h + r)
    return Prim(fn, c - e, c + e)


def cono(a, b, ra, rb, achata=(1, 1, 1)):
    """Cápsula de dos radios. `achata` la comprime por eje alrededor de su centro."""
    a, b, s = V(*a), V(*b), V(*achata)
    m = (a + b) / 2
    A, B = (a - m) / s + m, (b - m) / s + m
    ba = B - A
    l2 = max(float(ba @ ba), 1e-9)
    rr = ra - rb
    a2 = l2 - rr * rr
    il2 = 1 / l2

    def fn(p):
        q = (p - m) / s + m
        pa = q - A
        y = pa @ ba
        z = y - l2
        x2 = ((pa * l2 - y[:, None] * ba) ** 2).sum(axis=1)
        y2, z2 = y * y * l2, z * z * l2
        if a2 <= 0:
            d1 = np.linalg.norm(q - A, axis=1) - ra
            d2 = np.linalg.norm(q - B, axis=1) - rb
            return np.minimum(d1, d2) * s.min()
        k = np.sign(rr) * rr * rr * x2
        d = (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - ra
        d = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - rb, d)
        d = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - ra, d)
        return d * s.min()
    lo = np.minimum(a - ra * s, b - rb * s)
    hi = np.maximum(a + ra * s, b + rb * s)
    return Prim(fn, lo, hi)


def curva(puntos, n=8):
    """Catmull-Rom sobre filas de cualquier dimensión (posición y radio juntos)."""
    p = np.asarray(puntos, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    r = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
            r.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    r.append(p[-2])
    return np.array(r)


def tubo(puntos, n=6, achata=(1, 1, 1)):
    """Tubo de radio variable por puntos (x, y, z, radio)."""
    c = curva(puntos, n) if n > 1 else np.asarray(puntos, float)
    c[:, 3] = np.maximum(c[:, 3], 0.001)
    partes = [cono(p[:3], q[:3], p[3], q[3], achata) for p, q in zip(c, c[1:])]

    def fn(p):
        d = np.full(len(p), 1e3, F)
        for x in partes:
            d = np.minimum(d, x.fn(p))
        return d
    return Prim(fn, np.min([x.lo for x in partes], axis=0), np.max([x.hi for x in partes], axis=0))


def toro(c, R, r, giro=None, achata=1.0):
    c = V(*c)
    m = rot(*giro) if giro else np.eye(3, dtype=F)

    def fn(p):
        q = (p - c) @ m
        a = np.hypot(q[:, 0], q[:, 1] / achata) - R
        return np.hypot(a, q[:, 2]) - r
    return Prim(fn, c - R - r, c + R + r)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


class Escultura:
    def __init__(self, nombre, paso=0.0045):
        self.nombre, self.paso, self.ops = nombre, paso, []

    def sumar(self, prim, tinte='#ffffff', k=0.03, rugosidad=0.6, par=False):
        for p in ([prim, prim.espejo()] if par else [prim]):
            self.ops.append(('+', p, color(tinte), k, rugosidad))
        return self

    def restar(self, prim, k=0.01, par=False):
        for p in ([prim, prim.espejo()] if par else [prim]):
            self.ops.append(('-', p, None, k, None))
        return self

    def capa(self, zona, grosor, tinte, rugosidad=0.8, k=0.004):
        """Tela o arnés: un grosor sobre lo ya esculpido, solo dentro de `zona`."""
        self.ops.append(('capa', zona, color(tinte), k, rugosidad, grosor))
        return self

    def distancia(self, p):
        """Distancia exacta en puntos sueltos."""
        p = np.atleast_2d(np.asarray(p, F))
        d = np.full(len(p), 1e3, F)
        for op in self.ops:
            d = self._aplicar(op, d, op[1].fn(p))
        return d

    @staticmethod
    def _aplicar(op, d, x):
        k = op[3]
        if op[0] == '+':
            return smin(d, x, k)
        if op[0] == '-':
            return -smin(-d, x, k)
        return np.minimum(d, -smin(-(d - op[5]), -x, k))

    def tocar(self, desde, hacia, hundir=0.0):
        """Punto de la superficie al que llega un rayo; sirve para apoyar ojos, borlas y correas."""
        p, v = V(*desde), V(*hacia)
        v = v / np.linalg.norm(v)
        for _ in range(160):
            d = float(self.distancia(p)[0])
            if abs(d) < 4e-4:
                break
            p = p + v * max(d, -0.02) * 0.8
        return p + v * hundir

    def malla(self, relieve=None, pintar=None, suavizar=2):
        """Convierte el campo en malla densa. `relieve(p, n)` desplaza; `pintar(p, n, col)` recolorea."""
        paso = self.paso
        suma = [o for o in self.ops if o[0] == '+']
        lo = np.min([o[1].lo for o in suma], axis=0) - 0.03
        hi = np.max([o[1].hi for o in suma], axis=0) + 0.03
        n = np.ceil((hi - lo) / paso).astype(int) + 1
        campo = np.full(n, 1.0, F)
        ejes = [lo[i] + np.arange(n[i], dtype=F) * paso for i in range(3)]
        for op in self.ops:
            margen = op[3] + 3 * paso + (op[5] if op[0] == 'capa' else 0)
            a = np.clip(np.floor((op[1].lo - margen - lo) / paso).astype(int), 0, n)
            b = np.clip(np.ceil((op[1].hi + margen - lo) / paso).astype(int) + 1, 0, n)
            if np.any(b <= a):
                continue
            # Por rebanadas, para no llenar la memoria.
            for x0 in range(a[0], b[0], 24):
                x1 = min(x0 + 24, b[0])
                g = np.stack(np.meshgrid(ejes[0][x0:x1], ejes[1][a[1]:b[1]], ejes[2][a[2]:b[2]], indexing='ij'), -1).reshape(-1, 3)
                s = (slice(x0, x1), slice(a[1], b[1]), slice(a[2], b[2]))
                viejo = campo[s]
                campo[s] = self._aplicar(op, viejo.reshape(-1), op[1].fn(g).astype(F)).reshape(viejo.shape)
        grid = openvdb.FloatGrid(1.0)
        grid.copyFromArray(np.clip(campo, -4 * paso, 4 * paso))
        del campo
        puntos, quads = grid.convertToQuads(isovalue=0.0)
        puntos = np.asarray(puntos, F) * paso + lo
        quads = np.asarray(quads)[:, ::-1]
        me = bpy.data.meshes.new(self.nombre)
        me.from_pydata([], [], [])
        me.vertices.add(len(puntos))
        me.vertices.foreach_set('co', puntos.ravel())
        me.loops.add(quads.size)
        me.loops.foreach_set('vertex_index', quads.ravel().astype(np.int32))
        me.polygons.add(len(quads))
        me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
        me.update(calc_edges=True)
        me.validate()
        ob = bpy.data.objects.new(self.nombre, me)
        bpy.context.scene.collection.objects.link(ob)
        if suavizar:
            relajar(ob, suavizar)
        me = ob.data
        p, nor = leer(ob)
        # Volumen hacia afuera.
        if float(self.distancia(p[:1] + nor[:1] * 0.004)[0]) < float(self.distancia(p[:1] - nor[:1] * 0.004)[0]):
            me.flip_normals()
            p, nor = leer(ob)
        col, rug = self._color(p)
        if relieve is not None:
            p = p + nor * np.asarray(relieve(p, nor), F)[:, None]
            me.vertices.foreach_set('co', p.astype(F).ravel())
            me.update()
        if pintar is not None:
            r = pintar(p, nor, col, rug)
            if r is not None:
                col, rug = r
        tenir(ob, col, rug)
        liso(ob)
        return ob

    def _color(self, p):
        """Color de cada punto según el volumen más cercano, con transición corta."""
        n = len(p)
        num, den, rug = np.zeros((n, 3), F), np.zeros(n, F), np.zeros(n, F)
        d_acum = np.full(n, 1e3, F)
        for op in self.ops:
            x = op[1].fn(p)
            if op[0] == '+':
                w = np.exp(-np.clip(np.abs(x) / 0.006, 0, 40))
                num += op[2] * w[:, None]
                rug += op[4] * w
                den += w
                d_acum = smin(d_acum, x, op[3])
            elif op[0] == '-':
                d_acum = -smin(-d_acum, x, op[3])
            else:
                dentro = (x < 0.002) & (d_acum > op[5] * 0.35)
                num[dentro] = op[2]
                den[dentro] = 1
                rug[dentro] = op[4]
                d_acum = np.minimum(d_acum, np.maximum(d_acum - op[5], x))
        den = np.maximum(den, 1e-12)
        return num / den[:, None], rug / den


# ───────────────────────── Mallas

def leer(ob):
    me = ob.data
    n = len(me.vertices)
    p = np.empty(n * 3, F)
    me.vertices.foreach_get('co', p)
    nor = np.empty(n * 3, F)
    me.vertex_normals.foreach_get('vector', nor)
    return p.reshape(-1, 3), nor.reshape(-1, 3)


def relajar(ob, veces, factor=0.5):
    m = ob.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = factor, veces
    aplicar(ob)


def aplicar(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    viejo = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(viejo)


def liso(ob, v=True):
    ob.data.polygons.foreach_set('use_smooth', np.full(len(ob.data.polygons), v))
    ob.data.update()


def tenir(ob, col, rug=None):
    """Guarda color (lineal) y rugosidad por vértice."""
    me = ob.data
    n = len(me.vertices)
    c = np.ones((n, 4), F)
    c[:, :3] = np.clip(col, 0, 1)
    if rug is not None:
        c[:, 3] = np.clip(rug, 0.02, 1)
    a = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', c.ravel())


def metal(ob, valor=1.0):
    me = ob.data
    a = me.attributes.get('Met') or me.attributes.new('Met', 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.full(len(me.vertices), valor, F))
    return ob


def pintar(ob, tinte, rugosidad=0.6, fn=None):
    p, n = leer(ob)
    col = np.tile(color(tinte), (len(p), 1))
    rug = np.full(len(p), rugosidad, F)
    if fn:
        r = fn(p, n, col, rug)
        if r is not None:
            col, rug = r
    tenir(ob, col, rug)
    return ob


def objeto(nombre, bm):
    me = bpy.data.meshes.new(nombre)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def esfera(nombre, c, r, tinte, rugosidad=0.6, seg=32, giro=None, relieve=None, fn=None):
    r = V(*r) if np.ndim(r) else V(r, r, r)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=1)
    ob = objeto(nombre, bm)
    p, _ = leer(ob)
    m = rot(*giro) if giro else np.eye(3, dtype=F)
    q = (p * r) @ m.T + V(*c)
    if relieve is not None:
        q = q + ((p / r) @ m.T / np.linalg.norm(p / r, axis=1, keepdims=True)) * np.asarray(relieve(q), F)[:, None]
    ob.data.vertices.foreach_set('co', q.astype(F).ravel())
    ob.data.update()
    liso(ob)
    return pintar(ob, tinte, rugosidad, fn)


def cable(nombre, puntos, tinte, rugosidad=0.7, lados=10, n=8, relieve=None, fn=None, cerrar=False):
    """Tubo como malla directa: juncos, sogas, correas, radios. Puntos (x, y, z, radio)."""
    c = curva(puntos, n) if n > 1 else np.asarray(puntos, float)
    p, r = c[:, :3], np.maximum(c[:, 3], 1e-4)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    ref = np.array([0, 0, 1.0]) if abs(t[0][2]) < 0.9 else np.array([1.0, 0, 0])
    u = np.cross(t[0], ref)
    u /= np.linalg.norm(u)
    vs = []
    for i in range(len(p)):
        u = u - t[i] * (u @ t[i])
        u /= np.linalg.norm(u) + 1e-12
        w = np.cross(t[i], u)
        a = np.linspace(0, 2 * math.pi, lados, endpoint=False)
        radio = r[i] if relieve is None else r[i] + relieve(i / (len(p) - 1), a)
        vs.append(p[i] + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) * np.reshape(radio, (-1, 1)))
    vs = np.vstack(vs)
    caras = []
    for i in range(len(p) - 1):
        for j in range(lados):
            k = (j + 1) % lados
            caras.append((i * lados + j, i * lados + k, (i + 1) * lados + k, (i + 1) * lados + j))
    if not cerrar:
        caras += [tuple(range(lados))[::-1], tuple((len(p) - 1) * lados + j for j in range(lados))]
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs.tolist(), [], caras)
    me.update()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    liso(ob)
    return pintar(ob, tinte, rugosidad, fn)


def pieza(nombre, medio, c, tinte, rugosidad=0.5, bisel=0.01, giro=None, seg=3, fn=None):
    """Caja biselada."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts:
        v.co = Vector(v.co[i] * medio[i] for i in range(3))
    if bisel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bisel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    ob = objeto(nombre, bm)
    m = rot(*giro) if giro else np.eye(3, dtype=F)
    p, _ = leer(ob)
    ob.data.vertices.foreach_set('co', (p @ m.T + V(*c)).astype(F).ravel())
    ob.data.update()
    liso(ob)
    return pintar(ob, tinte, rugosidad, fn)


def torno(nombre, perfil, tinte, rugosidad=0.5, seg=64, c=(0, 0, 0), giro=None, fn=None, relieve=None):
    """Gira un perfil de puntos (radio, altura) alrededor de Z."""
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    pf = np.asarray(perfil, float)
    vs = np.stack([np.outer(pf[:, 0], np.cos(a)), np.outer(pf[:, 0], np.sin(a)), np.repeat(pf[:, 1:2], seg, 1)], -1).reshape(-1, 3)
    caras = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j)
             for i in range(len(pf) - 1) for j in range(seg)]
    me = bpy.data.meshes.new(nombre)
    if relieve is not None:
        vs = relieve(vs)
    m = rot(*giro) if giro else np.eye(3, dtype=F)
    me.from_pydata((vs @ m.T + np.asarray(c)).tolist(), [], caras)
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    liso(ob)
    return pintar(ob, tinte, rugosidad, fn)


def unir(nombre, obs):
    obs = [o for o in obs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    obs[0].name = obs[0].data.name = nombre
    return obs[0]


def pompon(nombre, c, r, tinte, semilla=0):
    """Borla de lana: esfera con hebras."""
    def hebras(q):
        d, _ = celulas(q + semilla, 9 / r * 0.32)
        return (0.45 - d) * r * 0.55
    base = color(tinte)

    def tono(p, n, col, rug):
        d, _ = celulas(p + semilla, 9 / r * 0.32)
        return base * (0.55 + 0.75 * (1 - np.clip(d, 0, 1)))[:, None], rug
    return esfera(nombre, c, r, tinte, 0.95, 40, relieve=hebras, fn=tono)


def borla(nombre, c, largo, r, tinte, hacia=(0, 0, -1), hebras=9, semilla=0):
    """Fleco colgante de hebras de lana con su nudo."""
    g = np.random.default_rng(semilla)
    c, h = np.asarray(c, float), np.asarray(hacia, float)
    h = h / np.linalg.norm(h)
    u = np.cross(h, [0.3, 1, 0.2])
    u /= np.linalg.norm(u)
    w = np.cross(h, u)
    obs = [esfera(nombre + 'n', c, r * 0.62, tinte, 0.9, 16)]
    for i in range(hebras):
        a = 2 * math.pi * i / hebras + g.uniform(-0.2, 0.2)
        d = u * math.cos(a) + w * math.sin(a)
        l = largo * g.uniform(0.85, 1.08)
        obs.append(cable(f'{nombre}h', [(*c, r * 0.3), (*(c + h * l * 0.45 + d * r * 0.75), r * 0.34), (*(c + h * l + d * r * 0.95), r * 0.2)],
                         tinte, 0.95, 6, 4))
    return unir(nombre, obs)


# ───────────────────────── Peana

RADIO_PEANA, ALTO_PEANA = 0.40, 0.085


def peana(suelo='#6f6a3d', suelo2='#8b7a4a', rugosidad=0.95, relieve=0.006, agua=False, tablas=False):
    """Base torneada. Devuelve la madera, el aro que toma el color del jugador y el suelo de la escena."""
    R, H = RADIO_PEANA, ALTO_PEANA
    madera = torno('Madera', [(0, 0), (R * .97, 0), (R, .006), (R * 1.005, .014), (R * .985, .022), (R * .955, .026),
                              (R * .95, .030)], '#3a1d10', 0.35, 96)
    laton = torno('Laton', [(R * .95, .029), (R * .968, .031), (R * .974, .0345), (R * .968, .038), (R * .95, .040)], '#d9a441', 0.25, 96)
    aro = torno('Aro', [(R * .945, .038), (R * .957, .042), (R * .957, .066), (R * .945, .071), (R * .92, .0735)], '#ffffff', 0.28, 96)
    laton2 = torno('Laton2', [(R * .925, .071), (R * .925, .0775), (R * .905, .081), (R * .885, .0775), (R * .885, .068)], '#d9a441', 0.25, 96)
    c1, c2 = color(suelo), color(suelo2)

    def bulto(v):
        r = np.hypot(v[:, 0], v[:, 1]) / (R * .888)
        cae = np.clip(1 - r ** 6, 0, 1)
        v[:, 2] += (fbm(v * V(1, 1, 0), 9, 4) * relieve + (0.004 if relieve else 0.002)) * cae
        if tablas:
            v[:, 2] -= .003 * suave(.06, .0, np.abs((v[:, 0] / .105) % 1 - .5)) * cae
        return v

    def tono(p, n, col, rug):
        rg = np.full(len(p), rugosidad, F)
        if tablas:
            i = np.floor(p[:, 0] / .105 + .5)
            q = p * V(9, .30, 1) + (i * 3.7)[:, None]
            veta = suave(.3, 0, np.abs(np.sin((q[:, 0] * 2 + fbm(q, 1.3, 3) * 3) * 3)))[:, None]
            c = c1 * (1 - veta) * (1 + .22 * np.sin(i * 5.1))[:, None] + c2 * .55 * veta
            return c * (1 - .8 * suave(.05, .02, np.abs((p[:, 0] / .105) % 1 - .5))[:, None]), rg
        t = suave(-0.35, 0.45, fbm(p, 14, 4))[:, None]
        c = (c1 * (1 - t) + c2 * t) * (0.82 + 0.36 * suave(-0.5, 0.5, ruido(p, 70)))[:, None]
        if agua:
            _, b = celulas(p + .02 * fbm(p, 12, 3)[:, None], 15)
            e = suave(.10, .02, b) * suave(-.15, .35, fbm(p, 7, 3)) * .8
            c = c * (1 - e[:, None]) + color('#e9f5f2') * e[:, None]
            rg = rg + .5 * e
        return c, rg
    aros = [(R * .888 * i / 44, .0745) for i in range(45)]
    tierra = torno('Suelo', aros, suelo, rugosidad, 128, fn=None, relieve=bulto)
    pintar(tierra, suelo, rugosidad, tono)
    return {'madera': madera, 'laton': unir('Laton', [laton, laton2]), 'aro': aro, 'suelo': tierra}


# ───────────────────────── Detalles compartidos

Z0 = 0.078   # Altura del suelo sobre la peana.


def rejilla(nombre, P, tinte, rugosidad=0.6, cerrar_u=True, fn=None):
    """Superficie a partir de una rejilla de puntos (filas, columnas, 3)."""
    m, n = P.shape[:2]
    me = bpy.data.meshes.new(nombre)
    me.vertices.add(m * n)
    me.vertices.foreach_set('co', P.astype(F).ravel())
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n if cerrar_u else n - 1), indexing='ij')
    k = (j + 1) % n
    q = np.stack([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j], -1).reshape(-1, 4).astype(np.int32)
    me.loops.add(q.size)
    me.loops.foreach_set('vertex_index', q.ravel())
    me.polygons.add(len(q))
    me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    liso(ob)
    return pintar(ob, tinte, rugosidad, fn)


def ceñir(esc, centro, u, v, r, tinte, rugosidad=0.5, desde=0, hasta=360, n=30, lejos=0.3, fuera=0.5, lados=8):
    """Correa que rodea una escultura por el plano de `u` y `v`."""
    c, u, v = V(*centro), V(*u), V(*v)
    pts = []
    for a in np.radians(np.linspace(desde, hasta, n)):
        d = u * math.cos(a) + v * math.sin(a)
        d = d / np.linalg.norm(d)
        q = esc.tocar(c + d * lejos, -d) + d * r * fuera
        pts.append((*q, r))
    return cable('correa', pts, tinte, rugosidad, lados, 2)


def trazo(esc, rayos, r, tinte, rugosidad=0.5, fuera=0.5, n=4, lados=8):
    """Correa por varios puntos de la superficie, cada uno dado como (desde, hacia)."""
    pts = []
    for desde, hacia in rayos:
        h = V(*hacia) / np.linalg.norm(V(*hacia))
        pts.append((*(esc.tocar(desde, h) - h * r * fuera), r))
    return cable('trazo', pts, tinte, rugosidad, lados, n)


def matas(sitios, tinte='#b39a4a', alto=0.075, hojas=16, semilla=1):
    """Ichu: matas de pasto de puna."""
    g = np.random.default_rng(semilla)
    base = color(tinte)
    obs = []
    for x, y in sitios:
        for _ in range(hojas):
            a, l = g.uniform(0, 2 * math.pi), alto * g.uniform(.55, 1.15)
            d = V(math.cos(a), math.sin(a), 0)
            o = V(x, y, Z0 - .004) + d * g.uniform(0, .010)
            ap = g.uniform(.10, .55)
            h = cable('hoja', [(*o, .0028), (*(o + V(0, 0, l * .55) + d * l * ap * .3), .0024), (*(o + V(0, 0, l * (1 - ap * .35)) + d * l * ap), .0006)], tinte, .9, 4, 3)
            pintar(h, tinte, .9, lambda p, n, c, r, k=g.uniform(.65, 1.2): (base * k * (.6 + .55 * suave(Z0, Z0 + alto, p[:, 2]))[:, None], r))
            obs.append(h)
    return unir('matas', obs)


def piedras(sitios, tinte='#8b8378', semilla=2):
    g = np.random.default_rng(semilla)
    obs = []
    for x, y, r in sitios:
        obs.append(esfera('piedra', (x, y, Z0 + r * .25), (r * g.uniform(.8, 1.2), r * g.uniform(.8, 1.2), r * .7), tinte, .9, 20, (0, 0, g.uniform(0, 180)),
                          relieve=lambda q, r=r: fbm(q, .55 / r, 3) * r * .45,
                          fn=lambda p, n, c, k, t=g.uniform(.75, 1.15): (c * (t * (.85 + .3 * ruido(p, 60)))[:, None], k)))
    return unir('piedras', obs)


def mechones(lista, tinte, rugosidad=.7, lados=6, n=5, variar=.25, semilla=3):
    """Crin, lana y barbas: cada mechón es una lista de puntos (x, y, z, r). Todo en una sola malla."""
    g = np.random.default_rng(semilla)
    base = color(tinte)
    vs, caras, tonos, k0 = [], [], [], 0
    an = np.linspace(0, 2 * math.pi, lados, endpoint=False)
    ca, sa = np.cos(an)[:, None], np.sin(an)[:, None]
    for pts in lista:
        c = curva(pts, n) if n > 1 else np.asarray(pts, float)
        p, r = c[:, :3], np.maximum(c[:, 3], 1e-4)
        t = np.gradient(p, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
        u = np.cross(t[0], [0, 0, 1.0] if abs(t[0][2]) < .9 else [1.0, 0, 0])
        for i in range(len(p)):
            u = u - t[i] * (u @ t[i])
            u /= np.linalg.norm(u) + 1e-12
            vs.append(p[i] + (ca * u + sa * np.cross(t[i], u)) * r[i])
        m = len(p)
        i, j = np.meshgrid(np.arange(m - 1), np.arange(lados), indexing='ij')
        j1 = (j + 1) % lados
        caras.append(k0 + np.stack([i * lados + j, i * lados + j1, (i + 1) * lados + j1, (i + 1) * lados + j], -1).reshape(-1, 4))
        tonos.append(np.full(m * lados, 1 + g.uniform(-variar, variar)))
        k0 += m * lados
    vs, caras, tonos = np.concatenate(vs).astype(F), np.concatenate(caras).astype(np.int32), np.concatenate(tonos)
    me = bpy.data.meshes.new('mechones')
    me.vertices.add(len(vs))
    me.vertices.foreach_set('co', vs.ravel())
    me.loops.add(caras.size)
    me.loops.foreach_set('vertex_index', caras.ravel())
    me.polygons.add(len(caras))
    me.polygons.foreach_set('loop_start', np.arange(0, caras.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    ob = bpy.data.objects.new('mechones', me)
    bpy.context.scene.collection.objects.link(ob)
    liso(ob)
    tenir(ob, base * (tonos * (.88 + .2 * ruido(vs * V(1, 1, .3), 90)))[:, None], np.full(len(vs), rugosidad, F))
    return ob


def toro_malla(nombre, c, R, r, tinte, giro=None, rugosidad=.25, seg=24, lados=8):
    a, b = np.linspace(0, 2 * math.pi, seg, endpoint=False), np.linspace(0, 2 * math.pi, lados + 1)
    m = rot(*giro) if giro else np.eye(3, dtype=F)
    P = np.stack([(R + r * np.cos(b)[:, None]) * np.cos(a), (R + r * np.cos(b)[:, None]) * np.sin(a), np.repeat(r * np.sin(b)[:, None], seg, 1)], -1)
    return rejilla(nombre, P @ m.T + V(*c), tinte, rugosidad)


def orientar(ob, hacia):
    """Voltea la malla si mira al revés. `hacia(p)` da la dirección que debería tener cada punto."""
    p, n = leer(ob)
    if float(np.einsum('ij,ij->i', n, np.broadcast_to(hacia(p), p.shape)).mean()) < 0:
        ob.data.flip_normals()
    return ob


def normal_en(esc, q, e=.002):
    """Dirección hacia afuera de una escultura en un punto de su superficie."""
    q = V(*q)
    ejes = np.eye(3, dtype=F) * e
    v = esc.distancia(q + ejes) - esc.distancia(q - ejes)
    return v / (np.linalg.norm(v) + 1e-9)


def normales(esc, P, e=.002):
    """`normal_en` para muchos puntos a la vez."""
    P = np.asarray(P, F)
    g = np.stack([esc.distancia(P + V(*(e if k == i else 0 for k in range(3)))) - esc.distancia(P - V(*(e if k == i else 0 for k in range(3)))) for i in range(3)], 1)
    return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)


def ojo_vivo(esc, desde, hacia, r, iris, parpado, pupila='redonda', pestanas=0, abre=.66, hundir=.50, fibra='#000000', adelante=(0, -1, 0), semilla=0):
    """Ojo con iris de fibras, borde oscuro, párpados con grosor, línea húmeda, pestañas y reflejo."""
    q = esc.tocar(desde, hacia)
    nor = normal_en(esc, q)
    c = q - nor * r * hundir
    up = V(0, 0, 1) - nor * nor[2]
    up /= np.linalg.norm(up)
    lat = np.cross(up, nor)
    if lat @ V(*adelante) < 0:                                  # `lat` apunta siempre al hocico o al pico
        lat = -lat
    ci, cf = color(iris), color(fibra)
    g = np.random.default_rng(semilla)

    def pinta(p, n, col, rug):
        d = (p - c) / r
        a, b, f = d @ lat, d @ up, d @ nor
        rr, an = np.hypot(a, b), np.arctan2(b, a)
        hebras = .5 + .5 * np.sin(an * 46 + 3 * ruido(np.c_[np.cos(an), np.sin(an), rr * 2], 4))
        tono = ci * (.55 + .75 * suave(.10, .62, rr) * (.6 + .4 * hebras))[:, None]
        tono = tono * (1 - .55 * suave(.35, .1, rr))[:, None] + cf * .06
        borde = suave(.60, .74, rr)[:, None]
        tono = tono * (1 - borde) + color('#0a0503') * borde
        blanco = suave(.76, .84, rr)[:, None]
        tono = tono * (1 - blanco) + color('#5a3a2c') * blanco
        pu = (a / .36) ** 2 + (b / .19) ** 2 if pupila == 'horizontal' else (rr / .34) ** 2
        m = suave(1.12, .88, pu)[:, None]
        tono = tono * (1 - m) + color('#030202') * m
        tono = np.where((f < 0)[:, None], color('#2a130c'), tono)
        return tono, np.full(len(p), .035, F)
    obs = [esfera('ojo', c, r, iris, .035, 48, fn=pinta)]

    def arco(t0, t1, altura, grosor, tinte, rug, fuera=1.0, n=17):
        pts = []
        for t in np.linspace(t0, t1, n):
            x, y = math.cos(t) * 1.04, math.sin(t) * altura
            z = math.sqrt(max(1.09 - min(x * x + y * y, 1.0), .02)) * fuera
            afina = .45 + .55 * abs(math.sin(t))
            pts.append((*(c + (lat * x + up * y + nor * z) * r), grosor * r * afina))
        return cable('parpado', pts, tinte, rug, 9, 2)
    obs.append(arco(math.pi, 0, abre * 1.32, .34, parpado, .7, .93))                       # Arco de la ceja
    obs.append(arco(math.pi, 0, abre, .20, parpado, .6))
    obs.append(arco(-math.pi, 0, abre * .92, .15, parpado, .6))
    obs.append(arco(math.pi, 0, abre * .86, .075, '#120806', .25, 1.02))                    # Delineado
    obs.append(arco(-math.pi, 0, abre * .78, .055, '#b9705f', .06, 1.0))                    # Línea húmeda
    obs.append(esfera('lagrimal', c + (lat * 1.0 + nor * .30) * r, r * .13, '#a8584c', .08, 10))
    obs.append(esfera('brillo', c + (lat * .22 + up * .30 + nor * .93) * r, r * .105, '#ffffff', .05, 10))
    obs.append(esfera('brillo', c + (lat * -.20 - up * .24 + nor * .95) * r, r * .045, '#dfe9f2', .05, 8))
    for i in range(pestanas):
        t = math.pi * (.10 + .80 * i / max(pestanas - 1, 1))
        x, y = math.cos(t) * 1.02, math.sin(t) * abre
        b0 = c + (lat * x + up * y + nor * math.sqrt(max(1.12 - x * x - y * y, .05))) * r
        l = r * (.55 + .30 * math.sin(t)) * g.uniform(.85, 1.1)
        s = lat * x * .45 + nor * .75
        obs.append(cable('pestana', [(*b0, .040 * r), (*(b0 + (s * .55 + up * .05) * l), .030 * r), (*(b0 + (s * .85 + up * .45) * l), .006 * r)], '#0d0705', .5, 5, 4))
    return obs


def plumon(esc, puntos, baja, largo, ancho, tinte, semilla=0, levanta=.10, rugosidad=.7, variar=.16, puntas=None, barbas=9, malla=(13, 9)):
    """Capa de plumas sueltas sobre la superficie: cada una nace en un punto y cae según `baja(q, n)`."""
    g = np.random.default_rng(semilla)
    t, u = np.meshgrid(np.linspace(0, 1, malla[0]), np.linspace(-1, 1, malla[1]), indexing='ij')
    perfil = np.sin(np.pi * np.clip(.20 + .74 * t, 0, 1)) ** .55 * np.sqrt(np.clip(1 - np.clip((t - .72) / .28, 0, 1) ** 2, .001, 1))
    P_, C_, pend = [], [], []
    base = color(tinte)
    fin = color(puntas) if puntas else base * 1.25
    for q, n in zip(np.asarray(puntos, F), normales(esc, puntos)):
        d = V(*baja(q, n))
        d = d - n * (d @ n)
        d /= np.linalg.norm(d) + 1e-9
        d = d + np.cross(n, d) * g.normal(0, .16)
        d /= np.linalg.norm(d)
        w = np.cross(n, d)
        l, a = largo * g.uniform(.82, 1.18), ancho * g.uniform(.85, 1.15)
        eje = q + d * (t * l)[..., None]
        pend.append((eje, w, a, n, l, g.uniform(1 - variar, 1 + variar)))
    # Se despega un poco hacia la punta y sigue la curva del cuerpo.
    d0s = esc.distancia(np.concatenate([x[0].reshape(-1, 3) for x in pend])).reshape(len(pend), *t.shape)
    barba = np.sin((t * 1.0 + np.abs(u) * .45) * barbas * 6.28)
    for (eje, w, a, n, l, k), d0 in zip(pend, d0s):
        alza = .0012 + levanta * l * t ** 1.6 - d0
        P_.append(eje + w * (u * a * perfil)[..., None] + n * (alza + (1 - u ** 2) * a * .16 + .0004 * barba)[..., None])
        m = suave(.45, 1.0, t)[..., None]
        C_.append(((base * (1 - m) + fin * m) * (k * (.50 + .52 * t + .18 * np.exp(-(u / .10) ** 2) + .09 * barba))[..., None]).reshape(-1, 3))
    m, n = t.shape
    me = bpy.data.meshes.new('plumon')
    vs = np.concatenate([p.reshape(-1, 3) for p in P_]).astype(F)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij')
    cara = np.stack([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j], -1).reshape(-1, 4)
    caras = (cara[None] + np.arange(len(P_))[:, None, None] * m * n).reshape(-1, 4).astype(np.int32)
    me.vertices.add(len(vs))
    me.vertices.foreach_set('co', vs.ravel())
    me.loops.add(caras.size)
    me.loops.foreach_set('vertex_index', caras.ravel())
    me.polygons.add(len(caras))
    me.polygons.foreach_set('loop_start', np.arange(0, caras.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    ob = bpy.data.objects.new('plumon', me)
    bpy.context.scene.collection.objects.link(ob)
    liso(ob)
    tenir(ob, np.concatenate(C_), np.full(len(vs), rugosidad, F))
    if P_:
        p, nn = leer(ob)
        if float(np.mean([nn[k * m * n + m * n // 2] @ normal_en(esc, puntos[k]) for k in range(0, len(P_), max(1, len(P_) // 20))])) < 0:
            me.flip_normals()
    return ob


def repartir(esc, cuantos, dentro, lo, hi, separacion, semilla=0):
    """Puntos bien repartidos sobre la superficie, dentro de una zona."""
    g = np.random.default_rng(semilla)
    lo, hi = V(*lo), V(*hi)
    p = g.uniform(lo, hi, (cuantos * 60, 3)).astype(F)
    d = esc.distancia(p)
    p = p[np.abs(d) < .03]                                      # Solo los que ya están cerca
    for _ in range(4):                                          # Los acerca a la superficie
        d = esc.distancia(p)
        e = .003
        gr = np.stack([esc.distancia(p + V(*(e if k == i else 0 for k in range(3)))) - d for i in range(3)], 1)
        gr /= np.linalg.norm(gr, axis=1, keepdims=True) + 1e-9
        p = p - gr * d[:, None]
    p = p[(np.abs(esc.distancia(p)) < .002) & dentro(p)]
    r = []
    celda = {}
    for q in p:
        k = tuple((q / separacion).astype(int))
        cerca = [celda.get((k[0] + a, k[1] + b, k[2] + c)) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)]
        if all(o is None or np.linalg.norm(o - q) > separacion * .72 for o in cerca):
            celda[k] = q
            r.append(q)
        if len(r) >= cuantos:
            break
    return r


def rizos(esc, puntos, baja, largo, radio, tinte, semilla=0, vueltas=1.6, amplitud=.006, variar=.22):
    """Mechones de lana ensortijada pegados a la superficie. Pensados para grabarse en las texturas."""
    g = np.random.default_rng(semilla)
    P, N = np.asarray(puntos, F), normales(esc, puntos)
    t = np.linspace(0, 1, 9)
    D = np.stack([V(*baja(q, n)) for q, n in zip(P, N)]) + g.normal(0, .35, P.shape)
    D = D - N * np.einsum('ij,ij->i', D, N)[:, None]
    D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9
    W = np.cross(N, D)
    l, f0 = largo * g.uniform(.7, 1.25, len(P)), g.uniform(0, 6.28, len(P))
    C = P[:, None] + D[:, None] * (l[:, None] * t)[..., None]
    C = C - N[:, None] * esc.distancia(C.reshape(-1, 3)).reshape(len(P), 9)[..., None]
    A = f0[:, None] + t * vueltas * 6.28
    C = C + W[:, None] * (np.cos(A) * amplitud * (.5 + t))[..., None] + N[:, None] * (.0055 + np.sin(A) * amplitud * .55)[..., None]
    r = np.broadcast_to(radio * (1 - .72 * t ** 2), A.shape)
    return mechones(list(np.concatenate([C, r[..., None]], -1)), tinte, .95, 6, 2, variar, semilla)
