import { describe, expect, test } from 'vitest'
import {
  acabarPartida, accionesPermitidas, accionPorDefecto, avisarTiempo, balance, comprobarInvariantes, criterioEntre, esperandoA, faltanPorJugar, patrimonio, propiedades, recibir, retirarJugador,
  type Estado, type Solicitud,
} from '../src/index.ts'
import { cima, dados, dar, darGrupo, efectivo, falla, hacer, jug, nivelar, pagos, partida, semilla } from './ayuda.ts'

const deudaCon = (acreedor: 'b' | 'banco', prep: (e: Estado) => void = () => {}) => {
  const e = partida(); efectivo(e, 'a', 10)
  jug(e, 'a').casilla = acreedor === 'b' ? 32 : 31
  if (acreedor === 'b') dar(e, 'b', 35)
  prep(e)
  return hacer(e, 'a', { tipo: 'tirar' }, dados(1, 2)).e
}

describe('bancarrota', () => {
  test('contra un jugador, él recibe todo y paga el 10 % de lo hipotecado', () => {
    const e0 = deudaCon('b', e => {
      dar(e, 'a', 1); e.titulos[1]!.hipotecada = true
      e.mazos.feria = e.mazos.feria.filter(x => x !== 'fe10'); jug(e, 'a').salvoconductos = ['fe10']
    })
    const { e, ev } = hacer(e0, 'a', { tipo: 'declararBancarrota' })
    expect(pagos(ev)).toEqual([['a', 'b', 10, 'bancarrota'], ['b', 'banco', 4, 'interesHipoteca']])
    expect(e.titulos[1]).toMatchObject({ dueno: 'b', hipotecada: true })
    expect(jug(e, 'b').salvoconductos).toEqual(['fe10'])
    expect(jug(e, 'a')).toMatchObject({ activo: false, efectivo: 0, salvoconductos: [] })
    expect([e.turno, e.fases]).toEqual([1, [{ tipo: 'tirar' }]])
  })
  test('contra el banco, sus propiedades se subastan sin hipoteca y luego sigue el turno', () => {
    // Arbitrios de S/ 150: con 10 en efectivo y Huacachina ya hipotecada no los cubre.
    const e0 = deudaCon('banco', e => { dar(e, 'a', 1, 3); e.titulos[1]!.hipotecada = true })
    let { e } = hacer(e0, 'a', { tipo: 'declararBancarrota' })
    expect(cima(e)).toMatchObject({ tipo: 'subasta', objeto: { casilla: 1 }, enPie: ['b', 'c'] })
    expect(e.titulos[1]).toMatchObject({ dueno: null, hipotecada: false })
    e = hacer(e, 'b', { tipo: 'pujar', monto: 20 }).e
    e = hacer(e, 'c', { tipo: 'retirarse' }).e
    expect(cima(e)).toMatchObject({ tipo: 'subasta', objeto: { casilla: 3 } })
    for (const id of ['b', 'c']) e = hacer(e, id, { tipo: 'retirarse' }).e
    expect([e.titulos[1]!.dueno, e.titulos[3]!.dueno, e.turno]).toEqual(['b', null, 1])
    expect(e.fases).toEqual([{ tipo: 'tirar' }])
  })
  test('las construcciones se venden a mitad y ese dinero va al acreedor', () => {
    const e0 = deudaCon('b', e => { darGrupo(e, 'a', 'desierto', 1); nivelar(e, 1, 1); darGrupo(e, 'b', 'capital', 5) })
    const { e } = hacer(e0, 'a', { tipo: 'declararBancarrota' })
    expect(jug(e, 'b').efectivo).toBe(1600 + 10 + 50)
    expect(e.titulos[1]).toMatchObject({ dueno: 'b', nivel: 0 })
  })
  test('con dos jugadores termina la partida', () => {
    const e0 = partida(2); dar(e0, 'b', 35); efectivo(e0, 'a', 10); jug(e0, 'a').casilla = 32
    let { e } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2))
    e = hacer(e, 'a', { tipo: 'declararBancarrota' }).e
    expect(e.fases).toEqual([{ tipo: 'fin', motivo: 'bancarrota', ganadores: ['b'], clasificacion: ['b', 'a'] }])
    falla(e, 'b', { tipo: 'tirar' }, /terminó/)
  })
  test('si le debía a varios, el efectivo se reparte', () => {
    const e0 = partida(); efectivo(e0, 'a', 25); jug(e0, 'a').casilla = 4
    e0.mazos.chasqui = ['ch11', ...e0.mazos.chasqui.filter(x => x !== 'ch11')]
    let { e } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2))
    e = hacer(e, 'a', { tipo: 'declararBancarrota' }).e
    expect([jug(e, 'b').efectivo, jug(e, 'c').efectivo]).toEqual([1613, 1612])
  })
})

