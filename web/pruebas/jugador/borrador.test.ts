import { crearPartida, sortearTurnos, vistaPublica, type Estado, type Trato } from '@soles/motor'
import { expect, test } from 'vitest'
import { BORRADOR, borradorVigente, type Borrador } from '../../src/jugador/borrador.ts'

const nada = { dinero: 0, casillas: [], salvoconductos: 0 }
const TRATO: Trato = { id: 4, de: 'b', para: 'a', doy: { ...nada, dinero: 50 }, recibo: { ...nada, casillas: [1] } }
function mesa(): Estado {
  const e = sortearTurnos(crearPartida({ partida: 'p', jugadores: ['a', 'b', 'c'].map(id => ({ id, nombre: id, ficha: id })) }, () => 0.3).estado, () => 0.5).estado
  e.titulos[1]!.dueno = 'a'
  e.titulos[3]!.dueno = 'b'
  return e
}
const contra: Borrador = { con: 'b', doy: TRATO.recibo, recibo: TRATO.doy, contra: 4, abierto: true }

test('la contraoferta vive mientras su trato espera; si se retiró, no puede tapar los dados', () => {
  const e = mesa()
  e.fases.push({ tipo: 'trato', ...TRATO })
  expect(borradorVigente(contra, vistaPublica(e), 'a')).toBe(contra)
  e.fases.pop()
  expect(borradorVigente(contra, vistaPublica(e), 'a')).toEqual(BORRADOR)
  e.fases.push({ tipo: 'trato', ...TRATO, id: 5 })
  expect(borradorVigente(contra, vistaPublica(e), 'a')).toEqual(BORRADOR)
})

test('lo que cambió de dueño sale del borrador y lo demás se conserva', () => {
  const e = mesa()
  const b: Borrador = { con: 'b', doy: { ...nada, casillas: [1] }, recibo: { ...nada, casillas: [3] }, contra: null, abierto: true }
  expect(borradorVigente(b, vistaPublica(e), 'a')).toBe(b)
  e.titulos[3]!.dueno = 'c'
  expect(borradorVigente(b, vistaPublica(e), 'a')).toEqual({ ...b, recibo: nada })
  e.jugadores.find(j => j.id === 'b')!.activo = false
  expect(borradorVigente(b, vistaPublica(e), 'a')).toEqual(BORRADOR)
})
