import { useEffect, useState } from 'preact/hooks'
import { cima, colaSorteo, type FaseSorteo, type Vista } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { soles } from '../comun/catalogo.ts'
import type { Asiento, InfoSala, MesaCelular } from '../comun/contrato.ts'
import { sonar, vibrar } from '../comun/sonido.ts'
import { Dados3D } from './Escenas.tsx'
import { empuje } from './empuje.ts'
import { Icono } from './iconos.tsx'
import { Disco, Reloj, tono } from './piezas.tsx'
import './sorteo.css'

/** Lo que se queda a la vista cómo quedó la cola, antes de empezar a jugar. */
const CIERRE = 3600

interface Puesto { id: string; suma: number | null; empatado?: boolean }

/** El orden en una sola línea, del primero al último: cada ficha camina a su puesto cuando alguien saca más. Con más de cinco van sin nombre. */
function Linea({ puestos, asientos, yo, lanza }: { puestos: Puesto[]; asientos: Asiento[]; yo: string; lanza: string | null }) {
  const n = puestos.length, lugar = (id: string) => puestos.findIndex(p => p.id === id)
  return (
    <section class={`linea-turnos${n > 5 ? ' llena' : ''}`} style={{ '--n': n }}>
      <div class="linea-puestos" aria-hidden="true">{puestos.map((_, i) => <b key={i}>{i + 1}.º</b>)}</div>
      {/* Siempre en el orden de los asientos: así cada ficha se desliza en vez de saltar */}
      <ol aria-label="Orden de los turnos">{asientos.filter(a => lugar(a.id) >= 0).map(a => {
        const i = lugar(a.id), p = puestos[i]!, nombre = a.id === yo ? 'Tú' : a.nombre
        return (
          <li key={a.id} class={`${a.id === yo ? 'soy' : ''}${a.id === lanza ? ' lanza' : ''}${p.suma === null ? ' falta' : ''}${p.empatado ? ' empata' : ''}`} style={{ ...tono(a), '--i': i }}
            aria-label={`${i + 1}.º ${nombre}, ${p.suma === null ? 'falta lanzar' : `sacó ${p.suma}${p.empatado ? ', empate' : ''}`}`}>
            <Disco a={a} tam={46} /><strong key={p.suma ?? 'falta'}>{p.suma ?? '?'}</strong>{(n <= 5 || a.id === yo) && <span>{nombre}</span>}
          </li>
        )
      })}</ol>
    </section>
  )
}

/** Quién va primero: cada persona lanza sus dados y el número más alto empieza. Quien empata vuelve a lanzar. */
export function Sorteo({ mesa, vista, fase, yo, info }: { mesa: MesaCelular; vista: Vista; fase: FaseSorteo; yo: string; info: InfoSala }) {
  const lanza = vista.jugadores[vista.turno]!.id, mio = lanza === yo, quien = info.asientos.find(a => a.id === lanza)
  const enviando = mesa.enviando.value, volaron = mesa.animando.value !== null, puede = mio && !enviando && !volaron && mesa.opciones.value.some(o => o.tipo === 'tirar')
  const cola = colaSorteo(fase), empatados = cola.filter(p => p.empatado), desempate = cola.find(p => p.id === lanza)?.empatado
  const lanzar = (g?: Parameters<MesaCelular['jugar']>[1]) => { void mesa.jugar({ tipo: 'tirar' }, g).then(r => { if (!r.ok) sonar('error') }) }
  useEffect(() => { if (puede) vibrar([45, 70, 45]) }, [puede])
  const nombres = empatados.map(p => (p.id === yo ? 'tú' : info.asientos.find(a => a.id === p.id)?.nombre ?? '')).join(', ').replace(/, ([^,]*)$/, ' y $1')
  return (
    <main class={`sorteo${mio ? ' mio' : ''}`} style={tono(quien)}>
      <header>
        <Disco a={quien} tam={64} />
        <h1 aria-live="polite"><small>{desempate ? 'Desempate' : '¿Quién va primero?'}</small>{mio ? (volaron ? '¡Ahí van!' : '¡Te toca lanzar!') : `Lanza ${quien?.nombre ?? ''}`}</h1>
        <Reloj mesa={mesa} callado={!mio} />
      </header>
      <Linea puestos={cola} asientos={info.asientos} yo={yo} lanza={lanza} />
      <section class="sorteo-mesa">
        {mio ? <>
          <div class="bandeja-dados">
            <Dados3D activo={puede} alLanzar={lanzar} />
            {!volaron && <p class="lanzar-guia" aria-hidden="true"><Icono nombre="arriba" tam={40} />Desliza hacia el tablero</p>}
            {volaron && <p class="sorteo-mira"><b>Mira el tablero</b></p>}
          </div>
          <button class="boton accion" type="button" disabled={!puede} onClick={() => { if (document.querySelector('.dados-mano.lista canvas')) empuje.value++; else lanzar() }}>Lanzar los dados</button>
        </> : <><Anfitrion pose={volaron ? 'senala' : empatados.length > 1 ? 'piensa' : 'baile'} quien="pareja" clase="sorteo-pareja" /><p class="sorteo-espera">{volaron ? 'Mira el tablero: los dados están rodando.' : empatados.length > 1 ? `Empate entre ${nombres}: vuelven a lanzar.` : cola.some(p => p.id === yo && p.dados) ? 'Ya lanzaste. Falta el resto de la mesa.' : 'Prepárate: pronto te toca a ti.'}</p></>}
      </section>
    </main>
  )
}