describe('retirar a un jugador', () => {
  test('en su turno: subasta lo suyo y pasa el turno', () => {
    const e0 = partida(); dar(e0, 'a', 5)
    const r = retirarJugador(e0, 'a')
    if (!r.ok) throw new Error(r.error)
    comprobarInvariantes(r.estado)
    expect(cima(r.estado)).toMatchObject({ tipo: 'subasta', objeto: { casilla: 5 }, enPie: ['b', 'c'] })
    expect(r.estado.fases[0]).toEqual({ tipo: 'pasarTurno' })
  })
  test('si iba ganando una subasta, esta se reinicia sin él', () => {
    let { e } = hacer(partida(4), 'a', { tipo: 'tirar' }, dados(1, 2))
    e = hacer(e, 'a', { tipo: 'rechazarCompra' }).e
    e = hacer(e, 'b', { tipo: 'pujar', monto: 100 }).e
    const r = retirarJugador(e, 'b')
    if (!r.ok) throw new Error(r.error)
    comprobarInvariantes(r.estado)
    expect(cima(r.estado)).toMatchObject({ tipo: 'subasta', enPie: ['a', 'c', 'd'], lider: null, puja: 0 })
  })
  test('su trato pendiente se anula', () => {
    const e0 = partida(3); dar(e0, 'b', 5)
    const { e } = hacer(e0, 'b', { tipo: 'proponerTrato', para: 'a', doy: { dinero: 0, casillas: [5], salvoconductos: 0 }, recibo: { dinero: 9, casillas: [], salvoconductos: 0 } })
    const r = retirarJugador(e, 'b')
    if (!r.ok) throw new Error(r.error)
    comprobarInvariantes(r.estado)
    expect(r.estado.fases.map(f => f.tipo)).toEqual(['tirar', 'subasta'])
  })
})

describe('límite de tiempo', () => {
  test('se completa la ronda y gana el mayor patrimonio', () => {
    const e0 = partida(); dar(e0, 'b', 35); e0.fases = [{ tipo: 'administrar' }]; e0.turno = 1
    const r = avisarTiempo(e0)
    if (!r.ok) throw new Error(r.error)
    let { e } = hacer(r.estado, 'b', { tipo: 'terminarTurno' })
    expect(e.turno).toBe(2)
    e.fases = [{ tipo: 'administrar' }]
    e = hacer(e, 'c', { tipo: 'terminarTurno' }).e
    expect(cima(e)).toMatchObject({ tipo: 'fin', motivo: 'tiempo', ganadores: ['b'] })
  })
  test('dice a quiénes les falta jugar en la última ronda, y cuándo es la última jugada', () => {
    const e0 = partida(); e0.fases = [{ tipo: 'administrar' }]; e0.turno = 1
    expect(faltanPorJugar(e0)).toEqual([])
    const r = avisarTiempo(e0)
    if (!r.ok) throw new Error(r.error)
    expect(faltanPorJugar(r.estado)).toEqual(['b', 'c'])
    let { e } = hacer(r.estado, 'b', { tipo: 'terminarTurno' })
    expect(faltanPorJugar(e)).toEqual(['c'])
    e.fases = [{ tipo: 'administrar' }]
    e = hacer(e, 'c', { tipo: 'terminarTurno' }).e
    expect(faltanPorJugar(e)).toEqual([])
  })
  test('si el último de la ronda ya quebró, la última jugada es de quien va antes', () => {
    const e = partida(); e.tiempoAgotado = true; e.turno = 1; e.jugadores[2]!.activo = false
    expect(faltanPorJugar(e)).toEqual(['b'])
  })
  test('nunca hay empate: decide el dinero, luego los terrenos y al final quien jugaba más tarde', () => {
    const contar = (e: Estado) => { e.fases = [{ tipo: 'administrar' }]; const r = acabarPartida(e); if (!r.ok) throw new Error(r.error); return r.estado }
    const orden = (e: Estado) => { const f = cima(contar(e)); if (f.tipo !== 'fin') throw new Error(f.tipo); expect(f.ganadores).toEqual([f.clasificacion[0]]); return f.clasificacion }
    const e = partida()
    expect(orden(e)).toEqual(['c', 'b', 'a'])
    expect(criterioEntre(e, 'c', 'b')).toBe('turno')
    // Igual total, a con menos dinero y más terrenos
    dar(e, 'a', 35); jug(e, 'a').efectivo -= propiedades.find(p => p.id === 35)!.precio
    expect(orden(e)).toEqual(['c', 'b', 'a'])
    expect(criterioEntre(e, 'b', 'a')).toBe('dinero')
    // Igual total e igual dinero: a tiene dos terrenos que valen lo mismo que el único de b
    const [caro, x, y] = propiedades.flatMap(p => propiedades.flatMap(q => propiedades.filter(r => q.id < r.id && q.precio + r.precio === p.precio).map(r => [p.id, q.id, r.id] as const)))[0]!
    const f = partida(); dar(f, 'b', caro); dar(f, 'a', x); dar(f, 'a', y)
    expect(orden(f)).toEqual(['a', 'b', 'c'])
    expect(criterioEntre(f, 'a', 'b')).toBe('terrenos')
  })
  test('la mesa puede parar y contar en cualquier momento', () => {
    const e = partida(); dar(e, 'b', 35); e.fases = [{ tipo: 'administrar' }, { tipo: 'deuda', deudor: 'a', partes: [{ a: 'banco', monto: 9000 }], motivo: 'pago' }]
    const r = acabarPartida(e)
    if (!r.ok) throw new Error(r.error)
    expect(r.estado.fases).toMatchObject([{ tipo: 'fin', motivo: 'acuerdo', ganadores: ['b'] }])
    expect(acabarPartida(r.estado).ok).toBe(false)
  })
  test('el patrimonio cuenta efectivo, títulos y construcciones', () => {
    const e = partida(); darGrupo(e, 'a', 'desierto', 2); dar(e, 'a', 5); e.titulos[5]!.hipotecada = true
    expect(patrimonio(e, 'a')).toBe(1600 + 70 + 80 + 4 * 50 + 95)
    expect(balance(e, 'a')).toEqual({ dinero: 1600, terrenos: 70 + 80 + 95, obras: 200, cuantos: 3, casas: 4, hoteles: 0 })
  })
})

