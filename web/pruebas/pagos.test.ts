import type { Evento } from '@soles/motor'
import { describe, expect, it } from 'vitest'
import { pagosJuntos, type Pago } from '../src/tablero/escena/pagos.ts'

const pago = (de: string, a: string, monto = 50, motivo: Pago['motivo'] = 'tarjeta'): Pago => ({ tipo: 'dinero', de, a, monto, motivo })
const turno: Evento = { tipo: 'turno', jugador: 'a' }

describe('pagos que se animan a la vez', () => {
  it('junta el reparto del banco y se detiene en el siguiente evento distinto', () => {
    const ev = [pago('banco', 'a'), pago('banco', 'b'), pago('banco', 'c'), turno, pago('banco', 'a')]
    expect(pagosJuntos(ev, 0)).toHaveLength(3)
  })
  it('junta a todos los que le pagan a la misma persona', () => {
    expect(pagosJuntos([pago('b', 'a'), pago('c', 'a'), pago('d', 'a')], 0)).toHaveLength(3)
  })
  it('no mezcla motivos ni cadenas de cuentas distintas', () => {
    expect(pagosJuntos([pago('banco', 'a'), pago('banco', 'b', 50, 'alquiler')], 0)).toHaveLength(1)
    expect(pagosJuntos([pago('a', 'b'), pago('b', 'c')], 0)).toHaveLength(1)
  })
  it('un evento que no es dinero no junta nada', () => {
    expect(pagosJuntos([turno], 0)).toEqual([])
  })
})
