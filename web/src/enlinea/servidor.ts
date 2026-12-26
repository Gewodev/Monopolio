import { type Azar, type Config, cima, decidir, deTurno, esperandoA, tratosPendientes } from '@soles/motor'
import { z } from 'zod'
import type { AlCelular, Animador, InfoSala, Mando } from '../comun/contrato.ts'
import { SALUDOS } from '../comun/saludos.ts'
import { crearMesaTablero, type EventosSocket, type MesaTableroRecuperable, type Reloj } from '../tablero/anfitrion.ts'
import { duracionDe } from './ritmo.ts'

/**
 * Salas en línea. Aquí no hay pantalla grande: el mismo anfitrión que en casa corre en el tablero corre en el servidor,
 * así que la partida no depende de ningún celular. Quien creó la sala solo manda en ella, y ese mando puede pasar a otro.
 * Lo usan el relevo de Node y el de Cloudflare: nada de aquí toca la red ni el disco directamente.
 */

/** Dónde sobrevive una sala si el servidor se reinicia. Todo es inmediato, y puede fallar sin detener el juego. */
export interface Deposito {
  leer(sala: string): string | null
  escribir(sala: string, texto: string): void
  borrar(sala: string): void
  /** Borra lo que nadie toca desde antes de esa hora. */
  limpiar(antesDe: number): void
}
export interface Conexion { mensaje(m: unknown): void; irse(): void }

const MAX_SALAS = 200, MAX_CELULARES = 16, MAX_SALAS_POR_IP = 12
/** Una sala sin nadie se duerme: queda guardada y despierta cuando alguien vuelve. */
const SUENO = 60_000
/** Sala recién creada a la que nadie entró, y sala dormida que no se guardó. */
const VACIA = 10 * 60_000
export const GUARDA = 24 * 60 * 60_000
/** Lo que se espera a un anfitrión sin conexión antes de pasar el mando: en la sala apura más que jugando. */
const ESPERA_ANFITRION = { sala: 15_000, jugando: 30_000, fin: 15_000 } as const
/** Lo que se espera a quien tiene que decidir y no está; si sigue sin volver, las siguientes veces se espera menos. */
const ESPERA_AUSENTE = 45_000, ESPERA_REINCIDENTE = 8_000
const RONDA = 1_000, TOPE_GUARDADO = 1_500
/** Rondas que un jugador automático se toma para contestar un cambio, y las que espera a que le contesten el suyo. */
const PIENSA_TRATO = 3, AGUANTA_TRATO = 25
/** Rondas de juego antes de volver a pedir el mismo terreno. */
const NO_INSISTE = 4
const PAUSA_SALUDO = 1_200

const asiento = z.string().max(32)
const opcion = <T extends number | null>(...xs: T[]) => z.union(xs.map(x => z.literal(x)) as never) as unknown as z.ZodType<T>
/** Solo valores que la sala ofrece: con otros, la partida podría no tener sentido. */
const esquemaConfig = z.strictObject({
  inicial: opcion(1000, 1300, 1600, 2000, 2500),
  vuelta: opcion(100, 150, 200, 300),
  segundosPorDecision: opcion(null, 30, 45, 60, 90),
  segundosSubasta: opcion(null, 15, 20, 30, 45),
  limiteMinutos: opcion(null, 30, 45, 60, 90, 120),
  subastas: z.boolean(), pozoMirador: z.boolean(), tratosEnTurnoAjeno: z.boolean(),
}).partial()
const esquemaMando = z.discriminatedUnion('que', [
  z.strictObject({ que: z.literal('configurar'), cambios: esquemaConfig }),
  z.strictObject({ que: z.enum(['sumar', 'empezar', 'acabar', 'otra', 'abandonar']) }),
  z.strictObject({ que: z.literal('pausar'), si: z.boolean() }),
  z.strictObject({ que: z.enum(['jugarPor', 'retirar', 'sacar', 'ceder']), asiento }),
])
const esquemaGuardado = z.object({ v: z.literal(1), anfitrion: z.string().nullable(), mesa: z.string().nullable(), victorias: z.record(z.string(), z.int()).default({}), contada: z.string().nullable().default(null) })
type Previo = Omit<z.infer<typeof esquemaGuardado>, 'v'>

