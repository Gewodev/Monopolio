"""Sombrero de paja toquilla de chalán, sobre un poncho doblado."""
import numpy as np
from escultor import *

SUELO = dict(suelo='#7a4a26', suelo2='#93602f', relieve=0.0, rugosidad=.55)
CAMARA = dict(mira=(0, 0, .36), dist=2.35, alto=27)
RETRATO = dict(mira=(0, 0, .36), dist=2.25, alto=20)
GIRO, CENTRO = rot(9, -7, 0), V(0, 0, .295)


def hacer():
    # Perfil del sombrero: del centro de la copa al borde del ala
    pf = curva([(.0005, .262), (.060, .264), (.112, .266), (.150, .256), (.168, .225), (.176, .150), (.184, .070), (.196, .026), (.230, .010),
                (.290, .004), (.345, .010), (.382, .026)], 40)
    largo = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pf, axis=0), axis=1))])
    m, n = 560, 1500
    s = np.linspace(0, largo[-1], m)
    r, z = np.interp(s, largo, pf[:, 0]), np.interp(s, largo, pf[:, 1])
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    A, S_ = np.meshgrid(a, s)
    R, Z = np.repeat(r[:, None], n, 1), np.repeat(z[:, None], n, 1)

    def forma(R, Z, A):
        """Copa hendida arriba, pellizco al frente y ala con caída."""
        x, y = R * np.sin(A), -R * np.cos(A)
        copa = suave(.05, .24, Z)
        x = x * (1 - .11 * copa * suave(.05, -.15, y))
        y = y * (1 + .05 * copa)
        hondo = np.exp(-(x / .050) ** 2) * suave(.165, .10, np.abs(y)) * suave(.235, .262, Z)
        ala = suave(.20, .38, R)
        Z = Z - .052 * hondo + ala * (.050 * np.sin(A) ** 2 - .030 * np.cos(A) ** 2 - .012 * np.cos(A))
        return np.stack([x, y, Z], -1)
    P = forma(R, Z, A)
    N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
    if N[m // 2, 0, 2] < 0 and N[-10, 0, 2] < 0:
        N = -N
    if N[-10, 0, 2] < 0:
        N = -N
    # Tejido: hileras de trenza con hebras que pasan por arriba y por abajo
    fila = .0125
    iv = np.floor(S_ / fila)
    cv = S_ / fila - iv
    por = np.maximum(np.round(2 * np.pi * np.interp((iv + .5) * fila, s, r) / .0150), 6)
    cu = A / (2 * np.pi) * por + .5 * (iv % 2)
    iu, fu = np.floor(cu), cu - np.floor(cu)
    arriba = (iu + iv) % 2
    lomo = np.sin(np.pi * cv) ** .55
    h1 = arriba * np.sin(np.pi * fu) ** .5 * lomo + (1 - arriba) * .42 * np.abs(np.sin(np.pi * cv * 3)) ** .7
    H = .0052 * (h1 - .4) + .0010 * np.sin(np.pi * cv * 6) * arriba
    F1 = np.sin(iu * 12.9898 + iv * 78.233) * 43758.5453
    azar = (F1 - np.floor(F1))
    canto = suave(largo[-1] - .010, largo[-1] - .004, S_) * .006
    arriba_p = P + N * (H + canto)[..., None]
    abajo_p = P - N * (.0065 - .5 * H + canto)[..., None]
    hoja = np.concatenate([arriba_p, abajo_p[::-1]], 0)
    luz = np.concatenate([(.50 + .60 * np.clip(h1, 0, 1)) * (.82 + .32 * azar), ((.50 + .60 * np.clip(h1, 0, 1)) * (.82 + .32 * azar))[::-1]], 0)
    hoja = hoja @ GIRO.T + CENTRO
    c1 = color('#e6c277')

    def paja(p, nn, col, rug):
        t = suave(-.3, .5, fbm(p, 5, 3))[:, None]
        return (c1 * (1 - t) + color('#d2a354') * t) * luz.ravel()[:, None], np.full(len(p), .62, F)
    sombrero = rejilla('Sombrero', hoja, '#e6c277', .6, True, paja)
    arriba = np.concatenate([N, -N[::-1]], 0).reshape(-1, 3) @ GIRO.T
    orientar(sombrero, lambda p: arriba)

    # Cinta con lazo y pluma
    obs = []
    copa = (pf[:, 0] > .165) & (pf[:, 1] > .02)
    sc = np.linspace(*[np.interp(-z, -pf[copa, 1], largo[copa]) for z in (.118, .050)], 26)
    rc, zc = np.interp(sc, largo, pf[:, 0]), np.interp(sc, largo, pf[:, 1])
    A2, _ = np.meshgrid(np.linspace(0, 2 * np.pi, 220, endpoint=False), sc)
    B = forma(np.repeat(rc[:, None], 220, 1), np.repeat(zc[:, None], 220, 1), A2)
    fuera = .0095 + .0020 * np.sin(np.linspace(0, np.pi, 26))
    B = B + np.stack([np.sin(A2), -np.cos(A2), 0 * A2], -1) * fuera[:, None, None]
    cinta = rejilla('cinta', B @ GIRO.T + CENTRO, '#1a1012', .45, True,
                    lambda p, n, c, r: (c * (.8 + .5 * np.abs(np.sin((np.arange(len(p)) // 220) * 1.35)))[:, None], r))
    orientar(cinta, lambda p: (p - CENTRO) * V(1, 1, 0))
    obs.append(cinta)
    lado = V(.186, -.012, .062) @ GIRO.T + CENTRO
    for dz, dy, g in ((.020, -.034, 24), (.020, .034, -24)):
        obs.append(esfera('lazo', lado + V(.010, dy, dz * .3), (.0105, .034, .017), '#1a1012', .42, 24, (g, 0, 0), relieve=lambda q: .0022 * np.sin(q[:, 2] * 420)))
    for dy, g in ((-.022, 18), (.020, -14)):
        obs.append(pieza('cola', (.003, .011, .032), lado + V(.016, dy, -.030), '#1a1012', .45, .002, (g, -14, 0)))
    obs.append(esfera('nudo', lado + V(.014, 0, .002), (.012, .013, .015), '#231417', .4, 20))
    # Flor de retama y pluma roja prendidas en la cinta
    for i in range(6):
        an = i * np.pi / 3
        obs.append(esfera('petalo', lado + V(.022, .060 + .012 * np.cos(an), .008 + .012 * np.sin(an)), (.005, .0095, .0095), '#c22a30', .55, 14))
    obs.append(esfera('boton', lado + V(.027, .060, .008), .0062, '#f0b429', .5, 14))
    barbas = []
    raquis = curva([(*(lado + V(.016, .030, .012)), .0022), (*(lado + V(.040, .085, .100)), .0020), (*(lado + V(.030, .175, .185)), .0008)], 22)
    for i, q in enumerate(raquis[3:]):
        t = i / (len(raquis) - 4)
        w = .040 * np.sin(np.pi * (.12 + .82 * t)) ** .8
        d = raquis[min(i + 4, len(raquis) - 1)][:3] - raquis[i + 2][:3]
        d /= np.linalg.norm(d) + 1e-9
        nrm = np.cross(d, [1, 0, 0])
        for sgn in (-1, 1):
            barbas.append([(*q[:3], .0024), (*(q[:3] + nrm * sgn * w * .6 + d * w * .5), .0028), (*(q[:3] + nrm * sgn * w + d * w * 1.1), .0006)])
    obs.append(mechones(barbas, '#c22a30', .6, 5, 3, .18))
    obs.append(cable('raquis', raquis, '#f3e6c8', .5, 6, 1))
    adornos = unir('Adornos', obs)

    # Poncho doblado: cuatro capas de telar
    capas = []
    telas = [('#7c1d2b', '#e9a92c', '#f0e2c4'), ('#1f6f78', '#f0e2c4', '#d9541f'), ('#7c1d2b', '#1c1a28', '#e9a92c'), ('#b3202e', '#e9a92c', '#1f6f78')]
    for i, (base, f1, f2) in enumerate(telas):
        z0 = Z0 + .026 + i * .043
        half = (.232 - .006 * i, .176 - .004 * i, .0205)
        t = Escultura('capa', .0046).sumar(caja((.004 * (-1) ** i, .003 * i, z0), half, .0200, (0, 0, (-1) ** i * 2.5)), base, 0, .92)
        cb, c1_, c2_ = color(base), color(f1), color(f2)

        def telar(p, n, col, rug, cb=cb, c1_=c1_, c2_=c2_):
            u = p[:, 0]
            col = np.tile(cb, (len(p), 1))
            k = np.abs(((u + .30) / .058) % 1 - .5) * 2
            col[k < .30] = c1_
            col[k < .22] = c2_
            col[k < .12] = cb
            zz = np.abs(((p[:, 1] / .026 + .5) % 1) - .5) * 2
            col[(k > .52) & (np.abs(k - .60 - .26 * zz) < .07)] = c1_
            col[k > .97] = c2_
            hilo = .78 + .22 * np.sin(p[:, 0] * 1000) * np.sin((p[:, 1] + p[:, 2]) * 700)
            return col * hilo[:, None], rug
        capas.append(t.malla(lambda p, n: .0022 * fbm(p, 11, 3) + .0009 * np.sin((p[:, 1] + p[:, 2]) * 700), telar, 1))
        g = np.random.default_rng(i)
        for x in np.linspace(-half[0] + .014, half[0] - .014, 23):
            y = -half[1] - .001 + .003 * i
            capas.append(cable('fleco', [(x, y + .004, z0 + .002, .0050), (x + g.uniform(-.004, .004), y - .013, z0 - .006, .0054), (x + g.uniform(-.006, .006), y - .024, z0 - .020, .0030)],
                               (base, f1, f2)[int(abs(x) * 60) % 3], .95, 6, 4))
    poncho = unir('Poncho', capas)
    return [(sombrero, 8500), (adornos, 5500), (poncho, 5200)]
