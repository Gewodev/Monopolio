import { signal, type ReadonlySignal } from '@preact/signals'
import {
  acabarPartida, accionesPermitidas, accionPorDefecto, aplicar, avisarTiempo, cima, comprobarInvariantes, configInicial, crearPartida,
  deTurno, esperandoA, faseDelTurno, admiteTratos, faseDe, faseMesa, tratoDeOtros, tratosPendientes, type Trato, type Accion, type Azar, type Config, type Estado, type Evento, recibir, type Resultado, retirarJugador, type Solicitud,
  vistaPublica, type Vista,
} from '@soles/motor'
import { z } from 'zod'
import { perfilAutomatico } from '../comun/automaticos.ts'
import { ACABADOS, COLORES, FICHAS } from '../comun/catalogo.ts'
import type { AlCelular, AlSacar, Animador, Asiento, EstadoConexion, Gesto, InfoSala, MesaTablero, Perfil } from '../comun/contrato.ts'
import { alCambiarDeRed, crearPulso, type Pulso } from '../comun/pulso.ts'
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
  /** El relevo está en este mismo proceso: no hay conexión que pueda morir, así que no se vigila. */
  sinPulso?: boolean
}

export interface ResumenGuardada { jugadores: number; etapa: 'sala' | 'jugando' | 'fin' }
/** Además de la mesa: la partida guardada que se puede retomar tras recargar. */
export type MesaTableroRecuperable = MesaTablero & {
  readonly guardada: ReadonlySignal<ResumenGuardada | null>
  retomarGuardada(): void
  descartarGuardada(): void
  /** Solo en línea: sienta a un jugador que mueve el servidor. Devuelve el motivo si no se puede. */
  sentarAutomatico(): string | null
  /** Juega por un asiento automático. `false` si esa jugada no vale. */
  jugarAutomatico(asiento: string, accion: Accion): boolean
}

const TOPE_ANIMACION = 60_000
const TOPE_PIN = 5
const BLOQUEO_PIN = 60_000
const MAX_ASIENTOS = 8
const MIN_ASIENTOS = 2
const TICK = 250
/** Con reloj de remate, cada puja deja al menos este tiempo para responder. */
const MINIMO_TRAS_PUJA = 10_000
/** Lo que espera un trato a quien ya puede contestarlo, antes de darse por rechazado. */
const TOPE_TRATO_APARTE = 60_000
/** Si el tablero se recargó hace menos de esto y sus celulares siguen ahí, la partida continúa sin preguntar. */
const RECIEN = 15 * 60_000
/** Lo más que espera el turno siguiente por cada cambio que se cuenta. */
const TOPE_RELATO = 15_000
const VERSION_GUARDADO = 1
const CLAVE_GUARDADO = 'soles.partida.tablero'
const ANIMADOS = new Set<Evento['tipo']>(['dados', 'mover', 'tarjeta', 'entraComisaria', 'fin'])
const BASE62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const DIGITOS = '0123456789'

