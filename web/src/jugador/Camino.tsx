import { casillas, esPropiedad, titulo, type Vista } from '@soles/motor'
import { useLayoutEffect, useRef } from 'preact/hooks'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { Disco, FotoLugar, tono } from './piezas.tsx'
import { cobraHoy, lugar } from './util.ts'

/** Qué pasa si se cae ahí, en dos o tres palabras. */
function efecto(vista: Vista, id: number, yo: string): string {
  const c = casillas[id]!
  if (esPropiedad(c)) {
    const t = titulo(vista, id)
    if (t.dueno === yo) return 'Es tuyo'
    if (!t.dueno) return `Libre, ${soles(c.precio)}`
    return t.hipotecada ? 'No pagas' : c.tipo === 'servicio' ? cobraHoy(vista, id) : `Pagas ${cobraHoy(vista, id)}`
  }
  if (c.tipo === 'pago') return `Pagas ${soles(c.monto)}`
  if (c.tipo === 'salida') return `Cobras ${soles(vista.config.vuelta)}`
  if (c.tipo === 'tarjeta') return 'Sacas carta'
  if (c.tipo === 'control') return 'Vas preso'
  return c.tipo === 'comisaria' ? 'De visita' : 'Descansas'
}

/** Las once sumas de los dados y dónde deja cada una: el color es del dueño. Abre en el 7, la que más sale. */
export function Camino({ vista, desde, asientos, yo, abrir }: { vista: Vista; desde: number; asientos: Asiento[]; yo: string; abrir?: (id: number, entre: number[]) => void }) {
  const lista = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    const ol = lista.current, siete = ol?.children[5] as HTMLElement | undefined
    if (ol && siete) ol.scrollLeft = siete.offsetLeft - (ol.clientWidth - siete.offsetWidth) / 2
  }, [desde])
  return (
    <section class="camino">
      <h2>¿Dónde caerás?<span>desde {lugar(desde)}</span></h2>
      <ol ref={lista} data-desliza>
        {Array.from({ length: 11 }, (_, i) => i + 2).map(n => {
          const c = casillas[(desde + n) % casillas.length]!
          const a = asientos.find(x => x.id === vista.titulos[c.id]?.dueno)
          const cuerpo = <><FotoLugar id={c.id} chica /><i>{n}</i>{a && <Disco a={a} tam={26} />}<b>{c.nombre}</b><small>{efecto(vista, c.id, yo)}</small></>
          const props = { class: `parada${a ? ' con-dueno' : ''}`, style: a ? tono(a) : undefined }
          return <li key={n}>{abrir && esPropiedad(c) ? <button type="button" {...props} onClick={() => abrir(c.id, [c.id])}>{cuerpo}</button> : <span {...props}>{cuerpo}</span>}</li>
        })}
      </ol>
    </section>
  )
}
