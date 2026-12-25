import { useEffect, useRef, useState } from 'preact/hooks'
import { cima } from '@soles/motor'
import { Sala } from '../sala/Sala.tsx'
import { crearMesaTablero, type MesaTableroRecuperable } from './anfitrion.ts'
import type { Escena } from './escena/index.ts'
import { Avisos } from './Avisos.tsx'
import { Final } from './Final.tsx'
import { aplicarGusto, gusto, Menu } from './Menu.tsx'
import { Placas } from './Placas.tsx'
import './tablero.css'

let mesa: MesaTableroRecuperable | null = null
const laMesa = () => (mesa ??= demo ?? crearMesaTablero())
/** Tablero sin red para revisar pantallas: `/tablero?demo=compra`. No entra en la versión publicada. */
const demo = import.meta.env.DEV && new URLSearchParams(location.search).has('demo') ? (await import('./demo.ts')).crearMesaDemo(new URLSearchParams(location.search)) : null

export default function Tablero() {
  const m = laMesa()
  const caja = useRef<HTMLDivElement>(null)
  const [escena, setEscena] = useState<Escena | null>(null)
  const [menu, setMenu] = useState(false)
  const [carta, setCarta] = useState(false)
  const { etapa, pausada } = m.info.value
  const guardada = m.guardada.value
  const enSala = etapa === 'sala'

  // La escena se prepara mientras la gente entra, para que la partida arranque sin espera.
  useEffect(() => {
    let viva = true
    let hecha: Escena | null = null
    const t = setTimeout(() => {
      void import('./escena/index.ts').then(({ crearEscena }) => {
        if (!viva || !caja.current) return
        hecha = crearEscena(caja.current, { calidad: gusto.value.calidad, velocidad: gusto.value.velocidad, sonido: { volumen: gusto.value.volumen } })
        hecha.vista(gusto.value.vista)
        hecha.alMostrarCarta(setCarta)
        m.usarAnimador(hecha)
        setEscena(hecha)
        const e = m.estado.value
        if (e) hecha.poner(e, m.info.value.asientos)
      }).catch(() => { /* Sin WebGL el juego sigue: quedan los avisos y los celulares. */ })
    }, 350)
    return () => { viva = false; clearTimeout(t); hecha?.destruir() }
  }, [])

  // En la sala, el tablero gira de fondo con las fichas de quienes ya entraron.
  const asientos = m.info.value.asientos
  useEffect(() => { escena?.exhibir(enSala ? asientos : null) }, [escena, enSala, enSala && asientos.map(a => `${a.id}${a.ficha}${a.color}${a.acabado}`).join()])

  // En la vista general, el tablero cabe entero entre las franjas de jugadores.
  useEffect(() => {
    if (!escena) return
    const ajustar = () => { const alta = innerHeight > innerWidth; escena.reservar(alta ? 0.74 : 0.93, enSala ? 0.98 : alta ? 0.97 : innerWidth / innerHeight > 1.7 ? 0.69 : 0.73) }
    ajustar()
    addEventListener('resize', ajustar)
    return () => removeEventListener('resize', ajustar)
  }, [escena, enSala])

  // La pantalla no se apaga en plena partida, donde el navegador lo permite.
  useEffect(() => {
    if (enSala) return
    let seguro: WakeLockSentinel | undefined
    const pedir = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(x => { seguro = x }, () => {}) }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { document.removeEventListener('visibilitychange', pedir); void seguro?.release() }
  }, [enSala])

  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => { if (m.info.value.etapa === 'jugando') e.preventDefault() }
    addEventListener('beforeunload', alSalir)
    return () => removeEventListener('beforeunload', alSalir)
  }, [])

  const estado = m.estado.value
  const fin = estado && !m.animando.value ? cima(estado) : null

  // En primeros planos los marcadores se apartan para dejar ver la carta y la ficha.
  const cerca = carta || !!estado && ['decidirCompra', 'subasta', 'fin'].includes(cima(estado).tipo) && !m.animando.value
  return (
    <div class={`mesa${enSala ? ' en-sala' : ''}${cerca ? ' cerca' : ''}`}>
      <div class="lienzo" ref={caja} aria-hidden="true" />
      {!enSala && estado && (
        <>
          <Placas mesa={m} estado={estado} />
          <Avisos mesa={m} estado={estado} />
          <button class="boton-menu" onClick={() => setMenu(true)} aria-label="Abrir el menú de la mesa">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </>
      )}
      {fin?.tipo === 'fin' && <Final mesa={m} estado={estado!} fin={fin} />}
      {enSala && !guardada && <div class="capa-sala"><Sala mesa={m} alEmpezar={() => aplicarGusto(escena)} /></div>}
      {guardada && (
        <div class="velo opaco">
          <section class="papel" role="dialog" aria-modal="true" aria-label="Partida guardada">
            <h2>Hay una partida a medias</h2>
            <p>{guardada.jugadores} jugadores. Está tal como quedó: cada quien vuelve a entrar desde su celular.</p>
            <div class="papel-botones">
              <button class="boton sol grande" onClick={() => m.retomarGuardada()}>Continuar</button>
              <button class="enlace" onClick={() => m.descartarGuardada()}>Empezar otra y borrar esta</button>
            </div>
          </section>
        </div>
      )}
      {pausada && !menu && etapa === 'jugando' && (
        <div class="velo"><section class="papel" role="dialog" aria-label="Partida en pausa"><h2>En pausa</h2><p>Nadie pierde tiempo ni turno.</p><div class="papel-botones"><button class="boton sol grande" onClick={() => m.pausar(false)}>Seguir jugando</button></div></section></div>
      )}
      {menu && <Menu mesa={m} escena={escena} cerrar={() => setMenu(false)} />}
      {m.conexion.value === 'caida' && <p class="cinta-caida" role="alert">Se cortó la conexión con los celulares. Reconectando…</p>}
    </div>
  )
}
