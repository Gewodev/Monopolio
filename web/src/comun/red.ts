import { signal, type Signal } from '@preact/signals'
import { cima, type Accion, type Evento, type NombreMazo, type Opcion, type Vista } from '@soles/motor'
import type { AlCelular, DelCelular, EstadoConexion, Gesto, InfoSala, Mando, MesaCelular, Perfil } from './contrato.ts'
import { olvidarMesa, recordarMesa } from './memoria.ts'
import { alCambiarDeRed, crearPulso } from './pulso.ts'

/** Transporte mínimo, igual que en el tablero. Los eventos llegan después de que `abrir` devuelve el socket. */
export interface Socket { enviar(texto: string): void; cerrar(): void }
export interface EventosSocket { abierto(): void; mensaje(texto: string): void; cerrado(): void }
export type Abridor = (url: string, eventos: EventosSocket) => Socket
export interface Almacen { leer(): string | null; escribir(texto: string): void; borrar(): void }
export interface Reloj { ahora(): number; tras(ms: number, fn: () => void): () => void }

export interface OpcionesCelular {
  abrir?: Abridor
  /** Guarda clave, PIN y asiento de esta sala. Por defecto, localStorage. */
  almacen?: Almacen
  reloj?: Reloj
  url?: string
  /** Hasta cuánto esperar la respuesta del tablero antes de reenviar o rendirse. */
  tiempoRespuesta?: number
  /** Cuántas veces reenviar una jugada con el mismo identificador. */
  reenvios?: number
}

type Resultado = { ok: true } | { ok: false; motivo: string; campo?: string }
type Estado = EstadoConexion | 'sinTablero' | 'salaNoExiste' | 'lleno' | 'fuera'

const TOPE_SALA = 10_000
const TOPE_VIGILANCIA = 2_500
/** Lo que se espera antes de repetir un saludo que el tablero no contestó. */
const REPETIR_SALUDO = 1_000
const ESPERA_MAX = 4_000
const BASE_RECONEXION = 500
/** Más despacio si la mesa no existe: ocho celulares insistiendo parecerían alguien probando códigos. */
const ESPERA_SIN_MESA = 8_000
/** Pasado este rato sin mesa se busca todavía más despacio, pero no se deja de buscar. */
const RATO_SIN_MESA = 2 * 60_000
const ESPERA_LARGA = 20_000

interface Sesion { clave: string; pin: string; yo: string; /** La última vez que se vio, la partida había terminado. */ fin?: boolean }

