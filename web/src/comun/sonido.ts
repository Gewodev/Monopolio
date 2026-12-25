import { ajustes, puedeVibrar } from './ajustes.ts'
import guia from './sonidos/guia.json'
import archivoCelular from './sonidos/celular.mp3?url'
import archivoMesa from './sonidos/mesa.mp3?url'

/**
 * Sonido de los dos aparatos. Cada uno baja un solo archivo con todo lo suyo (arte/sonido/hacer_sonidos.py)
 * y lo tiene abierto en memoria, así suena en el instante en que se pide.
 * Lo que se pide mientras el navegador no deja sonar se pierde a propósito: tarde, confunde.
 */
type SinNumero<T> = T extends `${infer A}${1 | 2 | 3 | 4 | 5}` ? A : T
export type SonidoMesa = SinNumero<keyof typeof guia.mesa>
export type Sonido = SinNumero<keyof typeof guia.celular> | SonidoMesa
export type Aparato = 'mesa' | 'celular'

export interface ComoSuena {
  /** 0 a 1. */
  volumen?: number
  /** 1 es el tono original; 2, una octava arriba. */
  tono?: number
  /** Segundos de espera. */
  retardo?: number
}

/** Nombres de antes, para quien todavía los use. */
const ANTES = { billete: 'billetes', dados: 'lanzar', alerta: 'error', exito: 'confirmar' } as const satisfies Record<string, Sonido>
/** Milisegundos sin repetir el mismo sonido: dos a la vez solo suenan más fuerte y feo. */
const PAUSA: Partial<Record<Sonido, number>> = { dado: 24, tic: 600, turno: 1500, cobrar: 250, pagar: 250 }
const PAUSA_COMUN = 45
const VOCES = 24

/** Variantes de cada sonido (`paso1`, `paso2`…) con su sitio en el archivo: [inicio, duración] en segundos. */
export function variantes(aparato: Aparato): Map<string, [number, number][]> {
  const m = new Map<string, [number, number][]>()
  for (const [k, v] of Object.entries(guia[aparato])) {
    const base = k.replace(/\d$/, '')
    m.set(base, [...(m.get(base) ?? []), v as [number, number]])
  }
  return m
}

let aparato: Aparato = 'celular'
let mapa = variantes('celular')
let volumenMesa = 0.7
let ctx: AudioContext | null = null
let salida: GainNode | null = null
let entrada: AudioNode | null = null
let bajada: Promise<ArrayBuffer> | null = null
let sonidos: AudioBuffer | null = null
let abriendo = false
let marca = 0
let voces = 0
let ultimaVez = 0
let iniciado = false
const antes = new Map<string, { t: number; i: number }>()

const volumen = () => (aparato === 'mesa' ? volumenMesa ** 1.5 : ajustes.value.sonido ? 0.8 : 0)

function bajar(): Promise<ArrayBuffer> {
  return (bajada ??= fetch(aparato === 'mesa' ? archivoMesa : archivoCelular).then(r => {
    if (!r.ok) throw new Error(`sonido ${r.status}`)
    return r.arrayBuffer()
  }))
}

