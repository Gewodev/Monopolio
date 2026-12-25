import { describe, expect, it } from 'vitest'
import { Tiempo } from '../../src/tablero/escena/tiempo.ts'

/** Cuánto reloj real tarda una fila de `pasos` animaciones con cuadros de `cuadro` ms. */
async function tarda(cuadro: number, pasos: number, ms: number): Promise<number> {
  const t = new Tiempo()
  let listo = false, reloj = 0
  void (async () => { for (let i = 0; i < pasos; i++) await t.anima(ms, () => undefined); listo = true })()
  while (!listo && reloj < 60_000) { t.avanzar(cuadro); reloj += cuadro; await Promise.resolve(); await Promise.resolve() }
  return reloj
}

describe('reloj de las animaciones', () => {
  it('una escena dura casi lo mismo en un aparato lento que en uno rápido', async () => {
    const rapido = await tarda(16, 10, 400), lento = await tarda(250, 10, 400)
    expect(rapido).toBeGreaterThanOrEqual(3900)
    expect(rapido).toBeLessThan(4300)
    expect(lento).toBeLessThan(4600)
  })
})
