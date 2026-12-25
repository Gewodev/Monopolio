# Corta las láminas impresas y deja las texturas y cartas listas para la web.
# uso: uv run --no-project --with pillow python arte/impresion/cortar.py [tablero] [cartas] [mesa]
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
AQUI = Path(__file__).parent
SAL, PUB = AQUI / "salida", AQUI.parent.parent / "web" / "public" / "impreso"
PUB.mkdir(parents=True, exist_ok=True)
que = sys.argv[1:]
quiere = lambda q: not que or q in que
if quiere("tablero"):
    for n, tam in (("casillas", 4096), ("centro", 2048)):
        im = Image.open(SAL / f"{n}.png").convert("RGB")
        im.save(PUB / f"{n}.webp", quality=88, method=5)
        im.resize((tam // 2,) * 2, Image.LANCZOS).save(PUB / f"{n}-ligera.webp", quality=84, method=5)
if quiere("solar"):
    Image.open(SAL / "solar.png").convert("RGB").save(PUB / "solar.webp", quality=84, method=5)
if quiere("mesa"):
    Image.open(AQUI.parent / "salida" / "mesa.png").convert("RGB").save(PUB / "mesa.webp", quality=84, method=5)
if quiere("cartas"):
    CARTAS = PUB.parent / "cartas"
    CARTAS.mkdir(exist_ok=True)
    cortes = json.loads((SAL / "cortes.json").read_text())
    abiertas = {}
    for clave, c in cortes.items():
        im = abiertas.setdefault(c["lamina"], Image.open(SAL / f"{c['lamina']}.png").convert("RGBA"))
        p = im.crop((c["x"], c["y"], c["x"] + c["w"], c["y"] + c["h"]))
        if clave.startswith("moneda"):
            p.resize((240, 240), Image.LANCZOS).save(CARTAS / f"{clave}.webp", quality=90, method=5)
            continue
        p.convert("RGB").save(CARTAS / f"{clave}.webp", quality=84, method=5)
        if clave.startswith("billete"):
            p.convert("RGB").resize((640, 320), Image.LANCZOS).save(CARTAS / f"{clave}-mini.webp", quality=84, method=5)
print(sum(f.stat().st_size for f in PUB.parent.glob("*/*.webp")) // 1024, "KB en", len(list(PUB.parent.glob("*/*.webp"))), "archivos")
