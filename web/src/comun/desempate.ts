import { criterioEntre, type Vista } from '@soles/motor'

/** Por qué va primero quien va primero, si los dos primeros acabaron con el mismo total. */
export function porQueGano(e: Vista, primero: string, segundo: string): string | null {
  const c = criterioEntre(e, primero, segundo)
  return c === 'patrimonio' ? null : `Mismo total: gana quien ${{ dinero: 'tiene más dinero', terrenos: 'tiene más terrenos', turno: 'jugaba más tarde en la ronda' }[c]}.`
}
