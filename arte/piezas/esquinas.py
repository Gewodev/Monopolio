"""Las cuatro esquinas del tablero como miniaturas de retablo: Plaza, Comisaría, Mirador y Control."""
import numpy as np
from escultor import *
from cajon import veta
from mototaxi import letrero

PIEDRA, HIERRO, BRONCE = '#b9ab94', '#1d1a1a', '#7a5a2c'
piedra = lambda p, n, c, r: (c * (.78 + .34 * fbm(p, 12, 4))[:, None] * (1 - .35 * suave(-.2, -.8, n[:, 2]))[:, None], r)


def adoquin(nombre, R, tinte, lados=64, alto=.03):
    """Plataforma baja de piedra con adoquines."""
    def tono(p, n, c, r):
        d, b = celulas(p * V(1, 1, 0) + V(0, 0, .5), 17)
        return color(tinte) * (.62 + .45 * suave(.02, .10, b) + .22 * ruido(p, 8))[:, None], r
    radios = [(R * i / 60, alto) for i in range(61)] + [(R + .012, alto - .008), (R + .016, 0)]

    def bulto(v):
        q = v * V(1, 1, 0) + V(0, 0, .5)
        _, b = celulas(q, 17)
        v[:, 2] += .006 * suave(.02, .12, b) * (v[:, 2] > alto - .004)
        return v
    return torno(nombre, radios, tinte, .85, lados * 4, relieve=bulto, fn=tono)


def farola(x, y, z, h=.52):
    o = [metal(torno('poste', [(.030, 0), (.032, .012), (.020, .030), (.012, .060), (.009, h * .8), (.014, h * .82), (.008, h * .86)], HIERRO, .4, 14, (x, y, z)))]
    for s in (-1, 1):
        o.append(cable('brazo', [(x, y, z + h * .80, .006), (x + s * .036, y, z + h * .84, .006), (x + s * .056, y, z + h * .80, .005)], HIERRO, .4, 6, 4))
        o.append(esfera('globo', (x + s * .056, y, z + h * .86), .023, '#fff0c4', .12, 16))
    o.append(esfera('globo', (x, y, z + h * .92), .028, '#fff0c4', .12, 16))
    return o


def palmera(x, y, z, h, semilla):
    g = np.random.default_rng(semilla)
    cx, cy = x + g.uniform(-.03, .03), y + g.uniform(-.03, .03)
    o = [cable('tronco', [(x, y, z, .024), ((x + cx) / 2 + .006, (y + cy) / 2, z + h * .5, .017), (cx, cy, z + h, .014)], '#8a6a45', .9, 10, 14,
               relieve=lambda s, a: .0030 * np.abs(np.sin(s * 60)), fn=lambda p, n, c, r: (c * (.7 + .4 * np.abs(np.sin(p[:, 2] * 130)))[:, None], r))]
    for i in range(12):
        a = 2 * np.pi * i / 12 + g.uniform(-.2, .2)
        l, caida = .20 * g.uniform(.85, 1.1), g.uniform(.05, .17)
        s, u = np.meshgrid(np.linspace(0, 1, 16), np.linspace(-1, 1, 9), indexing='ij')
        d, w = V(np.cos(a), np.sin(a), 0), V(-np.sin(a), np.cos(a), 0)
        an = .034 * np.sin(np.pi * np.clip(s * .92 + .06, 0, 1)) ** .7 * (1 - .28 * (np.sin(s * 70) > .1) * np.abs(u))
        P = V(cx, cy, z + h) + d * (s * l)[..., None] + w * (u * an)[..., None] + V(0, 0, 1) * (.075 * s - caida * 1.9 * s ** 2 - .020 * np.abs(u))[..., None]
        for hoja in (P[:, ::-1], P - V(0, 0, .0025)):
            o.append(rejilla('hoja', hoja, '#3f7a34', .6, False, lambda p, n, c, r, u=u, s=s: (c * (.62 + .55 * np.exp(-(u.ravel() / .12) ** 2) + .15 * np.sin(s.ravel() * 70))[:, None], r)))
    return o