/** En casa estos avisos hablan de la pantalla grande; en línea no la hay. */
const EN_LINEA: readonly [RegExp, string][] = [
  [/ Si eres tú, cierra el juego ahí, o toca «Liberar».*$/, ' Si eres tú, cierra el juego ahí y vuelve a intentar.'],
  [/Espera a que termine la jugada en el tablero\./, 'Espera a que termine la jugada.'],
  [/Espera a que el tablero termine de contar el cambio\./, 'Espera un momento: se está cerrando un cambio.'],
  [/El anfitrión te sacó de la mesa\./, 'El anfitrión te sacó de la sala.'],
  [/ en esta mesa: empezaron otra partida o entraste desde otro celular\./, ' en esta sala: empezaron otra partida o entraste desde otro celular.'],
]
const paraLinea = (texto: string): string => EN_LINEA.reduce((t, [de, a]) => t.replace(de, a), texto)

interface Dependencias { deposito: Deposito; reloj: Reloj; azar?: Azar | undefined }
const seguro = (fn: () => void): void => { try { fn() } catch (x) { console.error('Sala en línea:', x) } }

class SalaEnLinea {
  readonly codigo: string
  readonly ip: string
  vacioDesde: number
  private d: Dependencias
  private mesa: MesaTableroRecuperable | null = null
  private relevo: EventosSocket | null = null
  private celulares = new Map<string, (texto: string) => void>()
  /** Conexión -> asiento, tal como lo confirma la mesa. */
  private asientos = new Map<string, string>()
  private anfitrion: string | null = null
  private guardado: string | null = null
  private porGuardar: (() => void) | null = null
  private ronda: (() => void) | null = null
  private sinAnfitrion = 0
  private ausente = { quien: '', ms: 0 }
  private faltones = new Set<string>()
  /** Partidas ganadas por asiento, y la última que ya se sumó. */
  private victorias: Record<string, number> = {}
  private contada: string | null = null
  private automatico = { quien: '', rondas: 0, propuesta: 0 }
  /** Ronda en que un automático pidió cada terreno. */
  private pedidos = new Map<string, number>()
  private saludos = new Map<string, number>()

  constructor(codigo: string, ip: string, d: Dependencias, previo: Previo | null) {
    this.codigo = codigo
    this.ip = ip
    this.d = d
    this.vacioDesde = d.reloj.ahora()
    if (previo) { this.anfitrion = previo.anfitrion; this.guardado = previo.mesa; this.victorias = previo.victorias; this.contada = previo.contada }
  }

  get gente(): number { return this.celulares.size }

  /** Enciende la mesa con lo guardado. El «relevo» que ve la mesa es esta misma sala. */
  private despertar(): MesaTableroRecuperable {
    if (this.mesa) return this.mesa
    // Lo que se vio sigue corriendo en cada celular: aquí solo se cuenta el tiempo, para que el reloj de decidir no corra mientras.
    const animador: Animador = {
      poner: () => undefined,
      animar: (eventos, _despues, _asientos, alLlegar) => {
        alLlegar?.()
        const ms = duracionDe(eventos)
        return ms ? new Promise(r => { this.d.reloj.tras(ms, r) }) : Promise.resolve()
      },
    }
    const mesa = crearMesaTablero({
      url: 'sala', sinPulso: true, animador, reloj: this.d.reloj, ...(this.d.azar ? { azar: this.d.azar } : {}),
      almacen: { leer: () => this.guardado, escribir: t => { this.guardado = t; this.guardar() }, borrar: () => { this.guardado = null; this.guardar() } },
      abrir: (_url, ev) => {
        this.relevo = ev
        return { enviar: t => this.deLaMesa(JSON.parse(t) as Record<string, unknown>), cerrar: () => undefined }
      },
    })
    this.mesa = mesa
    this.relevo!.abierto()
    this.aLaMesa({ t: 'abierta', sala: this.codigo, clave: 'en-el-servidor', ips: [] })
    if (mesa.guardada.value) mesa.retomarGuardada()
    else mesa.configurar({ segundosPorDecision: 90 }) // sin nadie en la mesa para apurarlo, un distraído detendría a todos
    this.rondar()
    return mesa
  }

