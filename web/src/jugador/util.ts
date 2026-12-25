import type { Opcion, Vista } from '@soles/motor'

export type Pestana = 'turno' | 'dinero' | 'propiedades' | 'tratos' | 'gente'
export type OpcionDe<T extends Opcion['tipo']> = Extract<Opcion, { tipo: T }>

/** Primera opción de ese tipo, si la hay. Nunca se dibuja algo que no esté aquí. */
export const opcion = <T extends Opcion['tipo']>(ops: readonly Opcion[], tipo: T): OpcionDe<T> | undefined =>
  ops.find((o): o is OpcionDe<T> => o.tipo === tipo)

/** Opción de ese tipo para una casilla concreta. */
export const opcionEn = <T extends Opcion['tipo']>(ops: readonly Opcion[], tipo: T, casilla: number): OpcionDe<T> | undefined =>
  ops.find((o): o is OpcionDe<T> => o.tipo === tipo && 'casilla' in o && o.casilla === casilla)

export const nombreDe = (v: Vista | null, id: string, yo: string): string =>
  id === yo ? 'Tú' : (v?.jugadores.find(j => j.id === id)?.nombre ?? id)

/** Lista corta en español: «Ana, Bruno y Tito». */
export function unir(nombres: string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? ''
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`
}
