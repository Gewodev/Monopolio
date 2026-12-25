import { computed } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { cima, faseDelTurno, type Estado } from '@soles/motor'
import { Sala } from '../sala/Sala.tsx'
import { crearMesaTablero, type MesaTableroRecuperable } from './anfitrion.ts'
import type { Escena } from './escena/index.ts'
import { Icono } from '../comun/Icono.tsx'
import { sonar } from '../comun/sonido.ts'
import { Avisos } from './Avisos.tsx'
import { Entrada } from './Entrada.tsx'
import { Final } from './Final.tsx'
import { aplicarGusto, gusto, Menu } from './Menu.tsx'
import { Placas } from './Placas.tsx'
import { Relato } from './Relato.tsx'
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
  const [falla, setFalla] = useState(false)
  const [plano, setPlano] = useState(false)
  // Lo que ya cambió de manos en la escena, sobre el último estado mostrado
  const [pagos, setPagos] = useState<{ base: Estado | null; de: Record<string, number> }>({ base: null, de: {} })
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
        hecha.alFallar(() => setFalla(true))
        hecha.alAcercarse(setPlano)
        hecha.alMoverDinero((id, cambio) => setPagos(p => { const base = m.mostrado.value, de = p.base === base ? p.de : {}; return { base, de: { ...de, [id]: (de[id] ?? 0) + cambio } } }))
        m.usarAnimador(hecha)
        setEscena(hecha)
        const e = m.estado.value
        if (e) hecha.poner(e, m.info.value.asientos)
      }).catch(() => { if (viva) setFalla(true) /* El juego sigue: quedan los avisos y los celulares. */ })
    }, 350)
    return () => { viva = false; clearTimeout(t); hecha?.destruir() }
  }, [])

  // En la sala, el tablero gira de fondo con las fichas de quienes ya entraron.
  const asientos = m.info.value.asientos
  useEffect(() => { escena?.exhibir(enSala ? asientos : null) }, [escena, enSala, enSala && asientos.map(a => `${a.id}${a.ficha}${a.color}${a.acabado}`).join()])

  // Cada persona que se sienta a la mesa se oye.
  const sentados = useRef(asientos.length)
  useEffect(() => {
    if (enSala && asientos.length > sentados.current) sonar('entra')
    sentados.current = asientos.length
  }, [asientos.length])

  // En la vista general, el tablero cabe entero entre las franjas de jugadores.
  useEffect(() => {
    if (!escena) return
    const ajustar = () => {
      const k = innerWidth / innerHeight
      if (enSala) escena.reservar(0.93, 0.98)
      else if (k < 1) escena.reservar(0.64, 0.97, k > 0.65 ? 0.125 : 0.1)
      else if (k <= 1.5) escena.reservar(0.62, 0.98, 0.055)
      // A los lados van los marcadores: 24 px libres hasta el tablero
      else { const lado = document.querySelector<HTMLElement>('.placas')?.offsetWidth ?? innerWidth * 0.185; escena.reservar(0.82, (m.info.value.asientos.length > 4 ? 1.01 : 1.06) - (2 * (lado + Math.min(48, innerWidth * 0.024) + 24)) / innerWidth, 0.045) }
    }
    ajustar()
    addEventListener('resize', ajustar)
    return () => removeEventListener('resize', ajustar)
  }, [escena, enSala, !!m.mostrado.value])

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

  // Mientras quien tiene el turno negocia, brillan los terrenos del trato. En uno entre otros dos no: se confundirían con la casilla a la que va la ficha
  const negocia = m.estado.value && !m.animando.value ? faseDelTurno(m.estado.value) : null
  const enTrato = negocia?.tipo === 'trato' ? [...negocia.doy.casillas, ...negocia.recibo.casillas].join() : ''
  useEffect(() => { escena?.resaltar(enTrato ? enTrato.split(',').map(Number) : []) }, [escena, enTrato])

  const estado = m.estado.value
  const fin = estado && !m.animando.value ? cima(estado) : null

  // En primeros planos los marcadores se apartan para dejar ver la carta y la ficha.
  const cerca = carta || !!estado && ['decidirCompra', 'subasta', 'trato', 'fin'].includes(faseDelTurno(estado).tipo) && !m.animando.value
  // Los marcadores cambian cuando los billetes salen y llegan, no al final de la escena
  const visto = m.mostrado.value
  const alDia = visto && pagos.base === visto && m.animando.value
    ? { ...m, mostrado: computed(() => ({ ...visto, jugadores: visto.jugadores.map(j => ({ ...j, efectivo: j.efectivo + (pagos.de[j.id] ?? 0) })) })) } : m
  return (
    <div class={`mesa${enSala ? ' en-sala' : ''}${cerca ? ' cerca' : ''}${(plano && m.animando.value) || (fin?.tipo === 'deuda') ? ' plano' : ''}`}>
      <div class="lienzo" ref={caja} aria-hidden="true" />
      {!enSala && estado && (
        <>
          <Placas mesa={alDia} estado={estado} />
          <Avisos mesa={m} estado={estado} />
          {escena && <Relato escena={escena} asientos={asientos} activo={m.animando.value} />}
          {etapa === 'jugando' && <Entrada mesa={m} />}
          <button class="boton-menu" onClick={() => setMenu(true)} aria-label="Abrir el menú de la mesa">
            <Icono nombre="ajustes" tam={28} />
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
      {falla && <p class="cinta-caida" role="alert">No cargó el tablero 3D. La partida sigue en los celulares. <button class="enlace" onClick={() => location.reload()}>Volver a cargar</button></p>}
      {m.conexion.value === 'caida' && <p class="cinta-caida" role="alert">Se cortó la conexión con los celulares. Reconectando…</p>}
    </div>
  )
}