  private aLaMesa(m: object): void { this.relevo?.mensaje(JSON.stringify(m)) }

  /** Lo que la mesa quiere decir a los celulares. */
  private deLaMesa(sobre: Record<string, unknown>): void {
    if (typeof sobre.a !== 'string') return
    const m = sobre.m as AlCelular
    if (sobre.a !== '*') {
      if (m.t === 'bienvenido') {
        this.asientos.set(sobre.a, m.asiento)
        // El primero en sentarse es quien creó la sala
        if (!this.anfitrion) this.nombrar(m.asiento)
      } else if (m.t === 'fuera' || m.t === 'sinAsiento') this.asientos.delete(sobre.a)
    }
    if (m.t === 'sala' || m.t === 'mesa') m.info = this.conMando(m.info)
    else if (m.t === 'fuera' || m.t === 'noEntra' || m.t === 'sinAsiento') { if (m.motivo) m.motivo = paraLinea(m.motivo) }
    else if (m.t === 'respuesta' && m.error) m.error = paraLinea(m.error)
    const texto = JSON.stringify(m)
    if (sobre.a === '*') for (const enviar of this.celulares.values()) enviar(texto)
    else this.celulares.get(sobre.a)?.(texto)
  }
  private conMando = (info: InfoSala): InfoSala => ({
    ...info, anfitrion: this.anfitrion, victorias: this.victorias,
    ...(this.ausente.quien ? { ausente: { quien: this.ausente.quien, quedan: Math.max(0, this.tope(this.ausente.quien) - this.ausente.ms) } } : {}),
  })
  private tope = (id: string): number => (this.faltones.has(id) ? ESPERA_REINCIDENTE : ESPERA_AUSENTE)

  private nombrar(id: string | null): void {
    if (this.anfitrion === id) return
    this.anfitrion = id
    this.sinAnfitrion = 0
    this.guardar()
    this.avisar()
  }
  /** Todos ven quién manda ahora. */
  private avisar(): void {
    if (!this.mesa) return
    const info = this.conMando(this.mesa.info.value)
    const texto = JSON.stringify({ t: info.etapa === 'sala' ? 'sala' : 'mesa', info })
    for (const enviar of this.celulares.values()) enviar(texto)
  }

  entrar(id: string, enviar: (texto: string) => void): void {
    this.despertar()
    this.celulares.set(id, enviar)
    enviar(JSON.stringify({ t: 'conectado' }))
    this.aLaMesa({ llega: id })
  }

  mensaje(id: string, m: unknown): void {
    if (!this.celulares.has(id)) return
    if (typeof m === 'object' && m !== null && (m as { t?: unknown }).t === 'mando') {
      const leido = esquemaMando.safeParse((m as { m?: unknown }).m)
      if (leido.success) this.mando(id, leido.data as Mando)
      return
    }
    if ((m as { t?: unknown } | null)?.t === 'saludo') return this.saludo(id, (m as { i?: unknown }).i)
    const seVa = (m as { t?: unknown } | null)?.t === 'salir' ? this.asientos.get(id) : undefined
    this.aLaMesa({ de: id, m })
    // Quien se despide no va a volver enseguida: su mando pasa ya
    if (seVa) { this.asientos.delete(id); if (seVa === this.anfitrion) this.relevar() }
  }

  private saludo(conn: string, i: unknown): void {
    const de = this.asientos.get(conn), ahora = this.d.reloj.ahora()
    if (!de || typeof i !== 'number' || !SALUDOS[i] || ahora - (this.saludos.get(de) ?? -PAUSA_SALUDO) < PAUSA_SALUDO) return
    this.saludos.set(de, ahora)
    const texto = JSON.stringify({ t: 'saludo', de, i })
    for (const enviar of this.celulares.values()) enviar(texto)
  }

