"""Torito de Pucará: cerámica vidriada, con asa, gola, lengua y espirales de engobe."""
import numpy as np
from escultor import *

BARRO = '#efe0bf'
SUELO = dict(suelo='#8a4a2a', suelo2='#a5603a', relieve=0.004, rugosidad=.7)
CAMARA = dict(mira=(0, 0, .47), dist=2.6)
RETRATO = dict(mira=(0, 0, .48), dist=2.5)


def hacer():
    a = Escultura('Torito', 0.0043)
    h = lambda p: (p[0], p[1] + .045, p[2] + Z0, *p[3:])
    T = lambda *ps: [h(p) for p in ps]
    e = lambda c, r, k=.05, t=BARRO, par=False, g=None: a.sumar(elip(h(c), r, g), t, k, .13, par)
    e((0, .060, .395), (.182, .235, .172))
    e((0, .190, .400), (.165, .130, .165))
    e((0, -.105, .430), (.165, .150, .180))
    e((0, -.180, .520), (.130, .115, .150), .06)
    e((0, -.262, .620), (.100, .105, .098), .04)
    a.sumar(tubo(T((0, -.285, .595, .080), (0, -.350, .565, .068), (0, -.392, .552, .058)), 4, (1.08, 1, .92)), BARRO, .03, .13)
    # Patas cortas
    for y in (-.130, .195):
        a.sumar(tubo(T((.105, y, .330, .088), (.118, y, .170, .068), (.122, y - .004, .055, .060), (.123, y - .006, .010, .064)), 5), BARRO, .05, .13, par=True)
        a.restar(cono(h((.123, y - .080, .010)), h((.122, y - .066, .060)), .006, .003), .01, par=True)
    # Boca abierta, ollares, lengua
    a.restar(tubo(T((-.052, -.430, .528, .010), (0, -.462, .520, .014), (.052, -.430, .528, .010)), 5), .012)
    a.restar(elip(h((.024, -.452, .572)), (.0095, .012, .0085)), .008, par=True)
    e((0, -.050, .608), (.052, .050, .020), .03)
    # Cuernos, orejas y rabo
    a.sumar(tubo(T((.058, -.235, .688, .032), (.116, -.235, .722, .028), (.150, -.262, .782, .019), (.140, -.292, .846, .006)), 6), '#4a2413', .014, .16, par=True)
    a.sumar(tubo(T((.080, -.215, .642, .018), (.130, -.205, .632, .026), (.176, -.212, .612, .010)), 5, (1, .55, 1)), BARRO, .016, .13, par=True)
    a.restar(tubo(T((.105, -.232, .638, .006), (.140, -.226, .630, .012), (.164, -.224, .618, .004)), 4, (1, .8, 1)), .008, par=True)
    a.sumar(tubo(T((0, .305, .470, .028), (0, .356, .540, .023), (.030, .330, .612, .020), (.080, .250, .618, .019), (.108, .185, .585, .022), (.112, .150, .555, .012)), 6), BARRO, .018, .13)
    # Asa y gollete del lomo
    a.sumar(tubo(T((0, -.030, .580, .020), (0, .000, .672, .019), (0, .070, .700, .019), (0, .130, .650, .019), (0, .145, .565, .021)), 6, (1.35, 1, 1)), BARRO, .018, .13)
    a.sumar(cono(h((0, -.062, .590)), h((0, -.074, .668)), .036, .031), BARRO, .016, .13)
    a.sumar(toro(h((0, -.076, .676)), .031, .0085, (-8, 0, 0)), BARRO, .006, .13)
    a.restar(cono(h((0, -.078, .69)), h((0, -.066, .62)), .024, .020), .004)

    def espiral(y, z, cy, cz, R, vueltas, giro=1):
        dy, dz = (y - cy) * giro, z - cz
        r, th = np.hypot(dy, dz), np.arctan2(dz, dy) / (2 * np.pi)
        f = (r / R * vueltas - th) % 1
        return np.where(r < R, np.abs(f - .5) * 2 * R / vueltas, 1)      # Distancia aproximada al trazo

    capas = {}

    def dibujo(p, n):
        """Devuelve cuánto hay de cada engobe en cada punto."""
        x, y, z = p[:, 0], p[:, 1] - .045, p[:, 2] - Z0
        lado = np.abs(n[:, 0]) > .30
        tr = .0075
        marron = np.zeros(len(p), F)
        # Espiral grande del costado, menor en anca y paleta
        d = np.minimum(espiral(y, z, .055, .400, .115, 3.2), np.minimum(espiral(y, z, .232, .400, .062, 2.2, -1), espiral(y, z, -.128, .385, .066, 2.2)))
        d = np.where(lado, d, 1)
        marron = np.maximum(marron, suave(.0165, .0125, d) * (d < .5))
        for cy, cz, R in ((.055, .400, .118), (.232, .400, .066), (-.128, .385, .070)):
            r = np.hypot(y - cy, z - cz)
            marron = np.maximum(marron, lado * suave(tr, tr * .55, np.abs(r - R)))
        # Puntos alrededor de la espiral grande
        rojo = np.zeros(len(p), F)
        for i in range(18):
            an = 2 * np.pi * i / 18
            r = np.hypot(y - .055 - .143 * np.cos(an), z - .400 - .143 * np.sin(an))
            rojo = np.maximum(rojo, lado * suave(.0105, .0080, r))
        # Bandas de las patas, cuello y hocico
        verde = np.maximum(suave(.007, .004, np.abs(z - .135)), suave(.007, .004, np.abs(z - .165))) * (z < .3)
        zig = np.abs(((np.arctan2(p[:, 1] - .045 - np.where(y > .03, .195, -.130), np.abs(x) - .12) / np.pi * 5) % 1) - .5) * .045
        rojo = np.maximum(rojo, suave(.0065, .004, np.abs(z - .088 - zig)) * (z < .125))
        marron = np.maximum(marron, suave(.030, .024, z))
        lomo = suave(.036, .031, np.abs(x)) * (n[:, 2] > .2) * (y > .16) * (z > .45) * (z < .60)
        rojo = np.maximum(rojo, lomo * suave(.35, .5, np.abs((y * 24) % 1 - .5) * 2))
        # Gota de engobe chorreado bajo el lomo: el gesto típico del vidriado
        goteo = .505 + .030 * np.sin(y * 46) + .018 * np.sin(y * 97 + 1)
        ocre = suave(-.004, .004, z - goteo) * (z < .60) * (y > -.02) * (y < .36) * (1 - lomo)
        cara = np.hypot(x / 1.0, (z - .655) / 1.25)
        ocre = np.maximum(ocre, suave(.040, .035, cara) * (y < -.25) * (n[:, 1] < -.1))
        capas.update(marron=marron, rojo=rojo, verde=verde, ocre=ocre)
        return capas

    def relieve(p, n):
        d = dibujo(p, n)
        engobe = np.maximum.reduce([d['marron'], d['rojo'], d['verde']])
        dedos = .0022 * fbm(p, 9, 3)
        return engobe * .0042 + d['ocre'] * .0020 + dedos + .0004 * ruido(p, 120)

    def pinta(p, n, col, rug):
        x, y, z = p[:, 0], p[:, 1] - .045, p[:, 2] - Z0
        base = col * (.86 + .22 * fbm(p, 10, 4))[:, None]
        # Barro que asoma donde el vidriado queda fino
        t = suave(.25, .55, fbm(p + 3, 16, 4))[:, None] * .30
        base = base * (1 - t) + color('#b5673a') * t
        for clave, tinte in (('ocre', '#d08426'), ('marron', '#5c2512'), ('verde', '#2f7a58'), ('rojo', '#b0281d')):
            k = (capas[clave] * (.86 + .14 * suave(-.4, .2, ruido(p, 55))))[:, None]
            base = base * (1 - k) + color(tinte) * k
        boca = (np.hypot(y + .435, z - .524) < .026) & (np.abs(x) < .06)
        base[boca] = color('#5a150f') * .8
        cuerno = suave(.71, .80, z) * (np.abs(x) > .06)
        base = base * (1 - cuerno * .5)[:, None]
        d, _ = celulas(p, 34)
        grieta = suave(.04, .0, _)[:, None] * .16                         # Craquelado del vidriado
        return base * (1 - grieta), np.clip(rug + .05 * ruido(p, 20) + .22 * (z < .02), .06, 1)
    cuerpo = a.malla(relieve, pinta)

    obs = []
    for lado in (-1, 1):
        q = a.tocar(h((lado * .22, -.330, .655)), (-lado, .42, -.05))
        nor = V(lado * .86, -.50, .10)
        obs.append(esfera('ojo', q - nor * .004, .0290, '#f6efe0', .08, 32,
                          fn=lambda p, n, c, r, q=q, nor=nor: (np.where((np.einsum('ij,j->i', (p - q + nor * .004) / .029, nor / np.linalg.norm(nor)) > .80)[:, None], color('#140a08'), c), r)))
        for R, r, t in ((.0305, .0060, '#5c2512'), (.0405, .0045, '#b0281d')):
            u = np.cross(nor, [0, 0, 1])
            u /= np.linalg.norm(u)
            w = np.cross(u, nor / np.linalg.norm(nor))
            pts = [(*(q + nor * .002 + (u * np.cos(k) + w * np.sin(k)) * R - nor * (.004 if R > .035 else 0)), r) for k in np.linspace(0, 2 * np.pi, 25)]
            obs.append(cable('orbita', pts, t, .13, 8, 2))
        obs.append(esfera('brillo', q + nor * .0245 + V(0, 0, .010), .0040, '#ffffff', .1, 8))
        # Aretes de flor en la paleta
    def flor(c, nor, R, tinte, centro, petalos=8):
        nor = V(*nor) / np.linalg.norm(nor)
        u = np.cross(nor, [0.01, 0, 1])
        u /= np.linalg.norm(u)
        w = np.cross(u, nor)
        r = []
        for i in range(petalos):
            k = 2 * np.pi * i / petalos
            r.append(esfera('petalo', c + (u * np.cos(k) + w * np.sin(k)) * R * .62 + nor * .002, (R * .36,) * 3, tinte, .13, 14))
        r.append(esfera('centro', c + nor * .006, R * .34, centro, .13, 14))
        return r
    q = a.tocar(h((0, -.60, .690)), (0, 1, -.10))
    obs += flor(q, (0, -.9, .35), .030, '#b0281d', '#f0b429')
    for lado in (-1, 1):
        for y, z in ((.150, .515), (-.035, .515)):
            q = a.tocar(h((lado * .32, y, z)), (-lado, 0, -.25))
            obs += flor(q, (lado * .9, 0, .4), .026, '#2f7a58' if y > 0 else '#b0281d', '#f6efe0')
    # Gola rizada
    pts = []
    for k in np.linspace(0, 2 * np.pi, 121):
        d = V(np.sin(k), .77 * np.cos(k), .64 * np.cos(k))      # Plano perpendicular al cuello
        q = a.tocar(V(*h((0, -.222, .553))) + d * (.150 if np.cos(k) > .35 else .34), -d)
        pts.append((*(q + d * (.007 + .0055 * np.sin(k * 22)) + V(0, .006 * np.cos(k * 22), 0)), .0098))
    obs.append(cable('gola', pts, '#d08426', .13, 9, 2, fn=lambda p, n, c, r: (c * (.8 + .35 * suave(-.4, .4, ruido(p, 40)))[:, None], r)))
    # Lengua hacia arriba
    obs.append(cable('lengua', T((0, -.405, .520, .016), (0, -.462, .518, .020), (0, -.488, .546, .019), (0, -.480, .582, .012)), '#b0281d', .12, 14, 7))
    return [(cuerpo, 12500), (unir('Adornos', obs), 7500)]
