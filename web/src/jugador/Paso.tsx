import { useEffect, useRef, useState } from 'preact/hooks'
import { BANCO, mazoDe, propiedad, tarjetas, type Evento, type NombreMazo, type Vista } from '@soles/motor'
import { Billete, CartaMazo, DorsoMazo, Moneda } from '../comun/Cartas.tsx'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { sonar, vibrar } from '../comun/sonido.ts'
import { desglosar } from './Dinero.tsx'
import { Icono } from './iconos.tsx'
import { Disco, foto, Obras, tono } from './piezas.tsx'
import { filaAlquiler, motivoAlquiler, serieDe } from './util.ts'

/** Algo que acaba de pasarme y merece la pantalla entera un momento. */
export type Paso =
  | { tipo: 'cobras' | 'pagas'; id: number; otro: string; casilla: number; monto: number; motivo: string; fila: number }
  | { tipo: 'carta'; id: number; tarjeta: string; mazo: NombreMazo }

let secuencia = 0
/** Lo que merece pantalla propia entre los eventos de una jugada. */
export function pasosDe(eventos: Evento[], vista: Vista, yo: string): Paso[] {
  return eventos.flatMap((ev): Paso[] => {
    const id = ++secuencia
    if (ev.tipo === 'tarjeta' && ev.jugador === yo) return [{ tipo: 'carta', id, tarjeta: ev.tarjeta, mazo: mazoDe.get(ev.tarjeta) ?? ev.mazo }]
    if (ev.tipo === 'dinero' && ev.motivo === 'alquiler' && (ev.a === yo || ev.de === yo) && ev.a !== BANCO && ev.de !== BANCO) {
      const casilla = vista.jugadores.find(j => j.id === ev.de)?.casilla ?? -1
      if (!vista.titulos[casilla]) return []
      return [{ tipo: ev.a === yo ? 'cobras' : 'pagas', id, otro: ev.a === yo ? ev.de : ev.a, casilla, monto: ev.monto, motivo: motivoAlquiler(vista, propiedad(casilla)), fila: filaAlquiler(vista, casilla) }]
    }
    return []
  })
}

/** Hasta seis piezas que suman o resumen el monto, de mayor a menor. */
export function piezas(monto: number, tope = 6): number[] {
  const out: number[] = []
  let resto = Math.abs(monto)
  for (const v of [200, 100, 50, 20, 10, 5, 2, 1]) while (resto >= v && out.length < tope) { out.push(v); resto -= v }
  return out.length ? out : [...desglosar(monto).keys()].slice(0, tope)
}
export const Pieza = ({ v }: { v: number }) => (v >= 10 ? <Billete valor={v} /> : <Moneda valor={v} />)

/** Cobro, pago o carta sacada, a pantalla completa. Sigue solo si nadie toca. */
export function VerPaso({ paso, asientos, efectivo, alSeguir }: { paso: Paso; asientos: Asiento[]; efectivo: number; alSeguir: () => void }) {
  const [sale, setSale] = useState(false)
  const raiz = useRef<HTMLElement>(null)
  const hecho = useRef(false)
  const seguir = () => {
    if (hecho.current) return
    hecho.current = true
    if (paso.tipo === 'cobras') { sonar('moneda'); vibrar(30) }
    setSale(true)
    setTimeout(alSeguir, paso.tipo === 'carta' ? 200 : 420)
  }
  useEffect(() => {
    if (paso.tipo === 'cobras') { vibrar(40); setTimeout(() => vibrar(40), 140) }
    raiz.current?.focus({ preventScroll: true })
    const t = setTimeout(seguir, paso.tipo === 'carta' ? 6500 : 4600)
    return () => clearTimeout(t)
  }, [])

  if (paso.tipo === 'carta') {
    return (
      <section ref={raiz} tabIndex={-1} class={`paso paso-carta${sale ? ' sale' : ''}`} role="dialog" aria-modal="true" aria-label={tarjetas.get(paso.tarjeta)?.texto} onClick={seguir}>
        <div class="mazo-giro"><span class="cara"><CartaMazo id={paso.tarjeta} /></span><span class="cara dorso" aria-hidden="true"><DorsoMazo mazo={paso.mazo} /></span></div>
        <button type="button" class="boton accion">Entendido</button>
      </section>
    )
  }
  const cobras = paso.tipo === 'cobras'
  const a = asientos.find(x => x.id === paso.otro)
  return (
    <section ref={raiz} tabIndex={-1} class={`paso ${cobras ? 'cobro' : 'pago'}${sale ? ' sale' : ''}`} style={{ ...tono(a), '--g': serieDe(paso.casilla).color }} role="dialog" aria-modal="true" aria-label={cobras ? `Cobras ${soles(paso.monto)}` : `Pagas ${soles(paso.monto)}`}>
      <div class="paso-lugar"><img src={foto(paso.casilla)} alt="" /><Disco a={a} tam={112} /></div>
      <h1>{cobras ? `${a?.nombre ?? ''} llegó a ${propiedad(paso.casilla).nombre}` : `Paraste en ${propiedad(paso.casilla).nombre}, de ${a?.nombre ?? ''}`}</h1>
      <p>{paso.motivo}{paso.fila > 1 && propiedad(paso.casilla).tipo === 'predio' && <Obras nivel={paso.fila - 1} />}</p>
      <strong>{soles(paso.monto)}</strong>
      <div class="paso-billetes" aria-hidden="true">{piezas(paso.monto).map((v, i) => <span key={i} style={{ '--i': i }}><Pieza v={v} /></span>)}</div>
      <footer>
        <p>Tu dinero<s>{soles(cobras ? efectivo : efectivo + paso.monto)}</s><b>{soles(cobras ? efectivo + paso.monto : efectivo)}</b></p>
        <button type="button" class={`boton con-monto ${cobras ? 'dinero' : 'oscuro'}`} onClick={seguir}><Icono nombre="monedas" /><span>{cobras ? 'Cobrar' : 'Pagar'}</span><span class="etiqueta">{soles(paso.monto)}</span></button>
      </footer>
    </section>
  )
}
