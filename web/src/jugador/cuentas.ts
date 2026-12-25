import {
  BANCO, bajada, grupos, liquidable, nivelesDe, precioVenta, prediosDe, propiedad, propiedadesDe, titulo, totalDeuda,
  type Accion, type FaseDeuda, type Opcion, type Vista,
} from '@soles/motor'
import { soles } from '../comun/catalogo.ts'
import { lugar, serieDe, type Serie } from './util.ts'

/** Lo que vale una carta según su precio impreso; hipotecada, lo que falta por recuperar ya no es de quien la tiene. */
export const valorCarta = (v: Vista, id: number): number => propiedad(id).precio - (titulo(v, id).hipotecada ? propiedad(id).hipoteca : 0)

/** Cuántas cartas del grupo de `id` tendría `para` si además de ella recibe `lote` y entrega `cede`. */
export function avance(v: Vista, id: number, lote: readonly number[], para: string, cede: readonly number[] = []): { serie: Serie; tiene: number; completa: boolean } {
  const serie = serieDe(id)
  const tiene = serie.ids.filter(x => x === id || lote.includes(x) || (titulo(v, x).dueno === para && !cede.includes(x))).length
  return { serie, tiene, completa: tiene === serie.ids.length }
}

/** Hasta cuatro ofertas de un toque: la mínima y tres saltos redondos. */
export function ofertas(puja: number, minimo: number, maximo: number): number[] {
  const saltos = puja ? [puja + 20, puja + 50, puja + 100] : [20, 50, 100]
  return [...new Set([minimo, ...saltos.filter(m => m > minimo)])].filter(m => m <= maximo)
}

export interface Forma { clave: string; texto: string; lugar: string; valor: number; accion: Accion; casilla: number }

/** Con qué se puede juntar dinero, primero lo que alcanza perdiendo menos. */
export function formasDeJuntar(v: Vista, opciones: readonly Opcion[], faltan: number): Forma[] {
  return opciones.flatMap((o): Forma[] => {
    if (o.tipo === 'hipotecar') return [{ clave: `h${o.casilla}`, casilla: o.casilla, texto: 'Hipotecar', lugar: lugar(o.casilla), valor: propiedad(o.casilla).hipoteca, accion: o }]
    if (o.tipo === 'venderConstruccion') {
      const p = propiedad(o.casilla)
      return p.tipo === 'predio' ? [{ clave: `c${o.casilla}`, casilla: o.casilla, texto: titulo(v, o.casilla).nivel === 5 ? 'Vender el hotel' : 'Vender una casa', lugar: p.nombre, valor: precioVenta(p.grupo), accion: o }] : []
    }
    if (o.tipo === 'venderGrupo') {
      const valor = nivelesDe(v, o.grupo).reduce((s, n) => s + n, 0) * precioVenta(o.grupo)
      return valor > 0 ? [{ clave: `g${o.grupo}`, casilla: prediosDe(o.grupo)[0]!.id, texto: 'Vender todo lo construido', lugar: grupos[o.grupo].nombre, valor, accion: o }] : []
    }
    if (o.tipo === 'bajarGrupo') return [{ clave: `b${o.grupo}`, casilla: prediosDe(o.grupo)[0]!.id, texto: 'Cambiar hoteles por casas', lugar: grupos[o.grupo].nombre, valor: bajada(v, o.grupo)?.pago ?? 0, accion: o }]
    return []
  }).sort((a, b) => Number(b.valor >= faltan) - Number(a.valor >= faltan) || (a.valor >= faltan ? a.valor - b.valor : b.valor - a.valor))
}

/** Qué entrega quien quiebra y a quién, igual que lo resuelve el motor. `hereda` es `null` si va al banco. */
export function entregaDe(v: Vista, f: FaseDeuda): { dinero: number; cartas: number[]; salvos: number; hereda: string | null; cobran: string[]; puesto: number; falta: number } {
  const j = v.jugadores.find(x => x.id === f.deudor)!
  const activos = v.jugadores.filter(x => x.activo)
  const cobran = f.partes.map(p => p.a).filter(a => activos.some(x => x.id === a))
  const cartas = propiedadesDe(v, f.deudor)
  const construido = cartas.reduce((s, p) => s + (p.tipo === 'predio' ? titulo(v, p.id).nivel * precioVenta(p.grupo) : 0), 0)
  return {
    dinero: j.efectivo + construido, cartas: cartas.map(p => p.id), salvos: j.salvoconductos.length,
    hereda: cobran.length === 1 ? cobran[0]! : null, cobran, puesto: activos.length, falta: Math.max(0, totalDeuda(f) - liquidable(v, f.deudor)),
  }
}

/** Por qué se debe, en palabras. */
export function porQueDebe(f: FaseDeuda): string {
  switch (f.motivo) {
    case 'alquiler': return 'Alquiler'
    case 'tarjeta': return 'Una tarjeta'
    case 'fianza': return 'La fianza de la Comisaría'
    case 'interesHipoteca': return 'Interés de hipotecas'
    default: return f.partes.every(p => p.a === BANCO) ? 'Un pago al banco' : 'Un pago pendiente'
  }
}

/** Lo que su dueño puso por un terreno, en palabras cortas. Vacío si la partida empezó antes de guardarlo. */
export function costoDe(v: Vista, id: number): string {
  const { dueno, costo } = titulo(v, id)
  if (dueno === null || costo === undefined) return ''
  return costo === null ? 'Llegó en un cambio' : costo === 0 ? 'De una quiebra' : `Costó ${soles(costo)}`
}

/** Los billetes más grandes que caben en una suma, hasta `tope`: para dibujarla, no para contarla. */
export function billetesDe(n: number, tope = 3): number[] {
  const lista: number[] = []
  for (const b of [200, 100, 50, 20, 10]) for (; n >= b && lista.length < tope; n -= b) lista.push(b)
  return lista.length ? lista : [10]
}
