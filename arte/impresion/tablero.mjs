// Imprime las 36 casillas y el centro del tablero.  uso: node arte/impresion/tablero.mjs [casillas] [centro]
import { join } from 'node:path'
import { huancaSvg } from '../../web/src/arte/huancas.ts'
import { EMBLEMA } from '../../web/src/arte/escenas.ts'
import { TRAZOS } from '../../web/src/arte/trazos.ts'
import { SALIDA, SERVICIO, T, TERMINAL, fotoCss, imprimir, letra, logo, soles, tablero, url } from './estilo.mjs'

const que = process.argv.slice(2)
const quiere = q => que.length === 0 || que.includes(q)
const W = 480, H = 772
const huanca = (pose, x, y, ancho, op = {}) => `<div class="a" style="left:${x}px;top:${y}px;width:${ancho}px">${huancaSvg(pose, { marco: true, ...op }).replace('<svg', '<svg style="display:block;width:100%;height:auto;overflow:visible"')}</div>`

// ───────────────────────── Casillas. Arriba queda el centro del tablero; abajo, el borde exterior.

/** Los nombres largos van en dos líneas parejas. */
function partir(n) {
  const p = n.split(' ')
  if (n.length < 15 || p.length < 2) return [n]
  let corte = 1
  for (let i = 1; i < p.length; i++) if (Math.abs(p.slice(0, i).join(' ').length - n.length / 2) < Math.abs(p.slice(0, corte).join(' ').length - n.length / 2)) corte = i
  return [p.slice(0, corte).join(' '), p.slice(corte).join(' ')]
}

const BANDA = 148
/** Banda con el nombre: mira hacia los solares, donde van las casas. El color es solo de los grupos; lo demás va en papel. */
function banda(nombre, color = T.papel) {
  const lineas = partir(nombre)
  const px = lineas.length > 1 ? 64 : 82
  const paso = lineas.length > 1 ? 62 : BANDA - 8
  const y = (BANDA - 8 - paso * lineas.length) / 2
  return `<div class="a" style="left:0;top:0;width:${W}px;height:${BANDA}px;background:${color};border-bottom:8px solid ${T.tinta}"></div>
  ${lineas.map((t, i) => `<b class="a" data-ajusta="${W - 36}" style="left:0;width:${W}px;top:${y + i * paso}px;line-height:${paso}px;text-align:center;color:${letra(color)};font-size:${px}px;font-weight:800;font-stretch:80%;letter-spacing:-.01em">${t}</b>`).join('')}`
}
const trazo = (nombre, px, color) => `<svg viewBox="0 0 256 256" width="${px}" height="${px}" style="flex:none"><path fill="${color}" d="${TRAZOS[nombre]}"/></svg>`
/** Etiqueta del precio, sobre la foto y pegada al borde exterior. */
const etiqueta = (texto, op = {}) => `<div class="a" style="left:0;bottom:26px;width:${W}px;display:flex;justify-content:center"><b style="display:flex;align-items:center;gap:16px;height:112px;padding:0 32px;border-radius:20px;background:${op.fondo ?? T.noche};color:${op.color ?? '#fff'};font-size:80px;font-weight:850;font-stretch:90%;line-height:1;white-space:nowrap;box-shadow:0 0 0 6px ${T.papel}">${op.icono ? trazo(op.icono, 78, T.sol) : ''}${texto}</b></div>`
const fotoAbajo = id => fotoCss(id, 0, BANDA, W, H - BANDA)

