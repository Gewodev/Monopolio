"""Mototaxi de fibra con toldo, cromados, flecos y rotulado de barrio."""
import bpy
import numpy as np
from escultor import *

ROJO, CREMA, AMAR, AZUL, NEGRO, CROMO, VINO = '#b3141c', '#f3e7cf', '#f2b01e', '#14518c', '#17161a', '#dfe2e6', '#5d0f16'
SUELO = dict(suelo='#4b4a4d', suelo2='#5f5c5a', relieve=0.005, rugosidad=.9)
CAMARA = dict(mira=(0, 0, .43), dist=2.55, giros=(32, 150))
RETRATO = dict(mira=(0, 0, .44), dist=2.55, giro=32)
O = V(0, 0, Z0)


def C(*p):
    return (p[0], p[1], p[2] + Z0, *p[3:])


def rueda(c, R=.088, ancho=.026):
    """Llanta con taco, aro cromado, masa y rayos cruzados. Eje en X."""
    c = V(*c)
    pf = [(R - .022 + .022 * np.cos(t), ancho * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 30)]

    def taco(v):
        r = np.hypot(v[:, 0], v[:, 1])
        th = np.arctan2(v[:, 1], v[:, 0])
        f = suave(R - .010, R - .003, r)
        surco = np.sign(np.sin(th * 26 + np.sign(v[:, 2]) * 1.2 + np.abs(v[:, 2]) * 60)) * .0026
        k = 1 + f * surco / R
        v[:, 0] *= k
        v[:, 1] *= k
        return v
    m = (0, 90, 0)
    obs = [torno('llanta', pf, '#1b1a1c', .85, 156, c, m, relieve=taco,
                 fn=lambda p, n, co, r: (co * (.8 + .5 * ruido(p, 60))[:, None] + .012 * (p[:, 2:3] < c[2] - R * .7), r))]
    for s in (-1, 1):
        obs.append(metal(torno('aro', [(R - .040, s * .010), (R - .034, s * .017), (R - .028, s * .015)], CROMO, .15, 48, c, m)))
    obs.append(metal(torno('masa', [(0, -.026), (.007, -.026), (.008, -.018), (.017, -.016), (.017, -.011), (.010, -.008), (.010, .008),
                                    (.017, .011), (.017, .016), (.008, .018), (.007, .026), (0, .026)], CROMO, .22, 24, c, m)))
    M = rot(*m)
    for i in range(20):
        t0 = 2 * np.pi * i / 20
        t1 = t0 + (.42 if i % 2 else -.42)
        s = 1 if i % 4 < 2 else -1
        p0 = M @ V(.015 * np.cos(t0), .015 * np.sin(t0), s * .013) + c
        p1 = M @ V((R - .034) * np.cos(t1), (R - .034) * np.sin(t1), 0) + c
        obs.append(metal(cable('rayo', [(*p0, .0013), (*p1, .0013)], CROMO, .2, 5, 1)))
    return obs


