"""Cajón peruano de cedro con tapa clara, rombos pintados, y su cajita con baqueta."""
import numpy as np
from escultor import *

SUELO = dict(suelo='#5b2f18', suelo2='#6d3a1d', relieve=0.0, rugosidad=.4, tablas=True)
CAMARA = dict(mira=(0, 0, .40), dist=2.5, giros=(30, 205))
RETRATO = dict(mira=(0, 0, .40), dist=2.45, giro=30)
W, D, H = .158, .150, .262
C0 = Z0 + .022 + H
ROJO, AMAR, NARANJA, ROSA, AZUL, HUESO, BRONCE = '#c4242e', '#f2b01e', '#e8872a', '#d8447c', '#3a6fb8', '#fbeed2', '#c99a3c'


def poner(ob, giro=9, c=(-.035, .035, 0)):
    p, _ = leer(ob)
    ob.data.vertices.foreach_set('co', (p @ rot(0, 0, giro).T + V(*c)).astype(F).ravel())
    ob.data.update()
    return ob


def veta(p, claro, oscuro, escala=(9, 9, 1.1), desfase=0.0):
    q = p * V(*escala) + desfase
    a = fbm(q, 1.4, 3)
    anillo = np.abs(np.sin((q[:, 0] * 2.2 + a * 3.4) * 3.1))
    fibra = ruido(p * V(1, 1, .05) + desfase, 230)
    t = np.clip(.62 * suave(.25, 0, anillo) + .20 * suave(-.1, .7, a) + .16 * fibra, 0, 1)[:, None]
    return color(claro) * (1 - t) + color(oscuro) * t


def ramo(col, x, z, rombos, _hojas=()):
    """Pinta rombos anidados (x, z, radio, tinte), como los del traje del Chuto."""
    for cx, cz, R, tinte in rombos:
        d = np.abs(x - cx) / .82 + np.abs(z - cz)
        col[d < R * 1.12] = color(HUESO)
        col[d < R] = color(tinte)
        col[d < R * .62] = color(HUESO)
        col[d < R * .46] = color(AMAR)
        col[d < R * .20] = color(tinte)


