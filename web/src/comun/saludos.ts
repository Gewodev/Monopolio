import type { Pose, Quien } from '../arte/huancas.ts'

/** Lo que se pueden decir en una sala en línea. Son frases fijas: viaja solo su número, así nadie puede escribir otra cosa. */
export const SALUDOS: readonly { texto: string; pose: Pose; quien: Quien }[] = [
  { texto: '¡Hola a todos!', pose: 'saluda', quien: 'ella' },
  { texto: '¡Buena jugada!', pose: 'gana', quien: 'el' },
  { texto: '¡Qué suerte tienes!', pose: 'fortuna', quien: 'ella' },
  { texto: '¡Ay, mi plata!', pose: 'pobre', quien: 'el' },
  { texto: '¿Hacemos un trato?', pose: 'senala', quien: 'ella' },
  { texto: '¡Apúrate, pues!', pose: 'pututu', quien: 'el' },
  { texto: 'Déjame pensarlo', pose: 'piensa', quien: 'ella' },
  { texto: '¡Esto se celebra!', pose: 'baile', quien: 'el' },
]
