import { TRAZOS } from '../arte/trazos.ts'

export type NombreIcono = keyof typeof TRAZOS

/** Icono relleno de Phosphor. Siempre va junto a una palabra o dentro de un botón con `aria-label`. */
export function Icono({ nombre, tam = 24 }: { nombre: NombreIcono; tam?: number }) {
  return <svg class="icono" width={tam} height={tam} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d={TRAZOS[nombre]} /></svg>
}
