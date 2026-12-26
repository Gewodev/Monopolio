import { comprobarInvariantes, mazos, type Config, type Estado, type Evento } from '@soles/motor'
import { describe, expect, it } from 'vitest'
import { crearMesaTablero, type MesaTableroRecuperable } from '../../src/tablero/anfitrion.ts'
import type { Animador, Perfil } from '../../src/comun/contrato.ts'
import { almacenFalso, type AlmacenFalso, type Enlace, relevoFalso, type RelevoFalso, relojFalso, type RelojFalso, semilla } from '../apoyo.ts'

const CLAVE_SALA = 'k'.repeat(32)
const ALFA: Perfil = { nombre: 'Ana', ficha: 'alpaca', color: 'carmin', acabado: 'oro' }
const BETA: Perfil = { nombre: 'Beto', ficha: 'caballo', color: 'anil', acabado: 'plata' }
const GAMA: Perfil = { nombre: 'Carla', ficha: 'sombrero', color: 'maiz', acabado: 'pintado' }
const DELTA: Perfil = { nombre: 'Dani', ficha: 'torito', color: 'hoja', acabado: 'pintado' }

interface Banco {
  mesa: MesaTableroRecuperable
  rel: RelevoFalso
  reloj: RelojFalso
  almacen: AlmacenFalso
  tab: Enlace
}

/** Un animador que espera a que la prueba lo suelte, para ver el estado mientras anima. */
function animadorControlado() {
  let retener = false
  const guardados: (() => void)[] = []
  const animador: Animador = {
    poner: () => undefined,
    animar: () => (retener ? new Promise<void>(ok => { guardados.push(ok) }) : Promise.resolve()),
  }
  return {
    animador,
    retener(si: boolean) { retener = si },
    soltar() { for (const ok of guardados.splice(0)) ok() },
  }
}

const esperar = (): Promise<void> => new Promise(r => setTimeout(r, 0))

function abrirMesa(opciones: { animador?: Animador; almacen?: AlmacenFalso; reloj?: RelojFalso; tiempoAnimacion?: number } = {}): Banco {
  const rel = relevoFalso()
  const reloj = opciones.reloj ?? relojFalso()
  const almacen = opciones.almacen ?? almacenFalso()
  const mesa = crearMesaTablero({
    abrir: rel.abrir,
    almacen,
    reloj,
    azar: semilla(42),
    url: 'ws://tablero.test/ws',
    puerto: 8080,
    animador: opciones.animador,
    tiempoAnimacion: opciones.tiempoAnimacion,
  })
  const tab = rel.ultimo()
  tab.entrega({ t: 'abierta', sala: 'ABCD', clave: CLAVE_SALA, ips: ['192.168.1.5', '10.0.0.2'] })
  return { mesa, rel, reloj, almacen, tab }
}

/** Mensajes que el tablero manda a un celular: los dirigidos a él y los de difusión. */
const paraCelular = (b: Banco, conn: string): Record<string, unknown>[] =>
  b.tab.enviados.filter(x => x.a === conn || x.a === '*').map(x => x.m as Record<string, unknown>)

const ultimoPara = (b: Banco, conn: string, t: string): Record<string, unknown> | undefined =>
  paraCelular(b, conn).filter(m => m.t === t).at(-1)

const llega = (b: Banco, conn: string): void => b.tab.entrega({ llega: conn })
const dice = (b: Banco, conn: string, m: unknown): void => b.tab.entrega({ de: conn, m })
function entra(b: Banco, conn: string, perfil: Perfil): void {
  llega(b, conn)
  dice(b, conn, { t: 'entrar', ...perfil })
}

/** Asiento de cada celular, según el «bienvenido» que recibió. */
function asientoDe(b: Banco, conn: string): string {
  const m = ultimoPara(b, conn, 'bienvenido')
  if (!m) throw new Error(`${conn} no tiene asiento`)
  return String(m.asiento)
}
const estadoDe = (b: Banco): Estado => {
  const e = b.mesa.estado.value
  if (!e) throw new Error('No hay partida')
  return e
}
/** Celular que tiene el turno. */
function turnoConn(b: Banco): string {
  const e = estadoDe(b)
  const id = e.jugadores[e.turno]!.id
  const conn = ['c1', 'c2', 'c3', 'c4'].find(c => ultimoPara(b, c, 'bienvenido')?.asiento === id)
  if (!conn) throw new Error('El turno es de alguien sin celular')
  return conn
}

/** Mesa con `n` celulares, la configuración dada y la partida empezada. */
async function partidaCon(n: number, opciones: { config?: Partial<Config>; animador?: Animador; tiempoAnimacion?: number; reloj?: RelojFalso } = {}): Promise<Banco> {
  const b = abrirMesa({ animador: opciones.animador, tiempoAnimacion: opciones.tiempoAnimacion, reloj: opciones.reloj })
  if (opciones.config) b.mesa.configurar(opciones.config)
  const perfiles = [ALFA, BETA, GAMA, DELTA]
  for (let i = 0; i < n; i++) entra(b, `c${i + 1}`, perfiles[i]!)
  expect(b.mesa.empezar()).toBeNull()
  await esperar()
  return b
}

const jugar = (b: Banco, conn: string, id: string, accion: { tipo: string; [k: string]: unknown }) => {
  const e = estadoDe(b)
  dice(b, conn, { t: 'jugada', s: { partida: e.partida, id, version: e.version, accion } })
}

describe('gesto de los dados', () => {
  it('llega al animador con quien lanzó, sin cambiar el resultado; fuera de rango se descarta', async () => {
    const vistos: unknown[] = []
    const animador: Animador = { poner: () => undefined, animar: async () => undefined, gesto: (j, g) => { vistos.push([j, g]) } }
    const con = await partidaCon(2, { animador }), sin = await partidaCon(2)
    const conn = turnoConn(con), quien = asientoDe(con, conn), e = estadoDe(con)
    const s = { partida: e.partida, id: 'g1', version: e.version, accion: { tipo: 'tirar' } }
    dice(con, conn, { t: 'jugada', s, gesto: { fuerza: 7, angulo: 0 } })
    expect(estadoDe(con).version).toBe(e.version)
    dice(con, conn, { t: 'jugada', s, gesto: { fuerza: 0.8, angulo: -12 } })
    expect(vistos).toEqual([[quien, { fuerza: 0.8, angulo: -12 }]])
    jugar(sin, turnoConn(sin), 'g1', { tipo: 'tirar' })
    expect(estadoDe(con).dados).toEqual(estadoDe(sin).dados)
  })
})

