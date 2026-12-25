import { signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useEffect, useMemo, useRef } from 'preact/hooks'
import { configInicial, type Config, type NombreGrupo } from '@soles/motor'
import { huancaSvg, type Pose, type Quien } from '../arte/huancas.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { Icono } from '../comun/Icono.tsx'
import { Retrato } from '../comun/Retrato.tsx'
import { sonar } from '../comun/sonido.ts'
import { Alquiler, Casillas, Comisaria, Construir, Dudas, Ganar, Hipoteca, Minuto, Quiebra, Subasta, Trato, Turno } from './Capitulos.tsx'
import './guia.css'

interface Capitulo { id: string; titulo: string; idea: string; color: NombreGrupo; pose: Pose; quien: Quien; Cuerpo: (p: { config: Config }) => ComponentChildren }
const CAPITULOS: readonly Capitulo[] = [
  { id: 'minuto', titulo: 'El juego en un minuto', idea: 'Lo justo para sentarte a jugar ahora mismo.', color: 'desierto', pose: 'saluda', quien: 'pareja', Cuerpo: Minuto },
  { id: 'turno', titulo: 'Tu turno', idea: 'Lanza, avanza, resuelve y organiza lo tuyo.', color: 'norte', pose: 'viaja', quien: 'el', Cuerpo: Turno },
  { id: 'casillas', titulo: 'Las casillas', idea: 'Qué pasa en cada lugar del tablero.', color: 'selva', pose: 'senala', quien: 'ella', Cuerpo: Casillas },
  { id: 'alquiler', titulo: 'Comprar y cobrar', idea: 'Cada terreno tuyo cobra a quien para ahí.', color: 'centro', pose: 'fortuna', quien: 'ella', Cuerpo: Alquiler },
  { id: 'subasta', titulo: 'La subasta', idea: 'Lo que uno no quiere, lo pelean todos.', color: 'altiplano', pose: 'remate', quien: 'el', Cuerpo: Subasta },
  { id: 'construir', titulo: 'Casas y hotel', idea: 'Completa un grupo, construye parejo y llega al hotel.', color: 'misti', pose: 'obra', quien: 'ella', Cuerpo: Construir },
  { id: 'trato', titulo: 'Los tratos', idea: 'Cambia terrenos y dinero con quien quieras.', color: 'capital', pose: 'piensa', quien: 'el', Cuerpo: Trato },
  { id: 'hipoteca', titulo: 'Hipotecar', idea: 'Dinero rápido a cambio de dejar de cobrar.', color: 'desierto', pose: 'descansa', quien: 'el', Cuerpo: Hipoteca },
  { id: 'comisaria', titulo: 'La Comisaría', idea: 'Cómo se entra y las tres formas de salir.', color: 'norte', pose: 'preso', quien: 'el', Cuerpo: Comisaria },
  { id: 'quiebra', titulo: 'Deudas y quiebra', idea: 'Qué hacer cuando no te alcanza para pagar.', color: 'imperial', pose: 'pobre', quien: 'ella', Cuerpo: Quiebra },
  { id: 'ganar', titulo: 'Quién gana', idea: 'El último en pie, o el más rico al acabar el tiempo.', color: 'selva', pose: 'gana', quien: 'ella', Cuerpo: Ganar },
  { id: 'dudas', titulo: 'Dudas de la mesa', idea: 'Respuestas cortas para cuando alguien reclama.', color: 'centro', pose: 'alto', quien: 'ella', Cuerpo: Dudas },
]
const tono = (g: NombreGrupo) => ({ '--g': `var(--g-${g})`, '--gt': `var(--t-${g})` })

/** Por dónde iba quien lee. Si le toca jugar y se cierra la guía, al volver sigue en la misma página. */
const pagina = signal<number | null>(null)
const leidos = signal<ReadonlySet<string>>(new Set())

