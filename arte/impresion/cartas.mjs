// Imprime títulos de propiedad, tarjetas de los mazos y billetes.  uso: node arte/impresion/cartas.mjs [titulos1..3] [hipoteca1..3] [mazo1] [mazo2] [dorsos] [billetes]
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { casa, huancaSvg, moneda } from '../../web/src/arte/huancas.ts'
import { ICONO, SALIDA, SERVICIO, T, TERMINAL, fotoCss, imprimir, letra, logo, soles, tablero, tarjetas } from './estilo.mjs'

const que = process.argv.slice(2)
const quiere = q => que.length === 0 || que.includes(q)
const W = 1200, H = 800, M = 16
const eco = tablero.economia
const cortes = {}
const huanca = (pose, x, y, ancho, op = {}) => `<div class="a" style="left:${x}px;top:${y}px;width:${ancho}px">${huancaSvg(pose, { marco: true, ...op }).replace('<svg', '<svg style="display:block;width:100%;height:auto;overflow:visible"')}</div>`
const svg = (w, h, cuerpo, vb = `0 0 ${w} ${h}`) => `<svg width="${w}" height="${h}" viewBox="${vb}" style="display:block;overflow:visible">${cuerpo}</svg>`

/** Reparte cartas en una lámina y anota dónde cortarlas. */
function lamina(nombre, cartas, cols = 3, w = W, h = H) {
  const filas = Math.ceil(cartas.length / cols)
  const html = cartas.map(([clave, c], i) => {
    const x = (i % cols) * (w + M), y = Math.floor(i / cols) * (h + M)
    cortes[clave] = { lamina: nombre, x, y, w, h }
    return `<div class="a" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden">${c}</div>`
  }).join('')
  if (quiere(nombre)) imprimir(nombre, html, cols * (w + M), filas * (h + M))
}

// ───────────────────────── Títulos de propiedad
const comprables = tablero.casillas.filter(c => ['predio', 'terminal', 'servicio'].includes(c.tipo))
const colorDe = c => (c.tipo === 'predio' ? tablero.grupos[c.grupo].color : c.tipo === 'terminal' ? T.noche : '#5b6478')
const claseDe = c => (c.tipo === 'predio' ? tablero.grupos[c.grupo].nombre : c.tipo === 'terminal' ? 'Terminal' : 'Servicio')
const casitas = n => svg(n * 52, 52, Array.from({ length: n }, (_, k) => casa(26 + k * 52, 27, 0.38)).join(''))
const hotelito = svg(64, 54, `<g transform="translate(32 28)"><rect x="-26" y="-12" width="52" height="36" rx="3" fill="#e23640" stroke="${T.tinta}" stroke-width="4"/><rect x="-14" y="-24" width="28" height="13" rx="2" fill="#e23640" stroke="${T.tinta}" stroke-width="4"/><path d="M-30 -12H30" stroke="#a81c28" stroke-width="6" stroke-linecap="round"/><path d="M-16 0h6M-3 0h6M10 0h6M-16 12h6M10 12h6" stroke="#ffe9c9" stroke-width="7"/><path d="M-4 24V12h8v12z" fill="#ffe9c9"/></g>`)

