import { alquiler, BANCO, casillas, cima, economia, esperandoA, esPropiedad, mazoDe, POZO, propiedad, titulo, type Evento, type NombreMazo, type Vista } from '@soles/motor'
import { soles } from '../comun/catalogo.ts'
import { cobraHoy, filaAlquiler, motivoAlquiler } from './util.ts'

/** Algo que acaba de pasarme. Todo cubre la pantalla un momento, salvo `llega`, que solo informa y deja seguir jugando. */
export type Paso =
  | { tipo: 'cobras' | 'pagas' | 'debes'; id: number; /** Un jugador, el banco o el pozo. */ otro: string; casilla: number; monto: number; motivo: string; /** Casas en el terreno; 5 es hotel. */ nivel: number }
  | { tipo: 'llega'; id: number; casilla: number; /** De quién es, si es de alguien. */ dueno: string | null; texto: string }
  | { tipo: 'carta'; id: number; tarjeta: string; mazo: NombreMazo }

/** Pagos que se cuentan con pantalla propia; los demás vuelan sobre lo que haya. */
const DE_LUGAR = new Set(['alquiler', 'pago', 'pozo'])
export const conPantalla = (motivo: string, entran: Paso[]): boolean =>
  DE_LUGAR.has(motivo) && entran.some(p => p.tipo === 'cobras' || p.tipo === 'pagas')

let secuencia = 0

export const pasoDeCarta = (mazo: NombreMazo, tarjeta: string): Paso => ({ tipo: 'carta', id: ++secuencia, tarjeta, mazo })

/** Lo que merece contarse entre los eventos de una jugada. */
export function pasosDe(eventos: Evento[], vista: Vista, yo: string, /** Cartas que ya se mostraron al salir del mazo. */ vistas: readonly string[] = []): Paso[] {
  // Quien acaba de juntar para su deuda ya vio dónde cayó y a quién le paga.
  const saldada = eventos.some(ev => ev.tipo === 'deudaPagada' && ev.deudor === yo)
  const donde = (id: string) => vista.jugadores.find(j => j.id === id)?.casilla ?? -1
  const pasos = eventos.flatMap((ev): Paso[] => {
    const id = ++secuencia
    if (ev.tipo === 'tarjeta' && ev.jugador === yo) return vistas.includes(ev.tarjeta) ? [] : [{ tipo: 'carta', id, tarjeta: ev.tarjeta, mazo: mazoDe.get(ev.tarjeta) ?? ev.mazo }]
    if (ev.tipo === 'dinero' && DE_LUGAR.has(ev.motivo) && (ev.a === yo || (ev.de === yo && !saldada))) {
      const casilla = donde(ev.de === POZO ? ev.a : ev.de)
      return dePago(ev.a === yo ? 'cobras' : 'pagas', id, ev.a === yo ? ev.de : ev.a, casilla, ev.monto, vista)
    }
    if (ev.tipo === 'deuda' && ev.deudor === yo && DE_LUGAR.has(ev.motivo)) {
      return dePago('debes', id, ev.partes[0]?.a ?? BANCO, donde(yo), ev.partes.reduce((s, p) => s + p.monto, 0), vista)
    }
    return []
  })
  const movi = eventos.some(ev => (ev.tipo === 'mover' || ev.tipo === 'entraComisaria') && ev.jugador === yo)
  if (movi && !pasos.some(p => p.tipo === 'pagas' || p.tipo === 'debes' || p.tipo === 'cobras')) {
    const llega = llegada(vista, yo, donde(yo))
    if (llega) pasos.push({ tipo: 'llega', id: ++secuencia, casilla: donde(yo), ...llega })
  }
  return pasos
}

/** Qué me toca después de esto, para no quedarse mirando la pantalla sin saber si falta algo. */
export function queSigue(vista: Vista, yo: string): string {
  const f = cima(vista), espera = esperandoA(vista)
  if (f.tipo === 'fin') return 'La partida terminó'
  if (espera.includes(yo)) {
    switch (f.tipo) {
      case 'tirar': return vista.dobles > 0 ? 'Sacaste dobles: lanzas otra vez' : 'Te toca lanzar los dados'
      case 'administrar': return 'Después, termina tu turno'
      case 'deuda': return 'Después, junta lo que falta'
      default: return 'Después te toca decidir'
    }
  }
  const quien = vista.jugadores.find(j => j.id === (espera[0] ?? vista.jugadores[vista.turno]?.id))
  return quien && quien.id !== yo ? `No te toca nada más: juega ${quien.nombre}` : 'No te toca nada más'
}

function dePago(tipo: 'cobras' | 'pagas' | 'debes', id: number, otro: string, casilla: number, monto: number, vista: Vista): Paso[] {
  const c = casillas[casilla]
  if (!c) return []
  if (!esPropiedad(c)) return [{ tipo, id, otro, casilla, monto, motivo: otro === POZO ? 'Te llevas el pozo' : 'Pago obligatorio', nivel: 0 }]
  const suma = (vista.dados?.[0] ?? 0) + (vista.dados?.[1] ?? 0)
  const porDados = c.tipo === 'servicio' && suma > 0 && monto % suma === 0
  // Una carta que manda al terminal más cercano hace pagar más de lo que dice el título.
  const base = c.tipo === 'terminal' ? alquiler(vista, casilla, suma) : 0
  const veces = base > 0 && monto > base ? monto / base : 1
  const motivo = porDados ? `Dados ${suma} × ${monto / suma}` : `${motivoAlquiler(vista, propiedad(casilla))}${veces === 1 ? '' : veces === 2 ? ', doble por la carta' : `, × ${veces} por la carta`}`
  return [{ tipo, id, otro, casilla, monto, motivo, nivel: c.tipo === 'predio' ? Math.max(0, filaAlquiler(vista, casilla) - 1) : 0 }]
}

/** Qué significa haber caído donde no hay nada que pagar ni que decidir. `null` si ya lo cuenta otra pantalla. */
function llegada(vista: Vista, yo: string, casilla: number): { dueno: string | null; texto: string } | null {
  const c = casillas[casilla]
  if (!c) return null
  if (esPropiedad(c)) {
    const t = titulo(vista, casilla)
    if (!t.dueno) return null // la pantalla de compra lo dice
    if (t.dueno === yo) return { dueno: yo, texto: t.hipotecada ? 'Está hipotecado: por ahora no cobra.' : c.tipo === 'servicio' ? 'Aquí cobras, no pagas.' : `Si otro cae aquí, te paga ${cobraHoy(vista, casilla)}.` }
    return t.hipotecada ? { dueno: t.dueno, texto: 'Está hipotecado: no pagas nada.' } : null
  }
  switch (c.tipo) {
    case 'salida': return { dueno: null, texto: `Cobras ${soles(vista.config.vuelta)} por llegar.` }
    case 'comisaria': return vista.jugadores.find(j => j.id === yo)?.comisaria === null
      ? { dueno: null, texto: 'Estás de visita: no pasa nada.' }
      : { dueno: null, texto: `Quedas preso. Sales con dobles o pagando ${soles(economia.fianza)}.` }
    case 'descanso': return { dueno: null, texto: 'Descansas: aquí no se paga.' }
    default: return null
  }
}
