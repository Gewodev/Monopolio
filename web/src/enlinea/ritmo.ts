import { casillas, type Evento } from '@soles/motor'

/** Cuánto dura en pantalla cada cosa. Lo usan el tablero, para animar, y el servidor, para no correr el reloj de nadie mientras tanto. */
export const DADOS = 1150, PASO = 170, SALTO = 620, CARTA = 3400, PAGO = 1500, COMPRA = 900, OBRA = 420, TRUEQUE = 3600, ORDEN = 2400
/** Un recorrido largo se apura: nadie espera doce saltos iguales. */
export const pasoDe = (pasos: number): number => (Math.abs(pasos) > 7 ? PASO * 0.78 : PASO)
/** Lo que se paga cayendo en un lugar o por una carta merece verse; lo demás se nota en los saldos. */
export const SE_VE = new Set(['alquiler', 'pago', 'tarjeta', 'pozo', 'vuelta', 'fianza', 'interesHipoteca'])

/** Cuántas casillas se recorren de verdad y hacia dónde. */
export function recorrido(ev: Extract<Evento, { tipo: 'mover' }>): number[] {
  const n = casillas.length
  if (ev.pasos === 0) return []
  const signo = Math.sign(ev.pasos)
  return Array.from({ length: Math.abs(ev.pasos) }, (_, i) => (ev.desde + signo * (i + 1) + n * 2) % n)
}

export function duraEvento(ev: Evento): number {
  switch (ev.tipo) {
    case 'orden': return ORDEN
    case 'dados': return DADOS
    case 'mover': return Math.abs(ev.pasos) * pasoDe(ev.pasos) + 220
    case 'entraComisaria': return SALTO
    case 'tarjeta': return CARTA
    case 'dinero': return SE_VE.has(ev.motivo) ? PAGO : 0
    case 'propiedad': return ev.a ? COMPRA : 0
    case 'construccion': return OBRA
    case 'tratoCerrado': return ev.como === 'aceptado' ? TRUEQUE : 0
    default: return 0
  }
}
export const duracionDe = (eventos: readonly Evento[]): number => eventos.reduce((s, ev) => s + duraEvento(ev), 0)
