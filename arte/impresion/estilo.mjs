// Base común de todo lo impreso en TUNANTE: letra, tintas, iconos y la imprenta (Edge o Chrome sin ventana).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const AQUI = dirname(fileURLToPath(import.meta.url))
export const RAIZ = resolve(AQUI, '../..')
export const SALIDA = join(AQUI, 'salida')
mkdirSync(SALIDA, { recursive: true })
export const tablero = JSON.parse(readFileSync(join(RAIZ, 'datos/tablero.json'), 'utf8'))
export const tarjetas = JSON.parse(readFileSync(join(RAIZ, 'datos/tarjetas.json'), 'utf8'))
export const url = ruta => pathToFileURL(ruta).href
export const soles = n => `S/ ${String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, ' ')}`

export const TINTA = '#1c1a2b'
export const T = { tinta: TINTA, papel: '#fdfcf8', sol: '#ffc42e', rojo: '#e5323f', fucsia: '#ee3a86', turquesa: '#12a7a6', azul: '#2f6be0', verde: '#2fa24a', noche: '#14213a', gris: '#6b7086' }

const luz = h => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Letra oscura o blanca, la que más contraste con el color. */
export const letra = h => (1.05 / (luz(h) + 0.05) >= 2.9 ? '#ffffff' : TINTA)

const fuente = f => url(join(RAIZ, 'web/node_modules/@fontsource-variable/archivo/files', f))
export const CSS = `
@font-face{font-family:Archivo;src:url(${fuente('archivo-latin-wdth-normal.woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Archivo;src:url(${fuente('archivo-latin-ext-wdth-normal.woff2')});font-weight:100 900;font-stretch:62% 125%;unicode-range:U+0100-02BA,U+1E00-1E9F}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:transparent;font-family:Archivo;color:${TINTA};-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.a{position:absolute}
[data-ajusta]{white-space:nowrap;display:block;transform-origin:50% 50%}`

/** Achica cada texto con data-ajusta hasta que entre en el ancho pedido; con data-alto, también en el alto. */
export const AJUSTE = `<script>document.fonts.ready.then(()=>{for(const e of document.querySelectorAll('[data-ajusta]')){
 const w=+e.dataset.ajusta;let p=parseFloat(getComputedStyle(e).fontSize);const alto=+e.dataset.alto||0;
 const r=document.createRange();r.selectNodeContents(e);
 while(p>10&&(r.getBoundingClientRect().width>w||(alto&&e.scrollHeight>alto))){p-=1;e.style.fontSize=p+'px'}}document.title='listo'})</script>`

