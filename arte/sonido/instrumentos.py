"""Instrumentos y materiales del juego, calculados desde cero: ninguna grabación ajena.

Todo devuelve estéreo (n, 2) a 44,1 kHz salvo que diga lo contrario.
"""
import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
azar = np.random.default_rng(1821)


def tiempo(dur):
    return np.arange(int(dur * SR)) / SR


def filtro(x, tipo, f, orden=2):
    return sosfilt(butter(orden, f, tipo, fs=SR, output="sos"), x, axis=0)


def ruido(dur):
    return azar.standard_normal(int(dur * SR))


def pan(x, p=0.0):
    """De mono a estéreo con potencia constante; p va de -1 (izquierda) a 1."""
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2


def mezclar(*partes, cola=0.0):
    """Suma partes (inicio en segundos, sonido, volumen)."""
    n = max(int(t * SR) + len(s) for t, s, _ in partes) + int(cola * SR)
    out = np.zeros((n, 2))
    for t, s, v in partes:
        i = int(t * SR)
        out[i:i + len(s)] += (s if s.ndim == 2 else pan(s)) * v
    return out


def sala(x, dur=0.35, mezcla=0.12, brillo=5200, previo=0.006):
    """Reverberación: cola de ruido que se apaga, más oscura al final y distinta en cada oído."""
    t = tiempo(dur)
    r = azar.standard_normal((len(t), 2)) * np.exp(-6.9 * t / dur)[:, None]
    oscuro = filtro(r, "low", brillo * 0.35)
    k = (t / dur)[:, None]
    r = filtro(r, "low", brillo) * (1 - k) + oscuro * k
    r = filtro(r, "high", 180)
    r /= np.sqrt((r ** 2).sum(0)).mean()
    r = np.vstack([np.zeros((int(previo * SR), 2)), r])
    mojado = np.stack([fftconvolve(x[:, c], r[:, c]) for c in (0, 1)], 1)
    out = mojado * mezcla
    out[:len(x)] += x
    return out


def modos(frecs, caidas, vols, dur, toque=0.0012):
    """Cuerpo sólido golpeado: cada modo vibra y se apaga a su ritmo."""
    t = tiempo(dur)
    x = np.zeros(len(t))
    for f, c, v in zip(frecs, caidas, vols):
        if f < SR * 0.45:
            x += v * np.sin(2 * np.pi * f * t + azar.uniform(0, 0.6)) * np.exp(-t / c)
    return x * np.minimum(1, t / toque)


def roce(dur, f, ancho=0.7, ataque=0.002, caida=None):
    """Ruido en una banda, con ataque y caída."""
    t = tiempo(dur)
    x = filtro(ruido(dur), "band", [f * (1 - ancho / 2), min(f * (1 + ancho / 2), SR * 0.45)])
    x /= np.abs(x).max()
    return x * np.minimum(1, t / ataque) * np.exp(-t / (caida or dur / 5))


def barrido(dur, desde, hasta, forma, q=1.6):
    """Aire que pasa: ruido por un filtro que se mueve. `forma` es la envolvente (0 a 1 en el tiempo)."""
    n = int(dur * SR)
    k = np.linspace(0, 1, n)
    f = desde * (hasta / desde) ** k
    x, g = ruido(dur), 2 * np.sin(np.pi * np.minimum(f, SR / 6.5) / SR)
    b = lo = 0.0
    y = np.empty(n)
    for i in range(n):
        lo += g[i] * b
        b += g[i] * (x[i] - lo - b / q)
        y[i] = b
    y *= forma(k)
    return y / np.abs(y).max()


