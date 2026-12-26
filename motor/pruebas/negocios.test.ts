import { describe, expect, test } from 'vitest'
import { recibir } from '../src/index.ts'
import { accionesPermitidas, comprobarInvariantes, esperandoA, faseDe, retirarJugador, type Estado, type Lote } from '../src/index.ts'
import { cima, dados, dar, darGrupo, efectivo, falla, hacer, jug, nivelar, pagos, partida as mesaCon } from './ayuda.ts'

/** Casi todo aquí prueba cambios mientras juega otro, que se activan antes de empezar. */
const partida: typeof mesaCon = (n, config) => mesaCon(n, { tratosEnTurnoAjeno: true, ...config })

const lote = (x: Partial<Lote> = {}): Lote => ({ dinero: 0, casillas: [], salvoconductos: 0, ...x })
const enCompra = (e = partida()) => hacer(e, 'a', { tipo: 'tirar' }, dados(1, 2)).e

describe('subasta', () => {
  const abierta = () => hacer(enCompra(), 'a', { tipo: 'rechazarCompra' }).e

  test('rechazar abre la subasta para todos, también para quien rechazó', () => {
    expect(cima(abierta())).toEqual({ tipo: 'subasta', objeto: { clase: 'propiedad', casilla: 3 }, enPie: ['a', 'b', 'c'], lider: null, puja: 0 })
  })
  test('gana la puja más alta cuando los demás se retiran', () => {
    let { e } = hacer(abierta(), 'b', { tipo: 'pujar', monto: 10 })
    e = hacer(e, 'c', { tipo: 'pujar', monto: 45 }).e
    e = hacer(e, 'a', { tipo: 'retirarse' }).e
    const r = hacer(e, 'b', { tipo: 'retirarse' })
    expect(r.e.titulos[3]!.dueno).toBe('c')
    expect(pagos(r.ev)).toEqual([['c', 'banco', 45, 'subasta']])
    expect(r.e.fases).toEqual([{ tipo: 'administrar' }])
  })
  test('reglas de la puja', () => {
    const e0 = abierta()
    falla(e0, 'b', { tipo: 'pujar', monto: 9 }, /10/)
    falla(e0, 'b', { tipo: 'pujar', monto: 1601 }, /alcanza/)
    const { e } = hacer(e0, 'b', { tipo: 'pujar', monto: 50 })
    falla(e, 'c', { tipo: 'pujar', monto: 54 }, /55/)
    falla(e, 'b', { tipo: 'pujar', monto: 60 }, /más alta/)
    falla(e, 'b', { tipo: 'retirarse' }, /más alta/)
  })
  test('quien se retira no vuelve', () => {
    const { e } = hacer(abierta(), 'b', { tipo: 'retirarse' })
    falla(e, 'b', { tipo: 'pujar', monto: 100 }, /subasta/)
  })
  test('si nadie puja, la propiedad queda libre', () => {
    let e = abierta()
    for (const id of ['a', 'b', 'c']) e = hacer(e, id, { tipo: 'retirarse' }).e
    expect(e.titulos[3]!.dueno).toBeNull()
    expect(e.fases).toEqual([{ tipo: 'administrar' }])
  })
  test('quien no puede llegar al mínimo ni vendiendo sale solo', () => {
    const e0 = enCompra(); efectivo(e0, 'c', 5)
    expect(cima(hacer(e0, 'a', { tipo: 'rechazarCompra' }).e)).toMatchObject({ enPie: ['a', 'b'] })
  })
  test('durante la subasta se puede hipotecar para pujar, pero no negociar', () => {
    const e0 = enCompra(); dar(e0, 'b', 35); efectivo(e0, 'b', 5)
    let { e } = hacer(e0, 'a', { tipo: 'rechazarCompra' })
    e = hacer(e, 'b', { tipo: 'hipotecar', casilla: 35 }).e
    hacer(e, 'b', { tipo: 'pujar', monto: 215 })
    falla(e, 'b', { tipo: 'proponerTrato', para: 'a', doy: lote({ dinero: 5 }), recibo: lote({ salvoconductos: 1 }) }, /momento/)
  })
})

