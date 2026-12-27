import { describe, expect, it } from 'vitest'
import { BANCO, configInicial, crearPartida, sortearTurnos, prediosDe, propiedades, vistaPublica, type Estado, type Evento } from '@soles/motor'
import { conPantalla, pasosDe, queSigue } from '../../src/jugador/pasos.ts'

const casa = prediosDe('selva')[0]!.id
const luz = propiedades.find(p => p.tipo === 'servicio')!.id
const vista = (donde: number, cambiar: (e: Estado) => void = () => {}) => {
  const estado = sortearTurnos(crearPartida({ partida: 'P', jugadores: [{ id: 'a', nombre: 'A', ficha: 'x' }, { id: 'b', nombre: 'B', ficha: 'y' }], config: configInicial }, () => 0.5).estado, () => 0.5).estado
  estado.jugadores.find(j => j.id === 'a')!.casilla = donde
  cambiar(estado)
  return vistaPublica(estado)
}
const de = (dueno: string, id: number, mas = {}) => (e: Estado) => { e.titulos[id] = { dueno, hipotecada: false, nivel: 0, ...mas } }
const mover = (hasta: number): Evento => ({ tipo: 'mover', jugador: 'a', desde: 0, hasta, pasos: hasta })
const pago = (monto: number, a = 'b', motivo: 'alquiler' | 'pago' = 'alquiler'): Evento => ({ tipo: 'dinero', de: 'a', a, monto, motivo })

describe('lo que se cuenta al llegar a un lugar', () => {
  it('en terreno ajeno: quién cobra, dónde y cuánto, a los dos', () => {
    const v = vista(casa, de('b', casa, { nivel: 5 })), ev = [mover(casa), pago(500)]
    expect(pasosDe(ev, v, 'a')).toMatchObject([{ tipo: 'pagas', otro: 'b', casilla: casa, monto: 500, nivel: 5 }])
    expect(pasosDe(ev, v, 'b')).toMatchObject([{ tipo: 'cobras', otro: 'a', casilla: casa, monto: 500 }])
  })
  it('la carta que ya salió del mazo no se vuelve a contar', () => {
    const ev: Evento[] = [{ tipo: 'tarjeta', jugador: 'a', mazo: 'chasqui', tarjeta: 'ch08' }]
    expect(pasosDe(ev, vista(casa), 'a')).toMatchObject([{ tipo: 'carta', tarjeta: 'ch08' }])
    expect(pasosDe(ev, vista(casa), 'a', ['ch08'])).toEqual([])
  })
  it('en un servicio explica la cuenta de los dados', () => {
    const v = vista(luz, e => { de('b', luz)(e); e.dados = [3, 4] })
    expect(pasosDe([mover(luz), pago(28)], v, 'a')).toMatchObject([{ motivo: 'Dados 7 × 4' }])
  })
  it('dice por qué una carta hace pagar el doble del pasaje', () => {
    const tren = propiedades.find(p => p.tipo === 'terminal')!.id
    expect(pasosDe([mover(tren), pago(50)], vista(tren, de('b', tren)), 'a')).toMatchObject([{ motivo: 'Pasaje con 1 terminal, doble por la carta' }])
  })
  it('un pago fijo va al banco', () => {
    expect(pasosDe([mover(4), pago(80, BANCO, 'pago')], vista(4), 'a')).toMatchObject([{ tipo: 'pagas', otro: BANCO, casilla: 4 }])
  })
  it('en lo propio o hipotecado avisa de quién es y que no se paga', () => {
    expect(pasosDe([mover(casa)], vista(casa, de('a', casa)), 'a')).toMatchObject([{ tipo: 'llega', dueno: 'a' }])
    expect(pasosDe([mover(casa)], vista(casa, de('b', casa, { hipotecada: true })), 'a')).toMatchObject([{ tipo: 'llega', dueno: 'b', texto: expect.stringContaining('no pagas') }])
  })
  it('en lo libre calla: lo dice la compra. Y lo que mueve otro no me avisa', () => {
    expect(pasosDe([mover(casa)], vista(casa), 'a')).toEqual([])
    expect(pasosDe([mover(casa)], vista(casa, de('a', casa)), 'b')).toEqual([])
  })
  it('si no alcanza dice lo que se debe, y al saldarlo no repite la pantalla a quien pagó', () => {
    const v = vista(casa, de('b', casa))
    expect(pasosDe([mover(casa), { tipo: 'deuda', deudor: 'a', partes: [{ a: 'b', monto: 90 }], motivo: 'alquiler' }], v, 'a')).toMatchObject([{ tipo: 'debes', otro: 'b', monto: 90 }])
    const saldo: Evento[] = [pago(90), { tipo: 'deudaPagada', deudor: 'a' }]
    expect(pasosDe(saldo, v, 'a')).toEqual([])
    expect(pasosDe(saldo, v, 'b')).toMatchObject([{ tipo: 'cobras' }])
  })
  it('la vuelta no se confunde con un alquiler del mismo monto', () => {
    const entran = pasosDe([mover(casa), pago(200)], vista(casa, de('b', casa)), 'a')
    expect(conPantalla('alquiler', entran)).toBe(true)
    expect(conPantalla('vuelta', entran)).toBe(false)
  })
  it('dice qué toca después, sin dejar dudas de quién juega', () => {
    const turnoDe = (id: string, fase: Estado['fases'], dobles = 0) => vista(casa, e => { e.turno = e.jugadores.findIndex(j => j.id === id); e.fases = fase; e.dobles = dobles })
    expect(queSigue(turnoDe('a', [{ tipo: 'administrar' }]), 'a')).toBe('Después, termina tu turno')
    expect(queSigue(turnoDe('a', [{ tipo: 'tirar' }], 1), 'a')).toBe('Sacaste dobles: lanzas otra vez')
    expect(queSigue(turnoDe('b', [{ tipo: 'administrar' }]), 'a')).toBe('No te toca nada más: juega B')
  })
})
