import { useEffect, useState } from 'preact/hooks'
import { casillas, cima, type Estado } from '@soles/motor'
import { colorDe, soles } from '../comun/catalogo.ts'
import type { Asiento } from '../comun/contrato.ts'
import { Retrato } from '../comun/Retrato.tsx'
import { Carrera, Empate, LanzaTurno, OrdenListo } from './Sorteo.tsx'
import { TratoHecho } from './EscenaTrato.tsx'
import { Disco } from './Placas.tsx'
import type { Escena } from './escena/index.ts'
import type { Anuncio, Trozo } from './escena/anuncios.ts'

/** «¡Ganó Rosa!» o, si hay empate, quiénes comparten el primer puesto. */
export const titular = (nombres: string[]): string => nombres.length > 1 ? `Empatan ${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : `¡Ganó ${nombres[0]}!`

/** Dado plano para el rótulo de la suma. */
const PUNTOS: Record<number, [number, number][]> = {
  1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]],
  5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [1, 2], [1, 3], [3, 1], [3, 2], [3, 3]],
}
const Dado = ({ v }: { v: number }) => <svg class="dado" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" />{PUNTOS[v]!.map(([x, y]) => <circle key={`${x}${y}`} cx={x * 10} cy={y * 10} r="3.9" />)}</svg>

/** Lo que el tablero dice con palabras mientras se anima: la suma, de quién es el turno, qué se cobra, y una sola línea de relato al pie. */
export function Relato({ escena, estado, mostrado, asientos, activo }: { escena: Escena; estado: Estado; /** Hasta dónde llegó la animación. */ mostrado: Estado; asientos: Asiento[]; activo: boolean }) {
  const [anuncio, setAnuncio] = useState<Anuncio | null>(null)
  const [frase, setFrase] = useState<{ n: number; t: Trozo[] } | null>(null)
  useEffect(() => { escena.alAnunciar(setAnuncio, t => setFrase(f => ({ n: (f?.n ?? 0) + 1, t }))) }, [escena])
  const de = (id: string) => asientos.find(a => a.id === id)
  const tinte = (id: string) => { const c = colorDe(de(id)?.color ?? ''); return { '--c': c.hex, '--t': c.tinta } }
  const Cara = ({ id }: { id: string }) => { const a = de(id); return a ? <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} /> : null }
  // El sorteo se ve hasta que la escena dice cómo quedó la cola: el dinero inicial ya se reparte sin él
  const [sorteada, setSorteada] = useState<string | null>(null)
  useEffect(() => { if (anuncio?.tipo === 'orden') setSorteada(mostrado.partida) }, [anuncio])
  const sorteo = cima(mostrado), sorteando = sorteo.tipo === 'sorteo' && sorteada !== mostrado.partida && anuncio?.tipo !== 'orden'
  const cine = anuncio?.tipo === 'ultima' || anuncio?.tipo === 'acabo' || anuncio?.tipo === 'puesto'
  return (
    <>
      <div class={`cine${cine ? ' si' : ''}`} aria-hidden="true" />
      <div class={`bandas${activo ? ' si' : ''}`} aria-hidden="true" />
      {sorteando && <Carrera fase={sorteo} lanza={mostrado.jugadores[mostrado.turno]!.id} asientos={asientos} />}
      {sorteando && !activo && <LanzaTurno key={mostrado.version} asiento={de(mostrado.jugadores[mostrado.turno]!.id)} otraVez={sorteo.rondas.length > 0} />}
      {anuncio?.tipo === 'empate' && <Empate asientos={anuncio.jugadores.flatMap(id => de(id) ?? [])} />}
      {anuncio?.tipo === 'orden' && <OrdenListo asientos={anuncio.orden.flatMap(id => de(id) ?? [])} />}
      {anuncio?.tipo === 'turno' && <div class="rotulo-turno" >{de(anuncio.jugador) && <Disco asiento={de(anuncio.jugador)!} />}<p><small>{estado.tiempoAgotado ? 'Última ronda: juega' : 'Es el turno de'}</small><b>{de(anuncio.jugador)?.nombre}</b></p></div>}
      {anuncio?.tipo === 'suma' && (
        <div class={`rotulo-suma${anuncio.doble ? ' doble' : ''}${anuncio.enCamino ? ' en-camino' : ''}`} role="status">
          {anuncio.dados && <p class="suma-dados"><Dado v={anuncio.dados[0]} /><Dado v={anuncio.dados[1]} /><b>{anuncio.dados[0] + anuncio.dados[1]}</b>{anuncio.doble && <span>¡Doble!</span>}</p>}
          {anuncio.destino && <p class={`suma-destino ${anuncio.destino.signo}`}><strong>{anuncio.destino.nombre}</strong><span>{anuncio.destino.texto}</span></p>}
        </div>
      )}
      {anuncio?.tipo === 'ultima' && (anuncio.faltan.length === 1 ? (
        <div class="rotulo-turno" role="status">{de(anuncio.faltan[0]!) && <Disco asiento={de(anuncio.faltan[0]!)!} />}<p><small class="ultima-lema">Última jugada de la partida</small><b>{de(anuncio.faltan[0]!)?.nombre}</b></p></div>
      ) : (
        <div class="rotulo-ultima" role="status">
          <h2>Última ronda</h2>
          <p>{anuncio.faltan.length ? 'Se cumplió el tiempo. Les queda un turno a:' : 'Se cumplió el tiempo'}</p>
          <ol>{anuncio.faltan.map(id => de(id) && <li key={id}><Disco asiento={de(id)!} /><span>{de(id)!.nombre}</span></li>)}</ol>
        </div>
      ))}
      {anuncio?.tipo === 'acabo' && (
        <div class="rotulo-acabo" role="status">
          <h2>¡Se acabó!</h2>
          <p>{anuncio.solo ? `Solo queda en pie ${de(anuncio.solo)?.nombre}` : anuncio.motivo === 'acuerdo' ? 'La mesa decidió terminar aquí' : 'Se cumplió el tiempo'}</p>
          <div class="acabo-carga"><i style={{ transform: `scaleX(${anuncio.carga})` }} /></div>
          <small>{anuncio.carga >= 1 ? 'Todo contado' : ['Contando el dinero', 'Contando los terrenos', 'Contando casas y hoteles'][Math.min(2, Math.floor(anuncio.carga * 3))]}</small>
        </div>
      )}
      {anuncio?.tipo === 'puesto' && anuncio.puesto > 0 && (
        <div class={`rotulo-puesto p${anuncio.puesto}`} key={anuncio.puesto} role="status">
          {anuncio.puesto > 1 && <b>{anuncio.puesto}.º</b>}
          <p><strong>{anuncio.puesto === 1 ? titular(anuncio.jugadores.map(j => de(j.id)?.nombre ?? '')) : de(anuncio.jugadores[0]!.id)?.nombre}</strong>
            <span>{anuncio.jugadores[0]!.total === null ? 'Quebró' : soles(anuncio.jugadores[0]!.total)}</span></p>
        </div>
      )}
      {anuncio?.tipo === 'trato' && <TratoHecho trato={anuncio.trato} estado={estado} asientos={asientos} />}
      {anuncio?.tipo === 'cobro' && (
        <div class="rotulo-cobro" style={tinte(anuncio.a)}>
          <p class="cobro-lugar">{casillas[anuncio.casilla]!.nombre}</p>
          <p class="cobro-detalle">{anuncio.detalle}</p>
          <b>{soles(anuncio.monto)}</b>
          <div><Cara id={anuncio.de} /><span><small>Paga</small>{de(anuncio.de)?.nombre}</span><i aria-hidden="true" /><Cara id={anuncio.a} /><span><small>Cobra</small>{de(anuncio.a)?.nombre}</span></div>
        </div>
      )}
      {!!frase?.t.length && activo && anuncio?.tipo !== 'suma' && anuncio?.tipo !== 'trato' && <p class="relato" key={frase.n} role="status">{frase.t.map((x, i) => (typeof x === 'string' ? x : <strong key={i} style={tinte(x.jugador)}>{de(x.jugador)?.nombre ?? 'Alguien'}</strong>))}</p>}
    </>
  )
}