describe('construir y vender', () => {
  test('exige el grupo completo, sin hipotecas y parejo', () => {
    const e = partida(); dar(e, 'a', 1)
    falla(e, 'a', { tipo: 'construir', casilla: 1 }, /grupo/)
    dar(e, 'a', 3); e.titulos[3]!.hipotecada = true
    falla(e, 'a', { tipo: 'construir', casilla: 1 }, /hipoteca/)
    e.titulos[3]!.hipotecada = false
    const r = hacer(e, 'a', { tipo: 'construir', casilla: 1 })
    expect(pagos(r.ev)).toEqual([['a', 'banco', 50, 'construccion']])
    falla(r.e, 'a', { tipo: 'construir', casilla: 1 }, /parej/)
    hacer(r.e, 'a', { tipo: 'construir', casilla: 3 })
  })
  test('solo en su turno y nunca en terminales', () => {
    const e = partida(); darGrupo(e, 'b', 'desierto'); dar(e, 'a', 5)
    falla(e, 'b', { tipo: 'construir', casilla: 1 }, /turno/)
    falla(e, 'a', { tipo: 'construir', casilla: 5 }, /construir/)
  })
  test('el hotel devuelve cuatro casas al banco', () => {
    const e0 = partida(); darGrupo(e0, 'a', 'desierto', 4)
    const { e } = hacer(e0, 'a', { tipo: 'construir', casilla: 1 })
    expect([e.titulos[1]!.nivel, e.casasBanco, e.hotelesBanco]).toEqual([5, 24, 9])
    falla(e, 'a', { tipo: 'construir', casilla: 1 }, /hotel/)
  })
  test('sin casas en el banco no se construye', () => {
    const e = partida(); darGrupo(e, 'a', 'desierto')
    for (const g of ['norte', 'selva', 'centro'] as const) darGrupo(e, 'b', g, g === 'norte' ? 2 : 4)
    expect(e.casasBanco).toBe(0)
    falla(e, 'a', { tipo: 'construir', casilla: 1 }, /casas/)
  })
  test('se vende a mitad de precio y parejo', () => {
    const e0 = partida(); darGrupo(e0, 'a', 'selva', 1); nivelar(e0, 13, 2)
    falla(e0, 'a', { tipo: 'venderConstruccion', casilla: 10 }, /parej/)
    const r = hacer(e0, 'a', { tipo: 'venderConstruccion', casilla: 13 })
    expect(pagos(r.ev)).toEqual([['banco', 'a', 50, 'ventaConstruccion']])
  })
  test('un hotel necesita cuatro casas libres para bajar; vender el grupo siempre se puede', () => {
    const e0 = partida(); darGrupo(e0, 'a', 'desierto', 5)
    for (const g of ['norte', 'selva', 'centro'] as const) darGrupo(e0, 'b', g, g === 'norte' ? 2 : 4)
    falla(e0, 'a', { tipo: 'venderConstruccion', casilla: 1 }, /casas/)
    const r = hacer(e0, 'a', { tipo: 'venderGrupo', grupo: 'desierto' })
    expect(jug(r.e, 'a').efectivo).toBe(1600 + 10 * 25)
    expect([r.e.titulos[1]!.nivel, r.e.titulos[3]!.nivel, r.e.hotelesBanco]).toEqual([0, 0, 10])
  })
})

