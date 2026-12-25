import { balance, type Estado, type FaseFin } from '@soles/motor'
import { colorDe, soles } from '../comun/catalogo.ts'
import { Retrato } from '../comun/Retrato.tsx'
import type { MesaTablero } from '../comun/contrato.ts'
import { titular } from './Relato.tsx'

const MOTIVO: Record<FaseFin['motivo'], string> = { tiempo: 'Se cumplió el tiempo', acuerdo: 'La mesa decidió terminar', bancarrota: 'Nadie más quedó en pie' }

/** Sin «S/»: en la tabla lo lleva solo el total. */
const cifra = (n: number): string => soles(n).replace(/^S\/\s*/, '')

/** La tabla final, al lado del podio: con qué ganó quien ganó y con qué quedó cada uno. */
export function Final({ mesa, estado, fin }: { mesa: MesaTablero; estado: Estado; fin: FaseFin }) {
  const { asientos } = mesa.info.value
  const de = (id: string) => asientos.find(a => a.id === id)
  const filas = fin.clasificacion.flatMap((id, i) => {
    const a = de(id), b = balance(estado, id)
    return a ? [{ a, b, puesto: fin.ganadores.includes(id) ? 1 : i + 1, gana: fin.ganadores.includes(id), quebro: estado.eliminados.includes(id), total: b.dinero + b.terrenos + b.obras }] : []
  })
  const primero = filas[0]
  if (!primero) return null
  const segundo = filas[1], desempate = !!segundo && !segundo.gana && !segundo.quebro && segundo.total === primero.total
  const partes = [['Dinero', primero.b.dinero, 'dinero'], ['Terrenos', primero.b.terrenos, 'terrenos'], ['Construcciones', primero.b.obras, 'obras']] as const
  return (
    <section class={`final${filas.length > 5 ? ' llena' : ''}`} role="dialog" aria-label="Fin de la partida">
      <header>
        <p>{MOTIVO[fin.motivo]} en la ronda {estado.ronda}</p>
        <h1>{titular(fin.ganadores.map(id => de(id)?.nombre ?? ''))}</h1>
        <output>{soles(primero.total)}</output>
        {desempate && <p>Mismo total: gana quien tiene más dinero.</p>}
      </header>
      <div class="final-partes">
        <div class="final-barra" aria-hidden="true">{partes.map(([n, v, c]) => v > 0 && <i key={n} class={c} style={{ flexGrow: v }} />)}</div>
        <dl>{partes.map(([n, v, c]) => <div key={n} class={c}><dt>{n}</dt><dd>{soles(v)}</dd></div>)}</dl>
      </div>
      <table>
        <thead><tr><th colSpan={2}>Jugador</th><th class="parte">Dinero</th><th class="parte">Terrenos</th><th class="parte">Constr.</th><th>Total</th></tr></thead>
        <tbody>{filas.map((f, i) => (
          <tr key={f.a.id} class={f.gana ? 'gana' : f.quebro ? 'quebro' : ''} style={{ '--c': colorDe(f.a.color).hex, '--i': i }}>
            <th scope="row">{f.puesto}</th>
            <td><Retrato ficha={f.a.ficha} acabado={f.a.acabado} color={f.a.color} nombre={f.a.nombre} /><span>{f.a.nombre}</span></td>
            {f.quebro ? <td class="fuera" colSpan={4}>Quebró</td> : <><td class="parte">{cifra(f.b.dinero)}</td><td class="parte">{cifra(f.b.terrenos)}</td><td class="parte">{cifra(f.b.obras)}</td><td>{soles(f.total)}</td></>}
          </tr>
        ))}</tbody>
      </table>
      <button class="boton sol grande" onClick={() => mesa.otraPartida()}>Jugar otra</button>
    </section>
  )
}