describe('sala', () => {
  it('abre la sala y arma un enlace por cada IP con el puerto', () => {
    const b = abrirMesa()
    expect(b.mesa.conexion.value).toBe('lista')
    expect(b.mesa.info.value.sala).toBe('ABCD')
    expect(b.mesa.enlaces.value).toEqual(['http://192.168.1.5:8080/jugar?s=ABCD', 'http://10.0.0.2:8080/jugar?s=ABCD'])
  })

  it('al entrar da asiento con clave de 32 caracteres y PIN de 4 dígitos', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    const m = ultimoPara(b, 'c1', 'bienvenido')!
    expect(String(m.clave)).toHaveLength(32)
    expect(String(m.pin)).toMatch(/^\d{4}$/)
    expect(b.mesa.pines.value[String(m.asiento)]).toBe(m.pin)
  })

  it('rechaza nombres de más de 14 letras y repetidos sin distinguir tildes ni mayúsculas', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    llega(b, 'c2')
    dice(b, 'c2', { t: 'entrar', ...BETA, nombre: 'ANÁ' })
    expect(ultimoPara(b, 'c2', 'noEntra')).toMatchObject({ campo: 'nombre' })
    llega(b, 'c3')
    dice(b, 'c3', { t: 'entrar', ...BETA, nombre: 'Abcdefghijklmnop' })
    expect(ultimoPara(b, 'c3', 'noEntra')).toMatchObject({ campo: 'nombre' })
  })

  it('no deja repetir ficha ni color', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    llega(b, 'c2')
    dice(b, 'c2', { t: 'entrar', ...BETA, ficha: 'alpaca' })
    expect(ultimoPara(b, 'c2', 'noEntra')).toMatchObject({ campo: 'ficha' })
    dice(b, 'c2', { t: 'entrar', ...BETA, color: 'carmin' })
    expect(ultimoPara(b, 'c2', 'noEntra')).toMatchObject({ campo: 'color' })
  })

  it('descarta mensajes que no encajan en el esquema, sin tocar la sala', () => {
    const b = abrirMesa()
    llega(b, 'c1')
    dice(b, 'c1', { t: 'entrar', nombre: 'Ana', ficha: 'alpaca', color: 'carmin', acabado: 'oro', extra: 1 })
    dice(b, 'c1', 'basura')
    dice(b, 'c1', { t: 'jugada' })
    expect(b.mesa.info.value.asientos).toHaveLength(0)
  })

  it('reconoce al celular por su conexión y su clave, nunca por lo que diga', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    const clave = String(ultimoPara(b, 'c1', 'bienvenido')!.clave)
    llega(b, 'c2')
    dice(b, 'c2', { t: 'hola', clave })
    expect(ultimoPara(b, 'c2', 'bienvenido')).toMatchObject({ asiento: asientoDe(b, 'c1') })
    llega(b, 'c3')
    dice(b, 'c3', { t: 'hola', clave: 'x'.repeat(32) })
    expect(ultimoPara(b, 'c3', 'bienvenido')).toBeUndefined()
  })

  it('no empieza con menos de dos jugadores', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    expect(b.mesa.empezar()).toMatch(/al menos 2/)
  })

  it('sacar de la sala avisa al celular y lo quita de la mesa', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    entra(b, 'c2', BETA)
    const asiento = asientoDe(b, 'c1')
    b.mesa.sacarDeSala(asiento)
    expect(b.mesa.info.value.asientos.map(a => a.id)).not.toContain(asiento)
    expect(ultimoPara(b, 'c1', 'fuera')).toBeDefined()
  })

  it('el asiento muestra su color, ficha y acabado y si está conectado', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    expect(b.mesa.info.value.asientos[0]).toMatchObject({ nombre: 'Ana', ficha: 'alpaca', color: 'carmin', acabado: 'oro', conectado: true })
    b.tab.entrega({ seva: 'c1' })
    expect(b.mesa.info.value.asientos[0]?.conectado).toBe(false)
  })
})

describe('partida', () => {
  it('empieza con orden de turno y un estado válido', async () => {
    const b = await partidaCon(3)
    expect(b.mesa.info.value.etapa).toBe('jugando')
    expect(estadoDe(b).jugadores).toHaveLength(3)
    expect(() => comprobarInvariantes(estadoDe(b))).not.toThrow()
  })

  it('acepta una jugada del que tiene el turno y la responde con su id', async () => {
    const b = await partidaCon(2)
    const conn = turnoConn(b)
    const v = estadoDe(b).version
    jugar(b, conn, 'j1', { tipo: 'tirar' })
    expect(ultimoPara(b, conn, 'respuesta')).toMatchObject({ id: 'j1', ok: true })
    expect(estadoDe(b).version).toBe(v + 1)
  })

  it('un reenvío con el mismo id se responde pero no se aplica dos veces', async () => {
    const b = await partidaCon(2)
    const conn = turnoConn(b)
    jugar(b, conn, 'doble', { tipo: 'tirar' })
    const trasPrimera = estadoDe(b).version
    jugar(b, conn, 'doble', { tipo: 'tirar' })
    expect(estadoDe(b).version).toBe(trasPrimera)
    expect(paraCelular(b, conn).filter(m => m.t === 'respuesta' && m.id === 'doble')).toHaveLength(2)
  })

  it('rechaza una jugada de quien no tiene el turno', async () => {
    const b = await partidaCon(2)
    const otra = turnoConn(b) === 'c1' ? 'c2' : 'c1'
    jugar(b, otra, 'x', { tipo: 'tirar' })
    expect(ultimoPara(b, otra, 'respuesta')).toMatchObject({ ok: false })
  })

  it('rechaza jugadas de otra partida', async () => {
    const b = await partidaCon(2)
    const conn = turnoConn(b)
    dice(b, conn, { t: 'jugada', s: { partida: 'otra', id: 'y', version: estadoDe(b).version, accion: { tipo: 'tirar' } } })
    expect(ultimoPara(b, conn, 'respuesta')).toMatchObject({ ok: false })
  })

  it('no deja cambiar la ficha durante la partida, pero sí el nombre y el color', async () => {
    const b = await partidaCon(2)
    dice(b, 'c1', { t: 'perfil', ficha: 'torito' })
    expect(ultimoPara(b, 'c1', 'noEntra')).toMatchObject({ campo: 'ficha' })
    dice(b, 'c1', { t: 'perfil', nombre: 'Ana M', color: 'hoja' })
    expect(estadoDe(b).jugadores.find(j => j.id === asientoDe(b, 'c1'))?.nombre).toBe('Ana M')
    expect(b.mesa.info.value.asientos.find(a => a.id === asientoDe(b, 'c1'))).toMatchObject({ nombre: 'Ana M', color: 'hoja' })
  })

  it('pausar bloquea las jugadas y reanudar las vuelve a aceptar', async () => {
    const b = await partidaCon(2)
    b.mesa.pausar(true)
    const conn = turnoConn(b)
    jugar(b, conn, 'p', { tipo: 'tirar' })
    expect(ultimoPara(b, conn, 'respuesta')).toMatchObject({ ok: false })
    b.mesa.pausar(false)
    jugar(b, conn, 'p2', { tipo: 'tirar' })
    expect(ultimoPara(b, conn, 'respuesta')).toMatchObject({ ok: true })
  })

  it('retirar a alguien lo deja fuera y las cuentas siguen cuadrando', async () => {
    const b = await partidaCon(3)
    const asiento = estadoDe(b).jugadores[0]!.id
    b.mesa.retirar(asiento)
    expect(estadoDe(b).jugadores.find(j => j.id === asiento)?.activo).toBe(false)
    expect(() => comprobarInvariantes(estadoDe(b))).not.toThrow()
  })

  it('jugarPor juega la opción prudente de quien tiene el turno', async () => {
    const b = await partidaCon(2)
    const e0 = estadoDe(b)
    b.mesa.jugarPor(e0.jugadores[e0.turno]!.id)
    expect(estadoDe(b).version).toBe(e0.version + 1)
  })

  it('otraPartida vuelve a la sala con la misma gente', async () => {
    const b = await partidaCon(2)
    b.mesa.otraPartida()
    expect(b.mesa.mostrado.value).toBeNull()
    expect(b.mesa.info.value.etapa).toBe('sala')
    expect(b.mesa.info.value.asientos).toHaveLength(2)
  })
})

