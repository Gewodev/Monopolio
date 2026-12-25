import { describe, expect, it } from 'vitest'
import { accionesPermitidas, aplicar, configInicial, crearPartida, prediosDe, propiedad, vistaPublica, type Estado, type FaseDeuda, type Lote } from '@soles/motor'
import { soles } from '../../src/comun/catalogo.ts'
import { ideasPara } from '../../src/tablero/EscenaTrato.tsx'
import { avance, costoDe, entregaDe, formasDeJuntar, gruposQueCierra, igualar, ofertas, oportunidades, valorLote } from '../../src/jugador/cuentas.ts'

const partida = (cambiar: (e: Estado) => void) => {
  const { estado } = crearPartida({ partida: 'P', jugadores: ['a', 'b', 'c'].map(id => ({ id, nombre: id.toUpperCase(), ficha: id })), config: configInicial }, () => 0.5)
  estado.jugadores.sort((x, y) => x.id.localeCompare(y.id))
  estado.turno = 0
  cambiar(estado)
  return estado
}
const lote = (l: Partial<Lote> = {}): Lote => ({ dinero: 0, casillas: [], salvoconductos: 0, ...l })
const selva = prediosDe('selva').map(p => p.id)
const de = (dueno: string, nivel = 0, hipotecada = false) => ({ dueno, nivel, hipotecada })

describe('cuentas de un trato', () => {
  const v = vistaPublica(partida(e => { e.titulos[selva[0]!] = de('a'); e.titulos[selva[1]!] = de('b', 0, true); e.titulos[selva[2]!] = de('b') }))
  const [x, y, z] = selva as [number, number, number]
  it('suma dinero, cartas y lo que queda de una hipotecada', () => {
    expect(valorLote(v, lote({ dinero: 30, casillas: [x, y] }))).toBe(30 + propiedad(x).precio + propiedad(y).precio - propiedad(y).hipoteca)
  })
  it('empareja pagando quien recibe más, sin pasar de su efectivo', () => {
    const r = igualar(v, lote({ dinero: 500 }), lote({ casillas: [z] }), 1000, 1000)
    expect(r).toEqual({ doy: propiedad(z).precio, recibo: 0 })
    expect(igualar(v, lote({ casillas: [x] }), lote(), 1000, 40)).toEqual({ doy: 0, recibo: 40 })
  })
  it('no da por completo un grupo del que se entrega una carta', () => {
    expect(gruposQueCierra(v, [y, z], 'a').map(s => s.clave)).toEqual(['selva'])
    expect(gruposQueCierra(v, [y, z], 'a', [x])).toEqual([])
    expect(avance(v, y, [], 'a').tiene).toBe(2)
  })
})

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

describe('ideas y costo', () => {
  it('propone primero lo que completa un grupo y nunca lo construido', () => {
    const norte = prediosDe('norte').map(p => p.id)
    const e = partida(e => {
      e.titulos[selva[0]!] = de('a'); e.titulos[selva[1]!] = de('b')
      for (const id of norte.slice(1)) e.titulos[id] = de('a')
      e.titulos[norte[0]!] = de('c')
    })
    expect(oportunidades(e, 'a').map(o => [o.serie.clave, o.de, o.cartas, o.faltan])).toEqual([['norte', 'c', [norte[0]], 0], ['selva', 'b', [selva[1]], 1]])
    e.titulos[norte[0]!]!.nivel = 1
    expect(oportunidades(e, 'a').map(o => o.serie.clave)).toEqual(['selva'])
  })
  it('las ideas de la mesa no hablan de quienes negocian ni de lo que ya está en el trato', () => {
    const e = partida(e => { e.titulos[selva[0]!] = de('a'); e.titulos[selva[1]!] = de('b'); e.titulos[selva[2]!] = de('b') })
    const trato = (casillas: number[]) => ({ id: 1, de: 'b', para: 'c', doy: lote({ casillas }), recibo: lote() })
    expect(ideasPara(e, trato([]))[0]).toMatch(/^A: B tiene .* completas Selva/)
    expect(ideasPara(e, trato([selva[1]!])).some(t => t.startsWith('A:'))).toBe(false)
  })
  it('dice lo que costó, y nada si no se sabe', () => {
    const e = partida(e => { e.titulos[selva[0]!] = { ...de('a'), costo: 130 }; e.titulos[selva[1]!] = { ...de('a'), costo: null }; e.titulos[selva[2]!] = de('a') })
    expect(selva.map(id => costoDe(e, id))).toEqual([`Costó ${soles(130)}`, 'Llegó en un cambio', ''])
  })
})
