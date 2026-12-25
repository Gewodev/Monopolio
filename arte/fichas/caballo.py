"""Caballo peruano de paso, alazán, con apero de chalán y la mano izquierda en pleno término."""
import numpy as np
from escultor import *

PELO, CRIN, CUERO, PLATA = '#7d3c1a', '#ecd6a6', '#2a1510', '#d9d6cf'
ROSTRO = dict(mira=(0, -.34, .86), dist=1.0, giros=(40, 88), alto=6)
SUELO = dict(suelo='#b98d52', suelo2='#d2ad74', relieve=0.010)
K = .90


def h(p):
    return (p[0] * K, (p[1] - .035) * K, p[2] * K + Z0, *[r * K for r in p[3:]])


def T(*ps):
    return [h(p) for p in ps]


def hacer():
    a = Escultura('Caballo', 0.0042)
    e = lambda c, r, k=.05, par=False, g=None, t=PELO: a.sumar(elip(h(c), [x * K for x in r], g), t, k, .55, par)
    tu = lambda ps, k=.03, ach=(1, 1, 1), t=PELO, par=False: a.sumar(tubo(T(*ps), 6, ach), t, k, .55, par)
    # Tronco
    e((0, .06, .548), (.118, .235, .122))
    e((0, -.130, .550), (.104, .112, .132))
    e((0, .235, .572), (.112, .132, .122))
    e((.066, -.110, .560), (.050, .080, .125), .035, True, (8, 0, 0))
    e((.064, .255, .520), (.060, .100, .135), .04, True, (-14, 0, 0))
    e((0, -.050, .668), (.036, .095, .034), .05)
    e((.040, -.215, .520), (.044, .040, .060), .025, True)
    # Cuello arqueado
    tu([(0, -.120, .600, .138), (0, -.205, .715, .112), (0, -.272, .830, .086), (0, -.306, .908, .064)], .05, (.62, 1, 1))
    # Cabeza
    e((0, -.330, .888), (.044, .060, .066), .03)
    tu([(0, -.338, .905, .046), (0, -.388, .826, .037), (0, -.424, .764, .031), (0, -.436, .738, .029)], .03, (.92, 1, 1))
    e((.026, -.330, .858), (.021, .046, .050), .02, True)
    e((.014, -.442, .752), (.017, .020, .022), .014, True)
    e((0, -.424, .722), (.022, .020, .015), .012)
    a.restar(cono(h((.017, -.4665, .752)), h((.027, -.452, .760)), .0062 * K, .0050 * K), .006, True)
    a.restar(tubo(T((0, -.4585, .728, .003), (.018, -.446, .729, .003), (.028, -.414, .744, .0026)), 4), .004, True)
    e((.034, -.356, .912), (.016, .020, .017), .012, True)
    tu([(.025, -.296, .950, .014), (.032, -.292, .985, .0175), (.030, -.300, 1.018, .010), (.026, -.306, 1.036, .003)], .012, (1, .65, 1), par=True)
    a.restar(tubo(T((.029, -.312, .968, .006), (.032, -.309, .992, .009), (.029, -.313, 1.014, .004)), 4), .005, True)

    # Patas
    def pata(ps, casco, giro=0):
        tu(ps, .035)
        (x, y, z), m = casco, rot(giro)
        q = lambda dy, dz: h((x, y + (m @ V(0, dy, dz))[1], z + (m @ V(0, dy, dz))[2]))
        a.sumar(cono(q(0, .030), q(-.012, -.002), .0245 * K, .0315 * K), '#2b211c', .006, .35)
    # Mano derecha apoyada
    pata([(-.062, -.135, .500, .066), (-.062, -.142, .400, .047), (-.060, -.150, .310, .034), (-.060, -.150, .285, .032), (-.059, -.142, .190, .0225), (-.059, -.142, .110, .0215),
          (-.059, -.145, .088, .0265), (-.059, -.158, .050, .0225)], (-.059, -.168, .010))
    # Mano izquierda en término: se abre hacia afuera y adelante
    pata([(.062, -.135, .510, .066), (.080, -.205, .440, .047), (.102, -.268, .398, .036), (.107, -.282, .380, .033), (.122, -.292, .300, .0230), (.132, -.292, .232, .0215),
          (.134, -.292, .212, .0265), (.138, -.276, .180, .0225)], (.142, -.262, .148), 38)
    # Patas traseras
    pata([(.066, .270, .470, .088), (.074, .225, .372, .064), (.072, .282, .275, .039), (.072, .300, .250, .036), (.070, .290, .170, .0250), (.069, .284, .112, .0225),
          (.069, .280, .090, .0275), (.069, .264, .050, .0230)], (.069, .254, .010))
    pata([(-.066, .240, .470, .088), (-.074, .165, .380, .064), (-.072, .195, .278, .039), (-.071, .206, .252, .036), (-.069, .172, .172, .0250), (-.068, .152, .112, .0225),
          (-.068, .146, .090, .0275), (-.068, .128, .050, .0230)], (-.068, .118, .010))

    def relieve(p, n):
        venas = .0010 * (1 - np.abs(ruido(p * V(1, 1, .6), 17)))
        return venas + .0007 * fbm(p * V(1, .35, 1), 160, 2)

    def pinta(p, n, col, rug):
        q = np.stack([p[:, 0] / K, p[:, 1] / K + .035, (p[:, 2] - Z0) / K], 1)
        x, y, z = q.T
        casco = col[:, 0] < .06
        tono = 1 + .30 * fbm(p, 6, 3) - .35 * suave(.52, .42, z) * suave(-.2, .1, y) + .10 * ruido(p * V(1, .3, 1), 140)
        c = col * tono[:, None]
        # Más oscuro en extremidades y hocico
        t = suave(.36, .16, z)[:, None] * .55 * (y > -.6)[:, None]
        c = c * (1 - t) + color('#4a1c0c') * t
        t = (suave(-.425, -.455, y) * suave(.60, .70, z))[:, None] * .8
        c = c * (1 - t) + color('#3a2018') * t
        # Lista blanca en la cara y calcetines
        cara = suave(.018, .010, np.abs(x) + .004 * ruido(p, 60)) * suave(.75, .78, z) * suave(.935, .90, z) * (n[:, 1] < -.35) * suave(-.33, -.35, y)
        media = lambda sx, sy, zc: suave(.055, .045, np.abs(x - sx)) * suave(.09, .08, np.abs(y - sy)) * suave(zc + .012, zc - .012, z + .010 * ruido(p, 45))
        cal = np.maximum(media(.135, -.285, .255) * (y < -.2), media(-.068, .13, .135))
        t = np.maximum(cara, cal)[:, None]
        c = c * (1 - t) + color('#efe6d6') * t
        c[casco] = color('#2b211c') * (.8 + .5 * suave(-.2, .6, np.sin(p[casco, 2] * 900)))[:, None]
        o = (np.linalg.norm(q - V(.031, -.305, .990) * np.where(x[:, None] < 0, V(-1, 1, 1), 1), axis=1) < .02) & (n[:, 1] < -.2)
        c[o] *= .5
        return c, np.where(casco, .3, .56 + .12 * ruido(p, 30))
    cuerpo = a.malla(relieve, pinta)

    obs, g = [], np.random.default_rng(4)
    # Crin: cae hacia la derecha del caballo
    crin = []
    for t in np.linspace(0, 1, 46):
        c = curva([(0, -.050, .725), (0, -.125, .800), (0, -.200, .895), (0, -.262, .962), (0, -.292, .985)], 12)
        o = c[int(t * (len(c) - 1))]
        for lado in ((-1,) if t < .97 else (-1, 1)):
            largo = (.17 + .05 * np.sin(t * 3.1)) * g.uniform(.75, 1.1)
            o2 = o + np.array([lado * .010, .004, -.012])
            m = o + np.array([lado * (.056 + .012 * g.uniform(-1, 1)), .020 + g.uniform(-.012, .014), -largo * .45])
            f = o + np.array([lado * (.070 + .014 * g.uniform(-1, 1)), .040 + g.uniform(-.022, .026), -largo])
            crin.append(T((*o2, .0100), (*m, .0085), (*f, .0015)))
    for i in range(11):  # Copete sobre la frente
        x = g.uniform(-.018, .018)
        crin.append(T((x * .5, -.296, .984, .0075), (x, -.350, .955, .0065), (x * 1.6, -.372 + g.uniform(-.006, .004), .885 + g.uniform(-.02, .02), .0012)))
    # Cola
    for i in range(64):
        b = g.normal(0, 1, 2)
        ab = np.clip(b * .024, -.05, .05)
        crin.append(T((ab[0] * .35, .350, .630 + ab[1] * .3, .011), (ab[0] * .8, .405 + ab[1] * .4, .590, .011), (ab[0] * 1.3, .425 + ab[1], .430, .0105),
                      (ab[0] * 1.8, .420 + ab[1] * 1.5, .270 + g.uniform(-.03, .03), .0080), (ab[0] * 1.6 + g.uniform(-.01, .01), .440 + ab[1] * 1.4, .110 + g.uniform(-.02, .08), .0012)))
    pelo = mechones(crin, CRIN, .62, 6, 4)

    # Pellón y montura
    m = Escultura('Pellon', 0.0042)
    piel = Escultura('x')
    piel.ops = [o for o in a.ops if o[1].hi[2] > .42]
    zona = caja(h((0, .060, .640)), (.30, .118 * K, .150 * K), .025)
    m.ops = [('+', Prim(lambda p: np.maximum(np.abs(piel.distancia(p) - .017) - .0085, zona.fn(p)), V(-.24, -.14, .42), V(.24, .18, .78)), color('#17110f'), 0, .95)]
    lana = {}

    def rizo(p, n):
        d, _ = celulas(p * V(1, 1, .45) + .004 * ruido(p, 40)[:, None], 58)
        lana['d'] = d
        return .013 * (1 - d) - .003
    pellon = m.malla(rizo, lambda p, n, c, r: (color('#1d1513') * (.35 + 1.5 * (1 - lana['d']))[:, None], r), 1)

    s = Escultura('Montura', 0.0040)
    b = lambda c, r, k=.03, g=None: s.sumar(elip(h(c), [x * K for x in r], g), '#6d3216', k, .30)
    b((0, .060, .705), (.070, .095, .030))
    b((0, .145, .735), (.074, .024, .046), .03, (-18, 0, 0))
    b((0, -.025, .735), (.050, .022, .042), .03, (16, 0, 0))
    for lado in (-1, 1):
        s.sumar(elip(h((lado * .108, .040, .655)), (.018 * K, .058 * K, .074 * K), (0, lado * 30, 0)), '#6d3216', .02, .30)

    def cuero(p, n, col, rug):
        f = np.abs(np.sin(p[:, 1] * 95) * np.sin((p[:, 2] + np.abs(p[:, 0])) * 95))
        c = col * (.62 + .55 * suave(.02, .30, f) + .15 * fbm(p, 40, 2))[:, None]
        return c, rug
    montura = s.malla(lambda p, n: -.0014 * suave(.16, .03, np.abs(np.sin(p[:, 1] * 95) * np.sin((p[:, 2] + np.abs(p[:, 0])) * 95))), cuero, 1)
    obs.append(ceñir(a, h((0, .030, .550)), (1, 0, 0), (0, 0, 1), .0095, CUERO, .4, 150, 390, 26))
    for lado in (-1, 1):
        # Estribo de cajón con cantoneras de plata
        x = lado * .150
        obs.append(cable('accion', T((lado * .118, .035, .640, .0060), (lado * .140, .028, .560, .0060), (x, .022, .480, .0060)), CUERO, .4, 6, 5))
        cx = h((x, .018, .438))
        obs.append(pieza('estribo', (.026 * K, .030 * K, .036 * K), cx, '#4b2411', .35, .006, (6, 0, 0),
                         fn=lambda p, n, c, r: (c * (.8 + .35 * np.sin(p[:, 2] * 700 + 3 * ruido(p, 40)))[:, None], r)))
        for dz in (-.034, .034):
            obs.append(metal(pieza('canto', (.0275 * K, .0315 * K, .0045 * K), (cx[0], cx[1] - dz * .1, cx[2] + dz * K), PLATA, .25, .002, (6, 0, 0))))
        obs.append(metal(torno('roseta', [(0, .004), (.006, .0035), (.011, 0), (.013, -.002)], PLATA, .25, 16, (cx[0] + lado * .0245, cx[1], cx[2]), (0, lado * 90, 0))))
    ojos = []
    # Cabezada trenzada con plata
    obs.append(ceñir(a, h((0, -.408, .800)), (1, 0, 0), (0, -.80, -.58), .0052, CUERO, .4, 0, 360, 26, .12))
    obs.append(ceñir(a, h((0, -.340, .915)), (1, 0, 0), (0, -.80, .50), .0052, CUERO, .4, 0, 180, 18, .12))
    for lado in (-1, 1):
        L = V(-lado, 0, 0)
        ry = [(h((lado * .15, y, z)), L) for y, z in ((-.312, .945), (-.332, .905), (-.362, .858), (-.408, .800), (-.428, .752))]
        obs.append(trazo(a, ry, .0050, CUERO, .4))
        for y, z in ((-.332, .908), (-.405, .803)):
            q = a.tocar(h((lado * .15, y, z)), L) + V(lado * .004, 0, 0)
            obs.append(metal(torno('concha', [(0, .005), (.005, .0045), (.0095, .001), (.011, -.002)], PLATA, .22, 16, q, (0, lado * 90, 0))))
        q = a.tocar(h((lado * .15, -.430, .750)), L)
        obs.append(metal(toro_malla('argolla', q + V(lado * .004, 0, 0), .0105, .0022, PLATA, (0, 90, 0))))
        # Riendas hasta la montura
        obs.append(cable('rienda', [(*(q + V(lado * .008, .004, -.004)), .0036), *T((lado * .078, -.330, .720, .0036), (lado * .086, -.210, .700, .0036), (lado * .058, -.070, .745, .0036), (0, -.020, .790, .0036))], '#5a2c14', .5, 6, 6))
        ojos += ojo_vivo(a, h((lado * .15, -.357, .914)), (-lado, .16, 0), .0158, '#5a3214', '#5f2b12', 'horizontal', 11, .66, .50, '#c07a35')
    obs.append(matas([(-.24, .18), (.26, .10), (.02, .31)], '#a98f4a', .055, 12))
    obs.append(piedras([(-.22, -.20, .018), (.27, -.08, .014), (-.29, .02, .020), (.18, .27, .016)], '#9a7a55'))
    arreos = unir('Arreos', obs)
    return [(cuerpo, 8000), (pelo, 7500), (pellon, 1700), (montura, 1200), (arreos, 7500), (unir('Ojos', ojos), 0)]
