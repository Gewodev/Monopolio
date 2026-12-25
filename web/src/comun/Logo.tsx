import lado from '../arte/logo-lado.svg'
import portada from '../arte/logo-portada.svg'
import { JUEGO } from './marca.ts'

/** Isologo. `portada`: la llama camina sobre el nombre. `lado`: en una línea, para cabeceras. Se dibuja con arte/logo/logo.mjs. */
export function Logo({ forma = 'portada' }: { forma?: 'portada' | 'lado' }) {
  return <img class={`logo logo-${forma}`} src={forma === 'lado' ? lado : portada} alt={JUEGO} />
}
