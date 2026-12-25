import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/figtree/wght.css'
import './estilos/tokens.css'
import './estilos/base.css'
import { propiedades, tarjetas } from '@soles/motor'
import { render } from 'preact'
import { CartaMazo, DorsoMazo, DorsoTitulo, Postal, Titulo, TituloReves } from './comun/Cartas.tsx'
/** Muestrario de todas las cartas, solo en desarrollo: /cartas-demo.html?ancho=280 */
const ancho = Number(new URLSearchParams(location.search).get('ancho') ?? 280)
const fila = { display: 'flex', flexWrap: 'wrap', gap: '18px', padding: '18px' } as const
const Caja = ({ k = 1, children }: { k?: number; children: preact.ComponentChildren }) => <div style={{ width: `${ancho * k}px` }}>{children}</div>
const raiz = document.getElementById('app')
if (raiz) render(
  <>
    <div style={fila}>{propiedades.map((p, i) => <Caja key={p.id}><Titulo id={p.id} {...(i % 7 === 3 ? { resalta: 2 } : {})} /></Caja>)}<Caja><TituloReves id={1} /></Caja><Caja><TituloReves id={12} /></Caja><Caja><DorsoTitulo /></Caja></div>
    <div style={fila}>{propiedades.slice(0, 4).map(p => <Caja key={p.id} k={2}><Postal id={p.id} /></Caja>)}</div>
    <div style={fila}>{[...tarjetas.keys()].map(id => <Caja key={id} k={1.6}><CartaMazo id={id} /></Caja>)}<Caja k={1.6}><DorsoMazo mazo="chasqui" /></Caja><Caja k={1.6}><DorsoMazo mazo="feria" /></Caja></div>
  </>, raiz)