describe('la última casa se subasta', () => {
  const escasa = () => {
    const e = partida(); darGrupo(e, 'a', 'desierto'); darGrupo(e, 'b', 'capital'); darGrupo(e, 'c', 'norte', 4)
    darGrupo(e, 'c', 'selva', 4); darGrupo(e, 'c', 'centro', 2); nivelar(e, 15, 3)
    expect(e.casasBanco).toBe(1)
    return e
  }
  test('si otro también puede ponerla, parte del precio de quien la pidió', () => {
    const { e } = hacer(escasa(), 'a', { tipo: 'construir', casilla: 1 })
    expect(cima(e)).toEqual({ tipo: 'subasta', objeto: { clase: 'casa', casilla: 1, solicitante: 'a' }, enPie: ['a', 'b', 'c'], lider: 'a', puja: 50 })
  })
  test('si nadie la disputa, la construye pagando lo normal', () => {
    let { e } = hacer(escasa(), 'a', { tipo: 'construir', casilla: 1 })
    e = hacer(e, 'c', { tipo: 'retirarse' }).e
    const r = hacer(e, 'b', { tipo: 'retirarse' })
    expect(pagos(r.ev)).toEqual([['a', 'banco', 50, 'construccion']])
    expect(r.e.titulos[1]!.nivel).toBe(1)
  })
  test('otro ganador elige dónde ponerla', () => {
    let { e } = hacer(escasa(), 'a', { tipo: 'construir', casilla: 1 })
    e = hacer(e, 'c', { tipo: 'retirarse' }).e
    e = hacer(e, 'b', { tipo: 'pujar', monto: 120 }).e
    e = hacer(e, 'a', { tipo: 'retirarse' }).e
    expect(cima(e)).toEqual({ tipo: 'colocar', jugador: 'b', clase: 'casa' })
    falla(e, 'b', { tipo: 'colocar', casilla: 6 }, /ahí/)
    falla(e, 'a', { tipo: 'colocar', casilla: 1 }, /toca/)
    e = hacer(e, 'b', { tipo: 'colocar', casilla: 35 }).e
    expect([e.titulos[35]!.nivel, e.casasBanco]).toEqual([1, 0])
    expect(e.fases).toEqual([{ tipo: 'tirar' }])
  })
  test('sin rivales posibles se construye directo', () => {
    const e = escasa(); efectivo(e, 'b', 50); efectivo(e, 'c', 50)
    expect(hacer(e, 'a', { tipo: 'construir', casilla: 1 }).e.titulos[1]!.nivel).toBe(1)
  })
})

describe('hipoteca', () => {
  test('da la mitad y se levanta con 10 % redondeado hacia arriba', () => {
    const e0 = partida(); dar(e0, 'a', 1)
    const r = hacer(e0, 'a', { tipo: 'hipotecar', casilla: 1 })
    expect(pagos(r.ev)).toEqual([['banco', 'a', 35, 'hipoteca']])
    falla(r.e, 'a', { tipo: 'hipotecar', casilla: 1 }, /hipotecad/)
    const s = hacer(r.e, 'a', { tipo: 'levantarHipoteca', casilla: 1 })
    expect(pagos(s.ev)).toEqual([['a', 'banco', 39, 'levantarHipoteca']])
    falla(s.e, 'a', { tipo: 'levantarHipoteca', casilla: 1 }, /hipotecad/)
  })
  test('no se hipoteca con construcciones en el grupo ni lo ajeno', () => {
    const e = partida(); darGrupo(e, 'a', 'desierto', 0); nivelar(e, 3, 1); dar(e, 'b', 5)
    falla(e, 'a', { tipo: 'hipotecar', casilla: 1 }, /construcciones/)
    falla(e, 'a', { tipo: 'hipotecar', casilla: 5 }, /tuya/)
  })
})

