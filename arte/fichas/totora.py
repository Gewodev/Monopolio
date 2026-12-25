"""Caballito de totora de Huanchaco remontando la ola, con red, pescado y remo de caña."""
import numpy as np
from escultor import *

JUNCO, SOGA = '#c9a452', '#8a6a3c'
SUELO = dict(suelo='#0b5566', suelo2='#1f8d92', relieve=0.014, rugosidad=.10, agua=True)
CAMARA = dict(mira=(0, 0, .46), dist=2.6)
RETRATO = dict(mira=(0, 0, .48), dist=2.5, giro=34)

# Eje del caballito: popa cortada atrás, proa afilada que se levanta.
EJE = curva([(0, .355, .118), (0, .220, .122), (0, .070, .150), (0, -.070, .212), (0, -.180, .315), (0, -.258, .450), (0, -.308, .610), (0, -.330, .775)], 10)
EJE[:, 2] += Z0
LARGO = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(EJE, axis=0), axis=1))])
LARGO /= LARGO[-1]


def punto(t):
    return np.array([np.interp(t, LARGO, EJE[:, i]) for i in range(3)])


def marco(t):
    """Lado, arriba y avance en un punto del eje."""
    av = punto(min(t + .01, 1)) - punto(max(t - .01, 0))
    av /= np.linalg.norm(av)
    x = np.array([1.0, 0, 0])
    return x, np.cross(av, x), av


def radio(t):
    """Grosor de cada haz a lo largo del caballito."""
    return float(np.interp(t, [0, .12, .35, .55, .75, .9, 1], [.055, .061, .062, .054, .037, .020, .008]))


