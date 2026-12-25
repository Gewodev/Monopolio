import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { type Estado, type Lote, type Trato } from '@soles/motor'
import { colorDe } from '../comun/catalogo.ts'
import type { Asiento } from '../comun/contrato.ts'
import { FlechasCambio } from '../comun/FlechasCambio.tsx'
import { Monton } from '../comun/Monton.tsx'
import { decirLote, narrar } from '../comun/narrar.ts'
import { Retrato } from '../comun/Retrato.tsx'
import { musica, sonar } from '../comun/sonido.ts'
import { Disco } from './Placas.tsx'
import './trato.css'

const tinte = (a: Asiento) => { const c = colorDe(a.color); return { '--c': c.hex, '--t': c.tinta } }

/** La ficha entera sobre el color de su dueño, como en los marcadores. */
const Cara = ({ asiento: a }: { asiento: Asiento }) => <span class="tq-cara" style={tinte(a)}><Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} /></span>

/** Lo que dura una vuelta de la música, como `COMPAS_TRATO` en arte/sonido/hacer_sonidos.py. */
const COMPAS = 4.8
/** Un fondo de tensión mientras se negocia. Se apaga solo al lanzar los dados o al cerrarse, porque la escena se va. */
const useTension = (suena: boolean) => useEffect(() => (suena ? musica('negocia', COMPAS) : undefined), [suena])

function Lado({ quien, papel, lote, estado, lado }: { quien: Asiento; papel: string; lote: Lote; estado: Estado; lado: 'izq' | 'der' }) {
  // Si el cambio ya se cerró, la carta de «Salir libre» la tiene el otro
  const salvo = estado.jugadores.find(j => j.id === quien.id)?.salvoconductos[0] ?? estado.jugadores.flatMap(j => j.salvoconductos)[0]
  return (
    <section class={`tq-lado ${lado}`} style={tinte(quien)}>
      <Monton lote={lote} salvo={salvo} />
      <p class="tq-quien"><Cara asiento={quien} /><span><b>{quien.nombre}</b><small>{papel}</small></span></p>
    </section>
  )
}

/** La mesa de cambio: el montón de cada uno frente a frente, sobre el tablero. Al cerrar, cada montón cruza al lugar del otro.
 *  `papeles`: qué hace quien ofrece y qué hace quien responde. Cada quien conserva su lado aunque haya contraofertas. */
export function Intercambio({ trato, izquierda = trato.previas?.[0]?.de ?? trato.de, estado, asientos, titulo, papeles = ['', ''], cruza = false }: {
  trato: Trato; izquierda?: string; estado: Estado; asientos: Asiento[]; titulo: ComponentChildren; papeles?: [string, string]; cruza?: boolean
}) {
  const caja = useRef<HTMLDivElement>(null)
  // Cuánto viaja cada montón: se mide, porque en vertical cruzan de arriba abajo
  useLayoutEffect(() => {
    const el = caja.current, [a, b] = el ? [...el.querySelectorAll('.monton')].map(x => x.getBoundingClientRect()) : []
    if (!cruza || !el || !a || !b) return
    el.style.setProperty('--vx', `${b.left + b.width / 2 - a.left - a.width / 2}px`)
    el.style.setProperty('--vy', `${b.top + b.height / 2 - a.top - a.height / 2}px`)
  }, [cruza])
  const deja = { id: trato.de, lote: trato.doy, papel: papeles[0] }, toma = { id: trato.para, lote: trato.recibo, papel: papeles[1] }
  const [izq, der] = trato.de === izquierda ? [deja, toma] : [toma, deja]
  const a = asientos.find(x => x.id === izq.id), b = asientos.find(x => x.id === der.id)
  if (!a || !b) return null
  return (
    <div class={`tq${cruza ? ' cruza' : ''}`} ref={caja} role="status">
      <Lado quien={a} papel={cruza ? 'Recibe' : izq.papel} lote={izq.lote} estado={estado} lado="izq" />
      <FlechasCambio de={colorDe(a.color).hex} para={colorDe(b.color).hex} />
      <Lado quien={b} papel={cruza ? 'Recibe' : der.papel} lote={der.lote} estado={estado} lado="der" />
      <h2 class="tq-caja">{titulo}</h2>
    </div>
  )
}