function casilla(c) {
  if (c.tipo === 'predio') return `${fotoAbajo(c.id)}${banda(c.nombre, tablero.grupos[c.grupo].color)}${etiqueta(soles(c.precio))}`
  if (c.tipo === 'terminal') return `${fotoAbajo(c.id)}${banda(c.nombre)}${etiqueta(soles(c.precio), { icono: TERMINAL[c.id] })}`
  if (c.tipo === 'servicio') return `${fotoAbajo(c.id)}${banda(c.nombre)}${etiqueta(soles(c.precio), { icono: SERVICIO[c.id] })}`
  if (c.tipo === 'pago') return `${fotoAbajo(c.id)}${banda(c.nombre)}${etiqueta(`Paga ${soles(c.monto)}`, { fondo: T.rojo })}`
  const ch = c.mazo === 'chasqui'
  return `<div class="a" style="inset:0;background:${T[c.mazo]}"></div>
    <div class="a" style="left:40px;top:192px;width:400px;height:400px;border-radius:50%;background:${T.papel};box-shadow:0 0 0 12px ${ch ? '#0d7c73' : '#a90d4c'}"></div>
    <div class="a emblema" style="left:${ch ? 88 : 80}px;top:${ch ? 270 : 246}px;width:${ch ? 304 : 320}px">${EMBLEMA[c.mazo]}</div>
    <b class="a" style="left:0;top:18px;width:${W}px;text-align:center;line-height:130px;font-size:104px;font-weight:900;font-stretch:96%;color:#fff">${c.nombre}</b>
    <b class="a" style="left:0;bottom:34px;width:${W}px;text-align:center;line-height:90px;font-size:66px;font-weight:800;font-stretch:84%;color:#fff">Saca una carta</b>`
}

/** Las esquinas se leen desde su lado. */
function esquina(c) {
  const E = H
  const titulo = (t, y, px, color, ancho = E - 90, x = 0, w = E) => `<b class="a" data-ajusta="${ancho}" style="left:${x}px;width:${w}px;top:${y}px;text-align:center;line-height:1;font-size:${px}px;font-weight:900;font-stretch:96%;color:${color}">${t}</b>`
  if (c.tipo === 'salida') return `
    <div class="a" style="inset:0;background:${T.sol}"></div>
    <div class="a" style="left:0;bottom:0;width:${E}px;height:246px;background:${T.rojo}"></div>
    <svg class="a" style="left:28px;bottom:48px" width="180" height="150" viewBox="0 0 180 150"><path d="M4 75L84 4V46H176V104H84V146z" fill="#fff"/></svg>
    ${titulo('SALIDA', 568, 148, '#fff', 510, 222, 530)}
    ${huanca('viaja', -10, 30, 412)}
    ${titulo('Cobra', 118, 88, T.tinta, 300, 440, 320)}${titulo('S/ 200', 208, 116, T.rojo, 310, 440, 324)}
    <div class="a" style="left:440px;top:338px;width:320px;font:600 48px/1.1 'Figtree Variable';text-align:center">cada vez que pases</div>`
  if (c.tipo === 'comisaria') return `
    <div class="a" style="inset:0;background:${T.papel}"></div>
    <div class="a" style="left:0;top:0;width:586px;height:586px;background:#f2761d;border-right:12px solid ${T.tinta};border-bottom:12px solid ${T.tinta};overflow:hidden"></div>
    ${huanca('preso', 60, 8, 440)}
    ${titulo('DE VISITA', 622, 124, T.tinta, 690)}
    <b class="a" style="left:586px;top:0;width:186px;height:586px;display:grid;place-items:center"><span style="writing-mode:vertical-rl;transform:rotate(180deg);font-size:94px;font-weight:900;font-stretch:90%;white-space:nowrap">COMISARÍA</span></b>`
  if (c.tipo === 'descanso') return `
    ${fotoCss(c.id, 0, 0, E, E)}
    <div class="a" style="left:0;bottom:0;width:${E}px;height:186px;background:${T.papel};border-top:12px solid ${T.tinta}"></div>
    ${huanca('descansa', 178, 66, 416)}
    <div class="a" style="left:0;bottom:0;width:${E}px;height:174px;background:${T.papel}"></div>${titulo('MIRADOR', 626, 124, T.tinta, 690)}`
  return `
    <div class="a" style="inset:0;background:#2b62d9"></div>
    ${huanca('alto', 164, 26, 444)}
    <div class="a" style="left:0;bottom:0;width:${E}px;height:196px;background:${T.noche}"></div>
    ${titulo('CONTROL POLICIAL', 598, 90, '#fff', 710)}${titulo('Ve a la Comisaría', 694, 58, T.sol)}`
}