def plaza():
    """Pileta de bronce con agua, farolas, bancas y palmeras."""
    obs = [adoquin('piso', .48, '#a4937c')]
    z0 = .034
    obs.append(torno('estanque', [(.250, z0), (.262, z0 + .010), (.256, z0 + .058), (.270, z0 + .068), (.270, z0 + .082), (.238, z0 + .082), (.234, z0 + .030)], PIEDRA, .8, 8 * 12, fn=piedra))
    agua = lambda p, n, c, r: ((lambda b: c * (1 - b) + color('#dff3f1') * b)((suave(.09, .0, celulas(p * V(1, 1, 0) + .03 * fbm(p, 14, 2)[:, None], 26)[1]) * .7)[:, None]), r)
    ondas = lambda R, z: torno('agua', [(R * i / 30, z) for i in range(31)], '#1d8f98', .06, 80, fn=agua,
                               relieve=lambda v: v + np.stack([0 * v[:, 0], 0 * v[:, 0], .003 * np.sin(np.hypot(v[:, 0], v[:, 1]) * 150)], 1))
    obs.append(ondas(.236, z0 + .062))
    bronce = lambda p, n, c, r: ((lambda t: c * (1 - t) + color('#4f9a86') * t)((suave(-.1, .6, fbm(p, 15, 3)) * .75 * suave(.6, -.2, n[:, 2]))[:, None]), r)
    m = lambda perfil, seg=48: obs.append(metal(torno('pileta', perfil, BRONCE, .42, seg, (0, 0, z0 + .06), fn=bronce), .7))
    m([(.062, 0), (.066, .014), (.044, .030), (.030, .060), (.036, .085), (.026, .105), (.030, .120), (.110, .140), (.150, .160), (.156, .170), (.140, .172), (.030, .152)])
    m([(.028, .150), (.020, .180), (.026, .205), (.018, .225), (.022, .238), (.075, .254), (.098, .270), (.102, .278), (.090, .280), (.020, .262)])
    m([(.020, .258), (.013, .285), (.018, .300), (.012, .320), (.042, .336), (.056, .346), (.058, .352), (.048, .353), (.010, .342)])
    m([(.012, .340), (.010, .360), (.016, .375), (.008, .395), (.018, .410), (.014, .428), (0, .440)], 24)
    for R, z in ((.142, .168), (.092, .277), (.050, .350)):
        obs.append(ondas(R, z0 + .06 + z))
    # Hilos de agua que caen de cada plato
    for R, z, zf, k in ((.154, .170, .004, 16), (.100, .277, .170, 12), (.057, .351, .278, 8)):
        for i in range(k):
            a = 2 * np.pi * i / k
            d = V(np.cos(a), np.sin(a), 0)
            obs.append(cable('hilo', [(*(d * R + V(0, 0, z0 + .06 + z)), .0042), (*(d * (R + .016) + V(0, 0, z0 + .06 + z - .012)), .0045), (*(d * (R + .024) + V(0, 0, z0 + .06 + zf)), .0055)], '#cfeeee', .08, 6, 5))
    for i in range(4):
        a = np.pi / 4 + np.pi / 2 * i
        obs += farola(.385 * np.cos(a), .385 * np.sin(a), z0, .40)
        obs += palmera(.40 * np.cos(a + .42), .40 * np.sin(a + .42), z0, .36 + .05 * (i % 2), i)
        b = a + np.pi / 4
        c, g = V(.355 * np.cos(b), .355 * np.sin(b), z0), np.degrees(b) + 90
        obs.append(pieza('banca', (.060, .018, .006), c + V(0, 0, .040), '#8a4a24', .5, .004, (0, 0, g)))
        obs.append(pieza('respaldo', (.060, .005, .018), c + V(np.cos(b) * .020, np.sin(b) * .020, .066), '#8a4a24', .5, .003, (0, 0, g)))
        for s in (-1, 1):
            obs.append(pieza('pata', (.005, .018, .020), c + V(-np.sin(b) * s * .048, np.cos(b) * s * .048, .020), HIERRO, .5, .002, (0, 0, g)))
    return [(unir('Plaza', obs), 9000, 'Figura')], 1.0