describe('tratos', () => {
  const base = () => { const e = partida(); dar(e, 'a', 1); dar(e, 'b', 6); return e }
  const oferta = { tipo: 'proponerTrato', para: 'b', doy: lote({ casillas: [1], dinero: 100 }), recibo: lote({ casillas: [6] }) } as const

  test('aceptar intercambia todo y devuelve el turno a donde estaba', () => {
    const { e } = hacer(base(), 'a', oferta)
    const r = hacer(e, 'b', { tipo: 'aceptarTrato', trato: 1 })
    expect([r.e.titulos[1]!.dueno, r.e.titulos[6]!.dueno, jug(r.e, 'b').efectivo]).toEqual(['b', 'a', 1700])
    expect(r.e.fases).toEqual([{ tipo: 'tirar' }])
  })
  test('puede proponer alguien sin el turno', () => {
    hacer(base(), 'b', { tipo: 'proponerTrato', para: 'a', doy: lote({ casillas: [6] }), recibo: lote({ dinero: 200 }) })
  })
  test('solo responde quien recibe y solo retira quien propuso', () => {
    const { e } = hacer(base(), 'a', oferta)
    falla(e, 'a', { tipo: 'aceptarTrato', trato: 1 }, /trato/)
    falla(e, 'c', { tipo: 'rechazarTrato', trato: 1 }, /trato/)
    falla(e, 'b', { tipo: 'retirarTrato', trato: 1 }, /trato/)
    expect(hacer(e, 'b', { tipo: 'rechazarTrato', trato: 1 }).e.fases).toEqual([{ tipo: 'tirar' }])
    expect(hacer(e, 'a', { tipo: 'retirarTrato', trato: 1 }).e.fases).toEqual([{ tipo: 'tirar' }])
  })
  test('la contraoferta invierte los papeles y anula la anterior', () => {
    let { e } = hacer(base(), 'a', oferta)
    e = hacer(e, 'b', { tipo: 'contraofertar', trato: 1, doy: lote({ casillas: [6] }), recibo: lote({ casillas: [1], dinero: 150 }) }).e
    expect(cima(e)).toMatchObject({ tipo: 'trato', id: 2, de: 'b', para: 'a' })
    falla(e, 'a', { tipo: 'aceptarTrato', trato: 1 }, /cambió/)
    expect(jug(hacer(e, 'a', { tipo: 'aceptarTrato', trato: 2 }).e, 'a').efectivo).toBe(1450)
  })
  test('rechaza ofertas imposibles', () => {
    const e = base()
    const con = (doy: Partial<Lote>, recibo: Partial<Lote>) => ({ tipo: 'proponerTrato', para: 'b', doy: lote(doy), recibo: lote(recibo) }) as const
    falla(e, 'a', con({ casillas: [6] }, { dinero: 5 }), /dueño/)
    falla(e, 'a', con({ casillas: [1, 1] }, { dinero: 5 }), /repetid/)
    falla(e, 'a', con({ dinero: 1601 }, { casillas: [6] }), /alcanza/)
    falla(e, 'a', con({ casillas: [1] }, { dinero: 1601 }), /alcanza/)
    falla(e, 'a', con({ salvoconductos: 1 }, { dinero: 5 }), /salvoconducto/)
    falla(e, 'a', con({}, { dinero: 5 }), /Ambos/)
    falla(e, 'a', con({ dinero: 10 }, { dinero: 5, casillas: [6] }), /dinero/)
    falla(e, 'a', { ...con({ casillas: [1] }, { dinero: 5 }), para: 'a' }, /contigo/)
  })
  test('no se negocia un predio con construcciones en su grupo', () => {
    const e = partida(); darGrupo(e, 'a', 'desierto'); nivelar(e, 1, 1)
    falla(e, 'a', { tipo: 'proponerTrato', para: 'b', doy: lote({ casillas: [3] }), recibo: lote({ dinero: 9 }) }, /construcciones/)
  })
  test('quien recibe una hipotecada paga el 10 % en el momento', () => {
    const e0 = base(); e0.titulos[1]!.hipotecada = true
    const { e } = hacer(e0, 'a', oferta)
    const r = hacer(e, 'b', { tipo: 'aceptarTrato', trato: 1 })
    expect(pagos(r.ev)).toEqual([['a', 'b', 100, 'trato'], ['b', 'banco', 4, 'interesHipoteca']])
    expect(r.e.titulos[1]!.hipotecada).toBe(true)
  })
  test('hay un tope de propuestas por turno', () => {
    let e = base()
    for (let i = 1; i <= 5; i++) {
      e = hacer(e, 'a', oferta).e
      e = hacer(e, 'b', { tipo: 'rechazarTrato', trato: i }).e
    }
    falla(e, 'a', oferta, /5/)
  })
  test('los salvoconductos también se negocian', () => {
    const e0 = base(); e0.mazos.feria = e0.mazos.feria.filter(x => x !== 'fe10'); jug(e0, 'a').salvoconductos = ['fe10']
    let { e } = hacer(e0, 'a', { tipo: 'proponerTrato', para: 'b', doy: lote({ salvoconductos: 1 }), recibo: lote({ dinero: 40 }) })
    e = hacer(e, 'b', { tipo: 'aceptarTrato', trato: 1 }).e
    expect([jug(e, 'a').salvoconductos, jug(e, 'b').salvoconductos]).toEqual([[], ['fe10']])
  })
})