def hacer():
    g = np.random.default_rng(8)
    obs = []
    base = color(JUNCO)
    popa = marco(0)[2]

    def junco(cx, cy, r, k, t0, t1, haz):
        pts = []
        for t in np.linspace(t0, t1, 30):
            u, w, _ = marco(t)
            R = radio(t)
            pts.append((*(punto(t) + u * (haz * R * .86 + cx * R) + w * cy * R), max(r * (R / .074) ** .72, .0016)))

        def tono(p, n, c, rr):
            nudo = suave(.10, .0, np.abs(np.sin(p[:, 1] * 24 + p[:, 2] * 24 + k * 9))) * .22
            c = base * (k * (1 + .16 * ruido(p * V(6, 1, 1), 60)) - nudo)[:, None]
            verde = (suave(.3, -.2, p[:, 1]) * .10)[:, None]
            c = c * (1 - verde) + color('#8a9a3e') * verde
            return np.where((np.abs(n @ popa) > .8)[:, None], color('#efdca6') * k, c), rr
        return cable('junco', pts, JUNCO, .62, 7, 1, fn=tono)
    for haz in (-1, 1):
        for i in range(19):                                   # Corteza de cada haz
            a = 2 * np.pi * i / 19 + g.uniform(-.06, .06)
            obs.append(junco(.87 * np.cos(a), .87 * np.sin(a), .0128, g.uniform(.72, 1.18), g.uniform(0, .030), 1, haz))
        for i in range(8):                                    # Relleno, se ve en la popa
            a = 2 * np.pi * i / 8
            obs.append(junco(.48 * np.cos(a), .48 * np.sin(a), .0190, g.uniform(.65, .95), g.uniform(.004, .02), .55, haz))
        obs.append(junco(0, 0, .0210, .8, .008, .5, haz))
        for i in range(7):                                    # Haz menor: forma la caja donde va la red
            a = 2 * np.pi * i / 7
            pts = []
            for t in np.linspace(.03, .40, 16):
                u, w, _ = marco(t)
                R = radio(t)
                q = punto(t) + u * haz * (R * 1.28 + .018 * np.cos(a)) + w * (R * .92 + .018 * np.sin(a))
                pts.append((*q, .0085 * (1 - .75 * suave(.32, .40, t))))
            kk = g.uniform(.75, 1.15)
            obs.append(cable('bordillo', pts, JUNCO, .62, 7, 1, fn=lambda p, n, c, r, kk=kk: (c * (kk * (1 + .14 * ruido(p * V(6, 1, 1), 60)))[:, None], r)))
    juncos = unir('Juncos', obs)

    # Amarres de soga torcida
    obs = []

    def soga(pts, r=.0068):
        c = np.asarray(pts, float)
        n = len(c)
        return cable('soga', np.c_[c, np.full(n, r)], SOGA, .9, 9, 1, relieve=lambda s, a: r * .30 * np.cos(3 * a + s * n * 1.25),
                     fn=lambda p, nn, cc, rr: (cc * (.75 + .4 * ruido(p, 130))[:, None], rr))

    def vuelta(t, extra=1.0, corre=0.0, alza=0.0):
        """Contorno de los dos haces juntos; `corre` lo vuelve diagonal."""
        pts = []
        for a in np.linspace(0, 2 * np.pi, 41):
            tt = float(np.clip(t + corre * np.sin(a), 0, 1))
            u, w, _ = marco(tt)
            R = radio(tt)
            cx = np.cos(a) * (R * 1.95 + .006) * extra
            cy = np.sin(a) * ((R * 1.06 + .006) * extra + alza * max(np.sin(a), 0)) * (1 - .16 * np.exp(-(cx / (R * .55)) ** 2))
            pts.append(punto(tt) + u * cx + w * cy)
        return pts
    for t in (.445, .463, .56, .575, .67, .683, .77, .782, .86, .871, .935, .945):
        obs.append(soga(vuelta(t)))
    for t0, t1 in ((.463, .56), (.575, .67), (.683, .77), (.782, .86)):
        for s in (-1, 1):
            obs.append(soga(vuelta((t0 + t1) / 2, 1.01, s * (t1 - t0) / 2 * .95), .0050))
    for t in (.085, .100, .30, .315):
        obs.append(soga(vuelta(t, 1.02, 0, .034)))

    # Red de pesca amontonada con sus boyas
    u, w, av = marco(.20)
    c0 = punto(.20) + w * .070
    for i in range(26):
        a0 = g.uniform(0, 6.28)
        pts = []
        for s in np.linspace(0, 1, 9):
            th, ph = a0 + s * g.uniform(2.5, 4), g.uniform(.1, 1.2)
            pts.append((*(c0 + u * .062 * np.cos(th) * np.sin(ph + .5) + av * .082 * np.sin(th) * np.sin(ph + .5) + w * (.038 * np.cos(ph) - .006)), .0026))
        obs.append(cable('red', pts, ('#3f8f8a', '#5aa79d', '#2d6f72')[i % 3], .85, 5, 4))
    for i in range(7):
        q = c0 + u * g.uniform(-.055, .055) + av * g.uniform(-.075, .075) + w * g.uniform(.022, .040)
        obs.append(esfera('boya', q, (.0135, .0135, .010), '#e0561c', .45, 16))

    # Remo de caña partida, apoyado en diagonal
    p0, p1 = V(-.150, .330, Z0 + .175), V(.110, -.290, Z0 + .610)
    s = np.linspace(0, 1, 40)

    def cana(p, nn, c, r):
        t = ((p - p0) @ (p1 - p0)) / float((p1 - p0) @ (p1 - p0))
        k = suave(.012, .0, np.abs(((t * 7) % 1) - .5) / 7)
        return c * (1 + .12 * ruido(p, 30) - .45 * k)[:, None], r
    obs.append(cable('remo', np.c_[p0 + (p1 - p0) * s[:, None], .0135 + .0022 * (np.abs((s * 7) % 1 - .5) < .08)], '#d8b767', .35, 12, 1, fn=cana))

    # Pescado fresco sobre la popa
    for i, (dx, t, gi) in enumerate(((-.030, .055, 12), (.026, .070, -10), (.004, .045, 2))):
        u, w, av = marco(t)
        q = punto(t) + w * (.072 + .010 * (i == 2)) + u * dx
        f = Escultura('pez', .0034)
        f.sumar(elip((0, 0, 0), (.016, .058, .022)), '#b9c6cc', .01, .18)
        for lado in (-1, 1):
            f.sumar(tubo([(0, .050, 0, .009), (0, .070, lado * .012, .005), (0, .084, lado * .022, .002)], 4, (.5, 1, 1)), '#8fa3ad', .01, .25)
        f.sumar(tubo([(0, -.018, .018, .006), (0, .014, .030, .003)], 4, (.5, 1, 1)), '#6f8792', .01, .3)

        def escama(p, n, c, r):
            c = c * (1 - .62 * suave(.002, .016, p[:, 2]))[:, None]
            c = c * (.88 + .2 * np.sin(p[:, 1] * 520) * np.sin(p[:, 2] * 520))[:, None]
            c[np.linalg.norm(p * V(0, 1, 1) - V(0, -.040, .006), axis=1) < .0055] = color('#0c0c0e')
            return c, r
        o = f.malla(None, escama, 1)
        p, _ = leer(o)
        M = np.stack([u, av, w], 1).astype(F) @ rot(4, 82, gi)
        o.data.vertices.foreach_set('co', (p @ M.T + V(*q)).astype(F).ravel())
        o.data.update()
        obs.append(o)
    amarres = unir('Amarres', obs)

    # Ola que levanta la proa, con espuma
    ola = Escultura('Ola', .0052)
    ola.sumar(elip((0, -.150, Z0 + .010), (.300, .160, .185)), '#13707c', .05, .10)
    ola.sumar(elip((0, .080, Z0 - .020), (.300, .230, .120)), '#13707c', .10, .10)
    ola.restar(caja((0, 0, Z0 - .12), (.6, .6, .115), .001), .002)
    ola.restar(Prim(lambda p: .335 - np.hypot(p[:, 0], p[:, 1]), V(-.6, -.6, 0), V(.6, .6, .6)), .06)

    def mar(p, n):
        return .012 * fbm(p * V(1, 1.7, .6), 9, 4) + .0025 * ruido(p, 55)

    def agua(p, n, c, r):
        z = p[:, 2] - Z0
        t = suave(.02, .15, z)[:, None]
        col = color('#0a4a5c') * (1 - t) + color('#2fa7a2') * t
        _, b = celulas(p * V(1, 1, .8) + .02 * fbm(p, 12, 3)[:, None], 17)
        cresta = suave(.085, .150, z + .05 * fbm(p, 13, 4)) * suave(-.02, -.10, p[:, 1] + .02 * ruido(p, 20))
        orilla = suave(.030, .004, z) * suave(-.1, .3, fbm(p, 10, 3))
        casco = suave(.215, .165, np.abs(p[:, 0]) + .030 * fbm(p, 22, 3)) * suave(.05, .09, z) * .85
        espuma = np.clip(np.maximum(np.maximum(cresta, orilla * .8), casco) * (.35 + suave(.34, .06, b)), 0, 1)[:, None]
        return col * (1 - espuma) + color('#eef7f4') * espuma, np.clip(.07 + .55 * espuma[:, 0], .05, 1)
    gotas = [esfera('gota', (x, y, Z0 + z), r, '#e4f3f1', .1, 10) for x, y, z, r in
             zip(g.uniform(-.24, .24, 26), g.uniform(-.34, -.20, 26), g.uniform(.10, .25, 26), g.uniform(.0035, .0085, 26))]
    return [(juncos, 10500), (amarres, 7500), (unir('Ola', [ola.malla(mar, agua, 1)] + gotas), 3200)]
