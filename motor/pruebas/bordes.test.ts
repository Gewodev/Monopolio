import { describe, expect, test } from 'vitest'
import {
  accionesPermitidas, activos, aplicar, bajada, casillas, comprobarInvariantes, costoLevantarDe, crearPartida, esperandoA, minimoPuja,
  retirarJugador, type Accion, type Azar, type Estado, type Opcion,
} from '../src/index.ts'
import { casa, cima, dados, dar, darGrupo, efectivo, falla, hacer, jug, nivelar, pagos, partida, semilla } from './ayuda.ts'

const retirar = (e: Estado, id: string) => {
  const r = retirarJugador(e, id)
  if (!r.ok) throw new Error(r.error)
  comprobarInvariantes(r.estado)
  return { e: r.estado, ev: r.eventos }
}

describe('retirar a alguien en medio de otra cosa', () => {
  test('lo suyo se remata después de la subasta en curso: nadie gasta dos veces el mismo dinero', () => {
    const e0 = partida(4)
    dar(e0, 'd', 35)
    efectivo(e0, 'b', 100)
    let { e } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2)) // Paracas
    e = hacer(e, 'a', { tipo: 'rechazarCompra' }).e
    e = hacer(e, 'b', { tipo: 'pujar', monto: 100 }).e
    e = retirar(e, 'd').e
    expect(cima(e)).toMatchObject({ tipo: 'subasta', objeto: { casilla: 3 }, lider: 'b', puja: 100 })
    for (const id of ['a', 'c']) e = hacer(e, id, { tipo: 'retirarse' }).e
    expect([jug(e, 'b').efectivo, e.titulos[3]!.dueno]).toEqual([0, 'b'])
    expect(cima(e)).toMatchObject({ tipo: 'subasta', objeto: { casilla: 35 } })
  })
  test('su deuda se cobra aunque esté debajo de un trato', () => {
    const e0 = partida(3)
    dar(e0, 'b', 35); dar(e0, 'a', 5)
    efectivo(e0, 'a', 10)
    jug(e0, 'a').casilla = 32
    let { e } = hacer(e0, 'a', { tipo: 'tirar' }, dados(1, 2))
    e = hacer(e, 'a', { tipo: 'proponerTrato', para: 'c', doy: { dinero: 0, casillas: [5], salvoconductos: 0 }, recibo: { dinero: 200, casillas: [], salvoconductos: 0 } }).e
    const r = retirar(e, 'a')
    expect(r.ev).toContainEqual({ tipo: 'eliminado', jugador: 'a', acreedor: 'b' })
    expect([r.e.titulos[5]!.dueno, jug(r.e, 'b').efectivo]).toEqual(['b', 1610])
  })
  test('si pidió la última casa, el remate se cierra sin ganador', () => {
    const e0 = partida(3)
    darGrupo(e0, 'a', 'desierto'); darGrupo(e0, 'b', 'norte')
    e0.fases = [{ tipo: 'administrar' }]
    // Las demás casas del banco están en otros barrios
    darGrupo(e0, 'c', 'capital', 4); darGrupo(e0, 'c', 'imperial', 4); darGrupo(e0, 'c', 'misti', 3)
    nivelar(e0, 24, 4); nivelar(e0, 25, 4)
    expect(e0.casasBanco).toBe(1)
    const { e } = hacer(e0, 'a', { tipo: 'construir', casilla: 1 })
    expect(cima(e).tipo).toBe('subasta')
    expect(retirar(e, 'a').ev).toContainEqual({ tipo: 'subastaCierra', objeto: { clase: 'casa', casilla: 1, solicitante: 'a' }, ganador: null, monto: 0 })
  })
})

describe('bajar hoteles sin casas en el banco', () => {
  test('el grupo baja parejo hasta donde alcanzan las casas y paga la mitad de lo vendido', () => {
    const e0 = partida(2)
    darGrupo(e0, 'a', 'selva', 5) // 10, 11 y 13
    e0.fases = [{ tipo: 'administrar' }]
    darGrupo(e0, 'b', 'capital', 4); darGrupo(e0, 'b', 'imperial', 4); darGrupo(e0, 'b', 'misti', 3)
    expect(e0.casasBanco).toBe(3)
    falla(e0, 'a', { tipo: 'venderConstruccion', casilla: 10 }, /cuatro casas/)
    expect(bajada(e0, 'selva')!.pago).toBe(12 * casa('selva') / 2)
    const { e, ev } = hacer(e0, 'a', { tipo: 'bajarGrupo', grupo: 'selva' })
    expect([10, 11, 13].map(c => e.titulos[c]!.nivel)).toEqual([1, 1, 1])
    expect([e.casasBanco, e.hotelesBanco]).toEqual([0, 10])
    expect(pagos(ev)).toEqual([['banco', 'a', 12 * casa('selva') / 2, 'ventaConstruccion']])
  })
  test('solo se ofrece cuando hace falta', () => {
    const e = partida(2)
    darGrupo(e, 'a', 'selva', 5)
    expect(accionesPermitidas(e, 'a').some(o => o.tipo === 'bajarGrupo')).toBe(false)
    falla(e, 'a', { tipo: 'bajarGrupo', grupo: 'selva' }, /casa por casa/)
  })
})