  irse(id: string): void {
    if (!this.celulares.delete(id)) return
    this.asientos.delete(id)
    this.aLaMesa({ seva: id })
    if (this.celulares.size === 0) this.vacioDesde = this.d.reloj.ahora()
  }

  /** El mando pasa a quien lleva más tiempo sentado y está conectado. Si no hay nadie, espera al primero que vuelva. */
  private relevar(): void {
    const mesa = this.mesa
    if (!mesa) return
    const jugando = mesa.estado.value?.jugadores.filter(j => j.activo).map(j => j.id)
    const presentes = mesa.info.value.asientos.filter(a => a.conectado && !a.auto && a.id !== this.anfitrion)
    const nuevo = presentes.find(a => jugando?.includes(a.id)) ?? presentes[0]
    if (nuevo) this.nombrar(nuevo.id)
    else if (!mesa.info.value.asientos.some(a => a.id === this.anfitrion)) this.nombrar(null)
  }

  private mando(conn: string, m: Mando): void {
    const mesa = this.mesa, quien = this.asientos.get(conn)
    if (!mesa || !quien) return
    const no = (motivo: string): void => { this.celulares.get(conn)?.(JSON.stringify({ t: 'mandoNo', motivo })) }
    if (m.que === 'abandonar') {
      if (mesa.info.value.etapa === 'jugando') mesa.retirar(quien)
      if (quien === this.anfitrion) this.relevar()
      return
    }
    if (quien !== this.anfitrion) return no('Solo el anfitrión puede hacer eso.')
    const { etapa, asientos } = mesa.info.value
    switch (m.que) {
      case 'configurar': return mesa.configurar(m.cambios as Partial<Config>)
      case 'sumar': { const motivo = mesa.sentarAutomatico(); return motivo ? no(motivo) : undefined }
      case 'empezar': {
        const lejos = asientos.filter(a => !a.conectado)
        if (lejos.length) return no(`${lejos[0]!.nombre} no tiene conexión. Espera a que vuelva o sácalo de la sala.`)
        const motivo = mesa.empezar()
        return motivo ? no(motivo) : undefined
      }
      case 'acabar': return mesa.acabar()
      case 'otra': return etapa === 'fin' ? mesa.otraPartida() : undefined
      case 'pausar': return mesa.pausar(m.si)
      case 'jugarPor': return mesa.ausentes.value.includes(m.asiento) ? mesa.jugarPor(m.asiento) : undefined
      // Al presente no se le saca de la partida: solo a quien dejó a los demás esperando
      case 'retirar': return asientos.some(a => a.id === m.asiento && !a.conectado) ? mesa.retirar(m.asiento) : no('Está conectado: puede seguir jugando.')
      case 'sacar': return m.asiento === quien ? undefined : mesa.sacarDeSala(m.asiento)
      case 'ceder': return asientos.some(a => a.id === m.asiento && a.conectado && !a.auto) ? this.nombrar(m.asiento) : no('Esa persona no está conectada.')
    }
  }