def cuerda(f, dur=1.6, brillo=0.6, apagado=0.996):
    """Cuerda pulsada doble, como la del charango (Karplus-Strong), con la caja que le da cuerpo."""
    def una(f):
        n = int(SR / f)
        pua = azar.uniform(-1, 1, n)
        pua = lfilter([brillo], [1, brillo - 1], pua)
        pua -= np.roll(pua, max(1, int(n * 0.17)))  # dónde toca la uña
        largo = int(dur * SR * 1.03) + 8
        a = np.zeros(n + 2)
        a[0], a[n], a[n + 1] = 1, -apagado * 0.5, -apagado * 0.5
        x = np.zeros(largo)
        x[:n] = pua
        y = lfilter([1], a, x)
        # El retardo entero desafina un poco: se corrige al remuestrear
        real = SR / (n + 0.5)
        pos = np.arange(int(dur * SR)) * (f / real)
        return np.interp(pos, np.arange(largo), y)
    a, b = una(f * 1.0014), una(f * 0.9986)
    r = int(0.004 * SR)
    b = np.concatenate([np.zeros(r), b[:-r]])
    x = pan(a, -0.35) + pan(b, 0.35)
    x += 0.5 * filtro(x, "band", [380, 620], 1) + 0.35 * filtro(x, "band", [1100, 1700], 1)
    x = filtro(x, "high", 140)
    fin = int(0.05 * SR)
    x[-fin:] *= np.linspace(1, 0, fin)[:, None]
    return x / np.abs(x).max()


def rasgueo(frecs, dur=1.2, paso=0.013, sube=False, brillo=0.6):
    fs = frecs[::-1] if sube else frecs
    x = mezclar(*[(i * paso, cuerda(f, dur, brillo, 0.994), 0.55) for i, f in enumerate(fs)])
    return x / np.abs(x).max()


def viento(f, dur, soplo=0.22, armonicos=(1, 0.08, 0.32, 0.03, 0.09), vibrato=0.004, ataque=0.035, suelta=0.09):
    """Zampoña: caña tapada (pesan los armónicos impares) y mucho aire. Con otros armónicos, quena."""
    t = tiempo(dur)
    vib = 1 + vibrato * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.18) / 0.25, 0, 1)
    cae = 1 - 0.018 * np.exp(-t / 0.02)
    fase = 2 * np.pi * np.cumsum(f * vib * cae) / SR
    x = sum(v * np.sin((i + 1) * fase) for i, v in enumerate(armonicos))
    aire = filtro(ruido(dur), "band", [f * 0.85, min(f * 3.4, 15000)])
    aire /= np.abs(aire).max()
    chif = aire * np.exp(-t / 0.03) * 1.6
    env = np.minimum(1, t / ataque) * np.clip((dur - t) / suelta, 0, 1) ** 1.5
    x = (x + soplo * aire * 2) * env * (0.88 + 0.12 * np.exp(-t / 0.2)) + chif * soplo * 2 * np.minimum(1, t / 0.004)
    return x / np.abs(x).max()


def quena(f, dur, **k):
    return viento(f, dur, soplo=0.1, armonicos=(1, 0.42, 0.2, 0.07, 0.03), vibrato=0.007, ataque=0.05, **k)


def bombo(fuerza=1.0, dur=0.7, f=62):
    """Bombo de cuero: el tono cae al golpear y queda el parche."""
    t = tiempo(dur)
    fase = 2 * np.pi * np.cumsum(f * (1 + 0.9 * np.exp(-t / 0.03))) / SR
    x = np.sin(fase) * np.exp(-t / 0.19) + 0.35 * np.sin(fase * 1.59) * np.exp(-t / 0.08)
    x += 0.5 * roce(dur, 420, 1.2, 0.001, 0.014) * fuerza
    return np.tanh(x * 1.5) * np.minimum(1, t / 0.0015)


def aro(dur=0.12):
    return modos([830, 1420, 2350, 3900], [0.018, 0.013, 0.009, 0.005], [1, 0.8, 0.5, 0.35], dur) / 1.6