describe('animaciones', () => {
  it('los celulares siguen en cuanto la escena avisa que se vio el resultado, sin esperar el resto', async () => {
    let llego: (() => void) | undefined
    let acabar: () => void = () => undefined
    let retener = false
    const animador: Animador = {
      poner: () => undefined,
      animar: (_e, _d, _a, alLlegar) => (retener ? new Promise<void>(ok => { llego = alLlegar; acabar = ok }) : Promise.resolve()),
    }
    const b = await partidaCon(2, { animador })
    retener = true
    const conn = turnoConn(b)
    const estados = (): number => paraCelular(b, conn).filter(m => m.t === 'estado').length
    const antes = estados()
    jugar(b, conn, 'x1', { tipo: 'tirar' })
    await esperar()
    expect(estados()).toBe(antes)
    llego!()
    llego!()
    expect(estados()).toBe(antes + 1)
    expect(b.mesa.animando.value).toBe(true)
    acabar()
    await esperar()
    expect(estados()).toBe(antes + 1)
    expect(b.mesa.animando.value).toBe(false)
  })

  it('la carta sale en el celular de quien la saca cuando sale del mazo, antes de que llegue el estado', async () => {
    const carta = mazos.feria[0]!.id
    let sacar: ((mazo: 'feria', tarjeta: string) => void) | undefined
    let acabar: () => void = () => undefined
    let retener = false
    const animador: Animador = {
      poner: () => undefined,
      animar: (_e, _d, _a, _llegar, alSacar) => (retener ? new Promise<void>(ok => { acabar = ok; sacar = (m, t) => alSacar?.(conId, m, t) }) : Promise.resolve()),
    }
    const b = await partidaCon(2, { animador })
    retener = true
    const conn = turnoConn(b), otra = ['c1', 'c2'].find(c => c !== conn)!
    const conId = b.mesa.estado.value!.jugadores[b.mesa.estado.value!.turno]!.id
    const de = (c: string, t: string) => paraCelular(b, c).filter(m => m.t === t).length
    const antes = de(conn, 'estado')
    jugar(b, conn, 'x1', { tipo: 'tirar' })
    await esperar()
    sacar!('feria', carta)
    expect(ultimoPara(b, conn, 'carta')).toEqual({ t: 'carta', mazo: 'feria', tarjeta: carta })
    expect(de(otra, 'carta')).toBe(0)
    expect(de(conn, 'estado')).toBe(antes)
    acabar()
    await esperar()
    expect(de(conn, 'estado')).toBe(antes + 1)
  })

  it('manda «animando» al instante y el estado cuando el animador termina', async () => {
    const ctl = animadorControlado()
    const b = await partidaCon(2, { animador: ctl.animador })
    const conn = turnoConn(b)
    ctl.retener(true)
    jugar(b, conn, 'd', { tipo: 'tirar' })
    expect(ultimoPara(b, conn, 'animando')).toBeDefined()
    expect(b.mesa.animando.value).toBe(true)
    const estadosAntes = paraCelular(b, conn).filter(m => m.t === 'estado').length
    ctl.retener(false)
    ctl.soltar()
    await esperar()
    expect(b.mesa.animando.value).toBe(false)
    expect(paraCelular(b, conn).filter(m => m.t === 'estado').length).toBeGreaterThan(estadosAntes)
  })

  it('al acabar, los celulares saben que se acabó pero no quién ganó hasta que la pantalla grande lo muestra', async () => {
    const ctl = animadorControlado()
    const b = await partidaCon(2, { animador: ctl.animador })
    const conn = turnoConn(b)
    ctl.retener(true)
    jugar(b, conn, 'd', { tipo: 'tirar' })
    b.mesa.acabar()
    // Los dados siguen en el aire: todavía no se adelanta ni que se acabó
    await esperar()
    expect(paraCelular(b, conn).some(m => m.t === 'animando' && m.fin)).toBe(false)
    ctl.soltar()
    await esperar()
    expect(ultimoPara(b, conn, 'animando')).toMatchObject({ fin: true })
    const visto = () => (ultimoPara(b, conn, 'estado') as unknown as { vista: Estado }).vista.fases.at(-1)?.tipo
    expect(visto()).not.toBe('fin')
    ctl.soltar()
    await esperar()
    expect(visto()).toBe('fin')
    expect(b.mesa.info.value.etapa).toBe('fin')
  })

  it('no se bloquea si la animación nunca termina: avanza al tope', async () => {
    const ctl = animadorControlado()
    const b = await partidaCon(2, { animador: ctl.animador, tiempoAnimacion: 9000 })
    const conn = turnoConn(b)
    ctl.retener(true)
    jugar(b, conn, 'd', { tipo: 'tirar' })
    await esperar()
    expect(b.mesa.animando.value).toBe(true)
    b.reloj.avanzar(9000)
    await esperar()
    expect(b.mesa.animando.value).toBe(false)
  })

  it('un animador que falla no detiene el juego', async () => {
    const animador: Animador = { poner: () => { throw new Error('sin gráficos') }, animar: () => Promise.reject(new Error('fallo')) }
    const b = await partidaCon(2, { animador })
    const conn = turnoConn(b)
    const v = estadoDe(b).version
    jugar(b, conn, 'f', { tipo: 'tirar' })
    await esperar()
    expect(estadoDe(b).version).toBe(v + 1)
    expect(b.mesa.animando.value).toBe(false)
  })

  it('las animaciones van en fila: la segunda no arranca hasta que termina la primera', async () => {
    const orden: string[] = []
    let soltar: () => void = () => undefined
    let n = 0
    const animador: Animador = {
      poner: () => undefined,
      animar: (ev: Evento[]) => {
        const id = ++n
        orden.push(`empieza ${id} ${ev[0]?.tipo}`)
        return id === 1
          ? new Promise<void>(ok => { soltar = ok }).then(() => { orden.push('termina 1') })
          : Promise.resolve().then(() => { orden.push(`termina ${id}`) })
      },
    }
    const b = abrirMesa({ animador })
    entra(b, 'c1', ALFA)
    entra(b, 'c2', BETA)
    b.mesa.empezar()
    await esperar()
    jugar(b, turnoConn(b), 'fila', { tipo: 'tirar' })
    await esperar()
    expect(orden).toEqual(['empieza 1 orden'])
    soltar()
    await esperar()
    await esperar()
    expect(orden.indexOf('termina 1')).toBeGreaterThan(-1)
    expect(orden.indexOf('termina 1')).toBeLessThan(orden.indexOf('empieza 2 dados'))
  })

  it('lo que se muestra avanza jugada por jugada, aunque la fila de animaciones no se vacíe', async () => {
    const pendientes: (() => void)[] = []
    const animador: Animador = { poner: () => undefined, animar: () => new Promise<void>(ok => { pendientes.push(ok) }) }
    const b = abrirMesa({ animador })
    entra(b, 'c1', ALFA)
    entra(b, 'c2', BETA)
    b.mesa.empezar()
    await esperar()
    const inicial = estadoDe(b)
    jugar(b, turnoConn(b), 'visto', { tipo: 'tirar' })
    await esperar()
    expect(estadoDe(b).version).toBe(inicial.version + 1)
    pendientes.shift()!()
    await esperar()
    expect(b.mesa.animando.value).toBe(true)
    expect(b.mesa.mostrado.value?.version).toBe(inicial.version)
    pendientes.shift()!()
    await esperar()
    expect(b.mesa.mostrado.value?.version).toBe(inicial.version + 1)
  })
})

