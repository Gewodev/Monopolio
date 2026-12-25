import { useEffect } from 'preact/hooks'
import { casillas, esPropiedad } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { vibrar } from '../comun/sonido.ts'
import { sitio } from './Mapa.tsx'
import type { Paso } from './pasos.ts'
import { Disco, FotoLugar, tono } from './piezas.tsx'
import { lugar, serieDe } from './util.ts'
import './llegada.css'

/** El tablero en chico con un solo lugar encendido: dice dónde queda sin tener que buscarlo en la pantalla grande. */
export function MiniTablero({ casilla }: { casilla: number }) {
  return (
    <span class="mini-tablero" role="img" aria-label={`${lugar(casilla)} en el tablero`} style={{ '--n': casillas.length / 4 + 1 }}>
      {casillas.map(c => <i key={c.id} class={c.id === casilla ? 'aqui' : ''} style={{ ...sitio(c.id), ...(esPropiedad(c) ? { '--g': serieDe(c.id).color } : {}) }} />)}
    </span>
  )
}

/** Caí donde no hay nada que pagar ni decidir: dónde estoy, de quién es y qué significa. No tapa los botones. */
export function Llegada({ paso, asientos, yo, alSeguir }: { paso: Extract<Paso, { tipo: 'llega' }>; asientos: Asiento[]; yo: string; alSeguir: () => void }) {
  useEffect(() => {
    vibrar(20)
    const t = setTimeout(alSeguir, 3600)
    return () => clearTimeout(t)
  }, [])
  const dueno = asientos.find(a => a.id === paso.dueno)
  return (
    <button type="button" class={`cartel-llega${dueno ? ' con-dueno' : ''}`} style={dueno ? tono(dueno) : undefined} onClick={alSeguir}>
      <FotoLugar id={paso.casilla} chica />
      <span class="cartel-que" role="status">
        {dueno && <span class="cartel-dueno"><Disco a={dueno} tam={34} />{paso.dueno === yo ? 'Es tuyo' : `Es de ${dueno.nombre}`}</span>}
        <b>{lugar(paso.casilla)}</b>
        <span>{paso.texto}</span>
      </span>
      <MiniTablero casilla={paso.casilla} />
    </button>
  )
}
