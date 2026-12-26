import type { Evento, Vista } from '@soles/motor'
import { duracion, type ComoSuena, type Sonido } from '../comun/sonido.ts'

/**
 * Lo que suena en MI celular por lo que acaba de pasar. Lo que les pasa a los demás lo cuenta la pantalla
 * grande: si no, en la mesa sonarían ocho celulares a la vez.
 */
const PESO: Partial<Record<Sonido, number>> = { victoria: 9, quiebra: 8, deuda: 7, adjudicada: 6, trato: 6, alto: 6, subasta: 5, propuesta: 5, compra: 4, suerte: 4, libre: 4, ultima: 4, sintrato: 3, hotel: 3, casa: 2, quitar: 2, sello: 2, puja: 1 }

function suyo(ev: Evento, vista: Vista, yo: string): Sonido | null {
  switch (ev.tipo) {
    case 'propiedad': return ev.a === yo ? 'compra' : null
    case 'tarjeta': return ev.jugador === yo ? 'suerte' : null
    case 'construccion': return vista.titulos[ev.casilla]?.dueno !== yo ? null : ev.nivel < ev.antes ? 'quitar' : ev.nivel === 5 ? 'hotel' : 'casa'
    case 'hipoteca': return vista.titulos[ev.casilla]?.dueno === yo ? 'sello' : null
    case 'entraComisaria': return ev.jugador === yo ? 'alto' : null
    case 'saleComisaria': return ev.jugador === yo ? 'libre' : null
    case 'subastaAbre': return ev.enPie.includes(yo) ? 'subasta' : null
    case 'puja': return ev.jugador === yo ? null : 'puja'
    case 'subastaCierra': return ev.ganador === yo ? 'adjudicada' : null
    case 'tratosPermitidos': return ev.jugador === yo ? null : 'propuesta'
    case 'tratoPropuesto': return ev.trato.para === yo ? 'propuesta' : null
    case 'tratoCerrado': return ev.trato.de !== yo && ev.trato.para !== yo ? null : ev.como === 'aceptado' ? 'trato' : ev.como === 'anulado' ? null : 'sintrato'
    case 'deuda': return ev.deudor === yo ? 'deuda' : null
    case 'eliminado': return ev.jugador === yo ? 'quiebra' : null
    case 'ultimaRonda': return 'ultima'
    case 'fin': return ev.ganadores.includes(yo) ? 'victoria' : null
    default: return null
  }
}

/** De todo lo que llegó junto suena lo más importante y, cuando termina, el aviso de que me toca. */
export function sonidosDe(eventos: Evento[], vista: Vista, yo: string): [Sonido, ComoSuena][] {
  const mios = eventos.flatMap(ev => suyo(ev, vista, yo) ?? []).sort((a, b) => (PESO[b] ?? 0) - (PESO[a] ?? 0))
  const uno = mios[0]
  const salida: [Sonido, ComoSuena][] = uno ? [[uno, {}]] : []
  if (uno === 'alto') salida.push(['reja', { retardo: 0.75, volumen: 0.8 }])
  // La carta del mazo gira en pantalla justo entonces
  if (uno === 'suerte') salida.push(['voltear', { retardo: 0.75 }])
  if (uno !== 'victoria' && eventos.some(ev => ev.tipo === 'turno' && ev.jugador === yo)) salida.push(['turno', { retardo: uno ? duracion(uno) * 0.8 : 0 }])
  return salida
}
