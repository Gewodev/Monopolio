# Pinta el mapa del centro del tablero con el relieve real: sol rasante, sombras arrojadas y color por región.
# uso: uv run --no-project --with numpy --with scipy --with pillow python arte/mapa/pintar.py
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

AQUI = Path(__file__).parent
D = AQUI / "datos"
SAL = AQUI.parent / "impresion" / "salida"
alto = np.load(D / "relieve.npy"); peru = np.load(D / "peru.npy"); rios = np.load(D / "rios.npy"); lagos = np.load(D / "lagos.npy")
N = alto.shape[0]
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rampa(x, paradas):
    xs = [p[0] for p in paradas]
    cs = np.array([hexa(p[1]) for p in paradas])
    return np.stack([np.interp(x, xs, cs[:, i]) for i in range(3)], -1).astype(np.float32)


# Relieve exagerado, con las formas chicas algo contenidas para que se lea a la distancia de la mesa
z = nd.gaussian_filter(alto, .8)
tierra = z > 0
zs = np.sign(z) * np.abs(z) ** .82
gy, gx = np.gradient(zs)


def sombreado(az, el, k):
    a, e = np.radians(az), np.radians(el)
    n = np.dstack([-gx * k, -gy * k, np.ones_like(gx)])
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return np.clip(n @ np.array([np.cos(e) * np.sin(a), -np.cos(e) * np.cos(a), np.sin(e)]), 0, 1)


luz = .70 * sombreado(315, 38, .020) + .20 * sombreado(20, 45, .020) + .10 * sombreado(250, 50, .020)
# Sombra arrojada por marcha hacia el sol (noroeste)
sombra, h = np.zeros_like(z), zs * .020
for p in range(1, 46):
    des = nd.shift(h, (p * .72, p * .72), order=1, mode="nearest")
    sombra = np.maximum(sombra, des - h - p * .62)
arrojada = 1 - .34 * suave(0, 5, nd.gaussian_filter(sombra, 1.2))
hueco = np.clip((nd.gaussian_filter(zs, 18) - zs) / 420, -.5, 1)
valle = 1 - .26 * suave(0, 1, hueco)

# Qué lado de la cordillera es: costa seca al oeste, selva al este
X, Y = np.meshgrid(np.arange(N), np.arange(N))
cresta = np.array([np.average(np.arange(N), weights=np.maximum(f, 0) ** 6 + 1e-3) for f in nd.gaussian_filter(np.where(peru > .5, alto, 0), 6)])
cresta = nd.gaussian_filter1d(np.where((cresta > 300) & (cresta < 1800), cresta, 1000), 45)
este = suave(-70, 90, X - cresta[:, None])
humedo = np.maximum(este, suave(640, 540, Y) * suave(700, 820, X)) * suave(1930, 1800, Y + .25 * (1540 - X))
costa = rampa(z, [(0, "#f0d9a0"), (400, "#e6c17d"), (1300, "#cf9a5c"), (2600, "#b98352"), (3700, "#c9a87c"), (4500, "#e6dccb"), (5200, "#ffffff")])
selva = rampa(z, [(0, "#2f8f4e"), (180, "#3b9b50"), (500, "#58ab52"), (1300, "#7fb757"), (2400, "#b3b765"), (3500, "#c9ae76"), (4400, "#e6dccb"), (5200, "#ffffff")])
ver = costa * (1 - humedo[..., None]) + selva * humedo[..., None]
ver *= (1 + .07 * nd.gaussian_filter(np.random.default_rng(1).normal(size=z.shape), 2.2) * 4)[..., None]
vecino = rampa(z, [(0, "#d9dfd6"), (600, "#d3d9ce"), (2500, "#d9d6c8"), (4800, "#f2f0ea")])

m = nd.gaussian_filter(peru, .8)[..., None]
suelo = vecino * (1 - m) + ver * m
bri = (.42 + .92 * luz) * arrojada * valle
apagado = 1 - .55 * (1 - m[..., 0])                      # los vecinos llevan el relieve muy suave
bri = 1 + (bri - 1) * apagado
suelo = suelo * bri[..., None]
# Ríos y lagos
r = np.clip(nd.gaussian_filter(rios, .7) * 1.25, 0, 1)[..., None] * (.35 + .65 * m)
suelo = suelo * (1 - r) + hexa("#2b8fc0") * r
la = np.clip(lagos, 0, 1)[..., None]
suelo = suelo * (1 - la) + (hexa("#1f86bd") * (.9 + .1 * m)) * la

# Mar con fondo real y espuma en la orilla
prof = np.where(tierra, 0, -z)
mar = rampa(prof, [(0, "#79d0d3"), (90, "#4fb9c8"), (900, "#2795b8"), (2800, "#1a78a6"), (4500, "#12618f"), (6500, "#0b4a75")])
mar *= (1 + (.70 * sombreado(315, 40, .012) + .30 * sombreado(60, 50, .012) - .66) * .55)[..., None]
ld = nd.distance_transform_edt(~tierra)
for k, (d, f) in enumerate(((7, .55), (17, .32), (30, .17))):
    mar += (f * np.exp(-((ld - d) / 1.5) ** 2))[..., None]
c = nd.gaussian_filter(tierra.astype(np.float32), .7)[..., None]
im = mar * (1 - c) + suelo * c

# El Perú como pieza levantada: sombra al sureste, canto claro y filo blanco
dur = (peru > .5).astype(np.float32)
s = nd.shift(nd.gaussian_filter(dur, 9), (15, 13), order=1)
im *= (1 - .46 * np.clip(s - dur, 0, 1))[..., None]
fuera = nd.distance_transform_edt(dur < .5); dentro = nd.distance_transform_edt(dur > .5)
filo = suave(4.6, 2.8, fuera) * (dur < .5)
im = im * (1 - filo[..., None]) + np.array([1, 1, 1]) * filo[..., None]
im *= (1 - .30 * suave(5, 0, dentro) * (dur > .5))[..., None]
im = np.clip(im, 0, 1)
g = im.mean(-1, keepdims=True)
im = np.clip(g + (im - g) * 1.10, 0, 1)
Image.fromarray((im * 255).astype(np.uint8)).save(SAL / "mapa.png")
# Altura para la malla del tablero: solo el Perú se levanta
hm = nd.gaussian_filter(dur * (.22 + .78 * np.clip(alto, 0, 6000) / 6000), 3)
Image.fromarray((np.clip(hm, 0, 1) * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS).save(SAL / "altura.png")
print("mapa listo")
