import { describe, expect, it } from 'vitest'
import { lapso } from '../src/comun/lapso.ts'

describe('tiempo entre cuadros', () => {
  it('mide segundos entre dos cuadros', () => { expect(lapso(1016, 1000)).toBeCloseTo(0.016) })
  it('nunca pasa del tope aunque el celular se trabe', () => { expect(lapso(5000, 1000)).toBe(0.034) })
  it('nunca retrocede: la marca del cuadro puede ser anterior al momento en que se pidió', () => { expect(lapso(900, 1000)).toBe(0) })
})
