import { patrimonio, type Estado, type Evento } from '@soles/motor'
import { Box3, Color, Vector3 } from 'three'
import { colorDe } from '../../comun/catalogo.ts'
import type { Asiento } from '../../comun/contrato.ts'
import { cercano, exponer, tomaPodio, tomar } from './camara.ts'
import { subirAlPodio } from './estado.ts'
import { type Mundo, type Toma, ubicar } from './mundo.ts'
import { escalones, type Escalon } from './podio.ts'
import { SOL } from './recursos.ts'
import { ease, enCalma, lerp } from './tiempo.ts'

const ORO = new Color('#ffcf4a')

/** Pasa al plano siguiente sin recorrido, como en el cine. */
const cortar = (m: Mundo, t: Partial<Toma>): void => tomar(m, { rapidez: 200, ...t, corte: true })

/** El reloj se cumplió: el tablero queda en penumbra y una luz lo recorre entero, casilla por casilla. */
export async function avisarUltimaRonda(m: Mundo, faltan: string[]): Promise<void> {
  m.alFrente(true)
  m.anillo.visible = false
  m.relatar([])
  m.sonido.reproducir('ultima')
  m.anunciar({ tipo: 'ultima', faltan })
  tomar(m, { punto: new Vector3(0, 0.2, 0), zoom: 0.92, theta: 0.86, phi: m.toma.phi, orbita: 0.13, luz: 0.34, rapidez: 420 })
  await recorrer(m, 2700, 1.5)
  m.anunciar(null)
  m.alFrente(false)
}

/** Una luz da la vuelta al tablero y deja encendido lo que ya pasó. */
async function recorrer(m: Mundo, ms: number, brillo: number, prendidas: (casilla: number) => boolean = () => true, paso?: (k: number) => void): Promise<void> {
  await m.tiempo.anima(ms, k => {
    const cabeza = k * 40
    const marcas = new Map<number, number>()
    for (let c = 0; c < 36; c++) {
      const atras = cabeza - c
      if (atras < 0 || !prendidas(c)) continue
      marcas.set(c, brillo * (0.42 + 0.58 * Math.max(0, 1 - atras / 6)) * (k > 0.9 ? (1 - k) / 0.1 : 1))
    }
    m.estela(marcas, ORO)
    paso?.(k)
  })
  m.estela(new Map())
}

/** Nadie juega después: la cámara baja al ras, corta de lado a lado y se queda con quien define la partida. */
export async function avisarUltimaJugada(m: Mundo, jugador: string): Promise<void> {
  const f = m.fichas.mapa.get(jugador)
  if (!f) return
  m.alFrente(true)
  m.relatar([])
  m.anunciar({ tipo: 'ultima', faltan: [jugador] })
  m.sonido.reproducir('tension')
  const pie = f.pivote.position, u = ubicar(f.casilla), frente = cercano(u.theta, m.toma.phi), t = f.cuerpo.scale.x
  const punto = pie.clone().add(new Vector3(0, 0.55 * t, 0))
  cortar(m, { punto, zoom: m.encuadre(1.25 * t, 1), theta: 1.34, phi: frente - 0.75, orbita: 0.22, luz: 0.4, dx: 0.12 })
  await m.tiempo.espera(1150)
  m.sonido.reproducir('caida', 0.9, 0.7)
  cortar(m, { punto, zoom: m.encuadre(2.5 * t, 1.4), theta: 1.12, phi: frente + 0.3, orbita: -0.1, luz: 0.7 })
  await m.tiempo.espera(1350)
  m.anunciar(null)
  m.alFrente(false)
}

/**
 * El final: «¡Se acabó!» mientras se cuenta lo de cada casilla, y luego el podio en la oscuridad. Cada ficha sube con su
 * bloque en dos planos, del tercero al primero. `alGanar` avisa cuando ya se vio quién ganó.
 */
