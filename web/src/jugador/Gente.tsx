import { useState } from 'preact/hooks'
import { casillas, patrimonio, type Opcion, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { Casa, Hotel } from '../comun/Obra.tsx'
import { Icono } from './iconos.tsx'
import { Disco, Lomo, Tacos, tono } from './piezas.tsx'
import { contar, misSeries, nombreDe, opcion } from './util.ts'

/** Cada jugador con su dinero, dónde está y lo que ha reunido. Todo lo público se puede consultar. */
export function Gente({ vista, yo, asientos, esperando, opciones, abrir, cambiarCon }: {
  vista: Vista; yo: string; asientos: Asiento[]; esperando: string[]; opciones: Opcion[]; abrir: (id: number, entre: number[]) => void; cambiarCon: (id: string) => void
}) {
  const [abierto, setAbierto] = useState<string | null>(null)
  const destinos = opcion(opciones, 'proponerTrato')?.con ?? []
  const orden = [...vista.jugadores].sort((a, b) => Number(b.activo) - Number(a.activo) || patrimonio(vista, b.id) - patrimonio(vista, a.id))
  return (
    <ul class="gente">
      {orden.map((j, i) => {
        const a = asientos.find(x => x.id === j.id)
        const n = contar(vista, j.id)
        const suyas = misSeries(vista, j.id).flatMap(s => s.mias)
        const ver = abierto === j.id
        const donde = !j.activo ? 'Quebró' : a && !a.conectado ? 'Sin conexión' : j.comisaria !== null ? 'En la Comisaría' : `En ${casillas[j.casilla]?.nombre}`
        return (
          <li key={j.id} class={`persona${j.activo ? '' : ' fuera'}${esperando.includes(j.id) ? ' juega' : ''}`} style={tono(a)}>
            <button type="button" aria-expanded={ver} onClick={() => setAbierto(ver ? null : j.id)}>
              <Disco a={a} tam={60} />
              <span class="persona-quien"><b>{nombreDe(vista, j.id, yo)}</b><small>{donde}</small></span>
              <span class="persona-dinero"><strong>{soles(j.efectivo)}</strong><small>{i + 1}.º, vale {soles(patrimonio(vista, j.id))}</small></span>
              <span class="persona-tiene"><span><Icono nombre="cartas" tam={18} />{n.terrenos}</span><span><Casa />{n.casas}</span><span><Hotel />{n.hoteles}</span><Tacos vista={vista} de={j.id} /></span>
            </button>
            {ver && <div class="persona-cartas">
              {suyas.length ? <div class="lomos">{suyas.map(id => <Lomo key={id} id={id} vista={vista} alTocar={() => abrir(id, suyas)} />)}</div> : <p class="nota">Todavía no tiene cartas.</p>}
              {destinos.includes(j.id) && <button type="button" class="boton oscuro" onClick={() => cambiarCon(j.id)}><Icono nombre="tratos" />Cambiar con {j.nombre}</button>}
            </div>}
          </li>
        )
      })}
    </ul>
  )
}