const COLS = 8
/** Dónde cae cada casilla dentro de la lámina de 4096 × 4096. */
export function sitio(id) {
  if (id % 9 === 0) return { x: (id / 9) * (H + 24) + 12, y: 4 * (H + 24) + 12, w: H, h: H }
  const k = id - 1 - Math.floor(id / 9)
  return { x: (k % COLS) * (W + 24) + 12, y: Math.floor(k / COLS) * (H + 24) + 12, w: W, h: H }
}
if (quiere('casillas')) {
  const piezas = tablero.casillas.map(c => {
    const s = sitio(c.id)
    // El sangrado de 12 px evita que el filtrado de la textura mezcle casillas vecinas
    return `<div class="a" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;overflow:hidden;background:#fff;outline:12px solid ${T.papel}">${c.id % 9 === 0 ? esquina(c) : casilla(c)}</div>`
  }).join('')
  imprimir('casillas', piezas, 4096, 4096)
}

// ───────────────────────── Centro: 2048 px para 8 unidades de tablero

if (quiere('centro')) {
  const S = 2048, U = S / 8
  const anillo = 22
  const dentro = S - 2 * anillo
  // Sitio de cada mazo: 1.36 × 0.85 unidades alrededor de x = ±2.91, z = −3.13, donde la escena apila las cartas
  const mazo = (m, nombre, x) => `<div class="a" style="left:${(4 + x - 0.78) * U}px;top:${(4 - 3.13 - 0.525) * U}px;width:${1.56 * U}px;height:${1.05 * U}px;border-radius:30px;border:9px solid ${T.papel};background:${T[m]};display:grid;place-items:center"><b style="font-size:66px;font-weight:900;font-stretch:96%;color:#fff">${nombre}</b></div>`
  const rosa = `<svg class="a" style="left:1740px;top:1700px" width="250" height="250" viewBox="-100 -100 200 200"><circle r="72" fill="#ffffffcc" stroke="${T.tinta}" stroke-width="5"/>${[0, 90, 180, 270].map(a => `<path transform="rotate(${a})" d="M0 -90L15 0H-15z" fill="${a ? T.tinta : T.rojo}"/><path transform="rotate(${a})" d="M0 -90L15 0H0z" fill="#fff" opacity=".35"/>`).join('')}<circle r="10" fill="${T.sol}" stroke="${T.tinta}" stroke-width="4"/><text y="-76" text-anchor="middle" font-family="Archivo" font-weight="900" font-size="1">N</text></svg>`
  imprimir('centro', `
    <div class="a" style="inset:0;background:${T.noche}"></div>
    <img class="a" src="${url(join(SALIDA, 'mapa.png'))}" style="left:${anillo}px;top:${anillo}px;width:${dentro}px;height:${dentro}px">
    <div class="a" style="left:${anillo}px;top:${anillo}px;width:${dentro}px;height:${dentro}px;box-shadow:inset 0 0 0 9px #fff, inset 0 0 60px #06243f88"></div>
    ${mazo('chasqui', 'Chasqui', -2.91)}${mazo('feria', 'Feria', 2.91)}${rosa}
    <div class="a" style="left:92px;top:1742px">${logo(168)}</div>
    <b class="a" style="left:104px;top:1930px;font:650 46px/1 'Figtree Variable';color:#fff">Compra, negocia y construye el Perú</b>
    ${huanca('baile', 80, 1200, 660, { sombra: true, quien: 'pareja' })}`, S, S)
}
