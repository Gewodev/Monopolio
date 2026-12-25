import { describe, expect, it } from 'vitest'
import type { Lote, Trato } from '@soles/motor'
import { soles } from '../../src/comun/catalogo.ts'
import { decirLote, narrar } from '../../src/comun/narrar.ts'
import { billetesDe } from '../../src/jugador/cuentas.ts'

const lote = (l: Partial<Lote> = {}): Lote => ({ dinero: 0, casillas: [], salvoconductos: 0, ...l })
const trato = (id: number, de: string, para: string, doy: Lote, recibo: Lote): Trato => ({ id, de, para, doy, recibo })
const nombre = (id: string) => id.toUpperCase()

describe('contar un trato', () => {
  it('dice lo que lleva cada lado', () => {
    expect(decirLote(lote({ dinero: 120, salvoconductos: 1 }))).toBe(`${soles(120)} y una carta Salir libre`)
    expect(decirLote(lote({ casillas: [1, 3, 4, 6] }))).toBe('4 terrenos')
    expect(decirLote(lote())).toBe('nada')
  })
  it('sin contraofertas son dos frases: quién ofreció y quién aceptó', () => {
    const t = narrar(trato(1, 'a', 'b', lote({ dinero: 50 }), lote({ salvoconductos: 1 })), nombre)
    expect(t).toEqual([`A le dijo a B: «Te doy ${soles(50)} por una carta Salir libre».`, `B aceptó y se lleva ${soles(50)}. A se queda con una carta Salir libre.`])
  })
  it('cuenta la contraoferta y quien acepta es quien la recibió', () => {
    const previas = [trato(1, 'a', 'b', lote({ dinero: 50 }), lote({ salvoconductos: 1 }))]
    const t = narrar({ ...trato(2, 'b', 'a', lote({ salvoconductos: 1 }), lote({ dinero: 80 })), previas }, nombre)
    expect(t).toHaveLength(3)
    expect(t[1]).toBe(`B lo pensó y contestó: «Dame ${soles(80)}, y te doy una carta Salir libre».`)
    expect(t[2]).toBe(`A aceptó y se lleva una carta Salir libre. B se queda con ${soles(80)}.`)
  })
  it('un regalo no habla de «nada»', () => {
    const t = narrar(trato(1, 'a', 'b', lote({ dinero: 50 }), lote()), nombre)
    expect(t).toEqual([`A le dijo a B: «Te regalo ${soles(50)}».`, `B aceptó y se lleva ${soles(50)}.`])
  })
  it('un regateo largo se resume', () => {
    const previas = [1, 2, 3].map(i => trato(i, i % 2 ? 'a' : 'b', i % 2 ? 'b' : 'a', lote({ dinero: 10 * i }), lote({ salvoconductos: 1 })))
    const t = narrar({ ...trato(4, 'b', 'a', lote({ salvoconductos: 1 }), lote({ dinero: 80 })), previas }, nombre)
    expect(t).toHaveLength(3)
    expect(t[1]).toContain('3 contraofertas')
  })
  it('los billetes de la mesa nunca pasan de tres ni del monto', () => {
    for (const n of [10, 50, 120, 999, 1500]) {
      const b = billetesDe(n)
      expect(b.length).toBeLessThanOrEqual(3)
      expect(b.reduce((s, x) => s + x, 0)).toBeLessThanOrEqual(n)
    }
  })
})