describe('solicitudes de los celulares', () => {
  const pedir = (e: Estado, x: Partial<Solicitud> = {}): Solicitud =>
    ({ partida: 'P1', id: 's1', jugador: 'a', version: e.version, accion: { tipo: 'tirar' }, ...x })

  test('un reenvío no se aplica dos veces', () => {
    const e = partida(); dar(e, 'a', 2 + 1)
    const r1 = recibir(e, pedir(e), dados(1, 2))
    if (!r1.ok) throw new Error(r1.error)
    const r2 = recibir(r1.estado, pedir(e), dados())
    expect(r2).toMatchObject({ ok: true, repetida: true, eventos: [] })
    expect(r2.ok && r2.estado).toBe(r1.estado)
  })
  test('un doble toque con otro id se rechaza aunque la acción siga siendo válida', () => {
    const e = partida(); dar(e, 'a', 6)
    const r1 = recibir(e, pedir(e), dados(3, 3)) // dobles: podría tirar otra vez
    if (!r1.ok) throw new Error(r1.error)
    expect(recibir(r1.estado, pedir(e, { id: 's2' }), dados(3, 3))).toMatchObject({ ok: false, error: expect.stringMatching(/cambió/) })
    expect(recibir(r1.estado, pedir(r1.estado, { id: 's3' }), dados(1, 1)).ok).toBe(true)
  })
  test('lo que hacen los demás no invalida mi acción', () => {
    let { e } = hacer(partida(), 'a', { tipo: 'tirar' }, dados(1, 2))
    e = hacer(e, 'a', { tipo: 'rechazarCompra' }).e
    const vista = e.version
    e = hacer(e, 'b', { tipo: 'pujar', monto: 20 }).e
    expect(recibir(e, pedir(e, { jugador: 'c', version: vista, accion: { tipo: 'pujar', monto: 50 } }), dados()).ok).toBe(true)
  })
  test('descarta otra partida y mensajes mal formados', () => {
    const e = partida()
    expect(recibir(e, pedir(e, { partida: 'P2' }), dados())).toMatchObject({ ok: false, error: expect.stringMatching(/otra partida/) })
    for (const malo of [null, 'x', {}, { ...pedir(e), accion: { tipo: 'pujar', monto: 1.5 } }, { ...pedir(e), accion: { tipo: 'hipotecar', casilla: '__proto__' } }, { ...pedir(e), extra: 1 }])
      expect(recibir(e, malo, dados())).toMatchObject({ ok: false })
  })
})

