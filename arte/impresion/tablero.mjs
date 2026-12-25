// Imprime las 36 casillas y el centro del tablero.  uso: node arte/impresion/tablero.mjs [casillas] [centro]
import { join } from 'node:path'
import { huancaSvg } from '../../web/src/arte/huancas.ts'
import { ICONO, SALIDA, SERVICIO, T, TERMINAL, fotoCss, imprimir, letra, logo, soles, tablero, url } from './estilo.mjs'

const que = process.argv.slice(2)
const quiere = q => que.length === 0 || que.includes(q)
const W = 480, H = 772
const huanca = (pose, x, y, ancho, op = {}) => `<div class="a" style="left:${x}px;top:${y}px;width:${ancho}px">${huancaSvg(pose, { marco: true, ...op }).replace('<svg', '<svg style="display:block;width:100%;height:auto;overflow:visible"')}</div>`

// ───────────────────────── Casillas. Arriba queda el centro del tablero; abajo, el borde exterior.

/** Franja de color con el nombre: mira hacia los solares, donde van las casas. */
const franja = (nombre, color, alto = 142) => `
  <div class="a" style="left:0;top:0;width:${W}px;height:${alto}px;background:${color};box-shadow:inset 0 -10px 0 #0000001f, inset 0 7px 0 #ffffff38"></div>
  ${partir(nombre).map((t, i, l) => `<b class="a" data-ajusta="${W - 52}" style="left:0;width:${W}px;top:${l.length > 1 ? 8 + i * 60 : 0}px;height:${l.length > 1 ? 60 : alto - 8}px;line-height:${l.length > 1 ? 60 : alto - 8}px;text-align:center;color:${letra(color)};font-size:${l.length > 1 ? 56 : 74}px;font-weight:800;font-stretch:78%">${t}</b>`).join('')}`
/** Los nombres largos van en dos líneas parejas. */
function partir(n) {
  const p = n.split(' ')
  if (n.length < 15 || p.length < 2) return [n]
  let corte = 1
  for (let i = 1; i < p.length; i++) if (Math.abs(p.slice(0, i).join(' ').length - n.length / 2) < Math.abs(p.slice(0, corte).join(' ').length - n.length / 2)) corte = i
  return [p.slice(0, corte).join(' '), p.slice(corte).join(' ')]
}

const precio = (texto, op = {}) => `
  <div class="a" style="left:0;bottom:0;width:${W}px;height:112px;background:${op.fondo ?? T.papel}"></div>
  <b class="a" data-ajusta="${W - (op.icono ? 150 : 60)}" style="left:${op.icono ? 104 : 0}px;width:${W - (op.icono ? 104 : 0)}px;bottom:0;height:108px;line-height:108px;text-align:center;font-size:74px;font-weight:850;font-stretch:88%;color:${op.color ?? T.tinta}">${texto}</b>
  ${op.icono ? `<div class="a" style="left:26px;bottom:20px;width:72px;height:72px;color:${op.color ?? T.tinta}">${ICONO[op.icono]}</div>` : ''}`

const marcoFoto = `<div class="a" style="left:0;top:142px;width:${W}px;height:${H - 254}px;box-shadow:inset 0 14px 16px -10px #0008, inset 0 -12px 14px -10px #0006"></div>`

function casilla(c) {
  if (c.tipo === 'predio') return `${fotoCss(c.id, 0, 142, W, H - 254)}${marcoFoto}${franja(c.nombre, tablero.grupos[c.grupo].color)}${precio(soles(c.precio))}`
  if (c.tipo === 'terminal') return `${fotoCss(c.id, 0, 142, W, H - 254)}${marcoFoto}${franja(c.nombre, T.noche)}${precio(soles(c.precio), { icono: TERMINAL[c.id] })}`
  if (c.tipo === 'servicio') return `${fotoCss(c.id, 0, 142, W, H - 254)}${marcoFoto}${franja(c.nombre, '#5b6478')}${precio(soles(c.precio), { icono: SERVICIO[c.id] })}`
  if (c.tipo === 'pago') return `${fotoCss(c.id, 0, 142, W, H - 254)}${marcoFoto}${franja(c.nombre, T.papel)}${precio(`Paga ${soles(c.monto)}`, { fondo: T.rojo, color: '#fff' })}`
  const ch = c.mazo === 'chasqui'
  const fondo = ch ? T.turquesa : T.fucsia
  return `<div class="a" style="inset:0;background:${fondo}"></div>
    <div class="a" style="left:-60px;top:190px;width:600px;height:600px;border-radius:50%;background:${ch ? '#3fc6c0' : '#ff6fa8'}"></div>
    ${huanca(ch ? 'pututu' : 'fortuna', ch ? 34 : 10, 134, ch ? 440 : 460)}
    ${franja(c.nombre, ch ? '#0a7f82' : '#b81f5f')}${precio('Saca una carta', { fondo: ch ? '#0a7f82' : '#b81f5f', color: '#fff' })}`
}

