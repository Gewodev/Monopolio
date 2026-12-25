// Imprime títulos, reversos, postales, mazos, billetes y monedas con el mismo HTML que usa la interfaz (web/src/arte/cartas.ts).
// uso: node arte/impresion/cartas.mjs [titulos] [reversos] [postales] [mazos] [dorsos] [billetes] [monedas]
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { cartaHtml, dorsoHtml, dorsoTituloHtml, postalHtml, reversoHtml, tituloHtml } from '../../web/src/arte/cartas.ts'
import { huancaSvg } from '../../web/src/arte/huancas.ts'
import { RAIZ, SALIDA, fotoCss, imprimir, navegador, tablero, tarjetas, url } from './estilo.mjs'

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
function lamina(nombre, piezas, cols, w, h) {
  if (!quiere(nombre)) return
  const html = piezas.map(([clave, c], i) => {
    const x = (i % cols) * (w + M), y = Math.floor(i / cols) * (h + M)
    cortes[clave] = { lamina: nombre, x, y, w, h }
    return `<div class="a" id="${clave}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden">${c}</div>`
  }).join('')
  imprimir(nombre, LISA + html, cols * (w + M), Math.ceil(piezas.length / cols) * (h + M))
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

// ───────────────────────── Billetes: 100 × 50 mm a 14 px por mm
const BW = 1400, BH = 700, mm = n => n * 14
const BILLETES = {
  200: { a: '#f4bd3c', b: '#4d3304', claro: '#ffe7a3', foto: 24, pose: 'fortuna', quien: 'ella', letra: 'Doscientos' },
  100: { a: '#86b6f2', b: '#122f69', claro: '#d3e5fd', foto: 29, pose: 'saluda', quien: 'el', letra: 'Cien' },
  50: { a: '#f5a56a', b: '#6a2905', claro: '#ffdcc0', foto: 14, pose: 'senala', quien: 'ella', letra: 'Cincuenta' },
  20: { a: '#8bd5a0', b: '#0c4827', claro: '#d2f3da', foto: 31, pose: 'baile', quien: 'el', letra: 'Veinte' },
  10: { a: '#f6a4c0', b: '#6c0e37', claro: '#ffdbe7', foto: 8, pose: 'saluda', quien: 'ella', letra: 'Diez' },
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
/** Una sola tinta: lo oscuro toma el color de la tinta y lo claro, el del papel. */
const unaTinta = (id, b, claro) => `<svg width="0" height="0" style="position:absolute"><filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".32 .56 .12 0 0 .32 .56 .12 0 0 .32 .56 .12 0 0 0 0 0 1 0"/><feComponentTransfer>${['R', 'G', 'B'].map((c, i) => `<feFunc${c} type="table" tableValues="${rgb(b)[i].toFixed(3)} ${((rgb(b)[i] + rgb(claro)[i]) / 2).toFixed(3)} ${rgb(claro)[i].toFixed(3)}"/>`).join('')}</feComponentTransfer></filter></svg>`
/** Roseta de seguridad: elipses finas giradas. */
const roseta = (x, y, r, color, n = 30) => `<svg class="a" style="left:0;top:0" width="${BW}" height="${BH}"><g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="1.6">${Array.from({ length: n }, (_, i) => `<ellipse rx="${r}" ry="${r * 0.62}" transform="rotate(${(i * 180) / n})"/>`).join('')}</g></svg>`
const ondas = color => `<svg class="a" style="left:0;top:0" width="${BW}" height="${BH}">${Array.from({ length: 30 }, (_, j) => { let d = ''; for (let x = 0; x <= BW; x += 20) d += `${x ? 'L' : 'M'}${x} ${(BH / 2 + (j - 14.5) * 20 * (0.4 + 0.6 * Math.abs(Math.cos(x / 260))) + 16 * Math.sin(x / 90 + j / 9)).toFixed(1)}`; return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" opacity=".34"/>` }).join('')}</svg>`
const cenefa = (y, b, a) => `<div class="a" style="left:${mm(4)}px;right:${mm(4)}px;top:${y}px;height:${mm(4)}px;background:${b};overflow:hidden"><svg width="${BW}" height="${mm(4)}">${Array.from({ length: 24 }, (_, k) => { const x = k * 56 + 28 - 6, c = mm(2); return `<path d="M${x} ${c - 22}l28 22-28 22-28-22z" fill="${a}"/><path d="M${x} ${c - 11}l14 11-14 11-14-11z" fill="${b}"/>` }).join('')}</svg></div>`
function billete(v, { a, b, claro, foto, pose, quien, letra }) {
  const id = `t${v}`
  const cx = mm(56), cy = mm(25), r = mm(14.6)
  const num = `font-family:'Archivo Variable';font-weight:900;line-height:.74;letter-spacing:-.04em;color:${b}`
  return `${unaTinta(id, b, claro)}<div class="a" style="inset:0;background:${claro}"></div><div class="a" style="inset:${mm(2.5)}px;background:${a};overflow:hidden">
      <div class="a" style="inset:-${mm(2.5)}px">${ondas(b)}</div></div>
    <div class="a" style="left:${mm(44)}px;top:${mm(8)}px;width:${mm(52)}px;height:${mm(34)}px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 30%)"><div style="position:absolute;inset:0;filter:contrast(1.25) url(#${id})">${fotoCss(foto, 0, 0, mm(52), mm(34), 'billete')}</div>
      <div class="a" style="inset:0;background:repeating-linear-gradient(-28deg,${claro} 0 1.6px,transparent 1.6px 5.4px);opacity:.42"></div></div>
    ${roseta(cx, cy, r * 1.17, b)}<div class="a" style="left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;background:${claro};border:7px solid ${b};overflow:hidden"><div style="filter:url(#${id})">${huancaSvg(pose, { quien, vista: '82 56 436 436' }).replace('<svg ', `<svg style="display:block;width:100%;height:auto" `)}</div></div>
    <div class="a" style="inset:${mm(2.5)}px;border:7px solid ${b}"></div>${cenefa(mm(4), b, a)}${cenefa(BH - mm(8), b, a)}
    <b class="a" style="left:${mm(5.6)}px;top:${mm(10.4)}px;font-size:${mm(3.3)}px;line-height:1;font-weight:800;font-family:'Figtree Variable';color:${b}">Banco Perupoly</b>
    <b class="a" data-ajusta="${mm(34)}" style="left:${mm(5)}px;top:${mm(17.4)}px;font-size:${mm(21)}px;font-stretch:${v >= 100 ? 78 : 100}%;${num}">${v}</b>
    <b class="a" style="left:${mm(5.6)}px;bottom:${mm(9.8)}px;font-size:${mm(3.3)}px;line-height:1.05;font-weight:800;font-family:'Figtree Variable';color:${b}">${letra}<br><span style="font-weight:600">soles de juego</span></b>
    ${[`top:${mm(9.4)}px`, `bottom:${mm(9.4)}px`].map(p => `<b class="a" style="right:${mm(5.2)}px;${p};padding:${mm(1.3)}px ${mm(1.8)}px ${mm(1.2)}px;border-radius:${mm(1)}px;background:${a};font-size:${mm(6)}px;font-stretch:100%;${num}">${v}</b>`).join('')}`
}
lamina('billetes', Object.entries(BILLETES).map(([v, b]) => [`billete-${v}`, billete(+v, b)]), 2, BW, BH)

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
