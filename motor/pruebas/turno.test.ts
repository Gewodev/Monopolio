import { describe, expect, test } from 'vitest'
import { colaSorteo, comprobarInvariantes, crearPartida, esperandoA, type FaseSorteo, retirarJugador, sortearTurnos } from '../src/index.ts'
import { cima, dados, dar, darGrupo, efectivo, encima, falla, hacer, jug, nivelar, pagos, partida, semilla } from './ayuda.ts'

const gente = (n: number) => [...'abcdefghi'].slice(0, n).map(id => ({ id, nombre: id, ficha: `f${id}` }))

describe('crear la partida', () => {
  test('reparte el dinero inicial desde el banco y arranca en la Plaza', () => {
    const { estado } = sortearTurnos(crearPartida({ partida: 'X', jugadores: gente(4) }, semilla(1)).estado, semilla(1))
    expect(estado.jugadores.map(j => [j.efectivo, j.casilla])).toEqual(Array(4).fill([1600, 0]))
    expect(estado.banco).toBe(-6400)
    expect(estado.fases).toEqual([{ tipo: 'tirar' }])
    comprobarInvariantes(estado)
  })
  test('cada quien lanza por su orden y los empatados vuelven a lanzar', () => {
    let e = crearPartida({ partida: 'X', jugadores: gente(3) }, semilla(1)).estado
    comprobarInvariantes(e)
    const tira = (id: string, ...d: number[]) => { const r = hacer(e, id, { tipo: 'tirar' }, dados(...d)); e = r.e; return r.ev }
    const cola = () => colaSorteo(cima(e) as FaseSorteo).map(p => p.id + (p.suma ?? '') + (p.empatado ? '=' : '')).join(' ')
    expect(esperandoA(e)).toEqual(['a'])
    falla(e, 'b', { tipo: 'tirar' }, /turno/)
    falla(e, 'a', { tipo: 'terminarTurno' }, /tirar|pendiente/)
    expect(tira('a', 2, 3)).toEqual([{ tipo: 'dados', jugador: 'a', dados: [2, 3], doble: false, sorteo: true }])
    expect(cola()).toBe('a5 b c')
    tira('b', 6, 6)
    expect(cola()).toBe('b12 a5 c')
    expect(tira('c', 1, 4).at(-1)).toEqual({ tipo: 'empate', jugadores: ['a', 'c'] })
    expect(cola()).toBe('b12 a5= c5=')
    expect(esperandoA(e)).toEqual(['a'])
    tira('a', 1, 1)
    expect(cola()).toBe('b12 a2 c5=')
    const fin = tira('c', 5, 5)
    expect(e.jugadores.map(j => j.id)).toEqual(['b', 'c', 'a'])
    expect(fin[1]).toMatchObject({ tipo: 'orden', orden: ['b', 'c', 'a'], rondas: [{ length: 3 }, { length: 2 }] })
    expect(fin.at(-1)).toEqual({ tipo: 'turno', jugador: 'b' })
    expect(e.fases).toEqual([{ tipo: 'tirar' }])
  })
  test('resuelto un desempate, la cola vuelve a mostrar la primera tirada', () => {
    let e = crearPartida({ partida: 'X', jugadores: gente(4) }, semilla(1)).estado
    const tira = (id: string, ...d: number[]) => { e = hacer(e, id, { tipo: 'tirar' }, dados(...d)).e }
    tira('a', 5, 4); tira('b', 5, 4); tira('c', 1, 2); tira('d', 1, 2)
    tira('a', 1, 1); tira('b', 6, 6)
    expect(colaSorteo(cima(e) as FaseSorteo).map(p => p.id + p.suma + (p.empatado ? '=' : '')).join(' ')).toBe('b9 a9 c3= d3=')
  })
  test('quien se va durante el sorteo no lo detiene', () => {
    let e = crearPartida({ partida: 'X', jugadores: gente(3) }, semilla(1)).estado
    e = hacer(e, 'a', { tipo: 'tirar' }, dados(1, 2)).e
    const r = retirarJugador(e, 'b')
    if (!r.ok) throw new Error(r.error)
    comprobarInvariantes(r.estado)
    e = hacer(r.estado, 'c', { tipo: 'tirar' }, dados(6, 2)).e
    expect(e.jugadores.map(j => j.id)).toEqual(['c', 'a', 'b'])
    expect(jug(e, 'b')).toMatchObject({ activo: false, efectivo: 0 })
  })
  test.each([
    ['un solo jugador', { partida: 'X', jugadores: gente(1) }, /2 a 8/],
    ['nueve jugadores', { partida: 'X', jugadores: gente(9) }, /2 a 8/],
    ['ids repetidos', { partida: 'X', jugadores: [...gente(2), { id: 'a', nombre: 'z', ficha: 'z' }] }, /repetid/],
    ['fichas repetidas', { partida: 'X', jugadores: [...gente(2), { id: 'z', nombre: 'z', ficha: 'fa' }] }, /repetid/],
    ['un id reservado', { partida: 'X', jugadores: [...gente(2), { id: 'banco', nombre: 'z', ficha: 'z' }] }, /reservad/],
    ['dinero inicial negativo', { partida: 'X', jugadores: gente(2), config: { inicial: -5 } }, /inicial/],
    ['dinero inicial con decimales', { partida: 'X', jugadores: gente(2), config: { inicial: 10.5 } }, /inicial/],
  ])('rechaza %s', (_n, opciones, motivo) => {
    expect(() => crearPartida(opciones, semilla(1))).toThrow(motivo)
  })
})