/** Un asiento con lo que solo sabe el anfitrión: su clave, su PIN y los intentos fallidos. */
interface Plaza extends Perfil {
  id: string
  clave: string
  pin: string
  fallos: number
  bloqueadoHasta: number
  /** Lo mueve el servidor: nunca tiene un celular. */
  auto?: true | undefined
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
    tratosEnTurnoAjeno: z.boolean().default(true), // no estaba en las partidas guardadas antes
    limiteMinutos: z.number().nullable(),
    segundosPorDecision: z.number().nullable(),
    segundosSubasta: z.number().nullable().default(configInicial.segundosSubasta), // no estaba en las partidas guardadas antes
  }),
  plazas: z.array(z.strictObject({
    id: z.string(), nombre: z.string(), ficha: z.string(), color: z.string(), acabado,
    clave: z.string(), pin: z.string(), fallos: z.int(), bloqueadoHasta: z.number(), auto: z.literal(true).optional(),
  })),
  partida: z.unknown().nullable(),
  pausada: z.boolean(),
  decisionMs: z.number().nullable(),
  partidaMs: z.number().nullable(),
  cuando: z.number().optional(), // no estaba en las partidas guardadas antes
})
type Guardado = { v: typeof VERSION_GUARDADO; sala: { codigo: string; clave: string } | null; siguiente: number; config: Config; plazas: Plaza[]; partida: Estado | null; pausada: boolean; decisionMs: number | null; partidaMs: number | null; cuando?: number | undefined }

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
      const p = d.partida as unknown as Estado
      p.config = { ...configInicial, ...p.config, tratosEnTurnoAjeno: p.config.tratosEnTurnoAjeno ?? true } // reglas que aún no existían cuando se guardó: sigue como empezó
      comprobarInvariantes(p)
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
  if (!COLORES.some(c => c.id === p.color)) return { ok: false, motivo: 'Ese color no existe.', campo: 'color' }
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
  /** Cuánto lleva esperando respuesta cada trato que corre aparte del turno. */
  let tratoEspera = new Map<number, number>()
  let ultimoTick = reloj.ahora()
  let animacionesEnCurso = 0
  /** Lo último que los celulares ya pueden saber. Va detrás de `estadoSig` mientras el tablero anima. */
  let enCelulares: Estado | null = null
  /** Jugadas con animación propia aún en la fila: hasta que pasen, los celulares esperan. */
  const enSuspenso: string[] = []
  /** Si los celulares creen que el reloj de decisión corre. */
  let relojAnunciado = false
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
  /** Claves presentadas mientras hay una partida guardada por retomar. */
  const enEspera = new Map<string, string>()
  /** Una sola fila: cada animación espera a la anterior. Nunca rechaza. */
  let fila: Promise<void> = Promise.resolve()

  const pulso: Pulso = op.sinPulso ? { abrir: () => undefined, vivo: () => undefined, preguntar: () => undefined, parar: () => undefined } : crearPulso({ reloj, enviar: () => socket?.enviar(JSON.stringify({ t: 'pulso' })), alMorir: () => darPorMuerta() })

  const conexion = signal<EstadoConexion>('conectando')
  const info = signal<InfoSala>({ sala: '', partida: null, etapa: 'sala', asientos: [], config: { ...config }, pausada: false })
  const estadoSig = signal<Estado | null>(null)
  const enlaces = signal<string[]>([])
  const pines = signal<Record<string, string>>({})
  const ausentes = signal<string[]>([])
  const limites = signal<{ decision: number | null; partida: number | null }>({ decision: null, partida: null })
  const animando = signal(false)
  const mostrado = signal<Estado | null>(null)
  const turno = signal<string | null>(null)
  const porContar = signal<Trato[]>([])
  /** Los que se aceptaron en este turno sin que los viera la mesa: se cuentan cuando termine. */
  let callados: Trato[] = []
  /** Avisa que ya no queda nada por contar. */
  let alContarTodo: (() => void) | null = null
  /** Turnos que esperan a que se cuente lo anterior. */
  let relatos = 0
  const guardada = signal<ResumenGuardada | null>(null)

  const estadoActual = (): Estado | null => estadoSig.value
  const vistaDe = (e: Estado): Vista => vistaPublica(e)
  const conectadoA = (id: string): boolean => [...conectados.values()].includes(id) || plazas.some(p => p.id === id && p.auto)
  const ausentesActuales = (): string[] => {
    const e = estadoActual()
    if (!e) return []
    // Un trato aparte no detiene la mesa: solo cuenta si falta quien tiene el turno
    return (admiteTratos(faseMesa(e)) ? [deTurno(e).id] : esperandoA(vistaDe(e))).filter(id => !conectadoA(id))
  }
  const seguro = (fn: () => void): void => { try { fn() } catch { /* un fallo del animador no detiene el juego */ } }

  function publicarInfo(): void {
    const asientos: Asiento[] = plazas.map(p => ({
      id: p.id, nombre: p.nombre, ficha: p.ficha, color: p.color, acabado: p.acabado, conectado: conectadoA(p.id), ...(p.auto ? { auto: true as const } : {}),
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
    enlaces.value = !sala ? [] : protocolo() === 'https:' || enInternet() ? [`https://${location.host}/jugar?s=${sala.codigo}`] : direccionesDeCasa().map(ip => `${protocolo()}//${ip}:${puerto()}/jugar?s=${sala?.codigo ?? ''}`)
    animando.value = animacionesEnCurso > 0
  }

  /** Servido desde un dominio y sin direcciones de Wi-Fi: el relevo está en internet, aunque se haya abierto con http. */
  const enInternet = (): boolean => typeof location !== 'undefined' && ips.length === 0 && location.hostname.includes('.') && !/^[\d.]+$/.test(location.hostname)

  /** Primero la dirección con la que se abrió este tablero: ya se sabe que en esta red funciona. */
  function direccionesDeCasa(): string[] {
    const propia = typeof location !== 'undefined' && /^\d+(\.\d+){3}$/.test(location.hostname) && !location.hostname.startsWith('127.') ? [location.hostname] : []
    return [...new Set([...propia, ...ips])]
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
      v: VERSION_GUARDADO, sala, siguiente, config, plazas, partida: estadoActual(), pausada, decisionMs, partidaMs, cuando: reloj.ahora(),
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
    for (const conn of llegadas) aCelular(conn, mensajePara(conn, eventos, enCelulares))
  }

  /** Cambió la mesa pero no la jugada: quién está, la pausa, un perfil. No interrumpe lo que cada uno mira. */
  function avisarMesa(): void {
    publicarInfo()
    for (const conn of llegadas) aCelular(conn, { t: enCelulares && conectados.has(conn) ? 'mesa' : 'sala', info: info.value })
  }

  /** Todo lo que necesita un celular que acaba de identificarse. */
  function ponerAlDia(conn: string): void {
    aCelular(conn, mensajePara(conn, [], enCelulares))
    if (!enCelulares || !conectados.has(conn)) return
    aCelular(conn, { t: 'mesa', info: info.value })
    if (enSuspenso.length) aCelular(conn, mirando())
    else if (decisionMs !== null) aCelular(conn, { t: 'reloj', quedan: relojAnunciado ? decisionMs : null })
  }

  // ───────────── Animaciones: en fila, con tope, sin poder detener el juego

  function animarConTope(eventos: Evento[], foto: Estado, asientos: Asiento[], alLlegar?: () => void): Promise<void> {
    // Solo a quien la saca: a los demás les hablaría como si fuera suya.
    const alSacar: AlSacar = (jugador, mazo, tarjeta) => { for (const [conn, id] of conectados) if (id === jugador) aCelular(conn, { t: 'carta', mazo, tarjeta }) }
    return new Promise<void>(resolver => {
      let cancelarTope: () => void = () => undefined
      const fin = (): void => { cancelarTope(); resolver() }
      cancelarTope = reloj.tras(tope, fin)
      ;(async () => animador.animar(eventos, foto, asientos, alLlegar, alSacar))().catch(() => undefined).then(fin)
    })
  }

  /** Los celulares ya pueden ver esta jugada. */
  function mostrarEnCelulares(foto: Estado, eventos: Evento[]): void {
    if (estadoActual()?.partida !== foto.partida) return // se cerró la partida mientras se animaba
    enCelulares = foto
    turno.value = foto.jugadores[foto.turno]?.id ?? null
    difundir(eventos)
  }

  /** Qué escena mira la mesa. La del final se avisa aparte: el celular dice que se acabó, sin contar quién ganó. */
  const mirando = (): AlCelular => ({ t: 'animando', jugador: enSuspenso[0] ?? '', ...(etapa === 'fin' && enSuspenso.length === 1 ? { fin: true as const } : {}), ...(relatos ? { alto: true as const } : {}) })

  function ponerPorContar(tratos: Trato[]): void {
    porContar.value = tratos
    if (!tratos.length) alContarTodo?.()
  }

  /** «¡Alto!»: la pantalla cuenta los cambios y avisa con `contado`. Si no avisa (se cerró o falló), sigue sola. */
  function narrar(cuenta: Trato[]): Promise<void> {
    return new Promise<void>(resolver => {
      const cancelarTope = reloj.tras(TOPE_RELATO * cuenta.length, () => ponerPorContar([]))
      alContarTodo = () => { alContarTodo = null; cancelarTope(); resolver() }
      ponerPorContar(cuenta)
    })
  }

  /** `escena` es lo que se anima, si no es todo; `cuenta`, los tratos que se narran antes de que empiece el turno siguiente. */
  function emitir(eventos: Evento[], escena: Evento[] = eventos, cuenta: Trato[] = []): void {
    const e = estadoActual()
    if (!e) return difundir(eventos)
    const conAnimacion = cuenta.length > 0 || eventos.some(ev => ANIMADOS.has(ev.tipo))
    // Con dados en el aire, lo que venga después también espera su turno: si no, contaría el resultado antes de verlo.
    const espera = conAnimacion || enSuspenso.length > 0
    if (!espera) mostrarEnCelulares(e, eventos)
    if (eventos.length === 0) return
    if (cuenta.length) relatos++
    if (conAnimacion) {
      const actor = eventos.flatMap(ev => ('jugador' in ev ? [ev.jugador] : []))[0] ?? ''
      enSuspenso.push(actor)
      aTodos(enSuspenso.length > 1 && !relatos ? { t: 'animando', jugador: actor } : mirando())
    } else if (espera) enSuspenso.push(enSuspenso[0]!)
    const asientos: Asiento[] = info.value.asientos
    animacionesEnCurso++
    animando.value = true
    fila = fila.then(async () => {
      let contada = !espera
      const contar = (): void => {
        if (contada) return
        contada = true
        enSuspenso.shift()
        mostrarEnCelulares(e, eventos)
        if (enSuspenso.length) aTodos(mirando())
      }
      if (!conAnimacion) contar()
      try {
        if (cuenta.length) {
          // Lo que cerró el turno se ve primero; después se cuentan los cambios y recién entonces empieza el siguiente
          const corte = escena.findIndex(ev => ev.tipo === 'turno')
          if (corte > 0) await animarConTope(escena.slice(0, corte), e, asientos)
          escena = escena.slice(corte)
          if (estadoActual()?.partida === e.partida) await narrar(cuenta)
          relatos--
        }
        // La escena avisa en cuanto se vio el resultado; los billetes y cartas que faltan ya no detienen a nadie
        await animarConTope(escena, e, asientos, contar)
      } finally {
        animacionesEnCurso--
        if (estadoActual()?.partida === e.partida) mostrado.value = animacionesEnCurso ? e : estadoActual()
        animando.value = animacionesEnCurso > 0
      }
      contar()
    })
  }

  /** Tiempo para lo que toca ahora. En el remate, el reloj es uno para todos y cada puja lo estira. */
  function tiempoPara(nuevo: Estado, antes: Estado | null): number | null {
    const f = cima(vistaDe(nuevo))
    if (f.tipo === 'fin') return null
    const { segundosSubasta, segundosPorDecision } = nuevo.config
    if (f.tipo !== 'subasta' || segundosSubasta === null) return presupuesto(segundosPorDecision)
    const previa = antes ? cima(vistaDe(antes)) : null
    const sigue = previa?.tipo === 'subasta' && previa.objeto.clase === f.objeto.clase && previa.objeto.casilla === f.objeto.casilla
    // Si se retiró a quien iba ganando, el remate empieza de nuevo
    if (!sigue || decisionMs === null || (previa.lider !== null && f.lider === null)) return segundosSubasta * 1000
    // Quien va ganando no gana tiempo por pujar, ni nadie por retirarse; sí quien junta dinero para subir.
    return f.enPie.length < previa.enPie.length ? decisionMs : Math.max(decisionMs, MINIMO_TRAS_PUJA)
  }

  function olvidarCuentos(): void {
    callados = []
    if (porContar.value.length) ponerPorContar([])
  }

  /** Cambia la partida: reinicia el reloj de decisión, anima y guarda. */
  function alCambiar(nuevo: Estado, eventos: Evento[]): void {
    const etapaAntes = etapa
    const antes = estadoSig.value
    if (antes?.partida !== nuevo.partida) olvidarCuentos()
    // Un trato entre dos que no tienen el turno se cierra sin quitarle la pantalla a quien juega
    let escena = eventos
    const cierre = eventos.find(ev => ev.tipo === 'tratoCerrado')
    if (antes && nuevo.config.tratosEnTurnoAjeno !== false && cierre?.tipo === 'tratoCerrado' && cierre.como === 'aceptado' && tratoDeOtros(antes, cierre.trato)) {
      callados.push(cierre.trato)
      escena = eventos.filter(ev => ev.tipo !== 'tratoCerrado' && ev.tipo !== 'propiedad' && ev.tipo !== 'dinero')
    }
    const cuenta = eventos.some(ev => ev.tipo === 'turno') ? callados.splice(0) : []
    // Negociar no le regala ni le quita tiempo a quien tiene el turno
    const soloTrato = (eventos[0]?.tipo === 'tratosPermitidos' || eventos[0]?.tipo === 'tratoPropuesto' || eventos[0]?.tipo === 'tratoCerrado') && antes !== null
      && JSON.stringify(faseDelTurno(antes)) === JSON.stringify(faseDelTurno(nuevo))
    if (!soloTrato) decisionMs = tiempoPara(nuevo, antes)
    relojAnunciado = decisionMs !== null
    estadoSig.value = nuevo
    etapa = cima(vistaDe(nuevo)).tipo === 'fin' ? 'fin' : 'jugando'
    emitir(eventos, escena, cuenta)
    if (etapa !== etapaAntes) avisarMesa()
    guardar()
    publicarInfo()
    refrescarLimites()
  }

  // ───────────── Reloj de decisión y de partida

  const jugandose = (): boolean => etapa === 'jugando' && !pausada && !cerrada && presentes()
  const corre = (): boolean => jugandose() && animacionesEnCurso === 0

  /** El remate con reloj no espera a un ausente, salvo que no quede nadie más. Lo demás sí. */
  function presentes(): boolean {
    const e = estadoActual()
    const f = e && cima(vistaDe(e))
    if (e && f?.tipo === 'subasta' && e.config.segundosSubasta !== null) return conectados.size > 0
    return ausentesActuales().length === 0
  }

  /** Avisa a los celulares cuando el reloj se detiene o sigue, para que su cuenta no se adelante. */
  function anunciarReloj(): void {
    const va = decisionMs !== null && corre()
    if (va === relojAnunciado) return
    relojAnunciado = va
    if (enSuspenso.length === 0) aTodos({ t: 'reloj', quedan: va ? decisionMs : null })
  }

  function tick(): void {
    const ahora = reloj.ahora()
    const dt = Math.max(0, ahora - ultimoTick)
    ultimoTick = ahora
    // 30 minutos son 30 minutos: las animaciones cuentan, pero el aviso espera a que terminen
    if (partidaMs !== null && jugandose()) partidaMs = Math.max(0, partidaMs - dt)
    if (corre()) {
      if (decisionMs !== null) decisionMs -= dt
      if (decisionMs !== null && decisionMs <= 0) venceDecision()
      if (partidaMs !== null && partidaMs <= 0) venceTiempo()
    }
    if (etapa === 'jugando' && !pausada && !cerrada && animacionesEnCurso === 0) venceTratoAparte(dt)
    anunciarReloj()
    refrescarLimites()
    if (!cerrada) cancelarTick = reloj.tras(TICK, tick)
  }

  function venceDecision(): void {
    const e = estadoActual()
    if (!e) return
    const f = cima(vistaDe(e))
    const eventos: Evento[] = []
    let nuevo = e
    // En el remate el tiempo es de todos: salen juntos quienes no van ganando. Nada más vence de a uno.
    for (const id of f.tipo === 'subasta' ? esperandoA(vistaDe(e)) : esperandoA(vistaDe(e)).slice(0, 1)) {
      if (!esperandoA(vistaDe(nuevo)).includes(id) || (f.tipo === 'subasta' && cima(vistaDe(nuevo)).tipo !== 'subasta')) break
      const accion = accionPorDefecto(vistaDe(nuevo), id)
      const r = accion && aplicar(nuevo, id, accion, azar)
      if (!r || !r.ok) continue
      nuevo = r.estado
      eventos.push(...r.eventos)
    }
    if (nuevo === e) decisionMs = tiempoPara(e, null)
    else alCambiar(nuevo, eventos)
  }

  /** Quien está en su jugada, o contestando otro, todavía no puede verlo: su tiempo empieza cuando le toca. */
  function venceTratoAparte(dt: number): void {
    const e = estadoActual()
    if (!e || !admiteTratos(faseMesa(e))) return
    const turno = deTurno(e).id
    const corren = tratosPendientes(e).filter(t => { const f = faseDe(e, t.para); return t.para !== turno && f.tipo === 'trato' && f.id === t.id })
    tratoEspera = new Map(corren.map(t => [t.id, (tratoEspera.get(t.id) ?? 0) + dt]))
    const vencido = corren.find(t => tratoEspera.get(t.id)! >= TOPE_TRATO_APARTE)
    const r = vencido && aplicar(e, vencido.para, { tipo: 'rechazarTrato', trato: vencido.id }, azar)
    if (r?.ok) alCambiar(r.estado, r.eventos)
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

  function retomarGuardada(): void {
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
    enCelulares = g.partida
    turno.value = g.partida?.jugadores[g.partida.turno]?.id ?? null
    mostrado.value = g.partida
    etapa = g.partida ? (cima(vistaDe(g.partida)).tipo === 'fin' ? 'fin' : 'jugando') : 'sala'
    pendiente = null
    guardada.value = null
    if (g.partida) seguro(() => animador.poner(g.partida as Estado, info.value.asientos))
    for (const [conn, clave] of enEspera) {
      const plaza = plazas.find(p => p.clave === clave)
      if (plaza) {
        vincular(conn, plaza)
        aCelular(conn, { t: 'bienvenido', asiento: plaza.id, clave: plaza.clave, pin: plaza.pin })
      } else aCelular(conn, { t: 'sinAsiento' })
    }
    enEspera.clear()
    relojAnunciado = false
    guardar()
    publicarInfo()
    for (const conn of llegadas) ponerAlDia(conn)
  }

  function hola(conn: string, clave: string | undefined): void {
    const plaza = clave ? plazas.find(p => p.clave === clave) : undefined
    if (!plaza) {
      // Con una partida guardada por retomar, su clave puede volver a valer: no se le dice que la olvide.
      if (clave && pendiente) {
        enEspera.set(conn, clave)
        const reciente = pendiente.cuando !== undefined && reloj.ahora() - pendiente.cuando < RECIEN
        if (reciente && guardada.value?.etapa !== 'fin' && pendiente.plazas.some(p => p.clave === clave)) return retomarGuardada()
      } else if (clave) aCelular(conn, { t: 'sinAsiento', motivo: 'Tu lugar de antes ya no está en esta mesa: empezaron otra partida o entraste desde otro celular.' })
      return ponerAlDia(conn)
    }
    const nuevo = conectados.get(conn) !== plaza.id
    vincular(conn, plaza)
    aCelular(conn, { t: 'bienvenido', asiento: plaza.id, clave: plaza.clave, pin: plaza.pin })
    if (nuevo) avisarMesa()
    ponerAlDia(conn)
  }

  function entrar(conn: string, p: Perfil): void {
    if (conectados.has(conn)) return noEntra(conn, 'Ya tienes asiento en esta mesa.')
    if (pendiente) return noEntra(conn, 'En el tablero hay una partida por continuar. Entra cuando decidan.')
    if (etapa !== 'sala') return noEntra(conn, 'La partida ya empezó. Entra con tu PIN.')
    const personas = plazas.filter(x => !x.auto)
    if (personas.length >= MAX_ASIENTOS) return noEntra(conn, 'La mesa ya tiene 8 jugadores.')
    const rev = revisarPerfil(p, personas)
    if (!rev.ok) return noEntra(conn, rev.motivo, rev.campo)
    const plaza: Plaza = {
      id: `a${siguiente++}`, ...rev.perfil, clave: aleatorio(32, BASE62), pin: aleatorio(4, DIGITOS), fallos: 0, bloqueadoHasta: 0,
    }
    plazas = [...plazas, plaza]
    acomodarAutomaticos()
    vincular(conn, plaza)
    aCelular(conn, { t: 'bienvenido', asiento: plaza.id, clave: plaza.clave, pin: plaza.pin })
    avisarMesa()
    ponerAlDia(conn)
    guardar()
  }

  /** Las personas eligen primero: el automático deja su lugar si ya no caben, y cambia de ficha, color o nombre si alguien los quiere. */
  function acomodarAutomaticos(): void {
    let sobran = plazas.length - MAX_ASIENTOS
    plazas = [...plazas].reverse().filter(p => !(p.auto && sobran-- > 0)).reverse()
    for (const p of plazas.filter(x => x.auto)) {
      const otros = plazas.filter(x => x !== p)
      if (revisarPerfil(p, otros).ok) continue
      const nuevo = perfilAutomatico(otros)
      if (nuevo) Object.assign(p, nuevo)
    }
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
    const rev = revisarPerfil(nuevo, plazas.filter(p => p.id !== plaza.id && !(p.auto && etapa === 'sala')))
    if (!rev.ok) return noEntra(conn, rev.motivo, rev.campo)
    const otroAspecto = plaza.color !== rev.perfil.color || plaza.acabado !== rev.perfil.acabado
    plaza.nombre = rev.perfil.nombre
    plaza.ficha = rev.perfil.ficha
    plaza.color = rev.perfil.color
    plaza.acabado = rev.perfil.acabado
    if (etapa === 'sala') acomodarAutomaticos()
    const e = estadoActual()
    if (e) {
      const renombrar = (x: Estado): Estado => ({ ...x, jugadores: x.jugadores.map(j => (j.id === plaza.id ? { ...j, nombre: plaza.nombre } : j)) })
      estadoSig.value = renombrar(e)
      if (mostrado.value) mostrado.value = renombrar(mostrado.value)
      if (enCelulares) enCelulares = renombrar(enCelulares)
    }
    avisarMesa()
    if (e) for (const c of conectados.keys()) ponerAlDia(c)
    // Con algo en movimiento, la ficha se repinta sola al terminar la escena
    if (otroAspecto && etapa === 'jugando' && animacionesEnCurso === 0) seguro(() => animador.poner(estadoActual()!, info.value.asientos))
    guardar()
  }

  function retomar(conn: string, asiento: string, pin: string): void {
    if (pendiente) return noEntra(conn, 'En el tablero hay una partida por continuar. Entra cuando decidan.')
    const plaza = plazas.find(p => p.id === asiento)
    if (!plaza || plaza.auto) return noEntra(conn, 'No encontramos ese asiento.', 'pin')
    // Con el código de otro no se le quita el asiento a quien está jugando. Va antes del PIN: así tampoco se puede ir probando.
    if ([...conectados].some(([otra, s]) => s === plaza.id && otra !== conn))
      return noEntra(conn, `${plaza.nombre} está jugando desde otro celular. Si eres tú, cierra el juego ahí, o toca «Liberar» junto a tu nombre en el menú de la pantalla grande.`)
    const ahora = reloj.ahora()
    if (plaza.bloqueadoHasta > ahora)
      return noEntra(conn, `Demasiados intentos. Espera ${Math.ceil((plaza.bloqueadoHasta - ahora) / 1000)} segundos.`, 'pin')
    if (pin !== plaza.pin) {
      plaza.fallos++
      if (plaza.fallos >= TOPE_PIN) { plaza.bloqueadoHasta = ahora + BLOQUEO_PIN; plaza.fallos = 0 }
      guardar() // recargar el tablero no regala intentos
      return noEntra(conn, 'PIN incorrecto.', 'pin')
    }
    plaza.fallos = 0
    plaza.clave = aleatorio(32, BASE62) // el aparato anterior deja de valer
    vincular(conn, plaza)
    aCelular(conn, { t: 'bienvenido', asiento: plaza.id, clave: plaza.clave, pin: plaza.pin })
    avisarMesa()
    ponerAlDia(conn)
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
    avisarMesa()
    guardar()
  }

  /** Una jugada: la valida el motor (con su identificador y versión) y responde a ese mismo id. */
  function jugadaDe(conn: string, s: Omit<Solicitud, 'jugador'>, gesto?: Gesto): void {
    const responder = (ok: boolean, error?: string): void => {
      aCelular(conn, error === undefined ? { t: 'respuesta', id: s.id, ok } : { t: 'respuesta', id: s.id, ok, error })
    }
    const seat = conectados.get(conn)
    const e = estadoActual()
    if (!e) return responder(false, 'No estás en la partida.')
    // Su saludo se perdió: al ver la sala en vez de la partida, el celular se identifica y repite la jugada
    if (!seat) return ponerAlDia(conn)
    if (pausada) return responder(false, 'La partida está en pausa.')
    // Quien propone todavía ve la mesa de antes de los dados: que espere a ver dónde cayeron.
    if (enSuspenso.length && s.accion.tipo === 'proponerTrato') return responder(false, 'Espera a que termine la jugada en el tablero.')
    const r = recibir(e, { ...s, jugador: seat }, azar)
    if (!r.ok) return responder(false, r.error)
    if ('repetida' in r && r.repetida) return responder(true)
    if (relatos) return responder(false, 'Espera a que el tablero termine de contar el cambio.')
    if (gesto && s.accion.tipo === 'tirar') seguro(() => animador.gesto?.(seat, gesto))
    alCambiar(r.estado, r.eventos)
    responder(true)
  }

  /** Mensajes del relevo: altas, bajas, mensajes de celulares y el apretón de manos. */
  function alRelevo(texto: string): void {
    let m: unknown
    try { m = JSON.parse(texto) } catch { return }
    if (!objeto(m)) return
    pulso.vivo(m.t === 'pulso')
    if (typeof m.llega === 'string') {
      llegadas.add(m.llega)
      publicarInfo()
      return ponerAlDia(m.llega)
    }
    if (typeof m.seva === 'string') {
      llegadas.delete(m.seva)
      enEspera.delete(m.seva)
      if (conectados.delete(m.seva)) avisarMesa()
      return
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
        enEspera.clear()
        return publicarInfo()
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
        pulso.parar()
        programarReconexion()
      },
    })
    socket = ws
    pulso.abrir()
  }

  /** La red se fue sin avisar: se reconecta ya, sin esperar a que el navegador lo note. */
  function darPorMuerta(): void {
    const viejo = socket
    if (!viejo) return
    socket = null
    programarReconexion()
    viejo.cerrar()
  }

  function programarReconexion(): void {
    conexion.value = 'caida'
    if (cerrada || cancelarReconexion) return
    const espera = Math.min(8000, 500 * 2 ** Math.min(reintento, 10))
    reintento++
    cancelarReconexion = reloj.tras(espera, () => { cancelarReconexion = null; conectar() })
  }

  /** Al volver a la pantalla o a la red: reconecta ya, o pregunta si la conexión sigue viva. */
  function alVolver(): void {
    if (cerrada) return
    if (socket) { pulso.preguntar(); return }
    cancelarReconexion?.()
    cancelarReconexion = null
    reintento = 0
    conectar()
  }
  const alVisible = (): void => { if (document.visibilityState === 'visible') alVolver() }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alVisible)
  if (typeof window !== 'undefined') window.addEventListener('online', alVolver)
  const dejarDeVigilarRed = alCambiarDeRed(alVolver)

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
    turno,
    porContar,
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

    contado(id) {
      if (porContar.value.some(t => t.id === id)) ponerPorContar(porContar.value.filter(t => t.id !== id))
    },

    liberar(id) {
      const plaza = plazas.find(p => p.id === id)
      if (!plaza) return
      plaza.clave = aleatorio(32, BASE62)
      plaza.pin = aleatorio(4, DIGITOS)
      plaza.fallos = 0
      plaza.bloqueadoHasta = 0
      for (const [conn, s] of conectados) {
        if (s === id) { conectados.delete(conn); aCelular(conn, { t: 'fuera', motivo: 'Liberaron tu asiento en la pantalla grande. Ahí está tu código nuevo.' }) }
      }
      avisarMesa()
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
      anunciarReloj()
      avisarMesa()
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

    sentarAutomatico() {
      if (etapa !== 'sala') return 'La partida ya empezó.'
      const p = plazas.length < MAX_ASIENTOS ? perfilAutomatico(plazas) : null
      if (!p) return 'La sala ya tiene 8 jugadores.'
      plazas = [...plazas, { id: `a${siguiente++}`, ...p, clave: aleatorio(32, BASE62), pin: aleatorio(4, DIGITOS), fallos: 0, bloqueadoHasta: 0, auto: true }]
      avisarMesa()
      guardar()
      return null
    },

    jugarAutomatico(id, accion) {
      const e = estadoActual()
      if (!e || etapa !== 'jugando' || pausada || relatos || !plazas.some(p => p.id === id && p.auto)) return false
      const r = aplicar(e, id, accion, azar)
      if (r.ok) alCambiar(r.estado, r.eventos)
      return r.ok
    },

    retirar(id) {
      const e = estadoActual()
      if (!e) return
      const r: Resultado = retirarJugador(e, id)
      if (r.ok) alCambiar(r.estado, r.eventos)
    },

    acabar() {
      const e = estadoActual()
      if (!e) return
      const r = acabarPartida(e)
      if (!r.ok) return
      pausada = false
      alCambiar(r.estado, r.eventos)
    },

    otraPartida() {
      olvidarCuentos()
      estadoSig.value = null
      mostrado.value = null
      enCelulares = null
      turno.value = null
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
      pulso.parar()
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', alVisible)
      if (typeof window !== 'undefined') window.removeEventListener('online', alVolver)
      dejarDeVigilarRed()
      socket?.cerrar()
      socket = null
      conexion.value = 'caida'
    },

    retomarGuardada,

    descartarGuardada() {
      pendiente = null
      guardada.value = null
      plazas = []
      estadoSig.value = null
      mostrado.value = null
      enCelulares = null
      turno.value = null
      etapa = 'sala'
      pausada = false
      decisionMs = null
      partidaMs = null
      seguro(() => almacen.borrar())
      for (const conn of enEspera.keys()) aCelular(conn, { t: 'sinAsiento', motivo: 'En la pantalla grande empezaron otra partida.' })
      enEspera.clear()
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
