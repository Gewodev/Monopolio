import type { Accion, Vista } from '@soles/motor'
import { soles } from '../comun/catalogo.ts'
import type { Forma } from './cuentas.ts'
import { foto } from './piezas.tsx'
import { cobraHoy, serieDe } from './util.ts'

/** Lo que se puede hipotecar o vender ahora. La primera que alcanza sola va marcada. */
export function Formas({ titulo, formas, faltan, vista, ocupado, jugar }: { titulo: string; formas: Forma[]; faltan: number; vista: Vista; ocupado: boolean; jugar: (a: Accion) => void }) {
  return (
    <section class="formas"><h2>{titulo}</h2>
      <ul>{formas.map((s, i) => {
        const alcanza = faltan > 0 && s.valor >= faltan
        return <li key={s.clave}><button type="button" class={`forma${alcanza && i === 0 ? ' mejor' : ''}`} style={{ '--g': serieDe(s.casilla).color }} disabled={ocupado} onClick={() => jugar(s.accion)}>
          <img src={foto(s.casilla, true)} alt="" />
          <span><b>{s.lugar}</b><small>{s.accion.tipo === 'hipotecar' ? `Hipotecar: deja de cobrar ${cobraHoy(vista, s.casilla)}` : s.texto}</small></span>
          <strong>+{soles(s.valor)}{faltan > 0 && <small>{alcanza ? 'Alcanza' : `Faltarían ${soles(faltan - s.valor)}`}</small>}</strong>
        </button></li>
      })}</ul>
    </section>
  )
}
