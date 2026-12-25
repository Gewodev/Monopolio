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

const vacio = (l: Lote) => l.dinero <= 0 && !l.casillas.length && !l.salvoconductos

/** La historia de un cambio aceptado, contada como en la mesa: qué ofreció uno, qué contestó el otro y con qué se quedó cada quien. */
export function narrar(t: Trato, nombre: (id: string) => string): string[] {
  const ofertas = [...(t.previas ?? []), t], primera = ofertas[0]!
  const abre = vacio(primera.recibo) ? `Te regalo ${decirLote(primera.doy)}` : vacio(primera.doy) ? `¿Me das ${decirLote(primera.recibo)}?` : `Te doy ${decirLote(primera.doy)} por ${decirLote(primera.recibo)}`
  const contesta = (o: Trato) => vacio(o.recibo) ? `Te doy ${decirLote(o.doy)} y no me des nada` : vacio(o.doy) ? `Mejor dame ${decirLote(o.recibo)}` : `Dame ${decirLote(o.recibo)}, y te doy ${decirLote(o.doy)}`
  const medio = ofertas.length > 3 ? [`Regatearon un buen rato: hubo ${ofertas.length - 1} contraofertas.`]
    : ofertas.slice(1).map((o, i) => `${nombre(o.de)} ${i ? 'insistió' : 'lo pensó y contestó'}: «${contesta(o)}».`)
  const acepta = vacio(t.doy) ? `${nombre(t.para)} aceptó` : `${nombre(t.para)} aceptó y se lleva ${decirLote(t.doy)}`
  const otro = vacio(t.recibo) ? '' : `. ${nombre(t.de)} se queda con ${decirLote(t.recibo)}`
  return [`${nombre(primera.de)} le dijo a ${nombre(primera.para)}: «${abre}».`, ...medio, `${acepta}${otro}.`]
}