describe('reloj', () => {
  it('vence la decisión y juega por defecto (tirar) cuando el tiempo se acaba', async () => {
    const b = await partidaCon(2, { config: { segundosPorDecision: 10 } })
    const conn = turnoConn(b)
    expect(conn).toBeDefined()
    const v = estadoDe(b).version
    b.reloj.avanzar(10_000)
    expect(estadoDe(b).version).toBe(v + 1)
    expect(estadoDe(b).dados).not.toBeNull()
  })

  it('la decisión no vence mientras la partida está en pausa', async () => {
    const b = await partidaCon(2, { config: { segundosPorDecision: 10 } })
    const v = estadoDe(b).version
    b.mesa.pausar(true)
    b.reloj.avanzar(60_000)
    expect(estadoDe(b).version).toBe(v)
  })

  it('no corre con la persona esperada ausente, y sí cuando vuelve', async () => {
    const b = await partidaCon(2, { config: { segundosPorDecision: 10 } })
    const conn = turnoConn(b)
    const v = estadoDe(b).version
    b.tab.entrega({ seva: conn })
    b.reloj.avanzar(60_000)
    expect(estadoDe(b).version).toBe(v)
    llega(b, conn)
    dice(b, conn, { t: 'hola', clave: String(ultimoPara(b, conn, 'bienvenido')?.clave ?? '') })
    b.reloj.avanzar(10_000)
    expect(estadoDe(b).version).toBe(v + 1)
  })

  it('el límite de partida al vencer cierra la última ronda', async () => {
    const b = await partidaCon(2, { config: { limiteMinutos: 5 } })
    b.reloj.avanzar(5 * 60_000)
    expect(estadoDe(b).tiempoAgotado).toBe(true)
  })

  it('el límite de partida cuenta las animaciones, pero avisa cuando terminan', async () => {
    const ctl = animadorControlado()
    const b = await partidaCon(2, { config: { limiteMinutos: 5 }, animador: ctl.animador })
    ctl.retener(true)
    jugar(b, turnoConn(b), 'z', { tipo: 'tirar' })
    b.reloj.avanzar(10 * 60_000)
    expect(estadoDe(b).tiempoAgotado).toBe(false)
    ctl.retener(false)
    ctl.soltar()
    await esperar()
    b.reloj.avanzar(1_000)
    expect(estadoDe(b).tiempoAgotado).toBe(true)
  })
})

