# Baja en grande las fotos elegidas, guarda sus créditos y deja las miniaturas de la web.
# uso: uv run --no-project --with pillow python arte/fotos/elegir.py
import io, json, sys, time, urllib.parse
from pathlib import Path
from PIL import Image, ImageOps
AQUI = Path(__file__).parent
sys.path.insert(0, str(AQUI))
from buscar import pedir

ELEGIDAS = json.loads((AQUI / "elegidas.json").read_text(encoding="utf-8"))   # casilla: [clave, índice]
DEST, PUB = AQUI / "elegidas", AQUI.parent.parent / "web" / "public" / "impreso"
DEST.mkdir(exist_ok=True); PUB.mkdir(parents=True, exist_ok=True)
creditos = []
for casilla, (clave, i) in ELEGIDAS.items():
    c = json.loads((AQUI / "muestras" / clave / "datos.json").read_text(encoding="utf-8"))[i]
    ruta, marca = DEST / f"{int(casilla):02d}.jpg", DEST / f"{int(casilla):02d}.txt"
    if not ruta.exists() or not marca.exists() or marca.read_text(encoding="utf-8") != c["archivo"]:
        ancho = 1280 if c["ancho"] > 1280 else None
        nombre = c["mini"].split("/330px-")[0]
        url = c["mini"].replace("/330px-", "/1280px-") if ancho else nombre.replace("://thumb.wikimedia.org/", "://upload.wikimedia.org/").replace("/thumb/", "/")
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(pedir(url)))).convert("RGB")
        im.save(ruta, quality=92)
        marca.write_text(c["archivo"], encoding="utf-8")
        print(casilla, clave, im.size, c["licencia"], flush=True)
    creditos.append({"casilla": int(casilla), "archivo": c["archivo"].removeprefix("File:"), "autor": c["autor"] or "Autor no indicado", "licencia": c["licencia"], "enlaceLicencia": c["url_licencia"], "pagina": c["pagina"]})
# encuadre: casilla → {"casilla": [x%, y%, zoom], "carta": [...], "billete": [...]}; zoom entre 1 y 1.6
TAMANOS = {"casilla": (480, 518), "carta": (540, 604), "billete": (482, 478)}
enc = json.loads((AQUI / "encuadre.json").read_text(encoding="utf-8")) if (AQUI / "encuadre.json").exists() else {}
RECORTES = AQUI / "recortes"; RECORTES.mkdir(exist_ok=True)


def recorte(im, tam, x, y, zoom):
    """Recorte del tamaño pedido, centrado en (x%, y%) y acercado por zoom, sin salirse de la foto."""
    W, H = im.size
    ar = tam[0] / tam[1]
    cw, ch = (H * ar, H) if W / H > ar else (W, W / ar)
    cw, ch = cw / zoom, ch / zoom
    x0 = min(max(x / 100 * W - cw / 2, 0), W - cw)
    y0 = min(max(y / 100 * H - ch / 2, 0), H - ch)
    return im.crop((round(x0), round(y0), round(x0 + cw), round(y0 + ch))).resize(tam, Image.LANCZOS)


for casilla in ELEGIDAS:
    im = Image.open(DEST / f"{int(casilla):02d}.jpg")
    e = enc.get(casilla, {})
    for uso, tam in TAMANOS.items():
        x, y, z = (e.get(uso) or [50, 50, 1])[:3]
        z = min(max(z, 1.0), 1.6)
        if uso == "casilla":
            recorte(im, tam, x, y, z).save(PUB / f"foto-{casilla}.webp", quality=84, method=5)
        else:
            recorte(im, tam, x, y, z).save(RECORTES / f"{uso}-{int(casilla):02d}.webp", quality=84, method=5)
(PUB / "creditos.json").write_text(json.dumps(creditos, ensure_ascii=False), encoding="utf-8")
print(len(creditos), "fotos con crédito")
