import type { Lote } from '@soles/motor'
import { billetesDe } from '../jugador/cuentas.ts'
import { Billete, CartaMazo, Titulo } from './Cartas.tsx'
import { soles } from './catalogo.ts'
import './monton.css'

const CARTAS = 4

/**
 * Lo que alguien pone sobre la mesa, como caería de la mano: cartas encimadas y algo giradas, y el dinero delante.
 * Representa, no enumera: el detalle va en los celulares. Mide según `--m`, el ancho de una carta.
 */
export function Monton({ lote, salvo }: { lote: Lote; salvo?: string | undefined }) {
  const cartas = lote.casillas.slice(0, CARTAS), n = cartas.length, billetes = lote.dinero > 0 ? billetesDe(lote.dinero).reverse() : []
  const ancho = Math.max(n ? 1.3 + (n - 1) * 0.42 : 0, billetes.length ? 1.75 : 0, lote.salvoconductos ? 1.7 : 0)
  let i = 0
  // Tres capas: la de fuera viaja, la de en medio hace la curva y la de dentro deja la pieza en su sitio
  const pieza = (clave: string, clase: string, x: number, y: number, giro: number, que: preact.ComponentChildren) =>
    <span key={clave} class="mp" style={{ '--i': i++ }}><span><span class={clase} style={{ '--x': x, '--y': y, '--r': `${giro}deg` }}>{que}</span></span></span>
  return (
    <span class={`monton${n ? '' : ' sin-cartas'}`} style={{ '--ancho': ancho }}>
      {lote.salvoconductos > 0 && pieza('salvo', 'mp-salvo', n ? 0.12 : 0, n ? -0.62 : billetes.length ? -0.4 : 0, n ? 7 : -5, salvo ? <CartaMazo id={salvo} /> : null)}
      {cartas.map((c, k) => { const d = k - (n - 1) / 2; return pieza(`c${c}`, 'mp-carta', d * 0.42, Math.abs(d) * 0.07 - (billetes.length ? 0.16 : 0), d * 7 + (c * 37 % 7) - 3, <Titulo id={c} />) })}
      {billetes.map((b, k) => { const d = k - (billetes.length - 1) / 2; return pieza(`b${k}`, 'mp-billete', d * 0.14, (n ? 0.5 : 0) + Math.abs(d) * 0.05, d * 9 - 4, <Billete valor={b} />) })}
      {lote.dinero > 0 && pieza('monto', 'mp-monto', 0, n ? 0.86 : 0.52, 0, soles(lote.dinero))}
      {lote.casillas.length > n && pieza('mas', 'mp-mas', ancho / 2 - 0.2, -0.82, 0, `+${lote.casillas.length - n}`)}
    </span>
  )
}