describe('guardado', () => {
  it('guarda tras cada acción y ofrece retomar desde otra carga', async () => {
    const b = await partidaCon(2)
    expect(b.almacen.valor).not.toBeNull()
    const otra = crearMesaTablero({ abrir: relevoFalso().abrir, almacen: b.almacen, reloj: relojFalso(), azar: semilla(1), url: 'ws://x/ws' })
    expect(otra.guardada.value).toMatchObject({ jugadores: 2, etapa: 'jugando' })
    otra.retomarGuardada()
    expect(otra.estado.value?.partida).toBe(estadoDe(b).partida)
    expect(otra.info.value.asientos).toHaveLength(2)
  })

  it('descarta un guardado dañado sin romper nada', () => {
    const almacen = almacenFalso('{no es json')
    const mesa = crearMesaTablero({ abrir: relevoFalso().abrir, almacen, reloj: relojFalso(), url: 'ws://x/ws' })
    expect(mesa.guardada.value).toBeNull()
    expect(almacen.valor).toBeNull()
  })

  it('descarta un guardado de otra versión', () => {
    const almacen = almacenFalso(JSON.stringify({ v: 0, sala: null, plazas: [] }))
    const mesa = crearMesaTablero({ abrir: relevoFalso().abrir, almacen, reloj: relojFalso(), url: 'ws://x/ws' })
    expect(mesa.guardada.value).toBeNull()
  })

  it('descarta un guardado con cuentas que no cuadran', async () => {
    const b = await partidaCon(2)
    const guardado = JSON.parse(String(b.almacen.valor)) as { partida: { banco: number } }
    guardado.partida.banco += 1
    const almacen = almacenFalso(JSON.stringify(guardado))
    const mesa = crearMesaTablero({ abrir: relevoFalso().abrir, almacen, reloj: relojFalso(), url: 'ws://x/ws' })
    expect(mesa.guardada.value).toBeNull()
  })

  it('descartar la partida guardada la borra', async () => {
    const b = await partidaCon(2)
    const otra = crearMesaTablero({ abrir: relevoFalso().abrir, almacen: b.almacen, reloj: relojFalso(), url: 'ws://x/ws' })
    otra.descartarGuardada()
    expect(otra.guardada.value).toBeNull()
    expect(b.almacen.valor).toBeNull()
  })
})

describe('volver a entrar desde otro aparato', () => {
  it('con el PIN se vuelve desde otro aparato, y la clave del anterior deja de valer', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    const asiento = asientoDe(b, 'c1')
    const pin = String(ultimoPara(b, 'c1', 'bienvenido')!.pin)
    const clave = String(ultimoPara(b, 'c1', 'bienvenido')!.clave)
    b.tab.entrega({ seva: 'c1' })
    llega(b, 'c2')
    dice(b, 'c2', { t: 'retomar', asiento, pin })
    expect(ultimoPara(b, 'c2', 'bienvenido')).toMatchObject({ asiento })
    llega(b, 'c3')
    dice(b, 'c3', { t: 'hola', clave })
    expect(ultimoPara(b, 'c3', 'sinAsiento')).toBeDefined()
  })

  it('el código de otro no saca a quien está jugando, ni deja probar PIN mientras tanto', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    const asiento = asientoDe(b, 'c1')
    const pin = String(ultimoPara(b, 'c1', 'bienvenido')!.pin)
    llega(b, 'c2')
    for (const x of [pin, '0000']) {
      dice(b, 'c2', { t: 'retomar', asiento, pin: x })
      expect(String(ultimoPara(b, 'c2', 'noEntra')!.motivo)).toMatch(/otro celular/)
    }
    expect(ultimoPara(b, 'c1', 'fuera')).toBeUndefined()
  })

  it('liberar un asiento saca al celular que lo usa y le cambia el código', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    const asiento = asientoDe(b, 'c1')
    const { clave } = ultimoPara(b, 'c1', 'bienvenido')!
    b.mesa.liberar(asiento)
    expect(ultimoPara(b, 'c1', 'fuera')).toBeDefined()
    dice(b, 'c1', { t: 'hola', clave: String(clave) })
    expect(ultimoPara(b, 'c1', 'sinAsiento')).toBeDefined()
    llega(b, 'c2')
    dice(b, 'c2', { t: 'retomar', asiento, pin: b.mesa.pines.value[asiento]! })
    expect(ultimoPara(b, 'c2', 'bienvenido')).toMatchObject({ asiento })
  })

  it('tras cinco PIN incorrectos bloquea un rato', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    const asiento = asientoDe(b, 'c1')
    b.tab.entrega({ seva: 'c1' })
    llega(b, 'c2')
    for (let i = 0; i < 5; i++) dice(b, 'c2', { t: 'retomar', asiento, pin: '0000' })
    dice(b, 'c2', { t: 'retomar', asiento, pin: '0000' })
    expect(ultimoPara(b, 'c2', 'noEntra')).toMatchObject({ campo: 'pin' })
    expect(String(ultimoPara(b, 'c2', 'noEntra')?.motivo)).toMatch(/Demasiados/)
  })
})

describe('lo que ven los celulares mientras el tablero anima', () => {
  async function conDadosEnElAire() {
    const ctl = animadorControlado()
    const b = await partidaCon(3, { animador: ctl.animador })
    const conn = turnoConn(b)
    const otro = ['c1', 'c2', 'c3'].find(c => c !== conn)!
    const antes = estadoDe(b).version
    ctl.retener(true)
    jugar(b, conn, 'd', { tipo: 'tirar' })
    await esperar()
    return { ctl, b, conn, otro, antes }
  }
  const version = (m: Record<string, unknown> | undefined) => (m?.vista as { version: number } | undefined)?.version

  it('quien vuelve a entrar no se entera del resultado antes de tiempo', async () => {
    const { ctl, b, conn, otro, antes } = await conDadosEnElAire()
    const clave = String(ultimoPara(b, otro, 'bienvenido')!.clave)
    b.tab.entrega({ seva: otro })
    llega(b, 'c9')
    dice(b, 'c9', { t: 'hola', clave })
    expect(version(ultimoPara(b, 'c9', 'estado'))).toBe(antes)
    expect(paraCelular(b, 'c9').at(-1)).toMatchObject({ t: 'animando' })
    // Y a los demás no les llega un estado repetido, solo quién está
    expect(paraCelular(b, conn).filter(m => m.t === 'estado')).toHaveLength(1)
    ctl.soltar()
    await esperar()
    expect(version(ultimoPara(b, 'c9', 'estado'))).toBe(antes + 1)
  })

  it('una jugada hecha durante la animación llega después, con los eventos de las dos', async () => {
    const { ctl, b, conn, antes } = await conDadosEnElAire()
    b.mesa.retirar(asientoDe(b, ['c1', 'c2', 'c3'].find(c => c !== conn)!))
    expect(version(ultimoPara(b, conn, 'estado'))).toBe(antes)
    ctl.retener(false)
    ctl.soltar()
    await esperar()
    const vistos = paraCelular(b, conn).filter(m => m.t === 'estado').slice(-2)
    expect(vistos.map(version)).toEqual([antes + 1, antes + 2])
    expect(vistos.map(m => (m.eventos as Evento[]).some(e => e.tipo === 'dados' || e.tipo === 'eliminado'))).toEqual([true, true])
  })
})