function titulo(c) {
  const color = colorDe(c), tinta = letra(color)
  const fila = (izq, der, op = {}) => `<div style="display:flex;align-items:center;justify-content:space-between;height:${op.alto ?? 76}px;border-bottom:${op.ultima ? 0 : 3}px solid #1c1a2b1f">
    <span style="font-size:${op.px ?? 39}px;font-weight:600;font-stretch:88%;display:flex;align-items:center;gap:14px">${izq}</span><b style="font-size:${(op.px ?? 39) + 8}px;font-weight:850;font-stretch:88%;font-variant-numeric:tabular-nums;white-space:nowrap">${der}</b></div>`
  let filas, pie
  if (c.tipo === 'predio') {
    filas = `<div style="display:flex;align-items:flex-end;justify-content:space-between;height:104px;padding-bottom:14px;border-bottom:7px solid ${color}"><span style="font-size:44px;font-weight:700;font-stretch:88%">Alquiler</span><b style="font-size:86px;line-height:.86;font-weight:900;font-stretch:88%">${soles(c.alquiler[0])}</b></div>`
      + fila('Con todo el grupo', soles(c.alquiler[0] * 2))
      + [1, 2, 3, 4].map(n => fila(casitas(n), soles(c.alquiler[n]))).join('') + fila(hotelito, soles(c.alquiler[5]), { ultima: true })
    pie = [['Precio', soles(c.precio)], ['Casa', soles(tablero.grupos[c.grupo].casa)], ['Hipoteca', soles(c.hipoteca)]]
  } else if (c.tipo === 'terminal') {
    filas = `<div style="font-size:42px;font-weight:700;font-stretch:88%;height:88px;border-bottom:7px solid ${color}">Alquiler según tus terminales</div>`
      + eco.alquilerTerminal.map((v, i) => fila(`<i style="display:flex;gap:10px">${Array.from({ length: i + 1 }, () => `<i style="width:50px;height:50px;color:${T.tinta}">${ICONO[TERMINAL[c.id]]}</i>`).join('')}</i>`, soles(v), { alto: 98, px: 44, ultima: i === 3 })).join('')
    pie = [['Precio', soles(c.precio)], ['Hipoteca', soles(c.hipoteca)]]
  } else {
    filas = `<div style="font-size:42px;font-weight:700;font-stretch:88%;height:88px;border-bottom:7px solid ${color}">Alquiler según los dados</div>`
      + eco.multiplicadorServicio.map((v, i) => fila(i ? 'Con los dos servicios' : 'Con un servicio', `dados × ${v}`, { alto: 132, px: 42 })).join('')
      + `<div style="font-size:33px;line-height:1.3;font-weight:550;padding-top:30px;color:#4a4d63">Se multiplica lo que sacó quien cayó aquí.</div>`
    pie = [['Precio', soles(c.precio)], ['Hipoteca', soles(c.hipoteca)]]
  }
  const icono = c.tipo === 'predio' ? '' : `<div class="a" style="right:34px;top:34px;width:84px;height:84px;padding:14px;border-radius:50%;background:${T.sol};color:${T.tinta}">${ICONO[TERMINAL[c.id] ?? SERVICIO[c.id]]}</div>`
  return `<div class="a" style="inset:0;background:${T.papel}"></div>
    ${fotoCss(c.id, 0, 0, 540, H - 194, 'carta')}
    <div class="a" style="left:0;bottom:0;width:540px;height:196px;background:${color}"></div>
    <b class="a" data-ajusta="456" style="left:42px;bottom:82px;color:${tinta};font-size:84px;line-height:1;font-weight:900;font-stretch:84%">${c.nombre}</b>
    <span class="a" style="left:42px;bottom:34px;color:${tinta};font-size:36px;line-height:1;font-weight:600">${claseDe(c)}</span>
    <div class="a" style="left:0;top:0;width:540px;height:${H}px">${icono}</div>
    <div class="a" style="left:540px;top:0;width:14px;height:${H}px;background:${color}"></div>
    <div class="a" style="left:604px;top:40px;width:548px">${filas}</div>
    <div class="a" style="left:604px;bottom:40px;width:548px;display:flex;gap:16px">${pie.map(([a, b]) => `<div style="flex:1;height:112px;border-radius:18px;background:#e9edf4;padding:17px 20px"><span style="display:block;font-size:28px;line-height:1;font-weight:600;color:#4a4d63">${a}</span><b style="font-size:46px;line-height:1.2;font-weight:850;font-stretch:88%">${b}</b></div>`).join('')}</div>`
}

