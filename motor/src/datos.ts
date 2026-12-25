import tableroJson from '../../datos/tablero.json' with { type: 'json' }
import tarjetasJson from '../../datos/tarjetas.json' with { type: 'json' }
import type { Casilla, NombreGrupo, NombreMazo, Predio, Propiedad, Tarjeta } from './tipos.ts'

interface Economia {
  inicial: number
  vuelta: number
  fianza: number
  interesHipoteca: number
  casasBanco: number
  hotelesBanco: number
  alquilerTerminal: number[]
  multiplicadorServicio: number[]
  devolucionConstruccion: number
  subastaMinima: number
  subastaIncremento: number
}

// `datos/verificar.mjs` comprueba la forma de estos archivos; aquí solo se les pone tipo.
const tablero = tableroJson as unknown as {
  economia: Economia
  grupos: Record<NombreGrupo, { nombre: string; color: string; casa: number }>
  casillas: Casilla[]
}
export const mazos = tarjetasJson as unknown as Record<NombreMazo, Tarjeta[]>

export const { economia, grupos, casillas } = tablero
export const nombresGrupos = Object.keys(grupos) as NombreGrupo[]
export const tarjetas = new Map(Object.values(mazos).flat().map(t => [t.id, t]))
export const mazoDe = new Map(
  (Object.keys(mazos) as NombreMazo[]).flatMap(m => mazos[m].map(t => [t.id, m] as const)),
)

export const esPropiedad = (c: Casilla | undefined): c is Propiedad =>
  c?.tipo === 'predio' || c?.tipo === 'terminal' || c?.tipo === 'servicio'
export const propiedades = casillas.filter(esPropiedad)
const porId = new Map(propiedades.map(p => [p.id, p]))
export function propiedad(id: number): Propiedad {
  const p = porId.get(id)
  if (!p) throw new Error(`La casilla ${id} no se compra`)
  return p
}
export const prediosDe = (g: NombreGrupo): Predio[] =>
  propiedades.filter((p): p is Predio => p.tipo === 'predio' && p.grupo === g)

export const COMISARIA = casillas.findIndex(c => c.tipo === 'comisaria')