/** «Cómo se juega»: un índice y doce capítulos con prácticas que usan el motor de la partida. */
export function Guia({ config = configInicial, toca, alCerrar }: { config?: Config | undefined; toca: boolean; alCerrar: () => void }) {
  const raiz = useRef<HTMLElement>(null)
  const i = pagina.value
  const cap = i === null ? null : CAPITULOS[i]!
  const ir = (n: number | null) => { sonar('toque'); pagina.value = n }

  // El botón «atrás» del celular cierra la guía en lugar de sacar de la partida.
  const cerrar = useRef(alCerrar)
  cerrar.current = alCerrar
  useEffect(() => {
    history.pushState({ guia: true }, '')
    const atras = () => cerrar.current()
    addEventListener('popstate', atras)
    const antes = document.activeElement
    return () => {
      removeEventListener('popstate', atras)
      if ((history.state as { guia?: boolean } | null)?.guia) history.back()
      if (antes instanceof HTMLElement) antes.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    if (cap) leidos.value = new Set([...leidos.value, cap.id])
    raiz.current?.querySelector('.guia-cuerpo')?.scrollTo(0, 0)
    raiz.current?.focus({ preventScroll: true })
  }, [i])

  const alTeclear = (e: KeyboardEvent) => {
    if (e.key === 'Escape') alCerrar()
    else if (e.key === 'Tab') { // El foco no sale de la guía.
      const f = [...raiz.current!.querySelectorAll<HTMLElement>('button:not(:disabled), summary')].filter(x => x.offsetParent !== null)
      const borde = e.shiftKey ? f[0] : f.at(-1)
      if (document.activeElement === borde || (e.shiftKey && document.activeElement === raiz.current)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0])?.focus() }
    }
  }
  const sigue = i === null ? null : CAPITULOS[i + 1]

  return (
    <section ref={raiz} tabIndex={-1} class={`guia ${cap ? 'en-capitulo' : 'en-indice'}`} style={cap ? tono(cap.color) : {}} role="dialog" aria-modal="true" aria-label={cap ? `Cómo se juega: ${cap.titulo}` : 'Cómo se juega'} onKeyDown={alTeclear}>
      {toca && <button type="button" class="guia-toca" onClick={alCerrar}>Te toca jugar<span>Volver a la partida</span></button>}
      <header class="guia-alto">
        {cap && <button type="button" class="guia-redondo" aria-label="Todos los temas" onClick={() => ir(null)}><Icono nombre="atras" /></button>}
        {cap && i !== null
          ? <div class="guia-pista" role="img" aria-label={`Tema ${i + 1} de ${CAPITULOS.length}`} style={{ '--n': CAPITULOS.length, '--i': i }}>
              {CAPITULOS.map((c, k) => <i key={c.id} class={k <= i ? 'ya' : ''} style={tono(c.color)} />)}
              <span><Retrato ficha="alpaca" color="maiz" /></span>
            </div>
          : <h1>Cómo se juega</h1>}
        <button type="button" class="guia-redondo" aria-label="Cerrar la guía" onClick={alCerrar}><Icono nombre="cerrar" /></button>
      </header>

      {cap ? (
        <div class="guia-cuerpo" key={cap.id}>
          <div class="guia-portada"><div><h1>{cap.titulo}</h1><p>{cap.idea}</p></div><Anfitrion pose={cap.pose} quien={cap.quien} /></div>
          <div class="guia-texto"><cap.Cuerpo config={config} /></div>
        </div>
      ) : (
        <div class="guia-cuerpo">
          <ul class="guia-indice">{CAPITULOS.map((c, k) => <Loseta key={c.id} c={c} leido={leidos.value.has(c.id)} alTocar={() => ir(k)} />)}</ul>
        </div>
      )}

      {cap && <footer class="guia-pie">
        {sigue
          ? <button type="button" class="boton accion" onClick={() => ir(i! + 1)}><span>{sigue.titulo}</span><Icono nombre="flecha" /></button>
          : <button type="button" class="boton accion" onClick={() => { ir(null); alCerrar() }}><span>Listo, a jugar</span><Icono nombre="dados" /></button>}
      </footer>}
    </section>
  )
}

/** Un tema del índice, con la forma de una casilla del tablero: su franja de color y su dibujo. */
function Loseta({ c, leido, alTocar }: { c: Capitulo; leido: boolean; alTocar: () => void }) {
  const html = useMemo(() => huancaSvg(c.pose, { quien: c.quien }), [c])
  return (
    <li><button type="button" class="guia-loseta" style={tono(c.color)} onClick={alTocar}>
      <span class="guia-loseta-dibujo" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      <span class="guia-loseta-texto"><b>{c.titulo}</b><small>{c.idea}</small></span>
      {leido && <span class="guia-leido"><Icono nombre="listo" tam={16} /><span class="solo-lectores">Ya lo leíste</span></span>}
    </button></li>
  )
}
