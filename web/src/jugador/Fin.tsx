import { balance, type Fase } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { soles } from '../comun/catalogo.ts'
import type { Asiento } from '../comun/contrato.ts'
import type { PropsEscena } from './Escenas.tsx'
import { Disco, Escena, tono } from './piezas.tsx'
import { nombreDe, unir } from './util.ts'
import './fin.css'

/** Mientras la pantalla grande cuenta y arma el podio: se acabó, sin adelantar quién ganó. */
export function SeAcabo({ asiento }: { asiento: Asiento | undefined }) {
  return (
    <div class="se-acabo" role="status" style={tono(asiento)}>
      <h1>¡Se acabó!</h1>
      <Disco a={asiento} tam={168} />
      <div class="se-acabo-carga"><i /></div>
      <p>Mira el podio en la pantalla grande</p>
    </div>
  )
}

/** Cómo me fue, el podio y con qué quedó cada uno. */
export function Fin({ vista, yo, asientos, alVolver, fase }: PropsEscena & { fase: Extract<Fase, { tipo: 'fin' }> }) {
  const de = (id: string) => asientos.find(a => a.id === id)
  const filas = fase.clasificacion.map((id, i) => {
    const b = balance(vista, id)
    return { id, b, puesto: fase.ganadores.includes(id) ? 1 : i + 1, quebro: vista.eliminados.includes(id), total: b.dinero + b.terrenos + b.obras }
  })
  const mia = filas.find(f => f.id === yo), gane = mia?.puesto === 1, empate = fase.ganadores.length > 1
  const rotulo = gane ? (empate ? '¡Empate en el primer puesto!' : '¡Ganaste!') : `${empate ? 'Empatan' : 'Ganó'} ${unir(fase.ganadores.map(id => nombreDe(vista, id, yo)))}`
  const [primero, segundo] = filas, desempate = !!primero && !!segundo && segundo.puesto > 1 && !segundo.quebro && segundo.total === primero.total
  const partes = mia ? [['Dinero', mia.b.dinero], ['Terrenos', mia.b.terrenos], ['Construcciones', mia.b.obras]] as const : []
  return (
    <Escena titulo={rotulo} clase="fin" pie={<button class="boton oscuro" type="button" onClick={alVolver}>Ver mis cartas</button>}
      alLado={<div class="fin-podio" aria-hidden="true">
        <ol>{[1, 0, 2].map(n => { const f = filas[n]; return f ? <li key={f.id} class={`p${f.puesto}`} style={{ ...tono(de(f.id)), '--n': n }}><Disco a={de(f.id)} tam={n ? 72 : 96} /><b>{f.puesto}</b></li> : <li key={n} class="nadie" /> })}</ol>
      </div>}>
      {mia && <section class={`fin-mio${gane ? ' gane' : ''}`} style={tono(de(yo))}>
        {gane && <Anfitrion pose="gana" quien="pareja" />}
        <h2>{gane ? 'Tu patrimonio' : mia.quebro ? `Quebraste: ${mia.puesto}.º puesto` : `Quedaste en el ${mia.puesto}.º puesto`}</h2>
        {!mia.quebro && <><strong>{soles(mia.total)}</strong><dl>{partes.map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{soles(v)}</dd></div>)}</dl></>}
      </section>}
      {desempate && <p class="fin-desempate">Mismo total: gana quien tiene más dinero.</p>}
      <ol class="clasificacion">{filas.map(f => (
        <li key={f.id} class={f.id === yo ? 'yo' : ''}><b>{f.puesto}</b><Disco a={de(f.id)} tam={40} /><span>{nombreDe(vista, f.id, yo)}</span><strong>{f.quebro ? 'Quebró' : soles(f.total)}</strong></li>
      ))}</ol>
    </Escena>
  )
}