def comisaria():
    """Puesto policial verde y blanco con calabozo de rejas, bandera y circulina."""
    obs = [adoquin('piso', .48, '#8f8a80')]
    z0 = .034
    a = Escultura('Muros', .0050)
    a.sumar(caja((-.02, .06, z0 + .165), (.29, .20, .165), .010), '#f2ecdd', 0, .8)
    a.restar(caja((.115, -.12, z0 + .165), (.120, .16, .125), .004), .002)              # Celda abierta al frente
    a.restar(caja((-.170, -.14, z0 + .115), (.052, .04, .118), .004), .002)
    for x in (-.31, .27):
        a.restar(caja((x, .08, z0 + .185), (.02, .070, .050), .004), .002)

    def tono(p, n, c, r):
        z = p[:, 2] - z0
        base = color('#f2ecdd') * (.88 + .18 * fbm(p, 10, 3))[:, None]
        base = np.where((z < .10)[:, None], color('#1f6b43') * (.85 + .22 * ruido(p, 18))[:, None], base)
        base[(z > .10) & (z < .108)] = color('#f0ae1f')
        celda = (p[:, 0] > -.004) & (p[:, 0] < .234) & (p[:, 1] > -.135) & (p[:, 1] < .041) & (z > .04) & (z < .289)
        base[celda] *= .42
        return base, r
    obs.append(a.malla(lambda p, n: .0016 * fbm(p, 14, 3), tono, 1))
    obs.append(pieza('losa', (.315, .225, .012), (-.02, .06, z0 + .340), '#d8cfbb', .8, .006, fn=piedra))
    for s in (-1, 1):
        obs.append(pieza('pretil', (.315, .012, .022), (-.02, .06 + s * .213, z0 + .368), '#1f6b43', .7, .004))
        obs.append(pieza('pretil', (.012, .225, .022), (-.02 + s * .303, .06, z0 + .368), '#1f6b43', .7, .004))
    # Rejas con candado
    for x in np.linspace(.005, .225, 9):
        obs.append(metal(cable('barrote', [(x, -.142, z0 + .036, .0068), (x, -.142, z0 + .292, .0068)], '#3a3d42', .35, 8, 1)))
    for z in (.050, .165, .278):
        obs.append(metal(pieza('travesano', (.118, .0055, .0065), (.115, -.142, z0 + z), '#3a3d42', .35, .002)))
    obs.append(metal(pieza('candado', (.016, .009, .014), (.140, -.156, z0 + .150), '#d9a441', .25, .004)))
    obs.append(metal(toro_malla('asa', (.140, -.156, z0 + .168), .010, .003, '#d9d6cf', (90, 0, 0))))
    # Banca dentro de la celda
    obs.append(pieza('banca', (.085, .026, .006), (.115, .002, z0 + .080), '#7a4522', .7, .003))
    # Puerta, ventanas y rótulo
    obs.append(pieza('puerta', (.050, .006, .113), (-.170, -.108, z0 + .113), '#1f6b43', .5, .004, fn=lambda p, n, c, r: (c * np.where(np.abs((p[:, 2] / .10) % 1 - .5) < .05, .5, 1)[:, None], r)))
    obs.append(metal(esfera('perilla', (-.136, -.118, z0 + .110), .0065, '#d9a441', .25, 10)))
    for s, x in ((-1, -.302), (1, .262)):
        obs.append(pieza('vidrio', (.004, .066, .046), (x, .08, z0 + .185), '#27414d', .08, 0))
        for y in np.linspace(.030, .130, 5):
            obs.append(cable('reja', [(x + s * .010, y, z0 + .135, .0035), (x + s * .010, y, z0 + .235, .0035)], HIERRO, .5, 5, 1))
    obs.append(pieza('rotulo', (.175, .010, .034), (-.02, -.180, z0 + .392), '#1f6b43', .5, .006))
    obs.append(pieza('filete', (.180, .008, .039), (-.02, -.177, z0 + .392), '#f0ae1f', .5, .006))
    obs.append(letrero('COMISARÍA', (-.02, -.190, z0 + .391), .056, '#fbf0d9', (90, 0, 0), .0018))
    # Circulina, bandera y conos
    obs.append(esfera('circulina', (.215, .06, z0 + .372), (.026, .026, .030), '#e01224', .06, 20))
    obs.append(esfera('circulina', (.150, .06, z0 + .372), (.026, .026, .030), '#1f56d8', .06, 20))
    obs.append(metal(cable('asta', [(-.250, .16, z0 + .34, .0060), (-.250, .16, z0 + .680, .0048)], '#d9d6cf', .3, 8, 1)))
    obs.append(metal(esfera('bola', (-.250, .16, z0 + .686), .010, '#d9a441', .25, 12)))
    u, w = np.meshgrid(np.linspace(0, 1, 28), np.linspace(0, 1, 14))
    P = np.stack([-.247 + .175 * u, .16 + .018 * np.sin(u * 7) * u, z0 + .560 + .108 * w - .014 * u + .006 * np.sin(u * 7 + 1)], -1)
    for hoja in (P, P + V(0, .0024, 0)):
        obs.append(rejilla('bandera', hoja, '#ffffff', .8, False, lambda p, n, c, r: (np.where((np.abs(u.ravel() - .5) > .167)[:, None], color('#c8141d'), color('#fbf7ee')) * (.86 + .18 * np.cos(u.ravel() * 7))[:, None], r)))
    for x, y in ((-.30, -.24), (.31, -.22)):
        obs.append(torno('cono', [(.034, 0), (.034, .006), (.022, .008), (.006, .072), (0, .074)], '#ea6a25', .6, 18, (x, y, z0),
                         fn=lambda p, n, c, r: (np.where((np.abs(p[:, 2] - z0 - .040) < .009)[:, None], color('#fbf0d9'), c), r)))
    return [(unir('Comisaria', obs), 6500, 'Figura')], 1.0


