import type { Acabado } from '../comun/contrato.ts'
import { Retrato as Cara } from '../comun/Retrato.tsx'

/** Retrato de tamaño fijo para el celular. */
export function Retrato({ ficha, acabado, color, tam = 64, nombre }: { ficha: string; acabado: Acabado; color: string; tam?: number; nombre?: string }) {
  return <span class="retrato-caja" style={{ width: `${tam}px`, height: `${tam}px` }}><Cara ficha={ficha} acabado={acabado} color={color} nombre={nombre} /></span>
}