/** «a» cae en Miraflores de «b» con poco dinero. */
const endeudado = (prep: (e: Estado) => void) => {
  const e = partida(); dar(e, 'b', 35); jug(e, 'a').casilla = 32; efectivo(e, 'a', 10); prep(e)
  return hacer(e, 'a', { tipo: 'tirar' }, dados(1, 2)).e
}

describe('deuda', () => {
  test('si no alcanza, debe reunir el dinero y luego pagar', () => {
    let e = endeudado(e => dar(e, 'a', 5))
    expect(cima(e)).toEqual({ tipo: 'deuda', deudor: 'a', partes: [{ a: 'b', monto: 40 }], motivo: 'alquiler' })
    falla(e, 'a', { tipo: 'pagarDeuda' }, /alcanza/)
    falla(e, 'a', { tipo: 'terminarTurno' }, /deuda/)
    falla(e, 'a', { tipo: 'declararBancarrota' }, /cubrir/)
    e = hacer(e, 'a', { tipo: 'hipotecar', casilla: 5 }).e
    const r = hacer(e, 'a', { tipo: 'pagarDeuda' })
    expect(pagos(r.ev)).toEqual([['a', 'b', 40, 'alquiler']])
    expect(r.e.fases).toEqual([{ tipo: 'administrar' }])
  })
  test('solo el deudor negocia, y sin malbaratar lo que debe', () => {
    const e = endeudado(e => dar(e, 'a', 5))
    falla(e, 'c', { tipo: 'proponerTrato', para: 'a', doy: lote({ dinero: 100 }), recibo: lote({ casillas: [5] }) }, /momento/)
    falla(e, 'a', { tipo: 'proponerTrato', para: 'c', doy: lote({ casillas: [5] }), recibo: lote({ dinero: 90 }) }, /deuda/)
    const { e: t } = hacer(e, 'a', { tipo: 'proponerTrato', para: 'c', doy: lote({ casillas: [5] }), recibo: lote({ dinero: 95 }) })
    expect(jug(hacer(t, 'c', { tipo: 'aceptarTrato', trato: 1 }).e, 'a').efectivo).toBe(105)
  })
  test('tras pagar la fianza debida, avanza lo que tiró', () => {
    const e0 = partida(); dar(e0, 'a', 5, 12); efectivo(e0, 'a', 10); Object.assign(jug(e0, 'a'), { casilla: 9, comisaria: 2 })
    let { e } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2))
    expect(jug(e, 'a').casilla).toBe(9)
    e = hacer(e, 'a', { tipo: 'hipotecar', casilla: 5 }).e
    e = hacer(e, 'a', { tipo: 'pagarDeuda' }).e
    expect(jug(e, 'a').casilla).toBe(12)
  })
  test('una tarjeta puede endeudar a varios a la vez y cada uno paga lo suyo', () => {
    const e0 = partida(); efectivo(e0, 'b', 0); efectivo(e0, 'c', 0); dar(e0, 'b', 5); dar(e0, 'c', 14)
    e0.mazos.feria = ['fe04', ...e0.mazos.feria.filter(x => x !== 'fe04')]; jug(e0, 'a').casilla = 35
    let { e } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2))
    for (const id of ['c', 'b']) {
      expect(cima(e)).toMatchObject({ tipo: 'deuda', deudor: id })
      e = hacer(e, id, { tipo: 'hipotecar', casilla: id === 'b' ? 5 : 14 }).e
      e = hacer(e, id, { tipo: 'pagarDeuda' }).e
    }
    expect(jug(e, 'a').efectivo).toBe(1860)
  })
})