describe('asientos y reconexión', () => {
  it('a quien sacaron mientras dormía se le dice que su clave ya no vale', () => {
    const b = abrirMesa()
    entra(b, 'c1', ALFA)
    const { clave, asiento } = ultimoPara(b, 'c1', 'bienvenido')!
    b.tab.entrega({ seva: 'c1' })
    b.mesa.sacarDeSala(String(asiento))
    llega(b, 'c2')
    dice(b, 'c2', { t: 'hola', clave: String(clave) })
    expect(ultimoPara(b, 'c2', 'sinAsiento')).toBeDefined()
  })

  it('si los celulares vuelven antes de que se retome la partida guardada, recuperan su asiento al continuar', async () => {
    const b = await partidaCon(2)
    const clave = String(ultimoPara(b, 'c1', 'bienvenido')!.clave)
    const { cuando: _, ...vieja } = JSON.parse(String(b.almacen.valor)) as Record<string, unknown> // de otro día: se pregunta
    const c = abrirMesa({ almacen: almacenFalso(JSON.stringify(vieja)) })
    llega(c, 'x1')
    dice(c, 'x1', { t: 'hola', clave })
    expect(ultimoPara(c, 'x1', 'sinAsiento')).toBeUndefined()
    dice(c, 'x1', { t: 'entrar', ...GAMA })
    expect(ultimoPara(c, 'x1', 'noEntra')).toBeDefined()
    c.mesa.retomarGuardada()
    expect(ultimoPara(c, 'x1', 'bienvenido')).toMatchObject({ asiento: asientoDe(b, 'c1') })
    expect(ultimoPara(c, 'x1', 'estado')).toBeDefined()
  })

  it('si el tablero se acaba de recargar y vuelve un celular de la mesa, la partida sigue sola', async () => {
    const b = await partidaCon(2)
    const clave = String(ultimoPara(b, 'c1', 'bienvenido')!.clave)
    const c = abrirMesa({ almacen: b.almacen })
    llega(c, 'x0')
    dice(c, 'x0', { t: 'hola', clave: 'z'.repeat(32) }) // la clave de otra mesa no decide nada
    expect(c.mesa.guardada.value).not.toBeNull()
    llega(c, 'x1')
    dice(c, 'x1', { t: 'hola', clave })
    expect(c.mesa.guardada.value).toBeNull()
    expect(ultimoPara(c, 'x1', 'bienvenido')).toMatchObject({ asiento: asientoDe(b, 'c1') })
    expect(estadoDe(c).partida).toBe(estadoDe(b).partida)
    expect(ultimoPara(c, 'x0', 'sinAsiento')).toBeDefined()
  })

  it('a quien juega sin que su saludo haya llegado le pide identificarse en vez de rechazarlo', async () => {
    const b = await partidaCon(2)
    const conn = turnoConn(b)
    const clave = String(ultimoPara(b, conn, 'bienvenido')!.clave)
    const c = abrirMesa({ almacen: b.almacen })
    llega(c, 'x1')
    c.mesa.retomarGuardada()
    jugar(c, 'x1', 'z', { tipo: 'tirar' })
    expect(ultimoPara(c, 'x1', 'respuesta')).toBeUndefined()
    expect(ultimoPara(c, 'x1', 'sala')).toMatchObject({ info: { etapa: 'jugando' } })
    dice(c, 'x1', { t: 'hola', clave })
    jugar(c, 'x1', 'z', { tipo: 'tirar' })
    expect(ultimoPara(c, 'x1', 'respuesta')).toMatchObject({ id: 'z', ok: true })
  })

  it('una partida guardada antes de que existiera el reloj de remate se puede retomar', async () => {
    const b = await partidaCon(2)
    const viejo = JSON.parse(String(b.almacen.valor)) as { config: Record<string, unknown>; partida: { config: Record<string, unknown> } }
    delete viejo.config.segundosSubasta
    delete viejo.partida.config.segundosSubasta
    const c = abrirMesa({ almacen: almacenFalso(JSON.stringify(viejo)) })
    expect(c.mesa.guardada.value).not.toBeNull()
    c.mesa.retomarGuardada()
    expect(estadoDe(c).config.segundosSubasta).toBe(20)
  })

  it('la pausa llega a los celulares sin tocar su jugada', async () => {
    const b = await partidaCon(2)
    b.mesa.pausar(true)
    expect(ultimoPara(b, 'c1', 'mesa')).toMatchObject({ info: { pausada: true, etapa: 'jugando' } })
  })
})

describe('reloj del remate', () => {
  /** Mesa de tres con un remate recién abierto. */
  async function enRemate(config: Partial<Config> = {}): Promise<{ b: Banco; conn: string; otros: string[] }> {
    const b = await partidaCon(3, { config })
    for (let i = 0; i < 40; i++) {
      const e = estadoDe(b)
      const f = e.fases.at(-1)!
      const conn = turnoConn(b)
      if (f.tipo === 'subasta') return { b, conn, otros: ['c1', 'c2', 'c3'].filter(c => c !== conn) }
      jugar(b, conn, `r${i}`, { tipo: f.tipo === 'decidirCompra' ? 'rechazarCompra' : f.tipo === 'tirar' ? 'tirar' : 'terminarTurno' })
      await esperar()
    }
    throw new Error('Nadie cayó en una propiedad')
  }

  it('al vencer, gana quien iba primero sin esperar a los demás', async () => {
    const { b, conn } = await enRemate()
    const f = estadoDe(b).fases.at(-1)!
    if (f.tipo !== 'subasta' || f.objeto.clase !== 'propiedad') throw new Error('No hay remate')
    jugar(b, conn, 'p', { tipo: 'pujar', monto: 10 })
    await esperar()
    b.reloj.avanzar(20_500)
    expect(estadoDe(b).titulos[f.objeto.casilla]!.dueno).toBe(asientoDe(b, conn))
  })

  it('cada puja deja al menos 10 segundos', async () => {
    const { b, conn, otros } = await enRemate()
    b.reloj.avanzar(18_000)
    jugar(b, conn, 'p1', { tipo: 'pujar', monto: 10 })
    await esperar()
    b.reloj.avanzar(9_000)
    expect(estadoDe(b).fases.at(-1)!.tipo).toBe('subasta')
    jugar(b, otros[0]!, 'p2', { tipo: 'pujar', monto: 15 })
    await esperar()
    b.reloj.avanzar(10_500)
    expect(estadoDe(b).fases.at(-1)!.tipo).not.toBe('subasta')
  })

  it('un ausente no detiene el remate', async () => {
    const { b, otros } = await enRemate()
    b.tab.entrega({ seva: otros[0] })
    b.reloj.avanzar(20_500)
    expect(estadoDe(b).fases.at(-1)!.tipo).not.toBe('subasta')
  })

  it('sin reloj, el remate espera a todos', async () => {
    const { b } = await enRemate({ segundosSubasta: null })
    b.reloj.avanzar(300_000)
    expect(estadoDe(b).fases.at(-1)!.tipo).toBe('subasta')
  })
})