function hipotecada(c) {
  const levanta = Math.ceil(c.hipoteca * (1 + eco.interesHipoteca))
  return `<div class="a" style="inset:0;background:#d9dde6"></div><div class="a" style="inset:34px;border:8px solid ${T.tinta};border-radius:36px"></div>
    <div class="a" style="left:34px;top:34px;width:1132px;height:210px;background:${T.tinta};border-radius:36px 36px 0 0"></div>
    <b class="a" data-ajusta="1000" style="left:0;width:${W}px;top:76px;text-align:center;font-size:112px;line-height:1.1;font-weight:900;font-stretch:96%;color:#fff">HIPOTECADA</b>
    ${huanca('pobre', 78, 262, 420)}
    <b class="a" data-ajusta="590" style="left:540px;top:292px;font-size:80px;line-height:1;font-weight:900;font-stretch:88%">${c.nombre}</b>
    <div class="a" style="left:540px;top:396px;width:580px;font-size:40px;line-height:1.28;font-weight:600;font-stretch:92%">Nadie paga alquiler aquí mientras siga hipotecada.</div>
    <div class="a" style="left:540px;top:548px;width:570px;display:flex;justify-content:space-between;align-items:center;padding:22px 30px;border-radius:20px;background:#fff"><span style="font-size:38px;font-weight:650;line-height:1.1">Para<br>levantarla</span><b style="font-size:84px;font-weight:900;font-stretch:88%;line-height:1">${soles(levanta)}</b></div>`
}

// ───────────────────────── Mazos
const POSE = { ch01: 'viaja', ch02: 'descansa', ch03: 'baile', ch04: 'senala', ch05: 'alto', ch06: 'preso', ch07: 'saluda', ch08: 'gana', ch09: 'pobre', ch10: 'obra', ch11: 'piensa', ch12: 'fortuna',
  fe01: 'fortuna', fe02: 'gana', fe03: 'baile', fe04: 'saluda', fe05: 'pobre', fe06: 'piensa', fe07: 'pututu', fe08: 'gana', fe09: 'fortuna', fe10: 'saluda', fe11: 'preso', fe12: 'viaja' }
const MAZO = { chasqui: { fondo: '#0e9290', claro: '#35bdb8', hondo: '#0a6d70', nombre: 'Chasqui' }, feria: { fondo: '#e62a78', claro: '#ff68a4', hondo: '#a8175a', nombre: 'Feria' } }

/** Separa lo que cuenta la tarjeta de lo que hay que hacer, para que la orden se lea de lejos. */
export function partes(texto) {
  const fr = texto.match(/[^.:]+[.:]/g)?.map(s => s.trim()) ?? [texto]
  const orden = /^(cobra|paga|ve |guarda|sales|avanza|retrocede|si |s\/|corre|cada jugador)/i
  let k = fr.findIndex((f, i) => i > 0 && orden.test(f))
  if (k < 0) k = fr.length > 1 ? fr.length - 1 : 1
  return [fr.slice(0, k).join(' ').replace(/:$/, '.'), fr.slice(k).join(' ').replace(/^./, l => l.toUpperCase())]
}
function deMazo(t, mazo) {
  const m = MAZO[mazo]
  const [cuento, orden] = partes(t.texto).map(x => x.replace(/S\/ /g, 'S/\u00a0'))
  return `<div class="a" style="inset:0;background:${m.fondo}"></div><div class="a" style="left:-204px;top:-14px;width:770px;height:770px;border-radius:50%;background:${m.claro}"></div>
    <div class="a" style="left:0;bottom:0;width:${W}px;height:86px;background:${m.hondo}"></div>
    ${huanca(POSE[t.id], 14, 62, 536, { sombra: true })}
    <div class="a" data-ajusta="600" data-alto="602" style="left:584px;top:64px;width:576px;height:600px;white-space:normal;display:flex;flex-direction:column;justify-content:center;gap:.42em;font-size:66px;line-height:1.1;color:#fff;text-wrap:balance"><span style="font-weight:650;font-stretch:90%">${cuento}</span>${orden ? `<b style="font-size:1.16em;font-weight:900;font-stretch:90%;color:#ffe27a">${orden}</b>` : ''}</div>
    <b class="a" style="right:44px;bottom:0;height:86px;line-height:86px;font-size:44px;font-weight:850;font-stretch:90%;color:#fff">${m.nombre}</b>
    ${t.efecto.tipo === 'salvoconducto' ? `<b class="a" style="left:44px;bottom:0;height:86px;line-height:86px;font-size:38px;font-weight:750;color:#ffe27a">Se guarda en tu celular</b>` : ''}`
}
const rombos = (color, op) => svg(W, H, Array.from({ length: 7 }, (_, f) => Array.from({ length: 11 }, (_, c) => { const x = c * 120 + (f % 2) * 60, y = f * 133; return `<path d="M${x} ${y - 52}L${x + 52} ${y}L${x} ${y + 52}L${x - 52} ${y}z" fill="${color}" opacity="${op}"/><path d="M${x} ${y - 24}L${x + 24} ${y}L${x} ${y + 24}L${x - 24} ${y}z" fill="#fff" opacity="${op * 0.5}"/>` }).join('')).join(''))
const dorso = (fondo, trama, pose, texto, disco) => `<div class="a" style="inset:0;background:${fondo}"></div><div class="a" style="inset:0">${rombos(trama, 0.42)}</div>
  <div class="a" style="inset:30px;border:9px solid #fff;border-radius:40px"></div>
  <div class="a" style="left:330px;top:80px;width:540px;height:540px;border-radius:50%;background:${disco};border:9px solid #fff"></div>
  ${huanca(pose, 372, 42, 456)}
  <div class="a" style="left:0;width:${W}px;top:560px;display:grid;place-items:center">${texto}</div>`

