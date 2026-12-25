import { describe, expect, it } from 'vitest'
import { crearPartida, HOTEL, type Evento } from '@soles/motor'
import { soles } from '../../src/comun/catalogo.ts'
import { detalleAlquiler, relatar, relatarLlegada, ultimaLlegada } from '../../src/tablero/escena/anuncios.ts'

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

describe('la llegada', () => {
  const mover: Evento = { tipo: 'mover', jugador: 'a', desde: 0, hasta: 6, pasos: 6 }
  const pago: Evento = { tipo: 'dinero', de: 'a', a: 'b', monto: 20, motivo: 'alquiler' }
  it('es el último movimiento, aunque una carta mande a otra casilla', () => {
    expect(ultimaLlegada([{ tipo: 'dados', jugador: 'a', dados: [2, 4], doble: false }, mover, { tipo: 'tarjeta', jugador: 'a', mazo: 'feria', tarjeta: 'fe01' }, mover, pago])).toBe(3)
    expect(ultimaLlegada([pago])).toBe(-1)
  })
  it('dice de quién es el terreno', () => {
    expect(relatarLlegada('a', 21, 'b', false)).toContainEqual({ jugador: 'b' })
    expect(relatarLlegada('a', 21, 'a', false)).toEqual([{ jugador: 'a' }, ' cayó en su terreno: Lampa'])
    expect(relatarLlegada('a', 21, 'b', true).at(-1)).toMatch(/no cobra/)
  })
})