describe('tirar y avanzar', () => {
  test('avanza la suma de los dados y ofrece la propiedad libre', () => {
    const { e, ev } = hacer(partida(), 'a', { tipo: 'tirar' }, dados(1, 2))
    expect(jug(e, 'a').casilla).toBe(3)
    expect(cima(e)).toEqual({ tipo: 'decidirCompra', casilla: 3 })
    expect(ev.map(x => x.tipo)).toEqual(['dados', 'mover'])
    expect(e.version).toBe(1)
  })
  test('solo tira quien tiene el turno', () => {
    falla(partida(), 'b', { tipo: 'tirar' }, /turno/)
    falla(partida(), 'zz', { tipo: 'tirar' }, /partida/)
  })
  test('pasar por la Plaza paga la vuelta', () => {
    const e0 = partida(); jug(e0, 'a').casilla = 34
    const { e, ev } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2))
    expect(jug(e, 'a').casilla).toBe(1)
    expect(pagos(ev)).toEqual([['banco', 'a', 200, 'vuelta']])
  })
  test('caer justo en la Plaza paga una sola vuelta', () => {
    const e0 = partida(); jug(e0, 'a').casilla = 33
    const { ev } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2))
    expect(pagos(ev)).toEqual([['banco', 'a', 200, 'vuelta']])
  })
  test('con dobles se vuelve a tirar; sin dobles se administra', () => {
    const e0 = partida(); dar(e0, 'a', 6, 8)
    expect(hacer(e0, 'a', { tipo: 'tirar' }, dados(3, 3)).e.fases).toEqual([{ tipo: 'tirar' }])
    expect(hacer(e0, 'a', { tipo: 'tirar' }, dados(2, 4)).e.fases).toEqual([{ tipo: 'administrar' }])
  })
  test('el tercer doble lleva a la Comisaría sin avanzar ni cobrar', () => {
    const e0 = partida(); jug(e0, 'a').casilla = 33; e0.dobles = 2
    const { e, ev } = hacer(e0, 'a', { tipo: 'tirar' }, dados(4, 4))
    expect(jug(e, 'a')).toMatchObject({ casilla: 9, comisaria: 0, efectivo: 1600 })
    expect(e.fases).toEqual([{ tipo: 'administrar' }])
    expect(ev.map(x => x.tipo)).toEqual(['dados', 'entraComisaria'])
  })
  test('terminar el turno pasa al siguiente y reinicia los dobles', () => {
    const e0 = partida(); e0.fases = [{ tipo: 'administrar' }]; e0.dobles = 1
    const { e } = hacer(e0, 'a', { tipo: 'terminarTurno' })
    expect([e.turno, e.dobles, e.numeroTurno]).toEqual([1, 0, 2])
    expect(e.fases).toEqual([{ tipo: 'tirar' }])
  })
  test('no se termina el turno sin tirar', () => {
    falla(partida(), 'a', { tipo: 'terminarTurno' }, /tirar/)
  })
  test('el turno salta a los eliminados', () => {
    const e0 = partida(); e0.fases = [{ tipo: 'administrar' }]
    efectivo(e0, 'b', 0); jug(e0, 'b').activo = false; e0.eliminados = ['b']
    expect(hacer(e0, 'a', { tipo: 'terminarTurno' }).e.turno).toBe(2)
  })
})