describe('tablero en internet', () => {
  const conNavegador = (visible: { al: () => void }, prueba: () => void): void => {
    const g = globalThis as unknown as Record<string, unknown>
    g.location = { protocol: 'http:', host: 'juego.ejemplo.dev', hostname: 'juego.ejemplo.dev', port: '' }
    g.document = { visibilityState: 'visible', addEventListener: (_: string, f: () => void) => { visible.al = f }, removeEventListener: () => undefined }
    try { prueba() } finally { delete g.location; delete g.document }
  }

  it('el QR lleva siempre a https con el dominio', () => {
    conNavegador({ al: () => undefined }, () => {
      const rel = relevoFalso()
      const mesa = crearMesaTablero({ abrir: rel.abrir, almacen: almacenFalso(), reloj: relojFalso(), url: 'ws://tablero.test/ws' })
      rel.ultimo().entrega({ t: 'abierta', sala: 'ABCD', clave: CLAVE_SALA, ips: [] })
      expect(mesa.enlaces.value).toEqual(['https://juego.ejemplo.dev/jugar?s=ABCD'])
      mesa.cerrar()
    })
  })

  it('al volver a la pantalla reconecta al instante con la misma sala', () => {
    const visible = { al: (): void => undefined }
    conNavegador(visible, () => {
      const rel = relevoFalso()
      const mesa = crearMesaTablero({ abrir: rel.abrir, almacen: almacenFalso(), reloj: relojFalso(), url: 'ws://tablero.test/ws' })
      rel.ultimo().entrega({ t: 'abierta', sala: 'ABCD', clave: CLAVE_SALA, ips: [] })
      rel.ultimo().caer()
      expect(rel.enlaces).toHaveLength(1)
      visible.al()
      expect(rel.enlaces).toHaveLength(2)
      rel.ultimo().eventos.abierto()
      expect(rel.ultimo().enviados.at(-1)).toMatchObject({ t: 'abrir', sala: 'ABCD', clave: CLAVE_SALA })
      mesa.cerrar()
    })
  })
})

