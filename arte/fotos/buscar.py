# Busca en Wikimedia Commons fotos de licencia libre para cada casilla y arma hojas de contacto.
# uso: uv run --with pillow python arte/fotos/buscar.py [clave ...]
# Deja en arte/fotos/muestras/<clave>/ las miniaturas, un datos.json con autor y licencia, y hoja-<clave>.jpg.
import io, json, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw

AQUI = Path(__file__).parent
SALIDA = AQUI / "muestras"
AGENTE = {"User-Agent": "board-game-art-script/1.0"}
LIBRES = re.compile(r"^(cc0|cc[ -]by([ -]sa)?[ -]\d|public domain|pd)", re.I)

BUSQUEDAS = json.loads((AQUI / "busquedas.json").read_text(encoding="utf-8"))


def pedir(url, intentos=7):
    """Una petición por segundo; si el servidor pide esperar, se espera lo que diga."""
    for n in range(intentos):
        time.sleep(1.0)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if n == intentos - 1 or e.code not in (429, 503):
                raise
            time.sleep(min(180, float(e.headers.get("Retry-After") or 20 * (n + 1))))
        except Exception:
            if n == intentos - 1:
                raise
            time.sleep(5 + 5 * n)


def limpio(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html or "")).strip()


def buscar(texto, tope=40):
    # «cat:Nombre» lista una categoría sin pasar por el buscador, que a veces está saturado
    origen = ({"generator": "categorymembers", "gcmtitle": "Category:" + texto[4:], "gcmtype": "file", "gcmlimit": tope} if texto.startswith("cat:")
              else {"generator": "search", "gsrnamespace": 6, "gsrsearch": f"{texto} filetype:bitmap", "gsrlimit": tope})
    q = urllib.parse.urlencode({"action": "query", "format": "json", **origen, "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 330})
    dato = json.loads(pedir("https://commons.wikimedia.org/w/api.php?" + q))
    paginas = dato.get("query", {}).get("pages", {})
    if not paginas:
        print("  sin páginas:", texto, str(dato)[:200], flush=True)
    for p in sorted(paginas.values(), key=lambda p: p.get("index", 0)):
        if not p.get("imageinfo"):
            continue
        info = p["imageinfo"][0]
        meta = info["extmetadata"]
        lic = meta.get("LicenseShortName", {}).get("value", "")
        if not LIBRES.match(lic) or info["mime"] != "image/jpeg" or min(info["width"], info["height"]) < 700:
            continue
        yield {
            "archivo": p["title"], "licencia": lic, "url_licencia": meta.get("LicenseUrl", {}).get("value", ""),
            "autor": limpio(meta.get("Artist", {}).get("value", ""))[:90], "pagina": info["descriptionurl"],
            "ancho": info["width"], "alto": info["height"], "mini": info["thumburl"],
        }


def hoja(clave, textos):
    vistos, lista = set(), []
    for t in textos:
        hallados = []
        for espera in (0, 4):                                   # a veces responde vacío sin error: se insiste
            time.sleep(espera)
            hallados = list(buscar(t))
            if hallados:
                break
        for c in hallados:
            if c["archivo"] not in vistos:
                vistos.add(c["archivo"])
                lista.append(c)
        time.sleep(0.4)
    # reparte: alterna resultados para no quedarse solo con la primera búsqueda
    lista = lista[:8] + lista[-4:] if len(lista) > 12 else lista
    carpeta = SALIDA / clave
    carpeta.mkdir(parents=True, exist_ok=True)
    A, B, COL = 250, 190, 5
    filas = max(1, -(-len(lista) // COL))
    h = Image.new("RGB", (A * COL, B * filas + 26), "#111")
    d = ImageDraw.Draw(h)
    d.text((6, 6), clave, fill="#fff")
    for i, c in enumerate(lista):
        try:
            im = Image.open(io.BytesIO(pedir(c["mini"]))).convert("RGB")
        except Exception as e:
            print("  sin miniatura", c["archivo"], e)
            continue
        im.thumbnail((A - 6, B - 6))
        x, y = (i % COL) * A, 26 + (i // COL) * B
        h.paste(im, (x + 3, y + 3))
        d.rectangle((x + 3, y + 3, x + 60, y + 17), fill="#000")
        d.text((x + 6, y + 4), f"{i} {'SA' if 'SA' in c['licencia'] else 'ok'}", fill="#ff0")
        time.sleep(0.12)
    (carpeta / "datos.json").write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding="utf-8")
    h.save(SALIDA / f"hoja-{clave}.jpg", quality=80)
    print(clave, len(lista), flush=True)


if __name__ == "__main__":
    for clave in sys.argv[1:] or BUSQUEDAS:
        previo = SALIDA / clave / "datos.json"
        if previo.exists() and json.loads(previo.read_text(encoding="utf-8")) and not sys.argv[1:]:
            continue
        try:
            hoja(clave, BUSQUEDAS[clave])
        except Exception as e:
            print("FALLO", clave, e, flush=True)
