import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { casillas, tarjetas } from '@soles/motor'

const publica = new URL('../../public/', import.meta.url)
const hay = (ruta: string) => existsSync(new URL(ruta, publica))

/** Si falta una lámina, la escena del tablero no se construye y la pantalla queda negra. */
describe('láminas que usa el tablero', () => {
  it('están todas las cartas, los billetes y las láminas de la mesa', () => {
    const titulos = casillas.flatMap((c, i) => (['predio', 'terminal', 'servicio'].includes(c.tipo) ? [`postal-${i}`, `titulo-${i}`, `titulo-${i}-reves`] : []))
    const cartas = [...titulos, ...tarjetas.keys(), 'dorso-titulo', 'dorso-chasqui', 'dorso-feria', ...[10, 20, 50, 100, 200].map(v => `billete-${v}-mini`)]
    const mesa = ['casillas', 'casillas-ligera', 'centro', 'centro-ligera', 'mesa', 'solar']
    expect([...cartas.map(n => `cartas/${n}.webp`), ...mesa.map(n => `impreso/${n}.webp`)].filter(r => !hay(r))).toEqual([])
  })
  it('cada título dice dónde está cada fila de alquiler', () => {
    const filas = JSON.parse(readFileSync(new URL('cartas/filas.json', publica), 'utf8')) as Record<string, unknown[]>
    casillas.forEach((c, i) => { if (c.tipo === 'predio') expect(filas[i]?.length, c.nombre).toBeGreaterThanOrEqual(7) })
  })
})
