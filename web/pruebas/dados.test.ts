import { describe, expect, it } from 'vitest'
import { tirarDados, valorArriba } from '../src/tablero/escena/dados.ts'

describe('dados del tablero', () => {
  it('siempre terminan en los valores que dio el motor, dentro del mapa y separados', () => {
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
      const t = tirarDados([a, b], 0.2)
      const [x, y] = t.pistas.map(p => p.at(-1)!)
      expect([valorArriba(x!.q), valorArriba(y!.q)]).toEqual([a, b])
      expect(Math.max(Math.abs(x!.p.x), Math.abs(y!.p.x), Math.abs(x!.p.z), Math.abs(y!.p.z))).toBeLessThan(3.2)
      expect(x!.p.distanceTo(y!.p)).toBeGreaterThan(0.6)
      expect(t.segundos).toBeLessThan(4.1)
    }
  })
  it('casi nunca necesitan la reserva y los dados llegan a chocar entre sí', () => {
    const ts = Array.from({ length: 40 }, () => tirarDados([3, 5], 0.2))
    expect(ts.filter(t => t.segundos > 0.7).length).toBeGreaterThan(38)
    expect(ts.reduce((s, t) => s + t.segundos, 0) / 40).toBeLessThan(3)
  })
})
