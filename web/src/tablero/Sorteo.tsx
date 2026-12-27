import { useEffect, useState } from 'preact/hooks'
import { colaSorteo, type FaseSorteo } from '@soles/motor'
import { colorDe } from '../comun/catalogo.ts'
import type { Asiento } from '../comun/contrato.ts'
import { Retrato } from '../comun/Retrato.tsx'

/** Antes de empezar cada quien lanza para saber su turno. Aquí, lo que la mesa ve mientras tanto. */

const tinte = (a: Asiento) => { const c = colorDe(a.color); return { '--c': c.hex, '--t': c.tinta } }
const Figura = ({ a }: { a: Asiento }) => <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} />

/** Lo que dura el nombre en grande; después queda el aviso al pie y se ven los dados. */
const GRANDE = 1700

/** A quién le toca lanzar: su nombre cruza la mesa con su color. */
export function LanzaTurno({ asiento, otraVez }: { asiento: Asiento | undefined; otraVez: boolean }) {
  const [si, setSi] = useState(true)
  useEffect(() => { const t = setTimeout(() => setSi(false), GRANDE); return () => clearTimeout(t) }, [])
  if (!asiento || !si) return null
  return (
    <div class="lanza-turno" style={{ ...tinte(asiento), '--largo': Math.max(4, asiento.nombre.length) }}>
      <p role="status"><small>{otraVez ? 'Desempate: lanza' : 'Lanza'}</small><b>{asiento.nombre}</b></p>
      <Figura a={asiento} />
    </div>
  )
}

/** La cola en una esquina: las figuritas se adelantan según lo que sacó cada quien. */
export function Carrera({ fase, lanza, asientos }: { fase: FaseSorteo; lanza: string; asientos: Asiento[] }) {
  const cola = colaSorteo(fase), lugar = new Map(cola.map((p, i) => [p.id, i]))
  return (
    <section class="carrera" aria-label="Orden de los turnos" style={{ '--n': cola.length }}>
      <h2>¿Quién va primero?</h2>
      {/* En el orden de los asientos, para que cada figurita camine a su puesto en vez de saltar */}
      <ol>{asientos.filter(a => lugar.has(a.id)).map(a => {
        const i = lugar.get(a.id)!, p = cola[i]!
        return (
          <li key={a.id} class={`${a.id === lanza ? 'lanza' : ''}${p.suma === null ? ' falta' : ''}${p.empatado ? ' empata' : ''}`} style={{ ...tinte(a), '--i': i }} aria-label={`${i + 1}: ${a.nombre}${p.suma === null ? ', falta lanzar' : `, sacó ${p.suma}`}`}>
            <b>{a.nombre}</b><span key={i} class="carrera-figura"><Figura a={a} /></span><i key={`s${p.suma}`}>{p.suma ?? '?'}</i>
          </li>
        )
      })}</ol>
      <div class="carrera-pista" aria-hidden="true">{cola.map((_, i) => <span key={i}>{i + 1}.º</span>)}</div>
    </section>
  )
}

/** Sacaron lo mismo: vuelven a lanzar solo ellos. */
export const Empate = ({ asientos }: { asientos: Asiento[] }) => (
  <div class="lanza-turno empate"><p role="status"><small>Sacaron lo mismo</small><b>¡Empate!</b><span>{asientos.map(a => a.nombre).join(' y ').replace(/ y (?=.* y )/g, ', ')} lanzan otra vez</span></p></div>
)

/** Cómo quedó la cola. */
export const OrdenListo = ({ asientos }: { asientos: Asiento[] }) => (
  <div class="orden-listo" role="status" style={asientos[0] && tinte(asientos[0])}>
    <h2><small>Empieza</small>{asientos[0]?.nombre}</h2>
    <ol>{asientos.map((a, i) => <li key={a.id} style={{ ...tinte(a), '--i': i }}><i>{i + 1}</i><Figura a={a} /><b>{a.nombre}</b></li>)}</ol>
  </div>
)
