// Imprime títulos, reversos, postales, mazos, billetes y monedas con el mismo HTML que usa la interfaz (web/src/arte/cartas.ts).
// uso: node arte/impresion/cartas.mjs [titulos] [reversos] [postales] [mazos] [dorsos] [billetes] [monedas]
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { cartaHtml, dorsoHtml, dorsoTituloHtml, postalHtml, reversoHtml, tituloHtml } from '../../web/src/arte/cartas.ts'
import { ALTO, ANCHO, GRABAR, VALORES, billete } from './billetes.mjs'
import { RAIZ, SALIDA, imprimir, navegador, tablero, tarjetas, url } from './estilo.mjs'

const que = process.argv.slice(2)
const quiere = q => que.length === 0 || que.includes(q)
const M = 16
// Al imprimir solo algunas láminas se conservan los cortes de las demás
const CORTES = join(SALIDA, 'cortes.json')
const cortes = existsSync(CORTES) ? JSON.parse(readFileSync(CORTES, 'utf8')) : {}
const fotoDe = id => url(join(RAIZ, 'web/public/cartas', `foto-${id}.webp`))
const comprables = tablero.casillas.filter(c => c.precio)
const LISA = '<style>.carta-cara{border-radius:0!important;box-shadow:none!important}</style>'

/** Reparte piezas en una lámina y anota dónde cortarlas. Cada pieza sale a sangre: las esquinas las redondea quien la muestra. */
function lamina(nombre, piezas, cols, w, h, extra = '') {
  if (!quiere(nombre)) return
  const html = piezas.map(([clave, c], i) => {
    const x = (i % cols) * (w + M), y = Math.floor(i / cols) * (h + M)
    cortes[clave] = { lamina: nombre, x, y, w, h }
    return `<div class="a" id="${clave}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden">${c}</div>`
  }).join('')
  imprimir(nombre, LISA + html + extra, cols * (w + M), Math.ceil(piezas.length / cols) * (h + M))
}
const carta = (clase, html) => `<div class="carta ${clase}"><div class="carta-cara">${html}</div></div>`

lamina('titulos', comprables.map(c => [`titulo-${c.id}`, carta(`titulo ${c.tipo === 'predio' ? '' : 'con-foto'}`, tituloHtml(c.id, fotoDe(c.id)))]), 7, 750, 1200)
lamina('reversos', comprables.map(c => [`titulo-${c.id}-reves`, carta('reverso', reversoHtml(c.id))]), 7, 750, 1200)
lamina('postales', comprables.map(c => [`postal-${c.id}`, carta('postal', postalHtml(c.id, fotoDe(c.id)))]), 5, 1250, 1000)
lamina('mazos', Object.entries(tarjetas).flatMap(([m, l]) => l.map(t => [t.id, carta(`mazo ${m}`, cartaHtml(t.id))])), 5, 1200, 750)
lamina('dorsos', [...['chasqui', 'feria'].map(m => [`dorso-${m}`, carta(`mazo dorso ${m}`, dorsoHtml(m))])], 2, 1200, 750)
lamina('dorso-titulo', [['dorso-titulo', carta('dorso propio', dorsoTituloHtml())]], 1, 750, 1200)

// Rectángulo de cada fila de alquiler, en fracción de la carta, para que el tablero resalte la que se cobra
if (quiere('titulos')) {
  const medir = `<script>document.fonts.ready.then(()=>{const r={};for(const c of document.querySelectorAll('.titulo')){const b=c.getBoundingClientRect();
    r[c.parentElement.id.slice(7)]=[...c.querySelectorAll('ul li, .veces p')].map(e=>{const f=e.getBoundingClientRect();return [(f.x-b.x)/b.width,(f.y-b.y)/b.height,f.width/b.width,f.height/b.height].map(n=>+n.toFixed(4))})}
    document.body.innerHTML='<pre>'+JSON.stringify(r)+'</pre>'})</script>`
  const pagina = join(SALIDA, 'filas.html')
  const { readFileSync } = await import('node:fs')
  writeFileSync(pagina, readFileSync(join(SALIDA, 'titulos.html'), 'utf8') + medir)
  const dom = execFileSync(navegador(), ['--no-sandbox', '--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=8000', '--window-size=5400,5000', '--dump-dom', url(pagina)], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).toString()
  writeFileSync(join(RAIZ, 'web/public/cartas/filas.json'), dom.match(/<pre>(.*?)<\/pre>/)[1])
}

lamina('billetes', VALORES.map(v => [`billete-${v}`, billete(v)]), 2, ANCHO, ALTO, GRABAR)

// ───────────────────────── Monedas: borde y centro de distinto metal en las de 5 y 2
const ORO = ['#fff0b0', '#e6b93f', '#a87716'], PLATA = ['#ffffff', '#c3c9d4', '#838b9b']
const metal = (id, [l, m, o]) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${l}"/><stop offset=".45" stop-color="${m}"/><stop offset="1" stop-color="${o}"/></linearGradient><linearGradient id="${id}r" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${l}"/><stop offset=".55" stop-color="${m}"/><stop offset="1" stop-color="${o}"/></linearGradient>`
function moneda(v) {
  const [borde, centro] = v === 5 ? [PLATA, ORO] : v === 2 ? [ORO, PLATA] : [PLATA, PLATA]
  const texto = (y, px, t, peso, ancho) => ['#fff9', '#2a1f0a'].map((c, i) => `<text x="0" y="${y + (i ? 0 : 5)}" text-anchor="middle" font-family="Archivo Variable" font-weight="${peso}" font-stretch="${ancho}%" font-size="${px}" fill="${c}">${t}</text>`).join('')
  return `<svg width="400" height="400" viewBox="-200 -200 400 400"><defs>${metal(`b${v}`, borde)}${metal(`c${v}`, centro)}</defs><circle r="198" fill="${borde[2]}"/><circle r="194" fill="url(#b${v})"/><circle r="178" fill="url(#b${v}r)"/><circle r="172" fill="url(#b${v})"/>
    ${Array.from({ length: 28 }, (_, i) => `<path transform="rotate(${(i * 360) / 28}) translate(0 -152)" d="M0 -9L8 0L0 9L-8 0z" fill="${borde[2]}"/>`).join('')}<circle r="132" fill="url(#c${v}r)"/><circle r="124" fill="url(#c${v})"/>${texto(38, 178, v, 900, 100)}${texto(86, 42, v === 1 ? 'sol' : 'soles', 800, 100)}</svg>`
}
lamina('monedas', [5, 2, 1].map(v => [`moneda-${v}`, moneda(v)]), 3, 400, 400)
writeFileSync(CORTES, JSON.stringify(cortes))
