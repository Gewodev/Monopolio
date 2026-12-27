import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/figtree/wght.css'
import './estilos/tokens.css'
import './estilos/base.css'
import { render, type ComponentType } from 'preact'
import { prepararAplicacion } from './comun/aplicacion.ts'

prepararAplicacion()

// Cada aparato descarga solo su parte: el celular nunca carga la escena del tablero.
const ruta = location.pathname.replace(/\/+$/, '')
const cargar: () => Promise<{ default: ComponentType }> =
  ruta === '/tablero' ? () => import('./tablero/Tablero.tsx')
  : ruta === '/jugar' ? () => import('./jugador/Jugador.tsx')
  : ruta === '/linea' && new URLSearchParams(location.search).has('s') ? () => import('./enlinea/Linea.tsx')
  : () => import('./sala/Inicio.tsx')

// Si se publica una versión nueva a media partida, las piezas viejas ya no existen: recargar una vez trae las nuevas.
// El asiento y la partida están guardados en cada aparato.
let recargando = false
addEventListener('vite:preloadError', ev => {
  const CLAVE = 'perupoly.recarga'
  try {
    if (Date.now() - Number(sessionStorage.getItem(CLAVE) ?? 0) < 60_000) return
    sessionStorage.setItem(CLAVE, String(Date.now()))
  } catch { return }
  ev.preventDefault()
  recargando = true
  location.reload()
})

/** La recarga automática tampoco pudo: antes que una página en blanco, un aviso con su botón. */
const NoCargo = () => (
  <main class="no-cargo">
    <h1>No terminó de cargar</h1>
    <p>Revisa la conexión y vuelve a cargar. Tu partida y tu lugar están guardados.</p>
    <button type="button" class="boton accion" onClick={() => location.reload()}>Volver a cargar</button>
  </main>
)

const raiz = document.getElementById('app')
// En internet siempre con https: sin él, el navegador no deja mantener la pantalla encendida.
if (location.protocol === 'http:' && location.hostname.endsWith('.workers.dev')) location.replace(`https:${location.href.slice(5)}`)
else if (raiz) void cargar().then(({ default: Vista }) => render(<Vista />, raiz)).catch((e: unknown) => {
  if (recargando) return
  console.error(e)
  if (!raiz.firstChild) render(<NoCargo />, raiz)
})