def mirador():
    """Peñasco con arcos de sillar blanco, baranda y catalejo hacia los volcanes."""
    r = Escultura('Risco', .0055)
    r.sumar(elip((0, .02, .0), (.44, .42, .115)), '#7d6a52', .05, .95)
    r.sumar(elip((-.12, .12, .05), (.26, .24, .115)), '#7d6a52', .08, .95)
    r.sumar(elip((.16, .10, .03), (.24, .26, .125)), '#7d6a52', .08, .95)
    r.restar(caja((0, 0, .30), (.6, .6, .155), .002), .012)                              # Terraza plana a 0.145
    r.restar(caja((0, 0, -.2), (.7, .7, .2), .001), 0)
    r.restar(Prim(lambda p: .485 - np.hypot(p[:, 0], p[:, 1]), V(-.7, -.7, 0), V(.7, .7, .5)), .03)

    def roca(p, n):
        lado = suave(.85, .4, n[:, 2])
        d, b = celulas(p * V(1, 1, 1.7), 9)
        return lado * (.030 * (.5 - d) + .012 * fbm(p, 16, 4)) + (1 - lado) * .002 * ruido(p, 30)

    def tono(p, n, c, rg):
        plano = suave(.55, .85, n[:, 2]) * (p[:, 2] > .13)
        _, b = celulas(p * V(1, 1, 0) + V(0, 0, .5), 15)
        losa = color('#d9cdb8') * (.62 + .42 * suave(.02, .08, b))[:, None]
        roca_ = color('#80694e') * (.62 + .55 * suave(-.5, .6, fbm(p, 9, 4)))[:, None]
        verde = (suave(.35, .75, n[:, 2] + .35 * fbm(p, 12, 3)) * (1 - plano))[:, None]
        roca_ = roca_ * (1 - verde) + color('#6f8a35') * (.75 + .3 * ruido(p, 50))[:, None] * verde
        t = plano[:, None]
        return roca_ * (1 - t) + losa * t, rg
    obs = [r.malla(roca, tono, 1)]
    z0 = .145
    # Tres arcos de sillar
    a = Escultura('Arcos', .0045)
    a.sumar(caja((0, .20, z0 + .170), (.300, .040, .170), .006), '#f3ede0', 0, .85)
    for x in (-.195, 0, .195):
        a.restar(caja((x, .20, z0 + .085), (.066, .08, .115), .002), .001)
        a.restar(cono((x, .10, z0 + .200), (x, .30, z0 + .200), .066, .066), .001)
    a.sumar(caja((0, .20, z0 + .345), (.318, .054, .014), .006), '#f3ede0', .004, .85)
    a.sumar(caja((0, .20, z0 + .375), (.120, .040, .030), .008), '#f3ede0', .008, .85)
    a.sumar(elip((0, .20, z0 + .405), (.075, .034, .034)), '#f3ede0', .010, .85)

    def sillar(p):
        f = np.floor(p[:, 2] / .046)
        return np.minimum(suave(.03, .09, np.abs((p[:, 2] / .046) % 1 - 0)), suave(.02, .05, np.abs(((p[:, 0] / .085 + .5 * (f % 2)) % 1))))
    obs.append(a.malla(lambda p, n: .0030 * sillar(p) + .0015 * fbm(p, 24, 3), lambda p, n, c, rg: (c * ((.70 + .30 * sillar(p)) * (.88 + .20 * fbm(p, 10, 3)))[:, None], rg), 1))
    for s in (-1, 1):
        obs.append(torno('pinaculo', [(.022, 0), (.024, .010), (.014, .020), (.020, .040), (.010, .062), (0, .078)], '#f3ede0', .85, 14, (s * .275, .20, z0 + .358), fn=piedra))
    # Baranda de hierro al frente
    for t in np.linspace(-1.15, 1.15, 15):
        x, y = .36 * np.sin(t), .02 - .33 * np.cos(t)
        obs.append(metal(cable('baranda', [(x, y, z0 - .01, .0048), (x, y, z0 + .092, .0048)], HIERRO, .45, 6, 1)))
        obs.append(metal(esfera('punta', (x, y, z0 + .098), .0080, '#d9a441', .3, 10)))
    arco = lambda z, g: [(.36 * np.sin(t), .02 - .33 * np.cos(t), z, g) for t in np.linspace(-1.15, 1.15, 25)]
    obs += [metal(cable('pasamano', arco(z0 + .084, .0062), HIERRO, .45, 8, 1)), metal(cable('pasamano', arco(z0 + .024, .0045), HIERRO, .45, 6, 1))]
    # Catalejo de bronce
    c = V(.02, -.13, z0)
    obs.append(metal(torno('pie', [(.036, 0), (.038, .008), (.014, .020), (.010, .110), (.016, .118), (.012, .130)], '#5b4a33', .4, 16, c)))
    e = V(-.35, -.85, .28)
    e = e / np.linalg.norm(e)
    q = c + V(0, 0, .142)
    for a0, a1, g in ((-.062, .030, .0150), (.030, .078, .0205), (-.086, -.062, .0110)):
        obs.append(metal(cable('catalejo', [(*(q + e * a0), g), (*(q + e * a1), g)], '#d9a441', .24, 18, 1)))
    obs.append(esfera('lente', q + e * .078, .0170, '#9fd0e6', .04, 14))
    # Banca, macetas y agaves
    obs.append(pieza('banca', (.085, .024, .007), (-.20, .055, z0 + .052), '#8a4a24', .5, .004, (0, 0, 24)))
    for s in (-1, 1):
        d = rot(0, 0, 24) @ V(s * .065, 0, 0)
        obs.append(pieza('pata', (.007, .022, .025), V(-.20, .055, z0 + .024) + d, PIEDRA, .8, .003, (0, 0, 24)))
    g = np.random.default_rng(5)
    for x, y, k in ((.255, .070, 1.0), (.30, -.29, .8), (-.34, -.20, .9)):
        z = z0 if k == 1 else .055
        if k == 1:
            obs.append(torno('maceta', [(.022, 0), (.034, .040), (.038, .044), (.036, .050), (.028, .046)], '#b5562c', .8, 18, (x, y, z)))
            z += .046
        for i in range(13):
            a_, l = 2 * np.pi * i / 13 + g.uniform(-.1, .1), .080 * k * g.uniform(.8, 1.1)
            d = V(np.cos(a_), np.sin(a_), 0)
            obs.append(cable('agave', [(x, y, z, .0085 * k), (*(V(x, y, z) + d * l * .5 + V(0, 0, l * .55)), .0075 * k), (*(V(x, y, z) + d * l + V(0, 0, l * .80)), .0008)], '#5f8f66', .6, 6, 4))
    return [(unir('Mirador', obs), 8000, 'Figura')], 1.0


