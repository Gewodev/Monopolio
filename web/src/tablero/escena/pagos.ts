import type { Evento } from '@soles/motor'

export type Pago = Extract<Evento, { tipo: 'dinero' }>

/** Los pagos seguidos desde `i` que salen de la misma cuenta o llegan a la misma: se animan a la vez. */
export function pagosJuntos(eventos: readonly Evento[], i: number): Pago[] {
  const primero = eventos[i]
  if (primero?.tipo !== 'dinero' || primero.monto <= 0) return []
  const tanda = (igual: (p: Pago) => boolean): Pago[] => {
    const sale: Pago[] = []
    for (let k = i; k < eventos.length; k++) {
      const e = eventos[k]!
      if (e.tipo !== 'dinero' || e.monto <= 0 || e.motivo !== primero.motivo || !igual(e)) break
      sale.push(e)
    }
    return sale
  }
  const salen = tanda(p => p.de === primero.de), llegan = tanda(p => p.a === primero.a)
  return salen.length >= llegan.length ? salen : llegan
}
