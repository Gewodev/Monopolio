import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { economia, type Estado, type Lote, type Trato } from '@soles/motor'
import { Billete, CartaMazo, fotoDe, Titulo } from '../comun/Cartas.tsx'
import { colorDe, soles } from '../comun/catalogo.ts'
import type { Asiento } from '../comun/contrato.ts'
import { FlechasCambio } from '../comun/FlechasCambio.tsx'
import { Icono } from '../comun/Icono.tsx'
import { decirLote, narrar } from '../comun/narrar.ts'
import { Retrato } from '../comun/Retrato.tsx'
import { billetesDe, costoDe, gruposQueCierra, oportunidades, valorCarta, valorLote } from '../jugador/cuentas.ts'
import { lugar, serieDe, unir } from '../jugador/util.ts'
import { Disco } from './Placas.tsx'
import './trato.css'

/** Hasta tres cosas se ven como cartas de verdad; con más, en lista. */
const EN_CARTAS = 3, EN_LISTA = 5
const tinte = (a: Asiento) => { const c = colorDe(a.color); return { '--c': c.hex, '--t': c.tinta } }

function Pie({ nombre, precio, costo }: { nombre: string; precio: number; costo?: string }) {
  return <figcaption><b>{nombre}</b><strong>{soles(precio)}</strong>{costo && <small>{costo}</small>}</figcaption>
}

/** El dinero, en billetes impresos. */
function Abanico({ monto }: { monto: number }) {
  const billetes = billetesDe(monto)
  return <span class="tq-abanico" style={{ '--n': billetes.length }}>{billetes.map((b, i) => <i key={i} style={{ '--i': i }}><Billete valor={b} /></i>)}</span>
}

/** Lo que pone uno sobre la mesa. Si el cambio ya se cerró, la carta tiene otro dueño y lo que le costó al anterior no se sabe: no se muestra. */
function Cosas({ de, lote, estado, cerrado }: { de: string; lote: Lote; estado: Estado; cerrado: boolean }) {
  const costo = (c: number) => (cerrado ? '' : costoDe(estado, c))
  const filas = lote.casillas.length + Number(lote.dinero > 0) + Number(lote.salvoconductos > 0)
  const salir = `Salir libre${lote.salvoconductos > 1 ? ` × ${lote.salvoconductos}` : ''}`, fianza = economia.fianza * lote.salvoconductos
  if (filas === 0) return <p class="tq-nada">No entrega nada</p>
  if (filas <= EN_CARTAS) {
    const carta = estado.jugadores.find(j => j.id === de)?.salvoconductos[0] ?? estado.jugadores.flatMap(j => j.salvoconductos)[0]
    return (
      <div class="tq-cosas">
        {lote.dinero > 0 && <figure class="tq-plata"><Abanico monto={lote.dinero} /><Pie nombre="Dinero" precio={lote.dinero} /></figure>}
        {lote.casillas.map(c => <figure key={c}><span><Titulo id={c} /></span><Pie nombre={lugar(c)} precio={valorCarta(estado, c)} costo={costo(c)} /></figure>)}
        {lote.salvoconductos > 0 && <figure class="tq-libre"><span>{carta ? <CartaMazo id={carta} /> : <Icono nombre="llave" tam={48} />}</span><Pie nombre={salir} precio={fianza} /></figure>}
      </div>
    )
  }
  const caben = lote.casillas.slice(0, EN_LISTA - (filas - lote.casillas.length)), mas = lote.casillas.length - caben.length
  return (
    <ul class="tq-lista">
      {lote.dinero > 0 && <li class="plata"><Abanico monto={lote.dinero} /><p><b>Dinero</b></p><strong>{soles(lote.dinero)}</strong></li>}
      {caben.map(c => <li key={c} style={{ '--g': serieDe(c).color }}><img src={fotoDe(c, true)} alt="" /><p><b>{lugar(c)}</b><small>{costo(c)}</small></p><strong>{soles(valorCarta(estado, c))}</strong></li>)}
      {lote.salvoconductos > 0 && <li><Icono nombre="llave" tam={26} /><p><b>{salir}</b></p><strong>{soles(fianza)}</strong></li>}
      {mas > 0 && <li class="mas"><p><b>y {mas === 1 ? '1 terreno' : `${mas} terrenos`} más</b></p></li>}
    </ul>
  )
}

