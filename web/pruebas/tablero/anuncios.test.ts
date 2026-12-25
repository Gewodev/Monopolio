import { describe, expect, it } from 'vitest'
import { crearPartida, HOTEL } from '@soles/motor'
import { soles } from '../../src/comun/catalogo.ts'
import { detalleAlquiler, relatar } from '../../src/tablero/escena/anuncios.ts'

const partida = () => crearPartida({ partida: 'p', jugadores: [{ id: 'a', nombre: 'A', ficha: 'x' }, { id: 'b', nombre: 'B', ficha: 'y' }] }, () => 0.5).estado
const ponerDueno = (e: ReturnType<typeof partida>, casillas: number[], nivel = 0) => { for (const c of casillas) Object.assign(e.titulos[c]!, { dueno: 'a', nivel }) }

describe('lo que el tablero cuenta con palabras', () => {
  it('explica por qué se cobra ese alquiler', () => {
    const e = partida()
    ponerDueno(e, [21])
    expect(detalleAlquiler(e, 21)).toBe('Terreno sin casas')
    ponerDueno(e, [21], 1)
    expect(detalleAlquiler(e, 21)).toBe('Con 1 casa')
    ponerDueno(e, [21], HOTEL)
    expect(detalleAlquiler(e, 21)).toBe('Con hotel')
  })
  it('nombra a quien paga y a quien cobra, y calla lo que no se cuenta', () => {
    expect(relatar({ tipo: 'dinero', de: 'b', a: 'a', monto: 26, motivo: 'alquiler' })).toEqual([{ jugador: 'b' }, ` paga alquiler: ${soles(26)} a `, { jugador: 'a' }])
    expect(relatar({ tipo: 'dinero', de: 'banco', a: 'a', monto: 1600, motivo: 'inicio' })).toBeNull()
  })
  it('al banco y al pozo se les paga con «al»', () => {
    expect(relatar({ tipo: 'dinero', de: 'a', a: 'banco', monto: 120, motivo: 'compra' })?.slice(1).join('')).toBe(` paga ${soles(120)} al banco`)
    expect(relatar({ tipo: 'dinero', de: 'a', a: 'pozo', monto: 80, motivo: 'pago' })?.slice(1).join('')).toBe(` paga ${soles(80)} al pozo`)
  })
})