def hacer():
    PI = np.pi
    # Cuerpo: caja hueca con su agujero atrás
    a = Escultura('Cuerpo', .0040)
    a.sumar(caja((0, 0, C0), (W, D, H), .010), '#7a3d1a', 0, .30)
    a.restar(caja((0, 0, C0), (W - .016, D - .016, H - .016), .004), 0)
    a.restar(cono((0, D - .05, C0 + .045), (0, D + .05, C0 + .045), .056, .056), .004)

    def lados(p, n, col, rug):
        x, y, w = p[:, 0], p[:, 1], p[:, 2] - C0
        col = veta(p, '#8a4720', '#45200d')
        col[(np.abs(x) < W - .012) & (np.abs(y) < D - .012) & (np.abs(w) < H - .012)] *= .35
        for s in (-1, 1):                                    # Costados pintados
            cara = (n[:, 0] * s > .7) & (np.abs(x) > W - .006)
            m = np.maximum(np.abs(y) / (D - .018), np.abs(w) / (H - .018))
            q = col[cara].copy()
            ramo(q, y[cara], w[cara],
                 [(0, .005, .058, ROJO), (-.062, .100, .036, NARANJA), (.060, .118, .032, ROSA), (.058, -.104, .038, NARANJA), (-.060, -.122, .032, ROSA),
                  (0, .180, .026, AZUL), (0, -.188, .026, AZUL)],
                 [(0, 0, .13, .022, 1.15), (0, 0, .13, .022, 2.1), (0, 0, .13, .022, -1.15), (0, 0, .13, .022, -2.1), (0, 0, .105, .020, .15),
                  (0, 0, .105, .020, PI - .15), (0, .10, .085, .015, 1.57), (0, -.10, .085, .015, -1.57)])
            col[cara] = q
            banda = cara & (m < 1) & (m > .945)
            col[banda] = color(ROJO)
            col[banda & (np.abs(((y + w) * 22) % 1 - .5) < .2)] = color(AMAR)
            col[cara & (m < .925) & (m > .905)] = color(HUESO)
        atras = (n[:, 1] > .7) & (y > D - .006)
        r, ang = np.hypot(x, w - .045), np.arctan2(w - .045, x)
        col[atras & (r < .080) & (r > .072)] = color(AMAR)
        col[atras & (r < .072) & (np.abs(np.sin(ang * 12)) > (r - .056) / .016)] = color(ROJO)
        gasto = suave(.35, .7, fbm(p, 20, 3)) * .25
        return col * (1 - gasto)[:, None], np.clip(rug + .1 * ruido(p, 25), .1, 1)
    cuerpo = poner(a.malla(lambda p, n: .0005 * ruido(p * V(1, 1, .08), 200), lados, 1))

    # Tapa frontal clara, con ramo pintado al pie y desgaste donde golpean las manos
    def tapa(p, n, c, r):
        x, z = p[:, 0], p[:, 2] - C0
        col = veta(p, '#d9a766', '#9a6a34', (7, 7, .9), 4.0)
        ramo(col, x, z, [(0, -.150, .046, ROJO), (-.070, -.172, .030, NARANJA), (.070, -.172, .030, NARANJA), (-.112, -.205, .020, AZUL), (.112, -.205, .020, AZUL)],
             [(0, -.150, .105, .017, .45), (0, -.150, .105, .017, PI - .45), (0, -.150, .080, .016, 1.05), (0, -.150, .080, .016, PI - 1.05),
              (.055, -.190, .085, .013, -.1), (-.055, -.190, .085, .013, PI + .1)])
        m = np.maximum(np.abs(x) / (W - .004), np.abs(z) / (H - .004))
        col[(m > .955) & (m < .972)] = color('#8a1f22')
        mano = np.exp(-((np.abs(x) - .075) / .050) ** 2 - ((z - .205) / .045) ** 2) * .30 * (.7 + .5 * fbm(p, 24, 3))
        return col * (1 - mano * .55)[:, None] + color('#f3d49a') * (mano * .25)[:, None], np.clip(r + mano, .1, 1)
    gx, gz = np.meshgrid(np.linspace(-W + .004, W - .004, 230), np.linspace(-H + .004, H - .004, 370))
    canto = np.minimum((W - .004) - np.abs(gx), (H - .004) - np.abs(gz))
    P = np.stack([gx, -D - .009 + .0035 * (1 - suave(0, .006, canto)), gz + C0], -1)
    obs = [rejilla('tapa', P, '#d9a766', .34, False, tapa),
           pieza('canto', (W - .004, .0045, H - .004), (0, -D - .0035, C0), '#b98144', .4, .002)]
    tornillos = [(x, z) for x in np.linspace(-W + .016, W - .016, 5) for z in (-H + .016, H - .016)]
    tornillos += [(x, z) for z in np.linspace(-H + .016, H - .016, 8)[1:-1] for x in (-W + .016, W - .016)]
    for i, (x, z) in enumerate(tornillos):
        obs.append(metal(torno('tornillo', [(0, .0022), (.0040, .0020), (.0058, .0004), (.0062, -.001)], '#d9b45a', .25, 14, (x, -D - .0095, z + C0), (90, 0, 0))))
        obs.append(pieza('ranura', (.0042, .0006, .0008), (x, -D - .0118, z + C0), '#3a2a12', .6, 0, (0, i * 37, 0)))
    for x in (-1, 1):
        for y in (-1, 1):
            obs.append(torno('pata', [(0, -.004), (.018, -.004), (.021, .004), (.021, .020), (.017, .026)], '#151315', .75, 24, (x * (W - .030), y * (D - .030), Z0)))
            for z in (-1, 1):
                obs.append(metal(esfera('cantonera', (x * (W - .007), y * (D - .007), C0 + z * (H - .007)), .0165, BRONCE, .28, 20)))
    tapa_o = poner(unir('Tapa', obs))

    # Cajita rítmica con la tapa entreabierta y su baqueta
    def pintada(p, n, c, r):
        col = np.tile(color('#a32026'), (len(p), 1)) * (.85 + .25 * fbm(p, 30, 3))[:, None]
        cara = np.abs(n[:, 1]) > .6
        q = col[cara].copy()
        ramo(q, p[cara, 0], p[cara, 2] - .036, [(0, 0, .021, AMAR), (-.040, .002, .013, HUESO), (.040, .002, .013, HUESO)],
             [(0, 0, .040, .008, .5), (0, 0, .040, .008, PI - .5), (0, 0, .040, .008, -.5), (0, 0, .040, .008, PI + .5)])
        col[cara] = q
        return col, r
    cj = [pieza('caja', (.066, .044, .034), (0, 0, .036), '#8a1f22', .3, .005, fn=pintada),
          pieza('hueco', (.058, .036, .003), (0, 0, .0702), '#1a0c08', .8, 0),
          pieza('tapita', (.069, .047, .0065), (0, .013, .098), ROJO, .3, .004, (-26, 0, 0)),
          metal(cable('bisagra', [(-.058, .046, .073, .0042), (.058, .046, .073, .0042)], BRONCE, .3, 10, 1)),
          metal(torno('perilla', [(0, .014), (.006, .012), (.008, .006), (.004, .001), (.006, -.002)], BRONCE, .25, 16, (0, -.030, .124), (-26, 0, 0)))]
    cajita = poner(unir('Cajita', cj), -24, (.215, -.175, Z0 + .002))
    baqueta = [cable('baqueta', [(.080, -.285, Z0 + .012, .0065), (.300, -.060, Z0 + .100, .0058)], '#d9a766', .4, 10, 6),
               esfera('cabeza', (.076, -.289, Z0 + .015), .0145, '#8a1f22', .5, 20)]
    return [(cuerpo, 3600), (tapa_o, 5200), (unir('Extra', [cajita] + baqueta), 2600)]
