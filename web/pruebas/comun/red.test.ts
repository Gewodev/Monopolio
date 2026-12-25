import { describe, expect, it } from 'vitest'
import { crearMesaCelular, type OpcionesCelular } from '../../src/comun/red.ts'
import { almacenFalso, type AlmacenFalso, type Enlace, relevoFalso, type RelevoFalso, relojFalso, type RelojFalso } from '../apoyo.ts'

const PERFIL = { nombre: 'Ana', ficha: 'alpaca', color: 'carmin', acabado: 'oro' } as const
const CLAVE = 'c'.repeat(32)

interface Celular {
  mesa: ReturnType<typeof crearMesaCelular>
  rel: RelevoFalso
  reloj: RelojFalso
  almacen: AlmacenFalso
  enlace: () => Enlace
}

function celular(opciones: Partial<OpcionesCelular> = {}, almacen = almacenFalso()): Celular {
  const rel = relevoFalso()
  const reloj = relojFalso()
  const mesa = crearMesaCelular('ABCD', { abrir: rel.abrir, almacen, reloj, url: 'ws://relevo.test/ws', tiempoRespuesta: 1000, reenvios: 2, ...opciones })
  return { mesa, rel, reloj, almacen, enlace: () => rel.ultimo() }
}

/** Un celular ya conectado al tablero. */
function conectado(c: Celular): void {
  const e = c.enlace()
  e.eventos.abierto()
  e.entrega({ t: 'conectado' })
}

/** Los «entrar» con perfil; el saludo inicial al relevo no lleva nombre. */
const pidenEntrar = (e: Enlace): Record<string, unknown>[] => e.enviados.filter(m => m.t === "entrar" && "nombre" in m)

