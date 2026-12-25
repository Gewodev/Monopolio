import { patrimonio, type Estado, type FaseFin } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { colorDe, soles } from '../comun/catalogo.ts'
import { Retrato } from '../comun/Retrato.tsx'
import type { MesaTablero } from '../comun/contrato.ts'

export function Final({ mesa, estado, fin }: { mesa: MesaTablero; estado: Estado; fin: FaseFin }) {
  const { asientos } = mesa.info.value
  const de = (id: string) => asientos.find(a => a.id === id)
  const ganan = fin.ganadores.map(id => de(id)?.nombre ?? '')
  return (
    <section class="final" role="dialog" aria-label="Fin de la partida">
      <header><Anfitrion pose="gana" clase="final-chuto" /><div><p>{fin.motivo === 'tiempo' ? 'Se acabó el tiempo' : 'Nadie más quedó en pie'}</p><h1>{ganan.length > 1 ? `Empatan ${ganan.join(' y ')}` : `¡Ganó ${ganan[0]}!`}</h1></div></header>
      <ol>
        {fin.clasificacion.map((id, i) => {
          const a = de(id)
          return a && (
            <li key={id} class={fin.ganadores.includes(id) ? 'gana' : ''} style={{ '--c': colorDe(a.color).hex, '--i': i }}>
              <b>{i + 1}</b><Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} /><span>{a.nombre}</span>
              <strong>{estado.eliminados.includes(id) ? 'Quebró' : soles(patrimonio(estado, id))}</strong>
            </li>
          )
        })}
      </ol>
      <button class="boton sol grande" onClick={() => mesa.otraPartida()}>Jugar otra</button>
    </section>
  )
}
