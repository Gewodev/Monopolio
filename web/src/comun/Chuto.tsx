import { chutoSvg, type PoseChuto } from '../arte/chuto.ts'
import '../arte/chuto.css'

/** El anfitrión del juego, dibujado y vivo: respira, parpadea y actúa según la pose. */
export function Chuto({ pose, clase = '' }: { pose: PoseChuto; clase?: string }) {
  return <span class={`chuto-caja ${clase}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: chutoSvg(pose, { animado: true, sombra: true }) }} />
}