const relojReal: Reloj = {
  ahora: () => Date.now(),
  tras: (ms, fn) => { const id = setTimeout(fn, ms); return () => clearTimeout(id) },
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
const nuevoId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('')
const objeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** El celular visto por sus pantallas. La clave de la sala queda en el celular; el tablero decide todo. */
export function crearMesaCelular(sala: string, op: OpcionesCelular = {}): MesaCelular {
  const abrir = op.abrir ?? abrirWebSocket
  const reloj = op.reloj ?? relojReal
  const tiempoRespuesta = op.tiempoRespuesta ?? 2_000
  const reenvios = op.reenvios ?? 6
  const url = op.url ?? urlDelRelevo()
  const almacen = op.almacen ?? almacenDeSala(sala)

  let sesion: Sesion | null = leerSesion(almacen.leer())
  let socket: Socket | null = null
  let tableroPresente = false
  let expulsado = false
  let cerrada = false
  let reintento = 0
  let sinMesaDesde: number | null = null
  let cancelarReconexion: (() => void) | null = null
  let ultimoMensaje = 0
  let saludadoEn = 0
  let cancelarVigilancia: (() => void) | null = null
  const pulso = crearPulso({ reloj, enviar: () => enviarRelevo({ t: 'pulso' }), alMorir: () => darPorMuerta() })
  /** Mensajes de sala (entrar, perfil, retomar) que esperan a que el tablero esté conectado. */
  let enCola: object[] = []
  /** Solo una jugada en vuelo: su identificador se reenvía tal cual. */
  let enJuego: { id: string; mensaje: object; resolver: (r: { ok: boolean; error?: string }) => void; cancelar: () => void; reenvios: number } | null = null
  /** Respuesta esperada a entrar, retomar o perfil. */
  let esperandoSala: { tipo: 'entrar' | 'retomar' | 'perfil'; cambios?: Partial<Perfil> | undefined; resolver: (r: Resultado) => void; cancelar: () => void } | null = null
  const doc = typeof document !== 'undefined' ? document : null
  const oyentes = new Set<(eventos: Evento[], vista: Vista) => void>()
  const negados = new Set<(motivo: string) => void>()
  const saludos = new Set<(de: string, i: number) => void>()

  const conexion = signal<Estado>('conectando')
  const motivoFuera = signal<string | null>(null)
  const espera: Signal<MesaCelular['espera']['value']> = signal(null)
  const info = signal<InfoSala | null>(null)
  const yo = signal<string | null>(sesion?.yo ?? null)
  const pin = signal<string | null>(sesion?.pin ?? null)
  const vista = signal<Vista | null>(null)
  const opciones = signal<Opcion[]>([])
  const esperando = signal<string[]>([])
  const vence = signal<number | null>(null)
  const animando = signal<string | null>(null)
  const acabando = signal(false)
  const contando = signal(false)
  const sacadas = signal<readonly { mazo: NombreMazo; tarjeta: string }[]>([])
  const enviando = signal(false)

  function guardarSesion(s: Sesion): void {
    sesion = s
    yo.value = s.yo
    pin.value = s.pin
    try { almacen.escribir(JSON.stringify(s)) } catch { /* sin almacén: se pedirá el PIN si hace falta */ }
  }
  function olvidarSesion(): void {
    sesion = null
    yo.value = null
    pin.value = null
    try { almacen.borrar() } catch { /* nada que borrar */ }
  }

  const listo = (): boolean => socket !== null && tableroPresente

  function enviarRelevo(m: object): void {
    socket?.enviar(JSON.stringify(m))
  }

  /** Dice al tablero de quién es este celular. */
  function saludar(): void {
    saludadoEn = reloj.ahora()
    enviarRelevo({ t: 'hola', clave: sesion?.clave })
  }

  /** Manda al tablero, o lo deja en cola hasta que vuelva. */
  function enviarTablero(m: object): void {
    if (listo()) enviarRelevo(m)
    else enCola.push(m)
  }

  function enviarJugada(): void {
    if (enJuego && listo()) enviarRelevo(enJuego.mensaje)
  }

  function cerrarJugada(r: { ok: boolean; error?: string }): void {
    if (!enJuego) return
    enJuego.cancelar()
    const { resolver } = enJuego
    enJuego = null
    enviando.value = false
    resolver(r)
  }

  function armarJugada(): void {
    if (!enJuego) return
    enJuego.cancelar()
    enJuego.cancelar = reloj.tras(tiempoRespuesta, () => {
      if (!enJuego) return
      if (enJuego.reenvios < reenvios) {
        enJuego.reenvios++
        pulso.preguntar() // si la conexión murió, se sabe en segundos y la jugada sale por la nueva
        enviarJugada()
        armarJugada()
        return
      }
      cerrarJugada({ ok: false, error: 'El tablero no respondió a tiempo. Revisa el Wi-Fi e intenta de nuevo.' })
    })
  }

  function cerrarEsperaSala(r: Resultado): void {
    if (!esperandoSala) return
    esperandoSala.cancelar()
    const { resolver } = esperandoSala
    esperandoSala = null
    resolver(r)
  }

  /** El perfil pedido ya está en la mesa. Otros avisos pueden llegar antes: que alguien entró no dice que el cambio valió. */
  function siPerfilListo(asientos: InfoSala['asientos']): void {
    if (esperandoSala?.tipo !== 'perfil') return
    const mio = asientos.find(a => a.id === yo.value), c = esperandoSala.cambios
    if (!mio || !c) return
    const limpio = c.nombre?.normalize('NFC').replace(/\s+/g, ' ').trim()
    if ((limpio ?? mio.nombre) === mio.nombre && (c.ficha ?? mio.ficha) === mio.ficha && (c.color ?? mio.color) === mio.color && (c.acabado ?? mio.acabado) === mio.acabado)
      cerrarEsperaSala({ ok: true })
  }

  function esperarSala(tipo: 'entrar' | 'retomar' | 'perfil', m: object, cambios?: Partial<Perfil>): Promise<Resultado> {
    if (esperandoSala) return Promise.resolve({ ok: false, motivo: 'Espera un momento, aún se está enviando.' })
    // Quien fue expulsado o se quedó sin conexión vuelve a conectarse para retomar con su PIN.
    if (!socket && !cerrada) {
      expulsado = false
      cancelarReconexion?.()
      cancelarReconexion = null
      reintento = 0
      conectar()
    }
    return new Promise<Resultado>(resolver => {
      esperandoSala = { tipo, cambios, resolver, cancelar: () => undefined }
      esperandoSala.cancelar = reloj.tras(TOPE_SALA, () => {
        enCola = enCola.filter(x => x !== m) // lo que ya se dio por perdido no debe salir solo cuando vuelva la red
        cerrarEsperaSala({ ok: false, motivo: 'El tablero no respondió. Intenta de nuevo.' })
      })
      enviarTablero(m)
    })
  }

  function alMensajeTablero(m: AlCelular): void {
    switch (m.t) {
      case 'sala':
        // Tengo asiento y esta mesa no lo conoce: se recargó y aún no tocan «Continuar». Lo que se veía sigue ahí.
        // Si de verdad lo perdí, el tablero contesta «sinAsiento» al saludo.
        if (sesion && m.info.etapa === 'sala' && !m.info.asientos.some(a => a.id === sesion?.yo)) {
          conexion.value = 'sinTablero'
          espera.value = 'continuar'
          return
        }
        espera.value = null
        if (conexion.value === 'sinTablero') conexion.value = 'lista'
        info.value = m.info
        if (sesion && m.info.etapa !== 'sala') {
          // Tengo asiento y el tablero no me reconoce: el saludo no le llegó. Sin insistir, mi turno quedaría trabado.
          if (reloj.ahora() - saludadoEn >= REPETIR_SALUDO) saludar()
          // Al reconectar en plena partida, el tablero avisa antes de reconocer la clave: lo que se veía sigue en pantalla.
          if (vista.value) return
        }
        vista.value = null
        opciones.value = []
        esperando.value = []
        siPerfilListo(m.info.asientos)
        return
      case 'mesa':
        info.value = m.info
        if (m.info.pausada) vence.value = null
        siPerfilListo(m.info.asientos)
        return
      case 'reloj':
        vence.value = m.quedan === null ? null : reloj.ahora() + m.quedan
        return
      case 'sinAsiento':
        olvidarSesion()
        motivoFuera.value = m.motivo ?? 'Tu lugar de antes ya no está en esta mesa.'
        conexion.value = 'lista'
        espera.value = null
        vista.value = null
        cerrarJugada({ ok: false, error: 'Ya no tienes asiento en esta mesa.' })
        return
      case 'bienvenido':
        guardarSesion({ clave: m.clave, pin: m.pin, yo: m.asiento })
        expulsado = false
        motivoFuera.value = null
        espera.value = null
        conexion.value = 'lista'
        cerrarEsperaSala({ ok: true })
        enviarJugada() // la que se pidió antes de ser reconocido; si ya llegó, el tablero sabe que es la misma
        return
      case 'noEntra':
        cerrarEsperaSala(m.campo ? { ok: false, motivo: m.motivo, campo: m.campo } : { ok: false, motivo: m.motivo })
        return
      case 'estado': {
        const quedan = m.quedan
        const fin = cima(m.vista).tipo === 'fin'
        if (sesion && fin !== !!sesion.fin) guardarSesion({ clave: sesion.clave, pin: sesion.pin, yo: sesion.yo, ...(fin ? { fin } : {}) })
        vista.value = m.vista
        opciones.value = m.opciones
        esperando.value = m.esperando
        vence.value = quedan === null ? null : reloj.ahora() + quedan
        animando.value = null
        acabando.value = false
        contando.value = false
        for (const cb of oyentes) cb(m.eventos, m.vista)
        sacadas.value = [] // después: quien escucha necesita saber qué cartas ya mostró
        return
      }
      case 'animando':
        animando.value = m.jugador
        acabando.value = m.fin === true
        contando.value = m.alto === true
        return
      case 'carta':
        sacadas.value = [...sacadas.value, { mazo: m.mazo, tarjeta: m.tarjeta }]
        return
      case 'respuesta':
        if (enJuego?.id === m.id) cerrarJugada(m.ok ? { ok: true } : { ok: false, error: m.error ?? 'El tablero rechazó la jugada.' })
        return
      case 'saludo':
        for (const cb of saludos) cb(m.de, m.i)
        return
      case 'mandoNo':
        for (const cb of negados) cb(m.motivo)
        return
      case 'fuera':
        expulsado = true
        motivoFuera.value = m.motivo
        olvidarSesion()
        vista.value = null
        cerrarJugada({ ok: false, error: m.motivo })
        conexion.value = 'fuera'
        socket?.cerrar()
        return
    }
  }

  /** Mensajes del relevo: presencia del tablero, errores de sala, y lo que reenvía el tablero. */
  function alRelevo(texto: string): void {
    ultimoMensaje = reloj.ahora()
    let m: unknown
    try { m = JSON.parse(texto) } catch { return }
    if (!objeto(m) || typeof m.t !== 'string') return
    pulso.vivo(m.t === 'pulso')
    switch (m.t) {
      case 'pulso': return
      case 'conectado':
        tableroPresente = true
        sinMesaDesde = null
        espera.value = null
        conexion.value = 'lista'
        reintento = 0
        saludar()
        for (const m2 of enCola.splice(0)) enviarRelevo(m2)
        enviarJugada()
        return
      case 'sinTablero':
        tableroPresente = false
        conexion.value = 'sinTablero'
        espera.value = sesion?.fin ? 'terminada' : 'cerrado'
        return
      case 'salaNoExiste':
        tableroPresente = false
        sinMesaDesde ??= reloj.ahora()
        // Con asiento, el código estaba bien: es la pantalla grande la que falta. Se la espera sin pedir nada de nuevo.
        conexion.value = sesion ? 'sinTablero' : 'salaNoExiste'
        espera.value = !sesion ? 'codigo' : sesion.fin ? 'terminada' : 'cerrado'
        socket?.cerrar()
        return
      case 'lleno':
        tableroPresente = false
        conexion.value = 'lleno'
        socket?.cerrar()
        return
      default:
        alMensajeTablero(m as unknown as AlCelular)
    }
  }

  function conectar(): void {
    if (cerrada || expulsado) return
    tableroPresente = false
    const ws: Socket = abrir(url, {
      abierto() {
        if (socket !== ws) return
        ws.enviar(JSON.stringify({ t: 'entrar', sala }))
      },
      mensaje(t) { if (socket === ws) alRelevo(t) },
      cerrado() {
        if (socket !== ws) return
        alCaer()
      },
    })
    socket = ws
    pulso.abrir()
  }

  function alCaer(): void {
    socket = null
    tableroPresente = false
    pulso.parar()
    cancelarVigilancia?.()
    cancelarVigilancia = null
    programarReconexion()
  }

  /** La red se fue sin avisar: no se espera a que el navegador lo note, que puede tardar un minuto. */
  function darPorMuerta(): void {
    const viejo = socket
    if (!viejo) return
    alCaer()
    viejo.cerrar()
  }

  function programarReconexion(): void {
    if (cerrada || expulsado || cancelarReconexion) return
    if (sinMesaDesde === null && conexion.value !== 'lleno') conexion.value = 'caida'
    const pausa = Math.min(sinMesaDesde === null ? ESPERA_MAX : reloj.ahora() - sinMesaDesde < RATO_SIN_MESA ? ESPERA_SIN_MESA : ESPERA_LARGA, BASE_RECONEXION * 2 ** Math.min(reintento, 10))
    reintento++
    cancelarReconexion = reloj.tras(pausa, () => {
      cancelarReconexion = null
      // Con la pantalla apagada no se insiste: gasta batería y nadie mira. Al encenderla vuelve al instante.
      if (doc?.visibilityState !== 'hidden') conectar()
    })
  }

  /** Al volver a la pantalla o a la red: reconecta ya, o comprueba que la conexión viva de verdad. */
  function alVolver(): void {
    if (cerrada || expulsado) return
    if (!socket) {
      cancelarReconexion?.()
      cancelarReconexion = null
      reintento = 0
      conectar()
      return
    }
    if (!listo()) return // ya se está reconectando: el «conectado» traerá el saludo
    const enviadoEn = reloj.ahora()
    saludar()
    cancelarVigilancia?.()
    cancelarVigilancia = reloj.tras(TOPE_VIGILANCIA, () => {
      cancelarVigilancia = null
      if (ultimoMensaje >= enviadoEn) return
      reintento = 0
      darPorMuerta()
    })
  }

  // Al volver a la pantalla o a la red, sin esperar al siguiente intento.
  const ventana = typeof window !== 'undefined' ? window : null
  const alVisible = (): void => { if (doc?.visibilityState === 'visible') alVolver() }
  doc?.addEventListener('visibilitychange', alVisible)
  ventana?.addEventListener('online', alVolver)
  const dejarDeVigilarRed = alCambiarDeRed(alVolver)

  conectar()

  return {
    conexion,
    motivoFuera,
    espera,
    info,
    yo,
    pin,
    vista,
    opciones,
    esperando,
    vence,
    animando,
    acabando,
    contando,
    sacadas,
    enviando,

    alPasar(cb) {
      oyentes.add(cb)
      return () => { oyentes.delete(cb) }
    },

    entrar(p: Perfil): Promise<Resultado> {
      return esperarSala('entrar', { t: 'entrar', ...p } satisfies DelCelular)
    },

    perfil(p: Partial<Perfil>): Promise<Resultado> {
      return esperarSala('perfil', { t: 'perfil', ...p } satisfies DelCelular, p)
    },

    retomar(asiento: string, codigoPin: string): Promise<Resultado> {
      return esperarSala('retomar', { t: 'retomar', asiento, pin: codigoPin } satisfies DelCelular)
    },

    jugar(a: Accion, gesto?: Gesto): Promise<{ ok: boolean; error?: string }> {
      if (enJuego) return Promise.resolve({ ok: false, error: 'Ya hay una jugada en camino.' })
      const v = vista.value
      if (!v || !yo.value) return Promise.resolve({ ok: false, error: 'Todavía no estás en la partida.' })
      const id = nuevoId()
      return new Promise(resolver => {
        enJuego = {
          id,
          mensaje: { t: 'jugada', s: { partida: v.partida, id, version: v.version, accion: a }, ...(gesto ? { gesto } : {}) } satisfies DelCelular,
          resolver,
          cancelar: () => undefined,
          reenvios: 0,
        }
        enviando.value = true
        armarJugada()
        enviarJugada()
      })
    },

    mandar(m: Mando) {
      if (listo()) enviarRelevo({ t: 'mando', m } satisfies DelCelular)
    },

    saludar(i) {
      if (listo()) enviarRelevo({ t: 'saludo', i } satisfies DelCelular)
    },

    alSaludar(cb) {
      saludos.add(cb)
      return () => { saludos.delete(cb) }
    },

    alNegar(cb) {
      negados.add(cb)
      return () => { negados.delete(cb) }
    },

    salir() {
      if (sesion && vista.value) {
        if (listo()) enviarRelevo({ t: 'salir' } satisfies DelCelular)
        cerrarJugada({ ok: false, error: 'Saliste de la mesa.' })
        expulsado = true
        motivoFuera.value = null
        conexion.value = 'fuera'
        cancelarReconexion?.()
        cancelarReconexion = null
        socket?.cerrar()
        return
      }
      if (sesion) enviarTablero({ t: 'salir' } satisfies DelCelular)
      olvidarSesion()
      vista.value = null
    },

    reintentar() {
      if (cerrada) return
      expulsado = false
      const viejo = socket
      if (viejo) { alCaer(); viejo.cerrar() }
      cancelarReconexion?.()
      cancelarReconexion = null
      reintento = 0
      if (conexion.value !== 'sinTablero') conexion.value = 'caida'
      conectar()
    },

    cerrar() {
      cerrada = true
      cancelarReconexion?.()
      cancelarVigilancia?.()
      pulso.parar()
      cerrarJugada({ ok: false, error: 'Se cerró la conexión.' })
      cerrarEsperaSala({ ok: false, motivo: 'Se cerró la conexión.' })
      socket?.cerrar()
      socket = null
      doc?.removeEventListener('visibilitychange', alVisible)
      ventana?.removeEventListener('online', alVolver)
      dejarDeVigilarRed()
      conexion.value = 'caida'
    },
  }
}

/** Sesión guardada de una sala. Lo que no encaja se descarta. */
function leerSesion(texto: string | null): Sesion | null {
  if (!texto) return null
  try {
    const d: unknown = JSON.parse(texto)
    if (!objeto(d)) return null
    if (typeof d.clave !== 'string' || typeof d.pin !== 'string' || typeof d.yo !== 'string') return null
    return { clave: d.clave, pin: d.pin, yo: d.yo, ...(d.fin === true ? { fin: true } : {}) }
  } catch {
    return null
  }
}

function almacenDeSala(sala: string): Almacen {
  const clave = `soles.sala.${sala}`
  return {
    leer: () => { try { return localStorage.getItem(clave) } catch { return null } },
    escribir: t => { recordarMesa(sala); localStorage.setItem(clave, t) },
    borrar: () => { olvidarMesa(sala); localStorage.removeItem(clave) },
  }
}

function urlDelRelevo(): string {
  const p = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${p}//${location.host}/ws`
}
