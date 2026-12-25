"""Gallito de las rocas sobre una rama con musgo y cantutas, la flor nacional."""
import numpy as np
from escultor import *

NARANJA, NEGRO, PERLA = '#e8400c', '#141216', '#b9bcc0'
ROSTRO = dict(mira=(0, -.12, .92), dist=1.0, giros=(48, 90), alto=6)
SUELO = dict(suelo='#2f4a22', suelo2='#5c6f2c', relieve=0.016)
TEXTURA, MESA = 2048, 13000
CAMARA = dict(mira=(0, 0, .56), dist=2.75, giros=(48, 215))
RETRATO = dict(mira=(0, -.01, .60), dist=2.75, giro=50, alto=10)


def B(*p):
    """Coordenadas del ave, medidas desde el suelo de la peana."""
    return (p[0], p[1], p[2] + Z0, *p[3:])


def uno(v):
    return v / np.linalg.norm(v)


def hacer():
    a = Escultura('Gallito', .0044)
    a.sumar(tubo([B(0, .150, .400, .058), B(0, .085, .470, .100), B(0, .010, .560, .128), B(0, -.050, .650, .122), B(0, -.082, .735, .092), B(0, -.098, .800, .080)], 6), NARANJA, .04, .62)
    a.sumar(elip(B(0, -.060, .600), (.122, .110, .130)), NARANJA, .05, .62)
    a.sumar(elip(B(0, -.112, .835), (.078, .088, .078)), NARANJA, .04, .62)
    a.sumar(tubo([B(.050, .030, .455, .052), B(.052, .012, .390, .036), B(.050, .004, .352, .020)], 5), NARANJA, .03, .62, par=True)
    # Cresta: gran abanico comprimido que casi tapa el pico
    a.sumar(elip(B(0, -.178, .905), (.0265, .150, .126), (-22, 0, 0)), NARANJA, .034, .62)
    a.sumar(elip(B(0, -.050, .690), (.112, .092, .092)), NARANJA, .05, .62)      # Pecho y cuello llenos
    a.sumar(tubo([B(0, -.200, .806, .019), B(0, -.250, .800, .0145), B(0, -.288, .784, .0050)], 5, (.92, 1, 1)), '#e8a01e', .008, .28)
    a.restar(tubo([B(.030, -.215, .796, .0016), B(.012, -.268, .790, .0016), B(0, -.292, .782, .0012)], 4), .002, par=True)
    a.restar(cono(B(.010, -.238, .807), B(.016, -.232, .809), .0030, .0024), .003, par=True)
    for l in (-1, 1):
        a.sumar(tubo([B(l * .100, -.020, .672, .072), B(l * .116, .035, .600, .092), B(l * .104, .115, .495, .068), B(l * .078, .185, .400, .030)], 7, (.40, 1, 1)), NEGRO, .016, .5)

    eje0, eje1 = V(*B(0, -.082, .800)), V(*B(0, .150, .400))
    baja = uno(eje1 - eje0)
    ojo_c = V(*B(0, -.140, .846))

    def cresta_de(p):
        """0 fuera de la cresta, 1 en ella; y su radio relativo al borde."""
        dy, dz = p[:, 1] + .178, p[:, 2] - Z0 - .905
        c, s = np.cos(np.radians(-22)), np.sin(np.radians(-22))
        r = np.hypot((dy * c + dz * s) / .150, (-dy * s + dz * c) / .126)
        fuera = suave(.846, .872, p[:, 2] - Z0 - .30 * (p[:, 1] + .14))
        return suave(.046, .034, np.abs(p[:, 0])) * fuera, r

    def relieve(p, n):
        k, _ = cresta_de(p)
        an = np.arctan2(p[:, 2] - Z0 - .845, p[:, 1] + .130)
        return k * (.0022 * np.abs(np.sin(an * 60 + 1.2 * ruido(p, 25))) + .0045 * np.abs(ruido(p, 95)) * suave(.90, 1.0, _)) + (1 - k) * .0012 * fbm(p, 60, 3)

    def pinta(p, n, col, rug):
        z = p[:, 2] - Z0
        ala = (col[:, 0] < .12)[:, None]
        k, r = cresta_de(p)
        luz = (.82 + .22 * fbm(p, 30, 3))[:, None]
        base = col * luz
        t = (suave(.52, .40, z) * .45)[:, None]
        base = np.where(ala, base, base * (1 - t) + color('#f07a10') * luz * t)
        an = np.arctan2(p[:, 2] - Z0 - .845, p[:, 1] + .130)
        raya = .5 + .5 * np.sin(an * 120 + 2.4 * ruido(p, 25))
        base = base * (1 - .34 * k * raya * suave(.15, .5, r))[:, None]
        banda = (k * suave(.80, .86, r) * suave(.96, .90, r) * .85)[:, None]
        base = base * (1 - banda) + color('#6d1606') * banda
        return base, rug
    cuerpo = a.malla(relieve, pinta)

    # Plumaje suelto, pluma por pluma: se graba en las texturas del modelo ligero
    en_ala = lambda p: (np.abs(p[:, 0]) > .088 - .25 * np.maximum(p[:, 1] - .10, 0)) & (p[:, 1] > -.045) & (p[:, 2] - Z0 < .715 - .55 * np.maximum(p[:, 1], 0)) & (p[:, 2] - Z0 > .33)
    zeta = lambda p: p[:, 2] - Z0
    cae = lambda q, n: baja * .8 + V(0, .10, -.55)
    lo, hi = B(-.17, -.24, .33), B(.17, .24, .94)
    lejos_ojo = lambda p: np.linalg.norm(p * V(0, 1, 1) - ojo_c * V(0, 1, 1), axis=1) > .026
    cuerpo_p = repartir(a, 950, lambda p: (zeta(p) < .765) & ~en_ala(p) & (zeta(p) > .37), lo, hi, .0165, 1)
    cabeza_p = repartir(a, 620, lambda p: (zeta(p) >= .735) & (cresta_de(p)[0] < .25) & lejos_ojo(p) & (p[:, 1] > -.205), lo, hi, .0105, 2)
    ala_p = repartir(a, 330, lambda p: en_ala(p), lo, hi, .0175, 3)
    negras = [q for q in ala_p if not (.455 < q[2] - Z0 < .625 and q[1] > .035)]
    perlas = [q for q in ala_p if .455 < q[2] - Z0 < .640 and q[1] > .025]
    orden = lambda ps: sorted(ps, key=lambda q: q[2])            # Las de arriba tapan a las de abajo
    def plumaje_suelto(**k):
        return [plumon(a, orden(cuerpo_p), cae, .052, .0135, '#e63c0a', 1, .11, .68, puntas='#ff7a22', **k),
                plumon(a, orden(cabeza_p), lambda q, n: V(0, .85, -.55) if q[2] - Z0 > .80 else cae(q, n), .027, .0068, '#ec420c', 2, .12, .68, puntas='#ff7a26', barbas=6, **k),
                plumon(a, orden(negras), lambda q, n: V(0, .62, -.80), .054, .0150, '#17141a', 3, .08, .42, puntas='#3a3740', **k),
                plumon(a, orden(perlas), lambda q, n: V(0, .60, -.82), .078, .0215, '#a9acb2', 4, .07, .55, puntas='#e4e6e8', barbas=14, **k)]
    capas = plumaje_suelto()
    ligeras = unir('PlumasLigeras', plumaje_suelto(malla=(4, 3)))      # Mismas plumas con pocos triángulos: conservan la silueta
    g = np.random.default_rng(12)
    fleco = []
    nace = V(*B(0, -.118, .842))
    # Borde esponjoso, de barbas cortas y tupidas
    for i in range(210):
        an = np.radians(-24 + 218 * (i + g.uniform(-.5, .5)) / 209)
        v = V(0, -np.cos(an), np.sin(an))
        p0 = nace + v * .21
        _, r = cresta_de(p0[None])
        fin = nace + (p0 - nace) * (1.0 / max(float(r[0]), .2))
        x = g.uniform(-.0075, .0075)
        fleco.append([(x, *(fin - v * .016)[1:], .0040), (x * 1.2, *(fin + v * .001)[1:], .0032), (x * 1.5, *(fin + v * g.uniform(.004, .009))[1:], .0008)])
    borde = mechones(fleco, '#f2520f', .66, 4, 1, .15)

    obs = []

    def pluma(raiz, punta, ancho, tinte, normal):
        """Pluma larga con raquis y barbas marcadas."""
        r0, r1 = V(*raiz), V(*punta)
        largo = r1 - r0
        w = uno(np.cross(largo, V(*normal)))
        arriba = uno(np.cross(w, largo))
        t, u = np.meshgrid(np.linspace(0, 1, 26), np.linspace(-1, 1, 13), indexing='ij')
        an = ancho * np.clip(np.sin(np.pi * np.clip(.16 + .80 * t, 0, 1)), 0, 1) ** .45 * np.sqrt(np.clip(1 - np.clip((t - .82) / .18, 0, 1) ** 2, .0004, 1))
        barba = np.sin(t * 90 + np.abs(u) * 14)
        P = r0 + largo * t[..., None] + w * (u * an)[..., None] + arriba * ((1 - u ** 2) * .0042 + .0011 * barba)[..., None]
        luz = (.72 + .45 * np.exp(-(u / .12) ** 2) + .16 * barba).ravel()[:, None]
        cc = color(tinte)
        obs.append(rejilla('pluma', P, tinte, .5, False, lambda p, n, c, r: (cc * luz, r)))
        obs.append(rejilla('pluma', (P - arriba * .0028)[:, ::-1], tinte, .5, False, lambda p, n, c, r: (c * .7, r)))
    for l in (-1, 1):
        for t in np.linspace(0, 1, 8):                        # Remeras negras
            pluma(B(l * (.124 - .016 * t), .060 + .045 * t, .520 - .010 * t), B(l * (.092 - .046 * t), .190 + .055 * t, .335 - .020 * t), .0215, NEGRO, (l, .35, .3))
    for x in np.linspace(-1, 1, 9):                           # Cola
        pluma(B(x * .030, .150, .425), B(x * .062, .248 - .010 * abs(x), .205 + .018 * abs(x)), .0215, NEGRO, (x * .3, .8, .5))
    ojos = []
    for l in (-1, 1):
        ojos += ojo_vivo(a, B(l * .20, -.140, .846), (-l, .05, 0), .0172, '#f7a91a', '#c4400e', 'redonda', 0, .84, .46, '#7a2a00')

    # Patas y dedos que agarran la rama
    rama = curva([(-.330, .080, Z0 + .110, .046), (-.215, .050, Z0 + .195, .040), (-.080, .015, Z0 + .270, .035), (.060, -.005, Z0 + .306, .031),
                  (.190, -.030, Z0 + .350, .025), (.300, -.070, Z0 + .428, .015)], 8)
    anillos = lambda f: lambda p, n, c, rr: (c * (.78 + .3 * np.abs(np.sin(f(p))))[:, None], rr)
    for l in (-1, 1):
        r = np.array([np.interp(l * .048, rama[:, 0], rama[:, k]) for k in range(4)])
        obs.append(cable('pata', [(*B(l * .050, .004, .372), .0110), (r[0], r[1] + .004, r[2] + r[3] + .012, .0095)], '#e09a1c', .45, 10, 6, fn=anillos(lambda p: p[:, 2] * 420)))
        for dx, sg in ((-.020, -1), (0, -1), (.020, -1), (0, 1)):
            pts = [(r[0] + dx * min(k * 1.6, 1), r[1] + sg * np.sin(k) * (r[3] + .007), r[2] + np.cos(k) * (r[3] + .007), rr)
                   for k, rr in zip(np.linspace(0, 1.75, 7), np.linspace(.0085, .0050, 7))]
            obs.append(cable('dedo', pts, '#e09a1c', .45, 8, 3, fn=anillos(lambda p: (p[:, 2] + p[:, 1]) * 330)))
            x, y, z, _ = pts[-1]
            obs.append(cable('una', [(x, y, z, .0046), (x, y - sg * .004, z - .011, .0008)], '#2a1c14', .3, 7, 4))
    plumaje = unir('Plumas', obs)

    # Rama con corteza, musgo y líquenes
    r = Escultura('Rama', .0050)
    r.sumar(tubo(np.vstack([[(-.300, .130, Z0 - .02, .075)], [(-.335, .105, Z0 + .045, .056)], rama[::4]]), 3), '#5a4028', .03, .9)
    r.sumar(tubo([B(-.180, .045, .215, .024), B(-.170, -.040, .270, .018), B(-.190, -.115, .355, .010)], 5), '#5a4028', .03, .9)
    g = {}

    def corteza(p, n):
        musgo = suave(.15, .75, n[:, 2] + .55 * fbm(p, 14, 3))
        surco = np.abs(ruido(p * V(.25, 1, 1), 42)) ** .6
        grumo, _ = celulas(p, 95)
        g.update(musgo=musgo, surco=surco, grumo=grumo)
        return (1 - musgo) * (.009 * surco - .003) + musgo * (.004 + .009 * (1 - grumo))

    def tronco(p, n, c, rr):
        m = g['musgo'][:, None]
        c = c * (.40 + g['surco'])[:, None]
        liquen = (suave(.42, .55, fbm(p + 5, 22, 2)) * (1 - g['musgo']))[:, None]
        c = c * (1 - liquen) + color('#a9b59a') * liquen
        return c * (1 - m) + color('#5f7d22') * (1.45 - g['grumo'])[:, None] * m, rr
    tronco_o = r.malla(corteza, tronco, 1)

    v = []

    def hoja(c, hacia, l, w, tinte='#2f6b2a'):
        c, hacia = V(*c), uno(V(*hacia))
        lat = uno(np.cross(hacia, V(0, 0, 1)))
        arriba = np.cross(lat, hacia)
        s, u = np.meshgrid(np.linspace(0, 1, 18), np.linspace(-1, 1, 9), indexing='ij')
        P = (c + hacia * (s * l)[..., None] + lat * (u * w * np.sin(np.pi * s ** .8) ** .9)[..., None]
             + arriba * (-.25 * l * s ** 2 + .30 * w * np.abs(u) + .0018 * np.sin(s * 40))[..., None])
        luz = (.72 + .55 * np.exp(-(u / .1) ** 2) + .15 * np.sin(s * 40 + np.abs(u) * 6)).ravel()[:, None]
        v.append(rejilla('hoja', P, tinte, .45, False, lambda p, n, cc, rr: (cc * luz, rr)))
        v.append(rejilla('hoja', (P - arriba * .0018)[:, ::-1], tinte, .5, False, lambda p, n, cc, rr: (cc * .75, rr)))

    def cantuta(c, l, giro):
        c, m = V(*c), rot(0, giro, 0)
        v.append(torno('tubo', [(.0035, 0), (.0075, -.012), (.0085, -l * .35), (.0115, -l * .75), (.0150, -l * .92), (.0215, -l)], '#d3122f', .4, 20, c, (0, giro, 0),
                       lambda p, n, cc, rr: (np.where((p[:, 2] > c[2] - l * .30)[:, None], color('#f0b021'), color('#d3122f') * (.85 + .25 * ruido(p, 50))[:, None]), rr)))
        fin = c + m @ V(0, 0, -l)
        for k in np.arange(5) * 2 * np.pi / 5:
            v.append(esfera('lobulo', fin + m @ V(np.cos(k) * .021, np.sin(k) * .021, -.002), (.0125, .0125, .0040), '#e02445', .4, 14))
        for k in np.arange(4) * np.pi / 2:
            v.append(cable('estambre', [(*(fin + V(np.cos(k) * .004, np.sin(k) * .004, .010)), .0014), (*(fin + V(np.cos(k) * .007, np.sin(k) * .007, -.012)), .0018)], '#f6d77a', .5, 5, 2))
        v.append(cable('tallo', [(*c, .0030), (*(c + V(0, .004, .014)), .0026), (*(c + V(-.012, .010, .030)), .0024)], '#4b6b2a', .6, 6, 4))
    for x, y, z, l, gi in ((.300, -.070, .395, .088, 6), (.262, -.090, .385, .078, -10), (.322, -.040, .418, .070, 18), (-.190, -.120, .335, .080, -6), (-.215, -.100, .350, .066, 14)):
        cantuta(B(x, y, z), l, gi)
    for c, hacia, l in (((.292, -.068, .425), (.6, -.3, .5), .075), ((.285, -.060, .420), (-.2, .6, .6), .070), ((.260, -.055, .400), (.2, -.8, .1), .070),
                        ((-.190, -.115, .355), (-.5, -.5, .5), .075), ((-.186, -.105, .345), (.6, -.4, .4), .066), ((-.176, -.070, .305), (-.8, .1, .2), .070), ((.150, -.022, .345), (.1, .8, .5), .060)):
        hoja(B(*c), hacia, l, .017)
    for i in range(16):                                         # Hojas del suelo
        k = 2 * np.pi * i / 16 + .2
        rr = .20 + .07 * np.sin(i * 2.4)
        hoja((rr * np.cos(k), rr * np.sin(k), Z0 + .006), (np.cos(k + .9), np.sin(k + .9), .9), .070 + .015 * np.sin(i), .015, ('#3b6f27', '#4e8430', '#2c5a24')[i % 3])
    v.append(piedras([(.19, -.22, .042), (.25, .10, .034), (-.10, -.27, .030), (.06, .27, .046), (.10, -.15, .020)], '#6f7468'))
    return [(cuerpo, 3800), (plumaje, 9500), (tronco_o, 2400), (unir('Selva', v), 5500), (unir('Plumon', capas), 0, ligeras), (borde, 4200), (unir('Ojos', ojos), 0)]