describe('un trato mientras otro juega', () => {
  const oferta = (para: string) => ({ tipo: 'proponerTrato', para, doy: { dinero: 10, casillas: [], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [1], salvoconductos: 0 } })
  /** Tres jugadores; quien recibe tiene la casilla 1. Devuelve [turno, propone, recibe] como conexiones. */
  async function mesaDeTres(animador?: Animador): Promise<{ b: Banco; turno: string; propone: string; recibe: string }> {
    const b = await partidaCon(3, { animador, config: { tratosEnTurnoAjeno: true } })
    const turno = turnoConn(b)
    const [propone, recibe] = ['c1', 'c2', 'c3'].filter(c => c !== turno) as [string, string]
    estadoDe(b).titulos[1]!.dueno = asientoDe(b, recibe)
    return { b, turno, propone, recibe }
  }

  it('no se puede proponer con los dados en el aire; quien lanza no se entera', async () => {
    const ctl = animadorControlado()
    const { b, turno, propone, recibe } = await mesaDeTres(ctl.animador)
    ctl.retener(true)
    jugar(b, turno, 't1', { tipo: 'tirar' })
    jugar(b, propone, 't2', oferta(asientoDe(b, recibe)))
    expect(ultimoPara(b, propone, 'respuesta')).toMatchObject({ id: 't2', ok: false })
    ctl.retener(false)
    ctl.soltar()
    await esperar()
    expect(estadoDe(b).fases.some(f => f.tipo === 'trato')).toBe(false)
  })

  it('quien tiene el turno lanza aunque el trato siga pendiente y su destinatario se haya ido', async () => {
    const { b, turno, propone, recibe } = await mesaDeTres()
    jugar(b, propone, 't1', oferta(asientoDe(b, recibe)))
    await esperar()
    b.tab.entrega({ seva: recibe })
    expect(b.mesa.ausentes.value).toEqual([])
    jugar(b, turno, 't2', { tipo: 'tirar' })
    expect(ultimoPara(b, turno, 'respuesta')).toMatchObject({ id: 't2', ok: true })
  })

  it('un trato aceptado mientras juega otro no interrumpe el tablero y se cuenta al terminar el turno', async () => {
    const animados: string[] = []
    const { b, turno, propone, recibe } = await mesaDeTres({ poner: () => undefined, animar: async ev => { animados.push(...ev.map(x => x.tipo)) } })
    jugar(b, propone, 't1', oferta(asientoDe(b, recibe)))
    await esperar()
    animados.length = 0
    const trato = (estadoDe(b).fases.at(-1) as { id: number }).id
    jugar(b, recibe, 't2', { tipo: 'aceptarTrato', trato })
    await esperar()
    expect(estadoDe(b).titulos[1]!.dueno).toBe(asientoDe(b, propone))
    expect(ultimoPara(b, turno, 'estado')).toMatchObject({ eventos: expect.arrayContaining([expect.objectContaining({ tipo: 'tratoCerrado' })]) })
    expect(animados).toEqual([])
    expect(b.mesa.porContar.value).toEqual([])
    estadoDe(b).fases = [{ tipo: 'administrar' }]
    jugar(b, turno, 't3', { tipo: 'terminarTurno' })
    await esperar()
    expect(b.mesa.porContar.value).toMatchObject([{ id: trato, de: asientoDe(b, propone) }])
    // Mientras se cuenta: nadie ve el turno nuevo, el reloj no corre y los dados esperan
    const sigue = b.mesa.estado.value!.jugadores[b.mesa.estado.value!.turno]!.id
    expect(b.mesa.turno.value).not.toBe(sigue)
    expect(ultimoPara(b, turno, 'animando')).toMatchObject({ alto: true })
    expect(animados).not.toContain('turno')
    const siguiente = ['c1', 'c2', 'c3'].find(c => asientoDe(b, c) === sigue)!
    jugar(b, siguiente, 't4', { tipo: 'tirar' })
    expect(ultimoPara(b, siguiente, 'respuesta')).toMatchObject({ id: 't4', ok: false })
    b.mesa.contado(trato)
    await esperar()
    expect(b.mesa.porContar.value).toEqual([])
    expect(animados).toContain('turno')
    expect(b.mesa.turno.value).toBe(sigue)
    jugar(b, siguiente, 't5', { tipo: 'tirar' })
    expect(ultimoPara(b, siguiente, 'respuesta')).toMatchObject({ id: 't5', ok: true })
  })

  it('de inicio solo se propone en el propio turno; una partida guardada antes de la opción sigue como empezó', async () => {
    const { b } = await mesaDeTres()
    const vieja = JSON.parse(String(b.almacen.valor)) as { config: Record<string, unknown>; partida: { config: Record<string, unknown> } }
    delete vieja.config.tratosEnTurnoAjeno
    delete vieja.partida.config.tratosEnTurnoAjeno
    const c = abrirMesa({ almacen: almacenFalso(JSON.stringify(vieja)) })
    c.mesa.retomarGuardada()
    expect(estadoDe(c).config.tratosEnTurnoAjeno).toBe(true)
    const nueva = await partidaCon(3)
    expect(estadoDe(nueva).config.tratosEnTurnoAjeno).toBe(false)
    const [otro, para] = ['c1', 'c2', 'c3'].filter(x => x !== turnoConn(nueva)) as [string, string]
    estadoDe(nueva).titulos[1]!.dueno = asientoDe(nueva, para)
    jugar(nueva, otro, 'n1', oferta(asientoDe(nueva, para)))
    expect(ultimoPara(nueva, otro, 'respuesta')).toMatchObject({ id: 'n1', ok: false, error: expect.stringContaining('se propone en tu turno') })
    // En su turno se ve en la mesa y se cierra ahí mismo: nada queda para «¡Alto!», y los dados siguen libres
    const animados: string[] = []
    nueva.mesa.usarAnimador({ poner: () => undefined, animar: async ev => { animados.push(...ev.map(x => x.tipo)) } })
    jugar(nueva, turnoConn(nueva), 'n2', oferta(asientoDe(nueva, para)))
    await esperar()
    expect(ultimoPara(nueva, turnoConn(nueva), 'estado')).toMatchObject({ opciones: expect.arrayContaining([expect.objectContaining({ tipo: 'tirar' })]) })
    jugar(nueva, para, 'n3', { tipo: 'aceptarTrato', trato: (estadoDe(nueva).fases.at(-1) as { id: number }).id })
    await esperar()
    expect(animados).toContain('tratoCerrado')
    estadoDe(nueva).fases = [{ tipo: 'administrar' }]
    jugar(nueva, turnoConn(nueva), 'n4', { tipo: 'terminarTurno' })
    await esperar()
    expect(nueva.mesa.porContar.value).toEqual([])
  })

  it('si la pantalla no termina de contar, el turno siguiente empieza solo', async () => {
    const { b, turno, propone, recibe } = await mesaDeTres()
    jugar(b, propone, 't1', oferta(asientoDe(b, recibe)))
    await esperar()
    jugar(b, recibe, 't2', { tipo: 'aceptarTrato', trato: (estadoDe(b).fases.at(-1) as { id: number }).id })
    await esperar()
    estadoDe(b).fases = [{ tipo: 'administrar' }]
    jugar(b, turno, 't3', { tipo: 'terminarTurno' })
    await esperar()
    expect(b.mesa.porContar.value).toHaveLength(1)
    b.reloj.avanzar(15_500)
    await esperar()
    expect(b.mesa.porContar.value).toEqual([])
    expect(b.mesa.turno.value).toBe(estadoDe(b).jugadores[estadoDe(b).turno]!.id)
    expect(b.mesa.animando.value).toBe(false)
  })

  it('un trato rechazado no se cuenta', async () => {
    const { b, turno, propone, recibe } = await mesaDeTres()
    jugar(b, propone, 't1', oferta(asientoDe(b, recibe)))
    await esperar()
    jugar(b, recibe, 't2', { tipo: 'rechazarTrato', trato: (estadoDe(b).fases.at(-1) as { id: number }).id })
    estadoDe(b).fases = [{ tipo: 'administrar' }]
    jugar(b, turno, 't3', { tipo: 'terminarTurno' })
    await esperar()
    expect(b.mesa.porContar.value).toEqual([])
  })

  it('un trato aparte sin respuesta se da por rechazado', async () => {
    const { b, propone, recibe } = await mesaDeTres()
    jugar(b, propone, 't1', oferta(asientoDe(b, recibe)))
    await esperar()
    b.reloj.avanzar(50_000)
    expect(estadoDe(b).fases.at(-1)!.tipo).toBe('trato')
    b.reloj.avanzar(15_000)
    expect(estadoDe(b).fases).toEqual([{ tipo: 'tirar' }])
  })

  it('con permiso de quien juega, varios negocian a la vez y lo cerrado se ve al momento', async () => {
    const animados: string[] = []
    const b = await partidaCon(4, { animador: { poner() {}, async animar(evs) { animados.push(...evs.map(e => e.tipo)) } } })
    const turno = turnoConn(b), [x, y, z] = ['c1', 'c2', 'c3', 'c4'].filter(c => c !== turno) as [string, string, string]
    estadoDe(b).titulos[1]!.dueno = asientoDe(b, z)
    jugar(b, x, 't0', oferta(asientoDe(b, z)))
    expect(estadoDe(b).fases).toHaveLength(1)
    jugar(b, turno, 'p1', { tipo: 'permitirTratos' })
    jugar(b, x, 't1', oferta(asientoDe(b, z)))
    jugar(b, y, 't2', oferta(asientoDe(b, z)))
    expect(estadoDe(b).fases.map(f => f.tipo)).toEqual(['tirar', 'trato', 'trato'])
    jugar(b, z, 't3', { tipo: 'aceptarTrato', trato: 2 })
    await esperar()
    expect(estadoDe(b).titulos[1]!.dueno).toBe(asientoDe(b, y))
    // El otro ya no se puede cumplir: la carta cambió de dueño
    expect(estadoDe(b).fases).toEqual([{ tipo: 'tirar' }])
    expect(b.mesa.porContar.value).toEqual([])
    expect(animados).toContain('tratoCerrado')
  })
})
