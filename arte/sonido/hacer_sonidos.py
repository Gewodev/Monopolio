"""Hace todos los sonidos del juego y los empaqueta en web/src/comun/sonidos/.

  uv run --no-project --with numpy --with scipy python arte/sonido/hacer_sonidos.py

`mesa.mp3` es para la pantalla grande (estéreo, con graves); `celular.mp3`, para el parlante chico del
celular (mono, sin graves que no se oirían). `guia.json` dice dónde empieza y cuánto dura cada sonido.
Todas las melodías usan la misma escala andina (la do re mi sol): si dos suenan juntas, no chocan.
Un nombre con número al final (dado1, dado2…) es una variante: el juego las alterna.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

import instrumentos as I
from instrumentos import SR, mezclar, pan, sala

RAIZ = Path(__file__).resolve().parents[2]
SALIDA = RAIZ / "web/src/comun/sonidos"
REVISAR = RAIZ / "arte/salida/sonidos"
SEMIS = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def n(nombre):
    return 440 * 2 ** ((SEMIS[nombre[0]] + 12 * (int(nombre[-1]) - 4) - 9) / 12)


def campanazo(k):
    return np.sin(np.pi * k) ** 1.5


def flauta(notas, soplo=I.viento, p=0.0, **kw):
    """[(inicio, nota, duración, volumen)]"""
    return mezclar(*[(t, pan(soplo(n(x), d, **kw), p), v) for t, x, d, v in notas])


def cuerdas(notas, **kw):
    return mezclar(*[(t, I.cuerda(n(x), d, **kw), v) for t, x, d, v in notas])


SONIDOS = {}


def sonido(db, donde="mc", variantes=1):
    """db: qué tan fuerte queda frente a los demás. donde: m (mesa), c (celular)."""
    def poner(f):
        for i in range(variantes):
            nombre = f.__name__.rstrip("_") + (str(i + 1) if variantes > 1 else "")
            SONIDOS[nombre] = (lambda f=f, i=i: f(i) if f.__code__.co_argcount else f(), db, donde)
        return f
    return poner


# ───────────── Dados y fichas

@sonido(-17, "m", 5)
def dado(i):
    f = [1, 1.09, 0.93, 1.16, 0.88][i]
    resina = I.modos(np.array([1980, 3150, 4720, 6900, 9400]) * f, [0.011, 0.009, 0.006, 0.004, 0.002], [1, 0.9, 0.7, 0.4, 0.2], 0.3, 0.0003)
    return sala(mezclar((0, resina * 0.5, 1.9), (0, I.madera(0.8 * f, 0.3, 1.5), 0.8), (0, I.mesa_golpe(0.8, 0.3, f), 0.35)), 0.3, 0.16)


@sonido(-20, "c", 3)
def chocar(i):
    """Los dos dados dentro de la mano."""
    def uno(f):
        return I.modos(np.array([2350, 3680, 5400, 7900]) * f, [0.009, 0.007, 0.004, 0.002], [1, 0.9, 0.6, 0.3], 0.06, 0.0003)
    return mezclar((0, uno(1 + 0.07 * i), 0.5), (0.021 + 0.008 * i, uno(1.12 - 0.05 * i), 0.3), (0.048, uno(0.95), 0.14))


@sonido(-17, "c")
def lanzar():
    aire = I.barrido(0.42, 500, 2600, lambda k: np.sin(np.pi * k ** 0.6) ** 2)
    dados = [(0.02 + 0.033 * i ** 1.25, pan(I.modos(np.array([2350, 3680, 5400]) * I.azar.uniform(0.9, 1.15), [0.009, 0.007, 0.004], [1, 0.9, 0.6], 0.05, 0.0003), 0), 0.4 * 0.78 ** i) for i in range(7)]
    return mezclar((0, aire, 0.42), *dados)


@sonido(-21, "m", 4)
def paso(i):
    f = [1, 1.06, 0.95, 1.12][i]
    return sala(mezclar((0, I.madera(1.15 * f, 0.16, 1.1), 1), (0, I.mesa_golpe(0.6, 0.2, 1.3 * f), 0.25)), 0.25, 0.1)


@sonido(-16, "m")
def caida():
    return sala(mezclar((0, I.madera(0.72, 0.3, 1.6), 0.8), (0, I.mesa_golpe(1.3, 0.4), 0.8), (0.085, I.madera(0.8, 0.2), 0.22), (0.13, I.madera(0.85, 0.2), 0.09)), 0.45, 0.16)


@sonido(-15, "m")
def choque():
    """Una ficha embiste a otra en el remate."""
    return sala(mezclar((0, I.mesa_golpe(2.2, 0.5, 0.9), 0.9), (0, I.madera(0.6, 0.3, 1.4), 0.9), (0, I.metal([640, 1310, 2240, 3980], 0.4), 0.3), (0, I.roce(0.25, 1800, 1.4, 0.0005, 0.03), 0.4)), 0.6, 0.2)


@sonido(-25, "m", 2)
def aire(i):
    return sala(pan(I.barrido(0.42 - 0.08 * i, 420 + 200 * i, 1500 + 500 * i, lambda k: np.sin(np.pi * k ** 0.7) ** 2)), 0.4, 0.15)


# ───────────── Dinero

@sonido(-20, "mc", 3)
def moneda(i):
    f = [1, 1.07, 0.94][i]
    return sala(mezclar((0, pan(I.moneda(f), -0.15), 1), (0.062 + 0.01 * i, pan(I.moneda(f * 1.05, 0.5), 0.2), 0.55)), 0.35, 0.1)


@sonido(-17)
def cobrar():
    """Entra plata: cae un puñado de monedas y el charango sube."""
    r = I.azar
    lluvia = [(0.02 + 0.045 * i + r.uniform(0, 0.02), pan(I.moneda(r.uniform(0.88, 1.16), 0.5), r.uniform(-0.6, 0.6)), 0.75 * 0.9 ** i) for i in range(9)]
    canto = cuerdas([(0, "E5", 0.9, 0.55), (0.075, "G5", 0.9, 0.55), (0.15, "C6", 1.2, 0.7)])
    return sala(mezclar(*lluvia, (0.02, canto, 0.75)), 0.8, 0.14)


@sonido(-18)
def pagar():
    """Sale plata: billetes contados uno tras otro y un golpe sobre la mesa."""
    b = [(0.075 * i, pan(I.papel(0.085, lambda k: np.exp(-k * 4) * np.minimum(1, k * 30), 2600, 1800, 10000), 0.3 - 0.2 * i), 0.55 + 0.08 * i) for i in range(4)]
    fin = cuerdas([(0, "E5", 0.6, 0.5), (0.09, "C5", 0.9, 0.5)])
    return sala(mezclar(*b, (0.31, I.madera(0.7, 0.25, 1.5), 0.5), (0.31, fin, 0.5)), 0.5, 0.1)


@sonido(-21)
def billetes():
    return sala(mezclar(*[(0.058 * i, pan(I.papel(0.08, lambda k: np.exp(-k * 4) * np.minimum(1, k * 30), 2600, 1900, 10500), -0.4 + 0.16 * i), 0.6 + 0.4 * np.sin(np.pi * i / 5)) for i in range(6)]), 0.3, 0.08)


@sonido(-16, "m")
def salida():
    """Pasar por la Plaza de Armas."""
    c = [(0.05 + 0.06 * i, pan(I.moneda(1 + 0.05 * (i % 3), 0.5), (-1) ** i * 0.4), 0.4) for i in range(5)]
    return sala(mezclar((0, cuerdas([(0, "C5", 1, 0.6), (0.07, "E5", 1, 0.6), (0.14, "G5", 1, 0.6), (0.21, "C6", 1.3, 0.8)]), 0.9), (0.21, pan(I.campana(n("C7"), 1.2)), 0.25), *c), 1.0, 0.16)


# ───────────── Cartas y papeles

@sonido(-23, "mc", 3)
def carta(i):
    d = 0.2 + 0.03 * i
    return sala(mezclar((0, I.papel(d, lambda k: np.minimum(1, k * 9) * (1 - k) ** 1.4, 700, 1300 + 250 * i, 8500), 1), (d * 0.72, I.roce(0.06, 1500, 1.2, 0.0006, 0.006), 0.35)), 0.25, 0.08)


@sonido(-20)
def voltear():
    return sala(mezclar((0, I.papel(0.17, lambda k: k ** 1.6, 700, 1200, 8000), 0.7), (0.17, I.roce(0.09, 2100, 1.5, 0.0004, 0.007), 1), (0.172, I.madera(0.9, 0.1, 1.0), 0.4)), 0.3, 0.1)


@sonido(-17)
def sello():
    """Sello de notaría: golpe hueco, tinta y papel."""
    return sala(mezclar((0, I.madera(0.62, 0.25, 1.9), 0.9), (0, I.mesa_golpe(1.2, 0.35, 1.1), 0.6), (0.004, I.papel(0.09, lambda k: np.exp(-k * 6), 900, 900, 6000), 0.45), (0.11, I.papel(0.1, campanazo, 500, 2200, 9000), 0.12)), 0.35, 0.12)


@sonido(-16)
def compra():
    """Terreno nuevo: sello, rasgueo y una zampoña que responde."""
    return sala(mezclar((0, SONIDOS_CRUDOS("sello"), 0.6), (0.1, I.rasgueo([n(x) for x in ("C5", "E5", "G5", "C6")], 1.3, 0.016), 0.75),
                        (0.26, flauta([(0, "G5", 0.16, 0.6), (0.15, "C6", 0.6, 0.75)], p=0.25), 0.42), (0.26, I.chajchas(0.25, 22), 0.16)), 1.1, 0.17)


@sonido(-18)
def suerte():
    """Lo que hay antes de leer la carta del mazo: brillo que sube y no resuelve."""
    notas = ("A4", "D5", "E5", "A5", "D6", "E6")
    return sala(mezclar((0, I.chajchas(0.75, 60, lambda k: k ** 1.5), 0.3), *[(0.07 * i, pan(I.campana(n(x), 1.1, 0.6), -0.5 + 0.2 * i), 0.35 + 0.05 * i) for i, x in enumerate(notas)]), 1.3, 0.25)


# ───────────── Obras y Comisaría

@sonido(-18, "mc", 2)
def casa(i):
    f = 1 + 0.12 * i
    return sala(mezclar((0, I.madera(1.05 * f, 0.2, 1.3), 0.9), (0, I.mesa_golpe(0.9, 0.3, 1.2), 0.35), (0.095, I.madera(1.35 * f, 0.15), 0.45), (0.17, I.madera(1.35 * f, 0.15), 0.6)), 0.35, 0.12)


@sonido(-14)
def hotel():
    r = I.azar
    polvo = [(0.12 + r.uniform(0, 0.35), pan(I.madera(r.uniform(1.4, 2.4), 0.08, 0.2), r.uniform(-0.7, 0.7)), r.uniform(0.04, 0.14)) for _ in range(12)]
    return sala(mezclar((0, I.mesa_golpe(2.4, 0.6, 0.75), 1), (0, I.madera(0.5, 0.35, 1.8), 0.8), *polvo,
                        (0.24, I.rasgueo([n(x) for x in ("C5", "G5", "C6", "E6")], 1.4, 0.02), 0.6), (0.3, pan(I.campana(n("G6"), 1.4), 0.2), 0.22)), 1.2, 0.18)


@sonido(-20, "mc")
def quitar():
    return sala(mezclar((0, I.madera(1.3, 0.15), 0.6), (0.07, I.madera(1.05, 0.15), 0.6), (0.14, I.madera(0.82, 0.2, 1.5), 0.8), (0.05, I.barrido(0.3, 1600, 500, campanazo), 0.18)), 0.35, 0.12)


@sonido(-15)
def reja():
    barrote = [287, 531, 842, 1310, 1985, 2870, 4120, 5630]
    return sala(mezclar((0, I.metal(barrote, 1.5), 0.9), (0, I.mesa_golpe(1.8, 0.4, 0.95), 0.7), (0.0, I.roce(0.2, 2600, 1.3, 0.0005, 0.02), 0.35),
                        (0.12, I.metal(np.array(barrote) * 1.13, 0.9), 0.3), (0.34, I.metal([1720, 2950, 4480, 6800], 0.12), 0.55), (0.4, I.metal([1450, 2600, 3900], 0.16), 0.6)), 1.3, 0.22, 4200)


@sonido(-17)
def libre():
    """Se abre la reja: chirrido corto, cerrojo y dos notas de alivio."""
    return sala(mezclar((0, I.metal([1720, 2950, 4480, 6800], 0.12), 0.5), (0.06, I.metal([1450, 2600, 3900], 0.16), 0.5), (0.12, I.metal([310, 575, 910, 1420, 2110], 0.8), 0.25),
                        (0.26, flauta([(0, "E5", 0.18, 0.6), (0.17, "A5", 0.55, 0.7)]), 0.5), (0.26, cuerdas([(0, "A4", 1, 0.5), (0.17, "E5", 1, 0.5)]), 0.4)), 1.0, 0.18)


@sonido(-16)
def alto():
    """Silbato de policía: dos soplidos con la bolita temblando."""
    def pito(d):
        t = I.tiempo(d)
        x = np.sin(2 * np.pi * 2350 * t + 5 * np.sin(2 * np.pi * 38 * t)) + 0.5 * np.sin(2 * np.pi * 2870 * t + 4 * np.sin(2 * np.pi * 38 * t))
        return (x * (0.72 + 0.28 * np.sin(2 * np.pi * 38 * t)) + 0.5 * I.roce(d, 3000, 1, 0.01, 1)) * np.minimum(1, t / 0.012) * np.clip((d - t) / 0.03, 0, 1) / 2
    return sala(mezclar((0, pito(0.16), 0.7), (0.23, pito(0.42), 0.8)), 0.8, 0.2, 4500)


# ───────────── Subasta y trato

@sonido(-15)
def subasta():
    """Redoble de bombo que llama a la mesa."""
    golpes = [(0, 0.5), (0.16, 0.45), (0.32, 0.6), (0.42, 0.45), (0.52, 1.0)]
    return sala(mezclar(*[(t, I.bombo(v), v) for t, v in golpes], *[(t, pan(I.aro(), 0.3), 0.4) for t in (0.08, 0.24)], (0.52, I.rasgueo([n(x) for x in ("A4", "E5", "A5", "C6")], 1.2, 0.012), 0.5),
                        (0.52, flauta([(0, "E5", 0.7, 0.6)], p=-0.2), 0.3), (0.3, I.chajchas(0.25, 25, lambda k: k), 0.2)), 1.0, 0.17)


@sonido(-19)
def puja():
    """El juego la sube de tono con cada puja."""
    return sala(mezclar((0, I.madera(1.0, 0.15, 1.4), 0.7), (0.01, cuerdas([(0, "A4", 0.6, 0.6), (0.055, "E5", 0.7, 0.7)]), 0.7), (0.01, I.bombo(0.6, 0.35), 0.35)), 0.5, 0.13)


@sonido(-14, "m")
def martillo():
    m = I.modos([395, 870, 1490, 2310, 3350, 4800], [0.045, 0.034, 0.022, 0.014, 0.008, 0.004], [1, 0.95, 0.7, 0.5, 0.3, 0.2], 0.3, 0.0004)
    return sala(mezclar((0, m, 0.5), (0, I.mesa_golpe(1.7, 0.4, 1.1), 0.7), (0, I.roce(0.1, 3300, 1.2, 0.0003, 0.003), 0.5)), 0.9, 0.24)


@sonido(-15)
def adjudicada():
    """Te la llevaste."""
    return sala(mezclar((0, I.rasgueo([n(x) for x in ("G4", "C5", "E5", "G5")], 0.5, 0.01), 0.6), (0.17, I.rasgueo([n(x) for x in ("C5", "E5", "G5", "C6")], 1.5, 0.014), 0.8),
                        (0, flauta([(0, "G5", 0.17, 0.6), (0.17, "C6", 0.17, 0.65), (0.34, "E6", 0.75, 0.75)], p=0.2), 0.45), (0, I.bombo(0.8), 0.5), (0.17, I.bombo(1), 0.6), (0.17, I.chajchas(0.3, 30), 0.18)), 1.2, 0.18)


@sonido(-17)
def propuesta():
    """Llega un trato: la zampoña pregunta."""
    return sala(mezclar((0, I.papel(0.16, lambda k: np.minimum(1, k * 8) * (1 - k), 700, 1500, 9000), 0.25), (0.08, flauta([(0, "A4", 0.15, 0.6), (0.15, "C5", 0.15, 0.6), (0.3, "E5", 0.5, 0.75)], p=-0.2), 0.6),
                        (0.08, cuerdas([(0, "A4", 0.7, 0.4), (0.15, "C5", 0.7, 0.4), (0.3, "E5", 1, 0.5)]), 0.45)), 1.0, 0.18)


@sonido(-15)
def trato():
    """Trato hecho: responden juntas las dos zampoñas y se estampa el acuerdo."""
    ira = flauta([(0, "E5", 0.15, 0.6), (0.3, "A5", 0.15, 0.6)], p=-0.6)
    arca = flauta([(0.15, "G5", 0.15, 0.6), (0.45, "C6", 0.8, 0.75)], p=0.6)
    return sala(mezclar((0, ira, 0.5), (0, arca, 0.5), (0.45, flauta([(0, "E5", 0.8, 0.5)], p=-0.6), 0.45), (0, I.bombo(0.7), 0.4), (0.45, I.bombo(1), 0.6),
                        (0.45, I.rasgueo([n(x) for x in ("C5", "E5", "G5", "C6")], 1.4, 0.014), 0.65), (0.45, SONIDOS_CRUDOS("sello"), 0.35)), 1.2, 0.18)


@sonido(-19)
def sintrato():
    return sala(mezclar((0, flauta([(0, "E5", 0.18, 0.6), (0.2, "D5", 0.4, 0.55)]), 0.6), (0.2, I.madera(0.6, 0.25, 1.6), 0.45)), 0.7, 0.14)


# ───────────── Avisos y emociones

@sonido(-15, "c")
def turno():
    """Te toca. Lo más reconocible del celular: corto, claro y alegre."""
    return sala(mezclar((0, cuerdas([(0, "A4", 0.8, 0.5), (0.1, "C5", 0.8, 0.5), (0.2, "E5", 0.8, 0.6), (0.3, "A5", 1.2, 0.7)], brillo=0.75), 0.7), (0.3, flauta([(0, "A5", 0.55, 0.7)]), 0.45), (0.3, I.chajchas(0.2, 18), 0.15)), 0.9, 0.15)


@sonido(-22, "m")
def pase():
    """En la mesa, el turno cambia sin robar atención: eso le toca al celular."""
    return sala(mezclar((0, flauta([(0, "E5", 0.14, 0.5), (0.13, "A5", 0.4, 0.6)]), 0.6), (0.0, I.barrido(0.35, 500, 1800, campanazo), 0.15)), 1.1, 0.22)


@sonido(-17, "m")
def doble():
    return sala(mezclar(*[(0.075 * i, pan(I.campana(n(x), 1.0), -0.3 + 0.3 * i), 0.5) for i, x in enumerate(("G5", "C6", "E6"))], (0, I.rasgueo([n(x) for x in ("C5", "G5", "C6")], 1, 0.03), 0.45)), 1.0, 0.18)


@sonido(-16, "m")
def tension():
    """Dos latidos de bombo y un fondo grave."""
    t = I.tiempo(1.1)
    fondo = sum(np.sin(2 * np.pi * f * t) * v for f, v in ((55, 0.6), (82.5, 0.4), (110.4, 0.25))) * campanazo(t / 1.1)
    return sala(mezclar((0, I.bombo(0.9), 0.8), (0.3, I.bombo(0.6), 0.55), (0, fondo, 0.3), (0, flauta([(0.02, "A4", 0.9, 0.4)], ataque=0.3), 0.16)), 1.0, 0.18)


@sonido(-16)
def deuda():
    return sala(mezclar((0, I.bombo(1), 0.8), (0.28, I.bombo(0.8), 0.6), (0, cuerdas([(0, "C5", 0.7, 0.6), (0.14, "A4", 0.7, 0.6), (0.28, "E4", 1.3, 0.7)], brillo=0.5), 0.7), (0.28, flauta([(0, "E4", 0.7, 0.6)]), 0.3)), 1.0, 0.16)


@sonido(-14)
def quiebra():
    """Triste, con cariño: una quena que baja y el último bombo."""
    canto = flauta([(0, "E5", 0.42, 0.7), (0.4, "D5", 0.28, 0.65), (0.66, "C5", 0.28, 0.65), (0.92, "A4", 1.3, 0.75)], I.quena, suelta=0.3)
    return sala(mezclar((0, canto, 0.6), (0, I.rasgueo([n(x) for x in ("A3", "E4", "A4", "C5")], 1.4, 0.03, brillo=0.45), 0.45), (0.92, I.rasgueo([n(x) for x in ("A3", "E4", "A4")], 1.8, 0.05, brillo=0.4), 0.5), (0.92, I.bombo(1, 0.9, 55), 0.8)), 1.7, 0.24, 4000)


@sonido(-15)
def ultima():
    """Última ronda: tres campanadas."""
    return sala(mezclar(*[(0.42 * i, pan(I.campana(n("A4"), 2.0, 0.9), 0), 0.8) for i in range(3)], *[(0.42 * i, I.bombo(0.8), 0.5) for i in range(3)]), 1.6, 0.22)


@sonido(-13)
def victoria():
    """Huayno propio: cuatro compases con bombo, charango y dos zampoñas a terceras."""
    p = 0.27  # medio tiempo
    partes = []
    voz = [(0, "E5", 1), (1, "G5", .5), (1.5, "A5", .5), (2, "C6", 1), (3, "A5", .5), (3.5, "G5", .5), (4, "A5", 1), (5, "G5", .5), (5.5, "E5", .5), (6, "D5", 1), (7, "E5", .5), (7.5, "G5", .5),
           (8, "A5", 1), (9, "C6", .5), (9.5, "D6", .5), (10, "E6", 1), (11, "D6", .5), (11.5, "C6", .5), (12, "D6", .5), (12.5, "E6", .5), (13, "G6", .5), (13.5, "E6", .5), (14, "C6", 4)]
    abajo = dict(zip(("D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6"), ("A4", "C5", "E5", "E5", "A5", "A5", "C6", "E6")))
    partes.append((0, flauta([(t * p, x, d * p + 0.06, 0.7) for t, x, d in voz], p=0.35), 0.5))
    partes.append((0, flauta([(t * p, abajo[x], d * p + 0.06, 0.6) for t, x, d in voz], p=-0.35), 0.34))
    acordes = [("A3", "E4", "A4", "C5"), ("C4", "G4", "C5", "E5"), ("G3", "D4", "G4", "B4"), ("A3", "E4", "A4", "C5"), ("C4", "G4", "C5", "E5"), ("G3", "D4", "G4", "B4"), ("G3", "D4", "G4", "D5")]
    for i, a in enumerate(acordes):
        fr = [n(x) * 2 for x in a]
        for dt, v, sube in ((0, 0.75, False), (1, 0.4, True), (1.5, 0.5, False)):
            partes.append(((i * 2 + dt) * p, I.rasgueo(fr, 0.55, 0.008, sube), 0.5 * v))
        partes += [((i * 2) * p, I.bombo(1), 0.65), ((i * 2 + 1) * p, I.bombo(0.6), 0.32), ((i * 2 + 1.5) * p, pan(I.aro(), 0.4), 0.25), ((i * 2 + 1) * p, I.chajchas(0.16, 16), 0.12)]
    partes += [(14 * p, I.rasgueo([n(x) for x in ("C5", "E5", "G5", "C6")], 2.2, 0.02), 0.8), (14 * p, I.bombo(1.2, 0.9), 0.9), (14 * p, pan(I.campana(n("C7"), 1.6)), 0.18), (14 * p, I.chajchas(0.5, 50), 0.2)]
    return sala(mezclar(*partes), 1.5, 0.16)


# ───────────── Botones del celular

@sonido(-25, "mc", 3)
def toque(i):
    f = [1, 1.05, 0.96][i]
    return pan(I.modos(np.array([1180, 2360, 3900]) * f, [0.016, 0.009, 0.004], [1, 0.4, 0.25], 0.09, 0.0008))


@sonido(-21, "mc")
def confirmar():
    return mezclar((0, I.madera(1.3, 0.12, 0.8), 0.6), (0.0, cuerdas([(0, "A5", 0.4, 0.5), (0.05, "E6", 0.5, 0.5)], brillo=0.8), 0.45))


@sonido(-25, "mc")
def volver():
    a = [I.modos([f, f * 2], [0.02, 0.01], [1, 0.3], 0.09, 0.001) for f in (1180, 880)]
    return mezclar((0, a[0], 0.6), (0.045, a[1], 0.8))


@sonido(-23, "c")
def pestana():
    return mezclar((0, I.roce(0.07, 2400, 1.2, 0.004, 0.016), 0.25), (0.012, I.modos([990, 1980, 3300], [0.02, 0.01, 0.005], [1, 0.4, 0.2], 0.09, 0.001), 0.8))


@sonido(-19, "c")
def error():
    a = I.modos([233, 466, 699, 1165], [0.05, 0.05, 0.035, 0.02], [0.7, 1, 0.6, 0.35], 0.16, 0.002)
    return mezclar((0, a, 0.8), (0.12, a, 0.8))


@sonido(-20, "mc")
def entra():
    """Alguien se sienta a la mesa."""
    return sala(mezclar((0, I.madera(0.9, 0.2, 1.3), 0.5), (0.05, cuerdas([(0, "C5", 0.7, 0.5), (0.09, "G5", 0.9, 0.6)]), 0.6)), 0.7, 0.14)


@sonido(-22, "c", 2)
def tic(i):
    """Los últimos segundos del reloj: tic, tac."""
    return pan(I.modos(np.array([1650, 2900, 4300]) * [1, 0.8][i], [0.014, 0.009, 0.004], [1, 0.7, 0.3], 0.08, 0.0004))


COMPAS_TRATO = 4.8  # segundos entre una vuelta y la siguiente: lo repite `musica` en comun/sonido.ts


@sonido(-27, "m", 2)
def negocia(i):
    """Dos regatean: bombo como latido, cuerdas graves que insisten y una quena que pregunta y no resuelve. 100 por minuto."""
    t = 0.6
    bajo = [("A2", "A2", "C3", "A2", "D3", "C3", "A2", "E3"), ("A2", "A2", "C3", "A2", "F3", "E3", "D3", "E3")][i]
    pregunta = [[(0, "E4", 1.1, 0.5), (2.4, "F4", 1.6, 0.55)], [(0, "A4", 0.5, 0.45), (0.6, "G4", 0.5, 0.45), (1.2, "E4", 0.9, 0.5), (3.0, "B4", 1.2, 0.5)]][i]
    return sala(mezclar(*[(b * t, I.bombo(v), v) for b, v in ((0, 0.9), (0.5, 0.5), (4, 0.9), (4.5, 0.5))],
                        *[(k * t, cuerdas([(0, x, 0.55, 0.7), (t / 2, x, 0.4, 0.45)], brillo=0.35), 0.6) for k, x in enumerate(bajo)],
                        *[(b * t, pan(I.madera(1.5, 0.06), 0.35), 0.18) for b in range(1, 8, 2)],
                        (0, flauta(pregunta, ataque=0.12, p=-0.25), 0.3), (6 * t, I.chajchas(2 * t, 60, lambda k: k ** 1.6), 0.2)), 0.9, 0.16)


# ───────────── Empaque

_crudos = {}


def SONIDOS_CRUDOS(nombre):
    if nombre not in _crudos:
        _crudos[nombre] = SONIDOS[nombre][0]()
    return _crudos[nombre]


def fuerza(x):
    """Volumen percibido: lo más fuerte en 60 ms, con los graves pesando menos, como en el oído."""
    y = I.filtro(x, "high", 220, 1)
    p = np.convolve((y ** 2).mean(1), np.ones(int(0.06 * SR)) / int(0.06 * SR))
    return 10 * np.log10(p.max() + 1e-12)


def recortar(x):
    """Quita el silencio de los extremos y cierra sin chasquido."""
    v = np.abs(x).max(1)
    v = v / v.max()
    alto = np.nonzero(v > 0.0035)[0]
    x = x[max(0, alto[0] - 20):alto[-1] + 1].copy()
    c = min(len(x) // 3, int(0.06 * SR))
    x[-c:] *= np.linspace(1, 0, c)[:, None] ** 2
    x[:20] *= np.linspace(0, 1, 20)[:, None]
    return x


def limitar(x, techo=0.89):
    """Baja solo los picos que pasarían del techo."""
    pico = np.abs(x).max(1)
    g = np.minimum(1, techo / np.maximum(pico, 1e-9))
    if g.min() < 1:
        from scipy.ndimage import gaussian_filter1d, minimum_filter1d
        w = int(0.004 * SR)
        g = np.minimum(gaussian_filter1d(minimum_filter1d(g, 2 * w + 1), w / 3), 1)
        x = np.clip(x * g[:, None], -techo, techo)
    return x


def para_celular(x):
    """Un parlante de un centímetro no da graves: se cambian por armónicos que sí se oyen."""
    m = x.mean(1)
    grave = I.filtro(m, "low", 320)
    arm = I.filtro(np.tanh(4 * grave / (np.abs(grave).max() + 1e-9)) * np.abs(grave).max(), "band", [320, 1400])
    return I.filtro(m + 0.7 * arm, "high", 260)[:, None]


def para_mesa(x):
    """Una tablet o un televisor tampoco dan mucho grave: el peso queda, pero no se come el detalle."""
    m = I.filtro(x, "low", 190, 1)
    arm = I.filtro(np.tanh(3 * m / (np.abs(m).max() + 1e-9)) * np.abs(m).max(), "band", [220, 900])
    return x - 0.6 * m + 0.35 * arm


def empacar(nombre, canales):
    guia, trozos = {}, []
    # Una marca al principio: cada navegador agrega un silencio distinto al abrir un MP3 y con ella se mide.
    marca = np.zeros((int(0.1 * SR), canales))
    marca[2205:2205 + 40] = 0.9
    trozos.append(marca)
    pos = len(marca)
    for k, (_, db, donde) in SONIDOS.items():
        if nombre[0] not in donde:
            continue
        x = recortar(SONIDOS_CRUDOS(k))
        if nombre == "celular":
            x = para_celular(x)
        else:
            x = para_mesa(x)
        x = limitar(x * 10 ** ((db + 3 - fuerza(x)) / 20))
        guia[k] = [round((pos - 2205) / SR, 4), round(len(x) / SR, 3)]
        hueco = np.zeros((int(0.06 * SR), canales))
        trozos += [x, hueco]
        pos += len(x) + len(hueco)
        print(f"{nombre:8}{k:12}{len(x) / SR:6.2f} s  pico {20 * np.log10(np.abs(x).max()):6.1f}  fuerza {fuerza(x):6.1f} (meta {db + 3})")
    todo = np.vstack(trozos)
    datos = (np.clip(todo, -1, 1) * 32767).astype("<i2").tobytes()
    for destino, extra in ((SALIDA / f"{nombre}.mp3", ["-c:a", "libmp3lame", "-b:a", "128k" if canales == 2 else "72k"]), (REVISAR / f"{nombre}.wav", [])):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", str(canales), "-i", "-", "-map_metadata", "-1", *extra, str(destino)], input=datos, check=True)
    return guia


if __name__ == "__main__":
    sys.stdout.reconfigure(line_buffering=True)
    SALIDA.mkdir(parents=True, exist_ok=True)
    REVISAR.mkdir(parents=True, exist_ok=True)
    guia = {"mesa": empacar("mesa", 2), "celular": empacar("celular", 1)}
    lineas = ",\n".join(f'  "{k}": {{\n' + ",\n".join(f'    "{x}": {json.dumps(v)}' for x, v in g.items()) + "\n  }" for k, g in guia.items())
    (SALIDA / "guia.json").write_text("{\n" + lineas + "\n}\n", encoding="utf-8")
