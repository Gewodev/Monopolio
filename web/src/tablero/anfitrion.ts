import { signal, type ReadonlySignal } from '@preact/signals'
import {
  accionesPermitidas, accionPorDefecto, aplicar, avisarTiempo, cima, comprobarInvariantes, configInicial, crearPartida,
  esperandoA, type Azar, type Config, type Estado, type Evento, recibir, type Resultado, retirarJugador, type Solicitud,
  vistaPublica, type Vista,
} from '@soles/motor'
import { z } from 'zod'
import { ACABADOS, COLORES, FICHAS } from '../comun/catalogo.ts'
import type { AlCelular, Animador, Asiento, EstadoConexion, Gesto, InfoSala, MesaTablero, Perfil } from '../comun/contrato.ts'
import { leerDelCelular, revisarNombre } from './logica/mensajes.ts'

/** Transporte mínimo: lo justo para probar sin navegador. */
export interface Socket { enviar(texto: string): void; cerrar(): void }
export interface EventosSocket { abierto(): void; mensaje(texto: string): void; cerrado(): void }
/** Los eventos llegan siempre después de que `abrir` devuelve el socket. */
export type Abridor = (url: string, eventos: EventosSocket) => Socket
export interface Almacen { leer(): string | null; escribir(texto: string): void; borrar(): void }
export interface Reloj { ahora(): number; tras(ms: number, fn: () => void): () => void }

export interface OpcionesTablero {
  abrir?: Abridor
  almacen?: Almacen
  reloj?: Reloj
  azar?: Azar
  animador?: Animador
  url?: string
  /** Puerto por el que los celulares ven el tablero; por defecto, el de la página. */
  puerto?: number
  tiempoAnimacion?: number
}

export interface ResumenGuardada { jugadores: number; etapa: 'sala' | 'jugando' | 'fin' }
/** Además de la mesa: la partida guardada que se puede retomar tras recargar. */
export type MesaTableroRecuperable = MesaTablero & {
  readonly guardada: ReadonlySignal<ResumenGuardada | null>
  retomarGuardada(): void
  descartarGuardada(): void
}

const TOPE_ANIMACION = 60_000
const TOPE_PIN = 5
const BLOQUEO_PIN = 60_000
const MAX_ASIENTOS = 8
const MIN_ASIENTOS = 2
const TICK = 250
const VERSION_GUARDADO = 1
const CLAVE_GUARDADO = 'soles.partida.tablero'
const ANIMADOS = new Set<Evento['tipo']>(['dados', 'mover', 'tarjeta', 'entraComisaria'])
const BASE62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const DIGITOS = '0123456789'

/** Un asiento con lo que solo sabe el anfitrión: su clave, su PIN y los intentos fallidos. */
interface Plaza extends Perfil {
  id: string
  clave: string
  pin: string
  fallos: number
  bloqueadoHasta: number
}

const acabado = z.enum(['pintado', 'oro', 'plata'])
const esquemaGuardado = z.strictObject({
  v: z.literal(VERSION_GUARDADO),
  sala: z.strictObject({ codigo: z.string(), clave: z.string() }).nullable(),
  siguiente: z.int().min(1),
  config: z.strictObject({
    inicial: z.number(),
    vuelta: z.number(),
    subastas: z.boolean(),
    pozoMirador: z.boolean(),
    limiteMinutos: z.number().nullable(),
    segundosPorDecision: z.number().nullable(),
  }),
  plazas: z.array(z.strictObject({
    id: z.string(), nombre: z.string(), ficha: z.string(), color: z.string(), acabado,
    clave: z.string(), pin: z.string(), fallos: z.int(), bloqueadoHasta: z.number(),
  })),
  partida: z.unknown().nullable(),
  pausada: z.boolean(),
  decisionMs: z.number().nullable(),
  partidaMs: z.number().nullable(),
})
type Guardado = { v: typeof VERSION_GUARDADO; sala: { codigo: string; clave: string } | null; siguiente: number; config: Config; plazas: Plaza[]; partida: Estado | null; pausada: boolean; decisionMs: number | null; partidaMs: number | null }

