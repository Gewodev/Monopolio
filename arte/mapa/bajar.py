# Baja el relieve real (Terrain Tiles de AWS Open Data: SRTM, GMTED y ETOPO1) y los límites de Natural Earth (dominio público).
# uso: uv run --no-project --with pillow --with numpy python arte/mapa/bajar.py
# Deja relieve.npy (metros, 2048 x 2048), peru.npy (máscara), rios.npy y encuadre.json en arte/mapa/datos/.
import io, json, math, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

DATOS = Path(__file__).parent / "datos"
DATOS.mkdir(exist_ok=True)
AGENTE = {"User-Agent": "board-game-art-script/1.0"}
Z = 7
X0, Y0, N = 33, 63, 8  # 8 x 8 teselas de 256 px: desde 87.2° O hasta 64.7° O
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"


def pedir(url):
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=90) as r:
                return r.read()
        except Exception:
            if n == 3:
                raise
            time.sleep(2 * (n + 1))


def tesela(ij):
    i, j = ij
    im = Image.open(io.BytesIO(pedir(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{X0 + i}/{Y0 + j}.png"))).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    return i, j, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def pixel(lon, lat):
    n = 2 ** Z * 256
    x = (lon + 180) / 360 * n - X0 * 256
    s = math.radians(lat)
    y = (1 - math.log(math.tan(s) + 1 / math.cos(s)) / math.pi) / 2 * n - Y0 * 256
    return x, y


alto = np.zeros((N * 256, N * 256), np.float32)
with ThreadPoolExecutor(6) as ex:
    for i, j, a in ex.map(tesela, [(i, j) for i in range(N) for j in range(N)]):
        alto[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = a
np.save(DATOS / "relieve.npy", alto)
print("relieve", alto.min(), alto.max())

paises = json.loads(pedir(NE + "ne_10m_admin_0_countries.geojson"))
E = 2
mascara = Image.new("L", (N * 256 * E,) * 2, 0)
d = ImageDraw.Draw(mascara)
for f in paises["features"]:
    if f["properties"].get("ADM0_A3") != "PER":
        continue
    g = f["geometry"]
    for poli in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
        d.polygon([tuple(v * E for v in pixel(*p[:2])) for p in poli[0]], fill=255)
np.save(DATOS / "peru.npy", np.asarray(mascara.resize((N * 256,) * 2, Image.LANCZOS)).astype(np.float32) / 255)

rios = json.loads(pedir(NE + "ne_10m_rivers_lake_centerlines.geojson"))
im = Image.new("L", (N * 256 * E,) * 2, 0)
d = ImageDraw.Draw(im)
for f in rios["features"]:
    g = f["geometry"]
    if not g:
        continue
    ancho = max(2, int((10 - (f["properties"].get("scalerank") or 9)) * 1.1))
    for linea in ([g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]):
        if not any(-90 < p[0] < -60 and -23 < p[1] < 5 for p in linea):
            continue
        d.line([tuple(v * E for v in pixel(*p[:2])) for p in linea], fill=255, width=ancho, joint="curve")
np.save(DATOS / "rios.npy", np.asarray(im.resize((N * 256,) * 2, Image.LANCZOS)).astype(np.float32) / 255)

lagos = json.loads(pedir(NE + "ne_10m_lakes.geojson"))
im = Image.new("L", (N * 256 * E,) * 2, 0)
d = ImageDraw.Draw(im)
for f in lagos["features"]:
    g = f["geometry"]
    for poli in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
        if any(-90 < p[0] < -60 and -23 < p[1] < 5 for p in poli[0]):
            d.polygon([tuple(v * E for v in pixel(*p[:2])) for p in poli[0]], fill=255)
np.save(DATOS / "lagos.npy", np.asarray(im.resize((N * 256,) * 2, Image.LANCZOS)).astype(np.float32) / 255)
LUGARES = {"Lima": (-77.03, -12.05), "Cusco": (-71.97, -13.52), "Puno": (-70.02, -15.84), "Tumbes": (-80.45, -3.57), "Tacna": (-70.25, -18.01)}
(DATOS / "encuadre.json").write_text(json.dumps({k: pixel(*v) for k, v in LUGARES.items()}), encoding="utf-8")
print("listo", {k: pixel(*v) for k, v in LUGARES.items()})