def control():
    """Caseta y tranquera roja y blanca en plena carretera."""
    obs = [adoquin('piso', .48, '#6f6a62')]
    z0 = .034

    def asfalto(p, n, c, r):
        linea = (np.abs(p[:, 0] - .10) < .012) & (np.abs((p[:, 1] / .13) % 1 - .5) < .28)
        borde = np.abs(np.abs(p[:, 0] - .10) - .185) < .007
        c = color('#3b3a3c') * (.80 + .4 * ruido(p, 60))[:, None]
        c[linea] = color('#f0ae1f')
        c[borde] = color('#efe6d2')
        return c, r
    x, y = np.meshgrid(np.linspace(-.10, .30, 90), np.linspace(-.40, .40, 180))
    dentro = np.hypot(x, y) < .47
    y = np.where(dentro, y, np.sign(y) * np.sqrt(np.maximum(.47 ** 2 - x ** 2, 0)))
    obs.append(rejilla('pista', np.stack([x, y, np.full_like(x, z0 + .010)], -1), '#3b3a3c', .9, False, asfalto))
    # Caseta
    a = Escultura('Caseta', .0048)
    a.sumar(caja((-.235, .05, z0 + .160), (.115, .125, .160), .008), '#f2ecdd', 0, .7)
    a.restar(caja((-.235, .05, z0 + .215), (.150, .088, .056), .004), .002)
    a.restar(caja((-.235, .05, z0 + .215), (.082, .160, .056), .004), .002)

    def franjas(p, n, c, r):
        z = p[:, 2] - z0
        diag = ((p[:, 0] + p[:, 1] + z) / .060) % 1 < .5
        c = np.where((z < .080)[:, None], np.where(diag[:, None], color('#c8283a'), color('#f7f1e4')), color('#1f6b43'))
        c = np.where(((z > .080) & (z < .145))[:, None], color('#f2ecdd'), c)
        return c * (.88 + .16 * fbm(p, 12, 3))[:, None], r
    obs.append(a.malla(None, franjas, 1))
    obs.append(pieza('techo', (.150, .160, .010), (-.235, .05, z0 + .334), '#1f6b43', .5, .006, (4, 0, 0)))
    obs.append(pieza('techo', (.138, .148, .014), (-.235, .05, z0 + .320), '#f0ae1f', .5, .006, (4, 0, 0)))
    obs.append(pieza('rotulo', (.108, .008, .026), (-.235, -.096, z0 + .372), '#c8283a', .5, .005, (6, 0, 0)))
    obs.append(letrero('CONTROL', (-.235, -.1055, z0 + .371), .043, '#fbf0d9', (96, 0, 0), .0016))
    obs.append(esfera('circulina', (-.235, .06, z0 + .362), (.022, .022, .026), '#e01224', .06, 18))
    # Agente dentro de la caseta: gorra, camisa verde y brazo en alto
    ag = V(-.235, .05, z0 + .165)
    obs += [esfera('torso', ag, (.040, .028, .052), '#4c7a4a', .7, 20), esfera('cabeza', ag + V(0, -.004, .072), (.023, .024, .027), '#b57b52', .6, 20),
            torno('gorra', [(.032, 0), (.030, .006), (.034, .018), (.030, .026), (0, .028)], '#2c5a34', .6, 20, ag + V(0, -.002, .084)),
            pieza('visera', (.020, .014, .002), ag + V(0, -.032, .086), '#151515', .3, .001, (-14, 0, 0)),
            cable('brazo', [(*(ag + V(.034, -.004, .026)), .013), (*(ag + V(.064, -.040, .030)), .011), (*(ag + V(.070, -.052, .078)), .0095)], '#4c7a4a', .7, 10, 5),
            esfera('mano', ag + V(.070, -.053, .090), (.011, .008, .014), '#b57b52', .6, 14)]
    for s in (-1, 1):
        obs.append(esfera('ojo', ag + V(s * .009, -.026, .074), .0034, '#120b08', .2, 8))
    # Tranquera levantada a medias
    p0 = V(-.085, -.165, z0)
    obs.append(pieza('pedestal', (.028, .028, .065), p0 + V(0, 0, .065), '#f0ae1f', .5, .006))
    obs.append(metal(esfera('eje', p0 + V(0, -.030, .105), .013, '#d9d6cf', .25, 14)))
    ang = np.radians(17)
    e = V(np.cos(ang), 0, np.sin(ang))
    q = p0 + V(0, -.032, .105)
    obs.append(cable('brazo', [(*(q - e * .085), .0130), (*(q + e * .43), .0095)], '#f7f1e4', .4, 12, 40,
                     fn=lambda p, n, c, r: (np.where(((((p - q) @ e) / .070) % 1 < .5)[:, None], color('#c8283a'), color('#f7f1e4')), r)))
    obs.append(pieza('contrapeso', (.024, .018, .030), q - e * .085, '#2a2a2c', .6, .005, (0, -17, 0)))
    obs.append(esfera('reflector', q + e * .43, .0135, '#e01224', .08, 14))
    # Señal de PARE
    obs.append(metal(cable('poste', [(.335, -.16, z0, .0060), (.335, -.16, z0 + .275, .0060)], '#b9bcc0', .35, 8, 1)))
    for R, t, dy in ((.056, '#fbf0d9', -.004), (.050, '#c8283a', -.008)):
        obs.append(torno('pare', [(0, 0), (R, 0), (R, .004), (0, .004)], t, .4, 8, (.335, -.16 + dy, z0 + .265), (90, 22.5, 0)))
    obs.append(letrero('PARE', (.335, -.1735, z0 + .264), .034, '#fbf0d9', (90, 0, 0), .0012))
    for x_, y_ in ((-.03, -.29), (.24, -.30), (.27, .26)):
        obs.append(torno('cono', [(.032, 0), (.032, .006), (.021, .008), (.006, .068), (0, .070)], '#ea6a25', .6, 18, (x_, y_, z0 + .008),
                         fn=lambda p, n, c, r: (np.where((np.abs(p[:, 2] - z0 - .046) < .008)[:, None], color('#fbf0d9'), c), r)))
    return [(unir('Control', obs), 6000, 'Figura')], 1.0
