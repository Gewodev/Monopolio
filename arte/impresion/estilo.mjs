// Base común de todo lo impreso en PERUPOLY: letra, tintas, iconos y la imprenta (Edge o Chrome sin ventana).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { logoHtml } from '../../web/src/arte/logo.ts'

export const AQUI = dirname(fileURLToPath(import.meta.url))
export const RAIZ = resolve(AQUI, '../..')
export const SALIDA = join(AQUI, 'salida')
mkdirSync(SALIDA, { recursive: true })
export const tablero = JSON.parse(readFileSync(join(RAIZ, 'datos/tablero.json'), 'utf8'))
export const tarjetas = JSON.parse(readFileSync(join(RAIZ, 'datos/tarjetas.json'), 'utf8'))
export const url = ruta => pathToFileURL(ruta).href
export const soles = n => `S/ ${String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, ',')}`

export const TINTA = '#161320'
/** Tintas de lo impreso; las mismas de `web/src/estilos/tokens.css`. */
export const T = { tinta: TINTA, papel: '#fbf6e9', sol: '#ffd21f', rojo: '#d42b2b', chasqui: '#14998d', feria: '#d81464', noche: '#231e33' }

const luz = h => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Letra oscura o blanca, la que más contraste con el color. */
export const letra = h => (1.05 / (luz(h) + 0.05) >= 2.9 ? '#ffffff' : TINTA)

const fuente = f => url(join(RAIZ, 'web/node_modules/@fontsource-variable', f.split('-')[0], 'files', f))
const hoja = f => readFileSync(join(RAIZ, 'web/src', f), 'utf8')
export const CSS = `
@font-face{font-family:'Archivo Variable';src:url(${fuente('archivo-latin-wdth-normal.woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:'Figtree Variable';src:url(${fuente('figtree-latin-wght-normal.woff2')});font-weight:300 900}
${hoja('estilos/tokens.css')}${hoja('arte/logo.css')}${hoja('arte/cartas.css')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:transparent;font-family:'Archivo Variable';color:${TINTA};-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.a{position:absolute}
[data-ajusta]{white-space:nowrap;display:block;transform-origin:50% 50%}`

/** Achica cada texto con data-ajusta hasta que entre en el ancho pedido; con data-alto, también en el alto. */
export const AJUSTE = `<script>document.fonts.ready.then(()=>{for(const e of document.querySelectorAll('[data-ajusta]')){
 const w=+e.dataset.ajusta;let p=parseFloat(getComputedStyle(e).fontSize);const alto=+e.dataset.alto||0;
 const r=document.createRange();r.selectNodeContents(e);
 while(p>10&&(r.getBoundingClientRect().width>w||(alto&&e.scrollHeight>alto))){p-=1;e.style.fontSize=p+'px'}}document.title='listo'})</script>`

const NAVEGADORES = [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/opt/pw-browsers/chromium']
export function navegador() {
  const nav = NAVEGADORES.find(r => r && existsSync(r))
  if (!nav) throw new Error('No encuentro Edge ni Chrome para imprimir')
  return nav
}
/** Imprime una página a PNG con transparencia. */
export function imprimir(nombre, html, w, h) {
  const pagina = join(SALIDA, `${nombre}.html`)
  const png = join(SALIDA, `${nombre}.png`)
  writeFileSync(pagina, `<!doctype html><meta charset="utf-8"><style>${CSS}</style><body style="width:${w}px;height:${h}px;overflow:hidden;position:relative">${html}${AJUSTE}`)
  execFileSync(navegador(), [...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', '--default-background-color=00000000',
    '--virtual-time-budget=12000', `--user-data-dir=${join(tmpdir(), `perupoly-imprenta-${nombre}`)}`, `--window-size=${w},${h}`, `--screenshot=${png}`, url(pagina)], { stdio: 'ignore', timeout: 170000 })
  console.log(`[impresión] ${nombre} ${w}×${h}`)
  return png
}

// ───────────────────────── Marca, iconos y fotos

/** Logotipo de `web/src/arte/logo.ts` al alto de letra pedido, con un canto oscuro para que se lea sobre el mapa. */
export const logo = (px, sombra = true) => `<div style="display:inline-flex;align-items:center;font:900 ${px}px/1 'Archivo Variable';font-stretch:125%;letter-spacing:-.035em;color:#fffbf0;white-space:nowrap;${sombra ? `filter:drop-shadow(0 ${px * 0.05}px 0 ${TINTA}) drop-shadow(0 ${px * 0.02}px ${px * 0.06}px #0008)` : ''}"><style>.logo-rombo{width:.86em;height:.86em;margin:0 .005em 0 .02em}</style>${logoHtml()}</div>`

/** Icono de `web/src/arte/trazos.ts` de cada terminal y servicio. */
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
