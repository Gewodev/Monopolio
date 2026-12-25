import logo from '../arte/logo-relieve.svg'
import { JUEGO } from './marca.ts'

/** Logotipo en relieve. El tamaño se da con `--logo`, el alto de sus letras. La fuente es arte/logo/logo.py. */
export function Logo({ clase = '' }: { clase?: string }) {
  return <img class={`logo logo-relieve ${clase}`} src={logo} alt={JUEGO} />
}
