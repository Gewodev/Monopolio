import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/figtree/wght.css'
import './estilos/tokens.css'
import './estilos/base.css'
import { render, type ComponentType } from 'preact'

// Cada aparato descarga solo su parte: el celular nunca carga la escena del tablero.
const ruta = location.pathname.replace(/\/+$/, '')
const cargar: () => Promise<{ default: ComponentType }> =
  ruta === '/tablero' ? () => import('./tablero/Tablero.tsx')
  : ruta === '/jugar' ? () => import('./jugador/Jugador.tsx')
  : () => import('./sala/Inicio.tsx')

// Si se publica una versión nueva a media partida, las piezas viejas ya no existen: recargar una vez trae las nuevas.
// El asiento y la partida están guardados en cada aparato.
addEventListener('vite:preloadError', ev => {
  const CLAVE = 'perupoly.recarga'
  try {
    if (Date.now() - Number(sessionStorage.getItem(CLAVE) ?? 0) < 60_000) return
    sessionStorage.setItem(CLAVE, String(Date.now()))
  } catch { return }
  ev.preventDefault()
  location.reload()
})

const raiz = document.getElementById('app')
// En internet siempre con https: sin él, el navegador no deja mantener la pantalla encendida.
if (location.protocol === 'http:' && location.hostname.endsWith('.workers.dev')) location.replace(`https:${location.href.slice(5)}`)
else if (raiz) void cargar().then(({ default: Vista }) => render(<Vista />, raiz))
