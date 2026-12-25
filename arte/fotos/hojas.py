# Junta las hojas de contacto de cuatro en cuatro para revisarlas rápido.
import sys
from pathlib import Path
from PIL import Image
aqui = Path(__file__).parent
ks = sys.argv[2:]
ims = [Image.open(aqui / "muestras" / f"hoja-{k}.jpg") for k in ks]
W = max(i.width for i in ims); H = max(i.height for i in ims)
m = Image.new("RGB", (W * 2, H * ((len(ims) + 1) // 2)), "#000")
for i, im in enumerate(ims):
    m.paste(im, ((i % 2) * W, (i // 2) * H))
m.thumbnail((1900, 1900)); m.save(sys.argv[1], quality=80)