/** Un cambio en el que participa quien tiene el turno, a la espera de respuesta. */
export function EscenaTrato({ trato, asientos, estado, quedan }: { trato: Trato; estado: Estado; asientos: Asiento[]; quedan: number | null }) {
  useTension(true)
  const vuelta = (trato.previas?.length ?? 0) > 0
  return <Intercambio trato={trato} estado={estado} asientos={asientos} papeles={[vuelta ? 'Contraoferta' : 'Propone', 'Decide']}
    titulo={<><span>{asientos.find(a => a.id === trato.para)?.nombre} decide si acepta</span>{quedan !== null && <span class={`cuenta${quedan <= 10 ? ' apura' : ''}`} aria-label={`Quedan ${quedan} segundos`}>{quedan}</span>}</>} />
}

/** El momento en que se cierra: lo dibuja la escena 3D mientras anima el trato aceptado. */
export const TratoHecho = ({ trato, estado, asientos }: { trato: Trato; estado: Estado; asientos: Asiento[] }) =>
  <Intercambio trato={trato} estado={estado} asientos={asientos} titulo="Cambio cerrado" cruza />

/** Un cambio entre otros dos mientras el turno sigue: chico y a un lado, para no tapar los dados ni la ficha. */
export function TratoAparte({ trato, asientos, texto }: { trato: Trato; asientos: Asiento[]; texto?: string }) {
  const de = asientos.find(a => a.id === trato.de), para = asientos.find(a => a.id === trato.para)
  return de && para ? <div class="trato-aparte" role="status"><span><Disco asiento={de} /><FlechasCambio de={colorDe(de.color).hex} para={colorDe(para.color).hex} /><Disco asiento={para} /></span><p>{texto ?? `${de.nombre} y ${para.nombre} negocian`}</p></div> : null
}

// El turno siguiente espera a que esto acabe: entero dura menos de 11 segundos, aunque haya contraofertas
const T_ALTO = 1800, T_CRUCE = 2900, T_ETIQUETA = 5000, frase = (cuantas: number) => (cuantas > 2 ? 2000 : 2700)

/** «¡Alto!»: al terminar un turno, cuenta el cambio que otros dos cerraron mientras tanto. Si alguien lanza, se aparta y queda en una etiqueta. */
export function Suceso({ trato, estado, asientos, apartado, alTerminar }: { trato: Trato; estado: Estado; asientos: Asiento[]; apartado: boolean; alTerminar: () => void }) {
  const nombre = (id: string) => asientos.find(a => a.id === id)?.nombre ?? ''
  const frases = narrar(trato, nombre)
  const [paso, setPaso] = useState(-1)
  const [etiqueta, setEtiqueta] = useState(false)
  const ultimo = frases.length - 1
  useEffect(() => { if (apartado) setEtiqueta(true) }, [apartado])
  useTension(!etiqueta && paso >= 0 && paso < ultimo)
  useEffect(() => { if (!etiqueta && (paso < 0 || paso === ultimo)) sonar(paso < 0 ? 'tension' : 'trato') }, [paso])
  useEffect(() => {
    const t = setTimeout(() => (etiqueta || paso === ultimo ? alTerminar() : setPaso(paso + 1)), etiqueta ? T_ETIQUETA : paso < 0 ? T_ALTO : paso === ultimo ? T_CRUCE : frase(ultimo))
    return () => clearTimeout(t)
  }, [paso, etiqueta])
  if (etiqueta) return <TratoAparte trato={trato} asientos={asientos} texto={`${nombre(trato.de)} cambió ${decirLote(trato.doy)} por ${decirLote(trato.recibo)} de ${nombre(trato.para)}`} />
  const [uno, otro] = [trato.previas?.[0]?.de ?? trato.de, trato.previas?.[0]?.para ?? trato.para].map(id => asientos.find(a => a.id === id))
  if (paso < 0) return <div class="tq-alto" role="status">{uno && <Cara asiento={uno} />}{otro && <Cara asiento={otro} />}<p><b>¡Alto!</b><span>Ocurrió algo mientras jugaban</span></p></div>
  // Mientras se cuenta una oferta anterior, en la mesa está esa oferta
  const ofertas = [...(trato.previas ?? []), trato]
  const visible = frases.length === ofertas.length + 1 ? ofertas[Math.min(paso, ofertas.length - 1)]! : paso === 0 ? ofertas[0]! : trato
  return <Intercambio trato={visible} estado={estado} asientos={asientos} izquierda={ofertas[0]!.de} papeles={['Ofrece', 'Responde']}
    titulo={<span key={paso} class="tq-frase tq-cuento">{frases[paso]}</span>} cruza={paso === ultimo} />
}