describe('un trato no detiene el turno', () => {
  const oferta = { tipo: 'proponerTrato', para: 'c', doy: lote({ casillas: [1] }), recibo: lote({ dinero: 50 }) } as const
  /** Turno de «a»; «b» le propuso un trato a «c». */
  const mesa = () => { const e = partida(); dar(e, 'b', 1); return hacer(e, 'b', oferta).e }

  test('quien tiene el turno lanza y termina; el trato sigue y se puede aceptar', () => {
    const e = mesa()
    expect(esperandoA(e)).toEqual(['a', 'c'])
    expect(faseDe(e, 'a').tipo).toBe('tirar')
    expect(faseDe(e, 'c').tipo).toBe('trato')
    const tiro = hacer(e, 'a', { tipo: 'tirar' }, dados(1, 3)).e // Peaje: paga y sigue
    expect(cima(tiro)).toMatchObject({ tipo: 'trato', id: 1 })
    const cierra = hacer(tiro, 'c', { tipo: 'aceptarTrato', trato: 1 }).e
    expect(cierra.titulos[1]!.dueno).toBe('c')
    expect(cierra.fases).toEqual(tiro.fases.slice(0, -1))
  })
  test('quien participa también lanza primero, y contesta antes de terminar', () => {
    const e = mesa()
    falla(e, 'c', { tipo: 'tirar' }, /turno/)
    let sigue = hacer(e, 'a', { tipo: 'tirar' }, dados(1, 3)).e
    sigue = hacer(sigue, 'a', { tipo: 'terminarTurno' }).e
    // Le toca a quien lo propuso: lanza, o lo retira, sin esperar la respuesta
    expect(faseDe(sigue, 'b').tipo).toBe('tirar')
    expect(hacer(sigue, 'b', { tipo: 'retirarTrato', trato: 1 }).e.fases).toEqual([{ tipo: 'tirar' }])
    sigue.jugadores.find(j => j.id === 'b')!.casilla = 0
    sigue = hacer(sigue, 'b', { tipo: 'tirar' }, dados(1, 3)).e
    sigue = hacer(sigue, 'b', { tipo: 'terminarTurno' }).e
    // Le toca a quien debe contestar: primero los dados, después el trato
    expect(esperandoA(sigue)).toEqual(['c'])
    expect(faseDe(sigue, 'c').tipo).toBe('tirar')
    sigue = hacer(sigue, 'c', { tipo: 'tirar' }, dados(1, 3)).e
    expect(faseDe(sigue, 'c').tipo).toBe('trato')
    falla(sigue, 'c', { tipo: 'terminarTurno' }, /pendiente/)
    sigue = hacer(sigue, 'c', { tipo: 'aceptarTrato', trato: 1 }).e
    expect(sigue.titulos[1]!.dueno).toBe('c')
    expect(faseDe(sigue, 'c').tipo).toBe('administrar')
  })
  test('si lo jugado hace imposible cumplirlo, se anula', () => {
    const e = partida(); dar(e, 'b', 1)
    const { efectivo } = e.jugadores.find(j => j.id === 'a')!
    // «a» ofrece todo su dinero y luego paga el peaje
    const p = hacer(e, 'a', { tipo: 'proponerTrato', para: 'b', doy: lote({ dinero: efectivo }), recibo: lote({ casillas: [1] }) }).e
    const r = hacer(p, 'a', { tipo: 'tirar' }, dados(1, 3))
    expect(r.ev).toContainEqual(expect.objectContaining({ tipo: 'tratoCerrado', como: 'anulado' }))
    expect(r.e.fases).toEqual([{ tipo: 'administrar' }])
  })
  test('cada contraoferta recuerda las anteriores', () => {
    let e = hacer(mesa(), 'c', { tipo: 'contraofertar', trato: 1, doy: lote({ dinero: 30 }), recibo: lote({ casillas: [1] }) }).e
    e = hacer(e, 'b', { tipo: 'contraofertar', trato: 2, doy: lote({ casillas: [1] }), recibo: lote({ dinero: 40 }) }).e
    const r = hacer(e, 'c', { tipo: 'aceptarTrato', trato: 3 })
    const cierre = r.ev.find(x => x.tipo === 'tratoCerrado')!
    expect(cierre).toMatchObject({ como: 'aceptado', trato: { id: 3, previas: [{ id: 1, de: 'b' }, { id: 2, de: 'c' }] } })
  })
  test('una subasta lo deja en espera y después vuelve solo', () => {
    let { e } = hacer(hacer(mesa(), 'a', { tipo: 'tirar' }, dados(2, 4)).e, 'a', { tipo: 'rechazarCompra' })
    expect(cima(e).tipo).toBe('subasta')
    expect(e.tratosEnEspera).toMatchObject([{ id: 1 }])
    falla(e, 'c', { tipo: 'aceptarTrato', trato: 1 }, /Ningún trato/)
    for (const id of ['a', 'b', 'c']) e = hacer(e, id, { tipo: 'retirarse' }).e
    expect(e.tratosEnEspera).toBeUndefined()
    expect(cima(e)).toMatchObject({ tipo: 'trato', id: 1 })
    expect(hacer(e, 'c', { tipo: 'aceptarTrato', trato: 1 }).e.titulos[1]!.dueno).toBe('c')
  })
  test('si se retira a quien tiene el turno, la mesa no se traba', () => {
    const r = retirarJugador(mesa(), 'a')
    if (!r.ok) throw new Error(r.error)
    comprobarInvariantes(r.estado)
    expect(r.estado.jugadores[r.estado.turno]!.id).toBe('b')
  })
})