function Lado({ quien, papel, lote, trae, estado, lado, cruza, cerrado }: { quien: Asiento; papel: string; lote: Lote; trae: Lote; estado: Estado; lado: 'izq' | 'der'; cruza: boolean; cerrado: boolean }) {
  const logra = gruposQueCierra(estado, trae.casillas, quien.id, lote.casillas)
  return (
    <section class={`tq-lado ${lado}`} style={tinte(quien)}>
      <header>
        <span class="tq-ficha"><Retrato ficha={quien.ficha} acabado={quien.acabado} color={quien.color} nombre={quien.nombre} /></span>
        <p><small>{cruza ? 'Recibe' : papel}</small><b>{quien.nombre}</b><strong>{soles(valorLote(estado, cruza ? trae : lote))}</strong></p>
      </header>
      <Cosas de={quien.id} lote={lote} estado={estado} cerrado={cerrado} />
      {logra.length > 0 && <p class="tq-logra">{logra.map(s => <i key={s.clave} style={{ '--g': s.color }} />)}Completa {unir(logra.map(s => s.nombre))}</p>}
    </section>
  )
}

/** La mesa de cambio: cada persona con su ficha y lo que entrega, y las flechas en medio. Al cerrar, las cosas cruzan de lado.
 *  `papeles`: qué hace quien ofrece y qué hace quien responde. Cada quien conserva su lado aunque haya contraofertas. */
