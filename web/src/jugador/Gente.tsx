import { useState } from 'preact/hooks'
import { casillas, patrimonio, propiedadesDe, type Opcion, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { colorDe, soles } from '../comun/catalogo.ts'
import { Barrios } from './piezas.tsx'
import { Retrato } from './retrato.tsx'
import { nombreDe } from './util.ts'

/** Saldo, propiedades y posición de cada jugador. Todo lo público se puede consultar. */
export function Gente({ vista, yo, asientos, esperando }: { vista: Vista; yo: string; asientos: Asiento[]; esperando: string[]; opciones?: Opcion[] }) {
  const [abierto, setAbierto] = useState<string | null>(null)
  const orden = [...vista.jugadores].sort((a, b) => Number(b.activo) - Number(a.activo) || patrimonio(vista, b.id) - patrimonio(vista, a.id))
  const mayor = Math.max(1, ...orden.map(j => patrimonio(vista, j.id)))
  return (
    <div class="pestana gente">
      <ul>
        {orden.map((j, i) => {
          const a = asientos.find(x => x.id === j.id)
          const props = propiedadesDe(vista, j.id)
          const total = patrimonio(vista, j.id)
          return (
            <li key={j.id} class={`persona${j.activo ? '' : ' fuera'}${esperando.includes(j.id) ? ' juega' : ''}`} style={{ '--c': colorDe(a?.color ?? 'carmin').hex }}>
              <button type="button" aria-expanded={abierto === j.id} onClick={() => setAbierto(abierto === j.id ? null : j.id)}>
                {a && <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} tam={58} />}
                <span class="persona-datos"><b>{i + 1}. {nombreDe(vista, j.id, yo)}</b><small>{!j.activo ? 'Quebró' : a && !a.conectado ? 'Sin conexión' : j.comisaria !== null ? 'En la Comisaría' : casillas[j.casilla]?.nombre}</small></span>
                <span class="persona-saldo"><b>{soles(j.efectivo)}</b><small>{props.length} terreno{props.length === 1 ? '' : 's'}</small></span>
                <span class="persona-total"><i style={{ width: `${(total / mayor) * 100}%` }} /><em>Patrimonio {soles(total)}</em></span>
              </button>
              {abierto === j.id && <Barrios vista={vista} de={j.id} />}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
