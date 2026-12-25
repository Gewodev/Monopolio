import { useEffect, useRef, useState } from 'preact/hooks'
import { BANCO, casillas, POZO, tarjetas } from '@soles/motor'
import { Billete, CartaMazo, DorsoMazo, Moneda } from '../comun/Cartas.tsx'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { sonar, vibrar } from '../comun/sonido.ts'
import { ajustes } from '../comun/ajustes.ts'
import { Contador } from './Cabecera.tsx'
import { piezas } from './piezasDinero.ts'
import { Icono } from './iconos.tsx'
import { MiniTablero } from './Llegada.tsx'
import type { Paso } from './pasos.ts'
import { Disco, FotoLugar, Obras, tono } from './piezas.tsx'
import { lugar } from './util.ts'

export const Pieza = ({ v }: { v: number }) => (v >= 10 ? <Billete valor={v} chico /> : <Moneda valor={v} />)

/** Cuánto espera cada pantalla antes de seguir sola. El botón se va llenando mientras tanto. */
const ESPERA = 4200, ESPERA_CARTA = 6500

const VERBO = { cobras: 'Cobrar', pagas: 'Pagar', debes: 'Juntar dinero' } as const

/** Cobro, pago o carta sacada, a pantalla completa. Se toca en cualquier parte para seguir, y sigue solo si nadie toca. */
export function VerPaso({ paso, asientos, yo, efectivo, sigue, alMover, alSeguir }: { paso: Exclude<Paso, { tipo: 'llega' }>; asientos: Asiento[]; yo: string; efectivo: number; /** Qué toca después, en una línea. */ sigue: string; /** El dinero cambia de manos: el panel de abajo ya puede contarlo. */ alMover: () => void; alSeguir: () => void }) {
  const [sale, setSale] = useState(false)
  // El saldo de antes se fija al abrir: al tocar, la cuenta corre a la vista.
  const [antes] = useState(paso.tipo === 'pagas' ? efectivo + paso.monto : efectivo)
  const raiz = useRef<HTMLElement>(null)
  const hecho = useRef(false)
  const mueve = paso.tipo === 'cobras' || paso.tipo === 'pagas'
  const seguir = () => {
    if (hecho.current) return
    hecho.current = true
    if (mueve) { sonar(paso.tipo === 'cobras' ? 'cobrar' : 'pagar'); vibrar(30); alMover() }
    setSale(true)
    setTimeout(alSeguir, !mueve ? 200 : ajustes.value.movimiento ? 120 : 400)
  }
  useEffect(() => {
    if (mueve) sonar(paso.tipo === 'cobras' ? 'moneda' : 'billetes')
    if (paso.tipo !== 'carta') { vibrar(40); setTimeout(() => vibrar(40), 140) }
    raiz.current?.focus({ preventScroll: true })
    const t = setTimeout(seguir, paso.tipo === 'carta' ? ESPERA_CARTA : ESPERA)
    return () => clearTimeout(t)
  }, [])

  if (paso.tipo === 'carta') {
    return (
      <section ref={raiz} tabIndex={-1} class={`paso paso-carta${sale ? ' sale' : ''}`} role="dialog" aria-modal="true" aria-label={tarjetas.get(paso.tarjeta)?.texto} onClick={seguir}>
        <div class="mazo-giro"><span class="cara"><CartaMazo id={paso.tarjeta} /></span><span class="cara cara-atras" aria-hidden="true"><DorsoMazo mazo={paso.mazo} /></span></div>
        <button type="button" class="boton accion">Entendido</button>
      </section>
    )
  }
  const cobras = paso.tipo === 'cobras'
  const a = asientos.find(x => x.id === paso.otro), mio = asientos.find(x => x.id === yo)
  const caja = paso.otro === POZO ? 'El pozo' : paso.otro === BANCO ? 'El banco' : null
  // La pantalla entera lleva el color del dueño del terreno: el mío cuando cobro, el suyo cuando pago.
  const dueno = a && (cobras ? mio : a)
  const nombre = a?.nombre ?? caja ?? ''
  const sitio = lugar(paso.casilla)
  const otro = <figure><span class="paso-cara">{a ? <Disco a={a} tam={84} /> : <span class="paso-caja"><Icono nombre="banco" tam={44} /></span>}</span><figcaption>{nombre}</figcaption></figure>
  const tu = <figure><Disco a={mio} tam={84} /><figcaption>Tú</figcaption></figure>
  return (
    <section ref={raiz} tabIndex={-1} class={`paso ${cobras ? 'cobro' : 'pago'}${a ? '' : ' de-caja'}${mueve ? '' : ' debe'}${sale ? ' sale' : ''}`} style={dueno ? tono(dueno) : undefined} role="dialog" aria-modal="true" aria-label={`${cobras ? 'Cobras' : paso.tipo === 'debes' ? 'Debes' : 'Pagas'} ${soles(paso.monto)}`} onClick={seguir}>
      <div class="paso-lugar"><FotoLugar id={paso.casilla} /><MiniTablero casilla={paso.casilla} />
        {/* Quién le paga a quién, de izquierda a derecha. */}
        <div class="paso-camino">{cobras ? otro : tu}<span class="paso-flecha"><Icono nombre="flecha" tam={34} /></span>{cobras ? tu : otro}</div>
      </div>
      <h1>{a ? <span class="sello">{cobras ? 'Es tuyo' : `Es de ${nombre}`}</span> : `Caíste en ${sitio}`}</h1>
      {a && <p class="paso-dueno">{cobras ? `${nombre} cayó en ${sitio} y te paga` : `Caíste en ${sitio} y le pagas`}</p>}
      <strong>{soles(paso.monto)}</strong>
      <p>{paso.motivo}{paso.nivel > 0 && casillas[paso.casilla]?.tipo === 'predio' && <Obras nivel={paso.nivel} />}</p>
      <div class="paso-billetes" aria-hidden="true">{piezas(paso.monto).map((v, i) => <span key={i} class={v < 10 ? 'suelta' : ''} style={{ '--i': i }}><Pieza v={v} /></span>)}</div>
      <footer>
        <p>{paso.tipo === 'debes' ? 'Solo tienes' : 'Tu dinero'}<b><Contador valor={sale && mueve ? antes + (cobras ? paso.monto : -paso.monto) : antes} /></b></p>
        <button type="button" class="boton con-monto dinero sigue-solo" style={{ '--espera': `${ESPERA}ms` }}><Icono nombre="monedas" /><span>{VERBO[paso.tipo]}</span><span class="etiqueta">{soles(paso.monto)}</span></button>
        <p class="paso-sigue">{sigue}</p>
      </footer>
    </section>
  )
}