/** Se llama con cada toque: los navegadores solo dejan sonar después de uno, y el iPhone calla al volver de otra app. */
function despertar(): void {
  try {
    if (!ctx) {
      if (volumen() === 0 || typeof AudioContext === 'undefined') return
      ctx = new AudioContext({ latencyHint: 'interactive' })
      // El celular respeta el interruptor de silencio y la música de cada quien; la mesa es el parlante de todos.
      const sesion = (navigator as { audioSession?: { type: string } }).audioSession
      if (sesion) sesion.type = aparato === 'mesa' ? 'playback' : 'ambient'
      const tope = ctx.createDynamicsCompressor()
      tope.threshold.value = -8
      tope.knee.value = 6
      tope.ratio.value = 12
      tope.attack.value = 0.002
      tope.release.value = 0.14
      salida = ctx.createGain()
      salida.gain.value = volumen()
      tope.connect(salida).connect(ctx.destination)
      entrada = tope
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    if (!sonidos && !abriendo) void abrir(ctx)
  } catch {
    // Sin audio disponible: el aviso visual basta.
  }
}

async function abrir(c: AudioContext): Promise<void> {
  abriendo = true
  try {
    const b = await c.decodeAudioData((await bajar()).slice(0))
    // Cada navegador deja un silencio distinto al inicio del MP3: el chasquido de marca dice cuánto.
    const x = b.getChannelData(0), hasta = Math.min(x.length, b.sampleRate * 0.4)
    let i = 0
    while (i < hasta && Math.abs(x[i]!) < 0.3) i++
    marca = i < hasta ? i / b.sampleRate : 0.05
    sonidos = b
  } catch {
    bajada = null // sin red en este momento: el próximo toque lo intenta otra vez
  } finally {
    abriendo = false
  }
}

export function sonar(pedido: Sonido | keyof typeof ANTES, { volumen: v = 1, tono = 1, retardo = 0 }: ComoSuena = {}): void {
  const nombre = pedido in ANTES ? ANTES[pedido as keyof typeof ANTES] : (pedido as Sonido)
  const ahora = performance.now()
  ultimaVez = ahora
  const lista = mapa.get(nombre)
  if (!lista || !ctx || !entrada || !sonidos || ctx.state !== 'running' || volumen() === 0 || v <= 0) return
  const previo = antes.get(nombre), cuando = ahora + retardo * 1000
  if ((previo && Math.abs(cuando - previo.t) < (PAUSA[nombre] ?? PAUSA_COMUN)) || voces >= VOCES) return
  // Nunca dos veces seguidas la misma variante
  const i = lista.length < 2 ? 0 : previo ? (previo.i + 1 + Math.floor(Math.random() * (lista.length - 1))) % lista.length : Math.floor(Math.random() * lista.length)
  antes.set(nombre, { t: cuando, i })
  const [inicio, dura] = lista[i]!
  const s = ctx.createBufferSource(), g = ctx.createGain()
  s.buffer = sonidos
  s.playbackRate.value = tono * (lista.length > 1 ? 0.975 + Math.random() * 0.05 : 1)
  g.gain.value = Math.min(1, v)
  s.connect(g).connect(entrada)
  voces++
  s.onended = () => { voces--; g.disconnect() }
  s.start(ctx.currentTime + retardo, marca + inicio, dura)
}

/** Repite una música corta cada `compas` segundos, sin corte entre vueltas, hasta llamar a lo que devuelve: se apaga en un momento. */
export function musica(nombre: Sonido, compas: number): () => void {
  let vuelta = 0, sigue = 0, grupo: GainNode | null = null
  const poner = () => {
    const lista = mapa.get(nombre)
    if (!ctx || !entrada || !sonidos || !lista || ctx.state !== 'running' || volumen() === 0) return void (sigue = 0)
    if (!grupo) { grupo = ctx.createGain(); grupo.connect(entrada) }
    if (sigue && sigue > ctx.currentTime + 0.5) return
    const cuando = Math.max(sigue, ctx.currentTime + 0.05), [inicio, dura] = lista[vuelta++ % lista.length]!
    const s = ctx.createBufferSource()
    s.buffer = sonidos
    s.connect(grupo)
    s.start(cuando, marca + inicio, dura)
    sigue = cuando + compas
  }
  poner()
  const id = setInterval(poner, 200)
  return () => {
    clearInterval(id)
    const g = grupo
    if (!g || !ctx) return
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.09)
    setTimeout(() => g.disconnect(), 600)
  }
}

/** Lo que dura un sonido en este aparato, en segundos. */
export const duracion = (nombre: Sonido): number => mapa.get(nombre)?.[0]?.[1] ?? 0

/** Volumen de la pantalla grande, de 0 a 1. */
export function volumenDeMesa(v: number): void {
  volumenMesa = Math.min(1, Math.max(0, v))
  if (salida) salida.gain.value = volumen()
}

/** Qué suena al tocar algo que no tiene sonido propio. */
function sonidoDeBoton(el: Element): Sonido {
  if (el.closest('.pestanas')) return 'pestana'
  if (/^(volver|cerrar|cancelar)/i.test(el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '')) return 'volver'
  return el.matches('.boton.accion, .boton.sol, .boton.con-monto') ? 'confirmar' : 'toque'
}

/** Prepara el sonido de este aparato y le pone voz a todos los botones, los de hoy y los que vengan. */
export function iniciarSonido(cual: Aparato): void {
  if (iniciado || typeof document === 'undefined') return
  iniciado = true
  aparato = cual
  mapa = variantes(cual)
  // Se baja apenas hay respiro, para que el primer toque ya lo encuentre.
  setTimeout(() => { if (volumen() > 0) bajar().catch(() => { bajada = null }) }, 1200)
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, despertar, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => { if (ctx && !document.hidden && ctx.state !== 'running') void ctx.resume().catch(() => {}) })
  // Llega después de que el botón hizo lo suyo: si ya sonó algo, no se le encima nada.
  document.addEventListener('click', e => {
    const b = e.target instanceof Element ? e.target.closest('button, a[href], [role="button"], [role="switch"]') : null
    if (b && !b.matches(':disabled, [aria-disabled="true"]') && performance.now() - ultimaVez > 60) sonar(sonidoDeBoton(b))
  })
  // Las barras para elegir un monto hacen un clic por cada paso.
  document.addEventListener('input', e => {
    if (!(e.target instanceof HTMLInputElement) || e.target.type !== 'range') return
    const { min, max, value } = e.target, k = (Number(value) - Number(min || 0)) / (Number(max || 100) - Number(min || 0) || 1)
    sonar('toque', { volumen: 0.5, tono: 0.85 + 0.5 * k })
  })
}

ajustes.subscribe(() => { if (salida) salida.gain.value = volumen() })

/** Milisegundos, o un patrón de vibración y pausa. */
export function vibrar(ms: number | number[]): void {
  if (puedeVibrar && ajustes.value.vibracion) navigator.vibrate(ms)
}
