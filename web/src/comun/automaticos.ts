import { COLORES, FICHAS } from './catalogo.ts'
import type { Perfil } from './contrato.ts'

const NOMBRES = ['Lucho', 'Julia', 'Beto', 'Yola', 'Wayra', 'Nico', 'Rosa', 'Inti']

/** El próximo jugador automático: nombre, ficha y color que nadie usa. `null` si ya no quedan. */
export function perfilAutomatico(ocupados: readonly Perfil[]): Perfil | null {
  const libre = <T>(xs: readonly T[], usa: (x: T, p: Perfil) => boolean): T | undefined => xs.find(x => !ocupados.some(p => usa(x, p)))
  const nombre = libre(NOMBRES, (x, p) => p.nombre.toLowerCase() === x.toLowerCase())
  // De atrás para adelante: las primeras fichas y colores son los que más eligen las personas
  const ficha = libre([...FICHAS].reverse(), (x, p) => p.ficha === x.id), color = libre([...COLORES].reverse(), (x, p) => p.color === x.id)
  return nombre && ficha && color ? { nombre, ficha: ficha.id, color: color.id, acabado: 'pintado' } : null
}
