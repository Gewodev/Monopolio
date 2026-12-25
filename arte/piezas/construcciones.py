"""Casa de adobe con teja y casona con balcón de cajón. El techo es gris claro: el juego lo tiñe con el color del grupo."""
import numpy as np
from escultor import *
from cajon import veta

CAL, ADOBE, MADERA, TEJA = '#f1e6d0', '#a9764a', '#5a2f16', '#f4f0ea'


def tejado(nombre, ancho, fondo, alto, base, filas, columnas, vuelo=.05, grosor=.022, y0=0.0, x0=0.0):
    """Dos aguas de tejas curvas traslapadas, con cumbrera. Cae hacia ±Y."""
    obs = []
    W, D = ancho / 2 + vuelo, fondo / 2 + vuelo
    baja = alto / (fondo / 2)
    m, n = filas * 9, columnas * 12
    for lado in (-1, 1):
        s, u = np.meshgrid(np.linspace(0, 1, m), np.linspace(-1, 1, n), indexing='ij')
        fila = np.floor(s * filas * .9999)
        dentro = s * filas - fila
        col = (u + 1) / 2 * columnas
        onda = np.abs(np.sin(np.pi * col)) ** .75                      # Lomo de cada teja
        azar = np.sin(np.floor(col) * 12.9 + fila * 78.2 + lado) * 43758.5
        azar = azar - np.floor(azar)
        z = base + alto - s * D * baja + grosor * (.95 * onda + .85 * dentro) + .004 * azar
        P = np.stack([x0 + u * W, y0 + lado * s * D, z], -1)
        if lado < 0:
            P = P[:, ::-1]
        luz = (.58 + .42 * onda) * (.80 + .20 * dentro) * (.84 + .28 * azar)
        if lado < 0:
            luz = luz[:, ::-1]
        t = color(TEJA)
        obs.append(rejilla(nombre, P, TEJA, .75, False, lambda p, nn, c, r, luz=luz: ((t * luz.ravel()[:, None]) * (.93 + .14 * ruido(p, 40))[:, None], r)))
        # Canto y cara de abajo
        Q = P.copy()
        Q[..., 2] = base + alto - s * D * baja - .010
        obs.append(rejilla(nombre, Q[:, ::-1], TEJA, .9, False, lambda p, nn, c, r: (c * .35, r)))
        borde = np.stack([P[-1], Q[-1]], 0)
        obs.append(rejilla(nombre, borde, TEJA, .8, False, lambda p, nn, c, r: (c * .55, r)))
        for k in (0, -1):
            obs.append(rejilla(nombre, np.stack([P[:, k], Q[:, k]], 1), TEJA, .8, False, lambda p, nn, c, r: (c * .6, r)))
    for i in range(columnas):
        x = x0 - W + (i + .5) * 2 * W / columnas
        w = W / columnas
        obs.append(cable(nombre, [(x - w * 1.12, y0, base + alto + grosor * .8, grosor * 1.15), (x + w * .95, y0, base + alto + grosor * .95, grosor * 1.32)], TEJA, .75, 10, 2,
                         fn=lambda p, nn, c, r, k=.85 + .2 * np.sin(i * 7.1): (c * k * (.75 + .3 * nn[:, 2:3]), r)))
    # Malla ligera a medida: conserva la onda de las tejas en el alero sin romperse al aligerar.
    bajas = []
    for lado in (-1, 1):
        s_, u = np.meshgrid(np.linspace(0, 1, 3), np.linspace(-1, 1, columnas * 2 + 1), indexing='ij')
        lomo = (np.arange(columnas * 2 + 1) % 2)[None, :] * np.ones((3, 1))
        z = base + alto - s_ * D * baja + grosor * (.35 + 1.15 * lomo)
        P = np.stack([x0 + u * W, y0 + lado * s_ * D, z], -1)
        Q = P.copy()
        Q[..., 2] = base + alto - s_ * D * baja - .012
        aro = np.concatenate([P, Q[::-1]], 0)
        bajas.append(orientar(rejilla('b', aro, TEJA, .8, False), lambda p: V(0, 0, 1) * np.sign(p[:, 2:3] - (base + alto - np.abs(p[:, 1:2] - y0) * baja))))
        for k in (0, -1):
            bajas.append(orientar(rejilla('b', np.stack([P[:, k], Q[:, k]], 1), TEJA, .8, False), lambda p, k=k: V(-1 if k == 0 else 1, 0, 0)))
    bajas.append(cable('b', [(x0 - W, y0, base + alto + grosor * .85, grosor * 1.25), (x0 + W, y0, base + alto + grosor * .85, grosor * 1.25)], TEJA, .75, 8, 1))
    return unir(nombre, obs), unir(nombre + 'Baja', bajas)


