"""Alpaca huacaya con manta de telar, pompones y borlas en las orejas."""
import numpy as np
from escultor import *

LANA, CARA, OSCURO = '#e9d9bd', '#d9c19b', '#3b2a20'
EXTRUSION = .027
ROSTRO = dict(mira=(0, -.28, .93), dist=.95, giros=(40, 88), alto=6)
SUELO = dict(suelo='#6d7038', suelo2='#a08a4c', relieve=0.012)


def alto(p):
    return (p[0], p[1], p[2] * 0.94 + Z0, *p[3:])


def T(*ps):
    return [alto(p) for p in ps]


def hacer():
    a = Escultura('Alpaca', 0.0046)
    s = lambda c, r, t=LANA, k=.05, g=None, par=False, rug=.95: a.sumar(elip(alto(c), r, g), t, k, rug, par)
    # Cuerpo
    s((0, .05, .47), (.150, .235, .155))
    s((0, -.11, .47), (.135, .13, .155))
    s((0, .20, .475), (.142, .13, .15))
    # Cuello y cabeza
    a.sumar(tubo(T((0, -.13, .50, .118), (0, -.195, .62, .100), (0, -.232, .74, .086), (0, -.245, .85, .078)), 5), LANA, .06, .95)
    s((0, -.262, .885), (.072, .082, .070), CARA, .04, rug=.8)
    a.sumar(tubo(T((0, -.30, .882, .050), (0, -.352, .862, .041), (0, -.392, .850, .034)), 4, (1.12, 1, .92)), CARA, .03, .75)
    s((0, -.245, .952), (.074, .072, .050), k=.03)                       # Copete
    s((0, -.285, .957), (.050, .040, .034), k=.03)
    s((.050, -.275, .865), (.034, .045, .040), LANA, .03, par=True)       # Mejillas
    # Hocico: labio partido, ollares y boca
    a.restar(tubo(T((0, -.427, .866, .005), (0, -.430, .846, .005)), 1), .006)
    a.restar(cono(alto((.012, -.424, .862)), alto((.021, -.412, .868)), .0055, .004), .006, par=True)
    a.restar(tubo(T((0, -.428, .842, .004), (.022, -.408, .838, .004), (.036, -.372, .842, .003)), 4), .006, par=True)
    # Orejas
    a.sumar(tubo(T((.044, -.232, .940, .018), (.062, -.226, .985, .022), (.066, -.236, 1.030, .015), (.060, -.246, 1.062, .005)), 5, (1, .62, 1)), CARA, .016, .85, par=True)
    a.restar(tubo(T((.050, -.250, .955, .007), (.064, -.246, .990, .012), (.066, -.253, 1.026, .007)), 5, (1, .7, 1)), .008, par=True)
    # Patas
    for x, y in ((.078, -.135), (-.078, -.115)):
        a.sumar(tubo(T((x, y, .40, .074), (x, y, .27, .056), (x, y - .004, .17, .044), (x, y, .085, .030), (x, y - .004, .035, .026)), 5), LANA, .045, .95)
    for x, y in ((.082, .205), (-.082, .225)):
        a.sumar(tubo(T((x, y, .42, .092), (x, y + .012, .30, .070), (x, y + .044, .20, .046), (x, y + .026, .10, .031), (x, y + .014, .035, .027)), 5), LANA, .045, .95)
    for x, y in ((.078, -.139), (-.078, -.119), (.082, .216), (-.082, .236)):
        for lado in (-1, 1):
            a.sumar(elip(alto((x + lado * .0125, y - .024, .014)), (.0135, .030, .016)), OSCURO, .008, .6)
    # Cola
    a.sumar(tubo(T((0, .30, .53, .040), (0, .345, .50, .046), (0, .362, .43, .032)), 4), LANA, .04, .95)

    pies = V(0, 0, Z0)

    def donde_lana(p, col):
        """1 en la lana larga, 0 en la cara, las orejas y los pies."""
        z = (p[:, 2] - Z0) / .94
        cara = suave(-.268, -.325, p[:, 1]) * suave(.79, .82, z)
        oreja = suave(.955, .975, z) * suave(.040, .052, np.abs(p[:, 0]))
        pata = suave(.115, .06, z)
        return (1 - np.maximum(np.maximum(cara, oreja), pata)) * suave(.25, .5, col[:, 0])

    guardado = {}

    def relieve(p, n):
        z = (p[:, 2] - Z0) / .94
        cara = suave(-.268, -.325, p[:, 1]) * suave(.79, .82, z)
        oreja = suave(.955, .975, z) * suave(.040, .052, np.abs(p[:, 0]))
        lana = 1 - np.maximum(np.maximum(cara, oreja), suave(.115, .06, z))
        q = p + .010 * np.stack([ruido(p, 26), ruido(p + 9, 26), ruido(p + 17, 26)], 1)
        d1, b1 = celulas(q * V(1, 1, .70), 33)
        d2, _ = celulas(q * V(1, 1, .6), 74)
        rizo = .60 * (1 - np.clip(d1 * 1.2, 0, 1)) + .34 * (1 - d2) + .16 * fbm(p, 130, 2)
        guardado['r'], guardado['lana'], guardado['b'] = rizo, lana, b1
        pelo = .0012 * fbm(p * V(1, .5, 1), 130, 2)
        copete = suave(.925, .955, z) * lana
        return lana * (rizo * (.0225 + .016 * copete) - .0085) + (1 - lana) * pelo

    def pinta(p, n, col, rug):
        r, lana, b = guardado['r'], guardado['lana'], guardado['b']
        luz = .56 + .62 * suave(.05, .72, r) * suave(0, .16, b) + .08 * ruido(p, 11)
        col = col * (lana * luz + (1 - lana) * (.94 + .12 * ruido(p, 40)))[:, None]
        z = (p[:, 2] - Z0) / .94
        # Hocico y contorno de ojos más oscuros, interior de la oreja rosado.
        t = suave(-.385, -.425, p[:, 1])[:, None] * .75
        col = col * (1 - t) + color('#5a3d2e') * t
        ojo = np.linalg.norm(p - V(*alto((0, -.318, .905))) - V(.058, 0, 0) * np.sign(p[:, :1]), axis=1)
        t = suave(.030, .016, ojo)[:, None] * .7
        col = col * (1 - t) + color('#4a3226') * t
        t = (suave(.95, .97, z) * suave(-.243, -.252, p[:, 1]) * suave(.04, .05, np.abs(p[:, 0])))[:, None] * .55
        col = col * (1 - t) + color('#c98a78') * t
        t = suave(.11, .02, z)[:, None] * .45
        return col * (1 - t) + color('#8a6a48') * t, rug
    cuerpo = a.malla(relieve, pinta)

    # Manta: sigue el lomo y cuelga a los lados.
    m = Escultura('Manta', 0.0040)
    m.ops = [o for o in a.ops if o[1].hi[1] > -.12 and o[1].lo[2] > .30]
    zona = caja(alto((0, .065, .60)), (.30, .150, .185), .02)
    piel = Escultura('x')
    piel.ops = list(m.ops)

    class Tela:
        lo, hi = V(-.26, -.12, .36), V(.26, .25, .78)

        @staticmethod
        def fn(p):
            d = piel.distancia(p)
            onda = .004 * np.sin(p[:, 1] * 62 + 2 * np.sin(p[:, 2] * 30))
            return np.maximum(np.abs(d - .021 - onda) - .0062, zona.fn(p))
    m.ops = [('+', Prim(Tela.fn, Tela.lo, Tela.hi), color('#a3202f'), 0, .9)]

    def telar(p, n, col, rug):
        y = (p[:, 1] - .065) / .150
        # Recorrido desde el centro del lomo hacia el borde.
        u = np.arctan2(np.abs(p[:, 0]), np.maximum(p[:, 2] - (Z0 + .40), .001)) * .17 + np.maximum(Z0 + .56 - p[:, 2], 0) * .55
        franjas = [(0, .012, '#f0e2c4'), (.012, .020, '#1c1a28'), (.020, .052, '#b3202e'), (.052, .058, '#e9a92c'), (.058, .064, '#1c1a28'),
                   (.064, .108, '#1f6f78'), (.108, .114, '#f0e2c4'), (.114, .120, '#d9541f'), (.120, .160, '#7c1d4f'), (.160, .167, '#e9a92c'),
                   (.167, .173, '#1c1a28'), (.173, .215, '#b3202e'), (.215, .222, '#f0e2c4'), (.222, .5, '#1f6f78')]
        for a0, b0, c0 in franjas:
            col[(u >= a0) & (u < b0)] = color(c0)
        # Rombos tejidos en las franjas anchas.
        for a0, b0, c0, c1 in ((.020, .052, '#f0c04a', '#1c1a28'), (.064, .108, '#f0e2c4', '#d9541f'), (.120, .160, '#f0c04a', '#f0e2c4'), (.173, .215, '#f0e2c4', '#1f6f78')):
            med, half = (a0 + b0) / 2, (b0 - a0) / 2
            celda = np.abs(((y * 5.5 + 50) % 1) - .5) * 2
            r = np.abs(u - med) / half + celda
            dentro = (u >= a0) & (u < b0)
            col[dentro & (r < .92) & (r > .62)] = color(c0)
            col[dentro & (r < .36)] = color(c1)
        borde = np.maximum(np.abs(y), 0) > .93
        col[borde] = color('#e9a92c')
        trama = .80 + .20 * np.sin(p[:, 1] * 900) * np.sin(u * 900)
        return col * trama[:, None], np.full(len(p), .92, F)

    manta = m.malla(lambda p, n: .0011 * np.sin(p[:, 1] * 620) + .0007 * ruido(p, 160), telar, 1)

    obs = []
    # Flecos en los dos bordes de la manta
    tintes = ['#b3202e', '#e9a92c', '#1f6f78', '#f0e2c4', '#7c1d4f', '#d9541f']
    i = 0
    for lado in (-1, 1):
        for y in np.linspace(-.070, .198, 17):
            z = Z0 + .4185 * .94
            q = a.tocar((lado * .30, y, z), (-lado, 0, 0))
            q = q + V(lado * .021, 0, 0)
            obs.append(cable('fleco', [(*q, .0052), (q[0] + lado * .006, q[1] + .002, q[2] - .022, .0062), (q[0] + lado * .004, q[1], q[2] - .046, .0035)], tintes[i % 6], .95, 7, 4))
            i += 1
    # Collar de pompones
    centro = V(*alto((0, -.205, .655)))
    for i in range(13):
        ang = 2 * np.pi * i / 13
        d = V(np.sin(ang), -np.cos(ang) * .94, -.32 * np.cos(ang))
        q = a.tocar(centro + d * .3, -d)
        obs.append(pompon('pom', q + d * .016, .0265 if i % 2 else .030, tintes[(i * 2 + i // 6) % 6], i))
    # Borlas en las orejas
    for lado in (-1, 1):
        q = V(*alto((lado * .069, -.240, 1.012)))
        obs.append(borla('borla', q + V(lado * .010, 0, 0), .070, .016, '#c8202f', (lado * .35, -.05, -1), 11, 3))
        obs.append(pompon('pomo', q + V(lado * .012, 0, .004), .017, '#e9a92c', 5))
    ojos = []
    for lado in (-1, 1):
        ojos += ojo_vivo(a, alto((lado * .20, -.318, .908)), (-lado, .14, 0), .0200, '#4a2a14', '#9a7350', 'horizontal', 13, .64, .52, '#c98a4a')
    # Campanita de bronce en el collar
    q = a.tocar(V(*alto((0, -.60, .560))), (0, 1, 0)) + V(0, -.030, -.020)
    obs.append(metal(torno('campana', [(.003, .030), (.012, .027), (.017, .012), (.021, 0), (.018, -.001), (.012, .010)], '#d9a441', .25, 22, q)))
    obs.append(metal(esfera('badajo', q + V(0, 0, -.003), .0060, '#8a5a1c', .3, 10)))
    obs.append(matas([(-.22, -.16), (.25, -.10), (.23, .16), (-.25, .10), (-.02, .29), (.06, -.29), (-.10, .02)], '#b9a04c', .080, 15))
    obs.append(piedras([(-.17, -.24, .026), (.20, -.21, .017), (.29, .04, .022), (-.29, -.03, .015), (.13, .28, .020), (-.17, .24, .024), (-.13, -.27, .013)]))
    adornos = unir('Adornos', obs)
    # Lana ensortijada: se graba en las texturas, no pesa en el tablero
    def lanudo(p):
        z = (p[:, 2] - Z0) / .94
        cara = (p[:, 1] < -.275) & (z > .80) & (z < .935)
        oreja = (z > .955) & (np.abs(p[:, 0]) > .036)
        bajo_manta = (np.abs(p[:, 1] - .065) < .150) & (z > .40)
        return (z > .12) & ~cara & ~oreja & ~bajo_manta
    pts = repartir(a, 2000, lanudo, (-.20, -.36, .16), (.20, .40, 1.03), .0115, 4)
    pelaje = rizos(a, pts, lambda q, n: (0, 0, -1), .034, .0044, '#efe2c8', 6)
    return [(cuerpo, 9500), (manta, 2600), (adornos, 8000), (pelaje, 0), (unir('Ojos', ojos), 0)]
