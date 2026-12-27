import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { ajustes } from '../comun/ajustes.ts'
import { Anfitrion, type Pose } from '../comun/Anfitrion.tsx'
import { Icono } from '../comun/Icono.tsx'
import { codigoLegible, esSalaEnLinea } from '../comun/linea.ts'
import { Logo } from '../comun/Logo.tsx'
import { crearMesaCelular } from '../comun/red.ts'
import { iniciarSonido } from '../comun/sonido.ts'
import { Entrada } from '../jugador/Entrada.tsx'
import { vigilarFotos } from '../jugador/fotos.ts'
import '../jugador/jugador.css'
import '../jugador/escenas.css'
import '../jugador/turno.css'
import '../jugador/negocios.css'
import '../jugador/llegada.css'
import { crearCola } from './cola.ts'
import { aPantallaLlena, esCelular, puedeLlenar } from './pantalla.ts'
import { Partida } from './Partida.tsx'
import { SalaLinea } from './SalaLinea.tsx'
import './linea.css'
import './tablero-vivo.css'

vigilarFotos()
iniciarSonido('celular')

const sala = new URLSearchParams(location.search).get('s')?.replace(/\D/g, '') ?? ''

/** Una sala en línea, de principio a fin: entrar, esperar a los demás, jugar y ver el podio. */
export default function Linea() {
  const [mesa] = useState(() => (esSalaEnLinea(sala) ? crearMesaCelular(sala) : null))
  // La cola nace con la mesa: así cuenta la partida desde la primera jugada
  const [cola] = useState(() => mesa && crearCola(mesa))
  const pref = ajustes.value
  useEffect(() => {
    document.documentElement.classList.toggle('sin-movimiento', pref.movimiento)
    document.documentElement.classList.toggle('texto-grande', pref.textoGrande)
  }, [pref.movimiento, pref.textoGrande])
  useEffect(() => () => { cola?.cerrar(); mesa?.cerrar() }, [mesa])
  useEffect(() => {
    let seguro: WakeLockSentinel | undefined
    const pedir = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(x => { seguro = x }, () => {}) }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { document.removeEventListener('visibilitychange', pedir); void seguro?.release() }
  }, [])

  const otra = <a class="boton contorno" href="/linea">Crear o entrar a otra sala</a>
  if (!mesa) return <Aviso pose="pobre"><h1>Ese enlace no sirve</h1><p>El código de una sala en línea son seis números.</p>{otra}</Aviso>
  const conexion = mesa.conexion.value, info = mesa.info.value, vista = mesa.vista.value, yo = mesa.yo.value
  if (conexion === 'salaNoExiste') return <Aviso pose="piensa"><h1>No existe la sala {codigoLegible(sala)}</h1><p>Revisa el código con quien te invitó. Las salas se guardan un día después de la última jugada.</p>{otra}</Aviso>
  // Tenía asiento, pero el servidor ya no guarda esa sala: sin decirlo, se quedaría buscándola para siempre
  if (conexion === 'sinTablero' && (mesa.espera.value === 'cerrado' || mesa.espera.value === 'terminada')) return <Aviso pose="descansa"><h1>Esta sala ya cerró</h1><p>Las salas se guardan un día después de la última jugada.</p>{otra}</Aviso>
  if (conexion === 'lleno') return <Aviso pose="pobre"><h1>La sala está llena</h1><p>Ya hay 8 personas en la partida.</p>{otra}</Aviso>
  if (conexion === 'fuera') return <Aviso pose="saluda"><h1>Saliste de la sala</h1><p>{mesa.motivoFuera.value ?? (vista ? 'Tu lugar te espera: vuelve cuando quieras.' : 'Puedes volver a entrar con el mismo código.')}</p><button type="button" class="boton accion principal" onClick={() => mesa.reintentar()}>Volver a entrar</button>{otra}<a class="boton contorno" href="/">Ir al inicio</a></Aviso>
  if (!info) return <Aviso pose="pututu"><h1>Buscando la sala {codigoLegible(sala)}</h1><span class="cargando" role="status" aria-label="Conectando" /></Aviso>

  return (
    <div class="app app-linea">
      {conexion !== 'lista' && <SinRed alReintentar={() => mesa.reintentar()} />}
      {!yo ? <Entrada mesa={mesa} info={info} /> : !vista || !cola?.vista.value ? <SalaLinea mesa={mesa} info={info} yo={yo} /> : <Partida key={info.partida} mesa={mesa} cola={cola} info={info} yo={yo} />}
      {yo && vista && <Echar />}
    </div>
  )
}

function Aviso({ children, pose }: { children: ComponentChildren; pose: Pose }) {
  return <main class="pantalla centrada codigo-sala"><Logo /><Anfitrion pose={pose} quien="pareja" /><div class="codigo-pie">{children}</div></main>
}

/** Un corte corto es solo una banda; si dura, se dice qué pasa y que el lugar está guardado. */
function SinRed({ alReintentar }: { alReintentar: () => void }) {
  const [largo, setLargo] = useState(false)
  useEffect(() => { if (!largo) { const t = setTimeout(() => setLargo(true), 6000); return () => clearTimeout(t) } }, [largo])
  if (!largo) return <p class="banda-conexion" role="status"><Icono nombre="sinconexion" tam={18} />Volviendo a la sala</p>
  return <div class="corte" role="alertdialog" aria-label="Sin conexión"><Anfitrion pose="piensa" quien="ella" /><h2>{navigator.onLine ? 'Se fue la conexión' : 'Tu celular no tiene internet'}</h2>
    <p>La partida sigue en el servidor y tu lugar está guardado. Vuelves solo apenas haya señal.</p><button type="button" class="boton accion" onClick={() => { setLargo(false); alReintentar() }}>Reintentar</button></div>
}

/** De pie se puede jugar, pero echado se ve todo: se pide una vez y no estorba más. */
function Echar() {
  const [dePie, setDePie] = useState(() => matchMedia('(orientation: portrait)').matches), [asi, setAsi] = useState(false)
  useEffect(() => {
    const m = matchMedia('(orientation: portrait)'), mirar = () => setDePie(m.matches)
    m.addEventListener('change', mirar)
    return () => m.removeEventListener('change', mirar)
  }, [])
  if (!dePie || asi || !esCelular()) return null
  return <div class="echar" role="dialog" aria-label="Gira tu celular"><span class="echar-celu" aria-hidden="true"><i /></span><h2>Echa tu celular</h2><p>El tablero se ve completo y más grande.</p>
    {puedeLlenar && <button type="button" class="boton accion" onClick={() => void aPantallaLlena()}>Girar la pantalla</button>}<button type="button" class="boton contorno" onClick={() => setAsi(true)}>Jugar así</button></div>
}
