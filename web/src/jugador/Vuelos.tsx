import { soles } from '../comun/catalogo.ts'
import { Billete, desglosar, Moneda } from './Dinero.tsx'

export interface Vuelo { id: number; monto: number; texto: string }

/** Hasta cuatro piezas que resumen el monto. */
function piezas(monto: number): number[] {
  const out: number[] = []
  for (const [v, n] of [...desglosar(Math.abs(monto))].sort((a, b) => b[0] - a[0])) for (let i = 0; i < n && out.length < 4; i++) out.push(v)
  return out
}

/** El dinero entra desde el tablero o se va hacia él. El texto accesible sale de los avisos. */
export function Vuelos({ items }: { items: Vuelo[] }) {
  return (
    <div class="vuelos" aria-hidden="true">
      {items.map(v => (
        <div key={v.id} class={`vuelo ${v.monto > 0 ? 'entra' : 'sale'}`}>
          {piezas(v.monto).map((p, i) => <span key={i} style={{ '--i': i }}>{p >= 10 ? <Billete valor={p} /> : <Moneda valor={p} />}</span>)}
          <b>{v.monto > 0 ? '+' : '−'} {soles(Math.abs(v.monto))}</b>
        </div>
      ))}
    </div>
  )
}