describe('lo que costó cada terreno', () => {
  const cerrar = (e: Estado, doy: Partial<Lote>, recibo: Partial<Lote>) => {
    const p = hacer(e, 'a', { tipo: 'proponerTrato', para: 'b', doy: lote(doy), recibo: lote(recibo) }).e
    return hacer(p, 'b', { tipo: 'aceptarTrato', trato: 1 }).e
  }
  const libre = () => { const e = partida(); e.fases = [{ tipo: 'administrar' }]; dar(e, 'b', 6, 8); return e }

  test('al comprar, su precio; en subasta, la puja', () => {
    expect(hacer(enCompra(), 'a', { tipo: 'comprar' }).e.titulos[3]!.costo).toBe(80)
    let e = hacer(enCompra(), 'a', { tipo: 'rechazarCompra' }).e
    e = hacer(e, 'c', { tipo: 'pujar', monto: 45 }).e
    e = hacer(e, 'a', { tipo: 'retirarse' }).e
    expect(hacer(e, 'b', { tipo: 'retirarse' }).e.titulos[3]!.costo).toBe(45)
  })
  test('una sola carta por dinero tiene precio; un cambio con más cosas, no', () => {
    expect(cerrar(libre(), { dinero: 130 }, { casillas: [6] }).titulos[6]!.costo).toBe(130)
    const dos = cerrar(libre(), { dinero: 130 }, { casillas: [6, 8] })
    expect([dos.titulos[6]!.costo, dos.titulos[8]!.costo]).toEqual([null, null])
    const e = libre(); dar(e, 'a', 1)
    const c = cerrar(e, { dinero: 50, casillas: [1] }, { casillas: [6] })
    expect([c.titulos[1]!.costo, c.titulos[6]!.costo]).toEqual([null, null])
  })
  test('un trato que pide una casilla sin título se rechaza sin romper nada', () => {
    const e = partida()
    const accion = { tipo: 'proponerTrato', para: 'b', doy: lote({ dinero: 10 }), recibo: lote({ casillas: [0] }) } as const
    expect(recibir(e, { partida: e.partida, id: 'mal', jugador: 'a', version: e.version, accion }, dados()).ok).toBe(false)
  })
})

