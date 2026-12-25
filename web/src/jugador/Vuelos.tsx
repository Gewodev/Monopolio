import { soles } from '../comun/catalogo.ts'
import { Pieza } from './Paso.tsx'
import { piezas } from './piezasDinero.ts'

export interface Vuelo { id: number; monto: number }

/** El dinero entra desde el tablero o se va hacia él. El texto accesible sale de los avisos. */
export function Vuelos({ items }: { items: Vuelo[] }) {
  return (
    <div class="vuelos" aria-hidden="true">
      {items.map(v => (
        <div key={v.id} class={`vuelo ${v.monto > 0 ? 'entra' : 'sale'}`}>
          {piezas(v.monto, 4).map((p, i) => <span key={i} class={p < 10 ? 'suelta' : ''} style={{ '--i': i }}><Pieza v={p} /></span>)}
          <b>{v.monto > 0 ? '+' : '−'} {soles(Math.abs(v.monto))}</b>
        </div>
      ))}
    </div>
  )
}