describe('comprar', () => {
  test('comprar paga el precio y entrega el título', () => {
    const { e } = hacer(partida(), 'a', { tipo: 'tirar' }, dados(1, 2))
    const r = hacer(e, 'a', { tipo: 'comprar' })
    expect(r.e.titulos[3]!.dueno).toBe('a')
    expect(pagos(r.ev)).toEqual([['a', 'banco', 80, 'compra']])
    expect(r.e.fases).toEqual([{ tipo: 'administrar' }])
  })
  test('sin efectivo no se compra', () => {
    const { e } = hacer(partida(), 'a', { tipo: 'tirar' }, dados(1, 2))
    efectivo(e, 'a', 79)
    falla(e, 'a', { tipo: 'comprar' }, /alcanza/)
  })
  test('otro jugador no puede comprar por ti', () => {
    const { e } = hacer(partida(), 'a', { tipo: 'tirar' }, dados(1, 2))
    falla(e, 'b', { tipo: 'comprar' }, /turno/)
  })
  test('sin subastas, la propiedad rechazada queda libre', () => {
    const { e } = hacer(partida(3, { subastas: false }), 'a', { tipo: 'tirar' }, dados(1, 2))
    const r = hacer(e, 'a', { tipo: 'rechazarCompra' })
    expect(r.e.titulos[3]!.dueno).toBeNull()
    expect(r.e.fases).toEqual([{ tipo: 'administrar' }])
  })
})

describe('alquiler', () => {
  const caer = (e: ReturnType<typeof partida>, d: [number, number]) => pagos(hacer(e, 'a', { tipo: 'tirar' }, dados(...d)).ev)

  test('se cobra solo, a la tarifa base', () => {
    const e = partida(); dar(e, 'b', 3)
    expect(caer(e, [1, 2])).toEqual([['a', 'b', 5, 'alquiler']])
  })
  test('grupo completo sin casas cobra el doble', () => {
    const e = partida(); darGrupo(e, 'b', 'desierto')
    expect(caer(e, [1, 2])).toEqual([['a', 'b', 10, 'alquiler']])
  })
  test('con casas cobra según el nivel, sin doblar', () => {
    const e = partida(); darGrupo(e, 'b', 'desierto', 3)
    expect(caer(e, [1, 2])).toEqual([['a', 'b', 180, 'alquiler']])
  })
  test('con hotel cobra el último valor', () => {
    const e = partida(); darGrupo(e, 'b', 'desierto', 5)
    expect(caer(e, [1, 2])).toEqual([['a', 'b', 320, 'alquiler']])
  })
  test('hipotecada o propia no cobra', () => {
    const e = partida(); dar(e, 'b', 3); e.titulos[3]!.hipotecada = true
    expect(caer(e, [1, 2])).toEqual([])
    const p = partida(); dar(p, 'a', 3)
    expect(caer(p, [1, 2])).toEqual([])
  })
  test('el dueño en la Comisaría también cobra', () => {
    const e = partida(); dar(e, 'b', 3); jug(e, 'b').comisaria = 1; jug(e, 'b').casilla = 9
    expect(caer(e, [1, 2])).toEqual([['a', 'b', 5, 'alquiler']])
  })
  test.each([[[5], 25], [[5, 14], 60], [[5, 14, 23], 120], [[5, 14, 23, 32], 220]])('terminales %j cobran %i', (suyos, monto) => {
    const e = partida(); dar(e, 'b', ...suyos)
    expect(caer(e, [1, 4])).toEqual([['a', 'b', monto, 'alquiler']])
  })
  test('servicios cobran la tirada por 4, o por 10 con los dos', () => {
    const e = partida(); jug(e, 'a').casilla = 5; dar(e, 'b', 12)
    expect(caer(e, [3, 4])).toEqual([['a', 'b', 28, 'alquiler']])
    dar(e, 'b', 31)
    expect(caer(e, [3, 4])).toEqual([['a', 'b', 70, 'alquiler']])
  })
})