describe('recibir una propiedad hipotecada', () => {
  const recibida = () => {
    const e = partida(2)
    dar(e, 'b', 5); e.titulos[5]!.hipotecada = true
    e.fases = [{ tipo: 'administrar' }]
    const p = hacer(e, 'a', { tipo: 'proponerTrato', para: 'b', doy: { dinero: 50, casillas: [], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [5], salvoconductos: 0 } })
    const r = hacer(p.e, 'b', { tipo: 'aceptarTrato', trato: 1 })
    expect(pagos(r.ev)).toContainEqual(['a', 'banco', 10, 'interesHipoteca'])
    return r.e
  }
  test('levantarla en ese turno no cobra el 10 % otra vez', () => {
    const e0 = recibida()
    expect(costoLevantarDe(e0, 5)).toBe(95)
    const { e, ev } = hacer(e0, 'a', { tipo: 'levantarHipoteca', casilla: 5 })
    expect(pagos(ev)).toEqual([['a', 'banco', 95, 'levantarHipoteca']])
    expect(e.titulos[5]).toEqual({ dueno: 'a', hipotecada: false, nivel: 0, costo: 50 })
  })
  test('si la deja para otro turno, vuelve a pagar el 10 %', () => {
    const { e } = hacer(recibida(), 'a', { tipo: 'terminarTurno' })
    expect(costoLevantarDe(e, 5)).toBe(105)
  })
})

describe('casos mínimos de la especificación', () => {
  test('alquiler doble aunque otro terreno del grupo esté hipotecado', () => {
    const e = partida(2)
    darGrupo(e, 'b', 'desierto'); e.titulos[1]!.hipotecada = true
    expect(pagos(hacer(e, 'a', { tipo: 'tirar' }, dados(1, 2)).ev)).toEqual([['a', 'b', 10, 'alquiler']])
  })
  test('el terminal hipotecado cuenta para la tarifa de los otros, pero no cobra', () => {
    const e = partida(2)
    dar(e, 'b', 5, 14); e.titulos[14]!.hipotecada = true
    expect(pagos(hacer(e, 'a', { tipo: 'tirar' }, dados(2, 3)).ev)).toEqual([['a', 'b', 60, 'alquiler']])
  })
  test('una puja que llega tarde se rechaza con el nuevo mínimo', () => {
    let { e } = hacer(partida(3), 'a', { tipo: 'tirar' }, dados(1, 2))
    e = hacer(e, 'a', { tipo: 'rechazarCompra' }).e
    e = hacer(e, 'b', { tipo: 'pujar', monto: 50 }).e
    falla(e, 'c', { tipo: 'pujar', monto: 50 }, /mínima es S\/ 55/)
  })
})

/** Una acción cualquiera de las que ofrece el motor, con datos al azar en las que los piden. */
function concretar(e: Estado, o: Opcion, azar: Azar): Accion {
  const n = (max: number) => Math.floor(azar() * (max + 1))
  const lote = (id: string, pone: boolean) => ({
    dinero: pone ? n(Math.min(300, jug(e, id).efectivo)) : 0,
    casillas: casillas.filter(c => e.titulos[c.id]?.dueno === id && azar() < 0.2).map(c => c.id),
    salvoconductos: 0,
  })
  switch (o.tipo) {
    case 'pujar': return { tipo: 'pujar', monto: o.minimo + n(Math.min(200, o.maximo - o.minimo)) }
    case 'proponerTrato': {
      const para = o.con[n(o.con.length - 1)]!
      return { tipo: 'proponerTrato', para, doy: lote(esperandoA(e)[0]!, true), recibo: lote(para, false) }
    }
    case 'contraofertar': return { tipo: 'contraofertar', trato: o.trato, doy: lote(esperandoA(e)[0]!, true), recibo: lote(o.con, false) }
    default: return o
  }
}

test('jugadas al azar y retiros en cualquier momento nunca descuadran la partida', () => {
  const vistas = new Set<string>()
  for (let s = 1; s <= 150; s++) {
    const azar = semilla(s)
    const ids = [...'abcdefgh'].slice(0, 3 + (s % 6))
    // Poco dinero y vueltas bajas: así abundan las deudas, los remates y las quiebras.
    let e = crearPartida({ partida: 'P', jugadores: ids.map(id => ({ id, nombre: id, ficha: id })), config: { inicial: 100 + (s % 5) * 400, vuelta: s % 2 ? 20 : 200, pozoMirador: s % 3 === 0 } }, azar).estado
    for (let paso = 0; paso < 700 && cima(e).tipo !== 'fin'; paso++) {
      if (azar() < 0.004 && activos(e).length > 2) {
        const vivos = activos(e)
        const r = retirarJugador(e, vivos[Math.floor(azar() * vivos.length)]!.id)
        if (!r.ok) throw new Error(r.error)
        e = r.estado
      } else {
        const quien = esperandoA(e)
        const id = quien[Math.floor(azar() * quien.length)]!
        const ops = accionesPermitidas(e, id).filter(o => o.tipo !== 'terminarTurno' || azar() < 0.5)
        const o = ops[Math.floor(azar() * ops.length)]
        if (!o) continue
        const a = concretar(e, o, azar)
        const r = aplicar(e, id, a, azar)
        if (!r.ok) { if (a.tipo !== 'proponerTrato' && a.tipo !== 'contraofertar') throw new Error(`${a.tipo}: ${r.error}`); continue }
        vistas.add(a.tipo)
        e = r.estado
      }
      comprobarInvariantes(e)
      const f = cima(e)
      if (f.tipo === 'subasta' && f.lider !== null) expect(jug(e, f.lider).efectivo).toBeGreaterThanOrEqual(f.puja)
      if (f.tipo === 'subasta') expect(minimoPuja(f)).toBeGreaterThan(f.puja)
    }
  }
  for (const t of ['aceptarTrato', 'contraofertar', 'construir', 'venderGrupo', 'declararBancarrota', 'pagarDeuda', 'levantarHipoteca']) expect(vistas).toContain(t)
}, 60_000)
