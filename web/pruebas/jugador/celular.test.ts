import { describe, expect, it } from 'vitest'
import { configInicial, crearPartida, sortearTurnos, prediosDe, vistaPublica, type Estado } from '@soles/motor'
import { gestoDe } from '../../src/jugador/gesto.ts'
import { claveEscena, cobraHoy, contar, filaAlquiler, misSeries, tintaSobre, turnosHasta } from '../../src/jugador/util.ts'
import { piezas } from '../../src/jugador/piezasDinero.ts'

const partida = (cambiar: (e: Estado) => void = () => {}) => {
  const estado = sortearTurnos(crearPartida({ partida: 'P', jugadores: [{ id: 'a', nombre: 'A', ficha: 'x' }, { id: 'b', nombre: 'B', ficha: 'y' }, { id: 'c', nombre: 'C', ficha: 'z' }], config: configInicial }, () => 0.5).estado, () => 0.5).estado
  estado.jugadores.sort((x, y) => x.id.localeCompare(y.id))
  estado.turno = 0
  cambiar(estado)
  return vistaPublica(estado)
}

describe('gesto de los dados', () => {
  it('un dedo lento o hacia abajo devuelve los dados a la mano', () => {
    expect(gestoDe([[0, 100, 500], [80, 100, 480]], 80)).toBeNull()
    expect(gestoDe([[0, 100, 300], [60, 100, 500]], 60)).toBeNull()
    expect(gestoDe([[0, 100, 300]], 10)).toBeNull()
  })
  it('un dedo que se detuvo antes de soltar no lanza', () => {
    expect(gestoDe([[0, 100, 500], [40, 100, 300]], 400)).toBeNull()
  })
  it('fuerza y ángulo quedan en los límites que acepta el tablero', () => {
    const g = gestoDe([[0, 100, 700], [30, 900, 100]], 30)!
    expect(g.fuerza).toBe(1)
    expect(g.angulo).toBe(40)
    const recto = gestoDe([[0, 100, 500], [80, 100, 400]], 80)!
    expect(recto.angulo).toBe(0)
    expect(recto.fuerza).toBeGreaterThan(0)
    expect(recto.fuerza).toBeLessThan(1)
    expect(gestoDe([[0, 200, 500], [80, 150, 380]], 80)!.angulo).toBeLessThan(0)
  })
})

describe('lo que muestra el panel', () => {
  const [p1, p2] = prediosDe('norte')
  const v = partida(e => {
    e.titulos[p1!.id] = { dueno: 'a', hipotecada: false, nivel: 5 }
    e.titulos[p2!.id] = { dueno: 'a', hipotecada: false, nivel: 4 }
    e.titulos[prediosDe('centro')[0]!.id] = { dueno: 'a', hipotecada: true, nivel: 0 }
  })
  it('cuenta terrenos, casas y hoteles', () => expect(contar(v, 'a')).toEqual({ terrenos: 3, casas: 4, hoteles: 1, salvos: 0 }))
  it('pone primero lo completo', () => expect(misSeries(v, 'a').map(s => s.clave)).toEqual(['norte', 'centro']))
  it('dice lo que cobra hoy y con qué fila', () => {
    expect(filaAlquiler(v, p1!.id)).toBe(6)
    expect(filaAlquiler(v, p2!.id)).toBe(5)
    expect(cobraHoy(v, prediosDe('centro')[0]!.id)).toBe('No cobra')
  })
  it('cuenta los turnos que faltan sin contar a quien quebró', () => {
    expect(turnosHasta(v, 'a')).toBe(0)
    expect(turnosHasta(v, 'c')).toBe(2)
    expect(turnosHasta(partida(e => { e.jugadores[1]!.activo = false }), 'c')).toBe(1)
  })
  it('pide pantalla propia solo a quien le toca', () => {
    expect(claveEscena(v, 'a', ['a'])).toContain('tirar')
    expect(claveEscena(v, 'b', ['a'])).toBeNull()
  })
  it('elige la tinta que se lee', () => {
    expect(tintaSobre('#FFD21F')).toBe('var(--tinta)')
    expect(tintaSobre('#1F4FB5')).toBe('var(--claro)')
  })
})

describe('billetes de un pago', () => {
  it('suman el monto exacto cuando caben', () => {
    for (const n of [5, 12, 60, 285, 550]) expect(piezas(n).reduce((s, x) => s + x, 0)).toBe(n)
    expect(piezas(1995).length).toBe(6)
  })
})
