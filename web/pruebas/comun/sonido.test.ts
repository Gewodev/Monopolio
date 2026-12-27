import { describe, expect, it } from 'vitest'
import { configInicial, crearPartida, sortearTurnos, vistaPublica, type Evento } from '@soles/motor'
import guia from '../../src/comun/sonidos/guia.json'
import { variantes } from '../../src/comun/sonido.ts'
import { sonidosDe } from '../../src/jugador/sonidos.ts'

const estado = sortearTurnos(crearPartida({ partida: 'P', jugadores: [{ id: 'a', nombre: 'A', ficha: 'x' }, { id: 'b', nombre: 'B', ficha: 'y' }], config: configInicial }, () => 0.5).estado, () => 0.5).estado
estado.titulos[1]!.dueno = 'a'
const vista = vistaPublica(estado)
const suena = (yo: string, ...ev: Evento[]) => sonidosDe(ev, vista, yo).map(([s]) => s)

describe('sonidos del celular', () => {
  it('lo que le pasa a otra persona no suena en mi celular', () => {
    const ajeno: Evento[] = [{ tipo: 'dados', jugador: 'b', dados: [3, 3], doble: true }, { tipo: 'propiedad', casilla: 3, de: null, a: 'b' }, { tipo: 'entraComisaria', jugador: 'b', desde: 4 }, { tipo: 'turno', jugador: 'b' }]
    expect(suena('a', ...ajeno)).toEqual([])
  })
  it('cada obra suena solo en el celular de su dueño', () => {
    expect(suena('a', { tipo: 'construccion', casilla: 1, nivel: 5, antes: 4 })).toEqual(['hotel'])
    expect(suena('a', { tipo: 'construccion', casilla: 1, nivel: 1, antes: 2 })).toEqual(['quitar'])
    expect(suena('b', { tipo: 'construccion', casilla: 1, nivel: 5, antes: 4 })).toEqual([])
  })
  it('si pasan varias cosas suena la más importante, y el turno espera a que termine', () => {
    const s = sonidosDe([{ tipo: 'propiedad', casilla: 1, de: null, a: 'a' }, { tipo: 'subastaCierra', objeto: { clase: 'propiedad', casilla: 1 }, ganador: 'a', monto: 90 }, { tipo: 'turno', jugador: 'a' }], vista, 'a')
    expect(s.map(([x]) => x)).toEqual(['adjudicada', 'turno'])
    expect(s[1]![1].retardo).toBeGreaterThan(0.5)
  })
})

describe('archivo de sonidos', () => {
  it('ningún sonido pisa al siguiente y las variantes se agrupan', () => {
    for (const cual of ['mesa', 'celular'] as const) {
      const tramos = Object.values(guia[cual]) as [number, number][]
      tramos.slice(1).forEach(([ini], i) => expect(ini).toBeGreaterThan(tramos[i]![0] + tramos[i]![1]))
      expect(variantes(cual).get('moneda')).toHaveLength(3)
    }
  })
})