def letrero(texto, c, alto, tinte, giro, grosor=.0022, rugosidad=.3):
    cu = bpy.data.curves.new('txt', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = texto, alto, grosor, 'CENTER', 'CENTER'
    cu.resolution_u = 3
    ob = bpy.data.objects.new('txt', cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    o2 = bpy.data.objects.new('letrero', me)
    bpy.context.scene.collection.objects.link(o2)
    me.materials.clear()
    p, _ = leer(o2)
    me.vertices.foreach_set('co', (p @ rot(*giro).T + V(*c)).astype(F).ravel())
    me.update()
    return pintar(o2, tinte, rugosidad)


def curvada(c, medio, r, ax, ay):
    """Caja que cae hacia los bordes, para el techo."""
    b = caja((0, 0, 0), medio, r)
    c = V(*c)

    def fn(p):
        q = p - c
        q = np.stack([q[:, 0], q[:, 1], q[:, 2] + ax * q[:, 0] ** 2 + ay * np.abs(q[:, 1]) ** 3], 1)
        return b.fn(q) * .85
    e = V(*medio) + V(0, 0, .09)
    return Prim(fn, c - e, c + e)


def hacer():
    a = Escultura('Carroceria', 0.0042)

    def s(prim, t=ROJO, k=.012, r=.16):
        a.sumar(prim, t, k, r)
    # Tina trasera, hueca, con respaldo y ventana
    s(caja(C(0, .185, .235), (.200, .150, .110), .055))
    a.restar(caja(C(0, .135, .345), (.168, .140, .150), .035), .012)
    s(caja(C(0, .315, .455), (.192, .016, .175), .016), k=.03)
    a.restar(caja(C(0, .315, .520), (.140, .05, .062), .025), .008)
    for l in (-1, 1):
        s(tubo([C(l * .1865, .105, .135, .032), C(l * .1905, .140, .198, .032), C(l * .1905, .220, .222, .032),
                C(l * .1905, .300, .198, .032), C(l * .1865, .330, .150, .026)], 6, (1.35, 1, 1)), k=.018)
        a.restar(cono(C(l * .13, .220, .088), C(l * .27, .220, .088), .101, .101), .006)
    # Piso y guardafango delantero
    s(caja(C(0, .035, .112), (.150, .150, .014), .012), NEGRO, r=.6)
    arco = [(0, -.262 + .108 * np.cos(t), .088 + .108 * np.sin(t), .017) for t in np.linspace(np.radians(18), np.radians(172), 9)]
    s(tubo([C(*p) for p in arco], 4, (2.0, 1, 1)), k=.006)
    # Máscara delantera, techo y visera
    s(elip(C(0, -.215, .385), (.092, .058, .105), (14, 0, 0)), k=.02)
    s(caja(C(0, -.170, .300), (.120, .020, .085), .018, (12, 0, 0)), k=.04)
    a.restar(elip(C(0, -.280, .400), (.046, .036, .046)), .006)
    s(curvada(C(0, .045, .672), (.222, .300, .0125), .012, 1.1, 1.0), k=0)
    s(curvada(C(0, -.262, .640), (.196, .040, .008), .007, 1.0, 0), AMAR, 0, .2)

    def pinta(p, n, col, rug):
        x, y, z = p[:, 0], p[:, 1], p[:, 2] - Z0
        rojo = np.linalg.norm(col - color(ROJO), axis=1) < .03
        lado = rojo & (np.abs(n[:, 0]) > .55) & (y > .02)
        for z0, w, t in ((.262, .017, CREMA), (.232, .010, AMAR), (.300, .008, AZUL)):      # Ondas laterales
            col[lado & (np.abs(z - z0 - .016 * np.sin(y * 21 + 1)) < w)] = color(t)
        atras = rojo & (n[:, 1] > .6) & (z < .37)
        col[atras & (np.abs(z - .318) < .009)] = color(CREMA)
        col[atras & (np.abs(z - .300) < .004)] = color(AMAR)
        techo = rojo & (n[:, 2] > .5) & (z > .55)
        col[techo & (np.abs(x) < .100)] = color(CREMA)
        col[techo & (np.abs(np.abs(x) - .112) < .006)] = color(AMAR)
        col[techo & (np.abs(x) + np.abs(((y * 7) % 1) - .5) * .13 < .045)] = color(AZUL)
        frente = rojo & (y < -.18) & (z > .22)
        fl = .335 + .030 * np.abs(np.sin(x * 60)) - .25 * np.abs(x)
        col[frente & (z < fl) & (z > fl - .012)] = color(AMAR)
        col[frente & (z <= fl - .012) & (z > fl - .030)] = color(CREMA)
        polvo = suave(.24, .08, z) * suave(-.2, .5, fbm(p, 16, 3)) * .45
        col = col * (1 - polvo[:, None]) + color('#7a6248') * polvo[:, None]
        return col, np.clip(rug + polvo * .6, .08, 1)
    carro = a.malla(None, pinta, 1)

    m = Escultura('Mecanica', 0.0040)

    def t_(prim, c, k=.01, r=.5):
        m.sumar(prim, c, k, r)
    t_(elip(C(0, -.085, .330), (.052, .082, .044), (-6, 0, 0)), AZUL, .02, .15)             # Tanque
    t_(caja(C(0, .020, .318), (.060, .066, .022), .020, (3, 0, 0)), NEGRO, .02, .45)        # Asiento del chofer
    t_(caja(C(0, .185, .262), (.160, .085, .034), .026), VINO, .012, .4)                    # Asiento de pasajeros
    t_(caja(C(0, .282, .375), (.160, .022, .098), .020, (-8, 0, 0)), VINO, .012, .4)
    t_(caja(C(0, -.075, .205), (.044, .050, .058), .012), '#8f9296', .01, .4)               # Motor
    t_(elip(C(0, -.030, .165), (.052, .058, .046)), '#75787c', .02, .4)

    def costuras(p):
        z = p[:, 2] - Z0
        return np.minimum(np.abs(np.sin(p[:, 0] * 78)), np.abs(np.sin((p[:, 1] + z) * 78)))

    def tapiz(p, n, col, rug):
        cuero = np.linalg.norm(col - color(VINO), axis=1) < .02
        return col * np.where(cuero, .62 + .5 * suave(.02, .3, costuras(p)), .9 + .15 * ruido(p, 30))[:, None], rug

    def bulto(p, n):
        z = p[:, 2] - Z0
        cuero = (p[:, 1] > .08) & (z > .22)
        motor = (z < .27) & (p[:, 1] < -.03) & (z > .17)
        return np.where(cuero, .0045 * suave(0, .7, costuras(p)), 0) + np.where(motor, .0045 * np.sign(np.sin(z * 520)), 0)
    meca = m.malla(bulto, tapiz, 1)

    obs = []

    def ch(pts, r=.0075, t=CROMO, n=6, met=True, rug=.16):
        o = cable('tubo', [(*C(*p), r) for p in pts], t, rug, 10, n)
        obs.append(metal(o) if met else o)
    for c in ((0, -.262, .088), (.190, .220, .088), (-.190, .220, .088)):
        obs += rueda(C(*c))
    for l in (-1, 1):
        # Horquilla, parantes del toldo, baranda y defensa
        ch([(l * .034, -.262, .088), (l * .036, -.232, .230), (l * .036, -.200, .400)], .0085)
        ch([(l * .150, -.150, .240), (l * .172, -.178, .420), (l * .188, -.200, .622)], .0078)
        ch([(l * .196, .070, .290), (l * .200, .060, .480), (l * .200, .055, .622)], .0078)
        ch([(l * .184, .318, .560), (l * .186, .312, .600)], .0078)
        ch([(l * .196, .070, .420), (l * .197, .180, .425), (l * .186, .300, .430)], .0060)
        ch([(l * .150, -.150, .245), (l * .165, -.040, .150), (l * .168, .060, .140)], .0080)
        # Timón, puños y espejos
        ch([(0, -.180, .438), (l * .060, -.168, .452), (l * .118, -.135, .446)], .0062)
        ch([(l * .096, -.148, .449), (l * .140, -.122, .443)], .0095, NEGRO, 2, False, .7)
        ch([(l * .172, -.182, .500), (l * .214, -.206, .528), (l * .236, -.208, .545)], .0042)
        obs.append(metal(esfera('espejo', C(l * .245, -.212, .556), (.026, .009, .034), CROMO, .10, 24, (0, l * 14, 0))))
        obs.append(esfera('luna', C(l * .245, -.2045, .556), (.022, .0045, .029), '#9fc4d6', .03, 20, (0, l * 14, 0)))
        # Direccionales, faros de atrás y faldones
        obs.append(esfera('direccional', C(l * .098, -.214, .345), (.015, .015, .012), '#f08a12', .1, 16))
        obs.append(metal(torno('cerco', [(.021, -.004), (.024, .004), (.020, .008)], CROMO, .15, 24, C(l * .150, .328, .250), (-90, 0, 0))))
        obs.append(esfera('piloto', C(l * .150, .333, .250), (.020, .009, .020), '#d0121a', .08, 20))
        obs.append(pieza('faldon', (.024, .003, .026), C(l * .192, .345, .118), NEGRO, .7, .002, (8, 0, 0)))
    ch([(0, -.050, .150), (.075, -.020, .100), (.095, .120, .098), (.098, .330, .108)], .0095)   # Escape
    ch([(.098, .250, .105), (.099, .345, .112)], .0150)
    ch([(-.118, -.225, .180), (0, -.262, .215), (.118, -.225, .180)], .0068)
    # Faro grande y corneta
    f = C(0, -.262, .402)
    obs.append(metal(torno('faro', [(.030, -.020), (.047, -.008), (.050, .006), (.046, .012), (.041, .009)], CROMO, .12, 40, f, (90, 0, 0))))
    obs.append(esfera('vidrio', V(*f) + V(0, -.006, 0), (.041, .014, .041), '#fff3cf', .05, 32,
                      fn=lambda p, n, c, r: (c * (.72 + .28 * np.abs(np.sin(p[:, 0] * 300)))[:, None], r)))
    obs.append(metal(torno('corneta', [(.002, 0), (.008, .018), (.022, .034), (.024, .036)], CROMO, .15, 24, C(.075, -.232, .305), (90, 0, 0))))

    # Parabrisas con marco y franja rotulada
    def vidrio(p, n, c, r):
        z = p[:, 2] - Z0
        k = suave(.02, .0, np.abs(((p[:, 0] * .9 + z) * 5) % 1 - .32) - .08)
        return c * (1 + 1.4 * k)[:, None], r
    obs.append(pieza('parabrisas', (.160, .0035, .098), C(0, -.196, .540), '#1d4250', .04, .003, (10, 0, 0), fn=vidrio))
    for z0, y0, w in ((.446, -.180, .162), (.636, -.214, .172)):
        ch([(-w, y0, z0), (w, y0, z0)], .0055, NEGRO, 2, False, .5)
    obs.append(pieza('franja', (.150, .003, .020), C(0, -.2075, .578), AMAR, .3, .002, (10, 0, 0)))
    obs.append(letrero('AL TOQUE', C(0, -.2125, .577), .036, '#8d0f17', (100, 0, 0)))
    obs.append(letrero('AYACUCHO', C(0, .3325, .355), .040, CREMA, (90, 0, 180)))
    obs.append(pieza('placa', (.040, .003, .015), C(0, .334, .205), '#f7f4ea', .4, .002))
    obs.append(letrero('SYS-036', C(0, .3385, .205), .022, NEGRO, (90, 0, 180), .0012))

    # Flecos del toldo, pompones del parabrisas y banderines
    tintes = [AMAR, '#1f6f78', CREMA, '#d9541f', ROJO]
    k = 0
    for l in (-1, 1):
        for y in np.linspace(-.225, .315, 27):
            z = .672 - 1.1 * .212 ** 2 - abs(y - .045) ** 3 - .012
            obs.append(cable('fleco', [(*C(l * .216, y, z + .004), .0050), (*C(l * .220, y, z - .016), .0058), (*C(l * .218, y + .002, z - .036), .0030)],
                             tintes[k % 5], .9, 6, 3))
            k += 1
    for i, x in enumerate(np.linspace(-.125, .125, 9)):
        obs.append(pompon('pom', C(x, -.196, .548 - .012 * np.cos(x * 12)), .0115, tintes[i % 5], i))
    for l in (-1, 1):
        ch([(l * .150, -.262, .640), (l * .165, -.275, .770)], .0024, CROMO, 2)
        u, w = np.meshgrid(np.linspace(0, 1, 22), np.linspace(0, 1, 12))
        P = np.stack([l * .162 + l * .006 * np.sin(u * 7) * u, -.273 + .086 * u, .712 + .052 * w + .005 * np.sin(u * 6)], -1) + O
        for hoja in (P, P + V(l * .0022, 0, 0)):
            obs.append(rejilla('bandera', hoja, '#ffffff', .8, False,
                               lambda p, n, c, r, u=u: (np.where((np.abs(u.ravel() - .5) > .167)[:, None], color('#c8141d'), color('#fbf7ee')), r)))
    return [(carro, 7500), (meca, 2000), (unir('Detalles', obs), 13500)]