  /** Cada segundo: nadie queda esperando para siempre a un anfitrión o a un jugador que se fue. */
  private rondar(): void {
    this.ronda = this.d.reloj.tras(RONDA, () => {
      this.ronda = null
      seguro(() => this.vigilar())
      if (this.mesa) this.rondar()
    })
  }
  private vigilar(): void {
    const mesa = this.mesa
    if (!mesa) return
    if (this.celulares.size === 0) {
      if (this.d.reloj.ahora() - this.vacioDesde >= SUENO) this.dormir()
      return
    }
    // Los cambios cerrados ya se vieron en cada celular: nada que contar aparte
    for (const t of [...mesa.porContar.value]) mesa.contado(t.id)
    const { etapa, asientos, pausada, partida } = mesa.info.value
    if (etapa === 'fin' && partida && partida !== this.contada) this.sumarVictoria(partida)
    if (asientos.some(a => a.id === this.anfitrion && a.conectado)) this.sinAnfitrion = 0
    else if ((this.sinAnfitrion += RONDA) >= ESPERA_ANFITRION[etapa]) this.relevar()

    for (const id of this.faltones) if (asientos.some(a => a.id === id && a.conectado)) this.faltones.delete(id)
    const falta = etapa === 'jugando' && !pausada && !mesa.animando.value && asientos.some(a => a.conectado) ? mesa.ausentes.value[0] : undefined
    if (!falta) {
      const habia = this.ausente.quien
      this.ausente = { quien: '', ms: 0 }
      if (habia) this.avisar()
      if (etapa === 'jugando' && !pausada && !mesa.animando.value) this.moverAutomaticos(mesa)
      return
    }
    const nueva = this.ausente.quien !== falta
    this.ausente = { quien: falta, ms: (this.ausente.quien === falta ? this.ausente.ms : 0) + RONDA }
    if (nueva) this.avisar()
    if (this.ausente.ms < this.tope(falta)) return
    this.faltones.add(falta)
    this.ausente = { quien: '', ms: 0 }
    mesa.jugarPor(falta)
  }

  private sumarVictoria(partida: string): void {
    const e = this.mesa?.estado.value, f = e && cima(e)
    if (f?.tipo !== 'fin') return
    this.contada = partida
    for (const id of f.ganadores) this.victorias = { ...this.victorias, [id]: (this.victorias[id] ?? 0) + 1 }
    this.guardar()
    this.avisar()
  }

  /** Cada ronda juega a lo más un automático, y solo lo que cualquier jugador podría hacer. */
  private moverAutomaticos(mesa: MesaTableroRecuperable): void {
    const e = mesa.estado.value
    if (!e) return
    const suyos = new Set(mesa.info.value.asientos.filter(a => a.auto).map(a => a.id)), toca = esperandoA(e).filter(id => suyos.has(id))
    const turno = deTurno(e).id, mio = tratosPendientes(e).find(t => t.de === turno)
    // Primero contesta a quien le propuso algo; quien tiene el turno sigue después
    const quien = toca.find(id => id !== turno) ?? toca[0]
    if (!quien) { this.automatico = { quien: '', rondas: 0, propuesta: 0 }; return }
    const a = this.automatico, clave = `${quien}/${cima(e).tipo}`
    this.automatico = { quien: clave, rondas: a.quien === clave ? a.rondas + 1 : 1, propuesta: a.propuesta }
    if (cima(e).tipo === 'trato') {
      // Con un cambio suyo en camino, espera la respuesta antes de seguir
      if (quien === turno && mio) return void (this.automatico.rondas > AGUANTA_TRATO && mesa.jugarAutomatico(quien, { tipo: 'retirarTrato', trato: mio.id }))
      if (this.automatico.rondas < PIENSA_TRATO) return
    }
    const accion = decidir(e, quien, casilla => this.automatico.propuesta !== e.numeroTurno && e.ronda - (this.pedidos.get(`${quien}:${casilla}`) ?? -NO_INSISTE) >= NO_INSISTE)
    if (accion?.tipo === 'proponerTrato') {
      this.automatico.propuesta = e.numeroTurno
      for (const c of accion.recibo.casillas) this.pedidos.set(`${quien}:${c}`, e.ronda)
    }
    this.automatico.quien = ''
    if (!accion || !mesa.jugarAutomatico(quien, accion)) mesa.jugarPor(quien)
  }

  private guardar(): void {
    if (this.porGuardar) return
    const cancelar = this.d.reloj.tras(TOPE_GUARDADO, () => this.volcar())
    this.porGuardar = cancelar
  }
  private volcar(): void {
    this.porGuardar?.()
    this.porGuardar = null
    seguro(() => this.d.deposito.escribir(this.codigo, JSON.stringify({ v: 1, anfitrion: this.anfitrion, mesa: this.guardado, victorias: this.victorias, contada: this.contada })))
  }