/** Cómo quedó: el orden, mi puesto y el dinero con el que empiezo. */
function Listo({ orden, suma, inicial, yo, info }: { orden: string[]; suma: Record<string, number>; inicial: number; yo: string; info: InfoSala }) {
  const i = orden.indexOf(yo), primero = info.asientos.find(a => a.id === orden[0])
  return (
    <main class="sorteo listo" style={tono(primero)}>
      <header><Disco a={primero} tam={64} /><h1 aria-live="polite"><small>El orden está listo</small>{i === 0 ? '¡Empiezas tú!' : `Empieza ${primero?.nombre ?? ''}`}</h1></header>
      <Linea puestos={orden.map(id => ({ id, suma: suma[id] ?? null }))} asientos={info.asientos} yo={yo} lanza={orden[0]!} />
      <section class="sorteo-mesa"><Anfitrion pose="saluda" quien="pareja" clase="sorteo-pareja" /><p class="sorteo-espera">{i > 0 && <>Tú vas <b>{i + 1}.º</b>. </>}Recibes <b>{soles(inicial)}</b> para empezar.</p></section>
    </main>
  )
}

/** Muestra el sorteo mientras dura, un momento su resultado, y después nada: sigue la partida de siempre. */
export function useSorteo(mesa: MesaCelular | null): preact.VNode | null {
  const [listo, setListo] = useState<{ orden: string[]; suma: Record<string, number> } | null>(null)
  useEffect(() => {
    if (!mesa) return
    let reloj: ReturnType<typeof setTimeout> | undefined
    const dejar = mesa.alPasar(eventos => {
      const ev = eventos.find(e => e.tipo === 'orden')
      if (!ev) return
      setListo({ orden: ev.orden, suma: Object.fromEntries((ev.rondas[0] ?? []).map(t => [t.jugador, t.dados[0] + t.dados[1]])) })
      sonar('turno')
      clearTimeout(reloj)
      reloj = setTimeout(() => setListo(null), CIERRE)
    })
    return () => { dejar(); clearTimeout(reloj) }
  }, [mesa])
  const vista = mesa?.vista.value, info = mesa?.info.value, yo = mesa?.yo.value
  if (!mesa || !vista || !info || !yo) return null
  const f = cima(vista)
  if (f.tipo === 'sorteo') return <Sorteo mesa={mesa} vista={vista} fase={f} yo={yo} info={info} />
  return listo && <Listo {...listo} inicial={vista.config.inicial} yo={yo} info={info} />
}