def muro(col, p, n, zocalo):
    """Cal gastada que deja ver los adobes y un zócalo pintado."""
    z = p[:, 2]
    roto = suave(.22, .40, fbm(p + 2, 7, 4) + .35 * suave(.20, .0, z))
    u = np.where(np.abs(n[:, 0]) > np.abs(n[:, 1]), p[:, 1], p[:, 0])
    fila = np.floor(z / .052)
    junta = np.minimum(np.abs((z / .052) % 1 - .5) * 2, 1) > .82
    junta |= np.abs(((u / .11 + .5 * (fila % 2)) % 1) - .5) * 2 > .90
    ado = color(ADOBE) * (.80 + .3 * ruido(p, 26))[:, None] * np.where(junta, .55, 1)[:, None]
    cal = color(CAL) * (.90 + .14 * fbm(p, 11, 3))[:, None]
    escurre = suave(.1, .6, fbm(p * V(1, 1, .15), 22, 2))[:, None] * .20
    cal = cal * (1 - escurre) + color('#b79a72') * escurre
    cal = np.where((z < zocalo)[:, None], color('#8d3b26') * (.85 + .25 * ruido(p, 20))[:, None], cal)
    r = roto[:, None]
    return cal * (1 - r) + ado * r, roto, junta


def casa():
    a = Escultura('Muros', .0052)
    W, D, H = .40, .34, .42
    a.sumar(caja((0, 0, H / 2), (W, D, H / 2), .018), CAL, 0, .9)
    # Hastiales
    for s in (-1, 1):
        a.sumar(Prim(lambda p, s=s: np.maximum(np.maximum(np.abs(p[:, 0] - s * (W - .035)) - .035, H - .02 - p[:, 2]), (np.abs(p[:, 1]) * .235 / D + p[:, 2] - H - .235) * .82),
                     V(s * (W - .035) - .035, -D, H - .02), V(s * (W - .035) + .035, D, H + .24)), CAL, 0, .9)
    a.restar(caja((-.10, -D, .15), (.082, .035, .165), .008), .002)
    a.restar(caja((.20, -D, .235), (.070, .030, .065), .006), .002)
    a.restar(caja((W, .02, .235), (.030, .070, .065), .006), .002)
    a.restar(caja((-W, .02, .235), (.030, .070, .065), .006), .002)

    def relieve(p, n):
        _, roto, junta = muro(None, p, n, .075)
        return .0045 * fbm(p, 9, 3) - roto * .007 - roto * junta * .005
    muros = a.malla(relieve, lambda p, n, c, r: (muro(c, p, n, .075)[0], r), 1)
    obs = []
    # Puerta de tablones con clavos y umbral de piedra
    obs.append(pieza('puerta', (.076, .010, .150), (-.10, -D + .018, .150), MADERA, .6, .004,
                     fn=lambda p, n, c, r: (veta(p, '#2f6f73', '#143d42') * np.where(np.abs((p[:, 0] / .038) % 1 - .5) < .06, .35, 1)[:, None], r)))
    for z in (.07, .15, .23):
        for x in (-.155, -.10, -.045):
            obs.append(metal(esfera('clavo', (x, -D + .006, z), .0065, '#c99a3c', .35, 10)))
    for c, m in (((-.10, -D - .004, .330), (.112, .020, .018)), ((.20, -D - .004, .312), (.092, .018, .014))):
        obs.append(pieza('dintel', m, c, MADERA, .7, .006, fn=lambda p, n, c_, r: (veta(p * V(.12, 1, 8), '#6b3a1c', '#2e160a'), r)))
    obs.append(pieza('umbral', (.105, .035, .014), (-.10, -D - .025, .010), '#8b8378', .9, .006))
    # Ventanas con postigos abiertos y maceta de geranios
    for x, y, g in ((.20, -D + .016, 0), (W - .016, .02, 90), (-W + .016, .02, 90)):
        obs.append(pieza('vano', (.066, .006, .061), (x, y, .235), '#1a120e', .3, 0, (0, 0, g)))
        for k in (-1, 0, 1):
            d = V(k * .034, 0, 0) @ rot(0, 0, g).T
            obs.append(cable('reja', [(x + d[0], y + d[1] - .009 * (g == 0), .176, .0040), (x + d[0], y + d[1] - .009 * (g == 0), .294, .0040)], '#2a1a10', .6, 6, 1))
    for s in (-1, 1):
        obs.append(pieza('postigo', (.034, .006, .062), (.20 + s * .104, -D - .012, .235), '#2f6f73', .6, .003, (0, 0, s * 14),
                         fn=lambda p, n, c, r: (c * np.where(np.abs((p[:, 2] / .020) % 1 - .5) < .10, .45, 1)[:, None], r)))
    obs.append(pieza('jardinera', (.075, .018, .014), (.20, -D - .024, .156), '#a5502c', .8, .004))
    g = np.random.default_rng(3)
    for i in range(16):
        q = (.20 + g.uniform(-.066, .066), -D - .026 + g.uniform(-.014, .010), .178 + g.uniform(0, .020))
        obs.append(esfera('flor', q, .0105, ('#d3203a', '#3b7a30', '#e95a8d', '#3b7a30')[i % 4], .7, 8))
    # Cruz de techo entre dos toritos: protege la casa
    cz = H + .272
    obs.append(cable('cruz', [(0, 0, cz - .02, .0075), (0, 0, cz + .115, .0075)], '#d9d6cf', .5, 8, 1))
    obs.append(cable('cruz', [(-.036, 0, cz + .078, .0068), (.036, 0, cz + .078, .0068)], '#d9d6cf', .5, 8, 1))
    for s in (-1, 1):
        t = Escultura('torito', .0042)
        x = s * .082
        t.sumar(elip((x, 0, cz + .036), (.034, .020, .022)), '#c8622f', .01, .3)
        t.sumar(elip((x + s * .034, 0, cz + .050), (.017, .014, .014)), '#c8622f', .012, .3)
        for dx in (-.019, .019):
            t.sumar(cono((x + dx, 0, cz + .030), (x + dx, 0, cz + .001), .0095, .0085), '#c8622f', .008, .3)
        for dy in (-1, 1):
            t.sumar(cono((x + s * .036, dy * .010, cz + .060), (x + s * .040, dy * .020, cz + .078), .0045, .0020), '#f3e2b8', .003, .3)
        obs.append(t.malla(None, lambda p, n, c, r: (np.where((np.abs(np.sin(p[:, 0] * 260)) > .93)[:, None], color('#f3e2b8'), c), r), 1))
    # Vigas que asoman y suelo de tierra
    for x in np.linspace(-.34, .34, 6):
        for s in (-1, 1):
            obs.append(cable('viga', [(x, s * (D - .01), H - .012, .013), (x, s * (D + .055), H - .036, .013)], '#4b2612', .8, 8, 1))
    finos = [o for o in obs if o.name.startswith(('clavo', 'reja'))]
    detalles = unir('Detalles', [o for o in obs if o not in finos])
    techo, ligero = tejado('Techo', W * 2, D * 2, .235, H - .006, 7, 9, .075)
    return [(muros, 300, 'Figura'), (detalles, 900, 'Figura'), (unir('Finos', finos), 0, 'Figura'), (techo, 0, 'Grupo', ligero)], .235