  dormir(): void {
    this.ronda?.()
    this.ronda = null
    if (this.porGuardar) this.volcar()
    this.mesa?.cerrar()
    this.mesa = null
    this.relevo = null
    this.asientos.clear()
  }
  get despierta(): boolean { return this.mesa !== null }
  get usada(): boolean { return this.guardado !== null }
}

/** Todas las salas en línea de un servidor. */
export class Linea {
  private salas = new Map<string, SalaEnLinea>()
  private d: Dependencias
  private siguiente = 0
  private limpieza = 0

  constructor(d: { deposito: Deposito; reloj?: Reloj; azar?: Azar }) {
    this.d = { deposito: d.deposito, reloj: d.reloj ?? { ahora: () => Date.now(), tras: (ms, fn) => { const id = setTimeout(fn, ms); return () => clearTimeout(id) } }, azar: d.azar }
  }

  /** Suelta de la memoria las que nadie usa; las jugadas siguen en el depósito un día. */
  private barrer(): void {
    const ahora = this.d.reloj.ahora()
    for (const [codigo, s] of this.salas) if (!s.despierta && s.gente === 0 && (s.usada || ahora - s.vacioDesde > VACIA)) this.salas.delete(codigo)
    if (ahora - this.limpieza < 60 * 60_000) return
    this.limpieza = ahora
    seguro(() => this.d.deposito.limpiar(ahora - GUARDA))
  }

  /** Código de la sala nueva, o `null` si no caben más. */
  crear(ip: string): string | null {
    this.barrer()
    if (this.salas.size >= MAX_SALAS || [...this.salas.values()].filter(s => s.ip === ip).length >= MAX_SALAS_POR_IP) return null
    for (let i = 0; i < 50; i++) {
      const codigo = String(100_000 + Math.floor((crypto.getRandomValues(new Uint32Array(1))[0]! / 4294967296) * 900_000))
      if (this.salas.has(codigo) || this.guardada(codigo)) continue
      this.salas.set(codigo, new SalaEnLinea(codigo, ip, this.d, null))
      return codigo
    }
    return null
  }

  private guardada(codigo: string): Previo | null {
    try {
      const texto = this.d.deposito.leer(codigo)
      const leido = texto ? esquemaGuardado.safeParse(JSON.parse(texto)) : null
      return leido?.success ? leido.data : null
    } catch { return null }
  }

  /** `null`: no existe. Los mensajes salen por `enviar` desde antes de devolver la conexión. */
  entrar(codigo: string, enviar: (texto: string) => void): Conexion | 'lleno' | null {
    this.barrer()
    let sala = this.salas.get(codigo)
    if (!sala) {
      const previo = this.guardada(codigo)
      if (!previo?.mesa) return null
      if (this.salas.size >= MAX_SALAS) return 'lleno'
      sala = new SalaEnLinea(codigo, '', this.d, previo)
      this.salas.set(codigo, sala)
    }
    if (sala.gente >= MAX_CELULARES) return 'lleno'
    const s = sala, id = `l${++this.siguiente}-${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36)}`
    seguro(() => s.entrar(id, enviar))
    return { mensaje: m => seguro(() => s.mensaje(id, m)), irse: () => seguro(() => s.irse(id)) }
  }

  cerrar(): void { for (const s of this.salas.values()) s.dormir() }
}

/** Depósito en memoria: basta para el servidor de casa y las pruebas. */
export function depositoEnMemoria(reloj: { ahora(): number } = { ahora: () => Date.now() }): Deposito {
  const d = new Map<string, { texto: string; cuando: number }>()
  return {
    leer: s => d.get(s)?.texto ?? null,
    escribir: (s, texto) => { d.set(s, { texto, cuando: reloj.ahora() }) },
    borrar: s => { d.delete(s) },
    limpiar: antes => { for (const [s, x] of d) if (x.cuando < antes) d.delete(s) },
  }
}
