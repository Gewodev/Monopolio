import { chutoSvg, type PoseChuto } from '../arte/chuto.ts'
import '../arte/chuto.css'

export type Pose = PoseChuto
export type Quien = 'ella' | 'el' | 'pareja'

/** Los anfitriones huancas, dibujados y vivos: respiran, parpadean y actúan según la pose. */
export function Anfitrion({ pose, clase = '' }: { pose: Pose; quien?: Quien; clase?: string }) {
  return <span class={`chuto-caja ${clase}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: chutoSvg(pose, { animado: true, sombra: true }) }} />
}
