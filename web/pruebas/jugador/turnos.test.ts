import { describe, expect, it } from 'vitest'
import { configInicial, crearPartida, sortearTurnos, mazos, vistaPublica, type Estado } from '@soles/motor'
import { avisoDe } from '../../src/jugador/avisos.ts'
import { miEstado } from '../../src/jugador/util.ts'

const partida = (): Estado => {
  const estado = sortearTurnos(crearPartida({ partida: 'P', jugadores: [{ id: 'a', nombre: 'Ana', ficha: 'x' }, { id: 'b', nombre: 'Beto', ficha: 'y' }], config: configInicial }, () => 0.5).estado, () => 0.5).estado
  estado.turno = estado.jugadores.findIndex(j => j.id === 'a')
  return estado
}

describe('lo que cada celular dice del turno', () => {
  it('a quien juega le dice que es su turno y a los demás que esperan', () => {
    const v = vistaPublica(partida())
    expect(miEstado(v, 'a', ['a'])).toBe('Es tu turno')
    expect(miEstado(v, 'b', ['a'])).toBe('Esperas tu turno')
  })
  it('si otro debe responder, quien tiene el turno no lee que espera su turno', () => {
    const v = vistaPublica(partida())
    expect(miEstado(v, 'a', ['b'])).toBe('Tu turno, en espera')
    expect(miEstado(v, 'b', ['b'])).toBe('Responde')
  })
  it('la carta que sacó otro no se lee como una orden propia', () => {
    const tarjeta = mazos.feria[0]!, ev = { tipo: 'tarjeta', jugador: 'b', mazo: 'feria', tarjeta: tarjeta.id } as const
    expect(avisoDe(ev, 'a', () => 'Beto')?.texto).toBe('Beto sacó una carta de Feria')
    expect(avisoDe(ev, 'b', () => 'Beto')?.texto).toBe(tarjeta.texto)
  })
  it('lo que llega por un cambio se recibe, no se compra, y su dinero no se cuenta dos veces', () => {
    const beto = () => 'Beto'
    expect(avisoDe({ tipo: 'propiedad', casilla: 1, de: null, a: 'a' }, 'a', beto)?.texto).toMatch(/^Compraste /)
    expect(avisoDe({ tipo: 'propiedad', casilla: 1, de: 'b', a: 'a' }, 'a', beto)?.texto).toMatch(/^Recibiste /)
    expect(avisoDe({ tipo: 'propiedad', casilla: 1, de: 'a', a: 'b' }, 'a', beto)?.texto).toMatch(/^Beto recibió /)
    expect(avisoDe({ tipo: 'dinero', de: 'a', a: 'b', monto: 50, motivo: 'trato' }, 'a', beto)).toBeNull()
  })
})