describe('acciones permitidas', () => {
  test('solo ofrece lo que toca', () => {
    const e = partida(3); dar(e, 'a', 5)
    expect(accionesPermitidas(e, 'a').map(x => x.tipo)).toEqual(['tirar', 'hipotecar', 'proponerTrato'])
    expect(accionesPermitidas(e, 'b').map(x => x.tipo)).toEqual(['proponerTrato'])
    expect(esperandoA(e)).toEqual(['a'])
  })
  test('en subasta da el mínimo y el máximo', () => {
    let { e } = hacer(partida(), 'a', { tipo: 'tirar' }, dados(1, 2))
    e = hacer(e, 'a', { tipo: 'rechazarCompra' }).e
    e = hacer(e, 'b', { tipo: 'pujar', monto: 100 }).e
    expect(accionesPermitidas(e, 'a')).toContainEqual({ tipo: 'pujar', minimo: 105, maximo: 1600 })
    expect(accionesPermitidas(e, 'b')).toEqual([])
    expect(esperandoA(e)).toEqual(['a', 'c'])
  })
})

describe('partidas al azar', () => {
  // Cada jugada sale de las acciones permitidas: si el motor ofrece algo que luego rechaza,
  // se descuadra una cuenta o nadie puede jugar, esto lo encuentra.
  test.each([1, 2, 3, 4, 5, 6, 7, 8])('semilla %i', n => {
    const azar = semilla(n * 101)
    const elegir = <T>(xs: readonly T[]): T => xs[Math.floor(azar() * xs.length)]!
    let e = partida(2 + (n % 7), { pozoMirador: n % 2 === 0, subastas: n % 5 !== 0, inicial: 400 + 200 * (n % 4) })
    for (let i = 0; i < 1500 && cima(e).tipo !== 'fin'; i++) {
      if (i === 900) { const r = avisarTiempo(e); if (r.ok) e = r.estado }
      const espera = esperandoA(e)
      expect(espera.length).toBeGreaterThan(0)
      const id = azar() < 0.9 ? elegir(espera) : elegir(e.jugadores.filter(j => j.activo)).id
      const ops = accionesPermitidas(e, id)
      if (azar() < 0.003) { const r = retirarJugador(e, id); if (r.ok) { comprobarInvariantes(r.estado); e = r.estado; continue } }
      const op = ops.length ? elegir(ops) : undefined
      let accion
      if (op?.tipo === 'pujar') accion = { tipo: 'pujar' as const, monto: op.minimo + 5 * Math.floor((azar() * Math.min(60, op.maximo - op.minimo)) / 5) }
      else if (op?.tipo === 'proponerTrato' || op?.tipo === 'contraofertar') {
        const otro = op.tipo === 'proponerTrato' ? elegir(op.con) : op.con
        const suyas = (q: string) => Object.keys(e.titulos).map(Number).filter(c => e.titulos[c]!.dueno === q)
        const doy = { dinero: 0, casillas: suyas(id).filter(() => azar() < 0.2), salvoconductos: 0 }
        const recibo = { dinero: Math.floor(azar() * 200), casillas: suyas(otro).filter(() => azar() < 0.2), salvoconductos: 0 }
        accion = op.tipo === 'proponerTrato' ? { tipo: op.tipo, para: otro, doy, recibo } : { tipo: op.tipo, trato: op.trato, doy, recibo }
        const r = recibir(e, { partida: 'P1', id: `x${i}`, jugador: id, version: e.version, accion }, azar)
        if (r.ok) { comprobarInvariantes(r.estado); e = r.estado }
        continue
      } else accion = op ?? accionPorDefecto(e, id)
      if (!accion) continue
      e = hacer(e, id, accion, azar).e
    }
  })
  test('la jugada por defecto siempre hace avanzar la partida', () => {
    const azar = semilla(5)
    let e = partida(4, { inicial: 300 })
    for (let i = 0; i < 4000 && cima(e).tipo !== 'fin'; i++) {
      const id = esperandoA(e)[0]!
      const accion = accionPorDefecto(e, id)
      if (!accion) throw new Error(`Nadie puede jugar en ${JSON.stringify(cima(e))}`)
      e = hacer(e, id, accion, azar).e
    }
    expect(e.numeroTurno).toBeGreaterThan(100)
  })
})
