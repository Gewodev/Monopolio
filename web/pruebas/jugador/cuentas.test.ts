import { describe, expect, it } from 'vitest'
import { accionesPermitidas, aplicar, configInicial, crearPartida, sortearTurnos, prediosDe, vistaPublica, type Estado, type FaseDeuda } from '@soles/motor'
import { soles } from '../../src/comun/catalogo.ts'
import { costoDe, entregaDe, formasDeJuntar, ofertas } from '../../src/jugador/cuentas.ts'

const partida = (cambiar: (e: Estado) => void) => {
  const estado = sortearTurnos(crearPartida({ partida: 'P', jugadores: ['a', 'b', 'c'].map(id => ({ id, nombre: id.toUpperCase(), ficha: id })), config: configInicial }, () => 0.5).estado, () => 0.5).estado
  estado.jugadores.sort((x, y) => x.id.localeCompare(y.id))
  estado.turno = 0
  cambiar(estado)
  return estado
}
const selva = prediosDe('selva').map(p => p.id)
const de = (dueno: string, nivel = 0, hipotecada = false) => ({ dueno, nivel, hipotecada })

describe('ofertas de una subasta', () => {
  it('empiezan en el mínimo, suben y nunca pasan del efectivo', () => {
    expect(ofertas(0, 10, 900)).toEqual([10, 20, 50, 100])
    expect(ofertas(85, 90, 900)).toEqual([90, 105, 135, 185])
    expect(ofertas(85, 90, 110)).toEqual([90, 105])
  })
})

describe('deuda y quiebra', () => {
  it('ofrece primero lo que alcanza perdiendo menos', () => {
    const e = partida(e => { for (const id of [1, selva[0]!, prediosDe('capital')[0]!.id]) e.titulos[id] = de('a'); e.jugadores[0]!.efectivo = 0; e.fases.push({ tipo: 'deuda', deudor: 'a', partes: [{ a: 'b', monto: 60 }], motivo: 'alquiler' }) })
    const v = vistaPublica(e)
    const valores = formasDeJuntar(v, accionesPermitidas(v, 'a'), 60).map(f => f.valor)
    expect(valores[0]).toBe(Math.min(...valores.filter(n => n >= 60)))
  })
  it.each([[['b']], [['banco']], [['b', 'c']]])('lo que anuncia es lo que el motor reparte: %j', cobran => {
    const e = partida(e => {
      for (const id of selva) e.titulos[id] = de('a', 1)
      e.casasBanco -= 3
      e.jugadores[0]!.efectivo = 70; e.banco += 1530
      e.fases.push({ tipo: 'deuda', deudor: 'a', partes: cobran.map(a => ({ a, monto: 5000 })), motivo: 'alquiler' })
    })
    const dice = entregaDe(vistaPublica(e), e.fases.at(-1) as FaseDeuda)
    const r = aplicar(e, 'a', { tipo: 'declararBancarrota' }, () => 0.5)
    if (!r.ok) throw new Error(r.error)
    const entregado = r.eventos.reduce((s, ev) => s + (ev.tipo === 'dinero' && ev.de === 'a' && ev.motivo === 'bancarrota' ? ev.monto : 0), 0)
    expect(entregado).toBe(dice.dinero)
    expect(r.eventos.find(ev => ev.tipo === 'eliminado')).toMatchObject({ acreedor: dice.hereda })
    expect(dice.cartas).toEqual(selva)
    expect(dice.puesto).toBe(3)
  })
})

describe('costo', () => {
  it('dice lo que costó, y nada si no se sabe', () => {
    const e = partida(e => { e.titulos[selva[0]!] = { ...de('a'), costo: 130 }; e.titulos[selva[1]!] = { ...de('a'), costo: null }; e.titulos[selva[2]!] = de('a') })
    expect(selva.map(id => costoDe(e, id))).toEqual([`Costó ${soles(130)}`, 'Llegó en un cambio', ''])
  })
})