def chajchas(dur=0.22, granos=26, forma=lambda k: np.sin(np.pi * k) ** 1.2):
    """Sonajas de semillas: muchos toques secos."""
    n = int(dur * SR)
    x = np.zeros((n + 2000, 2))
    for k in np.sort(azar.uniform(0, 1, granos)):
        g = modos([azar.uniform(3200, 5200), azar.uniform(6000, 9500)], [0.005, 0.0025], [1, 0.7], 0.03, 0.0004)
        i = int(k * n)
        x[i:i + len(g)] += pan(g, azar.uniform(-0.6, 0.6)) * forma(k) * azar.uniform(0.4, 1)
    return x / np.abs(x).max()


def campana(f, dur=1.4, brillo=1.0):
    return modos([f, f * 1.003, f * 2.756, f * 5.404, f * 8.93], [dur / 3, dur / 3.2, dur / 7, dur / 14, dur / 30],
                 [0.6, 0.4, 0.42 * brillo, 0.22 * brillo, 0.1 * brillo], dur, 0.0008) / 1.5


def moneda(f=1.0, dur=0.55, fuerza=1.0):
    """Moneda de metal: modos inarmónicos, cada uno partido en dos muy cercanos (de ahí el brillo que oscila)."""
    base = np.array([2790, 4610, 6350, 8420, 11200, 13800]) * f
    fr, ca, vo = [], [], []
    for i, b in enumerate(base):
        for d in (0.9985, 1.0017):
            fr.append(b * d); ca.append(dur * 0.42 / (1 + 0.55 * i)); vo.append([0.8, 1, 0.7, 0.5, 0.3, 0.18][i] * fuerza)
    x = modos(fr, ca, vo, dur, 0.0004)
    x += 1.4 * roce(dur, 7000, 1.0, 0.0003, 0.0018)
    return x / 5


def papel(dur, forma, grano=900, bajo=1500, alto=9500):
    """Papel que roza: soplo fino con crujidos irregulares encima."""
    n = int(dur * SR)
    k = np.linspace(0, 1, n)
    base = ruido(dur)
    cr = np.zeros(n)
    idx = azar.integers(0, n, int(grano * dur))
    cr[idx] = azar.standard_cauchy(len(idx)).clip(-9, 9)
    x = 0.45 * base + 1.6 * lfilter([1], [1, -0.6], cr)
    x = filtro(x, "band", [bajo, alto])
    temblor = filtro(np.abs(ruido(dur)), "low", 45)
    x *= (0.55 + 0.9 * temblor / temblor.max()) * forma(k)
    return x / np.abs(x).max()


def madera(f=1.0, dur=0.16, cuerpo=1.0):
    """Pieza de madera o resina sobre el tablero."""
    x = modos(np.array([410, 905, 1530, 2480, 3700]) * f, [0.034, 0.022, 0.014, 0.008, 0.005], [0.8, 1, 0.95, 0.8, 0.5], dur, 0.0006)
    x += cuerpo * modos([128, 205], [0.05, 0.035], [0.9, 0.5], dur, 0.0015)
    x += 0.5 * roce(dur, 3800, 1.1, 0.0003, 0.0022)
    return x / 2.6


def mesa_golpe(fuerza=1.0, dur=0.4, f=1.0):
    """Peso que cae sobre una mesa de madera gruesa."""
    x = modos(np.array([72, 118, 187, 312, 505]) * f, [0.11, 0.08, 0.05, 0.03, 0.02], [1, 0.8, 0.6, 0.4, 0.25], dur, 0.002)
    return np.tanh((x + 0.35 * roce(dur, 900, 1.4, 0.0008, 0.012)) * fuerza)


def metal(frecs, dur, vols=None):
    fr = np.array(frecs, float)
    return modos(np.concatenate([fr, fr * 1.004]), np.tile(dur * 0.36 / (1 + np.arange(len(fr)) * 0.22), 2),
                 np.tile(vols if vols is not None else 1 / (1 + np.arange(len(fr)) * 0.25), 2), dur, 0.0006) / 4
