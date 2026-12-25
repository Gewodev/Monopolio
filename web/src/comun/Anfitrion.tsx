import { huancaSvg, type Pose, type Quien } from '../arte/huancas.ts'
import { useMemo } from 'preact/hooks'
import '../arte/huancas.css'

export type { Pose, Quien }

/** Los anfitriones: una pareja huanca, dibujada y viva. Respiran, parpadean y actúan según la pose. */
export function Anfitrion({ pose, quien, clase = '' }: { pose: Pose; quien?: Quien; clase?: string }) {
  const html = useMemo(() => huancaSvg(pose, { quien, animado: true, sombra: true }), [pose, quien])
  // `chuto-caja` es el nombre que todavía usan las hojas del celular; se quita cuando terminen su rediseño
  return <span class={`huanca-caja chuto-caja ${clase}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}
