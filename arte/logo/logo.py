"""Logotipo del juego en relieve, a partir de la letra Archivo (licencia libre OFL).
   uv run --no-project --with fonttools --with brotli python arte/logo/logo.py
   Escribe web/src/arte/logo-relieve.svg (portada, celular y sala) y web/public/icono.svg (pestaña y pantalla de inicio)."""
import glob, math
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

RAIZ = Path(__file__).resolve().parents[2]
fuente = instantiateVariableFont(TTFont(RAIZ / 'docs/especificacion/fuentes/archivo-latin-wdth-normal.woff2'), {'wght': 900, 'wdth': 125})
glifos, mapa, em = fuente.getGlyphSet(), fuente.getBestCmap(), fuente['head'].unitsPerEm
ALTO = fuente['OS/2'].sCapHeight / em * 100

NOCHE, ORO, ROSA = '#161320', '#FFD21F', '#D81464'
FONDO = 13  # cuánto sobresale el relieve


def rombo(cx: float, cy: float, r: float, pieza: str) -> str:
    c = lambda k, color: f'<path d="M{cx} {cy - r * k:.2f}L{cx + r * k:.2f} {cy} {cx} {cy + r * k:.2f} {cx - r * k:.2f} {cy}z" fill="{color}"/>'
    if pieza == 'silueta':
        return f'M{cx:.2f} {cy - r:.2f}L{cx + r:.2f} {cy:.2f} {cx:.2f} {cy + r:.2f} {cx - r:.2f} {cy:.2f}z'
    # Media cara clara y media oscura: el rombo se lee como una pieza tallada.
    luz = f'<path d="M{cx} {cy - r}L{cx + r} {cy}H{cx - r}z" fill="#fff" opacity=".38"/>'
    return c(1, ORO) + luz + c(.66, NOCHE) + c(.46, ROSA) + c(.2, '#FFFBF0')


letras, x = [], 0.0
for letra in 'PERUP◆LY':
    if letra == '◆':
        letras.append((None, x, 98)); x += 98 - 5
        continue
    ancho = glifos[mapa[ord(letra)]].width / em * 100
    letras.append((letra, x, ancho)); x += ancho - 4
total, medio = x, x / 2
R = total * 2.2  # radio del arco: apenas una sonrisa

siluetas, adorno = [], ''
for letra, x0, ancho in letras:
    cx = x0 + ancho / 2
    ang = (cx - medio) / R
    dy = R * (1 - math.cos(ang))
    if letra is None:
        cy = -ALTO / 2 + dy
        siluetas.append(rombo(cx, cy, 51, 'silueta')); adorno = rombo(round(cx, 2), round(cy, 2), 51, 'cara')
        continue
    s, co, se = 100 / em, math.cos(ang), math.sin(ang)
    # Más altas hacia los extremos, como un letrero visto de frente.
    k = 1 + .2 * abs((cx - medio) / medio) ** 1.6
    pluma = SVGPathPen(glifos, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
    a, b, c, d = s * co, s * se, s * k * se, -s * k * co
    glifos[mapa[ord(letra)]].draw(TransformPen(pluma, (a, b, c, d, cx - (ancho / 2) * co, dy - (ancho / 2) * se)))
    siluetas.append(pluma.getCommands())

d = ''.join(siluetas)
caras = ''.join(f'<path d="{s}"/>' for s, l in zip(siluetas, letras) if l[0])
arriba, abajo = -ALTO / 2 - 51 - 14, R * (1 - math.cos(medio / R)) + FONDO + 16
caja = f'-22 {arriba:.0f} {total + 44:.0f} {abajo - arriba:.0f}'
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{caja}"><defs><path id="l" d="{d}"/><linearGradient id="c" x2="0" y2="1"><stop offset=".48" stop-color="#FFFDF6"/><stop offset=".5" stop-color="#FFE9AE"/><stop offset="1" stop-color="#FFD98A"/></linearGradient></defs><g stroke-linejoin="round"><use href="#l" y="{FONDO}" fill="{NOCHE}" stroke="{NOCHE}" stroke-width="17"/><use href="#l" y="{FONDO / 2}" fill="{NOCHE}" stroke="{NOCHE}" stroke-width="17"/><use href="#l" fill="{NOCHE}" stroke="{NOCHE}" stroke-width="17"/>{''.join(f'<use href="#l" y="{y}" fill="{"#8E0A40" if y > 6 else ROSA}" stroke="{"#8E0A40" if y > 6 else ROSA}" stroke-width="5"/>' for y in (12, 9.5, 7, 5, 3, 0))}</g><g fill="url(#c)">{caras}</g>{adorno}</svg>
'''
(RAIZ / 'web/src/arte/logo-relieve.svg').write_text(svg)

r = rombo(50, 47, 40, 'cara')
sil = rombo(50, 47, 40, 'silueta')
(RAIZ / 'web/public/icono.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0h100v100H0z" fill="#E8303B"/><path d="{sil}" transform="translate(0 7)" fill="{NOCHE}" stroke="{NOCHE}" stroke-width="7" stroke-linejoin="round"/><path d="{sil}" fill="{NOCHE}" stroke="{NOCHE}" stroke-width="7" stroke-linejoin="round"/><path d="{sil}" transform="translate(0 5)" fill="#8E0A40"/>{r}</svg>\n')
print(caja, len(svg))