describe('casillas especiales', () => {
  test('el peaje se paga al banco', () => {
    expect(pagos(hacer(partida(), 'a', { tipo: 'tirar' }, dados(1, 3)).ev)).toEqual([['a', 'banco', 80, 'pago']])
  })
  test('con pozo, los pagos se juntan y los gana quien cae en el Mirador', () => {
    const e0 = partida(3, { pozoMirador: true })
    const r = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 3))
    expect(r.e.pozo).toBe(80)
    jug(r.e, 'a').casilla = 15; r.e.fases = [{ tipo: 'tirar' }]
    const s = hacer(r.e, 'a', { tipo: 'tirar' }, dados(1, 2))
    expect(pagos(s.ev)).toEqual([['pozo', 'a', 80, 'pozo']])
    expect(s.e.pozo).toBe(0)
  })
  test('el Control Policial manda a la Comisaría y corta los dobles', () => {
    const e0 = partida(); jug(e0, 'a').casilla = 23
    const { e } = hacer(e0, 'a', { tipo: 'tirar' }, dados(2, 2))
    expect(jug(e, 'a')).toMatchObject({ casilla: 9, comisaria: 0 })
    expect(e.fases).toEqual([{ tipo: 'administrar' }])
  })
  test('pasar por la Comisaría es solo de visita', () => {
    const { e } = hacer(partida(), 'a', { tipo: 'tirar' }, dados(4, 5))
    expect(jug(e, 'a')).toMatchObject({ casilla: 9, comisaria: null })
  })
})

describe('Comisaría', () => {
  const preso = (intentos = 0) => { const e = partida(); Object.assign(jug(e, 'a'), { casilla: 9, comisaria: intentos }); return e }

  test('con dobles sale y avanza, pero no repite', () => {
    const e0 = preso(); dar(e0, 'a', 13)
    const { e } = hacer(e0, 'a', { tipo: 'tirar' }, dados(2, 2))
    expect(jug(e, 'a')).toMatchObject({ casilla: 13, comisaria: null })
    expect(e.fases).toEqual([{ tipo: 'administrar' }])
    expect(e.dobles).toBe(0)
  })
  test('sin dobles se queda y cuenta el intento', () => {
    const { e } = hacer(preso(), 'a', { tipo: 'tirar' }, dados(1, 2))
    expect(jug(e, 'a')).toMatchObject({ casilla: 9, comisaria: 1 })
    expect(e.fases).toEqual([{ tipo: 'administrar' }])
  })
  test('al tercer intento fallido paga y avanza', () => {
    const e0 = preso(2); dar(e0, 'a', 12)
    const { e, ev } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2))
    expect(jug(e, 'a')).toMatchObject({ casilla: 12, comisaria: null, efectivo: 1550 })
    expect(pagos(ev)).toEqual([['a', 'banco', 50, 'fianza']])
  })
  test('pagar la fianza deja tirar como siempre', () => {
    const { e } = hacer(preso(1), 'a', { tipo: 'pagarFianza' })
    expect(jug(e, 'a')).toMatchObject({ comisaria: null, efectivo: 1550 })
    expect(e.fases).toEqual([{ tipo: 'tirar' }])
  })
  test('el salvoconducto se usa y vuelve al fondo de su mazo', () => {
    const e0 = preso(); e0.mazos.feria = e0.mazos.feria.filter(x => x !== 'fe10'); jug(e0, 'a').salvoconductos = ['fe10']
    const { e } = hacer(e0, 'a', { tipo: 'usarSalvoconducto' })
    expect(jug(e, 'a')).toMatchObject({ comisaria: null, salvoconductos: [], efectivo: 1600 })
    expect(e.mazos.feria.at(-1)).toBe('fe10')
  })
  test('libre no se paga fianza ni se gasta el salvoconducto', () => {
    const e = partida(); e.mazos.feria = e.mazos.feria.filter(x => x !== 'fe10'); jug(e, 'a').salvoconductos = ['fe10']
    falla(e, 'a', { tipo: 'pagarFianza' }, /Comisaría/)
    falla(e, 'a', { tipo: 'usarSalvoconducto' }, /Comisaría/)
    falla(preso(), 'a', { tipo: 'usarSalvoconducto' }, /salvoconducto/)
  })
})