/** Azar de verdad para los dados; las claves y PIN usan `crypto` directamente. */
const azarReal: Azar = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 4294967296
const relojReal: Reloj = {
  ahora: () => Date.now(),
  tras: (ms, fn) => { const id = setTimeout(fn, ms); return () => clearTimeout(id) },
}
const almacenLocal: Almacen = {
  leer: () => { try { return localStorage.getItem(CLAVE_GUARDADO) } catch { return null } },
  escribir: t => { try { localStorage.setItem(CLAVE_GUARDADO, t) } catch { /* cuota llena: se sigue jugando */ } },
  borrar: () => { try { localStorage.removeItem(CLAVE_GUARDADO) } catch { /* sin almacén */ } },
}
const abrirWebSocket: Abridor = (url, eventos) => {
  const ws = new WebSocket(url)
  ws.onopen = () => eventos.abierto()
  ws.onmessage = e => eventos.mensaje(String(e.data))
  ws.onclose = () => eventos.cerrado()
  ws.onerror = () => ws.close()
  return {
    enviar: t => { if (ws.readyState === WebSocket.OPEN) ws.send(t) },
    cerrar: () => ws.close(),
  }
}
const animadorMudo: Animador = { poner: () => undefined, animar: async () => undefined }

/** Una clave o un PIN al azar. La rechazo y repito cuando cae fuera del alfabeto, para no sesgar. */
function aleatorio(n: number, alfabeto: string): string {
  const limite = 256 - (256 % alfabeto.length)
  let s = ''
  while (s.length < n) {
    const b = crypto.getRandomValues(new Uint8Array(1))[0]!
    if (b < limite) s += alfabeto[b % alfabeto.length]
  }
  return s
}

const objeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const presupuesto = (segundos: number | null): number | null => (segundos === null ? null : segundos * 1000)

function leerGuardado(texto: string): Guardado | null {
  try {
    const leido = esquemaGuardado.safeParse(JSON.parse(texto))
    if (!leido.success) return null
    const d = leido.data
    if (d.partida !== null) {
      if (!objeto(d.partida) || !Array.isArray(d.partida.jugadores)) return null
      comprobarInvariantes(d.partida as unknown as Estado)
    }
    return { ...d, partida: d.partida as Estado | null }
  } catch {
    return null
  }
}

/** Revisión de un perfil nuevo o cambiado contra los demás asientos. */
type RevisionPerfil = { ok: true; perfil: Perfil } | { ok: false; motivo: string; campo: 'nombre' | 'ficha' | 'color' }
function revisarPerfil(p: Perfil, otros: Plaza[]): RevisionPerfil {
  const nombre = revisarNombre(p.nombre, otros.map(o => o.nombre))
  if (!nombre.ok) return { ok: false, motivo: nombre.motivo, campo: 'nombre' }
  if (!FICHAS.some(f => f.id === p.ficha)) return { ok: false, motivo: 'Esa ficha no existe.', campo: 'ficha' }
  if (otros.some(o => o.ficha === p.ficha)) return { ok: false, motivo: 'Esa ficha ya la eligió alguien.', campo: 'ficha' }
  if (!COLORES.some(c => c.id === p.color)) return { ok: false, motivo: 'Ese color no existe.', campo: 'ficha' }
  if (otros.some(o => o.color === p.color)) return { ok: false, motivo: 'Ese color ya lo eligió alguien.', campo: 'color' }
  if (!ACABADOS.some(a => a.id === p.acabado)) return { ok: false, motivo: 'Ese acabado no existe.', campo: 'color' }
  return { ok: true, perfil: { nombre: nombre.nombre, ficha: p.ficha, color: p.color, acabado: p.acabado } }
}

