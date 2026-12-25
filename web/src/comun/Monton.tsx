import type { Lote } from '@soles/motor'
import { billetesDe } from '../jugador/cuentas.ts'
import { Billete, CartaMazo, Titulo } from './Cartas.tsx'
import { soles } from './catalogo.ts'
import './monton.css'

/** Más billetes que estos ya no se distinguen: el monto escrito dice el resto. */
const BILLETES = 14
/** Siempre el mismo desorden para la misma pieza, entre -1 y 1: así no salta al volver a dibujar. */
const azar = (n: number) => ((Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1) * 2) - 1

/**
 * Todo lo que alguien pone sobre la mesa, como caería de la mano: cartas encimadas y giradas, y el dinero encima.
 * Se ve cada cosa, no sus datos: el detalle va en los celulares. Mide según `--m`, el ancho de una carta.
 */
export function Monton({ lote, salvo }: { lote: Lote; salvo?: string | undefined }) {
  const cartas = lote.casillas, n = cartas.length, billetes = lote.dinero > 0 ? billetesDe(lote.dinero, BILLETES).reverse() : [], b = billetes.length
  // Con muchas cartas, varias filas de cartas algo más chicas
  const filas = n > 12 ? 3 : n > 5 ? 2 : 1, porFila = Math.ceil(n / filas), talla = [1, 0.8, 0.64][filas - 1]!
  const paso = Math.min(0.44, (2.4 - talla) / Math.max(1, porFila - 1))
  const ancho = Math.max(n ? talla + (porFila - 1) * paso + 0.32 : 0, b ? (b > 3 ? 2.2 : 1.8) : 0, lote.salvoconductos ? 1.7 : 0)
  let i = 0
  // Tres capas: la de fuera viaja, la de en medio hace la curva y la de dentro deja la pieza en su sitio
  const pieza = (clave: string, clase: string, x: number, y: number, giro: number, que: preact.ComponentChildren, w?: number) =>
    <span key={clave} class="mp" style={{ '--i': Math.min(i++, 14) }}><span><span class={clase} style={{ '--x': x, '--y': y, '--r': `${giro}deg`, ...(w ? { '--w': w } : {}) }}>{que}</span></span></span>
  return (
    <span class={`monton${n ? '' : ' sin-cartas'}`} style={{ '--ancho': ancho }}>
      {Array.from({ length: lote.salvoconductos }, (_, k) => pieza(`salvo${k}`, 'mp-salvo', (n ? 0.1 : 0) + k * 0.16, (n ? -0.6 : b ? -0.4 : 0) + k * 0.12, (n ? 8 : -5) - k * 13, salvo ? <CartaMazo id={salvo} /> : null))}
      {cartas.map((c, k) => {
        const fila = Math.floor(k / porFila), enFila = Math.min(porFila, n - fila * porFila), d = k % porFila - (enFila - 1) / 2
        const y = (fila - (filas - 1) / 2) * (filas === 2 ? 0.66 : 0.46) - (b ? 0.14 : 0) + azar(c) * 0.07
        return pieza(`c${c}`, 'mp-carta', d * paso + (filas > 1 ? azar(c + 7) * 0.05 : 0), y, d * (filas > 1 ? 3 : 6) + azar(c + 3) * 8, <Titulo id={c} />, talla)
      })}
      {billetes.map((v, k) => {
        const d = b > 1 ? k / (b - 1) - 0.5 : 0, abre = Math.min(1, b / 6)
        return pieza(`b${k}`, 'mp-billete', d * abre * 0.9 + azar(k + 2) * 0.08, (n ? 0.48 : -0.02) + azar(k + 5) * 0.13 * abre, d * (14 + 16 * abre) + azar(k + 9) * 9 * abre, <Billete valor={v} chico={b > 3} />, b > 3 ? 1.25 : 1.5)
      })}
      {lote.dinero > 0 && pieza('monto', 'mp-monto', 0, n ? 0.86 : 0.56, 0, soles(lote.dinero))}
    </span>
  )
}
