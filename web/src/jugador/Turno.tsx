import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { Asiento } from '../comun/contrato.ts'
import { ajustes } from '../comun/ajustes.ts'
import { Disco, tono } from './piezas.tsx'

/** Lo justo para leerlo: después, los dados ya están en la mano. */
const DURA = 1000

/** Mi turno empieza a pantalla llena: se nota aunque el celular estuviera sobre la mesa. */
export function EmpiezaTurno({ asiento, faltan, alTerminar }: { asiento: Asiento | undefined; /** Turnos que quedan en la partida contando este; 0 si todavía no es la última ronda. */ faltan: number; alTerminar: () => void }) {
  const dura = faltan ? 1900 : DURA
  const [sale, setSale] = useState(false)
  useEffect(() => {
    const a = setTimeout(() => setSale(true), dura), b = setTimeout(alTerminar, dura + (ajustes.value.movimiento ? 0 : 240))
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])
  return (
    <button type="button" class={`empieza${sale ? ' sale' : ''}`} style={tono(asiento)} onClick={alTerminar}>
      <Disco a={asiento} tam={176} />
      <strong role="status">¡Te toca!</strong>
      <span>{faltan === 1 ? 'Es la última jugada de la partida' : faltan ? 'Es tu último turno' : 'Lanza los dados'}</span>
    </button>
  )
}

/** De quién es el turno, qué hizo o qué está haciendo y cuánto falta para el mío. */
export function QuienJuega({ asiento, rotulo, detalle, faltan }: { asiento: Asiento | undefined; rotulo: string; detalle?: string | undefined; faltan: number }) {
  return (
    <div class="quien-juega" style={tono(asiento)}>
      <Disco a={asiento} tam={46} />
      <p role="status"><b>{rotulo}</b>{detalle && <small key={detalle}>{detalle}</small>}</p>
      {faltan > 0 && <span class={`falta${faltan === 1 ? ' sigues' : ''}`}>{faltan === 1 ? <b>Sigues tú</b> : <><b>{faltan}</b>turnos para ti</>}</span>}
    </div>
  )
}

/** Mi turno sigue abierto: qué me queda por hacer, justo encima del botón que lo resuelve. */
export function MiTurno({ texto, children }: { texto: string; children: ComponentChildren }) {
  return <div class="mi-turno"><p role="status"><b>Tu turno</b><span>{texto}</span></p>{children}</div>
}
