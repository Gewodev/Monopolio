import { cima, titulo, type Lote, type Vista } from '@soles/motor'

export const VACIO: Lote = { dinero: 0, casillas: [], salvoconductos: 0 }
/** Lo que se está armando. Vive arriba para no perderse al mirar otra pestaña. */
export interface Borrador { con: string | null; doy: Lote; recibo: Lote; contra: number | null; abierto: boolean }
export const BORRADOR: Borrador = { con: null, doy: VACIO, recibo: VACIO, contra: null, abierto: false }

/**
 * Lo que sigue valiendo de un borrador: una contraoferta muere con su trato, y las cartas o el dinero
 * que ya cambiaron de dueño salen de la mesa.
 */
export function borradorVigente(b: Borrador, v: Vista, yo: string): Borrador {
  const f = cima(v)
  if (b.contra !== null && !(f.tipo === 'trato' && f.id === b.contra && f.para === yo)) return BORRADOR
  if (b.con === null) return b
  if (!v.jugadores.some(j => j.id === b.con && j.activo)) return BORRADOR
  const queda = (l: Lote, de: string): Lote => {
    const j = v.jugadores.find(x => x.id === de)!
    const casillas = l.casillas.filter(c => titulo(v, c).dueno === de)
    const dinero = Math.min(l.dinero, j.efectivo), salvoconductos = Math.min(l.salvoconductos, j.salvoconductos.length)
    return casillas.length === l.casillas.length && dinero === l.dinero && salvoconductos === l.salvoconductos ? l : { dinero, casillas, salvoconductos }
  }
  const doy = queda(b.doy, yo), recibo = queda(b.recibo, b.con)
  return doy === b.doy && recibo === b.recibo ? b : { ...b, doy, recibo }
}