describe('conexión del celular', () => {
  it('al abrirse se identifica con su sala', () => {
    const c = celular()
    c.enlace().eventos.abierto()
    expect(c.enlace().enviados[0]).toEqual({ t: 'entrar', sala: 'ABCD' })
  })

  it('al llegar el tablero saluda con la clave guardada de su sala', () => {
    const c = celular({}, almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' })))
    conectado(c)
    expect(c.enlace().enviados.at(-1)).toEqual({ t: 'hola', clave: CLAVE })
    expect(c.mesa.yo.value).toBe('a1')
    expect(c.mesa.pin.value).toBe('1234')
  })

  it('sin tablero queda en espera y no pierde los mensajes de sala', async () => {
    const c = celular()
    c.enlace().eventos.abierto()
    c.enlace().entrega({ t: 'sinTablero' })
    expect(c.mesa.conexion.value).toBe('sinTablero')
    const p = c.mesa.entrar(PERFIL)
    expect(pidenEntrar(c.enlace())).toHaveLength(0)
    conectado(c)
    expect(pidenEntrar(c.enlace())).toHaveLength(1)
    c.enlace().entrega({ t: 'bienvenido', asiento: 'a1', clave: CLAVE, pin: '0420' })
    await expect(p).resolves.toEqual({ ok: true })
  })

  it('si se cae, reconecta con espera creciente y se identifica de nuevo', () => {
    const c = celular({}, almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' })))
    conectado(c)
    c.enlace().caer()
    expect(c.mesa.conexion.value).toBe('caida')
    c.reloj.avanzar(500)
    expect(c.rel.enlaces).toHaveLength(2)
    c.enlace().eventos.abierto()
    c.enlace().entrega({ t: 'conectado' })
    expect(c.enlace().enviados.at(-1)).toEqual({ t: 'hola', clave: CLAVE })
  })

  it('volver a la pantalla reconecta ya, sin esperar la espera', () => {
    const oyentes: Record<string, () => void> = {}
    const documento = {
      visibilityState: 'visible',
      addEventListener: (t: string, f: () => void) => { oyentes[t] = f },
      removeEventListener: () => undefined,
    }
    const global = globalThis as unknown as { document?: unknown }
    global.document = documento
    try {
      const c = celular()
      conectado(c)
      c.enlace().caer()
      expect(c.rel.enlaces).toHaveLength(1)
      oyentes.visibilitychange!()
      expect(c.rel.enlaces).toHaveLength(2)
      c.mesa.cerrar()
    } finally {
      delete global.document
    }
  })

  it('una expulsión borra la sesión y no vuelve a conectar sola', () => {
    const almacen = almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' }))
    const c = celular({}, almacen)
    conectado(c)
    c.enlace().entrega({ t: 'fuera', motivo: 'Entraron desde otro aparato.' })
    expect(c.mesa.conexion.value).toBe('fuera')
    expect(c.mesa.yo.value).toBeNull()
    expect(almacen.valor).toBeNull()
    c.reloj.avanzar(60_000)
    expect(c.rel.enlaces).toHaveLength(1)
  })

  it('salir en plena partida guarda el asiento: volver no pide código', () => {
    const c = celular({}, almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' })))
    conectado(c)
    c.enlace().entrega({ t: 'estado', vista: { partida: 'P1', version: 8, fases: [{ tipo: 'tirar' }] } as never, opciones: [], esperando: [], quedan: null, eventos: [] })
    c.mesa.salir()
    expect(c.enlace().enviados.at(-1)).toEqual({ t: 'salir' })
    expect(c.mesa.conexion.value).toBe('fuera')
    c.reloj.avanzar(60_000)
    expect(c.rel.enlaces).toHaveLength(1)
    c.mesa.reintentar()
    conectado(c)
    expect(c.rel.enlaces).toHaveLength(2)
    expect(c.enlace().enviados.at(-1)).toEqual({ t: 'hola', clave: CLAVE })
    expect(c.mesa.conexion.value).toBe('lista')
  })

  it('reintentar cambia la conexión sin perder la jugada en camino', () => {
    const c = celular({ tiempoRespuesta: 60_000 }, almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' })))
    conectado(c)
    c.enlace().entrega({ t: 'estado', vista: { partida: 'P1', version: 8, fases: [{ tipo: 'tirar' }] } as never, opciones: [], esperando: [], quedan: null, eventos: [] })
    void c.mesa.jugar({ tipo: 'tirar' })
    c.mesa.reintentar()
    expect(c.rel.enlaces[0]!.cerrado).toBe(true)
    conectado(c)
    expect(c.enlace().enviados.filter(m => m.t === 'jugada')).toHaveLength(1)
    c.reloj.avanzar(5_000)
    expect(c.rel.enlaces).toHaveLength(2)
  })

  it('si la conexión muere sin avisar, lo nota en segundos y reconecta', () => {
    const c = celular()
    conectado(c)
    c.reloj.avanzar(4_000) // sin mensajes en este tramo: pregunta en el siguiente
    c.reloj.avanzar(4_000)
    expect(c.enlace().enviados.at(-1)).toEqual({ t: 'pulso' })
    c.enlace().entrega({ t: 'pulso' })
    expect(c.rel.enlaces).toHaveLength(1)
    c.reloj.avanzar(13_000)
    expect(c.rel.enlaces.length).toBeGreaterThan(1)
  })

  it('un servidor que no conoce los pulsos no provoca cortes', () => {
    const c = celular()
    conectado(c)
    c.reloj.avanzar(120_000)
    expect(c.rel.enlaces).toHaveLength(1)
  })

  it('si al conectar nadie contesta, lo intenta de nuevo', () => {
    const c = celular()
    c.reloj.avanzar(7_600)
    expect(c.rel.enlaces).toHaveLength(2)
  })

  it('si su clave ya no vale, olvida el asiento y puede entrar de nuevo', () => {
    const almacen = almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' }))
    const c = celular({}, almacen)
    conectado(c)
    c.enlace().entrega({ t: 'sinAsiento' })
    expect([c.mesa.yo.value, almacen.valor, c.mesa.conexion.value]).toEqual([null, null, 'lista'])
  })

  it('con asiento, si el servidor se reinició y la sala aún no vuelve, espera al tablero en vez de pedir otro código', () => {
    const c = celular({}, almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' })))
    c.enlace().eventos.abierto()
    c.enlace().entrega({ t: 'salaNoExiste' })
    expect(c.mesa.conexion.value).toBe('sinTablero')
    c.reloj.avanzar(1_000)
    expect(c.rel.enlaces).toHaveLength(2)
    // Aunque tarde mucho, no se le pide el código: cuando el tablero vuelve, entra solo a su asiento
    c.reloj.avanzar(30 * 60_000)
    c.enlace().eventos.abierto()
    c.enlace().entrega({ t: 'salaNoExiste' })
    expect(c.mesa.conexion.value).toBe('sinTablero')
    expect(c.mesa.espera.value).toBe('cerrado')
    const antes = c.rel.enlaces.length
    c.reloj.avanzar(21_000)
    expect(c.rel.enlaces.length).toBe(antes + 1)
    conectado(c)
    expect(c.enlace().enviados.at(-1)).toEqual({ t: 'hola', clave: CLAVE })
    expect(c.mesa.conexion.value).toBe('lista')
    expect(c.mesa.espera.value).toBeNull()
  })

  it('si la partida ya había terminado, lo recuerda aunque se recargue la página', () => {
    const almacen = almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' }))
    const c = celular({}, almacen)
    conectado(c)
    c.enlace().entrega({ t: 'estado', vista: { partida: 'P1', version: 8, fases: [{ tipo: 'fin' }] } as never, opciones: [], esperando: [], quedan: null, eventos: [] })
    const otra = celular({}, almacen)
    otra.enlace().eventos.abierto()
    otra.enlace().entrega({ t: 'salaNoExiste' })
    expect(otra.mesa.espera.value).toBe('terminada')
  })

  it('sin asiento, dice enseguida que la sala no existe', () => {
    const c = celular()
    c.enlace().eventos.abierto()
    c.enlace().entrega({ t: 'salaNoExiste' })
    expect(c.mesa.conexion.value).toBe('salaNoExiste')
    expect(c.mesa.espera.value).toBe('codigo')
  })

  it('con la pantalla apagada no insiste; al encenderla vuelve al instante', () => {
    let alCambiar: () => void = () => undefined
    const documento = { visibilityState: 'hidden', addEventListener: (_: string, f: () => void) => { alCambiar = f }, removeEventListener: () => undefined }
    const global = globalThis as unknown as { document?: unknown }
    global.document = documento
    try {
      const c = celular()
      conectado(c)
      c.enlace().caer()
      c.reloj.avanzar(60_000)
      expect(c.rel.enlaces).toHaveLength(1)
      documento.visibilityState = 'visible'
      alCambiar()
      expect(c.rel.enlaces).toHaveLength(2)
      c.mesa.cerrar()
    } finally {
      delete global.document
    }
  })

  it('al reconectar en plena partida no parpadea la sala de espera; una partida nueva sí vuelve a la sala', () => {
    const c = celular({}, almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' })))
    conectado(c)
    c.enlace().entrega({ t: 'estado', vista: { partida: 'P1', version: 8, fases: [{ tipo: 'tirar' }] } as never, opciones: [], esperando: [], quedan: null, eventos: [] })
    const sala = (etapa: string, conmigo = true): void => c.enlace().entrega({ t: 'sala', info: { sala: 'ABCD', partida: null, etapa, asientos: conmigo ? [{ id: 'a1' }] : [], config: {}, pausada: false } as never })
    sala('jugando')
    expect(c.mesa.vista.value).not.toBeNull()
    sala('sala', false) // el tablero se recargó y todavía no continúan la partida guardada
    expect(c.mesa.vista.value).not.toBeNull()
    expect(c.mesa.conexion.value).toBe('sinTablero')
    c.enlace().entrega({ t: 'bienvenido', asiento: 'a1', clave: CLAVE, pin: '1234' })
    expect(c.mesa.conexion.value).toBe('lista')
    sala('sala')
    expect(c.mesa.vista.value).toBeNull()
  })

  it('cerrar corta la conexión y ya no reconecta', () => {
    const c = celular()
    conectado(c)
    c.mesa.cerrar()
    c.reloj.avanzar(60_000)
    expect(c.rel.enlaces).toHaveLength(1)
  })
})

describe('entrar y perfil', () => {
  it('entrar resuelve con el rechazo del tablero y su campo', async () => {
    const c = celular()
    conectado(c)
    const p = c.mesa.entrar(PERFIL)
    c.enlace().entrega({ t: 'noEntra', motivo: 'Ese nombre ya lo usa alguien en la mesa.', campo: 'nombre' })
    await expect(p).resolves.toEqual({ ok: false, motivo: 'Ese nombre ya lo usa alguien en la mesa.', campo: 'nombre' })
  })

  it('entrar guarda clave y PIN al aceptarlo', async () => {
    const almacen = almacenFalso()
    const c = celular({}, almacen)
    conectado(c)
    const p = c.mesa.entrar(PERFIL)
    c.enlace().entrega({ t: 'bienvenido', asiento: 'a2', clave: CLAVE, pin: '0420' })
    await expect(p).resolves.toEqual({ ok: true })
    expect(JSON.parse(String(almacen.valor))).toEqual({ clave: CLAVE, pin: '0420', yo: 'a2' })
  })

  it('un segundo entrar mientras se espera no envía otro', async () => {
    const c = celular()
    conectado(c)
    void c.mesa.entrar(PERFIL)
    const otro = await c.mesa.entrar(PERFIL)
    expect(otro.ok).toBe(false)
    expect(pidenEntrar(c.enlace())).toHaveLength(1)
  })

  it('sin respuesta, se rinde con un mensaje claro', async () => {
    const c = celular()
    conectado(c)
    const p = c.mesa.entrar(PERFIL)
    c.reloj.avanzar(10_000)
    const r = await p
    expect(r.ok).toBe(false)
  })

  it('un aviso de la mesa no da por bueno un cambio de perfil que el tablero rechaza', async () => {
    const c = celular({}, almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' })))
    conectado(c)
    const mesa = (nombre: string) => ({ t: 'mesa', info: { sala: 'ABCD', partida: 'P1', etapa: 'jugando', asientos: [{ ...PERFIL, id: 'a1', nombre, conectado: true }], config: {}, pausada: false } }) as never
    const mal = c.mesa.perfil({ nombre: 'Beto' })
    c.enlace().entrega(mesa('Ana'))
    c.enlace().entrega({ t: 'noEntra', motivo: 'Ese nombre ya lo usa alguien en la mesa.', campo: 'nombre' })
    expect((await mal).ok).toBe(false)
    const bien = c.mesa.perfil({ nombre: '  Ana  María ' })
    c.enlace().entrega(mesa('Ana María'))
    expect(await bien).toEqual({ ok: true })
  })
})

describe('jugadas', () => {
  /** Un celular dentro de la partida, con su vista. */
  function enPartida(opciones: Partial<OpcionesCelular> = {}): Celular {
    const c = celular(opciones, almacenFalso(JSON.stringify({ clave: CLAVE, pin: '1234', yo: 'a1' })))
    conectado(c)
    c.enlace().entrega({
      t: 'estado',
      vista: { partida: 'P1', version: 7, jugadores: [], turno: 0, fases: [{ tipo: 'tirar' }] } as never,
      opciones: [{ tipo: 'tirar' }],
      esperando: ['a1'],
      quedan: null,
      eventos: [],
    })
    return c
  }

  it('manda la jugada con su id, la partida y la versión que tenía', () => {
    const c = enPartida()
    void c.mesa.jugar({ tipo: 'tirar' })
    const j = c.enlace().enviados.find(m => m.t === 'jugada') as { s: { partida: string; version: number; accion: unknown; id: string } }
    expect(j.s).toMatchObject({ partida: 'P1', version: 7, accion: { tipo: 'tirar' } })
    expect(j.s.id).toMatch(/^[0-9a-f]{16}$/)
    expect(c.mesa.enviando.value).toBe(true)
  })

  it('un doble toque no manda otra jugada mientras la primera espera', async () => {
    const c = enPartida()
    const primera = c.mesa.jugar({ tipo: 'tirar' })
    const segunda = await c.mesa.jugar({ tipo: 'tirar' })
    expect(segunda.ok).toBe(false)
    expect(c.enlace().enviados.filter(m => m.t === 'jugada')).toHaveLength(1)
    const id = (c.enlace().enviados.find(m => m.t === 'jugada') as { s: { id: string } }).s.id
    c.enlace().entrega({ t: 'respuesta', id, ok: true })
    await expect(primera).resolves.toEqual({ ok: true })
    expect(c.mesa.enviando.value).toBe(false)
  })

  it('sin respuesta reenvía el mismo id y, si nada llega, se rinde', async () => {
    const c = enPartida({ tiempoRespuesta: 1000, reenvios: 2 })
    const p = c.mesa.jugar({ tipo: 'tirar' })
    c.reloj.avanzar(1000)
    c.reloj.avanzar(1000)
    c.reloj.avanzar(1000)
    const r = await p
    expect(r.ok).toBe(false)
    expect(r.error).toMatch(/no respondió/)
    const ids = c.enlace().enviados.filter(m => m.t === 'jugada').map(m => (m.s as { id: string }).id)
    expect(ids).toHaveLength(3)
    expect(new Set(ids).size).toBe(1)
  })

  it('si su saludo se pierde, se identifica de nuevo y su jugada llega igual', async () => {
    const c = enPartida({ tiempoRespuesta: 60_000 })
    const sala = { t: 'sala', info: { sala: 'ABCD', partida: 'P1', etapa: 'jugando', asientos: [], config: {}, pausada: false } as never }
    const saludos = (): number => c.enlace().enviados.filter(m => m.t === 'hola').length
    c.enlace().entrega(sala) // la que llega junto con el primer saludo: no hace falta repetirlo
    expect(saludos()).toBe(1)
    c.reloj.avanzar(1500)
    const p = c.mesa.jugar({ tipo: 'tirar' })
    c.enlace().entrega(sala)
    expect(saludos()).toBe(2)
    expect(c.mesa.vista.value).not.toBeNull()
    c.enlace().entrega({ t: 'bienvenido', asiento: 'a1', clave: CLAVE, pin: '1234' })
    const ids = c.enlace().enviados.filter(m => m.t === 'jugada').map(m => (m.s as { id: string }).id)
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(1)
    c.enlace().entrega({ t: 'respuesta', id: ids[0], ok: true })
    await expect(p).resolves.toEqual({ ok: true })
  })

  it('si se corta antes de la respuesta, la reenvía con el mismo id al volver', async () => {
    const c = enPartida({ tiempoRespuesta: 60_000 })
    const p = c.mesa.jugar({ tipo: 'tirar' })
    c.enlace().caer()
    c.reloj.avanzar(500)
    c.enlace().eventos.abierto()
    c.enlace().entrega({ t: 'conectado' })
    const ids = c.enlace().enviados.filter(m => m.t === 'jugada').map(m => (m.s as { id: string }).id)
    expect(ids).toHaveLength(1)
    c.enlace().entrega({ t: 'respuesta', id: ids[0], ok: true })
    await expect(p).resolves.toEqual({ ok: true })
  })

  it('muestra el motivo cuando el tablero rechaza la jugada', async () => {
    const c = enPartida()
    const p = c.mesa.jugar({ tipo: 'comprar' })
    const id = (c.enlace().enviados.find(m => m.t === 'jugada') as { s: { id: string } }).s.id
    c.enlace().entrega({ t: 'respuesta', id, ok: false, error: 'No hay dinero para comprar.' })
    await expect(p).resolves.toEqual({ ok: false, error: 'No hay dinero para comprar.' })
  })

  it('una jugada sin vista o sin asiento se rechaza sin enviarla', async () => {
    const c = celular()
    conectado(c)
    await expect(c.mesa.jugar({ tipo: 'tirar' })).resolves.toMatchObject({ ok: false })
    expect(c.enlace().enviados.some(m => m.t === 'jugada')).toBe(false)
  })

  it('al recibir un estado avisa a quien escucha con sus eventos', () => {
    const c = enPartida()
    const vistos: unknown[] = []
    c.mesa.alPasar((ev, v) => { vistos.push(ev, v.version) })
    c.enlace().entrega({ t: 'estado', vista: { partida: 'P1', version: 8, fases: [{ tipo: 'tirar' }] } as never, opciones: [], esperando: [], quedan: 4000, eventos: [{ tipo: 'dinero' }] as never })
    expect(vistos).toEqual([[{ tipo: 'dinero' }], 8])
    expect(c.mesa.vence.value).not.toBeNull()
  })

  it('la sala se actualiza durante la partida sin tocar la vista', () => {
    const c = enPartida()
    c.enlace().entrega({ t: 'mesa', info: { sala: 'ABCD', pausada: true, asientos: [] } as never })
    expect(c.mesa.info.value?.pausada).toBe(true)
    expect(c.mesa.vista.value?.version).toBe(7)
  })

  it('el reloj del tablero se detiene y sigue', () => {
    const c = enPartida()
    c.enlace().entrega({ t: 'reloj', quedan: 5000 })
    expect(c.mesa.vence.value).toBe(c.reloj.ahora() + 5000)
    c.enlace().entrega({ t: 'reloj', quedan: null })
    expect(c.mesa.vence.value).toBeNull()
  })
})