/** El tablero: la mesa en la sala, la partida y el reloj. Todo lo que llega de un celular se valida y se atribuye por su conexión. */
export function crearMesaTablero(op: OpcionesTablero = {}): MesaTableroRecuperable {
  const abrir = op.abrir ?? abrirWebSocket
  const almacen = op.almacen ?? almacenLocal
  const reloj = op.reloj ?? relojReal
  const azar = op.azar ?? azarReal
  const tope = op.tiempoAnimacion ?? TOPE_ANIMACION
  const url = op.url ?? urlDelTablero()
  let animador: Animador = op.animador ?? animadorMudo

  let sala: { codigo: string; clave: string } | null = null
  let ips: string[] = []
  let plazas: Plaza[] = []
  let siguiente = 1
  let config: Config = { ...configInicial }
  let pausada = false
  let etapa: 'sala' | 'jugando' | 'fin' = 'sala'
  let decisionMs: number | null = null
  let partidaMs: number | null = null
  let ultimoTick = reloj.ahora()
  let animacionesEnCurso = 0
  let ultimaVersionEnviada = -1
  let pendiente: Guardado | null = null
  let cerrada = false
  let socket: Socket | null = null
  let reintento = 0
  let cancelarReconexion: (() => void) | null = null
  let cancelarTick: (() => void) | null = null
  /** Conexión del relevo -> asiento al que pertenece (solo los ya identificados). */
  const conectados = new Map<string, string>()
  /** Todos los celulares conectados al relevo, identificados o no. */
  const llegadas = new Set<string>()
  /** Una sola fila: cada animación espera a la anterior. Nunca rechaza. */
  let fila: Promise<void> = Promise.resolve()

  const conexion = signal<EstadoConexion>('conectando')
  const info = signal<InfoSala>({ sala: '', partida: null, etapa: 'sala', asientos: [], config: { ...config }, pausada: false })
  const estadoSig = signal<Estado | null>(null)
  const enlaces = signal<string[]>([])
  const pines = signal<Record<string, string>>({})
  const ausentes = signal<string[]>([])
  const limites = signal<{ decision: number | null; partida: number | null }>({ decision: null, partida: null })
  const animando = signal(false)
  const mostrado = signal<Estado | null>(null)
  const guardada = signal<ResumenGuardada | null>(null)

  const estadoActual = (): Estado | null => estadoSig.value
  const vistaDe = (e: Estado): Vista => vistaPublica(e)
  const conectadoA = (id: string): boolean => [...conectados.values()].includes(id)
  const ausentesActuales = (): string[] => {
    const e = estadoActual()
    return e ? esperandoA(vistaDe(e)).filter(id => !conectadoA(id)) : []
  }
  const seguro = (fn: () => void): void => { try { fn() } catch { /* un fallo del animador no detiene el juego */ } }

  function publicarInfo(): void {
    const asientos: Asiento[] = plazas.map(p => ({
      id: p.id, nombre: p.nombre, ficha: p.ficha, color: p.color, acabado: p.acabado, conectado: conectadoA(p.id),
    }))
    info.value = {
      sala: sala?.codigo ?? '',
      partida: estadoActual()?.partida ?? null,
      etapa,
      asientos,
      config: { ...config },
      pausada,
    }
    pines.value = Object.fromEntries(plazas.map(p => [p.id, p.pin]))
    ausentes.value = ausentesActuales()
    // Publicado en internet la dirección es la misma de la página; en casa, la de esta máquina en el Wi-Fi.
    enlaces.value = !sala ? [] : protocolo() === 'https:' ? [`${location.origin}/jugar?s=${sala.codigo}`] : ips.map(ip => `${protocolo()}//${ip}:${puerto()}/jugar?s=${sala?.codigo ?? ''}`)
    animando.value = animacionesEnCurso > 0
  }

  function refrescarLimites(): void {
    const ahora = reloj.ahora()
    limites.value = {
      decision: decisionMs === null ? null : ahora + decisionMs,
      partida: partidaMs === null ? null : ahora + partidaMs,
    }
  }

  function guardar(): void {
    if (pendiente) return // Hay una partida guardada sin retomar: no se pisa hasta que el anfitrión decida.
    const datos: Guardado = {
      v: VERSION_GUARDADO, sala, siguiente, config, plazas, partida: estadoActual(), pausada, decisionMs, partidaMs,
    }
    seguro(() => almacen.escribir(JSON.stringify(datos)))
  }

  const protocolo = (): string => (typeof location !== 'undefined' ? location.protocol : 'http:')
  const puerto = (): number => op.puerto ?? (typeof location !== 'undefined' && location.port ? Number(location.port) : 8080)

  // ───────────── Mensajes a los celulares

  const aCelular = (conn: string, m: AlCelular): void => { socket?.enviar(JSON.stringify({ a: conn, m })) }
  const aTodos = (m: AlCelular): void => { socket?.enviar(JSON.stringify({ a: '*', m })) }

  /** Lo que ve una conexión: su estado si tiene asiento y hay partida; si no, la sala. */
  function mensajePara(conn: string, eventos: Evento[], e: Estado | null): AlCelular {
    const seat = conectados.get(conn)
    if (e && seat) {
      const vista = vistaDe(e)
      return { t: 'estado', vista, opciones: accionesPermitidas(vista, seat), esperando: esperandoA(vista), quedan: decisionMs, eventos }
    }
    return { t: 'sala', info: info.value }
  }

  /** Manda a cada celular lo suyo. `eventos` son los de la jugada más reciente. */
  function difundir(eventos: Evento[] = []): void {
    publicarInfo()
    const e = estadoActual()
    if (e) ultimaVersionEnviada = Math.max(ultimaVersionEnviada, e.version)
    for (const conn of llegadas) aCelular(conn, mensajePara(conn, eventos, e))
  }

  // ───────────── Animaciones: en fila, con tope, sin poder detener el juego

  function animarConTope(eventos: Evento[], foto: Estado, asientos: Asiento[]): Promise<void> {
    return new Promise<void>(resolver => {
      let cancelarTope: () => void = () => undefined
      const fin = (): void => { cancelarTope(); resolver() }
      cancelarTope = reloj.tras(tope, fin)
      ;(async () => animador.animar(eventos, foto, asientos))().catch(() => undefined).then(fin)
    })
  }

  /** Manda el estado de una jugada animada cuando su animación termina; si ya salió uno más nuevo, lo omite. */
  function enviarDiferido(foto: Estado, eventos: Evento[]): void {
    if (foto.version < ultimaVersionEnviada) return
    ultimaVersionEnviada = foto.version
    for (const conn of llegadas) aCelular(conn, mensajePara(conn, eventos, foto))
  }

  function emitir(eventos: Evento[]): void {
    const e = estadoActual()
    if (!e) return difundir(eventos)
    const conAnimacion = eventos.some(ev => ANIMADOS.has(ev.tipo))
    if (!conAnimacion) difundir(eventos)
    if (eventos.length === 0) return
    if (conAnimacion) {
      const actor = eventos.flatMap(ev => ('jugador' in ev ? [ev.jugador] : []))[0] ?? ''
      aTodos({ t: 'animando', jugador: actor })
    }
    const asientos: Asiento[] = info.value.asientos
    animacionesEnCurso++
    animando.value = true
    fila = fila.then(async () => {
      try {
        await animarConTope(eventos, e, asientos)
      } finally {
        animacionesEnCurso--
        if (estadoActual()?.partida === e.partida) mostrado.value = animacionesEnCurso ? e : estadoActual()
        animando.value = animacionesEnCurso > 0
      }
      if (conAnimacion) enviarDiferido(e, eventos)
    })
  }

  /** Cambia la partida: reinicia el reloj de decisión, anima y guarda. */
  function alCambiar(nuevo: Estado, eventos: Evento[]): void {
    estadoSig.value = nuevo
    etapa = cima(vistaDe(nuevo)).tipo === 'fin' ? 'fin' : 'jugando'
    decisionMs = etapa === 'fin' ? null : presupuesto(config.segundosPorDecision)
    emitir(eventos)
    guardar()
    publicarInfo()
    refrescarLimites()
  }

  // ───────────── Reloj de decisión y de partida

  const corre = (): boolean =>
    etapa === 'jugando' && !pausada && !cerrada && animacionesEnCurso === 0 && ausentesActuales().length === 0

  function tick(): void {
    const ahora = reloj.ahora()
    const dt = Math.max(0, ahora - ultimoTick)
    ultimoTick = ahora
    if (corre()) {
      if (decisionMs !== null) decisionMs -= dt
      if (partidaMs !== null) partidaMs -= dt
      if (decisionMs !== null && decisionMs <= 0) venceDecision()
      if (partidaMs !== null && partidaMs <= 0) venceTiempo()
    }
    refrescarLimites()
    if (!cerrada) cancelarTick = reloj.tras(TICK, tick)
  }

  function venceDecision(): void {
    const e = estadoActual()
    decisionMs = presupuesto(config.segundosPorDecision)
    if (!e) return
    const v = vistaDe(e)
    for (const id of esperandoA(v)) {
      const accion = accionPorDefecto(v, id)
      if (!accion) continue
      const r = aplicar(e, id, accion, azar)
      if (r.ok) alCambiar(r.estado, r.eventos)
      return
    }
  }

  function venceTiempo(): void {
    partidaMs = null
    const e = estadoActual()
    if (!e) return
    const r = avisarTiempo(e)
    if (r.ok) alCambiar(r.estado, r.eventos)
  }

  // ───────────── Mensajes de los celulares

  function vincular(conn: string, plaza: Plaza): void {
    conectados.set(conn, plaza.id)
  }
  const noEntra = (conn: string, motivo: string, campo?: 'nombre' | 'ficha' | 'color' | 'pin'): void => {
    aCelular(conn, campo ? { t: 'noEntra', motivo, campo } : { t: 'noEntra', motivo })
  }

  function hola(conn: string, clave: string | undefined): void {
    const plaza = clave ? plazas.find(p => p.clave === clave) : undefined
    if (!plaza) {
      aCelular(conn, mensajePara(conn, [], estadoActual()))
      return
    }
    vincular(conn, plaza)
    aCelular(conn, { t: 'bienvenido', asiento: plaza.id, clave: plaza.clave, pin: plaza.pin })
    difundir()
    guardar()
  }

  function entrar(conn: string, p: Perfil): void {
    if (conectados.has(conn)) return noEntra(conn, 'Ya tienes asiento en esta mesa.')
    if (etapa !== 'sala') return noEntra(conn, 'La partida ya empezó. Entra con tu PIN.')
    if (plazas.length >= MAX_ASIENTOS) return noEntra(conn, 'La mesa ya tiene 8 jugadores.')
    const rev = revisarPerfil(p, plazas)
    if (!rev.ok) return noEntra(conn, rev.motivo, rev.campo)
    const plaza: Plaza = {
      id: `a${siguiente++}`, ...rev.perfil, clave: aleatorio(32, BASE62), pin: aleatorio(4, DIGITOS), fallos: 0, bloqueadoHasta: 0,
    }
    plazas = [...plazas, plaza]
    vincular(conn, plaza)
    aCelular(conn, { t: 'bienvenido', asiento: plaza.id, clave: plaza.clave, pin: plaza.pin })
    difundir()
    guardar()
  }

  function perfil(conn: string, cambios: Partial<Perfil>): void {
    const seat = conectados.get(conn)
    const plaza = plazas.find(p => p.id === seat)
    if (!plaza) return noEntra(conn, 'Entra a la mesa primero.')
    if (etapa !== 'sala' && cambios.ficha !== undefined && cambios.ficha !== plaza.ficha)
      return noEntra(conn, 'La ficha no se puede cambiar durante la partida.', 'ficha')
    const nuevo: Perfil = {
      nombre: cambios.nombre ?? plaza.nombre,
      ficha: cambios.ficha ?? plaza.ficha,
      color: cambios.color ?? plaza.color,
      acabado: cambios.acabado ?? plaza.acabado,
    }
    const rev = revisarPerfil(nuevo, plazas.filter(p => p.id !== plaza.id))
    if (!rev.ok) return noEntra(conn, rev.motivo, rev.campo)
    plaza.nombre = rev.perfil.nombre
    plaza.ficha = rev.perfil.ficha
    plaza.color = rev.perfil.color
    plaza.acabado = rev.perfil.acabado
    const e = estadoActual()
    if (e) {
      estadoSig.value = { ...e, jugadores: e.jugadores.map(j => (j.id === plaza.id ? { ...j, nombre: plaza.nombre } : j)) }
    }
    difundir()
    guardar()
  }

  function retomar(conn: string, asiento: string, pin: string): void {
    const plaza = plazas.find(p => p.id === asiento)
    if (!plaza) return noEntra(conn, 'No encontramos ese asiento.', 'pin')
    const ahora = reloj.ahora()
    if (plaza.bloqueadoHasta > ahora)
      return noEntra(conn, `Demasiados intentos. Espera ${Math.ceil((plaza.bloqueadoHasta - ahora) / 1000)} segundos.`, 'pin')
    if (pin !== plaza.pin) {
      plaza.fallos++
      if (plaza.fallos >= TOPE_PIN) { plaza.bloqueadoHasta = ahora + BLOQUEO_PIN; plaza.fallos = 0 }
      return noEntra(conn, 'PIN incorrecto.', 'pin')
    }
    plaza.fallos = 0
    plaza.clave = aleatorio(32, BASE62) // el aparato anterior deja de valer
    for (const [otra, s] of conectados) {
      if (s === plaza.id && otra !== conn) {
        conectados.delete(otra)
        aCelular(otra, { t: 'fuera', motivo: 'Entraron con el PIN desde otro aparato.' })
      }
    }
    vincular(conn, plaza)
    aCelular(conn, { t: 'bienvenido', asiento: plaza.id, clave: plaza.clave, pin: plaza.pin })
    difundir()
    guardar()
  }

  function salir(conn: string): void {
    const seat = conectados.get(conn)
    conectados.delete(conn)
    if (seat && etapa === 'sala') {
      plazas = plazas.filter(p => p.id !== seat)
      for (const [otra, s] of conectados) {
        if (s === seat) { conectados.delete(otra); aCelular(otra, { t: 'fuera', motivo: 'Saliste de la mesa.' }) }
      }
    }
    difundir()
    guardar()
  }

  /** Una jugada: la valida el motor (con su identificador y versión) y responde a ese mismo id. */
  function jugadaDe(conn: string, s: Omit<Solicitud, 'jugador'>, gesto?: Gesto): void {
    const responder = (ok: boolean, error?: string): void => {
      aCelular(conn, error === undefined ? { t: 'respuesta', id: s.id, ok } : { t: 'respuesta', id: s.id, ok, error })
    }
    const seat = conectados.get(conn)
    const e = estadoActual()
    if (!seat || !e) return responder(false, 'No estás en la partida.')
    if (pausada) return responder(false, 'La partida está en pausa.')
    const r = recibir(e, { ...s, jugador: seat }, azar)
    if (!r.ok) return responder(false, r.error)
    if ('repetida' in r && r.repetida) return responder(true)
    if (gesto && s.accion.tipo === 'tirar') seguro(() => animador.gesto?.(seat, gesto))
    alCambiar(r.estado, r.eventos)
    responder(true)
  }

  /** Mensajes del relevo: altas, bajas, mensajes de celulares y el apretón de manos. */
  function alRelevo(texto: string): void {
    let m: unknown
    try { m = JSON.parse(texto) } catch { return }
    if (!objeto(m)) return
    if (typeof m.llega === 'string') { llegadas.add(m.llega); return difundir() }
    if (typeof m.seva === 'string') {
      llegadas.delete(m.seva)
      conectados.delete(m.seva)
      return difundir()
    }
    if (typeof m.de === 'string') return alCelular(m.de, m.m)
    switch (m.t) {
      case 'abierta':
        if (typeof m.sala !== 'string' || typeof m.clave !== 'string') return
        sala = { codigo: m.sala, clave: m.clave }
        ips = Array.isArray(m.ips) ? m.ips.filter((x): x is string => typeof x === 'string') : []
        reintento = 0
        conexion.value = 'lista'
        // Al reabrir, el relevo vuelve a anunciar a los que siguen; los que se fueron en el corte no deben quedar como presentes
        llegadas.clear()
        conectados.clear()
        return difundir()
      case 'claveIncorrecta':
        sala = null
        socket?.cerrar()
        return
      case 'lleno':
        socket?.cerrar()
        return
      case 'reemplazado':
        cerrada = true
        conexion.value = 'caida'
        socket?.cerrar()
        return
    }
  }

  function alCelular(conn: string, crudo: unknown): void {
    const m = leerDelCelular(crudo)
    if (!m) return
    switch (m.t) {
      case 'hola': return hola(conn, m.clave)
      case 'entrar': return entrar(conn, m)
      case 'perfil': return perfil(conn, m)
      case 'retomar': return retomar(conn, m.asiento, m.pin)
      case 'salir': return salir(conn)
      case 'jugada': return jugadaDe(conn, m.s, m.gesto)
    }
  }

  // ───────────── Conexión con el relevo

  function conectar(): void {
    if (cerrada) return
    conexion.value = 'conectando'
    const ws: Socket = abrir(url, {
      abierto() {
        if (socket !== ws) return
        ws.enviar(JSON.stringify(sala ? { t: 'abrir', sala: sala.codigo, clave: sala.clave } : { t: 'abrir' }))
      },
      mensaje(t) { if (socket === ws) alRelevo(t) },
      cerrado() {
        if (socket !== ws) return
        socket = null
        programarReconexion()
      },
    })
    socket = ws
  }

  function programarReconexion(): void {
    conexion.value = 'caida'
    if (cerrada || cancelarReconexion) return
    const espera = Math.min(8000, 500 * 2 ** Math.min(reintento, 10))
    reintento++
    cancelarReconexion = reloj.tras(espera, () => { cancelarReconexion = null; conectar() })
  }

  // ───────────── Guardado para retomar

  const previa = almacen.leer()
  const guardadoPrevio = previa ? leerGuardado(previa) : null
  if (previa && !guardadoPrevio) seguro(() => almacen.borrar())
  if (guardadoPrevio && (guardadoPrevio.partida || guardadoPrevio.plazas.length > 0)) {
    pendiente = guardadoPrevio
    sala = guardadoPrevio.sala
    guardada.value = {
      jugadores: guardadoPrevio.plazas.length,
      etapa: guardadoPrevio.partida ? (cima(vistaDe(guardadoPrevio.partida)).tipo === 'fin' ? 'fin' : 'jugando') : 'sala',
    }
  }

  const mesa: MesaTableroRecuperable = {
    conexion,
    info,
    estado: estadoSig,
    enlaces,
    pines,
    ausentes,
    limites,
    animando,
    mostrado,
    guardada,

    usarAnimador(a) {
      animador = a
      const e = estadoActual()
      if (e) seguro(() => a.poner(e, info.value.asientos))
    },

    configurar(cambios) {
      if (etapa !== 'sala') return
      config = { ...config, ...cambios }
      difundir()
      guardar()
    },

    sacarDeSala(id) {
      if (etapa !== 'sala') return
      plazas = plazas.filter(p => p.id !== id)
      for (const [conn, s] of conectados) {
        if (s === id) { conectados.delete(conn); aCelular(conn, { t: 'fuera', motivo: 'El anfitrión te sacó de la mesa.' }) }
      }
      difundir()
      guardar()
    },

    empezar() {
      if (etapa !== 'sala') return 'La partida ya empezó.'
      if (plazas.length < MIN_ASIENTOS) return `Hacen falta al menos ${MIN_ASIENTOS} jugadores.`
      let creada: ReturnType<typeof crearPartida>
      try {
        creada = crearPartida({
          partida: aleatorio(8, BASE62),
          jugadores: plazas.map(p => ({ id: p.id, nombre: p.nombre, ficha: p.ficha })),
          config: { ...config },
        }, azar)
      } catch (x) {
        return x instanceof Error ? x.message : 'No se pudo empezar la partida.'
      }
      config = { ...creada.estado.config }
      partidaMs = config.limiteMinutos === null ? null : config.limiteMinutos * 60_000
      pausada = false
      etapa = 'jugando'
      estadoSig.value = creada.estado
      seguro(() => animador.poner(creada.estado, info.value.asientos))
      alCambiar(creada.estado, creada.eventos)
      return null
    },

    pausar(si) {
      if (etapa !== 'jugando') return
      pausada = si
      difundir()
      guardar()
    },

    jugarPor(id) {
      const e = estadoActual()
      if (!e || etapa !== 'jugando') return
      const v = vistaDe(e)
      if (!esperandoA(v).includes(id)) return
      const accion = accionPorDefecto(v, id)
      if (!accion) return
      const r = aplicar(e, id, accion, azar)
      if (r.ok) alCambiar(r.estado, r.eventos)
    },

    retirar(id) {
      const e = estadoActual()
      if (!e) return
      const r: Resultado = retirarJugador(e, id)
      if (r.ok) alCambiar(r.estado, r.eventos)
    },

    otraPartida() {
      estadoSig.value = null
      etapa = 'sala'
      pausada = false
      decisionMs = null
      partidaMs = null
      difundir()
      guardar()
    },

    cerrar() {
      cerrada = true
      cancelarTick?.()
      cancelarReconexion?.()
      socket?.cerrar()
      socket = null
      conexion.value = 'caida'
    },

    retomarGuardada() {
      const g = pendiente
      if (!g) return
      sala = g.sala
      siguiente = g.siguiente
      config = g.config
      plazas = g.plazas
      pausada = g.pausada
      decisionMs = g.decisionMs
      partidaMs = g.partidaMs
      estadoSig.value = g.partida
      etapa = g.partida ? (cima(vistaDe(g.partida)).tipo === 'fin' ? 'fin' : 'jugando') : 'sala'
      pendiente = null
      guardada.value = null
      if (g.partida) seguro(() => animador.poner(g.partida as Estado, info.value.asientos))
      guardar()
      difundir()
    },

    descartarGuardada() {
      pendiente = null
      guardada.value = null
      plazas = []
      estadoSig.value = null
      etapa = 'sala'
      pausada = false
      decisionMs = null
      partidaMs = null
      seguro(() => almacen.borrar())
      difundir()
    },
  }

  conectar()
  cancelarTick = reloj.tras(TICK, tick)
  publicarInfo()
  return mesa
}

function urlDelTablero(): string {
  const p = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${p}//${location.host}/ws`
}