export async function escenaFinal(m: Mundo, ev: Extract<Evento, { tipo: 'fin' }>, despues: Estado, asientos: Asiento[], alGanar?: () => void): Promise<void> {
  const cuanto = (id: string): number | null => (despues.eliminados.includes(id) ? null : patrimonio(despues, id))
  await exponer(m, null)
  m.alFrente(true)
  m.dados.forEach(d => (d.visible = false))
  m.anillo.visible = false
  m.relatar([])

  // ── Se acabó: el tablero a oscuras y la cuenta encendiendo cada terreno con dueño
  const contar = (carga: number): void => m.anunciar({ tipo: 'acabo', motivo: ev.motivo, solo: ev.motivo === 'bancarrota' ? ev.ganadores[0] ?? null : null, carga })
  contar(0)
  m.sonido.reproducir('caida', 1, 0.55)
  tomar(m, { punto: new Vector3(0, 0.2, 0), zoom: 1.02, theta: 0.72, phi: m.toma.phi, luz: 0.2, orbita: 0.1, rapidez: 380 })
  await m.tiempo.espera(900)
  let ultimo = -1, tono = 0
  await recorrer(m, 2600, 2, c => !!despues.titulos[c]?.dueno, k => {
    const carga = Math.min(1, k / 0.88), c = Math.floor(k * 40)
    if (Math.round(carga * 50) !== Math.round(ultimo * 50)) contar(ultimo = carga)
    for (; tono <= c; tono++) if (tono % 4 === 0 && tono < 36) m.sonido.reproducir('moneda', 0.45, 0.8 + tono / 50)
  })
  m.anunciar({ tipo: 'puesto', puesto: 0, jugadores: [] })

  // ── El podio, vacío y a oscuras
  const lista = escalones(ev), alturas = lista.map(() => 0)
  for (const f of m.fichas.mapa.values()) f.pivote.visible = false
  subirAlPodio(m, ev, asientos, false)
  const parar = (n: number, k: number): void => {
    alturas[n] = m.podio.subir(n, lista[n]!, k)
    const f = m.fichas.mapa.get(lista[n]!.id)
    if (f) f.pivote.position.y = alturas[n]!
  }
  // El sombrero es bajo y el caballo alto: cada plano se mide con la figura que le toca
  const altos = lista.map(e => { const f = m.fichas.mapa.get(e.id); return f ? Math.max(0.6, new Box3().setFromObject(f.cuerpo).getSize(new Vector3()).y) : e.escala })
  /** Un punto de la ficha `n`, de los pies (0) a la cabeza (1), que sube con ella. */
  const de = (n: number, parte: number) => (): Vector3 => new Vector3(lista[n]!.x, Math.max(m.podio.piso0, alturas[n]!) + parte * altos[n]!, lista[n]!.z)

  for (const n of [2, 1]) {
    const e = lista[n]
    if (!e || e.puesto === 1) continue
    await subirUno(m, e, n, altos[n]!, de, parar, () => m.anunciar({ tipo: 'puesto', puesto: e.puesto, jugadores: [{ id: e.id, total: cuanto(e.id) }] }))
  }

  // ── Quien ganó (o quienes empataron): silencio, un plano pegado a los pies y la subida completa
  const ganan = lista.flatMap((e, n) => (e.puesto === 1 ? [n] : []))
  const medio = ganan.reduce((s, n) => s + lista[n]!.x, 0) / ganan.length, juntos = ganan.length > 1
  m.anunciar({ tipo: 'puesto', puesto: 0, jugadores: [] })
  const alto = altos[0]!, heroe = (): number => juntos ? m.encuadre(Math.max(...ganan.map(n => altos[n]!)) * 2.35, 5.6) : m.encuadre(Math.max(alto, 1.7) * 1.72, 2.7)
  const eje = (parte: number) => (): Vector3 => { const p = de(0, parte)(); p.x = medio; return p }
  m.sonido.reproducir('tension')
  cortar(m, { sigue: eje(0.35), zoom: juntos ? m.encuadre(1.8, 3.6) : m.encuadre(alto * 0.85, 1.5), theta: 1.36, phi: 0.6, orbita: -0.12, luz: 0.24, niebla: 1 })
  for (const n of ganan) parar(n, 0.26)
  await m.tiempo.espera(450)
  const planos: [number, Partial<Toma>][] = [
    [0, { sigue: eje(0.42), zoom: juntos ? m.encuadre(1.8, 3.6) : m.encuadre(alto * 0.85, 1.5), theta: 1.36, phi: 0.56, orbita: -0.16 }],
    [0.42, { sigue: eje(0.7), zoom: juntos ? m.encuadre(1.7, 3.6) : m.encuadre(Math.max(alto, 1.8) * 0.64, 1.3), theta: 1.33, phi: -0.62, orbita: 0.2 }],
  ]
  let plano = -1
  await m.tiempo.anima(2700, k => {
    for (const n of ganan) parar(n, lerp(0.26, 1, (1 - (1 - k) ** 2) * 0.5 + ease.suave(k) * 0.5))
    const toca = k < 0.42 ? 0 : 1
    if (toca !== plano) { plano = toca; cortar(m, { niebla: 1, ...planos[toca]![1] }) }
    m.toma.luz = lerp(0.24, 0.7, Math.min(1, k * 1.6))
  })

  m.sonido.reproducir('victoria')
  m.sonido.reproducir('caida', 1, 0.6)
  m.anunciar({ tipo: 'puesto', puesto: 1, jugadores: ev.ganadores.map(id => ({ id, total: cuanto(id) })) })
  alGanar?.()
  cortar(m, { sigue: eje(0.42), zoom: heroe(), dy: -0.13, theta: 1.44, phi: -0.22, orbita: 0.09, luz: 1.08, niebla: 1 })
  papelillos(m, medio, ev.ganadores.map(id => colorDe(asientos.find(a => a.id === id)?.color ?? '').hex))
  await m.tiempo.anima(3300, k => {
    m.toma.zoom = heroe() * (1 - 0.12 * ease.entrada(k))
    // La ficha termina de girar hacia la cámara
    for (const n of ganan) { const f = m.fichas.mapa.get(lista[n]!.id); if (f && !enCalma()) f.pivote.rotation.y = -1.1 * (1 - ease.entrada(k)) }
  })
  m.anunciar(null)

  // ── Se abre al podio entero y deja sitio para la tabla
  m.podio.rotular(lista, true)
  tomaPodio(m, lista.length)
  await m.tiempo.espera(900)
}