def hotel():
    a = Escultura('Muros', .0062)
    W, D, H = .62, .36, .86
    a.sumar(caja((0, 0, H / 2), (W, D, H / 2), .014), CAL, 0, .85)
    a.sumar(caja((0, 0, .435), (W + .016, D + .016, .014), .008), CAL, .004, .8)               # Imposta
    a.sumar(caja((0, 0, H - .012), (W + .034, D + .034, .020), .010), CAL, .006, .8)            # Cornisa
    a.sumar(caja((0, 0, H + .018), (W + .054, D + .054, .012), .008), CAL, .004, .8)
    a.restar(caja((0, -D, .165), (.098, .045, .175), .010), .002)
    a.restar(cono((0, -D - .05, .340), (0, -D + .045, .340), .098, .098), .002)
    for x in (-.40, .40):
        a.restar(caja((x, -D, .225), (.070, .026, .098), .006), .002)
        for y in (-1, 1):
            a.restar(caja((x, y * D, .640), (.064, .026, .105), .006), .002)
    for y in (-.14, .14):
        for s in (-1, 1):
            for z in (.225, .640):
                a.restar(caja((s * W, y, z), (.026, .062, .098), .006), .002)

    def tono(p, n, c, r):
        base, roto, _ = muro(c, p, n, .080)
        ocre = suave(.0, .9, 1 - roto)[:, None]
        pintado = color('#e7b04c') * (.86 + .20 * fbm(p, 9, 3))[:, None]
        moldura = (np.maximum(np.abs(p[:, 0]) - W, np.abs(p[:, 1]) - D) > .004)[:, None] | (p[:, 2:3] < .080)
        return np.where(moldura, base, pintado * ocre + base * (1 - ocre)), r
    muros = a.malla(lambda p, n: .0022 * fbm(p, 12, 3) - muro(None, p, n, .08)[1] * .005, tono, 1)
    obs = []
    piedra = lambda p, n, c, r: (c * (.84 + .28 * fbm(p, 16, 3))[:, None], r)
    # Portada de piedra con columnas, frontón y escudo
    for s in (-1, 1):
        obs.append(torno('columna', [(.030, 0), (.030, .030), (.022, .040), (.021, .300), (.018, .345), (.028, .356), (.030, .380), (0, .380)], '#cdbfa6', .8, 20, (s * .140, -D - .030, .002), fn=piedra))
        obs.append(pieza('pedestal', (.036, .036, .030), (s * .140, -D - .030, .030), '#cdbfa6', .8, .006, fn=piedra))
    obs.append(pieza('arquitrabe', (.190, .040, .018), (0, -D - .026, .402), '#cdbfa6', .8, .007, fn=piedra))
    for t in np.linspace(0, np.pi, 11):
        obs.append(pieza('dovela', (.015, .018, .020), (np.cos(t) * .112, -D - .006, .238 + np.sin(t) * .112), '#d8cbb2', .8, .004, (0, 90 - np.degrees(t), 0), fn=piedra))
    # Portón claveteado
    obs.append(pieza('porton', (.094, .010, .200), (0, -D + .030, .200), MADERA, .55, .004,
                     fn=lambda p, n, c, r: (veta(p, '#7a3a18', '#34160a') * np.where((np.abs(p[:, 0]) < .004) | (np.abs((p[:, 2] / .075) % 1 - .5) < .04), .35, 1)[:, None], r)))
    for z in np.linspace(.050, .340, 6):
        for x in (-.066, -.026, .026, .066):
            obs.append(metal(esfera('clavo', (x, -D + .018, z), .0062, '#d9a441', .3, 8)))
    # Balcón de cajón: basamento, celosía, cornisa y ménsulas
    zb, yb = .640, -D - .066
    tabla = lambda p, n, c, r: (veta(p, '#7d3d1b', '#36170a'), r)
    celos = lambda p, n, c, r: (np.where(((np.abs(np.sin((p[:, 0] + p[:, 1] + p[:, 2]) * 95)) > .42) & (np.abs(np.sin((p[:, 0] + p[:, 1] - p[:, 2]) * 95)) > .42))[:, None], color('#1c0c05'), veta(p, '#8a4720', '#45200d')), r)
    obs.append(pieza('base', (.250, .078, .014), (0, yb + .006, zb - .165), MADERA, .5, .006, fn=tabla))
    obs.append(pieza('cajon', (.236, .066, .155), (0, yb + .010, zb - .010), MADERA, .5, .004, fn=celos))
    obs.append(pieza('antepecho', (.240, .070, .052), (0, yb + .008, zb - .108), MADERA, .5, .005, fn=tabla))
    obs.append(pieza('dintel', (.244, .072, .016), (0, yb + .008, zb + .118), MADERA, .5, .005, fn=tabla))
    obs.append(pieza('alero', (.268, .092, .014), (0, yb + .004, zb + .150), MADERA, .5, .007, fn=tabla))
    for x in np.linspace(-.228, .228, 7):
        obs.append(torno('balaustre', [(.0100, 0), (.0125, .020), (.0075, .040), (.0085, .150), (.0120, .165), (.0100, .180)], '#8a4720', .5, 10, (x, yb - .060, zb - .062)))
    for x in np.linspace(-.190, .190, 6):
        obs.append(pieza('panel', (.028, .003, .030), (x, yb - .063, zb - .110), '#a35a2a', .5, .004, fn=tabla))
    for x in (-.19, -.065, .065, .19):
        obs.append(cable('mensula', [(x, -D + .004, zb - .250, .010), (x, -D - .046, zb - .222, .012), (x, yb - .044, zb - .180, .015)], '#6b3317', .5, 8, 5))
    # Ventanas: vidrio, marco blanco, reja abajo y balconcillo arriba
    huecos = [(x, -D, z, 0) for x in (-.40, .40) for z in (.225, .640)] + [(x, D, .640, 180) for x in (-.40, .40)]
    huecos += [(s * W, y, z, s * 90) for s in (-1, 1) for y in (-.14, .14) for z in (.225, .640)]
    for x, y, z, g in huecos:
        m = rot(0, 0, g)
        q = lambda a_, b_, c_: V(x, y, z) + m @ V(a_, b_, c_)
        obs.append(pieza('vidrio', (.060, .004, .095), q(0, .016, 0), '#22343f', .06, 0, (0, 0, g)))
        for a_, b_ in ((-.063, .004), (.063, .004)):
            obs.append(pieza('marco', (.009, .010, .108), q(a_, -.004, 0), '#f6efdf', .6, .003, (0, 0, g)))
        for c_ in (-.105, .105):
            obs.append(pieza('marco', (.080, .013, .010), q(0, -.006, c_), '#f6efdf', .6, .003, (0, 0, g)))
        obs.append(pieza('cruceta', (.004, .004, .095), q(0, .008, 0), '#f6efdf', .6, 0, (0, 0, g)))
        obs.append(pieza('cruceta', (.060, .004, .004), q(0, .008, .030), '#f6efdf', .6, 0, (0, 0, g)))
        alto = .098 if z < .4 else -.040
        for k in np.linspace(-.054, .054, 6):
            obs.append(cable('reja', [(*q(k, .009, -.098), .0032), (*q(k, .009, alto), .0032)], '#17120f', .5, 5, 1))
        for c_ in (-.092, alto):
            obs.append(cable('reja', [(*q(-.062, .009, c_), .0038), (*q(.062, .009, c_), .0038)], '#17120f', .5, 5, 1))
    # Faroles y bandera
    for s in (-1, 1):
        obs.append(cable('brazo', [(s * .215, -D, .330, .0045), (s * .215, -D - .040, .345, .0045)], '#17120f', .4, 6, 3))
        obs.append(esfera('farol', (s * .215, -D - .044, .322), (.014, .014, .020), '#ffd98a', .2, 12))
        obs.append(torno('capuz', [(.018, 0), (.004, .014), (0, .020)], '#17120f', .4, 8, (s * .215, -D - .044, .338)))
    finos = [o for o in obs if o.name.startswith(('clavo', 'reja', 'cruceta', 'panel'))]
    detalles = unir('Detalles', [o for o in obs if o not in finos])
    techo, ligero = tejado('Techo', W * 2, D * 2, .205, H + .024, 7, 14, .080, .024)
    return [(muros, 560, 'Figura'), (detalles, 2300, 'Figura'), (unir('Finos', finos), 0, 'Figura'), (techo, 0, 'Grupo', ligero)], .335