/** Las esquinas se leen derechas desde su lado. */
function esquina(c) {
  const E = H
  const titulo = (t, y, px, color, ancho = E - 90, x = 0, w = E) => `<b class="a" data-ajusta="${ancho}" style="left:${x}px;width:${w}px;top:${y}px;text-align:center;line-height:1;font-size:${px}px;font-weight:900;font-stretch:88%;color:${color}">${t}</b>`
  if (c.tipo === 'salida') return `
    <div class="a" style="inset:0;background:${T.sol}"></div>
    <svg class="a" style="left:0;top:0" width="${E}" height="${E}"><path d="M40 574L190 438V506H732V642H190V710z" fill="${T.rojo}" stroke="${T.tinta}" stroke-width="12" stroke-linejoin="round"/><path d="M62 572L180 466" stroke="#ff8d8d" stroke-width="10" stroke-linecap="round"/></svg>
    ${titulo('SALIDA', 520, 118, '#fff', 480, 200, 530)}
    ${titulo('Cobra S/ 200', 60, 84, T.tinta, 400, 330, 420)}<div class="a" style="left:352px;top:160px;width:380px;font-size:46px;font-weight:650;font-stretch:84%;line-height:1.12;text-align:center">cada vez que<br>pases por aquí</div>
    ${huanca('viaja', -6, 2, 372)}`
  if (c.tipo === 'comisaria') return `
    <div class="a" style="inset:0;background:${T.papel}"></div>
    <div class="a" style="left:0;top:0;width:566px;height:566px;background:#ff8a34;border-right:12px solid ${T.tinta};border-bottom:12px solid ${T.tinta}"></div>
    <div class="a" style="left:60px;top:60px;width:440px;height:440px;border-radius:50%;background:#ffb15e"></div>
    ${huanca('preso', 52, 8, 440)}
    ${titulo('DE VISITA', 612, 108, T.tinta, 560, 0, 772)}
    <b class="a" style="left:566px;top:0;width:206px;height:566px;display:grid;place-items:center"><span style="writing-mode:vertical-rl;transform:rotate(180deg);font-size:84px;font-weight:900;font-stretch:84%;white-space:nowrap">COMISARÍA</span></b>`
  if (c.tipo === 'descanso') return `
    ${fotoCss(c.id, 0, 0, E, E)}<div class="a" style="inset:0;background:linear-gradient(#0b1c3a00 45%,#0b1c3ad9)"></div>
    ${huanca('descansa', 200, 96, 400)}${titulo('MIRADOR', 604, 120, '#fff')}`
  return `
    <div class="a" style="inset:0;background:${T.azul}"></div><div class="a" style="left:86px;top:40px;width:600px;height:600px;border-radius:50%;background:#5f95ff"></div>
    ${huanca('alto', 158, 20, 456)}
    <div class="a" style="left:0;bottom:0;width:${E}px;height:176px;background:${T.tinta}"></div>
    ${titulo('CONTROL POLICIAL', 612, 80, '#fff')}${titulo('Vas a la Comisaría', 702, 48, T.sol)}`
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
  const mazo = (nombre, x, y, color) => `<div class="a" style="left:${x}px;top:${y}px;width:366px;height:252px;border-radius:26px;border:7px solid #fff;background:${color}66;display:grid;place-items:center"><b style="font-size:58px;font-weight:900;font-stretch:88%;color:#fff">${nombre}</b></div>`
  const rosa = `<svg class="a" style="left:1740px;top:1700px" width="250" height="250" viewBox="-100 -100 200 200"><circle r="72" fill="#ffffffcc" stroke="${T.tinta}" stroke-width="5"/>${[0, 90, 180, 270].map(a => `<path transform="rotate(${a})" d="M0 -90L15 0H-15z" fill="${a ? T.tinta : T.rojo}"/><path transform="rotate(${a})" d="M0 -90L15 0H0z" fill="#fff" opacity=".35"/>`).join('')}<circle r="10" fill="${T.sol}" stroke="${T.tinta}" stroke-width="4"/><text y="-76" text-anchor="middle" font-family="Archivo" font-weight="900" font-size="1">N</text></svg>`
  imprimir('centro', `
    <div class="a" style="inset:0;background:${T.noche}"></div>
    <img class="a" src="${url(join(SALIDA, 'mapa.png'))}" style="left:${anillo}px;top:${anillo}px;width:${dentro}px;height:${dentro}px">
    <div class="a" style="left:${anillo}px;top:${anillo}px;width:${dentro}px;height:${dentro}px;box-shadow:inset 0 0 0 9px #fff, inset 0 0 60px #06243f88"></div>
    ${mazo('CHASQUI', 96, 96, T.turquesa)}${mazo('FERIA', 1586, 96, T.fucsia)}${rosa}
    <div class="a" style="left:84px;top:1660px">${logo(232)}</div>
    <b class="a" style="left:108px;top:1890px;font-size:50px;font-weight:700;font-stretch:86%;color:#fff">Compra, negocia y construye el Perú</b>
    ${huanca('baile', 96, 1040, 548, { sombra: true })}`, S, S)
}
