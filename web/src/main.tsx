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

const raiz = document.getElementById('app')
if (raiz) void cargar().then(({ default: Vista }) => render(<Vista />, raiz))