export function Intercambio({ trato, izquierda = trato.previas?.[0]?.de ?? trato.de, estado, asientos, titulo, pie, papeles = ['', ''], cruza = false, cerrado = cruza }: {
  trato: Trato; izquierda?: string; estado: Estado; asientos: Asiento[]; titulo: ComponentChildren; pie?: ComponentChildren; papeles?: [string, string]; cruza?: boolean; /** Se cuenta algo que ya pasó. */ cerrado?: boolean
}) {
  const caja = useRef<HTMLDivElement>(null)
  // Cuánto viaja cada lado: se mide, porque en vertical cruzan de arriba abajo
  useLayoutEffect(() => {
    const el = caja.current, [a, b] = el ? [...el.querySelectorAll('.tq-cosas, .tq-lista')].map(x => x.getBoundingClientRect()) : []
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
      <h2 class="tq-titulo">{titulo}</h2>
      <Lado quien={a} papel={izq.papel} lote={izq.lote} trae={der.lote} estado={estado} lado="izq" cruza={cruza} cerrado={cerrado} />
      <FlechasCambio de={colorDe(a.color).hex} para={colorDe(b.color).hex} />
      <Lado quien={b} papel={der.papel} lote={der.lote} trae={izq.lote} estado={estado} lado="der" cruza={cruza} cerrado={cerrado} />
      <div class="tq-pie">{pie}</div>
    </div>
  )
}

/** Ideas para quienes solo miran: qué le falta a cada uno y quién lo tiene. */
export function ideasPara(e: Estado, trato: Trato): string[] {
  const enJuego = [...trato.doy.casillas, ...trato.recibo.casillas]
  const nombre = (id: string) => e.jugadores.find(j => j.id === id)?.nombre ?? ''
  const suyas = e.jugadores.filter(j => j.activo && j.id !== trato.de && j.id !== trato.para).flatMap(j => {
    const o = oportunidades(e, j.id).find(o => !o.cartas.some(c => enJuego.includes(c)))
    return o ? [`${j.nombre}: ${nombre(o.de)} tiene ${unir(o.cartas.map(lugar))}. ${o.faltan ? 'Te acerca a completar' : 'Con eso completas'} ${o.serie.nombre}.`] : []
  })
  return [...suyas, 'Un grupo completo cobra más y ya deja construir.', 'Mira en tu celular a quién le falta una carta que tú tienes.']
}

function Ideas({ estado, trato }: { estado: Estado; trato: Trato }) {
  const [i, setI] = useState(0)
  const ideas = ideasPara(estado, trato)
  useEffect(() => { const t = setInterval(() => setI(n => n + 1), 6500); return () => clearInterval(t) }, [])
  return <><b>Mientras tanto, piensa en tu próximo cambio</b><p key={i}>{ideas[i % ideas.length]}</p></>
}

/** Un cambio en el que participa quien tiene el turno, a la espera de respuesta. */
export function EscenaTrato({ trato, estado, asientos, quedan, conIdeas }: { trato: Trato; estado: Estado; asientos: Asiento[]; quedan: number | null; conIdeas: boolean }) {
  const nombre = (id: string) => asientos.find(a => a.id === id)?.nombre ?? ''
  const vuelta = (trato.previas?.length ?? 0) > 0
  return <Intercambio trato={trato} estado={estado} asientos={asientos} papeles={[vuelta ? 'Contraoferta' : 'Propone', 'Decide']}
    titulo={<><span>{nombre(trato.para)} decide si acepta</span>{quedan !== null && <span class={`cuenta${quedan <= 10 ? ' apura' : ''}`} aria-label={`Quedan ${quedan} segundos`}>{quedan}</span>}</>}
    pie={conIdeas && <Ideas estado={estado} trato={trato} />} />
}

/** El momento en que se cierra: lo dibuja la escena 3D mientras anima el trato aceptado. */
export const TratoHecho = ({ trato, estado, asientos }: { trato: Trato; estado: Estado; asientos: Asiento[] }) =>
  <Intercambio trato={trato} estado={estado} asientos={asientos} titulo="Cambio cerrado" cruza />

/** Un cambio entre otros dos mientras el turno sigue: chico y a un lado, para no tapar los dados ni la ficha. */
export function TratoAparte({ trato, asientos, texto }: { trato: Trato; asientos: Asiento[]; texto?: string }) {
  const de = asientos.find(a => a.id === trato.de), para = asientos.find(a => a.id === trato.para)
  return de && para ? <div class="trato-aparte" role="status"><span><Disco asiento={de} /><FlechasCambio de={colorDe(de.color).hex} para={colorDe(para.color).hex} /><Disco asiento={para} /></span><p>{texto ?? `${de.nombre} y ${para.nombre} negocian`}</p></div> : null
}

const T_ALTO = 1700, T_FRASE = 2100, T_CRUCE = 2300, T_ETIQUETA = 5000

/** «¡Alto!»: al terminar un turno, cuenta el cambio que otros dos cerraron mientras tanto. Si alguien lanza, se aparta y queda en una etiqueta. */
export function Suceso({ trato, estado, asientos, apartado, alTerminar }: { trato: Trato; estado: Estado; asientos: Asiento[]; apartado: boolean; alTerminar: () => void }) {
  const nombre = (id: string) => asientos.find(a => a.id === id)?.nombre ?? ''
  const frases = narrar(trato, nombre)
  const [paso, setPaso] = useState(-1)
  const [etiqueta, setEtiqueta] = useState(false)
  const ultimo = frases.length - 1
  useEffect(() => { if (apartado) setEtiqueta(true) }, [apartado])
  useEffect(() => {
    const t = setTimeout(() => (etiqueta || paso === ultimo ? alTerminar() : setPaso(paso + 1)), etiqueta ? T_ETIQUETA : paso < 0 ? T_ALTO : paso === ultimo ? T_CRUCE : T_FRASE)
    return () => clearTimeout(t)
  }, [paso, etiqueta])
  if (etiqueta) return <TratoAparte trato={trato} asientos={asientos} texto={`${nombre(trato.de)} cambió ${decirLote(trato.doy)} por ${decirLote(trato.recibo)} de ${nombre(trato.para)}`} />
  if (paso < 0) return <div class="tq-alto" role="status"><p><b>¡Alto!</b><span>Ocurrió algo mientras jugaban</span></p></div>
  // Mientras se cuenta una oferta anterior, en la mesa está esa oferta
  const ofertas = [...(trato.previas ?? []), trato]
  const visible = frases.length === ofertas.length + 1 ? ofertas[Math.min(paso, ofertas.length - 1)]! : paso === 0 ? ofertas[0]! : trato
  return <Intercambio trato={visible} estado={estado} asientos={asientos} izquierda={ofertas[0]!.de} papeles={['Ofrece', 'Entregaría']}
    titulo={<span key={paso} class="tq-frase">{frases[paso]}</span>} cruza={paso === ultimo} cerrado />
}