const NAVEGADORES = [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
/** Imprime una página a PNG con transparencia. */
export function imprimir(nombre, html, w, h) {
  const pagina = join(SALIDA, `${nombre}.html`)
  const png = join(SALIDA, `${nombre}.png`)
  writeFileSync(pagina, `<!doctype html><meta charset="utf-8"><style>${CSS}</style><body style="width:${w}px;height:${h}px;overflow:hidden;position:relative">${html}${AJUSTE}`)
  const nav = NAVEGADORES.find(r => r && existsSync(r))
  if (!nav) throw new Error('No encuentro Edge ni Chrome para imprimir')
  execFileSync(nav, [...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', '--default-background-color=00000000',
    '--virtual-time-budget=12000', `--user-data-dir=${join(tmpdir(), `tunante-imprenta-${nombre}`)}`, `--window-size=${w},${h}`, `--screenshot=${png}`, url(pagina)], { stdio: 'ignore', timeout: 170000 })
  console.log(`[impresión] ${nombre} ${w}×${h}`)
  return png
}

// ───────────────────────── Marca e iconos

/** Logotipo: letra ancha y pesada con canto de color; la «A» lleva un sombrerito de cintas. */
export function logo(alto, op = {}) {
  const { cara = '#fff', canto = T.rojo, borde = TINTA } = op
  const letras = 'TUNANTE'
  const px = alto * 0.80
  const capas = []
  for (let k = 12; k >= 1; k--) capas.push(`0 ${(k * px * 0.0095).toFixed(1)}px 0 ${canto}`)
  const t = `font:900 ${px}px/1 Archivo;font-stretch:112%;letter-spacing:-.02em;white-space:nowrap`
  return `<div style="position:relative;display:inline-block;${t};padding:${px * 0.10}px ${px * 0.08}px ${px * 0.2}px">
    <span style="position:absolute;color:${borde};-webkit-text-stroke:${px * 0.17}px ${borde};paint-order:stroke;text-shadow:0 ${px * 0.12}px 0 ${borde}">${letras}</span>
    <span style="position:relative;color:${cara};text-shadow:${capas.join(',')}">${letras}</span></div>`
}

const ico = (d, extra = '') => `<svg viewBox="0 0 48 48" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${d}${extra}</svg>`
export const ICONO = {
  barco: ico('<path d="M6 30h36l-5 10H12z"/><path d="M12 30V20h20v10M18 20v-8h8v8M32 24h6"/><path d="M4 44c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2"/>'),
  tren: ico('<rect x="11" y="6" width="26" height="28" rx="6"/><path d="M11 21h26M24 6v15M17 34l-6 8M31 34l6 8M13 40h22"/>', '<circle cx="17.5" cy="28" r="1.8" fill="currentColor"/><circle cx="30.5" cy="28" r="1.8" fill="currentColor"/>'),
  bus: ico('<rect x="6" y="9" width="36" height="26" rx="5"/><path d="M6 24h36M18 9v15M30 9v15"/>', '<circle cx="15" cy="37" r="4" fill="currentColor"/><circle cx="33" cy="37" r="4" fill="currentColor"/>'),
  avion: ico('<path d="M24 4c3 0 4 4 4 8v6l15 9v5l-15-4v8l5 4v4l-9-3-9 3v-4l5-4v-8L5 32v-5l15-9v-6c0-4 1-8 4-8z"/>'),
  luz: ico('<path d="M27 4L10 27h12l-3 17 18-24H25z"/>'),
  agua: ico('<path d="M24 5C17 15 11 21 11 29a13 13 0 0 0 26 0c0-8-6-14-13-24z"/><path d="M18 30a6 6 0 0 0 6 6"/>'),
  casa: ico('<path d="M6 24L24 8l18 16M11 20v20h26V20M20 40V29h8v11"/>'),
  hotel: ico('<path d="M9 42V8h30v34M5 42h38M17 16h3M28 16h3M17 24h3M28 24h3M20 42v-9h8v9"/>'),
}
export const TERMINAL = { 5: 'barco', 14: 'tren', 23: 'bus', 32: 'avion' }
export const SERVICIO = { 12: 'luz', 31: 'agua' }

export const foto = id => {
  const f = join(RAIZ, 'arte/fotos/elegidas', `${String(id).padStart(2, '0')}.jpg`)
  return existsSync(f) ? url(f) : null
}
/** Encuadre de cada foto (posición horizontal y vertical en %). */
export const ENCUADRE = existsSync(join(RAIZ, 'arte/fotos/encuadre.json')) ? JSON.parse(readFileSync(join(RAIZ, 'arte/fotos/encuadre.json'), 'utf8')) : {}
export function fotoCss(id, x, y, w, h, clave = 'casilla') {
  const f = foto(id)
  const e = ENCUADRE[id]?.[clave] ?? ENCUADRE[id]?.casilla ?? [50, 50, 1]
  const base = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden`
  if (!f) return `<div style="${base};background:linear-gradient(#8fc7e6,#e8d9b0)"></div>`
  return `<div style="${base}"><img src="${f}" style="width:100%;height:100%;object-fit:cover;object-position:${e[0]}% ${e[1]}%;transform:scale(${e[2] ?? 1});transform-origin:${e[0]}% ${e[1]}%"></div>`
}