describe('sin cambios mientras juega otro', () => {
  const mesa = () => { const e = mesaCon(); dar(e, 'b', 1); return e }
  test('solo propone quien tiene el turno; el otro sí puede contraofertar', () => {
    const e0 = mesa()
    falla(e0, 'b', { tipo: 'proponerTrato', para: 'c', doy: lote({ casillas: [1] }), recibo: lote({ dinero: 50 }) }, /cuando A permita/)
    expect(accionesPermitidas(e0, 'b').some(o => o.tipo === 'proponerTrato')).toBe(false)
    const { e } = hacer(e0, 'a', { tipo: 'proponerTrato', para: 'b', doy: lote({ dinero: 50 }), recibo: lote({ casillas: [1] }) })
    const f = cima(e) as { id: number }
    expect(cima(hacer(e, 'b', { tipo: 'contraofertar', trato: f.id, doy: lote({ casillas: [1] }), recibo: lote({ dinero: 90 }) }).e)).toMatchObject({ tipo: 'trato', de: 'b', para: 'a' })
  })
  test('activado, cualquiera propone como siempre', () => {
    const e = partida(3); dar(e, 'b', 1)
    expect(accionesPermitidas(e, 'b').some(o => o.tipo === 'proponerTrato')).toBe(true)
  })
  test('quien tiene el turno lo permite para todos, y solo dura ese turno', () => {
    const oferta = { tipo: 'proponerTrato', para: 'c', doy: lote({ casillas: [1] }), recibo: lote({ dinero: 50 }) } as const
    let e = mesa()
    falla(e, 'b', { tipo: 'permitirTratos' }, /turno/)
    const r = hacer(e, 'a', { tipo: 'permitirTratos' })
    expect(r.ev).toEqual([{ tipo: 'tratosPermitidos', jugador: 'a' }])
    falla(r.e, 'a', { tipo: 'permitirTratos' }, /ya están permitidos/)
    e = hacer(hacer(hacer(r.e, 'b', oferta).e, 'a', { tipo: 'tirar' }, dados(1, 3)).e, 'a', { tipo: 'terminarTurno' }).e
    expect(e.tratosPermitidos).toBeUndefined()
    // Lo que ya estaba sobre la mesa se puede cerrar; ofertas nuevas, no
    falla(e, 'c', { tipo: 'proponerTrato', para: 'a', doy: lote({ dinero: 5 }), recibo: lote({ casillas: [1] }) }, /permita/)
    expect(hacer(e, 'c', { tipo: 'aceptarTrato', trato: 1 }).e.titulos[1]!.dueno).toBe('c')
  })
  test('con los cambios siempre activados no hay nada que permitir', () => falla(partida(), 'a', { tipo: 'permitirTratos' }, /ya están permitidos/))
})

describe('varios tratos a la vez', () => {
  const mesa = () => {
    const e = partida(4); dar(e, 'b', 1); dar(e, 'c', 3)
    const uno = hacer(e, 'b', { tipo: 'proponerTrato', para: 'd', doy: lote({ casillas: [1] }), recibo: lote({ dinero: 50 }) }).e
    return hacer(uno, 'c', { tipo: 'proponerTrato', para: 'd', doy: lote({ casillas: [3] }), recibo: lote({ dinero: 60 }) }).e
  }
  test('nadie espera a que los demás terminen, y se contesta cualquiera', () => {
    const e = mesa()
    expect(esperandoA(e)).toEqual(['a', 'd'])
    expect(faseDe(e, 'd')).toMatchObject({ id: 1 })
    const dos = hacer(e, 'd', { tipo: 'aceptarTrato', trato: 2 }).e
    expect(dos.titulos[3]!.dueno).toBe('d')
    expect(cima(dos)).toMatchObject({ tipo: 'trato', id: 1 })
    comprobarInvariantes(dos)
    expect(hacer(dos, 'd', { tipo: 'aceptarTrato', trato: 1 }).e.fases).toEqual([{ tipo: 'tirar' }])
  })
  test('cada quien propone uno a la vez y no se cruzan dos ofertas', () => {
    const e = mesa()
    falla(e, 'b', { tipo: 'proponerTrato', para: 'a', doy: lote({ casillas: [1] }), recibo: lote({ dinero: 5 }) }, /Espera la respuesta/)
    falla(e, 'd', { tipo: 'proponerTrato', para: 'b', doy: lote({ dinero: 5 }), recibo: lote({ casillas: [1] }) }, /ya te propuso/)
    expect(accionesPermitidas(e, 'd').find(o => o.tipo === 'proponerTrato')).toEqual({ tipo: 'proponerTrato', con: ['a'] })
  })
  test('si al cerrar uno el otro ya no se puede cumplir, se anula', () => {
    const e = mesa()
    e.banco += jug(e, 'd').efectivo - 70; jug(e, 'd').efectivo = 70
    const r = hacer(e, 'd', { tipo: 'aceptarTrato', trato: 2 })
    expect(r.ev).toContainEqual(expect.objectContaining({ tipo: 'tratoCerrado', como: 'anulado', trato: expect.objectContaining({ id: 1 }) }))
    expect(r.e.fases).toEqual([{ tipo: 'tirar' }])
  })
})