describe('tarjetas', () => {
  /** «a» cae en Chasqui (7) o Feria (2) y saca esa tarjeta. */
  const sacar = (id: string, prep: (e: ReturnType<typeof partida>) => void = () => {}) => {
    const e = partida(); const mazo = id.startsWith('ch') ? 'chasqui' : 'feria'
    encima(e, mazo, id); jug(e, 'a').casilla = mazo === 'chasqui' ? 4 : 35; prep(e)
    const r = hacer(e, 'a', { tipo: 'tirar' }, dados(1, 2))
    // La vuelta de pasar de 35 a 2 no interesa aquí.
    return { ...r, pagos: pagos(r.ev).filter((p, i) => !(mazo === 'feria' && i === 0 && p[3] === 'vuelta')) }
  }
  test('la tarjeta usada va al fondo del mazo', () => {
    expect(sacar('ch08').e.mazos.chasqui.at(-1)).toBe('ch08')
  })
  test('cobrar y pagar', () => {
    expect(sacar('ch08').pagos).toEqual([['banco', 'a', 150, 'tarjeta']])
    expect(sacar('ch09').pagos).toEqual([['a', 'banco', 20, 'tarjeta']])
  })
  test('ir a la Plaza cobra la vuelta', () => {
    const r = sacar('ch01')
    expect(jug(r.e, 'a').casilla).toBe(0)
    expect(r.pagos).toEqual([['banco', 'a', 200, 'vuelta']])
  })
  test('ir a una casilla sin pasar por la Plaza no cobra', () => {
    const r = sacar('ch02')
    expect(cima(r.e)).toEqual({ tipo: 'decidirCompra', casilla: 35 })
    expect(r.pagos).toEqual([])
  })
  test('retroceder resuelve la casilla nueva', () => {
    const r = sacar('ch05')
    expect(jug(r.e, 'a').casilla).toBe(4)
    expect(r.pagos).toEqual([['a', 'banco', 80, 'pago']])
  })
  test('al terminal más cercano se paga el doble', () => {
    const r = sacar('ch04', e => dar(e, 'b', 14))
    expect(jug(r.e, 'a').casilla).toBe(14)
    expect(r.pagos).toEqual([['a', 'b', 50, 'alquiler']])
  })
  test('ir a la Comisaría no cobra vuelta', () => {
    const r = sacar('ch06')
    expect(jug(r.e, 'a')).toMatchObject({ casilla: 9, comisaria: 0, efectivo: 1600 })
  })
  test('el salvoconducto se guarda y sale del mazo', () => {
    const r = sacar('ch07')
    expect(jug(r.e, 'a').salvoconductos).toEqual(['ch07'])
    expect(r.e.mazos.chasqui).not.toContain('ch07')
  })
  test('reparar cobra por casa y por hotel', () => {
    const r = sacar('ch10', e => { darGrupo(e, 'a', 'desierto', 4); nivelar(e, 3, 5) })
    expect(r.pagos).toEqual([['a', 'banco', 4 * 25 + 100, 'tarjeta']])
  })
  test('pagar a cada jugador y cobrar de cada jugador', () => {
    expect(sacar('ch11').pagos).toEqual([['a', 'b', 40, 'tarjeta'], ['a', 'c', 40, 'tarjeta']])
    expect(sacar('fe03').pagos).toEqual([['b', 'a', 15, 'tarjeta'], ['c', 'a', 15, 'tarjeta']])
  })
})