// ───────────────────────── Billetes
const BW = 1360, BH = 620
const BILLETES = {
  10: { tinta: '#0a6165', fondo: '#d3f0ea', medio: '#3aa9a3', foto: 1, pose: 'saluda', letra: 'Diez soles' },
  20: { tinta: '#983d06', fondo: '#ffe8cd', medio: '#ef8a35', foto: 8, pose: 'baile', letra: 'Veinte soles' },
  50: { tinta: '#940f46', fondo: '#ffdfea', medio: '#ea5a92', foto: 29, pose: 'pututu', letra: 'Cincuenta soles' },
  100: { tinta: '#17388c', fondo: '#dbe7ff', medio: '#5583e6', foto: 24, pose: 'fortuna', letra: 'Cien soles' },
  200: { tinta: '#452086', fondo: '#eae0fd', medio: '#8c69d6', foto: 18, pose: 'gana', letra: 'Doscientos soles' },
}
/** Líneas finas de seguridad: un haz que se abre y se cierra, como el fondo del papel moneda. */
const haz = (color, op) => Array.from({ length: 46 }, (_, j) => {
  let d = ''
  for (let x = 0; x <= BW; x += 10) {
    const abre = 0.34 + 0.66 * Math.abs(Math.sin((x / 760) * Math.PI * 1.5 + 0.5))
    d += `${x ? 'L' : 'M'}${x} ${(BH / 2 + (j - 22.5) * 14.6 * abre + 26 * Math.sin(x / 96)).toFixed(1)}`
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.7" opacity="${op}"/>`
}).join('')
/** Grabado: la foto en gris se vuelve líneas más gruesas o más finas según lo oscuro que sea cada punto. */
const grabado = (id, tinta, x, y, w, h) => `<div class="a" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden;mix-blend-mode:multiply;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 34%)">
  <div class="a" style="inset:0;isolation:isolate;filter:contrast(2)">
    <div class="a" style="inset:0;background:#fff"></div>
    <div class="a" style="inset:0;filter:grayscale(1) contrast(1.25) brightness(1.22)">${fotoCss(id, 0, 0, w, h, 'billete')}</div>
    <div class="a" style="inset:0;background:repeating-linear-gradient(174deg,#2e2e2e 0 1.5px,#e6e6e6 3.5px,#2e2e2e 6px);mix-blend-mode:soft-light"></div>
  </div>
  <div class="a" style="inset:0;background:${tinta};mix-blend-mode:screen"></div></div>`
/** Cenefa tejida de rombos que corre por el borde de arriba y el de abajo. */
const cenefa = (y, claro) => svg(BW, 34, Array.from({ length: 41 }, (_, k) => `<path d="M${k * 34} 17l17-11 17 11-17 11z" fill="none" stroke="${claro}" stroke-width="2.6"/><path d="M${k * 34 + 10} 17l7-4.6 7 4.6-7 4.6z" fill="${claro}"/>`).join('')).replace('<svg', `<svg class="a" data-y="${y}"`).replace('display:block', `position:absolute;left:-17px;top:${y}px`)
function billete(v, b) {
  const cifra = (donde, px, color) => `<b class="a" style="${donde};font-size:${px}px;line-height:.76;font-weight:900;font-stretch:76%;letter-spacing:-.02em;color:${color}">${v}</b>`
  return `<div class="a" style="inset:0;background:${b.fondo}"></div>
    <div class="a" style="inset:0">${svg(BW, BH, haz(b.medio, 0.55))}</div>
    ${grabado(b.foto, b.tinta, 400, 34, 960, 552)}
    <div class="a" style="left:0;top:0;width:${BW}px;height:34px;background:${b.tinta};overflow:hidden"></div>${cenefa(0, b.fondo)}
    <div class="a" style="left:752px;top:64px;width:420px;height:522px;overflow:hidden">${huanca(b.pose, 0, 6, 420, { sombra: false })}</div>
    <div class="a" style="left:0;bottom:0;width:${BW}px;height:34px;background:${b.tinta};overflow:hidden"></div>${cenefa(BH - 34, b.fondo)}
    ${cifra('left:58px;top:92px', 284, b.tinta)}
    <b class="a" style="left:62px;top:334px;font-size:54px;line-height:1.1;font-weight:800;font-stretch:86%;color:${b.tinta};white-space:nowrap" data-ajusta="430">${b.letra}</b>
    <b class="a" style="left:62px;bottom:72px;font-size:36px;line-height:1.18;font-weight:750;color:${b.tinta}">Banco del Tunante<br><span style="font-weight:550">Dinero de juego</span></b>
    <div class="a" style="right:0;bottom:34px;min-width:176px;height:128px;padding:0 34px;box-sizing:border-box;background:${b.tinta};border-radius:26px 0 0 0;display:grid;place-items:center"><b style="font-size:104px;line-height:1;font-weight:900;font-stretch:78%;color:${b.fondo}">${v}</b></div>`
}

const enTandas = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, k) => l.slice(k * n, k * n + n))
enTandas(comprables, 12).forEach((t, k) => {
  lamina(`titulos${k + 1}`, t.map(c => [`titulo-${c.id}`, titulo(c)]))
  lamina(`hipoteca${k + 1}`, t.map(c => [`hipoteca-${c.id}`, hipotecada(c)]))
})
lamina('mazo1', tarjetas.chasqui.map(t => [t.id, deMazo(t, 'chasqui')]))
lamina('mazo2', tarjetas.feria.map(t => [t.id, deMazo(t, 'feria')]))
const nombreMazo = t => `<b style="font-size:128px;line-height:1.1;font-weight:900;font-stretch:104%;color:#fff;-webkit-text-stroke:30px ${T.tinta};paint-order:stroke fill">${t}</b>`
lamina('dorsos', [['dorso-chasqui', dorso(MAZO.chasqui.fondo, MAZO.chasqui.hondo, 'pututu', nombreMazo('CHASQUI'), '#8fe3dc')], ['dorso-feria', dorso(MAZO.feria.fondo, MAZO.feria.hondo, 'fortuna', nombreMazo('FERIA'), '#ffb3d0')],
  ['dorso-titulo', dorso('#1d3a7a', '#122a5c', 'saluda', logo(200), T.sol)]])
lamina('billetes', Object.entries(BILLETES).map(([v, b]) => [`billete-${v}`, billete(v, b)]), 2, BW, BH)
if (quiere('monedas') || !que.length) lamina('monedas', [1, 2, 5].map(v => [`moneda-${v}`, svg(400, 400, `<circle r="190" fill="${v === 5 ? '#e79a12' : '#9aa3b8'}" stroke="${T.tinta}" stroke-width="14"/><circle r="152" fill="${v === 5 ? '#ffc42e' : '#d5dbe8'}"/><circle r="152" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="7" stroke-dasharray="6 13"/><text y="62" text-anchor="middle" font-family="Archivo" font-size="190" font-weight="900" fill="${T.tinta}">${v}</text>`, '-200 -200 400 400')]), 3, 400, 400)
void moneda
writeFileSync(join(SALIDA, `cortes.json`), JSON.stringify(cortes))
