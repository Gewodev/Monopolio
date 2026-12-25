import '../arte/logo.css'
import { logoHtml } from '../arte/logo.ts'
import { JUEGO } from './marca.ts'

/** Logotipo. El tamaño se da con `--logo`; el color, con `color`. */
export function Logo({ clase = '' }: { clase?: string }) {
  return <span class={`logo ${clase}`} role="img" aria-label={JUEGO} dangerouslySetInnerHTML={{ __html: logoHtml() }} />
}
