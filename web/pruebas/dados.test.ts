import { describe, expect, it } from 'vitest'
import { MEDIO_DADO, pisoEn, tirarDados, valorArriba } from '../src/tablero/escena/dados.ts'

describe('dados del tablero', () => {
  it('siempre terminan en los valores que dio el motor, sobre el tablero y separados', () => {
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
      const t = tirarDados([a, b])
      const [x, y] = t.pistas.map(p => p.at(-1)!)
      expect([valorArriba(x!.q), valorArriba(y!.q)]).toEqual([a, b])
      expect(Math.max(Math.abs(x!.p.x), Math.abs(y!.p.x), Math.abs(x!.p.z), Math.abs(y!.p.z))).toBeLessThan(8.2)
      expect(x!.p.distanceTo(y!.p)).toBeGreaterThan(0.6)
      expect(t.segundos).toBeLessThan(4.1)
    }
  })
  it('fuertes pueden caerse del tablero, pero no se pierden; despacio se quedan en él', () => {
    let fuera = 0
    for (const lado of [-1, 0, 1] as const) for (const fuerza of [0.2, 1]) for (const angulo of [-40, 0, 40]) for (let n = 0; n < 8; n++) {
      const t = tirarDados([2, 6], { lado, fuerza, angulo })
      expect(t.segundos).toBeGreaterThan(0.6)
      for (const p of t.pistas) {
        const { x, y, z } = p.at(-1)!.p, lejos = Math.max(Math.abs(x), Math.abs(z))
        expect(lejos).toBeLessThan(fuerza < 1 && angulo === 0 ? 6.5 : 8.2)
        expect(Math.abs(y - pisoEn(x, z) - MEDIO_DADO)).toBeLessThan(0.05)
        if (lejos > 6.45) fuera++
      }
    }
    expect(fuera).toBeGreaterThan(0)
  })
  it('chocan con la ficha que encuentran y no la atraviesan', () => {
    const ficha = { x: 0, z: 0, radio: 0.38, alto: 1.1, id: 'ana' }
    const ts = Array.from({ length: 30 }, () => tirarDados([4, 4], { lado: 0, fuerza: 0.6, angulo: 0 }, [ficha]))
    const toques = ts.flatMap(t => t.toques)
    expect(toques.length).toBeGreaterThan(5)
    for (const q of toques) { expect(q.id).toBe('ana'); expect(Math.hypot(q.x, q.z)).toBeLessThan(1.01) }
    for (const t of ts) for (const p of t.pistas) expect(Math.hypot(p.at(-1)!.p.x, p.at(-1)!.p.z)).toBeGreaterThan(0.6)
  })
  it('casi nunca necesitan la reserva y los dados llegan a chocar entre sí', () => {
    const ts = Array.from({ length: 40 }, () => tirarDados([3, 5]))
    expect(ts.filter(t => t.segundos > 0.7).length).toBeGreaterThan(38)
    expect(ts.reduce((s, t) => s + t.segundos, 0) / 40).toBeLessThan(3)
  })
})
