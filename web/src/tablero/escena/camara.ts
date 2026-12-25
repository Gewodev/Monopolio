import { faseDelTurno, type Estado, type FaseSubasta } from '@soles/motor'
import { Vector3 } from 'three'
import { crearDiptico, DIPTICO, type Pose } from './cartas.ts'
import { mira, ubicar, Y_MAPA, type Mundo, type Toma } from './mundo.ts'

const VUELTA = Math.PI * 2
/** El mismo ángulo, pero en la vuelta más cercana a la actual: la cámara nunca gira de más. */
export function cercano(angulo: number, actual: number): number {
  return angulo + Math.round((actual - angulo) / VUELTA) * VUELTA
}

export function tomar(m: Mundo, t: Partial<Toma>): void {
  Object.assign(m.toma, { dx: 0, dy: 0, theta: null, sigue: null, rapidez: 260, luz: 1, orbita: 0, niebla: 0, corte: false }, t)
}
export const tomaGeneral = (m: Mundo, rapidez = 340): void => tomar(m, { punto: new Vector3(), zoom: 1, phi: cercano(0, m.toma.phi), rapidez })

/** Se acerca a una casilla y se pone de su lado para que se lea derecha. */
export function tomaCasilla(m: Mundo, casilla: number, t: Partial<Toma> = {}): void {
  const u = ubicar(casilla)
  // Cuanto más abierta la toma, más se corre hacia el centro: se ve tablero y no mesa vacía, sobre todo en las esquinas
  const hacia = 1 - Math.min(0.42, Math.max(0, (t.zoom ?? 0.36) - 0.3) * (casilla % 9 === 0 ? 1.7 : 0.9))
  tomar(m, { punto: new Vector3(u.x * hacia, 0.35, u.z * hacia), zoom: 0.36, theta: 0.86, phi: cercano(mira(casilla), m.toma.phi), rapidez: 300, ...t })
  // Vista desde el frente, tras la fila del fondo solo hay mesa: se mira más desde arriba
  if (Math.floor(casilla / 9) === 2 && m.toma.theta !== null) m.toma.theta -= 0.2
}

// ───────────── Remate: quien va ganando se para en la tarima y los demás lo rodean

export const TARIMA = new Vector3(0, Y_MAPA + 0.02, 0.55)
/** Lugar de cada postor en la ronda, alrededor de la tarima. */
export function puestoRemate(i: number, n: number): Vector3 {
  const abre = Math.min(3.0, 0.85 + n * 0.32)
  const a = n === 1 ? 0 : -abre / 2 + (abre * i) / (n - 1)
  return new Vector3(Math.sin(a) * 2.75, Y_MAPA + 0.02, TARIMA.z + 0.2 + Math.cos(a) * 1.55)
}
/** Con mesa llena las fichas se achican para no tocarse. */
export const escalaRemate = (n: number): number => (n > 6 ? 0.86 : n > 4 ? 0.98 : 1.12)

/** Postores en el orden de la mesa, para que nadie salte de sitio entre pujas. */
export const postores = (e: Estado, f: FaseSubasta): string[] => e.jugadores.filter(j => f.enPie.includes(j.id)).map(j => j.id)

export const poseCompra = (m: Mundo) => (): Pose => (m.parada() ? m.presentar(0.36, 0, 0.42, DIPTICO) : m.cuadrada() ? m.presentar(0.5, 0, 0.72, DIPTICO) : m.presentar(0.62, -0.9, 0.08, DIPTICO))
export const poseRemate = (m: Mundo) => (): Pose => (m.parada() ? m.presentar(0.26, 0, 0.62, DIPTICO) : m.presentar(0.40, -0.42, 0.9, DIPTICO))

export function tomaCompra(m: Mundo, casilla: number): void {
  tomaCasilla(m, casilla, m.parada() ? { zoom: 0.42, dy: 0.14, theta: 0.92, luz: 0.62 } : m.cuadrada() ? { zoom: 0.44, dy: 0.2, theta: 0.92, luz: 0.62 } : { zoom: 0.36, dx: 0.27, dy: 0.02, theta: 0.98, luz: 0.62 })
}
export function tomaRemate(m: Mundo): void {
  tomar(m, { punto: new Vector3(0, 0.5, 1.0), zoom: m.parada() ? 0.62 : 0.50, theta: 0.98, phi: cercano(0, m.toma.phi), dx: m.parada() ? 0 : -0.13, dy: m.parada() ? 0.02 : 0.15, rapidez: 320, luz: 0.85 })
}
/** El podio entero, a la izquierda de la tabla final; con la pantalla parada, encima de ella. */
export function tomaPodio(m: Mundo, cuantos = 3): void {
  const punto = new Vector3(cuantos < 3 ? -0.75 : 0, 1.5, 0.2), ancho = cuantos < 3 ? 4.1 : 5.35
  // La tabla ocupa casi la mitad: el podio se encuadra en lo que queda libre
  tomar(m, m.parada()
    ? { punto, zoom: m.encuadre(3.7 / 0.44, ancho), theta: 1.3, phi: cercano(0, m.toma.phi), dy: -0.25, rapidez: 420, niebla: 1 }
    : { punto, zoom: m.encuadre(4.1, ancho / 0.56), theta: 1.36, phi: cercano(0, m.toma.phi), dx: -0.225, dy: 0.02, rapidez: 420, niebla: 1 })
}

let pedido = 0
/** Deja una carta a la vista (o la quita). Mientras está, la escena la mantiene frente a la cámara. */
export async function exponer(m: Mundo, casilla: number | null, pose?: () => Pose): Promise<void> {
  const mio = ++pedido
  if (m.expuesta && m.expuesta.casilla === casilla) {
    if (pose) m.expuesta.pose = pose
    return
  }
  m.expuesta?.carta.soltar()
  m.expuesta = null
  m.alFrente(casilla !== null)
  if (casilla === null || !pose) return
  const carta = await crearDiptico(m, casilla)
  // Mientras cargaba pudo pedirse otra carta o ninguna: la que llega tarde no se queda en la mesa
  if (mio !== pedido) carta.soltar()
  else m.expuesta = { carta, casilla, pose }
}

/** Encuadre que le toca a lo que se está esperando. */
export function tomaDeFase(m: Mundo, e: Estado): void {
  const f = faseDelTurno(e)
  if (f.tipo === 'decidirCompra') {
    tomaCompra(m, f.casilla)
    void exponer(m, f.casilla, poseCompra(m))
  } else if (f.tipo === 'subasta') {
    tomaRemate(m)
    void exponer(m, f.objeto.clase === 'propiedad' ? f.objeto.casilla : null, poseRemate(m))
  } else {
    void exponer(m, null)
    const deudor = f.tipo === 'deuda' ? m.fichas.mapa.get(f.deudor) : undefined
    if (deudor) tomaCasilla(m, deudor.casilla, { zoom: 0.46, dy: 0.04 })
    else if (f.tipo === 'fin') tomaPodio(m, f.clasificacion.length)
    else tomaGeneral(m)
  }
}
