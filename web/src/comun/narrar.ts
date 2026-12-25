import type { Lote, Trato } from '@soles/motor'
import { soles } from './catalogo.ts'
import { lugar, unir } from '../jugador/util.ts'

/** Lo que se ofrece, dicho en una frase: «S/ 120 y Máncora». Con muchos terrenos, cuántos son. */
export function decirLote(l: Lote): string {
  const cosas = [
    ...(l.dinero > 0 ? [soles(l.dinero)] : []),
    ...(l.casillas.length > 3 ? [`${l.casillas.length} terrenos`] : l.casillas.map(lugar)),
    ...(l.salvoconductos > 0 ? [l.salvoconductos === 1 ? 'una carta Salir libre' : `${l.salvoconductos} cartas Salir libre`] : []),
  ]
  return cosas.length ? unir(cosas) : 'nada'
}

/** La historia de un cambio aceptado, en pasos: la primera oferta, cómo cambió y quién aceptó. */
export function narrar(t: Trato, nombre: (id: string) => string): string[] {
  const ofertas = [...(t.previas ?? []), t], primera = ofertas[0]!
  const medio = ofertas.length > 3 ? [`Hubo ${ofertas.length - 1} contraofertas hasta llegar a un acuerdo.`]
    : ofertas.slice(1).map(o => `${nombre(o.de)} respondió: ${decirLote(o.doy)} por ${decirLote(o.recibo)}.`)
  return [
    `${nombre(primera.de)} le ofreció ${decirLote(primera.doy)} a ${nombre(primera.para)} por ${decirLote(primera.recibo)}.`,
    ...medio,
    `${nombre(t.para)} aceptó.`,
  ]
}
