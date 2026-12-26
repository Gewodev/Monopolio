import { useEffect, useState } from 'preact/hooks'
import { balance, type FaseFin, type Vista } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { ajustes } from '../comun/ajustes.ts'
import { COLORES, soles } from '../comun/catalogo.ts'
import type { InfoSala, MesaCelular } from '../comun/contrato.ts'
import { Icono } from '../comun/Icono.tsx'
import { Retrato } from '../comun/Retrato.tsx'
import { sonar } from '../comun/sonido.ts'
import { Disco, tono } from '../jugador/piezas.tsx'
import { nombreDe, unir } from '../jugador/util.ts'

/** Cuántas partidas lleva ganadas en esta sala. */
export const Victorias = ({ n }: { n: number }) => <span class="victorias" aria-label={`${n} ${n === 1 ? 'partida ganada' : 'partidas ganadas'} en esta sala`}><Icono nombre="trofeo" tam={14} />{n}</span>

/** Primero «¡Se acabó!», después suben el tercero, el segundo y quien ganó, y al final las cuentas de todos. */
const ACTOS = [1700, 900, 900, 1500] as const

export function Final({ fase, mesa, info, vista, yo }: { fase: FaseFin; mesa: MesaCelular; info: InfoSala; vista: Vista; yo: string }) {
  const [acto, setActo] = useState(() => (ajustes.value.movimiento ? 4 : 0)), [mirar, setMirar] = useState(false)
  useEffect(() => {
    if (acto >= ACTOS.length) return
    const t = setTimeout(() => { setActo(acto + 1); if (acto === 2) sonar(fase.ganadores.includes(yo) ? 'victoria' : 'ultima'); else if (acto < 2) sonar('sello') }, ACTOS[acto])
    return () => clearTimeout(t)
  }, [acto])
  const de = (id: string) => info.asientos.find(a => a.id === id)
  const filas = fase.clasificacion.map((id, i) => {
    const b = balance(vista, id)
    return { id, b, puesto: fase.ganadores.includes(id) ? 1 : i + 1, quebro: vista.eliminados.includes(id), total: b.dinero + b.terrenos + b.obras }
  })
  const [primero, segundo] = filas, desempate = !!primero && !!segundo && segundo.puesto > 1 && !segundo.quebro && segundo.total === primero.total
  const gane = fase.ganadores.includes(yo), empate = fase.ganadores.length > 1, manda = info.anfitrion === yo
  if (mirar) return <button type="button" class="boton accion ver-final" onClick={() => { setMirar(false); setActo(4) }}><Icono nombre="trofeo" />Ver el podio</button>
  return (
    <section class={`final-linea acto${acto}`} role="dialog" aria-modal="true" aria-label="Final de la partida" onClick={() => { if (acto < 4) setActo(a => Math.max(1, a)) }}>
      {acto === 0 ? <div class="final-corte"><Anfitrion pose="alto" quien="pareja" /><h1>¡Se acabó!</h1><p>{fase.motivo === 'tiempo' ? 'Se cumplió el tiempo' : fase.motivo === 'acuerdo' ? 'La sala decidió contar' : 'Solo queda una persona en pie'}</p></div> : <>
        <div class="final-escena">
          {acto >= 3 && !ajustes.value.movimiento && <div class="final-papel" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ '--i': i, '--x': `${(i * 37) % 100}%`, background: COLORES[i % 8]!.hex }} />)}</div>}
          <h1 aria-live="polite">{acto < 3 ? 'El podio' : gane ? (empate ? '¡Empate en el primer puesto!' : '¡Ganaste!') : `${empate ? 'Empatan' : 'Gana'} ${unir(fase.ganadores.map(id => nombreDe(vista, id, yo)))}`}</h1>
          <ol class="final-podio">{[1, 0, 2].map(n => {
            const f = filas[n], a = f && de(f.id)
            if (!f) return null
            return <li key={f.id} class={`p${n + 1}${acto >= 3 - n ? ' sube' : ''}`} style={tono(a)}><span class="final-ficha">{a && <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} />}</span><div><b>{f.puesto}</b><span>{nombreDe(vista, f.id, yo)}</span></div></li>
          })}</ol>
        </div>
        {acto >= 4 && <div class="final-cuentas">
          <ol>{filas.map(f => <li key={f.id} class={f.id === yo ? 'yo' : ''}><b>{f.puesto}</b><Disco a={de(f.id)} tam={34} /><p><b>{nombreDe(vista, f.id, yo)}</b><small>{f.quebro ? 'Quebró' : `${soles(f.b.dinero)} y ${soles(f.b.terrenos + f.b.obras)} en bienes`}</small></p>{!!info.victorias?.[f.id] && <Victorias n={info.victorias[f.id]!} />}<strong>{f.quebro ? '' : soles(f.total)}</strong></li>)}</ol>
          <footer><button type="button" class="boton contorno" onClick={() => setMirar(true)}>Ver el tablero</button>
            {manda ? <button type="button" class="boton accion" onClick={() => mesa.mandar({ que: 'otra' })}>Jugar otra</button> : <button type="button" class="boton oscuro" onClick={() => mesa.salir()}>Salir</button>}</footer>
          {desempate && <p class="nota">Mismo total: gana quien tiene más dinero.</p>}
          {!manda && <p class="nota">Si {de(info.anfitrion ?? '')?.nombre ?? 'el anfitrión'} arma otra partida, entras sin hacer nada.</p>}
        </div>}
      </>}
    </section>
  )
}