/** Tercero y segundo: pegados a la ficha mientras sube, corte al frente y su nombre. */
async function subirUno(m: Mundo, e: Escalon, n: number, h: number, de: (n: number, parte: number) => () => Vector3, parar: (n: number, k: number) => void, nombrar: () => void): Promise<void> {
  const lado = Math.sign(e.x)
  cortar(m, { sigue: de(n, 0.5), zoom: m.encuadre(0.92 * h, 0.8 * e.escala), theta: 1.38, phi: lado * 0.9, orbita: -lado * 0.22, luz: 0.3, niebla: 1 })
  m.anunciar({ tipo: 'puesto', puesto: 0, jugadores: [] })
  m.sonido.reproducir('aire', 0.7, 0.6)
  await m.tiempo.anima(1500, k => { parar(n, ease.suave(k)); m.toma.luz = lerp(0.3, 0.9, k) })
  m.sonido.reproducir('caida', 0.9, 0.8)
  cortar(m, { sigue: de(n, 0.4), zoom: m.encuadre(h * 1.75, 2.2), theta: 1.36, phi: -lado * 0.34, orbita: lado * 0.08, dx: m.parada() ? 0 : 0.12, dy: -0.05, luz: 1, niebla: 1 })
  nombrar()
  await m.tiempo.espera(1500)
}

/** Papelillos dorados y del color de quien ganó, desde los dos costados. */
function papelillos(m: Mundo, x: number, colores: string[]): void {
  const c = [SOL, '#fffbf0', ...colores, ...colores].map(h => new Color(h))
  for (let i = 0; i < 200; i++) {
    const s = i % 2 ? 1 : -1
    m.confeti.emitir(new Vector3(x + s * 2.1, 1.1, 0.4 + Math.random() * 0.5), new Vector3(-s * (0.3 + Math.random() * 1.9), 3 + Math.random() * 2.8, (Math.random() - 0.5) * 2.2), 3.4 + Math.random() * 2, 1, c[i % c.length]!)
  }
}
