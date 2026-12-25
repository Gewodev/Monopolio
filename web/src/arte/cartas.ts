/**
 * Las cartas de PERUPOLY como HTML: títulos, reversos, postales y mazos. Una sola fuente para la interfaz (`comun/Cartas.tsx`) y la imprenta.
 * Todo se mide en milímetros de la carta real (`--mm`, en `cartas.css`): la carta se escala entera y nunca se reordena.
 */
import { casillas, costoLevantar, economia, grupos, mazoDe, propiedad, tarjetas, type NombreMazo } from '@soles/motor'
import { soles as s } from '../comun/catalogo.ts'
import { EMBLEMA, escenaSvg } from './escenas.ts'
import { huancaSvg } from './huancas.ts'
import { logoHtml } from './logo.ts'
import { casaSvg, hotelSvg } from './obras.ts'

/** Dónde queda cada lugar, para el pie de la postal. */
const REGION: Record<number, string> = {
  1: 'Ica', 3: 'Ica', 4: 'Costa peruana', 6: 'Piura', 8: 'La Libertad', 10: 'Loreto', 11: 'San Martín', 12: 'Huancavelica', 13: 'Pasco', 14: 'Sierra central', 15: 'Junín', 16: 'Junín', 17: 'Ayacucho',
  19: 'Puno', 21: 'Puno', 22: 'Puno', 24: 'Arequipa', 25: 'Arequipa', 26: 'Arequipa', 28: 'Cusco', 29: 'Cusco', 31: 'Áncash', 33: 'Lima', 34: 'Lima', 35: 'Lima',
}
const fila = (concepto: string, dibujo: string, monto: string, clase = ''): string =>
  `<li class="${clase}"><span>${concepto}</span>${dibujo ? `<i>${dibujo}</i>` : ''}<b>${monto}</b></li>`

/** `resalta` marca la fila que se cobra: 0 alquiler, 1 a 4 casas, 5 hotel, 6 grupo completo. En terminales y servicios, cuántos hay (1 a 4). */
export function tituloHtml(id: number, foto: string, resalta?: number): string {
  const c = propiedad(id)
  const si = (n: number) => (resalta === n ? 'cobra' : '')
  if (c.tipo === 'predio') {
    const g = grupos[c.grupo]
    return `<header style="--g:var(--g-${c.grupo});--t:var(--t-${c.grupo})"><small>Título de propiedad</small><h3>${c.nombre}</h3></header>
      <ul>${fila('Alquiler', '', s(c.alquiler[0]!), `base ${si(0)}`)}${fila('Con el grupo completo', '', s(c.alquiler[0]! * 2), si(6))}
      ${[1, 2, 3, 4].map(n => fila(`Con ${n} ${n === 1 ? 'casa' : 'casas'}`, casaSvg.repeat(n), s(c.alquiler[n]!), si(n))).join('')}${fila('Con hotel', hotelSvg, s(c.alquiler[5]!), si(5))}</ul>
      <footer>${fila('Cada casa cuesta', '', s(g.casa))}${fila('Hotel, más 4 casas', '', s(g.casa))}${fila('Hipoteca', '', s(c.hipoteca))}</footer>`
  }
  const cuerpo = c.tipo === 'terminal'
    ? `<ul>${economia.alquilerTerminal.map((v, i) => fila(i ? `Con ${i + 1} terminales` : 'Con 1 terminal', '', s(v), si(i + 1))).join('')}</ul>`
    : `<div class="veces">${economia.multiplicadorServicio.map((v, i) => `<p class="${si(i + 1)}"><b>${v}×</b><span>${i ? 'lo que salió en los dados, si tienes los dos servicios' : 'lo que salió en los dados, si tienes un servicio'}</span></p>`).join('')}</div>`
  return `<figure><img src="${foto}" alt="" draggable="false"></figure><h3>${c.nombre}</h3>${cuerpo}<footer>${fila('Precio', '', s(c.precio))}${fila('Hipoteca', '', s(c.hipoteca))}</footer>`
}

/** Reverso: hipotecada. Cuánto se recibió y cuánto cuesta levantarla. */
export function reversoHtml(id: number): string {
  const c = propiedad(id)
  return `<small>Hipotecada</small><h3>${c.nombre}</h3><div class="consuelo">${huancaSvg('pobre', { quien: id % 2 ? 'el' : 'ella' })}</div>
    <ul>${fila('Recibiste', '', s(c.hipoteca))}${fila('Para levantarla', '', s(costoLevantar(c)))}</ul><p>No cobra alquiler mientras esté de este lado.</p>`
}

export const postalHtml = (id: number, foto: string): string =>
  `<figure><img src="${foto}" alt="" draggable="false"><figcaption><b>${casillas[id]!.nombre}</b>${REGION[id] && REGION[id] !== casillas[id]!.nombre ? `<span>${REGION[id]}</span>` : ''}</figcaption></figure>`

const NOMBRE: Record<NombreMazo, string> = { chasqui: 'Chasqui', feria: 'Feria' }
const junto = (t: string): string => t.replace(/S\/ /g, 'S/\u00a0')
export function cartaHtml(id: string): string {
  const t = tarjetas.get(id), m = mazoDe.get(id)
  if (!t || !m) throw new Error(`No existe la tarjeta ${id}`)
  return `<div class="dicho"><small>${NOMBRE[m]}</small><h3>${t.titulo}</h3><p>${t.cuento}</p><strong class="${t.orden.length < 16 ? 'corta' : ''}">${junto(t.orden)}</strong></div><figure>${escenaSvg(id, m)}</figure>`
}
export const dorsoHtml = (m: NombreMazo): string => `<section><i>${EMBLEMA[m]}</i><b>${NOMBRE[m]}</b></section>`
export const dorsoTituloHtml = (): string => `<section><span class="logo">${logoHtml('#231e33')}</span>${huancaSvg('saluda', { quien: 'pareja' })}<b>Título de propiedad</b></section>`
